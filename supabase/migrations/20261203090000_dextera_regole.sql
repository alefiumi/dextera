-- Dextera, fase 3 (gestionale), rilascio 3: regole e badge modificabili dal gestionale, con bozza e «Pubblica» (Dextera v0.99.0).
-- Da applicare dall'autore dallo SQL Editor dopo aver pubblicato l'app 0.99.0 (le app di prima non leggono le regole pubblicate).
-- Si può rieseguire (tutto è «if not exists» / «create or replace»).
--
--   dextera_regole_bozza   una riga sola (id = 1): la bozza che l'amministratore sta preparando.
--       regole  {"xp.giusta": 12, "ripasso.intervalli": [1, 3, 7, 14, 30, 60], …}: solo i numeri cambiati rispetto a content/regole.json
--       badge   {"<id>": {name, desc, icon, soglia, attivo, title}, "dx-<nome>": {tipo, soglia, name, desc, icon, attivo, title}}:
--               modifiche ai badge del codice e badge nuovi (id che comincia con «dx-», tipo scelto dall'elenco, soglia)
--   dextera_regole         versioni pubblicate, numerate (non si cancellano: «torna a questa versione» ne crea una nuova uguale).
--
-- L'app legge l'ultima versione con dextera_regole() (pubblica, anche senza account), la tiene sul telefono e la applica sopra
-- content/regole.json e sui badge a ogni apertura con la rete: vale anche offline dalla volta dopo.
-- Regole che il server controlla da solo (tetto dei punti della Flotta, membri ed equipaggi, giorni inviati, maestria massima) e la
-- simulazione del Test UCBM (copia del test vero) non si cambiano qui: private.regola_fissa().
-- badge_classes è in comune con BodyMania: si scrivono solo le righe dei badge nuovi («dx-…»), mai quelle che esistono già.
-- Nessun accesso diretto alle tabelle: tutto passa da funzioni security definer con private.solo_admin() (file del gestionale).

begin;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists public.dextera_regole_bozza (
  id             int primary key default 1 check (id = 1),
  regole         jsonb not null default '{}'::jsonb,
  badge          jsonb not null default '{}'::jsonb,
  aggiornata_da  uuid references auth.users (id) on delete set null,
  aggiornata_il  timestamptz not null default now()
);
create index if not exists dextera_regole_bozza_da on public.dextera_regole_bozza (aggiornata_da);

create table if not exists public.dextera_regole (
  versione       int generated always as identity primary key,
  regole         jsonb not null default '{}'::jsonb,
  badge          jsonb not null default '{}'::jsonb,
  nota           text check (char_length(nota) <= 300),
  da_versione    int,
  pubblicata_da  uuid references auth.users (id) on delete set null,
  pubblicata_il  timestamptz not null default now()
);
create index if not exists dextera_regole_da on public.dextera_regole (pubblicata_da);

alter table public.dextera_regole_bozza enable row level security;
alter table public.dextera_regole enable row level security;
revoke all on public.dextera_regole_bozza, public.dextera_regole from public, anon, authenticated;

-- regole che non si cambiano dal gestionale
create or replace function private.regola_fissa(k text) returns boolean
language sql immutable set search_path = '' as $$
  select k in ('version', 'maestria.max', 'flotta.tetto_giorno', 'flotta.giorni', 'flotta.invio_giorni', 'flotta.equipaggio.min',
               'flotta.equipaggio.max', 'flotta.equipaggio.max_per_persona', 'flotta.equipaggio.per_membro',
               'flotta.sfida.strutture', 'flotta.sfida.giorni', 'badge.ripassi_del_giorno')
      or k like 'nota%' or k like '%.nota' or k like 'profilo.viste%'
      or (k like 'ucbm.simulazione.%' and k <> 'ucbm.simulazione.xp_giusta')
$$;

create or replace function private.badge_tipi() returns text[]
language sql immutable set search_path = '' as $$
  select array['partite', 'perfetti', 'serie', 'xp', 'livello', 'giuste', 'maestria', 'sfide3d', 'casi', 'moduli', 'satelliti',
               'pianeti', 'corsi', 'sistemi', 'ripassi', 'prove', 'stagioni', 'equipaggio']
$$;

create or replace function private.numero_ok(v jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select jsonb_typeof(v) = 'number' and (v #>> '{}')::numeric between -1000 and 1000000
$$;

-- controlla le regole della bozza: oggetto di percorsi «a.b.c» → numero o elenco di numeri (1–20)
create or replace function private.regole_valide(p jsonb) returns void
language plpgsql immutable set search_path = '' as $$
declare k text; v jsonb;
begin
  if p is null or jsonb_typeof(p) <> 'object' then
    raise exception 'regole non valide' using errcode = 'P0001', hint = 'dextera_regole';
  end if;
  if (select count(*) from jsonb_object_keys(p)) > 300 then
    raise exception 'troppe regole' using errcode = 'P0001', hint = 'dextera_regole';
  end if;
  for k, v in select * from jsonb_each(p) loop
    if k !~ '^[a-z_]{1,40}(\.[a-z_]{1,40}){0,4}$' then
      raise exception 'regola non valida: %', left(k, 80) using errcode = 'P0001', hint = 'dextera_regola';
    end if;
    if private.regola_fissa(k) then
      raise exception 'regola fissa: %', k using errcode = 'P0001', hint = 'dextera_regola_fissa';
    end if;
    if not (private.numero_ok(v) or (jsonb_typeof(v) = 'array' and jsonb_array_length(v) between 1 and 20
            and not exists (select 1 from jsonb_array_elements(v) e where not private.numero_ok(e)))) then
      raise exception 'valore non valido: %', k using errcode = 'P0001', hint = 'dextera_valore_regola';
    end if;
  end loop;
end $$;

-- controlla i badge della bozza
create or replace function private.badge_validi(p jsonb) returns void
language plpgsql immutable set search_path = '' as $$
declare k text; v jsonb; nuovo boolean;
begin
  if p is null or jsonb_typeof(p) <> 'object' then
    raise exception 'badge non validi' using errcode = 'P0001', hint = 'dextera_badge';
  end if;
  if (select count(*) from jsonb_object_keys(p)) > 200 then
    raise exception 'troppi badge' using errcode = 'P0001', hint = 'dextera_badge';
  end if;
  for k, v in select * from jsonb_each(p) loop
    nuovo := k like 'dx-%';
    if k !~ '^[a-z0-9-]{1,40}$' or (nuovo and k !~ '^dx-[a-z0-9-]{1,37}$') or jsonb_typeof(v) <> 'object' then
      raise exception 'badge non valido: %', left(k, 40) using errcode = 'P0001', hint = 'dextera_badge';
    end if;
    if exists (select 1 from jsonb_object_keys(v) x where x not in ('name', 'desc', 'icon', 'soglia', 'attivo', 'title', 'tipo')) then
      raise exception 'campo sconosciuto nel badge %', k using errcode = 'P0001', hint = 'dextera_badge';
    end if;
    if v ? 'tipo' and not nuovo then
      raise exception 'il tipo di un badge del codice non si cambia: %', k using errcode = 'P0001', hint = 'dextera_badge_tipo';
    end if;
    if nuovo and not (v ? 'tipo' and v ? 'soglia' and v ? 'name' and v ? 'desc' and v ? 'icon') then
      raise exception 'badge nuovo incompleto: %', k using errcode = 'P0001', hint = 'dextera_badge_nuovo';
    end if;
    if v ? 'tipo' and not (v ->> 'tipo' = any (private.badge_tipi())) then
      raise exception 'tipo sconosciuto: %', k using errcode = 'P0001', hint = 'dextera_badge_tipo';
    end if;
    if v ? 'soglia' and not (jsonb_typeof(v -> 'soglia') = 'number' and (v ->> 'soglia')::numeric = trunc((v ->> 'soglia')::numeric)
                             and (v ->> 'soglia')::numeric between 1 and 1000000) then
      raise exception 'soglia non valida: %', k using errcode = 'P0001', hint = 'dextera_soglia';
    end if;
    if (v ? 'name' and (jsonb_typeof(v -> 'name') <> 'string' or char_length(btrim(v ->> 'name')) not between 1 and 60))
       or (v ? 'desc' and (jsonb_typeof(v -> 'desc') <> 'string' or char_length(btrim(v ->> 'desc')) not between 1 and 200))
       or (v ? 'icon' and (jsonb_typeof(v -> 'icon') <> 'string' or char_length(btrim(v ->> 'icon')) not between 1 and 16))
       or (v ? 'title' and (jsonb_typeof(v -> 'title') <> 'string' or char_length(v ->> 'title') > 60))
       or (v ? 'attivo' and jsonb_typeof(v -> 'attivo') <> 'boolean') then
      raise exception 'testo non valido nel badge %', k using errcode = 'P0001', hint = 'dextera_badge_testo';
    end if;
  end loop;
end $$;

-- righe di badge_classes per i badge nuovi (solo «dx-…»): servono a badge_assertions (chiave esterna). Si aggiornano i testi.
create or replace function private.badge_righe(p jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into public.badge_classes (id, name, description, criteria, image)
  select k, btrim(v ->> 'name'), btrim(v ->> 'desc'), 'Dextera: ' || (v ->> 'tipo') || ' >= ' || (v ->> 'soglia'), btrim(v ->> 'icon')
  from jsonb_each(p) e(k, v) where k like 'dx-%'
  on conflict (id) do update set name = excluded.name, description = excluded.description, criteria = excluded.criteria,
    image = excluded.image
  where public.badge_classes.id like 'dx-%'
$$;

create or replace function private.versione_json(r public.dextera_regole) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('versione', r.versione, 'regole', r.regole, 'badge', r.badge, 'nota', r.nota, 'da_versione', r.da_versione,
    'il', r.pubblicata_il,
    'da', coalesce((select s.nome from public.staff_role s where s.user_id = r.pubblicata_da),
                   (select p.username from public.profiles p where p.id = r.pubblicata_da)))
$$;

-- ---------- per l'app (anche senza account): l'ultima versione pubblicata ----------
create or replace function public.dextera_regole() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('versione', r.versione, 'regole', r.regole, 'badge', r.badge, 'il', r.pubblicata_il)
  from public.dextera_regole r order by r.versione desc limit 1
$$;

-- ---------- gestionale ----------
create or replace function public.dextera_admin_regole() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  perform private.solo_admin();
  select jsonb_build_object(
    'bozza', (select jsonb_build_object('regole', b.regole, 'badge', b.badge, 'il', b.aggiornata_il,
                'da', coalesce((select s.nome from public.staff_role s where s.user_id = b.aggiornata_da),
                               (select p.username from public.profiles p where p.id = b.aggiornata_da)))
              from public.dextera_regole_bozza b where b.id = 1),
    'versioni', (select coalesce(jsonb_agg(private.versione_json(v) order by v.versione desc), '[]'::jsonb)
                 from (select * from public.dextera_regole order by versione desc limit 50) v),
    'tipi', to_jsonb(private.badge_tipi())
  ) into r;
  return r;
end $$;

create or replace function public.dextera_admin_regole_salva(p_regole jsonb, p_badge jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_admin();
begin
  perform private.regole_valide(p_regole);
  perform private.badge_validi(p_badge);
  insert into public.dextera_regole_bozza (id, regole, badge, aggiornata_da, aggiornata_il) values (1, p_regole, p_badge, a, now())
  on conflict (id) do update set regole = excluded.regole, badge = excluded.badge, aggiornata_da = excluded.aggiornata_da,
    aggiornata_il = excluded.aggiornata_il;
  return jsonb_build_object('il', now());
end $$;

-- «Pubblica»: la bozza diventa la versione successiva
create or replace function public.dextera_admin_regole_pubblica(p_nota text) returns integer
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_admin(); b public.dextera_regole_bozza; v int;
begin
  select * into b from public.dextera_regole_bozza where id = 1;
  if b.id is null then
    raise exception 'nessuna bozza' using errcode = 'P0001', hint = 'dextera_bozza';
  end if;
  perform private.regole_valide(b.regole);
  perform private.badge_validi(b.badge);
  if exists (select 1 from public.dextera_regole r where r.versione = (select max(versione) from public.dextera_regole)
             and r.regole = b.regole and r.badge = b.badge) then
    raise exception 'niente da pubblicare' using errcode = 'P0001', hint = 'dextera_uguale';
  end if;
  perform private.badge_righe(b.badge);
  insert into public.dextera_regole (regole, badge, nota, pubblicata_da) values (b.regole, b.badge, nullif(left(btrim(p_nota), 300), ''), a)
    returning versione into v;
  return v;
end $$;

-- «Torna a questa versione»: crea una versione nuova uguale a una vecchia e la mette anche nella bozza
create or replace function public.dextera_admin_regole_ripristina(p_versione int, p_nota text) returns integer
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_admin(); o public.dextera_regole; v int;
begin
  select * into o from public.dextera_regole where versione = p_versione;
  if o.versione is null then
    raise exception 'versione inesistente' using errcode = 'P0001', hint = 'dextera_versione_regole';
  end if;
  perform private.badge_righe(o.badge);
  insert into public.dextera_regole (regole, badge, nota, da_versione, pubblicata_da)
    values (o.regole, o.badge, coalesce(nullif(left(btrim(p_nota), 300), ''), 'Ritorno alla versione ' || o.versione), o.versione, a)
    returning versione into v;
  insert into public.dextera_regole_bozza (id, regole, badge, aggiornata_da, aggiornata_il) values (1, o.regole, o.badge, a, now())
  on conflict (id) do update set regole = excluded.regole, badge = excluded.badge, aggiornata_da = excluded.aggiornata_da,
    aggiornata_il = excluded.aggiornata_il;
  return v;
end $$;

-- ---------- permessi ----------
revoke all on function private.regola_fissa(text), private.badge_tipi(), private.numero_ok(jsonb), private.regole_valide(jsonb),
  private.badge_validi(jsonb), private.badge_righe(jsonb), private.versione_json(public.dextera_regole) from public, anon, authenticated;
revoke all on function public.dextera_regole(), public.dextera_admin_regole(), public.dextera_admin_regole_salva(jsonb, jsonb),
  public.dextera_admin_regole_pubblica(text), public.dextera_admin_regole_ripristina(int, text) from public, anon, authenticated;
grant execute on function public.dextera_regole() to anon, authenticated;
grant execute on function public.dextera_admin_regole(), public.dextera_admin_regole_salva(jsonb, jsonb),
  public.dextera_admin_regole_pubblica(text), public.dextera_admin_regole_ripristina(int, text) to authenticated;

commit;
