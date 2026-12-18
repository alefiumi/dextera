-- «Leggi e guarda» visto, sul server, e frequenza per l'attestato (Corso Standard ABA, fase 10; docs/corso-standard-aba/piano-codice.md).
-- 1. Tabella dextera_visti (persona, galassia, satellite, quando): l'app la riempie dalla sua copia S.visti (la scheda di chiusura del
--    carosello «Leggi e guarda», fase 5). Si leggono, si aggiungono e si cancellano solo le proprie righe; niente modifiche (vale il primo
--    «visto»); al massimo 3000 righe a testa; una data nel futuro diventa adesso. Si cancella con l'account.
-- 2. Proposte di attestato (dextera_admin_attestati, Documenti e attestati): la stessa funzione di
--    20261216090000_dextera_documenti.sql con in più, per ogni proposta, i satelliti visti dalla persona («visti», in qualunque galassia:
--    il contenuto è lo stesso), le lezioni delle classi della galassia in cui è studente («lezioni»: numero, inizio, aperto_dal) e se è
--    docente in una classe della galassia («docente»), i sistemi sbloccati dai suoi accessi validi oggi («sbloccati», fase 2); e, per ogni
--    galassia delle proposte, i suoi satelliti pubblicati («satelliti») e i sistemi che si comprano a parte («a_pagamento», dalla voce del
--    catalogo pubblicata): un sistema a pagamento non sbloccato non conta nella frequenza.
--    La frequenza la calcola il gestionale con la regola di apertura dell'app (fase 4: «Leggi e guarda» si apre passo1_giorni prima della
--    lezione dal vivo; senza classe o senza la lezione nel calendario è aperto) e la soglia di content/regole.json → frequenza.soglia:
--    il server non conosce i numeri delle lezioni dei satelliti (campo «lezione» di content/mappa.json) né quali hanno le schede.
--    Se si riapplica 20261216090000_dextera_documenti.sql va rieseguito questo file.
-- Da applicare dopo aver pubblicato l'app 0.234.0 (senza il file l'app tiene i visti sul telefono, come la 0.233.0).
-- Si può rieseguire.

begin;

-- ---------- 1. tabella ----------
create table if not exists public.dextera_visti (
  user_id    uuid not null references auth.users (id) on delete cascade,
  galassia   text not null check (galassia ~ '^[a-z0-9-]{1,40}$'),
  satellite  text not null check (satellite ~ '^[a-z0-9-]{1,40}$'),
  quando     timestamptz not null default now(),
  primary key (user_id, galassia, satellite)
);
create index if not exists dextera_visti_galassia on public.dextera_visti (galassia);
alter table public.dextera_visti enable row level security;
revoke all on public.dextera_visti from public, anon, authenticated;
grant select, insert, delete on public.dextera_visti to authenticated;

drop policy if exists "visti: si legge il proprio" on public.dextera_visti;
drop policy if exists "visti: si aggiunge il proprio" on public.dextera_visti;
drop policy if exists "visti: si cancella il proprio" on public.dextera_visti;
create policy "visti: si legge il proprio" on public.dextera_visti
  for select to authenticated using (user_id = (select auth.uid()));
create policy "visti: si aggiunge il proprio" on public.dextera_visti
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "visti: si cancella il proprio" on public.dextera_visti
  for delete to authenticated using (user_id = (select auth.uid()));

-- data nel futuro → adesso; al massimo 3000 righe per persona
create or replace function private.visti_controllo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.quando is null or new.quando > now() then new.quando := now(); end if;
  if (select count(*) from public.dextera_visti v where v.user_id = new.user_id) >= 3000 then
    raise exception 'troppi «Leggi e guarda» segnati' using errcode = 'P0001', hint = 'dextera_troppi';
  end if;
  return new;
end $$;
revoke all on function private.visti_controllo() from public, anon, authenticated;
drop trigger if exists visti_controllo on public.dextera_visti;
create trigger visti_controllo before insert on public.dextera_visti
  for each row execute function private.visti_controllo();

-- ---------- 2. satelliti pubblicati di una galassia (ultima versione della struttura; vuoto per le galassie che stanno solo nei file) ----------
create or replace function private.satelliti_pubblicati(p_g text) returns text[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(distinct e ->> 'id' order by e ->> 'id'), '{}') from jsonb_array_elements(private.ultima_righe()) e
    where e ->> 'ambito' = p_g and e ->> 'tipo' = 'satellite' and not coalesce((e ->> 'tolto')::boolean, false)
$$;
revoke all on function private.satelliti_pubblicati(text) from public, anon, authenticated;

-- ---------- 3. proposte di attestato con i dati della frequenza ----------
create or replace function interno.dextera_admin_attestati(p jsonb default '{}'::jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare off uuid; q text; pr jsonb;
begin
  perform private.solo_segreteria();
  begin off := nullif(p ->> 'offerta', '')::uuid; exception when others then off := null; end;
  q := nullif(lower(btrim(coalesce(p ->> 'q', ''))), '');
  pr := coalesce((select jsonb_agg(jsonb_build_object('iscrizione_id', i.id, 'user_id', i.user_id, 'persona', pf.username,
        'intestatario', private.intestatario(i.user_id), 'offerta_id', o.id, 'offerta', o.nome, 'anno', o.anno, 'percorso', o.percorso, 'stato', i.stato,
        'saldo', not exists (select 1 from public.dextera_rate r where r.iscrizione_id = i.id and r.pagata_il is null),
        'nodi', (select coalesce(jsonb_agg(jsonb_build_array(g.node_id, g.stato, g.percorso)), '[]'::jsonb) from public.path_progress g
                 where g.user_id = i.user_id and g.percorso in (o.percorso, 'base') and g.stato in ('fatto', 'acceso')),
        'attestato', (select a.codice from public.dextera_attestati a where a.iscrizione_id = i.id and a.revocato_il is null limit 1),
        'visti', (select coalesce(jsonb_agg(distinct v.satellite), '[]'::jsonb) from public.dextera_visti v where v.user_id = i.user_id),
        'docente', exists (select 1 from public.dextera_classe_docenti d join public.dextera_classi c on c.id = d.classe_id
                 where d.user_id = i.user_id and c.percorso = o.percorso and not c.archiviata),
        'lezioni', (select coalesce(jsonb_agg(jsonb_build_object('numero', l.numero, 'inizio', l.inizio, 'aperto_dal', l.aperto_dal)
                   order by l.numero, l.inizio), '[]'::jsonb)
                 from public.dextera_classe_studenti s join public.dextera_classi c on c.id = s.classe_id
                 join public.dextera_lezioni l on l.classe_id = c.id
                 where s.user_id = i.user_id and c.percorso = o.percorso and not c.archiviata),
        'sbloccati', (select coalesce(jsonb_agg(distinct x.c), '[]'::jsonb) from (
            select unnest(k.corsi) c from public.entitlements e join public.products k on k.id = e.prodotto
              where e.user_id = i.user_id and e.dal <= private.oggi_it() and (e.al is null or e.al >= private.oggi_it())
            union select k.corso from public.entitlements e join public.products k on k.id = e.prodotto
              where e.user_id = i.user_id and k.corso is not null and e.dal <= private.oggi_it() and (e.al is null or e.al >= private.oggi_it())) x))
      order by o.nome, pf.username)
      from public.dextera_iscrizioni i join public.dextera_offerte o on o.id = i.offerta_id left join public.profiles pf on pf.id = i.user_id
      where i.stato in ('attiva', 'conclusa') and o.percorso is not null and (off is null or o.id = off)
        and (q is null or strpos(lower(coalesce(pf.username, '') || ' ' || private.intestatario(i.user_id)), q) > 0)), '[]'::jsonb);
  return jsonb_build_object(
    'proposte', pr,
    'satelliti', coalesce((select jsonb_object_agg(x.g, to_jsonb(private.satelliti_pubblicati(x.g)))
        from (select distinct e ->> 'percorso' g from jsonb_array_elements(pr) e) x where x.g is not null), '{}'::jsonb),
    'a_pagamento', coalesce((select jsonb_object_agg(x.g, x.c) from (
        select e ->> 'id' g, e -> 'dati' -> 'corsi_a_pagamento' c from jsonb_array_elements(private.ultima_righe()) e
          where e ->> 'ambito' = 'catalogo' and jsonb_typeof(e -> 'dati' -> 'corsi_a_pagamento') = 'array'
            and e ->> 'id' in (select distinct p2 ->> 'percorso' from jsonb_array_elements(pr) p2)) x), '{}'::jsonb),
    'emessi', coalesce((select jsonb_agg(x.j order by x.il desc) from (select private.attestato_json(a) j, a.emesso_il il from public.dextera_attestati a
        where (off is null or a.offerta_id = off) and (q is null or strpos(lower(a.intestatario || ' ' || a.codice || ' ' || a.titolo), q) > 0)
        order by a.emesso_il desc limit 500) x), '[]'::jsonb),
    'conf', private.doc_conf_json() || jsonb_build_object('ente', private.conf_json()));
end $$;
revoke all on function interno.dextera_admin_attestati(jsonb) from public, anon, authenticated, service_role;
grant execute on function interno.dextera_admin_attestati(jsonb) to authenticated;

-- la funzione ponte in public c'è già (20261216090000_dextera_documenti.sql, poi la blindatura): la si rimette uguale, per sicurezza
create or replace function public.dextera_admin_attestati(p jsonb default '{}'::jsonb) returns jsonb
language sql stable security invoker set search_path = '' as 'select interno.dextera_admin_attestati($1)';
comment on function public.dextera_admin_attestati(jsonb) is 'Funzione ponte: chiama interno.dextera_admin_attestati (security definer, non esposta dall''API).';
revoke all on function public.dextera_admin_attestati(jsonb) from public, anon, authenticated, service_role;
grant execute on function public.dextera_admin_attestati(jsonb) to authenticated;

commit;

notify pgrst, 'reload schema';
