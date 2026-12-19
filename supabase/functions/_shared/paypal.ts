// Funzioni in comune tra le tre Edge Functions di PayPal (v0.219.0, file SQL 20270207090000_dextera_paypal.sql):
// dextera-paypal-connect (il referente collega il conto PayPal Business dell'ente), dextera-paypal-checkout (lo studente paga una rata)
// e dextera-paypal-webhook (avvisi di PayPal). Niente librerie: l'API REST di PayPal si chiama con fetch, la cifratura è WebCrypto.
// Ogni ente usa le credenziali della propria app REST di PayPal (Client ID e Secret, Sandbox o Live): i soldi vanno sul suo conto.
// Il Secret si salva nel database solo cifrato con AES-GCM (segreto PAYPAL_CHIAVE delle Edge Functions: 32 byte in base64,
// per esempio `openssl rand -base64 32`), legato all'id dell'ente: chi leggesse il database non avrebbe il Secret.
import { rpc, type Env } from './stripe.ts';

/**
 * Indirizzo base dell'API REST di PayPal.
 * @param live `true` = Live, `false` = Sandbox.
 */
export const ppApi = (live: boolean) => (live ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com');
export const ID_PP = /^[A-Z0-9]{8,40}$/; // ordini e catture di PayPal
/** Formato ammesso per l'id di un ente nei parametri delle funzioni di PayPal e Satispay. */
export const ENTE = /^[A-Za-z0-9_-]{1,64}$/;
/** Eventi per cui dextera-paypal-connect registra il webhook sul conto dell'ente (gestiti da dextera-paypal-webhook). */
export const EVENTI = ['CHECKOUT.ORDER.APPROVED', 'PAYMENT.CAPTURE.COMPLETED', 'PAYMENT.CAPTURE.DENIED',
  'PAYMENT.CAPTURE.REFUNDED', 'PAYMENT.CAPTURE.REVERSED'];

// gettone di accesso dell'app REST dell'ente (null se le credenziali non valgono)
/**
 * Chiede a PayPal un gettone OAuth (client_credentials) per l'app REST dell'ente.
 * @param fetchFn `fetch` da usare.
 * @param live Modalità del conto (Live o Sandbox).
 * @param id Client ID dell'app REST dell'ente.
 * @param secret Secret in chiaro (già decifrato): resta in memoria, non si registra.
 * @returns Il gettone d'accesso oppure `null` se PayPal rifiuta le credenziali o non risponde con JSON.
 * @throws Errore di rete di `fetchFn`. Chiamata esterna: `POST /v1/oauth2/token`.
 */
export async function ppToken(fetchFn: typeof fetch, live: boolean, id: string, secret: string): Promise<string | null> {
  const r = await fetchFn(`${ppApi(live)}/v1/oauth2/token`, {
    method: 'POST',
    headers: { Authorization: 'Basic ' + btoa(`${id}:${secret}`), 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=client_credentials',
  });
  const j: any = await r.json().catch(() => ({}));
  return r.ok && typeof j.access_token === 'string' ? j.access_token : null;
}

// chiamata all'API REST di PayPal con il gettone; reqId = PayPal-Request-Id (stessa richiesta ripetuta = stesso risultato)
/**
 * Chiamata generica all'API REST di PayPal con il gettone dell'ente.
 * @param method Metodo HTTP.
 * @param path Percorso dell'API (es. `/v2/checkout/orders`).
 * @param body Corpo JSON facoltativo.
 * @param reqId Valore di `PayPal-Request-Id`: la stessa richiesta ripetuta con lo stesso id non crea doppioni.
 * @returns `{ok, status, data}`; `data` è null se il corpo è vuoto o non JSON. Non lancia per gli errori HTTP.
 * @throws Errore di rete di `fetchFn`.
 */
export async function pp(fetchFn: typeof fetch, live: boolean, token: string, method: string, path: string, body?: unknown, reqId?: string) {
  const r = await fetchFn(`${ppApi(live)}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(reqId ? { 'PayPal-Request-Id': reqId } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const txt = await r.text();
  let data: any = null;
  try { data = txt ? JSON.parse(txt) : null; } catch { data = null; }
  return { ok: r.ok, status: r.status, data };
}

// ---------- cifratura del Secret ----------
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
/**
 * Controlla il formato del segreto `PAYPAL_CHIAVE` (usato anche per Satispay).
 * @param chiave Valore del segreto, anche assente.
 * @returns `true` se è base64 valido di esattamente 32 byte (chiave AES-256).
 */
export function chiaveOk(chiave: string | undefined): boolean {
  try { return !!chiave && unb64(chiave).length === 32; } catch { return false; }
}
const chiaveAes = (chiave: string) => crypto.subtle.importKey('raw', unb64(chiave), 'AES-GCM', false, ['encrypt', 'decrypt']);
/**
 * Cifra un testo con AES-GCM (IV casuale di 12 byte). L'id dell'ente è il dato aggiuntivo autenticato: il testo cifrato
 * di un ente non si decifra con l'id di un altro.
 * @param testo Testo in chiaro (Secret di PayPal o chiave privata di Satispay).
 * @param chiave Segreto `PAYPAL_CHIAVE` (32 byte in base64; controllare prima con {@link chiaveOk}).
 * @param ente Dato aggiuntivo (id dell'ente, o `satispay:<ente>` per Satispay).
 * @returns `v1.<iv in base64>.<testo cifrato in base64>`.
 * @throws Se la chiave non è valida per WebCrypto.
 */
export async function cifra(testo: string, chiave: string, ente: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(ente) }, await chiaveAes(chiave),
    new TextEncoder().encode(testo));
  return `v1.${b64(iv)}.${b64(new Uint8Array(ct))}`;
}
/**
 * Decifra il formato prodotto da {@link cifra}.
 * @param s Testo cifrato `v1.<iv>.<ct>`.
 * @param chiave Segreto `PAYPAL_CHIAVE`.
 * @param ente Lo stesso dato aggiuntivo usato per cifrare.
 * @returns Il testo in chiaro.
 * @throws `Error('formato')` se il formato non è `v1`; errore di WebCrypto se chiave, ente o dati non corrispondono.
 */
export async function decifra(s: string, chiave: string, ente: string): Promise<string> {
  const [v, iv, ct] = String(s || '').split('.');
  if (v !== 'v1' || !iv || !ct) throw new Error('formato');
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv), additionalData: new TextEncoder().encode(ente) },
    await chiaveAes(chiave), unb64(ct));
  return new TextDecoder().decode(pt);
}

// ---------- conto dell'ente e pagamenti ----------
/** Riga del conto PayPal di un ente come la dà `dextera_paypal_conto` (Secret solo cifrato). */
export type Conto = { ente: string; client_id: string; secret_cifrato: string; live: boolean; webhook_id: string };

// credenziali dell'ente (chiave di servizio) e gettone di accesso; null se l'ente non è collegato o le credenziali non valgono più
/**
 * Prepara il conto PayPal di un ente: legge le credenziali, decifra il Secret e ottiene il gettone OAuth.
 * @param env Lettore dei segreti: usa `SUPABASE_SERVICE_ROLE_KEY` e `PAYPAL_CHIAVE` (solo per nome; mai stampati).
 * @param fetchFn `fetch` da usare.
 * @param ente Id dell'ente.
 * @returns `{conto, token}` oppure `{errore}` con `dextera_paypal_chiave` (segreto mancante, malformato o che non decifra),
 *   `dextera_paypal_scollegato` (nessun conto o errore della RPC), `dextera_paypal_credenziali` (PayPal rifiuta le credenziali).
 *   Effetti collaterali: RPC `dextera_paypal_conto` con la chiave di servizio; chiamata OAuth a PayPal.
 * @throws Errori di rete di `fetchFn`.
 */
export async function contoToken(env: Env, fetchFn: typeof fetch, ente: string): Promise<{ conto: Conto; token: string } | { errore: string }> {
  const svc = env('SUPABASE_SERVICE_ROLE_KEY') || '';
  const chiave = env('PAYPAL_CHIAVE');
  if (!chiaveOk(chiave)) return { errore: 'dextera_paypal_chiave' };
  const c = await rpc(env, fetchFn, 'dextera_paypal_conto', { p_ente: ente }, svc, svc);
  if (c.error || !c.data) return { errore: 'dextera_paypal_scollegato' };
  let secret = '';
  try { secret = await decifra(c.data.secret_cifrato, chiave!, ente); } catch { return { errore: 'dextera_paypal_chiave' }; }
  const token = await ppToken(fetchFn, !!c.data.live, c.data.client_id, secret);
  if (!token) return { errore: 'dextera_paypal_credenziali' };
  return { conto: c.data as Conto, token };
}

// pagamento arrivato (cattura completata): la rata si segna pagata con la ricevuta, come con Stripe (dextera_stripe_evento è idempotente)
/**
 * Registra come pagata la rata di una cattura PayPal completata, con lo stesso evento di Stripe.
 * Invariante: `dextera_stripe_evento` è idempotente (avviso e ritorno nell'app possono arrivare tutti e due).
 * @param cap Cattura di PayPal (`id`, `amount.value`, `amount.currency_code`, `custom_id` = id della rata).
 * @param ordine Id dell'ordine PayPal (sessione `paypal_<ordine>`).
 * @param live Modalità del conto.
 * @returns Il risultato di {@link rpc} (`data.stato`, `data.ricevuta`), oppure `{data: null, error}` se gli id non hanno il formato
 *   di PayPal. Effetto collaterale: RPC `dextera_stripe_evento` (tipo `pagato`) con la chiave di servizio: rata pagata e ricevuta.
 */
export async function pagato(env: Env, fetchFn: typeof fetch, cap: any, ordine: string, live: boolean) {
  const svc = env('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!ID_PP.test(String(cap?.id || '')) || !ID_PP.test(ordine)) return { data: null, error: { message: 'cattura non valida' } };
  return rpc(env, fetchFn, 'dextera_stripe_evento', { p: {
    tipo: 'pagato', sessione: 'paypal_' + ordine, payment_intent: 'paypal_' + cap.id,
    importo_cent: Math.round(Number(cap?.amount?.value) * 100), valuta: String(cap?.amount?.currency_code || '').toLowerCase(),
    live, rata: cap?.custom_id || null,
  } }, svc, svc);
}

// cattura di un ordine approvato dallo studente: dall'app al ritorno da PayPal e, se l'app non torna, dall'avviso CHECKOUT.ORDER.APPROVED.
// rata: se data, l'ordine deve essere di quella rata. Risultato: {stato: pagato | in_attesa | …} oppure {errore}
/**
 * Cattura un ordine approvato dallo studente e, se completato, registra il pagamento con {@link pagato}.
 * Idempotente: `PayPal-Request-Id` = `dextera-cattura-<ordine>`; un ordine già catturato si rilegge.
 * @param live Modalità del conto.
 * @param token Gettone OAuth dell'ente.
 * @param ordine Id dell'ordine PayPal.
 * @param rata Se data, il `custom_id` della cattura deve essere quella rata.
 * @returns `{stato: 'pagato' | stato del database, ricevuta?}`, `{stato: 'in_attesa'}` per una cattura PENDING, oppure `{errore}`:
 *   `dextera_paypal_ordine` (id non valido, nessuna cattura, rata diversa), `dextera_paypal_rifiutato` (carta rifiutata, serve
 *   un'azione del pagatore, stato non COMPLETED), `dextera_paypal` (altro errore di PayPal), `dextera_errore` (database).
 *   Chiamate esterne: `POST /v2/checkout/orders/<ordine>/capture`, eventualmente `GET /v2/checkout/orders/<ordine>`.
 * @throws Errori di rete di `fetchFn`.
 */
export async function cattura(env: Env, fetchFn: typeof fetch, live: boolean, token: string, ordine: string, rata: string | null) {
  if (!ID_PP.test(ordine)) return { errore: 'dextera_paypal_ordine' };
  const c = await pp(fetchFn, live, token, 'POST', `/v2/checkout/orders/${ordine}/capture`, {}, `dextera-cattura-${ordine}`);
  let o = c.data;
  if (!c.ok) {
    const issues: string[] = (c.data?.details || []).map((d: any) => d?.issue);
    if (issues.includes('ORDER_ALREADY_CAPTURED')) o = (await pp(fetchFn, live, token, 'GET', `/v2/checkout/orders/${ordine}`)).data;
    else if (issues.includes('INSTRUMENT_DECLINED') || issues.includes('PAYER_ACTION_REQUIRED')) return { errore: 'dextera_paypal_rifiutato' };
    else { console.error('PayPal cattura:', c.status, c.data?.name); return { errore: 'dextera_paypal' }; }
  }
  const pu = o?.purchase_units?.[0];
  const cap = pu?.payments?.captures?.[0];
  const cid = cap?.custom_id || pu?.custom_id;
  if (!cap || (rata && cid !== rata)) return { errore: 'dextera_paypal_ordine' };
  if (cap.status === 'PENDING') return { stato: 'in_attesa' };
  if (cap.status !== 'COMPLETED') return { errore: 'dextera_paypal_rifiutato' };
  const r = await pagato(env, fetchFn, { ...cap, custom_id: cid }, ordine, live);
  if (r.error) { console.error('dextera_stripe_evento:', r.error.message); return { errore: 'dextera_errore' }; }
  return { stato: r.data?.stato || 'pagato', ricevuta: r.data?.ricevuta };
}
