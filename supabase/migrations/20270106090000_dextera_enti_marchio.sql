-- Enti, rilascio 2, parte A (Dextera v0.177.0, 15/12/2026): marchio dell'ente nell'app, dominio proprio, intestazione e incassi dell'ente.
-- Scelte dell'autore in docs/universo.md. Da applicare dall'autore dallo SQL Editor **dopo** aver pubblicato l'app 0.177.0, dopo
-- 20270104090000_dextera_enti.sql e 20270105090000_dextera_enti_nomi.sql. Si può rieseguire.
--
-- 1. Marchio (scelta «completo»): nome dell'app, logo (PNG, JPEG o WebP in base64, al massimo ~150 kB) e colore dell'ente. L'app lo mostra ai
--    membri dell'ente (e a chi apre il suo link d'ingresso o il suo dominio) al posto di quello di Dextera.
-- 2. Dominio proprio (es. dextera.atm.it o lms.atm.it, sul sito dell'ente): l'app aperta da quell'indirizzo chiede al server di chi è
--    (dextera_ente_dominio, anche senza account) e mostra subito il marchio. L'ingresso nell'ente resta con il codice.
-- 3. Intestazione dell'ente (ragione sociale, indirizzo, codice fiscale o P.IVA, email, telefono, firmatario): su attestati e ricevute delle
--    sue offerte.
-- 4. «Incassa» (scelta dell'autore: incassa l'ente): le ricevute delle offerte dell'ente hanno la sua intestazione e la sua numerazione
--    (SIGLA-anno-numero, contatore per ente e anno); il pagamento online (Stripe del titolare) è spento per quelle offerte; i pagamenti li
--    registrano amministratori, segreteria o il referente dell'ente (dextera_ente_rata_paga).
-- Funzioni copiate dalla loro ultima versione con il solo ramo dell'ente: private.rata_registra (stripe), interno.dextera_rata_online (stripe),
-- interno.dextera_acquista (acquisto_diretto), interno.dextera_admin_attestato_emetti (documenti), più quelle degli enti. Se si riapplica uno di
-- quei file, rieseguire questo.

begin;

-- ---------- 1. colonne e tabelle ----------
alter table public.dextera_enti add column if not exists app_nome text;
alter table public.dextera_enti add column if not exists logo text;
alter table public.dextera_enti add column if not exists colore text;
alter table public.dextera_enti add column if not exists dominio text;
alter table public.dextera_enti add column if not exists intestazione text;
alter table public.dextera_enti add column if not exists indirizzo text;
alter table public.dextera_enti add column if not exists codice_fiscale_iva text;
alter table public.dextera_enti add column if not exists email text;
alter table public.dextera_enti add column if not exists telefono text;
alter table public.dextera_enti add column if not exists firmatario text;
alter table public.dextera_enti add column if not exists firmatario_ruolo text;
alter table public.dextera_enti add column if not exists sigla text;
alter table public.dextera_enti add column if not exists incassa boolean not null default false;
alter table public.dextera_enti drop constraint if exists enti_marchio;
alter table public.dextera_enti add constraint enti_marchio check (
  (app_nome is null or char_length(btrim(app_nome)) between 1 and 40)
  and (logo is null or (char_length(logo) <= 200000 and logo ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$'))
  and (colore is null or colore ~ '^#[0-9a-f]{6}$')
  and (dominio is null or dominio ~ '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$' and char_length(dominio) <= 120));
alter table public.dextera_enti drop constraint if exists enti_intestazione;
alter table public.dextera_enti add constraint enti_intestazione check (
  (intestazione is null or char_length(intestazione) between 1 and 120) and (indirizzo is null or char_length(indirizzo) <= 200)
  and (codice_fiscale_iva is null or char_length(codice_fiscale_iva) <= 40) and (email is null or char_length(email) <= 120)
  and (telefono is null or char_length(telefono) <= 40) and (firmatario is null or char_length(firmatario) <= 120)
  and (firmatario_ruolo is null or char_length(firmatario_ruolo) <= 120) and (sigla is null or sigla ~ '^[A-Z0-9]{2,10}$')
  and (not incassa or (intestazione is not null and sigla is not null)));
create unique index if not exists dextera_enti_sigla on public.dextera_enti (sigla) where sigla is not null;
create unique index if not exists dextera_enti_dominio on public.dextera_enti (dominio) where dominio is not null;

create table if not exists public.dextera_ente_ricevute_contatore (
  ente_id text not null references public.dextera_enti (id) on delete restrict,
  anno    integer not null,
  ultimo  integer not null default 0,
  primary key (ente_id, anno)
);
alter table public.dextera_ente_ricevute_contatore enable row level security;
revoke all on public.dextera_ente_ricevute_contatore from public, anon, authenticated;
drop policy if exists nessun_accesso_diretto on public.dextera_ente_ricevute_contatore;
create policy nessun_accesso_diretto on public.dextera_ente_ricevute_contatore for all to anon, authenticated using (false) with check (false);

-- numero della ricevuta: anche SIGLA-anno-numero
alter table public.dextera_ricevute drop constraint if exists dextera_ricevute_numero_check;
alter table public.dextera_ricevute add constraint dextera_ricevute_numero_check check (numero ~ '^([A-Z0-9]{2,10}-)?[0-9]{4}-[0-9]{4,6}$');

-- ---------- 2. aiuti ----------
create or replace function private.ente_marchio(e public.dextera_enti) returns jsonb
language sql stable set search_path = '' as $$
  select case when e.app_nome is null and e.logo is null and e.colore is null then null
    else jsonb_build_object('nome', coalesce(e.app_nome, e.nome), 'ente', e.nome, 'logo', e.logo, 'colore', e.colore) end
$$;
create or replace function private.ente_conf_json(e public.dextera_enti) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('intestazione', e.intestazione, 'indirizzo', e.indirizzo, 'codice', e.codice_fiscale_iva, 'email', e.email,
    'telefono', e.telefono, 'nota', null, 'ente', e.id)
$$;
revoke all on function private.ente_marchio(public.dextera_enti), private.ente_conf_json(public.dextera_enti) from public, anon, authenticated;

-- ---------- 3. funzioni copiate con il ramo dell'ente ----------
create or replace function private.rata_registra(p_rata uuid, p_data date, p_metodo text, p_riferimento text, p_da uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare r public.dextera_rate; i public.dextera_iscrizioni; o public.dextera_offerte; a integer; num integer; nr text; tot integer; rif text;
  en public.dextera_enti;
begin
  select * into r from public.dextera_rate where id = p_rata for update;
  if r.id is null then raise exception 'rata non trovata' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  if r.pagata_il is not null then raise exception 'rata già pagata' using errcode = 'P0001', hint = 'dextera_pagata'; end if;
  select * into i from public.dextera_iscrizioni where id = r.iscrizione_id;
  if i.stato not in ('attiva', 'sospesa', 'conclusa') then raise exception 'iscrizione non attiva' using errcode = 'P0001', hint = 'dextera_stato'; end if;
  select * into o from public.dextera_offerte where id = i.offerta_id;
  select count(*) into tot from public.dextera_rate where iscrizione_id = i.id;
  rif := nullif(left(btrim(coalesce(p_riferimento, '')), 100), '');
  a := extract(year from p_data)::integer;
  -- v0.177.0: offerta di un ente che incassa → numerazione propria dell'ente (SIGLA-anno-numero) ed emittente dell'ente
  select * into en from public.dextera_enti e where e.id = o.ente and e.incassa;
  if en.id is not null then
    insert into public.dextera_ente_ricevute_contatore (ente_id, anno, ultimo) values (en.id, a, 1)
      on conflict (ente_id, anno) do update set ultimo = public.dextera_ente_ricevute_contatore.ultimo + 1
      returning ultimo into num;
    nr := en.sigla || '-' || a || '-' || lpad(num::text, 4, '0');
  else
  insert into public.dextera_ricevute_contatore (anno, ultimo) values (a, 1)
    on conflict (anno) do update set ultimo = public.dextera_ricevute_contatore.ultimo + 1 where public.dextera_ricevute_contatore.anno = a
    returning ultimo into num;
  nr := a || '-' || lpad(num::text, 4, '0');
  end if;
  update public.dextera_rate set pagata_il = p_data, metodo = p_metodo, riferimento = rif, registrata_da = p_da, registrata_il = now(), ricevuta = nr
    where id = p_rata;
  insert into public.dextera_ricevute (numero, rata_id, iscrizione_id, user_id, data, importo_cent, metodo, riferimento, intestatario, codice_fiscale, descrizione, emittente, emessa_da)
    values (nr, p_rata, i.id, i.user_id, p_data, r.importo_cent, p_metodo, rif,
      private.intestatario(i.user_id), (select a2.codice_fiscale from public.dextera_anagrafica a2 where a2.user_id = i.user_id),
      left('Iscrizione «' || o.nome || coalesce(' ' || o.anno, '') || '»' || case when tot > 1 then ' – rata ' || r.n || ' di ' || tot else '' end, 300),
      case when en.id is not null then private.ente_conf_json(en) else private.conf_json() end, p_da);
  perform private.iscr_aggiorna(i.id, p_da);
  perform private.registra('iscrizione', p_da, i.user_id, jsonb_build_object('cosa', case when p_metodo = 'online' then 'pagamento online (Stripe)' else 'pagamento registrato' end,
    'nome', o.nome || coalesce(' ' || o.anno, ''), 'importo', private.euro(r.importo_cent), 'ricevuta', nr));
  perform private.notifica_iscr(i.user_id, case when p_metodo = 'online' then 'Pagamento ricevuto: ' else 'Pagamento registrato: ' end || private.euro(r.importo_cent),
    'Per «' || left(o.nome || coalesce(' ' || o.anno, ''), 100) || '». Ricevuta n. ' || nr || ' in ⚙️ Impostazioni → Iscrizioni e pagamenti.', 'pag:' || nr);
  return nr;
end $$;

create or replace function interno.dextera_rata_online(p_rata uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); r public.dextera_rate; i public.dextera_iscrizioni; o public.dextera_offerte; tot integer; ap public.dextera_pagamenti_online;
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  if private.online_modo() = 'spento' then raise exception 'pagamento online spento' using errcode = 'P0001', hint = 'dextera_online_spento'; end if;
  select * into r from public.dextera_rate where id = p_rata;
  select * into i from public.dextera_iscrizioni where id = r.iscrizione_id;
  if r.id is null or i.user_id is distinct from u then raise exception 'rata non trovata' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  if r.pagata_il is not null then raise exception 'rata già pagata' using errcode = 'P0001', hint = 'dextera_pagata'; end if;
  if i.stato not in ('attiva', 'sospesa') then raise exception 'iscrizione non attiva' using errcode = 'P0001', hint = 'dextera_stato'; end if;
  if (select count(*) from public.dextera_pagamenti_online p where p.user_id = u and p.creato_il > now() - interval '1 day') >= 20 then
    raise exception 'troppi tentativi di pagamento' using errcode = 'P0001', hint = 'dextera_troppi_pagamenti';
  end if;
  select * into o from public.dextera_offerte where id = i.offerta_id;
  if exists (select 1 from public.dextera_enti e where e.id = o.ente and e.incassa) then
    raise exception 'offerta di un ente che incassa' using errcode = 'P0001', hint = 'dextera_online_ente';
  end if;
  select count(*) into tot from public.dextera_rate where iscrizione_id = i.id;
  -- una sessione ancora aperta per la stessa rata e lo stesso importo si riusa
  select * into ap from public.dextera_pagamenti_online p
    where p.rata_id = r.id and p.stato = 'aperto' and p.importo_cent = r.importo_cent and p.scade_il > now() + interval '5 minutes' and p.url is not null
    order by p.creato_il desc limit 1;
  return jsonb_build_object('rata', r.id, 'iscrizione', i.id, 'user_id', u, 'importo_cent', r.importo_cent, 'modo', private.online_modo(),
    'email', (select x.email from auth.users x where x.id = u),
    'descrizione', left(o.nome || coalesce(' ' || o.anno, '') || case when tot > 1 then ' – rata ' || r.n || ' di ' || tot else '' end, 200),
    'ente', (select c.intestazione from public.dextera_segreteria_conf c where c.id),
    'aperta', case when ap.id is null then null else jsonb_build_object('id', ap.id, 'url', ap.url) end);
end $$;

create or replace function interno.dextera_acquista(p_offerta uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); o public.dextera_offerte; i public.dextera_iscrizioni; nid uuid; r uuid;
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  if private.online_modo() = 'spento' then raise exception 'pagamento online spento' using errcode = 'P0001', hint = 'dextera_online_spento'; end if;
  select * into o from public.dextera_offerte where id = p_offerta;
  if o.id is null or not o.immediato or not o.aperta or o.archiviata or o.prodotto is null or o.prezzo_cent <= 0
     or (o.accesso_fino is not null and o.accesso_fino < private.oggi()) then
    raise exception 'offerta non disponibile' using errcode = 'P0001', hint = 'dextera_offerta_chiusa';
  end if;
  if exists (select 1 from public.dextera_enti e where e.id = o.ente and e.incassa) then
    raise exception 'offerta di un ente che incassa' using errcode = 'P0001', hint = 'dextera_online_ente';
  end if;
  -- un'iscrizione aperta alla stessa offerta si riusa (acquisto lasciato a metà); già pagata: niente da comprare
  select * into i from public.dextera_iscrizioni where user_id = u and offerta_id = p_offerta and stato in ('richiesta', 'attiva', 'sospesa')
    order by richiesta_il desc limit 1 for update;
  if i.id is not null then
    if i.stato <> 'attiva' then raise exception 'già iscritto' using errcode = 'P0001', hint = 'dextera_iscritto'; end if;
    select id into r from public.dextera_rate where iscrizione_id = i.id and pagata_il is null order by n limit 1;
    if r is null then raise exception 'già acquistato' using errcode = 'P0001', hint = 'dextera_pagata'; end if;
    return jsonb_build_object('iscrizione', i.id, 'rata', r);
  end if;
  insert into public.dextera_iscrizioni (user_id, offerta_id, stato, prezzo_cent, nota, attivata_il, attivata_da)
    values (u, p_offerta, 'attiva', o.prezzo_cent, 'Acquisto dall''app', now(), u) returning id into nid;
  insert into public.dextera_rate (iscrizione_id, n, importo_cent, scadenza) values (nid, 1, o.prezzo_cent, private.oggi()) returning id into r;
  perform private.iscr_aggiorna(nid, u);
  perform private.registra('iscrizione', u, u, jsonb_build_object('cosa', 'acquisto dall''app', 'nome', o.nome || coalesce(' ' || o.anno, '')));
  return jsonb_build_object('iscrizione', nid, 'rata', r);
end $$;

create or replace function interno.dextera_admin_attestato_emetti(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_segreteria(); pu uuid; iid uuid; dt date; h numeric; i public.dextera_iscrizioni; o public.dextera_offerte;
  a public.dextera_attestati; c public.dextera_segreteria_conf; en public.dextera_enti;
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
  select * into en from public.dextera_enti e where e.id = o.ente and e.intestazione is not null;
  insert into public.dextera_attestati (codice, user_id, iscrizione_id, offerta_id, percorso, titolo, descrizione, ore, data, intestatario, codice_fiscale,
      emittente, firmatario, firmatario_ruolo, emesso_da)
    values (private.codice_attestato(), pu, iid, o.id, o.percorso, left(btrim(p ->> 'titolo'), 160), nullif(left(btrim(coalesce(p ->> 'descrizione', '')), 1000), ''),
      h, dt, private.intestatario(pu), (select an.codice_fiscale from public.dextera_anagrafica an where an.user_id = pu),
      case when en.id is not null then private.ente_conf_json(en) else private.conf_json() end,
      case when en.id is not null then coalesce(en.firmatario, c.firmatario) else c.firmatario end,
      case when en.id is not null then coalesce(en.firmatario_ruolo, c.firmatario_ruolo) else c.firmatario_ruolo end, u)
    returning * into a;
  perform private.registra('attestato', u, pu, jsonb_build_object('cosa', 'attestato emesso', 'nome', a.titolo, 'codice', a.codice));
  perform private.doc_notifica(pu, '🎓 Attestato: ' || a.titolo, 'Lo scarichi in PDF da ⚙️ Impostazioni → Documenti e attestati. Codice di verifica ' || a.codice || '.',
    'att:' || a.id);
  return private.attestato_json(a);
end $$;

-- ---------- 4. enti: marchio nelle risposte all'app e alla scheda ----------
create or replace function private.ente_json(e public.dextera_enti) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', e.id, 'nome', e.nome, 'codice', e.codice, 'posti', e.posti, 'usati', private.ente_usati(e.id),
    'dal', e.dal, 'al', e.al, 'nota', e.nota, 'archiviato', e.archiviato, 'valido', private.ente_valido(e), 'creato_il', e.creato_il, 'dominio', e.dominio, 'incassa', e.incassa, 'sigla', e.sigla, 'con_marchio', private.ente_marchio(e) is not null,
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

create or replace function interno.dextera_ente_info(p_codice text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare e public.dextera_enti;
begin
  select * into e from public.dextera_enti where codice = upper(btrim(coalesce(p_codice, '')));
  if not found or not private.ente_valido(e) then return null; end if;
  return jsonb_build_object('id', e.id, 'nome', e.nome, 'percorsi', private.ente_percorsi(e.id), 'marchio', private.ente_marchio(e));
end $$;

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
  return jsonb_build_object('id', e.id, 'nome', e.nome, 'percorsi', private.ente_percorsi(e.id), 'marchio', private.ente_marchio(e));
end $$;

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
        'percorsi', private.ente_percorsi(e.id), 'entrato_il', m.entrato_il, 'marchio', private.ente_marchio(e)) order by e.nome)
      from public.dextera_ente_membri m join public.dextera_enti e on e.id = m.ente_id where m.user_id = u), '[]'::jsonb));
end $$;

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
    -- v0.177.0: marchio, dominio e intestazione; per un ente che incassa le rate delle sue offerte (il referente registra i pagamenti)
    'marchio', private.ente_marchio(e),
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


-- le mie iscrizioni (copia di 20261215090000_dextera_iscrizioni.sql): per le offerte di un ente che incassa, il suo nome («ente_incassa»):
-- l'app non offre il pagamento online e dice di pagare all'ente
create or replace function interno.dextera_mie_iscrizioni() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid());
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  return jsonb_build_object(
    'iscrizioni', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'stato', i.stato, 'prezzo_cent', i.prezzo_cent,
        'richiesta_il', i.richiesta_il, 'attivata_il', i.attivata_il, 'nota_studente', i.nota_studente,
        'offerta', jsonb_build_object('id', o.id, 'nome', o.nome, 'anno', o.anno, 'descrizione', o.descrizione, 'istruzioni', o.istruzioni,
                                      'accesso_fino', o.accesso_fino, 'classe', (select c.nome from public.dextera_classi c where c.id = o.classe_id),
                                      'ente_incassa', (select e.nome from public.dextera_enti e where e.id = o.ente and e.incassa)),
        'rate', private.rate_json(i.id),
        'ricevute', coalesce((select jsonb_agg(private.ricevuta_json(q) order by q.emessa_il) from public.dextera_ricevute q
                              where q.iscrizione_id = i.id), '[]'::jsonb))
      order by (i.stato in ('richiesta', 'attiva', 'sospesa')) desc, i.richiesta_il desc)
      from public.dextera_iscrizioni i join public.dextera_offerte o on o.id = i.offerta_id where i.user_id = u and i.stato <> 'rifiutata'), '[]'::jsonb),
    'offerte', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'nome', o.nome, 'anno', o.anno, 'descrizione', o.descrizione,
        'prezzo_cent', o.prezzo_cent, 'rate', o.rate, 'classe', (select c.nome from public.dextera_classi c where c.id = o.classe_id),
        'ente_incassa', (select e.nome from public.dextera_enti e where e.id = o.ente and e.incassa))
      order by o.nome, o.anno)
      from public.dextera_offerte o where o.aperta and not o.archiviata
        and not exists (select 1 from public.dextera_iscrizioni i where i.user_id = u and i.offerta_id = o.id and i.stato in ('richiesta', 'attiva', 'sospesa'))), '[]'::jsonb));
end $$;

-- l'app aperta da un dominio dell'ente (es. dextera.atm.it): nome, marchio e percorsi, anche senza account. Mai il codice d'ingresso.
create or replace function interno.dextera_ente_dominio(p_host text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare e public.dextera_enti;
begin
  select * into e from public.dextera_enti where dominio = lower(btrim(coalesce(p_host, '')));
  if not found or not private.ente_valido(e) then return null; end if;
  return jsonb_build_object('id', e.id, 'nome', e.nome, 'percorsi', private.ente_percorsi(e.id), 'marchio', private.ente_marchio(e));
end $$;

-- marchio, dominio e intestazione (amministratori e segreteria). p: {app_nome, logo, colore, dominio, intestazione, indirizzo, codice, email,
-- telefono, firmatario, firmatario_ruolo, sigla, incassa}; le chiavi assenti restano come sono, null o '' toglie il valore
create or replace function interno.dextera_admin_ente_dati(p_ente text, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_segreteria(); e public.dextera_enti;
begin
  if jsonb_typeof(coalesce(p, 'null'::jsonb)) <> 'object' then raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_ente'; end if;
  select * into e from public.dextera_enti where id = p_ente for update;
  if not found then raise exception 'ente non trovato' using errcode = 'P0001', hint = 'dextera_ente_id'; end if;
  if p ? 'sigla' and nullif(upper(btrim(coalesce(p ->> 'sigla', ''))), '') is distinct from e.sigla
     and exists (select 1 from public.dextera_ricevute q where q.emittente ->> 'ente' = p_ente) then
    raise exception 'sigla con ricevute già emesse' using errcode = 'P0001', hint = 'dextera_ente_sigla';
  end if;
  begin
    update public.dextera_enti set
      app_nome = case when p ? 'app_nome' then nullif(btrim(p ->> 'app_nome'), '') else app_nome end,
      logo = case when p ? 'logo' then nullif(p ->> 'logo', '') else logo end,
      colore = case when p ? 'colore' then nullif(lower(btrim(p ->> 'colore')), '') else colore end,
      dominio = case when p ? 'dominio' then nullif(lower(btrim(p ->> 'dominio')), '') else dominio end,
      intestazione = case when p ? 'intestazione' then nullif(btrim(p ->> 'intestazione'), '') else intestazione end,
      indirizzo = case when p ? 'indirizzo' then nullif(btrim(p ->> 'indirizzo'), '') else indirizzo end,
      codice_fiscale_iva = case when p ? 'codice' then nullif(btrim(p ->> 'codice'), '') else codice_fiscale_iva end,
      email = case when p ? 'email' then nullif(btrim(p ->> 'email'), '') else email end,
      telefono = case when p ? 'telefono' then nullif(btrim(p ->> 'telefono'), '') else telefono end,
      firmatario = case when p ? 'firmatario' then nullif(btrim(p ->> 'firmatario'), '') else firmatario end,
      firmatario_ruolo = case when p ? 'firmatario_ruolo' then nullif(btrim(p ->> 'firmatario_ruolo'), '') else firmatario_ruolo end,
      sigla = case when p ? 'sigla' then nullif(upper(btrim(p ->> 'sigla')), '') else sigla end,
      incassa = case when p ? 'incassa' then coalesce((p ->> 'incassa')::boolean, false) else incassa end
    where id = p_ente;
  exception
    when unique_violation then raise exception 'sigla o dominio già usati' using errcode = 'P0001', hint = 'dextera_ente_doppio_dato';
    when check_violation or invalid_text_representation then raise exception 'dati dell''ente non validi' using errcode = 'P0001', hint = 'dextera_ente_dati';
  end;
  perform private.registra('ente_dati', a, null, jsonb_build_object('ente', p_ente, 'campi', (select jsonb_agg(k) from jsonb_object_keys(p) k)));
  return interno.dextera_ente_scheda(p_ente);
end $$;

-- pagamento di una rata di un'offerta di un ente che incassa, registrato dal referente (o da amministratori e segreteria)
create or replace function interno.dextera_ente_rata_paga(p_rata uuid, p_data date, p_metodo text, p_riferimento text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid; en text;
begin
  select o.ente into en from public.dextera_rate r join public.dextera_iscrizioni i on i.id = r.iscrizione_id
    join public.dextera_offerte o on o.id = i.offerta_id join public.dextera_enti e on e.id = o.ente and e.incassa where r.id = p_rata;
  if en is null then raise exception 'rata non trovata' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  u := private.solo_ente(en, true);
  if p_metodo is null or p_metodo not in ('bonifico', 'contanti', 'pos', 'carta', 'altro') then
    raise exception 'metodo non valido' using errcode = 'P0001', hint = 'dextera_metodo';
  end if;
  if p_data is null or p_data > private.oggi() or p_data < date '2020-01-01' then
    raise exception 'data non valida' using errcode = 'P0001', hint = 'dextera_data';
  end if;
  perform private.rata_registra(p_rata, p_data, p_metodo, p_riferimento, u);
  return interno.dextera_ente_scheda(en);
end $$;

revoke all on function private.rata_registra(uuid, date, text, text, uuid), private.ente_json(public.dextera_enti) from public, anon, authenticated;
revoke all on function interno.dextera_ente_info(text), interno.dextera_ente_entra(text), interno.dextera_miei_percorsi(), interno.dextera_ente_scheda(text),
  interno.dextera_ente_dominio(text), interno.dextera_admin_ente_dati(text, jsonb), interno.dextera_ente_rata_paga(uuid, date, text, text),
  interno.dextera_rata_online(uuid), interno.dextera_acquista(uuid), interno.dextera_admin_attestato_emetti(jsonb), interno.dextera_mie_iscrizioni()
  from public, anon, authenticated;
grant execute on function interno.dextera_ente_info(text), interno.dextera_miei_percorsi(), interno.dextera_ente_dominio(text) to anon, authenticated;
grant execute on function interno.dextera_ente_entra(text), interno.dextera_ente_scheda(text), interno.dextera_admin_ente_dati(text, jsonb),
  interno.dextera_ente_rata_paga(uuid, date, text, text), interno.dextera_rata_online(uuid), interno.dextera_acquista(uuid),
  interno.dextera_admin_attestato_emetti(jsonb), interno.dextera_mie_iscrizioni() to authenticated;

create or replace function public.dextera_ente_dominio(p_host text) returns jsonb language sql stable security invoker set search_path = '' as 'select interno.dextera_ente_dominio($1)';
create or replace function public.dextera_admin_ente_dati(p_ente text, p jsonb) returns jsonb language sql security invoker set search_path = '' as 'select interno.dextera_admin_ente_dati($1, $2)';
create or replace function public.dextera_ente_rata_paga(p_rata uuid, p_data date, p_metodo text, p_riferimento text default null) returns jsonb language sql security invoker set search_path = '' as 'select interno.dextera_ente_rata_paga($1, $2, $3, $4)';
do $$
declare f text;
begin
  foreach f in array array['dextera_ente_dominio(text)', 'dextera_admin_ente_dati(text, jsonb)', 'dextera_ente_rata_paga(uuid, date, text, text)'] loop
    execute format('comment on function public.%s is %L', f, 'Funzione ponte: chiama interno.' || split_part(f, '(', 1) || ' (security definer, non esposta dall''API).');
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to %s', f, case when f like 'dextera_ente_dominio%' then 'anon, authenticated' else 'authenticated' end);
  end loop;
end $$;

commit;

notify pgrst, 'reload schema';
