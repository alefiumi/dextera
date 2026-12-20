-- Dextera v0.277.0 – Livello 1 senza docente, fase di codice 5 (docs/senza-docente/promemoria.md): giorni e ora di studio.
-- Chi studia con l'offerta «senza docente» sceglie i giorni della settimana e l'ora di studio; l'app manda i promemoria da lì (notifiche
-- dentro l'app, nessun servizio esterno). La scelta sta anche sul dispositivo (funziona offline); questa tabella la porta sugli altri
-- dispositivi della persona (vince la modifica più recente).
--   - una riga per persona; la legge, la scrive e la cancella solo lei (RLS sul suo user_id; nessuno staff la legge);
--   - giorni = numeri 1–7 (1 = lunedì), ora = 'HH:MM' (ora locale del dispositivo), saltato = «Non ora» (nessun promemoria);
--   - si cancella con l'account (on delete cascade su auth.users); compare in «Scarica i miei dati».
-- Trigger private.ritmo_controllo: giorni senza doppioni e in ordine, data nel futuro → adesso. Nessuna funzione chiamabile dall'app.
-- Da applicare dopo la pubblicazione dell'app 0.277.0 (senza il file l'app tiene la scelta solo sul dispositivo). Si può rieseguire.
begin;

create table if not exists public.dextera_ritmo (
  user_id       uuid primary key references auth.users (id) on delete cascade,
  giorni        smallint[] not null default '{}' check (cardinality(giorni) <= 7 and giorni <@ array[1,2,3,4,5,6,7]::smallint[]),
  ora           text check (ora is null or ora ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  saltato       boolean not null default false,
  aggiornato_il timestamptz not null default now()
);
alter table public.dextera_ritmo enable row level security;
revoke all on public.dextera_ritmo from public, anon, authenticated;
grant select, insert, update (giorni, ora, saltato, aggiornato_il), delete on public.dextera_ritmo to authenticated;

drop policy if exists "ritmo: si legge il proprio" on public.dextera_ritmo;
drop policy if exists "ritmo: si aggiunge il proprio" on public.dextera_ritmo;
drop policy if exists "ritmo: si cambia il proprio" on public.dextera_ritmo;
drop policy if exists "ritmo: si cancella il proprio" on public.dextera_ritmo;
create policy "ritmo: si legge il proprio" on public.dextera_ritmo
  for select to authenticated using (user_id = (select auth.uid()));
create policy "ritmo: si aggiunge il proprio" on public.dextera_ritmo
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "ritmo: si cambia il proprio" on public.dextera_ritmo
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "ritmo: si cancella il proprio" on public.dextera_ritmo
  for delete to authenticated using (user_id = (select auth.uid()));

-- private.ritmo_controllo(): chiamata solo dal trigger (nessun permesso di esecuzione agli utenti). Toglie i doppioni dei giorni e li
-- mette in ordine, riporta a adesso una data nel futuro. Scrive solo la riga che arriva.
create or replace function private.ritmo_controllo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.giorni := coalesce((select array_agg(distinct g order by g) from unnest(new.giorni) g), '{}'::smallint[]);
  if new.aggiornato_il is null or new.aggiornato_il > now() then new.aggiornato_il := now(); end if;
  return new;
end $$;
revoke all on function private.ritmo_controllo() from public, anon, authenticated;
drop trigger if exists ritmo_controllo on public.dextera_ritmo;
create trigger ritmo_controllo before insert or update on public.dextera_ritmo
  for each row execute function private.ritmo_controllo();

commit;

notify pgrst, 'reload schema';
