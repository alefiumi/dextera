// Pagamento di una rata con Satispay sul conto dell'ente (v0.220.0, file SQL 20270208090000_dextera_satispay.sql).
// L'app la chiama con il token dello studente:
//   {rata, ritorno}         → crea il pagamento sul conto Satispay dell'ente e risponde {url} (pagina di Satispay: QR sul computer,
//                              app Satispay sul telefono; un pagamento ancora aperto si riusa);
//   {rata, verifica: true}  → al ritorno nell'app (?pagamento=satispay&rata=…) rilegge da Satispay l'ultimo pagamento della rata:
//                              {stato: pagato | in_attesa | annullato | nessuno}.
// Satispay avvisa anche da sé ogni cambio di stato (dextera-satispay-webhook), anche se lo studente non torna nell'app.
// Segreti: PAYPAL_CHIAVE; facoltativo APP_URL. SUPABASE_URL, SUPABASE_ANON_KEY e SUPABASE_SERVICE_ROLE_KEY li dà Supabase.
import { corsEnte, ritornoBase, rpc, type Env } from '../_shared/stripe.ts';
import { contoFirma, controlla, ID_SP, sp } from '../_shared/satispay.ts';

/**
 * Edge Function `dextera-satispay-checkout`: pagamento di una rata con Satispay sul conto dell'ente (vedi il commento di testa).
 * @module
 */
const APP = 'https://alefiumi.github.io/dextera/';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PAGINA = /^https:\/\/([a-z0-9-]+\.)?online\.satispay\.com\//;

/**
 * Handler HTTP: `POST {rata, ritorno}` (crea il pagamento) oppure `POST {rata, verifica: true}` (rilegge l'ultimo); `OPTIONS` per CORS.
 * Autenticazione: `Authorization: Bearer <token dello studente>`; la rata la legge `dextera_rata_satispay` con quel token.
 * @param req Richiesta HTTP.
 * @param env Lettore dei segreti: `PAYPAL_CHIAVE`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, facoltativo `APP_URL`.
 * @param fetchFn `fetch` da usare.
 * @returns Response JSON: 200 `{url}` (pagina di Satispay, controllata con `PAGINA`), 200 `{url, riusata: true}`,
 *   200 `{stato: pagato | in_attesa | annullato | nessuno, ricevuta?}` o 409 `{errore}` con `verifica`;
 *   errori `{errore}`: 405 `metodo`, 401 `dextera_accesso` o token rifiutato, 400 `dextera_trovata` o hint della rata,
 *   503 errori del conto (`dextera_satispay_chiave`, `dextera_satispay_scollegato`), 409 `dextera_stripe_modalita`, 502 `dextera_satispay`.
 * Effetti collaterali: RPC `dextera_rata_satispay` (token), `dextera_satispay_conto` e `dextera_stripe_sessione` (chiave di servizio;
 *   un errore della registrazione va solo nei log); Satispay: `POST /g_business/v1/payments` firmata (flusso MATCH_CODE, callback verso
 *   dextera-satispay-webhook, `Idempotency-Key` per rata, importo e minuto) o lettura del pagamento con `controlla`.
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
  const verifica = body?.verifica === true;

  // la rata, letta con il token dello studente: deve essere sua, da pagare, di un'offerta che prevede Satispay
  const r = await rpc(env, fetchFn, 'dextera_rata_satispay', { p_rata: body.rata }, token, env('SUPABASE_ANON_KEY') || '');
  if (r.error) {
    if (verifica && r.error.hint === 'dextera_pagata') return out(200, { stato: 'pagato' });
    return out(r.error.code === '42501' || /JWT/i.test(r.error.message || '') ? 401 : 400, { errore: r.error.hint || 'dextera_errore' });
  }
  const d = r.data;
  const cf = await contoFirma(env, fetchFn, d.ente);
  if ('errore' in cf) return out(503, { errore: cf.errore });
  // la modalità del conto (Sandbox o Live) deve essere quella del pagamento online di Dextera (prova o vero)
  if (cf.conto.live !== (d.modo === 'vero')) return out(409, { errore: 'dextera_stripe_modalita' });

  if (verifica) {
    const id = String(d.ultimo || '').replace(/^satispay_/, '');
    if (!ID_SP.test(id)) return out(200, { stato: 'nessuno' });
    const c = await controlla(env, fetchFn, cf.conto.live, cf.firma, id, d.rata);
    return out('errore' in c ? 409 : 200, c);
  }

  if (d.aperta?.url) return out(200, { url: d.aperta.url, riusata: true });
  const base = ritornoBase(body.ritorno, app, origine);
  const hook = `${env('SUPABASE_URL')}/functions/v1/dextera-satispay-webhook?ente=${encodeURIComponent(d.ente)}&payment_id={uuid}`;
  const p = await sp(fetchFn, cf.conto.live, cf.firma, 'POST', '/g_business/v1/payments', {
    flow: 'MATCH_CODE', amount_unit: d.importo_cent, currency: 'EUR', external_code: d.rata,
    callback_url: hook, redirect_url: `${base}?pagamento=satispay&rata=${d.rata}`,
    metadata: { rata: d.rata, descrizione: String(d.descrizione || '').slice(0, 120) },
  }, { 'Idempotency-Key': `dextera-${d.rata}-${d.importo_cent}-${Math.floor(Date.now() / 60000)}` });
  const url: string | undefined = p.data?.redirect_url;
  if (!p.ok || !ID_SP.test(String(p.data?.id || '')) || !url || !PAGINA.test(url)) {
    console.error('Satispay pagamento:', p.status, p.data?.code);
    return out(502, { errore: 'dextera_satispay' });
  }
  // registrato accanto alle sessioni di Stripe (se non riesce, l'avviso di Satispay lo ricostruisce); Satispay lo tiene aperto 2 ore
  const svc = env('SUPABASE_SERVICE_ROLE_KEY') || '';
  const scade = Date.parse(p.data?.expire_date || '') || Date.now() + 2 * 3600 * 1000;
  const reg = await rpc(env, fetchFn, 'dextera_stripe_sessione', { p: {
    id: 'satispay_' + p.data.id, rata: d.rata, user_id: d.user_id, importo_cent: d.importo_cent, live: cf.conto.live, url,
    scade: Math.floor(scade / 1000),
  } }, svc, svc);
  if (reg.error) console.error('registrazione del pagamento:', reg.error.message);
  return out(200, { url });
}
