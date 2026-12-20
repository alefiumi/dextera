-- Dextera v0.276.0 – «Capire prima di memorizzare», fase 3 (docs/capire-memorizzare/piano.md): immagine dello studente.
-- Sulle voci «dato da ricordare» (fase 2) lo studente scrive la sua immagine per ricordarle; nel ripasso, quando sbaglia, gli torna davanti
-- con l'invito a renderla più assurda e vivida. È un testo personale:
--   - la vede solo lui: RLS sul suo user_id (lettura, scrittura, modifica e cancellazione solo delle proprie righe; nessuno staff la legge);
--   - l'app la tiene anche sul dispositivo (funziona offline) e la manda qui con la sincronizzazione (vince la modifica più recente);
--   - compare in «Scarica i miei dati»; si cancella con l'account (on delete cascade su auth.users).
-- Tabella dextera_immagini (persona, voce = chiave della maestria, testo ≤ 500 caratteri, aggiornata_il). Trigger private.immagini_controllo:
-- testo ripulito (spazi in testa e in coda), vuoto rifiutato (per toglierla si cancella la riga), data nel futuro → adesso, al massimo
-- 3000 immagini a persona (hint dextera_troppe). Nessuna funzione security definer chiamabile dall'app.
-- Da applicare dopo la pubblicazione dell'app 0.276.0 (senza il file l'app tiene le immagini solo sul dispositivo). Si può rieseguire.
begin;

create table if not exists public.dextera_immagini (
  user_id       uuid not null references auth.users (id) on delete cascade,
  voce          text not null check (voce ~ '^[a-z0-9][A-Za-z0-9:._-]{1,159}$'),
  testo         text not null check (char_length(testo) between 1 and 500),
  aggiornata_il timestamptz not null default now(),
  primary key (user_id, voce)
);
alter table public.dextera_immagini enable row level security;
revoke all on public.dextera_immagini from public, anon, authenticated;
grant select, insert, update (testo, aggiornata_il), delete on public.dextera_immagini to authenticated;

drop policy if exists "immagini: si legge la propria" on public.dextera_immagini;
drop policy if exists "immagini: si aggiunge la propria" on public.dextera_immagini;
drop policy if exists "immagini: si cambia la propria" on public.dextera_immagini;
drop policy if exists "immagini: si cancella la propria" on public.dextera_immagini;
create policy "immagini: si legge la propria" on public.dextera_immagini
  for select to authenticated using (user_id = (select auth.uid()));
create policy "immagini: si aggiunge la propria" on public.dextera_immagini
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "immagini: si cambia la propria" on public.dextera_immagini
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "immagini: si cancella la propria" on public.dextera_immagini
  for delete to authenticated using (user_id = (select auth.uid()));

-- private.immagini_controllo(): chiamata solo dal trigger (nessun permesso di esecuzione agli utenti). Pulisce il testo, riporta a
-- adesso una data nel futuro, rifiuta oltre 3000 immagini per persona (hint dextera_troppe). Scrive solo la riga che arriva.
create or replace function private.immagini_controllo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.testo := btrim(new.testo);
  if new.testo = '' then raise exception 'immagine vuota' using errcode = 'P0001', hint = 'dextera_immagine_vuota'; end if;
  if new.aggiornata_il is null or new.aggiornata_il > now() then new.aggiornata_il := now(); end if;
  if tg_op = 'INSERT' and (select count(*) from public.dextera_immagini i where i.user_id = new.user_id) >= 3000 then
    raise exception 'troppe immagini' using errcode = 'P0001', hint = 'dextera_troppe';
  end if;
  return new;
end $$;
revoke all on function private.immagini_controllo() from public, anon, authenticated;
drop trigger if exists immagini_controllo on public.dextera_immagini;
create trigger immagini_controllo before insert or update on public.dextera_immagini
  for each row execute function private.immagini_controllo();

commit;

notify pgrst, 'reload schema';
