-- Enti (commercializzazione, rilascio 1, Dextera v0.176.0, 15/12/2026). Scelte dell'autore in docs/universo.md.
-- Da applicare dall'autore dallo SQL Editor **dopo** aver pubblicato l'app 0.176.0. Richiede i file fino a 20270103090000_dextera_catalogo.sql
-- (se si riapplica quel file, rieseguire questo: riscrive private.nodo_valido con «riservato»). Si può rieseguire.
--
-- Un ente (cliente: Accademia delle Terapie Manuali, ABA2020…) compra uno o più percorsi (galassie). Le persone entrano nell'ente con il suo
-- codice di 8 caratteri (dalle Impostazioni o dal link d'ingresso ?ente=<codice>): ogni persona occupa un posto; con «posti» vuoto i posti
-- sono illimitati; fuori dalle date del contratto il codice non vale e i percorsi riservati non si vedono più.
-- Catalogo: un percorso può essere «riservato» (dati.riservato nella riga del catalogo): si offre in «Cosa studi?» solo a chi ha un accesso
-- (dextera_miei_percorsi): ente, classe di quel percorso, iscrizione attiva a un'offerta di quel percorso; lo staff vede tutto. Struttura e
-- quesiti restano file pubblici: riservato non vuol dire segreto (docs/universo.md).
-- Persone dell'ente nel gestionale: referente (vede membri, classi e iscrizioni dell'ente, toglie un membro, cambia il codice) e
-- collaboratore (solo vede). Vedono nome utente e nome e cognome dell'anagrafica, mai l'email.
-- Classi e offerte si legano a un ente (colonna «ente») dalla sezione Enti del gestionale.
-- Funzioni in `interno` con la funzione ponte in public (blindatura). Amministratori e segreteria con private.solo_segreteria().

begin;

create table if not exists public.dextera_enti (
  id          text primary key check (id ~ '^[a-z0-9-]{2,30}$'),
  nome        text not null check (char_length(btrim(nome)) between 1 and 100),
  codice      text not null unique check (codice ~ '^[A-HJ-NP-Z2-9]{8}$'),
  posti       integer check (posti is null or posti between 1 and 100000),
  dal         date,
  al          date,
  nota        text check (nota is null or char_length(nota) <= 500),
  archiviato  boolean not null default false,
  creato_da   uuid references auth.users (id) on delete set null,
  creato_il   timestamptz not null default now(),
  check (dal is null or al is null or dal <= al)
);
create index if not exists dextera_enti_da on public.dextera_enti (creato_da);
create table if not exists public.dextera_ente_percorsi (
  ente_id   text not null references public.dextera_enti (id) on delete cascade,
  percorso  text not null check (percorso ~ '^[a-z0-9-]{1,40}$'),
  primary key (ente_id, percorso)
);
create table if not exists public.dextera_ente_staff (
  ente_id   text not null references public.dextera_enti (id) on delete cascade,
  user_id   uuid not null references auth.users (id) on delete cascade,
  ruolo     text not null check (ruolo in ('referente', 'collaboratore')),
  dato_da   uuid references auth.users (id) on delete set null,
  dato_il   timestamptz not null default now(),
  primary key (ente_id, user_id)
);
create index if not exists dextera_ente_staff_utente on public.dextera_ente_staff (user_id);
create index if not exists dextera_ente_staff_da on public.dextera_ente_staff (dato_da);
create table if not exists public.dextera_ente_membri (
  ente_id     text not null references public.dextera_enti (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  via         text not null default 'codice' check (via in ('codice', 'gestionale')),
  aggiunto_da uuid references auth.users (id) on delete set null,
  entrato_il  timestamptz not null default now(),
  primary key (ente_id, user_id)
);
create index if not exists dextera_ente_membri_utente on public.dextera_ente_membri (user_id);
create index if not exists dextera_ente_membri_da on public.dextera_ente_membri (aggiunto_da);
alter table public.dextera_enti enable row level security;
alter table public.dextera_ente_percorsi enable row level security;
alter table public.dextera_ente_staff enable row level security;
alter table public.dextera_ente_membri enable row level security;
revoke all on public.dextera_enti, public.dextera_ente_percorsi, public.dextera_ente_staff, public.dextera_ente_membri from public, anon, authenticated;
do $$
declare t text;
begin
  foreach t in array array['dextera_enti', 'dextera_ente_percorsi', 'dextera_ente_staff', 'dextera_ente_membri'] loop
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = 'nessun_accesso_diretto') then
      execute format('create policy nessun_accesso_diretto on public.%I for all to public using (false) with check (false)', t);
    end if;
  end loop;
end $$;

alter table public.dextera_classi add column if not exists ente text references public.dextera_enti (id) on delete set null;
alter table public.dextera_offerte add column if not exists ente text references public.dextera_enti (id) on delete set null;
create index if not exists dextera_classi_ente on public.dextera_classi (ente);
create index if not exists dextera_offerte_ente on public.dextera_offerte (ente);

-- catalogo: «riservato»
create or replace function private.nodo_campi(p_ambito text, p_tipo text) returns text[]
language sql immutable set search_path = '' as $$
  select case
    when p_ambito = 'catalogo' then array['nome', 'descrizione', 'nascosto', 'bozza', 'ordine', 'riservato']
    when p_ambito = 'domande' then array['passo', 'd', 'o', 'x', 'c', 's', 'u']
    when p_ambito = 'casi' then array['clues', 'a', 'opts', 'r', 'mid', 'bid']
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
  if p_dati is null or jsonb_typeof(p_dati) <> 'object' or pg_column_size(p_dati) > 60000 then
    raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_nodo';
  end if;
  if coalesce(p_nuovo, false) and coalesce(p_tolto, false) then
    raise exception 'nuovo e tolto insieme' using errcode = 'P0001', hint = 'dextera_nodo';
  end if;

  -- ---------- catalogo dei percorsi (Universo, v0.175.0) ----------
  if p_ambito = 'catalogo' or p_tipo = 'percorso' then
    if p_ambito <> 'catalogo' or p_tipo is distinct from 'percorso' or p_id is null or p_id !~ '^[a-z0-9-]{1,30}$'
       or p_id in ('app', 'mappa', 'catalogo', 'domande', 'casi', 'tutto') then
      raise exception 'id del percorso non valido' using errcode = 'P0001', hint = 'dextera_percorso_id';
    end if;
    if p_id = 'base' and (coalesce(p_tolto, false) or coalesce(p_dati -> 'nascosto' = 'true'::jsonb, false)
        or coalesce(p_dati -> 'riservato' = 'true'::jsonb, false)) then
      raise exception 'il percorso completo non si toglie, non si nasconde e non è riservato' using errcode = 'P0001', hint = 'dextera_percorso_base';
    end if;
    for k, v in select * from jsonb_each(p_dati) loop
      if not (k = any (private.nodo_campi(p_ambito, p_tipo))) then
        raise exception 'campo non ammesso: %', k using errcode = 'P0001', hint = 'dextera_nodo_campo';
      end if;
      if k = 'nome' and not private.testo_ok(v, 80) then
        raise exception 'nome non valido' using errcode = 'P0001', hint = 'dextera_nodo_nome';
      end if;
      if k = 'descrizione' and not (jsonb_typeof(v) = 'null' or private.testo_ok(v, 300)) then
        raise exception 'descrizione non valida' using errcode = 'P0001', hint = 'dextera_nodo';
      end if;
      if k in ('nascosto', 'bozza', 'riservato') and jsonb_typeof(v) not in ('boolean', 'null') then
        raise exception 'campo % non valido', k using errcode = 'P0001', hint = 'dextera_nodo';
      end if;
      if k = 'ordine' and not (jsonb_typeof(v) = 'null' or (jsonb_typeof(v) = 'number' and (v #>> '{}')::numeric between 1 and 99)) then
        raise exception 'posizione non valida' using errcode = 'P0001', hint = 'dextera_nodo';
      end if;
    end loop;
    if coalesce(p_nuovo, false) and not private.testo_ok(p_dati -> 'nome', 80) then
      raise exception 'percorso nuovo senza nome' using errcode = 'P0001', hint = 'dextera_nodo_nuovo';
    end if;
    return;
  end if;
  -- i nodi di un percorso stanno nell'ambito con il suo id: mai negli ambiti riservati
  if p_ambito in ('catalogo', 'tutto') then
    raise exception 'ambito non valido' using errcode = 'P0001', hint = 'dextera_nodo';
  end if;

  -- ---------- domande ----------
  if p_ambito = 'domande' or p_tipo = 'domanda' then
    if p_ambito <> 'domande' or p_tipo is distinct from 'domanda' or p_id is null or char_length(p_id) > 100
       or p_id !~ '^q\.[a-z0-9-]{1,40}(\.[a-z0-9-]{1,40}){1,4}$' then
      raise exception 'id della domanda non valido' using errcode = 'P0001', hint = 'dextera_domanda_id';
    end if;
    for k in select jsonb_object_keys(p_dati) loop
      if not (k = any (private.nodo_campi(p_ambito, p_tipo))) then
        raise exception 'campo non ammesso: %', k using errcode = 'P0001', hint = 'dextera_nodo_campo';
      end if;
    end loop;
    if coalesce(p_tolto, false) then return; end if;
    -- (coalesce: un campo che manca dà null, che in un «if» varrebbe come falso e lascerebbe passare la riga)
    if not coalesce(jsonb_typeof(p_dati -> 'passo') = 'string' and (p_dati ->> 'passo') ~ '^[a-z0-9-]{1,40}\.[0-9]{1,2}$', false)
       or not private.testo_ok(p_dati -> 'd', 2000) or not private.testo_ok(p_dati -> 'x', 3000)
       or not private.testi_ok(p_dati -> 'o', 2, 6, 300)
       or (select count(distinct lower(btrim(e #>> '{}'))) from jsonb_array_elements(p_dati -> 'o') e) <> jsonb_array_length(p_dati -> 'o')
       or (p_dati ? 'c' and not private.testo_ok(p_dati -> 'c', 4000))
       or (p_dati ? 'u' and not private.testo_ok(p_dati -> 'u', 20))
       or (p_dati ? 's' and not (jsonb_typeof(p_dati -> 's') = 'array' and jsonb_array_length(p_dati -> 's') between 1 and 20
           and not exists (select 1 from jsonb_array_elements(p_dati -> 's') e
                           where not (jsonb_typeof(e) = 'number' or (jsonb_typeof(e) = 'string' and char_length(btrim(e #>> '{}')) between 1 and 120))))) then
      raise exception 'domanda incompleta o non valida' using errcode = 'P0001', hint = 'dextera_domanda';
    end if;
    return;
  end if;

  -- ---------- casi clinici ----------
  if p_ambito = 'casi' or p_tipo = 'caso' then
    if p_ambito <> 'casi' or p_tipo is distinct from 'caso' or p_id is null or p_id !~ '^(corpo|neuro|cuore|polmoni)\.[a-z0-9-]{1,20}$' then
      raise exception 'id del caso non valido' using errcode = 'P0001', hint = 'dextera_caso_id';
    end if;
    for k in select jsonb_object_keys(p_dati) loop
      if not (k = any (private.nodo_campi(p_ambito, p_tipo))) then
        raise exception 'campo non ammesso: %', k using errcode = 'P0001', hint = 'dextera_nodo_campo';
      end if;
    end loop;
    if coalesce(p_tolto, false) then return; end if;
    if not private.testi_ok(p_dati -> 'clues', 1, 6, 600) or not private.testo_ok(p_dati -> 'a', 200)
       or not private.testi_ok(p_dati -> 'opts', 2, 6, 200) or not private.testo_ok(p_dati -> 'r', 3000)
       or not exists (select 1 from jsonb_array_elements(p_dati -> 'opts') e where btrim(e #>> '{}') = btrim(p_dati ->> 'a'))
       or (select count(distinct lower(btrim(e #>> '{}'))) from jsonb_array_elements(p_dati -> 'opts') e) <> jsonb_array_length(p_dati -> 'opts')
       or (p_dati ? 'mid' and not (jsonb_typeof(p_dati -> 'mid') = 'string' and (p_dati ->> 'mid') ~ '^[a-z0-9.:-]{1,80}$'))
       or (p_dati ? 'bid' and not (jsonb_typeof(p_dati -> 'bid') = 'string' and (p_dati ->> 'bid') ~ '^[a-z0-9.:-]{1,80}$')) then
      raise exception 'caso incompleto o non valido' using errcode = 'P0001', hint = 'dextera_caso';
    end if;
    return;
  end if;

  -- ---------- corsi, pianeti, satelliti e passi (come nella prima parte) ----------
  if p_id is null or p_id !~ '^[a-z0-9-]{1,40}(\.[0-9]{1,2})?$' or p_tipo is null
     or p_tipo not in ('corso', 'pianeta', 'satellite', 'passo') or (p_tipo = 'passo') <> (p_id like '%.%') then
    raise exception 'id o tipo non valido' using errcode = 'P0001', hint = 'dextera_nodo_id';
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
  if p_ambito = 'mappa' and coalesce(p_nuovo, false) and (
       not (p_dati ? 'nome')
       or (p_tipo <> 'corso' and jsonb_typeof(p_dati -> 'genitore') is distinct from 'string')
       or (p_tipo = 'passo' and not (p_dati ? 'n' and p_dati ? 'tipo'))
       or (p_tipo = 'corso' and not (p_dati ? 'modulo' or p_dati ? 'quiz'))) then
    raise exception 'nodo nuovo incompleto' using errcode = 'P0001', hint = 'dextera_nodo_nuovo';
  end if;
  if p_ambito <> 'mappa' and not coalesce(p_tolto, false) and p_tipo <> 'corso' and jsonb_typeof(p_dati -> 'genitore') is distinct from 'string' then
    raise exception 'genitore mancante' using errcode = 'P0001', hint = 'dextera_nodo';
  end if;
end $$;

-- ---------- aiuti ----------
create or replace function private.codice_ente() returns text
language plpgsql volatile set search_path = '' as $$
declare alfa text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; c text;
begin
  loop
    select string_agg(substr(alfa, 1 + floor(random() * 32)::int, 1), '') into c from generate_series(1, 8);
    exit when not exists (select 1 from public.dextera_enti where codice = c);
  end loop;
  return c;
end $$;
-- l'ente vale oggi? (non archiviato, dentro le date del contratto)
create or replace function private.ente_valido(e public.dextera_enti) returns boolean
language sql stable set search_path = '' as $$
  select not e.archiviato and (e.dal is null or e.dal <= private.oggi()) and (e.al is null or e.al >= private.oggi())
$$;
create or replace function private.ente_percorsi(p_ente text) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(p.percorso order by p.percorso), '[]'::jsonb) from public.dextera_ente_percorsi p where p.ente_id = p_ente
$$;
create or replace function private.ente_usati(p_ente text) returns integer
language sql stable set search_path = '' as $$
  select count(*)::int from public.dextera_ente_membri where ente_id = p_ente
$$;
-- chi chiama è nello staff dell'ente (ruolo minimo: collaboratore o referente)? amministratori e segreteria passano sempre
create or replace function private.solo_ente(p_ente text, p_referente boolean) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); r text;
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  select ruolo into r from public.dextera_ente_staff where ente_id = p_ente and user_id = u;
  if r = 'referente' or (r = 'collaboratore' and not p_referente) then return u; end if;
  return private.solo_segreteria();
end $$;
revoke all on function private.codice_ente(), private.ente_valido(public.dextera_enti), private.ente_percorsi(text), private.ente_usati(text),
  private.solo_ente(text, boolean) from public, anon, authenticated;

-- ---------- app ----------
-- link d'ingresso: nome e percorsi dell'ente dal codice (anche senza account)
create or replace function interno.dextera_ente_info(p_codice text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare e public.dextera_enti;
begin
  select * into e from public.dextera_enti where codice = upper(btrim(coalesce(p_codice, '')));
  if not found or not private.ente_valido(e) then return null; end if;
  return jsonb_build_object('id', e.id, 'nome', e.nome, 'percorsi', private.ente_percorsi(e.id));
end $$;
-- entrare nell'ente con il codice: occupa un posto (chi c'è già non ne occupa un altro)
create or replace function interno.dextera_ente_entra(p_codice text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); e public.dextera_enti;
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  select * into e from public.dextera_enti where codice = upper(btrim(coalesce(p_codice, ''))) for update;
  if not found or e.archiviato then raise exception 'codice sbagliato' using errcode = 'P0001', hint = 'dextera_codice'; end if;
  if not private.ente_valido(e) then raise exception 'contratto scaduto' using errcode = 'P0001', hint = 'dextera_ente_scaduto'; end if;
  if not exists (select 1 from public.dextera_ente_membri where ente_id = e.id and user_id = u) then
    if e.posti is not null and private.ente_usati(e.id) >= e.posti then
      raise exception 'posti finiti' using errcode = 'P0001', hint = 'dextera_ente_pieno';
    end if;
    if (select count(*) from public.dextera_ente_membri where user_id = u) >= 10 then
      raise exception 'troppi enti' using errcode = 'P0001', hint = 'dextera_max_enti';
    end if;
    insert into public.dextera_ente_membri (ente_id, user_id) values (e.id, u);
    perform private.registra('ente_entra', u, u, jsonb_build_object('ente', e.id));
  end if;
  return jsonb_build_object('id', e.id, 'nome', e.nome, 'percorsi', private.ente_percorsi(e.id));
end $$;
create or replace function interno.dextera_ente_esci(p_ente text) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := (select auth.uid());
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  delete from public.dextera_ente_membri where ente_id = p_ente and user_id = u;
  if found then perform private.registra('ente_esci', u, u, jsonb_build_object('ente', p_ente)); end if;
end $$;
-- percorsi riservati che chi chiama può vedere, e i suoi enti
create or replace function interno.dextera_miei_percorsi() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid());
begin
  if u is null then return jsonb_build_object('tutti', false, 'percorsi', '[]'::jsonb, 'enti', '[]'::jsonb); end if;
  return jsonb_build_object(
    'tutti', exists (select 1 from public.staff_role where user_id = u) or exists (select 1 from public.dextera_admin where user_id = u),
    'percorsi', coalesce((select jsonb_agg(distinct x.p) from (
        select p.percorso p from public.dextera_ente_membri m join public.dextera_enti e on e.id = m.ente_id
          join public.dextera_ente_percorsi p on p.ente_id = e.id where m.user_id = u and private.ente_valido(e)
        union select p.percorso from public.dextera_ente_staff s join public.dextera_ente_percorsi p on p.ente_id = s.ente_id where s.user_id = u
        union select c.percorso from public.dextera_classe_studenti s join public.dextera_classi c on c.id = s.classe_id
          where s.user_id = u and not c.archiviata
        union select o.percorso from public.dextera_iscrizioni i join public.dextera_offerte o on o.id = i.offerta_id
          where i.user_id = u and i.stato = 'attiva' and o.percorso is not null) x), '[]'::jsonb),
    'enti', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'nome', e.nome, 'valido', private.ente_valido(e),
        'percorsi', private.ente_percorsi(e.id), 'entrato_il', m.entrato_il) order by e.nome)
      from public.dextera_ente_membri m join public.dextera_enti e on e.id = m.ente_id where m.user_id = u), '[]'::jsonb));
end $$;

-- ---------- gestionale: amministratori e segreteria ----------
create or replace function private.ente_json(e public.dextera_enti) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', e.id, 'nome', e.nome, 'codice', e.codice, 'posti', e.posti, 'usati', private.ente_usati(e.id),
    'dal', e.dal, 'al', e.al, 'nota', e.nota, 'archiviato', e.archiviato, 'valido', private.ente_valido(e), 'creato_il', e.creato_il,
    'percorsi', private.ente_percorsi(e.id),
    'staff', coalesce((select jsonb_agg(jsonb_build_object('user_id', s.user_id, 'ruolo', s.ruolo, 'nome', p.username) order by s.ruolo desc, p.username)
       from public.dextera_ente_staff s left join public.profiles p on p.id = s.user_id where s.ente_id = e.id), '[]'::jsonb),
    'classi', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'percorso', c.percorso, 'archiviata', c.archiviata,
        'studenti', (select count(*) from public.dextera_classe_studenti s where s.classe_id = c.id)) order by c.nome)
       from public.dextera_classi c where c.ente = e.id), '[]'::jsonb),
    'offerte', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'nome', o.nome, 'anno', o.anno, 'percorso', o.percorso, 'archiviata', o.archiviata,
        'iscritti', (select count(*) from public.dextera_iscrizioni i where i.offerta_id = o.id and i.stato = 'attiva')) order by o.nome)
       from public.dextera_offerte o where o.ente = e.id), '[]'::jsonb))
$$;
revoke all on function private.ente_json(public.dextera_enti) from public, anon, authenticated;

create or replace function interno.dextera_admin_enti() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.solo_segreteria();
  return jsonb_build_object('enti', coalesce((select jsonb_agg(private.ente_json(e) order by e.archiviato, e.nome) from public.dextera_enti e), '[]'::jsonb),
    'classi', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'ente', c.ente) order by c.nome) from public.dextera_classi c where not c.archiviata), '[]'::jsonb),
    'offerte', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'nome', o.nome, 'anno', o.anno, 'ente', o.ente) order by o.nome) from public.dextera_offerte o where not o.archiviata), '[]'::jsonb));
end $$;
-- p: {id, nome, posti, dal, al, nota, archiviato, percorsi: [..], nuovo: true per crearlo}
create or replace function interno.dextera_admin_ente_salva(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_segreteria(); i text := p ->> 'id'; nuovo boolean := coalesce((p ->> 'nuovo')::boolean, false); e public.dextera_enti;
  x text;
begin
  if i is null or i !~ '^[a-z0-9-]{2,30}$' then raise exception 'id non valido' using errcode = 'P0001', hint = 'dextera_ente_id'; end if;
  if jsonb_typeof(p -> 'percorsi') is distinct from 'array' or jsonb_array_length(p -> 'percorsi') > 50
     or exists (select 1 from jsonb_array_elements_text(p -> 'percorsi') v where v !~ '^[a-z0-9-]{1,40}$') then
    raise exception 'percorsi non validi' using errcode = 'P0001', hint = 'dextera_ente';
  end if;
  if nuovo then
    if exists (select 1 from public.dextera_enti where id = i) then raise exception 'id già usato' using errcode = 'P0001', hint = 'dextera_ente_doppio'; end if;
    insert into public.dextera_enti (id, nome, codice, posti, dal, al, nota, creato_da)
      values (i, btrim(p ->> 'nome'), private.codice_ente(), (p ->> 'posti')::int, (p ->> 'dal')::date, (p ->> 'al')::date, nullif(btrim(p ->> 'nota'), ''), a)
      returning * into e;
  else
    update public.dextera_enti set nome = btrim(p ->> 'nome'), posti = (p ->> 'posti')::int, dal = (p ->> 'dal')::date, al = (p ->> 'al')::date,
      nota = nullif(btrim(p ->> 'nota'), ''), archiviato = coalesce((p ->> 'archiviato')::boolean, false) where id = i returning * into e;
    if not found then raise exception 'ente non trovato' using errcode = 'P0001', hint = 'dextera_ente_id'; end if;
  end if;
  delete from public.dextera_ente_percorsi where ente_id = i and percorso not in (select jsonb_array_elements_text(p -> 'percorsi'));
  insert into public.dextera_ente_percorsi (ente_id, percorso) select i, v from jsonb_array_elements_text(p -> 'percorsi') v on conflict do nothing;
  perform private.registra(case when nuovo then 'ente_nuovo' else 'ente_cambia' end, a, null, jsonb_build_object('ente', i));
  return private.ente_json(e);
exception when check_violation or not_null_violation or invalid_datetime_format or invalid_text_representation or datetime_field_overflow then
  raise exception 'dati dell''ente non validi' using errcode = 'P0001', hint = 'dextera_ente';
end $$;
create or replace function interno.dextera_admin_ente_codice(p_ente text) returns text
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_ente(p_ente, true); c text := private.codice_ente();
begin
  update public.dextera_enti set codice = c where id = p_ente;
  if not found then raise exception 'ente non trovato' using errcode = 'P0001', hint = 'dextera_ente_id'; end if;
  perform private.registra('ente_codice', a, null, jsonb_build_object('ente', p_ente));
  return c;
end $$;
-- persona dello staff dell'ente: ruolo referente o collaboratore; null = tolta
create or replace function interno.dextera_admin_ente_staff(p_ente text, p_user uuid, p_ruolo text) returns void
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_segreteria();
begin
  if not exists (select 1 from public.dextera_enti where id = p_ente) then raise exception 'ente non trovato' using errcode = 'P0001', hint = 'dextera_ente_id'; end if;
  if p_ruolo is null then delete from public.dextera_ente_staff where ente_id = p_ente and user_id = p_user;
  elsif p_ruolo in ('referente', 'collaboratore') then
    insert into public.dextera_ente_staff (ente_id, user_id, ruolo, dato_da) values (p_ente, p_user, p_ruolo, a)
      on conflict (ente_id, user_id) do update set ruolo = excluded.ruolo, dato_da = a, dato_il = now();
  else raise exception 'ruolo non valido' using errcode = 'P0001', hint = 'dextera_ente'; end if;
  perform private.registra('ente_staff', a, p_user, jsonb_build_object('ente', p_ente, 'ruolo', p_ruolo));
end $$;
-- classe o offerta legata a un ente (null = slegata)
create or replace function interno.dextera_admin_ente_collega(p_tipo text, p_id uuid, p_ente text) returns void
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_segreteria();
begin
  if p_tipo = 'classe' then update public.dextera_classi set ente = p_ente where id = p_id;
  elsif p_tipo = 'offerta' then update public.dextera_offerte set ente = p_ente where id = p_id;
  else raise exception 'tipo non valido' using errcode = 'P0001', hint = 'dextera_ente'; end if;
  if not found then raise exception 'non trovata' using errcode = 'P0001', hint = 'dextera_ente'; end if;
  perform private.registra('ente_collega', a, null, jsonb_build_object('tipo', p_tipo, 'id', p_id, 'ente', p_ente));
exception when foreign_key_violation then raise exception 'ente non trovato' using errcode = 'P0001', hint = 'dextera_ente_id';
end $$;
-- membro aggiunto o tolto dal gestionale (l'amministratore può superare i posti: la pagina lo avvisa)
create or replace function interno.dextera_admin_ente_membro(p_ente text, p_user uuid, p_dentro boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare a uuid;
begin
  if p_dentro then a := private.solo_segreteria();
    insert into public.dextera_ente_membri (ente_id, user_id, via, aggiunto_da) values (p_ente, p_user, 'gestionale', a) on conflict do nothing;
  else a := private.solo_ente(p_ente, true);
    delete from public.dextera_ente_membri where ente_id = p_ente and user_id = p_user;
  end if;
  perform private.registra(case when p_dentro then 'ente_membro' else 'ente_membro_tolto' end, a, p_user, jsonb_build_object('ente', p_ente));
exception when foreign_key_violation then raise exception 'ente o persona non trovati' using errcode = 'P0001', hint = 'dextera_ente_id';
end $$;

-- ---------- gestionale: persone dell'ente (e amministratori) ----------
-- gli enti di cui chi chiama è nello staff (per sapere se aprire il gestionale ridotto)
create or replace function interno.dextera_enti_staff_miei() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'nome', e.nome, 'ruolo', s.ruolo) order by e.nome), '[]'::jsonb)
  from public.dextera_ente_staff s join public.dextera_enti e on e.id = s.ente_id where s.user_id = (select auth.uid())
$$;
-- scheda dell'ente con i membri (nome utente, nome e cognome dell'anagrafica, mai l'email) e le iscrizioni alle sue offerte
create or replace function interno.dextera_ente_scheda(p_ente text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare e public.dextera_enti; r text;
  em boolean := exists (select 1 from public.dextera_admin where user_id = (select auth.uid()))
    or exists (select 1 from public.staff_role where user_id = (select auth.uid()) and ruolo = 'segreteria');
begin
  perform private.solo_ente(p_ente, false);
  select * into e from public.dextera_enti where id = p_ente;
  if not found then raise exception 'ente non trovato' using errcode = 'P0001', hint = 'dextera_ente_id'; end if;
  select ruolo into r from public.dextera_ente_staff where ente_id = p_ente and user_id = (select auth.uid());
  return private.ente_json(e) - case when r = 'collaboratore' then 'codice' else '' end || jsonb_build_object('mio_ruolo', coalesce(r, 'admin'),
    -- persone dell'ente: nome utente, altrimenti nome e cognome dell'anagrafica; l'email solo ad amministratori e segreteria
    'staff', coalesce((select jsonb_agg(jsonb_build_object('user_id', s.user_id, 'ruolo', s.ruolo,
        'nome', coalesce(p.username, nullif(btrim(concat_ws(' ', g.nome, g.cognome)), '')),
        'email', case when em then u.email end) order by s.ruolo desc, p.username)
       from public.dextera_ente_staff s left join public.profiles p on p.id = s.user_id
       left join public.dextera_anagrafica g on g.user_id = s.user_id left join auth.users u on u.id = s.user_id where s.ente_id = p_ente), '[]'::jsonb),
    'membri', coalesce((select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'nome', p.username,
        'nome_vero', nullif(btrim(concat_ws(' ', g.nome, g.cognome)), ''), 'via', m.via, 'entrato_il', m.entrato_il, 'xp', p.xp,
        'email', case when em then u.email end,
        'ultimo', (select max(x.giorno) from public.fleet_days x where x.user_id = m.user_id)) order by p.username nulls last)
      from public.dextera_ente_membri m left join public.profiles p on p.id = m.user_id
      left join public.dextera_anagrafica g on g.user_id = m.user_id left join auth.users u on u.id = m.user_id where m.ente_id = p_ente), '[]'::jsonb),
    'iscrizioni', coalesce((select jsonb_agg(jsonb_build_object('nome', p.username, 'offerta', o.nome, 'stato', i.stato, 'il', i.aggiornata_il) order by i.aggiornata_il desc)
      from public.dextera_iscrizioni i join public.dextera_offerte o on o.id = i.offerta_id left join public.profiles p on p.id = i.user_id
      where o.ente = p_ente), '[]'::jsonb));
end $$;

revoke all on function interno.dextera_ente_info(text), interno.dextera_ente_entra(text), interno.dextera_ente_esci(text),
  interno.dextera_miei_percorsi(), interno.dextera_admin_enti(), interno.dextera_admin_ente_salva(jsonb), interno.dextera_admin_ente_codice(text),
  interno.dextera_admin_ente_staff(text, uuid, text), interno.dextera_admin_ente_collega(text, uuid, text),
  interno.dextera_admin_ente_membro(text, uuid, boolean), interno.dextera_enti_staff_miei(), interno.dextera_ente_scheda(text)
  from public, anon, authenticated, service_role;
grant execute on function interno.dextera_ente_info(text), interno.dextera_miei_percorsi() to anon, authenticated;
grant execute on function interno.dextera_ente_entra(text), interno.dextera_ente_esci(text), interno.dextera_admin_enti(),
  interno.dextera_admin_ente_salva(jsonb), interno.dextera_admin_ente_codice(text), interno.dextera_admin_ente_staff(text, uuid, text),
  interno.dextera_admin_ente_collega(text, uuid, text), interno.dextera_admin_ente_membro(text, uuid, boolean),
  interno.dextera_enti_staff_miei(), interno.dextera_ente_scheda(text) to authenticated;

-- funzioni ponte (security invoker) in public
create or replace function public.dextera_ente_info(p_codice text) returns jsonb language sql stable security invoker set search_path = '' as 'select interno.dextera_ente_info($1)';
create or replace function public.dextera_ente_entra(p_codice text) returns jsonb language sql security invoker set search_path = '' as 'select interno.dextera_ente_entra($1)';
create or replace function public.dextera_ente_esci(p_ente text) returns void language sql security invoker set search_path = '' as 'select interno.dextera_ente_esci($1)';
create or replace function public.dextera_miei_percorsi() returns jsonb language sql stable security invoker set search_path = '' as 'select interno.dextera_miei_percorsi()';
create or replace function public.dextera_admin_enti() returns jsonb language sql stable security invoker set search_path = '' as 'select interno.dextera_admin_enti()';
create or replace function public.dextera_admin_ente_salva(p jsonb) returns jsonb language sql security invoker set search_path = '' as 'select interno.dextera_admin_ente_salva($1)';
create or replace function public.dextera_admin_ente_codice(p_ente text) returns text language sql security invoker set search_path = '' as 'select interno.dextera_admin_ente_codice($1)';
create or replace function public.dextera_admin_ente_staff(p_ente text, p_user uuid, p_ruolo text) returns void language sql security invoker set search_path = '' as 'select interno.dextera_admin_ente_staff($1, $2, $3)';
create or replace function public.dextera_admin_ente_collega(p_tipo text, p_id uuid, p_ente text) returns void language sql security invoker set search_path = '' as 'select interno.dextera_admin_ente_collega($1, $2, $3)';
create or replace function public.dextera_admin_ente_membro(p_ente text, p_user uuid, p_dentro boolean) returns void language sql security invoker set search_path = '' as 'select interno.dextera_admin_ente_membro($1, $2, $3)';
create or replace function public.dextera_enti_staff_miei() returns jsonb language sql stable security invoker set search_path = '' as 'select interno.dextera_enti_staff_miei()';
create or replace function public.dextera_ente_scheda(p_ente text) returns jsonb language sql stable security invoker set search_path = '' as 'select interno.dextera_ente_scheda($1)';
do $$
declare f text;
begin
  foreach f in array array['dextera_ente_info(text)', 'dextera_ente_entra(text)', 'dextera_ente_esci(text)', 'dextera_miei_percorsi()',
    'dextera_admin_enti()', 'dextera_admin_ente_salva(jsonb)', 'dextera_admin_ente_codice(text)', 'dextera_admin_ente_staff(text, uuid, text)',
    'dextera_admin_ente_collega(text, uuid, text)', 'dextera_admin_ente_membro(text, uuid, boolean)', 'dextera_enti_staff_miei()', 'dextera_ente_scheda(text)'] loop
    execute format('comment on function public.%s is %L', f, 'Funzione ponte: chiama interno.' || split_part(f, '(', 1) || ' (security definer, non esposta dall''API).');
    execute format('revoke all on function public.%s from public, anon, authenticated, service_role', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  execute 'grant execute on function public.dextera_ente_info(text), public.dextera_miei_percorsi() to anon';
end $$;

commit;
