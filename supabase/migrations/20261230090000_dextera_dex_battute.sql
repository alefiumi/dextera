-- Dextera: battute di DEX modificabili dal gestionale, con stato «verificata», bozza, «Pubblica» e versioni (Dextera v0.172.0).
-- Spiegazione in docs/dex/gestionale.md. Da applicare dall'autore dallo SQL Editor DOPO aver pubblicato l'app 0.172.0
-- (le app di prima non leggono le battute pubblicate). Si può rieseguire.
--
--   dextera_dex_bozza   una riga sola (id = 1): la bozza che l'amministratore sta preparando.
--   dextera_dex         versioni pubblicate, numerate (non si cancellano: «Torna a questa versione» ne crea una nuova uguale).
--   battute             {"<momento>": {"posa": "curioso", "righe": [{"t": "testo", "p": "posa", "f": true, "ok": true}]}}
--                       momento = chiave di js/dex-dialoghi.js (DIALOGHI, CONSIGLI) o «tour.<passo>»; t = testo della battuta;
--                       p = posa della battuta (dialoghi e tour); f = cambia forma mentre parla; ok = verificata dall'autore.
--
-- L'app legge l'ultima versione con dextera_dex() (pubblica, anche senza account), la tiene sul telefono e la applica sopra le battute
-- del codice: vale anche offline dalla volta dopo. L'app ricontrolla ogni battuta (segnaposto conosciuti, niente HTML, pose esistenti) e
-- per un momento senza battute valide usa quelle del codice. Qui si controlla la forma (private.dex_valide).
-- Funzioni security definer in `interno` con la funzione ponte in public (regola della blindatura), private.solo_admin(), registro.
begin;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create schema if not exists interno;

create table if not exists public.dextera_dex_bozza (
  id             int primary key default 1 check (id = 1),
  battute        jsonb not null default '{}'::jsonb,
  aggiornata_da  uuid references auth.users (id) on delete set null,
  aggiornata_il  timestamptz not null default now()
);
create index if not exists dextera_dex_bozza_da on public.dextera_dex_bozza (aggiornata_da);

create table if not exists public.dextera_dex (
  versione       int generated always as identity primary key,
  battute        jsonb not null default '{}'::jsonb,
  nota           text check (char_length(nota) <= 300),
  da_versione    int,
  pubblicata_da  uuid references auth.users (id) on delete set null,
  pubblicata_il  timestamptz not null default now()
);
create index if not exists dextera_dex_da on public.dextera_dex (pubblicata_da);

alter table public.dextera_dex_bozza enable row level security;
alter table public.dextera_dex enable row level security;
revoke all on public.dextera_dex_bozza, public.dextera_dex from public, anon, authenticated;
drop policy if exists nessun_accesso_diretto on public.dextera_dex_bozza;
create policy nessun_accesso_diretto on public.dextera_dex_bozza for all to anon, authenticated using (false) with check (false);
drop policy if exists nessun_accesso_diretto on public.dextera_dex;
create policy nessun_accesso_diretto on public.dextera_dex for all to anon, authenticated using (false) with check (false);

-- forma delle battute (tenere uguale a rigaValida() in js/dex-battute.js: 200 caratteri, niente < >)
create or replace function private.dex_valide(p jsonb) returns void
language plpgsql immutable set search_path = '' as $$
declare k text; v jsonb; r jsonb;
begin
  if p is null or jsonb_typeof(p) <> 'object' or octet_length(p::text) > 200000 then
    raise exception 'battute non valide' using errcode = 'P0001', hint = 'dextera_dex';
  end if;
  if (select count(*) from jsonb_object_keys(p)) > 120 then
    raise exception 'troppi momenti' using errcode = 'P0001', hint = 'dextera_dex';
  end if;
  for k, v in select * from jsonb_each(p) loop
    if k !~ '^[a-z][a-z0-9_]{1,39}(\.[a-z][a-z0-9_]{0,39})?$' or jsonb_typeof(v) <> 'object'
       or (v ? 'posa' and (jsonb_typeof(v->'posa') <> 'string' or v->>'posa' !~ '^[a-z-]{3,24}$'))
       or jsonb_typeof(v->'righe') is distinct from 'array' or jsonb_array_length(v->'righe') not between 1 and 20 then
      raise exception 'momento non valido: %', left(k, 50) using errcode = 'P0001', hint = 'dextera_dex';
    end if;
    for r in select * from jsonb_array_elements(v->'righe') loop
      if jsonb_typeof(r) <> 'object' or jsonb_typeof(r->'t') is distinct from 'string'
         or char_length(btrim(r->>'t')) not between 1 and 200 or r->>'t' ~ '[<>]'
         or (r ? 'p' and (jsonb_typeof(r->'p') <> 'string' or r->>'p' !~ '^[a-z-]{3,24}$'))
         or (r ? 'f' and jsonb_typeof(r->'f') <> 'boolean')
         or (r ? 'ok' and jsonb_typeof(r->'ok') <> 'boolean') then
        raise exception 'battuta non valida in %', left(k, 50) using errcode = 'P0001', hint = 'dextera_dex_riga';
      end if;
    end loop;
  end loop;
end $$;

create or replace function private.dex_json(r public.dextera_dex) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('versione', r.versione, 'nota', r.nota, 'da_versione', r.da_versione, 'il', r.pubblicata_il,
    'momenti', (select count(*) from jsonb_object_keys(r.battute)),
    'da', coalesce((select s.nome from public.staff_role s where s.user_id = r.pubblicata_da),
                   (select p.username from public.profiles p where p.id = r.pubblicata_da)))
$$;
revoke all on function private.dex_valide(jsonb), private.dex_json(public.dextera_dex) from public, anon, authenticated;

-- ---------- per l'app (anche senza account): l'ultima versione pubblicata (null se non ce n'è) ----------
create or replace function interno.dextera_dex() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('versione', r.versione, 'battute', r.battute, 'il', r.pubblicata_il)
  from public.dextera_dex r order by r.versione desc limit 1
$$;

-- ---------- gestionale ----------
create or replace function interno.dextera_admin_dex() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  perform private.solo_admin();
  select jsonb_build_object(
    'bozza', (select jsonb_build_object('battute', b.battute, 'il', b.aggiornata_il,
                'da', coalesce((select s.nome from public.staff_role s where s.user_id = b.aggiornata_da),
                               (select p.username from public.profiles p where p.id = b.aggiornata_da)))
              from public.dextera_dex_bozza b where b.id = 1),
    'pubblicata', (select jsonb_build_object('versione', v.versione, 'battute', v.battute) from public.dextera_dex v order by v.versione desc limit 1),
    'versioni', (select coalesce(jsonb_agg(private.dex_json(v) order by v.versione desc), '[]'::jsonb)
                 from (select * from public.dextera_dex order by versione desc limit 50) v)
  ) into r;
  return r;
end $$;

create or replace function interno.dextera_admin_dex_salva(p_battute jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_admin();
begin
  perform private.dex_valide(p_battute);
  insert into public.dextera_dex_bozza (id, battute, aggiornata_da, aggiornata_il) values (1, p_battute, a, now())
  on conflict (id) do update set battute = excluded.battute, aggiornata_da = excluded.aggiornata_da, aggiornata_il = excluded.aggiornata_il;
  return jsonb_build_object('il', now());
end $$;

-- «Pubblica»: la bozza diventa la versione successiva
create or replace function interno.dextera_admin_dex_pubblica(p_nota text) returns integer
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_admin(); b public.dextera_dex_bozza; v int;
begin
  select * into b from public.dextera_dex_bozza where id = 1;
  if b.id is null then
    raise exception 'nessuna bozza' using errcode = 'P0001', hint = 'dextera_bozza';
  end if;
  perform private.dex_valide(b.battute);
  if exists (select 1 from public.dextera_dex r where r.versione = (select max(versione) from public.dextera_dex) and r.battute = b.battute) then
    raise exception 'niente da pubblicare' using errcode = 'P0001', hint = 'dextera_uguale';
  end if;
  insert into public.dextera_dex (battute, nota, pubblicata_da) values (b.battute, nullif(left(btrim(p_nota), 300), ''), a)
    returning versione into v;
  perform private.registra('dex', a, null, jsonb_build_object('cosa', 'pubblicate', 'versione', v, 'nota', nullif(left(btrim(p_nota), 300), '')));
  return v;
end $$;

-- «Torna a questa versione»: crea una versione nuova uguale a una vecchia e la mette anche nella bozza
create or replace function interno.dextera_admin_dex_ripristina(p_versione int, p_nota text) returns integer
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_admin(); o public.dextera_dex; v int;
begin
  select * into o from public.dextera_dex where versione = p_versione;
  if o.versione is null then
    raise exception 'versione inesistente' using errcode = 'P0001', hint = 'dextera_versione_dex';
  end if;
  insert into public.dextera_dex (battute, nota, da_versione, pubblicata_da)
    values (o.battute, coalesce(nullif(left(btrim(p_nota), 300), ''), 'Ritorno alla versione ' || o.versione), o.versione, a)
    returning versione into v;
  insert into public.dextera_dex_bozza (id, battute, aggiornata_da, aggiornata_il) values (1, o.battute, a, now())
  on conflict (id) do update set battute = excluded.battute, aggiornata_da = excluded.aggiornata_da, aggiornata_il = excluded.aggiornata_il;
  perform private.registra('dex', a, null, jsonb_build_object('cosa', 'ripristinate', 'versione', v, 'da_versione', o.versione));
  return v;
end $$;

revoke all on function interno.dextera_dex(), interno.dextera_admin_dex(), interno.dextera_admin_dex_salva(jsonb),
  interno.dextera_admin_dex_pubblica(text), interno.dextera_admin_dex_ripristina(int, text) from public, anon, authenticated, service_role;
grant execute on function interno.dextera_dex() to anon, authenticated;
grant execute on function interno.dextera_admin_dex(), interno.dextera_admin_dex_salva(jsonb),
  interno.dextera_admin_dex_pubblica(text), interno.dextera_admin_dex_ripristina(int, text) to authenticated;

-- ---------- funzioni ponte (security invoker) ----------
create or replace function public.dextera_dex() returns jsonb
language sql stable security invoker set search_path = '' as 'select interno.dextera_dex()';
create or replace function public.dextera_admin_dex() returns jsonb
language sql stable security invoker set search_path = '' as 'select interno.dextera_admin_dex()';
create or replace function public.dextera_admin_dex_salva(p_battute jsonb) returns jsonb
language sql security invoker set search_path = '' as 'select interno.dextera_admin_dex_salva($1)';
create or replace function public.dextera_admin_dex_pubblica(p_nota text) returns integer
language sql security invoker set search_path = '' as 'select interno.dextera_admin_dex_pubblica($1)';
create or replace function public.dextera_admin_dex_ripristina(p_versione int, p_nota text) returns integer
language sql security invoker set search_path = '' as 'select interno.dextera_admin_dex_ripristina($1, $2)';

do $$
declare f text;
begin
  foreach f in array array['dextera_dex()', 'dextera_admin_dex()', 'dextera_admin_dex_salva(jsonb)',
    'dextera_admin_dex_pubblica(text)', 'dextera_admin_dex_ripristina(int, text)'] loop
    execute format('comment on function public.%s is %L', f, 'Funzione ponte: chiama interno.' || split_part(f, '(', 1) || ' (security definer, non esposta dall''API).');
    execute format('revoke all on function public.%s from public, anon, authenticated, service_role', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  execute 'grant execute on function public.dextera_dex() to anon';
end $$;

commit;
