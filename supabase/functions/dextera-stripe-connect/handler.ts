// Collega l'account Stripe di un ente a Dextera (Stripe Connect, account Standard, OAuth; file SQL 20270202090000_dextera_enti_stripe_prodotti.sql).
// Il gestionale la chiama con il token di chi lavora nell'ente (permesso dei pagamenti), amministratori o segreteria:
//   {azione: 'inizia', ente, ritorno}  → {url} pagina di Stripe dove l'ente entra nel suo account (o ne crea uno) e accetta
//   {azione: 'completa', code, stato}  → {ente, pronto} al ritorno nel gestionale (?code=…&state=…)
//   {azione: 'aggiorna', ente}         → {pronto} rilegge lo stato dell'account (pagamenti attivi)
//   {azione: 'scollega', ente}         → {ok} toglie l'autorizzazione su Stripe e l'account da Dextera
// Dextera non riceve chiavi dell'ente: solo l'id dell'account (acct_…), salvato con la chiave di servizio (dextera_ente_stripe_salva).
// Segreti: STRIPE_SECRET_KEY (la stessa del pagamento), STRIPE_CONNECT_CLIENT_ID (ca_…, Stripe → Impostazioni → Connect, della stessa
// modalità della chiave); facoltativo APP_URL. Indirizzo di ritorno da registrare su Stripe (Connect → OAuth → Redirects):
// https://alefiumi.github.io/dextera/admin/ (e i domini degli enti o http://localhost:… per le prove, se servono).
import { corsHeaders, form, keyMode, rpc, tokenSub, type Env } from '../_shared/stripe.ts';

/**
 * Edge Function `dextera-stripe-connect`: collega l'account Stripe di un ente con Stripe Connect OAuth (vedi il commento di testa).
 * @module
 */
const APP = 'https://alefiumi.github.io/dextera/';
const ENTE = /^[a-z0-9-]{1,40}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Handler HTTP: `POST {azione: 'inizia' | 'completa' | 'aggiorna' | 'scollega', …}`; `OPTIONS` per CORS (app o server locale).
 * Autenticazione: `Authorization: Bearer <token>`; i permessi li controllano le RPC `dextera_ente_stripe_*` con quel token.
 * Invariante: la richiesta OAuth (`stato`) si consuma ed è di chi la completa; l'account deve essere della modalità della chiave.
 * @param req Richiesta HTTP.
 * @param env Lettore dei segreti: `STRIPE_SECRET_KEY`, `STRIPE_CONNECT_CLIENT_ID`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`,
 *   `SUPABASE_SERVICE_ROLE_KEY`, facoltativo `APP_URL`.
 * @param fetchFn `fetch` da usare.
 * @returns Response JSON: `inizia` → 200 `{url}` di connect.stripe.com; `completa` → 200 `{ente, pronto}`; `aggiorna` → 200 `{pronto}`;
 *   `scollega` → 200 `{ok: true}`; errori `{errore}`: 405 `metodo`, 503 `dextera_stripe_chiave` / `dextera_stripe_connect`,
 *   401 `dextera_accesso` o token rifiutato, 400 `dextera_ente_id` / `dextera_stripe_stato` / `dextera_azione` o hint del database,
 *   409 `dextera_stripe_modalita`, 502 `dextera_stripe`.
 * Effetti collaterali: RPC `dextera_ente_stripe_inizia`, `_verifica`, `_conto` (token) e `dextera_ente_stripe_salva` (chiave di servizio);
 *   Stripe: `POST /oauth/token`, `GET /v1/accounts/<acct>`, `POST /oauth/deauthorize` (anche quando il salvataggio fallisce dopo il collegamento).
 * @throws Errori di rete di `fetchFn`.
 */
export async function handle(req: Request, env: Env, fetchFn: typeof fetch = fetch): Promise<Response> {
  const app = env('APP_URL') || APP;
  const cors = corsHeaders(req.headers.get('origin'), app);
  const out = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return out(405, { errore: 'metodo' });

  const secret = env('STRIPE_SECRET_KEY');
  const modoChiave = keyMode(secret);
  if (!modoChiave) return out(503, { errore: 'dextera_stripe_chiave' });
  const client = env('STRIPE_CONNECT_CLIENT_ID') || '';
  if (!/^ca_[A-Za-z0-9]{10,100}$/.test(client)) return out(503, { errore: 'dextera_stripe_connect' });
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return out(401, { errore: 'dextera_accesso' });
  let body: any = {};
  try { body = await req.json(); } catch { /* corpo vuoto */ }
  const anon = env('SUPABASE_ANON_KEY') || '';
  const svc = env('SUPABASE_SERVICE_ROLE_KEY') || '';
  const err = (e: any) => out(e.code === '42501' || /JWT/i.test(e.message || '') ? 401 : 400, { errore: e.hint || 'dextera_errore' });
  const stripe = async (url: string, init: RequestInit = {}) => {
    const r = await fetchFn(url, { ...init, headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/x-www-form-urlencoded', ...(init.headers || {}) } });
    const j: any = await r.json().catch(() => ({}));
    return { ok: r.ok, j };
  };
  const statoConto = async (acc: string) => {
    const a = await stripe(`https://api.stripe.com/v1/accounts/${acc}`);
    if (!a.ok) { console.error('Stripe account:', a.j?.error?.message); return null; }
    return { pronto: !!a.j.charges_enabled, nome: a.j.settings?.dashboard?.display_name || a.j.business_profile?.name || a.j.email || null };
  };
  const salva = (p: Record<string, unknown>) => rpc(env, fetchFn, 'dextera_ente_stripe_salva', { p: { ...p, da: tokenSub(token) } }, svc, svc);
  const azione = String(body?.azione || '');

  if (azione === 'inizia') {
    if (!ENTE.test(String(body.ente || ''))) return out(400, { errore: 'dextera_ente_id' });
    const r = await rpc(env, fetchFn, 'dextera_ente_stripe_inizia', { p_ente: body.ente }, token, anon);
    if (r.error) return err(r.error);
    if (r.data.modo !== modoChiave) return out(409, { errore: 'dextera_stripe_modalita' });
    // ritorno nel gestionale: il sito pubblicato o il server locale delle prove
    let ritorno = new URL('admin/', app).href;
    const rit = typeof body.ritorno === 'string' ? body.ritorno : '';
    if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(rit)) { const u = new URL(rit); ritorno = u.origin + u.pathname; }
    const q = form({ response_type: 'code', client_id: client, scope: 'read_write', state: r.data.stato, redirect_uri: ritorno });
    return out(200, { url: `https://connect.stripe.com/oauth/authorize?${q}` });
  }

  if (azione === 'completa') {
    if (!UUID.test(String(body.stato || '')) || !/^[A-Za-z0-9_-]{4,200}$/.test(String(body.code || ''))) return out(400, { errore: 'dextera_stripe_stato' });
    // la richiesta deve essere di chi chiama (si consuma): così un link con il codice di un altro non collega niente
    const v = await rpc(env, fetchFn, 'dextera_ente_stripe_verifica', { p_stato: body.stato }, token, anon);
    if (v.error) return err(v.error);
    const tk = await stripe('https://connect.stripe.com/oauth/token', { method: 'POST', body: form({ grant_type: 'authorization_code', code: body.code }) });
    const acc = tk.j?.stripe_user_id;
    if (!tk.ok || typeof acc !== 'string' || !/^acct_[A-Za-z0-9]{6,60}$/.test(acc)) {
      console.error('Stripe oauth:', tk.j?.error, tk.j?.error_description);
      return out(502, { errore: 'dextera_stripe' });
    }
    const live = !!tk.j.livemode;
    if (live !== (modoChiave === 'vero')) return out(409, { errore: 'dextera_stripe_modalita' });
    const st = await statoConto(acc);
    const s = await salva({ ente: v.data.ente, account: acc, live, pronto: !!st?.pronto, nome: st?.nome || null });
    if (s.error) {
      // account già di un altro ente: si toglie l'autorizzazione appena data
      await stripe('https://connect.stripe.com/oauth/deauthorize', { method: 'POST', body: form({ client_id: client, stripe_user_id: acc }) });
      return err(s.error);
    }
    return out(200, { ente: v.data.ente, pronto: !!st?.pronto });
  }

  if (azione === 'aggiorna' || azione === 'scollega') {
    if (!ENTE.test(String(body.ente || ''))) return out(400, { errore: 'dextera_ente_id' });
    const c = await rpc(env, fetchFn, 'dextera_ente_stripe_conto', { p_ente: body.ente }, token, anon);
    if (c.error) return err(c.error);
    const acc = c.data.account;
    if (azione === 'aggiorna') {
      const st = await statoConto(acc);
      if (!st) return out(502, { errore: 'dextera_stripe' });
      const s = await salva({ account: acc, pronto: st.pronto, nome: st.nome });
      return s.error ? err(s.error) : out(200, { pronto: st.pronto });
    }
    const d = await stripe('https://connect.stripe.com/oauth/deauthorize', { method: 'POST', body: form({ client_id: client, stripe_user_id: acc }) });
    // già scollegato dall'ente su Stripe: si toglie lo stesso da Dextera
    if (!d.ok && d.j?.error !== 'invalid_client') console.error('Stripe deauthorize:', d.j?.error, d.j?.error_description);
    const s = await salva({ ente: body.ente, tolto: true });
    return s.error ? err(s.error) : out(200, { ok: true });
  }
  return out(400, { errore: 'dextera_azione' });
}
