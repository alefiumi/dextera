-- Dextera, gestionale nuovo (v0.118.0, scelte dell'autore del 02/12/2026):
--   1. stagioni con inizio e fine decisi dall'amministratore (dextera_stagioni); i giorni senza una stagione creata seguono il mese
--      solare come prima, quindi i dati di oggi restano validi. Il voto di capo e vice è nei primi 7 giorni di ogni stagione (o nelle
--      date scelte). Le stagioni finite si chiudono ogni notte (pg_cron) o dal gestionale.
--   2. casate assegnate dall'amministratore: a una persona o a molte, scegliendo la casata o a caso (bilanciata), nella casata grande
--      (ambito 'app') e in quelle dei percorsi ('base', 'ucbm'…); a scelta il cambio resta bloccato fino alla fine della stagione.
--   3. cruscotto (numeri chiave), elenco degli utenti con filtri (ed esportazione CSV nella pagina), registro delle attività degli
--      amministratori, classi con docenti (avanzamento per classe), conteggio anonimo dei dispositivi (anche senza account).
-- Si applica dopo 20261209090000_dextera_notifiche.sql: SQL Editor → incolla tutto il file → Run. Si può rieseguire.
-- Prima va pubblicata l'app 0.118.0 (le app di prima, dopo il file, mostrerebbero vuoti i punti di una stagione con date scelte).
--
-- Le tabelle di BodyMania non cambiano. Tabelle nuove (RLS attiva e nessun permesso diretto: solo funzioni security definer):
--   dextera_stagioni        stagioni decise dall'amministratore: id 'AAAA-MM' se comincia il primo del mese, altrimenti
--                           'AAAA-MM-GG' (data d'inizio), così l'ordine degli id è quello delle date
--   dextera_registro        registro delle azioni nuove degli amministratori (casate, stagioni, classi)
--   dextera_classi, dextera_classe_docenti, dextera_classe_studenti   classi con codice d'invito, docenti e studenti
--   dextera_dispositivi     un dispositivo = un numero a caso creato dall'app (non legato all'account): primo e ultimo giorno,
--                           installata o no, con o senza account, tipo (ios, android, desktop). Si cancella dopo 400 giorni fermo
--   dextera_uso             dispositivi attivi per giorno (conteggi, niente identificativi)
-- Modifiche:
--   constellation_members, dextera_casate   colonne scelta_il (ultimo cambio fatto dalla persona: vale per «una volta per
--                           stagione»), assegnata_da/assegnata_il (ultima assegnazione dell'amministratore), bloccata_fino
--   seasons                 colonne nome, inizio, fine
--   controlli 'AAAA-MM' di season_scores, seasons, dextera_voti, dextera_capi, dextera_voto_finestre: accettano anche 'AAAA-MM-GG'
-- Nessun update senza where (l'estensione safeupdate di Supabase li rifiuta).
--
-- Comandi utili nel SQL Editor:
--   select * from public.dextera_stagioni order by inizio;           -- stagioni decise
--   select admin.chiudi_stagione();                                   -- chiude le stagioni finite (lo fa pg_cron ogni notte)

begin;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create schema if not exists admin;
revoke all on schema admin from public, anon, authenticated;

-- ======================================================================================================================
-- 1. stagioni
-- ======================================================================================================================
create table if not exists public.dextera_stagioni (
  id            text primary key check (id ~ '^[0-9]{4}-[0-9]{2}(-[0-9]{2})?$'),
  nome          text check (nome is null or char_length(nome) between 1 and 60),
  inizio        date not null,
  fine          date not null,
  voto_apre     date,
  voto_chiude   date,
  creata_da     uuid references auth.users (id) on delete set null,
  creata_il     timestamptz not null default now(),
  aggiornata_il timestamptz not null default now(),
  check (fine >= inizio and fine - inizio <= 400),
  check ((voto_apre is null) = (voto_chiude is null)),
  check (voto_apre is null or (voto_apre >= inizio and voto_chiude >= voto_apre and voto_chiude <= fine))
);
create index if not exists dextera_stagioni_date on public.dextera_stagioni (inizio, fine);
create index if not exists dextera_stagioni_da on public.dextera_stagioni (creata_da);
alter table public.dextera_stagioni enable row level security;
revoke all on public.dextera_stagioni from public, anon, authenticated;

-- id di una stagione che comincia il giorno d
create or replace function private.stagione_id(d date) returns text
language sql immutable set search_path = '' as $$
  select case when extract(day from d) = 1 then to_char(d, 'YYYY-MM') else to_char(d, 'YYYY-MM-DD') end
$$;
-- stagione che contiene il giorno g: quella decisa dall'amministratore, altrimenti il pezzo di mese solare che resta libero
create or replace function private.stagione_al(g date, out id text, out nome text, out inizio date, out fine date,
  out voto_apre date, out voto_chiude date, out creata boolean)
language plpgsql stable security definer set search_path = '' as $$
declare r public.dextera_stagioni; a date; b date;
begin
  select * into r from public.dextera_stagioni s where g between s.inizio and s.fine limit 1;
  if found then
    id := r.id; nome := r.nome; inizio := r.inizio; fine := r.fine; creata := true;
    voto_apre := coalesce(r.voto_apre, r.inizio); voto_chiude := coalesce(r.voto_chiude, least(r.inizio + 6, r.fine));
    return;
  end if;
  a := date_trunc('month', g)::date; b := (date_trunc('month', g) + interval '1 month')::date - 1;
  select greatest(a, max(s.fine) + 1) into a from public.dextera_stagioni s where s.fine < g and s.fine >= a;
  select least(b, min(s.inizio) - 1) into b from public.dextera_stagioni s where s.inizio > g and s.inizio <= b;
  id := private.stagione_id(a); nome := null; inizio := a; fine := b; creata := false;
  voto_apre := a; voto_chiude := least(a + 6, b);
end $$;
-- date di una stagione dal suo id (anche di stagioni mensili di prima)
create or replace function private.stagione_info(s text, out id text, out nome text, out inizio date, out fine date,
  out voto_apre date, out voto_chiude date, out creata boolean)
language plpgsql stable security definer set search_path = '' as $$
declare d date;
begin
  if s is null or s !~ '^[0-9]{4}-[0-9]{2}(-[0-9]{2})?$' then return; end if;
  d := to_date(case when length(s) = 7 then s || '-01' else s end, 'YYYY-MM-DD');
  select x.id, x.nome, x.inizio, x.fine, x.voto_apre, x.voto_chiude, x.creata into id, nome, inizio, fine, voto_apre, voto_chiude, creata
    from private.stagione_al(d) x;
end $$;
create or replace function private.stagione() returns text
language sql stable security definer set search_path = '' as $$ select x.id from private.stagione_al(private.oggi()) x $$;
create or replace function private.stagione_json(s text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when x.inizio is null then null else jsonb_build_object('id', s, 'nome', x.nome, 'inizio', x.inizio, 'fine', x.fine,
    'voto_apre', x.voto_apre, 'voto_chiude', x.voto_chiude, 'creata', x.creata) end from private.stagione_info(s) x
$$;

-- gli id accettano anche 'AAAA-MM-GG'
do $$ declare t text; c text; begin
  foreach t in array array['season_scores', 'seasons', 'dextera_voti', 'dextera_capi', 'dextera_voto_finestre'] loop
    for c in select conname from pg_constraint where conrelid = ('public.' || t)::regclass and contype = 'c'
               and pg_get_constraintdef(oid) like '%stagione%' loop
      execute format('alter table public.%I drop constraint %I', t, c);
    end loop;
    execute format('alter table public.%I add constraint %I check (stagione ~ ''^[0-9]{4}-[0-9]{2}(-[0-9]{2})?$'')', t, t || '_stagione_check');
  end loop;
end $$;

alter table public.seasons add column if not exists nome text;
alter table public.seasons add column if not exists inizio date;
alter table public.seasons add column if not exists fine date;
update public.seasons set inizio = to_date(stagione || '-01', 'YYYY-MM-DD'),
  fine = (to_date(stagione || '-01', 'YYYY-MM-DD') + interval '1 month')::date - 1
  where inizio is null and length(stagione) = 7;

-- date del voto: la riga di dextera_voto_finestre, altrimenti quelle della stagione (di regola i primi 7 giorni)
create or replace function private.finestra(s text, out apre date, out chiude date, out chiusa boolean)
language sql stable security definer set search_path = '' as $$
  select coalesce(f.apre, i.voto_apre), coalesce(f.chiude, i.voto_chiude), f.chiusa_il is not null
    from private.stagione_info(s) i left join public.dextera_voto_finestre f on f.stagione = s
$$;

-- punti di una casata nella stagione del giorno g (stagione con le sue date)
create or replace function private.flotta_stagione(c text, g date, p text) returns void
language plpgsql security definer set search_path = '' as $$
declare s record;
begin
  if c is null then return; end if;
  select * into s from private.stagione_al(g);
  if p = 'app' then
    insert into public.season_scores (stagione, constellation_id, percorso, punti, membri_attivi, aggiornato_il)
    select s.id, c, 'app', coalesce(sum(d.punti), 0), count(distinct d.user_id) filter (where d.punti > 0), now()
      from public.fleet_days d where d.macro_id = c and d.giorno between s.inizio and s.fine
    on conflict (stagione, constellation_id, percorso) do update
      set punti = excluded.punti, membri_attivi = excluded.membri_attivi, aggiornato_il = now();
  else
    insert into public.season_scores (stagione, constellation_id, percorso, punti, membri_attivi, aggiornato_il)
    select s.id, c, p, coalesce(sum(d.punti), 0), count(distinct d.user_id) filter (where d.punti > 0), now()
      from public.fleet_days d where d.constellation_id = c and d.percorso = p and d.giorno between s.inizio and s.fine
    on conflict (stagione, constellation_id, percorso) do update
      set punti = excluded.punti, membri_attivi = excluded.membri_attivi, aggiornato_il = now();
  end if;
end $$;
-- quando cambiano le date delle stagioni: si ricontano tutte le stagioni non ancora chiuse
create or replace function private.riconta_stagioni() returns void
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  delete from public.season_scores s where not exists (select 1 from public.seasons x where x.stagione = s.stagione);
  for r in select t.c, min(t.giorno) as g from (select d.macro_id as c, d.giorno, (private.stagione_al(d.giorno)).id as s
             from public.fleet_days d where d.macro_id is not null and d.giorno >= private.oggi() - 420) t
           where not exists (select 1 from public.seasons x where x.stagione = t.s) group by t.c, t.s loop
    perform private.flotta_stagione(r.c, r.g, 'app');
  end loop;
  for r in select t.c, t.p, min(t.giorno) as g from (select d.constellation_id as c, d.percorso as p, d.giorno,
             (private.stagione_al(d.giorno)).id as s from public.fleet_days d
             where d.constellation_id is not null and d.giorno >= private.oggi() - 420) t
           where not exists (select 1 from public.seasons x where x.stagione = t.s) group by t.c, t.p, t.s loop
    perform private.flotta_stagione(r.c, r.g, r.p);
  end loop;
end $$;

-- chiusura di una stagione: vince la casata grande con più punti; per ogni percorso anche la sua (in percorsi)
create or replace function private.chiudi_una(s text) returns text
language plpgsql security definer set search_path = '' as $$
declare v text; per jsonb := '{}'::jsonb; r record; i record;
begin
  select * into i from private.stagione_info(s);
  select constellation_id into v from public.season_scores where stagione = s and percorso = 'app' and punti > 0
    order by punti desc, random() limit 1;
  for r in select distinct percorso from public.season_scores where stagione = s and percorso <> 'app' loop
    per := per || jsonb_build_object(r.percorso, jsonb_build_object(
      'vincitore', (select constellation_id from public.season_scores where stagione = s and percorso = r.percorso and punti > 0
                    order by punti desc, random() limit 1),
      'classifica', (select coalesce(jsonb_agg(jsonb_build_object('casata', constellation_id, 'punti', punti, 'membri', membri_attivi)
                    order by punti desc), '[]'::jsonb) from public.season_scores where stagione = s and percorso = r.percorso)));
  end loop;
  insert into public.seasons (stagione, vincitore, classifica, percorsi, nome, inizio, fine)
  select s, v, coalesce(jsonb_agg(jsonb_build_object('casata', constellation_id, 'punti', punti, 'membri', membri_attivi)
                                  order by punti desc), '[]'::jsonb), per, i.nome, i.inizio, i.fine
    from public.season_scores where stagione = s and percorso = 'app'
  on conflict (stagione) do nothing;
  return v;
end $$;
-- senza argomento: chiude tutte le stagioni finite (fine prima di oggi) e non ancora chiuse
create or replace function admin.chiudi_stagione(p_stagione text default null) returns text
language plpgsql security definer set search_path = '' as $$
declare s text; v text;
begin
  if p_stagione is not null then return private.chiudi_una(p_stagione); end if;
  for s in select distinct x.stagione from public.season_scores x
           where not exists (select 1 from public.seasons y where y.stagione = x.stagione) order by 1 loop
    if (select i.fine from private.stagione_info(s) i) < private.oggi() then v := private.chiudi_una(s); end if;
  end loop;
  return v;
end $$;

-- ogni notte alle 00:30 UTC si chiudono le stagioni finite (prima solo il primo del mese)
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('dextera-chiudi-stagione', '30 0 * * *', 'select admin.chiudi_stagione()');
  end if;
exception when others then raise notice 'pg_cron non disponibile: le stagioni finite si chiudono dal gestionale';
end $$;

-- ======================================================================================================================
-- 2. casate assegnate dall'amministratore
-- ======================================================================================================================
alter table public.constellation_members add column if not exists scelta_il timestamptz;
alter table public.constellation_members add column if not exists assegnata_da uuid references auth.users (id) on delete set null;
alter table public.constellation_members add column if not exists assegnata_il timestamptz;
alter table public.constellation_members add column if not exists bloccata_fino date;
alter table public.dextera_casate add column if not exists scelta_il timestamptz;
alter table public.dextera_casate add column if not exists assegnata_da uuid references auth.users (id) on delete set null;
alter table public.dextera_casate add column if not exists assegnata_il timestamptz;
alter table public.dextera_casate add column if not exists bloccata_fino date;
create index if not exists constellation_members_assegnata on public.constellation_members (assegnata_da);
create index if not exists dextera_casate_assegnata on public.dextera_casate (assegnata_da);
-- i cambi fatti finora sono tutti scelte delle persone
update public.constellation_members set scelta_il = cambiata_il where scelta_il is null and cambiata_il is not null and assegnata_il is null;
update public.dextera_casate set scelta_il = cambiata_il where scelta_il is null and cambiata_il is not null and assegnata_il is null;

-- segno di un'assegnazione dell'amministratore (solo dentro dextera_admin_casata_assegna)
create or replace function private.casata_forzata() returns boolean
language sql stable set search_path = '' as $$ select coalesce(current_setting('dextera.casata_admin', true), '') = 'on' $$;
-- la persona può cambiare? Non se è bloccata dall'amministratore, non due volte nella stessa stagione
create or replace function private.casata_puo_cambiare(scelta timestamptz, blocco date) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if blocco is not null and blocco >= private.oggi() then
    raise exception 'casata decisa dall''amministratore' using errcode = 'P0001', hint = 'dextera_bloccata';
  end if;
  if scelta is not null and (private.stagione_al((scelta at time zone 'Europe/Rome')::date)).id = private.stagione() then
    raise exception 'casata già cambiata in questa stagione' using errcode = 'P0001', hint = 'dextera_cambio';
  end if;
end $$;

create or replace function private.casata_ingresso() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if private.casata_forzata() and new.constellation_id is not null then
    if not exists (select 1 from public.constellations k where k.id = new.constellation_id and k.ambito = 'base') then
      raise exception 'casata di un altro percorso' using errcode = 'P0001', hint = 'dextera_ambito';
    end if;
  else
    select k.id into new.constellation_id
      from public.constellations k left join public.constellation_members m on m.constellation_id = k.id
      where k.ambito = 'base'
      group by k.id, k.ordine order by count(m.user_id), k.ordine limit 1;
    new.assegnata_da := null; new.assegnata_il := null; new.bloccata_fino := null;
  end if;
  new.precedente := null; new.cambiata_il := null; new.scelta_il := null; new.entrata_il := now();
  return new;
end $$;
create or replace function private.casata_cambio() returns trigger
language plpgsql security definer set search_path = '' as $$
declare f boolean := private.casata_forzata();
begin
  new.user_id := old.user_id; new.entrata_il := old.entrata_il;
  if not f then
    new.scelta_il := old.scelta_il; new.assegnata_da := old.assegnata_da; new.assegnata_il := old.assegnata_il;
    new.bloccata_fino := old.bloccata_fino;
  end if;
  if new.constellation_id is distinct from old.constellation_id then
    if not exists (select 1 from public.constellations k where k.id = new.constellation_id and k.ambito = 'base') then
      raise exception 'casata di un altro percorso' using errcode = 'P0001', hint = 'dextera_ambito';
    end if;
    if not f then
      perform private.casata_puo_cambiare(old.scelta_il, old.bloccata_fino);
      new.scelta_il := now();
    end if;
    new.precedente := old.constellation_id; new.cambiata_il := now();
  else
    new.precedente := old.precedente; new.cambiata_il := old.cambiata_il;
  end if;
  return new;
end $$;
create or replace function private.casate_ingresso() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if private.casata_forzata() and new.constellation_id is not null then
    if not exists (select 1 from public.constellations k where k.id = new.constellation_id and k.ambito = new.ambito) then
      raise exception 'casata di un altro percorso' using errcode = 'P0001', hint = 'dextera_ambito';
    end if;
  else
    new.constellation_id := null; new.assegnata_da := null; new.assegnata_il := null; new.bloccata_fino := null;
    if new.ambito = 'app' then
      select k.macro into new.constellation_id from public.constellation_members m join public.constellations k on k.id = m.constellation_id
        where m.user_id = new.user_id and k.macro is not null;
    end if;
    if new.constellation_id is null then
      select k.id into new.constellation_id from public.constellations k where k.ambito = new.ambito
        order by k.membri, k.ordine limit 1;
    end if;
    if new.constellation_id is null then
      raise exception 'questo percorso non ha casate' using errcode = 'P0001', hint = 'dextera_senza_casate';
    end if;
  end if;
  new.precedente := null; new.cambiata_il := null; new.scelta_il := null; new.entrata_il := now();
  return new;
end $$;
create or replace function private.casate_cambio() returns trigger
language plpgsql security definer set search_path = '' as $$
declare f boolean := private.casata_forzata();
begin
  new.user_id := old.user_id; new.ambito := old.ambito; new.entrata_il := old.entrata_il;
  if not f then
    new.scelta_il := old.scelta_il; new.assegnata_da := old.assegnata_da; new.assegnata_il := old.assegnata_il;
    new.bloccata_fino := old.bloccata_fino;
  end if;
  if new.constellation_id is distinct from old.constellation_id then
    if not exists (select 1 from public.constellations k where k.id = new.constellation_id and k.ambito = old.ambito) then
      raise exception 'casata di un altro percorso' using errcode = 'P0001', hint = 'dextera_ambito';
    end if;
    if not f then
      perform private.casata_puo_cambiare(old.scelta_il, old.bloccata_fino);
      new.scelta_il := now();
    end if;
    new.precedente := old.constellation_id; new.cambiata_il := now();
  else
    new.precedente := old.precedente; new.cambiata_il := old.cambiata_il;
  end if;
  return new;
end $$;

-- ======================================================================================================================
-- 3. registro, classi, dispositivi
-- ======================================================================================================================
create table if not exists public.dextera_registro (
  id         bigint generated always as identity primary key,
  azione     text not null check (azione ~ '^[a-z_]{1,40}$'),
  chi        uuid references auth.users (id) on delete set null,
  persona    uuid references auth.users (id) on delete set null,
  dettaglio  jsonb not null default '{}'::jsonb check (octet_length(dettaglio::text) <= 4000),
  creato_il  timestamptz not null default now()
);
create index if not exists dextera_registro_il on public.dextera_registro (creato_il);
create index if not exists dextera_registro_chi on public.dextera_registro (chi);
create index if not exists dextera_registro_persona on public.dextera_registro (persona);
alter table public.dextera_registro enable row level security;
revoke all on public.dextera_registro from public, anon, authenticated;
create or replace function private.registra(p_azione text, p_chi uuid, p_persona uuid, p_dettaglio jsonb) returns void
language sql security definer set search_path = '' as $$
  insert into public.dextera_registro (azione, chi, persona, dettaglio) values (p_azione, p_chi, p_persona, coalesce(p_dettaglio, '{}'::jsonb))
$$;
-- notifica dal server, se c'è il file delle notifiche
create or replace function private.avvisa(u uuid, p_tipo text, p_titolo text, p_testo text, p_link jsonb, p_chiave text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.notifica(u, p_tipo, 'gruppi', p_titolo, p_testo, p_link, p_chiave);
exception when undefined_function or undefined_table then null;
end $$;

create table if not exists public.dextera_classi (
  id          uuid primary key default gen_random_uuid(),
  nome        text not null check (char_length(nome) between 1 and 80),
  percorso    text not null default 'base' check (percorso ~ '^[a-z0-9-]{1,40}$'),
  descrizione text check (descrizione is null or char_length(descrizione) <= 300),
  codice      text not null unique check (codice ~ '^[A-HJ-NP-Z2-9]{6}$'),
  archiviata  boolean not null default false,
  creata_da   uuid references auth.users (id) on delete set null,
  creata_il   timestamptz not null default now()
);
create index if not exists dextera_classi_da on public.dextera_classi (creata_da);
create table if not exists public.dextera_classe_docenti (
  classe_id  uuid not null references public.dextera_classi (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  entrato_il timestamptz not null default now(),
  primary key (classe_id, user_id)
);
create index if not exists dextera_classe_docenti_utente on public.dextera_classe_docenti (user_id);
create table if not exists public.dextera_classe_studenti (
  classe_id    uuid not null references public.dextera_classi (id) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade,
  entrato_il   timestamptz not null default now(),
  aggiunto_da  uuid references auth.users (id) on delete set null,   -- null = entrato con il codice
  primary key (classe_id, user_id)
);
create index if not exists dextera_classe_studenti_utente on public.dextera_classe_studenti (user_id);
create index if not exists dextera_classe_studenti_da on public.dextera_classe_studenti (aggiunto_da);
alter table public.dextera_classi enable row level security;
alter table public.dextera_classe_docenti enable row level security;
alter table public.dextera_classe_studenti enable row level security;
revoke all on public.dextera_classi, public.dextera_classe_docenti, public.dextera_classe_studenti from public, anon, authenticated;

create table if not exists public.dextera_dispositivi (
  id          uuid primary key,
  primo       date not null,
  ultimo      date not null,
  giorni      integer not null default 1,
  installata  boolean not null default false,
  account     boolean not null default false,
  piattaforma text not null default 'altro' check (piattaforma in ('ios', 'android', 'desktop', 'altro')),
  versione    text check (versione is null or versione ~ '^[0-9.]{1,20}$')
);
create index if not exists dextera_dispositivi_ultimo on public.dextera_dispositivi (ultimo);
create table if not exists public.dextera_uso (
  giorno      date not null,
  installata  boolean not null,
  account     boolean not null,
  piattaforma text not null check (piattaforma in ('ios', 'android', 'desktop', 'altro')),
  dispositivi integer not null default 0,
  primary key (giorno, installata, account, piattaforma)
);
alter table public.dextera_dispositivi enable row level security;
alter table public.dextera_uso enable row level security;
revoke all on public.dextera_dispositivi, public.dextera_uso from public, anon, authenticated;

-- ======================================================================================================================
-- 4. funzioni per l'app
-- ======================================================================================================================
-- stagione in corso, la prossima decisa e le ultime chiuse (la Flotta le mostra al posto del mese)
create or replace function public.dextera_stagione() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare a record; n record;
begin
  select * into a from private.stagione_al(private.oggi());
  select * into n from private.stagione_al(a.fine + 1);
  return jsonb_build_object('oggi', private.oggi(),
    'attuale', jsonb_build_object('id', a.id, 'nome', a.nome, 'inizio', a.inizio, 'fine', a.fine, 'voto_apre', a.voto_apre,
                                  'voto_chiude', a.voto_chiude, 'creata', a.creata),
    'prossima', jsonb_build_object('id', n.id, 'nome', n.nome, 'inizio', n.inizio, 'fine', n.fine, 'creata', n.creata),
    'recenti', (select coalesce(jsonb_agg(jsonb_build_object('id', s.stagione, 'nome', s.nome, 'inizio', s.inizio, 'fine', s.fine)
                  order by s.stagione desc), '[]'::jsonb) from (select * from public.seasons order by stagione desc limit 12) s));
end $$;

-- conteggio anonimo: l'app manda un numero a caso del dispositivo una volta al giorno (anche senza account)
create or replace function public.dextera_conta(p_id uuid, p_installata boolean, p_account boolean, p_piattaforma text,
  p_versione text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare o date := private.oggi(); u date; pf text := coalesce(p_piattaforma, 'altro'); v text := p_versione;
begin
  if p_id is null then return; end if;
  if pf not in ('ios', 'android', 'desktop', 'altro') then pf := 'altro'; end if;
  if v is not null and v !~ '^[0-9.]{1,20}$' then v := null; end if;
  select ultimo into u from public.dextera_dispositivi where id = p_id;
  if found and u >= o then
    update public.dextera_dispositivi set installata = installata or coalesce(p_installata, false),
      account = coalesce(p_account, false), versione = coalesce(v, versione) where id = p_id;
    return;
  end if;
  insert into public.dextera_dispositivi (id, primo, ultimo, giorni, installata, account, piattaforma, versione)
    values (p_id, o, o, 1, coalesce(p_installata, false), coalesce(p_account, false), pf, v)
    on conflict (id) do update set ultimo = o, giorni = public.dextera_dispositivi.giorni + 1,
      installata = coalesce(p_installata, false), account = coalesce(p_account, false), piattaforma = pf,
      versione = coalesce(v, public.dextera_dispositivi.versione);
  insert into public.dextera_uso (giorno, installata, account, piattaforma, dispositivi)
    values (o, coalesce(p_installata, false), coalesce(p_account, false), pf, 1)
    on conflict (giorno, installata, account, piattaforma) do update set dispositivi = public.dextera_uso.dispositivi + 1;
  if random() < 0.02 then
    delete from public.dextera_dispositivi where ultimo < o - 400;
    delete from public.dextera_uso where giorno < o - 800;
  end if;
end $$;

-- classi: lo studente entra con il codice, vede le sue classi, esce
create or replace function public.dextera_classe_entra(p_codice text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); c public.dextera_classi;
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  select * into c from public.dextera_classi where codice = upper(btrim(coalesce(p_codice, ''))) and not archiviata;
  if not found then raise exception 'codice sbagliato' using errcode = 'P0001', hint = 'dextera_codice'; end if;
  if (select count(*) from public.dextera_classe_studenti where user_id = u) >= 10 then
    raise exception 'troppe classi' using errcode = 'P0001', hint = 'dextera_max_classi';
  end if;
  insert into public.dextera_classe_studenti (classe_id, user_id) values (c.id, u) on conflict do nothing;
  return jsonb_build_object('id', c.id, 'nome', c.nome, 'percorso', c.percorso);
end $$;
create or replace function public.dextera_classi_mie() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid());
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'percorso', c.percorso, 'entrato_il', s.entrato_il,
      'docenti', (select coalesce(jsonb_agg(p.username order by p.username), '[]'::jsonb) from public.dextera_classe_docenti d
                  join public.profiles p on p.id = d.user_id and p.deleted_at is null where d.classe_id = c.id))
      order by c.nome) from public.dextera_classe_studenti s join public.dextera_classi c on c.id = s.classe_id where s.user_id = u), '[]'::jsonb);
end $$;
create or replace function public.dextera_classe_esci(p_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare u uuid := (select auth.uid());
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  delete from public.dextera_classe_studenti where classe_id = p_id and user_id = u;
  return found;
end $$;

-- docenti (e amministratori): le classi che seguono e l'avanzamento degli studenti
create or replace function private.docente_di(u uuid, c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select u is not null and (private.e_admin(u) or exists (select 1 from public.dextera_classe_docenti d where d.classe_id = c and d.user_id = u))
$$;
create or replace function public.dextera_classi_docente() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid());
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'percorso', c.percorso, 'archiviata', c.archiviata,
      'studenti', (select count(*) from public.dextera_classe_studenti s where s.classe_id = c.id)) order by c.archiviata, c.nome)
    from public.dextera_classi c where exists (select 1 from public.dextera_classe_docenti d where d.classe_id = c.id and d.user_id = u)), '[]'::jsonb);
end $$;
-- una classe: studenti con XP, serie, ultima attività e nodi del percorso (accesi e passi fatti, nel percorso della classe e in
-- quelli in comune); la pagina li mette sui satelliti del percorso. I docenti non vedono le email.
create or replace function public.dextera_classe(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); c public.dextera_classi;
begin
  if not private.docente_di(u, p_id) then
    raise exception 'solo i docenti della classe' using errcode = 'P0001', hint = 'dextera_docente';
  end if;
  select * into c from public.dextera_classi where id = p_id;
  if not found then raise exception 'classe inesistente' using errcode = 'P0001', hint = 'dextera_classe'; end if;
  return jsonb_build_object(
    'classe', jsonb_build_object('id', c.id, 'nome', c.nome, 'percorso', c.percorso, 'descrizione', c.descrizione, 'codice', c.codice,
      'archiviata', c.archiviata, 'creata_il', c.creata_il,
      'docenti', (select coalesce(jsonb_agg(jsonb_build_object('id', d.user_id, 'nome', private.nome(d.user_id)) order by private.nome(d.user_id)), '[]'::jsonb)
                  from public.dextera_classe_docenti d where d.classe_id = c.id)),
    'studenti', (select coalesce(jsonb_agg(jsonb_build_object('id', s.user_id, 'nome', p.username, 'entrato_il', s.entrato_il,
        'xp', coalesce(p.xp, 0), 'serie', coalesce(p.streak, 0), 'ultimo_giorno', p.last_day,
        'xp_percorso', (select x.xp from public.dextera_percorsi_xp x where x.user_id = s.user_id and x.percorso = c.percorso),
        'maestria', (select count(*) from public.mastery m where m.user_id = s.user_id and m.level > 0),
        'nodi', (select coalesce(jsonb_agg(jsonb_build_array(g.node_id, g.stato, g.percorso)), '[]'::jsonb) from public.path_progress g
                 where g.user_id = s.user_id and g.percorso in (c.percorso, 'base') and g.stato in ('fatto', 'acceso')))
        order by p.username nulls last), '[]'::jsonb)
      from public.dextera_classe_studenti s left join public.profiles p on p.id = s.user_id
      where s.classe_id = c.id and (p.deleted_at is null)));
end $$;
create or replace function public.dextera_classe_togli(p_id uuid, p_user uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare u uuid := (select auth.uid());
begin
  if not private.docente_di(u, p_id) then
    raise exception 'solo i docenti della classe' using errcode = 'P0001', hint = 'dextera_docente';
  end if;
  delete from public.dextera_classe_studenti where classe_id = p_id and user_id = p_user;
  if found then perform private.registra('classe_togli', u, p_user, jsonb_build_object('classe', p_id)); end if;
  return found;
end $$;

-- ======================================================================================================================
-- 5. funzioni del gestionale (solo amministratori)
-- ======================================================================================================================
-- «Cosa studi?» (dextera_studio, file 20261125090000_dextera_studio.sql): se la tabella manca le funzioni non devono fallire
create or replace function private.studio_percorsi() returns table (user_id uuid, percorso text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if to_regclass('public.dextera_studio') is not null then
    return query execute 'select s.user_id, s.percorso from public.dextera_studio s';
  end if;
end $$;
revoke all on function private.studio_percorsi() from public, anon, authenticated;

-- Cruscotto: numeri chiave. Le date «attivo» sono quelle dell'ultimo giorno di gioco (profiles.last_day).
create or replace function public.dextera_admin_cruscotto() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare o date;
begin
  perform private.solo_admin();
  o := private.oggi();
  return jsonb_build_object('oggi', o,
    'iscritti', (select count(*) from public.profiles where deleted_at is null),
    'con_nome', (select count(*) from public.profiles where deleted_at is null and username is not null),
    'in_cancellazione', (select count(*) from public.profiles where deleted_at is not null),
    'nuovi7', (select count(*) from public.profiles where deleted_at is null and created_at >= now() - interval '7 days'),
    'nuovi30', (select count(*) from public.profiles where deleted_at is null and created_at >= now() - interval '30 days'),
    'attivi_oggi', (select count(*) from public.profiles where deleted_at is null and last_day >= o),
    'attivi7', (select count(*) from public.profiles where deleted_at is null and last_day >= o - 6),
    'attivi30', (select count(*) from public.profiles where deleted_at is null and last_day >= o - 29),
    'percorsi', (select coalesce(jsonb_agg(jsonb_build_object('percorso', k.percorso,
        'scelto', (select count(*) from private.studio_percorsi() s where s.percorso = k.percorso),
        'con_progressi', (select count(distinct g.user_id) from public.path_progress g where g.percorso = k.percorso),
        'xp', (select coalesce(sum(x.xp), 0) from public.dextera_percorsi_xp x where x.percorso = k.percorso)) order by k.percorso <> 'base', k.percorso), '[]'::jsonb)
      from (select percorso from private.studio_percorsi() union select percorso from public.path_progress
            union select percorso from public.dextera_percorsi_xp) k),
    'nodi', (select coalesce(jsonb_agg(jsonb_build_object('percorso', t.percorso, 'id', t.node_id, 'n', t.n)), '[]'::jsonb)
      from (select g.percorso, g.node_id, count(*) as n from public.path_progress g
            where g.stato = 'acceso' and g.node_id not like '%.%' group by g.percorso, g.node_id) t),
    'passi_fatti', (select count(*) from public.path_progress where node_id like '%.%' and stato in ('fatto', 'acceso')),
    'segnalazioni', (select count(*) from public.error_reports where stato = 'aperta')
                  + (select count(*) from public.dextera_moderazione where stato in ('segnalato', 'nascosto')),
    'revisioni', (select count(*) from public.content_reviews where stato = 'proposta'),
    'classi', (select count(*) from public.dextera_classi where not archiviata),
    'giorni', (select coalesce(jsonb_agg(jsonb_build_object('giorno', d.g,
        'nuovi', (select count(*) from public.profiles p where (p.created_at at time zone 'Europe/Rome')::date = d.g),
        'attivi', (select count(distinct a.u) from (
            select r.user_id as u from public.game_results r where (r.played_at at time zone 'Europe/Rome')::date = d.g
            union select f.user_id from public.fleet_days f where f.giorno = d.g and f.xp > 0
            union select g.user_id from public.path_progress g where (g.fatto_il at time zone 'Europe/Rome')::date = d.g) a),
        'dispositivi', (select coalesce(sum(x.dispositivi), 0) from public.dextera_uso x where x.giorno = d.g),
        'senza_account', (select coalesce(sum(x.dispositivi), 0) from public.dextera_uso x where x.giorno = d.g and not x.account),
        'installati', (select coalesce(sum(x.dispositivi), 0) from public.dextera_uso x where x.giorno = d.g and x.installata))
        order by d.g), '[]'::jsonb) from (select generate_series(o - 29, o, interval '1 day')::date as g) d),
    'dispositivi', jsonb_build_object(
        'totale', (select count(*) from public.dextera_dispositivi),
        'installati', (select count(*) from public.dextera_dispositivi where installata),
        'attivi30', (select count(*) from public.dextera_dispositivi where ultimo >= o - 29),
        'installati30', (select count(*) from public.dextera_dispositivi where ultimo >= o - 29 and installata),
        'senza_account30', (select count(*) from public.dextera_dispositivi where ultimo >= o - 29 and not account),
        'oggi', (select count(*) from public.dextera_dispositivi where ultimo >= o),
        'piattaforme', (select coalesce(jsonb_object_agg(t.piattaforma, t.n), '{}'::jsonb) from
                        (select piattaforma, count(*) as n from public.dextera_dispositivi where ultimo >= o - 29 group by piattaforma) t)));
end $$;

-- Elenco degli utenti con filtri. p: {q, percorso, attivita: oggi|7|30|inattivi30|mai, dal, al (iscrizione), casata (id o
-- 'senza:<ambito>'), ruolo: admin|revisore|docente|studente, classe, cancellati, ordine: nome|xp|attivita|iscrizione,
-- limite (fino a 1000), offset}
create or replace function public.dextera_admin_utenti(p jsonb default '{}'::jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare o date; q text := nullif(btrim(coalesce(p->>'q', '')), ''); l text; per text := nullif(p->>'percorso', '');
        att text := nullif(p->>'attivita', ''); dal date; al date; cas text := nullif(p->>'casata', ''); ruo text := nullif(p->>'ruolo', '');
        cla uuid; canc boolean := coalesce((p->>'cancellati')::boolean, false); ord text := coalesce(nullif(p->>'ordine', ''), 'nome');
        lim integer := least(greatest(coalesce((p->>'limite')::integer, 100), 1), 1000); ofs integer := greatest(coalesce((p->>'offset')::integer, 0), 0);
        tot integer; righe jsonb;
begin
  perform private.solo_admin();
  o := private.oggi();
  begin
    dal := nullif(p->>'dal', '')::date; al := nullif(p->>'al', '')::date; cla := nullif(p->>'classe', '')::uuid;
  exception when others then raise exception 'filtro non valido' using errcode = 'P0001', hint = 'dextera_filtro';
  end;
  if char_length(coalesce(q, '')) > 100 then raise exception 'ricerca troppo lunga' using errcode = 'P0001', hint = 'dextera_filtro'; end if;
  l := '%' || replace(replace(replace(lower(coalesce(q, '')), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  with t (id, nome, email, xp, ultimo, iscritto) as (
  select u.id, p2.username, u.email, coalesce(p2.xp, 0), p2.last_day, p2.created_at
    from auth.users u join public.profiles p2 on p2.id = u.id
    where (canc or p2.deleted_at is null)
      and (q is null or lower(coalesce(p2.username, '')) like l or lower(coalesce(u.email, '')) like l or u.id::text = lower(q))
      and (per is null or exists (select 1 from private.studio_percorsi() s where s.user_id = u.id and s.percorso = per)
                       or exists (select 1 from public.path_progress g where g.user_id = u.id and g.percorso = per)
                       or exists (select 1 from public.dextera_percorsi_xp x where x.user_id = u.id and x.percorso = per and x.xp > 0))
      and (att is null or (att = 'oggi' and p2.last_day >= o) or (att = '7' and p2.last_day >= o - 6) or (att = '30' and p2.last_day >= o - 29)
           or (att = 'inattivi30' and (p2.last_day is null or p2.last_day < o - 29)) or (att = 'mai' and p2.last_day is null))
      and (dal is null or (p2.created_at at time zone 'Europe/Rome')::date >= dal)
      and (al is null or (p2.created_at at time zone 'Europe/Rome')::date <= al)
      and (cas is null
           or (cas like 'senza:%' and ((substr(cas, 7) = 'base' and not exists (select 1 from public.constellation_members m where m.user_id = u.id))
                                    or (substr(cas, 7) <> 'base' and not exists (select 1 from public.dextera_casate d where d.user_id = u.id and d.ambito = substr(cas, 7)))))
           or (cas not like 'senza:%' and private.membro_casata(u.id, cas)))
      and (ruo is null or (ruo in ('admin', 'revisore') and exists (select 1 from public.staff_role s where s.user_id = u.id and s.ruolo = ruo))
           or (ruo = 'docente' and exists (select 1 from public.dextera_classe_docenti d where d.user_id = u.id))
           or (ruo = 'studente' and exists (select 1 from public.dextera_classe_studenti d where d.user_id = u.id)))
      and (cla is null or exists (select 1 from public.dextera_classe_studenti d where d.user_id = u.id and d.classe_id = cla))
  )
  select (select count(*) from t), (select coalesce(jsonb_agg(r order by n), '[]'::jsonb) from (
    select row_number() over (order by
        case when ord = 'xp' then -t.xp end, case when ord = 'attivita' then t.ultimo end desc nulls last,
        case when ord = 'iscrizione' then t.iscritto end desc nulls last, lower(t.nome) nulls last, t.email) as n,
      jsonb_build_object('id', t.id, 'nome', t.nome, 'email', t.email, 'xp', t.xp, 'ultimo_giorno', t.ultimo, 'iscritto_il', t.iscritto,
        'serie', p2.streak, 'cancellato_il', p2.deleted_at,
        'percorso', (select s.percorso from private.studio_percorsi() s where s.user_id = t.id),
        'ruolo', (select s.ruolo from public.staff_role s where s.user_id = t.id),
        'casate', (select coalesce(jsonb_object_agg(z.ambito, z.c), '{}'::jsonb) from (
                     select 'base' as ambito, m.constellation_id as c from public.constellation_members m where m.user_id = t.id
                     union all select d.ambito, d.constellation_id from public.dextera_casate d where d.user_id = t.id) z),
        'classi', (select count(*) from public.dextera_classe_studenti d where d.user_id = t.id),
        'accesi', (select count(distinct g.node_id) from public.path_progress g where g.user_id = t.id and g.stato = 'acceso' and g.node_id not like '%.%'),
        'passi', (select count(*) from public.path_progress g where g.user_id = t.id and g.node_id like '%.%' and g.stato in ('fatto', 'acceso'))) as r
    from t join public.profiles p2 on p2.id = t.id
    order by 1 offset ofs limit lim) y) into tot, righe;
  return jsonb_build_object('totale', tot, 'offset', ofs, 'righe', righe);
end $$;

-- Casate: tutte le casate per ambito con i membri e quanti iscritti attivi sono senza casata
create or replace function public.dextera_admin_casate() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare o date;
begin
  perform private.solo_admin();
  o := private.oggi();
  return jsonb_build_object('stagione', private.stagione_json(private.stagione()),
    'ambiti', (select coalesce(jsonb_agg(jsonb_build_object('ambito', a.ambito,
      'casate', (select jsonb_agg(jsonb_build_object('id', k.id, 'nome', k.nome, 'simbolo', k.simbolo, 'colore', k.colore,
                   'membri', (select count(*) from private.membri_casata(k.id)),
                   'punti', (select coalesce(sum(s.punti), 0) from public.season_scores s where s.constellation_id = k.id
                             and s.stagione = private.stagione() and (s.percorso = 'app') = (k.ambito = 'app')),
                   'bloccati', (select count(*) from public.constellation_members m where m.constellation_id = k.id and m.bloccata_fino >= o)
                             + (select count(*) from public.dextera_casate d where d.constellation_id = k.id and d.bloccata_fino >= o))
                 order by k.ordine) from public.constellations k where k.ambito = a.ambito),
      'senza', (select count(*) from public.profiles p where p.deleted_at is null and p.username is not null and
                  case when a.ambito = 'base' then not exists (select 1 from public.constellation_members m where m.user_id = p.id)
                       else not exists (select 1 from public.dextera_casate d where d.user_id = p.id and d.ambito = a.ambito) end))
      order by a.ambito <> 'app', a.ambito <> 'base', a.ambito), '[]'::jsonb)
      from (select distinct ambito from public.constellations) a));
end $$;
create or replace function public.dextera_admin_casata_membri(p_casata text, p_q text default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare k public.constellations; q text := nullif(btrim(coalesce(p_q, '')), ''); l text;
begin
  perform private.solo_admin();
  select * into k from public.constellations where id = p_casata;
  if not found then raise exception 'casata inesistente' using errcode = 'P0001', hint = 'dextera_casata'; end if;
  l := '%' || replace(replace(replace(lower(coalesce(q, '')), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  return coalesce((select jsonb_agg(jsonb_build_object('id', x.user_id, 'nome', p.username, 'email', u.email, 'entrata_il', x.entrata_il,
      'scelta_il', x.scelta_il, 'assegnata_il', x.assegnata_il, 'assegnata_da', private.nome(x.assegnata_da), 'bloccata_fino', x.bloccata_fino,
      'ultimo_giorno', p.last_day) order by p.username nulls last)
    from (select m.user_id, m.entrata_il, m.scelta_il, m.assegnata_il, m.assegnata_da, m.bloccata_fino
            from public.constellation_members m where k.ambito = 'base' and m.constellation_id = k.id
          union all select d.user_id, d.entrata_il, d.scelta_il, d.assegnata_il, d.assegnata_da, d.bloccata_fino
            from public.dextera_casate d where k.ambito <> 'base' and d.ambito = k.ambito and d.constellation_id = k.id) x
    join public.profiles p on p.id = x.user_id and p.deleted_at is null join auth.users u on u.id = x.user_id
    where q is null or lower(coalesce(p.username, '')) like l or lower(coalesce(u.email, '')) like l), '[]'::jsonb);
end $$;
-- assegna a una casata (p_casata) o a caso bilanciato (p_casata null): le persone di p_ids, oppure (p_senza) tutti gli iscritti
-- con un nome che in quell'ambito non hanno ancora una casata. p_blocca: niente cambio fino alla fine della stagione.
create or replace function public.dextera_admin_casata_assegna(p_ids uuid[], p_ambito text, p_casata text default null,
  p_blocca boolean default false, p_senza boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_admin(); ids uuid[]; u uuid; k text; prima text; fine date; n integer := 0; uguali integer := 0;
        kn record; quote jsonb := '{}'::jsonb;
begin
  if p_ambito is null or not exists (select 1 from public.constellations where ambito = p_ambito) then
    raise exception 'ambito senza casate' using errcode = 'P0001', hint = 'dextera_senza_casate';
  end if;
  if p_casata is not null and not exists (select 1 from public.constellations where id = p_casata and ambito = p_ambito) then
    raise exception 'casata di un altro ambito' using errcode = 'P0001', hint = 'dextera_ambito';
  end if;
  if coalesce(p_senza, false) then
    select array_agg(p.id) into ids from public.profiles p where p.deleted_at is null and p.username is not null and
      case when p_ambito = 'base' then not exists (select 1 from public.constellation_members m where m.user_id = p.id)
           else not exists (select 1 from public.dextera_casate d where d.user_id = p.id and d.ambito = p_ambito) end;
  else
    select array_agg(distinct x) into ids from unnest(coalesce(p_ids, '{}')) x
      where exists (select 1 from public.profiles p where p.id = x and p.deleted_at is null);
  end if;
  if coalesce(cardinality(ids), 0) = 0 then return jsonb_build_object('n', 0, 'uguali', 0); end if;
  if cardinality(ids) > 5000 then raise exception 'troppe persone' using errcode = 'P0001', hint = 'dextera_troppe'; end if;
  fine := (select x.fine from private.stagione_al(private.oggi()) x);
  -- membri attuali di ogni casata dell'ambito (per il bilanciamento)
  for kn in select c.id, (select count(*) from private.membri_casata(c.id)) as m from public.constellations c where c.ambito = p_ambito loop
    quote := quote || jsonb_build_object(kn.id, kn.m);
  end loop;
  perform set_config('dextera.casata_admin', 'on', true);
  for u in select x from unnest(ids) x order by random() loop
    prima := case when p_ambito = 'base' then (select m.constellation_id from public.constellation_members m where m.user_id = u)
                  else (select d.constellation_id from public.dextera_casate d where d.user_id = u and d.ambito = p_ambito) end;
    if prima is not null then quote := jsonb_set(quote, array[prima], to_jsonb((quote->>prima)::integer - 1)); end if;
    k := p_casata;
    if k is null then
      select c.id into k from public.constellations c where c.ambito = p_ambito
        order by (quote->>c.id)::integer, random() limit 1;
    end if;
    quote := jsonb_set(quote, array[k], to_jsonb((quote->>k)::integer + 1));
    if p_ambito = 'base' then
      insert into public.constellation_members (user_id, constellation_id, assegnata_da, assegnata_il, bloccata_fino)
        values (u, k, a, now(), case when p_blocca then fine end)
        on conflict (user_id) do update set constellation_id = excluded.constellation_id, assegnata_da = excluded.assegnata_da,
          assegnata_il = excluded.assegnata_il, bloccata_fino = excluded.bloccata_fino;
    else
      insert into public.dextera_casate (user_id, ambito, constellation_id, assegnata_da, assegnata_il, bloccata_fino)
        values (u, p_ambito, k, a, now(), case when p_blocca then fine end)
        on conflict (user_id, ambito) do update set constellation_id = excluded.constellation_id, assegnata_da = excluded.assegnata_da,
          assegnata_il = excluded.assegnata_il, bloccata_fino = excluded.bloccata_fino;
    end if;
    if prima is distinct from k then
      n := n + 1;
      perform private.avvisa(u, 'casata', 'Nuova casata: ' || (select c.nome from public.constellations c where c.id = k),
        'L''amministratore ti ha messo nella casata ' || (select c.simbolo || ' ' || c.nome from public.constellations c where c.id = k) || '.'
        || case when p_blocca then ' Fino al ' || to_char(fine, 'DD/MM/YYYY') || ' non si può cambiare.' else '' end,
        jsonb_build_object('tab', 'soc', 'fleet', 'casate'), 'cas:' || p_ambito || ':' || k || ':' || to_char(now(), 'YYYYMMDDHH24MISSMS'));
    else
      uguali := uguali + 1;
    end if;
  end loop;
  perform set_config('dextera.casata_admin', '', true);
  perform private.registra('casate', a, case when cardinality(ids) = 1 then ids[1] end, jsonb_build_object('ambito', p_ambito,
    'casata', coalesce(p_casata, 'caso'), 'persone', cardinality(ids), 'cambiate', n, 'blocca', coalesce(p_blocca, false), 'senza', coalesce(p_senza, false)));
  return jsonb_build_object('n', n, 'uguali', uguali, 'persone', cardinality(ids));
end $$;
-- toglie il blocco del cambio
create or replace function public.dextera_admin_casata_sblocca(p_id uuid, p_ambito text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_admin(); n integer;
begin
  perform set_config('dextera.casata_admin', 'on', true);
  if p_ambito = 'base' then
    update public.constellation_members set bloccata_fino = null where user_id = p_id and bloccata_fino is not null;
  else
    update public.dextera_casate set bloccata_fino = null where user_id = p_id and ambito = p_ambito and bloccata_fino is not null;
  end if;
  get diagnostics n = row_count;
  perform set_config('dextera.casata_admin', '', true);
  if n > 0 then perform private.registra('casata_sblocca', a, p_id, jsonb_build_object('ambito', p_ambito)); end if;
  return n > 0;
end $$;

-- Stagioni: elenco (decise, in corso, chiuse)
create or replace function public.dextera_admin_stagioni() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare a record; n record;
begin
  perform private.solo_admin();
  select * into a from private.stagione_al(private.oggi());
  select * into n from private.stagione_al(a.fine + 1);
  return jsonb_build_object('oggi', private.oggi(),
    'attuale', jsonb_build_object('id', a.id, 'nome', a.nome, 'inizio', a.inizio, 'fine', a.fine, 'voto_apre', a.voto_apre,
                                  'voto_chiude', a.voto_chiude, 'creata', a.creata),
    'prossima', jsonb_build_object('id', n.id, 'nome', n.nome, 'inizio', n.inizio, 'fine', n.fine, 'creata', n.creata),
    'decise', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'nome', s.nome, 'inizio', s.inizio, 'fine', s.fine,
                 'voto_apre', s.voto_apre, 'voto_chiude', s.voto_chiude, 'chiusa', exists (select 1 from public.seasons x where x.stagione = s.id),
                 'creata_da', private.nome(s.creata_da)) order by s.inizio desc), '[]'::jsonb) from public.dextera_stagioni s),
    'chiuse', (select coalesce(jsonb_agg(jsonb_build_object('id', s.stagione, 'nome', s.nome, 'inizio', s.inizio, 'fine', s.fine,
                 'vincitore', s.vincitore, 'percorsi', s.percorsi) order by s.stagione desc), '[]'::jsonb)
               from (select * from public.seasons order by stagione desc limit 24) s),
    'da_chiudere', (select count(distinct x.stagione) from public.season_scores x
                    where not exists (select 1 from public.seasons y where y.stagione = x.stagione)
                      and (select i.fine from private.stagione_info(x.stagione) i) < private.oggi()));
end $$;
-- crea (p_id null) o cambia una stagione. Regole: una stagione nuova comincia da oggi in poi; di una stagione già cominciata si
-- cambiano solo il nome, la fine (non prima di oggi) e le date del voto; una stagione finita cambia solo il nome. Niente
-- sovrapposizioni, al massimo 400 giorni.
create or replace function public.dextera_admin_stagione_salva(p_id text, p_nome text, p_inizio date, p_fine date,
  p_voto_apre date default null, p_voto_chiude date default null) returns text
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_admin(); o date := private.oggi(); r public.dextera_stagioni; nid text; nm text := nullif(btrim(coalesce(p_nome, '')), '');
        ini date := p_inizio; fin date := p_fine;
begin
  if char_length(coalesce(nm, '')) > 60 then raise exception 'nome troppo lungo' using errcode = 'P0001', hint = 'dextera_stagione_nome'; end if;
  if p_id is not null then
    select * into r from public.dextera_stagioni where id = p_id;
    if not found then raise exception 'stagione inesistente' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
    if r.fine < o then
      update public.dextera_stagioni set nome = nm, aggiornata_il = now() where id = p_id;
      update public.seasons set nome = nm where stagione = p_id;
      perform private.registra('stagione', a, null, jsonb_build_object('id', p_id, 'nome', nm));
      return p_id;
    end if;
    if r.inizio <= o then ini := r.inizio; end if;
  end if;
  if ini is null or fin is null then raise exception 'date mancanti' using errcode = 'P0001', hint = 'dextera_stagione_date'; end if;
  if (p_id is null or r.inizio > o) and ini < o then
    raise exception 'una stagione nuova comincia da oggi in poi' using errcode = 'P0001', hint = 'dextera_stagione_passato';
  end if;
  if fin < o or fin < ini or fin - ini > 400 then
    raise exception 'fine non valida' using errcode = 'P0001', hint = 'dextera_stagione_fine';
  end if;
  if (p_voto_apre is null) <> (p_voto_chiude is null) or (p_voto_apre is not null and
     (p_voto_apre < ini or p_voto_chiude < p_voto_apre or p_voto_chiude > fin)) then
    raise exception 'date del voto non valide' using errcode = 'P0001', hint = 'dextera_stagione_voto';
  end if;
  if exists (select 1 from public.dextera_stagioni s where s.id is distinct from p_id and s.inizio <= fin and s.fine >= ini) then
    raise exception 'si sovrappone a un''altra stagione' using errcode = 'P0001', hint = 'dextera_stagione_sovrapposta';
  end if;
  nid := private.stagione_id(ini);
  if exists (select 1 from public.seasons x where x.stagione = nid) then
    raise exception 'esiste già una stagione chiusa con questo inizio' using errcode = 'P0001', hint = 'dextera_stagione_sovrapposta';
  end if;
  if p_id is null then
    insert into public.dextera_stagioni (id, nome, inizio, fine, voto_apre, voto_chiude, creata_da)
      values (nid, nm, ini, fin, p_voto_apre, p_voto_chiude, a);
  elsif nid = p_id then
    update public.dextera_stagioni set nome = nm, inizio = ini, fine = fin, voto_apre = p_voto_apre, voto_chiude = p_voto_chiude,
      aggiornata_il = now() where id = p_id;
  else
    delete from public.dextera_stagioni where id = p_id;
    insert into public.dextera_stagioni (id, nome, inizio, fine, voto_apre, voto_chiude, creata_da)
      values (nid, nm, ini, fin, p_voto_apre, p_voto_chiude, a);
  end if;
  -- le date scelte valgono anche per il voto di questa stagione se era già stato spostato a mano
  update public.dextera_voto_finestre set apre = coalesce(p_voto_apre, ini), chiude = coalesce(p_voto_chiude, least(ini + 6, fin))
    where stagione = nid and chiusa_il is null;
  perform private.riconta_stagioni();
  perform private.registra('stagione', a, null, jsonb_build_object('id', nid, 'nome', nm, 'inizio', ini, 'fine', fin,
    'voto_apre', p_voto_apre, 'voto_chiude', p_voto_chiude, 'nuova', p_id is null));
  return nid;
end $$;
-- toglie una stagione che non è ancora cominciata
create or replace function public.dextera_admin_stagione_elimina(p_id text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_admin(); r public.dextera_stagioni;
begin
  select * into r from public.dextera_stagioni where id = p_id;
  if not found then raise exception 'stagione inesistente' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  if r.inizio <= private.oggi() then
    raise exception 'stagione già cominciata' using errcode = 'P0001', hint = 'dextera_stagione_cominciata';
  end if;
  delete from public.dextera_stagioni where id = p_id;
  perform private.riconta_stagioni();
  perform private.registra('stagione_elimina', a, null, jsonb_build_object('id', p_id, 'nome', r.nome, 'inizio', r.inizio, 'fine', r.fine));
  return true;
end $$;
-- chiude subito le stagioni finite (senza aspettare la notte)
create or replace function public.dextera_admin_stagioni_chiudi() returns integer
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_admin(); prima integer; dopo integer;
begin
  select count(*) into prima from public.seasons;
  perform admin.chiudi_stagione();
  select count(*) into dopo from public.seasons;
  if dopo > prima then perform private.registra('stagioni_chiudi', a, null, jsonb_build_object('chiuse', dopo - prima)); end if;
  return dopo - prima;
end $$;

-- Classi (amministratori)
create or replace function private.codice_classe() returns text
language plpgsql volatile set search_path = '' as $$
declare alfa text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; c text;
begin
  loop
    select string_agg(substr(alfa, 1 + floor(random() * 32)::int, 1), '') into c from generate_series(1, 6);
    exit when not exists (select 1 from public.dextera_classi where codice = c);
  end loop;
  return c;
end $$;
create or replace function public.dextera_admin_classi() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.solo_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'percorso', c.percorso, 'descrizione', c.descrizione,
      'codice', c.codice, 'archiviata', c.archiviata, 'creata_il', c.creata_il,
      'docenti', (select coalesce(jsonb_agg(jsonb_build_object('id', d.user_id, 'nome', private.nome(d.user_id))), '[]'::jsonb)
                  from public.dextera_classe_docenti d where d.classe_id = c.id),
      'studenti', (select count(*) from public.dextera_classe_studenti s where s.classe_id = c.id)) order by c.archiviata, c.nome)
    from public.dextera_classi c), '[]'::jsonb);
end $$;
create or replace function public.dextera_admin_classe_salva(p_id uuid, p_nome text, p_percorso text, p_descrizione text default null,
  p_archiviata boolean default false) returns uuid
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_admin(); nm text := btrim(coalesce(p_nome, '')); ds text := nullif(btrim(coalesce(p_descrizione, '')), ''); v uuid;
begin
  if char_length(nm) not between 1 and 80 or char_length(coalesce(ds, '')) > 300 then
    raise exception 'nome da 1 a 80 caratteri, descrizione fino a 300' using errcode = 'P0001', hint = 'dextera_classe_nome';
  end if;
  if coalesce(p_percorso, '') !~ '^[a-z0-9-]{1,40}$' then raise exception 'percorso non valido' using errcode = 'P0001', hint = 'dextera_filtro'; end if;
  if p_id is null then
    insert into public.dextera_classi (nome, percorso, descrizione, codice, creata_da) values (nm, p_percorso, ds, private.codice_classe(), a)
      returning id into v;
  else
    update public.dextera_classi set nome = nm, percorso = p_percorso, descrizione = ds, archiviata = coalesce(p_archiviata, false)
      where id = p_id returning id into v;
    if v is null then raise exception 'classe inesistente' using errcode = 'P0001', hint = 'dextera_classe'; end if;
  end if;
  perform private.registra('classe', a, null, jsonb_build_object('classe', v, 'nome', nm, 'percorso', p_percorso, 'nuova', p_id is null,
    'archiviata', coalesce(p_archiviata, false)));
  return v;
end $$;
create or replace function public.dextera_admin_classe_codice(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_admin(); c text := private.codice_classe();
begin
  update public.dextera_classi set codice = c where id = p_id;
  if not found then raise exception 'classe inesistente' using errcode = 'P0001', hint = 'dextera_classe'; end if;
  perform private.registra('classe_codice', a, null, jsonb_build_object('classe', p_id));
  return c;
end $$;
create or replace function public.dextera_admin_classe_elimina(p_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_admin(); nm text;
begin
  delete from public.dextera_classi where id = p_id returning nome into nm;
  if nm is null then raise exception 'classe inesistente' using errcode = 'P0001', hint = 'dextera_classe'; end if;
  perform private.registra('classe_elimina', a, null, jsonb_build_object('classe', p_id, 'nome', nm));
  return true;
end $$;
-- aggiunge o toglie docenti o studenti
create or replace function public.dextera_admin_classe_persone(p_id uuid, p_ruolo text, p_ids uuid[], p_togli boolean default false) returns integer
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_admin(); c public.dextera_classi; n integer := 0; u uuid;
begin
  select * into c from public.dextera_classi where id = p_id;
  if not found then raise exception 'classe inesistente' using errcode = 'P0001', hint = 'dextera_classe'; end if;
  if p_ruolo not in ('docente', 'studente') then raise exception 'ruolo non valido' using errcode = 'P0001', hint = 'dextera_ruolo'; end if;
  if coalesce(cardinality(p_ids), 0) > 2000 then raise exception 'troppe persone' using errcode = 'P0001', hint = 'dextera_troppe'; end if;
  for u in select distinct x from unnest(coalesce(p_ids, '{}')) x
           where exists (select 1 from public.profiles p where p.id = x and p.deleted_at is null) loop
    if p_togli then
      if p_ruolo = 'docente' then delete from public.dextera_classe_docenti where classe_id = p_id and user_id = u;
      else delete from public.dextera_classe_studenti where classe_id = p_id and user_id = u; end if;
      if found then n := n + 1; end if;
    else
      if p_ruolo = 'docente' then
        insert into public.dextera_classe_docenti (classe_id, user_id) values (p_id, u) on conflict do nothing;
      else
        insert into public.dextera_classe_studenti (classe_id, user_id, aggiunto_da) values (p_id, u, a) on conflict do nothing;
      end if;
      if found then
        n := n + 1;
        perform private.avvisa(u, 'classe', case when p_ruolo = 'docente' then 'Sei docente della classe ' else 'Sei nella classe ' end || c.nome,
          case when p_ruolo = 'docente' then 'Vedi l''avanzamento degli studenti nel gestionale (admin/).'
               else 'I docenti della classe vedono il tuo nome e i tuoi progressi nel percorso. Puoi uscire dalle impostazioni.' end,
          case when p_ruolo = 'docente' then null else jsonb_build_object('tab', 'set') end, 'classe:' || p_id || ':' || p_ruolo);
      end if;
    end if;
  end loop;
  if n > 0 then perform private.registra(case when p_togli then 'classe_togli' else 'classe_aggiungi' end, a,
    case when cardinality(p_ids) = 1 then p_ids[1] end, jsonb_build_object('classe', p_id, 'nome', c.nome, 'ruolo', p_ruolo, 'persone', n)); end if;
  return n;
end $$;

-- Registro delle attività: azioni nuove (dextera_registro) più quelle che il gestionale scriveva già in altre tabelle
create or replace function public.dextera_admin_registro(p_tipo text default null, p_prima timestamptz default null, p_limite integer default 200)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare lim integer := least(greatest(coalesce(p_limite, 200), 1), 500); t text := nullif(p_tipo, ''); pr timestamptz := coalesce(p_prima, now() + interval '1 day');
begin
  perform private.solo_admin();
  return coalesce((select jsonb_agg(x order by (x->>'il')::timestamptz desc) from (
    select y.x from (
      select jsonb_build_object('tipo', case when r.azione like 'casat%' then 'casate' when r.azione like 'stagion%' then 'stagioni'
               when r.azione like 'classe%' then 'classi' else r.azione end, 'azione', r.azione, 'il', r.creato_il, 'chi', private.chi(r.chi),
               'persona', case when r.persona is null then null else private.chi(r.persona) end, 'persona_id', r.persona, 'dettaglio', r.dettaglio) as x,
             r.creato_il as il from public.dextera_registro r where r.creato_il < pr
      union all
      select jsonb_build_object('tipo', 'azzeramenti', 'azione', 'azzera', 'il', z.creato_il, 'chi', private.chi(z.fatto_da),
               'persona', private.chi(z.user_id), 'persona_id', z.user_id, 'dettaglio', jsonb_build_object('ambito', z.ambito)), z.creato_il
        from public.dextera_azzeramenti z where z.creato_il < pr
      union all
      select jsonb_build_object('tipo', 'accesso', 'azione', g.azione, 'il', g.creato_il, 'chi', private.chi(g.fatto_da),
               'persona', private.chi(g.user_id), 'persona_id', g.user_id, 'dettaglio', jsonb_build_object('esito', g.esito)), g.creato_il
        from public.dextera_admin_azioni g where g.creato_il < pr
      union all
      select jsonb_build_object('tipo', 'regole', 'azione', 'pubblica', 'il', v.pubblicata_il, 'chi', private.chi(v.pubblicata_da),
               'dettaglio', jsonb_build_object('versione', v.versione, 'nota', v.nota, 'da_versione', v.da_versione)), v.pubblicata_il
        from public.dextera_regole v where v.pubblicata_il < pr
      union all
      select jsonb_build_object('tipo', 'struttura', 'azione', 'pubblica', 'il', v.creato_il, 'chi', private.chi(v.creato_da),
               'dettaglio', jsonb_build_object('versione', v.numero, 'nota', v.nota, 'da_versione', v.da_numero)), v.creato_il
        from public.releases v where v.creato_il < pr
      union all
      select jsonb_build_object('tipo', 'messaggi', 'azione', 'messaggio', 'il', v.inviato_il, 'chi', private.chi(v.inviato_da),
               'persona', case when v.destinatario is null then null else private.chi(v.destinatario) end, 'persona_id', v.destinatario,
               'dettaglio', jsonb_build_object('titolo', v.titolo, 'persone', v.persone)), v.inviato_il
        from public.dextera_avvisi v where v.inviato_il < pr
      union all
      select jsonb_build_object('tipo', 'revisioni', 'azione', c.stato, 'il', c.deciso_il, 'chi', private.chi(c.deciso_da),
               'persona', c.docente_nome, 'dettaglio', jsonb_build_object('dato', c.dato, 'esito', c.esito)), c.deciso_il
        from public.content_reviews c where c.deciso_da is not null and c.deciso_il < pr and c.stato in ('accettata', 'respinta', 'annullata')
      union all
      select jsonb_build_object('tipo', 'segnalazioni', 'azione', m.stato, 'il', m.deciso_il, 'chi', private.chi(m.deciso_da),
               'persona', private.chi(m.autore), 'persona_id', m.autore, 'dettaglio', jsonb_build_object('contenuto', m.tipo)), m.deciso_il
        from public.dextera_moderazione m where m.deciso_da is not null and m.deciso_il < pr
      union all
      select jsonb_build_object('tipo', 'ruoli', 'azione', s.ruolo, 'il', s.aggiunto_il, 'chi', private.chi(s.aggiunto_da),
               'persona', private.chi(s.user_id), 'persona_id', s.user_id, 'dettaglio', jsonb_build_object('area', s.area)), s.aggiunto_il
        from public.staff_role s where s.aggiunto_il < pr
    ) y where t is null or y.x->>'tipo' = t
    order by y.il desc limit lim) z(x)), '[]'::jsonb);
end $$;

-- ======================================================================================================================
-- 6. trigger, ricalcolo, permessi
-- ======================================================================================================================
-- i trigger delle casate esistono già (file delle casate e della Flotta): usano le funzioni riscritte qui sopra
select private.riconta_stagioni();

revoke all on function private.stagione_id(date), private.stagione_al(date), private.stagione_info(text), private.stagione(),
  private.stagione_json(text), private.finestra(text), private.flotta_stagione(text, date, text), private.riconta_stagioni(),
  private.chiudi_una(text), private.casata_forzata(), private.casata_puo_cambiare(timestamptz, date), private.casata_ingresso(),
  private.casata_cambio(), private.casate_ingresso(), private.casate_cambio(), private.registra(text, uuid, uuid, jsonb),
  private.avvisa(uuid, text, text, text, jsonb, text), private.docente_di(uuid, uuid), private.codice_classe()
  from public, anon, authenticated;
revoke all on function admin.chiudi_stagione(text) from public, anon, authenticated;

revoke all on function public.dextera_stagione(), public.dextera_conta(uuid, boolean, boolean, text, text),
  public.dextera_classe_entra(text), public.dextera_classi_mie(), public.dextera_classe_esci(uuid), public.dextera_classi_docente(),
  public.dextera_classe(uuid), public.dextera_classe_togli(uuid, uuid), public.dextera_admin_cruscotto(), public.dextera_admin_utenti(jsonb),
  public.dextera_admin_casate(), public.dextera_admin_casata_membri(text, text), public.dextera_admin_casata_assegna(uuid[], text, text, boolean, boolean),
  public.dextera_admin_casata_sblocca(uuid, text), public.dextera_admin_stagioni(), public.dextera_admin_stagione_salva(text, text, date, date, date, date),
  public.dextera_admin_stagione_elimina(text), public.dextera_admin_stagioni_chiudi(), public.dextera_admin_classi(),
  public.dextera_admin_classe_salva(uuid, text, text, text, boolean), public.dextera_admin_classe_codice(uuid), public.dextera_admin_classe_elimina(uuid),
  public.dextera_admin_classe_persone(uuid, text, uuid[], boolean), public.dextera_admin_registro(text, timestamptz, integer)
  from public, anon, authenticated;
grant execute on function public.dextera_conta(uuid, boolean, boolean, text, text) to anon, authenticated;
grant execute on function public.dextera_stagione(), public.dextera_classe_entra(text), public.dextera_classi_mie(), public.dextera_classe_esci(uuid),
  public.dextera_classi_docente(), public.dextera_classe(uuid), public.dextera_classe_togli(uuid, uuid), public.dextera_admin_cruscotto(),
  public.dextera_admin_utenti(jsonb), public.dextera_admin_casate(), public.dextera_admin_casata_membri(text, text),
  public.dextera_admin_casata_assegna(uuid[], text, text, boolean, boolean), public.dextera_admin_casata_sblocca(uuid, text),
  public.dextera_admin_stagioni(), public.dextera_admin_stagione_salva(text, text, date, date, date, date), public.dextera_admin_stagione_elimina(text),
  public.dextera_admin_stagioni_chiudi(), public.dextera_admin_classi(), public.dextera_admin_classe_salva(uuid, text, text, text, boolean),
  public.dextera_admin_classe_codice(uuid), public.dextera_admin_classe_elimina(uuid), public.dextera_admin_classe_persone(uuid, text, uuid[], boolean),
  public.dextera_admin_registro(text, timestamptz, integer) to authenticated;

commit;
