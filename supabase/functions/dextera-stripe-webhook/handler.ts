// Riceve gli avvisi di Stripe (webhook) e li passa al database (dextera_stripe_evento, solo con la chiave di servizio).
// Va pubblicata senza il controllo del token (Stripe non ne ha uno): la sicurezza è la firma, verificata con STRIPE_WEBHOOK_SECRET.
// Eventi da scegliere nel pannello di Stripe: checkout.session.completed, checkout.session.async_payment_succeeded,
// checkout.session.async_payment_failed, checkout.session.expired, charge.refunded.
// v0.215.0: un secondo endpoint di Stripe per gli eventi degli account collegati degli enti (Connect), con il suo segreto
// STRIPE_CONNECT_WEBHOOK_SECRET e gli stessi eventi più account.updated e account.application.deauthorized: i pagamenti delle offerte
// degli enti arrivano da lì (la sessione è sul loro account), lo stato dell'account aggiorna il gestionale.
import { rpc, verifyAny, type Env } from '../_shared/stripe.ts';

/**
 * Edge Function `dextera-stripe-webhook`: avvisi di Stripe dell'account di Dextera e degli account collegati (vedi il commento di testa).
 * @module
 */
/**
 * Handler HTTP: `POST` con l'evento di Stripe e l'intestazione `Stripe-Signature`.
 * Autenticazione: firma verificata con `STRIPE_WEBHOOK_SECRET` o `STRIPE_CONNECT_WEBHOOK_SECRET` (tolleranza 5 minuti).
 * Invariante: 2xx = niente da riprovare; 500 = errore del database (Stripe riprova).
 * @param req Richiesta HTTP.
 * @param env Lettore dei segreti: `STRIPE_WEBHOOK_SECRET`, `STRIPE_CONNECT_WEBHOOK_SECRET`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`.
 * @param fetchFn `fetch` da usare.
 * @returns 200 JSON con il risultato del database, 200 `{ignorato: <tipo>}` per eventi non gestiti o non pagati; testo semplice
 *   405 `metodo`, 400 `firma non valida` / `corpo non valido`, 500 `errore del database`.
 * Effetti collaterali (chiave di servizio): `account.updated` e `account.application.deauthorized` → RPC `dextera_ente_stripe_salva`;
 *   sessione completata e pagata o `async_payment_succeeded` → `dextera_stripe_evento` `pagato`; `expired` / `async_payment_failed` →
 *   `scaduto`; `charge.refunded` completo → `rimborsato`.
 */
export async function handle(req: Request, env: Env, fetchFn: typeof fetch = fetch): Promise<Response> {
  if (req.method !== 'POST') return new Response('metodo', { status: 405 });
  const body = await req.text();
  if (!(await verifyAny(body, req.headers.get('stripe-signature'), [env('STRIPE_WEBHOOK_SECRET'), env('STRIPE_CONNECT_WEBHOOK_SECRET')]))) {
    return new Response('firma non valida', { status: 400 });
  }
  let ev: any;
  try { ev = JSON.parse(body); } catch { return new Response('corpo non valido', { status: 400 }); }
  const o = ev?.data?.object || {};
  const svc = env('SUPABASE_SERVICE_ROLE_KEY') || '';
  // account degli enti: stato (pagamenti attivi) e scollegamento fatto dall'ente su Stripe
  const acc = ev?.type === 'account.updated' ? o.id : ev?.type === 'account.application.deauthorized' ? ev.account : null;
  if (acc) {
    const q = ev.type === 'account.updated'
      ? { account: acc, pronto: !!o.charges_enabled, nome: o.settings?.dashboard?.display_name || o.business_profile?.name || null }
      : { account: acc, tolto: true };
    const r = await rpc(env, fetchFn, 'dextera_ente_stripe_salva', { p: q }, svc, svc);
    if (r.error) { console.error('dextera_ente_stripe_salva:', r.error.message); return new Response('errore del database', { status: 500 }); }
    return new Response(JSON.stringify(r.data), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }
  let p: Record<string, unknown> | null = null;
  const sessione = (tipo: string) => ({ tipo, sessione: o.id, payment_intent: typeof o.payment_intent === 'string' ? o.payment_intent : o.payment_intent?.id,
    importo_cent: o.amount_total, valuta: o.currency, live: !!ev.livemode, rata: o.metadata?.rata || o.client_reference_id || null });
  switch (ev?.type) {
    case 'checkout.session.completed':
      // con i metodi lenti (bonifico SEPA…) il pagamento arriva dopo, con async_payment_succeeded
      if (o.payment_status === 'paid' || o.payment_status === 'no_payment_required') p = sessione('pagato');
      break;
    case 'checkout.session.async_payment_succeeded': p = sessione('pagato'); break;
    case 'checkout.session.async_payment_failed':
    case 'checkout.session.expired': p = sessione('scaduto'); break;
    case 'charge.refunded':
      // solo il rimborso completo annulla il pagamento della rata; uno parziale lo gestisce la segreteria
      if (o.refunded === true) p = { tipo: 'rimborsato', payment_intent: typeof o.payment_intent === 'string' ? o.payment_intent : o.payment_intent?.id, live: !!ev.livemode };
      break;
  }
  if (!p) return new Response(JSON.stringify({ ignorato: ev?.type ?? null }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  const r = await rpc(env, fetchFn, 'dextera_stripe_evento', { p }, svc, svc);
  if (r.error) {
    // errore: Stripe riprova più tardi
    console.error('dextera_stripe_evento:', r.error.message);
    return new Response('errore del database', { status: 500 });
  }
  return new Response(JSON.stringify(r.data), { status: 200, headers: { 'Content-Type': 'application/json' } });
}
