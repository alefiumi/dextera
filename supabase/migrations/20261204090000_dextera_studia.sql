-- Dextera, fase 3 (gestionale), rilascio 4: contenuti di studio (testi e video) legati a corso, pianeta, satellite o passo, spenti
-- finché l'autore non accende la scheda «Studia»; gratuiti o a pagamento, con prodotti e accessi dati a mano (il pagamento non c'è).
-- Da applicare dall'autore dallo SQL Editor dopo aver pubblicato l'app v0.100.0 (le app di prima non usano niente di questo file).
-- Si può rieseguire (tutto è «if not exists» / «create or replace»).
--
--   dextera_studia_conf   una riga: la scheda «Studia» è accesa per tutti (oggi no). Spenta, la vedono solo amministratori e docenti.
--   products              cosa si può sbloccare: un contenuto (study_items.prodotto) o un corso intero (products.corso).
--   study_items           i contenuti: nodo del percorso, tipo (testo, video), titolo, anteprima, testo o id YouTube, breve (per
--                         «Rivedi la spiegazione» dopo un errore), fino a 3 domande di richiamo scelte a mano, attivo, a pagamento.
--                         Un video si attiva solo dopo che un docente l'ha visto (visto_il); cambiando il testo o il video il segno
--                         si toglie (e il video si spegne). Senza segno l'app mostra «Da verificare».
--   entitlements          accessi: persona, prodotto, dal, al (dati a mano dal gestionale finché non c'è il pagamento).
--
-- Il repository è pubblico: testi e id dei video stanno solo qui. Tutte le tabelle hanno RLS e nessun permesso diretto (salvo leggere i
-- propri accessi): si legge con dextera_studia(), che dà testo e video di un contenuto a pagamento solo a chi ha un accesso valido (e
-- allo staff), e si scrive solo con le funzioni dextera_admin_* (private.solo_admin()). Il segno «visto» lo mettono docenti e
-- amministratori (dextera_studia_visto).

begin;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------- 1. tabelle ----------
create table if not exists public.dextera_studia_conf (
  id            int primary key default 1 check (id = 1),
  acceso        boolean not null default false,
  aggiornata_da uuid references auth.users (id) on delete set null,
  aggiornata_il timestamptz not null default now()
);
insert into public.dextera_studia_conf (id) values (1) on conflict (id) do nothing;

create table if not exists public.products (
  id        text primary key check (id ~ '^[a-z0-9-]{1,40}$'),
  nome      text not null check (char_length(nome) between 1 and 80),
  corso     text check (corso is null or corso ~ '^[a-z0-9-]{1,40}$'),
  creato_il timestamptz not null default now()
);

create table if not exists public.study_items (
  id            bigint generated always as identity primary key,
  nodo          text not null check (nodo ~ '^[A-Za-z0-9_.-]{1,80}$'),
  corso         text not null check (corso ~ '^[a-z0-9-]{1,40}$'),
  tipo          text not null check (tipo in ('testo', 'video')),
  titolo        text not null check (char_length(titolo) between 1 and 120),
  anteprima     text not null default '' check (char_length(anteprima) <= 300),
  testo         text not null default '' check (char_length(testo) <= 20000),
  video         text check (video is null or video ~ '^[A-Za-z0-9_-]{11}$'),
  minuti        numeric(4,1) check (minuti is null or (minuti > 0 and minuti <= 600)),
  breve         boolean not null default false,
  domande       text[] not null default '{}' check (cardinality(domande) <= 3),
  ordine        int not null default 0 check (ordine between -1000 and 1000),
  attivo        boolean not null default false,
  pagamento     boolean not null default false,
  prodotto      text references public.products (id) on delete set null,
  visto_da      uuid references auth.users (id) on delete set null,
  visto_nome    text check (char_length(visto_nome) <= 80),
  visto_il      timestamptz,
  aggiornato_da uuid references auth.users (id) on delete set null,
  aggiornato_il timestamptz not null default now(),
  creato_il     timestamptz not null default now(),
  constraint study_items_video check (tipo <> 'video' or video is not null),
  constraint study_items_testo check (tipo <> 'testo' or char_length(testo) > 0),
  constraint study_items_visto check (not (attivo and tipo = 'video' and visto_il is null))
);
create index if not exists study_items_nodo on public.study_items (nodo);
create index if not exists study_items_prodotto on public.study_items (prodotto);
create index if not exists study_items_visto_da on public.study_items (visto_da);
create index if not exists study_items_agg_da on public.study_items (aggiornato_da);

create table if not exists public.entitlements (
  id        bigint generated always as identity primary key,
  user_id   uuid not null references auth.users (id) on delete cascade,
  prodotto  text not null references public.products (id) on delete cascade,
  dal       date not null default current_date,
  al        date,
  nota      text check (char_length(nota) <= 200),
  dato_da   uuid references auth.users (id) on delete set null,
  creato_il timestamptz not null default now(),
  constraint entitlements_date check (al is null or al >= dal)
);
create index if not exists entitlements_utente on public.entitlements (user_id);
create index if not exists entitlements_prodotto on public.entitlements (prodotto);
create index if not exists entitlements_dato_da on public.entitlements (dato_da);

alter table public.dextera_studia_conf enable row level security;
alter table public.products enable row level security;
alter table public.study_items enable row level security;
alter table public.entitlements enable row level security;
revoke all on public.dextera_studia_conf, public.products, public.study_items, public.entitlements from public, anon, authenticated;
-- i propri accessi (per «Scarica i miei dati»)
grant select (id, user_id, prodotto, dal, al, creato_il) on public.entitlements to authenticated;
drop policy if exists entitlements_miei on public.entitlements;
create policy entitlements_miei on public.entitlements for select to authenticated using (user_id = (select auth.uid()));

-- ---------- 2. funzioni interne ----------
-- docente revisore o amministratore
create or replace function private.e_staff(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_user is not null and (private.e_admin(p_user) or exists (select 1 from public.staff_role where user_id = p_user))
$$;

-- oggi in Italia (gli accessi valgono «dal … al …» compresi)
create or replace function private.oggi_it() returns date
language sql stable set search_path = '' as $$ select (now() at time zone 'Europe/Rome')::date $$;

-- la persona può vedere testo e video del contenuto: gratuito, staff, o un accesso valido al suo prodotto o al suo corso
create or replace function private.sbloccato(p_user uuid, p_item public.study_items) returns boolean
language sql stable security definer set search_path = '' as $$
  select not p_item.pagamento or private.e_staff(p_user) or (p_user is not null and exists (
    select 1 from public.entitlements e join public.products pr on pr.id = e.prodotto
    where e.user_id = p_user and e.dal <= private.oggi_it() and (e.al is null or e.al >= private.oggi_it())
      and (e.prodotto = p_item.prodotto or pr.corso = p_item.corso)))
$$;

create or replace function private.nome_staff(p_user uuid) returns text
language sql stable security definer set search_path = '' as $$
  select left(coalesce((select nullif(s.nome, '') from public.staff_role s where s.user_id = p_user),
                       (select q.username from public.profiles q where q.id = p_user), 'Docente'), 80)
$$;

create or replace function private.item_json(i public.study_items, p_tutto boolean) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', i.id, 'nodo', i.nodo, 'corso', i.corso, 'tipo', i.tipo, 'titolo', i.titolo, 'anteprima', i.anteprima,
    'minuti', i.minuti, 'breve', i.breve, 'domande', to_jsonb(i.domande), 'ordine', i.ordine, 'attivo', i.attivo,
    'pagamento', i.pagamento, 'verificato', i.visto_il is not null, 'visto_il', i.visto_il, 'aggiornato_il', i.aggiornato_il,
    'sbloccato', p_tutto, 'testo', case when p_tutto then i.testo end, 'video', case when p_tutto then i.video end)
$$;

-- ---------- 3. lettura per l'app (anche senza account) ----------
-- {acceso, staff, items}: spenta, gli studenti ricevono solo acceso=false; lo staff vede anche i contenuti non attivi (anteprima).
create or replace function public.dextera_studia() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); st boolean := private.e_staff(u); acc boolean;
begin
  select acceso into acc from public.dextera_studia_conf where id = 1;
  acc := coalesce(acc, false);
  if not acc and not st then
    return jsonb_build_object('acceso', false, 'staff', false, 'items', '[]'::jsonb);
  end if;
  return jsonb_build_object('acceso', acc, 'staff', st, 'items', coalesce((
    select jsonb_agg(private.item_json(i, private.sbloccato(u, i)) order by i.corso, i.nodo, i.ordine, i.id)
    from public.study_items i where i.attivo or st), '[]'::jsonb));
end $$;

-- segno «visto» (docenti e amministratori): togliendolo il contenuto si spegne
create or replace function public.dextera_studia_visto(p_id bigint, p_visto boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); r public.study_items;
begin
  if not private.e_staff(u) then
    raise exception 'solo docenti e amministratori' using errcode = 'P0001', hint = 'dextera_staff_solo';
  end if;
  if p_visto then
    update public.study_items set visto_da = u, visto_nome = private.nome_staff(u), visto_il = now() where id = p_id returning * into r;
  else
    update public.study_items set visto_da = null, visto_nome = null, visto_il = null, attivo = false where id = p_id returning * into r;
  end if;
  if r.id is null then raise exception 'contenuto inesistente' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  return private.item_json(r, true);
end $$;

-- ---------- 4. gestionale (solo amministratori) ----------
create or replace function public.dextera_admin_studia() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.solo_admin();
  return jsonb_build_object(
    'acceso', coalesce((select acceso from public.dextera_studia_conf where id = 1), false),
    'items', coalesce((select jsonb_agg(private.item_json(i, true) || jsonb_build_object('prodotto', i.prodotto, 'visto_nome', i.visto_nome)
                         order by i.corso, i.nodo, i.ordine, i.id) from public.study_items i), '[]'::jsonb),
    'prodotti', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'nome', p.nome, 'corso', p.corso,
                         'accessi', (select count(*) from public.entitlements e where e.prodotto = p.id),
                         'contenuti', (select count(*) from public.study_items i where i.prodotto = p.id)) order by p.nome)
                         from public.products p), '[]'::jsonb));
end $$;

create or replace function public.dextera_admin_studia_accendi(p_acceso boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_admin();
begin
  update public.dextera_studia_conf set acceso = coalesce(p_acceso, false), aggiornata_da = a, aggiornata_il = now() where id = 1;
  return coalesce(p_acceso, false);
end $$;

-- crea (senza id) o aggiorna un contenuto; restituisce l'id. Cambiando testo o video il segno «visto» si toglie.
create or replace function public.dextera_admin_studia_salva(p jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_admin(); r public.study_items; d text[]; x text; v text; nid bigint;
  vecchio public.study_items; cambia boolean;
begin
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'contenuto non valido' using errcode = 'P0001', hint = 'dextera_studia'; end if;
  -- domande di richiamo: '<id del passo>|<struttura>', al massimo 3
  if p ? 'domande' and jsonb_typeof(p -> 'domande') <> 'array' then raise exception 'domande' using errcode = 'P0001', hint = 'dextera_domande'; end if;
  d := coalesce((select array_agg(e) from jsonb_array_elements_text(coalesce(p -> 'domande', '[]'::jsonb)) e), '{}');
  if cardinality(d) > 3 then raise exception 'domande' using errcode = 'P0001', hint = 'dextera_domande'; end if;
  foreach x in array d loop
    if x !~ '^[A-Za-z0-9_.-]{1,80}\|[A-Za-z0-9_.:-]{1,120}$' then raise exception 'domanda' using errcode = 'P0001', hint = 'dextera_domande'; end if;
  end loop;
  v := nullif(p ->> 'video', '');
  if v is not null and v !~ '^[A-Za-z0-9_-]{11}$' then raise exception 'video' using errcode = 'P0001', hint = 'dextera_video'; end if;
  if nullif(p ->> 'prodotto', '') is not null and not exists (select 1 from public.products where id = p ->> 'prodotto') then
    raise exception 'prodotto' using errcode = 'P0001', hint = 'dextera_prodotto';
  end if;
  nid := nullif(p ->> 'id', '')::bigint;
  if nid is not null then
    select * into vecchio from public.study_items where id = nid for update;
    if vecchio.id is null then raise exception 'contenuto inesistente' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  end if;
  begin
    r.nodo := p ->> 'nodo'; r.corso := p ->> 'corso'; r.tipo := p ->> 'tipo'; r.titolo := btrim(coalesce(p ->> 'titolo', ''));
    r.anteprima := btrim(coalesce(p ->> 'anteprima', '')); r.testo := coalesce(p ->> 'testo', '');
    r.video := case when r.tipo = 'video' then v end; if r.tipo = 'video' then r.testo := ''; end if;
    r.minuti := nullif(p ->> 'minuti', '')::numeric; r.breve := coalesce((p ->> 'breve')::boolean, false); r.domande := d;
    r.ordine := coalesce(nullif(p ->> 'ordine', '')::int, 0); r.attivo := coalesce((p ->> 'attivo')::boolean, false);
    r.pagamento := coalesce((p ->> 'pagamento')::boolean, false); r.prodotto := nullif(p ->> 'prodotto', '');
  exception when invalid_text_representation or numeric_value_out_of_range or datatype_mismatch then
    raise exception 'contenuto non valido' using errcode = 'P0001', hint = 'dextera_studia';
  end;
  cambia := vecchio.id is null or r.tipo is distinct from vecchio.tipo or r.testo is distinct from vecchio.testo or r.video is distinct from vecchio.video;
  if not cambia then r.visto_da := vecchio.visto_da; r.visto_nome := vecchio.visto_nome; r.visto_il := vecchio.visto_il; end if;
  if r.attivo and r.tipo = 'video' and r.visto_il is null then
    raise exception 'video non visto' using errcode = 'P0001', hint = 'dextera_video_visto';
  end if;
  begin
    if vecchio.id is null then
      insert into public.study_items (nodo, corso, tipo, titolo, anteprima, testo, video, minuti, breve, domande, ordine, attivo, pagamento, prodotto, aggiornato_da)
      values (r.nodo, r.corso, r.tipo, r.titolo, r.anteprima, r.testo, r.video, r.minuti, r.breve, r.domande, r.ordine, r.attivo, r.pagamento, r.prodotto, a)
      returning id into nid;
    else
      update public.study_items set nodo = r.nodo, corso = r.corso, tipo = r.tipo, titolo = r.titolo, anteprima = r.anteprima, testo = r.testo,
        video = r.video, minuti = r.minuti, breve = r.breve, domande = r.domande, ordine = r.ordine, attivo = r.attivo, pagamento = r.pagamento,
        prodotto = r.prodotto, visto_da = r.visto_da, visto_nome = r.visto_nome, visto_il = r.visto_il, aggiornato_da = a, aggiornato_il = now()
      where id = nid;
    end if;
  exception when check_violation or not_null_violation then
    raise exception 'contenuto non valido' using errcode = 'P0001', hint = 'dextera_studia';
  end;
  return nid;
end $$;

create or replace function public.dextera_admin_studia_togli(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.solo_admin();
  delete from public.study_items where id = p_id;
end $$;

-- prodotti: crea o rinomina (corso: null = si sbloccano solo i contenuti che lo indicano)
create or replace function public.dextera_admin_prodotto_salva(p_id text, p_nome text, p_corso text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform private.solo_admin();
  begin
    insert into public.products (id, nome, corso) values (p_id, btrim(p_nome), nullif(p_corso, ''))
    on conflict (id) do update set nome = excluded.nome, corso = excluded.corso;
  exception when check_violation or not_null_violation then
    raise exception 'prodotto non valido' using errcode = 'P0001', hint = 'dextera_prodotto';
  end;
  return p_id;
end $$;

create or replace function public.dextera_admin_prodotto_togli(p_id text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.solo_admin();
  delete from public.products where id = p_id;
end $$;

-- accessi di una persona
create or replace function public.dextera_admin_sblocchi(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.solo_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'prodotto', e.prodotto, 'nome', p.nome, 'corso', p.corso, 'dal', e.dal, 'al', e.al,
      'nota', e.nota, 'valido', e.dal <= private.oggi_it() and (e.al is null or e.al >= private.oggi_it()), 'creato_il', e.creato_il,
      'da', private.nome_staff(e.dato_da)) order by e.creato_il desc)
    from public.entitlements e join public.products p on p.id = e.prodotto where e.user_id = p_user), '[]'::jsonb);
end $$;

create or replace function public.dextera_admin_sblocco_dai(p_user uuid, p_prodotto text, p_al date, p_nota text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_admin(); r bigint;
begin
  if p_user is null or not exists (select 1 from auth.users where id = p_user) then
    raise exception 'utente inesistente' using errcode = 'P0001', hint = 'dextera_utente';
  end if;
  if not exists (select 1 from public.products where id = p_prodotto) then
    raise exception 'prodotto' using errcode = 'P0001', hint = 'dextera_prodotto';
  end if;
  if p_al is not null and p_al < private.oggi_it() then
    raise exception 'data' using errcode = 'P0001', hint = 'dextera_data';
  end if;
  insert into public.entitlements (user_id, prodotto, dal, al, nota, dato_da)
  values (p_user, p_prodotto, private.oggi_it(), p_al, left(nullif(btrim(p_nota), ''), 200), a) returning id into r;
  return r;
end $$;

create or replace function public.dextera_admin_sblocco_togli(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.solo_admin();
  delete from public.entitlements where id = p_id;
end $$;

-- ---------- 5. permessi ----------
revoke all on function private.e_staff(uuid), private.oggi_it(), private.sbloccato(uuid, public.study_items), private.nome_staff(uuid),
  private.item_json(public.study_items, boolean) from public, anon, authenticated;
revoke all on function public.dextera_studia(), public.dextera_studia_visto(bigint, boolean), public.dextera_admin_studia(),
  public.dextera_admin_studia_accendi(boolean), public.dextera_admin_studia_salva(jsonb), public.dextera_admin_studia_togli(bigint),
  public.dextera_admin_prodotto_salva(text, text, text), public.dextera_admin_prodotto_togli(text), public.dextera_admin_sblocchi(uuid),
  public.dextera_admin_sblocco_dai(uuid, text, date, text), public.dextera_admin_sblocco_togli(bigint) from public, anon, authenticated;
grant execute on function public.dextera_studia() to anon, authenticated;
grant execute on function public.dextera_studia_visto(bigint, boolean), public.dextera_admin_studia(),
  public.dextera_admin_studia_accendi(boolean), public.dextera_admin_studia_salva(jsonb), public.dextera_admin_studia_togli(bigint),
  public.dextera_admin_prodotto_salva(text, text, text), public.dextera_admin_prodotto_togli(text), public.dextera_admin_sblocchi(uuid),
  public.dextera_admin_sblocco_dai(uuid, text, date, text), public.dextera_admin_sblocco_togli(bigint) to authenticated;

commit;
