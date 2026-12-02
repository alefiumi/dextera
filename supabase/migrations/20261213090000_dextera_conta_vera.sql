-- Conteggio dei dispositivi più vero (02/12/2026, chiesto dall'autore: il cruscotto contava le prove).
--
-- 1. dextera_conta conta solo le chiamate che arrivano dalla pagina pubblicata (intestazione Origin = https://alefiumi.github.io):
--    le prove in locale (localhost, 127.0.0.1), i browser automatici, gli script e curl senza Origin non contano più. Chi vuole falsare
--    il numero può ancora scrivere l'intestazione a mano, ma resta il tetto di 1000 dispositivi nuovi al giorno della blindatura.
-- 2. dextera_admin_azzera_dispositivi(p_da): l'amministratore (con la verifica in due passaggi) cancella il conteggio, tutto o dal
--    giorno p_da in poi. Resta nel registro del gestionale. I dispositivi che si erano già contati quel giorno si ricontano dal giorno dopo.
--
-- Funzioni in `interno` con la funzione ponte in public (regola della blindatura). dextera_conta ha già la funzione ponte: si
-- sostituisce solo quella vera in `interno`, con gli stessi permessi.

begin;

create or replace function interno.dextera_conta(p_id uuid, p_installata boolean, p_account boolean, p_piattaforma text,
  p_versione text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare o date := private.oggi(); u date; pf text := coalesce(p_piattaforma, 'altro'); v text := p_versione;
  org text := coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'origin', '');
begin
  if p_id is null then return; end if;
  -- solo dalla pagina pubblicata: le prove (localhost, script, curl) non contano
  if org <> 'https://alefiumi.github.io' then return; end if;
  if pf not in ('ios', 'android', 'desktop', 'altro') then pf := 'altro'; end if;
  if v is not null and v !~ '^[0-9.]{1,20}$' then v := null; end if;
  select ultimo into u from public.dextera_dispositivi where id = p_id;
  if found and u >= o then
    update public.dextera_dispositivi set installata = installata or coalesce(p_installata, false),
      account = coalesce(p_account, false), versione = coalesce(v, versione) where id = p_id;
    return;
  end if;
  -- tetto: al massimo 1000 dispositivi nuovi al giorno
  if not found and (select count(*) from public.dextera_dispositivi where primo = o) >= 1000 then return; end if;
  insert into public.dextera_dispositivi (id, primo, ultimo, giorni, installata, account, piattaforma, versione)
    values (p_id, o, o, 1, coalesce(p_installata, false), coalesce(p_account, false), pf, v)
    on conflict (id) do update set ultimo = o, giorni = public.dextera_dispositivi.giorni + 1,
      installata = coalesce(p_installata, false), account = coalesce(p_account, false), piattaforma = pf,
      versione = coalesce(v, public.dextera_dispositivi.versione);
  insert into public.dextera_uso (giorno, installata, account, piattaforma, dispositivi)
    values (o, coalesce(p_installata, false), coalesce(p_account, false), pf, 1)
    on conflict (giorno, installata, account, piattaforma) do update set dispositivi = public.dextera_uso.dispositivi + 1;
  if random() < 0.02 then
    delete from public.dextera_dispositivi where ultimo < o - 400;
    delete from public.dextera_uso where giorno < o - 800;
  end if;
end $$;
revoke all on function interno.dextera_conta(uuid, boolean, boolean, text, text) from public, service_role;
grant execute on function interno.dextera_conta(uuid, boolean, boolean, text, text) to anon, authenticated;

-- azzera il conteggio dei dispositivi (tutto, o dal giorno p_da in poi)
create or replace function interno.dextera_admin_azzera_dispositivi(p_da date default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_admin(); nd integer; ng integer;
begin
  if p_da is null then
    delete from public.dextera_dispositivi where true; get diagnostics nd = row_count;
    delete from public.dextera_uso where true; get diagnostics ng = row_count;
  else
    delete from public.dextera_dispositivi where primo >= p_da; get diagnostics nd = row_count;
    update public.dextera_dispositivi set ultimo = p_da - 1 where ultimo >= p_da;
    delete from public.dextera_uso where giorno >= p_da; get diagnostics ng = row_count;
  end if;
  perform private.registra('dispositivi_azzerati', u, null, jsonb_build_object('da', p_da, 'dispositivi', nd));
  return jsonb_build_object('dispositivi', nd, 'righe', ng);
end $$;
revoke all on function interno.dextera_admin_azzera_dispositivi(date) from public, anon, authenticated, service_role;
grant execute on function interno.dextera_admin_azzera_dispositivi(date) to authenticated;

create or replace function public.dextera_admin_azzera_dispositivi(p_da date default null) returns jsonb
language sql volatile security invoker set search_path = '' as 'select interno.dextera_admin_azzera_dispositivi($1)';
comment on function public.dextera_admin_azzera_dispositivi(date) is 'Funzione ponte: chiama interno.dextera_admin_azzera_dispositivi (security definer, non esposta dall''API).';
revoke all on function public.dextera_admin_azzera_dispositivi(date) from public, anon, authenticated, service_role;
grant execute on function public.dextera_admin_azzera_dispositivi(date) to authenticated;

commit;

notify pgrst, 'reload schema';
