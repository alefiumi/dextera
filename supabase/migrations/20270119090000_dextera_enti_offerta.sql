-- Dextera v0.195.0: enti, galassie proprie e offerta per ente (docs/universo.md sezione 8; scelte dell'autore del 16/12/2026).
-- 1. Catalogo: campo nuovo «ente» (di chi è la galassia: vuoto = Dextera; es. «aba» per la copia di LUISS o per UCBM). Se ne decide la
--    visibilità nell'app madre con gli stessi campi di sempre (nascosto, riservato, solo_enti, vetrina). private.nodo_campi e
--    private.nodo_valido riscritte da 20270118090000_dextera_enti_vetrina.sql (se si riapplica quello, rieseguire questo).
-- 2. Offerta dell'ente, galassia per galassia (dextera_enti.offerta: {galassia: {nascosto, riservato, vetrina, ordine, descrizione}}): lo
--    stesso menu dell'app madre. Le galassie dell'ente sono le comprate o proprie (dextera_ente_percorsi) più quelle aggiunte dal catalogo
--    (gratis). Senza una scelta: aggiunta = aperta a tutti; comprata = «come in Dextera» (riservato null: l'app la apre a tutti se nel catalogo
--    non è riservata, altrimenti solo ai membri), aperta a tutti se era tra le gratuite, in vetrina se lo era.
--    private.ente_offerta(e) dà l'offerta effettiva; private.ente_vista(e) ne ricava per l'app gratis, vetrina_percorsi, nascosti e testi
--    (ordine e descrizione dell'ente). Le galassie nascoste non si aprono neanche ai membri.
-- 3. dextera_ente_offerta(ente) e dextera_ente_offerta_salva(ente, galassia, p): amministratori, segreteria e referente dell'ente
--    (il collaboratore solo legge). Con galassia null, p = {gratis_ospiti, vetrina_ospiti}; con p null si toglie una galassia aggiunta.
-- 4. dextera_ente_dominio e dextera_miei_percorsi come in 20270118090000_dextera_enti_vetrina.sql, senza le galassie nascoste.
-- Ordine: prima l'app 0.195.0 (compatibile con prima e dopo), poi questo file. Si può rieseguire.

begin;

alter table public.dextera_enti add column if not exists offerta jsonb not null default '{}'::jsonb;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'dextera_enti_offerta_ok') then
    alter table public.dextera_enti add constraint dextera_enti_offerta_ok check (jsonb_typeof(offerta) = 'object' and pg_column_size(offerta) <= 30000);
  end if;
end $$;

-- ---------- catalogo: «ente» ----------
create or replace function private.nodo_campi(p_ambito text, p_tipo text) returns text[]
language sql immutable set search_path = '' as $$
  select case
    when p_ambito = 'catalogo' then array['nome', 'descrizione', 'nascosto', 'bozza', 'ordine', 'riservato', 'solo_enti', 'vetrina', 'ente']
    when p_ambito = 'domande' then array['passo', 'd', 'o', 'x', 'c', 's', 'u']
    when p_ambito = 'casi' then array['clues', 'a', 'opts', 'r', 'mid', 'bid']
    when p_ambito <> 'mappa' then array['genitore', 'ordine', 'passi', 'caso', 'esame', 'ospite_di']
    when p_tipo = 'corso' then array['nome', 'modulo', 'quiz', 'in_arrivo', 'nota', 'fonte']
    when p_tipo = 'pianeta' then array['nome', 'genitore', 'titolo', 'domande_test']
    when p_tipo = 'satellite' then array['nome', 'genitore', 'ordine', 'programma']
    else array['nome', 'genitore', 'n', 'tipo', 'aspetto', 'domande', 'giochi', 'strutture', 'salta', 'senza_figura', 'casi',
               'non_3d', 'solo_2d', 'solo_3d']
  end
$$;

create or replace function private.nodo_valido(p_ambito text, p_id text, p_tipo text, p_dati jsonb, p_nuovo boolean, p_tolto boolean)
returns void language plpgsql immutable set search_path = '' as $$
declare k text; v jsonb;
begin
  if p_ambito is null or p_ambito !~ '^[a-z0-9-]{1,40}$' or p_ambito = 'app' then
    raise exception 'ambito non valido' using errcode = 'P0001', hint = 'dextera_nodo';
  end if;
  if p_dati is null or jsonb_typeof(p_dati) <> 'object' or pg_column_size(p_dati) > 60000 then
    raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_nodo';
  end if;
  if coalesce(p_nuovo, false) and coalesce(p_tolto, false) then
    raise exception 'nuovo e tolto insieme' using errcode = 'P0001', hint = 'dextera_nodo';
  end if;

  -- ---------- catalogo dei percorsi (Universo, v0.175.0) ----------
  if p_ambito = 'catalogo' or p_tipo = 'percorso' then
    if p_ambito <> 'catalogo' or p_tipo is distinct from 'percorso' or p_id is null or p_id !~ '^[a-z0-9-]{1,30}$'
       or p_id in ('app', 'mappa', 'catalogo', 'domande', 'casi', 'tutto') then
      raise exception 'id del percorso non valido' using errcode = 'P0001', hint = 'dextera_percorso_id';
    end if;
    if p_id = 'base' and (coalesce(p_tolto, false) or coalesce(p_dati -> 'nascosto' = 'true'::jsonb, false)
        or coalesce(p_dati -> 'riservato' = 'true'::jsonb, false) or coalesce(p_dati -> 'solo_enti' = 'true'::jsonb, false)
        or coalesce(jsonb_typeof(p_dati -> 'ente') = 'string', false)) then
      raise exception 'il percorso completo non si toglie, non si nasconde, non è riservato e si vede in Dextera' using errcode = 'P0001', hint = 'dextera_percorso_base';
    end if;
    for k, v in select * from jsonb_each(p_dati) loop
      if not (k = any (private.nodo_campi(p_ambito, p_tipo))) then
        raise exception 'campo non ammesso: %', k using errcode = 'P0001', hint = 'dextera_nodo_campo';
      end if;
      if k = 'nome' and not private.testo_ok(v, 80) then
        raise exception 'nome non valido' using errcode = 'P0001', hint = 'dextera_nodo_nome';
      end if;
      if k = 'descrizione' and not (jsonb_typeof(v) = 'null' or private.testo_ok(v, 300)) then
        raise exception 'descrizione non valida' using errcode = 'P0001', hint = 'dextera_nodo';
      end if;
      if k in ('nascosto', 'bozza', 'riservato', 'solo_enti', 'vetrina') and jsonb_typeof(v) not in ('boolean', 'null') then
        raise exception 'campo % non valido', k using errcode = 'P0001', hint = 'dextera_nodo';
      end if;
      if k = 'ente' and not (jsonb_typeof(v) = 'null' or (jsonb_typeof(v) = 'string' and (v #>> '{}') ~ '^[a-z0-9-]{2,30}$')) then
        raise exception 'ente non valido' using errcode = 'P0001', hint = 'dextera_nodo';
      end if;
      if k = 'ordine' and not (jsonb_typeof(v) = 'null' or (jsonb_typeof(v) = 'number' and (v #>> '{}')::numeric between 1 and 99)) then
        raise exception 'posizione non valida' using errcode = 'P0001', hint = 'dextera_nodo';
      end if;
    end loop;
    if coalesce(p_nuovo, false) and not private.testo_ok(p_dati -> 'nome', 80) then
      raise exception 'percorso nuovo senza nome' using errcode = 'P0001', hint = 'dextera_nodo_nuovo';
    end if;
    return;
  end if;
  -- i nodi di un percorso stanno nell'ambito con il suo id: mai negli ambiti riservati
  if p_ambito in ('catalogo', 'tutto') then
    raise exception 'ambito non valido' using errcode = 'P0001', hint = 'dextera_nodo';
  end if;

  -- ---------- domande ----------
  if p_ambito = 'domande' or p_tipo = 'domanda' then
    if p_ambito <> 'domande' or p_tipo is distinct from 'domanda' or p_id is null or char_length(p_id) > 100
       or p_id !~ '^q\.[a-z0-9-]{1,40}(\.[a-z0-9-]{1,40}){1,4}$' then
      raise exception 'id della domanda non valido' using errcode = 'P0001', hint = 'dextera_domanda_id';
    end if;
    for k in select jsonb_object_keys(p_dati) loop
      if not (k = any (private.nodo_campi(p_ambito, p_tipo))) then
        raise exception 'campo non ammesso: %', k using errcode = 'P0001', hint = 'dextera_nodo_campo';
      end if;
    end loop;
    if coalesce(p_tolto, false) then return; end if;
    -- (coalesce: un campo che manca dà null, che in un «if» varrebbe come falso e lascerebbe passare la riga)
    if not coalesce(jsonb_typeof(p_dati -> 'passo') = 'string' and (p_dati ->> 'passo') ~ '^[a-z0-9-]{1,40}\.[0-9]{1,2}$', false)
       or not private.testo_ok(p_dati -> 'd', 2000) or not private.testo_ok(p_dati -> 'x', 3000)
       or not private.testi_ok(p_dati -> 'o', 2, 6, 300)
       or (select count(distinct lower(btrim(e #>> '{}'))) from jsonb_array_elements(p_dati -> 'o') e) <> jsonb_array_length(p_dati -> 'o')
       or (p_dati ? 'c' and not private.testo_ok(p_dati -> 'c', 4000))
       or (p_dati ? 'u' and not private.testo_ok(p_dati -> 'u', 20))
       or (p_dati ? 's' and not (jsonb_typeof(p_dati -> 's') = 'array' and jsonb_array_length(p_dati -> 's') between 1 and 20
           and not exists (select 1 from jsonb_array_elements(p_dati -> 's') e
                           where not (jsonb_typeof(e) = 'number' or (jsonb_typeof(e) = 'string' and char_length(btrim(e #>> '{}')) between 1 and 120))))) then
      raise exception 'domanda incompleta o non valida' using errcode = 'P0001', hint = 'dextera_domanda';
    end if;
    return;
  end if;

  -- ---------- casi clinici ----------
  if p_ambito = 'casi' or p_tipo = 'caso' then
    if p_ambito <> 'casi' or p_tipo is distinct from 'caso' or p_id is null or p_id !~ '^(corpo|neuro|cuore|polmoni)\.[a-z0-9-]{1,20}$' then
      raise exception 'id del caso non valido' using errcode = 'P0001', hint = 'dextera_caso_id';
    end if;
    for k in select jsonb_object_keys(p_dati) loop
      if not (k = any (private.nodo_campi(p_ambito, p_tipo))) then
        raise exception 'campo non ammesso: %', k using errcode = 'P0001', hint = 'dextera_nodo_campo';
      end if;
    end loop;
    if coalesce(p_tolto, false) then return; end if;
    if not private.testi_ok(p_dati -> 'clues', 1, 6, 600) or not private.testo_ok(p_dati -> 'a', 200)
       or not private.testi_ok(p_dati -> 'opts', 2, 6, 200) or not private.testo_ok(p_dati -> 'r', 3000)
       or not exists (select 1 from jsonb_array_elements(p_dati -> 'opts') e where btrim(e #>> '{}') = btrim(p_dati ->> 'a'))
       or (select count(distinct lower(btrim(e #>> '{}'))) from jsonb_array_elements(p_dati -> 'opts') e) <> jsonb_array_length(p_dati -> 'opts')
       or (p_dati ? 'mid' and not (jsonb_typeof(p_dati -> 'mid') = 'string' and (p_dati ->> 'mid') ~ '^[a-z0-9.:-]{1,80}$'))
       or (p_dati ? 'bid' and not (jsonb_typeof(p_dati -> 'bid') = 'string' and (p_dati ->> 'bid') ~ '^[a-z0-9.:-]{1,80}$')) then
      raise exception 'caso incompleto o non valido' using errcode = 'P0001', hint = 'dextera_caso';
    end if;
    return;
  end if;

  -- ---------- corsi, pianeti, satelliti e passi (come nella prima parte) ----------
  if p_id is null or p_id !~ '^[a-z0-9-]{1,40}(\.[0-9]{1,2})?$' or p_tipo is null
     or p_tipo not in ('corso', 'pianeta', 'satellite', 'passo') or (p_tipo = 'passo') <> (p_id like '%.%') then
    raise exception 'id o tipo non valido' using errcode = 'P0001', hint = 'dextera_nodo_id';
  end if;
  for k, v in select * from jsonb_each(p_dati) loop
    if not (k = any (private.nodo_campi(p_ambito, p_tipo))) then
      raise exception 'campo non ammesso: %', k using errcode = 'P0001', hint = 'dextera_nodo_campo';
    end if;
    if k in ('nome', 'titolo', 'nota', 'fonte', 'programma', 'aspetto', 'modulo', 'quiz', 'caso', 'ospite_di', 'genitore', 'tipo')
       and not (jsonb_typeof(v) = 'null' or (jsonb_typeof(v) = 'string' and char_length(v #>> '{}') <= 2000)) then
      raise exception 'campo % non valido', k using errcode = 'P0001', hint = 'dextera_nodo';
    end if;
    if k = 'nome' and (jsonb_typeof(v) <> 'string' or char_length(btrim(v #>> '{}')) not between 1 and 120) then
      raise exception 'nome non valido' using errcode = 'P0001', hint = 'dextera_nodo_nome';
    end if;
    if k = 'genitore' and not (jsonb_typeof(v) = 'null' or (jsonb_typeof(v) = 'string' and (v #>> '{}') ~ '^[a-z0-9-]{1,40}$')) then
      raise exception 'genitore non valido' using errcode = 'P0001', hint = 'dextera_nodo';
    end if;
    if k in ('ordine', 'n', 'domande_test') and not (jsonb_typeof(v) = 'number' and (v #>> '{}')::numeric between 0 and 999) then
      raise exception 'campo % non valido', k using errcode = 'P0001', hint = 'dextera_nodo';
    end if;
    if k in ('in_arrivo', 'salta') and jsonb_typeof(v) <> 'boolean' then
      raise exception 'campo % non valido', k using errcode = 'P0001', hint = 'dextera_nodo';
    end if;
    if k in ('domande', 'giochi', 'senza_figura', 'casi', 'non_3d', 'solo_2d', 'solo_3d', 'passi')
       and not (jsonb_typeof(v) = 'array' and jsonb_array_length(v) <= 600
                and not exists (select 1 from jsonb_array_elements(v) e
                                where jsonb_typeof(e) <> 'string' or char_length(e #>> '{}') not between 1 and 120)) then
      raise exception 'elenco % non valido', k using errcode = 'P0001', hint = 'dextera_nodo';
    end if;
    if k = 'strutture' and not ((jsonb_typeof(v) = 'string' and (v #>> '{}') = 'tutte')
       or (jsonb_typeof(v) = 'array' and jsonb_array_length(v) <= 600
           and not exists (select 1 from jsonb_array_elements(v) e
                           where jsonb_typeof(e) <> 'string' or char_length(e #>> '{}') not between 1 and 120))) then
      raise exception 'strutture non valide' using errcode = 'P0001', hint = 'dextera_nodo';
    end if;
    if k = 'esame' and not (jsonb_typeof(v) = 'object' and (select count(*) from jsonb_object_keys(v)) <= 5
                            and pg_column_size(v) <= 2000) then
      raise exception 'esame non valido' using errcode = 'P0001', hint = 'dextera_nodo';
    end if;
  end loop;
  if p_ambito = 'mappa' and coalesce(p_nuovo, false) and (
       not (p_dati ? 'nome')
       or (p_tipo <> 'corso' and jsonb_typeof(p_dati -> 'genitore') is distinct from 'string')
       or (p_tipo = 'passo' and not (p_dati ? 'n' and p_dati ? 'tipo'))
       or (p_tipo = 'corso' and not (p_dati ? 'modulo' or p_dati ? 'quiz'))) then
    raise exception 'nodo nuovo incompleto' using errcode = 'P0001', hint = 'dextera_nodo_nuovo';
  end if;
  if p_ambito <> 'mappa' and not coalesce(p_tolto, false) and p_tipo <> 'corso' and jsonb_typeof(p_dati -> 'genitore') is distinct from 'string' then
    raise exception 'genitore mancante' using errcode = 'P0001', hint = 'dextera_nodo';
  end if;
end $$;

-- ---------- offerta dell'ente ----------
-- offerta effettiva: {galassia: {comprata, nascosto, riservato, vetrina, ordine, descrizione}} per comprate/proprie e aggiunte
create or replace function private.ente_offerta(e public.dextera_enti) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_object_agg(g.id, jsonb_build_object(
      'comprata', g.comprata,
      'nascosto', coalesce((e.offerta -> g.id ->> 'nascosto')::boolean, false),
      'riservato', coalesce((e.offerta -> g.id -> 'riservato'), case when not g.comprata or g.id = any (e.gratis) then 'false'::jsonb else 'null'::jsonb end),
      'vetrina', coalesce((e.offerta -> g.id ->> 'vetrina')::boolean, e.vetrina and g.id = any (e.vetrina_percorsi)),
      'ordine', e.offerta -> g.id -> 'ordine',
      'descrizione', e.offerta -> g.id -> 'descrizione')), '{}'::jsonb)
  from (select p.percorso id, true comprata from public.dextera_ente_percorsi p where p.ente_id = e.id
        union select x, false from unnest(e.gratis) x where not exists (select 1 from public.dextera_ente_percorsi p where p.ente_id = e.id and p.percorso = x)) g
$$;
-- galassie dell'ente che si aprono ai membri (comprate o proprie, non nascoste)
create or replace function private.ente_percorsi_aperti(e public.dextera_enti) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(p.percorso order by p.percorso), '[]'::jsonb) from public.dextera_ente_percorsi p
  where p.ente_id = e.id and not coalesce((e.offerta -> p.percorso ->> 'nascosto')::boolean, false)
$$;
-- vista per l'app (stesse chiavi della v0.192.0, più nascosti e testi)
create or replace function private.ente_vista(e public.dextera_enti) returns jsonb
language sql stable set search_path = '' as $$
  with o as (select k, v from jsonb_each(private.ente_offerta(e)) x(k, v))
  select jsonb_build_object(
    'gratis', coalesce((select jsonb_agg(k order by k) from o where not (v ->> 'nascosto')::boolean and v -> 'riservato' = 'false'::jsonb), '[]'::jsonb),
    'come_dextera', coalesce((select jsonb_agg(k order by k) from o where not (v ->> 'nascosto')::boolean and jsonb_typeof(v -> 'riservato') = 'null'), '[]'::jsonb),
    'gratis_ospiti', e.gratis_ospiti,
    'vetrina', exists (select 1 from o where (v ->> 'comprata')::boolean and v -> 'riservato' is distinct from 'false'::jsonb and (v ->> 'vetrina')::boolean and not (v ->> 'nascosto')::boolean),
    'vetrina_ospiti', e.vetrina_ospiti,
    'vetrina_percorsi', coalesce((select jsonb_agg(k order by k) from o where (v ->> 'comprata')::boolean and v -> 'riservato' is distinct from 'false'::jsonb
      and (v ->> 'vetrina')::boolean and not (v ->> 'nascosto')::boolean), '[]'::jsonb),
    'nascosti', coalesce((select jsonb_agg(k order by k) from o where (v ->> 'nascosto')::boolean), '[]'::jsonb),
    'testi', coalesce((select jsonb_object_agg(k, jsonb_strip_nulls(jsonb_build_object('ordine', v -> 'ordine', 'descrizione', v -> 'descrizione')))
      from o where not (v ->> 'nascosto')::boolean and (jsonb_typeof(v -> 'ordine') = 'number' or jsonb_typeof(v -> 'descrizione') = 'string')), '{}'::jsonb))
$$;
revoke all on function private.ente_offerta(public.dextera_enti), private.ente_percorsi_aperti(public.dextera_enti), private.ente_vista(public.dextera_enti)
  from public, anon, authenticated;

-- l'app aperta da un dominio dell'ente
create or replace function interno.dextera_ente_dominio(p_host text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare e public.dextera_enti;
begin
  select * into e from public.dextera_enti where dominio = lower(btrim(coalesce(p_host, '')));
  if not found or not private.ente_valido(e) then return null; end if;
  return jsonb_build_object('id', e.id, 'nome', e.nome, 'percorsi', private.ente_percorsi_aperti(e), 'marchio', private.ente_marchio(e),
    'vista', private.ente_vista(e));
end $$;

create or replace function interno.dextera_miei_percorsi() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); t boolean; s jsonb; v jsonb;
begin
  if u is null then return jsonb_build_object('tutti', false, 'percorsi', '[]'::jsonb, 'enti', '[]'::jsonb, 'solo', null, 'vetrina', '[]'::jsonb); end if;
  t := exists (select 1 from public.staff_role where user_id = u) or exists (select 1 from public.dextera_admin where user_id = u);
  if not t then
    with ids as (
      select m.ente_id id from public.dextera_ente_membri m join public.dextera_enti e on e.id = m.ente_id where m.user_id = u and private.ente_valido(e)
      union select st.ente_id from public.dextera_ente_staff st join public.dextera_enti e on e.id = st.ente_id where st.user_id = u and not e.archiviato),
    miei as (select e, private.ente_vista(e) vi from ids join public.dextera_enti e on e.id = ids.id)
    select (select jsonb_agg(distinct x.p) from (
              select jsonb_array_elements_text(private.ente_percorsi_aperti(miei.e)) p from miei
              union select jsonb_array_elements_text(miei.vi -> 'gratis') from miei) x),
           (select jsonb_agg(distinct y.p) from (select jsonb_array_elements_text(miei.vi -> 'vetrina_percorsi') p from miei) y)
      into s, v;
  end if;
  return jsonb_build_object(
    'tutti', t,
    'solo', s,
    'vetrina', coalesce(v, '[]'::jsonb),
    'percorsi', coalesce((select jsonb_agg(distinct x.p) from (
        select jsonb_array_elements_text(private.ente_percorsi_aperti(e)) p from public.dextera_ente_membri m join public.dextera_enti e on e.id = m.ente_id
          where m.user_id = u and private.ente_valido(e)
        union select jsonb_array_elements_text(private.ente_percorsi_aperti(e)) from public.dextera_ente_staff s join public.dextera_enti e on e.id = s.ente_id where s.user_id = u
        union select c.percorso from public.dextera_classe_studenti s join public.dextera_classi c on c.id = s.classe_id
          where s.user_id = u and not c.archiviata
        union select o.percorso from public.dextera_iscrizioni i join public.dextera_offerte o on o.id = i.offerta_id
          where i.user_id = u and i.stato = 'attiva' and o.percorso is not null) x), '[]'::jsonb),
    'enti', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'nome', e.nome, 'valido', private.ente_valido(e),
        'percorsi', private.ente_percorsi_aperti(e), 'entrato_il', m.entrato_il, 'marchio', private.ente_marchio(e), 'vista', private.ente_vista(e)) order by e.nome)
      from public.dextera_ente_membri m join public.dextera_enti e on e.id = m.ente_id where m.user_id = u), '[]'::jsonb));
end $$;

-- ---------- gestionale: offerta dell'ente (amministratori, segreteria, referente; il collaboratore legge) ----------
create or replace function private.ente_offerta_gestionale(e public.dextera_enti) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('percorsi', private.ente_percorsi(e.id), 'gratis', to_jsonb(e.gratis), 'gratis_ospiti', e.gratis_ospiti,
    'vetrina_ospiti', e.vetrina_ospiti, 'offerta', private.ente_offerta(e))
$$;
revoke all on function private.ente_offerta_gestionale(public.dextera_enti) from public, anon, authenticated;

create or replace function interno.dextera_ente_offerta(p_ente text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare a uuid := private.solo_ente(p_ente, false); e public.dextera_enti;
begin
  select * into e from public.dextera_enti where id = p_ente;
  if not found then raise exception 'ente non trovato' using errcode = 'P0001', hint = 'dextera_ente_id'; end if;
  return private.ente_offerta_gestionale(e);
end $$;

-- p_gal null: p = {gratis_ospiti, vetrina_ospiti}. p_gal e p oggetto: {nascosto, riservato, vetrina, ordine, descrizione} (le chiavi assenti
-- restano come sono; una galassia non dell'ente si aggiunge). p_gal e p null: si toglie una galassia aggiunta (non una comprata o propria).
create or replace function interno.dextera_ente_offerta_salva(p_ente text, p_gal text, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_ente(p_ente, true); e public.dextera_enti; comprata boolean; o jsonb;
begin
  perform 1 from public.dextera_enti where id = p_ente for update;
  if not found then raise exception 'ente non trovato' using errcode = 'P0001', hint = 'dextera_ente_id'; end if;
  if p_gal is null then
    if jsonb_typeof(coalesce(p, 'null'::jsonb)) <> 'object'
       or exists (select 1 from jsonb_each(p) x where x.key not in ('gratis_ospiti', 'vetrina_ospiti') or jsonb_typeof(x.value) <> 'boolean') then
      raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_ente_vista';
    end if;
    update public.dextera_enti set
      gratis_ospiti = coalesce((p ->> 'gratis_ospiti')::boolean, gratis_ospiti),
      vetrina_ospiti = coalesce((p ->> 'vetrina_ospiti')::boolean, vetrina_ospiti)
    where id = p_ente;
  else
    if p_gal !~ '^[a-z0-9-]{1,30}$' then raise exception 'galassia non valida' using errcode = 'P0001', hint = 'dextera_ente_vista'; end if;
    comprata := exists (select 1 from public.dextera_ente_percorsi where ente_id = p_ente and percorso = p_gal);
    if p is null then
      if comprata then raise exception 'galassia comprata o propria: si toglie dalla scheda dell''ente' using errcode = 'P0001', hint = 'dextera_ente_comprata'; end if;
      update public.dextera_enti set gratis = array_remove(gratis, p_gal), offerta = offerta - p_gal where id = p_ente;
    else
      if jsonb_typeof(p) <> 'object'
         or exists (select 1 from jsonb_each(p) x where x.key not in ('nascosto', 'riservato', 'vetrina', 'ordine', 'descrizione'))
         or exists (select 1 from jsonb_each(p) x where x.key in ('nascosto', 'vetrina') and jsonb_typeof(x.value) <> 'boolean')
         or (p ? 'riservato' and jsonb_typeof(p -> 'riservato') not in ('boolean', 'null'))
         or (p ? 'ordine' and not (jsonb_typeof(p -> 'ordine') = 'null' or (jsonb_typeof(p -> 'ordine') = 'number' and (p ->> 'ordine')::numeric between 1 and 99
             and (p ->> 'ordine')::numeric = floor((p ->> 'ordine')::numeric))))
         or (p ? 'descrizione' and not (jsonb_typeof(p -> 'descrizione') = 'null' or private.testo_ok(p -> 'descrizione', 300))) then
        raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_ente_vista';
      end if;
      select offerta into o from public.dextera_enti where id = p_ente;
      -- un null toglie la scelta (riservato null = come in Dextera; ordine e descrizione null = nessuna)
      o := jsonb_set(o, array[p_gal], jsonb_strip_nulls(coalesce(o -> p_gal, '{}'::jsonb) || p));
      begin
        update public.dextera_enti set offerta = o,
          gratis = case when comprata or p_gal = any (gratis) then gratis else array_append(gratis, p_gal) end
        where id = p_ente;
      exception when check_violation then raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_ente_vista';
      end;
    end if;
  end if;
  perform private.registra('ente_offerta', a, null, jsonb_build_object('ente', p_ente, 'galassia', p_gal, 'campi', case when p is null then null else (select jsonb_agg(k) from jsonb_object_keys(p) k) end));
  select * into e from public.dextera_enti where id = p_ente;
  return private.ente_offerta_gestionale(e);
end $$;

revoke all on function interno.dextera_ente_dominio(text), interno.dextera_miei_percorsi(), interno.dextera_ente_offerta(text),
  interno.dextera_ente_offerta_salva(text, text, jsonb) from public, anon, authenticated, service_role;
grant execute on function interno.dextera_ente_dominio(text), interno.dextera_miei_percorsi() to anon, authenticated;
grant execute on function interno.dextera_ente_offerta(text), interno.dextera_ente_offerta_salva(text, text, jsonb) to authenticated;
create or replace function public.dextera_ente_offerta(p_ente text) returns jsonb language sql stable security invoker set search_path = '' as 'select interno.dextera_ente_offerta($1)';
create or replace function public.dextera_ente_offerta_salva(p_ente text, p_gal text, p jsonb) returns jsonb language sql security invoker set search_path = '' as 'select interno.dextera_ente_offerta_salva($1, $2, $3)';
revoke all on function public.dextera_ente_offerta(text), public.dextera_ente_offerta_salva(text, text, jsonb) from public, anon;
grant execute on function public.dextera_ente_offerta(text), public.dextera_ente_offerta_salva(text, text, jsonb) to authenticated;

commit;

notify pgrst, 'reload schema';
