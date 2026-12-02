-- Documenti e attestati (gestionale, parte amministrativa, rilascio 3; 02/12/2026, scelte dell'autore).
--
-- 1. Tipi di documento (dextera_doc_tipi): nome (es. «Certificato medico»), cosa serve, validità in mesi (facoltativa) e le offerte
--    per cui serve. Chi ha un'iscrizione aperta (richiesta, attiva, sospesa) a una di quelle offerte deve averlo.
-- 2. Documenti (dextera_documenti): li carica solo la segreteria (lo studente li può mandare per email; l'indirizzo è quello della
--    segreteria in dextera_segreteria_conf). Due archivi, scelti nel gestionale anche documento per documento:
--    - «storage»: il file sta nel contenitore privato `dextera-documenti` di Supabase Storage (PDF, JPEG, PNG, WebP fino a 5 MB),
--      percorso `<persona>/<id a caso>.<estensione>`; lo leggono e lo scrivono solo segreteria e amministratori (regola su storage.objects);
--    - «drive»: il file sta sul Drive della scuola e qui c'è solo il link (https).
--    Stato ricevuto → approvato o rifiutato (con la nota per lo studente); approvato con la validità del tipo → valido fino al …
--    Un file tolto (o un account cancellato) finisce in dextera_doc_da_cancellare: il gestionale lo toglie dallo Storage con l'API
--    (Supabase non lascia cancellare i file dallo SQL) e conferma.
-- 3. Attestati (dextera_attestati): li emette la segreteria (il gestionale propone chi ha finito il percorso dell'offerta); codice di
--    10 caratteri (es. 7KQM-2XHD-RA) per la verifica pubblica senza account (dextera_attestato_verifica, anche anon: nome, titolo,
--    data, ente, valido o revocato). Copia di intestatario, ente e firmatario al momento dell'emissione. Revoca con il motivo.
--    Struttura come Open Badges: emittente (ente), classe (titolo e descrizione), assegnazione (attestato con codice e data).
-- 4. Promemoria: pg_cron ogni giorno alle 06:50 UTC avvisa quando un documento approvato scade entro 30 giorni e quando è scaduto.
-- 5. Registro: azioni «documento» e «attestato».
--
-- Accesso: gestionale con private.solo_segreteria() (amministratori e segreteria, con la verifica in due passaggi); lo studente vede i
-- documenti richiesti con lo stato, i suoi documenti (senza i file) e i suoi attestati. Tabelle con RLS e nessun permesso diretto;
-- funzioni in `interno` con la funzione ponte in public (regola della blindatura). Si applica DOPO aver pubblicato l'app (v0.125.0).
-- Si può rieseguire. Se la regola sullo Storage non si può creare dallo SQL Editor, il file lo dice: va aggiunta dal pannello.

begin;

-- ---------- 1. tabelle ----------
create table if not exists public.dextera_doc_tipi (
  id            uuid primary key default gen_random_uuid(),
  nome          text not null constraint doct_nome check (char_length(nome) between 1 and 80),
  descrizione   text constraint doct_descrizione check (descrizione is null or char_length(descrizione) <= 500),
  validita_mesi smallint constraint doct_validita check (validita_mesi is null or validita_mesi between 1 and 120),
  offerte       uuid[] not null default '{}' constraint doct_offerte check (cardinality(offerte) <= 50),
  archiviato    boolean not null default false,
  creato_da     uuid references auth.users (id) on delete set null,
  creato_il     timestamptz not null default now(),
  aggiornato_il timestamptz not null default now()
);
create index if not exists dextera_doc_tipi_da on public.dextera_doc_tipi (creato_da);

create table if not exists public.dextera_documenti (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users (id) on delete cascade,
  tipo_id        uuid references public.dextera_doc_tipi (id) on delete set null,
  titolo         text not null constraint doc_titolo check (char_length(titolo) between 1 and 120),
  archivio       text not null constraint doc_archivio check (archivio in ('storage', 'drive')),
  percorso       text constraint doc_percorso check (percorso is null or percorso ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(pdf|jpg|png|webp)$'),
  link           text constraint doc_link check (link is null or (link ~ '^https://[^\s<>"]+$' and char_length(link) <= 500)),
  nome_file      text check (nome_file is null or char_length(nome_file) <= 200),
  mime           text check (mime is null or mime in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')),
  dimensione     integer check (dimensione is null or dimensione between 1 and 5242880),
  stato          text not null default 'ricevuto' constraint doc_stato check (stato in ('ricevuto', 'approvato', 'rifiutato')),
  nota           text check (nota is null or char_length(nota) <= 500),
  valido_fino    date,
  caricato_da    uuid references auth.users (id) on delete set null,
  caricato_il    timestamptz not null default now(),
  controllato_da uuid references auth.users (id) on delete set null,
  controllato_il timestamptz,
  constraint doc_dove check ((archivio = 'storage' and percorso is not null and link is null) or (archivio = 'drive' and link is not null and percorso is null))
);
create unique index if not exists dextera_documenti_percorso on public.dextera_documenti (percorso) where percorso is not null;
create index if not exists dextera_documenti_utente on public.dextera_documenti (user_id);
create index if not exists dextera_documenti_tipo on public.dextera_documenti (tipo_id);
create index if not exists dextera_documenti_caricato on public.dextera_documenti (caricato_da);
create index if not exists dextera_documenti_controllato on public.dextera_documenti (controllato_da);

create table if not exists public.dextera_doc_da_cancellare (
  percorso text primary key,
  il       timestamptz not null default now()
);

create table if not exists public.dextera_attestati (
  id               uuid primary key default gen_random_uuid(),
  codice           text not null unique constraint att_codice check (codice ~ '^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{2}$'),
  user_id          uuid references auth.users (id) on delete set null,
  iscrizione_id    uuid references public.dextera_iscrizioni (id) on delete set null,
  offerta_id       uuid references public.dextera_offerte (id) on delete set null,
  percorso         text check (percorso is null or percorso ~ '^[a-z0-9-]{1,40}$'),
  titolo           text not null constraint att_titolo check (char_length(titolo) between 1 and 160),
  descrizione      text constraint att_descrizione check (descrizione is null or char_length(descrizione) <= 1000),
  ore              numeric(6, 1) constraint att_ore check (ore is null or (ore > 0 and ore <= 9999)),
  data             date not null,
  intestatario     text not null check (char_length(intestatario) between 1 and 120),
  codice_fiscale   text check (codice_fiscale is null or char_length(codice_fiscale) <= 20),
  emittente        jsonb not null default '{}'::jsonb check (octet_length(emittente::text) <= 2000),
  firmatario       text check (firmatario is null or char_length(firmatario) <= 100),
  firmatario_ruolo text check (firmatario_ruolo is null or char_length(firmatario_ruolo) <= 100),
  emesso_da        uuid references auth.users (id) on delete set null,
  emesso_il        timestamptz not null default now(),
  revocato_il      timestamptz,
  revocato_da      uuid references auth.users (id) on delete set null,
  motivo           text check (motivo is null or char_length(motivo) <= 300)
);
create unique index if not exists dextera_attestati_iscrizione on public.dextera_attestati (iscrizione_id) where iscrizione_id is not null and revocato_il is null;
create index if not exists dextera_attestati_utente on public.dextera_attestati (user_id);
create index if not exists dextera_attestati_offerta on public.dextera_attestati (offerta_id);
create index if not exists dextera_attestati_da on public.dextera_attestati (emesso_da);
create index if not exists dextera_attestati_rev on public.dextera_attestati (revocato_da);

-- impostazioni dei documenti e degli attestati (nella riga delle impostazioni della segreteria)
alter table public.dextera_segreteria_conf add column if not exists archivio text not null default 'storage';
alter table public.dextera_segreteria_conf add column if not exists drive_cartella text;
alter table public.dextera_segreteria_conf add column if not exists firmatario text;
alter table public.dextera_segreteria_conf add column if not exists firmatario_ruolo text;
alter table public.dextera_segreteria_conf drop constraint if exists conf_doc;
alter table public.dextera_segreteria_conf add constraint conf_doc check (archivio in ('storage', 'drive')
  and (drive_cartella is null or (drive_cartella ~ '^https://[^\s<>"]+$' and char_length(drive_cartella) <= 500))
  and (firmatario is null or char_length(firmatario) <= 100) and (firmatario_ruolo is null or char_length(firmatario_ruolo) <= 100));

do $$ declare t text; begin
  foreach t in array array['dextera_doc_tipi', 'dextera_documenti', 'dextera_doc_da_cancellare', 'dextera_attestati'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('drop policy if exists nessun_accesso_diretto on public.%I', t);
    execute format('create policy nessun_accesso_diretto on public.%I for all to anon, authenticated using (false) with check (false)', t);
  end loop;
end $$;

-- un file tolto dalla tabella (anche con la cancellazione dell'account) va tolto anche dallo Storage
create or replace function private.doc_da_cancellare() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.percorso is not null then
    insert into public.dextera_doc_da_cancellare (percorso) values (old.percorso) on conflict (percorso) do nothing;
  end if;
  return old;
end $$;
revoke all on function private.doc_da_cancellare() from public, anon, authenticated;
drop trigger if exists dextera_documenti_cancella on public.dextera_documenti;
create trigger dextera_documenti_cancella after delete on public.dextera_documenti for each row execute function private.doc_da_cancellare();

-- ---------- 2. contenitore dello Storage ----------
-- chi può leggere e scrivere i file: segreteria e amministratori (con aal2). In `interno`: la regola gira con il ruolo di chi chiama.
create or replace function interno.doc_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null and (private.e_segreteria((select auth.uid())) or private.e_admin((select auth.uid())))
$$;
revoke all on function interno.doc_staff() from public, anon, authenticated, service_role;
grant execute on function interno.doc_staff() to authenticated;

do $$
begin
  if to_regclass('storage.buckets') is null then
    raise notice 'Storage non trovato: i documenti si possono salvare solo come link (Google Drive).';
    return;
  end if;
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('dextera-documenti', 'dextera-documenti', false, 5242880, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
    on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
  begin
    execute 'drop policy if exists dextera_documenti_staff on storage.objects';
    execute $p$create policy dextera_documenti_staff on storage.objects for all to authenticated
      using (bucket_id = 'dextera-documenti' and (select interno.doc_staff()))
      with check (bucket_id = 'dextera-documenti' and (select interno.doc_staff()))$p$;
  exception when insufficient_privilege then
    raise notice 'Regola sullo Storage non creata (permessi): aggiungila dal pannello (Storage → Policies → dextera-documenti): per authenticated, tutte le operazioni, condizione: (select interno.doc_staff())';
  end;
end $$;

-- ---------- 3. funzioni di servizio ----------
create or replace function private.doc_conf_json() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((select jsonb_build_object('archivio', c.archivio, 'drive_cartella', c.drive_cartella, 'email', c.email,
    'intestazione', c.intestazione, 'firmatario', c.firmatario, 'firmatario_ruolo', c.firmatario_ruolo)
    from public.dextera_segreteria_conf c where c.id), '{"archivio":"storage"}'::jsonb)
$$;

create or replace function private.doc_notifica(u uuid, p_titolo text, p_testo text, p_chiave text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.notifica(u, 'documento', 'admin', left(p_titolo, 140), left(p_testo, 600), '{"tab":"set"}'::jsonb, left(p_chiave, 120));
exception when undefined_function or undefined_table then null;
end $$;

create or replace function private.tipo_json(t public.dextera_doc_tipi) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', t.id, 'nome', t.nome, 'descrizione', t.descrizione, 'validita_mesi', t.validita_mesi,
    'offerte', to_jsonb(t.offerte), 'archiviato', t.archiviato,
    'offerte_nomi', (select coalesce(jsonb_agg(o.nome || coalesce(' ' || o.anno, '') order by o.nome), '[]'::jsonb)
                     from public.dextera_offerte o where o.id = any (t.offerte)))
$$;

create or replace function private.doc_json(d public.dextera_documenti) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', d.id, 'user_id', d.user_id, 'tipo_id', d.tipo_id,
    'tipo', (select t.nome from public.dextera_doc_tipi t where t.id = d.tipo_id), 'titolo', d.titolo, 'archivio', d.archivio,
    'percorso', d.percorso, 'link', d.link, 'nome_file', d.nome_file, 'mime', d.mime, 'dimensione', d.dimensione, 'stato', d.stato,
    'nota', d.nota, 'valido_fino', d.valido_fino, 'caricato_il', d.caricato_il, 'caricato_da', private.nome(d.caricato_da),
    'controllato_il', d.controllato_il, 'controllato_da', private.nome(d.controllato_da))
$$;

-- documenti richiesti a una persona dalle sue iscrizioni aperte, con lo stato dell'ultimo documento di quel tipo
create or replace function private.doc_richiesti(u uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('tipo_id', t.id, 'nome', t.nome, 'descrizione', t.descrizione, 'validita_mesi', t.validita_mesi,
      'documento_id', d.id, 'valido_fino', d.valido_fino, 'nota', case when d.stato = 'rifiutato' then d.nota end,
      'stato', case when d.id is null then 'mancante'
                    when d.stato = 'approvato' and d.valido_fino < private.oggi() then 'scaduto'
                    when d.stato = 'approvato' and d.valido_fino <= private.oggi() + 30 then 'in_scadenza'
                    else d.stato end)
    order by t.nome), '[]'::jsonb)
  from public.dextera_doc_tipi t
  left join lateral (select x.* from public.dextera_documenti x where x.user_id = u and x.tipo_id = t.id
                     order by (x.stato = 'rifiutato'), x.caricato_il desc limit 1) d on true
  where not t.archiviato and exists (select 1 from public.dextera_iscrizioni i where i.user_id = u and i.stato in ('richiesta', 'attiva', 'sospesa')
                                     and i.offerta_id = any (t.offerte))
$$;

create or replace function private.attestato_json(a public.dextera_attestati) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', a.id, 'codice', a.codice, 'user_id', a.user_id, 'iscrizione_id', a.iscrizione_id, 'offerta_id', a.offerta_id,
    'percorso', a.percorso, 'titolo', a.titolo, 'descrizione', a.descrizione, 'ore', a.ore, 'data', a.data, 'intestatario', a.intestatario,
    'codice_fiscale', a.codice_fiscale, 'emittente', a.emittente, 'firmatario', a.firmatario, 'firmatario_ruolo', a.firmatario_ruolo,
    'emesso_il', a.emesso_il, 'emesso_da', private.nome(a.emesso_da), 'revocato_il', a.revocato_il, 'revocato_da', private.nome(a.revocato_da),
    'motivo', a.motivo, 'persona', (select p.username from public.profiles p where p.id = a.user_id))
$$;

-- 10 caratteri senza 0, 1, I, O (circa 50 bit a caso: non si indovina)
create or replace function private.codice_attestato() returns text
language plpgsql volatile security definer set search_path = '' as $$
declare alf constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; b bytea; s text := ''; c text; i int;
begin
  loop
    b := uuid_send(gen_random_uuid()); s := '';
    for i in 0..9 loop s := s || substr(alf, (get_byte(b, i) % 32) + 1, 1); end loop;
    c := substr(s, 1, 4) || '-' || substr(s, 5, 4) || '-' || substr(s, 9, 2);
    exit when not exists (select 1 from public.dextera_attestati where codice = c);
  end loop;
  return c;
end $$;

revoke all on function private.doc_conf_json(), private.doc_notifica(uuid, text, text, text), private.tipo_json(public.dextera_doc_tipi),
  private.doc_json(public.dextera_documenti), private.doc_richiesti(uuid), private.attestato_json(public.dextera_attestati),
  private.codice_attestato() from public, anon, authenticated;

-- ---------- 4. gestionale: documenti ----------
create or replace function interno.dextera_admin_documenti_home() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.solo_segreteria();
  return jsonb_build_object(
    'tipi', coalesce((select jsonb_agg(private.tipo_json(t) order by t.archiviato, t.nome) from public.dextera_doc_tipi t), '[]'::jsonb),
    'da_controllare', coalesce((select jsonb_agg(private.doc_json(d) || jsonb_build_object('persona', p.username, 'intestatario', private.intestatario(d.user_id))
        order by d.caricato_il) from public.dextera_documenti d left join public.profiles p on p.id = d.user_id where d.stato = 'ricevuto'), '[]'::jsonb),
    'mancanti', coalesce((select jsonb_agg(r.x || jsonb_build_object('documento', r.x ->> 'nome', 'user_id', r.user_id, 'persona', r.persona, 'email', r.email, 'nome', r.nome,
        'cognome', r.cognome, 'telefono', r.telefono) order by r.persona, r.x ->> 'nome')
      from (select u.id as user_id, p.username as persona, u.email, a.nome, a.cognome, a.telefono, e.x
            from auth.users u left join public.profiles p on p.id = u.id left join public.dextera_anagrafica a on a.user_id = u.id,
                 jsonb_array_elements(private.doc_richiesti(u.id)) e(x)
            where exists (select 1 from public.dextera_iscrizioni i where i.user_id = u.id and i.stato in ('richiesta', 'attiva', 'sospesa'))
              and e.x ->> 'stato' in ('mancante', 'rifiutato', 'scaduto', 'in_scadenza')) r), '[]'::jsonb),
    'da_cancellare', coalesce((select jsonb_agg(c.percorso order by c.il) from (select percorso, il from public.dextera_doc_da_cancellare order by il limit 200) c), '[]'::jsonb),
    'conf', private.doc_conf_json(),
    'offerte', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'nome', o.nome, 'anno', o.anno, 'percorso', o.percorso, 'archiviata', o.archiviata)
        order by o.archiviata, o.nome) from public.dextera_offerte o), '[]'::jsonb));
end $$;

create or replace function interno.dextera_admin_doc_tipo_salva(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_segreteria(); t public.dextera_doc_tipi; tid uuid; vm smallint; offs uuid[]; nuovo boolean;
begin
  if jsonb_typeof(coalesce(p, '{}'::jsonb)) <> 'object' then raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_doc_tipo'; end if;
  begin
    tid := nullif(p ->> 'id', '')::uuid; vm := nullif(p ->> 'validita_mesi', '')::smallint;
    offs := coalesce((select array_agg(distinct x::uuid) from jsonb_array_elements_text(coalesce(p -> 'offerte', '[]'::jsonb)) x), '{}');
  exception when others then raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_doc_tipo'; end;
  if nullif(btrim(coalesce(p ->> 'nome', '')), '') is null then raise exception 'manca il nome' using errcode = 'P0001', hint = 'dextera_doc_nome'; end if;
  if vm is not null and (vm < 1 or vm > 120) then raise exception 'validità non valida' using errcode = 'P0001', hint = 'dextera_doc_validita'; end if;
  if exists (select 1 from unnest(offs) x where not exists (select 1 from public.dextera_offerte o where o.id = x)) then
    raise exception 'offerta non trovata' using errcode = 'P0001', hint = 'dextera_trovata';
  end if;
  nuovo := tid is null;
  if nuovo then
    insert into public.dextera_doc_tipi (nome, descrizione, validita_mesi, offerte, archiviato, creato_da)
      values (left(btrim(p ->> 'nome'), 80), nullif(left(btrim(coalesce(p ->> 'descrizione', '')), 500), ''), vm, offs,
              coalesce((p ->> 'archiviato')::boolean, false), u) returning * into t;
  else
    update public.dextera_doc_tipi set nome = left(btrim(p ->> 'nome'), 80), descrizione = nullif(left(btrim(coalesce(p ->> 'descrizione', '')), 500), ''),
        validita_mesi = vm, offerte = offs, archiviato = coalesce((p ->> 'archiviato')::boolean, false), aggiornato_il = now()
      where id = tid returning * into t;
    if t.id is null then raise exception 'tipo non trovato' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  end if;
  perform private.registra('documento', u, null, jsonb_build_object('cosa', case when nuovo then 'tipo di documento creato' else 'tipo di documento modificato' end, 'nome', t.nome));
  return private.tipo_json(t);
end $$;

create or replace function interno.dextera_admin_documenti(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.solo_segreteria();
  if not exists (select 1 from auth.users where id = p_user) then raise exception 'persona non trovata' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  return jsonb_build_object(
    'richiesti', private.doc_richiesti(p_user),
    'documenti', coalesce((select jsonb_agg(private.doc_json(d) order by d.caricato_il desc) from public.dextera_documenti d where d.user_id = p_user), '[]'::jsonb),
    'attestati', coalesce((select jsonb_agg(private.attestato_json(a) order by a.emesso_il desc) from public.dextera_attestati a where a.user_id = p_user), '[]'::jsonb),
    'iscrizioni', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'stato', i.stato, 'offerta_id', o.id, 'offerta', o.nome, 'anno', o.anno, 'percorso', o.percorso)
        order by i.richiesta_il desc) from public.dextera_iscrizioni i join public.dextera_offerte o on o.id = i.offerta_id
        where i.user_id = p_user and i.stato in ('attiva', 'sospesa', 'conclusa')), '[]'::jsonb),
    'tipi', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'nome', t.nome, 'validita_mesi', t.validita_mesi) order by t.nome)
        from public.dextera_doc_tipi t where not t.archiviato), '[]'::jsonb),
    'conf', private.doc_conf_json(),
    'intestatario', private.intestatario(p_user));
end $$;

-- nuovo documento (senza id: file già caricato nello Storage, oppure link) o cambio di stato, nota, validità, titolo e tipo
create or replace function interno.dextera_admin_documento_salva(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_segreteria(); d public.dextera_documenti; prima public.dextera_documenti; did uuid; pu uuid; tid uuid; vf date;
  st text; arc text; pth text; lnk text; c boolean; vm smallint; dim integer;
begin
  if jsonb_typeof(coalesce(p, '{}'::jsonb)) <> 'object' then raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_documento'; end if;
  begin
    did := nullif(p ->> 'id', '')::uuid; pu := nullif(p ->> 'user_id', '')::uuid; tid := nullif(p ->> 'tipo_id', '')::uuid;
    vf := nullif(p ->> 'valido_fino', '')::date; dim := nullif(p ->> 'dimensione', '')::integer;
  exception when others then raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_documento'; end;
  st := coalesce(nullif(p ->> 'stato', ''), 'ricevuto');
  if st not in ('ricevuto', 'approvato', 'rifiutato') then raise exception 'stato non valido' using errcode = 'P0001', hint = 'dextera_stato'; end if;
  if tid is not null then
    select validita_mesi into vm from public.dextera_doc_tipi where id = tid;
    if not found then raise exception 'tipo non trovato' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  end if;
  if nullif(btrim(coalesce(p ->> 'titolo', '')), '') is null then raise exception 'manca il titolo' using errcode = 'P0001', hint = 'dextera_doc_titolo'; end if;
  if st = 'approvato' and vf is null and vm is not null then vf := (private.oggi() + make_interval(months => vm))::date; end if;
  if did is null then
    if not exists (select 1 from auth.users where id = pu) then raise exception 'persona non trovata' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
    arc := p ->> 'archivio'; pth := nullif(p ->> 'percorso', ''); lnk := nullif(btrim(coalesce(p ->> 'link', '')), '');
    if arc = 'storage' then
      if pth is null or pth !~ ('^' || pu::text || '/[0-9a-f-]{36}\.(pdf|jpg|png|webp)$') then
        raise exception 'percorso del file non valido' using errcode = 'P0001', hint = 'dextera_doc_file';
      end if;
      if to_regclass('storage.objects') is not null then
        execute 'select exists (select 1 from storage.objects where bucket_id = $1 and name = $2)' into c using 'dextera-documenti', pth;
        if not c then raise exception 'file non trovato nello Storage' using errcode = 'P0001', hint = 'dextera_doc_file'; end if;
      end if;
      lnk := null;
    elsif arc = 'drive' then
      if lnk is null or lnk !~ '^https://[^\s<>"]+$' or char_length(lnk) > 500 then raise exception 'link non valido' using errcode = 'P0001', hint = 'dextera_doc_link'; end if;
      pth := null;
    else raise exception 'archivio non valido' using errcode = 'P0001', hint = 'dextera_documento';
    end if;
    insert into public.dextera_documenti (user_id, tipo_id, titolo, archivio, percorso, link, nome_file, mime, dimensione, stato, nota, valido_fino,
        caricato_da, controllato_da, controllato_il)
      values (pu, tid, left(btrim(p ->> 'titolo'), 120), arc, pth, lnk, nullif(left(coalesce(p ->> 'nome_file', ''), 200), ''),
        case when arc = 'storage' then nullif(p ->> 'mime', '') end, case when arc = 'storage' then dim end, st,
        nullif(left(btrim(coalesce(p ->> 'nota', '')), 500), ''), vf, u,
        case when st <> 'ricevuto' then u end, case when st <> 'ricevuto' then now() end)
      returning * into d;
    perform private.registra('documento', u, pu, jsonb_build_object('cosa', 'documento caricato', 'nome', d.titolo,
      'archivio', case when arc = 'storage' then 'Storage' else 'Google Drive' end));
  else
    select * into prima from public.dextera_documenti where id = did;
    if prima.id is null then raise exception 'documento non trovato' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
    if st = 'approvato' and vf is null and prima.valido_fino is not null and prima.stato = 'approvato' then vf := prima.valido_fino; end if;
    update public.dextera_documenti set tipo_id = tid, titolo = left(btrim(p ->> 'titolo'), 120), stato = st,
        nota = nullif(left(btrim(coalesce(p ->> 'nota', '')), 500), ''), valido_fino = vf,
        controllato_da = case when st <> prima.stato then u else controllato_da end,
        controllato_il = case when st <> prima.stato then now() else controllato_il end
      where id = did returning * into d;
    if st <> prima.stato then
      perform private.registra('documento', u, d.user_id, jsonb_build_object('cosa', 'documento ' || st, 'nome', d.titolo));
    end if;
  end if;
  if d.stato = 'approvato' and (prima.id is null or prima.stato <> 'approvato') then
    perform private.doc_notifica(d.user_id, 'Documento approvato: ' || d.titolo,
      case when d.valido_fino is not null then 'Valido fino al ' || to_char(d.valido_fino, 'DD/MM/YYYY') || '.' else 'La segreteria l''ha controllato.' end,
      'doc:' || d.id || ':ok:' || extract(epoch from now())::bigint);
  elsif d.stato = 'rifiutato' and (prima.id is null or prima.stato <> 'rifiutato') then
    perform private.doc_notifica(d.user_id, 'Documento da rifare: ' || d.titolo,
      coalesce(d.nota || ' ', '') || 'Mandalo di nuovo alla segreteria: ⚙️ Impostazioni → Documenti e attestati.',
      'doc:' || d.id || ':no:' || extract(epoch from now())::bigint);
  end if;
  return private.doc_json(d);
end $$;

-- toglie un documento; il file dello Storage va in dextera_doc_da_cancellare (il gestionale lo toglie con l'API)
create or replace function interno.dextera_admin_documento_togli(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_segreteria(); d public.dextera_documenti;
begin
  delete from public.dextera_documenti where id = p_id returning * into d;
  if d.id is null then raise exception 'documento non trovato' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  perform private.registra('documento', u, d.user_id, jsonb_build_object('cosa', 'documento tolto', 'nome', d.titolo));
  return jsonb_build_object('percorso', d.percorso);
end $$;

-- il gestionale conferma i file tolti dallo Storage
create or replace function interno.dextera_admin_doc_cancellati(p_percorsi text[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  perform private.solo_segreteria();
  delete from public.dextera_doc_da_cancellare where percorso = any (coalesce(p_percorsi, '{}'));
  get diagnostics n = row_count;
  return jsonb_build_object('tolti', n);
end $$;

create or replace function interno.dextera_admin_documenti_conf_salva(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_segreteria(); arc text; dc text;
begin
  if jsonb_typeof(coalesce(p, '{}'::jsonb)) <> 'object' then raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_documento'; end if;
  arc := coalesce(nullif(p ->> 'archivio', ''), 'storage'); dc := nullif(btrim(coalesce(p ->> 'drive_cartella', '')), '');
  if arc not in ('storage', 'drive') then raise exception 'archivio non valido' using errcode = 'P0001', hint = 'dextera_documento'; end if;
  if dc is not null and (dc !~ '^https://[^\s<>"]+$' or char_length(dc) > 500) then raise exception 'link non valido' using errcode = 'P0001', hint = 'dextera_doc_link'; end if;
  insert into public.dextera_segreteria_conf (id, archivio, drive_cartella, firmatario, firmatario_ruolo, aggiornata_da, aggiornata_il)
    values (true, arc, dc, nullif(left(btrim(coalesce(p ->> 'firmatario', '')), 100), ''), nullif(left(btrim(coalesce(p ->> 'firmatario_ruolo', '')), 100), ''), u, now())
    on conflict (id) do update set archivio = excluded.archivio, drive_cartella = excluded.drive_cartella, firmatario = excluded.firmatario,
      firmatario_ruolo = excluded.firmatario_ruolo, aggiornata_da = u, aggiornata_il = now()
      where public.dextera_segreteria_conf.id;
  perform private.registra('documento', u, null, jsonb_build_object('cosa', 'impostazioni dei documenti e degli attestati'));
  return private.doc_conf_json();
end $$;

-- ---------- 5. gestionale: attestati ----------
-- proposte: iscrizioni attive o concluse di offerte con un percorso, con i nodi del percorso (il gestionale conta satelliti ed esami
-- sul file del percorso, come per le classi), se le rate sono tutte pagate e l'attestato già emesso
create or replace function interno.dextera_admin_attestati(p jsonb default '{}'::jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare off uuid; q text;
begin
  perform private.solo_segreteria();
  begin off := nullif(p ->> 'offerta', '')::uuid; exception when others then off := null; end;
  q := nullif(lower(btrim(coalesce(p ->> 'q', ''))), '');
  return jsonb_build_object(
    'proposte', coalesce((select jsonb_agg(jsonb_build_object('iscrizione_id', i.id, 'user_id', i.user_id, 'persona', pr.username,
        'intestatario', private.intestatario(i.user_id), 'offerta_id', o.id, 'offerta', o.nome, 'anno', o.anno, 'percorso', o.percorso, 'stato', i.stato,
        'saldo', not exists (select 1 from public.dextera_rate r where r.iscrizione_id = i.id and r.pagata_il is null),
        'nodi', (select coalesce(jsonb_agg(jsonb_build_array(g.node_id, g.stato, g.percorso)), '[]'::jsonb) from public.path_progress g
                 where g.user_id = i.user_id and g.percorso in (o.percorso, 'base') and g.stato in ('fatto', 'acceso')),
        'attestato', (select a.codice from public.dextera_attestati a where a.iscrizione_id = i.id and a.revocato_il is null limit 1))
      order by o.nome, pr.username)
      from public.dextera_iscrizioni i join public.dextera_offerte o on o.id = i.offerta_id left join public.profiles pr on pr.id = i.user_id
      where i.stato in ('attiva', 'conclusa') and o.percorso is not null and (off is null or o.id = off)
        and (q is null or strpos(lower(coalesce(pr.username, '') || ' ' || private.intestatario(i.user_id)), q) > 0)), '[]'::jsonb),
    'emessi', coalesce((select jsonb_agg(x.j order by x.il desc) from (select private.attestato_json(a) j, a.emesso_il il from public.dextera_attestati a
        where (off is null or a.offerta_id = off) and (q is null or strpos(lower(a.intestatario || ' ' || a.codice || ' ' || a.titolo), q) > 0)
        order by a.emesso_il desc limit 500) x), '[]'::jsonb),
    'conf', private.doc_conf_json() || jsonb_build_object('ente', private.conf_json()));
end $$;

create or replace function interno.dextera_admin_attestato_emetti(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_segreteria(); pu uuid; iid uuid; dt date; h numeric; i public.dextera_iscrizioni; o public.dextera_offerte;
  a public.dextera_attestati; c public.dextera_segreteria_conf;
begin
  if jsonb_typeof(coalesce(p, '{}'::jsonb)) <> 'object' then raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_attestato'; end if;
  begin
    pu := nullif(p ->> 'user_id', '')::uuid; iid := nullif(p ->> 'iscrizione_id', '')::uuid;
    dt := coalesce(nullif(p ->> 'data', '')::date, private.oggi()); h := nullif(replace(coalesce(p ->> 'ore', ''), ',', '.'), '')::numeric;
  exception when others then raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_attestato'; end;
  if not exists (select 1 from auth.users where id = pu) then raise exception 'persona non trovata' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  if nullif(btrim(coalesce(p ->> 'titolo', '')), '') is null then raise exception 'manca il titolo' using errcode = 'P0001', hint = 'dextera_att_titolo'; end if;
  if h is not null and (h <= 0 or h > 9999) then raise exception 'ore non valide' using errcode = 'P0001', hint = 'dextera_att_ore'; end if;
  if dt > private.oggi() or dt < date '2000-01-01' then raise exception 'data non valida' using errcode = 'P0001', hint = 'dextera_data'; end if;
  if iid is not null then
    select * into i from public.dextera_iscrizioni where id = iid and user_id = pu;
    if i.id is null then raise exception 'iscrizione non trovata' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
    if exists (select 1 from public.dextera_attestati where iscrizione_id = iid and revocato_il is null) then
      raise exception 'attestato già emesso' using errcode = 'P0001', hint = 'dextera_att_doppio';
    end if;
    select * into o from public.dextera_offerte where id = i.offerta_id;
  end if;
  select * into c from public.dextera_segreteria_conf where id;
  insert into public.dextera_attestati (codice, user_id, iscrizione_id, offerta_id, percorso, titolo, descrizione, ore, data, intestatario, codice_fiscale,
      emittente, firmatario, firmatario_ruolo, emesso_da)
    values (private.codice_attestato(), pu, iid, o.id, o.percorso, left(btrim(p ->> 'titolo'), 160), nullif(left(btrim(coalesce(p ->> 'descrizione', '')), 1000), ''),
      h, dt, private.intestatario(pu), (select an.codice_fiscale from public.dextera_anagrafica an where an.user_id = pu),
      private.conf_json(), c.firmatario, c.firmatario_ruolo, u)
    returning * into a;
  perform private.registra('attestato', u, pu, jsonb_build_object('cosa', 'attestato emesso', 'nome', a.titolo, 'codice', a.codice));
  perform private.doc_notifica(pu, '🎓 Attestato: ' || a.titolo, 'Lo scarichi in PDF da ⚙️ Impostazioni → Documenti e attestati. Codice di verifica ' || a.codice || '.',
    'att:' || a.id);
  return private.attestato_json(a);
end $$;

create or replace function interno.dextera_admin_attestato_revoca(p_id uuid, p_motivo text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_segreteria(); a public.dextera_attestati;
begin
  if nullif(btrim(coalesce(p_motivo, '')), '') is null then raise exception 'manca il motivo' using errcode = 'P0001', hint = 'dextera_motivo'; end if;
  update public.dextera_attestati set revocato_il = now(), revocato_da = u, motivo = left(btrim(p_motivo), 300)
    where id = p_id and revocato_il is null returning * into a;
  if a.id is null then raise exception 'attestato non trovato' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  perform private.registra('attestato', u, a.user_id, jsonb_build_object('cosa', 'attestato revocato', 'nome', a.titolo, 'codice', a.codice, 'motivo', a.motivo));
  if a.user_id is not null then
    perform private.doc_notifica(a.user_id, 'Attestato revocato: ' || a.titolo, 'Motivo: ' || a.motivo, 'att:' || a.id || ':rev');
  end if;
  return private.attestato_json(a);
end $$;

-- ---------- 6. studente ----------
create or replace function interno.dextera_miei_documenti() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid());
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  return jsonb_build_object(
    'richiesti', private.doc_richiesti(u),
    'documenti', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'titolo', d.titolo, 'tipo', (select t.nome from public.dextera_doc_tipi t where t.id = d.tipo_id),
        'stato', d.stato, 'nota', case when d.stato = 'rifiutato' then d.nota end, 'valido_fino', d.valido_fino, 'caricato_il', d.caricato_il)
      order by d.caricato_il desc) from public.dextera_documenti d where d.user_id = u), '[]'::jsonb),
    'attestati', coalesce((select jsonb_agg(jsonb_build_object('codice', a.codice, 'titolo', a.titolo, 'descrizione', a.descrizione, 'ore', a.ore, 'data', a.data,
        'intestatario', a.intestatario, 'emittente', a.emittente, 'firmatario', a.firmatario, 'firmatario_ruolo', a.firmatario_ruolo,
        'revocato_il', a.revocato_il, 'motivo', a.motivo) order by a.data desc, a.emesso_il desc)
      from public.dextera_attestati a where a.user_id = u), '[]'::jsonb),
    'email', (select c.email from public.dextera_segreteria_conf c where c.id),
    'intestazione', (select c.intestazione from public.dextera_segreteria_conf c where c.id));
end $$;

-- ---------- 7. verifica pubblica (anche senza account) ----------
create or replace function interno.dextera_attestato_verifica(p_codice text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare s text; a public.dextera_attestati;
begin
  s := upper(regexp_replace(coalesce(p_codice, ''), '[^A-Za-z0-9]', '', 'g'));
  if s !~ '^[A-HJ-NP-Z2-9]{10}$' then return null; end if;
  select * into a from public.dextera_attestati where codice = substr(s, 1, 4) || '-' || substr(s, 5, 4) || '-' || substr(s, 9, 2);
  if a.id is null then return null; end if;
  return jsonb_build_object('codice', a.codice, 'titolo', a.titolo, 'descrizione', a.descrizione, 'ore', a.ore, 'data', a.data,
    'intestatario', a.intestatario, 'ente', a.emittente ->> 'intestazione', 'ente_codice', a.emittente ->> 'codice',
    'firmatario', a.firmatario, 'firmatario_ruolo', a.firmatario_ruolo, 'valido', a.revocato_il is null, 'revocato_il', a.revocato_il::date);
end $$;

-- ---------- 8. promemoria dei documenti ----------
create or replace function private.promemoria_documenti() returns integer
language plpgsql security definer set search_path = '' as $$
declare o date := private.oggi(); r record; n integer := 0;
begin
  for r in select d.id, d.user_id, d.titolo, d.valido_fino from public.dextera_documenti d
      where d.stato = 'approvato' and d.valido_fino between o - 30 and o + 30 loop
    if r.valido_fino >= o then
      perform private.doc_notifica(r.user_id, 'Documento in scadenza il ' || to_char(r.valido_fino, 'DD/MM/YYYY') || ': ' || r.titolo,
        'Mandane uno nuovo alla segreteria: ⚙️ Impostazioni → Documenti e attestati.', 'doc:' || r.id || ':s30');
    else
      perform private.doc_notifica(r.user_id, 'Documento scaduto il ' || to_char(r.valido_fino, 'DD/MM/YYYY') || ': ' || r.titolo,
        'Mandane uno nuovo alla segreteria: ⚙️ Impostazioni → Documenti e attestati.', 'doc:' || r.id || ':scad');
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function private.promemoria_documenti() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('dextera-promemoria-documenti', '50 6 * * *', 'select private.promemoria_documenti()');
  else
    raise notice 'pg_cron non disponibile: i promemoria dei documenti si mandano a mano con select private.promemoria_documenti();';
  end if;
end $$;

-- ---------- 9. permessi e funzioni ponte ----------
do $$ declare f record; begin
  for f in select * from (values
      ('dextera_admin_documenti_home', '', 'stable', 'select interno.dextera_admin_documenti_home()', false),
      ('dextera_admin_doc_tipo_salva', 'p jsonb', 'volatile', 'select interno.dextera_admin_doc_tipo_salva($1)', false),
      ('dextera_admin_documenti', 'p_user uuid', 'stable', 'select interno.dextera_admin_documenti($1)', false),
      ('dextera_admin_documento_salva', 'p jsonb', 'volatile', 'select interno.dextera_admin_documento_salva($1)', false),
      ('dextera_admin_documento_togli', 'p_id uuid', 'volatile', 'select interno.dextera_admin_documento_togli($1)', false),
      ('dextera_admin_doc_cancellati', 'p_percorsi text[]', 'volatile', 'select interno.dextera_admin_doc_cancellati($1)', false),
      ('dextera_admin_documenti_conf_salva', 'p jsonb', 'volatile', 'select interno.dextera_admin_documenti_conf_salva($1)', false),
      ('dextera_admin_attestati', 'p jsonb default ''{}''::jsonb', 'stable', 'select interno.dextera_admin_attestati($1)', false),
      ('dextera_admin_attestato_emetti', 'p jsonb', 'volatile', 'select interno.dextera_admin_attestato_emetti($1)', false),
      ('dextera_admin_attestato_revoca', 'p_id uuid, p_motivo text', 'volatile', 'select interno.dextera_admin_attestato_revoca($1, $2)', false),
      ('dextera_miei_documenti', '', 'stable', 'select interno.dextera_miei_documenti()', false),
      ('dextera_attestato_verifica', 'p_codice text', 'stable', 'select interno.dextera_attestato_verifica($1)', true)
    ) v(nome, args, vol, corpo, anon) loop
    execute format('revoke all on function interno.%I from public, anon, authenticated, service_role', f.nome);
    execute format('grant execute on function interno.%I to authenticated', f.nome);
    if f.anon then execute format('grant execute on function interno.%I to anon', f.nome); end if;
    execute format('create or replace function public.%I(%s) returns jsonb language sql %s security invoker set search_path = %L as %L',
      f.nome, f.args, f.vol, '', f.corpo);
    execute format('comment on function public.%I is %L', f.nome,
      'Funzione ponte: chiama interno.' || f.nome || ' (security definer, non esposta dall''API).');
    execute format('revoke all on function public.%I from public, anon, authenticated, service_role', f.nome);
    execute format('grant execute on function public.%I to authenticated', f.nome);
    if f.anon then execute format('grant execute on function public.%I to anon', f.nome); end if;
  end loop;
end $$;

commit;

notify pgrst, 'reload schema';
