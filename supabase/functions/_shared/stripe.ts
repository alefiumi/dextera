// Funzioni in comune tra le due Edge Functions del pagamento online (dextera-stripe-checkout e dextera-stripe-webhook).
// Niente librerie: Stripe e Supabase si chiamano con fetch (API REST), la firma dei messaggi di Stripe si verifica con WebCrypto.

/** Lettore dei segreti e delle variabili della funzione (in produzione `Deno.env.get`, nelle prove un oggetto finto). */
export type Env = (k: string) => string | undefined;

// modalità della chiave di Stripe: sk_test_/rk_test_ = prova, sk_live_/rk_live_ = vero
/**
 * Modalità di una chiave di Stripe ricavata dal prefisso (la chiave non viene mai stampata).
 * @param key Chiave segreta o ristretta di Stripe (di solito il segreto `STRIPE_SECRET_KEY`), anche assente.
 * @returns `'prova'` per `sk_test_`/`rk_test_`, `'vero'` per `sk_live_`/`rk_live_`, `null` se manca o non è riconosciuta.
 */
export function keyMode(key: string | undefined): 'prova' | 'vero' | null {
  if (!key) return null;
  if (/^(sk|rk)_test_/.test(key)) return 'prova';
  if (/^(sk|rk)_live_/.test(key)) return 'vero';
  return null;
}

// corpo application/x-www-form-urlencoded con le chiavi annidate di Stripe (line_items[0][price_data][currency]=eur)
/**
 * Codifica un oggetto annidato nel formato `application/x-www-form-urlencoded` con le chiavi tra parentesi quadre usate da Stripe.
 * Invariante: i valori `undefined` e `null` si saltano; ogni altro valore non oggetto diventa stringa.
 * @param obj Oggetto da codificare (gli array si trattano come oggetti: indici come chiavi).
 * @param prefix Uso interno per la ricorsione: chiave del livello sopra.
 * @param out Uso interno per la ricorsione: coppie già codificate.
 * @returns Corpo della richiesta, coppie `chiave=valore` unite da `&`.
 */
export function form(obj: Record<string, unknown>, prefix = '', out: string[] = []): string {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === 'object') form(v as Record<string, unknown>, key, out);
    else out.push(encodeURIComponent(key) + '=' + encodeURIComponent(String(v)));
  }
  return out.join('&');
}

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
/** Confronto a tempo costante di due stringhe della stessa lunghezza (per le firme HMAC): vero solo se identiche. */
function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

// firma dell'intestazione Stripe-Signature: t=<secondi>,v1=<hmac sha256 di "t.corpo">[,v1=…]; tolleranza 5 minuti
/**
 * Verifica l'intestazione `Stripe-Signature` di un webhook: `t=<secondi>,v1=<HMAC-SHA256 esadecimale di "t.corpo">[,v1=…]`.
 * @param body Corpo grezzo della richiesta, esattamente come arrivato (non riserializzato).
 * @param header Valore dell'intestazione `Stripe-Signature`, anche assente.
 * @param secret Segreto di firma dell'endpoint (es. `STRIPE_WEBHOOK_SECRET`); vuoto = firma rifiutata.
 * @param now Ora attuale in secondi (iniettabile nelle prove).
 * @param tol Tolleranza in secondi fra `t` e `now` (predefinita 300 = 5 minuti, contro la ripetizione di vecchi messaggi).
 * @returns `true` se almeno una firma `v1` coincide e `t` è nella tolleranza. Nessuna chiamata esterna (solo WebCrypto).
 */
export async function verifySignature(body: string, header: string | null, secret: string, now = Date.now() / 1000, tol = 300): Promise<boolean> {
  if (!header || !secret) return false;
  const parts = header.split(',').map((p) => p.trim().split('='));
  const t = Number(parts.find((p) => p[0] === 't')?.[1]);
  const sigs = parts.filter((p) => p[0] === 'v1').map((p) => p[1] || '');
  if (!t || !sigs.length || Math.abs(now - t) > tol) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${t}.${body}`)));
  return sigs.some((s) => same(s, mac));
}

// firma con uno qualsiasi dei segreti dati (webhook dell'account di Dextera e webhook di Connect, eventi degli account degli enti)
/**
 * Come {@link verifySignature}, provando più segreti in ordine (endpoint dell'account di Dextera e endpoint di Connect degli enti).
 * @param secrets Segreti dei webhook; quelli vuoti o assenti si saltano.
 * @returns `true` alla prima firma valida.
 */
export async function verifyAny(body: string, header: string | null, secrets: (string | undefined)[], now = Date.now() / 1000): Promise<boolean> {
  for (const s of secrets) if (s && (await verifySignature(body, header, s, now))) return true;
  return false;
}

// id dell'utente dal token (già verificato dal database nella chiamata che lo usa): solo per il registro
/**
 * Legge il campo `sub` (id dell'utente) dal payload di un JWT senza verificarne la firma: va usato solo per il registro
 * (`da`), dopo che il database ha già accettato il token in un'altra chiamata.
 * @param token JWT dell'utente (senza `Bearer`).
 * @returns Id dell'utente oppure `null` se il token non si decodifica o non ha `sub`.
 */
export function tokenSub(token: string): string | null {
  try {
    const p = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return typeof p.sub === 'string' ? p.sub : null;
  } catch { return null; }
}

// chiamata a una funzione del database (PostgREST /rpc) con la chiave e il token dati
/**
 * Chiama una funzione del database con PostgREST (`POST <SUPABASE_URL>/rest/v1/rpc/<name>`).
 * Invariante: non lancia per gli errori HTTP (li restituisce in `error`); lancia solo se `fetchFn` fallisce (rete).
 * @param env Lettore delle variabili: usa `SUPABASE_URL`.
 * @param fetchFn `fetch` da usare (iniettabile nelle prove).
 * @param name Nome della funzione SQL (es. `dextera_stripe_evento`).
 * @param args Argomenti come oggetto JSON (null/undefined = `{}`).
 * @param token Token per `Authorization: Bearer`: quello dell'utente (permessi e RLS dell'utente) oppure la chiave di servizio.
 * @param key Valore dell'intestazione `apikey` (chiave anon o chiave di servizio).
 * @returns `{data, error: null}` se la risposta è 2xx, altrimenti `{data: null, error}` con l'oggetto d'errore di PostgREST
 *   (`code`, `message`, `hint`…) o `{message}` se il corpo non è JSON.
 * @throws Errore di rete di `fetchFn`.
 */
export async function rpc(env: Env, fetchFn: typeof fetch, name: string, args: unknown, token: string, key: string) {
  const r = await fetchFn(`${env('SUPABASE_URL')}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args ?? {}),
  });
  const txt = await r.text();
  let data: any = null;
  try { data = txt ? JSON.parse(txt) : null; } catch { data = txt; }
  return r.ok ? { data, error: null } : { data: null, error: (data && typeof data === 'object' ? data : { message: String(data) }) as any };
}

// origini da cui l'app chiama la funzione (CORS): il sito pubblicato e il server locale delle prove
/**
 * Intestazioni CORS per le funzioni chiamate dall'app (solo POST e OPTIONS).
 * @param origin Intestazione `Origin` della richiesta.
 * @param appUrl Indirizzo dell'app pubblicata (es. `APP_URL`); deve essere un URL valido, altrimenti `new URL` lancia.
 * @returns `Access-Control-Allow-Origin` = l'origine se è quella dell'app o `http://localhost`/`127.0.0.1`, altrimenti l'origine dell'app.
 */
export function corsHeaders(origin: string | null, appUrl: string): Record<string, string> {
  const pub = new URL(appUrl).origin;
  const ok = origin && (origin === pub || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));
  return {
    'Access-Control-Allow-Origin': ok ? origin! : pub,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

// v0.220.0: anche il dominio proprio di un ente (dextera_enti.dominio, es. edu.aba2020.it) può chiamare le funzioni di pagamento:
// prima il browser bloccava la richiesta (CORS) e «Acquista» o «Paga» dal dominio dell'ente non aprivano il pagamento.
// Il dominio si controlla con dextera_ente_dominio (pubblica, chiave anon). Risultato: le intestazioni CORS e l'origine ammessa
// (l'app pubblicata, il server locale delle prove o il dominio dell'ente), che vale anche come indirizzo di ritorno dopo il pagamento.
/**
 * @param req Richiesta (si legge `Origin`).
 * @param env Lettore delle variabili: usa `SUPABASE_URL` e `SUPABASE_ANON_KEY`.
 * @param fetchFn `fetch` da usare.
 * @param appUrl Indirizzo dell'app pubblicata.
 * @returns `{cors, origine}`: intestazioni CORS e origine ammessa (`null` se nessuna). Un errore della RPC vale come dominio non ammesso.
 *   Effetto collaterale: per un'origine https sconosciuta, RPC `dextera_ente_dominio` con la chiave anon.
 */
export async function corsEnte(req: Request, env: Env, fetchFn: typeof fetch, appUrl: string) {
  const origin = req.headers.get('origin');
  let ok: string | null = null;
  if (origin) {
    if (origin === new URL(appUrl).origin || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) ok = origin;
    else {
      const m = origin.match(/^https:\/\/(([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,})$/);
      if (m && m[1].length <= 120) {
        const anon = env('SUPABASE_ANON_KEY') || '';
        const d = await rpc(env, fetchFn, 'dextera_ente_dominio', { p_host: m[1] }, anon, anon).catch(() => ({ data: null, error: true }));
        if (!d.error && d.data && typeof d.data === 'object') ok = origin;
      }
    }
  }
  const cors = corsHeaders(ok, appUrl);
  if (ok) cors['Access-Control-Allow-Origin'] = ok;
  return { cors, origine: ok };
}

// indirizzo di ritorno dopo il pagamento: quello mandato dall'app se è dell'app pubblicata, del server locale o dell'origine ammessa
/**
 * Indirizzo di ritorno dopo il pagamento, scelto fra quelli sicuri (niente redirect verso siti estranei).
 * @param rit Indirizzo mandato dall'app (qualunque valore; non stringa = ignorato).
 * @param appUrl Indirizzo dell'app pubblicata, usato anche come ripiego.
 * @param origine Origine ammessa da {@link corsEnte} (dominio dell'ente), oppure `null`.
 * @returns `origin + pathname` di `rit` (senza query né frammento) se comincia con l'app, con il server locale o con l'origine ammessa;
 *   altrimenti `appUrl`.
 */
export function ritornoBase(rit: unknown, appUrl: string, origine: string | null): string {
  const r = typeof rit === 'string' ? rit : '';
  if (r.startsWith(appUrl) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(r) || (origine && r.startsWith(origine + '/'))) {
    try { const u = new URL(r); return u.origin + u.pathname; } catch { /* sotto */ }
  }
  return appUrl;
}
