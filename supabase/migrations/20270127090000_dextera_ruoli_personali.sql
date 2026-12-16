-- Dextera v0.209.0: ruoli nuovi creati dal super amministratore (chiesto dall'autore il 16/12/2026: «voglio anche la possibilità di creare nuovi ruoli»,
-- «anche ruoli di Dextera», «solo il super amministratore»).
-- · Ruolo dell'ente (tipo 'ente'): nome e permessi scelti tra quelli dell'ente (vedi, studenti, leggi_studenti, pagamenti, contenuti, offerta, casate,
--   badge, classi; non 'staff', che resta del referente). I permessi valgono davvero sul server: private.ente_ruolo_puo legge la tabella, e le
--   funzioni dell'ente che controllavano i nomi dei ruoli (classi, dati personali, scelta dei docenti) ora controllano i permessi.
--   Lo danno gli amministratori e la segreteria di Dextera (il referente no: non è tra i ruoli delegati del contratto).
-- · Ruolo di Dextera (tipo 'dextera'): nome e base (amministratore o segreteria). Sul server vale la base; nel gestionale vede le voci della base meno
--   quelle tolte in «Ruoli e permessi» (dextera_gestionale_conf.nascoste, con l'id del ruolo come chiave). Lo dà solo il super (staff_role.profilo).
-- Un ruolo in uso non si cancella. Da applicare dopo 20270125090000 e 20270126090000 e dopo aver pubblicato l'app 0.209.0. Si può rieseguire;
-- se si riesegue il file 20270125090000 (o quello del rilascio D) va rieseguito anche questo.

begin;

-- ---------- 1. tabella dei ruoli ----------
create table if not exists public.dextera_ruoli (
  id         text primary key check (id ~ '^p_[a-z0-9]{8}$'),
  tipo       text not null check (tipo in ('dextera', 'ente')),
  nome       text not null check (char_length(btrim(nome)) between 1 and 40),
  base       text check (base in ('admin', 'segreteria')),
  permessi   text[] not null default '{}',
  creato_da  uuid references auth.users (id) on delete set null,
  creato_il  timestamptz not null default now(),
  check ((tipo = 'dextera') = (base is not null)),
  check (permessi <@ array['vedi', 'studenti', 'leggi_studenti', 'pagamenti', 'contenuti', 'offerta', 'casate', 'badge', 'classi']::text[])
);
create index if not exists dextera_ruoli_creato_da on public.dextera_ruoli (creato_da);
create unique index if not exists dextera_ruoli_nome on public.dextera_ruoli (tipo, lower(btrim(nome)));
alter table public.dextera_ruoli enable row level security;
revoke all on public.dextera_ruoli from public, anon, authenticated;
drop policy if exists nessun_accesso_diretto on public.dextera_ruoli;
create policy nessun_accesso_diretto on public.dextera_ruoli for all to authenticated using (false) with check (false);

-- ruolo di Dextera di una persona dello staff (sopra la base staff_role.ruolo)
alter table public.staff_role add column if not exists profilo text references public.dextera_ruoli (id) on delete restrict;
create index if not exists staff_role_profilo on public.staff_role (profilo);
-- se cambia la base, il ruolo personale che non le corrisponde si toglie da solo
create or replace function private.staff_profilo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.profilo is not null and not exists (select 1 from public.dextera_ruoli r where r.id = new.profilo and r.tipo = 'dextera' and r.base = new.ruolo) then
    new.profilo := null;
  end if;
  return new;
end $$;
revoke all on function private.staff_profilo() from public, anon, authenticated;
drop trigger if exists staff_profilo on public.staff_role;
create trigger staff_profilo before insert or update on public.staff_role for each row execute function private.staff_profilo();

-- ---------- 2. ruoli dell'ente: permessi dalla tabella ----------
create or replace function private.ruolo_ente_personale(r text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.dextera_ruoli x where x.id = r and x.tipo = 'ente')
$$;
create or replace function private.ente_ruolo_puo(r text, p text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case r
    when 'referente' then true
    when 'amministrazione' then p in ('vedi', 'studenti', 'leggi_studenti', 'pagamenti')
    when 'ldm' then p in ('vedi', 'contenuti', 'offerta', 'casate', 'badge', 'classi')
    when 'collaboratore' then p in ('vedi', 'leggi_studenti')
    when 'docente' then false
    else exists (select 1 from public.dextera_ruoli x where x.id = r and x.tipo = 'ente' and p = any (x.permessi)) end
$$;
-- dati personali: chi gestisce gli studenti (referente, amministrazione, ruoli con 'studenti')
create or replace function private.ente_dati_personali(p_ente text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.e_admin((select auth.uid())) or private.e_segreteria((select auth.uid()))
      or exists (select 1 from public.dextera_ente_staff s where s.ente_id = p_ente and s.user_id = (select auth.uid())
                 and private.ente_ruolo_puo(s.ruolo, 'studenti'))
$$;
revoke all on function private.ruolo_ente_personale(text), private.ente_ruolo_puo(text, text), private.ente_dati_personali(text) from public, anon, authenticated;

-- il ruolo dello staff dell'ente: uno dei cinque o un ruolo dell'ente della tabella (prima era un check fisso)
alter table public.dextera_ente_staff drop constraint if exists dextera_ente_staff_ruolo_check;
create or replace function private.ente_staff_ruolo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.ruolo not in ('referente', 'amministrazione', 'ldm', 'docente', 'collaboratore') and not private.ruolo_ente_personale(new.ruolo) then
    raise exception 'ruolo non valido' using errcode = 'P0001', hint = 'dextera_ente';
  end if;
  return new;
end $$;
revoke all on function private.ente_staff_ruolo() from public, anon, authenticated;
drop trigger if exists ente_staff_ruolo on public.dextera_ente_staff;
create trigger ente_staff_ruolo before insert or update of ruolo on public.dextera_ente_staff for each row execute function private.ente_staff_ruolo();

-- funzioni dell'ente che controllavano i nomi dei ruoli: ora i permessi (stesso risultato per i cinque ruoli di prima)
do $$
declare x record; d text; n text;
begin
  for x in select * from (values
    ('private.docente_di(uuid,uuid)', 's.ruolo in (''referente'', ''ldm'')', 'private.ente_ruolo_puo(s.ruolo, ''classi'')'),
    ('public.dextera_classi_docente()', 's.ruolo in (''referente'', ''ldm'')', 'private.ente_ruolo_puo(s.ruolo, ''classi'')'),
    ('interno.dextera_ente_classi(text)', 's.ruolo in (''referente'', ''ldm'', ''docente'')', '(s.ruolo = ''docente'' or private.ente_ruolo_puo(s.ruolo, ''classi''))'),
    ('interno.dextera_ente_classe_persona(text,uuid,text,uuid,boolean)', 'and ruolo in (''referente'', ''ldm'', ''docente'')',
       'and (ruolo = ''docente'' or private.ente_ruolo_puo(ruolo, ''classi''))'),
    ('interno.dextera_ente_staff_salva(text,text,uuid,text)',
       'p_ruolo not in (''referente'', ''amministrazione'', ''ldm'', ''docente'', ''collaboratore'') then',
       'p_ruolo not in (''referente'', ''amministrazione'', ''ldm'', ''docente'', ''collaboratore'') and not private.ruolo_ente_personale(p_ruolo) then')
  ) v(f, vecchio, nuovo) loop
    d := pg_get_functiondef(to_regprocedure(x.f));
    if position(x.nuovo in d) > 0 then continue; end if;
    if position(x.vecchio in d) = 0 then raise exception 'v0.209.0: % non contiene «%»', x.f, x.vecchio; end if;
    n := replace(d, x.vecchio, x.nuovo);
    execute n;
  end loop;
end $$;

-- ---------- 3. ruoli di Dextera nel gestionale ----------
-- voci possibili: i ruoli di Dextera nuovi hanno quelle della loro base
create or replace function private.gestionale_voci() returns jsonb
language sql stable security definer set search_path = '' as $$
  with b as (select '{"admin": ["uni", "enti", "isc", "pk", "str", "studia", "rev", "segn", "reg", "utenti", "nacc", "classi", "doc", "att", "cas", "stag", "msg", "log", "arc"],
           "segreteria": ["enti", "isc", "utenti", "nacc", "classi", "doc", "att", "msg", "log"],
           "referente": ["pers", "stud", "cls", "cas", "badge", "priv", "arc", "vista", "soldi"],
           "amministrazione": ["pers", "stud", "priv", "soldi"],
           "ldm": ["cls", "cas", "badge", "arc", "vista"],
           "collaboratore": ["stud"]}'::jsonb v)
  select b.v || coalesce((select jsonb_object_agg(r.id, b.v -> r.base) from public.dextera_ruoli r where r.tipo = 'dextera'), '{}'::jsonb) from b
$$;
revoke all on function private.gestionale_voci() from public, anon, authenticated;

create or replace function private.ruoli_personali() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'tipo', r.tipo, 'nome', r.nome, 'base', r.base, 'permessi', to_jsonb(r.permessi),
      'usato', case r.tipo when 'dextera' then (select count(*) from public.staff_role s where s.profilo = r.id)
                           else (select count(*) from public.dextera_ente_staff s where s.ruolo = r.id) end) order by r.tipo, lower(r.nome)), '[]'::jsonb)
  from public.dextera_ruoli r
$$;
revoke all on function private.ruoli_personali() from public, anon, authenticated;

create or replace function interno.dextera_gestionale_conf() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('nascoste', coalesce((select nascoste from public.dextera_gestionale_conf where id), '{"admin": ["str", "uni", "pk"]}'::jsonb),
                            'voci', private.gestionale_voci(), 'ruoli', private.ruoli_personali())
$$;

-- crea o rinomina un ruolo (p: {id?, tipo, nome, base, permessi}); il tipo e la base di un ruolo che c'è non cambiano
create or replace function interno.dextera_admin_ruolo_personale_salva(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_superadmin(); i text := nullif(p ->> 'id', ''); t text := p ->> 'tipo'; nm text := btrim(coalesce(p ->> 'nome', ''));
  bs text := nullif(p ->> 'base', ''); pm text[]; x public.dextera_ruoli;
begin
  if char_length(nm) not between 1 and 40 then raise exception 'nome da 1 a 40 caratteri' using errcode = 'P0001', hint = 'dextera_ruolo_nome'; end if;
  if lower(nm) in ('amministratore', 'admin', 'segreteria', 'revisore', 'docente revisore', 'super amministratore', 'referente', 'amministrazione', 'ldm',
                   'learning development manager', 'docente', 'collaboratore', 'studente') then
    raise exception 'nome di un ruolo che c''è già' using errcode = 'P0001', hint = 'dextera_ruolo_nome';
  end if;
  if i is not null then
    select * into x from public.dextera_ruoli where id = i for update;
    if not found then raise exception 'ruolo non trovato' using errcode = 'P0001', hint = 'dextera_ruolo_personale'; end if;
    t := x.tipo; bs := x.base;
  end if;
  if coalesce(t, '') not in ('dextera', 'ente') then raise exception 'tipo non valido' using errcode = 'P0001', hint = 'dextera_ruolo_personale'; end if;
  if t = 'dextera' then
    if coalesce(bs, '') not in ('admin', 'segreteria') then raise exception 'base non valida' using errcode = 'P0001', hint = 'dextera_ruolo_personale'; end if;
    pm := '{}';
  else
    bs := null;
    if p -> 'permessi' is not null and jsonb_typeof(p -> 'permessi') <> 'array' then
      raise exception 'formato non valido' using errcode = 'P0001', hint = 'dextera_permessi_formato';
    end if;
    select coalesce(array_agg(distinct q order by q), '{}') into pm from jsonb_array_elements_text(coalesce(p -> 'permessi', '[]'::jsonb)) q;
    if not pm <@ array['vedi', 'studenti', 'leggi_studenti', 'pagamenti', 'contenuti', 'offerta', 'casate', 'badge', 'classi']::text[] then
      raise exception 'permesso non valido' using errcode = 'P0001', hint = 'dextera_ruolo_permesso';
    end if;
    -- chi c'è vede l'ente; chi gestisce gli studenti li legge anche
    pm := array(select distinct q from unnest(pm || array['vedi'] || case when 'studenti' = any (pm) then array['leggi_studenti'] else '{}'::text[] end) q order by q);
  end if;
  if exists (select 1 from public.dextera_ruoli where tipo = t and lower(btrim(nome)) = lower(nm) and id is distinct from i) then
    raise exception 'c''è già un ruolo con questo nome' using errcode = 'P0001', hint = 'dextera_ruolo_nome';
  end if;
  if i is null then
    i := 'p_' || substr(md5(gen_random_uuid()::text), 1, 8);
    insert into public.dextera_ruoli (id, tipo, nome, base, permessi, creato_da) values (i, t, nm, bs, pm, a);
  else
    update public.dextera_ruoli set nome = nm, permessi = pm where id = i;
  end if;
  perform private.registra('ruolo_personale', a, null, jsonb_build_object('id', i, 'tipo', t, 'nome', nm, 'base', bs, 'permessi', to_jsonb(pm)));
  return interno.dextera_gestionale_conf();
end $$;

create or replace function interno.dextera_admin_ruolo_personale_togli(p_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_superadmin(); x public.dextera_ruoli;
begin
  select * into x from public.dextera_ruoli where id = p_id for update;
  if not found then raise exception 'ruolo non trovato' using errcode = 'P0001', hint = 'dextera_ruolo_personale'; end if;
  if exists (select 1 from public.staff_role where profilo = p_id) or exists (select 1 from public.dextera_ente_staff where ruolo = p_id) then
    raise exception 'ruolo in uso' using errcode = 'P0001', hint = 'dextera_ruolo_in_uso';
  end if;
  delete from public.dextera_ruoli where id = p_id;
  update public.dextera_gestionale_conf set nascoste = nascoste - p_id where id and nascoste ? p_id;
  perform private.registra('ruolo_personale_tolto', a, null, jsonb_build_object('id', p_id, 'nome', x.nome, 'tipo', x.tipo));
  return interno.dextera_gestionale_conf();
end $$;

-- dà o toglie (null) un ruolo di Dextera nuovo a una persona dello staff: la sua base deve essere quella del ruolo
create or replace function interno.dextera_admin_profilo(p_user uuid, p_profilo text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_superadmin(); b text;
begin
  select ruolo into b from public.staff_role where user_id = p_user for update;
  if not found then raise exception 'non è dello staff' using errcode = 'P0001', hint = 'dextera_ruolo'; end if;
  if p_profilo is not null and not exists (select 1 from public.dextera_ruoli where id = p_profilo and tipo = 'dextera' and base = b) then
    raise exception 'ruolo non valido per questa persona' using errcode = 'P0001', hint = 'dextera_ruolo_personale';
  end if;
  update public.staff_role set profilo = p_profilo where user_id = p_user and profilo is distinct from p_profilo;
  if found then perform private.registra('ruolo_personale_dato', a, p_user, jsonb_build_object('profilo', p_profilo)); end if;
  return true;
end $$;

-- il gestionale legge il ruolo nuovo di chi entra; l'elenco dello staff lo mostra
create or replace function interno.dextera_staff() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('ruolo', s.ruolo, 'nome', s.nome, 'area', s.area, 'aree', to_jsonb(s.aree), 'profilo', s.profilo,
    'super', exists (select 1 from public.dextera_superadmin x where x.user_id = s.user_id))
  from public.staff_role s where s.user_id = (select auth.uid())
$$;
do $$
declare d text; f text;
begin
  f := coalesce(to_regprocedure('interno.dextera_admin_staff()'), to_regprocedure('public.dextera_admin_staff()'))::text;
  d := pg_get_functiondef(f::regprocedure);
  if position('''profilo'', s.profilo' in d) = 0 then
    if position('''aree'', to_jsonb(s.aree),' in d) = 0 then raise exception 'v0.209.0: % non è quella attesa', f; end if;
    execute replace(d, '''aree'', to_jsonb(s.aree),', '''aree'', to_jsonb(s.aree), ''profilo'', s.profilo,');
  end if;
end $$;

revoke all on function interno.dextera_admin_ruolo_personale_salva(jsonb), interno.dextera_admin_ruolo_personale_togli(text),
  interno.dextera_admin_profilo(uuid, text) from public, anon, authenticated, service_role;
grant execute on function interno.dextera_admin_ruolo_personale_salva(jsonb), interno.dextera_admin_ruolo_personale_togli(text),
  interno.dextera_admin_profilo(uuid, text) to authenticated;
create or replace function public.dextera_admin_ruolo_personale_salva(p jsonb) returns jsonb language sql security invoker set search_path = '' as 'select interno.dextera_admin_ruolo_personale_salva($1)';
create or replace function public.dextera_admin_ruolo_personale_togli(p_id text) returns jsonb language sql security invoker set search_path = '' as 'select interno.dextera_admin_ruolo_personale_togli($1)';
create or replace function public.dextera_admin_profilo(p_user uuid, p_profilo text) returns boolean language sql security invoker set search_path = '' as 'select interno.dextera_admin_profilo($1, $2)';
revoke all on function public.dextera_admin_ruolo_personale_salva(jsonb), public.dextera_admin_ruolo_personale_togli(text), public.dextera_admin_profilo(uuid, text) from public, anon;
grant execute on function public.dextera_admin_ruolo_personale_salva(jsonb), public.dextera_admin_ruolo_personale_togli(text), public.dextera_admin_profilo(uuid, text) to authenticated;

commit;
notify pgrst, 'reload schema';
