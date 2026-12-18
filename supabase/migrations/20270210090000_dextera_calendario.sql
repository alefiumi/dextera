-- Dextera v0.227.0, Corso Standard ABA fase 3 (docs/corso-standard-aba/piano-codice.md): calendario delle lezioni dal vivo.
-- L'edizione di un corso è una classe (dextera_classi, già legata a offerta ed ente): ogni classe ha fino a 20 lezioni (numero = campo
-- «lezione» dei satelliti in content/mappa.json; nel Corso Standard ABA 1–10 Livello 1, 11–20 Livello 2).
--
-- 1. dextera_lezioni: classe, numero 1–20, titolo, inizio, durata in minuti, link della live, link della registrazione, da quando si vede
--    la registrazione (registrazione_il; vuoto = dalla fine della lezione), nota, aperto_dal («Apri in anticipo»: da quando i satelliti di
--    quella lezione sono aperti, prima della regola del calendario; la usa l'app dalla fase 4). Nessun accesso diretto.
-- 2. Gestionale (per ora solo il super amministratore; i permessi per ruolo e per ente arrivano nella fase 9):
--    dextera_admin_lezioni(classe), dextera_admin_lezione_salva(classe, numero, dati), dextera_admin_lezione_togli(classe, numero),
--    dextera_admin_lezioni_copia(da, a, giorni, link), dextera_admin_lezione_apri(classe, numero, dal). Registro: azione «calendario».
-- 3. App: dextera_mio_calendario() (solo con l'account): le lezioni delle classi della persona (studente o docente, classi non archiviate).
--    Allo studente il link della live solo da 30 minuti prima dell'inizio alla fine, la registrazione solo dopo la fine (e da
--    registrazione_il); al docente della classe sempre.
-- 4. Promemoria: private.promemoria_lezioni() con pg_cron ogni 10 minuti: il giorno prima (dalle 9, ora italiana) e un'ora prima, a
--    studenti e docenti della classe (private.notifica, gruppo «studio»). La chiave contiene l'inizio: se la lezione si sposta il
--    promemoria riparte.
-- Da applicare dopo aver pubblicato l'app 0.227.0. Funzioni nuove in «interno» con il ponte in «public» (regola della blindatura).
-- Si può rieseguire.

begin;

-- ---------- 1. tabella ----------
create table if not exists public.dextera_lezioni (
  id                 uuid primary key default gen_random_uuid(),
  classe_id          uuid not null references public.dextera_classi (id) on delete cascade,
  numero             smallint not null check (numero between 1 and 20),
  titolo             text check (titolo is null or char_length(titolo) between 1 and 120),
  inizio             timestamptz,
  durata             smallint not null default 120 check (durata between 15 and 480),
  link_live          text check (link_live is null or (link_live ~ '^https://[^\s<>"]+$' and char_length(link_live) <= 500)),
  link_registrazione text check (link_registrazione is null or (link_registrazione ~ '^https://[^\s<>"]+$' and char_length(link_registrazione) <= 500)),
  registrazione_il   timestamptz,
  nota               text check (nota is null or char_length(nota) <= 500),
  aperto_dal         timestamptz,
  aggiornato_il      timestamptz not null default now(),
  aggiornato_da      uuid references auth.users (id) on delete set null,
  unique (classe_id, numero)
);
create index if not exists dextera_lezioni_inizio on public.dextera_lezioni (inizio);
create index if not exists dextera_lezioni_da on public.dextera_lezioni (aggiornato_da);
alter table public.dextera_lezioni enable row level security;
revoke all on public.dextera_lezioni from public, anon, authenticated;
drop policy if exists nessun_accesso_diretto on public.dextera_lezioni;
create policy nessun_accesso_diretto on public.dextera_lezioni as restrictive for all to public using (false) with check (false);

-- una lezione per il gestionale (tutto)
create or replace function private.lezione_json(l public.dextera_lezioni) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('numero', l.numero, 'titolo', l.titolo, 'inizio', l.inizio, 'durata', l.durata,
    'fine', l.inizio + make_interval(mins => l.durata), 'link_live', l.link_live, 'link_registrazione', l.link_registrazione,
    'registrazione_il', l.registrazione_il, 'nota', l.nota, 'aperto_dal', l.aperto_dal, 'aggiornato_il', l.aggiornato_il)
$$;
revoke all on function private.lezione_json(public.dextera_lezioni) from public, anon, authenticated;

-- ---------- 2. gestionale ----------
create or replace function interno.dextera_admin_lezioni(p_classe uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare c public.dextera_classi;
begin
  perform private.solo_superadmin();
  select * into c from public.dextera_classi where id = p_classe;
  if c.id is null then raise exception 'classe non trovata' using errcode = 'P0001', hint = 'dextera_classe'; end if;
  return jsonb_build_object(
    'classe', jsonb_build_object('id', c.id, 'nome', c.nome, 'percorso', c.percorso, 'ente', c.ente, 'archiviata', c.archiviata,
      'studenti', (select count(*) from public.dextera_classe_studenti s where s.classe_id = c.id)),
    'lezioni', coalesce((select jsonb_agg(private.lezione_json(l) order by l.numero) from public.dextera_lezioni l where l.classe_id = c.id), '[]'::jsonb));
end $$;

-- p_dati: titolo, inizio, durata, link_live, link_registrazione, registrazione_il, nota (chiave assente = resta com'è; null o '' = vuoto)
create or replace function interno.dextera_admin_lezione_salva(p_classe uuid, p_numero integer, p_dati jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_superadmin(); l public.dextera_lezioni; k text; v text;
begin
  if not exists (select 1 from public.dextera_classi where id = p_classe) then
    raise exception 'classe non trovata' using errcode = 'P0001', hint = 'dextera_classe';
  end if;
  if p_numero is null or p_numero not between 1 and 20 then
    raise exception 'numero della lezione da 1 a 20' using errcode = 'P0001', hint = 'dextera_lezione_numero';
  end if;
  if p_dati is null or jsonb_typeof(p_dati) <> 'object' then p_dati := '{}'::jsonb; end if;
  for k in select jsonb_object_keys(p_dati) loop
    if k <> all (array['titolo', 'inizio', 'durata', 'link_live', 'link_registrazione', 'registrazione_il', 'nota']) then
      raise exception 'campo non ammesso: %', k using errcode = 'P0001', hint = 'dextera_lezione';
    end if;
  end loop;
  select * into l from public.dextera_lezioni where classe_id = p_classe and numero = p_numero;
  if l.id is null then l.classe_id := p_classe; l.numero := p_numero; l.durata := 120; end if;
  begin
    if p_dati ? 'titolo' then l.titolo := nullif(btrim(p_dati ->> 'titolo'), ''); end if;
    if p_dati ? 'inizio' then l.inizio := nullif(p_dati ->> 'inizio', '')::timestamptz; end if;
    if p_dati ? 'durata' then l.durata := coalesce(nullif(p_dati ->> 'durata', '')::smallint, 120); end if;
    if p_dati ? 'link_live' then l.link_live := nullif(btrim(p_dati ->> 'link_live'), ''); end if;
    if p_dati ? 'link_registrazione' then l.link_registrazione := nullif(btrim(p_dati ->> 'link_registrazione'), ''); end if;
    if p_dati ? 'registrazione_il' then l.registrazione_il := nullif(p_dati ->> 'registrazione_il', '')::timestamptz; end if;
    if p_dati ? 'nota' then l.nota := nullif(btrim(p_dati ->> 'nota'), ''); end if;
  exception when invalid_datetime_format or datetime_field_overflow or invalid_text_representation or numeric_value_out_of_range then
    raise exception 'data, ora o durata non valide' using errcode = 'P0001', hint = 'dextera_lezione_data';
  end;
  if l.link_live is not null and (l.link_live !~ '^https://[^\s<>"]+$' or char_length(l.link_live) > 500)
     or l.link_registrazione is not null and (l.link_registrazione !~ '^https://[^\s<>"]+$' or char_length(l.link_registrazione) > 500) then
    raise exception 'i link devono cominciare con https://' using errcode = 'P0001', hint = 'dextera_lezione_link';
  end if;
  if l.durata not between 15 and 480 then
    raise exception 'durata da 15 a 480 minuti' using errcode = 'P0001', hint = 'dextera_lezione_data';
  end if;
  if char_length(coalesce(l.titolo, '')) > 120 or char_length(coalesce(l.nota, '')) > 500 then
    raise exception 'titolo fino a 120 caratteri, nota fino a 500' using errcode = 'P0001', hint = 'dextera_lezione';
  end if;
  insert into public.dextera_lezioni as x (classe_id, numero, titolo, inizio, durata, link_live, link_registrazione, registrazione_il, nota,
      aperto_dal, aggiornato_il, aggiornato_da)
    values (l.classe_id, l.numero, l.titolo, l.inizio, l.durata, l.link_live, l.link_registrazione, l.registrazione_il, l.nota, l.aperto_dal, now(), u)
    on conflict (classe_id, numero) do update set titolo = excluded.titolo, inizio = excluded.inizio, durata = excluded.durata,
      link_live = excluded.link_live, link_registrazione = excluded.link_registrazione, registrazione_il = excluded.registrazione_il,
      nota = excluded.nota, aggiornato_il = now(), aggiornato_da = u
    where x.classe_id = excluded.classe_id and x.numero = excluded.numero;
  perform private.registra('calendario', u, null, jsonb_build_object('classe', p_classe, 'numero', p_numero, 'cosa', 'lezione salvata'));
  return interno.dextera_admin_lezioni(p_classe);
end $$;

create or replace function interno.dextera_admin_lezione_togli(p_classe uuid, p_numero integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_superadmin();
begin
  delete from public.dextera_lezioni where classe_id = p_classe and numero = p_numero;
  if found then
    perform private.registra('calendario', u, null, jsonb_build_object('classe', p_classe, 'numero', p_numero, 'cosa', 'lezione tolta'));
  end if;
  return interno.dextera_admin_lezioni(p_classe);
end $$;

-- copia titolo, inizio (spostato di p_giorni), durata, nota e «aperto dal» (spostato) dalla classe p_da alla classe p_a; i link solo con
-- p_link. Le lezioni della classe p_a con lo stesso numero si sostituiscono, le altre restano.
create or replace function interno.dextera_admin_lezioni_copia(p_da uuid, p_a uuid, p_giorni integer, p_link boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_superadmin(); n integer; s interval := make_interval(days => coalesce(p_giorni, 0));
begin
  if p_da is null or p_a is null or p_da = p_a or not exists (select 1 from public.dextera_classi where id = p_da)
     or not exists (select 1 from public.dextera_classi where id = p_a) then
    raise exception 'scegli due classi diverse' using errcode = 'P0001', hint = 'dextera_classe';
  end if;
  if abs(coalesce(p_giorni, 0)) > 3650 then
    raise exception 'spostamento troppo grande' using errcode = 'P0001', hint = 'dextera_lezione_data';
  end if;
  insert into public.dextera_lezioni as x (classe_id, numero, titolo, inizio, durata, link_live, link_registrazione, registrazione_il, nota,
      aperto_dal, aggiornato_il, aggiornato_da)
    select p_a, l.numero, l.titolo, l.inizio + s, l.durata,
      case when p_link then l.link_live end, case when p_link then l.link_registrazione end,
      case when p_link then l.registrazione_il + s end, l.nota, l.aperto_dal + s, now(), u
    from public.dextera_lezioni l where l.classe_id = p_da
    on conflict (classe_id, numero) do update set titolo = excluded.titolo, inizio = excluded.inizio, durata = excluded.durata,
      link_live = excluded.link_live, link_registrazione = excluded.link_registrazione, registrazione_il = excluded.registrazione_il,
      nota = excluded.nota, aperto_dal = excluded.aperto_dal, aggiornato_il = now(), aggiornato_da = u
    where x.classe_id = excluded.classe_id and x.numero = excluded.numero;
  get diagnostics n = row_count;
  perform private.registra('calendario', u, null, jsonb_build_object('classe', p_a, 'da', p_da, 'giorni', coalesce(p_giorni, 0),
    'lezioni', n, 'cosa', 'lezioni copiate'));
  return interno.dextera_admin_lezioni(p_a);
end $$;

-- «Apri in anticipo»: i satelliti della lezione sono aperti da p_dal (null = segue il calendario). Se la lezione non c'è, la crea.
create or replace function interno.dextera_admin_lezione_apri(p_classe uuid, p_numero integer, p_dal timestamptz) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_superadmin();
begin
  if not exists (select 1 from public.dextera_classi where id = p_classe) then
    raise exception 'classe non trovata' using errcode = 'P0001', hint = 'dextera_classe';
  end if;
  if p_numero is null or p_numero not between 1 and 20 then
    raise exception 'numero della lezione da 1 a 20' using errcode = 'P0001', hint = 'dextera_lezione_numero';
  end if;
  insert into public.dextera_lezioni as x (classe_id, numero, aperto_dal, aggiornato_il, aggiornato_da)
    values (p_classe, p_numero, p_dal, now(), u)
    on conflict (classe_id, numero) do update set aperto_dal = excluded.aperto_dal, aggiornato_il = now(), aggiornato_da = u
    where x.classe_id = excluded.classe_id and x.numero = excluded.numero;
  perform private.registra('calendario', u, null, jsonb_build_object('classe', p_classe, 'numero', p_numero,
    'cosa', case when p_dal is null then 'apertura anticipata tolta' else 'aperta in anticipo' end));
  return interno.dextera_admin_lezioni(p_classe);
end $$;

-- ---------- 3. app ----------
create or replace function interno.dextera_mio_calendario() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); t timestamptz := now();
begin
  if u is null then return jsonb_build_object('ora', t, 'classi', '[]'::jsonb); end if;
  return jsonb_build_object('ora', t, 'classi', coalesce((select jsonb_agg(jsonb_build_object(
      'id', c.id, 'nome', c.nome, 'percorso', c.percorso, 'ente', c.ente, 'docente', k.docente,
      'lezioni', coalesce((select jsonb_agg(jsonb_build_object(
          'numero', l.numero, 'titolo', l.titolo, 'inizio', l.inizio, 'durata', l.durata,
          'fine', l.inizio + make_interval(mins => l.durata), 'nota', l.nota, 'aperto_dal', l.aperto_dal,
          'live', l.link_live is not null,
          'link_live', case when l.link_live is not null and (k.docente or (l.inizio is not null
              and t >= l.inizio - interval '30 minutes' and t <= l.inizio + make_interval(mins => l.durata))) then l.link_live end,
          'registrazione', l.link_registrazione is not null,
          'link_registrazione', case when l.link_registrazione is not null and (k.docente or (l.inizio is not null
              and t >= l.inizio + make_interval(mins => l.durata) and (l.registrazione_il is null or t >= l.registrazione_il)))
              then l.link_registrazione end)
        order by l.numero) from public.dextera_lezioni l where l.classe_id = c.id), '[]'::jsonb))
      order by c.nome)
    from public.dextera_classi c
    join (select x.classe_id, bool_or(x.docente) docente from (
            select classe_id, false docente from public.dextera_classe_studenti where user_id = u
            union all select classe_id, true from public.dextera_classe_docenti where user_id = u) x group by x.classe_id) k
      on k.classe_id = c.id
    where not c.archiviata), '[]'::jsonb));
end $$;

-- ---------- 4. promemoria ----------
create or replace function private.promemoria_lezioni() returns integer
language plpgsql security definer set search_path = '' as $$
declare r record; n integer := 0; t timestamptz := now(); oggi date := private.oggi_it();
  ora_it integer := extract(hour from (now() at time zone 'Europe/Rome'))::integer;
begin
  for r in
    select l.id, l.numero, l.titolo, l.inizio, c.nome classe, p.user_id,
      case when l.inizio <= t + interval '65 minutes' then 'h' else 'g' end quando
    from public.dextera_lezioni l join public.dextera_classi c on c.id = l.classe_id
    join (select classe_id, user_id from public.dextera_classe_studenti
          union select classe_id, user_id from public.dextera_classe_docenti) p on p.classe_id = l.classe_id
    where not c.archiviata and l.inizio is not null and l.inizio > t
      and (l.inizio <= t + interval '65 minutes'
           or (ora_it >= 9 and (l.inizio at time zone 'Europe/Rome')::date = oggi + 1))
  loop
    n := n + private.notifica(r.user_id, 'lezione', 'studio',
      case r.quando when 'h' then 'Tra poco la lezione ' || r.numero || ' alle ' || to_char(r.inizio at time zone 'Europe/Rome', 'HH24:MI')
                    else 'Domani la lezione ' || r.numero || ' alle ' || to_char(r.inizio at time zone 'Europe/Rome', 'HH24:MI') end,
      coalesce('«' || left(r.titolo, 120) || '» · ', '') || left(r.classe, 80)
        || case r.quando when 'h' then '. Il link per collegarti si apre 30 minuti prima.' else '.' end,
      jsonb_build_object('tab', 'path'),
      'lez:' || r.id || ':' || r.quando || ':' || extract(epoch from r.inizio)::bigint);
  end loop;
  return n;
end $$;
revoke all on function private.promemoria_lezioni() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('dextera-promemoria-lezioni', '*/10 * * * *', 'select private.promemoria_lezioni()');
  else
    raise notice 'pg_cron non disponibile: i promemoria delle lezioni si mandano a mano con select private.promemoria_lezioni();';
  end if;
end $$;

-- ---------- 5. permessi e funzioni ponte ----------
do $$ declare f record; begin
  for f in select * from (values
      ('dextera_admin_lezioni', 'p_classe uuid', 'stable', 'select interno.dextera_admin_lezioni($1)'),
      ('dextera_admin_lezione_salva', 'p_classe uuid, p_numero integer, p_dati jsonb', 'volatile', 'select interno.dextera_admin_lezione_salva($1, $2, $3)'),
      ('dextera_admin_lezione_togli', 'p_classe uuid, p_numero integer', 'volatile', 'select interno.dextera_admin_lezione_togli($1, $2)'),
      ('dextera_admin_lezioni_copia', 'p_da uuid, p_a uuid, p_giorni integer, p_link boolean default false', 'volatile', 'select interno.dextera_admin_lezioni_copia($1, $2, $3, $4)'),
      ('dextera_admin_lezione_apri', 'p_classe uuid, p_numero integer, p_dal timestamptz', 'volatile', 'select interno.dextera_admin_lezione_apri($1, $2, $3)'),
      ('dextera_mio_calendario', '', 'stable', 'select interno.dextera_mio_calendario()')
    ) v(nome, args, vol, corpo) loop
    execute format('revoke all on function interno.%I from public, anon, authenticated, service_role', f.nome);
    execute format('grant execute on function interno.%I to authenticated', f.nome);
    execute format('create or replace function public.%I(%s) returns jsonb language sql %s security invoker set search_path = %L as %L',
      f.nome, f.args, f.vol, '', f.corpo);
    execute format('comment on function public.%I is %L', f.nome,
      'Funzione ponte: chiama interno.' || f.nome || ' (security definer, non esposta dall''API).');
    execute format('revoke all on function public.%I from public, anon, authenticated, service_role', f.nome);
    execute format('grant execute on function public.%I to authenticated', f.nome);
  end loop;
end $$;

commit;

notify pgrst, 'reload schema';
