/**
 * Caricatore comune delle prove SQL (PGlite): crea un database in memoria con uno schema `auth` finto (utenti, sessioni,
 * auth.uid() e auth.jwt() letti da impostazioni di sessione), i ruoli di Supabase (anon, authenticated, service_role) e gli
 * schemi `storage`/`extensions`, poi applica in ordine tutti i file di `supabase/migrations/`.
 *
 * Invarianti: nessuna rete, nessun file scritto; pg_cron non c'è (i file lo saltano da soli); il database si butta alla fine.
 * PGlite (`@electric-sql/pglite`) non è nel repository: si cerca in PGLITE_DIR (cartella con node_modules), poi accanto al
 * repository; se manca, `caricaPGlite()` restituisce null e la prova si salta (vedi docs/testing.md).
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RADICE = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

/**
 * @returns {Promise<Function|null>} la classe PGlite, o null se il pacchetto non si trova.
 */
export async function caricaPGlite(){
  const dove = [process.env.PGLITE_DIR, RADICE, join(RADICE, '..')].filter(Boolean);
  for (const d of dove){
    const p = join(d, 'node_modules', '@electric-sql', 'pglite', 'dist', 'index.js');
    if (existsSync(p)) return (await import(pathToFileURL(p).href)).PGlite;
  }
  try { return (await import('@electric-sql/pglite')).PGlite; } catch { return null; }
}

const STUB = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
grant anon, authenticated, service_role to current_user;
create schema auth; create schema storage; create schema extensions;
grant usage on schema auth, storage, extensions to anon, authenticated, service_role;
create table auth.users (
  id uuid primary key default gen_random_uuid(), email text, encrypted_password text, email_confirmed_at timestamptz,
  last_sign_in_at timestamptz, banned_until timestamptz, created_at timestamptz default now(), updated_at timestamptz default now(),
  raw_user_meta_data jsonb default '{}'::jsonb, raw_app_meta_data jsonb default '{}'::jsonb, deleted_at timestamptz,
  is_anonymous boolean default false, confirmation_sent_at timestamptz, phone text);
create table auth.sessions (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users on delete cascade,
  created_at timestamptz default now(), updated_at timestamptz default now(), user_agent text, ip text, aal text, not_after timestamptz);
create table auth.refresh_tokens (id bigserial primary key, user_id text, session_id uuid, token text, revoked boolean default false,
  created_at timestamptz default now());
create table auth.identities (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users on delete cascade,
  provider text, identity_data jsonb, email text, created_at timestamptz default now(), last_sign_in_at timestamptz);
create table auth.mfa_factors (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users on delete cascade,
  factor_type text, status text, friendly_name text, created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create function auth.role() returns text language sql stable as $$ select current_setting('request.jwt.claim.role', true) $$;
create function auth.jwt() returns jsonb language sql stable as
  $$ select jsonb_build_object('sub', auth.uid(), 'aal', coalesce(nullif(current_setting('request.jwt.claim.aal', true), ''), 'aal1')) $$;
grant execute on all functions in schema auth to anon, authenticated, service_role;
create table storage.buckets (id text primary key, name text, public boolean default false, file_size_limit bigint,
  allowed_mime_types text[], created_at timestamptz default now(), owner uuid);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets, name text,
  owner uuid, metadata jsonb, created_at timestamptz default now());
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select string_to_array(name, '/') $$;
`;

/**
 * Crea il database e applica le migrazioni.
 * @param {Function} PGlite classe di PGlite (da caricaPGlite()).
 * @param {{fino?: string}} [o] `fino`: nome del file dopo il quale fermarsi (incluso); di serie tutti.
 * @returns {Promise<{db: Object, file: string[]}>} il database (connessione come superutente) e i file applicati.
 * @throws {Error} con il nome del file se una migrazione non si applica.
 */
export async function creaDatabase(PGlite, o = {}){
  const db = new PGlite();
  await db.exec(STUB);
  const cartella = join(RADICE, 'supabase', 'migrations');
  const file = readdirSync(cartella).filter(f => f.endsWith('.sql')).sort();
  const fatti = [];
  for (const f of file){
    try { await db.exec(readFileSync(join(cartella, f), 'utf8')); }
    catch (e){ try { await db.exec('rollback'); } catch {} throw new Error(`${f}: ${e.message}`); }
    fatti.push(f);
    if (o.fino && f === o.fino) break;
  }
  return { db, file: fatti };
}

/**
 * Esegue `f` come un utente (ruolo authenticated, auth.uid() = uid) dentro una transazione annullata alla fine.
 * Effetti: nessuno sul database (rollback), salvo ciò che `f` restituisce.
 * @param {Object} db database PGlite.
 * @param {string|null} uid id dell'utente (null = anon).
 * @param {(tx: Object) => Promise<any>} f lavoro da fare.
 * @param {{aal?: string, tieni?: boolean}} [o] `aal`: 'aal2' per gli amministratori; `tieni`: commit invece di rollback.
 * @returns {Promise<any>} quello che restituisce `f`.
 */
export async function come(db, uid, f, o = {}){
  return db.transaction(async tx => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claim.aal', $2, true)`,
      [uid || '', o.aal || 'aal1']);
    await tx.exec(uid ? 'set local role authenticated' : 'set local role anon');
    try { return await f(tx); }
    finally { await tx.exec('reset role'); if (!o.tieni) await tx.rollback(); }
  });
}
