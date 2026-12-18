-- Dextera, fase G5 del registro delle risposte e della gamification degli enti (v0.241.0,
-- docs/corso-standard-aba/piano-gamification-tracciamento.md): domande senza risposta giusta dopo i video delle schede, nei reel e come scheda
-- a sé di «Leggi e guarda»: scala Likert 1–5 con le etichette agli estremi ({"k":"likert","d":…,"min":…,"max":…}) e risposta aperta
-- ({"k":"aperta","d":…}). La scelta multipla resta {"d","o","x"}. Le risposte vanno nel registro (dextera_eventi, fase G1); niente XP.
-- Si applica dopo aver pubblicato l'app 0.241.0 (un'app più vecchia salterebbe queste domande) e dopo 20270212090000_dextera_video_schede.sql
-- e 20270213090000_dextera_reel.sql. Si può rieseguire; se si riesegue 20270212090000…, va rieseguito questo.
begin;

create or replace function private.domanda_video_ok(v jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_typeof(v) = 'null' or (
    jsonb_typeof(v) = 'object' and case
    when v ->> 'k' = 'likert' then
      not exists (select 1 from jsonb_object_keys(v) k where k not in ('k', 'd', 'min', 'max'))
      and jsonb_typeof(v -> 'd') = 'string' and char_length(btrim(v ->> 'd')) between 1 and 500 and private.senza_html(v ->> 'd')
      and (not v ? 'min' or jsonb_typeof(v -> 'min') = 'null' or (jsonb_typeof(v -> 'min') = 'string' and char_length(v ->> 'min') <= 40 and private.senza_html(v ->> 'min')))
      and (not v ? 'max' or jsonb_typeof(v -> 'max') = 'null' or (jsonb_typeof(v -> 'max') = 'string' and char_length(v ->> 'max') <= 40 and private.senza_html(v ->> 'max')))
    when v ->> 'k' = 'aperta' then
      not exists (select 1 from jsonb_object_keys(v) k where k not in ('k', 'd'))
      and jsonb_typeof(v -> 'd') = 'string' and char_length(btrim(v ->> 'd')) between 1 and 500 and private.senza_html(v ->> 'd')
    when v ? 'k' then false
    else
      not exists (select 1 from jsonb_object_keys(v) k where k not in ('d', 'o', 'x'))
      and jsonb_typeof(v -> 'd') = 'string' and char_length(btrim(v ->> 'd')) between 1 and 500 and private.senza_html(v ->> 'd')
      and jsonb_typeof(v -> 'o') = 'array' and jsonb_array_length(v -> 'o') between 2 and 5
      and not exists (select 1 from jsonb_array_elements(v -> 'o') o
                      where jsonb_typeof(o) <> 'string' or char_length(btrim(o #>> '{}')) not between 1 and 200 or not private.senza_html(o #>> '{}'))
      and (select count(distinct lower(btrim(o #>> '{}'))) from jsonb_array_elements(v -> 'o') o) = jsonb_array_length(v -> 'o')
      and (not v ? 'x' or jsonb_typeof(v -> 'x') = 'null'
           or (jsonb_typeof(v -> 'x') = 'string' and char_length(v ->> 'x') <= 600 and private.senza_html(v ->> 'x')))
    end), false)
$$;

-- schede di «Leggi e guarda» (copia di 20270212090000_dextera_video_schede.sql con la scheda «domanda»)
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
         or jsonb_typeof(z -> 'titolo') is distinct from 'string' or char_length(btrim(z ->> 'titolo')) not between 1 and 120
         or not private.senza_html(z ->> 'titolo')
         or case when z ->> 'tipo' = 'video' then
              -- v0.231.0: scheda video (numero del contenuto di Studia, mai l'id di YouTube)
              exists (select 1 from jsonb_object_keys(z) k where k not in ('tipo', 'titolo', 'video', 'sottotitoli', 'domanda'))
              or jsonb_typeof(z -> 'video') is distinct from 'number' or (z ->> 'video') !~ '^[1-9][0-9]{0,17}$'
              or (z ? 'sottotitoli' and jsonb_typeof(z -> 'sottotitoli') <> 'null' and coalesce(z ->> 'sottotitoli', '') !~ '^[a-z]{2}$')
              or (z ? 'domanda' and not private.domanda_video_ok(z -> 'domanda'))
            when z ->> 'tipo' = 'domanda' then
              -- v0.241.0: domanda come scheda a sé (scelta, Likert o aperta)
              exists (select 1 from jsonb_object_keys(z) k where k not in ('tipo', 'titolo', 'domanda'))
              or jsonb_typeof(z -> 'domanda') is distinct from 'object' or not private.domanda_video_ok(z -> 'domanda')
            else
              exists (select 1 from jsonb_object_keys(z) k where k not in ('titolo', 'testo', 'lunga', 'misura'))
              or jsonb_typeof(z -> 'testo') is distinct from 'string' or char_length(btrim(z ->> 'testo')) not between 1 and 2000
              or not private.senza_html(z ->> 'testo')
              or (z ? 'lunga' and jsonb_typeof(z -> 'lunga') not in ('boolean', 'null'))
              or (z ? 'misura' and jsonb_typeof(z -> 'misura') <> 'null' and coalesce(z ->> 'misura', '') not in ('piccolo', 'medio', 'grande'))
            end)
    and pg_column_size(v) <= 50000), false)
$$;

revoke all on function private.domanda_video_ok(jsonb), private.schede_ok(jsonb) from public, anon;

commit;
