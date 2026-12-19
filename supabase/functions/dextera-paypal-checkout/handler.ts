// Pagamento di una rata con PayPal sul conto dell'ente (v0.219.0, file SQL 20270207090000_dextera_paypal.sql).
// L'app la chiama con il token dello studente:
//   {rata, ritorno}  → crea l'ordine sul conto PayPal dell'ente e risponde {url} (pagina di PayPal; un ordine ancora aperto si riusa);
//   {rata, ordine}   → al ritorno da PayPal (?pagamento=paypal&rata=…&token=<ordine>) cattura l'ordine approvato: {stato: pagato | in_attesa}.
// Se lo studente non torna nell'app, la cattura la fa dextera-paypal-webhook con l'avviso CHECKOUT.ORDER.APPROVED.
// Segreti: PAYPAL_CHIAVE; facoltativo APP_URL. SUPABASE_URL, SUPABASE_ANON_KEY e SUPABASE_SERVICE_ROLE_KEY li dà Supabase.
import { corsEnte, ritornoBase, rpc, type Env } from '../_shared/stripe.ts';
import { cattura, contoToken, ID_PP, pp } from '../_shared/paypal.ts';

/**
 * Edge Function `dextera-paypal-checkout`: pagamento di una rata con PayPal sul conto dell'ente (vedi il commento di testa).
 * @module
 */
const APP = 'https://alefiumi.github.io/dextera/';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Handler HTTP: `POST {rata, ritorno}` (crea l'ordine) oppure `POST {rata, ordine}` (cattura al ritorno); `OPTIONS` per CORS
 * (app, server locale o dominio di un ente, vedi `corsEnte`).
 * Autenticazione: `Authorization: Bearer <token dello studente>`; la rata la legge `dextera_rata_paypal` con quel token.
 * @param req Richiesta HTTP.
 * @param env Lettore dei segreti: `PAYPAL_CHIAVE`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, facoltativo `APP_URL`.
 * @param fetchFn `fetch` da usare.
 * @returns Response JSON: 200 `{url}` (pagina di PayPal), 200 `{url, riusata: true}` (ordine ancora aperto), 200 `{stato, ricevuta?}` o
 *   409 `{errore}` dalla cattura, 200 `{stato: 'pagato'}` se la rata risulta già pagata al ritorno;
 *   errori `{errore}`: 405 `metodo`, 401 `dextera_accesso` o token rifiutato, 400 `dextera_trovata` o hint della rata,
 *   502 `dextera_paypal_credenziali` / `dextera_paypal`, 503 altri errori del conto (`dextera_paypal_chiave`, `dextera_paypal_scollegato`),
 *   409 `dextera_stripe_modalita` (Sandbox/Live diverso da prova/vero).
 * Effetti collaterali: RPC `dextera_rata_paypal` (token dello studente), `dextera_paypal_conto` e `dextera_stripe_sessione` (chiave di
 *   servizio; un errore della registrazione va solo nei log); PayPal: OAuth, `POST /v2/checkout/orders` (`PayPal-Request-Id` per rata,
 *   importo e minuto) o cattura; con la cattura RPC `dextera_stripe_evento` (rata pagata e ricevuta).
 * @throws Errori di rete di `fetchFn`.
 */
export async function handle(req: Request, env: Env, fetchFn: typeof fetch = fetch): Promise<Response> {
  const app = env('APP_URL') || APP;
  const { cors, origine } = await corsEnte(req, env, fetchFn, app);
  const out = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return out(405, { errore: 'metodo' });

  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return out(401, { errore: 'dextera_accesso' });
  let body: any = {};
  try { body = await req.json(); } catch { /* corpo vuoto */ }
  if (!UUID.test(String(body?.rata || ''))) return out(400, { errore: 'dextera_trovata' });

  // la rata, letta con il token dello studente: deve essere sua, da pagare, di un'offerta che prevede PayPal
  const r = await rpc(env, fetchFn, 'dextera_rata_paypal', { p_rata: body.rata }, token, env('SUPABASE_ANON_KEY') || '');
  if (r.error) {
    // pagata nel frattempo (per esempio dall'avviso di PayPal arrivato prima del ritorno nell'app)
    if (body.ordine && r.error.hint === 'dextera_pagata') return out(200, { stato: 'pagato' });
    return out(r.error.code === '42501' || /JWT/i.test(r.error.message || '') ? 401 : 400, { errore: r.error.hint || 'dextera_errore' });
  }
  const d = r.data;
  const ct = await contoToken(env, fetchFn, d.ente);
  if ('errore' in ct) return out(ct.errore === 'dextera_paypal_credenziali' ? 502 : 503, { errore: ct.errore });
  // la modalità del conto (Sandbox o Live) deve essere quella del pagamento online di Dextera (prova o vero)
  if (ct.conto.live !== (d.modo === 'vero')) return out(409, { errore: 'dextera_stripe_modalita' });

  if (body.ordine !== undefined) {
    const c = await cattura(env, fetchFn, ct.conto.live, ct.token, String(body.ordine), d.rata);
    return out('errore' in c ? 409 : 200, c);
  }

  if (d.aperta?.url) return out(200, { url: d.aperta.url, riusata: true });
  const base = ritornoBase(body.ritorno, app, origine);
  const back = (esito: string) => `${base}?pagamento=${esito}&rata=${d.rata}`;
  const o = await pp(fetchFn, ct.conto.live, ct.token, 'POST', '/v2/checkout/orders', {
    intent: 'CAPTURE',
    purchase_units: [{
      reference_id: d.rata, custom_id: d.rata, description: d.descrizione,
      amount: { currency_code: 'EUR', value: (d.importo_cent / 100).toFixed(2) },
    }],
    payment_source: { paypal: { experience_context: {
      brand_name: d.ente_nome || undefined, locale: 'it-IT', shipping_preference: 'NO_SHIPPING', user_action: 'PAY_NOW',
      return_url: back('paypal'), cancel_url: back('annullato'),
    } } },
  }, `dextera-${d.rata}-${d.importo_cent}-${Math.floor(Date.now() / 60000)}`);
  const url: string | undefined = (o.data?.links || []).find((l: any) => l?.rel === 'payer-action' || l?.rel === 'approve')?.href;
  if (!o.ok || !ID_PP.test(String(o.data?.id || '')) || !url || !/^https:\/\/www\.(sandbox\.)?paypal\.com\//.test(url)) {
    console.error('PayPal ordine:', o.status, o.data?.name);
    return out(502, { errore: 'dextera_paypal' });
  }
  // registrato accanto alle sessioni di Stripe (se non riesce, l'avviso di PayPal lo ricostruisce)
  const svc = env('SUPABASE_SERVICE_ROLE_KEY') || '';
  const reg = await rpc(env, fetchFn, 'dextera_stripe_sessione', { p: {
    id: 'paypal_' + o.data.id, rata: d.rata, user_id: d.user_id, importo_cent: d.importo_cent, live: ct.conto.live, url,
    scade: Math.floor(Date.now() / 1000) + 3 * 3600,
  } }, svc, svc);
  if (reg.error) console.error('registrazione dell\'ordine:', reg.error.message);
  return out(200, { url });
}
