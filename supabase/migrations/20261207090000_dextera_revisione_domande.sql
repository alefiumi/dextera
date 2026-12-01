-- Dextera: domande scritte nel gestionale nella revisione online (dopo il rilascio 5, seconda parte, v0.102.0).
-- Le domande dell'anatomia riportate in testi/domande.json (voci domanda.dx.<satellite>.<n>) diventano un tipo di dati come gli altri:
-- un docente revisore con l'area «domande» può proporre correzioni dalla pagina revisione/, l'amministratore decide in admin/.
-- Cambia solo: l'elenco delle aree ammesse (staff_role_aree e dextera_admin_ruolo) e private.tipo_dato (prefisso domanda. → domande).
-- Nessuna tabella nuova, nessun dato toccato. Si può rieseguire.

begin;

alter table public.staff_role drop constraint if exists staff_role_aree;
alter table public.staff_role add constraint staff_role_aree check (cardinality(aree) <= 30 and aree <@ array[
  'ossa', 'reperi', 'muscoli', 'encefalo', 'nervi-cranici', 'torace', 'gruppi', 'casi', 'neuro', 'correzioni',
  'ucbm-biologia', 'ucbm-chimica', 'ucbm-fisica',
  'mcb-patologia', 'mcb-terapie', 'mcb-scienze', 'mcb-igiene', 'mcb-apparati', 'domande']::text[]);

-- tipo (file di testi/) di un dato dal prefisso del suo id; null = sconosciuto
create or replace function private.tipo_dato(p text) returns text
language sql immutable set search_path = '' as $$
  select case
    when p like 'osso.%' then 'ossa'           when p like 'repere.%' then 'reperi'
    when p like 'muscolo.%' then 'muscoli'     when p like 'encefalo.%' then 'encefalo'
    when p like 'nervo.%' then 'nervi-cranici' when p like 'torace.%' then 'torace'
    when p like 'gruppo.%' then 'gruppi'       when p like 'caso.%' then 'casi'
    when p like 'neuro.%' then 'neuro'         when p like 'correzione.%' then 'correzioni'
    when p like 'ucbm.bio.%' then 'ucbm-biologia' when p like 'ucbm.chi.%' then 'ucbm-chimica'
    when p like 'ucbm.fis.%' then 'ucbm-fisica'
    when p like 'mcb.pat.%' then 'mcb-patologia' when p like 'mcb.ter.%' then 'mcb-terapie'
    when p like 'mcb.sci.%' then 'mcb-scienze'   when p like 'mcb.igi.%' then 'mcb-igiene'
    when p like 'mcb.app.%' then 'mcb-apparati'
    when p like 'domanda.%' then 'domande'
  end
$$;

-- amministratore: dà, cambia o toglie il ruolo di una persona (p_ruolo null = nessun ruolo).
-- Non si cambia il proprio ruolo e non si toglie l'ultimo amministratore.
create or replace function public.dextera_admin_ruolo(p_user uuid, p_ruolo text, p_nome text default null,
  p_area text default null, p_aree text[] default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_admin(); s public.staff_role;
begin
  if p_user = u then raise exception 'non puoi cambiare il tuo ruolo' using errcode = 'P0001', hint = 'dextera_se_stesso'; end if;
  if not exists (select 1 from auth.users where id = p_user) then
    raise exception 'utente non trovato' using errcode = 'P0001', hint = 'dextera_trovata';
  end if;
  if p_ruolo is null then
    delete from public.staff_role where user_id = p_user;
    return null;
  end if;
  if p_ruolo not in ('admin', 'revisore') then
    raise exception 'ruolo non valido' using errcode = 'P0001', hint = 'dextera_ruolo';
  end if;
  if not (coalesce(p_aree, '{}') <@ array['ossa', 'reperi', 'muscoli', 'encefalo', 'nervi-cranici', 'torace', 'gruppi', 'casi',
      'neuro', 'correzioni', 'ucbm-biologia', 'ucbm-chimica', 'ucbm-fisica', 'mcb-patologia', 'mcb-terapie', 'mcb-scienze',
      'mcb-igiene', 'mcb-apparati', 'domande']::text[]) then
    raise exception 'area non valida' using errcode = 'P0001', hint = 'dextera_area';
  end if;
  insert into public.staff_role (user_id, ruolo, nome, area, aree, aggiunto_da)
    values (p_user, p_ruolo, nullif(btrim(coalesce(p_nome, '')), ''), nullif(btrim(coalesce(p_area, '')), ''),
            (select coalesce(array_agg(distinct a order by a), '{}') from unnest(coalesce(p_aree, '{}')) a), u)
    on conflict (user_id) do update set ruolo = excluded.ruolo, nome = excluded.nome, area = excluded.area, aree = excluded.aree
      where public.staff_role.user_id = p_user
    returning * into s;
  return jsonb_build_object('id', s.user_id, 'ruolo', s.ruolo, 'nome', s.nome, 'area', s.area, 'aree', to_jsonb(s.aree));
end $$;

revoke all on function private.tipo_dato(text) from public, anon, authenticated;
revoke all on function public.dextera_admin_ruolo(uuid, text, text, text, text[]) from public, anon, authenticated;
grant execute on function public.dextera_admin_ruolo(uuid, text, text, text, text[]) to authenticated;

commit;
