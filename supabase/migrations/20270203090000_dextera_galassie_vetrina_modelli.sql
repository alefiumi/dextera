-- Dextera v0.216.0: vetrina delle galassie e modelli (scelte dell'autore del 17/12/2026).
--   1. Scheda della vetrina: nella voce del catalogo «scheda» (testo lungo, fino a 1500 caratteri, a capo e elenchi con «- ») e due link
--      facoltativi, solo https: «link_info» («Scopri di più», il sito del corso) e «link_iscrizione» («Iscriviti», una pagina d'iscrizione
--      esterna). Li cambiano Dextera e lo staff dell'ente con il permesso dei contenuti per le galassie dell'ente.
--   2. Modelli: una galassia di Dextera con «modello» non si offre nell'app (né in vetrina): è un punto di partenza che gli enti copiano
--      («+ Nuova galassia» → Da un modello). Le strutture vuote (materia con unità e argomenti numerati) non hanno bisogno del server.
-- Da applicare dopo aver pubblicato l'app 0.216.0 (l'app di prima ignora i campi nuovi). Si può rieseguire.

begin;

create or replace function private.nodo_campi(p_ambito text, p_tipo text) returns text[]
language sql immutable set search_path = '' as $$
  select case
    when p_ambito = 'catalogo' then array['nome', 'descrizione', 'nascosto', 'bozza', 'ordine', 'riservato', 'solo_enti', 'vetrina', 'ente',
                                       'scheda', 'link_info', 'link_iscrizione', 'modello']
    when p_ambito = 'domande' then array['passo', 'd', 'o', 'x', 'c', 's', 'u']
    when p_ambito = 'casi' then array['clues', 'a', 'opts', 'r', 'mid', 'bid', 'ente']
    when p_ambito <> 'mappa' then array['genitore', 'ordine', 'passi', 'caso', 'esame', 'ospite_di']
    when p_tipo = 'corso' then array['nome', 'modulo', 'quiz', 'in_arrivo', 'nota', 'fonte', 'ente', 'opzioni']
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
      if k in ('nascosto', 'bozza', 'riservato', 'solo_enti', 'vetrina', 'modello') and jsonb_typeof(v) not in ('boolean', 'null') then
        raise exception 'campo % non valido', k using errcode = 'P0001', hint = 'dextera_nodo';
      end if;
      if k = 'ente' and not (jsonb_typeof(v) = 'null' or (jsonb_typeof(v) = 'string' and (v #>> '{}') ~ '^[a-z0-9-]{2,30}$')) then
        raise exception 'ente non valido' using errcode = 'P0001', hint = 'dextera_nodo';
      end if;
      if k = 'ordine' and not (jsonb_typeof(v) = 'null' or (jsonb_typeof(v) = 'number' and (v #>> '{}')::numeric between 1 and 99)) then
        raise exception 'posizione non valida' using errcode = 'P0001', hint = 'dextera_nodo';
      end if;
      -- v0.216.0: scheda della vetrina (testo lungo) e due link facoltativi, solo https
      if k = 'scheda' and not (jsonb_typeof(v) = 'null' or private.testo_ok(v, 1500)) then
        raise exception 'scheda non valida' using errcode = 'P0001', hint = 'dextera_scheda';
      end if;
      if k in ('link_info', 'link_iscrizione') and not (jsonb_typeof(v) = 'null'
          or (jsonb_typeof(v) = 'string' and (v #>> '{}') ~ '^https://[A-Za-z0-9.-]+\.[A-Za-z]{2,}(:[0-9]{1,5})?(/[^\s<>"''\\`]*)?$'
              and char_length(v #>> '{}') <= 300)) then
        raise exception 'link non valido' using errcode = 'P0001', hint = 'dextera_link';
      end if;
    end loop;
    -- un modello è una galassia di Dextera: mai di un ente, mai il percorso completo
    if coalesce(p_dati -> 'modello' = 'true'::jsonb, false) and (p_id = 'base' or jsonb_typeof(p_dati -> 'ente') = 'string') then
      raise exception 'un modello è una galassia di Dextera' using errcode = 'P0001', hint = 'dextera_modello';
    end if;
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

create or replace function interno.dextera_ente_nodo_salva(p_ente text, p_ambito text, p_id text, p_tipo text, p_dati jsonb,
  p_nuovo boolean, p_tolto boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.ente_contenuti(p_ente); d jsonb := p_dati; nu boolean := coalesce(p_nuovo, false); b public.nodes; k text; g text;
  pre text := p_ente || '-';
begin
  if p_ambito in ('mappa', 'domande', 'casi') then
    -- si tolgono con dextera_ente_nodo_togli (non ci sono nei file: basta che spariscano dalla bozza)
    if coalesce(p_tolto, false) then
      raise exception 'si elimina, non si toglie' using errcode = 'P0001', hint = 'dextera_ente_materia';
    end if;
    if d is null or jsonb_typeof(d) <> 'object' then raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_nodo'; end if;
    if p_ambito = 'mappa' then
      if p_id is null or left(p_id, char_length(pre)) <> pre then
        raise exception 'id della materia non dell''ente' using errcode = 'P0001', hint = 'dextera_ente_materia_id';
      end if;
      if private.mappa_ente(p_id) is distinct from p_ente
         and exists (select 1 from jsonb_array_elements(private.righe_unite()) e where e ->> 'ambito' = 'mappa' and e ->> 'id' = p_id) then
        raise exception 'nodo non dell''ente' using errcode = '42501', hint = 'dextera_ente_materia';
      end if;
      if p_tipo = 'corso' then
        d := d || jsonb_build_object('ente', p_ente);
      else
        g := case when p_tipo = 'passo' then split_part(p_id, '.', 1) else d ->> 'genitore' end;
        if p_tipo = 'passo' and d ? 'genitore' and d ->> 'genitore' is distinct from g then
          raise exception 'genitore del passo' using errcode = 'P0001', hint = 'dextera_ente_materia';
        end if;
        if g is null or private.mappa_ente(g) is distinct from p_ente then
          raise exception 'il genitore non è dell''ente' using errcode = '42501', hint = 'dextera_ente_materia';
        end if;
      end if;
    elsif p_ambito = 'domande' then
      if p_id is null or p_id !~ ('^q\.(dx\.)?' || p_ente || '-') then
        raise exception 'id della domanda non dell''ente' using errcode = 'P0001', hint = 'dextera_ente_materia_id';
      end if;
      if private.mappa_ente(d ->> 'passo') is distinct from p_ente then
        raise exception 'il passo non è dell''ente' using errcode = '42501', hint = 'dextera_ente_materia';
      end if;
    else
      if p_id is null or p_id !~ ('^(corpo|neuro|cuore|polmoni)\.' || p_ente || '-') then
        raise exception 'id del caso non dell''ente' using errcode = 'P0001', hint = 'dextera_ente_materia_id';
      end if;
      d := d || jsonb_build_object('ente', p_ente);
    end if;
  elsif p_ambito = 'catalogo' then
    if private.galassia_ente(p_id) is distinct from p_ente then
      raise exception 'galassia non dell''ente' using errcode = '42501', hint = 'dextera_ente_galassia';
    end if;
    -- l'ente cambia solo nome, descrizione, etichetta «bozza» e scheda della vetrina con i link (v0.216.0); il resto (di chi è, vetrina in Dextera…) resta com'è
    select * into b from public.nodes where ambito = 'catalogo' and id = p_id;
    d := coalesce(b.dati, (select e -> 'dati' from jsonb_array_elements(private.ultima_righe()) e
                           where e ->> 'ambito' = 'catalogo' and e ->> 'id' = p_id limit 1), '{}'::jsonb);
    foreach k in array array['nome', 'descrizione', 'bozza', 'scheda', 'link_info', 'link_iscrizione'] loop
      if p_dati ? k then
        d := d - k;
        if jsonb_typeof(p_dati -> k) <> 'null' then d := d || jsonb_build_object(k, p_dati -> k); end if;
      end if;
    end loop;
    d := d || jsonb_build_object('ente', p_ente);
    nu := coalesce(b.nuovo, false);
  elsif private.galassia_ente(p_ambito) is distinct from p_ente then
    raise exception 'galassia non dell''ente' using errcode = '42501', hint = 'dextera_ente_galassia';
  end if;
  perform private.nodo_valido(p_ambito, p_id, p_tipo, d, nu, p_tolto);
  if not exists (select 1 from public.nodes where ambito = p_ambito and id = p_id)
     and (select count(*) from public.nodes) >= 3000 then
    raise exception 'troppi nodi nella bozza' using errcode = 'P0001', hint = 'dextera_nodo_troppi';
  end if;
  insert into public.nodes (ambito, id, tipo, dati, nuovo, tolto, aggiornato_da, aggiornato_il)
    values (p_ambito, p_id, p_tipo, d, nu, coalesce(p_tolto, false), a, now())
  on conflict (ambito, id) do update set tipo = excluded.tipo, dati = excluded.dati, nuovo = excluded.nuovo, tolto = excluded.tolto,
    aggiornato_da = excluded.aggiornato_da, aggiornato_il = excluded.aggiornato_il;
  return jsonb_build_object('il', now());
end $$;

commit;

notify pgrst, 'reload schema';
