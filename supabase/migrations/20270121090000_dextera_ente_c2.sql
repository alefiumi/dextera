-- Dextera v0.200.0, rilascio C2 (decisioni dell'autore del 16/12/2026, docs/universo.md sezione 6): il referente è l'amministratore
-- dell'ente. Da applicare DOPO la pubblicazione dell'app (l'app funziona anche senza: le parti nuove restano nascoste).
--   1. informativa privacy dell'ente: testo scritto dal referente, mostrato a chi entra; si ricorda quando ogni membro l'ha letta
--   2. scheda dell'ente: il referente vede le email dei membri e dello staff; aggiunge persone con l'email del loro account
--   3. riepilogo degli studenti e scheda completa dello studente (solo referente, amministratori e segreteria)
--   4. badge dell'ente: con tipo e soglia (si prendono dall'app) o a mano (li dà il referente); visibili solo nell'ente.
--      Tabelle proprie, non badge_classes/badge_assertions (in comune con BodyMania e leggibili da tutti)
--   5. regole e badge di Dextera: campo «ambito» dei badge (generale, anatomia, galassia:<id>, corso:<id>)
-- Funzioni security definer in «interno» (non esposto), ponti security invoker in «public».
begin;

-- ======================================================================================================================
-- 1. informativa dell'ente
-- ======================================================================================================================
alter table public.dextera_enti add column if not exists privacy text;
alter table public.dextera_enti add column if not exists privacy_il timestamptz;
alter table public.dextera_ente_membri add column if not exists privacy_il timestamptz;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'dextera_enti_privacy_check') then
    alter table public.dextera_enti add constraint dextera_enti_privacy_check check (privacy is null or char_length(privacy) <= 20000);
  end if;
end $$;

-- testo dell'informativa: con il codice dell'ente (anche senza account, prima di entrare) o con l'id per chi è nell'ente o nel suo staff
create or replace function interno.dextera_ente_privacy(p_ente text, p_codice text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare e public.dextera_enti; u uuid := (select auth.uid());
begin
  if nullif(btrim(coalesce(p_codice, '')), '') is not null then
    select * into e from public.dextera_enti where codice = upper(btrim(p_codice));
    if not found or not private.ente_valido(e) then return null; end if;
  else
    if not interno.vede_ente(p_ente) then return null; end if;
    select * into e from public.dextera_enti where id = p_ente;
    if not found then return null; end if;
  end if;
  return jsonb_build_object('id', e.id, 'nome', e.nome, 'testo', e.privacy, 'il', e.privacy_il,
    'letta_il', (select m.privacy_il from public.dextera_ente_membri m where m.ente_id = e.id and m.user_id = u));
end $$;
-- il membro dichiara di aver letto l'informativa (versione in vigore)
create or replace function interno.dextera_ente_privacy_letta(p_ente text) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); t timestamptz := now();
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  update public.dextera_ente_membri set privacy_il = t where ente_id = p_ente and user_id = u;
  if not found then raise exception 'non sei nell''ente' using errcode = 'P0001', hint = 'dextera_ente_id'; end if;
  return t;
end $$;
-- il referente (o un amministratore) scrive l'informativa; un testo nuovo va riletto da tutti
create or replace function interno.dextera_admin_ente_privacy_salva(p_ente text, p_testo text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_ente(p_ente, true); t text := nullif(btrim(coalesce(p_testo, '')), '');
begin
  if t is not null and char_length(t) > 20000 then
    raise exception 'testo troppo lungo' using errcode = 'P0001', hint = 'dextera_privacy_lunga';
  end if;
  update public.dextera_enti set privacy = t, privacy_il = case when t is null then null else now() end where id = p_ente;
  if not found then raise exception 'ente non trovato' using errcode = 'P0001', hint = 'dextera_ente_id'; end if;
  perform private.registra('ente_privacy', a, null, jsonb_build_object('ente', p_ente, 'caratteri', coalesce(char_length(t), 0)));
  return (select jsonb_build_object('testo', e.privacy, 'il', e.privacy_il) from public.dextera_enti e where e.id = p_ente);
end $$;

-- ======================================================================================================================
-- 2. scheda dell'ente con le email per il referente; aggiungere una persona con l'email del suo account
-- ======================================================================================================================
create or replace function interno.dextera_ente_scheda(p_ente text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare e public.dextera_enti; r text;
  em boolean := exists (select 1 from public.dextera_admin where user_id = (select auth.uid()))
    or exists (select 1 from public.staff_role where user_id = (select auth.uid()) and ruolo = 'segreteria')
    -- C2 (16/12/2026): anche il referente, amministratore dell'ente, vede le email dei suoi studenti e del suo staff
    or exists (select 1 from public.dextera_ente_staff where ente_id = p_ente and user_id = (select auth.uid()) and ruolo = 'referente');
begin
  perform private.solo_ente(p_ente, false);
  select * into e from public.dextera_enti where id = p_ente;
  if not found then raise exception 'ente non trovato' using errcode = 'P0001', hint = 'dextera_ente_id'; end if;
  select ruolo into r from public.dextera_ente_staff where ente_id = p_ente and user_id = (select auth.uid());
  return private.ente_json(e) - case when r = 'collaboratore' then 'codice' else '' end || jsonb_build_object('mio_ruolo', coalesce(r, 'admin'),
    -- persone dell'ente: nome utente, altrimenti nome e cognome dell'anagrafica; l'email ad amministratori, segreteria e referente
    'staff', coalesce((select jsonb_agg(jsonb_build_object('user_id', s.user_id, 'ruolo', s.ruolo,
        'nome', coalesce(p.username, nullif(btrim(concat_ws(' ', g.nome, g.cognome)), '')),
        'email', case when em then u.email end) order by s.ruolo desc, p.username)
       from public.dextera_ente_staff s left join public.profiles p on p.id = s.user_id
       left join public.dextera_anagrafica g on g.user_id = s.user_id left join auth.users u on u.id = s.user_id where s.ente_id = p_ente), '[]'::jsonb),
    'membri', coalesce((select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'nome', p.username,
        'nome_vero', nullif(btrim(concat_ws(' ', g.nome, g.cognome)), ''), 'via', m.via, 'entrato_il', m.entrato_il, 'xp', p.xp,
        'email', case when em then u.email end, 'privacy_il', m.privacy_il,
        'ultimo', (select max(x.giorno) from public.fleet_days x where x.user_id = m.user_id)) order by p.username nulls last)
      from public.dextera_ente_membri m left join public.profiles p on p.id = m.user_id
      left join public.dextera_anagrafica g on g.user_id = m.user_id left join auth.users u on u.id = m.user_id where m.ente_id = p_ente), '[]'::jsonb),
    -- v0.177.0: marchio, dominio e intestazione; per un ente che incassa le rate delle sue offerte (il referente registra i pagamenti)
    'marchio', private.ente_marchio(e),
    -- C2: informativa dell'ente
    'privacy', jsonb_build_object('testo', e.privacy, 'il', e.privacy_il),
    'intestazione', jsonb_build_object('intestazione', e.intestazione, 'indirizzo', e.indirizzo, 'codice', e.codice_fiscale_iva, 'email', e.email,
       'telefono', e.telefono, 'firmatario', e.firmatario, 'firmatario_ruolo', e.firmatario_ruolo),
    'rate', case when not e.incassa then '[]'::jsonb else coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'n', r.n,
        'tot', (select count(*) from public.dextera_rate r2 where r2.iscrizione_id = i.id), 'importo_cent', r.importo_cent, 'scadenza', r.scadenza,
        'pagata_il', r.pagata_il, 'metodo', r.metodo, 'persona', coalesce(p.username, nullif(btrim(concat_ws(' ', g.nome, g.cognome)), ''), '(senza nome)'),
        'offerta', o.nome || coalesce(' ' || o.anno, ''), 'stato', i.stato,
        'ricevuta', (select private.ricevuta_json(q) from public.dextera_ricevute q where q.numero = r.ricevuta))
        order by r.pagata_il is not null, r.scadenza)
      from public.dextera_rate r join public.dextera_iscrizioni i on i.id = r.iscrizione_id join public.dextera_offerte o on o.id = i.offerta_id
      left join public.profiles p on p.id = i.user_id left join public.dextera_anagrafica g on g.user_id = i.user_id
      where o.ente = p_ente and i.stato in ('attiva', 'sospesa', 'conclusa')), '[]'::jsonb) end,
    'iscrizioni', coalesce((select jsonb_agg(jsonb_build_object('nome', p.username, 'offerta', o.nome, 'stato', i.stato, 'il', i.aggiornata_il) order by i.aggiornata_il desc)
      from public.dextera_iscrizioni i join public.dextera_offerte o on o.id = i.offerta_id left join public.profiles p on p.id = i.user_id
      where o.ente = p_ente), '[]'::jsonb));
end $$;

create or replace function interno.dextera_ente_aggiungi(p_ente text, p_email text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_ente(p_ente, true); e public.dextera_enti; u uuid; n text;
begin
  select * into e from public.dextera_enti where id = p_ente for update;
  if not found then raise exception 'ente non trovato' using errcode = 'P0001', hint = 'dextera_ente_id'; end if;
  select x.id into u from auth.users x join public.profiles p on p.id = x.id
  where lower(x.email) = lower(btrim(coalesce(p_email, ''))) and p.deleted_at is null;
  if u is null then raise exception 'nessun account con questa email' using errcode = 'P0001', hint = 'dextera_ente_email'; end if;
  if exists (select 1 from public.dextera_ente_membri where ente_id = p_ente and user_id = u) then
    raise exception 'già nell''ente' using errcode = 'P0001', hint = 'dextera_ente_gia';
  end if;
  if e.posti is not null and private.ente_usati(e.id) >= e.posti then
    raise exception 'posti finiti' using errcode = 'P0001', hint = 'dextera_ente_pieno';
  end if;
  if (select count(*) from public.dextera_ente_membri where user_id = u) >= 10 then
    raise exception 'troppi enti' using errcode = 'P0001', hint = 'dextera_max_enti';
  end if;
  insert into public.dextera_ente_membri (ente_id, user_id, via, aggiunto_da) values (p_ente, u, 'gestionale', a);
  perform private.registra('ente_membro', a, u, jsonb_build_object('ente', p_ente, 'via', 'email'));
  perform private.avvisa(u, 'ente', 'Sei in ' || e.nome, 'Il referente ti ha aggiunto all''ente ' || e.nome || '. Apri l''app per vedere le sue galassie e la sua informativa.',
    jsonb_build_object('tab', 'set'), 'ente:' || p_ente);
  select username into n from public.profiles where id = u;
  return jsonb_build_object('user_id', u, 'nome', n);
end $$;

-- ======================================================================================================================
-- 3. riepilogo degli studenti e scheda dello studente (referente, amministratori, segreteria)
-- ======================================================================================================================
create or replace function interno.dextera_ente_riepilogo(p_ente text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare e public.dextera_enti; g text[];
begin
  perform private.solo_ente(p_ente, true);
  select * into e from public.dextera_enti where id = p_ente;
  if not found then raise exception 'ente non trovato' using errcode = 'P0001', hint = 'dextera_ente_id'; end if;
  g := private.ente_galassie(e);
  return jsonb_build_object('ente', e.id, 'nome', e.nome, 'galassie', to_jsonb(g), 'il', now(),
    'studenti', coalesce((select jsonb_agg(jsonb_build_object(
        'id', m.user_id, 'nome', p.username, 'nome_vero', nullif(btrim(concat_ws(' ', a.nome, a.cognome)), ''), 'email', u.email,
        'matricola', a.matricola, 'entrato_il', m.entrato_il, 'via', m.via, 'privacy_il', m.privacy_il,
        'xp', coalesce((select jsonb_object_agg(x.percorso, x.xp) from public.dextera_percorsi_xp x where x.user_id = m.user_id and x.percorso = any (g)), '{}'::jsonb),
        'serie', coalesce(p.streak, 0), 'ultimo_giorno', p.last_day,
        'ultimo_ente', (select max(f.giorno) from public.fleet_days f where f.user_id = m.user_id and f.mondo = 'ente-' || e.id),
        'punti_ente', (select coalesce(sum(f.punti), 0) from public.fleet_days f where f.user_id = m.user_id and f.mondo = 'ente-' || e.id),
        'maestria_piena', (select count(*) from public.mastery q where q.user_id = m.user_id and q.level >= 3),
        'maestria_iniziata', (select count(*) from public.mastery q where q.user_id = m.user_id and q.level > 0),
        'partite', (select count(*) from public.game_results r where r.user_id = m.user_id),
        'giuste', (select coalesce(sum(r.score), 0) from public.game_results r where r.user_id = m.user_id),
        'domande', (select coalesce(sum(r.total), 0) from public.game_results r where r.user_id = m.user_id),
        'badge_ente', coalesce((select jsonb_agg(b.badge_id) from public.dextera_ente_badge_assegnati b join public.dextera_ente_badge d on d.id = b.badge_id
                                where b.user_id = m.user_id and d.ente_id = e.id), '[]'::jsonb),
        'casata', (select c.constellation_id from public.dextera_casate c where c.user_id = m.user_id and c.ambito = 'ente-' || e.id),
        'nodi', coalesce((select jsonb_agg(jsonb_build_array(n.node_id, n.stato, n.percorso)) from public.path_progress n
                 where n.user_id = m.user_id and (n.percorso = any (g) or n.percorso = 'base') and n.stato in ('fatto', 'acceso')), '[]'::jsonb))
        order by p.username nulls last)
      from public.dextera_ente_membri m left join public.profiles p on p.id = m.user_id left join auth.users u on u.id = m.user_id
      left join public.dextera_anagrafica a on a.user_id = m.user_id where m.ente_id = e.id), '[]'::jsonb));
end $$;

create or replace function interno.dextera_ente_studente(p_ente text, p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare e public.dextera_enti; m public.dextera_ente_membri; g text[];
begin
  perform private.solo_ente(p_ente, true);
  select * into e from public.dextera_enti where id = p_ente;
  select * into m from public.dextera_ente_membri where ente_id = p_ente and user_id = p_user;
  if e.id is null or m.user_id is null then raise exception 'non è nell''ente' using errcode = 'P0001', hint = 'dextera_ente_id'; end if;
  g := private.ente_galassie(e);
  return jsonb_build_object(
    'id', p_user, 'nome', (select username from public.profiles where id = p_user), 'email', (select email from auth.users where id = p_user),
    'avatar', (select avatar from public.profiles where id = p_user),
    'iscritto_il', (select created_at from auth.users where id = p_user), 'ultimo_accesso', (select last_sign_in_at from auth.users where id = p_user),
    'entrato_il', m.entrato_il, 'via', m.via, 'aggiunto_da', private.nome(m.aggiunto_da), 'privacy_il', m.privacy_il,
    'anagrafica', (select to_jsonb(a) - 'user_id' from public.dextera_anagrafica a where a.user_id = p_user),
    'xp_totali', (select xp from public.profiles where id = p_user), 'serie', (select streak from public.profiles where id = p_user),
    'ultimo_giorno', (select last_day from public.profiles where id = p_user),
    'xp', coalesce((select jsonb_object_agg(x.percorso, x.xp) from public.dextera_percorsi_xp x where x.user_id = p_user and x.percorso = any (g)), '{}'::jsonb),
    'date_esame', (select s.date_esame from public.dextera_settings s where s.user_id = p_user),
    'nodi', coalesce((select jsonb_agg(jsonb_build_array(n.node_id, n.stato, n.percorso, n.stelle, n.fatto_il)) from public.path_progress n
             where n.user_id = p_user and (n.percorso = any (g) or n.percorso = 'base')), '[]'::jsonb),
    'maestria_piena', (select count(*) from public.mastery q where q.user_id = p_user and q.level >= 3),
    'maestria_iniziata', (select count(*) from public.mastery q where q.user_id = p_user and q.level > 0),
    'partite', coalesce((select jsonb_agg(jsonb_build_object('modulo', r.module, 'modo', r.mode, 'giuste', r.score, 'domande', r.total, 'xp', r.xp, 'il', r.played_at)
                 order by r.played_at desc) from (select * from public.game_results r where r.user_id = p_user order by r.played_at desc limit 30) r), '[]'::jsonb),
    'giorni', coalesce((select jsonb_agg(jsonb_build_object('giorno', f.giorno, 'punti', f.punti) order by f.giorno desc)
                 from (select * from public.fleet_days f where f.user_id = p_user and f.mondo = 'ente-' || e.id order by f.giorno desc limit 60) f), '[]'::jsonb),
    'casata', (select jsonb_build_object('id', c.id, 'nome', c.nome, 'simbolo', c.simbolo) from public.dextera_casate d join public.constellations c on c.id = d.constellation_id
               where d.user_id = p_user and d.ambito = 'ente-' || e.id),
    'badge_ente', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'nome', d.nome, 'icona', d.icona, 'il', b.assegnato_il, 'da', private.nome(b.assegnato_da))
                 order by b.assegnato_il desc) from public.dextera_ente_badge_assegnati b join public.dextera_ente_badge d on d.id = b.badge_id
                 where b.user_id = p_user and d.ente_id = e.id), '[]'::jsonb),
    'badge', (select count(*) from public.badge_assertions b where b.user_id = p_user),
    'classi', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'percorso', c.percorso)) from public.dextera_classe_studenti s
                 join public.dextera_classi c on c.id = s.classe_id where s.user_id = p_user and c.ente = e.id), '[]'::jsonb),
    'iscrizioni', coalesce((select jsonb_agg(jsonb_build_object('offerta', o.nome || coalesce(' ' || o.anno, ''), 'stato', i.stato, 'il', i.aggiornata_il))
                 from public.dextera_iscrizioni i join public.dextera_offerte o on o.id = i.offerta_id where i.user_id = p_user and o.ente = e.id), '[]'::jsonb));
end $$;

-- ======================================================================================================================
-- 4. badge dell'ente
-- ======================================================================================================================
create table if not exists public.dextera_ente_badge (
  id          text primary key check (id ~ '^en-[a-z0-9-]{3,70}$'),
  ente_id     text not null references public.dextera_enti (id) on delete cascade,
  nome        text not null check (char_length(btrim(nome)) between 1 and 60),
  descrizione text not null check (char_length(btrim(descrizione)) between 1 and 200),
  icona       text not null check (char_length(btrim(icona)) between 1 and 16),
  tipo        text check (tipo is null or tipo ~ '^[a-z0-9]{1,20}$'),
  soglia      integer check (soglia is null or soglia between 1 and 1000000),
  percorso    text check (percorso is null or percorso ~ '^[a-z0-9-]{1,40}$'),
  titolo      text check (titolo is null or char_length(titolo) between 1 and 60),
  attivo      boolean not null default true,
  ordine      integer not null default 0,
  creato_da   uuid references auth.users (id) on delete set null,
  creato_il   timestamptz not null default now(),
  check ((tipo is null) = (soglia is null))
);
create index if not exists dextera_ente_badge_ente on public.dextera_ente_badge (ente_id);
create index if not exists dextera_ente_badge_da on public.dextera_ente_badge (creato_da);
create table if not exists public.dextera_ente_badge_assegnati (
  badge_id     text not null references public.dextera_ente_badge (id) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade,
  assegnato_il timestamptz not null default now(),
  assegnato_da uuid references auth.users (id) on delete set null,
  primary key (badge_id, user_id)
);
create index if not exists dextera_ente_badge_assegnati_utente on public.dextera_ente_badge_assegnati (user_id);
create index if not exists dextera_ente_badge_assegnati_da on public.dextera_ente_badge_assegnati (assegnato_da);
alter table public.dextera_ente_badge enable row level security;
alter table public.dextera_ente_badge_assegnati enable row level security;
revoke all on public.dextera_ente_badge, public.dextera_ente_badge_assegnati from public, anon, authenticated;
do $$
declare t text;
begin
  foreach t in array array['dextera_ente_badge', 'dextera_ente_badge_assegnati'] loop
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = 'nessun_accesso_diretto') then
      execute format('create policy nessun_accesso_diretto on public.%I for all to public using (false) with check (false)', t);
    end if;
  end loop;
end $$;

create or replace function private.ente_badge_json(p_ente text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'nome', d.nome, 'desc', d.descrizione, 'icona', d.icona, 'tipo', d.tipo, 'soglia', d.soglia,
      'percorso', d.percorso, 'titolo', d.titolo, 'attivo', d.attivo, 'ordine', d.ordine,
      'persone', coalesce((select jsonb_agg(jsonb_build_object('id', b.user_id, 'nome', private.nome(b.user_id), 'il', b.assegnato_il) order by b.assegnato_il desc)
                  from public.dextera_ente_badge_assegnati b where b.badge_id = d.id), '[]'::jsonb)) order by d.ordine, d.nome), '[]'::jsonb)
  from public.dextera_ente_badge d where d.ente_id = p_ente
$$;
-- gestionale: badge dell'ente con chi li ha (staff dell'ente, amministratori, segreteria)
create or replace function interno.dextera_ente_badge_lista(p_ente text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.solo_ente(p_ente, false);
  return jsonb_build_object('badge', private.ente_badge_json(p_ente), 'tipi', to_jsonb(private.badge_tipi()),
    'galassie', (select to_jsonb(private.ente_galassie(e)) from public.dextera_enti e where e.id = p_ente));
end $$;
-- crea o modifica: p {nome, desc, icona, tipo (null = a mano), soglia, percorso, titolo, attivo, ordine}
create or replace function interno.dextera_ente_badge_salva(p_ente text, p_id text, p jsonb, p_nuovo boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_ente(p_ente, true); t text := nullif(p ->> 'tipo', ''); s integer; pc text := nullif(p ->> 'percorso', '');
begin
  if p_id is null or p_id not like 'en-' || p_ente || '-%' or p_id !~ '^en-[a-z0-9-]{3,70}$' then
    raise exception 'id non valido' using errcode = 'P0001', hint = 'dextera_badge';
  end if;
  if t is not null and not (t = any (private.badge_tipi())) then
    raise exception 'tipo sconosciuto' using errcode = 'P0001', hint = 'dextera_badge_tipo';
  end if;
  begin s := (p ->> 'soglia')::integer; exception when others then s := null; end;
  if t is not null and (s is null or s < 1 or s > 1000000) then
    raise exception 'soglia non valida' using errcode = 'P0001', hint = 'dextera_soglia';
  end if;
  if t is null then s := null; end if;
  if pc is not null and not exists (select 1 from public.dextera_enti e where e.id = p_ente and pc = any (private.ente_galassie(e))) then
    raise exception 'galassia non dell''ente' using errcode = 'P0001', hint = 'dextera_badge';
  end if;
  if char_length(btrim(coalesce(p ->> 'nome', ''))) not between 1 and 60 or char_length(btrim(coalesce(p ->> 'desc', ''))) not between 1 and 200
     or char_length(btrim(coalesce(p ->> 'icona', ''))) not between 1 and 16 or char_length(coalesce(p ->> 'titolo', '')) > 60 then
    raise exception 'testo non valido' using errcode = 'P0001', hint = 'dextera_badge_testo';
  end if;
  if p_nuovo then
    if exists (select 1 from public.dextera_ente_badge where id = p_id) then
      raise exception 'badge già esistente' using errcode = 'P0001', hint = 'dextera_badge_doppio';
    end if;
    if (select count(*) from public.dextera_ente_badge where ente_id = p_ente) >= 60 then
      raise exception 'troppi badge' using errcode = 'P0001', hint = 'dextera_badge';
    end if;
    insert into public.dextera_ente_badge (id, ente_id, nome, descrizione, icona, tipo, soglia, percorso, titolo, attivo, ordine, creato_da)
    values (p_id, p_ente, btrim(p ->> 'nome'), btrim(p ->> 'desc'), btrim(p ->> 'icona'), t, s, pc, nullif(btrim(coalesce(p ->> 'titolo', '')), ''),
      coalesce((p ->> 'attivo')::boolean, true), coalesce((p ->> 'ordine')::integer, 0), a);
  else
    update public.dextera_ente_badge set nome = btrim(p ->> 'nome'), descrizione = btrim(p ->> 'desc'), icona = btrim(p ->> 'icona'), tipo = t, soglia = s,
      percorso = pc, titolo = nullif(btrim(coalesce(p ->> 'titolo', '')), ''), attivo = coalesce((p ->> 'attivo')::boolean, true),
      ordine = coalesce((p ->> 'ordine')::integer, ordine)
    where id = p_id and ente_id = p_ente;
    if not found then raise exception 'badge non trovato' using errcode = 'P0001', hint = 'dextera_badge'; end if;
  end if;
  perform private.registra('ente_badge', a, null, jsonb_build_object('ente', p_ente, 'badge', p_id, 'nuovo', p_nuovo));
  return interno.dextera_ente_badge_lista(p_ente);
end $$;
-- cancella il badge (e chi l'aveva lo perde)
create or replace function interno.dextera_ente_badge_togli(p_ente text, p_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_ente(p_ente, true);
begin
  delete from public.dextera_ente_badge where id = p_id and ente_id = p_ente;
  if not found then raise exception 'badge non trovato' using errcode = 'P0001', hint = 'dextera_badge'; end if;
  perform private.registra('ente_badge_tolto', a, null, jsonb_build_object('ente', p_ente, 'badge', p_id));
  return interno.dextera_ente_badge_lista(p_ente);
end $$;
-- dà (p_dai) o toglie un badge a mano a persone dell'ente
create or replace function interno.dextera_ente_badge_assegna(p_ente text, p_id text, p_users uuid[], p_dai boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_ente(p_ente, true); d public.dextera_ente_badge; u uuid; n integer := 0;
begin
  select * into d from public.dextera_ente_badge where id = p_id and ente_id = p_ente;
  if not found then raise exception 'badge non trovato' using errcode = 'P0001', hint = 'dextera_badge'; end if;
  if d.tipo is not null then raise exception 'si prende da solo' using errcode = 'P0001', hint = 'dextera_badge_auto'; end if;
  foreach u in array coalesce(p_users, '{}') loop
    if not exists (select 1 from public.dextera_ente_membri where ente_id = p_ente and user_id = u) then continue; end if;
    if p_dai then
      insert into public.dextera_ente_badge_assegnati (badge_id, user_id, assegnato_da) values (p_id, u, a) on conflict do nothing;
      if found then n := n + 1;
        perform private.avvisa(u, 'badge', 'Nuovo badge: ' || d.nome, d.icona || ' ' || d.descrizione, jsonb_build_object('tab', 'prog'), 'ebadge:' || p_id);
      end if;
    else
      delete from public.dextera_ente_badge_assegnati where badge_id = p_id and user_id = u;
      if found then n := n + 1; end if;
    end if;
  end loop;
  perform private.registra(case when p_dai then 'ente_badge_dato' else 'ente_badge_ritirato' end, a, null, jsonb_build_object('ente', p_ente, 'badge', p_id, 'n', n));
  return interno.dextera_ente_badge_lista(p_ente) || jsonb_build_object('n', n);
end $$;
-- app: i badge degli enti di cui si è membri (validi), con quelli presi
create or replace function interno.dextera_miei_badge_ente() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('ente', e.id, 'nome', e.nome,
      'badge', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'nome', d.nome, 'desc', d.descrizione, 'icona', d.icona, 'tipo', d.tipo,
          'soglia', d.soglia, 'percorso', d.percorso, 'titolo', d.titolo, 'attivo', d.attivo) order by d.ordine, d.nome)
        from public.dextera_ente_badge d where d.ente_id = e.id
          and (d.attivo or exists (select 1 from public.dextera_ente_badge_assegnati b where b.badge_id = d.id and b.user_id = m.user_id))), '[]'::jsonb),
      'miei', coalesce((select jsonb_object_agg(b.badge_id, b.assegnato_il) from public.dextera_ente_badge_assegnati b
        join public.dextera_ente_badge d on d.id = b.badge_id where b.user_id = m.user_id and d.ente_id = e.id), '{}'::jsonb)) order by e.nome), '[]'::jsonb)
  from public.dextera_ente_membri m join public.dextera_enti e on e.id = m.ente_id
  where m.user_id = (select auth.uid()) and private.ente_valido(e)
$$;
-- app: prendere un badge con tipo e soglia (il conto si fa sul telefono, come per gli altri badge)
create or replace function interno.dextera_ente_badge_prendi(p_id text) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); d public.dextera_ente_badge; t timestamptz;
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  select * into d from public.dextera_ente_badge where id = p_id;
  if not found or not d.attivo or d.tipo is null
     or not exists (select 1 from public.dextera_ente_membri where ente_id = d.ente_id and user_id = u) then
    raise exception 'badge non disponibile' using errcode = 'P0001', hint = 'dextera_badge';
  end if;
  insert into public.dextera_ente_badge_assegnati (badge_id, user_id) values (p_id, u) on conflict do nothing;
  select assegnato_il into t from public.dextera_ente_badge_assegnati where badge_id = p_id and user_id = u;
  return t;
end $$;

-- ======================================================================================================================
-- 5. regole e badge di Dextera: campo «ambito»
-- ======================================================================================================================
create or replace function private.badge_validi(p jsonb) returns void
language plpgsql immutable set search_path = '' as $$
declare k text; v jsonb; nuovo boolean;
begin
  if p is null or jsonb_typeof(p) <> 'object' then
    raise exception 'badge non validi' using errcode = 'P0001', hint = 'dextera_badge';
  end if;
  if (select count(*) from jsonb_object_keys(p)) > 200 then
    raise exception 'troppi badge' using errcode = 'P0001', hint = 'dextera_badge';
  end if;
  for k, v in select * from jsonb_each(p) loop
    nuovo := k like 'dx-%';
    if k !~ '^[a-z0-9-]{1,40}$' or (nuovo and k !~ '^dx-[a-z0-9-]{1,37}$') or jsonb_typeof(v) <> 'object' then
      raise exception 'badge non valido: %', left(k, 40) using errcode = 'P0001', hint = 'dextera_badge';
    end if;
    if exists (select 1 from jsonb_object_keys(v) x where x not in ('name', 'desc', 'icon', 'soglia', 'attivo', 'title', 'tipo', 'ambito')) then
      raise exception 'campo sconosciuto nel badge %', k using errcode = 'P0001', hint = 'dextera_badge';
    end if;
    if v ? 'tipo' and not nuovo then
      raise exception 'il tipo di un badge del codice non si cambia: %', k using errcode = 'P0001', hint = 'dextera_badge_tipo';
    end if;
    if nuovo and not (v ? 'tipo' and v ? 'soglia' and v ? 'name' and v ? 'desc' and v ? 'icon') then
      raise exception 'badge nuovo incompleto: %', k using errcode = 'P0001', hint = 'dextera_badge_nuovo';
    end if;
    if v ? 'tipo' and not (v ->> 'tipo' = any (private.badge_tipi())) then
      raise exception 'tipo sconosciuto: %', k using errcode = 'P0001', hint = 'dextera_badge_tipo';
    end if;
    if v ? 'soglia' and not (jsonb_typeof(v -> 'soglia') = 'number' and (v ->> 'soglia')::numeric = trunc((v ->> 'soglia')::numeric)
                             and (v ->> 'soglia')::numeric between 1 and 1000000) then
      raise exception 'soglia non valida: %', k using errcode = 'P0001', hint = 'dextera_soglia';
    end if;
    if v ? 'ambito' and not (jsonb_typeof(v -> 'ambito') = 'string'
                             and v ->> 'ambito' ~ '^(generale|anatomia|galassia:[a-z0-9-]{1,40}|corso:[a-z0-9-]{1,40})$') then
      raise exception 'ambito non valido: %', k using errcode = 'P0001', hint = 'dextera_badge_ambito';
    end if;
    if (v ? 'name' and (jsonb_typeof(v -> 'name') <> 'string' or char_length(btrim(v ->> 'name')) not between 1 and 60))
       or (v ? 'desc' and (jsonb_typeof(v -> 'desc') <> 'string' or char_length(btrim(v ->> 'desc')) not between 1 and 200))
       or (v ? 'icon' and (jsonb_typeof(v -> 'icon') <> 'string' or char_length(btrim(v ->> 'icon')) not between 1 and 16))
       or (v ? 'title' and (jsonb_typeof(v -> 'title') <> 'string' or char_length(v ->> 'title') > 60))
       or (v ? 'attivo' and jsonb_typeof(v -> 'attivo') <> 'boolean') then
      raise exception 'testo non valido nel badge %', k using errcode = 'P0001', hint = 'dextera_badge_testo';
    end if;
  end loop;
end $$;
revoke all on function private.badge_validi(jsonb), private.ente_badge_json(text) from public, anon, authenticated;

-- ======================================================================================================================
-- permessi e ponti
-- ======================================================================================================================
revoke all on function interno.dextera_ente_privacy(text, text), interno.dextera_ente_privacy_letta(text), interno.dextera_admin_ente_privacy_salva(text, text),
  interno.dextera_ente_scheda(text), interno.dextera_ente_aggiungi(text, text), interno.dextera_ente_riepilogo(text), interno.dextera_ente_studente(text, uuid),
  interno.dextera_ente_badge_lista(text), interno.dextera_ente_badge_salva(text, text, jsonb, boolean), interno.dextera_ente_badge_togli(text, text),
  interno.dextera_ente_badge_assegna(text, text, uuid[], boolean), interno.dextera_miei_badge_ente(), interno.dextera_ente_badge_prendi(text)
  from public, anon, authenticated, service_role;
grant execute on function interno.dextera_ente_privacy(text, text) to anon, authenticated;
grant execute on function interno.dextera_ente_privacy_letta(text), interno.dextera_admin_ente_privacy_salva(text, text),
  interno.dextera_ente_scheda(text), interno.dextera_ente_aggiungi(text, text), interno.dextera_ente_riepilogo(text), interno.dextera_ente_studente(text, uuid),
  interno.dextera_ente_badge_lista(text), interno.dextera_ente_badge_salva(text, text, jsonb, boolean), interno.dextera_ente_badge_togli(text, text),
  interno.dextera_ente_badge_assegna(text, text, uuid[], boolean), interno.dextera_miei_badge_ente(), interno.dextera_ente_badge_prendi(text) to authenticated;

create or replace function public.dextera_ente_privacy(p_ente text default null, p_codice text default null) returns jsonb language sql stable security invoker set search_path = '' as 'select interno.dextera_ente_privacy($1, $2)';
create or replace function public.dextera_ente_privacy_letta(p_ente text) returns timestamptz language sql security invoker set search_path = '' as 'select interno.dextera_ente_privacy_letta($1)';
create or replace function public.dextera_admin_ente_privacy_salva(p_ente text, p_testo text) returns jsonb language sql security invoker set search_path = '' as 'select interno.dextera_admin_ente_privacy_salva($1, $2)';
create or replace function public.dextera_ente_aggiungi(p_ente text, p_email text) returns jsonb language sql security invoker set search_path = '' as 'select interno.dextera_ente_aggiungi($1, $2)';
create or replace function public.dextera_ente_riepilogo(p_ente text) returns jsonb language sql stable security invoker set search_path = '' as 'select interno.dextera_ente_riepilogo($1)';
create or replace function public.dextera_ente_studente(p_ente text, p_user uuid) returns jsonb language sql stable security invoker set search_path = '' as 'select interno.dextera_ente_studente($1, $2)';
create or replace function public.dextera_ente_badge_lista(p_ente text) returns jsonb language sql stable security invoker set search_path = '' as 'select interno.dextera_ente_badge_lista($1)';
create or replace function public.dextera_ente_badge_salva(p_ente text, p_id text, p jsonb, p_nuovo boolean) returns jsonb language sql security invoker set search_path = '' as 'select interno.dextera_ente_badge_salva($1, $2, $3, $4)';
create or replace function public.dextera_ente_badge_togli(p_ente text, p_id text) returns jsonb language sql security invoker set search_path = '' as 'select interno.dextera_ente_badge_togli($1, $2)';
create or replace function public.dextera_ente_badge_assegna(p_ente text, p_id text, p_users uuid[], p_dai boolean) returns jsonb language sql security invoker set search_path = '' as 'select interno.dextera_ente_badge_assegna($1, $2, $3, $4)';
create or replace function public.dextera_miei_badge_ente() returns jsonb language sql stable security invoker set search_path = '' as 'select interno.dextera_miei_badge_ente()';
create or replace function public.dextera_ente_badge_prendi(p_id text) returns timestamptz language sql security invoker set search_path = '' as 'select interno.dextera_ente_badge_prendi($1)';
revoke all on function public.dextera_ente_privacy(text, text) from public;
grant execute on function public.dextera_ente_privacy(text, text) to anon, authenticated;
revoke all on function public.dextera_ente_privacy_letta(text), public.dextera_admin_ente_privacy_salva(text, text), public.dextera_ente_aggiungi(text, text),
  public.dextera_ente_riepilogo(text), public.dextera_ente_studente(text, uuid), public.dextera_ente_badge_lista(text),
  public.dextera_ente_badge_salva(text, text, jsonb, boolean), public.dextera_ente_badge_togli(text, text), public.dextera_ente_badge_assegna(text, text, uuid[], boolean),
  public.dextera_miei_badge_ente(), public.dextera_ente_badge_prendi(text) from public, anon;
grant execute on function public.dextera_ente_privacy_letta(text), public.dextera_admin_ente_privacy_salva(text, text), public.dextera_ente_aggiungi(text, text),
  public.dextera_ente_riepilogo(text), public.dextera_ente_studente(text, uuid), public.dextera_ente_badge_lista(text),
  public.dextera_ente_badge_salva(text, text, jsonb, boolean), public.dextera_ente_badge_togli(text, text), public.dextera_ente_badge_assegna(text, text, uuid[], boolean),
  public.dextera_miei_badge_ente(), public.dextera_ente_badge_prendi(text) to authenticated;

commit;

notify pgrst, 'reload schema';
