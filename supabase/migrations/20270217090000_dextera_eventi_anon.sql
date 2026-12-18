-- Registro delle risposte, fase G2 (docs/corso-standard-aba/piano-gamification-tracciamento.md): anonimizzazione e lettura.
-- 1. dextera_eventi_anon: gli eventi di chi non ha attività da 1 anno, o il cui account si cancella, passano qui senza la persona.
--    Al posto dell'account un numero a caso (lo stesso per tutti i suoi eventi, mai salvato insieme all'account); le sessioni prendono
--    numeri a caso nuovi; resta il giorno senza l'ora; i testi scritti dallo studente si tolgono (risposte scritte, verbo «scritto», campo
--    «testo» delle risposte non a scelta); ente, galassia, sistema, satellite, quesito, opzioni, giusta, tempo restano.
--    Attività = l'evento più recente o l'ultimo accesso (auth.users.last_sign_in_at), il più recente dei due.
--    private.anonimizza_eventi(uuid) per una persona; private.anonimizza_inattivi() ogni notte (pg_cron 03:05 UTC, prima della pulizia degli
--    account cancellati delle 03:17); un trigger prima della cancellazione di auth.users anonimizza sempre (anche admin.cancella_definitivamente).
-- 2. Lettura delle risposte di una persona: dextera_eventi_persona(p_user, p) per gli amministratori e la segreteria (tutti gli eventi) e per lo
--    staff dell'ente con il permesso «leggi_studenti» (p.ente: solo gli eventi di quell'ente e solo se la persona è sua membro). Ogni lettura
--    va nel registro del gestionale (azione eventi_letti). Filtri in p: ente, galassia, satellite, attivita, prova, da, a, limite (≤ 1000), dopo.
-- 3. Statistiche per quesito: dextera_eventi_statistiche(p_ente, p_galassia, p_giorni): per ogni quesito risposto da almeno 5 persone,
--    risposte per opzione, giuste, tempo mediano; con eventi personali e anonimi insieme. Lo staff dell'ente vede solo il suo ente.
-- Da applicare dopo 20270216090000_dextera_eventi.sql (app 0.238.0; senza il file il gestionale lo dice). Si può rieseguire.

begin;

-- ---------- 1. tabella anonima ----------
create table if not exists public.dextera_eventi_anon (
  id         uuid primary key default gen_random_uuid(),
  anon_id    uuid not null,
  giorno     date not null,
  sessione   uuid,
  verbo      text not null,
  attivita   text not null,
  oggetto    text,
  ente       text,
  galassia   text,
  corso      text,
  satellite  text,
  passo      text,
  risultato  jsonb not null default '{}'::jsonb,
  contesto   jsonb not null default '{}'::jsonb,
  app        text,
  anonimo_il timestamptz not null default now()
);
create index if not exists dextera_eventi_anon_oggetto on public.dextera_eventi_anon (oggetto);
create index if not exists dextera_eventi_anon_galassia on public.dextera_eventi_anon (galassia, giorno);
create index if not exists dextera_eventi_anon_ente on public.dextera_eventi_anon (ente, giorno);
alter table public.dextera_eventi_anon enable row level security;
revoke all on public.dextera_eventi_anon from public, anon, authenticated;
drop policy if exists nessun_accesso_diretto on public.dextera_eventi_anon;
create policy nessun_accesso_diretto on public.dextera_eventi_anon for all to authenticated using (false) with check (false);

-- risultato senza i testi scritti dallo studente (le opzioni dei quesiti sono contenuti, non dati personali: restano)
create or replace function private.risultato_anonimo(p_verbo text, r jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select case
    when p_verbo = 'scritto' or coalesce(r ->> 'tipo', '') in ('nome', 'aperta', 'testo')
      then (r - 'testo' - 'risposta') || jsonb_build_object('testo_tolto', true)
    else r end
$$;
revoke all on function private.risultato_anonimo(text, jsonb) from public, anon, authenticated;

create or replace function private.anonimizza_eventi(p_user uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare a uuid := gen_random_uuid(); n integer;
begin
  with s as (select distinct sessione from public.dextera_eventi where user_id = p_user and sessione is not null),
       m as (select sessione, gen_random_uuid() nuova from s)
  insert into public.dextera_eventi_anon (anon_id, giorno, sessione, verbo, attivita, oggetto, ente, galassia, corso, satellite, passo, risultato, contesto, app)
  select a, (e.quando at time zone 'Europe/Rome')::date, m.nuova, e.verbo, e.attivita, e.oggetto, e.ente, e.galassia, e.corso, e.satellite, e.passo,
         private.risultato_anonimo(e.verbo, e.risultato), e.contesto, e.app
    from public.dextera_eventi e left join m on m.sessione = e.sessione where e.user_id = p_user;
  get diagnostics n = row_count;
  delete from public.dextera_eventi where user_id = p_user;
  return n;
end $$;
revoke all on function private.anonimizza_eventi(uuid) from public, anon, authenticated;

create or replace function private.anonimizza_inattivi() returns integer
language plpgsql security definer set search_path = '' as $$
declare r record; n integer := 0;
begin
  for r in select e.user_id from public.dextera_eventi e left join auth.users u on u.id = e.user_id
            group by e.user_id, u.last_sign_in_at
            having greatest(max(e.quando), coalesce(u.last_sign_in_at, '-infinity'::timestamptz)) < now() - interval '1 year' loop
    n := n + private.anonimizza_eventi(r.user_id);
  end loop;
  return n;
end $$;
revoke all on function private.anonimizza_inattivi() from public, anon, authenticated;

-- account cancellato (pulizia dopo 30 giorni o cancellazione definitiva): prima della cancellazione gli eventi diventano anonimi
create or replace function private.eventi_prima_di_cancellare() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.anonimizza_eventi(old.id);
  return old;
end $$;
revoke all on function private.eventi_prima_di_cancellare() from public, anon, authenticated;
drop trigger if exists dextera_eventi_anonimi on auth.users;
create trigger dextera_eventi_anonimi before delete on auth.users for each row execute function private.eventi_prima_di_cancellare();

do $$ begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    begin perform cron.unschedule('dextera-eventi-anonimi'); exception when others then null; end;
    perform cron.schedule('dextera-eventi-anonimi', '5 3 * * *', 'select private.anonimizza_inattivi()');
  end if;
end $$;

-- ---------- 2. risposte di una persona ----------
create or replace function interno.dextera_eventi_persona(p_user uuid, p jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); en text := nullif(p ->> 'ente', ''); tutti boolean; lim integer; da timestamptz; a timestamptz; dopo timestamptz;
  res jsonb; tot integer;
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  tutti := private.e_admin(u) or private.e_segreteria(u);
  if en is null and not tutti then perform private.solo_segreteria(); end if;
  if en is not null and not tutti then
    perform private.ente_puo(en, 'leggi_studenti');
    if not exists (select 1 from public.dextera_ente_membri m where m.ente_id = en and m.user_id = p_user) then
      raise exception 'non è uno studente dell''ente' using errcode = 'P0001', hint = 'dextera_non_membro';
    end if;
  end if;
  lim := least(greatest(coalesce((p ->> 'limite')::int, 300), 1), 1000);
  begin da := nullif(p ->> 'da', '')::timestamptz; exception when others then da := null; end;
  begin a := nullif(p ->> 'a', '')::timestamptz; exception when others then a := null; end;
  begin dopo := nullif(p ->> 'dopo', '')::timestamptz; exception when others then dopo := null; end;
  with f as (
    select e.* from public.dextera_eventi e
     where e.user_id = p_user
       and (en is null or e.ente = en)
       and (nullif(p ->> 'galassia', '') is null or e.galassia = p ->> 'galassia')
       and (nullif(p ->> 'satellite', '') is null or e.satellite = p ->> 'satellite')
       and (nullif(p ->> 'attivita', '') is null or e.attivita = p ->> 'attivita')
       and (nullif(p ->> 'prova', '') is null or e.contesto ->> 'prova' = p ->> 'prova' or e.oggetto = 'prova.' || (p ->> 'prova'))
       and (da is null or e.quando >= da) and (a is null or e.quando < a))
  select (select count(*) from f),
         coalesce((select jsonb_agg(to_jsonb(x) - 'user_id' - 'ricevuto' order by x.quando desc)
                     from (select * from f where dopo is null or f.quando < dopo order by f.quando desc limit lim) x), '[]'::jsonb)
    into tot, res;
  perform private.registra('eventi_letti', u, p_user, jsonb_build_object('ente', en, 'filtri', p - 'limite' - 'dopo', 'righe', jsonb_array_length(res)));
  return jsonb_build_object('totale', tot, 'eventi', res, 'limite', lim);
end $$;
revoke all on function interno.dextera_eventi_persona(uuid, jsonb) from public, anon, authenticated, service_role;
grant execute on function interno.dextera_eventi_persona(uuid, jsonb) to authenticated;
create or replace function public.dextera_eventi_persona(p_user uuid, p jsonb default '{}'::jsonb) returns jsonb
language sql security invoker set search_path = '' as $$ select interno.dextera_eventi_persona(p_user, p) $$;
revoke all on function public.dextera_eventi_persona(uuid, jsonb) from public, anon, authenticated, service_role;
grant execute on function public.dextera_eventi_persona(uuid, jsonb) to authenticated;

-- ---------- 3. statistiche per quesito (almeno 5 persone) ----------
create or replace function interno.dextera_eventi_statistiche(p_ente text, p_galassia text default null, p_giorni integer default 365) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); g integer := least(greatest(coalesce(p_giorni, 365), 1), 3650); res jsonb;
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  if p_ente is null then perform private.solo_segreteria(); else perform private.ente_puo(p_ente, 'vedi'); end if;
  with r as (
    select e.user_id::text chi, e.oggetto, e.risultato from public.dextera_eventi e
     where e.verbo in ('risposto', 'saltato') and e.oggetto is not null and (p_ente is null or e.ente = p_ente)
       and (p_galassia is null or e.galassia = p_galassia) and e.quando >= now() - make_interval(days => g)
    union all
    select x.anon_id::text, x.oggetto, x.risultato from public.dextera_eventi_anon x
     where x.verbo in ('risposto', 'saltato') and x.oggetto is not null and (p_ente is null or x.ente = p_ente)
       and (p_galassia is null or x.galassia = p_galassia) and x.giorno >= (now() - make_interval(days => g))::date),
  q as (
    select oggetto, count(*) n, count(distinct chi) persone, count(*) filter (where (risultato ->> 'giusta')::boolean) giuste,
           count(*) filter (where risultato ->> 'risposta' is null) bianche,
           percentile_cont(0.5) within group (order by nullif(risultato ->> 'ms', '')::numeric) ms
      from r group by oggetto having count(distinct chi) >= 5),
  o as (
    select r.oggetto, r.risultato ->> 'risposta' risposta, count(*) n from r join q on q.oggetto = r.oggetto
     where r.risultato ->> 'risposta' is not null and coalesce(r.risultato ->> 'tipo', 'scelta') in ('scelta', 'ipotesi', 'risposta')
     group by 1, 2)
  select coalesce(jsonb_agg(jsonb_build_object('oggetto', q.oggetto, 'risposte', q.n, 'persone', q.persone, 'giuste', q.giuste, 'bianche', q.bianche,
           'ms_mediano', round(q.ms), 'per_opzione', coalesce((select jsonb_object_agg(o.risposta, o.n) from o where o.oggetto = q.oggetto), '{}'::jsonb))
           order by (q.giuste::numeric / greatest(q.n, 1)), q.n desc), '[]'::jsonb)
    into res from q;
  return jsonb_build_object('quesiti', res, 'minimo_persone', 5, 'giorni', g);
end $$;
revoke all on function interno.dextera_eventi_statistiche(text, text, integer) from public, anon, authenticated, service_role;
grant execute on function interno.dextera_eventi_statistiche(text, text, integer) to authenticated;
create or replace function public.dextera_eventi_statistiche(p_ente text, p_galassia text default null, p_giorni integer default 365) returns jsonb
language sql security invoker set search_path = '' as $$ select interno.dextera_eventi_statistiche(p_ente, p_galassia, p_giorni) $$;
revoke all on function public.dextera_eventi_statistiche(text, text, integer) from public, anon, authenticated, service_role;
grant execute on function public.dextera_eventi_statistiche(text, text, integer) to authenticated;

commit;
