-- Dextera v0.210.0: cruscotto dell'ente (scelte dell'autore del 16/12/2026: la Panoramica dell'ente è la dashboard dei corsi con grafici e dati
-- utili; i dati dell'ente, cioè codice, link e contratto, vanno in una voce a sé).
-- Una funzione sola, in lettura: interno.dextera_ente_cruscotto(p_ente, p_giorni). Conta solo i membri dell'ente e solo le galassie dell'ente.
-- Chi la vede: tutto lo staff dell'ente (permesso 'vedi'), amministratori e segreteria. I dati per persona (nomi) solo a chi legge gli studenti
-- ('leggi_studenti'); incassi solo a chi ha 'pagamenti' con gli incassi accesi nel contratto, e ad amministratori e segreteria.
-- Fonti: esperienza del giorno fleet_days.xp_tutto; attività come nel cruscotto di Dextera (partite, flotta, passi fatti); avanzamento
-- path_progress e dextera_percorsi_xp; «da ripassare» = strutture e domande che i membri hanno sbagliato di recente (review_items con
-- intervallo 0: un errore riporta il ripasso a un giorno). Da applicare dopo aver pubblicato l'app 0.210.0. Si può rieseguire.

begin;

-- come private.ente_puo, ma dice sì o no invece di fermarsi
create or replace function private.ente_puo_b(p_ente text, p text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); r text;
  f text := case p when 'offerta' then 'offerta' when 'casate' then 'casate' when 'badge' then 'badge' when 'classi' then 'classi'
                   when 'pagamenti' then 'incassi' end;
begin
  if u is null then return false; end if;
  if private.e_admin(u) or private.e_segreteria(u) then return true; end if;
  select ruolo into r from public.dextera_ente_staff where ente_id = p_ente and user_id = u;
  return r is not null and private.ente_ruolo_puo(r, p) and (f is null or private.ente_funzione(p_ente, f));
end $$;
revoke all on function private.ente_puo_b(text, text) from public, anon, authenticated;

create or replace function interno.dextera_ente_cruscotto(p_ente text, p_giorni integer default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare a uuid := private.ente_puo(p_ente, 'vedi'); o date := private.oggi(); n integer := least(greatest(coalesce(p_giorni, 30), 7), 90);
  d0 date; e public.dextera_enti; leggi boolean := private.ente_puo_b(p_ente, 'leggi_studenti');
  soldi boolean := private.ente_puo_b(p_ente, 'pagamenti');
  r jsonb;
begin
  select * into e from public.dextera_enti where id = p_ente;
  if not found then raise exception 'ente non trovato' using errcode = 'P0001', hint = 'dextera_ente_id'; end if;
  d0 := o - (n - 1);
  with m as (select user_id u from public.dextera_ente_membri where ente_id = p_ente),
       g as (select percorso from public.dextera_ente_percorsi where ente_id = p_ente),
       days as (select generate_series(d0, o, interval '1 day')::date dg),
       xpd as (select f.user_id u, f.giorno dg, f.xp_tutto x from public.fleet_days f join m on m.u = f.user_id where f.giorno between d0 and o),
       att as (select r.user_id u, (r.played_at at time zone 'Europe/Rome')::date dg from public.game_results r join m on m.u = r.user_id
                 where r.played_at >= d0::timestamp at time zone 'Europe/Rome'
               union select u, dg from xpd where x > 0
               union select p.user_id, (p.fatto_il at time zone 'Europe/Rome')::date from public.path_progress p join m on m.u = p.user_id
                 where p.fatto_il >= d0::timestamp at time zone 'Europe/Rome'),
       cls as (select c.id, c.nome, array_agg(s.user_id) filter (where s.user_id is not null) us from public.dextera_classi c
                 left join public.dextera_classe_studenti s on s.classe_id = c.id
                 where c.ente = p_ente and not c.archiviata and c.cestino_il is null group by c.id, c.nome)
  select jsonb_build_object(
    'oggi', o, 'giorni_n', n, 'nome', e.nome, 'posti', e.posti, 'persone', leggi, 'incassi', soldi,
    'membri', (select count(*) from m),
    'attivi_oggi', (select count(*) from public.profiles p join m on m.u = p.id where p.deleted_at is null and p.last_day >= o),
    'attivi7', (select count(*) from public.profiles p join m on m.u = p.id where p.deleted_at is null and p.last_day >= o - 6),
    'attivi30', (select count(*) from public.profiles p join m on m.u = p.id where p.deleted_at is null and p.last_day >= o - 29),
    'xp_periodo', (select coalesce(sum(x), 0) from xpd),
    'giorni', (select coalesce(jsonb_agg(jsonb_build_object('giorno', days.dg,
        'attivi', (select count(distinct att.u) from att where att.dg = days.dg),
        'xp', (select coalesce(sum(x), 0) from xpd where xpd.dg = days.dg)) order by days.dg), '[]'::jsonb) from days),
    'classi', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'studenti', coalesce(cardinality(c.us), 0),
        'xp', (select coalesce(sum(x), 0) from xpd where xpd.u = any (c.us)),
        'attivi7', (select count(distinct att.u) from att where att.u = any (c.us) and att.dg >= o - 6),
        'serie', (select jsonb_agg((select coalesce(sum(x), 0) from xpd where xpd.u = any (c.us) and xpd.dg = days.dg) order by days.dg) from days))
        order by c.nome), '[]'::jsonb) from cls c),
    'galassie', (select coalesce(jsonb_agg(jsonb_build_object('percorso', g.percorso,
        'con_progressi', (select count(distinct p.user_id) from public.path_progress p join m on m.u = p.user_id where p.percorso = g.percorso),
        'satelliti', (select count(*) from public.path_progress p join m on m.u = p.user_id
                      where p.percorso = g.percorso and p.stato = 'acceso' and p.node_id not like '%.%'),
        'passi', (select count(*) from public.path_progress p join m on m.u = p.user_id
                  where p.percorso = g.percorso and p.node_id like '%.%' and p.stato in ('fatto', 'acceso')),
        'xp', (select coalesce(sum(x.xp), 0) from public.dextera_percorsi_xp x join m on m.u = x.user_id where x.percorso = g.percorso))
        order by g.percorso), '[]'::jsonb) from g),
    'ripasso', (select coalesce(jsonb_agg(jsonb_build_object('item', t.item_id, 'persone', t.c) order by t.c desc, t.item_id), '[]'::jsonb)
      from (select v.item_id, count(*) c from public.review_items v join m on m.u = v.user_id where v.intervallo = 0
            group by v.item_id order by count(*) desc, v.item_id limit 15) t),
    'iscrizioni', (select coalesce(jsonb_agg(jsonb_build_object('offerta', t.nome, 'anno', t.anno, 'attive', t.att, 'richieste', t.ric, 'tutte', t.tot)
        order by t.nome), '[]'::jsonb)
      from (select f.nome, f.anno, count(*) filter (where i.stato = 'attiva') att, count(*) filter (where i.stato = 'richiesta') ric, count(*) tot
            from public.dextera_offerte f join public.dextera_iscrizioni i on i.offerta_id = f.id where f.ente = p_ente group by f.id, f.nome, f.anno) t),
    'soldi', case when soldi then (select jsonb_build_object(
        'pagato_cent', coalesce(sum(t.importo_cent) filter (where t.pagata_il is not null), 0),
        'pagato_periodo_cent', coalesce(sum(t.importo_cent) filter (where t.pagata_il >= d0), 0),
        'da_pagare_cent', coalesce(sum(t.importo_cent) filter (where t.pagata_il is null and t.scadenza >= o), 0),
        'scaduto_cent', coalesce(sum(t.importo_cent) filter (where t.pagata_il is null and t.scadenza < o), 0))
      from public.dextera_rate t join public.dextera_iscrizioni i on i.id = t.iscrizione_id join public.dextera_offerte f on f.id = i.offerta_id
      where f.ente = p_ente and i.stato in ('attiva', 'sospesa', 'conclusa')) end,
    'top', case when leggi then (select coalesce(jsonb_agg(jsonb_build_object('id', t.u, 'nome', private.nome(t.u), 'xp', t.xp,
        'serie', (select jsonb_agg((select coalesce(sum(x), 0) from xpd where xpd.u = t.u and xpd.dg = days.dg) order by days.dg) from days))
        order by t.xp desc), '[]'::jsonb)
      from (select u, sum(x) xp from xpd group by u having sum(x) > 0 order by sum(x) desc limit 20) t) end
  ) into r;
  return r;
end $$;

revoke all on function interno.dextera_ente_cruscotto(text, integer) from public, anon, authenticated, service_role;
grant execute on function interno.dextera_ente_cruscotto(text, integer) to authenticated;
create or replace function public.dextera_ente_cruscotto(p_ente text, p_giorni integer default 30) returns jsonb
  language sql stable security invoker set search_path = '' as 'select interno.dextera_ente_cruscotto($1, $2)';
revoke all on function public.dextera_ente_cruscotto(text, integer) from public, anon;
grant execute on function public.dextera_ente_cruscotto(text, integer) to authenticated;

commit;
notify pgrst, 'reload schema';
