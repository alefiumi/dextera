-- Dextera v0.252.0 – Tipi di contenuto, fase T4: le impostazioni dell'editor delle galassie valgono per tutti i tipi del catalogo
-- «🧩 Tipi di contenuto» (admin/tipi.js), non solo per i 5 blocchi delle schede. Riscrive private.editor_conf_ok di
-- 20270223090000_dextera_editor_conf.sql con l'elenco lungo delle chiavi; i modelli pronti restano fatti dei 5 blocchi delle schede.
-- Da applicare dopo la pubblicazione dell'app (e dopo 20270223090000…; se si riesegue quel file, rieseguire questo). Si può rieseguire.
begin;

create or replace function private.editor_conf_ok(c jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_typeof(c) = 'object'
    and not exists (select 1 from jsonb_object_keys(c) k where k not in ('blocchi', 'modelli'))
    and (not c ? 'blocchi' or (jsonb_typeof(c -> 'blocchi') = 'object' and not exists (
      select 1 from jsonb_each(c -> 'blocchi') b
      where b.key not in ('testo', 'video', 'scelta', 'likert', 'aperta', 'quesito', 'quesito-tabella', 'vf', 'caso', 'presentazione',
                          'strategia', 'reel', 'studia', 'trova2d', 'trova3d', 'ricomponi3d', 'collega3d', 'grafico', 'html')
         or jsonb_typeof(b.value) <> 'object'
         or exists (select 1 from jsonb_object_keys(b.value) k where k not in ('on', 'ruoli', 'aiuto'))
         or (b.value ? 'on' and jsonb_typeof(b.value -> 'on') <> 'boolean')
         or (b.value ? 'aiuto' and jsonb_typeof(b.value -> 'aiuto') <> 'null' and (jsonb_typeof(b.value -> 'aiuto') <> 'string'
             or char_length(b.value ->> 'aiuto') > 200 or not private.senza_html(b.value ->> 'aiuto')))
         or (b.value ? 'ruoli' and jsonb_typeof(b.value -> 'ruoli') <> 'null' and (jsonb_typeof(b.value -> 'ruoli') <> 'array'
             or jsonb_array_length(b.value -> 'ruoli') > 30
             or exists (select 1 from jsonb_array_elements(b.value -> 'ruoli') r where jsonb_typeof(r) <> 'string'
                        or (r #>> '{}') !~ '^(admin|segreteria|referente|amministrazione|ldm|collaboratore|docente|p_[a-z0-9]{8})$'))))))
    and (not c ? 'modelli' or (jsonb_typeof(c -> 'modelli') = 'array' and jsonb_array_length(c -> 'modelli') <= 20 and not exists (
      select 1 from jsonb_array_elements(c -> 'modelli') m
      where jsonb_typeof(m) <> 'object'
         or exists (select 1 from jsonb_object_keys(m) k where k not in ('id', 'nome', 'sezioni'))
         or (m ->> 'id') !~ '^[a-z0-9-]{1,30}$'
         or jsonb_typeof(m -> 'nome') <> 'string' or char_length(btrim(m ->> 'nome')) not between 1 and 60 or not private.senza_html(m ->> 'nome')
         or jsonb_typeof(m -> 'sezioni') <> 'array' or jsonb_array_length(m -> 'sezioni') not between 1 and 8
         or exists (select 1 from jsonb_array_elements(m -> 'sezioni') z
                    where jsonb_typeof(z) <> 'object'
                       or exists (select 1 from jsonb_object_keys(z) k where k not in ('k', 'titolo'))
                       or coalesce(z ->> 'k', '') not in ('testo', 'video', 'scelta', 'likert', 'aperta')
                       or (z ? 'titolo' and (jsonb_typeof(z -> 'titolo') <> 'string' or char_length(z ->> 'titolo') > 120
                           or not private.senza_html(z ->> 'titolo'))))))
      and (select count(distinct m ->> 'id') = count(*) from jsonb_array_elements(c -> 'modelli') m))
    and pg_column_size(c) <= 30000, false)
$$;

commit;
