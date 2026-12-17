-- Enti: pagamento online con il proprio account Stripe e prodotti dell'ente (v0.215.0, scelte dell'autore del 17/12/2026).
--
-- 1. Stripe Connect, account Standard: l'ente collega il suo account Stripe dal gestionale («Collega Stripe», Edge Function
--    dextera-stripe-connect con OAuth di Stripe). Dextera non vede né salva chiavi dell'ente: solo l'id dell'account (acct_…).
--    I pagamenti delle offerte di un ente che incassa ed è collegato vanno direttamente sul suo account (direct charge, intestazione
--    Stripe-Account); Dextera trattiene la commissione dell'ente (percentuale scelta dal super amministratore, application fee).
--    Senza account collegato e pronto (charges_enabled) l'ente incassa come prima: pagamenti registrati a mano.
--    L'account deve essere della stessa modalità del pagamento online di Dextera (prova o vero).
-- 2. Prodotti dell'ente: products.ente; l'ente crea i suoi prodotti (id con il prefisso dell'ente, corso facoltativo solo fra le sue
--    materie) e li usa nelle sue offerte. Un'offerta di un ente non usa i prodotti di un altro ente.
-- 3. Le mie iscrizioni: «ente_incassa» solo se l'ente non incassa online; «ente_online» = nome dell'ente che incassa con Stripe.
--
-- Funzioni copiate dalla loro ultima versione con il solo ramo nuovo: interno.dextera_rata_online e interno.dextera_acquista
-- (20270106090000_dextera_enti_marchio.sql), interno.dextera_stripe_sessione (20261217090000_dextera_stripe.sql),
-- interno.dextera_mie_iscrizioni e interno.dextera_admin_prodotti (con l'ente). Se si riapplica uno di quei file, rieseguire questo.
-- Si applica dopo la pubblicazione dell'app 0.215.0 (l'app di prima continua a funzionare). Si può rieseguire.

begin;

-- ---------- 1. colonne e tabelle ----------
alter table public.dextera_enti add column if not exists stripe_account text;
alter table public.dextera_enti add column if not exists stripe_live boolean;
alter table public.dextera_enti add column if not exists stripe_pronto boolean not null default false;
alter table public.dextera_enti add column if not exists stripe_nome text;
alter table public.dextera_enti add column if not exists stripe_collegato_il timestamptz;
alter table public.dextera_enti add column if not exists commissione numeric(5,2) not null default 0;
alter table public.dextera_enti drop constraint if exists enti_stripe;
alter table public.dextera_enti add constraint enti_stripe check (
  (stripe_account is null or stripe_account ~ '^acct_[A-Za-z0-9]{6,60}$')
  and (stripe_nome is null or char_length(stripe_nome) <= 120)
  and commissione between 0 and 50);
create unique index if not exists dextera_enti_stripe on public.dextera_enti (stripe_account) where stripe_account is not null;

-- richieste di collegamento in corso (parametro state di OAuth): una per tocco, valida 30 minuti, si usa una volta
create table if not exists public.dextera_stripe_collega (
  stato     uuid primary key default gen_random_uuid(),
  ente      text not null references public.dextera_enti (id) on delete cascade,
  user_id   uuid not null references auth.users (id) on delete cascade,
  creato_il timestamptz not null default now()
);
create index if not exists dextera_stripe_collega_user on public.dextera_stripe_collega (user_id);
create index if not exists dextera_stripe_collega_ente on public.dextera_stripe_collega (ente);
alter table public.dextera_stripe_collega enable row level security;
revoke all on public.dextera_stripe_collega from public, anon, authenticated;
drop policy if exists nessun_accesso_diretto on public.dextera_stripe_collega;
create policy nessun_accesso_diretto on public.dextera_stripe_collega as restrictive for all to public using (false) with check (false);

-- account dell'ente su cui è stato creato il pagamento (null = Dextera)
alter table public.dextera_pagamenti_online add column if not exists conto text;
alter table public.dextera_pagamenti_online add column if not exists commissione_cent integer;
alter table public.dextera_pagamenti_online drop constraint if exists pagonline_conto;
alter table public.dextera_pagamenti_online add constraint pagonline_conto check (
  (conto is null or conto ~ '^acct_[A-Za-z0-9]{6,60}$') and (commissione_cent is null or commissione_cent >= 0));

-- prodotti dell'ente
alter table public.products add column if not exists ente text references public.dextera_enti (id) on delete cascade;
create index if not exists products_ente on public.products (ente);

-- un'offerta usa un prodotto di Dextera o del suo stesso ente
create or replace function private.offerta_prodotto_ok() returns trigger
language plpgsql security definer set search_path = '' as $$
declare pe text;
begin
  if new.prodotto is null then return new; end if;
  select ente into pe from public.products where id = new.prodotto;
  if pe is not null and pe is distinct from new.ente then
    raise exception 'prodotto di un altro ente' using errcode = 'P0001', hint = 'dextera_prodotto_ente';
  end if;
  return new;
end $$;
revoke all on function private.offerta_prodotto_ok() from public, anon, authenticated;
drop trigger if exists offerta_prodotto_ok on public.dextera_offerte;
create trigger offerta_prodotto_ok before insert or update of prodotto, ente on public.dextera_offerte
  for each row execute function private.offerta_prodotto_ok();

-- ---------- 2. aiuti ----------
-- l'ente incassa online: incassa, account collegato e pronto, nella modalità del pagamento online di Dextera
create or replace function private.ente_stripe_ok(p_ente text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select e.incassa and e.stripe_account is not null and e.stripe_pronto
                     and e.stripe_live is not distinct from (private.online_modo() = 'vero') and private.online_modo() <> 'spento'
                   from public.dextera_enti e where e.id = p_ente), false)
$$;
revoke all on function private.ente_stripe_ok(text) from public, anon;
grant execute on function private.ente_stripe_ok(text) to authenticated, service_role;

create or replace function private.ente_stripe_json(e public.dextera_enti) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('ente', e.id, 'incassa', e.incassa, 'account', e.stripe_account, 'live', e.stripe_live, 'pronto', e.stripe_pronto,
    'nome', e.stripe_nome, 'collegato_il', e.stripe_collegato_il, 'commissione', e.commissione, 'modo', private.online_modo(),
    'attivo', private.ente_stripe_ok(e.id), 'super', private.e_superadmin((select auth.uid())))
$$;
revoke all on function private.ente_stripe_json(public.dextera_enti) from public, anon, authenticated;

-- ---------- 3. collegamento di Stripe ----------
-- stato del pagamento online dell'ente (gestionale): chi ha il permesso dei pagamenti, amministratori e segreteria
create or replace function interno.dextera_ente_stripe(p_ente text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare e public.dextera_enti;
begin
  perform private.ente_puo(p_ente, 'pagamenti');
  select * into e from public.dextera_enti where id = p_ente;
  if e.id is null then raise exception 'ente' using errcode = 'P0001', hint = 'dextera_ente_id'; end if;
  return private.ente_stripe_json(e);
end $$;

-- inizio del collegamento: una richiesta nuova (state di OAuth). L'ente deve incassare e il pagamento online di Dextera essere acceso.
create or replace function interno.dextera_ente_stripe_inizia(p_ente text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.ente_puo(p_ente, 'pagamenti'); e public.dextera_enti; s uuid;
begin
  select * into e from public.dextera_enti where id = p_ente;
  if e.id is null then raise exception 'ente' using errcode = 'P0001', hint = 'dextera_ente_id'; end if;
  if not e.incassa then raise exception 'l''ente non incassa' using errcode = 'P0001', hint = 'dextera_stripe_non_incassa'; end if;
  if private.online_modo() = 'spento' then raise exception 'pagamento online spento' using errcode = 'P0001', hint = 'dextera_online_spento'; end if;
  delete from public.dextera_stripe_collega where creato_il < now() - interval '1 hour';
  if (select count(*) from public.dextera_stripe_collega where user_id = u) >= 10 then
    raise exception 'troppe richieste' using errcode = 'P0001', hint = 'dextera_troppi';
  end if;
  insert into public.dextera_stripe_collega (ente, user_id) values (p_ente, u) returning stato into s;
  return jsonb_build_object('stato', s, 'ente', p_ente, 'modo', private.online_modo());
end $$;

-- ritorno da Stripe: la richiesta deve essere di chi chiama, recente e non ancora usata (si consuma). Restituisce l'ente.
create or replace function interno.dextera_ente_stripe_verifica(p_stato uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); en text;
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  delete from public.dextera_stripe_collega where stato = p_stato and user_id = u and creato_il > now() - interval '30 minutes' returning ente into en;
  if en is null then raise exception 'richiesta scaduta' using errcode = 'P0001', hint = 'dextera_stripe_stato'; end if;
  perform private.ente_puo(en, 'pagamenti');
  return jsonb_build_object('ente', en, 'modo', private.online_modo());
end $$;

-- account collegato (per aggiornarne lo stato o scollegarlo): chi ha il permesso dei pagamenti
create or replace function interno.dextera_ente_stripe_conto(p_ente text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare e public.dextera_enti;
begin
  perform private.ente_puo(p_ente, 'pagamenti');
  select * into e from public.dextera_enti where id = p_ente;
  if e.stripe_account is null then raise exception 'nessun account' using errcode = 'P0001', hint = 'dextera_stripe_nessuno'; end if;
  return jsonb_build_object('ente', e.id, 'account', e.stripe_account, 'live', e.stripe_live);
end $$;

-- scritto solo dalle Edge Functions (chiave di servizio). p: {ente, account, live, pronto, nome, da} = collegato;
-- {account, pronto, nome} = stato aggiornato (account.updated); {ente | account, tolto: true, da} = scollegato
create or replace function interno.dextera_ente_stripe_salva(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare en text := nullif(p ->> 'ente', ''); acc text := nullif(p ->> 'account', ''); e public.dextera_enti; da uuid;
begin
  begin da := nullif(p ->> 'da', '')::uuid; exception when others then da := null; end;
  if coalesce((p ->> 'tolto')::boolean, false) then
    select * into e from public.dextera_enti where (en is not null and id = en) or (en is null and acc is not null and stripe_account = acc);
    if e.id is null then return jsonb_build_object('ok', false); end if;
    update public.dextera_enti set stripe_account = null, stripe_live = null, stripe_pronto = false, stripe_nome = null, stripe_collegato_il = null
      where id = e.id;
    perform private.registra('ente_dati', da, null, jsonb_build_object('ente', e.id, 'cosa', 'Stripe scollegato'));
    return jsonb_build_object('ok', true, 'ente', e.id);
  end if;
  if acc is null or acc !~ '^acct_[A-Za-z0-9]{6,60}$' then raise exception 'account' using errcode = 'P0001', hint = 'dextera_stripe_account'; end if;
  if en is null then
    -- aggiornamento da Stripe: solo lo stato di un account già collegato
    update public.dextera_enti set stripe_pronto = coalesce((p ->> 'pronto')::boolean, stripe_pronto),
      stripe_nome = coalesce(left(nullif(btrim(p ->> 'nome'), ''), 120), stripe_nome) where stripe_account = acc returning * into e;
    return jsonb_build_object('ok', e.id is not null, 'ente', e.id);
  end if;
  if exists (select 1 from public.dextera_enti where stripe_account = acc and id <> en) then
    raise exception 'account già collegato a un altro ente' using errcode = 'P0001', hint = 'dextera_stripe_doppio';
  end if;
  update public.dextera_enti set stripe_account = acc, stripe_live = coalesce((p ->> 'live')::boolean, false),
    stripe_pronto = coalesce((p ->> 'pronto')::boolean, false), stripe_nome = left(nullif(btrim(p ->> 'nome'), ''), 120), stripe_collegato_il = now()
    where id = en returning * into e;
  if e.id is null then raise exception 'ente' using errcode = 'P0001', hint = 'dextera_ente_id'; end if;
  perform private.registra('ente_dati', da, null, jsonb_build_object('ente', e.id, 'cosa', 'Stripe collegato', 'live', e.stripe_live));
  return jsonb_build_object('ok', true, 'ente', e.id);
end $$;

-- commissione di Dextera sui pagamenti online dell'ente (percentuale, da 0 a 50): solo il super amministratore
create or replace function interno.dextera_admin_ente_commissione(p_ente text, p_pct numeric) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_superadmin(); e public.dextera_enti;
begin
  if p_pct is null or p_pct < 0 or p_pct > 50 then raise exception 'commissione' using errcode = 'P0001', hint = 'dextera_commissione'; end if;
  update public.dextera_enti set commissione = round(p_pct, 2) where id = p_ente returning * into e;
  if e.id is null then raise exception 'ente' using errcode = 'P0001', hint = 'dextera_ente_id'; end if;
  perform private.registra('ente_dati', u, null, jsonb_build_object('ente', e.id, 'cosa', 'commissione ' || e.commissione || '%'));
  return private.ente_stripe_json(e);
end $$;

-- ---------- 4. prodotti dell'ente ----------
create or replace function interno.dextera_ente_prodotti(p_ente text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.ente_puo(p_ente, 'pagamenti');
  return jsonb_build_object(
    'prodotti', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'nome', p.nome, 'corso', p.corso,
        'accessi', (select count(*) from public.entitlements x where x.prodotto = p.id and (x.al is null or x.al >= private.oggi())),
        'offerte', (select count(*) from public.dextera_offerte o where o.prodotto = p.id and not o.archiviata)) order by p.nome)
      from public.products p where p.ente = p_ente), '[]'::jsonb),
    'materie', coalesce((select jsonb_agg(jsonb_build_object('id', x.e ->> 'id', 'nome', coalesce(x.e -> 'dati' ->> 'nome', x.e ->> 'id')) order by x.e -> 'dati' ->> 'nome')
      from jsonb_array_elements(private.righe_unite()) x(e)
      where x.e ->> 'ambito' = 'mappa' and x.e ->> 'tipo' = 'corso' and x.e -> 'dati' ->> 'ente' = p_ente
        and not coalesce((x.e ->> 'tolto')::boolean, false)), '[]'::jsonb));
end $$;

-- crea o rinomina un prodotto dell'ente: id con il prefisso dell'ente, corso facoltativo solo fra le materie dell'ente
create or replace function interno.dextera_ente_prodotto_salva(p_ente text, p_id text, p_nome text, p_corso text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.ente_puo(p_ente, 'pagamenti'); n text := btrim(coalesce(p_nome, '')); c text := nullif(btrim(coalesce(p_corso, '')), '');
  pe text;
begin
  if p_id is null or p_id !~ '^[a-z0-9-]{1,40}$' or left(p_id, char_length(p_ente) + 1) <> p_ente || '-' or char_length(n) not between 1 and 80 then
    raise exception 'prodotto non valido' using errcode = 'P0001', hint = 'dextera_prodotto';
  end if;
  if c is not null and private.mappa_ente(c) is distinct from p_ente then
    raise exception 'materia non dell''ente' using errcode = 'P0001', hint = 'dextera_prodotto_corso';
  end if;
  select ente into pe from public.products where id = p_id;
  if found and pe is distinct from p_ente then raise exception 'prodotto di altri' using errcode = 'P0001', hint = 'dextera_prodotto_ente'; end if;
  insert into public.products (id, nome, corso, ente) values (p_id, n, c, p_ente)
    on conflict (id) do update set nome = excluded.nome, corso = excluded.corso;
  perform private.registra('ente_dati', u, null, jsonb_build_object('ente', p_ente, 'cosa', 'prodotto ' || p_id));
  return interno.dextera_ente_prodotti(p_ente);
end $$;

create or replace function interno.dextera_ente_prodotto_togli(p_ente text, p_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.ente_puo(p_ente, 'pagamenti');
begin
  if not exists (select 1 from public.products where id = p_id and ente = p_ente) then
    raise exception 'prodotto' using errcode = 'P0001', hint = 'dextera_prodotto';
  end if;
  if exists (select 1 from public.dextera_offerte o where o.prodotto = p_id and not o.archiviata) then
    raise exception 'prodotto usato da un''offerta' using errcode = 'P0001', hint = 'dextera_prodotto_usato';
  end if;
  delete from public.products where id = p_id and ente = p_ente;
  perform private.registra('ente_dati', u, null, jsonb_build_object('ente', p_ente, 'cosa', 'prodotto tolto ' || p_id));
  return interno.dextera_ente_prodotti(p_ente);
end $$;

-- prodotti per i moduli del gestionale (copia di 20261214090000_dextera_segreteria.sql con l'ente del prodotto)
create or replace function interno.dextera_admin_prodotti() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.solo_segreteria();
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'nome', p.nome, 'corso', p.corso, 'ente', p.ente,
      'ente_nome', (select e.nome from public.dextera_enti e where e.id = p.ente)) order by p.ente nulls first, p.nome)
    from public.products p), '[]'::jsonb);
end $$;

-- ---------- 5. pagamento delle offerte degli enti ----------
-- copia di 20270106090000_dextera_enti_marchio.sql: un ente che incassa ed è collegato a Stripe incassa online sul suo account
create or replace function interno.dextera_rata_online(p_rata uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); r public.dextera_rate; i public.dextera_iscrizioni; o public.dextera_offerte; tot integer; ap public.dextera_pagamenti_online;
  en public.dextera_enti;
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
  select * into en from public.dextera_enti e where e.id = o.ente and e.incassa;
  if en.id is not null and not private.ente_stripe_ok(en.id) then
    raise exception 'offerta di un ente che incassa' using errcode = 'P0001', hint = 'dextera_online_ente';
  end if;
  select count(*) into tot from public.dextera_rate where iscrizione_id = i.id;
  -- una sessione ancora aperta per la stessa rata, lo stesso importo e lo stesso account si riusa
  select * into ap from public.dextera_pagamenti_online p
    where p.rata_id = r.id and p.stato = 'aperto' and p.importo_cent = r.importo_cent and p.scade_il > now() + interval '5 minutes' and p.url is not null
      and p.conto is not distinct from en.stripe_account
    order by p.creato_il desc limit 1;
  return jsonb_build_object('rata', r.id, 'iscrizione', i.id, 'user_id', u, 'importo_cent', r.importo_cent, 'modo', private.online_modo(),
    'email', (select x.email from auth.users x where x.id = u),
    'descrizione', left(o.nome || coalesce(' ' || o.anno, '') || case when tot > 1 then ' – rata ' || r.n || ' di ' || tot else '' end, 200),
    'ente', case when en.id is not null then coalesce(en.intestazione, en.nome) else (select c.intestazione from public.dextera_segreteria_conf c where c.id) end,
    'conto', en.stripe_account, 'conto_live', en.stripe_live,
    'commissione_cent', case when en.id is null then null else floor(r.importo_cent * en.commissione / 100)::integer end,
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
  if exists (select 1 from public.dextera_enti e where e.id = o.ente and e.incassa) and not private.ente_stripe_ok(o.ente) then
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

-- copia di 20261217090000_dextera_stripe.sql con l'account dell'ente e la commissione
create or replace function interno.dextera_stripe_sessione(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r public.dextera_rate; i public.dextera_iscrizioni; acc text := nullif(p ->> 'conto', '');
begin
  select * into r from public.dextera_rate where id = (p ->> 'rata')::uuid;
  select * into i from public.dextera_iscrizioni where id = r.iscrizione_id;
  if r.id is null or i.user_id is distinct from (p ->> 'user_id')::uuid then raise exception 'rata non trovata' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  if (p ->> 'importo_cent')::integer is distinct from r.importo_cent then raise exception 'importo diverso' using errcode = 'P0001', hint = 'dextera_importo'; end if;
  insert into public.dextera_pagamenti_online (id, rata_id, iscrizione_id, user_id, importo_cent, live, url, scade_il, conto, commissione_cent)
    values (p ->> 'id', r.id, i.id, i.user_id, r.importo_cent, (p ->> 'live')::boolean, p ->> 'url', to_timestamp((p ->> 'scade')::bigint),
            acc, nullif(p ->> 'commissione_cent', '')::integer)
    on conflict (id) do nothing;
  return jsonb_build_object('ok', true);
end $$;

-- le mie iscrizioni (copia di 20270106090000_dextera_enti_marchio.sql): «ente_incassa» solo se l'ente non incassa online,
-- «ente_online» se incassa con Stripe (l'app offre il pagamento online come per Dextera)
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
                                      'ente_incassa', (select e.nome from public.dextera_enti e where e.id = o.ente and e.incassa and not private.ente_stripe_ok(e.id)),
                                      'ente_online', (select e.nome from public.dextera_enti e where e.id = o.ente and private.ente_stripe_ok(e.id))),
        'rate', private.rate_json(i.id),
        'ricevute', coalesce((select jsonb_agg(private.ricevuta_json(q) order by q.emessa_il) from public.dextera_ricevute q
                              where q.iscrizione_id = i.id), '[]'::jsonb))
      order by (i.stato in ('richiesta', 'attiva', 'sospesa')) desc, i.richiesta_il desc)
      from public.dextera_iscrizioni i join public.dextera_offerte o on o.id = i.offerta_id where i.user_id = u and i.stato <> 'rifiutata'), '[]'::jsonb),
    'offerte', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'nome', o.nome, 'anno', o.anno, 'descrizione', o.descrizione,
        'prezzo_cent', o.prezzo_cent, 'rate', o.rate, 'classe', (select c.nome from public.dextera_classi c where c.id = o.classe_id),
        'ente_incassa', (select e.nome from public.dextera_enti e where e.id = o.ente and e.incassa and not private.ente_stripe_ok(e.id)),
        'ente_online', (select e.nome from public.dextera_enti e where e.id = o.ente and private.ente_stripe_ok(e.id)))
      order by o.nome, o.anno)
      from public.dextera_offerte o where o.aperta and not o.archiviata
        and not exists (select 1 from public.dextera_iscrizioni i where i.user_id = u and i.offerta_id = o.id and i.stato in ('richiesta', 'attiva', 'sospesa'))), '[]'::jsonb));
end $$;

-- ---------- 6. permessi e funzioni ponte ----------
do $$ declare f record; begin
  for f in select * from (values
      ('dextera_ente_stripe', 'p_ente text', 'stable', 'select interno.dextera_ente_stripe($1)', 'authenticated'),
      ('dextera_ente_stripe_inizia', 'p_ente text', 'volatile', 'select interno.dextera_ente_stripe_inizia($1)', 'authenticated'),
      ('dextera_ente_stripe_verifica', 'p_stato uuid', 'volatile', 'select interno.dextera_ente_stripe_verifica($1)', 'authenticated'),
      ('dextera_ente_stripe_conto', 'p_ente text', 'stable', 'select interno.dextera_ente_stripe_conto($1)', 'authenticated'),
      ('dextera_ente_stripe_salva', 'p jsonb', 'volatile', 'select interno.dextera_ente_stripe_salva($1)', 'service_role'),
      ('dextera_admin_ente_commissione', 'p_ente text, p_pct numeric', 'volatile', 'select interno.dextera_admin_ente_commissione($1, $2)', 'authenticated'),
      ('dextera_ente_prodotti', 'p_ente text', 'stable', 'select interno.dextera_ente_prodotti($1)', 'authenticated'),
      ('dextera_ente_prodotto_salva', 'p_ente text, p_id text, p_nome text, p_corso text', 'volatile', 'select interno.dextera_ente_prodotto_salva($1, $2, $3, $4)', 'authenticated'),
      ('dextera_ente_prodotto_togli', 'p_ente text, p_id text', 'volatile', 'select interno.dextera_ente_prodotto_togli($1, $2)', 'authenticated'),
      ('dextera_admin_prodotti', '', 'stable', 'select interno.dextera_admin_prodotti()', 'authenticated'),
      ('dextera_rata_online', 'p_rata uuid', 'stable', 'select interno.dextera_rata_online($1)', 'authenticated'),
      ('dextera_acquista', 'p_offerta uuid', 'volatile', 'select interno.dextera_acquista($1)', 'authenticated'),
      ('dextera_stripe_sessione', 'p jsonb', 'volatile', 'select interno.dextera_stripe_sessione($1)', 'service_role'),
      ('dextera_mie_iscrizioni', '', 'stable', 'select interno.dextera_mie_iscrizioni()', 'authenticated')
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
