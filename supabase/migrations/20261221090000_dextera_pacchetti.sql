-- Dextera: pacchetti di contenuto (rilascio 1: giochi ed esercizi sui motori dell'app; Dextera v0.154.0). Spiegazione in docs/pacchetti.md.
-- Da applicare dall'autore dallo SQL Editor DOPO aver pubblicato l'app 0.154.0 (le app di prima non leggono i pacchetti). Si può rieseguire.
--
--   dextera_pacchetti   una riga per versione di un pacchetto: id, versione («1.2.0»), manifesto (dextera-pack.json, senza codice),
--                       stato: bozza (si può ricaricare), pubblicato (al massimo una versione per pacchetto), superato (era pubblicato,
--                       sostituito da un'altra versione), ritirato (tolto dall'app). Le versioni pubblicate non cambiano più.
--   bucket dextera-pacchetti (Storage): file dei pacchetti (immagini) in «<id>/<versione>/<file>»; lettura pubblica con l'indirizzo
--                       (anche delle bozze: niente materiale riservato), scrittura e cancellazione solo amministratori.
--
-- L'app legge i pubblicati con dextera_pacchetti() (anche senza account) e li tiene sul telefono. Il gestionale (admin/pacchetti.js)
-- controlla per intero il manifesto (js/pacchetto.js); qui si ricontrolla la forma (private.pacchetto_valido: tenere uguali id, limiti e
-- motori). Funzioni security definer in `interno` con la funzione ponte in public (regola della blindatura), private.solo_admin().
begin;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create schema if not exists interno;

create table if not exists public.dextera_pacchetti (
  id             text not null check (id ~ '^[a-z0-9][a-z0-9-]{1,29}$'),
  versione       text not null check (versione ~ '^(0|[1-9][0-9]{0,3})\.(0|[1-9][0-9]{0,3})\.(0|[1-9][0-9]{0,3})$'),
  manifesto      jsonb not null,
  stato          text not null default 'bozza' check (stato in ('bozza', 'pubblicato', 'superato', 'ritirato')),
  nota           text check (char_length(nota) <= 300),
  caricato_da    uuid references auth.users (id) on delete set null,
  caricato_il    timestamptz not null default now(),
  pubblicato_da  uuid references auth.users (id) on delete set null,
  pubblicato_il  timestamptz,
  primary key (id, versione)
);
create unique index if not exists dextera_pacchetti_uno on public.dextera_pacchetti (id) where stato = 'pubblicato';
create index if not exists dextera_pacchetti_caricato_da on public.dextera_pacchetti (caricato_da);
create index if not exists dextera_pacchetti_pubblicato_da on public.dextera_pacchetti (pubblicato_da);
alter table public.dextera_pacchetti enable row level security;
revoke all on public.dextera_pacchetti from public, anon, authenticated;
drop policy if exists nessun_accesso_diretto on public.dextera_pacchetti;
create policy nessun_accesso_diretto on public.dextera_pacchetti for all to anon, authenticated using (false) with check (false);

-- versione come numeri, per l'ordine (1.10.0 viene dopo 1.9.0)
create or replace function private.pk_ver(v text) returns int[]
language sql immutable set search_path = '' as $$ select string_to_array(v, '.')::int[] $$;

-- forma del manifesto (il gestionale controlla tutto il resto con js/pacchetto.js)
create or replace function private.pacchetto_valido(m jsonb) returns void
language plpgsql immutable set search_path = '' as $$
declare a jsonb; f text; v jsonb; n int := 0; tot bigint := 0;
begin
  if m is null or jsonb_typeof(m) <> 'object' or octet_length(m::text) > 524288 then
    raise exception 'manifesto non valido' using errcode = 'P0001', hint = 'dextera_pk';
  end if;
  if m -> 'formato' is distinct from '1'::jsonb then
    raise exception 'formato sconosciuto' using errcode = 'P0001', hint = 'dextera_pk_formato';
  end if;
  if coalesce(m ->> 'id', '') !~ '^[a-z0-9][a-z0-9-]{1,29}$'
     or coalesce(m ->> 'versione', '') !~ '^(0|[1-9][0-9]{0,3})\.(0|[1-9][0-9]{0,3})\.(0|[1-9][0-9]{0,3})$'
     or coalesce(m ->> 'tipo', '') not in ('giochi', 'esercizi')
     or jsonb_typeof(m -> 'titolo') is distinct from 'string' or char_length(btrim(m ->> 'titolo')) not between 1 and 80
     or jsonb_typeof(m -> 'licenza') is distinct from 'string' or char_length(btrim(m ->> 'licenza')) not between 1 and 120 then
    raise exception 'campi del pacchetto non validi' using errcode = 'P0001', hint = 'dextera_pk';
  end if;
  if jsonb_typeof(m -> 'attivita') is distinct from 'array' or jsonb_array_length(m -> 'attivita') not between 1 and 100 then
    raise exception 'attività non valide' using errcode = 'P0001', hint = 'dextera_pk_attivita';
  end if;
  for a in select * from jsonb_array_elements(m -> 'attivita') loop
    if jsonb_typeof(a) <> 'object' or coalesce(a ->> 'id', '') !~ '^[a-z0-9][a-z0-9-]{0,29}$'
       or coalesce(a ->> 'motore', '') not in ('quiz', 'trova', 'caso') then
      raise exception 'attività non valida' using errcode = 'P0001', hint = 'dextera_pk_attivita';
    end if;
  end loop;
  if (select count(distinct x ->> 'id') from jsonb_array_elements(m -> 'attivita') x) <> jsonb_array_length(m -> 'attivita') then
    raise exception 'id di attività ripetuto' using errcode = 'P0001', hint = 'dextera_pk_attivita';
  end if;
  if m ? 'file' then
    if jsonb_typeof(m -> 'file') <> 'object' then
      raise exception 'file non validi' using errcode = 'P0001', hint = 'dextera_pk_file';
    end if;
    for f, v in select * from jsonb_each(m -> 'file') loop
      n := n + 1;
      if f !~ '^[a-z0-9][a-z0-9_-]{0,60}(/[a-z0-9][a-z0-9_-]{0,60}){0,3}\.(webp|png|jpe?g)$'
         or jsonb_typeof(v) <> 'object' or jsonb_typeof(v -> 'byte') is distinct from 'number'
         or (v ->> 'byte')::numeric not between 1 and 1048576 or coalesce(v ->> 'sha256', '') !~ '^[0-9a-f]{64}$' then
        raise exception 'file non valido: %', left(f, 80) using errcode = 'P0001', hint = 'dextera_pk_file';
      end if;
      tot := tot + (v ->> 'byte')::bigint;
    end loop;
    if n > 50 or tot > 5242880 then
      raise exception 'troppi file' using errcode = 'P0001', hint = 'dextera_pk_file';
    end if;
  end if;
end $$;

create or replace function private.pk_json(r public.dextera_pacchetti) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', r.id, 'versione', r.versione, 'stato', r.stato, 'nota', r.nota, 'titolo', r.manifesto ->> 'titolo',
    'tipo', r.manifesto ->> 'tipo', 'manifesto', r.manifesto, 'caricato_il', r.caricato_il, 'pubblicato_il', r.pubblicato_il,
    'caricato', private.chi(r.caricato_da), 'pubblicato', private.chi(r.pubblicato_da))
$$;
revoke all on function private.pk_ver(text), private.pacchetto_valido(jsonb), private.pk_json(public.dextera_pacchetti) from public, anon;

-- ---------- per l'app (anche senza account): i pacchetti pubblicati ----------
create or replace function interno.dextera_pacchetti() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'versione', p.versione, 'manifesto', p.manifesto) order by p.id), '[]'::jsonb)
  from public.dextera_pacchetti p where p.stato = 'pubblicato'
$$;

-- ---------- gestionale ----------
create or replace function interno.dextera_admin_pacchetti() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.solo_admin();
  return coalesce((select jsonb_agg(private.pk_json(p) order by p.id, private.pk_ver(p.versione) desc) from public.dextera_pacchetti p), '[]'::jsonb);
end $$;

-- carica una versione: nuova (più alta di tutte quelle del pacchetto) o una bozza che c'è già (la sostituisce)
create or replace function interno.dextera_admin_pacchetto_salva(p_manifesto jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_admin(); pid text; pv text; r public.dextera_pacchetti; mx text;
begin
  perform private.pacchetto_valido(p_manifesto);
  pid := p_manifesto ->> 'id'; pv := p_manifesto ->> 'versione';
  select * into r from public.dextera_pacchetti where id = pid and versione = pv for update;
  if found then
    if r.stato <> 'bozza' then
      raise exception 'versione già pubblicata' using errcode = 'P0001', hint = 'dextera_pk_pubblicato';
    end if;
    update public.dextera_pacchetti set manifesto = p_manifesto, caricato_da = u, caricato_il = now() where id = pid and versione = pv
      returning * into r;
  else
    select max(versione) into mx from (select versione from public.dextera_pacchetti where id = pid order by private.pk_ver(versione) desc limit 1) x;
    if mx is not null and private.pk_ver(pv) <= private.pk_ver(mx) then
      raise exception 'versione non più alta di %', mx using errcode = 'P0001', hint = 'dextera_pk_versione';
    end if;
    if (select count(*) from public.dextera_pacchetti) >= 2000 then
      raise exception 'troppe versioni' using errcode = 'P0001', hint = 'dextera_pk';
    end if;
    insert into public.dextera_pacchetti (id, versione, manifesto, caricato_da) values (pid, pv, p_manifesto, u) returning * into r;
  end if;
  perform private.registra('pacchetti', u, null, jsonb_build_object('cosa', 'bozza caricata', 'nome', pid, 'versione', pv));
  return private.pk_json(r);
end $$;

-- pubblica una versione (bozza, superata o ritirata): diventa l'unica pubblicata del pacchetto
create or replace function interno.dextera_admin_pacchetto_pubblica(p_id text, p_versione text, p_nota text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_admin(); r public.dextera_pacchetti;
begin
  select * into r from public.dextera_pacchetti where id = p_id and versione = p_versione for update;
  if not found then raise exception 'versione inesistente' using errcode = 'P0001', hint = 'dextera_pk_manca'; end if;
  if r.stato = 'pubblicato' then raise exception 'già pubblicata' using errcode = 'P0001', hint = 'dextera_uguale'; end if;
  perform private.pacchetto_valido(r.manifesto);
  update public.dextera_pacchetti set stato = 'superato' where id = p_id and stato = 'pubblicato';
  update public.dextera_pacchetti set stato = 'pubblicato', pubblicato_da = u, pubblicato_il = now(), nota = nullif(btrim(left(p_nota, 300)), '')
    where id = p_id and versione = p_versione returning * into r;
  perform private.registra('pacchetti', u, null, jsonb_build_object('cosa', 'pubblicato', 'nome', p_id, 'versione', p_versione, 'nota', r.nota));
  return private.pk_json(r);
end $$;

-- ritira il pacchetto dall'app (la versione pubblicata diventa «ritirato»; si può ripubblicare)
create or replace function interno.dextera_admin_pacchetto_ritira(p_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_admin(); r public.dextera_pacchetti;
begin
  update public.dextera_pacchetti set stato = 'ritirato' where id = p_id and stato = 'pubblicato' returning * into r;
  if not found then raise exception 'niente da ritirare' using errcode = 'P0001', hint = 'dextera_pk_manca'; end if;
  perform private.registra('pacchetti', u, null, jsonb_build_object('cosa', 'ritirato', 'nome', p_id, 'versione', r.versione));
  return private.pk_json(r);
end $$;

-- elimina una bozza; restituisce i percorsi dei suoi file, che il gestionale cancella dallo Storage
create or replace function interno.dextera_admin_pacchetto_elimina(p_id text, p_versione text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_admin(); r public.dextera_pacchetti;
begin
  delete from public.dextera_pacchetti where id = p_id and versione = p_versione and stato = 'bozza' returning * into r;
  if not found then raise exception 'solo le bozze si eliminano' using errcode = 'P0001', hint = 'dextera_pk_bozza'; end if;
  perform private.registra('pacchetti', u, null, jsonb_build_object('cosa', 'bozza eliminata', 'nome', p_id, 'versione', p_versione));
  return coalesce((select jsonb_agg(p_id || '/' || p_versione || '/' || k) from jsonb_object_keys(coalesce(r.manifesto -> 'file', '{}'::jsonb)) k), '[]'::jsonb);
end $$;

-- per la regola sullo Storage: chi chiama è amministratore (con la verifica in due passaggi, come private.e_admin)
create or replace function interno.pk_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null and private.e_admin((select auth.uid()))
$$;

-- permessi e funzioni ponte in public (stessi nomi e argomenti)
revoke all on function interno.dextera_pacchetti(), interno.dextera_admin_pacchetti(), interno.dextera_admin_pacchetto_salva(jsonb),
  interno.dextera_admin_pacchetto_pubblica(text, text, text), interno.dextera_admin_pacchetto_ritira(text),
  interno.dextera_admin_pacchetto_elimina(text, text), interno.pk_admin() from public, anon, authenticated, service_role;
grant execute on function interno.dextera_pacchetti() to anon, authenticated;
grant execute on function interno.dextera_admin_pacchetti(), interno.dextera_admin_pacchetto_salva(jsonb),
  interno.dextera_admin_pacchetto_pubblica(text, text, text), interno.dextera_admin_pacchetto_ritira(text),
  interno.dextera_admin_pacchetto_elimina(text, text), interno.pk_admin() to authenticated;

create or replace function public.dextera_pacchetti() returns jsonb
language sql stable security invoker set search_path = '' as 'select interno.dextera_pacchetti()';
create or replace function public.dextera_admin_pacchetti() returns jsonb
language sql stable security invoker set search_path = '' as 'select interno.dextera_admin_pacchetti()';
create or replace function public.dextera_admin_pacchetto_salva(p_manifesto jsonb) returns jsonb
language sql security invoker set search_path = '' as 'select interno.dextera_admin_pacchetto_salva($1)';
create or replace function public.dextera_admin_pacchetto_pubblica(p_id text, p_versione text, p_nota text default null) returns jsonb
language sql security invoker set search_path = '' as 'select interno.dextera_admin_pacchetto_pubblica($1, $2, $3)';
create or replace function public.dextera_admin_pacchetto_ritira(p_id text) returns jsonb
language sql security invoker set search_path = '' as 'select interno.dextera_admin_pacchetto_ritira($1)';
create or replace function public.dextera_admin_pacchetto_elimina(p_id text, p_versione text) returns jsonb
language sql security invoker set search_path = '' as 'select interno.dextera_admin_pacchetto_elimina($1, $2)';
do $$
declare f text;
begin
  foreach f in array array['dextera_pacchetti()', 'dextera_admin_pacchetti()', 'dextera_admin_pacchetto_salva(jsonb)',
    'dextera_admin_pacchetto_pubblica(text, text, text)', 'dextera_admin_pacchetto_ritira(text)', 'dextera_admin_pacchetto_elimina(text, text)'] loop
    execute format('comment on function public.%s is %L', f, 'Funzione ponte: chiama interno.' || split_part(f, '(', 1) || ' (security definer, non esposta dall''API).');
    execute format('revoke all on function public.%s from public, anon, authenticated, service_role', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  execute 'grant execute on function public.dextera_pacchetti() to anon';
end $$;

commit;

-- ---------- Storage: bucket pubblico in lettura, scrittura solo amministratori ----------
do $$
begin
  if to_regclass('storage.buckets') is null then
    raise notice 'Storage non trovato: i pacchetti funzionano, ma senza immagini.';
    return;
  end if;
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('dextera-pacchetti', 'dextera-pacchetti', true, 1048576, array['image/webp', 'image/png', 'image/jpeg'])
    on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
  begin
    execute 'drop policy if exists dextera_pacchetti_admin on storage.objects';
    execute $p$create policy dextera_pacchetti_admin on storage.objects for all to authenticated
      using (bucket_id = 'dextera-pacchetti' and (select interno.pk_admin()))
      with check (bucket_id = 'dextera-pacchetti' and (select interno.pk_admin()))$p$;
  exception when insufficient_privilege then
    raise notice 'Regola sullo Storage non creata (permessi): aggiungila dal pannello (Storage → Policies → dextera-pacchetti): per authenticated, tutte le operazioni, condizione: (select interno.pk_admin())';
  end;
end $$;

notify pgrst, 'reload schema';
