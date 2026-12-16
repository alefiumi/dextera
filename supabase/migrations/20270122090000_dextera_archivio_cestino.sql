-- Dextera v0.204.0: Archivio e Cestino del gestionale (chiesti dall'autore il 16/12/2026).
-- Da applicare dall'autore dallo SQL Editor dopo aver pubblicato l'app 0.204.0. Si può rieseguire.
--
-- Archivio: ciò che è archiviato e si può rimettere in uso: enti, classi, corsi (offerte), tipi di documento, casate (archiviate fino a
--   oggi non si vedevano più da nessuna parte). Da lì «Ripristina» (torna in uso) o «Sposta nel cestino».
-- Cestino: ciò che si cancellerà davvero dopo N giorni (30 di partenza; li cambia il super amministratore, da 1 a 365). Da lì «Ripristina»
--   o «Elimina definitivamente» (amministratori). Ci vanno:
--   - le voci archiviate spostate nel cestino (colonna cestino_il sulla loro tabella: restano archiviate, quindi già fuori dall'app);
--     si possono spostare solo se si possono davvero cancellare: un corso con iscrizioni, un ente con ricevute, una casata con punti o
--     membri nello storico restano in archivio (servono a ricevute, classifiche e albo);
--   - i badge dell'ente eliminati e ciò che si elimina in Struttura (galassie, corsi, pianeti, satelliti): copia in dextera_cestino;
--     «Ripristina» rimette la copia (per la Struttura: com'era la bozza di quei nodi quando li hai eliminati; vale dopo «Pubblica»).
-- Pulizia ogni notte (pg_cron, private.cestino_pulisci): cancella ciò che è nel cestino da più di N giorni. Se una voce nel frattempo non
--   si può più cancellare (per esempio un corso che ha ricevuto un'iscrizione) torna in archivio.
-- Il referente di un ente vede e ripristina solo le casate e i badge del suo ente (p_ente); elimina definitivamente solo un amministratore.
-- Restano fuori (hanno già versioni o file nell'archivio dei file): pacchetti, documenti degli studenti, regole e badge di Dextera, battute
-- di DEX, stagioni.

begin;

-- ---------- durata ----------
create table if not exists public.dextera_cestino_conf (
  id             boolean primary key default true check (id),
  giorni         integer not null default 30 check (giorni between 1 and 365),
  aggiornato_da  uuid references auth.users (id) on delete set null,
  aggiornato_il  timestamptz not null default now()
);
create index if not exists dextera_cestino_conf_da on public.dextera_cestino_conf (aggiornato_da);
insert into public.dextera_cestino_conf (id) values (true) on conflict do nothing;
alter table public.dextera_cestino_conf enable row level security;
revoke all on public.dextera_cestino_conf from public, anon, authenticated;
drop policy if exists nessun_accesso_diretto on public.dextera_cestino_conf;
create policy nessun_accesso_diretto on public.dextera_cestino_conf for all to anon, authenticated using (false) with check (false);

create or replace function private.cestino_giorni() returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce((select giorni from public.dextera_cestino_conf where id), 30)
$$;

-- ---------- voci archiviate spostate nel cestino ----------
alter table public.dextera_enti add column if not exists cestino_il timestamptz;
alter table public.dextera_enti add column if not exists cestino_da uuid references auth.users (id) on delete set null;
alter table public.dextera_classi add column if not exists cestino_il timestamptz;
alter table public.dextera_classi add column if not exists cestino_da uuid references auth.users (id) on delete set null;
alter table public.dextera_offerte add column if not exists cestino_il timestamptz;
alter table public.dextera_offerte add column if not exists cestino_da uuid references auth.users (id) on delete set null;
alter table public.dextera_doc_tipi add column if not exists cestino_il timestamptz;
alter table public.dextera_doc_tipi add column if not exists cestino_da uuid references auth.users (id) on delete set null;
alter table public.constellations add column if not exists cestino_il timestamptz;
alter table public.constellations add column if not exists cestino_da uuid references auth.users (id) on delete set null;
create index if not exists dextera_enti_cestino_da on public.dextera_enti (cestino_da);
create index if not exists dextera_classi_cestino_da on public.dextera_classi (cestino_da);
create index if not exists dextera_offerte_cestino_da on public.dextera_offerte (cestino_da);
create index if not exists dextera_doc_tipi_cestino_da on public.dextera_doc_tipi (cestino_da);
create index if not exists constellations_cestino_da on public.constellations (cestino_da);

-- ---------- copie di ciò che si elimina (badge dell'ente, Struttura) ----------
create table if not exists public.dextera_cestino (
  id        uuid primary key default gen_random_uuid(),
  tipo      text not null check (tipo in ('badge_ente', 'struttura')),
  nome      text not null check (char_length(nome) between 1 and 120),
  dove      text check (char_length(dove) <= 60),
  ente_id   text,
  dati      jsonb not null check (jsonb_typeof(dati) = 'object' and pg_column_size(dati) <= 400000),
  messo_da  uuid references auth.users (id) on delete set null,
  messo_il  timestamptz not null default now()
);
create index if not exists dextera_cestino_il on public.dextera_cestino (messo_il);
create index if not exists dextera_cestino_ente on public.dextera_cestino (ente_id);
create index if not exists dextera_cestino_da on public.dextera_cestino (messo_da);
alter table public.dextera_cestino enable row level security;
revoke all on public.dextera_cestino from public, anon, authenticated;
drop policy if exists nessun_accesso_diretto on public.dextera_cestino;
create policy nessun_accesso_diretto on public.dextera_cestino for all to anon, authenticated using (false) with check (false);

-- ---------- regole ----------
-- perché una voce archiviata non si può cancellare davvero ('' = si può)
create or replace function private.cestino_blocco(p_tipo text, p_id text) returns text
language plpgsql stable security definer set search_path = '' as $$
declare n integer;
begin
  if p_tipo = 'offerta' then
    select count(*) into n from public.dextera_iscrizioni where offerta_id = p_id::uuid;
    if n > 0 then return n || case when n = 1 then ' iscrizione' else ' iscrizioni' end || ': resta in archivio (serve a rate e ricevute)'; end if;
  elsif p_tipo = 'ente' then
    if exists (select 1 from public.dextera_ente_ricevute_contatore where ente_id = p_id) then
      return 'ha emesso ricevute: resta in archivio';
    end if;
  elsif p_tipo = 'casata' then
    if exists (select 1 from public.fleet_days where constellation_id = p_id or macro_id = p_id)
       or exists (select 1 from public.season_scores where constellation_id = p_id)
       or exists (select 1 from public.seasons where vincitore = p_id) then
      return 'ha punti nello storico delle stagioni: resta in archivio';
    end if;
    if exists (select 1 from public.constellation_members where constellation_id = p_id or precedente = p_id)
       or exists (select 1 from public.dextera_casate where constellation_id = p_id or precedente = p_id)
       or exists (select 1 from public.constellations where macro = p_id) then
      return 'ha membri, o li ha avuti: resta in archivio';
    end if;
  end if;
  return '';
end $$;

-- ente della voce (per il referente) e permesso
create or replace function private.cestino_permesso(p_tipo text, p_id text, p_ente text) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare amb text;
begin
  if p_ente is null then return private.solo_admin(); end if;
  if p_tipo = 'casata' then
    select ambito into amb from public.constellations where id = p_id;
    if amb is distinct from 'ente-' || p_ente then raise exception 'voce di un altro ente' using errcode = 'P0001', hint = 'dextera_cestino'; end if;
  elsif p_tipo = 'badge_ente' then
    if not exists (select 1 from public.dextera_cestino where id::text = p_id and ente_id = p_ente) then
      raise exception 'voce di un altro ente' using errcode = 'P0001', hint = 'dextera_cestino';
    end if;
  else
    raise exception 'voce non dell''ente' using errcode = 'P0001', hint = 'dextera_cestino';
  end if;
  return private.solo_ente(p_ente, true);
end $$;

-- ---------- elenco ----------
-- p_ente null: tutto (amministratori); p_ente: casate e badge di quell'ente (referente)
create or replace function interno.dextera_archivio(p_ente text default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare g integer := private.cestino_giorni(); u uuid; v jsonb := '[]'::jsonb;
begin
  if p_ente is null then u := private.solo_admin(); else u := private.solo_ente(p_ente, true); end if;
  if p_ente is null then
    v := v || coalesce((select jsonb_agg(jsonb_build_object('tipo', 'ente', 'id', e.id, 'nome', e.nome, 'dove', null,
        'stato', case when e.cestino_il is null then 'archivio' else 'cestino' end, 'il', e.cestino_il, 'da', private.nome(e.cestino_da),
        'scade_il', e.cestino_il + make_interval(days => g), 'blocco', private.cestino_blocco('ente', e.id)))
      from public.dextera_enti e where e.archiviato), '[]'::jsonb);
    v := v || coalesce((select jsonb_agg(jsonb_build_object('tipo', 'classe', 'id', c.id, 'nome', c.nome, 'dove', c.percorso,
        'stato', case when c.cestino_il is null then 'archivio' else 'cestino' end, 'il', c.cestino_il, 'da', private.nome(c.cestino_da),
        'scade_il', c.cestino_il + make_interval(days => g), 'blocco', ''))
      from public.dextera_classi c where c.archiviata), '[]'::jsonb);
    v := v || coalesce((select jsonb_agg(jsonb_build_object('tipo', 'offerta', 'id', o.id, 'nome', o.nome, 'dove', o.ente,
        'stato', case when o.cestino_il is null then 'archivio' else 'cestino' end, 'il', o.cestino_il, 'da', private.nome(o.cestino_da),
        'scade_il', o.cestino_il + make_interval(days => g), 'blocco', private.cestino_blocco('offerta', o.id::text)))
      from public.dextera_offerte o where o.archiviata), '[]'::jsonb);
    v := v || coalesce((select jsonb_agg(jsonb_build_object('tipo', 'doc_tipo', 'id', t.id, 'nome', t.nome, 'dove', null,
        'stato', case when t.cestino_il is null then 'archivio' else 'cestino' end, 'il', t.cestino_il, 'da', private.nome(t.cestino_da),
        'scade_il', t.cestino_il + make_interval(days => g), 'blocco', ''))
      from public.dextera_doc_tipi t where t.archiviato), '[]'::jsonb);
  end if;
  v := v || coalesce((select jsonb_agg(jsonb_build_object('tipo', 'casata', 'id', k.id, 'nome', coalesce(k.simbolo || ' ', '') || k.nome, 'dove', k.ambito,
      'stato', case when k.cestino_il is null then 'archivio' else 'cestino' end, 'il', coalesce(k.cestino_il, k.archiviata_il),
      'da', private.nome(k.cestino_da), 'scade_il', k.cestino_il + make_interval(days => g), 'blocco', private.cestino_blocco('casata', k.id)))
    from public.constellations k where k.archiviata_il is not null and (p_ente is null or k.ambito = 'ente-' || p_ente)), '[]'::jsonb);
  v := v || coalesce((select jsonb_agg(jsonb_build_object('tipo', x.tipo, 'id', x.id, 'nome', x.nome, 'dove', coalesce(x.dove, x.ente_id),
      'stato', 'cestino', 'il', x.messo_il, 'da', private.nome(x.messo_da), 'scade_il', x.messo_il + make_interval(days => g), 'blocco', ''))
    from public.dextera_cestino x where p_ente is null or (x.tipo = 'badge_ente' and x.ente_id = p_ente)), '[]'::jsonb);
  return jsonb_build_object('giorni', g, 'super', private.e_superadmin(u), 'admin', exists (select 1 from public.dextera_admin where user_id = u),
    'voci', v);
end $$;

-- ---------- archivio → in uso ----------
create or replace function interno.dextera_archivio_ripristina(p_tipo text, p_id text, p_ente text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.cestino_permesso(p_tipo, p_id, p_ente); n integer;
begin
  if p_tipo = 'ente' then update public.dextera_enti set archiviato = false where id = p_id and archiviato and cestino_il is null;
  elsif p_tipo = 'classe' then update public.dextera_classi set archiviata = false where id = p_id::uuid and archiviata and cestino_il is null;
  elsif p_tipo = 'offerta' then update public.dextera_offerte set archiviata = false where id = p_id::uuid and archiviata and cestino_il is null;
  elsif p_tipo = 'doc_tipo' then update public.dextera_doc_tipi set archiviato = false where id = p_id::uuid and archiviato and cestino_il is null;
  elsif p_tipo = 'casata' then update public.constellations set archiviata_il = null where id = p_id and archiviata_il is not null and cestino_il is null;
  else raise exception 'tipo sconosciuto' using errcode = 'P0001', hint = 'dextera_cestino';
  end if;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'voce non in archivio' using errcode = 'P0001', hint = 'dextera_cestino'; end if;
  perform private.registra('archivio_ripristina', a, null, jsonb_build_object('tipo', p_tipo, 'id', p_id));
  return interno.dextera_archivio(p_ente);
end $$;

-- ---------- archivio → cestino ----------
create or replace function interno.dextera_cestino_metti(p_tipo text, p_id text, p_ente text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.cestino_permesso(p_tipo, p_id, p_ente); b text := private.cestino_blocco(p_tipo, p_id); n integer;
begin
  if b <> '' then raise exception '%', b using errcode = 'P0001', hint = 'dextera_cestino_blocco'; end if;
  if p_tipo = 'ente' then update public.dextera_enti set cestino_il = now(), cestino_da = a where id = p_id and archiviato and cestino_il is null;
  elsif p_tipo = 'classe' then update public.dextera_classi set cestino_il = now(), cestino_da = a where id = p_id::uuid and archiviata and cestino_il is null;
  elsif p_tipo = 'offerta' then update public.dextera_offerte set cestino_il = now(), cestino_da = a where id = p_id::uuid and archiviata and cestino_il is null;
  elsif p_tipo = 'doc_tipo' then update public.dextera_doc_tipi set cestino_il = now(), cestino_da = a where id = p_id::uuid and archiviato and cestino_il is null;
  elsif p_tipo = 'casata' then update public.constellations set cestino_il = now(), cestino_da = a where id = p_id and archiviata_il is not null and cestino_il is null;
  else raise exception 'tipo sconosciuto' using errcode = 'P0001', hint = 'dextera_cestino';
  end if;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'si sposta nel cestino solo ciò che è in archivio' using errcode = 'P0001', hint = 'dextera_cestino'; end if;
  perform private.registra('cestino_metti', a, null, jsonb_build_object('tipo', p_tipo, 'id', p_id));
  return interno.dextera_archivio(p_ente);
end $$;

-- ---------- cestino → indietro ----------
create or replace function interno.dextera_cestino_ripristina(p_tipo text, p_id text, p_ente text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.cestino_permesso(p_tipo, p_id, p_ente); x public.dextera_cestino; r jsonb; n integer;
begin
  if p_tipo in ('badge_ente', 'struttura') then
    select * into x from public.dextera_cestino where id::text = p_id and tipo = p_tipo;
    if not found then raise exception 'voce non nel cestino' using errcode = 'P0001', hint = 'dextera_cestino'; end if;
    if p_tipo = 'badge_ente' then
      if not exists (select 1 from public.dextera_enti where id = x.ente_id) then
        raise exception 'l''ente non c''è più' using errcode = 'P0001', hint = 'dextera_cestino_ente';
      end if;
      if exists (select 1 from public.dextera_ente_badge where id = x.dati -> 'badge' ->> 'id') then
        raise exception 'c''è già un badge con lo stesso codice' using errcode = 'P0001', hint = 'dextera_cestino_occupato';
      end if;
      insert into public.dextera_ente_badge select * from jsonb_populate_record(null::public.dextera_ente_badge, x.dati -> 'badge');
      insert into public.dextera_ente_badge_assegnati
        select (jsonb_populate_record(null::public.dextera_ente_badge_assegnati, j)).*
        from jsonb_array_elements(coalesce(x.dati -> 'assegnati', '[]'::jsonb)) j
        where exists (select 1 from public.dextera_ente_membri m where m.ente_id = x.ente_id and m.user_id = (j ->> 'user_id')::uuid)
      on conflict do nothing;
    else
      delete from public.nodes n using jsonb_array_elements(coalesce(x.dati -> 'chiavi', '[]'::jsonb)) k
        where n.ambito = k ->> 0 and n.id = k ->> 1;
      for r in select * from jsonb_array_elements(coalesce(x.dati -> 'prima', '[]'::jsonb)) loop
        insert into public.nodes select * from jsonb_populate_record(null::public.nodes, r);
      end loop;
    end if;
    delete from public.dextera_cestino where id = x.id;
  else
    if p_tipo = 'ente' then update public.dextera_enti set cestino_il = null, cestino_da = null where id = p_id and cestino_il is not null;
    elsif p_tipo = 'classe' then update public.dextera_classi set cestino_il = null, cestino_da = null where id = p_id::uuid and cestino_il is not null;
    elsif p_tipo = 'offerta' then update public.dextera_offerte set cestino_il = null, cestino_da = null where id = p_id::uuid and cestino_il is not null;
    elsif p_tipo = 'doc_tipo' then update public.dextera_doc_tipi set cestino_il = null, cestino_da = null where id = p_id::uuid and cestino_il is not null;
    elsif p_tipo = 'casata' then update public.constellations set cestino_il = null, cestino_da = null where id = p_id and cestino_il is not null;
    else raise exception 'tipo sconosciuto' using errcode = 'P0001', hint = 'dextera_cestino';
    end if;
    get diagnostics n = row_count;
    if n = 0 then raise exception 'voce non nel cestino' using errcode = 'P0001', hint = 'dextera_cestino'; end if;
  end if;
  perform private.registra('cestino_ripristina', a, null, jsonb_build_object('tipo', p_tipo, 'id', p_id));
  return interno.dextera_archivio(p_ente);
end $$;

-- ---------- cancellazione definitiva (una voce, o la pulizia della notte) ----------
create or replace function private.cestino_cancella(p_tipo text, p_id text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  begin
    if p_tipo = 'ente' then delete from public.dextera_enti where id = p_id and cestino_il is not null;
    elsif p_tipo = 'classe' then delete from public.dextera_classi where id = p_id::uuid and cestino_il is not null;
    elsif p_tipo = 'offerta' then delete from public.dextera_offerte where id = p_id::uuid and cestino_il is not null;
    elsif p_tipo = 'doc_tipo' then delete from public.dextera_doc_tipi where id = p_id::uuid and cestino_il is not null;
    elsif p_tipo = 'casata' then delete from public.constellations where id = p_id and cestino_il is not null;
    elsif p_tipo in ('badge_ente', 'struttura') then delete from public.dextera_cestino where id::text = p_id and tipo = p_tipo;
    end if;
    return true;
  exception when foreign_key_violation or restrict_violation then
    -- nel frattempo è diventata necessaria (per esempio un'iscrizione): torna in archivio
    if p_tipo = 'ente' then update public.dextera_enti set cestino_il = null, cestino_da = null where id = p_id;
    elsif p_tipo = 'classe' then update public.dextera_classi set cestino_il = null, cestino_da = null where id = p_id::uuid;
    elsif p_tipo = 'offerta' then update public.dextera_offerte set cestino_il = null, cestino_da = null where id = p_id::uuid;
    elsif p_tipo = 'doc_tipo' then update public.dextera_doc_tipi set cestino_il = null, cestino_da = null where id = p_id::uuid;
    elsif p_tipo = 'casata' then update public.constellations set cestino_il = null, cestino_da = null where id = p_id;
    end if;
    return false;
  end;
end $$;

create or replace function interno.dextera_cestino_elimina(p_tipo text, p_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_admin(); x boolean;
begin
  if p_tipo in ('ente', 'classe', 'offerta', 'doc_tipo', 'casata') then
    if (p_tipo = 'ente' and not exists (select 1 from public.dextera_enti where id = p_id and cestino_il is not null))
       or (p_tipo = 'classe' and not exists (select 1 from public.dextera_classi where id = p_id::uuid and cestino_il is not null))
       or (p_tipo = 'offerta' and not exists (select 1 from public.dextera_offerte where id = p_id::uuid and cestino_il is not null))
       or (p_tipo = 'doc_tipo' and not exists (select 1 from public.dextera_doc_tipi where id = p_id::uuid and cestino_il is not null))
       or (p_tipo = 'casata' and not exists (select 1 from public.constellations where id = p_id and cestino_il is not null)) then
      raise exception 'voce non nel cestino' using errcode = 'P0001', hint = 'dextera_cestino';
    end if;
  elsif not exists (select 1 from public.dextera_cestino where id::text = p_id and tipo = p_tipo) then
    raise exception 'voce non nel cestino' using errcode = 'P0001', hint = 'dextera_cestino';
  end if;
  x := private.cestino_cancella(p_tipo, p_id);
  if not x then raise exception 'non si può cancellare: è tornata in archivio' using errcode = 'P0001', hint = 'dextera_cestino_blocco'; end if;
  perform private.registra('cestino_elimina', a, null, jsonb_build_object('tipo', p_tipo, 'id', p_id));
  return interno.dextera_archivio(null);
end $$;

create or replace function private.cestino_pulisci() returns integer
language plpgsql security definer set search_path = '' as $$
declare lim timestamptz := now() - make_interval(days => private.cestino_giorni()); r record; n integer := 0;
begin
  for r in select 'ente' t, id::text i from public.dextera_enti where cestino_il < lim
           union all select 'classe', id::text from public.dextera_classi where cestino_il < lim
           union all select 'offerta', id::text from public.dextera_offerte where cestino_il < lim
           union all select 'doc_tipo', id::text from public.dextera_doc_tipi where cestino_il < lim
           union all select 'casata', id from public.constellations where cestino_il < lim
           union all select tipo, id::text from public.dextera_cestino where messo_il < lim loop
    if private.cestino_cancella(r.t, r.i) then n := n + 1; end if;
  end loop;
  if n > 0 then perform private.registra('cestino_pulizia', null, null, jsonb_build_object('cancellate', n)); end if;
  return n;
end $$;

-- ---------- durata (super amministratore) ----------
create or replace function interno.dextera_cestino_giorni_salva(p_giorni integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_superadmin();
begin
  if p_giorni is null or p_giorni not between 1 and 365 then
    raise exception 'giorni tra 1 e 365' using errcode = 'P0001', hint = 'dextera_cestino_giorni';
  end if;
  insert into public.dextera_cestino_conf (id, giorni, aggiornato_da, aggiornato_il) values (true, p_giorni, a, now())
    on conflict (id) do update set giorni = excluded.giorni, aggiornato_da = excluded.aggiornato_da, aggiornato_il = excluded.aggiornato_il;
  perform private.registra('cestino_giorni', a, null, jsonb_build_object('giorni', p_giorni));
  return interno.dextera_archivio(null);
end $$;

-- ---------- Struttura: copia della bozza dei nodi prima di eliminarli (il gestionale la chiede, poi elimina come prima) ----------
-- p_chiavi = [[ambito, id], …] dei nodi che l'eliminazione cambia; p_dove = che cosa è («galassia», «pianeta»…)
create or replace function interno.dextera_cestino_struttura(p_nome text, p_dove text, p_chiavi jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_admin(); i uuid;
begin
  if jsonb_typeof(p_chiavi) is distinct from 'array' or jsonb_array_length(p_chiavi) not between 1 and 500
     or exists (select 1 from jsonb_array_elements(p_chiavi) k where jsonb_typeof(k) <> 'array' or jsonb_array_length(k) <> 2
                  or jsonb_typeof(k -> 0) <> 'string' or jsonb_typeof(k -> 1) <> 'string') then
    raise exception 'chiavi non valide' using errcode = 'P0001', hint = 'dextera_cestino';
  end if;
  insert into public.dextera_cestino (tipo, nome, dove, dati, messo_da)
  values ('struttura', left(coalesce(nullif(btrim(p_nome), ''), '?'), 120), left(nullif(btrim(p_dove), ''), 60),
    jsonb_build_object('chiavi', p_chiavi, 'prima', coalesce((select jsonb_agg(to_jsonb(n)) from public.nodes n
      join jsonb_array_elements(p_chiavi) k on n.ambito = k ->> 0 and n.id = k ->> 1), '[]'::jsonb)), a)
  returning id into i;
  return i;
end $$;

-- ---------- badge dell'ente: «Cancella» manda nel cestino ----------
create or replace function interno.dextera_ente_badge_togli(p_ente text, p_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_ente(p_ente, true); d public.dextera_ente_badge;
begin
  select * into d from public.dextera_ente_badge where id = p_id and ente_id = p_ente;
  if not found then raise exception 'badge non trovato' using errcode = 'P0001', hint = 'dextera_badge'; end if;
  insert into public.dextera_cestino (tipo, nome, dove, ente_id, dati, messo_da)
  values ('badge_ente', left(coalesce(d.icona || ' ', '') || d.nome, 120), null, p_ente,
    jsonb_build_object('badge', to_jsonb(d), 'assegnati', coalesce((select jsonb_agg(to_jsonb(x)) from public.dextera_ente_badge_assegnati x
      where x.badge_id = p_id), '[]'::jsonb)), a);
  delete from public.dextera_ente_badge where id = p_id and ente_id = p_ente;
  perform private.registra('ente_badge_tolto', a, null, jsonb_build_object('ente', p_ente, 'badge', p_id, 'cestino', true));
  return interno.dextera_ente_badge_lista(p_ente);
end $$;

-- ---------- permessi e ponti ----------
revoke all on function private.cestino_giorni(), private.cestino_blocco(text, text), private.cestino_permesso(text, text, text),
  private.cestino_cancella(text, text), private.cestino_pulisci() from public, anon, authenticated;
revoke all on function interno.dextera_archivio(text), interno.dextera_archivio_ripristina(text, text, text),
  interno.dextera_cestino_metti(text, text, text), interno.dextera_cestino_ripristina(text, text, text),
  interno.dextera_cestino_elimina(text, text), interno.dextera_cestino_giorni_salva(integer),
  interno.dextera_cestino_struttura(text, text, jsonb) from public, anon, authenticated, service_role;
grant execute on function interno.dextera_archivio(text), interno.dextera_archivio_ripristina(text, text, text),
  interno.dextera_cestino_metti(text, text, text), interno.dextera_cestino_ripristina(text, text, text),
  interno.dextera_cestino_elimina(text, text), interno.dextera_cestino_giorni_salva(integer),
  interno.dextera_cestino_struttura(text, text, jsonb) to authenticated;

create or replace function public.dextera_archivio(p_ente text default null) returns jsonb language sql security invoker set search_path = '' as 'select interno.dextera_archivio($1)';
create or replace function public.dextera_archivio_ripristina(p_tipo text, p_id text, p_ente text default null) returns jsonb language sql security invoker set search_path = '' as 'select interno.dextera_archivio_ripristina($1, $2, $3)';
create or replace function public.dextera_cestino_metti(p_tipo text, p_id text, p_ente text default null) returns jsonb language sql security invoker set search_path = '' as 'select interno.dextera_cestino_metti($1, $2, $3)';
create or replace function public.dextera_cestino_ripristina(p_tipo text, p_id text, p_ente text default null) returns jsonb language sql security invoker set search_path = '' as 'select interno.dextera_cestino_ripristina($1, $2, $3)';
create or replace function public.dextera_cestino_elimina(p_tipo text, p_id text) returns jsonb language sql security invoker set search_path = '' as 'select interno.dextera_cestino_elimina($1, $2)';
create or replace function public.dextera_cestino_giorni_salva(p_giorni integer) returns jsonb language sql security invoker set search_path = '' as 'select interno.dextera_cestino_giorni_salva($1)';
create or replace function public.dextera_cestino_struttura(p_nome text, p_dove text, p_chiavi jsonb) returns uuid language sql security invoker set search_path = '' as 'select interno.dextera_cestino_struttura($1, $2, $3)';
revoke all on function public.dextera_archivio(text), public.dextera_archivio_ripristina(text, text, text),
  public.dextera_cestino_metti(text, text, text), public.dextera_cestino_ripristina(text, text, text),
  public.dextera_cestino_elimina(text, text), public.dextera_cestino_giorni_salva(integer),
  public.dextera_cestino_struttura(text, text, jsonb) from public, anon;
grant execute on function public.dextera_archivio(text), public.dextera_archivio_ripristina(text, text, text),
  public.dextera_cestino_metti(text, text, text), public.dextera_cestino_ripristina(text, text, text),
  public.dextera_cestino_elimina(text, text), public.dextera_cestino_giorni_salva(integer),
  public.dextera_cestino_struttura(text, text, jsonb) to authenticated;

-- ---------- pulizia ogni notte ----------
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('dextera-pulisci-cestino', '25 3 * * *', 'select private.cestino_pulisci()');
  else
    raise notice 'pg_cron non disponibile: il cestino si svuota a mano con select private.cestino_pulisci();';
  end if;
end $$;

commit;
notify pgrst, 'reload schema';
