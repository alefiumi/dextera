// Riceve gli avvisi di Stripe (webhook) e li passa al database (dextera_stripe_evento, solo con la chiave di servizio).
// Va pubblicata senza il controllo del token (Stripe non ne ha uno): la sicurezza è la firma, verificata con STRIPE_WEBHOOK_SECRET.
// Eventi da scegliere nel pannello di Stripe: checkout.session.completed, checkout.session.async_payment_succeeded,
// checkout.session.async_payment_failed, checkout.session.expired, charge.refunded.
import { rpc, verifySignature, type Env } from '../_shared/stripe.ts';

export async function handle(req: Request, env: Env, fetchFn: typeof fetch = fetch): Promise<Response> {
  if (req.method !== 'POST') return new Response('metodo', { status: 405 });
  const body = await req.text();
  if (!(await verifySignature(body, req.headers.get('stripe-signature'), env('STRIPE_WEBHOOK_SECRET') || ''))) {
    return new Response('firma non valida', { status: 400 });
  }
  let ev: any;
  try { ev = JSON.parse(body); } catch { return new Response('corpo non valido', { status: 400 }); }
  const o = ev?.data?.object || {};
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
  const svc = env('SUPABASE_SERVICE_ROLE_KEY') || '';
  const r = await rpc(env, fetchFn, 'dextera_stripe_evento', { p }, svc, svc);
  if (r.error) {
    // errore: Stripe riprova più tardi
    console.error('dextera_stripe_evento:', r.error.message);
    return new Response('errore del database', { status: 500 });
  }
  return new Response(JSON.stringify(r.data), { status: 200, headers: { 'Content-Type': 'application/json' } });
}
