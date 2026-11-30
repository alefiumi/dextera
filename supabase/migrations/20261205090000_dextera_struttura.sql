-- Dextera, fase 3 (gestionale), rilascio 5, prima parte: struttura dei corsi e dei percorsi dal gestionale, con bozza, «Pubblica»,
-- versioni numerate e ritorno a una versione precedente (Dextera v0.101.0).
-- Da applicare dall'autore dallo SQL Editor dopo aver pubblicato l'app 0.101.0 (le app di prima non leggono le versioni).
-- Si può rieseguire (tutto è «if not exists» / «create or replace»).
--
--   nodes      la bozza: una riga per ogni nodo cambiato rispetto ai file del repository (content/mappa.json, content/percorsi/*.json).
--       ambito  'mappa' (corsi, pianeti, satelliti e passi con i loro contenuti) oppure l'id di un percorso ('base', 'ucbm', 'mcb'…:
--               quali nodi include, in che ordine, quali passi, quale caso clinico, satelliti ospiti)
--       id      id del nodo (le stesse regole di path_progress.node_id: «piede», «piede.1»)
--       dati    nella mappa solo i campi cambiati (o tutti, per un nodo nuovo); in un percorso il nodo intero
--       nuovo   il nodo non c'è nei file; tolto = il nodo si toglie (dalla mappa o dal percorso)
--   releases   versioni pubblicate, numerate (non si cancellano: «torna a questa versione» ne crea una nuova uguale).
--       contenuto {"struttura": [righe della bozza]} (la seconda parte del rilascio 5 aggiungerà le domande e i casi clinici)
--
-- L'app legge l'ultima versione con dextera_struttura() (pubblica, anche senza account: la struttura è gratuita), la tiene sul
-- telefono e la applica sopra i file a ogni apertura: vale anche offline dalla volta dopo. Se un dato è cambiato nei file e nel
-- gestionale vince il gestionale; atlante/build/importa_struttura.py riporta nei file una versione esportata.
-- Nessun accesso diretto alle tabelle: tutto passa da funzioni security definer con private.solo_admin() (file del gestionale).

begin;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists public.nodes (
  ambito         text not null check (ambito ~ '^[a-z0-9-]{1,40}$' and ambito <> 'app'),
  id             text not null check (id ~ '^[a-z0-9-]{1,40}(\.[0-9]{1,2})?$'),
  tipo           text not null check (tipo in ('corso', 'pianeta', 'satellite', 'passo')),
  dati           jsonb not null default '{}'::jsonb check (jsonb_typeof(dati) = 'object' and pg_column_size(dati) <= 60000),
  nuovo          boolean not null default false,
  tolto          boolean not null default false,
  aggiornato_da  uuid references auth.users (id) on delete set null,
  aggiornato_il  timestamptz not null default now(),
  primary key (ambito, id),
  check ((tipo = 'passo') = (id like '%.%'))
);
create index if not exists nodes_da on public.nodes (aggiornato_da);

create table if not exists public.releases (
  numero         int generated always as identity primary key,
  contenuto      jsonb not null default '{}'::jsonb check (jsonb_typeof(contenuto) = 'object'),
  nota           text check (char_length(nota) <= 300),
  da_numero      int,
  creato_da      uuid references auth.users (id) on delete set null,
  creato_il      timestamptz not null default now()
);
create index if not exists releases_da on public.releases (creato_da);

alter table public.nodes enable row level security;
alter table public.releases enable row level security;
revoke all on public.nodes, public.releases from public, anon, authenticated;

-- campi che il gestionale può scrivere, per ambito e tipo di nodo
create or replace function private.nodo_campi(p_ambito text, p_tipo text) returns text[]
language sql immutable set search_path = '' as $$
  select case
    when p_ambito <> 'mappa' then array['genitore', 'ordine', 'passi', 'caso', 'esame', 'ospite_di']
    when p_tipo = 'corso' then array['nome', 'modulo', 'quiz', 'in_arrivo', 'nota', 'fonte']
    when p_tipo = 'pianeta' then array['nome', 'genitore', 'titolo', 'domande_test']
    when p_tipo = 'satellite' then array['nome', 'genitore', 'ordine', 'programma']
    else array['nome', 'genitore', 'n', 'tipo', 'aspetto', 'domande', 'giochi', 'strutture', 'salta', 'senza_figura', 'casi',
               'non_3d', 'solo_2d', 'solo_3d']
  end
$$;

create or replace function private.nodo_valido(p_ambito text, p_id text, p_tipo text, p_dati jsonb, p_nuovo boolean, p_tolto boolean)
returns void language plpgsql immutable set search_path = '' as $$
declare k text; v jsonb;
begin
  if p_ambito is null or p_ambito !~ '^[a-z0-9-]{1,40}$' or p_ambito = 'app' then
    raise exception 'ambito non valido' using errcode = 'P0001', hint = 'dextera_nodo';
  end if;
  if p_id is null or p_id !~ '^[a-z0-9-]{1,40}(\.[0-9]{1,2})?$' or p_tipo is null
     or p_tipo not in ('corso', 'pianeta', 'satellite', 'passo') or (p_tipo = 'passo') <> (p_id like '%.%') then
    raise exception 'id o tipo non valido' using errcode = 'P0001', hint = 'dextera_nodo_id';
  end if;
  if p_dati is null or jsonb_typeof(p_dati) <> 'object' or pg_column_size(p_dati) > 60000 then
    raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_nodo';
  end if;
  if coalesce(p_nuovo, false) and coalesce(p_tolto, false) then
    raise exception 'nuovo e tolto insieme' using errcode = 'P0001', hint = 'dextera_nodo';
  end if;
  for k, v in select * from jsonb_each(p_dati) loop
    if not (k = any (private.nodo_campi(p_ambito, p_tipo))) then
      raise exception 'campo non ammesso: %', k using errcode = 'P0001', hint = 'dextera_nodo_campo';
    end if;
    if k in ('nome', 'titolo', 'nota', 'fonte', 'programma', 'aspetto', 'modulo', 'quiz', 'caso', 'ospite_di', 'genitore', 'tipo')
       and not (jsonb_typeof(v) = 'null' or (jsonb_typeof(v) = 'string' and char_length(v #>> '{}') <= 2000)) then
      raise exception 'campo % non valido', k using errcode = 'P0001', hint = 'dextera_nodo';
    end if;
    if k = 'nome' and (jsonb_typeof(v) <> 'string' or char_length(btrim(v #>> '{}')) not between 1 and 120) then
      raise exception 'nome non valido' using errcode = 'P0001', hint = 'dextera_nodo_nome';
    end if;
    if k = 'genitore' and not (jsonb_typeof(v) = 'null' or (jsonb_typeof(v) = 'string' and (v #>> '{}') ~ '^[a-z0-9-]{1,40}$')) then
      raise exception 'genitore non valido' using errcode = 'P0001', hint = 'dextera_nodo';
    end if;
    if k in ('ordine', 'n', 'domande_test') and not (jsonb_typeof(v) = 'number' and (v #>> '{}')::numeric between 0 and 999) then
      raise exception 'campo % non valido', k using errcode = 'P0001', hint = 'dextera_nodo';
    end if;
    if k in ('in_arrivo', 'salta') and jsonb_typeof(v) <> 'boolean' then
      raise exception 'campo % non valido', k using errcode = 'P0001', hint = 'dextera_nodo';
    end if;
    if k in ('domande', 'giochi', 'senza_figura', 'casi', 'non_3d', 'solo_2d', 'solo_3d', 'passi')
       and not (jsonb_typeof(v) = 'array' and jsonb_array_length(v) <= 600
                and not exists (select 1 from jsonb_array_elements(v) e
                                where jsonb_typeof(e) <> 'string' or char_length(e #>> '{}') not between 1 and 120)) then
      raise exception 'elenco % non valido', k using errcode = 'P0001', hint = 'dextera_nodo';
    end if;
    -- strutture: un elenco di id oppure «tutte» (passo del caso clinico)
    if k = 'strutture' and not ((jsonb_typeof(v) = 'string' and (v #>> '{}') = 'tutte')
       or (jsonb_typeof(v) = 'array' and jsonb_array_length(v) <= 600
           and not exists (select 1 from jsonb_array_elements(v) e
                           where jsonb_typeof(e) <> 'string' or char_length(e #>> '{}') not between 1 and 120))) then
      raise exception 'strutture non valide' using errcode = 'P0001', hint = 'dextera_nodo';
    end if;
    if k = 'esame' and not (jsonb_typeof(v) = 'object' and (select count(*) from jsonb_object_keys(v)) <= 5
                            and pg_column_size(v) <= 2000) then
      raise exception 'esame non valido' using errcode = 'P0001', hint = 'dextera_nodo';
    end if;
  end loop;
  -- un nodo nuovo della mappa ha almeno il nome e (tranne il corso) il genitore; un passo nuovo anche numero e tipo
  if p_ambito = 'mappa' and coalesce(p_nuovo, false) and (
       not (p_dati ? 'nome')
       or (p_tipo <> 'corso' and jsonb_typeof(p_dati -> 'genitore') is distinct from 'string')
       or (p_tipo = 'passo' and not (p_dati ? 'n' and p_dati ? 'tipo'))
       or (p_tipo = 'corso' and not (p_dati ? 'modulo' or p_dati ? 'quiz'))) then
    raise exception 'nodo nuovo incompleto' using errcode = 'P0001', hint = 'dextera_nodo_nuovo';
  end if;
  -- in un percorso ogni nodo incluso ha il genitore (tranne il corso)
  if p_ambito <> 'mappa' and not coalesce(p_tolto, false) and p_tipo <> 'corso' and jsonb_typeof(p_dati -> 'genitore') is distinct from 'string' then
    raise exception 'genitore mancante' using errcode = 'P0001', hint = 'dextera_nodo';
  end if;
end $$;

create or replace function private.nome_di(u uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((select s.nome from public.staff_role s where s.user_id = u), (select p.username from public.profiles p where p.id = u))
$$;

-- righe della bozza nel formato delle versioni (ordinate, così due bozze uguali danno lo stesso json)
create or replace function private.bozza_righe() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('ambito', n.ambito, 'id', n.id, 'tipo', n.tipo, 'dati', n.dati, 'nuovo', n.nuovo,
    'tolto', n.tolto) order by n.ambito, n.id), '[]'::jsonb)
  from public.nodes n
$$;

create or replace function private.release_json(r public.releases) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('numero', r.numero, 'nota', r.nota, 'da_numero', r.da_numero, 'il', r.creato_il, 'da', private.nome_di(r.creato_da),
    'n', coalesce(jsonb_array_length(r.contenuto -> 'struttura'), 0))
$$;

-- ---------- per l'app (anche senza account): l'ultima versione pubblicata ----------
create or replace function public.dextera_struttura() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('numero', r.numero, 'il', r.creato_il, 'struttura', coalesce(r.contenuto -> 'struttura', '[]'::jsonb))
  from public.releases r order by r.numero desc limit 1
$$;

-- ---------- gestionale ----------
create or replace function public.dextera_admin_struttura() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  perform private.solo_admin();
  select jsonb_build_object(
    'bozza', (select coalesce(jsonb_agg(jsonb_build_object('ambito', n.ambito, 'id', n.id, 'tipo', n.tipo, 'dati', n.dati, 'nuovo', n.nuovo,
                'tolto', n.tolto, 'il', n.aggiornato_il, 'da', private.nome_di(n.aggiornato_da)) order by n.ambito, n.id), '[]'::jsonb)
              from public.nodes n),
    'versioni', (select coalesce(jsonb_agg(private.release_json(v) order by v.numero desc), '[]'::jsonb)
                 from (select * from public.releases order by numero desc limit 50) v),
    'ultima', (select jsonb_build_object('numero', r.numero, 'struttura', coalesce(r.contenuto -> 'struttura', '[]'::jsonb))
               from public.releases r order by r.numero desc limit 1)
  ) into r;
  return r;
end $$;

create or replace function public.dextera_admin_nodo_salva(p_ambito text, p_id text, p_tipo text, p_dati jsonb, p_nuovo boolean,
  p_tolto boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_admin();
begin
  perform private.nodo_valido(p_ambito, p_id, p_tipo, p_dati, p_nuovo, p_tolto);
  if not exists (select 1 from public.nodes where ambito = p_ambito and id = p_id)
     and (select count(*) from public.nodes) >= 3000 then
    raise exception 'troppi nodi nella bozza' using errcode = 'P0001', hint = 'dextera_nodo_troppi';
  end if;
  insert into public.nodes (ambito, id, tipo, dati, nuovo, tolto, aggiornato_da, aggiornato_il)
    values (p_ambito, p_id, p_tipo, p_dati, coalesce(p_nuovo, false), coalesce(p_tolto, false), a, now())
  on conflict (ambito, id) do update set tipo = excluded.tipo, dati = excluded.dati, nuovo = excluded.nuovo, tolto = excluded.tolto,
    aggiornato_da = excluded.aggiornato_da, aggiornato_il = excluded.aggiornato_il;
  return jsonb_build_object('il', now());
end $$;

-- toglie un nodo dalla bozza: torna com'è nei file
create or replace function public.dextera_admin_nodo_togli(p_ambito text, p_id text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.solo_admin();
  delete from public.nodes where ambito = p_ambito and id = p_id;
end $$;

-- «Pubblica»: la bozza diventa la versione successiva (anche vuota, se si torna ai soli file)
create or replace function public.dextera_admin_struttura_pubblica(p_nota text) returns integer
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_admin(); s jsonb := private.bozza_righe(); u jsonb; v int;
begin
  select coalesce(r.contenuto -> 'struttura', '[]'::jsonb) into u from public.releases r order by r.numero desc limit 1;
  if (u is null and s = '[]'::jsonb) or u = s then
    raise exception 'niente da pubblicare' using errcode = 'P0001', hint = 'dextera_uguale';
  end if;
  insert into public.releases (contenuto, nota, creato_da) values (jsonb_build_object('struttura', s), nullif(left(btrim(p_nota), 300), ''), a)
    returning numero into v;
  return v;
end $$;

-- «Torna a questa versione»: crea una versione nuova uguale a una vecchia e la rimette nella bozza
create or replace function public.dextera_admin_struttura_ripristina(p_numero int, p_nota text) returns integer
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_admin(); o public.releases; v int;
begin
  select * into o from public.releases where numero = p_numero;
  if o.numero is null then
    raise exception 'versione inesistente' using errcode = 'P0001', hint = 'dextera_versione_struttura';
  end if;
  insert into public.releases (contenuto, nota, da_numero, creato_da)
    values (o.contenuto, coalesce(nullif(left(btrim(p_nota), 300), ''), 'Ritorno alla versione ' || o.numero), o.numero, a)
    returning numero into v;
  delete from public.nodes where true;
  insert into public.nodes (ambito, id, tipo, dati, nuovo, tolto, aggiornato_da, aggiornato_il)
    select e ->> 'ambito', e ->> 'id', e ->> 'tipo', coalesce(e -> 'dati', '{}'::jsonb), coalesce((e ->> 'nuovo')::boolean, false),
           coalesce((e ->> 'tolto')::boolean, false), a, now()
    from jsonb_array_elements(coalesce(o.contenuto -> 'struttura', '[]'::jsonb)) e;
  return v;
end $$;

-- una versione intera (per esportarla e riportarla nei file con importa_struttura.py)
create or replace function public.dextera_admin_struttura_versione(p_numero int) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  perform private.solo_admin();
  select jsonb_build_object('numero', x.numero, 'il', x.creato_il, 'nota', x.nota, 'struttura', coalesce(x.contenuto -> 'struttura', '[]'::jsonb))
    into r from public.releases x where x.numero = p_numero;
  if r is null then
    raise exception 'versione inesistente' using errcode = 'P0001', hint = 'dextera_versione_struttura';
  end if;
  return r;
end $$;

-- ---------- permessi ----------
revoke all on function private.nodo_campi(text, text), private.nodo_valido(text, text, text, jsonb, boolean, boolean),
  private.nome_di(uuid), private.bozza_righe(), private.release_json(public.releases) from public, anon, authenticated;
revoke all on function public.dextera_struttura(), public.dextera_admin_struttura(),
  public.dextera_admin_nodo_salva(text, text, text, jsonb, boolean, boolean), public.dextera_admin_nodo_togli(text, text),
  public.dextera_admin_struttura_pubblica(text), public.dextera_admin_struttura_ripristina(int, text),
  public.dextera_admin_struttura_versione(int) from public, anon, authenticated;
grant execute on function public.dextera_struttura() to anon, authenticated;
grant execute on function public.dextera_admin_struttura(), public.dextera_admin_nodo_salva(text, text, text, jsonb, boolean, boolean),
  public.dextera_admin_nodo_togli(text, text), public.dextera_admin_struttura_pubblica(text),
  public.dextera_admin_struttura_ripristina(int, text), public.dextera_admin_struttura_versione(int) to authenticated;

commit;
