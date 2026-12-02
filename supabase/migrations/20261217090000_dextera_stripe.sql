-- Pagamento online con Stripe (iscrizioni e pagamenti, rilascio successivo; 02/12/2026, scelta dell'autore: prima in modalità di prova).
--
-- Stesse tabelle del file delle iscrizioni (20261215090000_dextera_iscrizioni.sql): una rata pagata online è una rata pagata con
-- metodo «online», con la sua ricevuta, lo sblocco dei contenuti, la classe, la notifica e la riga nel registro, come un pagamento
-- registrato dalla segreteria.
--
-- Come funziona: lo studente tocca «Paga online» su una rata; l'app chiama la Edge Function dextera-stripe-checkout, che con il token
-- dello studente legge la rata (dextera_rata_online: deve essere sua, da pagare, con l'iscrizione attiva o sospesa), crea la sessione di
-- Stripe Checkout con la chiave segreta (solo nei segreti delle Edge Functions) e la registra (dextera_stripe_sessione, solo
-- service_role). Lo studente paga sulla pagina di Stripe e torna all'app. Stripe avvisa la Edge Function dextera-stripe-webhook (firma
-- verificata), che chiama dextera_stripe_evento (solo service_role): pagato → rata pagata e ricevuta; sessione scaduta → «scaduto»;
-- rimborso completo → pagamento della rata annullato (ricevuta annullata). Se la rata era già pagata (per esempio con un bonifico) il
-- pagamento online resta «doppio» e la segreteria lo rimborsa da Stripe; con importo o valuta diversi «da controllare».
--
-- Interruttore: dextera_segreteria_conf.online = spento (predefinito) | prova | vero. La segreteria accende e spegne la prova;
-- «vero» lo sceglie solo un amministratore. La Edge Function rifiuta il pagamento se la modalità non è quella della chiave di Stripe
-- (sk_test_… = prova, sk_live_… = vero), così con la prova accesa non si incassa mai per davvero e viceversa.
--
-- Tabelle con RLS e nessun permesso diretto; funzioni in `interno` con la funzione ponte in public (regola della blindatura): quelle
-- della Edge Function solo per service_role. Si applica DOPO aver pubblicato l'app (v0.126.0). Si può rieseguire.

begin;

-- ---------- 1. tabelle ----------
alter table public.dextera_segreteria_conf add column if not exists online text not null default 'spento';
do $$ begin
  alter table public.dextera_segreteria_conf add constraint conf_online check (online in ('spento', 'prova', 'vero'));
exception when duplicate_object then null;
end $$;

create table if not exists public.dextera_pagamenti_online (
  id             text primary key check (id ~ '^cs_(test|live)_[A-Za-z0-9]{10,200}$'),
  rata_id        uuid references public.dextera_rate (id) on delete set null,
  iscrizione_id  uuid references public.dextera_iscrizioni (id) on delete set null,
  user_id        uuid references auth.users (id) on delete set null,
  importo_cent   integer not null check (importo_cent between 1 and 10000000),
  live           boolean not null,
  stato          text not null default 'aperto' check (stato in ('aperto', 'pagato', 'scaduto', 'doppio', 'da_controllare', 'rimborsato')),
  url            text check (url is null or (url ~ '^https://checkout\.stripe\.com/' and char_length(url) <= 1000)),
  scade_il       timestamptz not null,
  payment_intent text check (payment_intent is null or payment_intent ~ '^pi_[A-Za-z0-9]{10,200}$'),
  ricevuta       text,
  nota           text check (nota is null or char_length(nota) <= 300),
  creato_il      timestamptz not null default now(),
  pagato_il      timestamptz,
  aggiornato_il  timestamptz not null default now()
);
create index if not exists dextera_pagonline_rata on public.dextera_pagamenti_online (rata_id);
create index if not exists dextera_pagonline_iscrizione on public.dextera_pagamenti_online (iscrizione_id);
create index if not exists dextera_pagonline_utente on public.dextera_pagamenti_online (user_id, creato_il);
create index if not exists dextera_pagonline_pi on public.dextera_pagamenti_online (payment_intent);

alter table public.dextera_pagamenti_online enable row level security;
revoke all on public.dextera_pagamenti_online from public, anon, authenticated;
drop policy if exists nessun_accesso_diretto on public.dextera_pagamenti_online;
create policy nessun_accesso_diretto on public.dextera_pagamenti_online for all to anon, authenticated using (false) with check (false);

-- ---------- 2. pagamento e annullamento di una rata (in comune tra segreteria e Stripe) ----------
create or replace function private.online_modo() returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((select c.online from public.dextera_segreteria_conf c where c.id), 'spento')
$$;

-- segna pagata una rata e fa la ricevuta; restituisce il numero della ricevuta. p_da = chi registra (null = Stripe)
create or replace function private.rata_registra(p_rata uuid, p_data date, p_metodo text, p_riferimento text, p_da uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare r public.dextera_rate; i public.dextera_iscrizioni; o public.dextera_offerte; a integer; num integer; nr text; tot integer; rif text;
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
  insert into public.dextera_ricevute_contatore (anno, ultimo) values (a, 1)
    on conflict (anno) do update set ultimo = public.dextera_ricevute_contatore.ultimo + 1 where public.dextera_ricevute_contatore.anno = a
    returning ultimo into num;
  nr := a || '-' || lpad(num::text, 4, '0');
  update public.dextera_rate set pagata_il = p_data, metodo = p_metodo, riferimento = rif, registrata_da = p_da, registrata_il = now(), ricevuta = nr
    where id = p_rata;
  insert into public.dextera_ricevute (numero, rata_id, iscrizione_id, user_id, data, importo_cent, metodo, riferimento, intestatario, codice_fiscale, descrizione, emittente, emessa_da)
    values (nr, p_rata, i.id, i.user_id, p_data, r.importo_cent, p_metodo, rif,
      private.intestatario(i.user_id), (select a2.codice_fiscale from public.dextera_anagrafica a2 where a2.user_id = i.user_id),
      left('Iscrizione «' || o.nome || coalesce(' ' || o.anno, '') || '»' || case when tot > 1 then ' – rata ' || r.n || ' di ' || tot else '' end, 300),
      private.conf_json(), p_da);
  perform private.iscr_aggiorna(i.id, p_da);
  perform private.registra('iscrizione', p_da, i.user_id, jsonb_build_object('cosa', case when p_metodo = 'online' then 'pagamento online (Stripe)' else 'pagamento registrato' end,
    'nome', o.nome || coalesce(' ' || o.anno, ''), 'importo', private.euro(r.importo_cent), 'ricevuta', nr));
  perform private.notifica_iscr(i.user_id, case when p_metodo = 'online' then 'Pagamento ricevuto: ' else 'Pagamento registrato: ' end || private.euro(r.importo_cent),
    'Per «' || left(o.nome || coalesce(' ' || o.anno, ''), 100) || '». Ricevuta n. ' || nr || ' in ⚙️ Impostazioni → Iscrizioni e pagamenti.', 'pag:' || nr);
  return nr;
end $$;

create or replace function private.rata_annulla(p_rata uuid, p_motivo text, p_da uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.dextera_rate; i public.dextera_iscrizioni;
begin
  select * into r from public.dextera_rate where id = p_rata for update;
  if r.id is null then raise exception 'rata non trovata' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  if r.pagata_il is null then raise exception 'rata non pagata' using errcode = 'P0001', hint = 'dextera_non_pagata'; end if;
  if nullif(btrim(coalesce(p_motivo, '')), '') is null then raise exception 'serve il motivo' using errcode = 'P0001', hint = 'dextera_motivo'; end if;
  select * into i from public.dextera_iscrizioni where id = r.iscrizione_id;
  update public.dextera_ricevute set annullata_il = now(), motivo = left(btrim(p_motivo), 200) where numero = r.ricevuta and annullata_il is null;
  update public.dextera_rate set pagata_il = null, metodo = null, riferimento = null, registrata_da = null, registrata_il = null, ricevuta = null
    where id = p_rata;
  perform private.iscr_aggiorna(i.id, p_da);
  perform private.registra('iscrizione', p_da, i.user_id, jsonb_build_object('cosa', 'pagamento annullato', 'importo', private.euro(r.importo_cent),
    'ricevuta', r.ricevuta, 'nota', left(btrim(p_motivo), 200)));
  perform private.notifica_iscr(i.user_id, 'Pagamento annullato: ' || private.euro(r.importo_cent),
    'La ricevuta n. ' || r.ricevuta || ' è annullata. Per domande scrivi alla segreteria.', 'pagx:' || r.ricevuta);
end $$;

revoke all on function private.online_modo(), private.rata_registra(uuid, date, text, text, uuid), private.rata_annulla(uuid, text, uuid)
  from public, anon, authenticated;

-- le funzioni della segreteria ora usano quelle in comune (stessi argomenti e stesso risultato di prima)
create or replace function interno.dextera_admin_rata_paga(p_rata uuid, p_data date, p_metodo text, p_riferimento text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_segreteria();
begin
  if p_metodo is null or p_metodo not in ('bonifico', 'contanti', 'pos', 'carta', 'altro') then
    raise exception 'metodo non valido' using errcode = 'P0001', hint = 'dextera_metodo';
  end if;
  if p_data is null or p_data > private.oggi() or p_data < date '2020-01-01' then
    raise exception 'data non valida' using errcode = 'P0001', hint = 'dextera_data';
  end if;
  perform private.rata_registra(p_rata, p_data, p_metodo, p_riferimento, u);
  return interno.dextera_admin_iscrizione((select r.iscrizione_id from public.dextera_rate r where r.id = p_rata));
end $$;

create or replace function interno.dextera_admin_rata_annulla(p_rata uuid, p_motivo text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_segreteria();
begin
  perform private.rata_annulla(p_rata, p_motivo, u);
  return interno.dextera_admin_iscrizione((select r.iscrizione_id from public.dextera_rate r where r.id = p_rata));
end $$;

-- ---------- 3. studente ----------
-- modalità del pagamento online (per mostrare «Paga online» e l'avviso della prova)
create or replace function interno.dextera_pagamenti_modo() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  return jsonb_build_object('modo', private.online_modo());
end $$;

-- la rata da pagare (la chiama la Edge Function con il token dello studente)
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

-- ---------- 4. Edge Function (solo service_role) ----------
create or replace function interno.dextera_stripe_sessione(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r public.dextera_rate; i public.dextera_iscrizioni;
begin
  select * into r from public.dextera_rate where id = (p ->> 'rata')::uuid;
  select * into i from public.dextera_iscrizioni where id = r.iscrizione_id;
  if r.id is null or i.user_id is distinct from (p ->> 'user_id')::uuid then raise exception 'rata non trovata' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  if (p ->> 'importo_cent')::integer is distinct from r.importo_cent then raise exception 'importo diverso' using errcode = 'P0001', hint = 'dextera_importo'; end if;
  insert into public.dextera_pagamenti_online (id, rata_id, iscrizione_id, user_id, importo_cent, live, url, scade_il)
    values (p ->> 'id', r.id, i.id, i.user_id, r.importo_cent, (p ->> 'live')::boolean, p ->> 'url', to_timestamp((p ->> 'scade')::bigint))
    on conflict (id) do nothing;
  return jsonb_build_object('ok', true);
end $$;

-- evento di Stripe già verificato dalla Edge Function. p: {tipo: pagato | scaduto | rimborsato, sessione, payment_intent, importo_cent,
-- valuta, live, rata, user_id}. Si può ricevere più volte: il risultato non cambia.
create or replace function interno.dextera_stripe_evento(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t text := p ->> 'tipo'; g public.dextera_pagamenti_online; r public.dextera_rate; nr text; pi text := nullif(p ->> 'payment_intent', '');
begin
  if t = 'rimborsato' then
    select * into g from public.dextera_pagamenti_online where payment_intent = pi and stato in ('pagato', 'doppio', 'da_controllare') for update;
    if g.id is null then return jsonb_build_object('ok', true, 'stato', 'ignoto'); end if;
    if g.stato = 'pagato' and g.rata_id is not null then
      select * into r from public.dextera_rate where id = g.rata_id;
      if r.ricevuta is not distinct from g.ricevuta and r.pagata_il is not null then
        perform private.rata_annulla(r.id, 'Rimborsato con Stripe', null);
      end if;
    end if;
    update public.dextera_pagamenti_online set stato = 'rimborsato', aggiornato_il = now() where id = g.id;
    return jsonb_build_object('ok', true, 'stato', 'rimborsato');
  end if;

  select * into g from public.dextera_pagamenti_online where id = p ->> 'sessione' for update;
  if g.id is null then
    if t <> 'pagato' then return jsonb_build_object('ok', true, 'stato', 'ignoto'); end if;
    -- sessione non registrata (per esempio se la registrazione non è riuscita): si ricostruisce dai metadati di Stripe
    select * into r from public.dextera_rate where id = nullif(p ->> 'rata', '')::uuid;
    insert into public.dextera_pagamenti_online (id, rata_id, iscrizione_id, user_id, importo_cent, live, scade_il)
      values (p ->> 'sessione', r.id, r.iscrizione_id, (select i.user_id from public.dextera_iscrizioni i where i.id = r.iscrizione_id),
        greatest(coalesce((p ->> 'importo_cent')::integer, 1), 1), coalesce((p ->> 'live')::boolean, false), now())
      returning * into g;
  end if;

  if t = 'scaduto' then
    if g.stato = 'aperto' then update public.dextera_pagamenti_online set stato = 'scaduto', aggiornato_il = now() where id = g.id; end if;
    return jsonb_build_object('ok', true, 'stato', case when g.stato = 'aperto' then 'scaduto' else g.stato end);
  end if;
  if t <> 'pagato' then raise exception 'evento sconosciuto' using errcode = 'P0001', hint = 'dextera_evento'; end if;
  if g.stato in ('pagato', 'doppio', 'da_controllare', 'rimborsato') then return jsonb_build_object('ok', true, 'stato', g.stato); end if;

  update public.dextera_pagamenti_online set payment_intent = coalesce(pi, payment_intent), pagato_il = now(), aggiornato_il = now() where id = g.id;
  if g.rata_id is null then
    update public.dextera_pagamenti_online set stato = 'da_controllare', nota = 'Rata non trovata' where id = g.id;
    return jsonb_build_object('ok', true, 'stato', 'da_controllare');
  end if;
  select * into r from public.dextera_rate where id = g.rata_id for update;
  if lower(coalesce(p ->> 'valuta', '')) <> 'eur' or (p ->> 'importo_cent')::integer is distinct from g.importo_cent
     or (p ->> 'importo_cent')::integer is distinct from r.importo_cent then
    update public.dextera_pagamenti_online set stato = 'da_controllare',
      nota = left('Importo pagato ' || coalesce(p ->> 'importo_cent', '?') || ' ' || coalesce(p ->> 'valuta', '?') || ', rata ' || r.importo_cent || ' eur', 300) where id = g.id;
    perform private.registra('iscrizione', null, g.user_id, jsonb_build_object('cosa', 'pagamento online da controllare', 'importo', private.euro(g.importo_cent)));
    return jsonb_build_object('ok', true, 'stato', 'da_controllare');
  end if;
  if r.pagata_il is not null then
    update public.dextera_pagamenti_online set stato = 'doppio', nota = 'La rata era già pagata (ricevuta ' || coalesce(r.ricevuta, '?') || '): da rimborsare' where id = g.id;
    perform private.registra('iscrizione', null, g.user_id, jsonb_build_object('cosa', 'pagamento online doppio, da rimborsare', 'importo', private.euro(g.importo_cent)));
    return jsonb_build_object('ok', true, 'stato', 'doppio');
  end if;
  begin
    nr := private.rata_registra(r.id, private.oggi(), 'online', pi, null);
  exception when sqlstate 'P0001' then
    update public.dextera_pagamenti_online set stato = 'da_controllare', nota = left('Non registrato: ' || sqlerrm, 300) where id = g.id;
    return jsonb_build_object('ok', true, 'stato', 'da_controllare');
  end;
  update public.dextera_pagamenti_online set stato = 'pagato', ricevuta = nr where id = g.id;
  -- le altre sessioni aperte della stessa rata non servono più
  update public.dextera_pagamenti_online set stato = 'scaduto', aggiornato_il = now() where rata_id = r.id and stato = 'aperto' and id <> g.id;
  return jsonb_build_object('ok', true, 'stato', 'pagato', 'ricevuta', nr);
end $$;

-- ---------- 5. gestionale ----------
create or replace function interno.dextera_admin_pagamenti_online(p jsonb default '{}'::jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare s text := nullif(coalesce(p ->> 'stato', ''), '');
begin
  perform private.solo_segreteria();
  return jsonb_build_object('modo', private.online_modo(), 'admin', private.e_admin((select auth.uid())),
    'da_controllare', (select count(*) from public.dextera_pagamenti_online g where g.stato in ('doppio', 'da_controllare')),
    'pagamenti', coalesce((select jsonb_agg(x order by x ->> 'creato_il' desc) from (
      select jsonb_build_object('id', g.id, 'stato', g.stato, 'importo_cent', g.importo_cent, 'live', g.live, 'payment_intent', g.payment_intent,
        'ricevuta', g.ricevuta, 'nota', g.nota, 'creato_il', g.creato_il, 'pagato_il', g.pagato_il, 'user_id', g.user_id, 'iscrizione', g.iscrizione_id,
        'rata', g.rata_id, 'n', r.n, 'offerta', f.nome, 'anno', f.anno, 'persona', pr.username, 'email', u.email,
        'nome', a.nome, 'cognome', a.cognome) x
      from public.dextera_pagamenti_online g
        left join public.dextera_rate r on r.id = g.rata_id
        left join public.dextera_iscrizioni i on i.id = g.iscrizione_id left join public.dextera_offerte f on f.id = i.offerta_id
        left join auth.users u on u.id = g.user_id left join public.profiles pr on pr.id = g.user_id
        left join public.dextera_anagrafica a on a.user_id = g.user_id
      where (s is null and g.stato <> 'scaduto') or g.stato = s or (s = 'tutti')
      order by g.creato_il desc limit 300) q), '[]'::jsonb));
end $$;

create or replace function interno.dextera_admin_online_salva(p_modo text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_segreteria(); prima text := private.online_modo();
begin
  if p_modo is null or p_modo not in ('spento', 'prova', 'vero') then raise exception 'modalità non valida' using errcode = 'P0001', hint = 'dextera_online_modo'; end if;
  -- i pagamenti veri li accende (e li cambia) solo un amministratore
  if (p_modo = 'vero' or prima = 'vero') and p_modo <> prima and not private.e_admin(u) then
    raise exception 'solo un amministratore' using errcode = 'P0001', hint = 'dextera_admin';
  end if;
  insert into public.dextera_segreteria_conf (id, online, aggiornata_da, aggiornata_il) values (true, p_modo, u, now())
    on conflict (id) do update set online = excluded.online, aggiornata_da = u, aggiornata_il = now() where public.dextera_segreteria_conf.id;
  if p_modo <> prima then
    perform private.registra('iscrizione', u, null, jsonb_build_object('cosa', 'pagamento online: ' || p_modo));
  end if;
  return jsonb_build_object('modo', p_modo);
end $$;

-- ---------- 6. permessi e funzioni ponte ----------
do $$ declare f record; begin
  for f in select * from (values
      ('dextera_admin_rata_paga', 'p_rata uuid, p_data date, p_metodo text, p_riferimento text default null', 'volatile', 'select interno.dextera_admin_rata_paga($1, $2, $3, $4)', 'authenticated'),
      ('dextera_admin_rata_annulla', 'p_rata uuid, p_motivo text', 'volatile', 'select interno.dextera_admin_rata_annulla($1, $2)', 'authenticated'),
      ('dextera_pagamenti_modo', '', 'stable', 'select interno.dextera_pagamenti_modo()', 'authenticated'),
      ('dextera_rata_online', 'p_rata uuid', 'stable', 'select interno.dextera_rata_online($1)', 'authenticated'),
      ('dextera_admin_pagamenti_online', 'p jsonb default ''{}''::jsonb', 'stable', 'select interno.dextera_admin_pagamenti_online($1)', 'authenticated'),
      ('dextera_admin_online_salva', 'p_modo text', 'volatile', 'select interno.dextera_admin_online_salva($1)', 'authenticated'),
      ('dextera_stripe_sessione', 'p jsonb', 'volatile', 'select interno.dextera_stripe_sessione($1)', 'service_role'),
      ('dextera_stripe_evento', 'p jsonb', 'volatile', 'select interno.dextera_stripe_evento($1)', 'service_role')
    ) v(nome, args, vol, corpo, chi) loop
    execute format('revoke all on function interno.%I from public, anon, authenticated, service_role', f.nome);
    execute format('grant execute on function interno.%I to %I', f.nome, f.chi);
    execute format('create or replace function public.%I(%s) returns jsonb language sql %s security invoker set search_path = %L as %L',
      f.nome, f.args, f.vol, '', f.corpo);
    execute format('comment on function public.%I is %L', f.nome,
      'Funzione ponte: chiama interno.' || f.nome || ' (security definer, non esposta dall''API).');
    execute format('revoke all on function public.%I from public, anon, authenticated, service_role', f.nome);
    execute format('grant execute on function public.%I to %I', f.nome, f.chi);
  end loop;
end $$;

commit;

notify pgrst, 'reload schema';
