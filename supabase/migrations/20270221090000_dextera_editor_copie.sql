-- Dextera v0.244.0, Editor delle galassie fase E2b: elementi usati in più galassie (decisione dell'autore del 18/12/2026).
-- Salvando nell'editor un sistema, un pianeta, un satellite o un passo usato anche in altre galassie, si sceglie fra «Crea una copia per questa
-- galassia» e «Modifica anche nelle altre galassie» (con le caselle delle galassie). Le copie sono nodi nuovi della mappa nella stessa bozza della
-- Struttura, con il campo «origine» = id dell'elemento da cui sono state copiate: l'app conta anche i progressi fatti sull'originale (passi fatti,
-- satelliti accesi, esami) e ai satelliti dei corsi a quiz copiati dà passi, schede e strategia dell'originale (copiaOrigine in js/struttura.js).
--
-- 1. private.nodo_campi: copia di 20270211090000_dextera_schede.sql con «origine» su corso, pianeta, satellite e passo della mappa, e i campi
--    dei file che una copia deve tenere: «lezione» (lezione dal vivo) e «ossa» del satellite, «livello», «icona», «ambiti» e «bozza» del sistema.
-- 2. private.nodo_valido: controllo di «origine» (un id della mappa, diverso da quello del nodo) e dei campi nuovi, aggiunto leggendone la definizione.
-- 3. dextera_admin_galassie_studenti(galassie): per ogni galassia quante persone la studiano (scelta in «Cosa studi?» o XP in quella galassia).
--    L'editor la usa per decidere quale gruppo di galassie tiene l'id originale (quello con più studenti): per chi usa l'editor il risultato
--    è lo stesso. Solo amministratori (E4 la aprirà a chi ha il permesso dell'editor).
-- Se si riapplica 20270204…, 20270209… o 20270211… va rieseguito questo. Da applicare dopo aver pubblicato l'app 0.244.0 (senza questo file
-- l'editor salva le copie con l'errore «Manca il file SQL dell'editor delle galassie»). Si può rieseguire.

begin;

create or replace function private.nodo_campi(p_ambito text, p_tipo text) returns text[]
language sql immutable set search_path = '' as $$
  select case
    when p_ambito = 'catalogo' then array['nome', 'descrizione', 'nascosto', 'bozza', 'ordine', 'riservato', 'solo_enti', 'vetrina', 'ente',
                                       'scheda', 'link_info', 'link_iscrizione', 'modello',
                                       'link_info_testo', 'link_iscrizione_testo', 'corsi_a_pagamento']
    when p_ambito = 'domande' then array['passo', 'd', 'o', 'x', 'c', 's', 'u']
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

do $$
declare d text; m text := '    if k = ''strutture'' and not';
  c text := '    -- v0.244.0: copia di un elemento della mappa (editor delle galassie)
    if k = ''origine'' and not (jsonb_typeof(v) = ''string'' and (v #>> ''{}'') ~ ''^[a-z0-9-]{1,40}(\.[0-9]{1,2})?$'' and (v #>> ''{}'') <> p_id) then
      raise exception ''origine non valida'' using errcode = ''P0001'', hint = ''dextera_origine'';
    end if;
    -- campi dei file della mappa che le copie devono tenere: lezione dal vivo e ossa del satellite, livello, icona, ambiti e bozza del sistema
    if (k = ''lezione'' and not (jsonb_typeof(v) = ''null'' or (jsonb_typeof(v) = ''number'' and (v #>> ''{}'') ~ ''^[0-9]{1,2}$'' and (v #>> ''{}'')::int between 1 and 99)))
       or (k = ''livello'' and not (jsonb_typeof(v) = ''null'' or (jsonb_typeof(v) = ''number'' and (v #>> ''{}'') ~ ''^[0-9]$'')))
       or (k = ''icona'' and not (jsonb_typeof(v) = ''null'' or (jsonb_typeof(v) = ''string'' and char_length(v #>> ''{}'') between 1 and 8 and private.senza_html(v #>> ''{}''))))
       or (k = ''bozza'' and jsonb_typeof(v) not in (''boolean'', ''null''))
       or (k in (''ambiti'', ''ossa'') and not (jsonb_typeof(v) = ''null'' or (jsonb_typeof(v) = ''array'' and jsonb_array_length(v) <= 300
           and not exists (select 1 from jsonb_array_elements(v) z where jsonb_typeof(z) <> ''string'' or (z #>> ''{}'') !~ ''^[a-z0-9._-]{1,60}$'')))) then
      raise exception ''campo % non valido'', k using errcode = ''P0001'', hint = ''dextera_nodo_campo'';
    end if;
';
begin
  d := pg_get_functiondef('private.nodo_valido(text, text, text, jsonb, boolean, boolean)'::regprocedure);
  if position('dextera_origine' in d) > 0 then return; end if;
  if position(m in d) = 0 then raise exception 'private.nodo_valido non è quella attesa (manca il controllo delle strutture): applica prima 20270211090000_dextera_schede.sql'; end if;
  execute replace(d, m, c || m);
end $$;

create or replace function interno.dextera_admin_galassie_studenti(p_galassie text[]) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r jsonb := '{}'::jsonb; g text; n integer;
begin
  perform private.solo_admin();
  if p_galassie is null or cardinality(p_galassie) > 200 then
    raise exception 'elenco delle galassie non valido' using errcode = 'P0001', hint = 'dextera_galassie';
  end if;
  foreach g in array p_galassie loop
    if g !~ '^[a-z0-9-]{1,40}$' then continue; end if;
    n := 0;
    if to_regclass('public.dextera_studio') is not null then
      execute 'select count(*) from (select user_id from public.dextera_studio where percorso = $1
                 union select user_id from public.dextera_percorsi_xp where percorso = $1 and xp > 0) u' into n using g;
    else
      select count(*) into n from public.dextera_percorsi_xp where percorso = g and xp > 0;
    end if;
    r := r || jsonb_build_object(g, n);
  end loop;
  return r;
end $$;
revoke all on function interno.dextera_admin_galassie_studenti(text[]) from public, anon, authenticated, service_role;
grant execute on function interno.dextera_admin_galassie_studenti(text[]) to authenticated;
create or replace function public.dextera_admin_galassie_studenti(p_galassie text[]) returns jsonb
language sql stable security invoker set search_path = '' as $$ select interno.dextera_admin_galassie_studenti(p_galassie) $$;
revoke all on function public.dextera_admin_galassie_studenti(text[]) from public, anon, authenticated, service_role;
grant execute on function public.dextera_admin_galassie_studenti(text[]) to authenticated;

commit;
