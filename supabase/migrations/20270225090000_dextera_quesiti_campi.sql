-- Dextera v0.253.0 – Tipi di contenuto, fase T5: quiz e domande. I quesiti della bozza (ambito 'domande') accettano anche i campi che
-- finora stavano solo nei file dei test d'ammissione (LUISS, ABA): «tb» tabella o grafico {titolo?, colonne, righe}, «t» trappola, «ty» tipo
-- di quesito, «f» ordine fisso delle risposte (indici di «o», tutti e una volta sola). Così l'editor dei quesiti li cambia, le copie dei
-- quesiti (T1) li tengono e importa_struttura.py li riporta nei file.
-- 1. private.nodo_campi: copia di 20270221090000_dextera_editor_copie.sql con i quattro campi nelle domande.
-- 2. private.quesito_extra_ok e il suo controllo dentro private.nodo_valido, aggiunto leggendone la definizione (una volta sola).
-- Se si riapplica 20270204…, 20270209…, 20270211… o 20270221… va rieseguito questo. Da applicare dopo la pubblicazione dell'app 0.253.0
-- (le app di prima ignorano i campi nuovi e tengono quelli dei file). Si può rieseguire.
begin;

create or replace function private.nodo_campi(p_ambito text, p_tipo text) returns text[]
language sql immutable set search_path = '' as $$
  select case
    when p_ambito = 'catalogo' then array['nome', 'descrizione', 'nascosto', 'bozza', 'ordine', 'riservato', 'solo_enti', 'vetrina', 'ente',
                                       'scheda', 'link_info', 'link_iscrizione', 'modello',
                                       'link_info_testo', 'link_iscrizione_testo', 'corsi_a_pagamento']
    when p_ambito = 'domande' then array['passo', 'd', 'o', 'x', 'c', 's', 'u', 'tb', 't', 'ty', 'f']
    when p_ambito = 'casi' then array['clues', 'a', 'opts', 'r', 'mid', 'bid', 'ente']
    when p_ambito <> 'mappa' then array['genitore', 'ordine', 'passi', 'caso', 'esame', 'ospite_di']
    when p_tipo = 'corso' then array['nome', 'modulo', 'quiz', 'in_arrivo', 'nota', 'fonte', 'ente', 'opzioni', 'origine',
                                    'livello', 'icona', 'ambiti', 'bozza']
    when p_tipo = 'pianeta' then array['nome', 'genitore', 'titolo', 'domande_test', 'origine']
    when p_tipo = 'satellite' then array['nome', 'genitore', 'ordine', 'programma', 'leggi', 'strategia', 'origine', 'lezione', 'ossa']
    else array['nome', 'genitore', 'n', 'tipo', 'aspetto', 'domande', 'giochi', 'strutture', 'salta', 'senza_figura', 'casi',
               'non_3d', 'solo_2d', 'solo_3d', 'origine']
  end
$$;

create or replace function private.quesito_extra_ok(d jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(
    (not d ? 'tb' or jsonb_typeof(d -> 'tb') = 'null' or (jsonb_typeof(d -> 'tb') = 'object'
      and not exists (select 1 from jsonb_object_keys(d -> 'tb') k where k not in ('titolo', 'colonne', 'righe'))
      and (not d -> 'tb' ? 'titolo' or (jsonb_typeof(d #> '{tb,titolo}') = 'string' and char_length(d #>> '{tb,titolo}') <= 200
           and private.senza_html(d #>> '{tb,titolo}')))
      and jsonb_typeof(d #> '{tb,colonne}') = 'array' and jsonb_array_length(d #> '{tb,colonne}') between 1 and 8
      and not exists (select 1 from jsonb_array_elements(d #> '{tb,colonne}') e where jsonb_typeof(e) <> 'string'
                      or char_length(e #>> '{}') > 80 or not private.senza_html(e #>> '{}'))
      and jsonb_typeof(d #> '{tb,righe}') = 'array' and jsonb_array_length(d #> '{tb,righe}') between 1 and 40
      and not exists (select 1 from jsonb_array_elements(d #> '{tb,righe}') r where jsonb_typeof(r) <> 'array'
                      or jsonb_array_length(r) <> jsonb_array_length(d #> '{tb,colonne}')
                      or exists (select 1 from jsonb_array_elements(r) e where jsonb_typeof(e) <> 'string'
                                 or char_length(e #>> '{}') > 80 or not private.senza_html(e #>> '{}')))))
    and (not d ? 't' or jsonb_typeof(d -> 't') = 'null' or (jsonb_typeof(d -> 't') = 'string' and char_length(btrim(d ->> 't')) between 1 and 600
         and private.senza_html(d ->> 't')))
    and (not d ? 'ty' or jsonb_typeof(d -> 'ty') = 'null' or (jsonb_typeof(d -> 'ty') = 'string' and char_length(btrim(d ->> 'ty')) between 1 and 80
         and private.senza_html(d ->> 'ty')))
    and (not d ? 'f' or jsonb_typeof(d -> 'f') = 'null' or (jsonb_typeof(d -> 'f') = 'array' and jsonb_typeof(d -> 'o') = 'array'
         and jsonb_array_length(d -> 'f') = jsonb_array_length(d -> 'o')
         and not exists (select 1 from jsonb_array_elements(d -> 'f') e where jsonb_typeof(e) <> 'number' or (e #>> '{}') !~ '^[0-9]$'
                         or (e #>> '{}')::int >= jsonb_array_length(d -> 'o'))
         and (select count(distinct e #>> '{}') from jsonb_array_elements(d -> 'f') e) = jsonb_array_length(d -> 'f'))), false)
$$;
revoke all on function private.quesito_extra_ok(jsonb) from public, anon, authenticated;

do $$
declare d text; m text := '    -- (coalesce: un campo che manca dà null';
  c text := '    -- v0.253.0: tabella, trappola, tipo e ordine fisso dei quesiti (test d''ammissione)
    if not coalesce(p_tolto, false) and not private.quesito_extra_ok(p_dati) then
      raise exception ''tabella, trappola, tipo o ordine fisso non validi'' using errcode = ''P0001'', hint = ''dextera_quesito_extra'';
    end if;
';
begin
  d := pg_get_functiondef('private.nodo_valido(text, text, text, jsonb, boolean, boolean)'::regprocedure);
  if position('dextera_quesito_extra' in d) > 0 then return; end if;
  if position(m in d) = 0 then raise exception 'private.nodo_valido non è quella attesa (manca il controllo delle domande): applica prima 20270204090000_dextera_vetrina_testi_link.sql'; end if;
  execute replace(d, m, c || m);
end $$;

commit;

notify pgrst, 'reload schema';
