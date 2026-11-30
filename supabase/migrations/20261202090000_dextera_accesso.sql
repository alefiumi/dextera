-- Dextera, fase 3 (gestionale): riquadro «Accesso» nella scheda di una persona (admin/ → Utenti), per aiutare chi non riesce a entrare.
-- Da applicare dall'autore dallo SQL Editor dopo aver pubblicato la pagina admin/ nuova (le app di prima non usano niente di questo file).
-- Si può rieseguire (tutto è «if not exists» / «create or replace»).
--
-- Gli account sono quelli di Supabase Auth, in comune con BodyMania: confermare un'email o scollegare una persona vale anche lì.
-- Tutto passa da funzioni security definer che chiamano private.solo_admin() (file del gestionale, rilascio 1): chi non è
-- amministratore riceve l'errore con hint 'dextera_admin' e nessun dato. Nessuna funzione mostra o cambia la password.
--
--   dextera_admin_accesso(id)        stato dell'accesso: email confermata, ultimo accesso, metodi (email, google), se ha una password,
--                                    blocco o cancellazione in corso, dispositivi collegati, registro delle azioni sull'account.
--   dextera_admin_conferma_email(id) conferma l'email a mano (per chi non trova il link).
--   dextera_admin_scollega(id)       chiude tutte le sessioni (tutti i dispositivi); non sul proprio account.
--   dextera_admin_ripristina(id)     riattiva un account in cancellazione (entro i 30 giorni), con admin.ripristina_account().
--   dextera_admin_registra(id, az)   segna nel registro le email mandate dalla pagina (nuova password, conferma): le email partono
--                                    dalla pagina con le funzioni normali di Supabase Auth, come «Password dimenticata» nell'app.
--   dextera_admin_azioni             registro: chi ha fatto che cosa su quale account e quando (si cancella con l'account).

begin;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists public.dextera_admin_azioni (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  azione     text not null check (azione in ('conferma_email', 'email_password', 'email_conferma', 'scollega', 'ripristina')),
  esito      text check (char_length(esito) <= 300),
  fatto_da   uuid references auth.users (id) on delete set null,
  creato_il  timestamptz not null default now()
);
create index if not exists dextera_admin_azioni_utente on public.dextera_admin_azioni (user_id, creato_il);
create index if not exists dextera_admin_azioni_da on public.dextera_admin_azioni (fatto_da);
alter table public.dextera_admin_azioni enable row level security;
revoke all on public.dextera_admin_azioni from public, anon, authenticated;

create or replace function private.registra_azione(p_user uuid, p_azione text, p_esito text, p_da uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.dextera_admin_azioni (user_id, azione, esito, fatto_da) values (p_user, p_azione, left(p_esito, 300), p_da)
$$;

create or replace function private.utente_esiste(p_id uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_id is null or not exists (select 1 from auth.users where id = p_id) then
    raise exception 'utente inesistente' using errcode = 'P0001', hint = 'dextera_utente';
  end if;
end $$;

-- Stato dell'accesso. Le sessioni si leggono con to_jsonb, così la funzione non dipende dalle colonne di una versione di Auth.
create or replace function public.dextera_admin_accesso(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  perform private.solo_admin();
  perform private.utente_esiste(p_id);
  select jsonb_build_object(
    'id', u.id, 'email', u.email, 'creato_il', u.created_at,
    'email_confermata_il', u.email_confirmed_at,
    'ultimo_accesso', u.last_sign_in_at,
    'metodi', coalesce((select jsonb_agg(distinct i.provider) from auth.identities i where i.user_id = u.id),
                       u.raw_app_meta_data -> 'providers', '[]'::jsonb),
    'password', coalesce(u.encrypted_password, '') <> '',
    'bloccato_fino', case when u.banned_until > now() then u.banned_until end,
    'cancellato_il', p.deleted_at,
    'io', u.id = (select auth.uid()),
    'sessioni', (select coalesce(jsonb_agg(jsonb_build_object(
                    'creata', to_jsonb(s) ->> 'created_at',
                    'usata', coalesce(to_jsonb(s) ->> 'updated_at', to_jsonb(s) ->> 'created_at'),
                    'dispositivo', left(to_jsonb(s) ->> 'user_agent', 300))
                  order by coalesce(to_jsonb(s) ->> 'updated_at', to_jsonb(s) ->> 'created_at') desc), '[]'::jsonb)
                 from auth.sessions s where s.user_id = u.id
                   and (to_jsonb(s) ->> 'not_after' is null or (to_jsonb(s) ->> 'not_after')::timestamptz > now())),
    'registro', (select coalesce(jsonb_agg(jsonb_build_object('azione', a.azione, 'esito', a.esito, 'il', a.creato_il,
                    'da', coalesce((select s.nome from public.staff_role s where s.user_id = a.fatto_da),
                                   (select q.username from public.profiles q where q.id = a.fatto_da)))
                  order by a.creato_il desc), '[]'::jsonb)
                 from (select * from public.dextera_admin_azioni where user_id = u.id order by creato_il desc limit 50) a)
  ) into r
  from auth.users u left join public.profiles p on p.id = u.id where u.id = p_id;
  return r;
end $$;

-- Conferma l'email a mano. 'gia' se era già confermata.
create or replace function public.dextera_admin_conferma_email(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_admin(); n int;
begin
  perform private.utente_esiste(p_id);
  update auth.users set email_confirmed_at = now() where id = p_id and email_confirmed_at is null;
  get diagnostics n = row_count;
  if n = 0 then return 'gia'; end if;
  perform private.registra_azione(p_id, 'conferma_email', null, a);
  return 'ok';
end $$;

-- Scollega da tutti i dispositivi: cancella sessioni e refresh token. Il token già in mano all'app vale al massimo fino alla sua
-- scadenza (un'ora), poi l'app chiede di accedere di nuovo. Non sul proprio account (per uscire c'è «Esci»).
create or replace function public.dextera_admin_scollega(p_id uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_admin(); n int;
begin
  perform private.utente_esiste(p_id);
  if p_id = a then
    raise exception 'non sul proprio account' using errcode = 'P0001', hint = 'dextera_se_stesso';
  end if;
  delete from auth.sessions where user_id = p_id;
  get diagnostics n = row_count;
  delete from auth.refresh_tokens where user_id = p_id::text;
  perform private.registra_azione(p_id, 'scollega', n || case when n = 1 then ' dispositivo' else ' dispositivi' end, a);
  return n;
end $$;

-- Riattiva un account in cancellazione (entro i 30 giorni): stessa funzione dello SQL Editor (nome restituito se è ancora libero).
create or replace function public.dextera_admin_ripristina(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_admin(); e text; m text;
begin
  perform private.utente_esiste(p_id);
  if not exists (select 1 from public.profiles where id = p_id and deleted_at is not null) then
    raise exception 'non in cancellazione' using errcode = 'P0001', hint = 'dextera_non_cancellato';
  end if;
  select email into e from auth.users where id = p_id;
  m := admin.ripristina_account(e);
  perform private.registra_azione(p_id, 'ripristina', m, a);
  return m;
end $$;

-- Registro delle email mandate dalla pagina (nuova password, conferma dell'email).
create or replace function public.dextera_admin_registra(p_id uuid, p_azione text) returns void
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_admin();
begin
  perform private.utente_esiste(p_id);
  if p_azione is null or p_azione not in ('email_password', 'email_conferma') then
    raise exception 'azione non valida' using errcode = 'P0001', hint = 'dextera_azione';
  end if;
  perform private.registra_azione(p_id, p_azione, null, a);
end $$;

-- permessi
revoke all on function private.registra_azione(uuid, text, text, uuid), private.utente_esiste(uuid) from public, anon, authenticated;
revoke all on function public.dextera_admin_accesso(uuid), public.dextera_admin_conferma_email(uuid), public.dextera_admin_scollega(uuid),
  public.dextera_admin_ripristina(uuid), public.dextera_admin_registra(uuid, text) from public, anon, authenticated;
grant execute on function public.dextera_admin_accesso(uuid), public.dextera_admin_conferma_email(uuid), public.dextera_admin_scollega(uuid),
  public.dextera_admin_ripristina(uuid), public.dextera_admin_registra(uuid, text) to authenticated;

commit;
