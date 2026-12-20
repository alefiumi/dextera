-- Classi del docente: la funzione security definer passa in «interno», in public resta il ponte security invoker (20/12/2026).
-- Perché: il Security Advisor segnala `public.dextera_classi_docente()` (avviso 0029, security definer chiamabile da /rest/v1/rpc).
-- Tutte le altre funzioni con i permessi del proprietario stanno in `interno` (schema non esposto) con un ponte in `public`:
-- questa era rimasta fuori (20270123090000_dextera_ente_ruoli.sql, poi corretta da 20270127090000_dextera_ruoli_personali.sql).
-- L'app non cambia: chiama sempre `dextera_classi_docente()` con lo stesso risultato. Idempotente: si può rieseguire.
do $$
declare d text;
begin
  if to_regprocedure('public.dextera_classi_docente()') is null then raise exception 'manca public.dextera_classi_docente()'; end if;
  if (select prosecdef from pg_proc where oid = to_regprocedure('public.dextera_classi_docente()')) then
    -- copia il corpo di oggi (con le correzioni dei ruoli personali) in interno
    d := pg_get_functiondef(to_regprocedure('public.dextera_classi_docente()'));
    d := replace(d, 'FUNCTION public.dextera_classi_docente()', 'FUNCTION interno.dextera_classi_docente()');
    if position('FUNCTION interno.dextera_classi_docente()' in d) = 0 then raise exception 'definizione inattesa di dextera_classi_docente'; end if;
    execute d;
  elsif to_regprocedure('interno.dextera_classi_docente()') is null then
    raise exception 'public.dextera_classi_docente() non è security definer ma interno.dextera_classi_docente() manca';
  end if;
end $$;

revoke all on function interno.dextera_classi_docente() from public, anon, authenticated, service_role;
grant execute on function interno.dextera_classi_docente() to authenticated;

create or replace function public.dextera_classi_docente() returns jsonb language sql stable security invoker set search_path = ''
  as 'select interno.dextera_classi_docente()';
revoke all on function public.dextera_classi_docente() from public, anon;
grant execute on function public.dextera_classi_docente() to authenticated;
