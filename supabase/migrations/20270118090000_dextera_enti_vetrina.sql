-- Dextera v0.192.0: enti, rilascio 3 parte A (docs/universo.md, sezione 6; scelte dell'autore del 16/12/2026).
-- 1. Galassie gratuite dell'ente: dextera_enti.gratis (id di galassie del catalogo, anche non dell'ente) e gratis_ospiti (vero di serie: si
--    vedono anche senza account; falso = chi non è registrato sul dominio dell'ente non vede nessuna galassia aperta).
-- 2. Vetrina dell'ente: vetrina (acceso/spento), vetrina_ospiti (anche senza account), vetrina_percorsi (le galassie dell'ente da mostrare con
--    il lucchetto). private.ente_vista(e) dà all'app la vista effettiva (galassie in vetrina solo fra quelle dell'ente, vuote se spenta).
-- 3. Catalogo: campi nuovi solo_enti («non mostrare in Dextera»: si offre solo dagli enti) e vetrina («in vetrina su Dextera»: con il
--    lucchetto nell'app madre a chi non la vede). private.nodo_campi e private.nodo_valido riscritte da 20270104090000_dextera_enti.sql
--    (se si riapplica quel file, o 20270103090000_dextera_catalogo.sql o …_domande.sql, rieseguire questo).
-- 4. dextera_ente_dominio dà anche «vista»; dextera_miei_percorsi (da 20270112090000_dextera_enti_solo.sql) mette in «solo» anche le galassie
--    gratuite degli enti, dà «vetrina» (galassie in vetrina dei propri enti, non già aperte) e la «vista» di ogni ente.
-- 5. Gestionale (amministratori e segreteria): dextera_admin_ente_vista(ente) e dextera_admin_ente_vista_salva(ente, p).
-- Ordine: prima l'app 0.192.0 (compatibile con prima e dopo), poi questo file. Si può rieseguire.

begin;

alter table public.dextera_enti add column if not exists gratis text[] not null default '{}';
alter table public.dextera_enti add column if not exists gratis_ospiti boolean not null default true;
alter table public.dextera_enti add column if not exists vetrina boolean not null default false;
alter table public.dextera_enti add column if not exists vetrina_ospiti boolean not null default false;
alter table public.dextera_enti add column if not exists vetrina_percorsi text[] not null default '{}';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'dextera_enti_vista_ok') then
    alter table public.dextera_enti add constraint dextera_enti_vista_ok check (
      cardinality(gratis) <= 30 and cardinality(vetrina_percorsi) <= 30
      and array_to_string(gratis, ',') ~ '^([a-z0-9-]{1,30}(,[a-z0-9-]{1,30})*)?$'
      and array_to_string(vetrina_percorsi, ',') ~ '^([a-z0-9-]{1,30}(,[a-z0-9-]{1,30})*)?$');
  end if;
end $$;

-- ---------- catalogo: solo_enti e vetrina ----------
create or replace function private.nodo_campi(p_ambito text, p_tipo text) returns text[]
language sql immutable set search_path = '' as $$
  select case
    when p_ambito = 'catalogo' then array['nome', 'descrizione', 'nascosto', 'bozza', 'ordine', 'riservato', 'solo_enti', 'vetrina']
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
        or coalesce(p_dati -> 'riservato' = 'true'::jsonb, false) or coalesce(p_dati -> 'solo_enti' = 'true'::jsonb, false)) then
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

-- ---------- aiuti ----------
create or replace function private.codice_ente() returns text
language plpgsql volatile set search_path = '' as $$
declare alfa text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; c text;
begin
  loop
    select string_agg(substr(alfa, 1 + floor(random() * 32)::int, 1), '') into c from generate_series(1, 8);
    exit when not exists (select 1 from public.dextera_enti where codice = c);
  end loop;
  return c;
end $$;
-- l'ente vale oggi? (non archiviato, dentro le date del contratto)
create or replace function private.ente_valido(e public.dextera_enti) returns boolean
language sql stable set search_path = '' as $$
  select not e.archiviato and (e.dal is null or e.dal <= private.oggi()) and (e.al is null or e.al >= private.oggi())
$$;

-- ---------- vista dell'ente per l'app ----------
create or replace function private.ente_vista(e public.dextera_enti) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('gratis', to_jsonb(e.gratis), 'gratis_ospiti', e.gratis_ospiti, 'vetrina', e.vetrina, 'vetrina_ospiti', e.vetrina_ospiti,
    'vetrina_percorsi', case when e.vetrina then coalesce((select jsonb_agg(p.percorso order by p.percorso) from public.dextera_ente_percorsi p
      where p.ente_id = e.id and p.percorso = any (e.vetrina_percorsi)), '[]'::jsonb) else '[]'::jsonb end)
$$;
revoke all on function private.ente_vista(public.dextera_enti) from public, anon, authenticated;

-- l'app aperta da un dominio dell'ente: come 20270106090000_dextera_enti_marchio.sql più «vista»
create or replace function interno.dextera_ente_dominio(p_host text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare e public.dextera_enti;
begin
  select * into e from public.dextera_enti where dominio = lower(btrim(coalesce(p_host, '')));
  if not found or not private.ente_valido(e) then return null; end if;
  return jsonb_build_object('id', e.id, 'nome', e.nome, 'percorsi', private.ente_percorsi(e.id), 'marchio', private.ente_marchio(e),
    'vista', private.ente_vista(e));
end $$;

-- come 20270112090000_dextera_enti_solo.sql più le galassie gratuite in «solo», «vetrina» e la «vista» di ogni ente
create or replace function interno.dextera_miei_percorsi() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); t boolean; s jsonb; v jsonb;
begin
  if u is null then return jsonb_build_object('tutti', false, 'percorsi', '[]'::jsonb, 'enti', '[]'::jsonb, 'solo', null, 'vetrina', '[]'::jsonb); end if;
  t := exists (select 1 from public.staff_role where user_id = u) or exists (select 1 from public.dextera_admin where user_id = u);
  if not t then
    with miei as (
      select e.* from public.dextera_ente_membri m join public.dextera_enti e on e.id = m.ente_id where m.user_id = u and private.ente_valido(e)
      union select e.* from public.dextera_ente_staff st join public.dextera_enti e on e.id = st.ente_id where st.user_id = u and not e.archiviato)
    select (select jsonb_agg(distinct x.p) from (
              select p.percorso p from miei join public.dextera_ente_percorsi p on p.ente_id = miei.id
              union select g from miei, unnest(miei.gratis) g) x),
           (select jsonb_agg(distinct y.p) from (
              select p.percorso p from miei join public.dextera_ente_percorsi p on p.ente_id = miei.id
              where miei.vetrina and p.percorso = any (miei.vetrina_percorsi)) y)
      into s, v;
  end if;
  return jsonb_build_object(
    'tutti', t,
    'solo', s,
    'vetrina', coalesce(v, '[]'::jsonb),
    'percorsi', coalesce((select jsonb_agg(distinct x.p) from (
        select p.percorso p from public.dextera_ente_membri m join public.dextera_enti e on e.id = m.ente_id
          join public.dextera_ente_percorsi p on p.ente_id = e.id where m.user_id = u and private.ente_valido(e)
        union select p.percorso from public.dextera_ente_staff s join public.dextera_ente_percorsi p on p.ente_id = s.ente_id where s.user_id = u
        union select c.percorso from public.dextera_classe_studenti s join public.dextera_classi c on c.id = s.classe_id
          where s.user_id = u and not c.archiviata
        union select o.percorso from public.dextera_iscrizioni i join public.dextera_offerte o on o.id = i.offerta_id
          where i.user_id = u and i.stato = 'attiva' and o.percorso is not null) x), '[]'::jsonb),
    'enti', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'nome', e.nome, 'valido', private.ente_valido(e),
        'percorsi', private.ente_percorsi(e.id), 'entrato_il', m.entrato_il, 'marchio', private.ente_marchio(e), 'vista', private.ente_vista(e)) order by e.nome)
      from public.dextera_ente_membri m join public.dextera_enti e on e.id = m.ente_id where m.user_id = u), '[]'::jsonb));
end $$;

-- ---------- gestionale ----------
create or replace function private.ente_vista_gestionale(e public.dextera_enti) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('gratis', to_jsonb(e.gratis), 'gratis_ospiti', e.gratis_ospiti, 'vetrina', e.vetrina, 'vetrina_ospiti', e.vetrina_ospiti,
    'vetrina_percorsi', to_jsonb(e.vetrina_percorsi), 'percorsi', private.ente_percorsi(e.id))
$$;
revoke all on function private.ente_vista_gestionale(public.dextera_enti) from public, anon, authenticated;

create or replace function interno.dextera_admin_ente_vista(p_ente text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare a uuid := private.solo_segreteria(); e public.dextera_enti;
begin
  select * into e from public.dextera_enti where id = p_ente;
  if not found then raise exception 'ente non trovato' using errcode = 'P0001', hint = 'dextera_ente_id'; end if;
  return private.ente_vista_gestionale(e);
end $$;

-- p: {gratis: [id], gratis_ospiti, vetrina, vetrina_ospiti, vetrina_percorsi: [id]}; le chiavi assenti restano come sono
create or replace function interno.dextera_admin_ente_vista_salva(p_ente text, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_segreteria(); e public.dextera_enti;
  ids text := '^([a-z0-9-]{1,30})$';
begin
  if jsonb_typeof(coalesce(p, 'null'::jsonb)) <> 'object'
     or (p ? 'gratis' and (jsonb_typeof(p -> 'gratis') <> 'array' or exists (select 1 from jsonb_array_elements(p -> 'gratis') g where jsonb_typeof(g) <> 'string' or (g #>> '{}') !~ ids)))
     or (p ? 'vetrina_percorsi' and (jsonb_typeof(p -> 'vetrina_percorsi') <> 'array' or exists (select 1 from jsonb_array_elements(p -> 'vetrina_percorsi') g where jsonb_typeof(g) <> 'string' or (g #>> '{}') !~ ids)))
     or exists (select 1 from jsonb_each(p) x where x.key in ('gratis_ospiti', 'vetrina', 'vetrina_ospiti') and jsonb_typeof(x.value) <> 'boolean')
     or exists (select 1 from jsonb_object_keys(p) k where k not in ('gratis', 'gratis_ospiti', 'vetrina', 'vetrina_ospiti', 'vetrina_percorsi')) then
    raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_ente_vista';
  end if;
  perform 1 from public.dextera_enti where id = p_ente for update;
  if not found then raise exception 'ente non trovato' using errcode = 'P0001', hint = 'dextera_ente_id'; end if;
  begin
    update public.dextera_enti set
      gratis = case when p ? 'gratis' then array(select distinct g from jsonb_array_elements_text(p -> 'gratis') g order by g) else gratis end,
      gratis_ospiti = case when p ? 'gratis_ospiti' then (p ->> 'gratis_ospiti')::boolean else gratis_ospiti end,
      vetrina = case when p ? 'vetrina' then (p ->> 'vetrina')::boolean else vetrina end,
      vetrina_ospiti = case when p ? 'vetrina_ospiti' then (p ->> 'vetrina_ospiti')::boolean else vetrina_ospiti end,
      vetrina_percorsi = case when p ? 'vetrina_percorsi' then array(select distinct g from jsonb_array_elements_text(p -> 'vetrina_percorsi') g order by g) else vetrina_percorsi end
    where id = p_ente;
  exception
    when check_violation then raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_ente_vista';
  end;
  perform private.registra('ente_vista', a, null, jsonb_build_object('ente', p_ente, 'campi', (select jsonb_agg(k) from jsonb_object_keys(p) k)));
  select * into e from public.dextera_enti where id = p_ente;
  return private.ente_vista_gestionale(e);
end $$;

revoke all on function interno.dextera_ente_dominio(text), interno.dextera_miei_percorsi(), interno.dextera_admin_ente_vista(text),
  interno.dextera_admin_ente_vista_salva(text, jsonb) from public, anon, authenticated, service_role;
grant execute on function interno.dextera_ente_dominio(text), interno.dextera_miei_percorsi() to anon, authenticated;
grant execute on function interno.dextera_admin_ente_vista(text), interno.dextera_admin_ente_vista_salva(text, jsonb) to authenticated;
create or replace function public.dextera_admin_ente_vista(p_ente text) returns jsonb language sql stable security invoker set search_path = '' as 'select interno.dextera_admin_ente_vista($1)';
create or replace function public.dextera_admin_ente_vista_salva(p_ente text, p jsonb) returns jsonb language sql security invoker set search_path = '' as 'select interno.dextera_admin_ente_vista_salva($1, $2)';
revoke all on function public.dextera_admin_ente_vista(text), public.dextera_admin_ente_vista_salva(text, jsonb) from public, anon;
grant execute on function public.dextera_admin_ente_vista(text), public.dextera_admin_ente_vista_salva(text, jsonb) to authenticated;

commit;

notify pgrst, 'reload schema';
