-- Conteggio dei dispositivi anche dai domini propri degli enti (15/12/2026, chiesto dall'autore: Dextera su edu.aba2020.it).
--
-- Finora dextera_conta contava solo le chiamate con intestazione Origin = https://alefiumi.github.io (20261213090000_dextera_conta_vera.sql).
-- Ora conta anche https://<dominio> quando <dominio> è il dominio di un ente in dextera_enti (colonna dominio, impostata nel gestionale,
-- 🏢 Enti → marchio). Le prove in locale, gli script e curl senza Origin restano fuori; il tetto di 1000 dispositivi nuovi al giorno resta.
-- Il dominio vale anche se l'ente è scaduto o archiviato: il conteggio misura l'uso dell'app, non il contratto.
--
-- Si sostituisce solo la funzione vera in `interno` (la funzione ponte in public c'è già), con gli stessi permessi.
-- Nessun cambio nell'app: si può applicare quando si vuole.

begin;

create or replace function interno.dextera_conta(p_id uuid, p_installata boolean, p_account boolean, p_piattaforma text,
  p_versione text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare o date := private.oggi(); u date; pf text := coalesce(p_piattaforma, 'altro'); v text := p_versione;
  org text := lower(coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'origin', ''));
begin
  if p_id is null then return; end if;
  -- solo dalla pagina pubblicata o dal dominio di un ente: le prove (localhost, script, curl) non contano
  if org <> 'https://alefiumi.github.io' and not (org like 'https://%' and exists (
       select 1 from public.dextera_enti where dominio is not null and dominio = substr(org, 9))) then
    return;
  end if;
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

commit;

notify pgrst, 'reload schema';
