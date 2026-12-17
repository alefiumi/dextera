-- Dextera, v0.217.0 (chiesto dall'autore il 17/12/2026): offerte degli enti e prezzi speciali.
-- Da applicare dallo SQL Editor DOPO aver pubblicato l'app 0.217.0 (si può rieseguire).
--
-- 1. Prezzi speciali delle offerte (colonna dextera_offerte.prezzi: al massimo 10, ognuno {nome, cent, dal, al}): early bird, Black Friday,
--    Natale… Nel giorno della richiesta o dell'acquisto vale il prezzo speciale più basso fra quelli in corso (private.offerta_prezzo); chi
--    chiede l'iscrizione tiene il prezzo di quel giorno (dextera_iscrizioni.promo con il nome del prezzo speciale) e le rate si ridimensionano
--    (private.rate_scala). Per Dextera (🎓 Iscrizioni) e per gli enti.
-- 2. 🎓 Offerte dell'ente (scheda dell'ente, permesso dei pagamenti): l'ente crea e modifica le sue offerte (dextera_ente_vendite,
--    dextera_ente_vendita_salva), solo con le sue galassie (sue o comprate) e i suoi prodotti, e conferma o rifiuta le richieste
--    d'iscrizione alle sue offerte (dextera_ente_iscrizione_stato). Le regole e le notifiche sono quelle della segreteria (private.iscr_stato).
-- 3. Vetrina: dextera_vetrina_prezzi (anche senza account) dà prezzo del giorno, prezzo pieno e prezzo speciale delle offerte aperte con una
--    galassia. Acquisto immediato di una galassia: si apre solo a rata pagata (dextera_miei_percorsi).
-- Funzioni copiate e cambiate: dextera_iscrizione_richiedi, dextera_admin_iscrivi, dextera_admin_iscrizione_stato, dextera_acquista,
-- dextera_acquisti, dextera_mie_iscrizioni, dextera_miei_percorsi, dextera_admin_offerta_salva, private.offerta_json, private.iscr_rate_da_offerta.

begin;

alter table public.dextera_offerte add column if not exists prezzi jsonb not null default '[]'::jsonb;
do $$ begin
  alter table public.dextera_offerte add constraint off_prezzi check (jsonb_typeof(prezzi) = 'array' and jsonb_array_length(prezzi) <= 10);
exception when duplicate_object then null; end $$;
alter table public.dextera_iscrizioni add column if not exists promo text;
do $$ begin
  alter table public.dextera_iscrizioni add constraint iscr_promo check (promo is null or char_length(promo) between 1 and 40);
exception when duplicate_object then null; end $$;

-- ---------- 1. prezzi speciali ----------
create or replace function private.prezzi_validi(r jsonb, base integer) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare x jsonb; o jsonb := '[]'::jsonb; n text; c integer; d1 date; d2 date;
begin
  if r is null or jsonb_typeof(r) = 'null' then return '[]'::jsonb; end if;
  if jsonb_typeof(r) <> 'array' then raise exception 'prezzi speciali non validi' using errcode = 'P0001', hint = 'dextera_prezzi'; end if;
  if jsonb_array_length(r) > 10 then raise exception 'al massimo 10 prezzi speciali' using errcode = 'P0001', hint = 'dextera_prezzi_troppi'; end if;
  for x in select v from jsonb_array_elements(r) v loop
    if jsonb_typeof(x) <> 'object' then raise exception 'prezzo speciale non valido' using errcode = 'P0001', hint = 'dextera_prezzi'; end if;
    begin n := regexp_replace(btrim(coalesce(x ->> 'nome', '')), '\s+', ' ', 'g'); c := (x ->> 'cent')::integer; d1 := (x ->> 'dal')::date; d2 := (x ->> 'al')::date;
    exception when others then raise exception 'prezzo speciale non valido' using errcode = 'P0001', hint = 'dextera_prezzi'; end;
    if char_length(n) not between 1 and 40 or c is null or d1 is null or d2 is null or d1 > d2 or d1 < date '2020-01-01' or d2 > date '2100-01-01' then
      raise exception 'prezzo speciale non valido' using errcode = 'P0001', hint = 'dextera_prezzi';
    end if;
    if c < 0 or c >= coalesce(base, 0) then raise exception 'il prezzo speciale deve essere più basso del prezzo' using errcode = 'P0001', hint = 'dextera_prezzi_alto'; end if;
    o := o || jsonb_build_object('nome', n, 'cent', c, 'dal', d1, 'al', d2);
  end loop;
  return coalesce((select jsonb_agg(v order by (v ->> 'dal')::date, (v ->> 'cent')::integer) from jsonb_array_elements(o) v), '[]'::jsonb);
end $$;

-- prezzo dell'offerta in un giorno: {cent, nome, al}; nome e al solo con un prezzo speciale (il più basso fra quelli in corso)
create or replace function private.offerta_prezzo(o public.dextera_offerte, g date) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce((select jsonb_build_object('cent', (x ->> 'cent')::integer, 'nome', x ->> 'nome', 'al', x ->> 'al')
      from jsonb_array_elements(coalesce(o.prezzi, '[]'::jsonb)) x
      where (x ->> 'dal')::date <= g and (x ->> 'al')::date >= g and (x ->> 'cent')::integer < o.prezzo_cent
      order by (x ->> 'cent')::integer, (x ->> 'al')::date limit 1),
    jsonb_build_object('cent', o.prezzo_cent, 'nome', null, 'al', null))
$$;

-- rate dell'offerta portate a un altro totale (prezzo speciale): stesse scadenze, importi in proporzione, il resto sull'ultima
create or replace function private.rate_scala(r jsonb, base integer, p integer) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare x jsonb; o jsonb := '[]'::jsonb; k integer := 0; n integer; s bigint := 0; imp integer; d date;
begin
  if p is null or p = base then return coalesce(r, '[]'::jsonb); end if;
  if p <= 0 then return '[]'::jsonb; end if;
  n := coalesce(jsonb_array_length(r), 0);
  select min((v ->> 'scadenza')::date) into d from jsonb_array_elements(coalesce(r, '[]'::jsonb)) v;
  if n = 0 or coalesce(base, 0) <= 0 then return jsonb_build_array(jsonb_build_object('importo_cent', p, 'scadenza', coalesce(d, current_date))); end if;
  for x in select v from jsonb_array_elements(r) v order by (v ->> 'scadenza')::date loop
    k := k + 1;
    imp := case when k < n then floor((x ->> 'importo_cent')::numeric * p / base)::integer else (p - s)::integer end;
    if imp < 1 then return jsonb_build_array(jsonb_build_object('importo_cent', p, 'scadenza', d)); end if;
    s := s + imp;
    o := o || jsonb_build_object('importo_cent', imp, 'scadenza', x ->> 'scadenza');
  end loop;
  return o;
end $$;

-- rate dell'iscrizione: con il prezzo fissato alla richiesta (prezzo speciale) se è più basso di quello del giorno della conferma
create or replace function private.iscr_rate_da_offerta(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare i public.dextera_iscrizioni; o public.dextera_offerte; x jsonb; k integer := 0; pz jsonb; p integer; pn text;
begin
  select * into i from public.dextera_iscrizioni where id = p_id;
  if exists (select 1 from public.dextera_rate where iscrizione_id = p_id) then return; end if;
  select * into o from public.dextera_offerte where id = i.offerta_id;
  pz := private.offerta_prezzo(o, private.oggi()); p := (pz ->> 'cent')::integer; pn := pz ->> 'nome';
  if i.promo is not null and i.prezzo_cent < p then p := i.prezzo_cent; pn := i.promo; end if;
  for x in select v from jsonb_array_elements(private.rate_scala(o.rate, o.prezzo_cent, p)) v order by (v ->> 'scadenza')::date loop
    k := k + 1;
    insert into public.dextera_rate (iscrizione_id, n, importo_cent, scadenza)
      values (p_id, k, (x ->> 'importo_cent')::integer, (x ->> 'scadenza')::date);
  end loop;
  update public.dextera_iscrizioni set prezzo_cent = p, promo = pn where id = p_id;
end $$;


-- ---------- offerte: scrittura comune (segreteria di Dextera e enti) ----------
create or replace function private.offerta_scrivi(p jsonb, u uuid, p_ente text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o public.dextera_offerte; pzs jsonb; pid uuid; prz integer; rt jsonb; cl uuid; pr text; af date; nuovo boolean; imm boolean;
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
  if cl is not null and not exists (select 1 from public.dextera_classi where id = cl) then raise exception 'classe non trovata' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  if pr is not null and not exists (select 1 from public.products where id = pr) then raise exception 'prodotto non trovato' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  nuovo := pid is null;
  if nuovo then
    insert into public.dextera_offerte (nome, anno, percorso, classe_id, prodotto, descrizione, istruzioni, prezzo_cent, rate, accesso_fino, aperta, archiviata, immediato, creata_da, prezzi, ente)
      values (btrim(p ->> 'nome'), nullif(btrim(coalesce(p ->> 'anno', '')), ''), nullif(p ->> 'percorso', ''), cl, pr,
              nullif(btrim(coalesce(p ->> 'descrizione', '')), ''), nullif(btrim(coalesce(p ->> 'istruzioni', '')), ''), prz, rt, af,
              coalesce((p ->> 'aperta')::boolean, false), coalesce((p ->> 'archiviata')::boolean, false), imm, u, pzs, p_ente)
      returning * into o;
  else
    update public.dextera_offerte set nome = btrim(p ->> 'nome'), anno = nullif(btrim(coalesce(p ->> 'anno', '')), ''),
        percorso = nullif(p ->> 'percorso', ''), classe_id = cl, prodotto = pr, descrizione = nullif(btrim(coalesce(p ->> 'descrizione', '')), ''),
        istruzioni = nullif(btrim(coalesce(p ->> 'istruzioni', '')), ''), prezzo_cent = prz, rate = rt, accesso_fino = af,
        aperta = coalesce((p ->> 'aperta')::boolean, false), archiviata = coalesce((p ->> 'archiviata')::boolean, false), immediato = imm, prezzi = pzs, aggiornata_il = now()
      where id = pid and (p_ente is null or ente = p_ente) returning * into o;
    if o.id is null then raise exception 'offerta non trovata' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  end if;
  perform private.registra('iscrizione', u, null, jsonb_build_object('cosa', case when nuovo then 'offerta creata' else 'offerta modificata' end,
    'nome', o.nome || coalesce(' ' || o.anno, '')));
  return private.offerta_json(o);
end $$;

create or replace function interno.dextera_admin_offerta_salva(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_segreteria();
begin
  return private.offerta_scrivi(p, u, null);
end $$;

create or replace function private.offerta_json(o public.dextera_offerte) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', o.id, 'nome', o.nome, 'anno', o.anno, 'percorso', o.percorso, 'classe_id', o.classe_id,
    'classe', (select c.nome from public.dextera_classi c where c.id = o.classe_id), 'prodotto', o.prodotto,
    'prodotto_nome', (select p.nome from public.products p where p.id = o.prodotto), 'descrizione', o.descrizione,
    'istruzioni', o.istruzioni, 'prezzo_cent', o.prezzo_cent, 'rate', o.rate, 'accesso_fino', o.accesso_fino, 'aperta', o.aperta,
    'archiviata', o.archiviata, 'creata_il', o.creata_il, 'immediato', o.immediato, 'ente', o.ente,
    'prezzi', o.prezzi, 'oggi', private.offerta_prezzo(o, private.oggi()),
    'richieste', (select count(*) from public.dextera_iscrizioni i where i.offerta_id = o.id and i.stato = 'richiesta'),
    'attive', (select count(*) from public.dextera_iscrizioni i where i.offerta_id = o.id and i.stato in ('attiva', 'sospesa')),
    'incassato_cent', (select coalesce(sum(r.importo_cent), 0) from public.dextera_rate r join public.dextera_iscrizioni i on i.id = r.iscrizione_id
                        where i.offerta_id = o.id and r.pagata_il is not null),
    'da_incassare_cent', (select coalesce(sum(r.importo_cent), 0) from public.dextera_rate r join public.dextera_iscrizioni i on i.id = r.iscrizione_id
                        where i.offerta_id = o.id and r.pagata_il is null and i.stato in ('attiva', 'sospesa')))
$$;

-- ---------- iscrizioni con il prezzo del giorno ----------
create or replace function interno.dextera_iscrizione_richiedi(p_offerta uuid, p_nota text default null) returns jsonb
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
  pz := private.offerta_prezzo(o, private.oggi()); -- prezzo del giorno della richiesta (anche speciale): resta a chi chiede
  insert into public.dextera_iscrizioni (user_id, offerta_id, stato, prezzo_cent, promo, nota_studente)
    values (u, p_offerta, 'richiesta', (pz ->> 'cent')::integer, pz ->> 'nome', nullif(left(btrim(coalesce(p_nota, '')), 300), '')) returning id into nid;
  perform private.registra('iscrizione', u, u, jsonb_build_object('cosa', 'richiesta dall''app', 'nome', o.nome || coalesce(' ' || o.anno, '')));
  return jsonb_build_object('id', nid);
end $$;

create or replace function interno.dextera_admin_iscrivi(p_user uuid, p_offerta uuid, p_nota text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_segreteria(); o public.dextera_offerte; nid uuid; pz jsonb;
begin
  if not exists (select 1 from auth.users where id = p_user) then raise exception 'utente non trovato' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  select * into o from public.dextera_offerte where id = p_offerta;
  if o.id is null then raise exception 'offerta non trovata' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  if exists (select 1 from public.dextera_iscrizioni where user_id = p_user and offerta_id = p_offerta and stato in ('richiesta', 'attiva', 'sospesa')) then
    raise exception 'già iscritto' using errcode = 'P0001', hint = 'dextera_iscritto';
  end if;
  pz := private.offerta_prezzo(o, private.oggi());
  insert into public.dextera_iscrizioni (user_id, offerta_id, stato, prezzo_cent, promo, nota, attivata_il, attivata_da)
    values (p_user, p_offerta, 'attiva', (pz ->> 'cent')::integer, pz ->> 'nome', nullif(left(btrim(coalesce(p_nota, '')), 500), ''), now(), u) returning id into nid;
  perform private.iscr_rate_da_offerta(nid);
  perform private.iscr_aggiorna(nid, u);
  perform private.registra('iscrizione', u, p_user, jsonb_build_object('cosa', 'iscritto', 'nome', o.nome || coalesce(' ' || o.anno, '')));
  perform private.notifica_iscr(p_user, 'Sei iscritto: ' || left(o.nome || coalesce(' ' || o.anno, ''), 100),
    'Rate e istruzioni per pagare in ⚙️ Impostazioni → Iscrizioni e pagamenti.', 'iscr:' || nid || ':attiva');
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
  pz := private.offerta_prezzo(o, private.oggi()); c := (pz ->> 'cent')::integer; -- prezzo speciale del giorno, se c'è
  if c <= 0 then raise exception 'offerta non disponibile' using errcode = 'P0001', hint = 'dextera_offerta_chiusa'; end if;
  insert into public.dextera_iscrizioni (user_id, offerta_id, stato, prezzo_cent, promo, nota, attivata_il, attivata_da)
    values (u, p_offerta, 'attiva', c, pz ->> 'nome', 'Acquisto dall''app', now(), u) returning id into nid;
  insert into public.dextera_rate (iscrizione_id, n, importo_cent, scadenza) values (nid, 1, c, private.oggi()) returning id into r;
  perform private.iscr_aggiorna(nid, u);
  perform private.registra('iscrizione', u, u, jsonb_build_object('cosa', 'acquisto dall''app', 'nome', o.nome || coalesce(' ' || o.anno, '')));
  return jsonb_build_object('iscrizione', nid, 'rata', r);
end $$;

create or replace function interno.dextera_acquisti() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  if private.online_modo() = 'spento' then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'nome', o.nome, 'anno', o.anno, 'prodotto', o.prodotto, 'prezzo_cent', (z.pz ->> 'cent')::integer,
      'prezzo_pieno', o.prezzo_cent, 'promo', z.pz ->> 'nome', 'promo_al', z.pz ->> 'al', 'percorso', o.percorso,
      'descrizione', o.descrizione) order by (z.pz ->> 'cent')::integer, o.nome)
    from public.dextera_offerte o cross join lateral (select private.offerta_prezzo(o, private.oggi()) pz) z where o.immediato and o.aperta and not o.archiviata and o.prodotto is not null and o.prezzo_cent > 0
      and (o.accesso_fino is null or o.accesso_fino >= private.oggi())), '[]'::jsonb);
end $$;

create or replace function interno.dextera_mie_iscrizioni() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid());
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  return jsonb_build_object(
    'iscrizioni', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'stato', i.stato, 'prezzo_cent', i.prezzo_cent, 'promo', i.promo,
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
        'prezzo_cent', (z.pz ->> 'cent')::integer, 'prezzo_pieno', o.prezzo_cent, 'promo', z.pz ->> 'nome', 'promo_al', z.pz ->> 'al',
        'rate', private.rate_scala(o.rate, o.prezzo_cent, (z.pz ->> 'cent')::integer), 'percorso', o.percorso, 'immediato', o.immediato, 'classe', (select c.nome from public.dextera_classi c where c.id = o.classe_id),
        'ente_incassa', (select e.nome from public.dextera_enti e where e.id = o.ente and e.incassa and not private.ente_stripe_ok(e.id)),
        'ente_online', (select e.nome from public.dextera_enti e where e.id = o.ente and private.ente_stripe_ok(e.id)))
      order by o.nome, o.anno)
      from public.dextera_offerte o cross join lateral (select private.offerta_prezzo(o, private.oggi()) pz) z where o.aperta and not o.archiviata
        and not exists (select 1 from public.dextera_iscrizioni i where i.user_id = u and i.offerta_id = o.id and i.stato in ('richiesta', 'attiva', 'sospesa'))), '[]'::jsonb));
end $$;

create or replace function interno.dextera_miei_percorsi() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); t boolean; s jsonb; v jsonb;
begin
  if u is null then return jsonb_build_object('tutti', false, 'percorsi', '[]'::jsonb, 'enti', '[]'::jsonb, 'solo', null, 'vetrina', '[]'::jsonb); end if;
  t := exists (select 1 from public.staff_role where user_id = u) or exists (select 1 from public.dextera_admin where user_id = u);
  if not t then
    with ids as (
      select m.ente_id id from public.dextera_ente_membri m join public.dextera_enti e on e.id = m.ente_id where m.user_id = u and private.ente_valido(e)
      union select st.ente_id from public.dextera_ente_staff st join public.dextera_enti e on e.id = st.ente_id where st.user_id = u and not e.archiviato),
    miei as (select e, private.ente_vista(e) vi from ids join public.dextera_enti e on e.id = ids.id)
    select (select jsonb_agg(distinct x.p) from (
              select jsonb_array_elements_text(private.ente_percorsi_aperti(miei.e)) p from miei
              union select jsonb_array_elements_text(miei.vi -> 'gratis') from miei) x),
           (select jsonb_agg(distinct y.p) from (select jsonb_array_elements_text(miei.vi -> 'vetrina_percorsi') p from miei) y)
      into s, v;
  end if;
  return jsonb_build_object(
    'tutti', t,
    'solo', s,
    'vetrina', coalesce(v, '[]'::jsonb),
    'percorsi', coalesce((select jsonb_agg(distinct x.p) from (
        select jsonb_array_elements_text(private.ente_percorsi_aperti(e)) p from public.dextera_ente_membri m join public.dextera_enti e on e.id = m.ente_id
          where m.user_id = u and private.ente_valido(e)
        union select jsonb_array_elements_text(private.ente_percorsi_aperti(e)) from public.dextera_ente_staff s join public.dextera_enti e on e.id = s.ente_id where s.user_id = u
        union select c.percorso from public.dextera_classe_studenti s join public.dextera_classi c on c.id = s.classe_id
          where s.user_id = u and not c.archiviata
        union select o.percorso from public.dextera_iscrizioni i join public.dextera_offerte o on o.id = i.offerta_id
          where i.user_id = u and i.stato = 'attiva' and o.percorso is not null
            -- acquisto immediato: la galassia si apre solo a rata pagata (chi lascia a metà il pagamento non la vede)
            and not (o.immediato and exists (select 1 from public.dextera_rate r where r.iscrizione_id = i.id and r.pagata_il is null))) x), '[]'::jsonb),
    'enti', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'nome', e.nome, 'valido', private.ente_valido(e),
        'percorsi', private.ente_percorsi_aperti(e), 'entrato_il', m.entrato_il, 'marchio', private.ente_marchio(e), 'vista', private.ente_vista(e)) order by e.nome)
      from public.dextera_ente_membri m join public.dextera_enti e on e.id = m.ente_id where m.user_id = u), '[]'::jsonb));
end $$;

-- ---------- conferma delle richieste: segreteria di Dextera ed ente ----------
create or replace function private.iscr_stato(p_id uuid, p_stato text, p_nota text, u uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare i public.dextera_iscrizioni; o public.dextera_offerte; ok boolean; nm text;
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
end $$;

create or replace function interno.dextera_admin_iscrizione_stato(p_id uuid, p_stato text, p_nota text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_segreteria();
begin
  perform private.iscr_stato(p_id, p_stato, p_nota, u);
  return interno.dextera_admin_iscrizione(p_id);
end $$;

-- ---------- 2. 🎓 offerte dell'ente ----------
-- galassie che l'ente può vendere: le sue (anche in bozza) e quelle comprate
create or replace function private.ente_galassie_vendibili(p_ente text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'nome', g.nome) order by g.nome), '[]'::jsonb) from (
    select x.e ->> 'id' id, coalesce(x.e -> 'dati' ->> 'nome', x.e ->> 'id') nome from jsonb_array_elements(private.righe_unite()) x(e)
      where x.e ->> 'ambito' = 'catalogo' and x.e -> 'dati' ->> 'ente' = p_ente and not coalesce((x.e ->> 'tolto')::boolean, false)
    union
    select p.percorso, coalesce((select x.e -> 'dati' ->> 'nome' from jsonb_array_elements(private.righe_unite()) x(e)
        where x.e ->> 'ambito' = 'catalogo' and x.e ->> 'id' = p.percorso limit 1), p.percorso)
      from public.dextera_ente_percorsi p where p.ente_id = p_ente) g
$$;

create or replace function interno.dextera_ente_vendite(p_ente text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := private.ente_puo(p_ente, 'pagamenti');
begin
  return jsonb_build_object(
    'offerte', coalesce((select jsonb_agg(private.offerta_json(o) order by o.archiviata, o.nome, o.anno) from public.dextera_offerte o
      where o.ente = p_ente and o.cestino_il is null), '[]'::jsonb),
    'galassie', private.ente_galassie_vendibili(p_ente),
    'prodotti', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'nome', p.nome) order by p.nome) from public.products p where p.ente = p_ente), '[]'::jsonb),
    'richieste', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'offerta', o.nome || coalesce(' ' || o.anno, ''), 'nome', coalesce(pr.username, '(senza nome)'),
        'nota', i.nota_studente, 'il', i.richiesta_il, 'prezzo_cent', i.prezzo_cent, 'promo', i.promo) order by i.richiesta_il)
      from public.dextera_iscrizioni i join public.dextera_offerte o on o.id = i.offerta_id left join public.profiles pr on pr.id = i.user_id
      where o.ente = p_ente and i.stato = 'richiesta'), '[]'::jsonb),
    'incassa', (select e.incassa from public.dextera_enti e where e.id = p_ente),
    'online', private.ente_stripe_ok(p_ente));
end $$;

create or replace function interno.dextera_ente_vendita_salva(p_ente text, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.ente_puo(p_ente, 'pagamenti'); pid uuid; g text; pr text; cl uuid;
begin
  if jsonb_typeof(coalesce(p, '{}'::jsonb)) <> 'object' then raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_offerta'; end if;
  begin pid := nullif(p ->> 'id', '')::uuid; exception when others then raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_offerta'; end;
  if pid is not null then
    select classe_id into cl from public.dextera_offerte where id = pid and ente = p_ente;
    if not found then raise exception 'offerta di altri' using errcode = 'P0001', hint = 'dextera_offerta_ente'; end if;
  end if;
  g := nullif(p ->> 'percorso', '');
  if g is not null and not exists (select 1 from jsonb_array_elements(private.ente_galassie_vendibili(p_ente)) x where x ->> 'id' = g) then
    raise exception 'galassia non dell''ente' using errcode = 'P0001', hint = 'dextera_offerta_galassia';
  end if;
  pr := nullif(p ->> 'prodotto', '');
  if pr is not null and not exists (select 1 from public.products where id = pr and ente = p_ente) then
    raise exception 'prodotto di altri' using errcode = 'P0001', hint = 'dextera_prodotto_ente';
  end if;
  -- la classe la collega lo staff di Dextera: l'ente non la cambia
  perform private.offerta_scrivi(p || jsonb_build_object('classe_id', cl), u, p_ente);
  perform private.registra('ente_dati', u, null, jsonb_build_object('ente', p_ente, 'cosa', case when pid is null then 'offerta creata' else 'offerta modificata' end));
  return interno.dextera_ente_vendite(p_ente);
end $$;

create or replace function interno.dextera_ente_iscrizione_stato(p_ente text, p_id uuid, p_stato text, p_nota text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.ente_puo(p_ente, 'pagamenti');
begin
  if not exists (select 1 from public.dextera_iscrizioni i join public.dextera_offerte o on o.id = i.offerta_id where i.id = p_id and o.ente = p_ente) then
    raise exception 'iscrizione non trovata' using errcode = 'P0001', hint = 'dextera_trovata';
  end if;
  if p_stato not in ('attiva', 'rifiutata') then raise exception 'cambio di stato non ammesso' using errcode = 'P0001', hint = 'dextera_stato'; end if;
  perform private.iscr_stato(p_id, p_stato, p_nota, u);
  return interno.dextera_ente_vendite(p_ente);
end $$;

-- ---------- 3. prezzi per la vetrina (anche senza account) ----------
create or replace function interno.dextera_vetrina_prezzi() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'percorso', o.percorso, 'nome', o.nome, 'anno', o.anno,
      'prezzo_cent', (z.pz ->> 'cent')::integer, 'prezzo_pieno', o.prezzo_cent, 'promo', z.pz ->> 'nome', 'promo_al', z.pz ->> 'al',
      'rate', jsonb_array_length(o.rate), 'immediato', o.immediato and o.prodotto is not null and private.online_modo() <> 'spento'
        and (o.ente is null or not exists (select 1 from public.dextera_enti e where e.id = o.ente and e.incassa) or private.ente_stripe_ok(o.ente)))
    order by o.percorso, (z.pz ->> 'cent')::integer), '[]'::jsonb)
  from public.dextera_offerte o cross join lateral (select private.offerta_prezzo(o, private.oggi()) pz) z
  where o.aperta and not o.archiviata and o.cestino_il is null and o.percorso is not null
    and (o.accesso_fino is null or o.accesso_fino >= private.oggi())
$$;

revoke all on function private.prezzi_validi(jsonb, integer), private.offerta_prezzo(public.dextera_offerte, date), private.rate_scala(jsonb, integer, integer),
  private.offerta_scrivi(jsonb, uuid, text), private.iscr_stato(uuid, text, text, uuid), private.ente_galassie_vendibili(text) from public, anon, authenticated;

-- ---------- permessi e funzioni ponte ----------
do $$ declare f record; begin
  for f in select * from (values
      ('dextera_ente_vendite', 'p_ente text', 'stable', 'select interno.dextera_ente_vendite($1)', 'authenticated'),
      ('dextera_ente_vendita_salva', 'p_ente text, p jsonb', 'volatile', 'select interno.dextera_ente_vendita_salva($1, $2)', 'authenticated'),
      ('dextera_ente_iscrizione_stato', 'p_ente text, p_id uuid, p_stato text, p_nota text default null', 'volatile', 'select interno.dextera_ente_iscrizione_stato($1, $2, $3, $4)', 'authenticated')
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
-- prezzi della vetrina: anche per chi non ha l'account
revoke all on function interno.dextera_vetrina_prezzi() from public, anon, authenticated, service_role;
grant execute on function interno.dextera_vetrina_prezzi() to anon, authenticated;
create or replace function public.dextera_vetrina_prezzi() returns jsonb language sql stable security invoker set search_path = '' as 'select interno.dextera_vetrina_prezzi()';
comment on function public.dextera_vetrina_prezzi is 'Funzione ponte: chiama interno.dextera_vetrina_prezzi (security definer, non esposta dall''API).';
revoke all on function public.dextera_vetrina_prezzi() from public, anon, authenticated, service_role;
grant execute on function public.dextera_vetrina_prezzi() to anon, authenticated;

commit;

notify pgrst, 'reload schema';
