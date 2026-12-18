-- Dextera v0.232.0, Corso Standard ABA fase 8 (docs/corso-standard-aba/piano-codice.md): reel verticali.
-- Video brevi (1–3 minuti, un tratto di un video di YouTube da «inizio» a «fine») legati a un satellite di una galassia, da scorrere in
-- verticale nell'app (js/reel.js) con una domanda facoltativa dopo il video. Interruttore per galassia.
--
-- Scelta (scritta anche in CLAUDE.md): lo sblocco si decide SUL SERVER, perché gli id di YouTube sono la parte protetta («Solo live e video»,
-- scelta dell'autore del 18/12/2026): dextera_reel(galassia) dà soltanto i reel aperti per chi chiama, più il numero di quelli ancora chiusi.
-- Un reel è aperto quando valgono insieme:
--   a) galassia: aperta a tutti (voce del catalogo pubblicata senza «riservato» e senza «ente», oppure fra le gratuite di un ente valido),
--      altrimenti private.vede_percorso (membri dell'ente, staff dell'ente, classi, iscrizioni attive, staff di Dextera) o docente
--      di una classe della galassia;
--   b) prodotto (fase 2): se il suo sistema è fra i «corsi_a_pagamento» della voce del catalogo pubblicata, serve un accesso valido oggi a un
--      prodotto che sblocca quel sistema (products.corsi o products.corso);
--   c) data (fase 4): con «lezione» N, chi è STUDENTE in classi non archiviate della galassia che hanno la lezione N nel calendario lo vede
--      dall'inizio della lezione dal vivo (come i passi 2 e 3) o da «aperto dal» (Apri in anticipo), il più presto fra le sue classi; nessun
--      blocco senza account, senza classi della galassia, da docente di una sua classe, per una lezione non ancora nel calendario.
--   Lo staff (staff_role, amministratori, staff di un ente non archiviato: lo stesso «vede tutto» di dextera_miei_corsi_sbloccati) vede tutto,
--   anche i reel non attivi e con l'interruttore spento (anteprima).
-- Sistema (corso) e lezione del reel li copia il gestionale dal satellite scelto (content/mappa.json): il server non legge i file.
--
-- 1. dextera_reel (galassia, corso, nodo = satellite, lezione, yt, inizio, fine, titolo, domanda {d, o, x} come la domanda dei video delle
--    schede, attivo solo con il segno «visto» del docente, ordine) e dextera_reel_conf (galassia → acceso). Nessun accesso diretto.
-- 2. App: dextera_reel(p_galassia) (anche senza account) = {acceso, staff, chiusi, items:[{id, nodo, corso, lezione, titolo, yt, inizio, fine,
--    domanda, ordine, attivo, verificato, visto_il}]}.
-- 3. Gestionale (per ora solo il super amministratore; i permessi per ruolo e per ente nella fase 9): dextera_admin_reel(galassia),
--    dextera_admin_reel_salva(p), dextera_admin_reel_visto(id, visto), dextera_admin_reel_togli(id), dextera_admin_reel_accendi(galassia, acceso).
--    Registro: azione «reel».
-- Da applicare dopo aver pubblicato l'app 0.232.0 e dopo 20270212090000_dextera_video_schede.sql (usa private.domanda_video_ok).
-- Funzioni nuove in «interno» con il ponte in «public» (regola della blindatura). Si può rieseguire.

begin;

-- ---------- 1. tabelle ----------
create table if not exists public.dextera_reel (
  id            bigint generated always as identity primary key,
  galassia      text not null check (galassia ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  corso         text check (corso is null or corso ~ '^[a-z0-9-]{1,40}$'),
  nodo          text not null check (nodo ~ '^[a-z0-9][a-z0-9._-]{0,79}$'),
  lezione       smallint check (lezione is null or lezione between 1 and 20),
  yt            text not null check (yt ~ '^[A-Za-z0-9_-]{11}$'),
  inizio        integer not null check (inizio between 0 and 86400),
  fine          integer not null,
  titolo        text not null check (char_length(btrim(titolo)) between 1 and 120 and titolo !~ '<[A-Za-z/!?]'),
  domanda       jsonb check (domanda is null or private.domanda_video_ok(domanda)),
  attivo        boolean not null default false,
  ordine        integer not null default 0 check (ordine between -100000 and 100000),
  visto_da      uuid references auth.users (id) on delete set null,
  visto_nome    text,
  visto_il      timestamptz,
  creato_il     timestamptz not null default now(),
  aggiornato_il timestamptz not null default now(),
  aggiornato_da uuid references auth.users (id) on delete set null,
  constraint dextera_reel_durata check (fine - inizio between 60 and 180),
  constraint dextera_reel_attivo check (not attivo or visto_il is not null)
);
create index if not exists dextera_reel_galassia on public.dextera_reel (galassia, ordine, id);
create index if not exists dextera_reel_visto_da on public.dextera_reel (visto_da);
create index if not exists dextera_reel_da on public.dextera_reel (aggiornato_da);

create table if not exists public.dextera_reel_conf (
  galassia      text primary key check (galassia ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  acceso        boolean not null default false,
  aggiornato_il timestamptz not null default now(),
  aggiornato_da uuid references auth.users (id) on delete set null
);
create index if not exists dextera_reel_conf_da on public.dextera_reel_conf (aggiornato_da);

alter table public.dextera_reel enable row level security;
alter table public.dextera_reel_conf enable row level security;
revoke all on public.dextera_reel, public.dextera_reel_conf from public, anon, authenticated;
drop policy if exists nessun_accesso_diretto on public.dextera_reel;
create policy nessun_accesso_diretto on public.dextera_reel as restrictive for all to public using (false) with check (false);
drop policy if exists nessun_accesso_diretto on public.dextera_reel_conf;
create policy nessun_accesso_diretto on public.dextera_reel_conf as restrictive for all to public using (false) with check (false);

-- ---------- regole di sblocco ----------
-- «vede tutto» (come dextera_miei_corsi_sbloccati, fase 2)
create or replace function private.reel_staff(u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select u is not null and (exists (select 1 from public.staff_role where user_id = u) or exists (select 1 from public.dextera_admin where user_id = u)
    or exists (select 1 from public.dextera_ente_staff s join public.dextera_enti e on e.id = s.ente_id where s.user_id = u and not e.archiviato))
$$;

-- voce pubblicata del catalogo della galassia ({} se non c'è: galassia dei file)
create or replace function private.reel_cat(g text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((select e -> 'dati' from jsonb_array_elements(private.ultima_righe()) e
                   where e ->> 'ambito' = 'catalogo' and e ->> 'id' = g and jsonb_typeof(e -> 'dati') = 'object'
                     and coalesce((e ->> 'tolto')::boolean, false) = false limit 1), '{}'::jsonb)
$$;

-- a) la galassia: aperta a tutti o vista da chi chiama
create or replace function private.reel_galassia_ok(u uuid, g text, cat jsonb) returns boolean
language sql stable security definer set search_path = '' as $$
  select (coalesce((cat ->> 'riservato')::boolean, false) = false and nullif(cat ->> 'ente', '') is null)
    or exists (select 1 from public.dextera_enti e where g = any (e.gratis) and private.ente_valido(e))
    or private.vede_percorso(u, g)
    or (u is not null and exists (select 1 from public.dextera_classe_docenti d join public.dextera_classi c on c.id = d.classe_id
                                  where d.user_id = u and c.percorso = g and not c.archiviata))
$$;

-- b) il sistema a pagamento a parte (fase 2)
create or replace function private.reel_corso_ok(p_u uuid, p_corso text, p_cat jsonb) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_corso is null or jsonb_typeof(p_cat -> 'corsi_a_pagamento') is distinct from 'array'
    or not (p_cat -> 'corsi_a_pagamento') ? p_corso
    or (p_u is not null and exists (
      select 1 from public.entitlements e join public.products pr on pr.id = e.prodotto
      where e.user_id = p_u and e.dal <= private.oggi_it() and (e.al is null or e.al >= private.oggi_it())
        and (pr.corso = p_corso or p_corso = any (pr.corsi))))
$$;

-- c) la data (fase 4): dall'inizio della lezione dal vivo o da «aperto dal», per chi è studente di una classe della galassia
create or replace function private.reel_data_ok(u uuid, g text, n integer) returns boolean
language sql stable security definer set search_path = '' as $$
  with k as (
    select c.id, bool_or(x.docente) docente from public.dextera_classi c
      join (select classe_id, false docente from public.dextera_classe_studenti where user_id = u
            union all select classe_id, true from public.dextera_classe_docenti where user_id = u) x on x.classe_id = c.id
    where c.percorso = g and not c.archiviata group by c.id)
  select n is null or u is null or not exists (select 1 from k) or exists (select 1 from k where docente)
    or not exists (select 1 from public.dextera_lezioni l join k on k.id = l.classe_id where l.numero = n)
    or exists (select 1 from public.dextera_lezioni l join k on k.id = l.classe_id where l.numero = n and least(l.inizio, l.aperto_dal) <= now())
$$;

create or replace function private.reel_json(r public.dextera_reel, conyt boolean) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', r.id, 'galassia', r.galassia, 'nodo', r.nodo, 'corso', r.corso, 'lezione', r.lezione, 'titolo', r.titolo,
    'yt', case when conyt then r.yt end, 'inizio', r.inizio, 'fine', r.fine, 'domanda', r.domanda, 'ordine', r.ordine, 'attivo', r.attivo,
    'verificato', r.visto_il is not null, 'visto_il', r.visto_il, 'visto_nome', r.visto_nome)
$$;

-- ---------- 2. app ----------
create or replace function interno.dextera_reel(p_galassia text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); st boolean; acc boolean; cat jsonb; gal boolean;
begin
  if p_galassia is null or p_galassia !~ '^[a-z0-9][a-z0-9-]{1,39}$' then
    return jsonb_build_object('acceso', false, 'staff', false, 'chiusi', 0, 'items', '[]'::jsonb);
  end if;
  st := private.reel_staff(u);
  select c.acceso into acc from public.dextera_reel_conf c where c.galassia = p_galassia;
  acc := coalesce(acc, false);
  if not acc and not st then
    return jsonb_build_object('acceso', false, 'staff', false, 'chiusi', 0, 'items', '[]'::jsonb);
  end if;
  cat := private.reel_cat(p_galassia);
  gal := st or private.reel_galassia_ok(u, p_galassia, cat);
  return (with r as (
      select x, (st or (gal and private.reel_corso_ok(u, x.corso, cat) and private.reel_data_ok(u, p_galassia, x.lezione))) ok
      from public.dextera_reel x where x.galassia = p_galassia and (x.attivo or st))
    select jsonb_build_object('acceso', acc, 'staff', st,
      'chiusi', (select count(*) from r where not r.ok),
      'items', coalesce((select jsonb_agg(private.reel_json(r.x, true) order by (r.x).ordine, (r.x).id) from r where r.ok), '[]'::jsonb)));
end $$;

-- ---------- 3. gestionale ----------
create or replace function interno.dextera_admin_reel(p_galassia text default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.solo_superadmin();
  return jsonb_build_object(
    'galassie', coalesce((select jsonb_agg(jsonb_build_object('galassia', g.galassia, 'acceso', coalesce(c.acceso, false),
        'reel', (select count(*) from public.dextera_reel r where r.galassia = g.galassia),
        'attivi', (select count(*) from public.dextera_reel r where r.galassia = g.galassia and r.attivo)) order by g.galassia)
      from (select galassia from public.dextera_reel union select galassia from public.dextera_reel_conf) g
      left join public.dextera_reel_conf c on c.galassia = g.galassia), '[]'::jsonb),
    'galassia', p_galassia,
    'acceso', coalesce((select acceso from public.dextera_reel_conf where galassia = p_galassia), false),
    'items', coalesce((select jsonb_agg(private.reel_json(r, true) order by r.ordine, r.id) from public.dextera_reel r where r.galassia = p_galassia), '[]'::jsonb));
end $$;

-- p: id (vuoto = nuovo), galassia, corso, nodo, lezione, yt, inizio, fine, titolo, domanda, attivo, ordine.
-- Cambiando video, inizio o fine il segno «visto» si toglie (e il reel si spegne): il docente deve riguardarlo.
create or replace function interno.dextera_admin_reel_salva(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_superadmin(); r public.dextera_reel; k text; nuovo boolean; cambia boolean;
begin
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'reel non valido' using errcode = 'P0001', hint = 'dextera_reel'; end if;
  for k in select jsonb_object_keys(p) loop
    if k <> all (array['id', 'galassia', 'corso', 'nodo', 'lezione', 'yt', 'inizio', 'fine', 'titolo', 'domanda', 'attivo', 'ordine']) then
      raise exception 'campo non ammesso: %', k using errcode = 'P0001', hint = 'dextera_reel';
    end if;
  end loop;
  nuovo := nullif(p ->> 'id', '') is null;
  if not nuovo then
    select * into r from public.dextera_reel where id = (p ->> 'id')::bigint;
    if r.id is null then raise exception 'reel non trovato' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  else
    r.ordine := 0; r.attivo := false;
  end if;
  begin
    if p ? 'galassia' then r.galassia := nullif(btrim(p ->> 'galassia'), ''); end if;
    if p ? 'corso' then r.corso := nullif(btrim(p ->> 'corso'), ''); end if;
    if p ? 'nodo' then r.nodo := nullif(btrim(p ->> 'nodo'), ''); end if;
    if p ? 'lezione' then r.lezione := nullif(p ->> 'lezione', '')::smallint; end if;
    cambia := not nuovo and ((p ? 'yt' and p ->> 'yt' is distinct from r.yt)
      or (p ? 'inizio' and (p ->> 'inizio')::integer is distinct from r.inizio)
      or (p ? 'fine' and (p ->> 'fine')::integer is distinct from r.fine));
    if p ? 'yt' then r.yt := nullif(btrim(p ->> 'yt'), ''); end if;
    if p ? 'inizio' then r.inizio := (p ->> 'inizio')::integer; end if;
    if p ? 'fine' then r.fine := (p ->> 'fine')::integer; end if;
    if p ? 'titolo' then r.titolo := btrim(p ->> 'titolo'); end if;
    if p ? 'domanda' then r.domanda := case when jsonb_typeof(p -> 'domanda') = 'null' then null else p -> 'domanda' end; end if;
    if p ? 'attivo' then r.attivo := coalesce((p ->> 'attivo')::boolean, false); end if;
    if p ? 'ordine' then r.ordine := coalesce(nullif(p ->> 'ordine', '')::integer, 0); end if;
  exception when invalid_text_representation or numeric_value_out_of_range then
    raise exception 'numeri non validi' using errcode = 'P0001', hint = 'dextera_reel';
  end;
  if r.galassia is null or r.galassia !~ '^[a-z0-9][a-z0-9-]{1,39}$' or r.nodo is null or r.nodo !~ '^[a-z0-9][a-z0-9._-]{0,79}$'
     or (r.corso is not null and r.corso !~ '^[a-z0-9-]{1,40}$') or (r.lezione is not null and r.lezione not between 1 and 20)
     or r.titolo is null or char_length(r.titolo) not between 1 and 120 or not private.senza_html(r.titolo) then
    raise exception 'galassia, satellite e titolo (fino a 120 caratteri, senza HTML) servono' using errcode = 'P0001', hint = 'dextera_reel';
  end if;
  if r.yt is null or r.yt !~ '^[A-Za-z0-9_-]{11}$' then
    raise exception 'video di YouTube non valido' using errcode = 'P0001', hint = 'dextera_reel_yt';
  end if;
  if r.inizio is null or r.fine is null or r.inizio not between 0 and 86400 or r.fine - r.inizio not between 60 and 180 then
    raise exception 'un reel dura da 1 a 3 minuti' using errcode = 'P0001', hint = 'dextera_reel_durata';
  end if;
  if r.domanda is not null and not private.domanda_video_ok(r.domanda) then
    raise exception 'domanda non valida' using errcode = 'P0001', hint = 'dextera_reel_domanda';
  end if;
  if cambia then r.visto_da := null; r.visto_nome := null; r.visto_il := null; r.attivo := false; end if;
  if r.attivo and r.visto_il is null then
    raise exception 'un reel si attiva dopo il segno «visto» del docente' using errcode = 'P0001', hint = 'dextera_reel_visto';
  end if;
  if nuovo then
    insert into public.dextera_reel (galassia, corso, nodo, lezione, yt, inizio, fine, titolo, domanda, attivo, ordine, aggiornato_da)
      values (r.galassia, r.corso, r.nodo, r.lezione, r.yt, r.inizio, r.fine, r.titolo, r.domanda, false, r.ordine, u) returning id into r.id;
  else
    update public.dextera_reel set galassia = r.galassia, corso = r.corso, nodo = r.nodo, lezione = r.lezione, yt = r.yt, inizio = r.inizio,
      fine = r.fine, titolo = r.titolo, domanda = r.domanda, attivo = r.attivo, ordine = r.ordine, visto_da = r.visto_da,
      visto_nome = r.visto_nome, visto_il = r.visto_il, aggiornato_il = now(), aggiornato_da = u
    where id = r.id;
  end if;
  perform private.registra('reel', u, null, jsonb_build_object('reel', r.id, 'galassia', r.galassia, 'cosa', case when nuovo then 'reel aggiunto' else 'reel salvato' end));
  return interno.dextera_admin_reel(r.galassia) || jsonb_build_object('id', r.id);
end $$;

create or replace function interno.dextera_admin_reel_visto(p_id bigint, p_visto boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_superadmin(); g text;
begin
  update public.dextera_reel set
      visto_da = case when p_visto then u end, visto_nome = case when p_visto then private.nome_staff(u) end,
      visto_il = case when p_visto then now() end, attivo = case when p_visto then attivo else false end,
      aggiornato_il = now(), aggiornato_da = u
    where id = p_id returning galassia into g;
  if g is null then raise exception 'reel non trovato' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  perform private.registra('reel', u, null, jsonb_build_object('reel', p_id, 'galassia', g, 'cosa', case when p_visto then 'reel visto' else 'segno «visto» tolto' end));
  return interno.dextera_admin_reel(g);
end $$;

create or replace function interno.dextera_admin_reel_togli(p_id bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_superadmin(); g text;
begin
  delete from public.dextera_reel where id = p_id returning galassia into g;
  if g is null then raise exception 'reel non trovato' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  perform private.registra('reel', u, null, jsonb_build_object('reel', p_id, 'galassia', g, 'cosa', 'reel tolto'));
  return interno.dextera_admin_reel(g);
end $$;

create or replace function interno.dextera_admin_reel_accendi(p_galassia text, p_acceso boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_superadmin();
begin
  if p_galassia is null or p_galassia !~ '^[a-z0-9][a-z0-9-]{1,39}$' then
    raise exception 'galassia non valida' using errcode = 'P0001', hint = 'dextera_reel';
  end if;
  insert into public.dextera_reel_conf as c (galassia, acceso, aggiornato_il, aggiornato_da) values (p_galassia, coalesce(p_acceso, false), now(), u)
    on conflict (galassia) do update set acceso = excluded.acceso, aggiornato_il = now(), aggiornato_da = u where c.galassia = excluded.galassia;
  perform private.registra('reel', u, null, jsonb_build_object('galassia', p_galassia, 'cosa', case when p_acceso then 'reel accesi' else 'reel spenti' end));
  return interno.dextera_admin_reel(p_galassia);
end $$;

revoke all on function private.reel_staff(uuid), private.reel_cat(text), private.reel_galassia_ok(uuid, text, jsonb),
  private.reel_corso_ok(uuid, text, jsonb), private.reel_data_ok(uuid, text, integer), private.reel_json(public.dextera_reel, boolean)
  from public, anon, authenticated;

-- ---------- 4. permessi e funzioni ponte ----------
do $$ declare f record; begin
  for f in select * from (values
      ('dextera_reel', 'p_galassia text', 'stable', 'select interno.dextera_reel($1)', 'anon,authenticated'),
      ('dextera_admin_reel', 'p_galassia text default null', 'stable', 'select interno.dextera_admin_reel($1)', 'authenticated'),
      ('dextera_admin_reel_salva', 'p jsonb', 'volatile', 'select interno.dextera_admin_reel_salva($1)', 'authenticated'),
      ('dextera_admin_reel_visto', 'p_id bigint, p_visto boolean', 'volatile', 'select interno.dextera_admin_reel_visto($1, $2)', 'authenticated'),
      ('dextera_admin_reel_togli', 'p_id bigint', 'volatile', 'select interno.dextera_admin_reel_togli($1)', 'authenticated'),
      ('dextera_admin_reel_accendi', 'p_galassia text, p_acceso boolean', 'volatile', 'select interno.dextera_admin_reel_accendi($1, $2)', 'authenticated')
    ) v(nome, args, vol, corpo, chi) loop
    execute format('revoke all on function interno.%I from public, anon, authenticated, service_role', f.nome);
    execute format('grant execute on function interno.%I to %s', f.nome, f.chi);
    execute format('create or replace function public.%I(%s) returns jsonb language sql %s security invoker set search_path = %L as %L',
      f.nome, f.args, f.vol, '', f.corpo);
    execute format('comment on function public.%I is %L', f.nome,
      'Funzione ponte: chiama interno.' || f.nome || ' (security definer, non esposta dall''API).');
    execute format('revoke all on function public.%I from public, anon, authenticated, service_role', f.nome);
    execute format('grant execute on function public.%I to %s', f.nome, f.chi);
  end loop;
end $$;

commit;

notify pgrst, 'reload schema';
