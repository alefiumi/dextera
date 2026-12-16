-- Dextera v0.206.0: casate delle galassie spente per ora (solo le casate grandi) ed equipaggi di tutta Dextera (scelte dell'autore del 16/12/2026,
-- «visto che ci sono ancora pochi utenti»). Da applicare dall'autore dallo SQL Editor dopo aver pubblicato l'app 0.206.0. Si può rieseguire.
--
-- 1. Interruttore (dextera_flotta_conf.casate_galassie, lo cambiano gli amministratori dal gestionale → Casate): spente, nel mondo di Dextera
--    i punti vanno solo alla casata grande (fleet_days.constellation_id vuoto, nessuna casata di galassia assegnata). Chi è già in una casata di
--    galassia la ritrova quando si riaccendono. Gli enti non cambiano (casata dell'ente come prima). Il file le spegne subito.
-- 2. Equipaggi di tutta Dextera: percorso 'app' (nessuna galassia). Ci entra chiunque abbia il codice ed è nel mondo di Dextera (il trigger
--    crew_mondo lo controlla già: 'app' non è una galassia di nessun ente). Gli equipaggi di oggi nel mondo di Dextera passano a 'app';
--    quelli degli enti restano nella loro galassia.
-- 3. Obiettivo dell'equipaggio, lo sceglie chi lo crea (crews.obiettivo):
--    'settimana'  studiare insieme un pianeta: obiettivo della settimana sul pianeta (come prima);
--    'traguardo'  superare insieme un pianeta, un sistema o una galassia: per ogni membro quanti satelliti del traguardo ha acceso
--                 (meta_sat: i satelliti, li scrive l'app alla creazione; dextera_crew_traguardo legge solo i conteggi, solo per i membri);
--    'libero'     obiettivo della settimana su tutto ciò che si studia (contributi con pianeta 'tutti').
--    Il pianeta (crews.pianeta) resta quello delle sfide, per tutti i tipi.

begin;

-- ---------- 1. interruttore ----------
create table if not exists public.dextera_flotta_conf (
  id               boolean primary key default true check (id),
  casate_galassie  boolean not null default true,
  aggiornato_da    uuid references auth.users (id) on delete set null,
  aggiornato_il    timestamptz not null default now()
);
create index if not exists dextera_flotta_conf_da on public.dextera_flotta_conf (aggiornato_da);
insert into public.dextera_flotta_conf (id, casate_galassie) values (true, false) on conflict do nothing;
alter table public.dextera_flotta_conf enable row level security;
revoke all on public.dextera_flotta_conf from public, anon, authenticated;
drop policy if exists nessun_accesso_diretto on public.dextera_flotta_conf;
create policy nessun_accesso_diretto on public.dextera_flotta_conf for all to authenticated using (false) with check (false);

create or replace function private.casate_galassie() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select casate_galassie from public.dextera_flotta_conf where id), true)
$$;
revoke all on function private.casate_galassie() from public, anon, authenticated;

create or replace function interno.dextera_flotta_conf() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('casate_galassie', private.casate_galassie())
$$;
create or replace function interno.dextera_admin_flotta_conf_salva(p_casate_galassie boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_admin();
begin
  insert into public.dextera_flotta_conf (id, casate_galassie, aggiornato_da, aggiornato_il) values (true, coalesce(p_casate_galassie, true), a, now())
    on conflict (id) do update set casate_galassie = excluded.casate_galassie, aggiornato_da = a, aggiornato_il = now();
  perform private.registra('flotta_conf', a, null, jsonb_build_object('casate_galassie', coalesce(p_casate_galassie, true)));
  return interno.dextera_flotta_conf();
end $$;

-- giornata: come 20270120090000_dextera_mondi.sql; con le casate delle galassie spente, nel mondo di Dextera solo la casata grande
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
      if not private.casate_galassie() then
        new.constellation_id := null;
      elsif new.percorso = 'base' then
        select * into m from public.constellation_members where user_id = new.user_id;
        if not found then raise exception 'senza casata' using errcode = 'P0001', hint = 'dextera_casata'; end if;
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

-- ---------- 2 e 3. equipaggi ----------
alter table public.crews add column if not exists obiettivo text not null default 'settimana';
alter table public.crews add column if not exists meta_tipo text;
alter table public.crews add column if not exists meta_id text;
alter table public.crews add column if not exists meta_nome text;
alter table public.crews add column if not exists meta_percorso text;
alter table public.crews add column if not exists meta_sat text[];
do $$ begin
  alter table public.crews add constraint crews_obiettivo_check check (
    obiettivo in ('settimana', 'traguardo', 'libero')
    and (meta_tipo is null or meta_tipo in ('pianeta', 'sistema', 'galassia'))
    and (meta_id is null or meta_id ~ '^[a-z0-9-]{1,40}$')
    and (meta_percorso is null or meta_percorso ~ '^[a-z0-9-]{1,40}$')
    and char_length(coalesce(meta_nome, '')) <= 100
    and coalesce(cardinality(meta_sat), 0) <= 3000
    and array_to_string(coalesce(meta_sat, '{}'), ',') ~ '^[a-z0-9.,-]*$'
    and (obiettivo <> 'traguardo' or (meta_tipo is not null and meta_id is not null and coalesce(cardinality(meta_sat), 0) > 0)));
exception when duplicate_object then null; end $$;
grant insert (nome, pianeta, percorso, obiettivo, meta_tipo, meta_id, meta_nome, meta_percorso, meta_sat) on public.crews to authenticated;
grant update (nome, pianeta, vice, obiettivo, meta_tipo, meta_id, meta_nome, meta_percorso, meta_sat) on public.crews to authenticated;

-- totale della settimana: sul pianeta dell'equipaggio, o su tutto ('libero': righe con pianeta 'tutti'); 'traguardo' non ne ha
create or replace function private.equipaggio_conta(c uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare l date := private.lunedi();
begin
  perform set_config('dextera.interno', 'on', true);
  update public.crews k set settimana = l, contributi = coalesce((select sum(w.contributi) from public.crew_weeks w
    where w.crew_id = k.id and w.settimana = l and k.obiettivo <> 'traguardo'
      and w.pianeta = case when k.obiettivo = 'libero' then 'tutti' else k.pianeta end), 0) where k.id = c;
  perform set_config('dextera.interno', '', true);
end $$;
-- ricontare anche quando cambia l'obiettivo
drop trigger if exists equipaggio_pianeta on public.crews;
create trigger equipaggio_pianeta after update of pianeta, obiettivo on public.crews for each row
  when (old.pianeta is distinct from new.pianeta or old.obiettivo is distinct from new.obiettivo) execute function private.equipaggio_pianeta();

-- traguardo: per ogni membro quanti satelliti del traguardo ha acceso (solo i conteggi, solo per chi è nell'equipaggio)
create or replace function interno.dextera_crew_traguardo(p_crew uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); c public.crews;
begin
  select * into c from public.crews where id = p_crew;
  if not found or u is null or not u = any (c.membri_ids) then
    raise exception 'solo i membri dell''equipaggio' using errcode = 'P0001', hint = 'dextera_equipaggio';
  end if;
  return jsonb_build_object('tot', coalesce(cardinality(c.meta_sat), 0),
    'membri', coalesce((select jsonb_agg(jsonb_build_object('user_id', m, 'accesi',
        (select count(distinct g.node_id) from public.path_progress g where g.user_id = m and g.stato = 'acceso' and g.node_id = any (c.meta_sat))))
      from unnest(c.membri_ids) m), '[]'::jsonb));
end $$;

-- gli equipaggi di oggi nel mondo di Dextera diventano di tutta Dextera (nessun membro è nell'ente che ha quella galassia)
update public.crews k set percorso = 'app'
where k.percorso <> 'app' and not exists (select 1 from unnest(k.membri_ids) m where private.mondo(m, k.percorso) like 'ente-%');

-- ---------- permessi e ponti ----------
revoke all on function interno.dextera_flotta_conf(), interno.dextera_admin_flotta_conf_salva(boolean), interno.dextera_crew_traguardo(uuid)
  from public, anon, authenticated, service_role;
grant execute on function interno.dextera_flotta_conf() to anon, authenticated;
grant execute on function interno.dextera_admin_flotta_conf_salva(boolean), interno.dextera_crew_traguardo(uuid) to authenticated;
create or replace function public.dextera_flotta_conf() returns jsonb language sql stable security invoker set search_path = '' as 'select interno.dextera_flotta_conf()';
create or replace function public.dextera_admin_flotta_conf_salva(p_casate_galassie boolean) returns jsonb language sql security invoker set search_path = '' as 'select interno.dextera_admin_flotta_conf_salva($1)';
create or replace function public.dextera_crew_traguardo(p_crew uuid) returns jsonb language sql stable security invoker set search_path = '' as 'select interno.dextera_crew_traguardo($1)';
revoke all on function public.dextera_flotta_conf(), public.dextera_admin_flotta_conf_salva(boolean), public.dextera_crew_traguardo(uuid) from public;
grant execute on function public.dextera_flotta_conf() to anon, authenticated;
grant execute on function public.dextera_admin_flotta_conf_salva(boolean), public.dextera_crew_traguardo(uuid) to authenticated;

commit;
notify pgrst, 'reload schema';
