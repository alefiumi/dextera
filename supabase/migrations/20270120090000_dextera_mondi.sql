-- Dextera v0.199.0, rilascio C1: mondi separati e casate dell'ente (decisioni dell'autore del 16/12/2026, docs/universo.md sezione 6).
--
-- L'app di Dextera e ogni ente sono come app diverse: chi è in un mondo non vede chi è in un altro (nome, foto, profilo, classifiche,
-- richieste d'amicizia). Vale sul server, nelle regole delle tabelle.
--   - Il mondo di una giornata di gioco si decide dalla galassia: private.mondo(u, galassia) = 'ente-<id>' se la persona è membro di un ente
--     che offre quella galassia (comprata, propria o gratuita, non nascosta), altrimenti 'dextera'.
--   - private.fuori(u): la persona esiste anche fuori dagli enti (in Dextera e in BodyMania): non è in nessun ente, oppure ha XP in una
--     galassia del mondo di Dextera.
--   - interno.si_vedono(a, b): tutti e due fuori; oppure membri dello stesso ente con XP tutti e due in una sua galassia (stessa galassia,
--     scelta dell'autore); oppure a è referente o collaboratore dell'ente di b.
--   - **BodyMania** (eccezione approvata dall'autore il 16/12/2026): la regola di lettura di public.profiles usa interno.si_vedono, così
--     classifiche, ricerca e amici di BodyMania (viste security_invoker) non mostrano chi esiste solo in un ente. I dati non cambiano.
--   - Amicizie: restano in friendships; quando l'altro non si vede più, sparisce dalle viste (nascosta, non cancellata). Nuove richieste
--     solo verso chi si vede (la regola esistente passa da public_profiles).
--   - Profilo di Dextera degli amici (dextera_profili) e giornate degli amici (fleet_days): solo se si vedono.
--   - Equipaggi: si entra con il codice solo nello stesso mondo del capo e se ci si vede (trigger crew_mondo).
--   - Casate e punti delle casate di un ente: li leggono solo i suoi membri, il suo staff e gli amministratori.
-- Casate dell'ente: constellations.ambito = 'ente-<id>'; le giornate nel mondo di un ente vanno alla casata dell'ente (niente casata grande
-- di Dextera); fleet_days.mondo nuova; season_scores.percorso = 'ente-<id>' per le classifiche delle casate dell'ente; chiudi_stagione mette
-- già il vincitore di ogni «percorso» in seasons.percorsi.
-- Gestione delle casate (gestionale): creare, modificare e archiviare casate, spostare persone, smistare chi non ha casata. Ambiti di Dextera:
-- amministratori (come prima); ambito di un ente: amministratori, segreteria e referente dell'ente (private.solo_ente). Casate archiviate
-- (archiviata_il): non si vedono e non ricevono persone; i loro punti passati restano.
--
-- Ordine: prima l'app 0.199.0 (compatibile con prima e dopo), poi questo file. Si può rieseguire. Richiede 20270119090000_dextera_enti_offerta.sql.
-- Ridefinisce flotta_giorno (20261208090000_dextera_tabellone.sql), flotta_stagione, riconta_stagioni, casata_ingresso, casate_ingresso e
-- le funzioni delle casate del gestionale (20261210090000_dextera_gestionale2.sql), flotta_punti (20261127090000_dextera_casate.sql):
-- se si riapplica uno di quei file, rieseguire questo. Nessun update senza where.

begin;

create schema if not exists private;
create schema if not exists interno;

-- ======================================================================================================================
-- 1. mondi
-- ======================================================================================================================
-- galassie offerte da un ente (comprate, proprie e gratuite, non nascoste)
create or replace function private.ente_galassie(e public.dextera_enti) returns text[]
language sql stable set search_path = '' as $$
  select coalesce(array_agg(k order by k), '{}') from jsonb_each(private.ente_offerta(e)) x(k, v)
  where not coalesce((v ->> 'nascosto')::boolean, false)
$$;
create or replace function private.mondo(u uuid, p text) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((select 'ente-' || e.id from public.dextera_ente_membri m join public.dextera_enti e on e.id = m.ente_id
                   where m.user_id = u and p = any (private.ente_galassie(e)) order by e.id limit 1), 'dextera')
$$;
create or replace function private.fuori(u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.dextera_ente_membri m where m.user_id = u)
      or exists (select 1 from public.dextera_percorsi_xp x where x.user_id = u and x.xp > 0 and private.mondo(u, x.percorso) = 'dextera')
$$;
create or replace function interno.si_vedono(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select a is not null and b is not null and (
    a = b
    or (private.fuori(a) and private.fuori(b))
    or exists (select 1 from public.dextera_ente_staff s join public.dextera_ente_membri m on m.ente_id = s.ente_id and m.user_id = b
               where s.user_id = a)
    or exists (select 1 from public.dextera_ente_membri ma
               join public.dextera_ente_membri mb on mb.ente_id = ma.ente_id and mb.user_id = b
               join public.dextera_percorsi_xp xa on xa.user_id = a and xa.xp > 0
               join public.dextera_percorsi_xp xb on xb.user_id = b and xb.percorso = xa.percorso and xb.xp > 0
               where ma.user_id = a and private.mondo(a, xa.percorso) = 'ente-' || ma.ente_id
                 and private.mondo(b, xa.percorso) = 'ente-' || ma.ente_id))
$$;
-- chi legge le casate e i punti di un ente: membri, staff dell'ente, amministratori e segreteria
create or replace function interno.vede_ente(e text) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null and (
    exists (select 1 from public.dextera_ente_membri m where m.ente_id = e and m.user_id = (select auth.uid()))
    or exists (select 1 from public.dextera_ente_staff s where s.ente_id = e and s.user_id = (select auth.uid()))
    or private.e_admin((select auth.uid()))
    or exists (select 1 from public.staff_role r where r.user_id = (select auth.uid()) and r.ruolo = 'segreteria'))
$$;
revoke all on function private.ente_galassie(public.dextera_enti), private.mondo(uuid, text), private.fuori(uuid)
  from public, anon, authenticated;
revoke all on function interno.si_vedono(uuid, uuid), interno.vede_ente(text) from public, anon, authenticated, service_role;
grant execute on function interno.si_vedono(uuid, uuid), interno.vede_ente(text) to authenticated;

-- ======================================================================================================================
-- 2. regole di lettura
-- ======================================================================================================================
-- profili (tabella di BodyMania: cambia solo la regola, approvato dall'autore)
drop policy if exists "profili attivi visibili agli iscritti" on public.profiles;
create policy "profili attivi visibili agli iscritti" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or (deleted_at is null and interno.si_vedono((select auth.uid()), id)));

drop policy if exists "profilo dextera: si legge il proprio e degli amici" on public.dextera_profili;
create policy "profilo dextera: si legge il proprio e degli amici" on public.dextera_profili
  for select to authenticated using (
    user_id = (select auth.uid()) or (exists (
      select 1 from public.friendships f where f.status = 'accepted' and (
        (f.user_id = (select auth.uid()) and f.friend_id = dextera_profili.user_id) or
        (f.friend_id = (select auth.uid()) and f.user_id = dextera_profili.user_id)))
      and interno.si_vedono((select auth.uid()), dextera_profili.user_id)));

drop policy if exists "giorni: si leggono i propri e degli amici" on public.fleet_days;
create policy "giorni: si leggono i propri e degli amici" on public.fleet_days
  for select to authenticated using (
    user_id = (select auth.uid()) or (exists (
      select 1 from public.friendships f where f.status = 'accepted' and (
        (f.user_id = (select auth.uid()) and f.friend_id = fleet_days.user_id) or
        (f.friend_id = (select auth.uid()) and f.user_id = fleet_days.user_id)))
      and interno.si_vedono((select auth.uid()), fleet_days.user_id)));

drop policy if exists "casate: si leggono" on public.constellations;
create policy "casate: si leggono" on public.constellations for select to authenticated
  using (ambito not like 'ente-%' or interno.vede_ente(substr(ambito, 6)));
drop policy if exists "punti delle casate: si leggono" on public.season_scores;
create policy "punti delle casate: si leggono" on public.season_scores for select to authenticated
  using (percorso not like 'ente-%' or interno.vede_ente(substr(percorso, 6)));

-- ======================================================================================================================
-- 3. equipaggi: stesso mondo del capo
-- ======================================================================================================================
create or replace function private.crew_mondo() returns trigger
language plpgsql security definer set search_path = '' as $$
declare c public.crews%rowtype; r uuid;
begin
  select * into c from public.crews where codice = upper(btrim(coalesce(new.codice, '')));
  if not found then return new; end if; -- il trigger dell'equipaggio dà l'errore del codice
  r := coalesce(c.capo, c.membri_ids[1]);
  if r is null or r = new.user_id then return new; end if;
  if private.mondo(new.user_id, coalesce(c.percorso, 'base')) <> private.mondo(r, coalesce(c.percorso, 'base'))
     or not interno.si_vedono(new.user_id, r) then
    raise exception 'codice non valido' using errcode = 'P0001', hint = 'dextera_codice';
  end if;
  return new;
end $$;
revoke all on function private.crew_mondo() from public, anon, authenticated;
drop trigger if exists a_crew_mondo on public.crew_members;
create trigger a_crew_mondo before insert on public.crew_members for each row execute function private.crew_mondo();

-- ======================================================================================================================
-- 4. casate dell'ente
-- ======================================================================================================================
alter table public.constellations add column if not exists archiviata_il timestamptz;
alter table public.fleet_days add column if not exists mondo text;
create index if not exists fleet_days_mondo on public.fleet_days (mondo, constellation_id, giorno) where mondo like 'ente-%';

-- nelle casate di un ente entra solo chi ne è membro (salvo assegnazione dal gestionale, che controlla da sé)
create or replace function private.casate_ente() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.ambito like 'ente-%' and not private.casata_forzata()
     and not exists (select 1 from public.dextera_ente_membri m where m.ente_id = substr(new.ambito, 6) and m.user_id = new.user_id) then
    raise exception 'casate di un altro ente' using errcode = 'P0001', hint = 'dextera_ambito';
  end if;
  return new;
end $$;
revoke all on function private.casate_ente() from public, anon, authenticated;
drop trigger if exists casate_ente on public.dextera_casate;
create trigger casate_ente before insert on public.dextera_casate for each row execute function private.casate_ente();

-- ingresso (come 20261210090000_dextera_gestionale2.sql, senza le casate archiviate)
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
      where k.ambito = 'base' and k.archiviata_il is null
      group by k.id, k.ordine order by count(m.user_id), k.ordine limit 1;
    new.assegnata_da := null; new.assegnata_il := null; new.bloccata_fino := null;
  end if;
  new.precedente := null; new.cambiata_il := null; new.scelta_il := null; new.entrata_il := now();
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
        join public.constellations g on g.id = k.macro and g.archiviata_il is null
        where m.user_id = new.user_id and k.macro is not null;
    end if;
    if new.constellation_id is null then
      select k.id into new.constellation_id from public.constellations k where k.ambito = new.ambito and k.archiviata_il is null
        order by k.membri, k.ordine limit 1;
    end if;
    if new.constellation_id is null then
      raise exception 'questo percorso non ha casate' using errcode = 'P0001', hint = 'dextera_senza_casate';
    end if;
  end if;
  new.precedente := null; new.cambiata_il := null; new.scelta_il := null; new.entrata_il := now();
  return new;
end $$;
-- casata di un ambito per un giorno: come prima, ma un ambito con sole casate archiviate non ne ha
create or replace function private.casata_del_giorno(u uuid, amb text, g date) returns text
language plpgsql security definer set search_path = '' as $$
declare d public.dextera_casate%rowtype;
begin
  select * into d from public.dextera_casate where user_id = u and ambito = amb;
  if not found then
    if not exists (select 1 from public.constellations where ambito = amb and archiviata_il is null) then return null; end if;
    insert into public.dextera_casate (user_id, ambito) values (u, amb) returning * into d;
  end if;
  return case when d.cambiata_il is not null and d.precedente is not null
                and g < (d.cambiata_il at time zone 'Europe/Rome')::date then d.precedente else d.constellation_id end;
end $$;

-- giornata: nel mondo di un ente la casata dell'ente, niente casata grande; altrimenti come 20261208090000_dextera_tabellone.sql
create or replace function private.flotta_giorno() returns trigger
language plpgsql security definer set search_path = '' as $$
declare m public.constellation_members%rowtype; o date := private.oggi(); w text;
begin
  if tg_op = 'UPDATE' then
    new.user_id := old.user_id; new.giorno := old.giorno; new.percorso := old.percorso; new.mondo := old.mondo;
    new.constellation_id := old.constellation_id; new.macro_id := old.macro_id;
    new.xp := greatest(new.xp, old.xp); new.punti := greatest(new.punti, old.punti);
    new.tipi := private.tipi_max(old.tipi, new.tipi); new.xp_tutto := greatest(new.xp_tutto, old.xp_tutto);
  else
    if new.giorno > o + 1 or new.giorno < o - 35 then
      raise exception 'giorno fuori dal periodo accettato' using errcode = 'P0001', hint = 'dextera_giorno';
    end if;
    w := private.mondo(new.user_id, new.percorso);
    new.mondo := w;
    if w like 'ente-%' then
      new.constellation_id := private.casata_del_giorno(new.user_id, w, new.giorno);
      new.macro_id := null;
    else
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
  end if;
  new.aggiornato_il := now();
  return new;
end $$;
-- punti di una casata nella stagione del giorno g: p = 'app' (casata grande), 'ente-<id>' (casata dell'ente, tutte le sue galassie),
-- altrimenti il percorso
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
  elsif p like 'ente-%' then
    insert into public.season_scores (stagione, constellation_id, percorso, punti, membri_attivi, aggiornato_il)
    select s.id, c, p, coalesce(sum(d.punti), 0), count(distinct d.user_id) filter (where d.punti > 0), now()
      from public.fleet_days d where d.constellation_id = c and d.mondo = p and d.giorno between s.inizio and s.fine
    on conflict (stagione, constellation_id, percorso) do update
      set punti = excluded.punti, membri_attivi = excluded.membri_attivi, aggiornato_il = now();
  else
    insert into public.season_scores (stagione, constellation_id, percorso, punti, membri_attivi, aggiornato_il)
    select s.id, c, p, coalesce(sum(d.punti), 0), count(distinct d.user_id) filter (where d.punti > 0), now()
      from public.fleet_days d where d.constellation_id = c and d.percorso = p
        and coalesce(d.mondo, 'dextera') not like 'ente-%' and d.giorno between s.inizio and s.fine
    on conflict (stagione, constellation_id, percorso) do update
      set punti = excluded.punti, membri_attivi = excluded.membri_attivi, aggiornato_il = now();
  end if;
end $$;
create or replace function private.flotta_punti() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if coalesce(old.mondo, '') like 'ente-%' then perform private.flotta_stagione(old.constellation_id, old.giorno, old.mondo);
    else
      perform private.flotta_stagione(old.constellation_id, old.giorno, old.percorso);
      perform private.flotta_stagione(old.macro_id, old.giorno, 'app');
    end if;
    return null;
  end if;
  if tg_op = 'INSERT' or new.punti <> old.punti then
    if coalesce(new.mondo, '') like 'ente-%' then perform private.flotta_stagione(new.constellation_id, new.giorno, new.mondo);
    else
      perform private.flotta_stagione(new.constellation_id, new.giorno, new.percorso);
      perform private.flotta_stagione(new.macro_id, new.giorno, 'app');
    end if;
  end if;
  return null;
end $$;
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
  for r in select t.c, t.p, min(t.giorno) as g from (select d.constellation_id as c,
             case when coalesce(d.mondo, '') like 'ente-%' then d.mondo else d.percorso end as p, d.giorno,
             (private.stagione_al(d.giorno)).id as s from public.fleet_days d
             where d.constellation_id is not null and d.giorno >= private.oggi() - 420) t
           where not exists (select 1 from public.seasons x where x.stagione = t.s) group by t.c, t.p, t.s loop
    perform private.flotta_stagione(r.c, r.g, r.p);
  end loop;
end $$;
revoke all on function private.casata_ingresso(), private.casate_ingresso(), private.casata_del_giorno(uuid, text, date),
  private.flotta_giorno(), private.flotta_stagione(text, date, text), private.flotta_punti(), private.riconta_stagioni()
  from public, anon, authenticated;

-- giornate di prima: mondo per ognuna; quelle delle stagioni aperte nel mondo di un ente passano dalle casate di Dextera a quelle
-- dell'ente (all'inizio nessuna: restano senza casata finché l'ente non ne crea). Poi si ricontano le stagioni aperte.
alter table public.fleet_days disable trigger user;
update public.fleet_days d set mondo = private.mondo(d.user_id, d.percorso) where d.mondo is null;
update public.fleet_days d set constellation_id = private.casata_del_giorno(d.user_id, d.mondo, d.giorno), macro_id = null
  where d.mondo like 'ente-%' and d.giorno >= private.oggi() - 420
    and not exists (select 1 from public.seasons x where x.stagione = (private.stagione_al(d.giorno)).id)
    and (d.macro_id is not null or d.constellation_id is null
         or d.constellation_id not in (select k.id from public.constellations k where k.ambito = d.mondo));
alter table public.fleet_days enable trigger user;
select private.riconta_stagioni();

-- ======================================================================================================================
-- 5. gestione delle casate (gestionale)
-- ======================================================================================================================
-- chi gestisce le casate di un ambito: per un ente amministratori, segreteria e referente; per Dextera gli amministratori
create or replace function private.casate_permesso(amb text) returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if amb like 'ente-%' then
    if not exists (select 1 from public.dextera_enti where id = substr(amb, 6)) then
      raise exception 'ente inesistente' using errcode = 'P0001', hint = 'dextera_ente';
    end if;
    return private.solo_ente(substr(amb, 6), true);
  end if;
  return private.solo_admin();
end $$;
-- persone di un ambito che possono avere una casata (per lo smistamento di chi non ce l'ha)
create or replace function private.casate_candidati(amb text) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select p.id from public.profiles p where p.deleted_at is null and p.username is not null and (
    case when amb like 'ente-%' then exists (select 1 from public.dextera_ente_membri m where m.ente_id = substr(amb, 6) and m.user_id = p.id)
         else private.fuori(p.id) end)
  and case when amb = 'base' then not exists (select 1 from public.constellation_members m where m.user_id = p.id)
           else not exists (select 1 from public.dextera_casate d where d.user_id = p.id and d.ambito = amb) end
$$;
create or replace function private.casate_ambito_json(amb text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('ambito', amb,
    'casate', coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'nome', k.nome, 'simbolo', k.simbolo, 'colore', k.colore, 'ordine', k.ordine,
                 'membri', (select count(*) from private.membri_casata(k.id)),
                 'punti', (select coalesce(sum(s.punti), 0) from public.season_scores s where s.constellation_id = k.id
                           and s.stagione = private.stagione() and s.percorso = case when k.ambito = 'app' then 'app' else k.ambito end),
                 'bloccati', (select count(*) from public.constellation_members m where m.constellation_id = k.id and m.bloccata_fino >= private.oggi())
                           + (select count(*) from public.dextera_casate d where d.constellation_id = k.id and d.bloccata_fino >= private.oggi()))
               order by k.ordine, k.id) from public.constellations k where k.ambito = amb and k.archiviata_il is null), '[]'::jsonb),
    'senza', (select count(*) from private.casate_candidati(amb)))
$$;
revoke all on function private.casate_permesso(text), private.casate_candidati(text), private.casate_ambito_json(text)
  from public, anon, authenticated;

-- Dextera: tutte le casate per ambito (senza quelle degli enti)
create or replace function interno.dextera_admin_casate() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.solo_admin();
  return jsonb_build_object('stagione', private.stagione_json(private.stagione()),
    'ambiti', (select coalesce(jsonb_agg(private.casate_ambito_json(a.ambito) order by a.ambito <> 'app', a.ambito <> 'base', a.ambito), '[]'::jsonb)
      from (select distinct ambito from public.constellations where ambito not like 'ente-%' and archiviata_il is null) a));
end $$;
-- ente: le sue casate
create or replace function interno.dextera_ente_casate(p_ente text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.casate_permesso('ente-' || coalesce(p_ente, ''));
  return jsonb_build_object('stagione', private.stagione_json(private.stagione()), 'ambito', private.casate_ambito_json('ente-' || p_ente));
end $$;
create or replace function interno.dextera_admin_casata_membri(p_casata text, p_q text default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare k public.constellations; q text := nullif(btrim(coalesce(p_q, '')), ''); l text;
begin
  select * into k from public.constellations where id = p_casata;
  if not found then raise exception 'casata inesistente' using errcode = 'P0001', hint = 'dextera_casata'; end if;
  perform private.casate_permesso(k.ambito);
  l := '%' || replace(replace(replace(lower(coalesce(q, '')), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  return coalesce((select jsonb_agg(jsonb_build_object('id', x.user_id, 'nome', p.username,
      'email', case when k.ambito like 'ente-%' then null else u.email end, 'entrata_il', x.entrata_il,
      'scelta_il', x.scelta_il, 'assegnata_il', x.assegnata_il, 'assegnata_da', private.nome(x.assegnata_da), 'bloccata_fino', x.bloccata_fino,
      'ultimo_giorno', p.last_day) order by p.username nulls last)
    from (select m.user_id, m.entrata_il, m.scelta_il, m.assegnata_il, m.assegnata_da, m.bloccata_fino
            from public.constellation_members m where k.ambito = 'base' and m.constellation_id = k.id
          union all select d.user_id, d.entrata_il, d.scelta_il, d.assegnata_il, d.assegnata_da, d.bloccata_fino
            from public.dextera_casate d where k.ambito <> 'base' and d.ambito = k.ambito and d.constellation_id = k.id) x
    join public.profiles p on p.id = x.user_id and p.deleted_at is null join auth.users u on u.id = x.user_id
    where q is null or lower(coalesce(p.username, '')) like l or (k.ambito not like 'ente-%' and lower(coalesce(u.email, '')) like l)), '[]'::jsonb);
end $$;
-- membri dell'ente senza casata o con casata (per spostare): solo per il gestionale dell'ente
create or replace function interno.dextera_ente_casate_persone(p_ente text, p_q text default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare amb text := 'ente-' || coalesce(p_ente, ''); q text := nullif(btrim(coalesce(p_q, '')), ''); l text;
begin
  perform private.casate_permesso(amb);
  l := '%' || replace(replace(replace(lower(coalesce(q, '')), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  return coalesce((select jsonb_agg(jsonb_build_object('id', m.user_id, 'nome', p.username, 'casata', d.constellation_id,
      'bloccata_fino', d.bloccata_fino) order by p.username nulls last)
    from public.dextera_ente_membri m join public.profiles p on p.id = m.user_id and p.deleted_at is null
    left join public.dextera_casate d on d.user_id = m.user_id and d.ambito = amb
    where m.ente_id = p_ente and (q is null or lower(coalesce(p.username, '')) like l)), '[]'::jsonb);
end $$;
-- assegna a una casata (p_casata) o a caso bilanciato (p_casata null): le persone di p_ids, oppure (p_senza) chi nell'ambito non ha casata.
-- Nell'ambito di un ente solo i suoi membri.
create or replace function interno.dextera_admin_casata_assegna(p_ids uuid[], p_ambito text, p_casata text default null,
  p_blocca boolean default false, p_senza boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid; ids uuid[]; u uuid; k text; prima text; fine date; n integer := 0; uguali integer := 0;
        kn record; quote jsonb := '{}'::jsonb; ente boolean := coalesce(p_ambito, '') like 'ente-%';
begin
  a := private.casate_permesso(coalesce(p_ambito, ''));
  if p_ambito is null or not exists (select 1 from public.constellations where ambito = p_ambito and archiviata_il is null) then
    raise exception 'ambito senza casate' using errcode = 'P0001', hint = 'dextera_senza_casate';
  end if;
  if p_casata is not null and not exists (select 1 from public.constellations where id = p_casata and ambito = p_ambito and archiviata_il is null) then
    raise exception 'casata di un altro ambito' using errcode = 'P0001', hint = 'dextera_ambito';
  end if;
  if coalesce(p_senza, false) then
    select array_agg(x) into ids from private.casate_candidati(p_ambito) x;
  else
    select array_agg(distinct x) into ids from unnest(coalesce(p_ids, '{}')) x
      where exists (select 1 from public.profiles p where p.id = x and p.deleted_at is null)
        and (not ente or exists (select 1 from public.dextera_ente_membri m where m.ente_id = substr(p_ambito, 6) and m.user_id = x));
  end if;
  if coalesce(cardinality(ids), 0) = 0 then return jsonb_build_object('n', 0, 'uguali', 0, 'persone', 0); end if;
  if cardinality(ids) > 5000 then raise exception 'troppe persone' using errcode = 'P0001', hint = 'dextera_troppe'; end if;
  fine := (select x.fine from private.stagione_al(private.oggi()) x);
  for kn in select c.id, (select count(*) from private.membri_casata(c.id)) as m from public.constellations c
            where c.ambito = p_ambito and c.archiviata_il is null loop
    quote := quote || jsonb_build_object(kn.id, kn.m);
  end loop;
  perform set_config('dextera.casata_admin', 'on', true);
  for u in select x from unnest(ids) x order by random() loop
    prima := case when p_ambito = 'base' then (select m.constellation_id from public.constellation_members m where m.user_id = u)
                  else (select d.constellation_id from public.dextera_casate d where d.user_id = u and d.ambito = p_ambito) end;
    if prima is not null and quote ? prima then quote := jsonb_set(quote, array[prima], to_jsonb((quote->>prima)::integer - 1)); end if;
    k := p_casata;
    if k is null then
      select c.id into k from public.constellations c where c.ambito = p_ambito and c.archiviata_il is null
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
        case when ente then 'Sei stato messo nella casata ' else 'L''amministratore ti ha messo nella casata ' end
        || (select c.simbolo || ' ' || c.nome from public.constellations c where c.id = k) || '.'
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
create or replace function interno.dextera_admin_casata_sblocca(p_id uuid, p_ambito text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.casate_permesso(coalesce(p_ambito, '')); n integer;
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
-- crea o modifica una casata: p = {nome, simbolo, colore, ordine}; p_nuova vero per una casata nuova (id scelto da chi la crea)
create or replace function interno.dextera_admin_casata_salva(p_ambito text, p_id text, p jsonb, p_nuova boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.casate_permesso(coalesce(p_ambito, '')); k public.constellations; v_nome text := btrim(coalesce(p ->> 'nome', ''));
        sim text := btrim(coalesce(p ->> 'simbolo', '')); col text := lower(btrim(coalesce(p ->> 'colore', ''))); ord integer;
begin
  if p_ambito is null or p_ambito !~ '^[a-z0-9-]{1,40}$' or p_ambito = 'ente-' then
    raise exception 'ambito non valido' using errcode = 'P0001', hint = 'dextera_ambito';
  end if;
  if p_id is null or p_id !~ '^[a-z]{2,20}$' then
    raise exception 'id non valido' using errcode = 'P0001', hint = 'dextera_casata_id';
  end if;
  if char_length(v_nome) not between 2 and 30 or char_length(sim) not between 1 and 8 or col !~ '^#[0-9a-f]{6}$' then
    raise exception 'dati della casata non validi' using errcode = 'P0001', hint = 'dextera_casata_dati';
  end if;
  ord := least(greatest(coalesce((p ->> 'ordine')::integer, 1), 0), 99);
  select * into k from public.constellations where id = p_id;
  if p_nuova then
    if found then raise exception 'id già usato' using errcode = 'P0001', hint = 'dextera_casata_doppia'; end if;
    if (select count(*) from public.constellations where ambito = p_ambito and archiviata_il is null) >= 12 then
      raise exception 'al massimo 12 casate' using errcode = 'P0001', hint = 'dextera_casate_troppe';
    end if;
    insert into public.constellations (id, nome, simbolo, colore, ordine, ambito) values (p_id, v_nome, sim, col, ord, p_ambito);
  else
    if not found or k.ambito <> p_ambito or k.archiviata_il is not null then
      raise exception 'casata inesistente' using errcode = 'P0001', hint = 'dextera_casata';
    end if;
    update public.constellations set nome = v_nome, simbolo = sim, colore = col, ordine = ord where id = p_id;
  end if;
  perform private.registra('casata_salva', a, null, jsonb_build_object('ambito', p_ambito, 'casata', p_id, 'nuova', p_nuova));
  return private.casate_ambito_json(p_ambito);
end $$;
-- archivia una casata: i suoi membri passano alle altre casate dell'ambito (a caso, bilanciato); con l'ultima casata restano senza
create or replace function interno.dextera_admin_casata_togli(p_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare k public.constellations; a uuid; ids uuid[];
begin
  select * into k from public.constellations where id = p_id and archiviata_il is null;
  if not found then raise exception 'casata inesistente' using errcode = 'P0001', hint = 'dextera_casata'; end if;
  a := private.casate_permesso(k.ambito);
  if k.ambito in ('app', 'base') and (select count(*) from public.constellations where ambito = k.ambito and archiviata_il is null) <= 2 then
    raise exception 'servono almeno due casate' using errcode = 'P0001', hint = 'dextera_casate_minime';
  end if;
  select array_agg(x) into ids from private.membri_casata(p_id) x;
  update public.constellations set archiviata_il = now() where id = p_id;
  perform set_config('dextera.casata_admin', 'on', true);
  if k.ambito = 'base' then
    delete from public.constellation_members where constellation_id = p_id;
  else
    delete from public.dextera_casate where constellation_id = p_id and ambito = k.ambito;
  end if;
  perform set_config('dextera.casata_admin', '', true);
  if coalesce(cardinality(ids), 0) > 0 and exists (select 1 from public.constellations where ambito = k.ambito and archiviata_il is null) then
    perform interno.dextera_admin_casata_assegna(ids, k.ambito, null, false, false);
  end if;
  perform private.registra('casata_togli', a, null, jsonb_build_object('ambito', k.ambito, 'casata', p_id, 'membri', coalesce(cardinality(ids), 0)));
  return private.casate_ambito_json(k.ambito);
end $$;

revoke all on function interno.dextera_admin_casate(), interno.dextera_ente_casate(text), interno.dextera_admin_casata_membri(text, text),
  interno.dextera_ente_casate_persone(text, text), interno.dextera_admin_casata_assegna(uuid[], text, text, boolean, boolean),
  interno.dextera_admin_casata_sblocca(uuid, text), interno.dextera_admin_casata_salva(text, text, jsonb, boolean),
  interno.dextera_admin_casata_togli(text) from public, anon, authenticated, service_role;
grant execute on function interno.dextera_admin_casate(), interno.dextera_ente_casate(text), interno.dextera_admin_casata_membri(text, text),
  interno.dextera_ente_casate_persone(text, text), interno.dextera_admin_casata_assegna(uuid[], text, text, boolean, boolean),
  interno.dextera_admin_casata_sblocca(uuid, text), interno.dextera_admin_casata_salva(text, text, jsonb, boolean),
  interno.dextera_admin_casata_togli(text) to authenticated;

-- funzioni ponte in public (le prime quattro esistono già: si riscrivono uguali)
create or replace function public.dextera_admin_casate() returns jsonb language sql security invoker set search_path = '' as 'select interno.dextera_admin_casate()';
create or replace function public.dextera_ente_casate(p_ente text) returns jsonb language sql security invoker set search_path = '' as 'select interno.dextera_ente_casate($1)';
create or replace function public.dextera_admin_casata_membri(p_casata text, p_q text default null) returns jsonb language sql security invoker set search_path = '' as 'select interno.dextera_admin_casata_membri($1, $2)';
create or replace function public.dextera_ente_casate_persone(p_ente text, p_q text default null) returns jsonb language sql security invoker set search_path = '' as 'select interno.dextera_ente_casate_persone($1, $2)';
create or replace function public.dextera_admin_casata_assegna(p_ids uuid[], p_ambito text, p_casata text default null, p_blocca boolean default false, p_senza boolean default false) returns jsonb language sql security invoker set search_path = '' as 'select interno.dextera_admin_casata_assegna($1, $2, $3, $4, $5)';
create or replace function public.dextera_admin_casata_sblocca(p_id uuid, p_ambito text) returns boolean language sql security invoker set search_path = '' as 'select interno.dextera_admin_casata_sblocca($1, $2)';
create or replace function public.dextera_admin_casata_salva(p_ambito text, p_id text, p jsonb, p_nuova boolean) returns jsonb language sql security invoker set search_path = '' as 'select interno.dextera_admin_casata_salva($1, $2, $3, $4)';
create or replace function public.dextera_admin_casata_togli(p_id text) returns jsonb language sql security invoker set search_path = '' as 'select interno.dextera_admin_casata_togli($1)';
revoke all on function public.dextera_admin_casate(), public.dextera_ente_casate(text), public.dextera_admin_casata_membri(text, text),
  public.dextera_ente_casate_persone(text, text), public.dextera_admin_casata_assegna(uuid[], text, text, boolean, boolean),
  public.dextera_admin_casata_sblocca(uuid, text), public.dextera_admin_casata_salva(text, text, jsonb, boolean),
  public.dextera_admin_casata_togli(text) from public, anon;
grant execute on function public.dextera_admin_casate(), public.dextera_ente_casate(text), public.dextera_admin_casata_membri(text, text),
  public.dextera_ente_casate_persone(text, text), public.dextera_admin_casata_assegna(uuid[], text, text, boolean, boolean),
  public.dextera_admin_casata_sblocca(uuid, text), public.dextera_admin_casata_salva(text, text, jsonb, boolean),
  public.dextera_admin_casata_togli(text) to authenticated;

-- ======================================================================================================================
-- 6. app: il mondo di una galassia per chi chiama (Flotta)
-- ======================================================================================================================
-- {mondo, ente, casate dell'ente (con i punti della stagione), mia casata}: con mondo 'dextera' solo {mondo}
create or replace function interno.dextera_mio_mondo(p_percorso text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); w text; e text; c text;
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  w := private.mondo(u, coalesce(p_percorso, 'base'));
  if w = 'dextera' then return jsonb_build_object('mondo', w); end if;
  e := substr(w, 6);
  c := private.casata_del_giorno(u, w, private.oggi());
  return jsonb_build_object('mondo', w, 'ente', e, 'nome', (select nome from public.dextera_enti where id = e), 'casata', c,
    'stagione', private.stagione_json(private.stagione()),
    'casate', coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'nome', k.nome, 'simbolo', k.simbolo, 'colore', k.colore,
        'membri', (select count(*) from public.dextera_casate d where d.constellation_id = k.id),
        'punti', coalesce((select s.punti from public.season_scores s where s.constellation_id = k.id and s.percorso = w
                           and s.stagione = private.stagione()), 0),
        'attivi', coalesce((select s.membri_attivi from public.season_scores s where s.constellation_id = k.id and s.percorso = w
                           and s.stagione = private.stagione()), 0)) order by k.ordine, k.id)
      from public.constellations k where k.ambito = w and k.archiviata_il is null), '[]'::jsonb));
end $$;
-- classifica personale del mondo della galassia: nell'ente chi ha XP in questa galassia (stessa galassia), in Dextera chi esiste fuori
-- dagli enti (XP di tutte le galassie del mondo di Dextera); al massimo 100, più la propria posizione
create or replace function interno.dextera_classifica_mondo(p_percorso text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); w text; r jsonb; io jsonb;
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  w := private.mondo(u, coalesce(p_percorso, 'base'));
  if w like 'ente-%' then
    with t as (select p.id, p.username, p.avatar, x.xp, rank() over (order by x.xp desc) as pos
               from public.dextera_percorsi_xp x join public.dextera_ente_membri m on m.user_id = x.user_id and m.ente_id = substr(w, 6)
               join public.profiles p on p.id = x.user_id and p.deleted_at is null and p.username is not null
               where x.percorso = p_percorso and x.xp > 0 and private.mondo(x.user_id, p_percorso) = w)
    select coalesce((select jsonb_agg(jsonb_build_object('id', id, 'username', username, 'avatar', avatar, 'xp', xp, 'pos', pos) order by pos, username)
                     from (select * from t order by pos limit 100) y), '[]'::jsonb),
           (select jsonb_build_object('pos', pos, 'xp', xp) from t where id = u)
      into r, io;
  else
    with t as (select p.id, p.username, p.avatar, s.xp, rank() over (order by s.xp desc) as pos
               from (select x.user_id, sum(x.xp)::bigint as xp from public.dextera_percorsi_xp x
                     where x.xp > 0 and private.mondo(x.user_id, x.percorso) = 'dextera' group by x.user_id) s
               join public.profiles p on p.id = s.user_id and p.deleted_at is null and p.username is not null)
    select coalesce((select jsonb_agg(jsonb_build_object('id', id, 'username', username, 'avatar', avatar, 'xp', xp, 'pos', pos) order by pos, username)
                     from (select * from t order by pos limit 100) y), '[]'::jsonb),
           (select jsonb_build_object('pos', pos, 'xp', xp) from t where id = u)
      into r, io;
  end if;
  return jsonb_build_object('mondo', w, 'righe', r, 'io', io);
end $$;
revoke all on function interno.dextera_mio_mondo(text), interno.dextera_classifica_mondo(text) from public, anon, authenticated, service_role;
grant execute on function interno.dextera_mio_mondo(text), interno.dextera_classifica_mondo(text) to authenticated;
create or replace function public.dextera_mio_mondo(p_percorso text) returns jsonb language sql security invoker set search_path = '' as 'select interno.dextera_mio_mondo($1)';
create or replace function public.dextera_classifica_mondo(p_percorso text) returns jsonb language sql security invoker set search_path = '' as 'select interno.dextera_classifica_mondo($1)';
revoke all on function public.dextera_mio_mondo(text), public.dextera_classifica_mondo(text) from public, anon;
grant execute on function public.dextera_mio_mondo(text), public.dextera_classifica_mondo(text) to authenticated;

commit;

notify pgrst, 'reload schema';
