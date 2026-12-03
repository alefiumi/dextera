-- Super amministratore (v0.129.0, 03/12/2026, scelta dell'autore): un livello sopra l'amministratore.
--
-- Amministratore: vede tutto e fa il lavoro di tutti i giorni (utenti, classi, iscrizioni, documenti, attestati, messaggi a una
-- persona, segnalazioni, revisioni, struttura, domande, regole, contenuti di Studia); crea gli account di studenti, docenti,
-- revisori e segreteria e dà i ruoli di revisore e segreteria.
-- Solo il super amministratore: crea amministratori e toglie o cambia il ruolo di un amministratore; azzera i progressi; accende e
-- spegne i pagamenti veri di Stripe; accende la scheda Studia per tutti e gestisce i prodotti (prezzi); manda un messaggio a tutti
-- gli iscritti; ripristina un account in cancellazione; scollega una persona da tutti i dispositivi.
--
-- Il super amministratore si nomina SOLO dallo SQL Editor, mai dal gestionale:
--     select admin.aggiungi_superadmin('email');      -- deve essere già amministratore (lo diventa se non lo è)
--     select admin.togli_superadmin('email');
-- Consigliati due super amministratori (se uno perde l'accesso). Vale anche per lui la verifica in due passaggi (aal2, come per
-- gli amministratori: private.e_admin). Gli amministratori di oggi restano amministratori. Il controllo vero è sul server.
--
-- Dopo aver applicato il file (autore):
--     select admin.aggiungi_superadmin('alessandro.fiumicelli@gmail.com');
--
-- Funzioni in `interno` (regola della blindatura); le funzioni ponte in public non cambiano. Si applica DOPO aver pubblicato l'app
-- (v0.129.0). Si può rieseguire.

begin;

-- ---------- 1. tabella e controlli ----------
create table if not exists public.dextera_superadmin (
  user_id   uuid primary key references public.dextera_admin (user_id) on delete cascade,
  creato_il timestamptz not null default now()
);
alter table public.dextera_superadmin enable row level security;
revoke all on public.dextera_superadmin from anon, authenticated;
drop policy if exists nessun_accesso_diretto on public.dextera_superadmin;
create policy nessun_accesso_diretto on public.dextera_superadmin for all to anon, authenticated using (false) with check (false);

-- super amministratore = amministratore (con aal2 per chi chiama) e una riga in dextera_superadmin
create or replace function private.e_superadmin(u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.e_admin(u) and exists (select 1 from public.dextera_superadmin where user_id = u)
$$;

create or replace function private.solo_superadmin() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := private.solo_admin();
begin
  if not private.e_superadmin(u) then
    raise exception 'solo il super amministratore' using errcode = 'P0001', hint = 'dextera_superadmin';
  end if;
  return u;
end $$;
revoke all on function private.e_superadmin(uuid), private.solo_superadmin() from public, anon;
grant execute on function private.e_superadmin(uuid), private.solo_superadmin() to authenticated, service_role;

create or replace function admin.aggiungi_superadmin(p_email text) returns text
language plpgsql security definer set search_path = '' as $$
declare u uuid;
begin
  select id into u from auth.users where lower(email) = lower(btrim(p_email));
  if u is null then return 'account non trovato'; end if;
  insert into public.dextera_admin (user_id) values (u) on conflict (user_id) do nothing;
  insert into public.dextera_superadmin (user_id) values (u) on conflict (user_id) do nothing;
  return 'ok';
end $$;

create or replace function admin.togli_superadmin(p_email text) returns text
language plpgsql security definer set search_path = '' as $$
declare u uuid;
begin
  select id into u from auth.users where lower(email) = lower(btrim(p_email));
  if u is null then return 'account non trovato'; end if;
  delete from public.dextera_superadmin where user_id = u;
  return 'ok (resta amministratore)';
end $$;
revoke all on function admin.aggiungi_superadmin(text), admin.togli_superadmin(text) from public, anon, authenticated;

-- il gestionale sa se chi è entrato è super amministratore (stessa funzione di sempre, un campo in più)
create or replace function interno.dextera_staff() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('ruolo', s.ruolo, 'nome', s.nome, 'area', s.area, 'aree', to_jsonb(s.aree),
    'super', exists (select 1 from public.dextera_superadmin x where x.user_id = s.user_id))
  from public.staff_role s where s.user_id = (select auth.uid())
$$;

-- ---------- 2. funzioni riservate al super amministratore ----------
-- Si aggiunge il controllo subito dopo il primo «begin» del corpo (le funzioni sono già in interno dalla blindatura). Rieseguibile:
-- una funzione che ha già il controllo non si tocca.
do $$ declare f text; p oid; d text; begin
  foreach f in array array['dextera_admin_azzera', 'dextera_admin_scollega', 'dextera_admin_ripristina',
                           'dextera_admin_studia_accendi', 'dextera_admin_prodotto_salva', 'dextera_admin_prodotto_togli'] loop
    p := null;
    select pr.oid into p from pg_proc pr join pg_namespace n on n.oid = pr.pronamespace where n.nspname = 'interno' and pr.proname = f;
    if p is null then raise notice 'funzione interno.% non trovata (manca la blindatura?)', f; continue; end if;
    d := pg_get_functiondef(p);
    if position('solo_superadmin' in d) = 0 then
      execute regexp_replace(d, E'\nbegin\n', E'\nbegin\n  perform private.solo_superadmin();\n');
    end if;
  end loop;

  -- messaggi: a una persona l'amministratore (e la segreteria), a tutti gli iscritti solo il super amministratore
  select pr.oid into p from pg_proc pr join pg_namespace n on n.oid = pr.pronamespace where n.nspname = 'interno' and pr.proname = 'dextera_admin_avviso';
  if p is not null then
    d := pg_get_functiondef(p);
    if position('solo_superadmin' in d) = 0 then
      execute regexp_replace(d, E'\nbegin\n', E'\nbegin\n  if p_dest is null then perform private.solo_superadmin(); end if;\n');
    end if;
  end if;

  -- pagamenti veri di Stripe: prima l'amministratore, ora solo il super amministratore
  select pr.oid into p from pg_proc pr join pg_namespace n on n.oid = pr.pronamespace where n.nspname = 'interno' and pr.proname = 'dextera_admin_online_salva';
  if p is not null then
    d := pg_get_functiondef(p);
    if position('not private.e_admin(u)' in d) > 0 then
      execute replace(d, 'not private.e_admin(u)', 'not private.e_superadmin(u)');
    end if;
  end if;

  -- ruoli: revisore e segreteria li dà l'amministratore; dare, togliere o cambiare il ruolo di amministratore solo il super
  select pr.oid into p from pg_proc pr join pg_namespace n on n.oid = pr.pronamespace where n.nspname = 'interno' and pr.proname = 'dextera_admin_ruolo';
  if p is not null then
    d := pg_get_functiondef(p);
    if position('solo_superadmin' in d) = 0 then
      execute regexp_replace(d, E'\nbegin\n', E'\nbegin\n  if p_ruolo = ''admin'' or exists (select 1 from public.dextera_admin x where x.user_id = p_user) then\n    perform private.solo_superadmin();\n  end if;\n');
    end if;
  end if;
end $$;

-- ---------- 3. nuovi account: amministratori solo dal super amministratore ----------
create or replace function interno.dextera_admin_account_prepara(p_email text, p_ruolo text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  u uuid := private.solo_segreteria();
  e text := lower(btrim(coalesce(p_email, '')));
  r text := coalesce(p_ruolo, 'studente');
  esiste record;
begin
  if r not in ('studente', 'docente', 'revisore', 'segreteria', 'admin') then
    raise exception 'ruolo non valido' using errcode = 'P0001', hint = 'dextera_account_ruolo';
  end if;
  if r in ('revisore', 'segreteria') and not private.e_admin(u) then
    raise exception 'solo un amministratore crea account dello staff' using errcode = 'P0001', hint = 'dextera_account_permesso';
  end if;
  if r = 'admin' and not private.e_superadmin(u) then
    raise exception 'solo il super amministratore crea amministratori' using errcode = 'P0001', hint = 'dextera_superadmin';
  end if;
  if char_length(e) > 254 or e !~ '^[a-z0-9._%+''-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$' then
    raise exception 'email non valida' using errcode = 'P0001', hint = 'dextera_account_email';
  end if;
  if (select count(*) from public.dextera_registro where azione = 'account' and creato_il > now() - interval '1 day') >= 300 then
    raise exception 'troppi account oggi' using errcode = 'P0001', hint = 'dextera_account_troppi';
  end if;
  select a.id, p.deleted_at into esiste from auth.users a left join public.profiles p on p.id = a.id
   where lower(a.email) = e limit 1;
  return jsonb_build_object('email', e, 'ruolo', r, 'gia', esiste.id, 'cancellato', esiste.deleted_at is not null);
end $$;

create or replace function interno.dextera_admin_account_creato(p_user uuid, p_modo text, p_ruolo text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_segreteria(); r text := coalesce(p_ruolo, 'studente');
begin
  if p_modo not in ('password', 'invito', 'esistente') or r not in ('studente', 'docente', 'revisore', 'segreteria', 'admin') then
    raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_account_ruolo';
  end if;
  if r in ('revisore', 'segreteria') and not private.e_admin(u) then
    raise exception 'solo un amministratore crea account dello staff' using errcode = 'P0001', hint = 'dextera_account_permesso';
  end if;
  if r = 'admin' and not private.e_superadmin(u) then
    raise exception 'solo il super amministratore crea amministratori' using errcode = 'P0001', hint = 'dextera_superadmin';
  end if;
  if not exists (select 1 from auth.users where id = p_user) then
    raise exception 'account inesistente' using errcode = 'P0001', hint = 'dextera_utente';
  end if;
  perform private.registra('account', u, p_user, jsonb_build_object(
    'cosa', case p_modo when 'password' then 'con password temporanea' when 'invito' then 'con invito per email' else 'già registrato' end,
    'ruolo', case r when 'studente' then 'studente' when 'docente' then 'docente di classe' when 'revisore' then 'docente revisore'
                    when 'segreteria' then 'segreteria' else 'amministratore' end));
  return jsonb_build_object('ok', true);
end $$;

commit;
notify pgrst, 'reload schema';
