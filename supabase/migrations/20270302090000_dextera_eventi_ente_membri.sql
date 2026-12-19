-- Registro delle risposte: l'ente di un evento vale solo per i membri di quell'ente (correzione di G1/G2, 19/12/2026).
-- Problema: dextera_eventi.ente lo scrive l'app (js/eventi.js, contesto da setEventiCtx) e il trigger della G1 ne controllava solo la
-- forma; un iscritto qualsiasi poteva mandare eventi con l'ente di un altro ente e falsare le «Risposte per domanda» del suo cruscotto
-- (dextera_eventi_statistiche). Dati altrui non si leggevano (dextera_eventi_persona controlla già dextera_ente_membri).
-- Scelte:
-- 1. Trigger: se la persona non è in dextera_ente_membri di quell'ente, `ente` diventa null (l'evento resta, per la persona e per le
--    statistiche di Dextera). Si azzera invece di rifiutare: un rifiuto fermerebbe l'invio a blocchi dell'app (upsert di 200 righe) e
--    bloccherebbe la coda di chi è uscito dall'ente con eventi ancora da inviare. Anche lo staff dell'ente (referente, collaboratore…)
--    che non è membro perde l'ente: le statistiche dell'ente sono sugli studenti, non sulle prove dello staff.
-- 2. Pulizia una volta: gli eventi già salvati con un ente di cui la persona non è membro perdono l'ente. Gli eventi anonimi già
--    presenti (dextera_eventi_anon) non si possono più ricondurre a una persona: perdono l'ente anche loro (sono pochi: l'anonimizzazione
--    parte dopo 1 anno o alla cancellazione definitiva dell'account).
-- 3. Statistiche per ente: gli eventi personali contano solo se la persona è oggi membro dell'ente (doppio controllo, vale anche se il
--    trigger venisse tolto); gli eventi anonimi contano con il loro ente, che da questo file in poi è stato controllato all'arrivo.
--    Soglia di 5 persone invariata. Statistiche di Dextera (p_ente null) invariate.
-- Da applicare dopo 20270216090000_dextera_eventi.sql e 20270217090000_dextera_eventi_anon.sql (nessun cambio dell'app). Si può rieseguire.

begin;

-- private.eventi_controllo(): trigger before insert su dextera_eventi (security definer, nessuno lo chiama a mano).
-- Invarianti: ricevuto = adesso; quando mai nel futuro; ente null oppure un ente di cui user_id è membro.
-- Errori: hint dextera_evento_vecchio (più vecchio di 30 giorni), dextera_troppi (5000 al giorno). Legge dextera_ente_membri.
create or replace function private.eventi_controllo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.ricevuto := now();
  if new.quando is null or new.quando > now() then new.quando := now(); end if;
  if new.quando < now() - interval '30 days' then
    raise exception 'evento troppo vecchio' using errcode = 'P0001', hint = 'dextera_evento_vecchio';
  end if;
  if (select count(*) from public.dextera_eventi e where e.user_id = new.user_id and e.ricevuto > now() - interval '1 day') >= 5000 then
    raise exception 'troppi eventi oggi' using errcode = 'P0001', hint = 'dextera_troppi';
  end if;
  if new.ente is not null and not exists (
       select 1 from public.dextera_ente_membri m where m.ente_id = new.ente and m.user_id = new.user_id) then
    new.ente := null;
  end if;
  return new;
end $$;
revoke all on function private.eventi_controllo() from public, anon, authenticated;
drop trigger if exists eventi_controllo on public.dextera_eventi;
create trigger eventi_controllo before insert on public.dextera_eventi
  for each row execute function private.eventi_controllo();

-- pulizia una volta (gli update hanno un where: safeupdate)
update public.dextera_eventi e set ente = null
 where e.ente is not null
   and not exists (select 1 from public.dextera_ente_membri m where m.ente_id = e.ente and m.user_id = e.user_id);
update public.dextera_eventi_anon x set ente = null
 where x.ente is not null and x.anonimo_il <= now();

-- dextera_eventi_statistiche(p_ente, p_galassia, p_giorni): per ogni quesito risposto (verbo risposto o saltato) da almeno 5 persone
-- negli ultimi p_giorni (1–3650, di serie 365): risposte, persone, giuste, bianche, tempo mediano, scelte per opzione.
-- Chi: p_ente null = amministratori e segreteria (private.solo_segreteria, tutti gli eventi); p_ente = chi vede l'ente
-- (private.ente_puo(p_ente, 'vedi')). Con p_ente: eventi personali con ente = p_ente di persone oggi in dextera_ente_membri di p_ente,
-- più eventi anonimi con ente = p_ente. Sola lettura (dextera_eventi, dextera_eventi_anon, dextera_ente_membri); nessun dato personale
-- nella risposta. Errori: 42501 senza accesso; hint dei controlli dei permessi.
-- Ritorna {quesiti: [{oggetto, risposte, persone, giuste, bianche, ms_mediano, per_opzione}], minimo_persone: 5, giorni}.
create or replace function interno.dextera_eventi_statistiche(p_ente text, p_galassia text default null, p_giorni integer default 365) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); g integer := least(greatest(coalesce(p_giorni, 365), 1), 3650); res jsonb;
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  if p_ente is null then perform private.solo_segreteria(); else perform private.ente_puo(p_ente, 'vedi'); end if;
  with r as (
    select e.user_id::text chi, e.oggetto, e.risultato from public.dextera_eventi e
     where e.verbo in ('risposto', 'saltato') and e.oggetto is not null
       and (p_ente is null or (e.ente = p_ente and exists (
             select 1 from public.dextera_ente_membri m where m.ente_id = p_ente and m.user_id = e.user_id)))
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
-- ponte in public (blindatura): stessa firma, security invoker, solo authenticated
create or replace function public.dextera_eventi_statistiche(p_ente text, p_galassia text default null, p_giorni integer default 365) returns jsonb
language sql security invoker set search_path = '' as $$ select interno.dextera_eventi_statistiche(p_ente, p_galassia, p_giorni) $$;
revoke all on function public.dextera_eventi_statistiche(text, text, integer) from public, anon, authenticated, service_role;
grant execute on function public.dextera_eventi_statistiche(text, text, integer) to authenticated;

commit;
