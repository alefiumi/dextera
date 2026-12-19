// Crea un account dal gestionale (file SQL 20261218090000_dextera_account.sql, sezione «Nuovi account» di admin/).
// Il gestionale la chiama con il token di chi è entrato (segreteria con la verifica in due passaggi, oppure amministratore):
//   {email, ruolo: studente|docente|revisore|segreteria|admin, modo: password|invito}
// Risposta {id, password?} (password temporanea, solo nel modo «password»), {id, gia: true[, cancellato: true]} se l'email c'era già,
// oppure {errore: hint}. Il permesso lo decide il database (dextera_admin_account_prepara, con il token di chi chiama); l'account lo
// crea l'API di amministrazione di Supabase Auth con la chiave di servizio, che non esce mai da qui.
// Segreti: SUPABASE_URL, SUPABASE_ANON_KEY e SUPABASE_SERVICE_ROLE_KEY li dà Supabase; facoltativo APP_URL (predefinito il sito).
// rpc e corsHeaders sono le stesse funzioni del pagamento online.
import { corsHeaders, rpc, type Env } from '../_shared/stripe.ts';

/**
 * Edge Function `dextera-admin-account`: crea account dal gestionale (vedi il commento di testa).
 * Autenticazione: token dell'utente («Verify JWT» acceso); il permesso lo decide il database, la chiave di servizio serve solo
 * per l'API di amministrazione di Supabase Auth e non esce mai dalla funzione.
 * @module
 */
const APP = 'https://alefiumi.github.io/dextera/';

// password temporanea: 12 caratteri senza quelli che si confondono (0 O 1 l I), con almeno una minuscola, una maiuscola e una cifra
const ALFA = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
/**
 * Genera la password temporanea dei nuovi account.
 * Invarianti: solo caratteri di `ALFA`, scelti senza distorsione (byte ≥ 228 scartati), almeno una minuscola, una maiuscola e una cifra.
 * @param n Lunghezza (predefinita 12).
 * @returns La password; si mostra una sola volta nel gestionale, non si salva da nessuna parte.
 */
export function tempPassword(n = 12): string {
  for (;;) {
    const b = crypto.getRandomValues(new Uint8Array(n * 2));
    let s = '';
    for (const x of b) { if (x < 228 && s.length < n) s += ALFA[x % ALFA.length]; } // 228 = 4 × 57: nessuna lettera più probabile
    if (s.length === n && /[a-z]/.test(s) && /[A-Z]/.test(s) && /[2-9]/.test(s)) return s;
  }
}

/**
 * Handler HTTP: `POST` con corpo `{email, ruolo: studente|docente|revisore|segreteria|admin, modo: password|invito}`; `OPTIONS` per CORS.
 * Autenticazione: `Authorization: Bearer <token dell'utente>` (segreteria con la verifica in due passaggi o amministratore;
 * i ruoli dello staff solo per amministratori e super, controllati da `dextera_admin_account_prepara`).
 * @param req Richiesta HTTP.
 * @param env Lettore dei segreti: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, facoltativo `APP_URL` (solo per nome).
 * @param fetchFn `fetch` da usare (iniettabile nelle prove).
 * @returns Response JSON con `Cache-Control: no-store`:
 *   200 `{id, password?}` (account nuovo; password solo nel modo «password»), 200 `{id, gia: true[, cancellato: true]}` (email già registrata);
 *   errori `{errore: hint}`: 405 `metodo`, 401 `dextera_accesso` o token rifiutato, 403 hint del database (permesso, email, limite),
 *   501 `dextera_account_sql` (file SQL mancante), 409 `dextera_account_esiste`, 429 `dextera_account_email_limite`,
 *   400 `dextera_account_smtp` / `dextera_account_email`, 502 `dextera_account_auth`.
 * Effetti collaterali: RPC `dextera_admin_account_prepara` e `dextera_admin_account_creato` (registro) con il token di chi chiama;
 *   `POST /auth/v1/admin/users` (email confermata, metadati `dx_cambia_pw`) oppure `POST /auth/v1/invite` (Supabase manda l'email
 *   d'invito) con la chiave di servizio. Un errore del registro si scrive nei log e non cambia la risposta.
 * @throws Errori di rete di `fetchFn` (li trasforma in 500 `conErrori` di index.ts).
 */
export async function handle(req: Request, env: Env, fetchFn: typeof fetch = fetch): Promise<Response> {
  const app = env('APP_URL') || APP;
  const cors = corsHeaders(req.headers.get('origin'), app);
  const out = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return out(405, { errore: 'metodo' });

  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return out(401, { errore: 'dextera_accesso' });
  let body: any = {};
  try { body = await req.json(); } catch { /* corpo vuoto */ }
  const modo = body?.modo === 'invito' ? 'invito' : 'password';
  const anon = env('SUPABASE_ANON_KEY') || '';
  const svc = env('SUPABASE_SERVICE_ROLE_KEY') || '';

  // 1. permesso, email pulita e account già esistente: lo dice il database con il token di chi chiama
  const p = await rpc(env, fetchFn, 'dextera_admin_account_prepara', { p_email: String(body?.email || ''), p_ruolo: String(body?.ruolo || 'studente') }, token, anon);
  if (p.error) {
    if (p.error.code === 'PGRST202') return out(501, { errore: 'dextera_account_sql' });
    return out(/JWT/i.test(p.error.message || '') ? 401 : 403, { errore: p.error.hint || 'dextera_errore' });
  }
  const d = p.data || {};
  const registra = (id: string, m: string) => rpc(env, fetchFn, 'dextera_admin_account_creato', { p_user: id, p_modo: m, p_ruolo: d.ruolo }, token, anon);
  if (d.gia) {
    if (d.cancellato) return out(200, { id: d.gia, gia: true, cancellato: true });
    await registra(d.gia, 'esistente');
    return out(200, { id: d.gia, gia: true });
  }

  // 2. account nuovo, con l'API di amministrazione di Supabase Auth
  const H = { apikey: svc, Authorization: `Bearer ${svc}`, 'Content-Type': 'application/json' };
  let r: Response, password: string | undefined;
  if (modo === 'invito') {
    r = await fetchFn(`${env('SUPABASE_URL')}/auth/v1/invite?redirect_to=${encodeURIComponent(app)}`, {
      method: 'POST', headers: H, body: JSON.stringify({ email: d.email, data: { dx_invito: true, dx_cambia_pw: true } }),
    });
  } else {
    password = tempPassword();
    r = await fetchFn(`${env('SUPABASE_URL')}/auth/v1/admin/users`, {
      method: 'POST', headers: H,
      body: JSON.stringify({ email: d.email, password, email_confirm: true, user_metadata: { dx_cambia_pw: true } }),
    });
  }
  const u: any = await r.json().catch(() => ({}));
  if (!r.ok || !u?.id) {
    const c = String(u?.error_code || u?.code || '') + ' ' + String(u?.msg || u?.message || u?.error_description || '');
    console.error('Auth:', r.status, c);
    if (/email_exists|already been registered|already registered/i.test(c)) return out(409, { errore: 'dextera_account_esiste' });
    if (/over_email_send_rate_limit|rate limit/i.test(c) || r.status === 429) return out(429, { errore: 'dextera_account_email_limite' });
    if (/email_address_not_authorized|not authorized/i.test(c)) return out(400, { errore: 'dextera_account_smtp' });
    if (/email_address_invalid|invalid/i.test(c)) return out(400, { errore: 'dextera_account_email' });
    return out(502, { errore: 'dextera_account_auth' });
  }
  // 3. riga nel registro (se non riesce l'account c'è lo stesso)
  const g = await registra(u.id, modo);
  if (g.error) console.error('registro:', g.error.message);
  return out(200, password ? { id: u.id, password } : { id: u.id });
}
