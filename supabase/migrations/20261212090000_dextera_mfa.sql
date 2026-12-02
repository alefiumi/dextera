-- Verifica in due passaggi per gli amministratori (02/12/2026, chiesta dall'autore).
--
-- Un account in dextera_admin ha i poteri da amministratore solo se la sessione ha fatto il secondo passaggio (codice di
-- un'app di autenticazione, TOTP di Supabase Auth: nel token il campo aal vale 'aal2'). Con la sola password (o solo Google)
-- l'account resta un utente normale: il gestionale chiede il codice (o, la prima volta, di attivare la verifica) e le funzioni
-- da amministratore rispondono «serve la verifica in due passaggi» (hint dextera_mfa).
-- Tutti i controlli passano da private.e_admin() e private.solo_admin(): basta cambiare queste due. Quando e_admin() riguarda
-- un altro utente (per esempio l'elenco degli utenti nel gestionale) o gira senza utente (pg_cron, SQL Editor) non cambia nulla.
-- Non cambia: i poteri da revisore (staff_role), anche per gli amministratori che sono pure in staff_role: proporre correzioni e
-- vedere i contenuti a pagamento; le decisioni restano agli amministratori con la verifica.
--
-- Se l'autore perde il telefono: SQL Editor, `select admin.azzera_mfa('email');` toglie la verifica dall'account; al prossimo
-- accesso il gestionale chiede di attivarla di nuovo.
--
-- Ordine: prima l'app (v0.121.0, compatibile con prima e dopo), poi questo file. Funzioni nuove in `interno` con la funzione
-- ponte in public, come vuole la blindatura (20261211090000_dextera_blindatura.sql).

begin;

-- amministratore = riga in dextera_admin e, se si tratta di chi chiama, sessione con il secondo passaggio
create or replace function private.e_admin(u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.dextera_admin where user_id = u)
     and (u is distinct from (select auth.uid()) or coalesce((select auth.jwt() ->> 'aal'), '') = 'aal2')
$$;

create or replace function private.solo_admin() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid());
begin
  if u is not null and exists (select 1 from public.dextera_admin where user_id = u)
     and coalesce((select auth.jwt() ->> 'aal'), '') <> 'aal2' then
    raise exception 'serve la verifica in due passaggi' using errcode = 'P0001', hint = 'dextera_mfa';
  end if;
  if u is null or not private.e_admin(u) then
    raise exception 'solo amministratori' using errcode = 'P0001', hint = 'dextera_admin';
  end if;
  return u;
end $$;

-- stato per il gestionale e l'app: chi chiama è in dextera_admin? la sessione ha fatto il secondo passaggio?
create or replace function interno.dextera_mfa_stato() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'admin', exists (select 1 from public.dextera_admin where user_id = (select auth.uid())),
    'aal', coalesce((select auth.jwt() ->> 'aal'), ''))
$$;
revoke all on function interno.dextera_mfa_stato() from public, anon, authenticated, service_role;
grant execute on function interno.dextera_mfa_stato() to authenticated;

create or replace function public.dextera_mfa_stato() returns jsonb
language sql stable security invoker set search_path = '' as 'select interno.dextera_mfa_stato()';
comment on function public.dextera_mfa_stato() is 'Funzione ponte: chiama interno.dextera_mfa_stato (security definer, non esposta dall''API).';
revoke all on function public.dextera_mfa_stato() from public, anon, authenticated, service_role;
grant execute on function public.dextera_mfa_stato() to authenticated;

-- telefono perso: toglie la verifica in due passaggi da un account (solo SQL Editor: lo schema admin non è esposto)
create or replace function admin.azzera_mfa(p_email text) returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  delete from auth.mfa_factors f using auth.users u where f.user_id = u.id and lower(u.email) = lower(trim(p_email));
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function admin.azzera_mfa(text) from public, anon, authenticated, service_role;

commit;

notify pgrst, 'reload schema';
