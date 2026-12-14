-- Dextera: acquisto diretto dei pacchetti a pagamento (Dextera v0.166.0). Spiegazione in docs/pacchetti.md, «Acquisto diretto».
-- Da applicare dall'autore dallo SQL Editor DOPO aver pubblicato l'app 0.166.0 e dopo 20261228090000_dextera_pacchetti_vetrina.sql.
-- Si può rieseguire (in una transazione).
--
-- Decisione dell'autore (14/12/2026): «Acquisto diretto». Un'offerta di Iscrizioni e pagamenti può essere ad «acquisto immediato»: con un prodotto
-- e un prezzo, una sola rata. Nell'app la tessera chiusa di un pacchetto con quel prodotto mostra «Acquista · prezzo»: l'iscrizione nasce già
-- attiva (senza la conferma della segreteria) e si apre subito il pagamento di Stripe; pagata la rata, l'accesso al prodotto arriva come sempre
-- (private.iscr_aggiorna) e il pacchetto si apre.
--   dextera_offerte.immediato           nuova colonna (falso per tutte le offerte di oggi)
--   private.offerta_json, dextera_admin_offerta_salva   con «immediato» (serve prodotto e prezzo; la rata la fa il server)
--   dextera_acquisti()                  offerte ad acquisto immediato aperte, con prodotto e prezzo (vuoto se il pagamento online è spento)
--   dextera_acquista(offerta)           crea (o riusa) l'iscrizione attiva con una rata di oggi e dà la rata da pagare
--   dextera_admin_insoluti              senza gli acquisti lasciati a metà; private.acquisti_abbandonati() li cancella dopo 2 giorni (ogni notte)

begin;

alter table public.dextera_offerte add column if not exists immediato boolean not null default false;

create or replace function private.offerta_json(o public.dextera_offerte) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', o.id, 'nome', o.nome, 'anno', o.anno, 'percorso', o.percorso, 'classe_id', o.classe_id,
    'classe', (select c.nome from public.dextera_classi c where c.id = o.classe_id), 'prodotto', o.prodotto,
    'prodotto_nome', (select p.nome from public.products p where p.id = o.prodotto), 'descrizione', o.descrizione,
    'istruzioni', o.istruzioni, 'prezzo_cent', o.prezzo_cent, 'rate', o.rate, 'accesso_fino', o.accesso_fino, 'aperta', o.aperta,
    'archiviata', o.archiviata, 'creata_il', o.creata_il, 'immediato', o.immediato,
    'richieste', (select count(*) from public.dextera_iscrizioni i where i.offerta_id = o.id and i.stato = 'richiesta'),
    'attive', (select count(*) from public.dextera_iscrizioni i where i.offerta_id = o.id and i.stato in ('attiva', 'sospesa')),
    'incassato_cent', (select coalesce(sum(r.importo_cent), 0) from public.dextera_rate r join public.dextera_iscrizioni i on i.id = r.iscrizione_id
                        where i.offerta_id = o.id and r.pagata_il is not null),
    'da_incassare_cent', (select coalesce(sum(r.importo_cent), 0) from public.dextera_rate r join public.dextera_iscrizioni i on i.id = r.iscrizione_id
                        where i.offerta_id = o.id and r.pagata_il is null and i.stato in ('attiva', 'sospesa')))
$$;

create or replace function interno.dextera_admin_offerta_salva(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_segreteria(); o public.dextera_offerte; pid uuid; prz integer; rt jsonb; cl uuid; pr text; af date; nuovo boolean; imm boolean;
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
  if cl is not null and not exists (select 1 from public.dextera_classi where id = cl) then raise exception 'classe non trovata' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  if pr is not null and not exists (select 1 from public.products where id = pr) then raise exception 'prodotto non trovato' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  nuovo := pid is null;
  if nuovo then
    insert into public.dextera_offerte (nome, anno, percorso, classe_id, prodotto, descrizione, istruzioni, prezzo_cent, rate, accesso_fino, aperta, archiviata, immediato, creata_da)
      values (btrim(p ->> 'nome'), nullif(btrim(coalesce(p ->> 'anno', '')), ''), nullif(p ->> 'percorso', ''), cl, pr,
              nullif(btrim(coalesce(p ->> 'descrizione', '')), ''), nullif(btrim(coalesce(p ->> 'istruzioni', '')), ''), prz, rt, af,
              coalesce((p ->> 'aperta')::boolean, false), coalesce((p ->> 'archiviata')::boolean, false), imm, u)
      returning * into o;
  else
    update public.dextera_offerte set nome = btrim(p ->> 'nome'), anno = nullif(btrim(coalesce(p ->> 'anno', '')), ''),
        percorso = nullif(p ->> 'percorso', ''), classe_id = cl, prodotto = pr, descrizione = nullif(btrim(coalesce(p ->> 'descrizione', '')), ''),
        istruzioni = nullif(btrim(coalesce(p ->> 'istruzioni', '')), ''), prezzo_cent = prz, rate = rt, accesso_fino = af,
        aperta = coalesce((p ->> 'aperta')::boolean, false), archiviata = coalesce((p ->> 'archiviata')::boolean, false), immediato = imm, aggiornata_il = now()
      where id = pid returning * into o;
    if o.id is null then raise exception 'offerta non trovata' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  end if;
  perform private.registra('iscrizione', u, null, jsonb_build_object('cosa', case when nuovo then 'offerta creata' else 'offerta modificata' end,
    'nome', o.nome || coalesce(' ' || o.anno, '')));
  return private.offerta_json(o);
end $$;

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
    where r.pagata_il is null and r.scadenza < o and i.stato in ('attiva', 'sospesa')
      -- un acquisto immediato lasciato a metà (nessuna rata pagata) non è un debito: si cancella da solo dopo 2 giorni
      and not (f.immediato and not exists (select 1 from public.dextera_rate z where z.iscrizione_id = i.id and z.pagata_il is not null))), '[]'::jsonb);
end $$;

-- ---------- acquisti dall'app ----------
create or replace function interno.dextera_acquisti() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  if private.online_modo() = 'spento' then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'nome', o.nome, 'anno', o.anno, 'prodotto', o.prodotto, 'prezzo_cent', o.prezzo_cent,
      'descrizione', o.descrizione) order by o.prezzo_cent, o.nome)
    from public.dextera_offerte o where o.immediato and o.aperta and not o.archiviata and o.prodotto is not null and o.prezzo_cent > 0
      and (o.accesso_fino is null or o.accesso_fino >= private.oggi())), '[]'::jsonb);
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

-- acquisti lasciati a metà da più di 2 giorni (nessuna rata pagata, nessun pagamento online in corso): si cancellano
create or replace function private.acquisti_abbandonati() returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  with x as (
    delete from public.dextera_iscrizioni i using public.dextera_offerte o
    where o.id = i.offerta_id and o.immediato and i.stato = 'attiva' and i.attivata_il < now() - interval '2 days'
      and not exists (select 1 from public.dextera_rate r where r.iscrizione_id = i.id and r.pagata_il is not null)
      and not exists (select 1 from public.dextera_pagamenti_online p where p.iscrizione_id = i.id and p.stato in ('aperto', 'pagato', 'doppio', 'da_controllare'))
      and not exists (select 1 from public.dextera_ricevute q where q.iscrizione_id = i.id)
    returning i.id)
  select count(*) into n from x;
  return n;
end $$;
revoke all on function private.acquisti_abbandonati() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'dextera-acquisti-abbandonati';
    perform cron.schedule('dextera-acquisti-abbandonati', '40 3 * * *', 'select private.acquisti_abbandonati()');
  else
    raise notice 'pg_cron non disponibile: gli acquisti lasciati a metà si tolgono a mano con select private.acquisti_abbandonati();';
  end if;
end $$;

-- ---------- permessi e funzioni ponte ----------
do $$ declare f record; begin
  for f in select * from (values
      ('dextera_acquisti', '', 'stable', 'select interno.dextera_acquisti()'),
      ('dextera_acquista', 'p_offerta uuid', 'volatile', 'select interno.dextera_acquista($1)')
    ) v(nome, args, vol, corpo) loop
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
