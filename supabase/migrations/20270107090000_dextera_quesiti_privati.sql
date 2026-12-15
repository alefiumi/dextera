-- Enti, rilascio 2, parte B (Dextera v0.177.0, 15/12/2026): quesiti privati delle galassie riservate. Scelte dell'autore in docs/universo.md.
-- Da applicare dall'autore dallo SQL Editor **dopo** aver pubblicato l'app 0.177.0 e dopo 20270106090000_dextera_enti_marchio.sql. Si può rieseguire.
--
-- Le domande delle galassie riservate non stanno nei file pubblici di content/ (il repository è pubblico): sono **pacchetti** (docs/pacchetti.md)
-- legati alla galassia. Un pacchetto legato a una galassia:
--   - arriva all'app (dextera_pacchetti) solo a chi può vedere la galassia: membri di un ente valido che la ha, staff dell'ente, studenti di una
--     classe o di un'iscrizione attiva di quel percorso, staff di Dextera (stesse regole di dextera_miei_percorsi). Gli altri non lo vedono
--     nemmeno chiuso;
--   - ha i file (immagini) nell'archivio privato dextera-pacchetti-privati, che li dà solo a chi ha l'accesso (interno.pk_file_ok usa
--     private.pk_sbloccato, ridefinita qui);
--   - si carica come file (.zip o cartella, come ogni pacchetto) oppure si scrive nel gestionale (Pacchetti → «Scrivi un quiz»), che prepara
--     lo stesso manifesto.
-- Se ha anche un prodotto (a pagamento), servono tutte e due: l'accesso alla galassia e l'accesso al prodotto.

begin;

create table if not exists public.dextera_pacchetti_galassia (
  id         text primary key check (id ~ '^[a-z0-9][a-z0-9-]{1,29}$'),
  percorso   text not null check (percorso ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  deciso_da  uuid references auth.users (id) on delete set null,
  deciso_il  timestamptz not null default now()
);
create index if not exists dextera_pacchetti_galassia_percorso on public.dextera_pacchetti_galassia (percorso);
create index if not exists dextera_pacchetti_galassia_da on public.dextera_pacchetti_galassia (deciso_da);
alter table public.dextera_pacchetti_galassia enable row level security;
revoke all on public.dextera_pacchetti_galassia from public, anon, authenticated;
drop policy if exists nessun_accesso_diretto on public.dextera_pacchetti_galassia;
create policy nessun_accesso_diretto on public.dextera_pacchetti_galassia for all to anon, authenticated using (false) with check (false);

-- chi può vedere il percorso p (stesse regole di interno.dextera_miei_percorsi, 20270104090000_dextera_enti.sql: tenerle uguali)
create or replace function private.vede_percorso(p_user uuid, p text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_user is not null and (
    exists (select 1 from public.staff_role where user_id = p_user) or exists (select 1 from public.dextera_admin where user_id = p_user)
    or exists (select 1 from public.dextera_ente_membri m join public.dextera_enti e on e.id = m.ente_id
                 join public.dextera_ente_percorsi x on x.ente_id = e.id where m.user_id = p_user and x.percorso = p and private.ente_valido(e))
    or exists (select 1 from public.dextera_ente_staff s join public.dextera_ente_percorsi x on x.ente_id = s.ente_id where s.user_id = p_user and x.percorso = p)
    or exists (select 1 from public.dextera_classe_studenti s join public.dextera_classi c on c.id = s.classe_id
                 where s.user_id = p_user and not c.archiviata and c.percorso = p)
    or exists (select 1 from public.dextera_iscrizioni i join public.dextera_offerte o on o.id = i.offerta_id
                 where i.user_id = p_user and i.stato = 'attiva' and o.percorso = p))
$$;

-- il pacchetto si può usare (20261226090000_dextera_pacchetti_pagamento.sql più la galassia): staff, oppure accesso al prodotto (se ce l'ha)
-- e accesso alla galassia (se ce l'ha)
create or replace function private.pk_sbloccato(p_user uuid, p_id text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.e_staff(p_user) or (
    (not exists (select 1 from public.dextera_pacchetti_prodotto x where x.id = p_id)
      or (p_user is not null and exists (
        select 1 from public.dextera_pacchetti_prodotto x
          join public.products pp on pp.id = x.prodotto
          join public.entitlements e on e.user_id = p_user
          join public.products pr on pr.id = e.prodotto
        where x.id = p_id and e.dal <= private.oggi_it() and (e.al is null or e.al >= private.oggi_it())
          and (e.prodotto = x.prodotto or (pp.corso is not null and pr.corso = pp.corso)))))
    and (not exists (select 1 from public.dextera_pacchetti_galassia g where g.id = p_id)
      or exists (select 1 from public.dextera_pacchetti_galassia g where g.id = p_id and private.vede_percorso(p_user, g.percorso))))
$$;
revoke all on function private.vede_percorso(uuid, text), private.pk_sbloccato(uuid, text) from public, anon;

-- per l'app (copia di 20261228090000_dextera_pacchetti_vetrina.sql con il filtro della galassia)
create or replace function interno.dextera_pacchetti() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(
    case when private.pk_sbloccato((select auth.uid()), p.id) then
      jsonb_build_object('id', p.id, 'versione', p.versione, 'manifesto', p.manifesto)
        || coalesce((select jsonb_build_object('prodotto', jsonb_build_object('id', pr.id, 'nome', pr.nome))
             from public.dextera_pacchetti_prodotto x join public.products pr on pr.id = x.prodotto where x.id = p.id), '{}'::jsonb)
    else
      jsonb_build_object('id', p.id, 'versione', p.versione, 'chiuso', true,
        'info', jsonb_strip_nulls(jsonb_build_object('titolo', p.manifesto -> 'titolo', 'descrizione', p.manifesto -> 'descrizione',
          'tipo', p.manifesto -> 'tipo', 'ambito', p.manifesto -> 'ambito', 'dove', p.manifesto -> 'dove',
          -- v0.165.0: la vetrina dei giochi (titolo, descrizione, icona, motore), senza contenuti: domande, parti e file restano chiusi
          'attivita', (select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', a -> 'id', 'motore', a -> 'motore', 'titolo', a -> 'titolo',
              'descrizione', a -> 'descrizione', 'icona', a -> 'icona')) order by n)
            from jsonb_array_elements(case when jsonb_typeof(p.manifesto -> 'attivita') = 'array' then p.manifesto -> 'attivita' else '[]'::jsonb end)
              with ordinality as t(a, n)))),
        'prodotto', (select jsonb_build_object('id', pr.id, 'nome', pr.nome)
             from public.dextera_pacchetti_prodotto x join public.products pr on pr.id = x.prodotto where x.id = p.id))
    end order by p.id), '[]'::jsonb)
  from public.dextera_pacchetti p where p.stato = 'pubblicato'
    -- v0.177.0: un pacchetto di una galassia riservata non si vede neppure chiuso da chi non ha l'accesso alla galassia
    and (not exists (select 1 from public.dextera_pacchetti_galassia g where g.id = p.id) or private.pk_sbloccato((select auth.uid()), p.id))
$$;

-- gestionale: galassia del pacchetto (null = nessuna). I file li sposta il gestionale fra i due archivi prima di chiamarla.
create or replace function interno.dextera_admin_pacchetto_galassia(p_id text, p_percorso text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_admin(); prima text; nuovo text := nullif(btrim(coalesce(p_percorso, '')), '');
begin
  if not exists (select 1 from public.dextera_pacchetti where id = p_id) then
    raise exception 'pacchetto non trovato' using errcode = 'P0001', hint = 'dextera_pk_manca';
  end if;
  if nuovo is not null and (nuovo !~ '^[a-z0-9][a-z0-9-]{1,39}$' or nuovo = 'base') then
    raise exception 'galassia non valida' using errcode = 'P0001', hint = 'dextera_pk_galassia';
  end if;
  select percorso into prima from public.dextera_pacchetti_galassia where id = p_id;
  if nuovo is null then delete from public.dextera_pacchetti_galassia where id = p_id;
  else insert into public.dextera_pacchetti_galassia (id, percorso, deciso_da) values (p_id, nuovo, u)
    on conflict (id) do update set percorso = excluded.percorso, deciso_da = u, deciso_il = now();
  end if;
  perform private.registra('pacchetti', u, null, jsonb_build_object('cosa', 'galassia', 'nome', p_id,
    'nota', coalesce(prima, 'nessuna') || ' → ' || coalesce(nuovo, 'nessuna')));
  return jsonb_build_object('id', p_id, 'percorso', nuovo);
end $$;
-- gestionale: le galassie dei pacchetti {id: percorso}
create or replace function interno.dextera_admin_pacchetti_galassie() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := private.solo_admin();
begin
  return coalesce((select jsonb_object_agg(id, percorso) from public.dextera_pacchetti_galassia), '{}'::jsonb);
end $$;
-- il pacchetto intero eliminato: via anche la sua galassia
create or replace function private.pk_galassia_via() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.dextera_pacchetti where id = old.id) then delete from public.dextera_pacchetti_galassia where id = old.id; end if;
  return null;
end $$;
revoke all on function private.pk_galassia_via() from public, anon, authenticated;
drop trigger if exists pk_galassia_via on public.dextera_pacchetti;
create trigger pk_galassia_via after delete on public.dextera_pacchetti for each row execute function private.pk_galassia_via();

revoke all on function interno.dextera_admin_pacchetto_galassia(text, text), interno.dextera_admin_pacchetti_galassie() from public, anon, authenticated;
grant execute on function interno.dextera_admin_pacchetto_galassia(text, text), interno.dextera_admin_pacchetti_galassie() to authenticated;
create or replace function public.dextera_admin_pacchetto_galassia(p_id text, p_percorso text) returns jsonb
language sql security invoker set search_path = '' as 'select interno.dextera_admin_pacchetto_galassia($1, $2)';
create or replace function public.dextera_admin_pacchetti_galassie() returns jsonb
language sql stable security invoker set search_path = '' as 'select interno.dextera_admin_pacchetti_galassie()';
do $$
declare f text;
begin
  foreach f in array array['dextera_admin_pacchetto_galassia(text, text)', 'dextera_admin_pacchetti_galassie()'] loop
    execute format('comment on function public.%s is %L', f, 'Funzione ponte: chiama interno.' || split_part(f, '(', 1) || ' (security definer, non esposta dall''API).');
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

commit;

notify pgrst, 'reload schema';
