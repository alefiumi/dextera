-- Dextera v0.230.0, Corso Standard ABA fase 6 (docs/corso-standard-aba/piano-codice.md): editor delle schede di «Leggi e guarda».
-- Solo controlli di «nodes» (nessuna tabella nuova): le righe della bozza della struttura sui satelliti della mappa accettano due campi in più.
--
-- 1. «leggi»: le schede di «Leggi e guarda» del satellite, {sezioni: [{titolo, testo, lunga?, misura?}], registrazione?}. Da 1 a 20 schede;
--    titolo 1–120 caratteri, testo 1–2000, lunga vero/falso, misura «piccolo» | «medio» | «grande»; registrazione: testo fino a 200
--    caratteri (il titolo della registrazione della lezione mostrato in fondo al carosello). null = il satellite non ha schede.
-- 2. «strategia»: il riquadro «Strategia» del satellite, testo fino a 2000 caratteri (righe separate da a capo). null = niente strategia.
-- In tutti e due niente HTML: il testo si mostra con md() di js/studia-testo.js (grassetto, corsivo, titoli ed elenchi), che passa tutto da
-- esc(); qui si rifiutano comunque «<» seguito da una lettera, «/», «!» o «?» (un tag), così «x < 5» resta ammesso.
-- Riscrive private.nodo_campi (copia di 20270209090000_dextera_corsi_prodotto.sql con i due campi del satellite) e aggiunge il controllo a
-- private.nodo_valido leggendone la definizione (si ferma se non è quella attesa). Se si riapplica 20270204… o 20270209… va rieseguito questo.
-- Da applicare dopo aver pubblicato l'app 0.230.0 (senza questo file il gestionale salva le schede con l'errore «campo non ammesso»).
-- Si può rieseguire.

begin;

-- testo senza tag HTML
create or replace function private.senza_html(p text) returns boolean
language sql immutable set search_path = '' as $$
  select p is not null and p !~ '<[A-Za-z/!?]'
$$;

-- schede di «Leggi e guarda»
create or replace function private.schede_ok(v jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_typeof(v) = 'null' or (
    jsonb_typeof(v) = 'object'
    and not exists (select 1 from jsonb_object_keys(v) k where k not in ('sezioni', 'registrazione'))
    and (not v ? 'registrazione' or jsonb_typeof(v -> 'registrazione') = 'null'
         or (jsonb_typeof(v -> 'registrazione') = 'string' and char_length(v ->> 'registrazione') <= 200 and private.senza_html(v ->> 'registrazione')))
    and jsonb_typeof(v -> 'sezioni') = 'array' and jsonb_array_length(v -> 'sezioni') between 1 and 20
    and not exists (
      select 1 from jsonb_array_elements(v -> 'sezioni') z
      where jsonb_typeof(z) <> 'object'
         or exists (select 1 from jsonb_object_keys(z) k where k not in ('titolo', 'testo', 'lunga', 'misura'))
         or jsonb_typeof(z -> 'titolo') is distinct from 'string' or char_length(btrim(z ->> 'titolo')) not between 1 and 120
         or not private.senza_html(z ->> 'titolo')
         or jsonb_typeof(z -> 'testo') is distinct from 'string' or char_length(btrim(z ->> 'testo')) not between 1 and 2000
         or not private.senza_html(z ->> 'testo')
         or (z ? 'lunga' and jsonb_typeof(z -> 'lunga') not in ('boolean', 'null'))
         or (z ? 'misura' and jsonb_typeof(z -> 'misura') <> 'null' and coalesce(z ->> 'misura', '') not in ('piccolo', 'medio', 'grande')))
    and pg_column_size(v) <= 50000), false)
$$;

create or replace function private.nodo_campi(p_ambito text, p_tipo text) returns text[]
language sql immutable set search_path = '' as $$
  select case
    when p_ambito = 'catalogo' then array['nome', 'descrizione', 'nascosto', 'bozza', 'ordine', 'riservato', 'solo_enti', 'vetrina', 'ente',
                                       'scheda', 'link_info', 'link_iscrizione', 'modello',
                                       'link_info_testo', 'link_iscrizione_testo', 'corsi_a_pagamento']
    when p_ambito = 'domande' then array['passo', 'd', 'o', 'x', 'c', 's', 'u']
    when p_ambito = 'casi' then array['clues', 'a', 'opts', 'r', 'mid', 'bid', 'ente']
    when p_ambito <> 'mappa' then array['genitore', 'ordine', 'passi', 'caso', 'esame', 'ospite_di']
    when p_tipo = 'corso' then array['nome', 'modulo', 'quiz', 'in_arrivo', 'nota', 'fonte', 'ente', 'opzioni']
    when p_tipo = 'pianeta' then array['nome', 'genitore', 'titolo', 'domande_test']
    when p_tipo = 'satellite' then array['nome', 'genitore', 'ordine', 'programma', 'leggi', 'strategia']
    else array['nome', 'genitore', 'n', 'tipo', 'aspetto', 'domande', 'giochi', 'strutture', 'salta', 'senza_figura', 'casi',
               'non_3d', 'solo_2d', 'solo_3d']
  end
$$;

-- controllo dei due campi dentro private.nodo_valido, nel giro dei campi di corsi, pianeti, satelliti e passi (una volta sola)
do $$
declare d text; m text := '    if k = ''strutture'' and not';
  c text := '    -- v0.230.0: schede di «Leggi e guarda» e strategia del satellite (niente HTML)
    if k = ''leggi'' and not private.schede_ok(v) then
      raise exception ''schede di «Leggi e guarda» non valide'' using errcode = ''P0001'', hint = ''dextera_schede'';
    end if;
    if k = ''strategia'' and not (jsonb_typeof(v) = ''null'' or (jsonb_typeof(v) = ''string'' and char_length(btrim(v #>> ''{}'')) between 1 and 2000
        and private.senza_html(v #>> ''{}''))) then
      raise exception ''strategia non valida'' using errcode = ''P0001'', hint = ''dextera_strategia'';
    end if;
';
begin
  d := pg_get_functiondef('private.nodo_valido(text, text, text, jsonb, boolean, boolean)'::regprocedure);
  if position('dextera_schede' in d) > 0 then return; end if;
  if position(m in d) = 0 then raise exception 'private.nodo_valido non è quella attesa (manca il controllo delle strutture): applica prima 20270204090000_dextera_vetrina_testi_link.sql'; end if;
  execute replace(d, m, c || m);
end $$;

commit;

notify pgrst, 'reload schema';
