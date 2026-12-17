-- Dextera v0.213.0: materie, domande e casi clinici dell'ente (rilascio 4 delle scelte dell'autore del 16/12/2026: lo staff dell'ente con il
-- permesso dei contenuti cura tutto ciò che è dell'ente, mai quello di Dextera o di altri enti).
--   Materia dell'ente: un corso nuovo della mappa con dati.ente e id «<ente>-…», con le sue unità, i suoi argomenti e le sue attività (anche
--   loro con id «<ente>-…»: sono di chi è la materia, seguendo il genitore). Le materie di Dextera e dei file non si toccano.
--   Domanda dell'ente: id «q.<ente>-…» o «q.dx.<ente>-…», in un'attività di una materia dell'ente (si vede solo lì).
--   Caso dell'ente: id «<modulo>.<ente>-…» e dati.ente; nell'app non entra nella scelta automatica dei casi delle galassie (js/percorso.js
--   dalla v0.213.0): si usa solo dove lo si sceglie.
-- Si pubblicano con «Pubblica» dell'ente come le sue galassie (private.con_ente dice di chi è ogni riga). Chi apre la struttura pubblicata
-- (anche senza account) le legge, come quelle di Dextera.
-- Da applicare dopo aver pubblicato l'app 0.213.0 e dopo 20270129090000_dextera_ente_galassie.sql. Si può rieseguire.

begin;

-- il campo «ente» nei corsi della mappa e nei casi clinici
create or replace function private.nodo_campi(p_ambito text, p_tipo text) returns text[]
language sql immutable set search_path = '' as $$
  select case
    when p_ambito = 'catalogo' then array['nome', 'descrizione', 'nascosto', 'bozza', 'ordine', 'riservato', 'solo_enti', 'vetrina', 'ente']
    when p_ambito = 'domande' then array['passo', 'd', 'o', 'x', 'c', 's', 'u']
    when p_ambito = 'casi' then array['clues', 'a', 'opts', 'r', 'mid', 'bid', 'ente']
    when p_ambito <> 'mappa' then array['genitore', 'ordine', 'passi', 'caso', 'esame', 'ospite_di']
    when p_tipo = 'corso' then array['nome', 'modulo', 'quiz', 'in_arrivo', 'nota', 'fonte', 'ente']
    when p_tipo = 'pianeta' then array['nome', 'genitore', 'titolo', 'domande_test']
    when p_tipo = 'satellite' then array['nome', 'genitore', 'ordine', 'programma']
    else array['nome', 'genitore', 'n', 'tipo', 'aspetto', 'domande', 'giochi', 'strutture', 'salta', 'senza_figura', 'casi',
               'non_3d', 'solo_2d', 'solo_3d']
  end
$$;

-- righe della bozza più quelle dell'ultima versione che la bozza non ha
create or replace function private.righe_unite() returns jsonb
language sql stable security definer set search_path = '' as $$
  select private.bozza_righe() || coalesce((select jsonb_agg(e) from jsonb_array_elements(private.ultima_righe()) e
    where not exists (select 1 from public.nodes n where n.ambito = e ->> 'ambito' and n.id = e ->> 'id')), '[]'::jsonb)
$$;

-- nodi della mappa che sono di un ente: i corsi con dati.ente e, seguendo il genitore, ciò che contengono
create or replace function private.mappa_enti() returns table (id text, ente text)
language sql stable security definer set search_path = '' as $$
  with recursive m as (
    select e ->> 'id' as id, e ->> 'tipo' as tipo, e -> 'dati' ->> 'ente' as en,
      case when e ->> 'tipo' = 'passo' then coalesce(e -> 'dati' ->> 'genitore', split_part(e ->> 'id', '.', 1)) else e -> 'dati' ->> 'genitore' end as gen
    from jsonb_array_elements(private.righe_unite()) e where e ->> 'ambito' = 'mappa'),
  t (id, ente, d) as (
    select m.id, m.en, 0 from m where m.tipo = 'corso' and m.en is not null
    union all
    select m.id, t.ente, t.d + 1 from m join t on m.gen = t.id where t.d < 4 and m.tipo <> 'corso')
  select distinct on (t.id) t.id, t.ente from t order by t.id, t.d
$$;

-- ente di ogni riga (null = Dextera): galassie e loro contenuto come prima; mappa dal corso; domande dal loro passo; casi da dati.ente
create or replace function private.con_ente(righe jsonb) returns table (r jsonb, a text, i text, ente text)
language sql stable security definer set search_path = '' as $$
  with u as (select e from jsonb_array_elements(private.ultima_righe()) e),
  own as (select n.id as p, n.dati ->> 'ente' as ente from public.nodes n where n.ambito = 'catalogo'
          union all
          select u.e ->> 'id', u.e -> 'dati' ->> 'ente' from u
          where u.e ->> 'ambito' = 'catalogo' and not exists (select 1 from public.nodes n where n.ambito = 'catalogo' and n.id = u.e ->> 'id')),
  me as (select * from private.mappa_enti())
  select e, e ->> 'ambito', e ->> 'id',
    case when e ->> 'ambito' = 'catalogo' then coalesce((select o.ente from own o where o.p = e ->> 'id' limit 1), e -> 'dati' ->> 'ente')
         when e ->> 'ambito' = 'mappa' then (select me.ente from me where me.id = e ->> 'id')
         when e ->> 'ambito' = 'domande' then (select me.ente from me where me.id = e -> 'dati' ->> 'passo')
         when e ->> 'ambito' = 'casi' then e -> 'dati' ->> 'ente'
         else (select o.ente from own o where o.p = e ->> 'ambito' limit 1) end
  from jsonb_array_elements(coalesce(righe, '[]'::jsonb)) e
$$;

create or replace function private.mappa_ente(p_id text) returns text
language sql stable security definer set search_path = '' as $$ select ente from private.mappa_enti() where id = p_id $$;

-- ---------- salvare e togliere ----------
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
    -- l'ente cambia solo nome, descrizione ed etichetta «bozza»; il resto (di chi è, vetrina in Dextera…) resta com'è
    select * into b from public.nodes where ambito = 'catalogo' and id = p_id;
    d := coalesce(b.dati, (select e -> 'dati' from jsonb_array_elements(private.ultima_righe()) e
                           where e ->> 'ambito' = 'catalogo' and e ->> 'id' = p_id limit 1), '{}'::jsonb);
    foreach k in array array['nome', 'descrizione', 'bozza'] loop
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

-- toglie una riga dalla bozza dell'ente; la voce del catalogo toglie la galassia intera
create or replace function interno.dextera_ente_nodo_togli(p_ente text, p_ambito text, p_id text) returns void
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.ente_contenuti(p_ente);
begin
  if p_ambito in ('mappa', 'domande', 'casi') then
    if not exists (select 1 from public.nodes n
                   cross join lateral private.con_ente(jsonb_build_array(jsonb_build_object('ambito', n.ambito, 'id', n.id, 'tipo', n.tipo, 'dati', n.dati))) c
                   where n.ambito = p_ambito and n.id = p_id and c.ente = p_ente) then
      raise exception 'riga non dell''ente' using errcode = '42501', hint = 'dextera_ente_materia';
    end if;
  elsif p_ambito = 'catalogo' then
    if private.galassia_ente(p_id) is distinct from p_ente then
      raise exception 'galassia non dell''ente' using errcode = '42501', hint = 'dextera_ente_galassia';
    end if;
    -- la galassia si toglie con tutto il suo contenuto (sparisce dall'app con la prossima «Pubblica» dell'ente); mai pubblicata: anche
    -- dalle galassie dell'ente
    delete from public.nodes where ambito = p_id;
    if not exists (select 1 from jsonb_array_elements(private.ultima_righe()) e where e ->> 'ambito' = 'catalogo' and e ->> 'id' = p_id) then
      delete from public.dextera_ente_percorsi where ente_id = p_ente and percorso = p_id;
    end if;
    perform private.registra('ente_galassia_tolta', a, null, jsonb_build_object('ente', p_ente, 'id', p_id));
  elsif private.galassia_ente(p_ambito) is distinct from p_ente then
    raise exception 'galassia non dell''ente' using errcode = '42501', hint = 'dextera_ente_galassia';
  end if;
  delete from public.nodes where ambito = p_ambito and id = p_id;
end $$;

revoke all on function private.righe_unite(), private.mappa_enti(), private.mappa_ente(text) from public, anon, authenticated;

commit;
notify pgrst, 'reload schema';
