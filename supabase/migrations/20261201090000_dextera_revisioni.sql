-- Dextera, fase 3 (gestionale), rilascio 2: revisione online dei dati anatomici (Dextera v0.97.0).
-- Da applicare dall'autore dallo SQL Editor DOPO aver pubblicato l'app 0.97.0 (le app di prima non usano niente di questo file).
-- Richiede il file del rilascio 1 (20261130090000_dextera_gestionale.sql). Si può rieseguire.
--
--   staff_role.aree     tipi di dati che un revisore può segnare (es. {muscoli, ossa}): limite vero, controllato qui sul server
--                       dal prefisso dell'id del dato (private.tipo_dato). L'amministratore li può segnare tutti.
--   content_reviews     storico di ogni proposta di un docente: dato, azione (verificato, correzione, sbagliato), valore che
--                       vedeva, valore proposto, nota, chi e quando; poi la decisione dell'amministratore (accettata, respinta,
--                       annullata), con il valore pubblicato (finale) e i punti dei contenuti da cambiare (ops, calcolati dalla
--                       pagina admin/ con content/fonti.json, che genera testi.py).
--   dextera_correzioni() le correzioni accettate e non ancora entrate in testi/: le legge l'app (anche senza account) e le
--                       applica ai contenuti al caricamento (js/correzioni.js). Quando una correzione entra in testi/ e nei
--                       contenuti pubblicati, l'amministratore la segna «entrata» (versione dei contenuti) ed esce dall'elenco.
-- Nessun accesso diretto alla tabella: tutto passa da funzioni security definer.

begin;

-- ---------- 1. aree dei revisori ----------
alter table public.staff_role add column if not exists aree text[] not null default '{}';
alter table public.staff_role drop constraint if exists staff_role_aree;
alter table public.staff_role add constraint staff_role_aree check (cardinality(aree) <= 30 and aree <@ array[
  'ossa', 'reperi', 'muscoli', 'encefalo', 'nervi-cranici', 'torace', 'gruppi', 'casi', 'neuro', 'correzioni',
  'ucbm-biologia', 'ucbm-chimica', 'ucbm-fisica',
  'mcb-patologia', 'mcb-terapie', 'mcb-scienze', 'mcb-igiene', 'mcb-apparati']::text[]);

-- tipo (file di testi/) di un dato dal prefisso del suo id; null = sconosciuto
create or replace function private.tipo_dato(p text) returns text
language sql immutable set search_path = '' as $$
  select case
    when p like 'osso.%' then 'ossa'           when p like 'repere.%' then 'reperi'
    when p like 'muscolo.%' then 'muscoli'     when p like 'encefalo.%' then 'encefalo'
    when p like 'nervo.%' then 'nervi-cranici' when p like 'torace.%' then 'torace'
    when p like 'gruppo.%' then 'gruppi'       when p like 'caso.%' then 'casi'
    when p like 'neuro.%' then 'neuro'         when p like 'correzione.%' then 'correzioni'
    when p like 'ucbm.bio.%' then 'ucbm-biologia' when p like 'ucbm.chi.%' then 'ucbm-chimica'
    when p like 'ucbm.fis.%' then 'ucbm-fisica'
    when p like 'mcb.pat.%' then 'mcb-patologia' when p like 'mcb.ter.%' then 'mcb-terapie'
    when p like 'mcb.sci.%' then 'mcb-scienze'   when p like 'mcb.igi.%' then 'mcb-igiene'
    when p like 'mcb.app.%' then 'mcb-apparati'
  end
$$;

-- ---------- 2. storico delle revisioni ----------
create table if not exists public.content_reviews (
  id            uuid primary key default gen_random_uuid(),
  dato          text not null check (dato ~ '^[a-z0-9][a-z0-9._-]{2,199}$'),
  tipo          text not null,
  azione        text not null check (azione in ('verificato', 'correzione', 'sbagliato')),
  prima         jsonb check (prima is null or octet_length(prima::text) <= 12000),
  valore        jsonb check (valore is null or octet_length(valore::text) <= 12000),
  nota          text check (nota is null or char_length(nota) <= 1000),
  docente       uuid references auth.users (id) on delete set null,
  docente_nome  text check (docente_nome is null or char_length(docente_nome) <= 80),
  creato_il     timestamptz not null default now(),
  aggiornato_il timestamptz not null default now(),
  stato         text not null default 'proposta' check (stato in ('proposta', 'accettata', 'respinta', 'ritirata', 'annullata')),
  deciso_da     uuid references auth.users (id) on delete set null,
  deciso_il     timestamptz,
  nota_admin    text check (nota_admin is null or char_length(nota_admin) <= 1000),
  finale        jsonb check (finale is null or octet_length(finale::text) <= 12000),
  esito         text check (esito is null or esito in ('verificato', 'corretto', 'segnalato')),
  ops           jsonb check (ops is null or (jsonb_typeof(ops) = 'array' and octet_length(ops::text) <= 60000)),
  versione      integer check (versione is null or versione > 0),
  check (azione <> 'correzione' or valore is not null)
);
-- una sola proposta aperta per docente e dato (una nuova sostituisce la precedente)
create unique index if not exists content_reviews_aperta on public.content_reviews (docente, dato) where stato = 'proposta';
create index if not exists content_reviews_dato on public.content_reviews (dato, creato_il);
create index if not exists content_reviews_stato on public.content_reviews (stato, creato_il);
create index if not exists content_reviews_docente on public.content_reviews (docente);
create index if not exists content_reviews_deciso_da on public.content_reviews (deciso_da);
create index if not exists content_reviews_pubbliche on public.content_reviews (deciso_il) where stato = 'accettata' and versione is null;
alter table public.content_reviews enable row level security;
revoke all on public.content_reviews from public, anon, authenticated;

-- ---------- 3. funzioni ----------
-- il mio ruolo, ora con le aree
create or replace function public.dextera_staff() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('ruolo', s.ruolo, 'nome', s.nome, 'area', s.area, 'aree', to_jsonb(s.aree))
  from public.staff_role s where s.user_id = (select auth.uid())
$$;

-- chi può segnare questo dato: amministratore, o revisore con il tipo del dato tra le sue aree
create or replace function private.puo_rivedere(p_dato text) returns public.staff_role
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); s public.staff_role; t text := private.tipo_dato(p_dato);
begin
  select * into s from public.staff_role where user_id = u;
  if u is null or s.user_id is null then
    raise exception 'solo docenti revisori' using errcode = 'P0001', hint = 'dextera_revisore';
  end if;
  if t is null then raise exception 'dato sconosciuto' using errcode = 'P0001', hint = 'dextera_dato'; end if;
  if s.ruolo <> 'admin' and not (t = any (s.aree)) then
    raise exception 'dato fuori dalla tua area' using errcode = 'P0001', hint = 'dextera_area';
  end if;
  return s;
end $$;

-- riga per le pagine (senza i dati di chi decide)
create or replace function private.rev_json(r public.content_reviews) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', r.id, 'dato', r.dato, 'tipo', r.tipo, 'azione', r.azione, 'prima', r.prima, 'valore', r.valore,
    'nota', r.nota, 'docente_nome', r.docente_nome, 'creato_il', r.creato_il, 'aggiornato_il', r.aggiornato_il, 'stato', r.stato,
    'deciso_il', r.deciso_il, 'nota_admin', r.nota_admin, 'finale', r.finale, 'esito', r.esito, 'versione', r.versione)
$$;

-- il docente invia (o sostituisce) la sua proposta aperta su un dato
create or replace function public.dextera_rev_invia(p_dato text, p_azione text, p_prima jsonb, p_valore jsonb, p_nota text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s public.staff_role := private.puo_rivedere(p_dato); r public.content_reviews;
  n text := nullif(btrim(coalesce(p_nota, '')), '');
begin
  if p_azione not in ('verificato', 'correzione', 'sbagliato') then
    raise exception 'azione non valida' using errcode = 'P0001', hint = 'dextera_azione';
  end if;
  if p_azione = 'correzione' and (p_valore is null or p_valore = '""'::jsonb or p_valore = '[]'::jsonb) then
    raise exception 'manca il valore proposto' using errcode = 'P0001', hint = 'dextera_valore';
  end if;
  if p_azione <> 'correzione' then p_valore := null; end if;
  if (select count(*) from public.content_reviews where docente = s.user_id and stato = 'proposta') >= 5000 then
    raise exception 'troppe proposte aperte' using errcode = 'P0001', hint = 'dextera_troppe';
  end if;
  update public.content_reviews set azione = p_azione, prima = p_prima, valore = p_valore, nota = n,
      docente_nome = s.nome, aggiornato_il = now()
    where docente = s.user_id and dato = p_dato and stato = 'proposta'
    returning * into r;
  if r.id is null then
    insert into public.content_reviews (dato, tipo, azione, prima, valore, nota, docente, docente_nome)
      values (p_dato, private.tipo_dato(p_dato), p_azione, p_prima, p_valore, n, s.user_id, s.nome)
      returning * into r;
  end if;
  return private.rev_json(r);
end $$;

-- il docente ritira la sua proposta aperta (true se c'era)
create or replace function public.dextera_rev_ritira(p_dato text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); n int;
begin
  if u is null or not exists (select 1 from public.staff_role where user_id = u) then
    raise exception 'solo docenti revisori' using errcode = 'P0001', hint = 'dextera_revisore';
  end if;
  update public.content_reviews set stato = 'ritirata', aggiornato_il = now()
    where docente = u and dato = p_dato and stato = 'proposta';
  get diagnostics n = row_count;
  return n > 0;
end $$;

-- le mie proposte (le ultime 5000), per la pagina revisione/
create or replace function public.dextera_rev_mie() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid());
begin
  if u is null or not exists (select 1 from public.staff_role where user_id = u) then
    raise exception 'solo docenti revisori' using errcode = 'P0001', hint = 'dextera_revisore';
  end if;
  return (select coalesce(jsonb_agg(private.rev_json(r) order by r.aggiornato_il desc), '[]'::jsonb) from (
    select * from public.content_reviews where docente = u and stato <> 'ritirata' order by aggiornato_il desc limit 5000) r);
end $$;

-- correzioni accettate e non ancora entrate in testi/: per tutte le app, anche senza account (sono contenuti pubblici)
create or replace function public.dextera_correzioni() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'dato', r.dato, 'esito', r.esito, 'finale', r.finale,
      'ops', r.ops, 't', r.deciso_il) order by r.deciso_il), '[]'::jsonb)
  from public.content_reviews r where r.stato = 'accettata' and r.versione is null and r.ops is not null
$$;

-- amministratore: elenco delle revisioni per stato ('proposta', 'accettata', 'respinta', 'annullata', 'entrata', 'tutte'),
-- filtro per tipo o testo nell'id del dato, e conteggi; al massimo 500
create or replace function public.dextera_admin_revisioni(p_stato text, p_q text default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare q text := lower(btrim(coalesce(p_q, ''))); r jsonb; c jsonb;
begin
  perform private.solo_admin();
  if p_stato not in ('proposta', 'accettata', 'respinta', 'annullata', 'entrata', 'tutte') then
    raise exception 'stato non valido' using errcode = 'P0001', hint = 'dextera_stato';
  end if;
  select coalesce(jsonb_agg(x.j order by x.t desc), '[]'::jsonb) into r from (
    select private.rev_json(cr) || jsonb_build_object('deciso_da_nome', sd.nome, 'ops_n', jsonb_array_length(coalesce(cr.ops, '[]'))) j,
           cr.aggiornato_il t
    from public.content_reviews cr left join public.staff_role sd on sd.user_id = cr.deciso_da
    where cr.stato <> 'ritirata'
      and (p_stato = 'tutte' or (p_stato = 'entrata' and cr.stato = 'accettata' and cr.versione is not null)
           or (p_stato = 'accettata' and cr.stato = 'accettata' and cr.versione is null)
           or (p_stato not in ('entrata', 'accettata') and cr.stato = p_stato))
      and (q = '' or cr.tipo = q or strpos(cr.dato, q) > 0)
    order by cr.aggiornato_il desc limit 500) x;
  select jsonb_build_object(
      'proposta', count(*) filter (where stato = 'proposta'),
      'accettata', count(*) filter (where stato = 'accettata' and versione is null),
      'entrata', count(*) filter (where stato = 'accettata' and versione is not null)) into c
    from public.content_reviews;
  return jsonb_build_object('revisioni', r, 'conta', c);
end $$;

-- amministratore: decide una revisione
--   accetta   (da proposta)  esito 'verificato' | 'corretto' | 'segnalato', valore finale (per 'corretto'), ops per l'app
--   respingi  (da proposta)  con una nota facoltativa
--   annulla   (da accettata, non entrata)  l'app smette di applicarla
--   entrata   (da accettata) è entrata in testi/ e nei contenuti della versione p_versione: esce da dextera_correzioni()
create or replace function public.dextera_admin_revisione(p_id uuid, p_azione text, p_nota text default null,
  p_esito text default null, p_finale jsonb default null, p_ops jsonb default null, p_versione integer default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_admin(); r public.content_reviews; o jsonb;
  n text := nullif(btrim(coalesce(p_nota, '')), '');
begin
  select * into r from public.content_reviews where id = p_id for update;
  if r.id is null then raise exception 'revisione non trovata' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  if p_azione = 'accetta' then
    if r.stato <> 'proposta' then raise exception 'già decisa' using errcode = 'P0001', hint = 'dextera_deciso'; end if;
    if p_esito not in ('verificato', 'corretto', 'segnalato') then
      raise exception 'esito non valido' using errcode = 'P0001', hint = 'dextera_esito';
    end if;
    if p_esito = 'corretto' and (p_finale is null or p_finale = '""'::jsonb or p_finale = '[]'::jsonb) then
      raise exception 'manca il valore da pubblicare' using errcode = 'P0001', hint = 'dextera_valore';
    end if;
    if p_ops is null or jsonb_typeof(p_ops) <> 'array' or jsonb_array_length(p_ops) > 200 then
      raise exception 'punti dei contenuti non validi' using errcode = 'P0001', hint = 'dextera_ops';
    end if;
    -- ogni punto: {f: file dei contenuti, p: percorso (chiavi e indici), v: valore nuovo, prima: valore atteso (facoltativo)}
    for o in select * from jsonb_array_elements(p_ops) loop
      if jsonb_typeof(o) <> 'object' or not (o ? 'f' and o ? 'p' and o ? 'v')
         or (o->>'f') !~ '^(content/[a-z0-9-]+(/[a-z0-9-]+)?\.json|atlante/dati\.json)$'
         or jsonb_typeof(o->'p') <> 'array' or jsonb_array_length(o->'p') not between 1 and 12 then
        raise exception 'punto dei contenuti non valido' using errcode = 'P0001', hint = 'dextera_ops';
      end if;
    end loop;
    update public.content_reviews set stato = 'accettata', esito = p_esito,
        finale = case when p_esito = 'corretto' then p_finale end, ops = p_ops,
        nota_admin = n, deciso_da = u, deciso_il = now(), aggiornato_il = now()
      where id = p_id returning * into r;
  elsif p_azione = 'respingi' then
    if r.stato <> 'proposta' then raise exception 'già decisa' using errcode = 'P0001', hint = 'dextera_deciso'; end if;
    update public.content_reviews set stato = 'respinta', nota_admin = n, deciso_da = u, deciso_il = now(), aggiornato_il = now()
      where id = p_id returning * into r;
  elsif p_azione = 'annulla' then
    if r.stato <> 'accettata' or r.versione is not null then
      raise exception 'si annulla solo una correzione accettata e non ancora entrata' using errcode = 'P0001', hint = 'dextera_deciso';
    end if;
    update public.content_reviews set stato = 'annullata', nota_admin = coalesce(n, nota_admin), deciso_da = u, deciso_il = now(),
        aggiornato_il = now()
      where id = p_id returning * into r;
  elsif p_azione = 'entrata' then
    if r.stato <> 'accettata' then raise exception 'non accettata' using errcode = 'P0001', hint = 'dextera_deciso'; end if;
    if p_versione is null or p_versione < 1 then
      raise exception 'manca la versione dei contenuti' using errcode = 'P0001', hint = 'dextera_versione';
    end if;
    update public.content_reviews set versione = p_versione, aggiornato_il = now() where id = p_id returning * into r;
  else
    raise exception 'azione non valida' using errcode = 'P0001', hint = 'dextera_azione';
  end if;
  return private.rev_json(r);
end $$;

-- amministratore: le persone dello staff
create or replace function public.dextera_admin_staff() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.solo_admin();
  return (select coalesce(jsonb_agg(jsonb_build_object('id', s.user_id, 'ruolo', s.ruolo, 'nome', s.nome, 'area', s.area,
      'aree', to_jsonb(s.aree), 'email', u.email, 'username', p.username,
      'aperte', (select count(*) from public.content_reviews c where c.docente = s.user_id and c.stato = 'proposta')
    ) order by s.ruolo, s.nome nulls last, u.email), '[]'::jsonb)
    from public.staff_role s join auth.users u on u.id = s.user_id left join public.profiles p on p.id = s.user_id);
end $$;

-- amministratore: dà, cambia o toglie il ruolo di una persona (p_ruolo null = nessun ruolo).
-- Non si cambia il proprio ruolo e non si toglie l'ultimo amministratore.
create or replace function public.dextera_admin_ruolo(p_user uuid, p_ruolo text, p_nome text default null,
  p_area text default null, p_aree text[] default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_admin(); s public.staff_role;
begin
  if p_user = u then raise exception 'non puoi cambiare il tuo ruolo' using errcode = 'P0001', hint = 'dextera_se_stesso'; end if;
  if not exists (select 1 from auth.users where id = p_user) then
    raise exception 'utente non trovato' using errcode = 'P0001', hint = 'dextera_trovata';
  end if;
  if p_ruolo is null then
    delete from public.staff_role where user_id = p_user;
    return null;
  end if;
  if p_ruolo not in ('admin', 'revisore') then
    raise exception 'ruolo non valido' using errcode = 'P0001', hint = 'dextera_ruolo';
  end if;
  if not (coalesce(p_aree, '{}') <@ array['ossa', 'reperi', 'muscoli', 'encefalo', 'nervi-cranici', 'torace', 'gruppi', 'casi',
      'neuro', 'correzioni', 'ucbm-biologia', 'ucbm-chimica', 'ucbm-fisica', 'mcb-patologia', 'mcb-terapie', 'mcb-scienze',
      'mcb-igiene', 'mcb-apparati']::text[]) then
    raise exception 'area non valida' using errcode = 'P0001', hint = 'dextera_area';
  end if;
  insert into public.staff_role (user_id, ruolo, nome, area, aree, aggiunto_da)
    values (p_user, p_ruolo, nullif(btrim(coalesce(p_nome, '')), ''), nullif(btrim(coalesce(p_area, '')), ''),
            (select coalesce(array_agg(distinct a order by a), '{}') from unnest(coalesce(p_aree, '{}')) a), u)
    on conflict (user_id) do update set ruolo = excluded.ruolo, nome = excluded.nome, area = excluded.area, aree = excluded.aree
      where public.staff_role.user_id = p_user
    returning * into s;
  return jsonb_build_object('id', s.user_id, 'ruolo', s.ruolo, 'nome', s.nome, 'area', s.area, 'aree', to_jsonb(s.aree));
end $$;

-- ---------- 4. permessi ----------
revoke all on function private.tipo_dato(text), private.puo_rivedere(text), private.rev_json(public.content_reviews)
  from public, anon, authenticated;
revoke all on function public.dextera_rev_invia(text, text, jsonb, jsonb, text), public.dextera_rev_ritira(text),
  public.dextera_rev_mie(), public.dextera_correzioni(), public.dextera_admin_revisioni(text, text),
  public.dextera_admin_revisione(uuid, text, text, text, jsonb, jsonb, integer), public.dextera_admin_staff(),
  public.dextera_admin_ruolo(uuid, text, text, text, text[]) from public, anon, authenticated;
grant execute on function public.dextera_rev_invia(text, text, jsonb, jsonb, text), public.dextera_rev_ritira(text),
  public.dextera_rev_mie(), public.dextera_admin_revisioni(text, text),
  public.dextera_admin_revisione(uuid, text, text, text, jsonb, jsonb, integer), public.dextera_admin_staff(),
  public.dextera_admin_ruolo(uuid, text, text, text, text[]) to authenticated;
grant execute on function public.dextera_correzioni() to anon, authenticated;

commit;
