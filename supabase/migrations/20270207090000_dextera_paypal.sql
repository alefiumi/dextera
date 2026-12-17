-- Dextera, v0.219.0 (chiesto dall'autore il 17/12/2026): PayPal con il conto PayPal Business dell'ente.
-- Da applicare dallo SQL Editor DOPO aver pubblicato l'app 0.219.0 e le tre Edge Functions dextera-paypal-* (si può rieseguire).
-- Serve 20270206090000_dextera_metodi_pagamento.sql.
--
-- 1. Credenziali dell'app REST di PayPal dell'ente (Client ID e Secret, Sandbox o Live) in private.dextera_ente_paypal: il Secret arriva
--    qui già cifrato dalla Edge Function dextera-paypal-connect (AES-GCM con il segreto PAYPAL_CHIAVE, che sta solo nelle Edge Functions):
--    il database non lo vede mai in chiaro. La tabella non è leggibile dall'API; la usano solo le Edge Functions con la chiave di servizio.
-- 2. Il collegamento crea sul conto dell'ente l'avviso dei pagamenti (webhook) verso dextera-paypal-webhook?ente=<id>.
-- 3. PayPal è usabile (private.offerta_metodi) se l'ente incassa, ha PayPal acceso nei metodi e collegato nella stessa modalità del
--    pagamento online di Dextera (Sandbox con «prova», Live con «vero»).
-- 4. Gli ordini PayPal stanno in dextera_pagamenti_online come le sessioni di Stripe (id «paypal_<ordine>», payment_intent
--    «paypal_<cattura>»): pagamento, rata pagata con la ricevuta, pagamento doppio e rimborso passano da dextera_stripe_evento.

begin;

-- ---------- 1. credenziali (solo testo cifrato) ----------
create table if not exists private.dextera_ente_paypal (
  ente           text primary key references public.dextera_enti (id) on delete cascade,
  client_id      text not null check (client_id ~ '^[A-Za-z0-9_-]{20,128}$'),
  secret_cifrato text not null check (char_length(secret_cifrato) between 40 and 600 and secret_cifrato ~ '^v1\.[A-Za-z0-9+/=]{16,40}\.[A-Za-z0-9+/=]+$'),
  live           boolean not null,
  webhook_id     text not null check (webhook_id ~ '^[A-Za-z0-9-]{5,64}$'),
  collegato_il   timestamptz not null default now(),
  collegato_da   uuid references auth.users (id) on delete set null
);
alter table private.dextera_ente_paypal enable row level security;
revoke all on private.dextera_ente_paypal from public, anon, authenticated;

-- ---------- 2. ordini PayPal accanto alle sessioni di Stripe ----------
alter table public.dextera_pagamenti_online drop constraint if exists dextera_pagamenti_online_id_check;
alter table public.dextera_pagamenti_online drop constraint if exists pagonline_id;
alter table public.dextera_pagamenti_online add constraint pagonline_id check (
  id ~ '^cs_(test|live)_[A-Za-z0-9]{10,200}$' or id ~ '^paypal_[A-Z0-9]{8,40}$');
alter table public.dextera_pagamenti_online drop constraint if exists dextera_pagamenti_online_url_check;
alter table public.dextera_pagamenti_online drop constraint if exists pagonline_url;
alter table public.dextera_pagamenti_online add constraint pagonline_url check (url is null or (char_length(url) <= 1000
  and (url ~ '^https://checkout\.stripe\.com/' or url ~ '^https://www\.(sandbox\.)?paypal\.com/')));
alter table public.dextera_pagamenti_online drop constraint if exists dextera_pagamenti_online_payment_intent_check;
alter table public.dextera_pagamenti_online drop constraint if exists pagonline_pi;
alter table public.dextera_pagamenti_online add constraint pagonline_pi check (payment_intent is null
  or payment_intent ~ '^pi_[A-Za-z0-9]{10,200}$' or payment_intent ~ '^paypal_[A-Z0-9]{8,40}$');
alter table public.dextera_pagamenti_online add column if not exists fornitore text
  generated always as (case when id like 'paypal\_%' then 'paypal' else 'stripe' end) stored;

-- ---------- 3. PayPal usabile ----------
create or replace function private.ente_paypal_ok(p_ente text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select e.incassa and private.online_modo() <> 'spento' and p.live = (private.online_modo() = 'vero')
                   from public.dextera_enti e join private.dextera_ente_paypal p on p.ente = e.id where e.id = p_ente), false)
$$;
revoke all on function private.ente_paypal_ok(text) from public, anon, authenticated;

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
                 when 'bonifico' then true else false end; -- Satispay: in arrivo
    end if;
    if ok then r := r || m; end if;
  end loop;
  return r;
end $$;
revoke all on function private.offerta_metodi(public.dextera_offerte) from public, anon, authenticated;

-- ---------- 4. gestionale: stato del collegamento ----------
create or replace function private.ente_paypal_json(p_ente text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when p.ente is null then jsonb_build_object('collegato', false, 'modo', private.online_modo())
    else jsonb_build_object('collegato', true, 'live', p.live, 'client', '…' || right(p.client_id, 6), 'collegato_il', p.collegato_il,
      'modo', private.online_modo(), 'modo_ok', private.online_modo() <> 'spento' and p.live = (private.online_modo() = 'vero')) end
  from (select 1) x left join private.dextera_ente_paypal p on p.ente = p_ente
$$;
revoke all on function private.ente_paypal_json(text) from public, anon, authenticated;

create or replace function interno.dextera_ente_pagamenti(p_ente text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := private.ente_puo(p_ente, 'pagamenti'); e public.dextera_enti;
begin
  select * into e from public.dextera_enti where id = p_ente;
  return jsonb_build_object('ente', e.id, 'incassa', e.incassa, 'metodi', e.metodi, 'bonifico', e.bonifico,
    'stripe_ok', private.ente_stripe_ok(e.id), 'paypal', private.ente_paypal_json(e.id),
    'pronti', jsonb_build_object('stripe', private.ente_stripe_ok(e.id), 'paypal', private.ente_paypal_ok(e.id), 'satispay', false, 'bonifico', true));
end $$;

-- ---------- 5. Edge Functions (solo con la chiave di servizio) ----------
-- credenziali cifrate dell'ente (dextera-paypal-checkout, dextera-paypal-webhook, dextera-paypal-connect per scollegare)
create or replace function interno.dextera_paypal_conto(p_ente text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((select jsonb_build_object('ente', p.ente, 'client_id', p.client_id, 'secret_cifrato', p.secret_cifrato, 'live', p.live,
    'webhook_id', p.webhook_id) from private.dextera_ente_paypal p where p.ente = p_ente), 'null'::jsonb)
$$;

-- salva o toglie il collegamento (dextera-paypal-connect, dopo aver controllato credenziali e permesso con il token di chi lo chiede)
create or replace function interno.dextera_paypal_salva(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare en text := p ->> 'ente'; da uuid := nullif(p ->> 'da', '')::uuid;
begin
  if not exists (select 1 from public.dextera_enti e where e.id = en) then raise exception 'ente non trovato' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  if coalesce((p ->> 'tolto')::boolean, false) then
    delete from private.dextera_ente_paypal where ente = en;
    perform private.registra('ente_dati', da, null, jsonb_build_object('ente', en, 'cosa', 'PayPal scollegato'));
    return jsonb_build_object('ok', true, 'collegato', false);
  end if;
  insert into private.dextera_ente_paypal (ente, client_id, secret_cifrato, live, webhook_id, collegato_il, collegato_da)
    values (en, p ->> 'client_id', p ->> 'secret_cifrato', (p ->> 'live')::boolean, p ->> 'webhook_id', now(), da)
    on conflict (ente) do update set client_id = excluded.client_id, secret_cifrato = excluded.secret_cifrato, live = excluded.live,
      webhook_id = excluded.webhook_id, collegato_il = now(), collegato_da = excluded.collegato_da;
  perform private.registra('ente_dati', da, null, jsonb_build_object('ente', en, 'cosa', 'PayPal collegato',
    'modo', case when (p ->> 'live')::boolean then 'Live' else 'Sandbox' end));
  return jsonb_build_object('ok', true, 'collegato', true);
end $$;

-- ---------- 6. lo studente paga una rata con PayPal ----------
create or replace function interno.dextera_rata_paypal(p_rata uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); r public.dextera_rate; i public.dextera_iscrizioni; o public.dextera_offerte; tot integer;
  ap public.dextera_pagamenti_online; en public.dextera_enti;
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  select * into r from public.dextera_rate where id = p_rata;
  select * into i from public.dextera_iscrizioni where id = r.iscrizione_id;
  if r.id is null or i.user_id is distinct from u then raise exception 'rata non trovata' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  if r.pagata_il is not null then raise exception 'rata già pagata' using errcode = 'P0001', hint = 'dextera_pagata'; end if;
  if i.stato not in ('attiva', 'sospesa') then raise exception 'iscrizione non attiva' using errcode = 'P0001', hint = 'dextera_stato'; end if;
  select * into o from public.dextera_offerte where id = i.offerta_id;
  select * into en from public.dextera_enti e where e.id = o.ente and e.incassa;
  if en.id is null or i.metodo is not null and i.metodo <> 'paypal' or not ('paypal' = any (private.offerta_metodi(o))) then
    raise exception 'pagamento con PayPal non previsto' using errcode = 'P0001', hint = 'dextera_metodo';
  end if;
  if (select count(*) from public.dextera_pagamenti_online p where p.user_id = u and p.creato_il > now() - interval '1 day') >= 20 then
    raise exception 'troppi tentativi di pagamento' using errcode = 'P0001', hint = 'dextera_troppi_pagamenti';
  end if;
  select count(*) into tot from public.dextera_rate where iscrizione_id = i.id;
  select * into ap from public.dextera_pagamenti_online p
    where p.rata_id = r.id and p.fornitore = 'paypal' and p.stato = 'aperto' and p.importo_cent = r.importo_cent
      and p.scade_il > now() + interval '5 minutes' and p.url is not null
    order by p.creato_il desc limit 1;
  return jsonb_build_object('rata', r.id, 'iscrizione', i.id, 'user_id', u, 'importo_cent', r.importo_cent, 'modo', private.online_modo(),
    'descrizione', left(o.nome || coalesce(' ' || o.anno, '') || case when tot > 1 then ' – rata ' || r.n || ' di ' || tot else '' end, 120),
    'ente', en.id, 'ente_nome', left(coalesce(en.intestazione, en.nome), 120),
    'aperta', case when ap.id is null then null else jsonb_build_object('id', ap.id, 'url', ap.url) end);
end $$;

-- ---------- 7. permessi e funzioni ponte ----------
do $$ declare f record; begin
  for f in select * from (values
      ('dextera_ente_pagamenti', 'p_ente text', 'stable', 'select interno.dextera_ente_pagamenti($1)', 'authenticated'),
      ('dextera_rata_paypal', 'p_rata uuid', 'stable', 'select interno.dextera_rata_paypal($1)', 'authenticated'),
      ('dextera_paypal_conto', 'p_ente text', 'stable', 'select interno.dextera_paypal_conto($1)', 'service_role'),
      ('dextera_paypal_salva', 'p jsonb', 'volatile', 'select interno.dextera_paypal_salva($1)', 'service_role')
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
