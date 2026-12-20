-- Dextera v0.273.0 – «Capire prima di memorizzare», fase 2 (docs/capire-memorizzare/piano.md): voci «dato da ricordare».
-- Dal gestionale si segna un quesito, o le strutture di un passo dell'anatomia, come dato senza una logica da capire (nome, data, sigla,
-- formula, elenco): lì l'app ricorda che serve la memoria e (fase 3) lo studente può scrivere la sua immagine.
-- 1. private.nodo_campi: copia di 20270226090000_dextera_satellite_attivita.sql con «dr» nei quesiti (ambito domande) e «ricordare» nel passo.
-- 2. private.dato_ricordare_ok(text, jsonb) e i suoi controlli dentro private.nodo_valido, aggiunti leggendone la definizione (una volta sola).
-- Chi può chiamarle: nessuno direttamente (funzioni di private usate da dextera_admin_nodo_salva e dalle funzioni dell'ente e del corso,
-- che fanno già i loro controlli di permesso). Tabelle scritte: nessuna (solo controlli). Hint d'errore: dextera_dato_ricordare.
-- Se si riapplica 20270204…, 20270209…, 20270211…, 20270221…, 20270225… o 20270226… va rieseguito questo. Da applicare dopo la
-- pubblicazione dell'app 0.273.0 (le app di prima ignorano i campi nuovi). Si può rieseguire.
begin;

create or replace function private.nodo_campi(p_ambito text, p_tipo text) returns text[]
language sql immutable set search_path = '' as $$
  select case
    when p_ambito = 'catalogo' then array['nome', 'descrizione', 'nascosto', 'bozza', 'ordine', 'riservato', 'solo_enti', 'vetrina', 'ente',
                                       'scheda', 'link_info', 'link_iscrizione', 'modello',
                                       'link_info_testo', 'link_iscrizione_testo', 'corsi_a_pagamento']
    when p_ambito = 'domande' then array['passo', 'd', 'o', 'x', 'c', 's', 'u', 'tb', 't', 'ty', 'f', 'dr']
    when p_ambito = 'casi' then array['clues', 'a', 'opts', 'r', 'mid', 'bid', 'ente']
    when p_ambito <> 'mappa' then array['genitore', 'ordine', 'passi', 'caso', 'esame', 'ospite_di']
    when p_tipo = 'corso' then array['nome', 'modulo', 'quiz', 'in_arrivo', 'nota', 'fonte', 'ente', 'opzioni', 'origine',
                                    'livello', 'icona', 'ambiti', 'bozza']
    when p_tipo = 'pianeta' then array['nome', 'genitore', 'titolo', 'domande_test', 'origine']
    when p_tipo = 'satellite' then array['nome', 'genitore', 'ordine', 'programma', 'leggi', 'strategia', 'origine', 'lezione', 'ossa', 'attivita']
    else array['nome', 'genitore', 'n', 'tipo', 'aspetto', 'domande', 'giochi', 'strutture', 'salta', 'senza_figura', 'casi',
               'non_3d', 'solo_2d', 'solo_3d', 'origine', 'ricordare']
  end
$$;

-- «dr» di un quesito: null (non è un dato da ricordare) o uno dei cinque tipi. «ricordare» di un passo: null, true (tutte le strutture
-- del passo) o un elenco di al massimo 300 id di strutture senza doppioni.
create or replace function private.dato_ricordare_ok(p_campo text, v jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select case
    when v is null or jsonb_typeof(v) = 'null' then true
    when p_campo = 'dr' then jsonb_typeof(v) = 'string' and (v #>> '{}') in ('nome', 'data', 'sigla', 'formula', 'elenco')
    when p_campo = 'ricordare' then (jsonb_typeof(v) = 'boolean' and v = 'true'::jsonb)
      or (jsonb_typeof(v) = 'array' and jsonb_array_length(v) between 1 and 300
          and not exists (select 1 from jsonb_array_elements(v) z where jsonb_typeof(z) <> 'string'
                          or (z #>> '{}') !~ '^[a-z][a-z0-9._-]{1,80}$')
          and (select count(distinct z #>> '{}') from jsonb_array_elements(v) z) = jsonb_array_length(v))
    else false
  end
$$;
revoke all on function private.dato_ricordare_ok(text, jsonb) from public, anon, authenticated;

do $$
declare d text;
  mq text := '    -- (coalesce: un campo che manca dà null';
  cq text := '    -- v0.273.0: quesito «dato da ricordare» (capire prima di memorizzare)
    if not coalesce(p_tolto, false) and not private.dato_ricordare_ok(''dr'', p_dati -> ''dr'') then
      raise exception ''tipo di dato da ricordare non valido'' using errcode = ''P0001'', hint = ''dextera_dato_ricordare'';
    end if;
';
  mp text := '    if k = ''strutture'' and not';
  cp text := '    -- v0.273.0: strutture del passo che sono dati da ricordare
    if k = ''ricordare'' and not private.dato_ricordare_ok(''ricordare'', v) then
      raise exception ''dati da ricordare del passo non validi'' using errcode = ''P0001'', hint = ''dextera_dato_ricordare'';
    end if;
';
begin
  d := pg_get_functiondef('private.nodo_valido(text, text, text, jsonb, boolean, boolean)'::regprocedure);
  if position('dextera_dato_ricordare' in d) > 0 then return; end if;
  if position(mq in d) = 0 or position(mp in d) = 0 then
    raise exception 'private.nodo_valido non è quella attesa: applica prima 20270204090000_dextera_vetrina_testi_link.sql';
  end if;
  d := replace(d, mq, cq || mq);
  d := replace(d, mp, cp || mp);
  execute d;
end $$;

commit;

notify pgrst, 'reload schema';
