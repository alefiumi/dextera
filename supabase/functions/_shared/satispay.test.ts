// deno test supabase/functions/_shared/satispay.test.ts — le tre Edge Functions di Satispay con Satispay e Supabase finti (v0.220.0).
// Il Satispay finto controlla davvero la firma delle richieste con la chiave pubblica registrata (come fa Satispay).
import { handle as connect } from '../dextera-satispay-connect/handler.ts';
import { handle as checkout } from '../dextera-satispay-checkout/handler.ts';
import { handle as webhook } from '../dextera-satispay-webhook/handler.ts';
import { cifraChiave, decifraChiave, nuoveChiavi } from './satispay.ts';
import { cifra } from './paypal.ts';

const CHIAVE = btoa(String.fromCharCode(...new Uint8Array(32).fill(9)));
const RATA = '11111111-2222-4333-8444-555555555555', PID = '2ee5f6c7-f85d-45b7-8f1b-2a570a7002eb';
const KID = 'k'.repeat(30) + '4ekqhmf77q95deciis2frre12el393rteletbrg4rffqri3n58';
const env = (k: string) => ({ SUPABASE_URL: 'https://x.supabase.co', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'svc', PAYPAL_CHIAVE: CHIAVE } as Record<string, string>)[k];
const eq = (a: unknown, b: unknown, m: string) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`); };
const K = await nuoveChiavi(2048); // una coppia per tutte le prove (4096 bit nella funzione vera)
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const ALG = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };

async function firmaValida(pubPem: string, method: string, url: URL, h: Headers, body: string) {
  const m = (h.get('authorization') || '').match(/^Signature keyId="([^"]+)", algorithm="rsa-sha256", headers="\(request-target\) host date digest", signature="([^"]+)"$/);
  if (!m || m[1] !== KID) return false;
  const dig = 'SHA-256=' + btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body)))));
  if (h.get('digest') !== dig || h.get('host') !== url.host || !h.get('date') || Math.abs(Date.parse(h.get('date')!) - Date.now()) > 60000) return false;
  const msg = `(request-target): ${method.toLowerCase()} ${url.pathname}\nhost: ${url.host}\ndate: ${h.get('date')}\ndigest: ${dig}`;
  const der = unb64(pubPem.replace(/-----[A-Z ]+-----|\s/g, ''));
  const key = await crypto.subtle.importKey('spki', der, ALG, false, ['verify']);
  return crypto.subtle.verify(ALG, key, unb64(m[2]), new TextEncoder().encode(msg));
}

// mondo finto: rpc di Supabase e API di Satispay; S.log raccoglie le chiamate
function mondo(o: { conto?: any; rata?: any; rataErr?: any; perm?: boolean; incassa?: boolean; codice?: string; stato?: string; pagamento?: any } = {}) {
  const S: any = { log: [] as any[], conto: o.conto === undefined ? null : o.conto, salvato: null, pub: K.pubblica, firme: [] as boolean[] };
  const f = (async (u: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(u)), txt = init?.body ? String(init.body) : '', b = txt ? JSON.parse(txt) : null;
    const h = new Headers(init?.headers);
    S.log.push({ url: String(u), b, h: Object.fromEntries(h), method: init?.method || 'GET' });
    const J = (x: unknown, s = 200) => new Response(JSON.stringify(x), { status: s });
    const rpcN = url.pathname.match(/\/rest\/v1\/rpc\/(\w+)$/)?.[1];
    if (rpcN) {
      const svc = h.get('authorization') === 'Bearer svc';
      if (rpcN === 'dextera_ente_pagamenti') return o.perm === false ? J({ message: 'no', hint: 'dextera_permesso' }, 400) : J({ ente: 'aba', incassa: o.incassa ?? true, satispay: { collegato: !!S.conto } });
      if (rpcN === 'dextera_ente_dominio') return J(b.p_host === 'edu.aba2020.it' ? { id: 'aba' } : null);
      if (rpcN === 'dextera_satispay_conto') return svc ? J(S.conto) : J({ message: 'permission denied' }, 401);
      if (rpcN === 'dextera_satispay_salva') { if (!svc) return J({}, 401); S.salvato = b.p; S.conto = b.p.tolto ? null : b.p; return J({ ok: true }); }
      if (rpcN === 'dextera_rata_satispay') return o.rataErr ? J(o.rataErr, 400) : J(o.rata ?? { rata: RATA, user_id: 'u1', importo_cent: 6000, modo: 'prova', descrizione: 'Corso – rata 1 di 2', ente: 'aba', ente_nome: 'ABA srl', aperta: null, ultimo: null });
      if (rpcN === 'dextera_stripe_sessione' || rpcN === 'dextera_stripe_evento') return svc ? J({ ok: true, stato: b.p.tipo === 'scaduto' ? 'scaduto' : 'pagato', ricevuta: 'A-1' }) : J({}, 401);
      return J({ message: 'rpc ' + rpcN }, 404);
    }
    if (url.host !== 'staging.authservices.satispay.com' && url.host !== 'authservices.satispay.com') return J({ message: 'host ' + url.host }, 500);
    if (url.pathname === '/g_business/v1/authentication_keys') {
      if (h.get('authorization')) return J({ code: 1 }, 400);
      if (b.token !== (o.codice || 'AB12CD')) return J({ code: 41, message: 'Invalid activation code' }, 404);
      if (!/^-----BEGIN PUBLIC KEY-----\n[A-Za-z0-9+/=\n]+\n-----END PUBLIC KEY-----$/.test(b.public_key)) return J({ code: 2 }, 400);
      S.pub = b.public_key; return J({ key_id: KID });
    }
    const ok = await firmaValida(S.pub, init?.method || 'GET', url, h, txt);
    S.firme.push(ok);
    if (!ok) return J({ code: 34, message: 'Invalid signature' }, 401);
    if (url.pathname === '/g_business/v1/payments' && init?.method === 'POST')
      return J({ id: PID, status: 'PENDING', type: 'TO_BUSINESS', amount_unit: b.amount_unit, currency: 'EUR', expire_date: new Date(Date.now() + 7200e3).toISOString(),
        redirect_url: `https://staging.online.satispay.com/pay/${PID}?redirect_url=${encodeURIComponent(b.redirect_url)}`, metadata: b.metadata, external_code: b.external_code });
    if (url.pathname === `/g_business/v1/payments/${PID}`)
      return J(o.pagamento ?? { id: PID, status: o.stato || 'ACCEPTED', type: 'TO_BUSINESS', amount_unit: 6000, currency: 'EUR', external_code: RATA, metadata: { rata: RATA } });
    return J({ code: 404 }, 404);
  }) as typeof fetch;
  return { S, f };
}
const post = (h: typeof checkout, body: unknown, f: typeof fetch, headers: Record<string, string> = { authorization: 'Bearer tok' }) =>
  h(new Request('https://x.supabase.co/functions/v1/f', { method: 'POST', headers: { ...headers, origin: 'http://localhost:8000' }, body: JSON.stringify(body) }), env, f);
const collega = (body: unknown, f: typeof fetch, headers?: Record<string, string>) =>
  connect(new Request('https://x.supabase.co/functions/v1/f', { method: 'POST', headers: { authorization: 'Bearer tok', ...headers, origin: 'http://localhost:8000' }, body: JSON.stringify(body) }), env, f, async () => K);
const rpcs = (S: any) => S.log.filter((x: any) => x.url.includes('/rpc/')).map((x: any) => x.url.split('/').pop());
const conto = async (live = false) => ({ ente: 'aba', key_id: KID, chiave_cifrata: await cifraChiave(K.privata, CHIAVE, 'aba'), live });
const avviso = (f: typeof fetch, q: string) => webhook(new Request('https://x.supabase.co/functions/v1/dextera-satispay-webhook' + q), env, f);

Deno.test('chiavi: coppia RSA vera, privata cifrata legata all\'ente e diversa da PayPal', async () => {
  const k = await nuoveChiavi(2048);
  eq([k.pubblica.startsWith('-----BEGIN PUBLIC KEY-----\n'), k.privata.length > 1000], [true, true], 'formati');
  const c = await cifraChiave(k.privata, CHIAVE, 'aba');
  eq([c.startsWith('v1.'), c.includes(k.privata.slice(0, 40)), await decifraChiave(c, CHIAVE, 'aba') === k.privata], [true, false, true], 'andata e ritorno');
  for (const prova of [() => decifraChiave(c, CHIAVE, 'atm'), async () => decifraChiave(await cifra(k.privata, CHIAVE, 'aba'), CHIAVE, 'aba')]) {
    let err = false; try { await prova(); } catch { err = true; } eq(err, true, 'altro ente o cifrata per PayPal: non si decifra');
  }
});

Deno.test('collega: chiave pubblica registrata con il codice, KeyId e privata cifrata salvati', async () => {
  const { S, f } = mondo();
  const r = await collega({ ente: 'aba', codice: 'ab12cd', live: false }, f);
  eq(r.status, 200, 'stato');
  const reg = S.log.find((x: any) => x.url.endsWith('/authentication_keys'));
  eq([reg.url.startsWith('https://staging.authservices.satispay.com'), reg.b.token, reg.b.public_key === K.pubblica], [true, 'AB12CD', true], 'registrazione');
  eq([S.salvato.key_id, S.salvato.live, S.salvato.chiave_cifrata.includes(K.privata.slice(0, 40))], [KID, false, false], 'salvato');
  eq(await decifraChiave(S.salvato.chiave_cifrata, CHIAVE, 'aba'), K.privata, 'decifrabile');
  eq(rpcs(S), ['dextera_ente_pagamenti', 'dextera_satispay_salva', 'dextera_ente_pagamenti'], 'chiamate');
  eq(S.log.find((x: any) => x.url.endsWith('dextera_satispay_salva')).h.authorization, 'Bearer svc', 'salva con la chiave di servizio');
});
Deno.test('collega: Live va su authservices.satispay.com', async () => {
  const { S, f } = mondo();
  eq((await collega({ ente: 'aba', codice: 'AB12CD', live: true }, f)).status, 200, 'stato');
  eq([S.log.find((x: any) => x.url.endsWith('/authentication_keys')).url.startsWith('https://authservices.satispay.com/'), S.salvato.live], [true, true], 'Live');
});
Deno.test('collega: codice rifiutato, formato sbagliato, permesso, ente che non incassa, segreto mancante', async () => {
  let m = mondo();
  let r = await collega({ ente: 'aba', codice: 'ZZ99ZZ', live: false }, m.f);
  eq([r.status, (await r.json()).errore, m.S.salvato], [400, 'dextera_satispay_codice_rifiutato', null], 'codice rifiutato');
  m = mondo(); r = await collega({ ente: 'aba', codice: 'AB-12', live: false }, m.f);
  eq([r.status, (await r.json()).errore, m.S.log.some((x: any) => x.url.includes('satispay.com'))], [400, 'dextera_satispay_codice', false], 'formato');
  m = mondo({ perm: false }); r = await collega({ ente: 'aba', codice: 'AB12CD' }, m.f);
  eq([r.status, (await r.json()).errore], [403, 'dextera_permesso'], 'permesso');
  m = mondo({ incassa: false }); r = await collega({ ente: 'aba', codice: 'AB12CD' }, m.f);
  eq([r.status, (await r.json()).errore], [409, 'dextera_satispay_non_incassa'], 'non incassa');
  m = mondo(); r = await collega({ ente: 'aba', codice: 'AB12CD' }, m.f, { authorization: '' });
  eq(r.status, 401, 'senza token');
  const r2 = await connect(new Request('https://x/f', { method: 'POST', headers: { authorization: 'Bearer tok' }, body: '{"ente":"aba","codice":"AB12CD"}' }),
    (k) => k === 'PAYPAL_CHIAVE' ? undefined : env(k), m.f, async () => K);
  eq([r2.status, (await r2.json()).errore], [503, 'dextera_satispay_chiave'], 'segreto mancante');
});
Deno.test('scollega: chiavi tolte', async () => {
  const { S, f } = mondo({ conto: await conto() });
  eq((await collega({ ente: 'aba', scollega: true }, f)).status, 200, 'stato');
  eq([S.salvato.tolto, S.conto], [true, null], 'tolto');
});

Deno.test('checkout: pagamento firmato creato sul conto dell\'ente, registrato, url della pagina di Satispay', async () => {
  const { S, f } = mondo({ conto: await conto() });
  const r = await post(checkout, { rata: RATA, ritorno: 'http://localhost:8000/?x=1' }, f);
  const j = await r.json();
  eq([r.status, j.url.startsWith('https://staging.online.satispay.com/pay/' + PID)], [200, true], 'risposta');
  const c = S.log.find((x: any) => x.url.endsWith('/g_business/v1/payments'));
  eq([c.b.flow, c.b.amount_unit, c.b.currency, c.b.external_code, c.b.metadata.rata], ['MATCH_CODE', 6000, 'EUR', RATA, RATA], 'pagamento');
  eq(c.b.callback_url, 'https://x.supabase.co/functions/v1/dextera-satispay-webhook?ente=aba&payment_id={uuid}', 'avviso');
  eq(c.b.redirect_url, `http://localhost:8000/?pagamento=satispay&rata=${RATA}`, 'ritorno');
  eq([!!c.h['idempotency-key'], S.firme], [true, [true]], 'firma valida e chiave di idempotenza');
  const reg = S.log.find((x: any) => x.url.endsWith('dextera_stripe_sessione')).b.p;
  eq([reg.id, reg.importo_cent, reg.live, reg.url === j.url, reg.scade > Date.now() / 1000 + 7000], ['satispay_' + PID, 6000, false, true, true], 'registrato');
});
Deno.test('checkout: pagamento aperto si riusa; modalità diversa; scollegato; rata non sua', async () => {
  let m = mondo({ conto: await conto(), rata: { rata: RATA, importo_cent: 6000, modo: 'prova', ente: 'aba', aperta: { id: 'satispay_' + PID, url: 'https://online.satispay.com/pay/' + PID }, ultimo: null } });
  let r = await post(checkout, { rata: RATA }, m.f);
  eq([(await r.json()).riusata, m.S.log.some((x: any) => x.url.includes('satispay.com'))], [true, false], 'riusato');
  m = mondo({ conto: await conto(true) }); r = await post(checkout, { rata: RATA }, m.f);
  eq([r.status, (await r.json()).errore], [409, 'dextera_stripe_modalita'], 'Live con il pagamento online in prova');
  m = mondo(); r = await post(checkout, { rata: RATA }, m.f);
  eq([r.status, (await r.json()).errore], [503, 'dextera_satispay_scollegato'], 'scollegato');
  m = mondo({ rataErr: { message: 'x', hint: 'dextera_trovata' } }); r = await post(checkout, { rata: RATA }, m.f);
  eq([r.status, (await r.json()).errore], [400, 'dextera_trovata'], 'non sua');
  m = mondo(); r = await post(checkout, { rata: 'x' }, m.f);
  eq(r.status, 400, 'rata non valida');
});
Deno.test('checkout: firma sbagliata (chiave salvata non registrata) → errore', async () => {
  const altra = await nuoveChiavi(2048);
  const { S, f } = mondo({ conto: { ente: 'aba', key_id: KID, chiave_cifrata: await cifraChiave(altra.privata, CHIAVE, 'aba'), live: false } });
  const r = await post(checkout, { rata: RATA }, f);
  eq([r.status, (await r.json()).errore, S.firme], [502, 'dextera_satispay', [false]], 'rifiutata');
});
Deno.test('verifica al ritorno: accettato → pagato; in attesa; annullato; nessun pagamento; già pagata', async () => {
  const rata = { rata: RATA, importo_cent: 6000, modo: 'prova', ente: 'aba', aperta: null, ultimo: 'satispay_' + PID };
  let m = mondo({ conto: await conto(), rata });
  let r = await post(checkout, { rata: RATA, verifica: true }, m.f);
  eq([r.status, (await r.json()).stato], [200, 'pagato'], 'pagato');
  const ev = m.S.log.find((x: any) => x.url.endsWith('dextera_stripe_evento')).b.p;
  eq([ev.tipo, ev.sessione, ev.payment_intent, ev.importo_cent, ev.valuta, ev.rata], ['pagato', 'satispay_' + PID, 'satispay_' + PID, 6000, 'eur', RATA], 'evento');
  m = mondo({ conto: await conto(), rata, stato: 'PENDING' });
  eq((await (await post(checkout, { rata: RATA, verifica: true }, m.f)).json()).stato, 'in_attesa', 'in attesa');
  eq(rpcs(m.S).includes('dextera_stripe_evento'), false, 'in attesa: niente evento');
  m = mondo({ conto: await conto(), rata, stato: 'CANCELED' });
  eq((await (await post(checkout, { rata: RATA, verifica: true }, m.f)).json()).stato, 'annullato', 'annullato');
  m = mondo({ conto: await conto(), rata: { ...rata, ultimo: null } });
  eq((await (await post(checkout, { rata: RATA, verifica: true }, m.f)).json()).stato, 'nessuno', 'nessuno');
  m = mondo({ conto: await conto(), rataErr: { message: 'x', hint: 'dextera_pagata' } });
  eq((await (await post(checkout, { rata: RATA, verifica: true }, m.f)).json()).stato, 'pagato', 'già pagata (dall\'avviso)');
  m = mondo({ conto: await conto(), rata, pagamento: { id: PID, status: 'ACCEPTED', type: 'TO_BUSINESS', amount_unit: 6000, currency: 'EUR', metadata: { rata: '99999999-2222-4333-8444-555555555555' } } });
  r = await post(checkout, { rata: RATA, verifica: true }, m.f);
  eq([r.status, (await r.json()).errore, rpcs(m.S).includes('dextera_stripe_evento')], [409, 'dextera_satispay_pagamento', false], 'pagamento di un\'altra rata');
});

Deno.test('avviso: rilegge il pagamento con la firma e registra il pagato', async () => {
  const { S, f } = mondo({ conto: await conto() });
  const r = await avviso(f, `?ente=aba&payment_id=${PID}`);
  eq([r.status, (await r.json()).stato, S.firme], [200, 'pagato', [true]], 'pagato');
  eq(S.log.find((x: any) => x.url.includes('/g_business/v1/payments/')).method, 'GET', 'letto da Satispay');
});
Deno.test('avviso: annullato chiude; rimborso (REFUND_TO_BUSINESS) ignorato; id inventato; scollegato; richiesta non valida', async () => {
  let m = mondo({ conto: await conto(), stato: 'CANCELED' });
  eq((await (await avviso(m.f, `?ente=aba&payment_id=${PID}`)).json()).stato, 'annullato', 'annullato');
  eq(m.S.log.find((x: any) => x.url.endsWith('dextera_stripe_evento')).b.p.tipo, 'scaduto', 'scaduto');
  m = mondo({ conto: await conto(), pagamento: { id: PID, status: 'ACCEPTED', type: 'REFUND_TO_BUSINESS', amount_unit: 6000, currency: 'EUR' } });
  let r = await avviso(m.f, `?ente=aba&payment_id=${PID}`);
  eq([r.status, (await r.json()).ignorato, rpcs(m.S).includes('dextera_stripe_evento')], [200, 'pagamento', false], 'rimborso ignorato');
  m = mondo({ conto: await conto() });
  r = await avviso(m.f, '?ente=aba&payment_id=3ff5f6c7-f85d-45b7-8f1b-2a570a7002ec');
  eq([r.status, (await r.json()).ignorato], [200, 'pagamento'], 'id inventato: non esiste sul conto');
  m = mondo();
  eq((await (await avviso(m.f, `?ente=aba&payment_id=${PID}`)).json()).ignorato, 'scollegato', 'scollegato');
  eq((await avviso(m.f, '?ente=aba&payment_id=../x')).status, 400, 'id non valido');
  eq((await avviso(m.f, `?ente=a%20b&payment_id=${PID}`)).status, 400, 'ente non valido');
});

Deno.test('dominio dell\'ente (v0.220.0): CORS e ritorno sul dominio; dominio sconosciuto no', async () => {
  const { S, f } = mondo({ conto: await conto() });
  const req = (origin: string, ritorno: string) => new Request('https://x.supabase.co/functions/v1/f', { method: 'POST',
    headers: { authorization: 'Bearer tok', origin }, body: JSON.stringify({ rata: RATA, ritorno }) });
  let r = await checkout(req('https://edu.aba2020.it', 'https://edu.aba2020.it/?x=1'), env, f);
  eq([r.status, r.headers.get('access-control-allow-origin')], [200, 'https://edu.aba2020.it'], 'ammesso');
  eq(S.log.find((x: any) => x.url.endsWith('/g_business/v1/payments')).b.redirect_url, `https://edu.aba2020.it/?pagamento=satispay&rata=${RATA}`, 'ritorno sul dominio');
  const m2 = mondo({ conto: await conto() });
  r = await checkout(req('https://evil.example', 'https://evil.example/'), env, m2.f);
  eq(r.headers.get('access-control-allow-origin'), 'https://alefiumi.github.io', 'sconosciuto: niente CORS');
  eq(m2.S.log.find((x: any) => x.url.endsWith('/g_business/v1/payments')).b.redirect_url, `https://alefiumi.github.io/dextera/?pagamento=satispay&rata=${RATA}`, 'ritorno all\'app');
  const o = await checkout(new Request('https://x/f', { method: 'OPTIONS', headers: { origin: 'https://edu.aba2020.it' } }), env, f);
  eq(o.headers.get('access-control-allow-origin'), 'https://edu.aba2020.it', 'preflight');
});
