-- Dextera: notifiche (v0.106.0). Decisioni dell'autore (01/12/2026): campanella in alto con la pagina delle notifiche; per ora solo
-- dentro l'app (niente push); tutte le notifiche: traguardi, studio, gruppi, amici, errori, amministratore e sistema; quelle che
-- arrivano da altri le scrive il server in una tabella, così si vedono su tutti i dispositivi e si segnano lette ovunque.
--   dextera_notifiche  una riga per notifica e persona. La legge, la segna letta e la cancella solo la persona. L'app scrive le sue
--                      (traguardi, studio, voto aperto, errori della sincronizzazione…) con una chiave: la stessa chiave da due
--                      dispositivi vale una volta sola. Le altre le scrive il server (da_server = true) con i trigger qui sotto:
--                      richieste e amicizie accettate, sfide d'equipaggio, annunci di casate ed equipaggi, capi eletti, contenuti
--                      nascosti o rimossi dopo le segnalazioni, esito delle segnalazioni di errore, proposte dei docenti decise,
--                      azzeramenti, ruolo nel gestionale, accessi ai contenuti, messaggi dell'amministratore.
--                      Si tengono 90 giorni e al massimo 300 per persona.
--   dextera_avvisi     messaggi mandati dagli amministratori dal gestionale (a tutti o a una persona): storico.
--   dextera_admin_avviso(dest, titolo, testo), dextera_admin_avvisi()  per il gestionale (solo amministratori).
-- Nessuna tabella esistente cambia: solo trigger nuovi (dopo le modifiche, non le bloccano mai). Si applica DOPO aver pubblicato
-- l'app 0.106.0 (le app di prima non leggono niente di questo file). Si può rieseguire.

begin;

-- ---------- 1. tabelle ----------
create table if not exists public.dextera_notifiche (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tipo       text not null check (tipo ~ '^[a-z][a-z0-9_-]{1,30}$'),
  gruppo     text not null check (gruppo in ('traguardi', 'studio', 'gruppi', 'amici', 'errori', 'admin', 'sistema')),
  titolo     text not null check (char_length(titolo) between 1 and 140),
  testo      text check (testo is null or char_length(testo) <= 600),
  link       jsonb check (link is null or (jsonb_typeof(link) = 'object' and octet_length(link::text) <= 400)),
  chiave     text check (chiave is null or chiave ~ '^[A-Za-z0-9:._-]{1,120}$'),
  da_server  boolean not null default false,
  creata_il  timestamptz not null default now(),
  letta_il   timestamptz
);
create unique index if not exists dextera_notifiche_chiave on public.dextera_notifiche (user_id, chiave);
create index if not exists dextera_notifiche_utente on public.dextera_notifiche (user_id, creata_il desc);
alter table public.dextera_notifiche enable row level security;
revoke all on public.dextera_notifiche from public, anon, authenticated;
grant select, delete on public.dextera_notifiche to authenticated;
grant insert (id, user_id, tipo, gruppo, titolo, testo, link, chiave) on public.dextera_notifiche to authenticated;
grant update (letta_il) on public.dextera_notifiche to authenticated;
drop policy if exists "notifiche: si leggono le proprie" on public.dextera_notifiche;
drop policy if exists "notifiche: l'app scrive le proprie" on public.dextera_notifiche;
drop policy if exists "notifiche: si segnano lette le proprie" on public.dextera_notifiche;
drop policy if exists "notifiche: si cancellano le proprie" on public.dextera_notifiche;
create policy "notifiche: si leggono le proprie" on public.dextera_notifiche
  for select to authenticated using (user_id = (select auth.uid()));
-- l'app non può scrivere notifiche degli amici né dell'amministratore, né fingersi il server
create policy "notifiche: l'app scrive le proprie" on public.dextera_notifiche
  for insert to authenticated with check (user_id = (select auth.uid()) and not da_server
    and gruppo in ('traguardi', 'studio', 'gruppi', 'errori', 'sistema') and chiave is not null);
create policy "notifiche: si segnano lette le proprie" on public.dextera_notifiche
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "notifiche: si cancellano le proprie" on public.dextera_notifiche
  for delete to authenticated using (user_id = (select auth.uid()));

create table if not exists public.dextera_avvisi (
  id           uuid primary key default gen_random_uuid(),
  titolo       text not null check (char_length(titolo) between 1 and 140),
  testo        text check (testo is null or char_length(testo) <= 600),
  destinatario uuid references auth.users (id) on delete cascade,   -- null = a tutti
  inviato_da   uuid references auth.users (id) on delete set null,
  inviato_il   timestamptz not null default now(),
  persone      integer not null default 0
);
create index if not exists dextera_avvisi_dest on public.dextera_avvisi (destinatario);
create index if not exists dextera_avvisi_da on public.dextera_avvisi (inviato_da);
alter table public.dextera_avvisi enable row level security;
revoke all on public.dextera_avvisi from public, anon, authenticated;

-- ---------- 2. controlli e pulizia ----------
-- prima di ogni riga: dall'app al massimo 200 notifiche in 24 ore e mai da_server; si tolgono le vecchie (90 giorni, 300 per persona)
create or replace function private.notifica_controllo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(current_setting('dextera.notifica', true), '') <> '1' then
    new.da_server := false; new.creata_il := now(); new.letta_il := null;
    if (select count(*) from public.dextera_notifiche n where n.user_id = new.user_id and n.creata_il > now() - interval '1 day'
          and not n.da_server) >= 200 then
      raise exception 'troppe notifiche' using errcode = 'P0001', hint = 'dextera_troppe';
    end if;
  end if;
  delete from public.dextera_notifiche n where n.user_id = new.user_id and n.creata_il < now() - interval '90 days';
  delete from public.dextera_notifiche n where n.id in (
    select x.id from public.dextera_notifiche x where x.user_id = new.user_id order by x.creata_il desc offset 299);
  return new;
end $$;
drop trigger if exists notifica_controllo on public.dextera_notifiche;
create trigger notifica_controllo before insert on public.dextera_notifiche for each row execute function private.notifica_controllo();
-- chi segna letta può cambiare solo letta_il (il grant lo garantisce già): una data nel futuro torna a oggi
create or replace function private.notifica_letta() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.letta_il is not null and new.letta_il > now() then new.letta_il := now(); end if;
  return new;
end $$;
drop trigger if exists notifica_letta on public.dextera_notifiche;
create trigger notifica_letta before update on public.dextera_notifiche for each row execute function private.notifica_letta();

-- scrive una notifica dal server (la stessa chiave per la stessa persona vale una volta sola); niente per gli account in cancellazione
create or replace function private.notifica(u uuid, p_tipo text, p_gruppo text, p_titolo text, p_testo text, p_link jsonb, p_chiave text)
returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if u is null or exists (select 1 from public.profiles p where p.id = u and p.deleted_at is not null) then return 0; end if;
  perform set_config('dextera.notifica', '1', true);
  insert into public.dextera_notifiche (user_id, tipo, gruppo, titolo, testo, link, chiave, da_server)
  values (u, p_tipo, p_gruppo, left(p_titolo, 140), left(p_testo, 600), p_link, left(p_chiave, 120), true)
  on conflict (user_id, chiave) do nothing;
  get diagnostics n = row_count;
  perform set_config('dextera.notifica', '', true);
  return n;
end $$;
-- nome da mostrare (nome utente, altrimenti «Qualcuno»)
create or replace function private.chi(u uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((select p.username from public.profiles p where p.id = u), 'Qualcuno')
$$;

-- ---------- 3. notifiche dagli eventi ----------
-- amici: richiesta ricevuta, richiesta accettata
create or replace function private.notifica_amici() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' and new.status = 'pending' then
    perform private.notifica(new.friend_id, 'amico-richiesta', 'amici', private.chi(new.user_id) || ' vuole essere tuo amico',
      'Accetta o rifiuta nella Flotta, vista Amici.', '{"tab":"soc","fleet":"amici"}'::jsonb, 'amr:' || new.user_id);
  elsif tg_op = 'UPDATE' and new.status = 'accepted' and old.status is distinct from 'accepted' then
    perform private.notifica(new.user_id, 'amico-accettato', 'amici', private.chi(new.friend_id) || ' ha accettato la tua amicizia',
      'Ora vi vedete nella classifica degli amici.', '{"tab":"soc","fleet":"amici"}'::jsonb, 'ama:' || new.friend_id);
  end if;
  return null;
end $$;
drop trigger if exists notifica_amici on public.friendships;
create trigger notifica_amici after insert or update of status on public.friendships
  for each row execute function private.notifica_amici();

-- sfida lanciata nell'equipaggio: agli altri membri
create or replace function private.notifica_sfida() returns trigger
language plpgsql security definer set search_path = '' as $$
declare c record;
begin
  select nome into c from public.crews where id = new.crew_id;
  perform private.notifica(m.user_id, 'sfida', 'gruppi', 'Nuova sfida in ' || coalesce(c.nome, 'equipaggio'),
    private.chi(new.autore) || ' ha lanciato una sfida su 5 strutture: rispondi nella Flotta.',
    jsonb_build_object('tab', 'soc', 'fleet', 'equipaggi'), 'sfida:' || new.id)
  from public.crew_members m where m.crew_id = new.crew_id and m.user_id <> new.autore;
  return null;
end $$;
drop trigger if exists notifica_sfida on public.crew_challenges;
create trigger notifica_sfida after insert on public.crew_challenges for each row execute function private.notifica_sfida();

-- annuncio nuovo di una casata o di un equipaggio: ai membri (non a chi l'ha scritto)
create or replace function private.notifica_annuncio() returns trigger
language plpgsql security definer set search_path = '' as $$
declare g text; f text;
begin
  if new.annuncio is null or new.annuncio is not distinct from old.annuncio then return null; end if;
  if new.casata is not null then
    select nome into g from public.constellations where id = new.casata; f := 'casate';
    perform private.notifica(u, 'annuncio', 'gruppi', 'Annuncio in ' || coalesce(g, 'casata'), left(new.annuncio, 280),
      jsonb_build_object('tab', 'soc', 'fleet', f), 'ann:' || new.id || ':' || extract(epoch from coalesce(new.annuncio_il, now()))::bigint)
    from private.membri_casata(new.casata) u where u is distinct from new.annuncio_da;
  else
    select nome into g from public.crews where id = new.crew_id; f := 'equipaggi';
    perform private.notifica(m.user_id, 'annuncio', 'gruppi', 'Annuncio in ' || coalesce(g, 'equipaggio'), left(new.annuncio, 280),
      jsonb_build_object('tab', 'soc', 'fleet', f), 'ann:' || new.id || ':' || extract(epoch from coalesce(new.annuncio_il, now()))::bigint)
    from public.crew_members m where m.crew_id = new.crew_id and m.user_id is distinct from new.annuncio_da;
  end if;
  return null;
end $$;
drop trigger if exists notifica_annuncio on public.dextera_bacheche;
create trigger notifica_annuncio after update of annuncio on public.dextera_bacheche
  for each row execute function private.notifica_annuncio();

-- capo e vice eletti: a tutti i membri della casata, con una riga a parte per gli eletti
create or replace function private.notifica_capi() returns trigger
language plpgsql security definer set search_path = '' as $$
declare g text; t text;
begin
  select nome into g from public.constellations where id = new.constellation_id;
  t := 'Capo: ' || private.chi(new.capo) || case when new.vice is not null then ' · vice: ' || private.chi(new.vice) else '' end
       || case when new.parita then ' (parità decisa a sorte)' else '' end || '.';
  perform private.notifica(u, case when u = new.capo then 'eletto-capo' when u = new.vice then 'eletto-vice' else 'voto-esito' end, 'gruppi',
    case when u = new.capo then 'Sei il nuovo capo di ' || coalesce(g, 'casata') || '!'
         when u = new.vice then 'Sei il nuovo vice di ' || coalesce(g, 'casata') || '!'
         else 'Voto chiuso in ' || coalesce(g, 'casata') end,
    t, jsonb_build_object('tab', 'soc', 'fleet', 'casate'), 'capi:' || new.constellation_id || ':' || new.stagione)
  from private.membri_casata(new.constellation_id) u;
  return null;
end $$;
drop trigger if exists notifica_capi on public.dextera_capi;
create trigger notifica_capi after insert on public.dextera_capi for each row execute function private.notifica_capi();

-- contenuto segnalato: all'autore quando viene nascosto, rimosso o rimesso
create or replace function private.notifica_moderazione() returns trigger
language plpgsql security definer set search_path = '' as $$
declare u uuid := coalesce(new.autore, new.utente);
        w text := case new.tipo when 'annuncio' then 'Il tuo annuncio' when 'banner' then 'Il tuo banner' else 'La tua foto di copertina' end;
begin
  if new.stato is not distinct from old.stato then return null; end if;
  if new.stato = 'nascosto' then
    perform private.notifica(u, 'moderazione', 'sistema', w || ' è nascosto', 'Due persone l''hanno segnalato: un amministratore lo controllerà.',
      null, 'mod:' || new.id || ':n');
  elsif new.stato = 'rimosso' then
    perform private.notifica(u, 'moderazione', 'sistema', w || ' è stato rimosso', 'Un amministratore l''ha tolto dopo le segnalazioni: non si può rimettere uguale.',
      null, 'mod:' || new.id || ':r');
  elsif new.stato = 'approvato' and old.stato = 'nascosto' then
    perform private.notifica(u, 'moderazione', 'sistema', w || ' è di nuovo visibile', 'Un amministratore l''ha controllato e approvato.',
      null, 'mod:' || new.id || ':a');
  end if;
  return null;
end $$;
drop trigger if exists notifica_moderazione on public.dextera_moderazione;
create trigger notifica_moderazione after update of stato on public.dextera_moderazione
  for each row execute function private.notifica_moderazione();

-- segnalazione di errore decisa: a chi l'ha mandata, con la nota dell'amministratore. Alla fine della transazione (la nota si
-- scrive dopo lo stato, nella stessa funzione del gestionale)
create or replace function private.notifica_errore() returns trigger
language plpgsql security definer set search_path = '' as $$
declare n text; s text;
begin
  select stato into s from public.error_reports where id = new.id;
  if s is null or s = 'aperta' or s is not distinct from old.stato then return null; end if;
  select nota into n from public.dextera_admin_note where tipo = 'errore' and rif = new.id;
  perform private.notifica(new.user_id, 'errore-esito', 'errori',
    case when s = 'corretta' then '✅ Grazie: l''errore che hai segnalato è stato corretto' else 'La tua segnalazione è stata controllata' end,
    case when s = 'corretta' then 'La correzione arriva nell''app con i prossimi contenuti.' else 'Il dato è risultato giusto.' end
      || case when n is not null then ' Nota: ' || left(n, 400) else '' end,
    null, 'err:' || new.id || ':' || s);
  return null;
end $$;
drop trigger if exists notifica_errore on public.error_reports;
create constraint trigger notifica_errore after update of stato on public.error_reports deferrable initially deferred
  for each row execute function private.notifica_errore();

-- proposta di un docente decisa
create or replace function private.notifica_revisione() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.stato not in ('accettata', 'respinta') or new.stato is not distinct from old.stato then return null; end if;
  perform private.notifica(new.docente, 'revisione', 'sistema',
    case when new.stato = 'accettata' then 'Proposta accettata: ' else 'Proposta non accettata: ' end || left(new.dato, 100),
    case when new.nota_admin is not null then 'Nota: ' || left(new.nota_admin, 400) else null end,
    null, 'rev:' || new.id || ':' || new.stato);
  return null;
end $$;
drop trigger if exists notifica_revisione on public.content_reviews;
create trigger notifica_revisione after update of stato on public.content_reviews
  for each row execute function private.notifica_revisione();

-- azzeramento dei progressi fatto da un amministratore
create or replace function private.notifica_azzeramento() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.notifica(new.user_id, 'azzeramento', 'admin',
    case when new.ambito = 'tutto' then 'Un amministratore ha azzerato i tuoi progressi'
         else 'Un amministratore ha azzerato i progressi del percorso ' || new.ambito end,
    'Il telefono li cancella alla prossima sincronizzazione.', '{"tab":"prog"}'::jsonb, 'azz:' || new.id);
  return null;
end $$;
drop trigger if exists notifica_azzeramento on public.dextera_azzeramenti;
create trigger notifica_azzeramento after insert on public.dextera_azzeramenti
  for each row execute function private.notifica_azzeramento();

-- ruolo nel gestionale dato o cambiato
create or replace function private.notifica_ruolo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.ruolo is not distinct from old.ruolo then return null; end if;
  perform private.notifica(new.user_id, 'ruolo', 'admin',
    case when new.ruolo = 'admin' then 'Sei amministratore di Dextera' else 'Sei docente revisore di Dextera' end,
    case when new.ruolo = 'admin' then 'Il gestionale è nella pagina admin/.' else 'Puoi verificare i dati dalla pagina revisione/ con il tuo account.' end,
    null, 'ruolo:' || new.ruolo || ':' || extract(epoch from now())::bigint);
  return null;
end $$;
drop trigger if exists notifica_ruolo on public.staff_role;
create trigger notifica_ruolo after insert or update of ruolo on public.staff_role
  for each row execute function private.notifica_ruolo();

-- accesso a contenuti di studio dato
create or replace function private.notifica_accesso() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.notifica(new.user_id, 'accesso', 'admin',
    'Nuovi contenuti sbloccati: ' || coalesce((select p.nome from public.products p where p.id = new.prodotto), new.prodotto),
    'Li trovi nei riquadri «Studia» del Percorso' || case when new.al is not null then ', fino al ' || to_char(new.al, 'DD/MM/YYYY') else '' end || '.',
    '{"tab":"path"}'::jsonb, 'acc:' || new.id);
  return null;
end $$;
drop trigger if exists notifica_accesso on public.entitlements;
create trigger notifica_accesso after insert on public.entitlements
  for each row execute function private.notifica_accesso();

-- ---------- 4. messaggi dell'amministratore ----------
create or replace function public.dextera_admin_avviso(p_dest uuid, p_titolo text, p_testo text) returns integer
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_admin(); t text := btrim(coalesce(p_titolo, '')); x text := nullif(btrim(coalesce(p_testo, '')), '');
        v uuid; n integer := 0;
begin
  if char_length(t) not between 1 and 140 or char_length(coalesce(x, '')) > 600 then
    raise exception 'titolo da 1 a 140 caratteri, testo fino a 600' using errcode = 'P0001', hint = 'dextera_avviso';
  end if;
  if p_dest is not null and not exists (select 1 from public.profiles p where p.id = p_dest and p.deleted_at is null) then
    raise exception 'persona inesistente' using errcode = 'P0001', hint = 'dextera_utente';
  end if;
  insert into public.dextera_avvisi (titolo, testo, destinatario, inviato_da) values (t, x, p_dest, a) returning id into v;
  select coalesce(sum(private.notifica(p.id, 'messaggio', 'admin', t, x, null, 'avv:' || v)), 0) into n
    from public.profiles p where p.deleted_at is null and (p_dest is null or p.id = p_dest);
  update public.dextera_avvisi set persone = n where id = v;
  return n;
end $$;
create or replace function public.dextera_admin_avvisi() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.solo_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'titolo', v.titolo, 'testo', v.testo, 'dest', v.destinatario,
      'dest_nome', case when v.destinatario is null then null else private.chi(v.destinatario) end, 'da', private.chi(v.inviato_da),
      'il', v.inviato_il, 'persone', v.persone,
      'lette', (select count(*) from public.dextera_notifiche n where n.chiave = 'avv:' || v.id and n.letta_il is not null))
      order by v.inviato_il desc) from (select * from public.dextera_avvisi order by inviato_il desc limit 50) v), '[]'::jsonb);
end $$;

-- ---------- 5. permessi ----------
revoke all on function private.notifica_controllo(), private.notifica_letta(), private.notifica(uuid, text, text, text, text, jsonb, text),
  private.chi(uuid), private.notifica_amici(), private.notifica_sfida(), private.notifica_annuncio(), private.notifica_capi(),
  private.notifica_moderazione(), private.notifica_errore(), private.notifica_revisione(), private.notifica_azzeramento(),
  private.notifica_ruolo(), private.notifica_accesso() from public, anon, authenticated;
revoke all on function public.dextera_admin_avviso(uuid, text, text), public.dextera_admin_avvisi() from public, anon, authenticated;
grant execute on function public.dextera_admin_avviso(uuid, text, text), public.dextera_admin_avvisi() to authenticated;

commit;
