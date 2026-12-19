// Funzioni in comune tra le tre Edge Functions di Satispay (v0.220.0, file SQL 20270208090000_dextera_satispay.sql):
// dextera-satispay-connect (il referente collega il conto Satispay Business dell'ente), dextera-satispay-checkout (lo studente paga una rata)
// e dextera-satispay-webhook (avvisi di Satispay). Niente librerie: l'API g_business di Satispay si chiama con fetch, firme e cifratura con WebCrypto.
// Ogni ente ha la sua coppia di chiavi RSA, registrata su Satispay con un codice di attivazione generato da Satispay Business: i soldi vanno
// sul suo conto. La chiave privata si salva nel database solo cifrata con AES-GCM (segreto PAYPAL_CHIAVE, lo stesso di PayPal), legata all'ente.
// Firma delle richieste: https://developers.satispay.com/reference/sign-the-string ((request-target) host date digest, rsa-sha256).
import { rpc, type Env } from './stripe.ts';
import { chiaveOk, cifra, decifra } from './paypal.ts';

/**
 * Host dell'API di Satispay (usato anche nella firma).
 * @param live `true` = produzione, `false` = staging (Sandbox).
 */
export const spHost = (live: boolean) => (live ? 'authservices.satispay.com' : 'staging.authservices.satispay.com');
/** Formato di un id di pagamento Satispay (UUID minuscolo). */
export const ID_SP = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** Formato ammesso per il KeyId restituito da Satispay alla registrazione della chiave. */
export const KEY_ID = /^[A-Za-z0-9_-]{20,600}$/;
export const CODICE = /^[A-Za-z0-9]{6,12}$/; // 6 caratteri (es. 6N3ECU); un po' di margine per i codici della Sandbox
// AAD della cifratura: diverso da PayPal, così il testo cifrato di un metodo non vale per l'altro
const aad = (ente: string) => 'satispay:' + ente;

const b64 = (u: Uint8Array) => {
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
};
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const pem = (tipo: string, der: ArrayBuffer) =>
  `-----BEGIN ${tipo}-----\n${b64(new Uint8Array(der)).match(/.{1,64}/g)!.join('\n')}\n-----END ${tipo}-----`;
const ALG = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' } as const;

// nuova coppia di chiavi: la pubblica (PEM) va a Satispay, la privata (PKCS#8 in base64) si cifra e si salva
/**
 * Crea una nuova coppia di chiavi RSASSA-PKCS1-v1_5 con SHA-256 per firmare le richieste a Satispay.
 * @param bits Lunghezza del modulo (predefinita 4096).
 * @returns `pubblica` in PEM SPKI (da mandare a Satispay) e `privata` in PKCS#8 base64 (da cifrare con {@link cifraChiave}).
 */
export async function nuoveChiavi(bits = 4096): Promise<{ pubblica: string; privata: string }> {
  const k = await crypto.subtle.generateKey({ ...ALG, modulusLength: bits, publicExponent: new Uint8Array([1, 0, 1]) }, true, ['sign', 'verify']);
  return {
    pubblica: pem('PUBLIC KEY', await crypto.subtle.exportKey('spki', k.publicKey)),
    privata: b64(new Uint8Array(await crypto.subtle.exportKey('pkcs8', k.privateKey))),
  };
}
/**
 * Cifra la chiave privata dell'ente con `cifra` di paypal.ts e il dato aggiuntivo `satispay:<ente>`.
 * @param chiave Segreto `PAYPAL_CHIAVE`.
 */
export const cifraChiave = (privata: string, chiave: string, ente: string) => cifra(privata, chiave, aad(ente));
/**
 * Decifra la chiave privata dell'ente (vedi {@link cifraChiave}).
 * @throws Se formato, chiave o ente non corrispondono (come `decifra` di paypal.ts).
 */
export const decifraChiave = (s: string, chiave: string, ente: string) => decifra(s, chiave, aad(ente));

/** Credenziali per firmare: KeyId dato da Satispay e chiave privata PKCS#8 in base64 (in chiaro, solo in memoria). */
export type Firma = { keyId: string; privata: string };

// chiamata firmata all'API di Satispay; senza firma solo per registrare la chiave (authentication_keys)
/**
 * Chiamata all'API g_business di Satispay, firmata secondo «sign the string» (`(request-target) host date digest`, rsa-sha256).
 * @param fetchFn `fetch` da usare.
 * @param live Modalità (host di produzione o di staging).
 * @param firma Credenziali per firmare; `null` solo per registrare la chiave (`/g_business/v1/authentication_keys`).
 * @param method Metodo HTTP.
 * @param path Percorso dell'API.
 * @param body Corpo JSON facoltativo (il Digest si calcola anche sul corpo vuoto).
 * @param extra Intestazioni in più (es. `Idempotency-Key`).
 * @returns `{ok, status, data}`; `data` è null se il corpo è vuoto o non JSON. Non lancia per gli errori HTTP.
 * @throws Errore di rete di `fetchFn` o chiave privata non importabile.
 */
export async function sp(fetchFn: typeof fetch, live: boolean, firma: Firma | null, method: string, path: string, body?: unknown,
  extra: Record<string, string> = {}) {
  const host = spHost(live);
  const txt = body === undefined ? '' : JSON.stringify(body);
  const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json', ...extra };
  if (firma) {
    const digest = 'SHA-256=' + b64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt))));
    const date = new Date().toUTCString();
    const msg = `(request-target): ${method.toLowerCase()} ${path}\nhost: ${host}\ndate: ${date}\ndigest: ${digest}`;
    const key = await crypto.subtle.importKey('pkcs8', unb64(firma.privata), ALG, false, ['sign']);
    const sig = b64(new Uint8Array(await crypto.subtle.sign(ALG, key, new TextEncoder().encode(msg))));
    Object.assign(headers, { Host: host, Date: date, Digest: digest,
      Authorization: `Signature keyId="${firma.keyId}", algorithm="rsa-sha256", headers="(request-target) host date digest", signature="${sig}"` });
  }
  const r = await fetchFn(`https://${host}${path}`, { method, headers, body: body === undefined ? undefined : txt });
  const t = await r.text();
  let data: any = null;
  try { data = t ? JSON.parse(t) : null; } catch { data = null; }
  return { ok: r.ok, status: r.status, data };
}

/** Riga del conto Satispay di un ente come la dà `dextera_satispay_conto` (chiave privata solo cifrata). */
export type ContoSp = { ente: string; key_id: string; chiave_cifrata: string; live: boolean };

// chiavi dell'ente (chiave di servizio del database) pronte per firmare
/**
 * Prepara la firma per il conto Satispay di un ente: legge KeyId e chiave cifrata e decifra la chiave privata.
 * @param env Lettore dei segreti: usa `SUPABASE_SERVICE_ROLE_KEY` e `PAYPAL_CHIAVE` (solo per nome).
 * @param ente Id dell'ente.
 * @returns `{conto, firma}` oppure `{errore}`: `dextera_satispay_chiave` (segreto mancante o che non decifra),
 *   `dextera_satispay_scollegato` (nessun conto o errore della RPC). Effetto collaterale: RPC `dextera_satispay_conto` con la chiave di servizio.
 * @throws Errori di rete di `fetchFn`.
 */
export async function contoFirma(env: Env, fetchFn: typeof fetch, ente: string): Promise<{ conto: ContoSp; firma: Firma } | { errore: string }> {
  const svc = env('SUPABASE_SERVICE_ROLE_KEY') || '';
  const chiave = env('PAYPAL_CHIAVE');
  if (!chiaveOk(chiave)) return { errore: 'dextera_satispay_chiave' };
  const c = await rpc(env, fetchFn, 'dextera_satispay_conto', { p_ente: ente }, svc, svc);
  if (c.error || !c.data) return { errore: 'dextera_satispay_scollegato' };
  let privata = '';
  try { privata = await decifraChiave(c.data.chiave_cifrata, chiave!, ente); } catch { return { errore: 'dextera_satispay_chiave' }; }
  return { conto: c.data as ContoSp, firma: { keyId: c.data.key_id, privata } };
}

// stato di un pagamento letto da Satispay (l'avviso non è firmato: si crede solo a questo) e, se accettato o annullato,
// registrato come per Stripe (dextera_stripe_evento è idempotente). rata: se data, il pagamento deve essere di quella rata.
/**
 * Rilegge un pagamento da Satispay (l'unica fonte creduta: l'avviso non è firmato) e registra l'esito.
 * @param live Modalità del conto.
 * @param firma Credenziali dell'ente.
 * @param id Id del pagamento Satispay.
 * @param rata Se data, `metadata.rata` (o `external_code`) del pagamento deve essere quella rata.
 * @returns `{stato, ricevuta?}` per ACCEPTED (rata pagata), `{stato: 'annullato'}` per CANCELED, `{stato: 'in_attesa'}` negli altri
 *   stati, oppure `{errore}`: `dextera_satispay_pagamento` (id non valido, 404, non TO_BUSINESS, rata diversa), `dextera_satispay`
 *   (altro errore di Satispay), `dextera_errore` (database).
 *   Effetti collaterali: `GET /g_business/v1/payments/<id>` firmata; RPC `dextera_stripe_evento` (tipo `pagato` o `scaduto`,
 *   idempotente) con la chiave di servizio.
 * @throws Errori di rete di `fetchFn`.
 */
export async function controlla(env: Env, fetchFn: typeof fetch, live: boolean, firma: Firma, id: string, rata: string | null) {
  if (!ID_SP.test(id)) return { errore: 'dextera_satispay_pagamento' };
  const g = await sp(fetchFn, live, firma, 'GET', `/g_business/v1/payments/${id}`);
  if (g.status === 404) return { errore: 'dextera_satispay_pagamento' };
  if (!g.ok) { console.error('Satispay pagamento:', g.status, g.data?.code); return { errore: 'dextera_satispay' }; }
  const p = g.data || {};
  const r = String(p.metadata?.rata || p.external_code || '');
  if (p.id !== id || p.type !== 'TO_BUSINESS' || (rata && r !== rata)) return { errore: 'dextera_satispay_pagamento' };
  const svc = env('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (p.status === 'ACCEPTED') {
    const e = await rpc(env, fetchFn, 'dextera_stripe_evento', { p: {
      tipo: 'pagato', sessione: 'satispay_' + id, payment_intent: 'satispay_' + id, importo_cent: Number(p.amount_unit),
      valuta: String(p.currency || '').toLowerCase(), live, rata: r || null,
    } }, svc, svc);
    if (e.error) { console.error('dextera_stripe_evento:', e.error.message); return { errore: 'dextera_errore' }; }
    return { stato: e.data?.stato || 'pagato', ricevuta: e.data?.ricevuta };
  }
  if (p.status === 'CANCELED') {
    const e = await rpc(env, fetchFn, 'dextera_stripe_evento', { p: { tipo: 'scaduto', sessione: 'satispay_' + id } }, svc, svc);
    if (e.error) { console.error('dextera_stripe_evento:', e.error.message); return { errore: 'dextera_errore' }; }
    return { stato: 'annullato' };
  }
  return { stato: 'in_attesa' };
}
