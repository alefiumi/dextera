-- Registro delle risposte e delle azioni dello studente (fase G1 di docs/corso-standard-aba/piano-gamification-tracciamento.md).
-- Ogni risposta (opzione scelta, ordine in cui erano mostrate le opzioni, giusta o no, testo scritto, valore Likert, tempo, indizi, tentativo),
-- ogni scheda vista, video aperto, «Collegati» alla live, inizio e fine di ogni attività: una riga, in un formato vicino a xAPI. Servono allo
-- studio del metodo, alle statistiche e alla futura didattica adattiva (nessuna decisione automatica sullo studente).
-- L'app tiene una coda sul telefono (dextera-eventi) e invia a blocchi con upsert che ignora i doppioni (id fatto dal telefono).
-- Si leggono e si aggiungono solo le proprie righe; niente modifiche né cancellazioni dall'app. Limite: 5000 righe al giorno a persona,
-- risultato e contesto fino a 8000 caratteri. Una data nel futuro diventa adesso; una più vecchia di 30 giorni si rifiuta.
-- Lettura per lo staff dell'ente e per gli amministratori, e anonimizzazione dopo 1 anno di inattività: fase G2 (file successivo).
-- Fino alla G2 le righe si cancellano con l'account.
-- Da applicare dopo aver pubblicato l'app 0.237.0 (senza il file l'app tiene la coda sul telefono, fino a 2000 eventi). Si può rieseguire.

begin;

create table if not exists public.dextera_eventi (
  id         uuid primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  quando     timestamptz not null default now(),
  ricevuto   timestamptz not null default now(),
  sessione   uuid,
  verbo      text not null check (verbo in ('risposto', 'visto', 'iniziato', 'finito', 'saltato', 'aperto', 'scritto')),
  attivita   text not null check (attivita ~ '^[a-z0-9-]{1,30}$'),
  oggetto    text check (oggetto is null or char_length(oggetto) <= 160),
  ente       text check (ente is null or ente ~ '^[a-z0-9-]{1,40}$'),
  galassia   text check (galassia is null or galassia ~ '^[a-z0-9-]{1,40}$'),
  corso      text check (corso is null or corso ~ '^[a-z0-9-]{1,40}$'),
  satellite  text check (satellite is null or char_length(satellite) <= 60),
  passo      text check (passo is null or char_length(passo) <= 80),
  risultato  jsonb not null default '{}'::jsonb check (jsonb_typeof(risultato) = 'object' and octet_length(risultato::text) <= 8000),
  contesto   jsonb not null default '{}'::jsonb check (jsonb_typeof(contesto) = 'object' and octet_length(contesto::text) <= 2000),
  app        text check (app is null or char_length(app) <= 20)
);
create index if not exists dextera_eventi_utente on public.dextera_eventi (user_id, quando);
create index if not exists dextera_eventi_oggetto on public.dextera_eventi (oggetto);
create index if not exists dextera_eventi_galassia on public.dextera_eventi (galassia, quando);
create index if not exists dextera_eventi_ente on public.dextera_eventi (ente, quando);
alter table public.dextera_eventi enable row level security;
revoke all on public.dextera_eventi from public, anon, authenticated;
grant select, insert on public.dextera_eventi to authenticated;

drop policy if exists "eventi: si legge il proprio" on public.dextera_eventi;
drop policy if exists "eventi: si aggiunge il proprio" on public.dextera_eventi;
create policy "eventi: si legge il proprio" on public.dextera_eventi
  for select to authenticated using (user_id = (select auth.uid()));
create policy "eventi: si aggiunge il proprio" on public.dextera_eventi
  for insert to authenticated with check (user_id = (select auth.uid()));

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
  return new;
end $$;
revoke all on function private.eventi_controllo() from public, anon, authenticated;
drop trigger if exists eventi_controllo on public.dextera_eventi;
create trigger eventi_controllo before insert on public.dextera_eventi
  for each row execute function private.eventi_controllo();

commit;
