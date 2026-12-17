// Funzioni in comune tra le tre Edge Functions di PayPal (v0.219.0, file SQL 20270207090000_dextera_paypal.sql):
// dextera-paypal-connect (il referente collega il conto PayPal Business dell'ente), dextera-paypal-checkout (lo studente paga una rata)
// e dextera-paypal-webhook (avvisi di PayPal). Niente librerie: l'API REST di PayPal si chiama con fetch, la cifratura è WebCrypto.
// Ogni ente usa le credenziali della propria app REST di PayPal (Client ID e Secret, Sandbox o Live): i soldi vanno sul suo conto.
// Il Secret si salva nel database solo cifrato con AES-GCM (segreto PAYPAL_CHIAVE delle Edge Functions: 32 byte in base64,
// per esempio `openssl rand -base64 32`), legato all'id dell'ente: chi leggesse il database non avrebbe il Secret.
import { rpc, type Env } from './stripe.ts';

export const ppApi = (live: boolean) => (live ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com');
export const ID_PP = /^[A-Z0-9]{8,40}$/; // ordini e catture di PayPal
export const ENTE = /^[A-Za-z0-9_-]{1,64}$/;
export const EVENTI = ['CHECKOUT.ORDER.APPROVED', 'PAYMENT.CAPTURE.COMPLETED', 'PAYMENT.CAPTURE.DENIED',
  'PAYMENT.CAPTURE.REFUNDED', 'PAYMENT.CAPTURE.REVERSED'];

// gettone di accesso dell'app REST dell'ente (null se le credenziali non valgono)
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
export function chiaveOk(chiave: string | undefined): boolean {
  try { return !!chiave && unb64(chiave).length === 32; } catch { return false; }
}
const chiaveAes = (chiave: string) => crypto.subtle.importKey('raw', unb64(chiave), 'AES-GCM', false, ['encrypt', 'decrypt']);
export async function cifra(testo: string, chiave: string, ente: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(ente) }, await chiaveAes(chiave),
    new TextEncoder().encode(testo));
  return `v1.${b64(iv)}.${b64(new Uint8Array(ct))}`;
}
export async function decifra(s: string, chiave: string, ente: string): Promise<string> {
  const [v, iv, ct] = String(s || '').split('.');
  if (v !== 'v1' || !iv || !ct) throw new Error('formato');
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv), additionalData: new TextEncoder().encode(ente) },
    await chiaveAes(chiave), unb64(ct));
  return new TextDecoder().decode(pt);
}

// ---------- conto dell'ente e pagamenti ----------
export type Conto = { ente: string; client_id: string; secret_cifrato: string; live: boolean; webhook_id: string };

// credenziali dell'ente (chiave di servizio) e gettone di accesso; null se l'ente non è collegato o le credenziali non valgono più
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
