// Collega o scollega il conto Satispay Business di un ente (v0.220.0, file SQL 20270208090000_dextera_satispay.sql).
// La chiama il gestionale con il token di chi ha il permesso dei pagamenti dell'ente:
//   {ente, codice, live}   → crea una coppia di chiavi RSA, registra la pubblica su Satispay con il codice di attivazione (generato da
//                             Satispay Business, vale una volta) e salva KeyId e chiave privata cifrata;
//   {ente, scollega: true} → toglie le chiavi (su Satispay Business la chiave si può poi disattivare a mano).
// Risposta: lo stato dei metodi di pagamento dell'ente (come dextera_ente_pagamenti) oppure {errore: hint}.
// Segreti: PAYPAL_CHIAVE (lo stesso di PayPal); facoltativo APP_URL. SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY li dà Supabase.
import { corsEnte, ritornoBase, rpc, tokenSub, type Env } from '../_shared/stripe.ts';
import { chiaveOk, ENTE } from '../_shared/paypal.ts';
import { CODICE, cifraChiave, KEY_ID, nuoveChiavi, sp } from '../_shared/satispay.ts';

const APP = 'https://alefiumi.github.io/dextera/';

export async function handle(req: Request, env: Env, fetchFn: typeof fetch = fetch,
  chiavi: () => Promise<{ pubblica: string; privata: string }> = () => nuoveChiavi()): Promise<Response> {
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

  // permesso dei pagamenti dell'ente, con il token di chi chiede
  const stato = async () => rpc(env, fetchFn, 'dextera_ente_pagamenti', { p_ente: ente }, token, anon);
  const pg = await stato();
  if (pg.error) return out(pg.error.code === '42501' || /JWT/i.test(pg.error.message || '') ? 401 : 403, { errore: pg.error.hint || 'dextera_permesso' });
  const chiave = env('PAYPAL_CHIAVE');
  if (!chiaveOk(chiave)) return out(503, { errore: 'dextera_satispay_chiave' });
  const fine = async () => { const s = await stato(); return s.error ? out(500, { errore: 'dextera_errore' }) : out(200, s.data); };

  if (body.scollega === true) {
    const s = await rpc(env, fetchFn, 'dextera_satispay_salva', { p: { ente, tolto: true, da: tokenSub(token) } }, svc, svc);
    if (s.error) return out(500, { errore: 'dextera_errore' });
    return fine();
  }

  if (!pg.data?.incassa) return out(409, { errore: 'dextera_satispay_non_incassa' });
  const codice = String(body?.codice || '').trim().toUpperCase(), live = body?.live === true;
  if (!CODICE.test(codice)) return out(400, { errore: 'dextera_satispay_codice' });

  const k = await chiavi();
  const a = await sp(fetchFn, live, null, 'POST', '/g_business/v1/authentication_keys', { public_key: k.pubblica, token: codice });
  const keyId = typeof a.data?.key_id === 'string' ? a.data.key_id : '';
  if (!a.ok || !KEY_ID.test(keyId)) {
    console.error('Satispay, chiave non registrata:', a.status, a.data?.code);
    // codice sbagliato, già usato o dell'altra modalità (Sandbox/Live): Satispay risponde 4xx
    return out(a.status >= 400 && a.status < 500 ? 400 : 502, { errore: a.status >= 400 && a.status < 500 ? 'dextera_satispay_codice_rifiutato' : 'dextera_satispay' });
  }
  const s = await rpc(env, fetchFn, 'dextera_satispay_salva', { p: {
    ente, key_id: keyId, chiave_cifrata: await cifraChiave(k.privata, chiave!, ente), live, da: tokenSub(token),
  } }, svc, svc);
  if (s.error) { console.error('dextera_satispay_salva:', s.error.message); return out(500, { errore: s.error.hint || 'dextera_errore' }); }
  return fine();
}
