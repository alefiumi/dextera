-- Dextera, v0.218.0 (chiesto dall'autore il 17/12/2026): metodi di pagamento dell'ente e delle offerte, sconti per metodo.
-- Da applicare dallo SQL Editor DOPO aver pubblicato l'app 0.218.0 (si può rieseguire). Serve 20270205090000_dextera_enti_offerte_prezzi.sql.
--
-- 1. Metodi dell'ente (dextera_enti.metodi {stripe, paypal, satispay, bonifico}, dati del bonifico in dextera_enti.bonifico {iban,
--    intestatario, banca, causale}): li sceglie chi ha il permesso dei pagamenti (dextera_ente_pagamenti, dextera_ente_pagamenti_salva).
--    PayPal e Satispay si possono già scegliere ma non si usano finché non c'è il loro collegamento (rilasci successivi).
-- 2. Metodi dell'offerta (dextera_offerte.metodi, null = tutti quelli dell'ente): private.offerta_metodi dà quelli usabili oggi.
-- 3. Prezzi speciali per metodo ({…, metodo: tutti|stripe|paypal|satispay|bonifico, pct}): «bonifico entro fine anno −10%». Lo studente
--    sceglie il metodo quando chiede l'iscrizione (dextera_iscrizioni.metodo) e tiene il prezzo di quel metodo; chi ha scelto il bonifico
--    non paga online (dextera_rata_online); l'acquisto immediato è con la carta (Stripe).

begin;

alter table public.dextera_enti add column if not exists metodi jsonb not null default '{"stripe": true, "bonifico": true}'::jsonb;
alter table public.dextera_enti add column if not exists bonifico jsonb not null default '{}'::jsonb;
do $$ begin
  alter table public.dextera_enti add constraint enti_metodi check (jsonb_typeof(metodi) = 'object' and jsonb_typeof(bonifico) = 'object' and pg_column_size(bonifico) < 2000);
exception when duplicate_object then null; end $$;
alter table public.dextera_offerte add column if not exists metodi text[];
do $$ begin
  alter table public.dextera_offerte add constraint off_metodi check (metodi is null or (cardinality(metodi) between 1 and 4 and metodi <@ array['stripe', 'paypal', 'satispay', 'bonifico']));
exception when duplicate_object then null; end $$;
alter table public.dextera_iscrizioni add column if not exists metodo text;
do $$ begin
  alter table public.dextera_iscrizioni add constraint iscr_metodo check (metodo is null or metodo in ('stripe', 'paypal', 'satispay', 'bonifico'));
exception when duplicate_object then null; end $$;

-- ---------- prezzi speciali per metodo ----------
create or replace function private.prezzi_validi(r jsonb, base integer) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare x jsonb; o jsonb := '[]'::jsonb; n text; c integer; d1 date; d2 date; m text; pc integer;
begin
  if r is null or jsonb_typeof(r) = 'null' then return '[]'::jsonb; end if;
  if jsonb_typeof(r) <> 'array' then raise exception 'prezzi speciali non validi' using errcode = 'P0001', hint = 'dextera_prezzi'; end if;
  if jsonb_array_length(r) > 10 then raise exception 'al massimo 10 prezzi speciali' using errcode = 'P0001', hint = 'dextera_prezzi_troppi'; end if;
  for x in select v from jsonb_array_elements(r) v loop
    if jsonb_typeof(x) <> 'object' then raise exception 'prezzo speciale non valido' using errcode = 'P0001', hint = 'dextera_prezzi'; end if;
    begin n := regexp_replace(btrim(coalesce(x ->> 'nome', '')), '\s+', ' ', 'g'); c := (x ->> 'cent')::integer; d1 := (x ->> 'dal')::date; d2 := (x ->> 'al')::date;
      m := coalesce(nullif(x ->> 'metodo', ''), 'tutti'); pc := nullif(x ->> 'pct', '')::integer;
    exception when others then raise exception 'prezzo speciale non valido' using errcode = 'P0001', hint = 'dextera_prezzi'; end;
    if m not in ('tutti', 'stripe', 'paypal', 'satispay', 'bonifico') then raise exception 'metodo non valido' using errcode = 'P0001', hint = 'dextera_metodo'; end if;
    -- sconto in percentuale (v0.218.0): il prezzo si calcola qui dal prezzo dell'offerta
    if pc is not null then
      if pc not between 1 and 90 then raise exception 'sconto non valido' using errcode = 'P0001', hint = 'dextera_prezzi_pct'; end if;
      c := round(coalesce(base, 0) * (100 - pc) / 100.0)::integer;
    end if;
    if char_length(n) not between 1 and 40 or c is null or d1 is null or d2 is null or d1 > d2 or d1 < date '2020-01-01' or d2 > date '2100-01-01' then
      raise exception 'prezzo speciale non valido' using errcode = 'P0001', hint = 'dextera_prezzi';
    end if;
    if c < 0 or c >= coalesce(base, 0) then raise exception 'il prezzo speciale deve essere più basso del prezzo' using errcode = 'P0001', hint = 'dextera_prezzi_alto'; end if;
    o := o || (jsonb_build_object('nome', n, 'cent', c, 'dal', d1, 'al', d2, 'metodo', m) || case when pc is null then '{}'::jsonb else jsonb_build_object('pct', pc) end);
  end loop;
  return coalesce((select jsonb_agg(v order by (v ->> 'dal')::date, (v ->> 'cent')::integer) from jsonb_array_elements(o) v), '[]'::jsonb);
end $$;

-- prezzo dell'offerta in un giorno per un metodo (null: solo i prezzi speciali validi per tutti i metodi)
drop function if exists private.offerta_prezzo(public.dextera_offerte, date);
create or replace function private.offerta_prezzo(o public.dextera_offerte, g date, m text default null) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce((select jsonb_build_object('cent', (x ->> 'cent')::integer, 'nome', x ->> 'nome', 'al', x ->> 'al')
      from jsonb_array_elements(coalesce(o.prezzi, '[]'::jsonb)) x
      where (x ->> 'dal')::date <= g and (x ->> 'al')::date >= g and (x ->> 'cent')::integer < o.prezzo_cent
        and coalesce(x ->> 'metodo', 'tutti') in ('tutti', coalesce(m, 'tutti'))
      order by (x ->> 'cent')::integer, (x ->> 'al')::date limit 1),
    jsonb_build_object('cent', o.prezzo_cent, 'nome', null, 'al', null))
$$;

-- metodi con cui oggi si paga un'offerta: quelli dell'offerta (null = tutti), accesi dall'ente e collegati.
-- Offerte di Dextera (o di un ente che non incassa): online con Stripe di Dextera se acceso, bonifico (istruzioni dell'offerta).
create or replace function private.offerta_metodi(o public.dextera_offerte) returns text[]
language plpgsql stable security definer set search_path = '' as $$
declare e public.dextera_enti; r text[] := '{}'; m text; ok boolean;
begin
  select * into e from public.dextera_enti where id = o.ente and incassa;
  foreach m in array array['stripe', 'paypal', 'satispay', 'bonifico'] loop
    if o.metodi is not null and not (m = any (o.metodi)) then continue; end if;
    if e.id is null then ok := case m when 'stripe' then private.online_modo() <> 'spento' when 'bonifico' then true else false end;
    else ok := coalesce((e.metodi ->> m)::boolean, false)
      and case m when 'stripe' then private.ente_stripe_ok(e.id) when 'bonifico' then true else false end; -- PayPal e Satispay: in arrivo
    end if;
    if ok then r := r || m; end if;
  end loop;
  return r;
end $$;

-- prezzo di oggi per ogni metodo usabile: [{metodo, cent, nome, al}]
create or replace function private.offerta_prezzi_metodi(o public.dextera_offerte) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('metodo', m) || private.offerta_prezzo(o, private.oggi(), m) order by k), '[]'::jsonb)
  from unnest(private.offerta_metodi(o)) with ordinality t(m, k)
$$;

-- dati del bonifico dell'ente che incassa (per chi paga con il bonifico)
create or replace function private.ente_bonifico(p_ente text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when e.id is null or coalesce(e.bonifico ->> 'iban', '') = '' then null
    else jsonb_build_object('iban', e.bonifico ->> 'iban', 'intestatario', coalesce(nullif(e.bonifico ->> 'intestatario', ''), e.intestazione, e.nome),
      'banca', nullif(e.bonifico ->> 'banca', ''), 'causale', nullif(e.bonifico ->> 'causale', '')) end
  from (select 1) x left join public.dextera_enti e on e.id = p_ente and e.incassa
$$;

create or replace function private.iscr_rate_da_offerta(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare i public.dextera_iscrizioni; o public.dextera_offerte; x jsonb; k integer := 0; pz jsonb; p integer; pn text;
begin
  select * into i from public.dextera_iscrizioni where id = p_id;
  if exists (select 1 from public.dextera_rate where iscrizione_id = p_id) then return; end if;
  select * into o from public.dextera_offerte where id = i.offerta_id;
  pz := private.offerta_prezzo(o, private.oggi(), i.metodo); p := (pz ->> 'cent')::integer; pn := pz ->> 'nome';
  if i.promo is not null and i.prezzo_cent < p then p := i.prezzo_cent; pn := i.promo; end if;
  for x in select v from jsonb_array_elements(private.rate_scala(o.rate, o.prezzo_cent, p)) v order by (v ->> 'scadenza')::date loop
    k := k + 1;
    insert into public.dextera_rate (iscrizione_id, n, importo_cent, scadenza)
      values (p_id, k, (x ->> 'importo_cent')::integer, (x ->> 'scadenza')::date);
  end loop;
  update public.dextera_iscrizioni set prezzo_cent = p, promo = pn where id = p_id;
end $$;

-- ---------- offerte e iscrizioni con il metodo ----------
create or replace function private.offerta_json(o public.dextera_offerte) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', o.id, 'nome', o.nome, 'anno', o.anno, 'percorso', o.percorso, 'classe_id', o.classe_id,
    'classe', (select c.nome from public.dextera_classi c where c.id = o.classe_id), 'prodotto', o.prodotto,
    'prodotto_nome', (select p.nome from public.products p where p.id = o.prodotto), 'descrizione', o.descrizione,
    'istruzioni', o.istruzioni, 'prezzo_cent', o.prezzo_cent, 'rate', o.rate, 'accesso_fino', o.accesso_fino, 'aperta', o.aperta,
    'archiviata', o.archiviata, 'creata_il', o.creata_il, 'immediato', o.immediato, 'ente', o.ente,
    'prezzi', o.prezzi, 'oggi', private.offerta_prezzo(o, private.oggi()), 'metodi', o.metodi, 'metodi_ok', private.offerta_metodi(o),
    'richieste', (select count(*) from public.dextera_iscrizioni i where i.offerta_id = o.id and i.stato = 'richiesta'),
    'attive', (select count(*) from public.dextera_iscrizioni i where i.offerta_id = o.id and i.stato in ('attiva', 'sospesa')),
    'incassato_cent', (select coalesce(sum(r.importo_cent), 0) from public.dextera_rate r join public.dextera_iscrizioni i on i.id = r.iscrizione_id
                        where i.offerta_id = o.id and r.pagata_il is not null),
    'da_incassare_cent', (select coalesce(sum(r.importo_cent), 0) from public.dextera_rate r join public.dextera_iscrizioni i on i.id = r.iscrizione_id
                        where i.offerta_id = o.id and r.pagata_il is null and i.stato in ('attiva', 'sospesa')))
$$;

create or replace function private.offerta_scrivi(p jsonb, u uuid, p_ente text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o public.dextera_offerte; pzs jsonb; mt text[]; ma text[]; pid uuid; prz integer; rt jsonb; cl uuid; pr text; af date; nuovo boolean; imm boolean;
begin
  if jsonb_typeof(coalesce(p, '{}'::jsonb)) <> 'object' then raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_offerta'; end if;
  begin
    pid := nullif(p ->> 'id', '')::uuid; prz := coalesce(nullif(p ->> 'prezzo_cent', '')::integer, 0);
    cl := nullif(p ->> 'classe_id', '')::uuid; af := nullif(p ->> 'accesso_fino', '')::date;
  exception when others then raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_offerta'; end;
  pr := nullif(p ->> 'prodotto', '');
  if nullif(btrim(coalesce(p ->> 'nome', '')), '') is null then raise exception 'manca il nome' using errcode = 'P0001', hint = 'dextera_offerta_nome'; end if;
  if prz < 0 or prz > 10000000 then raise exception 'prezzo non valido' using errcode = 'P0001', hint = 'dextera_prezzo'; end if;
  imm := coalesce((p ->> 'immediato')::boolean, false);
  -- acquisto immediato (v0.166.0): serve un prodotto e un prezzo; una sola rata, pagata online al momento dell'acquisto
  if imm and (pr is null or prz <= 0) then raise exception 'acquisto immediato senza prodotto o prezzo' using errcode = 'P0001', hint = 'dextera_immediato'; end if;
  if imm then rt := jsonb_build_array(jsonb_build_object('importo_cent', prz, 'scadenza', private.oggi()));
  else rt := private.rate_valide(p -> 'rate', prz);
  end if;
  if prz > 0 and jsonb_array_length(rt) = 0 then raise exception 'servono le rate' using errcode = 'P0001', hint = 'dextera_rate_somma'; end if;
  pzs := private.prezzi_validi(p -> 'prezzi', prz);
  -- v0.218.0: metodi dell'offerta (null = tutti quelli dell'ente); per un ente solo fra quelli che ha acceso
  if jsonb_typeof(p -> 'metodi') = 'array' then
    select array_agg(distinct v) into mt from jsonb_array_elements_text(p -> 'metodi') v;
    if mt is null or not (mt <@ array['stripe', 'paypal', 'satispay', 'bonifico']) then raise exception 'metodi non validi' using errcode = 'P0001', hint = 'dextera_metodo'; end if;
    if p_ente is not null then
      select array_agg(k) into ma from public.dextera_enti e, jsonb_each_text(e.metodi) j(k, v) where e.id = p_ente and v = 'true';
      if not (mt <@ coalesce(ma, '{}')) then raise exception 'metodo spento nell''ente' using errcode = 'P0001', hint = 'dextera_metodo_ente'; end if;
    end if;
    if imm and not ('stripe' = any (mt)) then raise exception 'acquisto immediato senza carta' using errcode = 'P0001', hint = 'dextera_immediato_carta'; end if;
  end if;
  if cl is not null and not exists (select 1 from public.dextera_classi where id = cl) then raise exception 'classe non trovata' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  if pr is not null and not exists (select 1 from public.products where id = pr) then raise exception 'prodotto non trovato' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  nuovo := pid is null;
  if nuovo then
    insert into public.dextera_offerte (nome, anno, percorso, classe_id, prodotto, descrizione, istruzioni, prezzo_cent, rate, accesso_fino, aperta, archiviata, immediato, creata_da, prezzi, ente, metodi)
      values (btrim(p ->> 'nome'), nullif(btrim(coalesce(p ->> 'anno', '')), ''), nullif(p ->> 'percorso', ''), cl, pr,
              nullif(btrim(coalesce(p ->> 'descrizione', '')), ''), nullif(btrim(coalesce(p ->> 'istruzioni', '')), ''), prz, rt, af,
              coalesce((p ->> 'aperta')::boolean, false), coalesce((p ->> 'archiviata')::boolean, false), imm, u, pzs, p_ente, mt)
      returning * into o;
  else
    update public.dextera_offerte set nome = btrim(p ->> 'nome'), anno = nullif(btrim(coalesce(p ->> 'anno', '')), ''),
        percorso = nullif(p ->> 'percorso', ''), classe_id = cl, prodotto = pr, descrizione = nullif(btrim(coalesce(p ->> 'descrizione', '')), ''),
        istruzioni = nullif(btrim(coalesce(p ->> 'istruzioni', '')), ''), prezzo_cent = prz, rate = rt, accesso_fino = af,
        aperta = coalesce((p ->> 'aperta')::boolean, false), archiviata = coalesce((p ->> 'archiviata')::boolean, false), immediato = imm, prezzi = pzs, metodi = mt, aggiornata_il = now()
      where id = pid and (p_ente is null or ente = p_ente) returning * into o;
    if o.id is null then raise exception 'offerta non trovata' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  end if;
  perform private.registra('iscrizione', u, null, jsonb_build_object('cosa', case when nuovo then 'offerta creata' else 'offerta modificata' end,
    'nome', o.nome || coalesce(' ' || o.anno, '')));
  return private.offerta_json(o);
end $$;

drop function if exists public.dextera_iscrizione_richiedi(uuid, text);
drop function if exists interno.dextera_iscrizione_richiedi(uuid, text);
create or replace function interno.dextera_iscrizione_richiedi(p_offerta uuid, p_nota text default null, p_metodo text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); o public.dextera_offerte; nid uuid; pz jsonb;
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
  -- v0.218.0: il metodo scelto (fra quelli dell'offerta) decide il prezzo speciale; senza scelta, quelli validi per tutti
  if p_metodo is not null and not (p_metodo = any (private.offerta_metodi(o))) then
    raise exception 'metodo non disponibile' using errcode = 'P0001', hint = 'dextera_metodo';
  end if;
  pz := private.offerta_prezzo(o, private.oggi(), p_metodo); -- prezzo del giorno della richiesta (anche speciale): resta a chi chiede
  insert into public.dextera_iscrizioni (user_id, offerta_id, stato, prezzo_cent, promo, metodo, nota_studente)
    values (u, p_offerta, 'richiesta', (pz ->> 'cent')::integer, pz ->> 'nome', p_metodo, nullif(left(btrim(coalesce(p_nota, '')), 300), '')) returning id into nid;
  perform private.registra('iscrizione', u, u, jsonb_build_object('cosa', 'richiesta dall''app', 'nome', o.nome || coalesce(' ' || o.anno, '')));
  return jsonb_build_object('id', nid);
end $$;

create or replace function interno.dextera_acquista(p_offerta uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); o public.dextera_offerte; i public.dextera_iscrizioni; nid uuid; r uuid; pz jsonb; c integer;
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
  if not ('stripe' = any (private.offerta_metodi(o))) then raise exception 'niente carta per questa offerta' using errcode = 'P0001', hint = 'dextera_metodo'; end if;
  pz := private.offerta_prezzo(o, private.oggi(), 'stripe'); c := (pz ->> 'cent')::integer; -- prezzo speciale del giorno con la carta, se c'è
  if c <= 0 then raise exception 'offerta non disponibile' using errcode = 'P0001', hint = 'dextera_offerta_chiusa'; end if;
  insert into public.dextera_iscrizioni (user_id, offerta_id, stato, prezzo_cent, promo, metodo, nota, attivata_il, attivata_da)
    values (u, p_offerta, 'attiva', c, pz ->> 'nome', 'stripe', 'Acquisto dall''app', now(), u) returning id into nid;
  insert into public.dextera_rate (iscrizione_id, n, importo_cent, scadenza) values (nid, 1, c, private.oggi()) returning id into r;
  perform private.iscr_aggiorna(nid, u);
  perform private.registra('iscrizione', u, u, jsonb_build_object('cosa', 'acquisto dall''app', 'nome', o.nome || coalesce(' ' || o.anno, '')));
  return jsonb_build_object('iscrizione', nid, 'rata', r);
end $$;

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
  -- v0.218.0: chi ha scelto un altro metodo (bonifico con lo sconto) non paga con la carta; né se l'offerta non lo prevede più
  if i.metodo is not null and i.metodo <> 'stripe' or not ('stripe' = any (private.offerta_metodi(o))) then
    raise exception 'pagamento con la carta non previsto' using errcode = 'P0001', hint = 'dextera_metodo';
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

create or replace function interno.dextera_mie_iscrizioni() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid());
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  return jsonb_build_object(
    'iscrizioni', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'stato', i.stato, 'prezzo_cent', i.prezzo_cent, 'promo', i.promo, 'metodo', i.metodo,
        'richiesta_il', i.richiesta_il, 'attivata_il', i.attivata_il, 'nota_studente', i.nota_studente,
        'offerta', jsonb_build_object('id', o.id, 'nome', o.nome, 'anno', o.anno, 'descrizione', o.descrizione, 'istruzioni', o.istruzioni,
                                      'accesso_fino', o.accesso_fino, 'classe', (select c.nome from public.dextera_classi c where c.id = o.classe_id),
                                      'ente_incassa', (select e.nome from public.dextera_enti e where e.id = o.ente and e.incassa and not private.ente_stripe_ok(e.id)),
                                      'ente_online', (select e.nome from public.dextera_enti e where e.id = o.ente and private.ente_stripe_ok(e.id)),
                                      'metodi_ok', private.offerta_metodi(o), 'bonifico', private.ente_bonifico(o.ente)),
        'rate', private.rate_json(i.id),
        'ricevute', coalesce((select jsonb_agg(private.ricevuta_json(q) order by q.emessa_il) from public.dextera_ricevute q
                              where q.iscrizione_id = i.id), '[]'::jsonb))
      order by (i.stato in ('richiesta', 'attiva', 'sospesa')) desc, i.richiesta_il desc)
      from public.dextera_iscrizioni i join public.dextera_offerte o on o.id = i.offerta_id where i.user_id = u and i.stato <> 'rifiutata'), '[]'::jsonb),
    'offerte', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'nome', o.nome, 'anno', o.anno, 'descrizione', o.descrizione,
        'prezzo_cent', (z.pz ->> 'cent')::integer, 'prezzo_pieno', o.prezzo_cent, 'promo', z.pz ->> 'nome', 'promo_al', z.pz ->> 'al',
        'rate', private.rate_scala(o.rate, o.prezzo_cent, (z.pz ->> 'cent')::integer), 'percorso', o.percorso, 'immediato', o.immediato, 'classe', (select c.nome from public.dextera_classi c where c.id = o.classe_id),
        'ente_incassa', (select e.nome from public.dextera_enti e where e.id = o.ente and e.incassa and not private.ente_stripe_ok(e.id)),
        'ente_online', (select e.nome from public.dextera_enti e where e.id = o.ente and private.ente_stripe_ok(e.id)),
        'metodi', private.offerta_prezzi_metodi(o), 'bonifico', private.ente_bonifico(o.ente))
      order by o.nome, o.anno)
      from public.dextera_offerte o cross join lateral (select private.offerta_prezzo(o, private.oggi()) pz) z where o.aperta and not o.archiviata
        and not exists (select 1 from public.dextera_iscrizioni i where i.user_id = u and i.offerta_id = o.id and i.stato in ('richiesta', 'attiva', 'sospesa'))), '[]'::jsonb));
end $$;

create or replace function interno.dextera_vetrina_prezzi() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'percorso', o.percorso, 'nome', o.nome, 'anno', o.anno,
      'prezzo_cent', (z.pz ->> 'cent')::integer, 'prezzo_pieno', o.prezzo_cent, 'promo', z.pz ->> 'nome', 'promo_al', z.pz ->> 'al',
      'rate', jsonb_array_length(o.rate), 'metodi', private.offerta_prezzi_metodi(o),
      'immediato', o.immediato and o.prodotto is not null and 'stripe' = any (private.offerta_metodi(o)))
    order by o.percorso, (z.pz ->> 'cent')::integer), '[]'::jsonb)
  from public.dextera_offerte o cross join lateral (select private.offerta_prezzo(o, private.oggi()) pz) z
  where o.aperta and not o.archiviata and o.cestino_il is null and o.percorso is not null
    and (o.accesso_fino is null or o.accesso_fino >= private.oggi())
$$;

-- ---------- metodi di pagamento dell'ente (gestionale, permesso dei pagamenti) ----------
create or replace function interno.dextera_ente_pagamenti(p_ente text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := private.ente_puo(p_ente, 'pagamenti'); e public.dextera_enti;
begin
  select * into e from public.dextera_enti where id = p_ente;
  return jsonb_build_object('ente', e.id, 'incassa', e.incassa, 'metodi', e.metodi, 'bonifico', e.bonifico,
    'stripe_ok', private.ente_stripe_ok(e.id), 'pronti', jsonb_build_object('stripe', private.ente_stripe_ok(e.id), 'paypal', false, 'satispay', false, 'bonifico', true));
end $$;

create or replace function interno.dextera_ente_pagamenti_salva(p_ente text, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.ente_puo(p_ente, 'pagamenti'); m jsonb := '{}'::jsonb; k text; b jsonb; iban text;
begin
  if jsonb_typeof(p -> 'metodi') <> 'object' then raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_metodo'; end if;
  foreach k in array array['stripe', 'paypal', 'satispay', 'bonifico'] loop
    m := m || jsonb_build_object(k, coalesce((p -> 'metodi' ->> k)::boolean, false));
  end loop;
  iban := upper(regexp_replace(coalesce(p -> 'bonifico' ->> 'iban', ''), '\s', '', 'g'));
  if iban <> '' and iban !~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$' then raise exception 'IBAN non valido' using errcode = 'P0001', hint = 'dextera_iban'; end if;
  if (m ->> 'bonifico')::boolean and iban = '' then raise exception 'serve l''IBAN' using errcode = 'P0001', hint = 'dextera_iban'; end if;
  b := jsonb_strip_nulls(jsonb_build_object('iban', nullif(iban, ''),
    'intestatario', nullif(left(btrim(coalesce(p -> 'bonifico' ->> 'intestatario', '')), 120), ''),
    'banca', nullif(left(btrim(coalesce(p -> 'bonifico' ->> 'banca', '')), 120), ''),
    'causale', nullif(left(btrim(coalesce(p -> 'bonifico' ->> 'causale', '')), 200), '')));
  update public.dextera_enti set metodi = m, bonifico = b where id = p_ente;
  perform private.registra('ente_dati', u, null, jsonb_build_object('ente', p_ente, 'cosa', 'metodi di pagamento'));
  return interno.dextera_ente_pagamenti(p_ente);
end $$;

revoke all on function private.offerta_prezzo(public.dextera_offerte, date, text), private.offerta_metodi(public.dextera_offerte),
  private.offerta_prezzi_metodi(public.dextera_offerte), private.ente_bonifico(text) from public, anon, authenticated;

do $$ declare f record; begin
  for f in select * from (values
      ('dextera_ente_pagamenti', 'p_ente text', 'stable', 'select interno.dextera_ente_pagamenti($1)', 'authenticated'),
      ('dextera_ente_pagamenti_salva', 'p_ente text, p jsonb', 'volatile', 'select interno.dextera_ente_pagamenti_salva($1, $2)', 'authenticated'),
      ('dextera_iscrizione_richiedi', 'p_offerta uuid, p_nota text default null, p_metodo text default null', 'volatile', 'select interno.dextera_iscrizione_richiedi($1, $2, $3)', 'authenticated')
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
