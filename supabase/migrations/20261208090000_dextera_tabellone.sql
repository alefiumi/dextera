-- Dextera: tabellone dei gruppi e migliori della settimana e del mese (sezione 6 della specifica, «Pagina del gruppo» e «Tabellone").
-- Decisioni dell'autore (01/12/2026): tabellone completo in casate ed equipaggi, visibile solo ai membri; punti divisi per tipo
-- (lezioni, Palestra, badge: da questa versione Palestra e badge danno punti alla casata); migliore della settimana e del mese sia per
-- punti portati sia per XP totali; cronologia delle singole azioni tenuta 7 giorni.
--   fleet_days       colonne tipi {lezioni, palestra, badge} (punti prima del tetto) e xp_tutto (tutta l'esperienza del giorno);
--                    vince il valore più alto, come per xp e punti.
--   dextera_azioni   cronologia: una riga per lezione, partita o badge (quando, percorso, modo, xp, punti per tipo); la scrive solo la
--                    persona, la legge solo lei; i membri del gruppo la vedono con dextera_tabellone(). Si tiene 7 giorni.
--   dextera_tabellone(casata, equipaggio, breve)  membri, migliori, riepilogo per giorno (7 giorni) e cronologia del gruppo.
-- Si applica DOPO aver pubblicato l'app 0.103.0 (le app di prima non usano niente di questo file). Si può rieseguire.

begin;

-- ---------- 1. punti per tipo ----------
create or replace function private.tipi_ok(j jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select j is not null and jsonb_typeof(j) = 'object' and not exists (
    select 1 from jsonb_each(j) e
     where e.key not in ('lezioni', 'palestra', 'badge') or jsonb_typeof(e.value) <> 'number'
        or (e.value)::numeric < 0 or (e.value)::numeric > 20000)
$$;
-- per ogni tipo il valore più alto tra i due (una copia vecchia del telefono non abbassa i punti)
create or replace function private.tipi_max(a jsonb, b jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) from (
    select k, max(v) as v from (
      select e.key as k, (e.value)::numeric as v from jsonb_each(coalesce(a, '{}'::jsonb)) e
      union all
      select e.key, (e.value)::numeric from jsonb_each(coalesce(b, '{}'::jsonb)) e) x
    group by k) y
$$;

alter table public.fleet_days add column if not exists tipi jsonb not null default '{}'::jsonb;
alter table public.fleet_days add column if not exists xp_tutto integer not null default 0;
alter table public.fleet_days drop constraint if exists fleet_days_tipi_dx;
alter table public.fleet_days add constraint fleet_days_tipi_dx check (private.tipi_ok(tipi));
alter table public.fleet_days drop constraint if exists fleet_days_xp_tutto_dx;
alter table public.fleet_days add constraint fleet_days_xp_tutto_dx check (xp_tutto between 0 and 100000);
grant insert (tipi, xp_tutto) on public.fleet_days to authenticated;
grant update (tipi, xp_tutto) on public.fleet_days to authenticated;

-- come nel file delle casate, più tipi e xp_tutto (vince il più alto)
create or replace function private.flotta_giorno() returns trigger
language plpgsql security definer set search_path = '' as $$
declare m public.constellation_members%rowtype; o date := private.oggi();
begin
  if tg_op = 'UPDATE' then
    new.user_id := old.user_id; new.giorno := old.giorno; new.percorso := old.percorso;
    new.constellation_id := old.constellation_id; new.macro_id := old.macro_id;
    new.xp := greatest(new.xp, old.xp); new.punti := greatest(new.punti, old.punti);
    new.tipi := private.tipi_max(old.tipi, new.tipi); new.xp_tutto := greatest(new.xp_tutto, old.xp_tutto);
  else
    if new.giorno > o + 1 or new.giorno < o - 35 then
      raise exception 'giorno fuori dal periodo accettato' using errcode = 'P0001', hint = 'dextera_giorno';
    end if;
    select * into m from public.constellation_members where user_id = new.user_id;
    if not found then raise exception 'senza casata' using errcode = 'P0001', hint = 'dextera_casata'; end if;
    if new.percorso = 'base' then
      new.constellation_id := case when m.cambiata_il is not null and m.precedente is not null
                                     and new.giorno < (m.cambiata_il at time zone 'Europe/Rome')::date
                                   then m.precedente else m.constellation_id end;
    else
      new.constellation_id := private.casata_del_giorno(new.user_id, new.percorso, new.giorno);
    end if;
    new.macro_id := private.casata_del_giorno(new.user_id, 'app', new.giorno);
  end if;
  new.aggiornato_il := now();
  return new;
end $$;

-- ---------- 2. cronologia delle azioni ----------
create table if not exists public.dextera_azioni (
  id        uuid primary key,
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  quando    timestamptz not null,
  percorso  text not null default 'base' check (percorso ~ '^[a-z0-9-]{1,40}$'),
  modo      text not null check (modo ~ '^[a-z0-9:-]{1,40}$'),
  cosa      text check (cosa is null or cosa ~ '^[a-z0-9._:-]{1,80}$'),
  xp        integer not null default 0 check (xp between 0 and 5000),
  punti     jsonb not null default '{}'::jsonb check (private.tipi_ok(punti)),
  creato_il timestamptz not null default now()
);
create index if not exists dextera_azioni_utente on public.dextera_azioni (user_id, quando);
create index if not exists dextera_azioni_quando on public.dextera_azioni (quando);
alter table public.dextera_azioni enable row level security;
revoke all on public.dextera_azioni from public, anon, authenticated;
grant select on public.dextera_azioni to authenticated;
grant insert (id, user_id, quando, percorso, modo, cosa, xp, punti) on public.dextera_azioni to authenticated;
drop policy if exists "azioni: si leggono le proprie" on public.dextera_azioni;
drop policy if exists "azioni: si aggiungono le proprie" on public.dextera_azioni;
create policy "azioni: si leggono le proprie" on public.dextera_azioni
  for select to authenticated using (user_id = (select auth.uid()));
create policy "azioni: si aggiungono le proprie" on public.dextera_azioni
  for insert to authenticated with check (user_id = (select auth.uid()));

-- solo gli ultimi 7 giorni, al massimo 400 azioni in 24 ore; alla prima azione di ognuno si tolgono le sue più vecchie
create or replace function private.azione_nuova() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.quando > now() + interval '1 hour' or new.quando < now() - interval '7 days' then
    raise exception 'azione fuori dal periodo accettato' using errcode = 'P0001', hint = 'dextera_azione_data';
  end if;
  if (select count(*) from public.dextera_azioni a where a.user_id = new.user_id and a.quando > now() - interval '1 day') >= 400 then
    raise exception 'troppe azioni in un giorno' using errcode = 'P0001', hint = 'dextera_azioni_troppe';
  end if;
  delete from public.dextera_azioni a where a.user_id = new.user_id and a.quando < now() - interval '7 days';
  new.creato_il := now();
  return new;
end $$;
drop trigger if exists azione_nuova on public.dextera_azioni;
create trigger azione_nuova before insert on public.dextera_azioni for each row execute function private.azione_nuova();

-- ---------- 3. tabellone ----------
-- p_casata (una casata di cui si è membri) oppure p_crew (un equipaggio di cui si è membri); p_breve = solo membri e migliori.
-- Casata grande (ambito 'app'): i punti portati a lei (fleet_days.macro_id) e le azioni di tutti i percorsi;
-- casata di un percorso: i punti portati a lei (constellation_id) e le azioni di quel percorso;
-- equipaggio: i punti e le azioni del suo percorso. Si vedono solo i membri di oggi con un account attivo.
create or replace function public.dextera_tabellone(p_casata text default null, p_crew uuid default null, p_breve boolean default false)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); amb text; per text; ids uuid[];
  o date := private.oggi(); l date := private.lunedi(); m date := date_trunc('month', private.oggi())::date; d0 date := private.oggi() - 6;
  best jsonb; gg jsonb := '[]'::jsonb; az jsonb := '[]'::jsonb; chi uuid[] := '{}';
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  if p_crew is not null then
    select c.percorso, c.membri_ids into per, ids from public.crews c where c.id = p_crew;
    if not found or not (u = any (ids)) then
      raise exception 'non sei in questo equipaggio' using errcode = 'P0001', hint = 'dextera_non_membro';
    end if;
  elsif p_casata is not null then
    select c.ambito into amb from public.constellations c where c.id = p_casata;
    if not found or not private.membro_casata(u, p_casata) then
      raise exception 'non sei in questa casata' using errcode = 'P0001', hint = 'dextera_non_membro';
    end if;
    ids := array(select private.membri_casata(p_casata));
    per := case when amb = 'app' then null else amb end;
  else
    raise exception 'gruppo mancante' using errcode = 'P0001', hint = 'dextera_gruppo';
  end if;
  ids := array(select x from unnest(ids) x where exists (select 1 from public.profiles p where p.id = x and p.deleted_at is null));

  create temporary table if not exists pg_temp.tb_giorni (user_id uuid, giorno date, punti int, xp_tutto int, tipi jsonb) on commit drop;
  truncate pg_temp.tb_giorni;
  insert into pg_temp.tb_giorni
    select d.user_id, d.giorno, d.punti, d.xp_tutto, d.tipi from public.fleet_days d
     where d.user_id = any (ids) and d.giorno >= least(m, l, d0) and d.giorno <= o + 1
       and ((p_crew is not null and d.percorso = per)
         or (p_crew is null and amb = 'app' and d.macro_id = p_casata)
         or (p_crew is null and amb <> 'app' and d.constellation_id = p_casata));

  -- migliori: per punti portati e per XP totali, della settimana (da lunedì) e del mese
  select jsonb_build_object(
    'settimana', jsonb_build_object(
      'punti', (select jsonb_build_object('u', t.user_id, 'n', sum(t.punti)) from pg_temp.tb_giorni t where t.giorno >= l
                 group by t.user_id having sum(t.punti) > 0 order by sum(t.punti) desc, t.user_id limit 1),
      'xp',    (select jsonb_build_object('u', t.user_id, 'n', sum(t.xp_tutto)) from pg_temp.tb_giorni t where t.giorno >= l
                 group by t.user_id having sum(t.xp_tutto) > 0 order by sum(t.xp_tutto) desc, t.user_id limit 1)),
    'mese', jsonb_build_object(
      'punti', (select jsonb_build_object('u', t.user_id, 'n', sum(t.punti)) from pg_temp.tb_giorni t where t.giorno >= m
                 group by t.user_id having sum(t.punti) > 0 order by sum(t.punti) desc, t.user_id limit 1),
      'xp',    (select jsonb_build_object('u', t.user_id, 'n', sum(t.xp_tutto)) from pg_temp.tb_giorni t where t.giorno >= m
                 group by t.user_id having sum(t.xp_tutto) > 0 order by sum(t.xp_tutto) desc, t.user_id limit 1)))
    into best;
  chi := chi || ((best #>> '{settimana,punti,u}')::uuid) || ((best #>> '{settimana,xp,u}')::uuid)
             || ((best #>> '{mese,punti,u}')::uuid) || ((best #>> '{mese,xp,u}')::uuid);

  if not p_breve then
    -- riepilogo per giorno e persona degli ultimi 7 giorni (la casata grande somma i percorsi)
    select coalesce(jsonb_agg(jsonb_build_object('u', y.user_id, 'g', y.giorno, 'punti', y.punti, 'xp', y.xp,
             'tipi', jsonb_build_object('lezioni', y.le, 'palestra', y.pa, 'badge', y.ba)) order by y.giorno desc, y.punti desc), '[]'::jsonb)
      into gg from (
        select t.user_id, t.giorno, sum(t.punti) as punti, sum(t.xp_tutto) as xp,
               coalesce(sum((t.tipi ->> 'lezioni')::numeric), 0)::int as le,
               coalesce(sum((t.tipi ->> 'palestra')::numeric), 0)::int as pa,
               coalesce(sum((t.tipi ->> 'badge')::numeric), 0)::int as ba
          from pg_temp.tb_giorni t where t.giorno >= d0 group by t.user_id, t.giorno
          order by t.giorno desc, sum(t.punti) desc limit 700) y;
    -- cronologia delle azioni degli ultimi 7 giorni (le più recenti, al massimo 300)
    delete from public.dextera_azioni a where a.quando < now() - interval '8 days';
    select coalesce(jsonb_agg(jsonb_build_object('u', a.user_id, 'quando', a.quando, 'percorso', a.percorso, 'modo', a.modo,
             'cosa', a.cosa, 'xp', a.xp, 'punti', a.punti) order by a.quando desc), '[]'::jsonb)
      into az from (
        select * from public.dextera_azioni a
         where a.user_id = any (ids) and a.quando >= now() - interval '7 days'
           and (amb = 'app' or a.percorso = per)
         order by a.quando desc limit 300) a;
    chi := chi || array(select distinct (x ->> 'u')::uuid from jsonb_array_elements(gg) x)
               || array(select distinct (x ->> 'u')::uuid from jsonb_array_elements(az) x);
  end if;

  return jsonb_build_object('membri', cardinality(ids), 'oggi', o, 'lunedi', l, 'mese', m, 'dal', d0,
    'migliori', best, 'giorni', gg, 'azioni', az,
    'nomi', (select coalesce(jsonb_object_agg(x, private.nome(x)), '{}'::jsonb)
               from (select distinct x from unnest(chi) x where x is not null) y));
end $$;

revoke all on function private.tipi_max(jsonb, jsonb), private.azione_nuova(), private.flotta_giorno()
  from public, anon, authenticated;
-- tipi_ok è nei controlli delle tabelle: chi scrive le righe deve poterla eseguire (funzione pura, non legge niente)
revoke all on function private.tipi_ok(jsonb) from public, anon;
grant execute on function private.tipi_ok(jsonb) to authenticated;
revoke all on function public.dextera_tabellone(text, uuid, boolean) from public, anon, authenticated;
grant execute on function public.dextera_tabellone(text, uuid, boolean) to authenticated;

commit;
