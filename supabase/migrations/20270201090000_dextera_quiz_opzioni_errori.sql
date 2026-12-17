-- Dextera v0.214.0: due punti rimasti aperti dopo i rilasci per gli enti del 16-17/12/2026.
--   1. Numero di opzioni dei corsi a quiz: il corso della mappa può avere dati.opzioni (es. [5], [4], [3,4]); il gestionale lo fa scegliere
--      nel modulo del corso e controlla le domande con quel numero (prima solo dai file: LUISS 3 o 4, gli altri 5).
--   2. Errori veri per domanda: tabella answer_counts (per persona e per voce: risposte sbagliate e giuste, contate dall'app a ogni risposta
--      nel percorso, nella Palestra e nelle prove; tra più dispositivi resta il numero più alto, come per XP). Il cruscotto dell'ente legge
--      le voci più sbagliate dai suoi membri con dextera_ente_errori(ente).
-- Da applicare dopo aver pubblicato l'app 0.214.0 (l'app di prima non usa né l'una né l'altra cosa). Si può rieseguire.

begin;

-- 1. «opzioni» tra i campi di un corso della mappa
create or replace function private.nodo_campi(p_ambito text, p_tipo text) returns text[]
language sql immutable set search_path = '' as $$
  select case
    when p_ambito = 'catalogo' then array['nome', 'descrizione', 'nascosto', 'bozza', 'ordine', 'riservato', 'solo_enti', 'vetrina', 'ente']
    when p_ambito = 'domande' then array['passo', 'd', 'o', 'x', 'c', 's', 'u']
    when p_ambito = 'casi' then array['clues', 'a', 'opts', 'r', 'mid', 'bid', 'ente']
    when p_ambito <> 'mappa' then array['genitore', 'ordine', 'passi', 'caso', 'esame', 'ospite_di']
    when p_tipo = 'corso' then array['nome', 'modulo', 'quiz', 'in_arrivo', 'nota', 'fonte', 'ente', 'opzioni']
    when p_tipo = 'pianeta' then array['nome', 'genitore', 'titolo', 'domande_test']
    when p_tipo = 'satellite' then array['nome', 'genitore', 'ordine', 'programma']
    else array['nome', 'genitore', 'n', 'tipo', 'aspetto', 'domande', 'giochi', 'strutture', 'salta', 'senza_figura', 'casi',
               'non_3d', 'solo_2d', 'solo_3d']
  end
$$;

-- opzioni ben formate: da 1 a 3 numeri diversi tra 2 e 6 (null = toglie il campo)
create or replace function private.opzioni_ok() returns trigger
language plpgsql set search_path = '' as $$
declare o jsonb := new.dati -> 'opzioni';
begin
  if new.ambito = 'mappa' and new.tipo = 'corso' and o is not null and jsonb_typeof(o) <> 'null' then
    if jsonb_typeof(o) <> 'array' or jsonb_array_length(o) not between 1 and 3
       or exists (select 1 from jsonb_array_elements(o) x where jsonb_typeof(x) <> 'number' or (x #>> '{}')::numeric not in (2, 3, 4, 5, 6))
       or (select count(distinct x) from jsonb_array_elements(o) x) <> jsonb_array_length(o) then
      raise exception 'opzioni non valide' using errcode = 'P0001', hint = 'dextera_opzioni';
    end if;
  end if;
  return new;
end $$;
revoke all on function private.opzioni_ok() from public, anon, authenticated;
drop trigger if exists opzioni_ok on public.nodes;
create trigger opzioni_ok before insert or update on public.nodes for each row execute function private.opzioni_ok();

-- 2. risposte sbagliate e giuste per voce
create table if not exists public.answer_counts (
  user_id       uuid not null references auth.users (id) on delete cascade,
  item_id       text not null check (char_length(item_id) <= 110 and item_id ~ '^[a-z]{1,2}\.[a-z0-9._-]{1,100}$'),
  errori        integer not null default 0 check (errori between 0 and 1000000),
  giuste        integer not null default 0 check (giuste between 0 and 1000000),
  aggiornato_il timestamptz not null default now(),
  primary key (user_id, item_id)
);
alter table public.answer_counts enable row level security;
revoke all on public.answer_counts from public, anon, authenticated;
grant select, insert, delete on public.answer_counts to authenticated;
grant update (user_id, item_id, errori, giuste) on public.answer_counts to authenticated;

drop policy if exists "risposte: si legge il proprio" on public.answer_counts;
drop policy if exists "risposte: si aggiunge il proprio" on public.answer_counts;
drop policy if exists "risposte: si modifica il proprio" on public.answer_counts;
drop policy if exists "risposte: si cancella il proprio" on public.answer_counts;
create policy "risposte: si legge il proprio" on public.answer_counts
  for select to authenticated using (user_id = (select auth.uid()));
create policy "risposte: si aggiunge il proprio" on public.answer_counts
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "risposte: si modifica il proprio" on public.answer_counts
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "risposte: si cancella il proprio" on public.answer_counts
  for delete to authenticated using (user_id = (select auth.uid()));

-- tra dispositivi resta il numero più alto (un dispositivo con meno risposte non abbassa quello salvato)
create or replace function private.risposte_unione() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    new.errori := greatest(new.errori, old.errori);
    new.giuste := greatest(new.giuste, old.giuste);
  end if;
  new.aggiornato_il := now();
  return new;
end $$;
revoke all on function private.risposte_unione() from public, anon, authenticated;
drop trigger if exists risposte_unione on public.answer_counts;
create trigger risposte_unione before insert or update on public.answer_counts
  for each row execute function private.risposte_unione();

-- le voci più sbagliate dai membri dell'ente (chi può vedere il cruscotto)
create or replace function interno.dextera_ente_errori(p_ente text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare a uuid := private.ente_puo(p_ente, 'vedi');
begin
  return (select coalesce(jsonb_agg(jsonb_build_object('item', t.item_id, 'errori', t.e, 'risposte', t.e + t.g, 'persone', t.p)
                   order by t.e desc, t.item_id), '[]'::jsonb)
    from (select c.item_id, sum(c.errori) e, sum(c.giuste) g, count(*) filter (where c.errori > 0) p
          from public.answer_counts c join public.dextera_ente_membri m on m.user_id = c.user_id and m.ente_id = p_ente
          group by c.item_id having sum(c.errori) > 0 order by sum(c.errori) desc, c.item_id limit 15) t);
end $$;
revoke all on function interno.dextera_ente_errori(text) from public, anon, authenticated, service_role;
grant execute on function interno.dextera_ente_errori(text) to authenticated;
create or replace function public.dextera_ente_errori(p_ente text) returns jsonb
  language sql stable security invoker set search_path = '' as 'select interno.dextera_ente_errori($1)';
revoke all on function public.dextera_ente_errori(text) from public, anon;
grant execute on function public.dextera_ente_errori(text) to authenticated;

commit;
notify pgrst, 'reload schema';
