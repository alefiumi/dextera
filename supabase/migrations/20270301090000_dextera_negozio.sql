-- Negozio, fase 2 (v0.271.0; docs/pannello-negozio/piano.md).
-- Prodotti con tipo (sezione del negozio), «in evidenza» (vetrina del pannello) e descrizione; il negozio dell'app madre e di ogni ente.
-- Da applicare DOPO aver pubblicato l'app 0.271.0 e DOPO 20270228090000_dextera_pannello.sql (usa dextera_negozio_conf).
-- Senza questo file l'app mostra il negozio della fase 1 (la vetrina delle galassie). Si può rieseguire.

begin;

alter table public.products add column if not exists tipo text;
alter table public.products add column if not exists evidenza smallint;
alter table public.products add column if not exists descrizione text;
alter table public.products drop constraint if exists products_tipo_ok;
alter table public.products add constraint products_tipo_ok check (tipo is null or tipo in ('corsi', 'pacchetti', 'materiali', 'altro'));
alter table public.products drop constraint if exists products_evidenza_ok;
alter table public.products add constraint products_evidenza_ok check (evidenza is null or evidenza between 1 and 9);
alter table public.products drop constraint if exists products_descrizione_ok;
alter table public.products add constraint products_descrizione_ok
  check (descrizione is null or (char_length(descrizione) <= 600 and descrizione !~ '<[A-Za-z/!?]'));

-- sezione del negozio: quella scelta, altrimenti corsi se il prodotto sblocca un sistema, pacchetti se è di un pacchetto, altrimenti altro
create or replace function private.prodotto_tipo(p public.products) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(p.tipo,
    case when p.corso is not null or cardinality(coalesce(p.corsi, '{}')) > 0 then 'corsi'
         when exists (select 1 from public.dextera_pacchetti_prodotto k where k.prodotto = p.id) then 'pacchetti'
         else 'altro' end)
$$;
revoke all on function private.prodotto_tipo(public.products) from public, anon, authenticated;

-- ---------- negozio per l'app (anche senza account) ----------
-- p_ente null = negozio di Dextera (prodotti e offerte senza ente), altrimenti quello dell'ente.
-- Si vedono i prodotti con almeno un'offerta aperta (acquisto o richiesta d'iscrizione); con l'account «ho» = accesso valido oggi.
create or replace function interno.dextera_negozio(p_ente text default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'conf', interno.dextera_negozio_conf(p_ente),
    'prodotti', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'nome', p.nome, 'tipo', private.prodotto_tipo(p), 'evidenza', p.evidenza,
          'descrizione', p.descrizione, 'corsi', to_jsonb(coalesce(p.corsi, '{}') || case when p.corso is null then '{}'::text[] else array[p.corso] end),
          'ho', (select auth.uid()) is not null and exists (select 1 from public.entitlements x where x.user_id = (select auth.uid())
            and x.prodotto = p.id and x.dal <= private.oggi() and (x.al is null or x.al >= private.oggi())),
          'offerte', (select jsonb_agg(jsonb_build_object('id', o.id, 'percorso', o.percorso, 'nome', o.nome, 'anno', o.anno,
                'prezzo_cent', (private.offerta_prezzo(o, private.oggi()) ->> 'cent')::integer, 'prezzo_pieno', o.prezzo_cent,
                'promo', private.offerta_prezzo(o, private.oggi()) ->> 'nome', 'promo_al', private.offerta_prezzo(o, private.oggi()) ->> 'al',
                'rate', jsonb_array_length(o.rate), 'metodi', private.offerta_prezzi_metodi(o),
                'immediato', o.immediato and 'stripe' = any (private.offerta_metodi(o)))
              order by (private.offerta_prezzo(o, private.oggi()) ->> 'cent')::integer)
            from public.dextera_offerte o
            where o.prodotto = p.id and o.aperta and not o.archiviata and o.cestino_il is null
              and o.ente is not distinct from p_ente and (o.accesso_fino is null or o.accesso_fino >= private.oggi())))
        order by p.evidenza nulls last, p.nome)
      from public.products p
      where p.ente is not distinct from p_ente
        and exists (select 1 from public.dextera_offerte o where o.prodotto = p.id and o.aperta and not o.archiviata and o.cestino_il is null
          and o.ente is not distinct from p_ente and (o.accesso_fino is null or o.accesso_fino >= private.oggi()))), '[]'::jsonb))
$$;
revoke all on function interno.dextera_negozio(text) from public, anon, authenticated, service_role;
grant execute on function interno.dextera_negozio(text) to anon, authenticated;
create or replace function public.dextera_negozio(p_ente text default null) returns jsonb
language sql stable security invoker set search_path = '' as 'select interno.dextera_negozio($1)';
revoke all on function public.dextera_negozio(text) from public, anon, authenticated, service_role;
grant execute on function public.dextera_negozio(text) to anon, authenticated;

-- ---------- gestionale ----------
-- prodotti del negozio con i campi del negozio: Dextera solo il super amministratore (come gli altri campi dei prodotti), un ente chi ha i pagamenti
create or replace function private.negozio_prodotti_puo(p_ente text) returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_ente is null then perform private.solo_superadmin(); return (select auth.uid()); end if;
  return private.ente_puo(p_ente, 'pagamenti');
end $$;
revoke all on function private.negozio_prodotti_puo(text) from public, anon, authenticated;

create or replace function interno.dextera_admin_negozio_prodotti(p_ente text default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := private.negozio_prodotti_puo(p_ente);
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'nome', p.nome, 'tipo', p.tipo, 'tipo_auto', private.prodotto_tipo(p),
      'evidenza', p.evidenza, 'descrizione', p.descrizione,
      'offerte', (select count(*) from public.dextera_offerte o where o.prodotto = p.id and o.aperta and not o.archiviata and o.cestino_il is null))
      order by p.evidenza nulls last, p.nome)
    from public.products p where p.ente is not distinct from p_ente), '[]'::jsonb);
end $$;

-- p: {tipo (null = automatico), evidenza (null = no, 1–9), descrizione}: una chiave assente resta com'è
create or replace function interno.dextera_admin_prodotto_negozio(p_id text, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare pe text; u uuid; r public.products;
begin
  select ente into pe from public.products where id = p_id;
  if not found then raise exception 'prodotto non trovato' using errcode = 'P0001', hint = 'dextera_prodotto'; end if;
  u := private.negozio_prodotti_puo(pe);
  if jsonb_typeof(coalesce(p, '{}'::jsonb)) <> 'object' then raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_negozio'; end if;
  select * into r from public.products where id = p_id;
  if p ? 'tipo' then r.tipo := nullif(p ->> 'tipo', ''); end if;
  if p ? 'evidenza' then r.evidenza := nullif(p ->> 'evidenza', '')::smallint; end if;
  if p ? 'descrizione' then r.descrizione := nullif(btrim(coalesce(p ->> 'descrizione', '')), ''); end if;
  if r.tipo is not null and r.tipo not in ('corsi', 'pacchetti', 'materiali', 'altro')
     or r.evidenza is not null and r.evidenza not between 1 and 9
     or r.descrizione is not null and (char_length(r.descrizione) > 600 or r.descrizione ~ '<[A-Za-z/!?]') then
    raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_negozio';
  end if;
  update public.products set tipo = r.tipo, evidenza = r.evidenza, descrizione = r.descrizione where id = p_id;
  perform private.registra('negozio', u, null, jsonb_build_object('prodotto', p_id, 'cosa', p));
  return interno.dextera_admin_negozio_prodotti(pe);
end $$;

revoke all on function interno.dextera_admin_negozio_prodotti(text) from public, anon, authenticated, service_role;
revoke all on function interno.dextera_admin_prodotto_negozio(text, jsonb) from public, anon, authenticated, service_role;
grant execute on function interno.dextera_admin_negozio_prodotti(text) to authenticated;
grant execute on function interno.dextera_admin_prodotto_negozio(text, jsonb) to authenticated;
create or replace function public.dextera_admin_negozio_prodotti(p_ente text default null) returns jsonb
language sql stable security invoker set search_path = '' as 'select interno.dextera_admin_negozio_prodotti($1)';
create or replace function public.dextera_admin_prodotto_negozio(p_id text, p jsonb) returns jsonb
language sql security invoker set search_path = '' as 'select interno.dextera_admin_prodotto_negozio($1, $2)';
revoke all on function public.dextera_admin_negozio_prodotti(text) from public, anon, authenticated, service_role;
revoke all on function public.dextera_admin_prodotto_negozio(text, jsonb) from public, anon, authenticated, service_role;
grant execute on function public.dextera_admin_negozio_prodotti(text) to authenticated;
grant execute on function public.dextera_admin_prodotto_negozio(text, jsonb) to authenticated;

commit;
