-- Dextera, v0.220.0 (chiesto dall'autore il 17/12/2026): Satispay con il conto Satispay Business dell'ente.
-- Da applicare dallo SQL Editor DOPO aver pubblicato l'app 0.220.0 e le tre Edge Functions dextera-satispay-* (si può rieseguire).
-- Serve 20270207090000_dextera_paypal.sql.
--
-- 1. Collegamento: il referente genera su Satispay Business un codice di attivazione (6 caratteri) e lo scrive nel gestionale. La Edge
--    Function dextera-satispay-connect crea una coppia di chiavi RSA, manda a Satispay la chiave pubblica con il codice e riceve il KeyId.
--    La chiave privata si salva in private.dextera_ente_satispay solo cifrata (AES-GCM con il segreto PAYPAL_CHIAVE, lo stesso di PayPal,
--    che sta solo nelle Edge Functions): il database non la vede mai in chiaro. La tabella non è leggibile dall'API.
-- 2. Satispay è usabile (private.offerta_metodi) se l'ente incassa, ha Satispay acceso nei metodi e collegato nella stessa modalità del
--    pagamento online di Dextera (ambiente di prova «Sandbox» di Satispay con «prova», Live con «vero»).
-- 3. I pagamenti Satispay stanno in dextera_pagamenti_online come le sessioni di Stripe e gli ordini PayPal (id e payment_intent
--    «satispay_<id del pagamento>»): pagamento, rata pagata con la ricevuta e pagamento doppio passano da dextera_stripe_evento.
--    Satispay avvisa i cambi di stato (dextera-satispay-webhook), ma l'avviso non è firmato: la funzione rilegge sempre il pagamento da
--    Satispay con la chiave dell'ente. I rimborsi fatti da Satispay Business non arrivano: la rata si annulla a mano in 🧾 Incassi.
-- 4. Corretto anche il riuso delle sessioni aperte della carta (interno.dextera_rata_online): ora solo quelle di Stripe, non di PayPal o Satispay.

begin;

-- ---------- 1. chiavi (solo la privata cifrata) ----------
create table if not exists private.dextera_ente_satispay (
  ente           text primary key references public.dextera_enti (id) on delete cascade,
  key_id         text not null check (char_length(key_id) between 20 and 600 and key_id ~ '^[A-Za-z0-9_-]+$'),
  chiave_cifrata text not null check (char_length(chiave_cifrata) between 100 and 8000 and chiave_cifrata ~ '^v1\.[A-Za-z0-9+/=]{16,40}\.[A-Za-z0-9+/=]+$'),
  live           boolean not null,
  collegato_il   timestamptz not null default now(),
  collegato_da   uuid references auth.users (id) on delete set null
);
alter table private.dextera_ente_satispay enable row level security;
revoke all on private.dextera_ente_satispay from public, anon, authenticated;

-- ---------- 2. pagamenti Satispay accanto a Stripe e PayPal ----------
alter table public.dextera_pagamenti_online drop constraint if exists pagonline_id;
alter table public.dextera_pagamenti_online add constraint pagonline_id check (
  id ~ '^cs_(test|live)_[A-Za-z0-9]{10,200}$' or id ~ '^paypal_[A-Z0-9]{8,40}$' or id ~ '^satispay_[0-9a-f-]{36}$');
alter table public.dextera_pagamenti_online drop constraint if exists pagonline_url;
alter table public.dextera_pagamenti_online add constraint pagonline_url check (url is null or (char_length(url) <= 1000
  and (url ~ '^https://checkout\.stripe\.com/' or url ~ '^https://www\.(sandbox\.)?paypal\.com/' or url ~ '^https://([a-z0-9-]+\.)?online\.satispay\.com/')));
alter table public.dextera_pagamenti_online drop constraint if exists pagonline_pi;
alter table public.dextera_pagamenti_online add constraint pagonline_pi check (payment_intent is null
  or payment_intent ~ '^pi_[A-Za-z0-9]{10,200}$' or payment_intent ~ '^paypal_[A-Z0-9]{8,40}$' or payment_intent ~ '^satispay_[0-9a-f-]{36}$');
-- colonna calcolata: si rifà con Satispay (non contiene dati propri)
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'dextera_pagamenti_online'
                   and column_name = 'fornitore' and generation_expression like '%satispay%') then
    alter table public.dextera_pagamenti_online drop column if exists fornitore;
    alter table public.dextera_pagamenti_online add column fornitore text generated always as (
      case when id like 'paypal\_%' then 'paypal' when id like 'satispay\_%' then 'satispay' else 'stripe' end) stored;
  end if;
end $$;

-- ---------- 3. Satispay usabile ----------
create or replace function private.ente_satispay_ok(p_ente text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select e.incassa and private.online_modo() <> 'spento' and s.live = (private.online_modo() = 'vero')
                   from public.dextera_enti e join private.dextera_ente_satispay s on s.ente = e.id where e.id = p_ente), false)
$$;
revoke all on function private.ente_satispay_ok(text) from public, anon, authenticated;

create or replace function private.offerta_metodi(o public.dextera_offerte) returns text[]
language plpgsql stable security definer set search_path = '' as $$
declare e public.dextera_enti; r text[] := '{}'; m text; ok boolean;
begin
  select * into e from public.dextera_enti where id = o.ente and incassa;
  foreach m in array array['stripe', 'paypal', 'satispay', 'bonifico'] loop
    if o.metodi is not null and not (m = any (o.metodi)) then continue; end if;
    if e.id is null then ok := case m when 'stripe' then private.online_modo() <> 'spento' when 'bonifico' then true else false end;
    else ok := coalesce((e.metodi ->> m)::boolean, false)
      and case m when 'stripe' then private.ente_stripe_ok(e.id) when 'paypal' then private.ente_paypal_ok(e.id)
                 when 'satispay' then private.ente_satispay_ok(e.id) when 'bonifico' then true else false end;
    end if;
    if ok then r := r || m; end if;
  end loop;
  return r;
end $$;
revoke all on function private.offerta_metodi(public.dextera_offerte) from public, anon, authenticated;

-- ---------- 4. gestionale: stato del collegamento ----------
create or replace function private.ente_satispay_json(p_ente text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when s.ente is null then jsonb_build_object('collegato', false, 'modo', private.online_modo())
    else jsonb_build_object('collegato', true, 'live', s.live, 'chiave', '…' || right(s.key_id, 6), 'collegato_il', s.collegato_il,
      'modo', private.online_modo(), 'modo_ok', private.online_modo() <> 'spento' and s.live = (private.online_modo() = 'vero')) end
  from (select 1) x left join private.dextera_ente_satispay s on s.ente = p_ente
$$;
revoke all on function private.ente_satispay_json(text) from public, anon, authenticated;

create or replace function interno.dextera_ente_pagamenti(p_ente text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := private.ente_puo(p_ente, 'pagamenti'); e public.dextera_enti;
begin
  select * into e from public.dextera_enti where id = p_ente;
  return jsonb_build_object('ente', e.id, 'incassa', e.incassa, 'metodi', e.metodi, 'bonifico', e.bonifico,
    'stripe_ok', private.ente_stripe_ok(e.id), 'paypal', private.ente_paypal_json(e.id), 'satispay', private.ente_satispay_json(e.id),
    'pronti', jsonb_build_object('stripe', private.ente_stripe_ok(e.id), 'paypal', private.ente_paypal_ok(e.id),
                                 'satispay', private.ente_satispay_ok(e.id), 'bonifico', true));
end $$;

-- ---------- 5. Edge Functions (solo con la chiave di servizio) ----------
create or replace function interno.dextera_satispay_conto(p_ente text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((select jsonb_build_object('ente', s.ente, 'key_id', s.key_id, 'chiave_cifrata', s.chiave_cifrata, 'live', s.live)
    from private.dextera_ente_satispay s where s.ente = p_ente), 'null'::jsonb)
$$;

create or replace function interno.dextera_satispay_salva(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare en text := p ->> 'ente'; da uuid := nullif(p ->> 'da', '')::uuid;
begin
  if not exists (select 1 from public.dextera_enti e where e.id = en) then raise exception 'ente non trovato' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  if coalesce((p ->> 'tolto')::boolean, false) then
    delete from private.dextera_ente_satispay where ente = en;
    perform private.registra('ente_dati', da, null, jsonb_build_object('ente', en, 'cosa', 'Satispay scollegato'));
    return jsonb_build_object('ok', true, 'collegato', false);
  end if;
  insert into private.dextera_ente_satispay (ente, key_id, chiave_cifrata, live, collegato_il, collegato_da)
    values (en, p ->> 'key_id', p ->> 'chiave_cifrata', (p ->> 'live')::boolean, now(), da)
    on conflict (ente) do update set key_id = excluded.key_id, chiave_cifrata = excluded.chiave_cifrata, live = excluded.live,
      collegato_il = now(), collegato_da = excluded.collegato_da;
  perform private.registra('ente_dati', da, null, jsonb_build_object('ente', en, 'cosa', 'Satispay collegato',
    'modo', case when (p ->> 'live')::boolean then 'Live' else 'Sandbox' end));
  return jsonb_build_object('ok', true, 'collegato', true);
end $$;

-- ---------- 6. lo studente paga una rata con Satispay ----------
-- aperta: pagamento ancora valido da riusare; ultimo: il più recente della rata (per controllarlo al ritorno nell'app)
create or replace function interno.dextera_rata_satispay(p_rata uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); r public.dextera_rate; i public.dextera_iscrizioni; o public.dextera_offerte; tot integer;
  ap public.dextera_pagamenti_online; ul text; en public.dextera_enti;
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  select * into r from public.dextera_rate where id = p_rata;
  select * into i from public.dextera_iscrizioni where id = r.iscrizione_id;
  if r.id is null or i.user_id is distinct from u then raise exception 'rata non trovata' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  if r.pagata_il is not null then raise exception 'rata già pagata' using errcode = 'P0001', hint = 'dextera_pagata'; end if;
  if i.stato not in ('attiva', 'sospesa') then raise exception 'iscrizione non attiva' using errcode = 'P0001', hint = 'dextera_stato'; end if;
  select * into o from public.dextera_offerte where id = i.offerta_id;
  select * into en from public.dextera_enti e where e.id = o.ente and e.incassa;
  if en.id is null or i.metodo is not null and i.metodo <> 'satispay' or not ('satispay' = any (private.offerta_metodi(o))) then
    raise exception 'pagamento con Satispay non previsto' using errcode = 'P0001', hint = 'dextera_metodo';
  end if;
  if (select count(*) from public.dextera_pagamenti_online p where p.user_id = u and p.creato_il > now() - interval '1 day') >= 20 then
    raise exception 'troppi tentativi di pagamento' using errcode = 'P0001', hint = 'dextera_troppi_pagamenti';
  end if;
  select count(*) into tot from public.dextera_rate where iscrizione_id = i.id;
  select * into ap from public.dextera_pagamenti_online p
    where p.rata_id = r.id and p.fornitore = 'satispay' and p.stato = 'aperto' and p.importo_cent = r.importo_cent
      and p.scade_il > now() + interval '5 minutes' and p.url is not null
    order by p.creato_il desc limit 1;
  select p.id into ul from public.dextera_pagamenti_online p where p.rata_id = r.id and p.fornitore = 'satispay' and p.user_id = u
    order by p.creato_il desc limit 1;
  return jsonb_build_object('rata', r.id, 'iscrizione', i.id, 'user_id', u, 'importo_cent', r.importo_cent, 'modo', private.online_modo(),
    'descrizione', left(o.nome || coalesce(' ' || o.anno, '') || case when tot > 1 then ' – rata ' || r.n || ' di ' || tot else '' end, 120),
    'ente', en.id, 'ente_nome', left(coalesce(en.intestazione, en.nome), 120),
    'aperta', case when ap.id is null then null else jsonb_build_object('id', ap.id, 'url', ap.url) end,
    'ultimo', ul);
end $$;

-- ---------- 7. carta: si riusano solo le sessioni di Stripe ----------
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
  if i.metodo is not null and i.metodo <> 'stripe' or not ('stripe' = any (private.offerta_metodi(o))) then
    raise exception 'pagamento con la carta non previsto' using errcode = 'P0001', hint = 'dextera_metodo';
  end if;
  select count(*) into tot from public.dextera_rate where iscrizione_id = i.id;
  select * into ap from public.dextera_pagamenti_online p
    where p.rata_id = r.id and p.fornitore = 'stripe' and p.stato = 'aperto' and p.importo_cent = r.importo_cent
      and p.scade_il > now() + interval '5 minutes' and p.url is not null and p.conto is not distinct from en.stripe_account
    order by p.creato_il desc limit 1;
  return jsonb_build_object('rata', r.id, 'iscrizione', i.id, 'user_id', u, 'importo_cent', r.importo_cent, 'modo', private.online_modo(),
    'email', (select x.email from auth.users x where x.id = u),
    'descrizione', left(o.nome || coalesce(' ' || o.anno, '') || case when tot > 1 then ' – rata ' || r.n || ' di ' || tot else '' end, 200),
    'ente', case when en.id is not null then coalesce(en.intestazione, en.nome) else (select c.intestazione from public.dextera_segreteria_conf c where c.id) end,
    'conto', en.stripe_account, 'conto_live', en.stripe_live,
    'commissione_cent', case when en.id is null then null else floor(r.importo_cent * en.commissione / 100)::integer end,
    'aperta', case when ap.id is null then null else jsonb_build_object('id', ap.id, 'url', ap.url) end);
end $$;

-- ---------- 8. permessi e funzioni ponte ----------
do $$ declare f record; begin
  for f in select * from (values
      ('dextera_ente_pagamenti', 'p_ente text', 'stable', 'select interno.dextera_ente_pagamenti($1)', 'authenticated'),
      ('dextera_rata_satispay', 'p_rata uuid', 'stable', 'select interno.dextera_rata_satispay($1)', 'authenticated'),
      ('dextera_satispay_conto', 'p_ente text', 'stable', 'select interno.dextera_satispay_conto($1)', 'service_role'),
      ('dextera_satispay_salva', 'p jsonb', 'volatile', 'select interno.dextera_satispay_salva($1)', 'service_role')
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
