// Avvisi di PayPal dal conto di un ente (v0.219.0, file SQL 20270207090000_dextera_paypal.sql). L'indirizzo lo crea dextera-paypal-connect:
// …/functions/v1/dextera-paypal-webhook?ente=<id>. Va pubblicata senza il controllo del token (PayPal non ne ha uno): la sicurezza è la
// verifica della firma, chiesta a PayPal stesso (/v1/notifications/verify-webhook-signature) con le credenziali e il webhook_id dell'ente.
// Eventi: CHECKOUT.ORDER.APPROVED (cattura, se lo studente non è tornato nell'app), PAYMENT.CAPTURE.COMPLETED (rata pagata),
// PAYMENT.CAPTURE.DENIED (ordine non più valido), PAYMENT.CAPTURE.REFUNDED e REVERSED (solo il rimborso completo annulla il pagamento).
import { rpc, type Env } from '../_shared/stripe.ts';
import { cattura, contoToken, ENTE, ID_PP, pagato, pp } from '../_shared/paypal.ts';

/**
 * Edge Function `dextera-paypal-webhook`: avvisi di PayPal dal conto di un ente (vedi il commento di testa).
 * Autenticazione: nessun token; la firma la verifica PayPal stesso con le credenziali e il `webhook_id` dell'ente.
 * @module
 */
/** Risposta JSON con lo stato dato (senza CORS: la chiama solo PayPal). */
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/**
 * Handler HTTP: `POST ?ente=<id>` con l'evento di PayPal nel corpo.
 * Invariante: 2xx = evento accettato o da ignorare (PayPal non riprova); 5xx = errore temporaneo (PayPal riprova).
 * @param req Richiesta HTTP (intestazioni `paypal-auth-algo`, `paypal-cert-url`, `paypal-transmission-id`, `-sig`, `-time`).
 * @param env Lettore dei segreti: `PAYPAL_CHIAVE`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`.
 * @param fetchFn `fetch` da usare.
 * @returns 200 JSON con il risultato del database o della cattura, 200 `{ignorato: …}` (ente scollegato, id non valido, rimborso
 *   parziale, evento non gestito); testo semplice 405 `metodo`, 400 `ente` / `corpo non valido` / `firma non valida`,
 *   500 per errori del conto, di PayPal o del database.
 * Effetti collaterali: PayPal `POST /v1/notifications/verify-webhook-signature`; per CHECKOUT.ORDER.APPROVED la cattura (`cattura`);
 *   COMPLETED → RPC `dextera_stripe_evento` `pagato`; DENIED → `scaduto`; REFUNDED/REVERSED completi (cattura riletta con
 *   `GET /v2/payments/captures/<id>`) → `rimborsato`. RPC con la chiave di servizio.
 * @throws Errori di rete di `fetchFn`.
 */
export async function handle(req: Request, env: Env, fetchFn: typeof fetch = fetch): Promise<Response> {
  if (req.method !== 'POST') return new Response('metodo', { status: 405 });
  const ente = new URL(req.url).searchParams.get('ente') || '';
  if (!ENTE.test(ente)) return new Response('ente', { status: 400 });
  const body = await req.text();
  let ev: any;
  try { ev = JSON.parse(body); } catch { return new Response('corpo non valido', { status: 400 }); }

  const ct = await contoToken(env, fetchFn, ente);
  // ente scollegato: l'avviso non serve più (risposta 200, così PayPal non riprova)
  if ('errore' in ct) return ct.errore === 'dextera_paypal_scollegato' ? json(200, { ignorato: 'scollegato' }) : new Response(ct.errore, { status: 500 });
  const { conto, token } = ct;
  const h = (k: string) => req.headers.get(k) || '';
  const v = await pp(fetchFn, conto.live, token, 'POST', '/v1/notifications/verify-webhook-signature', {
    auth_algo: h('paypal-auth-algo'), cert_url: h('paypal-cert-url'), transmission_id: h('paypal-transmission-id'),
    transmission_sig: h('paypal-transmission-sig'), transmission_time: h('paypal-transmission-time'),
    webhook_id: conto.webhook_id, webhook_event: ev,
  });
  if (!v.ok || v.data?.verification_status !== 'SUCCESS') return new Response('firma non valida', { status: 400 });

  const o = ev?.resource || {};
  const svc = env('SUPABASE_SERVICE_ROLE_KEY') || '';
  const fine = (r: { data: any; error: any }) => {
    if (r.error) { console.error('dextera_stripe_evento:', r.error.message); return new Response('errore del database', { status: 500 }); }
    return json(200, r.data);
  };
  switch (ev?.event_type) {
    case 'CHECKOUT.ORDER.APPROVED': {
      if (!ID_PP.test(String(o.id || ''))) return json(200, { ignorato: 'ordine' });
      const c = await cattura(env, fetchFn, conto.live, token, o.id, null);
      // errore temporaneo: PayPal riprova; ordine rifiutato o non nostro: niente da fare
      return 'errore' in c && (c.errore === 'dextera_paypal' || c.errore === 'dextera_errore') ? new Response(c.errore, { status: 500 }) : json(200, c);
    }
    case 'PAYMENT.CAPTURE.COMPLETED': {
      const ordine = String(o.supplementary_data?.related_ids?.order_id || '');
      if (!ID_PP.test(ordine)) return json(200, { ignorato: 'ordine' });
      return fine(await pagato(env, fetchFn, o, ordine, conto.live));
    }
    case 'PAYMENT.CAPTURE.DENIED': {
      const ordine = String(o.supplementary_data?.related_ids?.order_id || '');
      if (!ID_PP.test(ordine)) return json(200, { ignorato: 'ordine' });
      return fine(await rpc(env, fetchFn, 'dextera_stripe_evento', { p: { tipo: 'scaduto', sessione: 'paypal_' + ordine } }, svc, svc));
    }
    case 'PAYMENT.CAPTURE.REFUNDED':
    case 'PAYMENT.CAPTURE.REVERSED': {
      // la risorsa è il rimborso: la cattura è nel collegamento «up»; si rilegge da PayPal per sapere se il rimborso è completo
      const up = (o.links || []).map((l: any) => String(l?.href || '').match(/\/v2\/payments\/captures\/([A-Z0-9]+)/)).find(Boolean);
      const capId = up ? up[1] : String(o.id || '');
      if (!ID_PP.test(capId)) return json(200, { ignorato: 'cattura' });
      const c = await pp(fetchFn, conto.live, token, 'GET', `/v2/payments/captures/${capId}`);
      if (!c.ok) return new Response('cattura non letta', { status: 500 });
      if (!['REFUNDED', 'REVERSED'].includes(c.data?.status)) return json(200, { ignorato: 'rimborso parziale' });
      return fine(await rpc(env, fetchFn, 'dextera_stripe_evento', { p: { tipo: 'rimborsato', payment_intent: 'paypal_' + capId, live: conto.live } }, svc, svc));
    }
  }
  return json(200, { ignorato: ev?.event_type ?? null });
}
