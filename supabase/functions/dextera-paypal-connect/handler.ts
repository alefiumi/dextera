// Collega o scollega il conto PayPal Business di un ente (v0.219.0, file SQL 20270207090000_dextera_paypal.sql).
// La chiama il gestionale con il token di chi ha il permesso dei pagamenti dell'ente:
//   {ente, client_id, secret, live}  → controlla le credenziali con PayPal, crea sul conto dell'ente l'avviso dei pagamenti (webhook)
//                                       verso dextera-paypal-webhook?ente=<id>, salva il Secret cifrato;
//   {ente, scollega: true}           → toglie l'avviso da PayPal (se si può) e le credenziali.
// Risposta: lo stato dei metodi di pagamento dell'ente (come dextera_ente_pagamenti) oppure {errore: hint}.
// Segreti: PAYPAL_CHIAVE (32 byte in base64); facoltativo APP_URL. SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY li dà Supabase.
import { corsEnte, ritornoBase, rpc, tokenSub, type Env } from '../_shared/stripe.ts';
import { chiaveOk, cifra, contoToken, ENTE, EVENTI, pp, ppToken } from '../_shared/paypal.ts';

/**
 * Edge Function `dextera-paypal-connect`: collega o scollega il conto PayPal Business di un ente (vedi il commento di testa).
 * @module
 */
const APP = 'https://alefiumi.github.io/dextera/';
const CRED = /^[A-Za-z0-9_-]{20,128}$/;

/**
 * Handler HTTP: `POST {ente, client_id, secret, live}` (collega) o `POST {ente, scollega: true}`; `OPTIONS` per CORS.
 * Autenticazione: `Authorization: Bearer <token>` di chi ha il permesso dei pagamenti dell'ente (controllato da `dextera_ente_pagamenti`).
 * Invariante: il Secret si salva solo cifrato (AES-GCM con `PAYPAL_CHIAVE`, legato all'ente) e non torna mai nella risposta.
 * @param req Richiesta HTTP.
 * @param env Lettore dei segreti: `PAYPAL_CHIAVE`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, facoltativo `APP_URL`.
 * @param fetchFn `fetch` da usare.
 * @returns 200 con lo stato dei metodi di pagamento dell'ente (dati di `dextera_ente_pagamenti`); errori `{errore}`: 405 `metodo`,
 *   401 `dextera_accesso` o token rifiutato, 400 `dextera_trovata` (id dell'ente), 403 hint del permesso, 503 `dextera_paypal_chiave`,
 *   409 `dextera_paypal_non_incassa`, 400 `dextera_paypal_dati` / `dextera_paypal_credenziali`, 502 `dextera_paypal_troppi_webhook` /
 *   `dextera_paypal_webhook`, 500 `dextera_errore` o hint del salvataggio.
 * Effetti collaterali: RPC `dextera_ente_pagamenti` (token), `dextera_paypal_salva` (chiave di servizio, anche con `tolto: true`);
 *   PayPal: OAuth, creazione o lettura del webhook verso dextera-paypal-webhook, cancellazione del webhook allo scollegamento.
 * @throws Errori di rete di `fetchFn`.
 */
export async function handle(req: Request, env: Env, fetchFn: typeof fetch = fetch): Promise<Response> {
  const { cors } = await corsEnte(req, env, fetchFn, env('APP_URL') || APP);
  const out = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return out(405, { errore: 'metodo' });

  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return out(401, { errore: 'dextera_accesso' });
  let body: any = {};
  try { body = await req.json(); } catch { /* corpo vuoto */ }
  const ente = String(body?.ente || '');
  if (!ENTE.test(ente)) return out(400, { errore: 'dextera_trovata' });
  const anon = env('SUPABASE_ANON_KEY') || '';
  const svc = env('SUPABASE_SERVICE_ROLE_KEY') || '';

  // permesso dei pagamenti dell'ente: la stessa funzione che il gestionale usa per leggere i metodi (con il token di chi chiede)
  const stato = async () => rpc(env, fetchFn, 'dextera_ente_pagamenti', { p_ente: ente }, token, anon);
  const pg = await stato();
  if (pg.error) return out(pg.error.code === '42501' || /JWT/i.test(pg.error.message || '') ? 401 : 403, { errore: pg.error.hint || 'dextera_permesso' });
  const chiave = env('PAYPAL_CHIAVE');
  if (!chiaveOk(chiave)) return out(503, { errore: 'dextera_paypal_chiave' });
  const fine = async () => { const s = await stato(); return s.error ? out(500, { errore: 'dextera_errore' }) : out(200, s.data); };

  if (body.scollega === true) {
    const ct = await contoToken(env, fetchFn, ente);
    if ('token' in ct) {
      const d = await pp(fetchFn, ct.conto.live, ct.token, 'DELETE', `/v1/notifications/webhooks/${encodeURIComponent(ct.conto.webhook_id)}`);
      if (!d.ok && d.status !== 404) console.error('PayPal, avviso non tolto:', d.status);
    }
    const s = await rpc(env, fetchFn, 'dextera_paypal_salva', { p: { ente, tolto: true, da: tokenSub(token) } }, svc, svc);
    if (s.error) return out(500, { errore: 'dextera_errore' });
    return fine();
  }

  if (!pg.data?.incassa) return out(409, { errore: 'dextera_paypal_non_incassa' });
  const id = String(body?.client_id || '').trim(), secret = String(body?.secret || '').trim(), live = body?.live === true;
  if (!CRED.test(id) || !CRED.test(secret)) return out(400, { errore: 'dextera_paypal_dati' });
  const tok = await ppToken(fetchFn, live, id, secret);
  if (!tok) return out(400, { errore: 'dextera_paypal_credenziali' });

  // avviso dei pagamenti sul conto dell'ente; se c'è già (stesso indirizzo) si riusa
  const hook = `${env('SUPABASE_URL')}/functions/v1/dextera-paypal-webhook?ente=${encodeURIComponent(ente)}`;
  const w = await pp(fetchFn, live, tok, 'POST', '/v1/notifications/webhooks', { url: hook, event_types: EVENTI.map((name) => ({ name })) });
  let wid: string | null = w.ok && typeof w.data?.id === 'string' ? w.data.id : null;
  if (!wid && w.data?.name === 'WEBHOOK_URL_ALREADY_EXISTS') {
    const l = await pp(fetchFn, live, tok, 'GET', '/v1/notifications/webhooks');
    wid = (l.data?.webhooks || []).find((x: any) => x?.url === hook)?.id || null;
  }
  if (!wid) {
    console.error('PayPal, avviso non creato:', w.status, w.data?.name);
    return out(502, { errore: w.data?.name === 'WEBHOOK_NUMBER_LIMIT_EXCEEDED' ? 'dextera_paypal_troppi_webhook' : 'dextera_paypal_webhook' });
  }
  const s = await rpc(env, fetchFn, 'dextera_paypal_salva', { p: {
    ente, client_id: id, secret_cifrato: await cifra(secret, chiave!, ente), live, webhook_id: wid, da: tokenSub(token),
  } }, svc, svc);
  if (s.error) { console.error('dextera_paypal_salva:', s.error.message); return out(500, { errore: s.error.hint || 'dextera_errore' }); }
  return fine();
}
