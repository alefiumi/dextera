// Funzioni in comune tra le tre Edge Functions di Satispay (v0.220.0, file SQL 20270208090000_dextera_satispay.sql):
// dextera-satispay-connect (il referente collega il conto Satispay Business dell'ente), dextera-satispay-checkout (lo studente paga una rata)
// e dextera-satispay-webhook (avvisi di Satispay). Niente librerie: l'API g_business di Satispay si chiama con fetch, firme e cifratura con WebCrypto.
// Ogni ente ha la sua coppia di chiavi RSA, registrata su Satispay con un codice di attivazione generato da Satispay Business: i soldi vanno
// sul suo conto. La chiave privata si salva nel database solo cifrata con AES-GCM (segreto PAYPAL_CHIAVE, lo stesso di PayPal), legata all'ente.
// Firma delle richieste: https://developers.satispay.com/reference/sign-the-string ((request-target) host date digest, rsa-sha256).
import { rpc, type Env } from './stripe.ts';
import { chiaveOk, cifra, decifra } from './paypal.ts';

export const spHost = (live: boolean) => (live ? 'authservices.satispay.com' : 'staging.authservices.satispay.com');
export const ID_SP = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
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
export async function nuoveChiavi(bits = 4096): Promise<{ pubblica: string; privata: string }> {
  const k = await crypto.subtle.generateKey({ ...ALG, modulusLength: bits, publicExponent: new Uint8Array([1, 0, 1]) }, true, ['sign', 'verify']);
  return {
    pubblica: pem('PUBLIC KEY', await crypto.subtle.exportKey('spki', k.publicKey)),
    privata: b64(new Uint8Array(await crypto.subtle.exportKey('pkcs8', k.privateKey))),
  };
}
export const cifraChiave = (privata: string, chiave: string, ente: string) => cifra(privata, chiave, aad(ente));
export const decifraChiave = (s: string, chiave: string, ente: string) => decifra(s, chiave, aad(ente));

export type Firma = { keyId: string; privata: string };

// chiamata firmata all'API di Satispay; senza firma solo per registrare la chiave (authentication_keys)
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

export type ContoSp = { ente: string; key_id: string; chiave_cifrata: string; live: boolean };

// chiavi dell'ente (chiave di servizio del database) pronte per firmare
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
