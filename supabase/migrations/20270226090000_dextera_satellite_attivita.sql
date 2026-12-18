-- Dextera v0.254.0 – Tipi di contenuto, fase T6: blocco facoltativo «🎮 Attività» nei satelliti (scelta dell'autore del 18/12/2026: danno
-- XP e maestria, non servono per accendere il satellite). Un satellite della mappa può avere «attivita»: elenco di attività dei pacchetti
-- («<id del pacchetto>/<id dell'attività>», al massimo 20) che l'app mostra nel satellite e fa giocare con i motori di sempre.
-- 1. private.nodo_campi: copia di 20270225090000_dextera_quesiti_campi.sql con «attivita» sul satellite.
-- 2. controllo di «attivita» dentro private.nodo_valido, aggiunto leggendone la definizione (una volta sola).
-- Se si riapplica 20270204…, 20270209…, 20270211…, 20270221… o 20270225… va rieseguito questo. Da applicare dopo la pubblicazione
-- dell'app 0.254.0 (le app di prima ignorano il campo). Si può rieseguire.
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
    when p_tipo = 'satellite' then array['nome', 'genitore', 'ordine', 'programma', 'leggi', 'strategia', 'origine', 'lezione', 'ossa', 'attivita']
    else array['nome', 'genitore', 'n', 'tipo', 'aspetto', 'domande', 'giochi', 'strutture', 'salta', 'senza_figura', 'casi',
               'non_3d', 'solo_2d', 'solo_3d', 'origine']
  end
$$;

do $$
declare d text; m text := '    if k = ''strutture'' and not';
  c text := '    -- v0.254.0: attività dei pacchetti nel satellite
    if k = ''attivita'' and not (jsonb_typeof(v) = ''null'' or (jsonb_typeof(v) = ''array'' and jsonb_array_length(v) <= 20
        and not exists (select 1 from jsonb_array_elements(v) z where jsonb_typeof(z) <> ''string''
                        or (z #>> ''{}'') !~ ''^[a-z0-9][a-z0-9-]{1,29}/[a-z0-9][a-z0-9-]{0,29}$'')
        and (select count(distinct z #>> ''{}'') from jsonb_array_elements(v) z) = jsonb_array_length(v))) then
      raise exception ''attività del satellite non valide'' using errcode = ''P0001'', hint = ''dextera_attivita'';
    end if;
';
begin
  d := pg_get_functiondef('private.nodo_valido(text, text, text, jsonb, boolean, boolean)'::regprocedure);
  if position('dextera_attivita' in d) > 0 then return; end if;
  if position(m in d) = 0 then raise exception 'private.nodo_valido non è quella attesa (manca il controllo delle strutture): applica prima 20270211090000_dextera_schede.sql'; end if;
  execute replace(d, m, c || m);
end $$;

commit;

notify pgrst, 'reload schema';
