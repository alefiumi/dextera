-- Dextera v0.247.0, Editor delle galassie fase E5: impostazioni dell'editor, solo del super amministratore (deciso dall'autore il 18/12/2026:
-- «cambiare l'editor stesso» = scegliere i blocchi, i modelli pronti e i testi d'aiuto; funzioni nuove vere restano codice, cioè un rilascio).
-- Tabella dextera_editor_conf (una riga), colonna conf:
--   {blocchi: {<tipo>: {on: boolean, ruoli: [ruolo…] | null, aiuto: testo}},   tipi: testo, video, scelta, likert, aperta
--    modelli: [{id, nome, sezioni: [{k: <tipo>, titolo?}]}]}                   al massimo 20 modelli da 1 a 8 blocchi
-- ruoli: admin, segreteria, referente, amministrazione, ldm, collaboratore, docente o l'id di un ruolo nuovo (p_…); null o vuoto = tutti.
-- Il super vede sempre tutti i blocchi. Senza riga valgono le scelte di serie dell'app (admin/editor.js, CONF0).
-- dextera_editor_conf(): la leggono gli iscritti (non ci sono dati personali); dextera_admin_editor_conf_salva(conf): solo il super.
-- Da applicare dopo aver pubblicato l'app 0.247.0. Si può rieseguire.

begin;

create table if not exists public.dextera_editor_conf (
  id             boolean primary key default true check (id),
  conf           jsonb not null default '{}'::jsonb,
  aggiornato_da  uuid references auth.users (id) on delete set null,
  aggiornato_il  timestamptz not null default now()
);
create index if not exists dextera_editor_conf_da on public.dextera_editor_conf (aggiornato_da);
alter table public.dextera_editor_conf enable row level security;
revoke all on public.dextera_editor_conf from public, anon, authenticated;
drop policy if exists nessun_accesso_diretto on public.dextera_editor_conf;
create policy nessun_accesso_diretto on public.dextera_editor_conf for all to authenticated using (false) with check (false);

create or replace function private.editor_conf_ok(c jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_typeof(c) = 'object'
    and not exists (select 1 from jsonb_object_keys(c) k where k not in ('blocchi', 'modelli'))
    and (not c ? 'blocchi' or (jsonb_typeof(c -> 'blocchi') = 'object' and not exists (
      select 1 from jsonb_each(c -> 'blocchi') b
      where b.key not in ('testo', 'video', 'scelta', 'likert', 'aperta') or jsonb_typeof(b.value) <> 'object'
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

create or replace function interno.dextera_editor_conf() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  return (select jsonb_build_object('conf', c.conf, 'il', c.aggiornato_il) from public.dextera_editor_conf c where c.id);
end $$;

create or replace function interno.dextera_admin_editor_conf_salva(p_conf jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_superadmin();
begin
  if not private.editor_conf_ok(p_conf) then
    raise exception 'impostazioni dell''editor non valide' using errcode = 'P0001', hint = 'dextera_editor_conf';
  end if;
  insert into public.dextera_editor_conf (id, conf, aggiornato_da, aggiornato_il) values (true, p_conf, a, now())
    on conflict (id) do update set conf = excluded.conf, aggiornato_da = a, aggiornato_il = now();
  perform private.registra('editor_conf', a, null, jsonb_build_object('cosa', 'impostazioni dell''editor delle galassie'));
  return interno.dextera_editor_conf();
end $$;

revoke all on function private.editor_conf_ok(jsonb) from public, anon, authenticated;
do $$ declare f record; begin
  for f in select * from (values
      ('dextera_editor_conf', '', 'stable', 'select interno.dextera_editor_conf()'),
      ('dextera_admin_editor_conf_salva', 'p_conf jsonb', 'volatile', 'select interno.dextera_admin_editor_conf_salva($1)')
    ) v(nome, args, vol, corpo) loop
    execute format('revoke all on function interno.%I from public, anon, authenticated, service_role', f.nome);
    execute format('grant execute on function interno.%I to authenticated', f.nome);
    execute format('create or replace function public.%I(%s) returns jsonb language sql %s security invoker set search_path = %L as %L',
      f.nome, f.args, f.vol, '', f.corpo);
    execute format('revoke all on function public.%I from public, anon, authenticated, service_role', f.nome);
    execute format('grant execute on function public.%I to authenticated', f.nome);
  end loop;
end $$;

commit;

notify pgrst, 'reload schema';
