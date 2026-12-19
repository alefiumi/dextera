// Crea la sessione di pagamento di Stripe Checkout per una rata (file SQL 20261217090000_dextera_stripe.sql).
// L'app la chiama con il token dello studente: {rata, ritorno}.
// v0.215.0: rata di un ente collegato a Stripe (conto = acct_…): la sessione si crea sul suo account (Stripe-Account, direct charge)
// con la commissione di Dextera (application_fee_amount); l'account deve essere della modalità della chiave. Risposta {url} (pagina di pagamento di Stripe) oppure {errore: hint}.
// Segreti (pannello di Supabase → Edge Functions → Secrets): STRIPE_SECRET_KEY; facoltativo APP_URL (predefinito il sito pubblicato).
// SUPABASE_URL, SUPABASE_ANON_KEY e SUPABASE_SERVICE_ROLE_KEY li dà Supabase.
import { corsEnte, ritornoBase, form, keyMode, rpc, type Env } from '../_shared/stripe.ts';

/**
 * Edge Function `dextera-stripe-checkout`: sessione di Stripe Checkout per una rata (vedi il commento di testa).
 * @module
 */
const APP = 'https://alefiumi.github.io/dextera/';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Handler HTTP: `POST {rata, ritorno}`; `OPTIONS` per CORS (app, server locale o dominio di un ente, vedi `corsEnte`).
 * Autenticazione: `Authorization: Bearer <token dello studente>`; la rata la legge `dextera_rata_online` con quel token.
 * Invarianti: la modalità del gestionale (prova/vero) deve essere quella della chiave di Stripe, e per un ente anche quella del suo
 *   account; la commissione di Dextera vale solo sugli account degli enti ed è minore dell'importo; la sessione scade dopo 31 minuti.
 * @param req Richiesta HTTP.
 * @param env Lettore dei segreti: `STRIPE_SECRET_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, facoltativo `APP_URL`.
 * @param fetchFn `fetch` da usare.
 * @returns Response JSON: 200 `{url}` (pagina di Stripe), 200 `{url, riusata: true}` (sessione ancora aperta); errori `{errore}`:
 *   405 `metodo`, 503 `dextera_stripe_chiave`, 401 `dextera_accesso` o token rifiutato, 400 `dextera_trovata` o hint della rata,
 *   409 `dextera_stripe_modalita`, 502 `dextera_stripe`.
 * Effetti collaterali: RPC `dextera_rata_online` (token) e `dextera_stripe_sessione` (chiave di servizio; un errore va solo nei log);
 *   Stripe `POST /v1/checkout/sessions` (con `Stripe-Account` e `application_fee_amount` per gli enti, `Idempotency-Key` per minuto).
 * @throws Errori di rete di `fetchFn`.
 */
export async function handle(req: Request, env: Env, fetchFn: typeof fetch = fetch): Promise<Response> {
  const app = env('APP_URL') || APP;
  const { cors, origine } = await corsEnte(req, env, fetchFn, app);
  const out = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return out(405, { errore: 'metodo' });

  const secret = env('STRIPE_SECRET_KEY');
  const modoChiave = keyMode(secret);
  if (!modoChiave) return out(503, { errore: 'dextera_stripe_chiave' });
  const auth = req.headers.get('authorization') || '';
  const token = auth.replace(/^Bearer\s+/i, '');
  if (!token) return out(401, { errore: 'dextera_accesso' });
  let body: any = {};
  try { body = await req.json(); } catch { /* corpo vuoto */ }
  if (!UUID.test(String(body?.rata || ''))) return out(400, { errore: 'dextera_trovata' });

  // la rata, letta con il token dello studente (deve essere sua e da pagare)
  const anon = env('SUPABASE_ANON_KEY') || '';
  const r = await rpc(env, fetchFn, 'dextera_rata_online', { p_rata: body.rata }, token, anon);
  if (r.error) return out(r.error.code === '42501' || /JWT/i.test(r.error.message || '') ? 401 : 400, { errore: r.error.hint || 'dextera_errore' });
  const d = r.data;
  // la modalità scelta nel gestionale deve essere quella della chiave: con la prova accesa non si incassa mai per davvero
  if (d.modo !== modoChiave) return out(409, { errore: 'dextera_stripe_modalita' });
  const conto: string | null = typeof d.conto === 'string' && /^acct_[A-Za-z0-9]{6,60}$/.test(d.conto) ? d.conto : null;
  if (conto && !!d.conto_live !== (modoChiave === 'vero')) return out(409, { errore: 'dextera_stripe_modalita' });
  const fee = conto && Number.isInteger(d.commissione_cent) && d.commissione_cent > 0 && d.commissione_cent < d.importo_cent ? d.commissione_cent : 0;
  if (d.aperta?.url) return out(200, { url: d.aperta.url, riusata: true });

  // indirizzo di ritorno: solo il sito dell'app o il server locale delle prove
  const base = ritornoBase(body.ritorno, app, origine);
  const back = (esito: string) => `${base}?pagamento=${esito}&rata=${d.rata}`;

  const params = {
    mode: 'payment',
    locale: 'it',
    client_reference_id: d.rata,
    customer_email: d.email || undefined,
    expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
    success_url: back('ok'),
    cancel_url: back('annullato'),
    line_items: { 0: { quantity: 1, price_data: { currency: 'eur', unit_amount: d.importo_cent,
      product_data: { name: d.descrizione, description: d.ente ? `Iscrizione presso ${d.ente}` : undefined } } } },
    metadata: { rata: d.rata, user_id: d.user_id, iscrizione: d.iscrizione },
    payment_intent_data: { description: d.descrizione, metadata: { rata: d.rata, user_id: d.user_id },
      application_fee_amount: fee || undefined },
  };
  const s = await fetchFn('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secret}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      // due tocchi nello stesso minuto non creano due sessioni
      'Idempotency-Key': `dextera-${d.rata}-${d.importo_cent}-${conto || 'dx'}-${Math.floor(Date.now() / 60000)}`,
      ...(conto ? { 'Stripe-Account': conto } : {}),
    },
    body: form(params),
  });
  const ses: any = await s.json().catch(() => ({}));
  if (!s.ok || !ses.url) {
    console.error('Stripe:', s.status, ses?.error?.message);
    return out(502, { errore: 'dextera_stripe' });
  }
  // registrata con la chiave di servizio (se non riesce, il webhook la ricostruisce dai metadati)
  const svc = env('SUPABASE_SERVICE_ROLE_KEY') || '';
  const reg = await rpc(env, fetchFn, 'dextera_stripe_sessione',
    { p: { id: ses.id, rata: d.rata, user_id: d.user_id, importo_cent: d.importo_cent, live: !!ses.livemode, url: ses.url, scade: ses.expires_at,
      conto, commissione_cent: conto ? fee : null } }, svc, svc);
  if (reg.error) console.error('registrazione della sessione:', reg.error.message);
  return out(200, { url: ses.url });
}
