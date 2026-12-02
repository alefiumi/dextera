-- Segreteria e anagrafica (gestionale, 02/12/2026, chiesti dall'autore).
--
-- 1. Ruolo «segreteria» in staff_role (oltre ad «admin» e «revisore»). La segreteria lavora nel gestionale (admin/) con la verifica
--    in due passaggi (aal2, come gli amministratori: tratta dati personali). Vede e usa: cruscotto, utenti (elenco, filtri, CSV,
--    scheda della persona), accesso degli account (conferma dell'email, email per la password, scollega, ripristina), accessi ai
--    contenuti a pagamento, classi, messaggi, registro, e l'anagrafica qui sotto. Non vede né cambia: ruoli, azzeramenti, casate,
--    stagioni, segnalazioni, revisioni, struttura, contenuti di Studia, regole e badge. Non sblocca i contenuti a pagamento per sé
--    (private.e_staff conta solo amministratori e revisori). È anche docente di tutte le classi (private.docente_di).
--    private.solo_segreteria(): amministratore o segreteria (con aal2); le funzioni del gestionale elencate al punto 3 lo usano
--    al posto di private.solo_admin() (il testo della funzione si riscrive con un replace: si può rieseguire).
-- 2. Anagrafica (dextera_anagrafica): una riga per persona, tutti i campi facoltativi (scelta dell'autore: nessuno deve bloccarsi
--    all'iscrizione; l'email resta l'unico dato obbligatorio): nome, cognome, telefono, data e luogo di nascita, codice fiscale,
--    indirizzo, CAP, comune, provincia, scuola o ente, matricola. La persona legge e scrive la propria riga dall'app (regole per riga);
--    la segreteria e gli amministratori da funzioni del gestionale, anche con l'importazione di un CSV. Vale la modifica più recente.
--    aggiornato_da dice chi l'ha cambiata per ultimo (la persona o la segreteria); ogni modifica della segreteria va nel registro
--    (azione «anagrafica», solo i nomi dei campi, non i valori) e la persona riceve una notifica.
-- 3. dextera_admin_utenti: cerca anche per nome e cognome, telefono, codice fiscale e matricola; filtro ruolo «segreteria»; ogni riga
--    ha l'anagrafica (per il CSV) e il nome dato da Google.
--
-- Funzioni nuove in `interno` con la funzione ponte in public (regola della blindatura). Si applica DOPO aver pubblicato l'app
-- (v0.123.0): l'app di prima non usa niente di questo file. Si può rieseguire.

begin;

-- ---------- 1. ruolo «segreteria» ----------
do $$ declare c text; begin
  for c in select conname from pg_constraint where conrelid = 'public.staff_role'::regclass and contype = 'c'
             and pg_get_constraintdef(oid) ilike '%ruolo%' loop
    execute format('alter table public.staff_role drop constraint %I', c);
  end loop;
end $$;
alter table public.staff_role add constraint staff_role_ruolo check (ruolo in ('admin', 'revisore', 'segreteria'));

-- segreteria con la verifica in due passaggi (per gli altri utenti, pg_cron e SQL Editor basta il ruolo)
create or replace function private.e_segreteria(u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.staff_role where user_id = u and ruolo = 'segreteria')
     and (u is distinct from (select auth.uid()) or coalesce((select auth.jwt() ->> 'aal'), '') = 'aal2')
$$;

-- amministratore o segreteria (con aal2): restituisce chi chiama
create or replace function private.solo_segreteria() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid());
begin
  if u is not null and exists (select 1 from public.staff_role where user_id = u and ruolo = 'segreteria') then
    if coalesce((select auth.jwt() ->> 'aal'), '') <> 'aal2' then
      raise exception 'serve la verifica in due passaggi' using errcode = 'P0001', hint = 'dextera_mfa';
    end if;
    return u;
  end if;
  return private.solo_admin();
end $$;
revoke all on function private.e_segreteria(uuid), private.solo_segreteria() from public, anon, authenticated;

-- contenuti a pagamento: li sblocca lo staff dei contenuti (amministratori e revisori), non la segreteria
create or replace function private.e_staff(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_user is not null and (private.e_admin(p_user)
    or exists (select 1 from public.staff_role where user_id = p_user and ruolo in ('admin', 'revisore')))
$$;

-- classi: la segreteria le vede tutte, come gli amministratori
create or replace function private.docente_di(u uuid, c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select u is not null and (private.e_admin(u) or private.e_segreteria(u)
    or exists (select 1 from public.dextera_classe_docenti d where d.classe_id = c and d.user_id = u))
$$;

-- stato della verifica in due passaggi (la pagina admin/ chiede il codice anche alla segreteria)
create or replace function interno.dextera_mfa_stato() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'admin', exists (select 1 from public.dextera_admin where user_id = (select auth.uid())),
    'segreteria', exists (select 1 from public.staff_role where user_id = (select auth.uid()) and ruolo = 'segreteria'),
    'aal', coalesce((select auth.jwt() ->> 'aal'), ''))
$$;

-- ruolo dato dall'amministratore: anche «segreteria» (senza aree)
create or replace function interno.dextera_admin_ruolo(p_user uuid, p_ruolo text, p_nome text default null,
  p_area text default null, p_aree text[] default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_admin(); s public.staff_role; ar text[] := coalesce(p_aree, '{}');
begin
  if p_user = u then raise exception 'non puoi cambiare il tuo ruolo' using errcode = 'P0001', hint = 'dextera_se_stesso'; end if;
  if not exists (select 1 from auth.users where id = p_user) then
    raise exception 'utente non trovato' using errcode = 'P0001', hint = 'dextera_trovata';
  end if;
  if p_ruolo is null then
    delete from public.staff_role where user_id = p_user;
    return null;
  end if;
  if p_ruolo not in ('admin', 'revisore', 'segreteria') then
    raise exception 'ruolo non valido' using errcode = 'P0001', hint = 'dextera_ruolo';
  end if;
  if p_ruolo = 'segreteria' then ar := '{}'; end if;
  if not (ar <@ array['ossa', 'reperi', 'muscoli', 'encefalo', 'nervi-cranici', 'torace', 'gruppi', 'casi',
      'neuro', 'correzioni', 'ucbm-biologia', 'ucbm-chimica', 'ucbm-fisica', 'mcb-patologia', 'mcb-terapie', 'mcb-scienze',
      'mcb-igiene', 'mcb-apparati', 'domande']::text[]) then
    raise exception 'area non valida' using errcode = 'P0001', hint = 'dextera_area';
  end if;
  insert into public.staff_role (user_id, ruolo, nome, area, aree, aggiunto_da)
    values (p_user, p_ruolo, nullif(btrim(coalesce(p_nome, '')), ''), nullif(btrim(coalesce(p_area, '')), ''),
            (select coalesce(array_agg(distinct a order by a), '{}') from unnest(ar) a), u)
    on conflict (user_id) do update set ruolo = excluded.ruolo, nome = excluded.nome, area = excluded.area, aree = excluded.aree
      where public.staff_role.user_id = p_user
    returning * into s;
  return jsonb_build_object('id', s.user_id, 'ruolo', s.ruolo, 'nome', s.nome, 'area', s.area, 'aree', to_jsonb(s.aree));
end $$;

-- notifica del ruolo dato
create or replace function private.notifica_ruolo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.ruolo is not distinct from old.ruolo then return null; end if;
  perform private.notifica(new.user_id, 'ruolo', 'admin',
    case new.ruolo when 'admin' then 'Sei amministratore di Dextera' when 'segreteria' then 'Sei nella segreteria di Dextera'
         else 'Sei docente revisore di Dextera' end,
    case new.ruolo when 'admin' then 'Il gestionale è nella pagina admin/.'
         when 'segreteria' then 'Il gestionale è nella pagina admin/: al primo accesso attivi la verifica in due passaggi.'
         else 'Puoi verificare i dati dalla pagina revisione/ con il tuo account.' end,
    null, 'ruolo:' || new.ruolo || ':' || extract(epoch from now())::bigint);
  return null;
end $$;

-- ---------- 2. funzioni del gestionale aperte anche alla segreteria ----------
-- Il testo di ogni funzione (in interno, dopo la blindatura) si riscrive con solo_segreteria al posto di solo_admin.
do $$ declare f text; d text; p oid; begin
  foreach f in array array['dextera_admin_cruscotto', 'dextera_admin_cerca', 'dextera_admin_utente',
      'dextera_admin_classi', 'dextera_admin_classe_salva', 'dextera_admin_classe_codice', 'dextera_admin_classe_elimina',
      'dextera_admin_classe_persone', 'dextera_admin_accesso', 'dextera_admin_conferma_email', 'dextera_admin_scollega',
      'dextera_admin_ripristina', 'dextera_admin_registra', 'dextera_admin_avviso', 'dextera_admin_avvisi',
      'dextera_admin_sblocchi', 'dextera_admin_sblocco_dai', 'dextera_admin_sblocco_togli', 'dextera_admin_registro'] loop
    for p in select x.oid from pg_proc x join pg_namespace s on s.oid = x.pronamespace where s.nspname = 'interno' and x.proname = f loop
      d := pg_get_functiondef(p);
      if position('private.solo_admin()' in d) > 0 then execute replace(d, 'private.solo_admin()', 'private.solo_segreteria()'); end if;
    end loop;
    if not found then raise notice 'funzione interno.% non trovata (manca la blindatura?)', f; end if;
  end loop;
end $$;

-- prodotti per il riquadro «Accessi ai contenuti» (la segreteria non apre la scheda Studia)
create or replace function interno.dextera_admin_prodotti() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.solo_segreteria();
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'nome', p.nome, 'corso', p.corso) order by p.nome)
    from public.products p), '[]'::jsonb);
end $$;

-- ---------- 3. anagrafica ----------
create table if not exists public.dextera_anagrafica (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  nome           text constraint anag_nome check (char_length(nome) between 1 and 80),
  cognome        text constraint anag_cognome check (char_length(cognome) between 1 and 80),
  telefono       text constraint anag_telefono check (telefono ~ '^\+?[0-9][0-9 ./()-]{4,23}[0-9]$'),
  data_nascita   date,
  luogo_nascita  text constraint anag_luogo check (char_length(luogo_nascita) between 1 and 100),
  codice_fiscale text constraint anag_cf check (codice_fiscale ~ '^([A-Z0-9]{16}|[0-9]{11})$'),
  indirizzo      text constraint anag_indirizzo check (char_length(indirizzo) between 1 and 200),
  cap            text constraint anag_cap check (cap ~ '^[0-9A-Z][0-9A-Z -]{1,8}[0-9A-Z]$'),
  comune         text constraint anag_comune check (char_length(comune) between 1 and 100),
  provincia      text constraint anag_provincia check (char_length(provincia) between 1 and 40),
  scuola         text constraint anag_scuola check (char_length(scuola) between 1 and 120),
  matricola      text constraint anag_matricola check (char_length(matricola) between 1 and 40),
  aggiornato_il  timestamptz not null default now(),
  aggiornato_da  uuid references auth.users (id) on delete set null
);
create index if not exists dextera_anagrafica_da on public.dextera_anagrafica (aggiornato_da);
alter table public.dextera_anagrafica enable row level security;
revoke all on public.dextera_anagrafica from public, anon, authenticated;
grant select, delete on public.dextera_anagrafica to authenticated;
grant insert (user_id, nome, cognome, telefono, data_nascita, luogo_nascita, codice_fiscale, indirizzo, cap, comune, provincia, scuola, matricola)
  on public.dextera_anagrafica to authenticated;
grant update (nome, cognome, telefono, data_nascita, luogo_nascita, codice_fiscale, indirizzo, cap, comune, provincia, scuola, matricola)
  on public.dextera_anagrafica to authenticated;
drop policy if exists "anagrafica: la propria" on public.dextera_anagrafica;
create policy "anagrafica: la propria" on public.dextera_anagrafica for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- pulizia: spazi tolti, campi vuoti = null, codice fiscale e CAP in maiuscolo senza spazi; data di nascita dal 1900 a oggi;
-- data e autore dell'ultima modifica (la segreteria passa da dextera.anag_da)
create or replace function private.anagrafica_pulisci() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.nome := nullif(btrim(regexp_replace(coalesce(new.nome, ''), '\s+', ' ', 'g')), '');
  new.cognome := nullif(btrim(regexp_replace(coalesce(new.cognome, ''), '\s+', ' ', 'g')), '');
  new.telefono := nullif(btrim(coalesce(new.telefono, '')), '');
  new.luogo_nascita := nullif(btrim(coalesce(new.luogo_nascita, '')), '');
  new.codice_fiscale := nullif(upper(regexp_replace(coalesce(new.codice_fiscale, ''), '\s', '', 'g')), '');
  new.indirizzo := nullif(btrim(coalesce(new.indirizzo, '')), '');
  new.cap := nullif(upper(btrim(coalesce(new.cap, ''))), '');
  new.comune := nullif(btrim(coalesce(new.comune, '')), '');
  new.provincia := nullif(btrim(coalesce(new.provincia, '')), '');
  new.scuola := nullif(btrim(coalesce(new.scuola, '')), '');
  new.matricola := nullif(btrim(coalesce(new.matricola, '')), '');
  if new.data_nascita is not null and (new.data_nascita < date '1900-01-01' or new.data_nascita > (now() at time zone 'Europe/Rome')::date) then
    raise exception 'data di nascita non valida' using errcode = 'P0001', hint = 'dextera_anag_data';
  end if;
  new.aggiornato_il := now();
  new.aggiornato_da := coalesce(nullif(current_setting('dextera.anag_da', true), '')::uuid, (select auth.uid()));
  return new;
end $$;
drop trigger if exists anagrafica_pulisci on public.dextera_anagrafica;
create trigger anagrafica_pulisci before insert or update on public.dextera_anagrafica
  for each row execute function private.anagrafica_pulisci();

create or replace function private.anag_json(a public.dextera_anagrafica) returns jsonb
language sql stable set search_path = '' as $$
  select case when a.user_id is null then null else jsonb_build_object('nome', a.nome, 'cognome', a.cognome, 'telefono', a.telefono,
    'data_nascita', a.data_nascita, 'luogo_nascita', a.luogo_nascita, 'codice_fiscale', a.codice_fiscale, 'indirizzo', a.indirizzo,
    'cap', a.cap, 'comune', a.comune, 'provincia', a.provincia, 'scuola', a.scuola, 'matricola', a.matricola,
    'aggiornato_il', a.aggiornato_il, 'propria', a.aggiornato_da = a.user_id) end
$$;
-- nome dato da Google (o dall'iscrizione) nei metadati dell'account
create or replace function private.nome_account(u uuid) returns text
language sql stable security definer set search_path = '' as $$
  select left(nullif(btrim(coalesce(x.raw_user_meta_data ->> 'full_name', x.raw_user_meta_data ->> 'name', '')), ''), 120)
  from auth.users x where x.id = u
$$;
revoke all on function private.anagrafica_pulisci(), private.anag_json(public.dextera_anagrafica), private.nome_account(uuid)
  from public, anon, authenticated;

-- gestionale: anagrafica di una persona
create or replace function interno.dextera_admin_anagrafica(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare a public.dextera_anagrafica;
begin
  perform private.solo_segreteria();
  if not exists (select 1 from auth.users where id = p_user) then
    raise exception 'utente non trovato' using errcode = 'P0001', hint = 'dextera_trovata';
  end if;
  select * into a from public.dextera_anagrafica where user_id = p_user;
  return jsonb_build_object('anagrafica', private.anag_json(a), 'nome_account', private.nome_account(p_user),
    'aggiornato_da', case when a.aggiornato_da is null then null else private.chi(a.aggiornato_da) end);
end $$;

-- scrive i campi presenti in p (in p_tutto = true i campi assenti diventano vuoti); restituisce i nomi dei campi cambiati
create or replace function private.anagrafica_scrivi(p_user uuid, p jsonb, p_tutto boolean, p_da uuid) returns text[]
language plpgsql security definer set search_path = '' as $$
declare a public.dextera_anagrafica; b public.dextera_anagrafica; k text; cambiati text[] := '{}';
  campi text[] := array['nome', 'cognome', 'telefono', 'data_nascita', 'luogo_nascita', 'codice_fiscale', 'indirizzo', 'cap',
                        'comune', 'provincia', 'scuola', 'matricola'];
  dn date;
begin
  if jsonb_typeof(coalesce(p, '{}'::jsonb)) <> 'object' then
    raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_anag';
  end if;
  select * into a from public.dextera_anagrafica where user_id = p_user;
  b := a; -- senza riga: tutti i campi vuoti
  b.user_id := p_user;
  foreach k in array campi loop
    if p_tutto or (p ? k and nullif(btrim(coalesce(p ->> k, '')), '') is not null) then
      if k = 'data_nascita' then
        begin dn := nullif(btrim(coalesce(p ->> k, '')), '')::date;
        exception when others then raise exception 'data di nascita non valida' using errcode = 'P0001', hint = 'dextera_anag_data'; end;
        b.data_nascita := dn;
      else
        b := jsonb_populate_record(b, jsonb_build_object(k, left(nullif(btrim(coalesce(p ->> k, '')), ''), 300)));
      end if;
    end if;
  end loop;
  perform set_config('dextera.anag_da', p_da::text, true);
  insert into public.dextera_anagrafica (user_id, nome, cognome, telefono, data_nascita, luogo_nascita, codice_fiscale, indirizzo, cap,
      comune, provincia, scuola, matricola)
    values (p_user, b.nome, b.cognome, b.telefono, b.data_nascita, b.luogo_nascita, b.codice_fiscale, b.indirizzo, b.cap,
      b.comune, b.provincia, b.scuola, b.matricola)
    on conflict (user_id) do update set nome = excluded.nome, cognome = excluded.cognome, telefono = excluded.telefono,
      data_nascita = excluded.data_nascita, luogo_nascita = excluded.luogo_nascita, codice_fiscale = excluded.codice_fiscale,
      indirizzo = excluded.indirizzo, cap = excluded.cap, comune = excluded.comune, provincia = excluded.provincia,
      scuola = excluded.scuola, matricola = excluded.matricola
      where public.dextera_anagrafica.user_id = p_user
    returning * into b;
  perform set_config('dextera.anag_da', '', true);
  foreach k in array campi loop
    if (to_jsonb(a) -> k) is distinct from (to_jsonb(b) -> k) then
      cambiati := cambiati || k;
    end if;
  end loop;
  return cambiati;
end $$;
revoke all on function private.anagrafica_scrivi(uuid, jsonb, boolean, uuid) from public, anon, authenticated;

-- gestionale: salva l'anagrafica di una persona (tutti i campi del modulo)
create or replace function interno.dextera_admin_anagrafica_salva(p_user uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_segreteria(); c text[];
begin
  if not exists (select 1 from auth.users where id = p_user) then
    raise exception 'utente non trovato' using errcode = 'P0001', hint = 'dextera_trovata';
  end if;
  c := private.anagrafica_scrivi(p_user, p, true, u);
  if cardinality(c) > 0 then
    perform private.registra('anagrafica', u, p_user, jsonb_build_object('campi', to_jsonb(c)));
    if p_user <> u then
      begin
        perform private.notifica(p_user, 'anagrafica', 'admin', 'La segreteria ha aggiornato i tuoi dati personali',
          'Li vedi e li puoi cambiare in ⚙️ Impostazioni → Dati personali.', '{"tab":"set"}'::jsonb,
          'anag:' || extract(epoch from now())::bigint);
      exception when undefined_function or undefined_table then null;
      end;
    end if;
  end if;
  return jsonb_build_object('cambiati', to_jsonb(c));
end $$;

-- gestionale: importazione da CSV. p_righe: [{id o email, campi…}], al massimo 2000. Scrive solo i campi pieni (un campo vuoto
-- nel CSV non cancella quello che c'è). Restituisce quante persone sono cambiate, chi non è stato trovato e le righe con errori.
create or replace function interno.dextera_admin_anagrafica_importa(p_righe jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_segreteria(); r jsonb; i integer := 0; uid_ uuid; c text[]; nc integer := 0; uguali integer := 0;
  nt jsonb := '[]'::jsonb; er jsonb := '[]'::jsonb;
begin
  if jsonb_typeof(p_righe) <> 'array' then raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_anag'; end if;
  if jsonb_array_length(p_righe) > 2000 then raise exception 'troppe righe' using errcode = 'P0001', hint = 'dextera_troppe'; end if;
  for r in select x from jsonb_array_elements(p_righe) x loop
    i := i + 1;
    uid_ := null;
    begin uid_ := nullif(btrim(coalesce(r ->> 'id', '')), '')::uuid; exception when others then uid_ := null; end;
    if uid_ is null or not exists (select 1 from auth.users x where x.id = uid_) then
      select x.id into uid_ from auth.users x where lower(x.email) = lower(btrim(coalesce(r ->> 'email', ''))) and btrim(coalesce(r ->> 'email', '')) <> '' limit 1;
    end if;
    if uid_ is null then nt := nt || jsonb_build_object('riga', i, 'email', left(coalesce(r ->> 'email', r ->> 'id', ''), 120)); continue; end if;
    begin
      c := private.anagrafica_scrivi(uid_, r - 'id' - 'email', false, u);
      if cardinality(c) > 0 then nc := nc + 1; else uguali := uguali + 1; end if;
    exception when check_violation or raise_exception then
      er := er || jsonb_build_object('riga', i, 'email', left(coalesce(r ->> 'email', ''), 120), 'errore', left(sqlerrm, 200),
        'campo', coalesce(nullif(substring(sqlerrm from 'anag_([a-z]+)'), ''), case when sqlerrm ilike '%nascita%' then 'data' end));
    end;
  end loop;
  if nc > 0 then
    perform private.registra('anagrafica_importa', u, null, jsonb_build_object('righe', i, 'cambiate', nc, 'non_trovate', jsonb_array_length(nt),
      'errori', jsonb_array_length(er)));
  end if;
  return jsonb_build_object('righe', i, 'cambiate', nc, 'uguali', uguali, 'non_trovate', nt, 'errori', er);
end $$;

-- ---------- 4. elenco degli utenti con l'anagrafica ----------
-- Come in 20261210090000_dextera_gestionale2.sql, più: ricerca nell'anagrafica, ruolo «segreteria», anagrafica e nome dell'account.
create or replace function interno.dextera_admin_utenti(p jsonb default '{}'::jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare o date; q text := nullif(btrim(coalesce(p->>'q', '')), ''); l text; per text := nullif(p->>'percorso', '');
        att text := nullif(p->>'attivita', ''); dal date; al date; cas text := nullif(p->>'casata', ''); ruo text := nullif(p->>'ruolo', '');
        cla uuid; canc boolean := coalesce((p->>'cancellati')::boolean, false); ord text := coalesce(nullif(p->>'ordine', ''), 'nome');
        lim integer := least(greatest(coalesce((p->>'limite')::integer, 100), 1), 1000); ofs integer := greatest(coalesce((p->>'offset')::integer, 0), 0);
        tot integer; righe jsonb;
begin
  perform private.solo_segreteria();
  o := private.oggi();
  begin
    dal := nullif(p->>'dal', '')::date; al := nullif(p->>'al', '')::date; cla := nullif(p->>'classe', '')::uuid;
  exception when others then raise exception 'filtro non valido' using errcode = 'P0001', hint = 'dextera_filtro';
  end;
  if char_length(coalesce(q, '')) > 100 then raise exception 'ricerca troppo lunga' using errcode = 'P0001', hint = 'dextera_filtro'; end if;
  l := '%' || replace(replace(replace(lower(coalesce(q, '')), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  with t (id, nome, email, xp, ultimo, iscritto) as (
  select u.id, p2.username, u.email, coalesce(p2.xp, 0), p2.last_day, p2.created_at
    from auth.users u join public.profiles p2 on p2.id = u.id
    where (canc or p2.deleted_at is null)
      and (q is null or lower(coalesce(p2.username, '')) like l or lower(coalesce(u.email, '')) like l or u.id::text = lower(q)
           or exists (select 1 from public.dextera_anagrafica a where a.user_id = u.id and (
                lower(concat_ws(' ', a.nome, a.cognome)) like l or lower(concat_ws(' ', a.cognome, a.nome)) like l
                or lower(coalesce(a.codice_fiscale, '')) like l or lower(coalesce(a.matricola, '')) like l
                or (length(regexp_replace(q, '[^0-9]', '', 'g')) >= 4
                    and regexp_replace(coalesce(a.telefono, ''), '[^0-9]', '', 'g') like '%' || regexp_replace(q, '[^0-9]', '', 'g') || '%'))))
      and (per is null or exists (select 1 from private.studio_percorsi() s where s.user_id = u.id and s.percorso = per)
                       or exists (select 1 from public.path_progress g where g.user_id = u.id and g.percorso = per)
                       or exists (select 1 from public.dextera_percorsi_xp x where x.user_id = u.id and x.percorso = per and x.xp > 0))
      and (att is null or (att = 'oggi' and p2.last_day >= o) or (att = '7' and p2.last_day >= o - 6) or (att = '30' and p2.last_day >= o - 29)
           or (att = 'inattivi30' and (p2.last_day is null or p2.last_day < o - 29)) or (att = 'mai' and p2.last_day is null))
      and (dal is null or (p2.created_at at time zone 'Europe/Rome')::date >= dal)
      and (al is null or (p2.created_at at time zone 'Europe/Rome')::date <= al)
      and (cas is null
           or (cas like 'senza:%' and ((substr(cas, 7) = 'base' and not exists (select 1 from public.constellation_members m where m.user_id = u.id))
                                    or (substr(cas, 7) <> 'base' and not exists (select 1 from public.dextera_casate d where d.user_id = u.id and d.ambito = substr(cas, 7)))))
           or (cas not like 'senza:%' and private.membro_casata(u.id, cas)))
      and (ruo is null or (ruo in ('admin', 'revisore', 'segreteria') and exists (select 1 from public.staff_role s where s.user_id = u.id and s.ruolo = ruo))
           or (ruo = 'docente' and exists (select 1 from public.dextera_classe_docenti d where d.user_id = u.id))
           or (ruo = 'studente' and exists (select 1 from public.dextera_classe_studenti d where d.user_id = u.id)))
      and (cla is null or exists (select 1 from public.dextera_classe_studenti d where d.user_id = u.id and d.classe_id = cla))
  )
  select (select count(*) from t), (select coalesce(jsonb_agg(r order by n), '[]'::jsonb) from (
    select row_number() over (order by
        case when ord = 'xp' then -t.xp end, case when ord = 'attivita' then t.ultimo end desc nulls last,
        case when ord = 'iscrizione' then t.iscritto end desc nulls last, lower(t.nome) nulls last, t.email) as n,
      jsonb_build_object('id', t.id, 'nome', t.nome, 'email', t.email, 'xp', t.xp, 'ultimo_giorno', t.ultimo, 'iscritto_il', t.iscritto,
        'serie', p2.streak, 'cancellato_il', p2.deleted_at,
        'percorso', (select s.percorso from private.studio_percorsi() s where s.user_id = t.id),
        'ruolo', (select s.ruolo from public.staff_role s where s.user_id = t.id),
        'casate', (select coalesce(jsonb_object_agg(z.ambito, z.c), '{}'::jsonb) from (
                     select 'base' as ambito, m.constellation_id as c from public.constellation_members m where m.user_id = t.id
                     union all select d.ambito, d.constellation_id from public.dextera_casate d where d.user_id = t.id) z),
        'classi', (select count(*) from public.dextera_classe_studenti d where d.user_id = t.id),
        'accesi', (select count(distinct g.node_id) from public.path_progress g where g.user_id = t.id and g.stato = 'acceso' and g.node_id not like '%.%'),
        'passi', (select count(*) from public.path_progress g where g.user_id = t.id and g.node_id like '%.%' and g.stato in ('fatto', 'acceso')),
        'anag', (select private.anag_json(a) from public.dextera_anagrafica a where a.user_id = t.id),
        'nome_account', private.nome_account(t.id)) as r
    from t join public.profiles p2 on p2.id = t.id
    order by 1 offset ofs limit lim) y) into tot, righe;
  return jsonb_build_object('totale', tot, 'offset', ofs, 'righe', righe);
end $$;

-- ---------- 5. permessi e funzioni ponte ----------
do $$ declare f record; begin
  for f in select * from (values
      ('dextera_admin_prodotti', '', 'stable', 'select interno.dextera_admin_prodotti()', 'jsonb'),
      ('dextera_admin_anagrafica', 'p_user uuid', 'stable', 'select interno.dextera_admin_anagrafica($1)', 'jsonb'),
      ('dextera_admin_anagrafica_salva', 'p_user uuid, p jsonb', 'volatile', 'select interno.dextera_admin_anagrafica_salva($1, $2)', 'jsonb'),
      ('dextera_admin_anagrafica_importa', 'p_righe jsonb', 'volatile', 'select interno.dextera_admin_anagrafica_importa($1)', 'jsonb')
    ) v(nome, args, vol, corpo, rit) loop
    execute format('revoke all on function interno.%I(%s) from public, anon, authenticated, service_role', f.nome, f.args);
    execute format('grant execute on function interno.%I(%s) to authenticated', f.nome, f.args);
    execute format('create or replace function public.%I(%s) returns %s language sql %s security invoker set search_path = %L as %L',
      f.nome, f.args, f.rit, f.vol, '', f.corpo);
    execute format('comment on function public.%I(%s) is %L', f.nome, f.args,
      'Funzione ponte: chiama interno.' || f.nome || ' (security definer, non esposta dall''API).');
    execute format('revoke all on function public.%I(%s) from public, anon, authenticated, service_role', f.nome, f.args);
    execute format('grant execute on function public.%I(%s) to authenticated', f.nome, f.args);
  end loop;
end $$;
-- funzioni riscritte qui in interno: permessi come prima (create or replace li tiene; si ripetono per sicurezza)
revoke all on function interno.dextera_admin_utenti(jsonb), interno.dextera_admin_ruolo(uuid, text, text, text, text[]),
  interno.dextera_mfa_stato() from public, anon, authenticated, service_role;
grant execute on function interno.dextera_admin_utenti(jsonb), interno.dextera_admin_ruolo(uuid, text, text, text, text[]),
  interno.dextera_mfa_stato() to authenticated;

commit;

notify pgrst, 'reload schema';
