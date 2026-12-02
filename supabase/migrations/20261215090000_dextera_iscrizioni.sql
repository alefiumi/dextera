-- Iscrizioni e pagamenti (gestionale, parte amministrativa, rilascio 2; 02/12/2026, scelte dell'autore).
--
-- 1. Offerte (dextera_offerte): corso o percorso con anno (es. «MCB 2026/27»), prezzo e piano delle rate, istruzioni per pagare,
--    facoltativi una classe (l'iscritto ci entra da solo) e un prodotto (l'iscrizione pagata sblocca i contenuti a pagamento fino
--    a una data). «aperta» = gli studenti possono chiedere l'iscrizione dall'app.
-- 2. Iscrizioni (dextera_iscrizioni): stato richiesta → attiva (o rifiutata); attiva → sospesa, ritirata, conclusa; sospesa → attiva.
--    Le crea la segreteria dal gestionale o le chiede lo studente dall'app (stato «richiesta», la segreteria conferma).
--    Una sola iscrizione aperta (richiesta, attiva, sospesa) per persona e offerta.
-- 3. Rate (dextera_rate): importo in centesimi e scadenza; alla conferma si copiano dal piano dell'offerta e la segreteria le può
--    cambiare (solo quelle non pagate). Pagamento registrato a mano dalla segreteria (data, metodo, riferimento): metodi bonifico,
--    contanti, POS, carta, altro; «online» è riservato al pagamento con Stripe di un rilascio futuro (stesse tabelle).
-- 4. Ricevute (dextera_ricevute): numero progressivo per anno (2026-0001), con la copia di intestatario, descrizione, importo ed
--    emittente al momento dell'emissione; un pagamento annullato tiene la ricevuta con la data di annullamento. Ricevuta non fiscale:
--    il PDF lo fanno app e gestionale nel browser. Intestazione (scuola o ente) in dextera_segreteria_conf.
-- 5. Accesso e classe: con l'iscrizione attiva e almeno una rata pagata (o prezzo 0) l'offerta con un prodotto dà la riga di
--    entitlements fino ad accesso_fino; sospesa, ritirata o senza pagamenti la toglie. Con la classe, l'iscritto entra nella classe
--    all'attivazione e ne esce se l'iscrizione è ritirata.
-- 6. Promemoria: pg_cron ogni giorno alle 06:45 UTC manda una notifica 3 giorni prima della scadenza di una rata e una quando è scaduta
--    (una volta per rata: la chiave della notifica è unica). Insoluti: rate scadute e non pagate delle iscrizioni attive o sospese.
-- 7. Registro: azione «iscrizione» (filtro unico nel gestionale) con il dettaglio in «cosa».
--
-- Accesso: gestionale con private.solo_segreteria() (amministratori e segreteria, con la verifica in due passaggi); lo studente vede le
-- sue iscrizioni, rate e ricevute, chiede l'iscrizione alle offerte aperte e annulla una sua richiesta. Tabelle con RLS e nessun
-- permesso diretto; funzioni in `interno` con la funzione ponte in public (regola della blindatura). Si applica DOPO aver pubblicato
-- l'app (v0.124.0): l'app di prima non usa niente di questo file. Si può rieseguire.

begin;

-- ---------- 1. tabelle ----------
create table if not exists public.dextera_offerte (
  id            uuid primary key default gen_random_uuid(),
  nome          text not null constraint off_nome check (char_length(nome) between 1 and 100),
  anno          text constraint off_anno check (anno is null or char_length(anno) between 1 and 20),
  percorso      text constraint off_percorso check (percorso is null or percorso ~ '^[a-z0-9-]{1,40}$'),
  classe_id     uuid references public.dextera_classi (id) on delete set null,
  prodotto      text references public.products (id) on delete set null,
  descrizione   text constraint off_descrizione check (descrizione is null or char_length(descrizione) <= 1000),
  istruzioni    text constraint off_istruzioni check (istruzioni is null or char_length(istruzioni) <= 2000),
  prezzo_cent   integer not null default 0 constraint off_prezzo check (prezzo_cent between 0 and 10000000),
  rate          jsonb not null default '[]'::jsonb,
  accesso_fino  date,
  aperta        boolean not null default false,
  archiviata    boolean not null default false,
  creata_da     uuid references auth.users (id) on delete set null,
  creata_il     timestamptz not null default now(),
  aggiornata_il timestamptz not null default now()
);
create index if not exists dextera_offerte_classe on public.dextera_offerte (classe_id);
create index if not exists dextera_offerte_prodotto on public.dextera_offerte (prodotto);
create index if not exists dextera_offerte_da on public.dextera_offerte (creata_da);

create table if not exists public.dextera_iscrizioni (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users (id) on delete cascade,
  offerta_id     uuid not null references public.dextera_offerte (id) on delete restrict,
  stato          text not null constraint iscr_stato check (stato in ('richiesta', 'attiva', 'sospesa', 'ritirata', 'conclusa', 'rifiutata')),
  prezzo_cent    integer not null default 0 check (prezzo_cent between 0 and 10000000),
  nota           text check (nota is null or char_length(nota) <= 500),
  nota_studente  text check (nota_studente is null or char_length(nota_studente) <= 300),
  richiesta_il   timestamptz not null default now(),
  attivata_il    timestamptz,
  attivata_da    uuid references auth.users (id) on delete set null,
  aggiornata_il  timestamptz not null default now(),
  entitlement_id bigint references public.entitlements (id) on delete set null
);
create unique index if not exists dextera_iscrizioni_aperta on public.dextera_iscrizioni (user_id, offerta_id)
  where stato in ('richiesta', 'attiva', 'sospesa');
create index if not exists dextera_iscrizioni_utente on public.dextera_iscrizioni (user_id);
create index if not exists dextera_iscrizioni_offerta on public.dextera_iscrizioni (offerta_id);
create index if not exists dextera_iscrizioni_da on public.dextera_iscrizioni (attivata_da);
create index if not exists dextera_iscrizioni_ent on public.dextera_iscrizioni (entitlement_id);

create table if not exists public.dextera_rate (
  id            uuid primary key default gen_random_uuid(),
  iscrizione_id uuid not null references public.dextera_iscrizioni (id) on delete cascade,
  n             smallint not null check (n between 1 and 24),
  importo_cent  integer not null check (importo_cent between 1 and 10000000),
  scadenza      date not null,
  pagata_il     date,
  metodo        text constraint rata_metodo check (metodo is null or metodo in ('bonifico', 'contanti', 'pos', 'carta', 'online', 'altro')),
  riferimento   text check (riferimento is null or char_length(riferimento) <= 100),
  registrata_da uuid references auth.users (id) on delete set null,
  registrata_il timestamptz,
  ricevuta      text,
  constraint rata_pagata check ((pagata_il is null) = (metodo is null))
);
create index if not exists dextera_rate_iscrizione on public.dextera_rate (iscrizione_id);
create index if not exists dextera_rate_scadenza on public.dextera_rate (scadenza) where pagata_il is null;
create index if not exists dextera_rate_da on public.dextera_rate (registrata_da);

create table if not exists public.dextera_ricevute (
  numero         text primary key check (numero ~ '^[0-9]{4}-[0-9]{4,6}$'),
  rata_id        uuid references public.dextera_rate (id) on delete set null,
  iscrizione_id  uuid references public.dextera_iscrizioni (id) on delete set null,
  user_id        uuid references auth.users (id) on delete set null,
  data           date not null,
  importo_cent   integer not null,
  metodo         text not null,
  riferimento    text,
  intestatario   text not null,
  codice_fiscale text,
  descrizione    text not null,
  emittente      jsonb not null default '{}'::jsonb,
  emessa_da      uuid references auth.users (id) on delete set null,
  emessa_il      timestamptz not null default now(),
  annullata_il   timestamptz,
  motivo         text check (motivo is null or char_length(motivo) <= 200)
);
create index if not exists dextera_ricevute_rata on public.dextera_ricevute (rata_id);
create index if not exists dextera_ricevute_iscrizione on public.dextera_ricevute (iscrizione_id);
create index if not exists dextera_ricevute_utente on public.dextera_ricevute (user_id);
create index if not exists dextera_ricevute_da on public.dextera_ricevute (emessa_da);

create table if not exists public.dextera_ricevute_contatore (
  anno   integer primary key,
  ultimo integer not null default 0
);

create table if not exists public.dextera_segreteria_conf (
  id            boolean primary key default true check (id),
  intestazione  text check (intestazione is null or char_length(intestazione) <= 120),
  indirizzo     text check (indirizzo is null or char_length(indirizzo) <= 200),
  codice        text check (codice is null or char_length(codice) <= 40),
  email         text check (email is null or char_length(email) <= 120),
  telefono      text check (telefono is null or char_length(telefono) <= 40),
  nota          text check (nota is null or char_length(nota) <= 300),
  aggiornata_da uuid references auth.users (id) on delete set null,
  aggiornata_il timestamptz not null default now()
);
create index if not exists dextera_segreteria_conf_da on public.dextera_segreteria_conf (aggiornata_da);

do $$ declare t text; begin
  foreach t in array array['dextera_offerte', 'dextera_iscrizioni', 'dextera_rate', 'dextera_ricevute', 'dextera_ricevute_contatore',
      'dextera_segreteria_conf'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('drop policy if exists nessun_accesso_diretto on public.%I', t);
    execute format('create policy nessun_accesso_diretto on public.%I for all to anon, authenticated using (false) with check (false)', t);
  end loop;
end $$;

-- ---------- 2. funzioni di servizio ----------
create or replace function private.euro(c integer) returns text
language sql immutable set search_path = '' as $$
  select '€ ' || replace(replace(replace(to_char(coalesce(c, 0) / 100.0, 'FM999,999,990.00'), ',', '#'), '.', ','), '#', '.')
$$;

-- piano delle rate: [{importo_cent, scadenza}] valido, ordinato per scadenza; la somma deve essere il totale
create or replace function private.rate_valide(r jsonb, tot integer) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare x jsonb; o jsonb := '[]'::jsonb; s bigint := 0; imp integer; sc date;
begin
  if r is null or jsonb_typeof(r) <> 'array' then r := '[]'::jsonb; end if;
  if jsonb_array_length(r) > 24 then raise exception 'al massimo 24 rate' using errcode = 'P0001', hint = 'dextera_rate_troppe'; end if;
  for x in select v from jsonb_array_elements(r) v loop
    begin imp := (x ->> 'importo_cent')::integer; sc := (x ->> 'scadenza')::date;
    exception when others then raise exception 'rata non valida' using errcode = 'P0001', hint = 'dextera_rata'; end;
    if imp is null or imp < 1 or imp > 10000000 or sc is null or sc < date '2020-01-01' or sc > date '2100-01-01' then
      raise exception 'rata non valida' using errcode = 'P0001', hint = 'dextera_rata';
    end if;
    s := s + imp;
    o := o || jsonb_build_object('importo_cent', imp, 'scadenza', sc);
  end loop;
  if s <> coalesce(tot, 0) then
    raise exception 'la somma delle rate non è il prezzo' using errcode = 'P0001', hint = 'dextera_rate_somma';
  end if;
  return coalesce((select jsonb_agg(v order by (v ->> 'scadenza')::date, (v ->> 'importo_cent')::integer) from jsonb_array_elements(o) v), '[]'::jsonb);
end $$;

-- nome da mettere sulla ricevuta: anagrafica, poi il nome dell'account, poi l'email
create or replace function private.intestatario(u uuid) returns text
language sql stable security definer set search_path = '' as $$
  select left(coalesce(nullif(btrim(concat_ws(' ', a.nome, a.cognome)), ''), private.nome_account(u), x.email, 'Studente'), 120)
  from auth.users x left join public.dextera_anagrafica a on a.user_id = x.id where x.id = u
$$;

create or replace function private.conf_json() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((select jsonb_build_object('intestazione', c.intestazione, 'indirizzo', c.indirizzo, 'codice', c.codice, 'email', c.email,
    'telefono', c.telefono, 'nota', c.nota) from public.dextera_segreteria_conf c where c.id), '{}'::jsonb)
$$;

create or replace function private.notifica_iscr(u uuid, p_titolo text, p_testo text, p_chiave text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.notifica(u, 'iscrizione', 'admin', p_titolo, p_testo, '{"tab":"set"}'::jsonb, left(p_chiave, 120));
exception when undefined_function or undefined_table then null;
end $$;

-- accesso ai contenuti e classe secondo lo stato dell'iscrizione (si chiama dopo ogni cambio)
create or replace function private.iscr_aggiorna(p_id uuid, p_da uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare i public.dextera_iscrizioni; o public.dextera_offerte; vuole boolean; e bigint;
begin
  select * into i from public.dextera_iscrizioni where id = p_id;
  if i.id is null then return; end if;
  select * into o from public.dextera_offerte where id = i.offerta_id;
  vuole := i.stato = 'attiva' and o.prodotto is not null and (o.accesso_fino is null or o.accesso_fino >= private.oggi())
    and (i.prezzo_cent = 0 or exists (select 1 from public.dextera_rate r where r.iscrizione_id = i.id and r.pagata_il is not null));
  if vuole and (i.entitlement_id is null or not exists (select 1 from public.entitlements x where x.id = i.entitlement_id)) then
    insert into public.entitlements (user_id, prodotto, dal, al, nota, dato_da)
      values (i.user_id, o.prodotto, private.oggi(), o.accesso_fino, left('Iscrizione: ' || o.nome || coalesce(' ' || o.anno, ''), 200), p_da)
      returning id into e;
    update public.dextera_iscrizioni set entitlement_id = e where id = i.id;
  elsif not vuole and i.entitlement_id is not null then
    delete from public.entitlements where id = i.entitlement_id;
    update public.dextera_iscrizioni set entitlement_id = null where id = i.id;
  end if;
  if o.classe_id is not null then
    if i.stato in ('attiva', 'sospesa') then
      insert into public.dextera_classe_studenti (classe_id, user_id, aggiunto_da) values (o.classe_id, i.user_id, p_da)
        on conflict do nothing;
    elsif i.stato = 'ritirata' then
      delete from public.dextera_classe_studenti where classe_id = o.classe_id and user_id = i.user_id;
    end if;
  end if;
end $$;

-- rate di un'iscrizione dal piano dell'offerta (solo se non ne ha)
create or replace function private.iscr_rate_da_offerta(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare i public.dextera_iscrizioni; o public.dextera_offerte; x jsonb; k integer := 0;
begin
  select * into i from public.dextera_iscrizioni where id = p_id;
  if exists (select 1 from public.dextera_rate where iscrizione_id = p_id) then return; end if;
  select * into o from public.dextera_offerte where id = i.offerta_id;
  for x in select v from jsonb_array_elements(o.rate) v order by (v ->> 'scadenza')::date loop
    k := k + 1;
    insert into public.dextera_rate (iscrizione_id, n, importo_cent, scadenza)
      values (p_id, k, (x ->> 'importo_cent')::integer, (x ->> 'scadenza')::date);
  end loop;
  update public.dextera_iscrizioni set prezzo_cent = o.prezzo_cent where id = p_id;
end $$;

create or replace function private.rate_json(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'n', r.n, 'importo_cent', r.importo_cent, 'scadenza', r.scadenza,
    'pagata_il', r.pagata_il, 'metodo', r.metodo, 'riferimento', r.riferimento, 'ricevuta', r.ricevuta,
    'scaduta', r.pagata_il is null and r.scadenza < private.oggi()) order by r.n), '[]'::jsonb)
  from public.dextera_rate r where r.iscrizione_id = p_id
$$;

create or replace function private.ricevuta_json(q public.dextera_ricevute) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('numero', q.numero, 'data', q.data, 'importo_cent', q.importo_cent, 'metodo', q.metodo,
    'riferimento', q.riferimento, 'intestatario', q.intestatario, 'codice_fiscale', q.codice_fiscale, 'descrizione', q.descrizione,
    'emittente', q.emittente, 'annullata_il', q.annullata_il, 'motivo', q.motivo)
$$;

revoke all on function private.euro(integer), private.rate_valide(jsonb, integer), private.intestatario(uuid), private.conf_json(),
  private.notifica_iscr(uuid, text, text, text), private.iscr_aggiorna(uuid, uuid), private.iscr_rate_da_offerta(uuid),
  private.rate_json(uuid), private.ricevuta_json(public.dextera_ricevute) from public, anon, authenticated;

-- ---------- 3. gestionale: offerte ----------
create or replace function private.offerta_json(o public.dextera_offerte) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', o.id, 'nome', o.nome, 'anno', o.anno, 'percorso', o.percorso, 'classe_id', o.classe_id,
    'classe', (select c.nome from public.dextera_classi c where c.id = o.classe_id), 'prodotto', o.prodotto,
    'prodotto_nome', (select p.nome from public.products p where p.id = o.prodotto), 'descrizione', o.descrizione,
    'istruzioni', o.istruzioni, 'prezzo_cent', o.prezzo_cent, 'rate', o.rate, 'accesso_fino', o.accesso_fino, 'aperta', o.aperta,
    'archiviata', o.archiviata, 'creata_il', o.creata_il,
    'richieste', (select count(*) from public.dextera_iscrizioni i where i.offerta_id = o.id and i.stato = 'richiesta'),
    'attive', (select count(*) from public.dextera_iscrizioni i where i.offerta_id = o.id and i.stato in ('attiva', 'sospesa')),
    'incassato_cent', (select coalesce(sum(r.importo_cent), 0) from public.dextera_rate r join public.dextera_iscrizioni i on i.id = r.iscrizione_id
                        where i.offerta_id = o.id and r.pagata_il is not null),
    'da_incassare_cent', (select coalesce(sum(r.importo_cent), 0) from public.dextera_rate r join public.dextera_iscrizioni i on i.id = r.iscrizione_id
                        where i.offerta_id = o.id and r.pagata_il is null and i.stato in ('attiva', 'sospesa')))
$$;
revoke all on function private.offerta_json(public.dextera_offerte) from public, anon, authenticated;

create or replace function interno.dextera_admin_offerte() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.solo_segreteria();
  return jsonb_build_object(
    'offerte', coalesce((select jsonb_agg(private.offerta_json(o) order by o.archiviata, o.creata_il desc) from public.dextera_offerte o), '[]'::jsonb),
    'richieste', (select count(*) from public.dextera_iscrizioni where stato = 'richiesta'),
    'insolute', (select count(*) from public.dextera_rate r join public.dextera_iscrizioni i on i.id = r.iscrizione_id
                  where r.pagata_il is null and r.scadenza < private.oggi() and i.stato in ('attiva', 'sospesa')),
    'conf', private.conf_json());
end $$;

-- salva un'offerta (nuova senza id). Prezzo in centesimi; rate = piano [{importo_cent, scadenza}] (vuoto solo con prezzo 0)
create or replace function interno.dextera_admin_offerta_salva(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_segreteria(); o public.dextera_offerte; pid uuid; prz integer; rt jsonb; cl uuid; pr text; af date; nuovo boolean;
begin
  if jsonb_typeof(coalesce(p, '{}'::jsonb)) <> 'object' then raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_offerta'; end if;
  begin
    pid := nullif(p ->> 'id', '')::uuid; prz := coalesce(nullif(p ->> 'prezzo_cent', '')::integer, 0);
    cl := nullif(p ->> 'classe_id', '')::uuid; af := nullif(p ->> 'accesso_fino', '')::date;
  exception when others then raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_offerta'; end;
  pr := nullif(p ->> 'prodotto', '');
  if nullif(btrim(coalesce(p ->> 'nome', '')), '') is null then raise exception 'manca il nome' using errcode = 'P0001', hint = 'dextera_offerta_nome'; end if;
  if prz < 0 or prz > 10000000 then raise exception 'prezzo non valido' using errcode = 'P0001', hint = 'dextera_prezzo'; end if;
  rt := private.rate_valide(p -> 'rate', prz);
  if prz > 0 and jsonb_array_length(rt) = 0 then raise exception 'servono le rate' using errcode = 'P0001', hint = 'dextera_rate_somma'; end if;
  if cl is not null and not exists (select 1 from public.dextera_classi where id = cl) then raise exception 'classe non trovata' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  if pr is not null and not exists (select 1 from public.products where id = pr) then raise exception 'prodotto non trovato' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  nuovo := pid is null;
  if nuovo then
    insert into public.dextera_offerte (nome, anno, percorso, classe_id, prodotto, descrizione, istruzioni, prezzo_cent, rate, accesso_fino, aperta, archiviata, creata_da)
      values (btrim(p ->> 'nome'), nullif(btrim(coalesce(p ->> 'anno', '')), ''), nullif(p ->> 'percorso', ''), cl, pr,
              nullif(btrim(coalesce(p ->> 'descrizione', '')), ''), nullif(btrim(coalesce(p ->> 'istruzioni', '')), ''), prz, rt, af,
              coalesce((p ->> 'aperta')::boolean, false), coalesce((p ->> 'archiviata')::boolean, false), u)
      returning * into o;
  else
    update public.dextera_offerte set nome = btrim(p ->> 'nome'), anno = nullif(btrim(coalesce(p ->> 'anno', '')), ''),
        percorso = nullif(p ->> 'percorso', ''), classe_id = cl, prodotto = pr, descrizione = nullif(btrim(coalesce(p ->> 'descrizione', '')), ''),
        istruzioni = nullif(btrim(coalesce(p ->> 'istruzioni', '')), ''), prezzo_cent = prz, rate = rt, accesso_fino = af,
        aperta = coalesce((p ->> 'aperta')::boolean, false), archiviata = coalesce((p ->> 'archiviata')::boolean, false), aggiornata_il = now()
      where id = pid returning * into o;
    if o.id is null then raise exception 'offerta non trovata' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  end if;
  perform private.registra('iscrizione', u, null, jsonb_build_object('cosa', case when nuovo then 'offerta creata' else 'offerta modificata' end,
    'nome', o.nome || coalesce(' ' || o.anno, '')));
  return private.offerta_json(o);
end $$;

-- ---------- 4. gestionale: iscrizioni ----------
create or replace function private.iscr_riga(i public.dextera_iscrizioni) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', i.id, 'user_id', i.user_id, 'stato', i.stato, 'prezzo_cent', i.prezzo_cent, 'nota', i.nota,
    'nota_studente', i.nota_studente, 'richiesta_il', i.richiesta_il, 'attivata_il', i.attivata_il,
    'offerta_id', i.offerta_id, 'offerta', o.nome, 'anno', o.anno,
    'persona', p.username, 'email', x.email, 'nome', a.nome, 'cognome', a.cognome, 'telefono', a.telefono,
    'pagato_cent', (select coalesce(sum(r.importo_cent), 0) from public.dextera_rate r where r.iscrizione_id = i.id and r.pagata_il is not null),
    'rate_n', (select count(*) from public.dextera_rate r where r.iscrizione_id = i.id),
    'scadute', (select count(*) from public.dextera_rate r where r.iscrizione_id = i.id and r.pagata_il is null and r.scadenza < private.oggi()),
    'prossima', (select min(r.scadenza) from public.dextera_rate r where r.iscrizione_id = i.id and r.pagata_il is null),
    'accesso', i.entitlement_id is not null)
  from public.dextera_offerte o, auth.users x left join public.profiles p on p.id = x.id left join public.dextera_anagrafica a on a.user_id = x.id
  where o.id = i.offerta_id and x.id = i.user_id
$$;
revoke all on function private.iscr_riga(public.dextera_iscrizioni) from public, anon, authenticated;

-- elenco: filtri offerta, stato (anche «insolute»), q (nome utente, email, nome e cognome), utente
create or replace function interno.dextera_admin_iscrizioni(p jsonb default '{}'::jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare off uuid; usr uuid; st text := nullif(p ->> 'stato', ''); q text := nullif(btrim(coalesce(p ->> 'q', '')), ''); l text;
begin
  perform private.solo_segreteria();
  begin off := nullif(p ->> 'offerta', '')::uuid; usr := nullif(p ->> 'utente', '')::uuid;
  exception when others then raise exception 'filtro non valido' using errcode = 'P0001', hint = 'dextera_filtro'; end;
  if char_length(coalesce(q, '')) > 100 then raise exception 'ricerca troppo lunga' using errcode = 'P0001', hint = 'dextera_filtro'; end if;
  l := '%' || replace(replace(replace(lower(coalesce(q, '')), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  return coalesce((select jsonb_agg(private.iscr_riga(i) order by (i.stato = 'richiesta') desc, i.richiesta_il desc)
    from (select i.* from public.dextera_iscrizioni i
      where (off is null or i.offerta_id = off) and (usr is null or i.user_id = usr)
        and (st is null or i.stato = st or (st = 'aperte' and i.stato in ('richiesta', 'attiva', 'sospesa'))
             or (st = 'insolute' and i.stato in ('attiva', 'sospesa') and exists (select 1 from public.dextera_rate r
                   where r.iscrizione_id = i.id and r.pagata_il is null and r.scadenza < private.oggi())))
        and (q is null or exists (select 1 from auth.users x left join public.profiles pp on pp.id = x.id
               left join public.dextera_anagrafica a on a.user_id = x.id where x.id = i.user_id and (
               lower(coalesce(x.email, '')) like l or lower(coalesce(pp.username, '')) like l
               or lower(concat_ws(' ', a.nome, a.cognome)) like l or lower(concat_ws(' ', a.cognome, a.nome)) like l)))
      order by i.richiesta_il desc limit 1000) i), '[]'::jsonb);
end $$;

create or replace function interno.dextera_admin_iscrizione(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare i public.dextera_iscrizioni;
begin
  perform private.solo_segreteria();
  select * into i from public.dextera_iscrizioni where id = p_id;
  if i.id is null then raise exception 'iscrizione non trovata' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  return private.iscr_riga(i) || jsonb_build_object('rate', private.rate_json(i.id),
    'ricevute', coalesce((select jsonb_agg(private.ricevuta_json(q) order by q.emessa_il) from public.dextera_ricevute q
                          where q.iscrizione_id = i.id), '[]'::jsonb),
    'attivata_da', case when i.attivata_da is null then null else private.chi(i.attivata_da) end,
    'intestatario', private.intestatario(i.user_id),
    'offerta_dati', (select private.offerta_json(o) from public.dextera_offerte o where o.id = i.offerta_id));
end $$;

-- iscrive una persona (attiva subito, rate dal piano dell'offerta)
create or replace function interno.dextera_admin_iscrivi(p_user uuid, p_offerta uuid, p_nota text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_segreteria(); o public.dextera_offerte; nid uuid;
begin
  if not exists (select 1 from auth.users where id = p_user) then raise exception 'utente non trovato' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  select * into o from public.dextera_offerte where id = p_offerta;
  if o.id is null then raise exception 'offerta non trovata' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  if exists (select 1 from public.dextera_iscrizioni where user_id = p_user and offerta_id = p_offerta and stato in ('richiesta', 'attiva', 'sospesa')) then
    raise exception 'già iscritto' using errcode = 'P0001', hint = 'dextera_iscritto';
  end if;
  insert into public.dextera_iscrizioni (user_id, offerta_id, stato, prezzo_cent, nota, attivata_il, attivata_da)
    values (p_user, p_offerta, 'attiva', o.prezzo_cent, nullif(left(btrim(coalesce(p_nota, '')), 500), ''), now(), u) returning id into nid;
  perform private.iscr_rate_da_offerta(nid);
  perform private.iscr_aggiorna(nid, u);
  perform private.registra('iscrizione', u, p_user, jsonb_build_object('cosa', 'iscritto', 'nome', o.nome || coalesce(' ' || o.anno, '')));
  perform private.notifica_iscr(p_user, 'Sei iscritto: ' || left(o.nome || coalesce(' ' || o.anno, ''), 100),
    'Rate e istruzioni per pagare in ⚙️ Impostazioni → Iscrizioni e pagamenti.', 'iscr:' || nid || ':attiva');
  return jsonb_build_object('id', nid);
end $$;

-- cambio di stato: conferma (richiesta → attiva), rifiuta, sospendi, ritira, concludi, riattiva
create or replace function interno.dextera_admin_iscrizione_stato(p_id uuid, p_stato text, p_nota text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_segreteria(); i public.dextera_iscrizioni; o public.dextera_offerte; ok boolean; nm text;
begin
  select * into i from public.dextera_iscrizioni where id = p_id for update;
  if i.id is null then raise exception 'iscrizione non trovata' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  ok := (i.stato = 'richiesta' and p_stato in ('attiva', 'rifiutata'))
     or (i.stato = 'attiva' and p_stato in ('sospesa', 'ritirata', 'conclusa'))
     or (i.stato = 'sospesa' and p_stato in ('attiva', 'ritirata'))
     or (i.stato = 'conclusa' and p_stato = 'attiva');
  if not ok then raise exception 'cambio di stato non ammesso' using errcode = 'P0001', hint = 'dextera_stato'; end if;
  if p_stato = 'attiva' and i.stato in ('sospesa', 'conclusa') and exists (select 1 from public.dextera_iscrizioni
       where user_id = i.user_id and offerta_id = i.offerta_id and id <> i.id and stato in ('richiesta', 'attiva', 'sospesa')) then
    raise exception 'già iscritto' using errcode = 'P0001', hint = 'dextera_iscritto';
  end if;
  select * into o from public.dextera_offerte where id = i.offerta_id;
  nm := left(o.nome || coalesce(' ' || o.anno, ''), 100);
  update public.dextera_iscrizioni set stato = p_stato, aggiornata_il = now(),
      nota = coalesce(nullif(left(btrim(coalesce(p_nota, '')), 500), ''), nota),
      attivata_il = case when i.stato = 'richiesta' and p_stato = 'attiva' then now() else attivata_il end,
      attivata_da = case when i.stato = 'richiesta' and p_stato = 'attiva' then u else attivata_da end
    where id = p_id;
  if i.stato = 'richiesta' and p_stato = 'attiva' then perform private.iscr_rate_da_offerta(p_id); end if;
  perform private.iscr_aggiorna(p_id, u);
  perform private.registra('iscrizione', u, i.user_id, jsonb_build_object('cosa', i.stato || ' → ' || p_stato, 'nome', nm,
    'nota', nullif(left(btrim(coalesce(p_nota, '')), 200), '')));
  if p_stato = 'attiva' and i.stato = 'richiesta' then
    perform private.notifica_iscr(i.user_id, 'Iscrizione confermata: ' || nm, 'Rate e istruzioni per pagare in ⚙️ Impostazioni → Iscrizioni e pagamenti.', 'iscr:' || p_id || ':attiva');
  elsif p_stato = 'rifiutata' then
    perform private.notifica_iscr(i.user_id, 'Richiesta di iscrizione non accettata: ' || nm,
      coalesce(nullif(left(btrim(coalesce(p_nota, '')), 300), ''), 'Per sapere perché scrivi alla segreteria.'), 'iscr:' || p_id || ':rifiutata');
  elsif p_stato = 'sospesa' then
    perform private.notifica_iscr(i.user_id, 'Iscrizione sospesa: ' || nm,
      coalesce(nullif(left(btrim(coalesce(p_nota, '')), 300), ''), 'Per sapere perché scrivi alla segreteria.'), 'iscr:' || p_id || ':sospesa:' || extract(epoch from now())::bigint);
  elsif p_stato = 'attiva' then
    perform private.notifica_iscr(i.user_id, 'Iscrizione di nuovo attiva: ' || nm, 'La trovi in ⚙️ Impostazioni → Iscrizioni e pagamenti.', 'iscr:' || p_id || ':riattiva:' || extract(epoch from now())::bigint);
  elsif p_stato = 'ritirata' then
    perform private.notifica_iscr(i.user_id, 'Iscrizione chiusa: ' || nm, coalesce(nullif(left(btrim(coalesce(p_nota, '')), 300), ''), 'Per domande scrivi alla segreteria.'), 'iscr:' || p_id || ':ritirata');
  end if;
  return interno.dextera_admin_iscrizione(p_id);
end $$;

-- rate non pagate: le sostituisce con p_rate [{importo_cent, scadenza}] (quelle pagate restano); il prezzo diventa la somma di tutte
create or replace function interno.dextera_admin_rate_salva(p_id uuid, p_rate jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_segreteria(); i public.dextera_iscrizioni; pag bigint; nuove jsonb; x jsonb; k integer; tot bigint;
begin
  select * into i from public.dextera_iscrizioni where id = p_id for update;
  if i.id is null then raise exception 'iscrizione non trovata' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  if i.stato not in ('attiva', 'sospesa', 'conclusa') then raise exception 'iscrizione non attiva' using errcode = 'P0001', hint = 'dextera_stato'; end if;
  begin
    select coalesce(sum((v ->> 'importo_cent')::integer), 0) into tot from jsonb_array_elements(case when jsonb_typeof(p_rate) = 'array' then p_rate else '[]'::jsonb end) v;
  exception when others then raise exception 'rata non valida' using errcode = 'P0001', hint = 'dextera_rata';
  end;
  nuove := private.rate_valide(p_rate, tot::integer);
  if (select count(*) from public.dextera_rate where iscrizione_id = p_id and pagata_il is not null) + jsonb_array_length(nuove) > 24 then
    raise exception 'al massimo 24 rate' using errcode = 'P0001', hint = 'dextera_rate_troppe';
  end if;
  delete from public.dextera_rate where iscrizione_id = p_id and pagata_il is null;
  -- numeri: le pagate tengono il loro, le nuove dopo l'ultimo
  select coalesce(max(n), 0) into k from public.dextera_rate where iscrizione_id = p_id;
  for x in select v from jsonb_array_elements(nuove) v loop
    k := k + 1;
    insert into public.dextera_rate (iscrizione_id, n, importo_cent, scadenza) values (p_id, k, (x ->> 'importo_cent')::integer, (x ->> 'scadenza')::date);
  end loop;
  select coalesce(sum(importo_cent), 0) into pag from public.dextera_rate where iscrizione_id = p_id;
  update public.dextera_iscrizioni set prezzo_cent = pag, aggiornata_il = now() where id = p_id;
  perform private.registra('iscrizione', u, i.user_id, jsonb_build_object('cosa', 'rate cambiate', 'totale', private.euro(pag::integer)));
  return interno.dextera_admin_iscrizione(p_id);
end $$;

-- registra il pagamento di una rata e fa la ricevuta
create or replace function interno.dextera_admin_rata_paga(p_rata uuid, p_data date, p_metodo text, p_riferimento text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_segreteria(); r public.dextera_rate; i public.dextera_iscrizioni; o public.dextera_offerte; a integer; num integer; nr text; tot integer;
begin
  select * into r from public.dextera_rate where id = p_rata for update;
  if r.id is null then raise exception 'rata non trovata' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  if r.pagata_il is not null then raise exception 'rata già pagata' using errcode = 'P0001', hint = 'dextera_pagata'; end if;
  if p_metodo is null or p_metodo not in ('bonifico', 'contanti', 'pos', 'carta', 'altro') then
    raise exception 'metodo non valido' using errcode = 'P0001', hint = 'dextera_metodo';
  end if;
  if p_data is null or p_data > private.oggi() or p_data < date '2020-01-01' then
    raise exception 'data non valida' using errcode = 'P0001', hint = 'dextera_data';
  end if;
  select * into i from public.dextera_iscrizioni where id = r.iscrizione_id;
  if i.stato not in ('attiva', 'sospesa', 'conclusa') then raise exception 'iscrizione non attiva' using errcode = 'P0001', hint = 'dextera_stato'; end if;
  select * into o from public.dextera_offerte where id = i.offerta_id;
  select count(*) into tot from public.dextera_rate where iscrizione_id = i.id;
  a := extract(year from p_data)::integer;
  insert into public.dextera_ricevute_contatore (anno, ultimo) values (a, 1)
    on conflict (anno) do update set ultimo = public.dextera_ricevute_contatore.ultimo + 1 where public.dextera_ricevute_contatore.anno = a
    returning ultimo into num;
  nr := a || '-' || lpad(num::text, 4, '0');
  update public.dextera_rate set pagata_il = p_data, metodo = p_metodo, riferimento = nullif(left(btrim(coalesce(p_riferimento, '')), 100), ''),
      registrata_da = u, registrata_il = now(), ricevuta = nr
    where id = p_rata;
  insert into public.dextera_ricevute (numero, rata_id, iscrizione_id, user_id, data, importo_cent, metodo, riferimento, intestatario, codice_fiscale, descrizione, emittente, emessa_da)
    values (nr, p_rata, i.id, i.user_id, p_data, r.importo_cent, p_metodo, nullif(left(btrim(coalesce(p_riferimento, '')), 100), ''),
      private.intestatario(i.user_id), (select a2.codice_fiscale from public.dextera_anagrafica a2 where a2.user_id = i.user_id),
      left('Iscrizione «' || o.nome || coalesce(' ' || o.anno, '') || '»' || case when tot > 1 then ' – rata ' || r.n || ' di ' || tot else '' end, 300),
      private.conf_json(), u);
  perform private.iscr_aggiorna(i.id, u);
  perform private.registra('iscrizione', u, i.user_id, jsonb_build_object('cosa', 'pagamento registrato', 'nome', o.nome || coalesce(' ' || o.anno, ''),
    'importo', private.euro(r.importo_cent), 'ricevuta', nr));
  perform private.notifica_iscr(i.user_id, 'Pagamento registrato: ' || private.euro(r.importo_cent),
    'Per «' || left(o.nome || coalesce(' ' || o.anno, ''), 100) || '». Ricevuta n. ' || nr || ' in ⚙️ Impostazioni → Iscrizioni e pagamenti.', 'pag:' || nr);
  return interno.dextera_admin_iscrizione(i.id);
end $$;

-- annulla il pagamento di una rata (la ricevuta resta, segnata come annullata)
create or replace function interno.dextera_admin_rata_annulla(p_rata uuid, p_motivo text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_segreteria(); r public.dextera_rate; i public.dextera_iscrizioni;
begin
  select * into r from public.dextera_rate where id = p_rata for update;
  if r.id is null then raise exception 'rata non trovata' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  if r.pagata_il is null then raise exception 'rata non pagata' using errcode = 'P0001', hint = 'dextera_non_pagata'; end if;
  if nullif(btrim(coalesce(p_motivo, '')), '') is null then raise exception 'serve il motivo' using errcode = 'P0001', hint = 'dextera_motivo'; end if;
  select * into i from public.dextera_iscrizioni where id = r.iscrizione_id;
  update public.dextera_ricevute set annullata_il = now(), motivo = left(btrim(p_motivo), 200) where numero = r.ricevuta and annullata_il is null;
  update public.dextera_rate set pagata_il = null, metodo = null, riferimento = null, registrata_da = null, registrata_il = null, ricevuta = null
    where id = p_rata;
  perform private.iscr_aggiorna(i.id, u);
  perform private.registra('iscrizione', u, i.user_id, jsonb_build_object('cosa', 'pagamento annullato', 'importo', private.euro(r.importo_cent),
    'ricevuta', r.ricevuta, 'nota', left(btrim(p_motivo), 200)));
  perform private.notifica_iscr(i.user_id, 'Pagamento annullato: ' || private.euro(r.importo_cent),
    'La ricevuta n. ' || r.ricevuta || ' è annullata. Per domande scrivi alla segreteria.', 'pagx:' || r.ricevuta);
  return interno.dextera_admin_iscrizione(i.id);
end $$;

-- rate scadute e non pagate (iscrizioni attive o sospese), con i contatti
create or replace function interno.dextera_admin_insoluti() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare o date;
begin
  perform private.solo_segreteria();
  o := private.oggi();
  return coalesce((select jsonb_agg(jsonb_build_object('rata', r.id, 'iscrizione', i.id, 'user_id', i.user_id, 'n', r.n, 'importo_cent', r.importo_cent,
      'scadenza', r.scadenza, 'giorni', o - r.scadenza, 'stato', i.stato, 'offerta', f.nome, 'anno', f.anno,
      'persona', p.username, 'email', x.email, 'nome', a.nome, 'cognome', a.cognome, 'telefono', a.telefono) order by r.scadenza, x.email)
    from public.dextera_rate r join public.dextera_iscrizioni i on i.id = r.iscrizione_id join public.dextera_offerte f on f.id = i.offerta_id
      join auth.users x on x.id = i.user_id left join public.profiles p on p.id = x.id left join public.dextera_anagrafica a on a.user_id = x.id
    where r.pagata_il is null and r.scadenza < o and i.stato in ('attiva', 'sospesa')), '[]'::jsonb);
end $$;

-- intestazione delle ricevute
create or replace function interno.dextera_admin_segreteria_conf_salva(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_segreteria();
begin
  if jsonb_typeof(coalesce(p, '{}'::jsonb)) <> 'object' then raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_offerta'; end if;
  insert into public.dextera_segreteria_conf (id, intestazione, indirizzo, codice, email, telefono, nota, aggiornata_da, aggiornata_il)
    values (true, nullif(btrim(coalesce(p ->> 'intestazione', '')), ''), nullif(btrim(coalesce(p ->> 'indirizzo', '')), ''),
      nullif(btrim(coalesce(p ->> 'codice', '')), ''), nullif(btrim(coalesce(p ->> 'email', '')), ''), nullif(btrim(coalesce(p ->> 'telefono', '')), ''),
      nullif(btrim(coalesce(p ->> 'nota', '')), ''), u, now())
    on conflict (id) do update set intestazione = excluded.intestazione, indirizzo = excluded.indirizzo, codice = excluded.codice,
      email = excluded.email, telefono = excluded.telefono, nota = excluded.nota, aggiornata_da = u, aggiornata_il = now()
      where public.dextera_segreteria_conf.id;
  perform private.registra('iscrizione', u, null, jsonb_build_object('cosa', 'intestazione delle ricevute'));
  return private.conf_json();
end $$;

-- ---------- 5. studente ----------
create or replace function interno.dextera_mie_iscrizioni() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid());
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  return jsonb_build_object(
    'iscrizioni', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'stato', i.stato, 'prezzo_cent', i.prezzo_cent,
        'richiesta_il', i.richiesta_il, 'attivata_il', i.attivata_il, 'nota_studente', i.nota_studente,
        'offerta', jsonb_build_object('id', o.id, 'nome', o.nome, 'anno', o.anno, 'descrizione', o.descrizione, 'istruzioni', o.istruzioni,
                                      'accesso_fino', o.accesso_fino, 'classe', (select c.nome from public.dextera_classi c where c.id = o.classe_id)),
        'rate', private.rate_json(i.id),
        'ricevute', coalesce((select jsonb_agg(private.ricevuta_json(q) order by q.emessa_il) from public.dextera_ricevute q
                              where q.iscrizione_id = i.id), '[]'::jsonb))
      order by (i.stato in ('richiesta', 'attiva', 'sospesa')) desc, i.richiesta_il desc)
      from public.dextera_iscrizioni i join public.dextera_offerte o on o.id = i.offerta_id where i.user_id = u and i.stato <> 'rifiutata'), '[]'::jsonb),
    'offerte', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'nome', o.nome, 'anno', o.anno, 'descrizione', o.descrizione,
        'prezzo_cent', o.prezzo_cent, 'rate', o.rate, 'classe', (select c.nome from public.dextera_classi c where c.id = o.classe_id))
      order by o.nome, o.anno)
      from public.dextera_offerte o where o.aperta and not o.archiviata
        and not exists (select 1 from public.dextera_iscrizioni i where i.user_id = u and i.offerta_id = o.id and i.stato in ('richiesta', 'attiva', 'sospesa'))), '[]'::jsonb));
end $$;

create or replace function interno.dextera_iscrizione_richiedi(p_offerta uuid, p_nota text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); o public.dextera_offerte; nid uuid;
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  select * into o from public.dextera_offerte where id = p_offerta;
  if o.id is null or not o.aperta or o.archiviata then raise exception 'offerta non disponibile' using errcode = 'P0001', hint = 'dextera_offerta_chiusa'; end if;
  if exists (select 1 from public.dextera_iscrizioni where user_id = u and offerta_id = p_offerta and stato in ('richiesta', 'attiva', 'sospesa')) then
    raise exception 'già iscritto' using errcode = 'P0001', hint = 'dextera_iscritto';
  end if;
  if (select count(*) from public.dextera_iscrizioni where user_id = u and stato = 'richiesta') >= 5 then
    raise exception 'troppe richieste in attesa' using errcode = 'P0001', hint = 'dextera_troppe_richieste';
  end if;
  insert into public.dextera_iscrizioni (user_id, offerta_id, stato, prezzo_cent, nota_studente)
    values (u, p_offerta, 'richiesta', o.prezzo_cent, nullif(left(btrim(coalesce(p_nota, '')), 300), '')) returning id into nid;
  perform private.registra('iscrizione', u, u, jsonb_build_object('cosa', 'richiesta dall''app', 'nome', o.nome || coalesce(' ' || o.anno, '')));
  return jsonb_build_object('id', nid);
end $$;

create or replace function interno.dextera_iscrizione_annulla(p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); i public.dextera_iscrizioni;
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  select * into i from public.dextera_iscrizioni where id = p_id and user_id = u;
  if i.id is null or i.stato <> 'richiesta' then raise exception 'richiesta non trovata' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  update public.dextera_iscrizioni set stato = 'ritirata', aggiornata_il = now() where id = p_id;
  perform private.registra('iscrizione', u, u, jsonb_build_object('cosa', 'richiesta annullata dalla persona'));
  return jsonb_build_object('ok', true);
end $$;

-- ---------- 6. promemoria delle rate ----------
create or replace function private.promemoria_rate() returns integer
language plpgsql security definer set search_path = '' as $$
declare o date := private.oggi(); r record; n integer := 0;
begin
  for r in select x.id, x.importo_cent, x.scadenza, i.user_id, f.nome, f.anno from public.dextera_rate x
      join public.dextera_iscrizioni i on i.id = x.iscrizione_id join public.dextera_offerte f on f.id = i.offerta_id
      where x.pagata_il is null and i.stato = 'attiva' and x.scadenza between o - 30 and o + 3 loop
    if r.scadenza >= o then
      perform private.notifica_iscr(r.user_id, 'Rata in scadenza il ' || to_char(r.scadenza, 'DD/MM/YYYY') || ': ' || private.euro(r.importo_cent),
        'Per «' || left(r.nome || coalesce(' ' || r.anno, ''), 100) || '». Come pagare: ⚙️ Impostazioni → Iscrizioni e pagamenti.', 'rata:' || r.id || ':p');
    else
      perform private.notifica_iscr(r.user_id, 'Rata scaduta il ' || to_char(r.scadenza, 'DD/MM/YYYY') || ': ' || private.euro(r.importo_cent),
        'Per «' || left(r.nome || coalesce(' ' || r.anno, ''), 100) || '». Se hai già pagato, la segreteria la segnerà a breve.', 'rata:' || r.id || ':s');
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function private.promemoria_rate() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('dextera-promemoria-rate', '45 6 * * *', 'select private.promemoria_rate()');
  else
    raise notice 'pg_cron non disponibile: i promemoria delle rate si mandano a mano con select private.promemoria_rate();';
  end if;
end $$;

-- ---------- 7. permessi e funzioni ponte ----------
do $$ declare f record; begin
  for f in select * from (values
      ('dextera_admin_offerte', '', 'stable', 'select interno.dextera_admin_offerte()'),
      ('dextera_admin_offerta_salva', 'p jsonb', 'volatile', 'select interno.dextera_admin_offerta_salva($1)'),
      ('dextera_admin_iscrizioni', 'p jsonb default ''{}''::jsonb', 'stable', 'select interno.dextera_admin_iscrizioni($1)'),
      ('dextera_admin_iscrizione', 'p_id uuid', 'stable', 'select interno.dextera_admin_iscrizione($1)'),
      ('dextera_admin_iscrivi', 'p_user uuid, p_offerta uuid, p_nota text default null', 'volatile', 'select interno.dextera_admin_iscrivi($1, $2, $3)'),
      ('dextera_admin_iscrizione_stato', 'p_id uuid, p_stato text, p_nota text default null', 'volatile', 'select interno.dextera_admin_iscrizione_stato($1, $2, $3)'),
      ('dextera_admin_rate_salva', 'p_id uuid, p_rate jsonb', 'volatile', 'select interno.dextera_admin_rate_salva($1, $2)'),
      ('dextera_admin_rata_paga', 'p_rata uuid, p_data date, p_metodo text, p_riferimento text default null', 'volatile', 'select interno.dextera_admin_rata_paga($1, $2, $3, $4)'),
      ('dextera_admin_rata_annulla', 'p_rata uuid, p_motivo text', 'volatile', 'select interno.dextera_admin_rata_annulla($1, $2)'),
      ('dextera_admin_insoluti', '', 'stable', 'select interno.dextera_admin_insoluti()'),
      ('dextera_admin_segreteria_conf_salva', 'p jsonb', 'volatile', 'select interno.dextera_admin_segreteria_conf_salva($1)'),
      ('dextera_mie_iscrizioni', '', 'stable', 'select interno.dextera_mie_iscrizioni()'),
      ('dextera_iscrizione_richiedi', 'p_offerta uuid, p_nota text default null', 'volatile', 'select interno.dextera_iscrizione_richiedi($1, $2)'),
      ('dextera_iscrizione_annulla', 'p_id uuid', 'volatile', 'select interno.dextera_iscrizione_annulla($1)')
    ) v(nome, args, vol, corpo) loop
    -- tipi degli argomenti senza nomi né predefiniti (per revoke e grant)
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
