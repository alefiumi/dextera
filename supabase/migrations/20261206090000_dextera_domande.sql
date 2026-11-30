-- Dextera, fase 3 (gestionale), rilascio 5, seconda parte: domande e casi clinici dal gestionale (Dextera v0.102.0).
-- Da applicare dall'autore dallo SQL Editor dopo aver pubblicato l'app 0.102.0 (un'app 0.101 legge le versioni ma non conosce le righe
-- nuove: le salta). Richiede il file della prima parte (20261205090000_dextera_struttura.sql). Si può rieseguire.
--
-- Domande e casi stanno nella stessa bozza della struttura (tabella nodes) e si pubblicano con lei (releases): una versione contiene
-- corsi, passi, domande e casi insieme, e si torna indietro tutto insieme. Due ambiti nuovi:
--   ambito 'domande', tipo 'domanda'  id = id del quesito nell'app («q.bio.chimica.01», «q.mcb.pat.ferite.31», «q.dx.piede.01» per una
--       domanda scritta nel gestionale in un passo dell'anatomia). dati = il quesito intero: passo (id del passo dove sta), d (domanda),
--       o (opzioni, la prima è la giusta), x (spiegazione), c (concetto da presentare, facoltativo), s (risposte scritte accettate,
--       facoltative), u (unità di misura). tolto = il quesito esce dal suo passo.
--   ambito 'casi', tipo 'caso'  id = «<modulo>.<caso>» (corpo.c1, neuro.n3, cuore.t1, polmoni.t2, corpo.dx1 per un caso nuovo).
--       dati = il caso intero: clues (indizi), a (risposta), opts (opzioni, con la risposta), r (spiegazione), mid (muscolo, nel corpo)
--       o bid (struttura). tolto = il caso non si usa più.
-- Nessuna tabella nuova: cambiano solo i controlli di nodes e le funzioni private.nodo_campi e private.nodo_valido.

begin;

-- controlli della tabella: si tolgono quelli di prima su id e tipo e si rimettono con i tipi nuovi
do $$
declare c record;
begin
  for c in select conname from pg_constraint
           where conrelid = 'public.nodes'::regclass and contype = 'c'
             and (pg_get_constraintdef(oid) like '%tipo%' or pg_get_constraintdef(oid) like '%(id ~%') loop
    execute format('alter table public.nodes drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.nodes add constraint nodes_tipo_dx check (tipo in ('corso', 'pianeta', 'satellite', 'passo', 'domanda', 'caso'));
alter table public.nodes add constraint nodes_ambito_tipo_dx check (
  (ambito = 'domande') = (tipo = 'domanda') and (ambito = 'casi') = (tipo = 'caso'));
alter table public.nodes add constraint nodes_id_dx check (case
  when tipo in ('corso', 'pianeta', 'satellite') then id ~ '^[a-z0-9-]{1,40}$'
  when tipo = 'passo' then id ~ '^[a-z0-9-]{1,40}\.[0-9]{1,2}$'
  when tipo = 'domanda' then char_length(id) <= 100 and id ~ '^q\.[a-z0-9-]{1,40}(\.[a-z0-9-]{1,40}){1,4}$'
  else id ~ '^(corpo|neuro|cuore|polmoni)\.[a-z0-9-]{1,20}$' end);

create or replace function private.nodo_campi(p_ambito text, p_tipo text) returns text[]
language sql immutable set search_path = '' as $$
  select case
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

-- elenco di testi non vuoti: almeno min, al massimo max, ognuno lungo al massimo len
create or replace function private.testi_ok(v jsonb, mn int, mx int, len int) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_typeof(v) = 'array' and jsonb_array_length(v) between mn and mx
    and not exists (select 1 from jsonb_array_elements(v) e
                    where jsonb_typeof(e) <> 'string' or char_length(btrim(e #>> '{}')) not between 1 and len), false)
$$;
create or replace function private.testo_ok(v jsonb, len int) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_typeof(v) = 'string' and char_length(btrim(v #>> '{}')) between 1 and len, false)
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

revoke all on function private.testi_ok(jsonb, int, int, int), private.testo_ok(jsonb, int) from public, anon, authenticated;

commit;
