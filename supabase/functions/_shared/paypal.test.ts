// deno test supabase/functions/_shared/paypal.test.ts — le tre Edge Functions di PayPal con PayPal e Supabase finti (v0.219.0)
import { handle as connect } from '../dextera-paypal-connect/handler.ts';
import { handle as checkout } from '../dextera-paypal-checkout/handler.ts';
import { handle as webhook } from '../dextera-paypal-webhook/handler.ts';
import { cifra, decifra } from './paypal.ts';

const CHIAVE = btoa(String.fromCharCode(...new Uint8Array(32).fill(9)));
const CL = 'AbCdEfGhIjKlMnOpQrStUv123456', SEC = 'SeCrEt_0123456789abcdefghij';
const RATA = '11111111-2222-4333-8444-555555555555', ORD = '5O190127TN364715T', CAP = '3C679366HH908993F';
const env = (k: string) => ({ SUPABASE_URL: 'https://x.supabase.co', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'svc', PAYPAL_CHIAVE: CHIAVE } as Record<string, string>)[k];
const eq = (a: unknown, b: unknown, m: string) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`); };

// mondo finto: rpc di Supabase e API di PayPal; S.log raccoglie le chiamate
function mondo(o: { conto?: any; rata?: any; rataErr?: any; perm?: boolean; verifica?: string; cattura?: any; capStato?: string; hookEsiste?: boolean } = {}) {
  const S: any = { log: [] as any[], conto: o.conto === undefined ? null : o.conto, salvato: null };
  const f = (async (u: string | URL | Request, init?: RequestInit) => {
    const url = String(u), b = init?.body ? (String(init.body).startsWith('{') ? JSON.parse(String(init.body)) : String(init.body)) : null;
    const h = new Headers(init?.headers);
    S.log.push({ url, b, h: Object.fromEntries(h) });
    const J = (x: unknown, s = 200) => new Response(JSON.stringify(x), { status: s });
    const rpcN = url.match(/\/rest\/v1\/rpc\/(\w+)$/)?.[1];
    if (rpcN) {
      const svc = h.get('authorization') === 'Bearer svc';
      if (rpcN === 'dextera_ente_pagamenti') return o.perm === false ? J({ message: 'no', hint: 'dextera_permesso' }, 400) : J({ ente: 'aba', incassa: true, paypal: { collegato: !!S.conto } });
      if (rpcN === 'dextera_paypal_conto') return svc ? J(S.conto) : J({ message: 'permission denied' }, 401);
      if (rpcN === 'dextera_paypal_salva') { if (!svc) return J({}, 401); S.salvato = b.p; S.conto = b.p.tolto ? null : b.p; return J({ ok: true }); }
      if (rpcN === 'dextera_rata_paypal') return o.rataErr ? J(o.rataErr, 400) : J(o.rata ?? { rata: RATA, user_id: 'u1', importo_cent: 15000, modo: 'prova', descrizione: 'Corso – rata 1 di 2', ente: 'aba', ente_nome: 'ABA srl', aperta: null });
      if (rpcN === 'dextera_stripe_sessione' || rpcN === 'dextera_stripe_evento') return svc ? J({ ok: true, stato: b.p.tipo === 'rimborsato' ? 'rimborsato' : 'pagato' }) : J({}, 401);
      return J({ message: 'rpc ' + rpcN }, 404);
    }
    if (!url.startsWith('https://api-m.sandbox.paypal.com/') && !url.startsWith('https://api-m.paypal.com/')) return J({ message: 'host ' + url }, 500);
    const p = url.replace(/^https:\/\/api-m\.(sandbox\.)?paypal\.com/, '');
    if (p === '/v1/oauth2/token') return h.get('authorization') === 'Basic ' + btoa(`${CL}:${SEC}`) ? J({ access_token: 'A21tok' }) : J({ error: 'invalid_client' }, 401);
    if (h.get('authorization') !== 'Bearer A21tok') return J({ name: 'AUTHENTICATION_FAILURE' }, 401);
    if (p === '/v1/notifications/webhooks' && init?.method === 'POST') return o.hookEsiste ? J({ name: 'WEBHOOK_URL_ALREADY_EXISTS' }, 400) : J({ id: 'WH-NUOVO12345' }, 201);
    if (p === '/v1/notifications/webhooks') return J({ webhooks: [{ id: 'WH-VECCHIO123', url: 'https://x.supabase.co/functions/v1/dextera-paypal-webhook?ente=aba' }] });
    if (p.startsWith('/v1/notifications/webhooks/') && init?.method === 'DELETE') return new Response(null, { status: 204 });
    if (p === '/v1/notifications/verify-webhook-signature') return J({ verification_status: o.verifica || 'SUCCESS' });
    if (p === '/v2/checkout/orders') return J({ id: ORD, status: 'PAYER_ACTION_REQUIRED', links: [{ rel: 'payer-action', href: 'https://www.sandbox.paypal.com/checkoutnow?token=' + ORD }] });
    if (p === `/v2/checkout/orders/${ORD}/capture`) return o.cattura ? J(o.cattura, o.cattura.status ? 201 : 422)
      : J({ id: ORD, status: 'COMPLETED', purchase_units: [{ reference_id: RATA, payments: { captures: [{ id: CAP, status: 'COMPLETED', custom_id: RATA, amount: { currency_code: 'EUR', value: '150.00' } }] } }] }, 201);
    if (p === `/v2/payments/captures/${CAP}`) return J({ id: CAP, status: o.capStato || 'REFUNDED' });
    return J({ name: 'NOT_FOUND ' + p }, 404);
  }) as typeof fetch;
  return { S, f };
}
const post = (h: typeof connect, body: unknown, f: typeof fetch, q = '', headers: Record<string, string> = { authorization: 'Bearer tok' }) =>
  h(new Request('https://x.supabase.co/functions/v1/f' + q, { method: 'POST', headers: { ...headers, origin: 'http://localhost:8000' }, body: JSON.stringify(body) }), env, f);
const rpcs = (S: any) => S.log.filter((x: any) => x.url.includes('/rpc/')).map((x: any) => x.url.split('/').pop());
const conto = async () => ({ ente: 'aba', client_id: CL, secret_cifrato: await cifra(SEC, CHIAVE, 'aba'), live: false, webhook_id: 'WH-NUOVO12345' });

Deno.test('cifratura: legata all\'ente, mai in chiaro', async () => {
  const c = await cifra(SEC, CHIAVE, 'aba');
  eq([c.startsWith('v1.'), c.includes(SEC), await decifra(c, CHIAVE, 'aba')], [true, false, SEC], 'andata e ritorno');
  let err = false; try { await decifra(c, CHIAVE, 'atm'); } catch { err = true; }
  eq(err, true, 'con un altro ente non si decifra');
});

Deno.test('collega: credenziali controllate, avviso creato, Secret salvato cifrato', async () => {
  const { S, f } = mondo();
  const r = await post(connect, { ente: 'aba', client_id: CL, secret: SEC, live: false }, f);
  eq(r.status, 200, 'stato');
  eq([S.salvato.client_id, S.salvato.live, S.salvato.webhook_id, S.salvato.secret_cifrato.includes(SEC)], [CL, false, 'WH-NUOVO12345', false], 'salvato');
  eq(await decifra(S.salvato.secret_cifrato, CHIAVE, 'aba'), SEC, 'decifrabile');
  const hook = S.log.find((x: any) => x.url.endsWith('/v1/notifications/webhooks'));
  eq([hook.url.startsWith('https://api-m.sandbox.paypal.com'), hook.b.url, hook.b.event_types.length], [true, 'https://x.supabase.co/functions/v1/dextera-paypal-webhook?ente=aba', 5], 'avviso');
  eq(rpcs(S), ['dextera_ente_pagamenti', 'dextera_paypal_salva', 'dextera_ente_pagamenti'], 'chiamate');
  eq(S.log.find((x: any) => x.url.endsWith('dextera_paypal_salva')).h.authorization, 'Bearer svc', 'salva con la chiave di servizio');
});
Deno.test('collega: avviso già esistente si riusa; Live va su api-m.paypal.com', async () => {
  const { S, f } = mondo({ hookEsiste: true });
  eq((await post(connect, { ente: 'aba', client_id: CL, secret: SEC, live: true }, f)).status, 200, 'stato');
  eq([S.salvato.webhook_id, S.salvato.live, S.log.some((x: any) => x.url.startsWith('https://api-m.paypal.com/'))], ['WH-VECCHIO123', true, true], 'riuso');
});
Deno.test('collega: errori', async () => {
  let m = mondo({ perm: false });
  let r = await post(connect, { ente: 'aba', client_id: CL, secret: SEC }, m.f);
  eq([r.status, (await r.json()).errore, m.S.salvato], [403, 'dextera_permesso', null], 'senza permesso');
  m = mondo();
  r = await post(connect, { ente: 'aba', client_id: CL, secret: 'sbagliato_0123456789abcd' }, m.f);
  eq([r.status, (await r.json()).errore, m.S.salvato], [400, 'dextera_paypal_credenziali', null], 'credenziali sbagliate');
  r = await post(connect, { ente: 'aba', client_id: 'x', secret: SEC }, m.f);
  eq((await r.json()).errore, 'dextera_paypal_dati', 'Client ID non valido');
  r = await post(connect, { ente: 'aba', client_id: CL, secret: SEC }, m.f, '', {});
  eq(r.status, 401, 'senza token');
  r = await connect(new Request('https://x/f', { method: 'POST', headers: { authorization: 'Bearer t' }, body: JSON.stringify({ ente: 'aba', client_id: CL, secret: SEC }) }),
    (k) => (k === 'PAYPAL_CHIAVE' ? undefined : env(k)), m.f);
  eq((await r.json()).errore, 'dextera_paypal_chiave', 'senza PAYPAL_CHIAVE');
});
Deno.test('scollega: avviso tolto da PayPal e credenziali cancellate', async () => {
  const { S, f } = mondo({ conto: await conto() });
  eq((await post(connect, { ente: 'aba', scollega: true }, f)).status, 200, 'stato');
  eq([S.salvato.tolto, S.conto, S.log.some((x: any) => x.url.endsWith('/v1/notifications/webhooks/WH-NUOVO12345'))], [true, null, true], 'scollegato');
});

Deno.test('pagamento: ordine sul conto dell\'ente, registrato, url di PayPal', async () => {
  const { S, f } = mondo({ conto: await conto() });
  const r = await post(checkout, { rata: RATA, ritorno: 'http://localhost:8000/dextera/' }, f);
  const j = await r.json();
  eq([r.status, j.url], [200, 'https://www.sandbox.paypal.com/checkoutnow?token=' + ORD], 'url');
  const o = S.log.find((x: any) => x.url.endsWith('/v2/checkout/orders'));
  eq([o.b.purchase_units[0].amount, o.b.purchase_units[0].custom_id, o.b.payment_source.paypal.experience_context.return_url, !!o.h['paypal-request-id']],
    [{ currency_code: 'EUR', value: '150.00' }, RATA, `http://localhost:8000/dextera/?pagamento=paypal&rata=${RATA}`, true], 'ordine');
  const reg = S.log.find((x: any) => x.url.endsWith('dextera_stripe_sessione')).b.p;
  eq([reg.id, reg.importo_cent, reg.live], ['paypal_' + ORD, 15000, false], 'registrato');
  eq(S.log.find((x: any) => x.url.endsWith('dextera_rata_paypal')).h.authorization, 'Bearer tok', 'rata letta con il token dello studente');
});
Deno.test('pagamento: ordine aperto riusato; modalità diversa; ente scollegato', async () => {
  let m = mondo({ conto: await conto(), rata: { rata: RATA, importo_cent: 15000, modo: 'prova', ente: 'aba', aperta: { url: 'https://www.sandbox.paypal.com/checkoutnow?token=X' } } });
  eq((await (await post(checkout, { rata: RATA }, m.f)).json()).riusata, true, 'riuso');
  m = mondo({ conto: await conto(), rata: { rata: RATA, importo_cent: 15000, modo: 'vero', ente: 'aba' } });
  eq((await (await post(checkout, { rata: RATA }, m.f)).json()).errore, 'dextera_stripe_modalita', 'Sandbox con il pagamento vero');
  m = mondo({ conto: null });
  eq((await (await post(checkout, { rata: RATA }, m.f)).json()).errore, 'dextera_paypal_scollegato', 'scollegato');
  m = mondo({ conto: await conto(), rataErr: { message: 'x', hint: 'dextera_metodo' } });
  eq((await (await post(checkout, { rata: RATA }, m.f)).json()).errore, 'dextera_metodo', 'PayPal non previsto');
});
Deno.test('ritorno da PayPal: cattura e rata pagata', async () => {
  const { S, f } = mondo({ conto: await conto() });
  const j = await (await post(checkout, { rata: RATA, ordine: ORD }, f)).json();
  eq(j.stato, 'pagato', 'stato');
  const ev = S.log.find((x: any) => x.url.endsWith('dextera_stripe_evento')).b.p;
  eq(ev, { tipo: 'pagato', sessione: 'paypal_' + ORD, payment_intent: 'paypal_' + CAP, importo_cent: 15000, valuta: 'eur', live: false, rata: RATA }, 'evento');
  eq(S.log.find((x: any) => x.url.endsWith('/capture')).h['paypal-request-id'], 'dextera-cattura-' + ORD, 'cattura idempotente');
});
Deno.test('ritorno da PayPal: ordine di un\'altra rata, già catturato, già pagata, carta rifiutata', async () => {
  let m = mondo({ conto: await conto(), cattura: { id: ORD, status: 'COMPLETED', purchase_units: [{ payments: { captures: [{ id: CAP, status: 'COMPLETED', custom_id: 'altra', amount: { currency_code: 'EUR', value: '150.00' } }] } }] } });
  eq([(await (await post(checkout, { rata: RATA, ordine: ORD }, m.f)).json()).errore, rpcs(m.S).includes('dextera_stripe_evento')], ['dextera_paypal_ordine', false], 'altra rata');
  m = mondo({ conto: await conto(), rataErr: { message: 'x', hint: 'dextera_pagata' } });
  eq((await (await post(checkout, { rata: RATA, ordine: ORD }, m.f)).json()).stato, 'pagato', 'già pagata dall\'avviso');
  m = mondo({ conto: await conto(), cattura: { name: 'UNPROCESSABLE_ENTITY', details: [{ issue: 'INSTRUMENT_DECLINED' }] } });
  eq((await (await post(checkout, { rata: RATA, ordine: ORD }, m.f)).json()).errore, 'dextera_paypal_rifiutato', 'rifiutata');
  eq((await (await post(checkout, { rata: RATA, ordine: '../x' }, m.f)).json()).errore, 'dextera_paypal_ordine', 'ordine non valido');
});

const avviso = (ev: unknown, f: typeof fetch, q = '?ente=aba') => webhook(new Request('https://x.supabase.co/functions/v1/dextera-paypal-webhook' + q, {
  method: 'POST', body: JSON.stringify(ev), headers: { 'paypal-transmission-id': 't1', 'paypal-transmission-sig': 's', 'paypal-transmission-time': '2026-12-17T10:00:00Z',
    'paypal-cert-url': 'https://api.sandbox.paypal.com/v1/notifications/certs/CERT', 'paypal-auth-algo': 'SHA256withRSA' } }), env, f);
Deno.test('avviso: firma verificata da PayPal con il webhook dell\'ente', async () => {
  const { S, f } = mondo({ conto: await conto(), verifica: 'FAILURE' });
  const r = await avviso({ event_type: 'PAYMENT.CAPTURE.COMPLETED', resource: {} }, f);
  eq([r.status, rpcs(S).includes('dextera_stripe_evento')], [400, false], 'firma non valida');
  const v = S.log.find((x: any) => x.url.endsWith('/verify-webhook-signature')).b;
  eq([v.webhook_id, v.transmission_id, v.auth_algo, v.webhook_event.event_type], ['WH-NUOVO12345', 't1', 'SHA256withRSA', 'PAYMENT.CAPTURE.COMPLETED'], 'verifica');
});
Deno.test('avviso: cattura completata → rata pagata', async () => {
  const { S, f } = mondo({ conto: await conto() });
  const r = await avviso({ event_type: 'PAYMENT.CAPTURE.COMPLETED', resource: { id: CAP, status: 'COMPLETED', custom_id: RATA, amount: { currency_code: 'EUR', value: '150.00' },
    supplementary_data: { related_ids: { order_id: ORD } } } }, f);
  eq(r.status, 200, 'stato');
  eq(S.log.find((x: any) => x.url.endsWith('dextera_stripe_evento')).b.p.sessione, 'paypal_' + ORD, 'evento');
});
Deno.test('avviso: ordine approvato e studente non tornato → cattura', async () => {
  const { S, f } = mondo({ conto: await conto() });
  eq((await (await avviso({ event_type: 'CHECKOUT.ORDER.APPROVED', resource: { id: ORD } }, f)).json()).stato, 'pagato', 'catturato');
  eq(rpcs(S).includes('dextera_stripe_evento'), true, 'registrato');
});
Deno.test('avviso: rimborso completo sì, parziale no', async () => {
  let m = mondo({ conto: await conto() });
  const rimb = { event_type: 'PAYMENT.CAPTURE.REFUNDED', resource: { id: 'RF1234567890', links: [{ rel: 'up', href: `https://api.sandbox.paypal.com/v2/payments/captures/${CAP}` }] } };
  await avviso(rimb, m.f);
  eq(m.S.log.find((x: any) => x.url.endsWith('dextera_stripe_evento')).b.p, { tipo: 'rimborsato', payment_intent: 'paypal_' + CAP, live: false }, 'completo');
  m = mondo({ conto: await conto(), capStato: 'PARTIALLY_REFUNDED' });
  eq([(await (await avviso(rimb, m.f)).json()).ignorato, rpcs(m.S).includes('dextera_stripe_evento')], ['rimborso parziale', false], 'parziale');
});
Deno.test('avviso: ente scollegato o sconosciuto', async () => {
  const { f } = mondo({ conto: null });
  eq((await (await avviso({ event_type: 'PAYMENT.CAPTURE.COMPLETED' }, f)).json()).ignorato, 'scollegato', 'scollegato');
  eq((await avviso({}, f, '?ente=<x>')).status, 400, 'ente non valido');
});
