-- Dextera v0.233.0, Corso Standard ABA fase 9 (docs/corso-standard-aba/piano-codice.md): permessi per ruolo e per ente su 📅 Calendario,
-- 📖 schede di «Leggi e guarda» e 🎬 Reel. Prima della fase 9 calendario e reel li usava solo il super amministratore, le schede gli amministratori.
--
-- 1. Permessi nuovi «calendario», «schede», «reel». Li dà il super amministratore in «🔐 Ruoli e permessi»:
--    · ai ruoli di sempre (amministratore e segreteria di Dextera; referente, amministrazione, LDM, collaboratore e docente dell'ente):
--      colonna nuova dextera_gestionale_conf.permessi {ruolo: ["calendario", …]};
--    · ai ruoli nuovi (dextera_ruoli.permessi, tipo «dextera» o «ente»).
--    Nessun ruolo li ha di serie (come prima: solo il super). Il referente non li ha da solo (private.ente_ruolo_puo li legge dalla
--    configurazione anche per lui).
-- 2. Dove valgono:
--    · persona di Dextera (amministratore o segreteria con la verifica in due passaggi, o un ruolo nuovo di Dextera) col permesso: ovunque;
--    · staff dell'ente col permesso (non il docente): calendario delle classi dell'ente, schede e reel delle galassie dell'ente
--      (quelle di cui l'ente è proprietario, private.galassia_ente). Ente diverso: rifiutato (hint dextera_permesso_corso);
--    · docente di una classe (dextera_classe_docenti, dell'ente o di Dextera) se il ruolo «docente» ha il permesso: calendario della sua
--      classe, schede e reel della galassia della sua classe (es. il docente di ABA mette link e registrazioni della sua classe).
--    · il super amministratore sempre.
-- 3. Le funzioni del gestionale delle fasi 3 (dextera_admin_lezion*) e 8 (dextera_admin_reel*) controllano il permesso al posto di
--    private.solo_superadmin() (riscritte leggendone la definizione). Le schede: le funzioni degli amministratori restano come sono
--    (Struttura), e per chi ha il permesso ci sono funzioni nuove limitate ai campi «leggi» e «strategia» dei satelliti della galassia:
--    dextera_corso_struttura, dextera_corso_nodo_salva, dextera_corso_nodo_togli, dextera_corso_struttura_pubblica (versione nuova = ultima
--    versione con schede e strategia di quei satelliti prese dalla bozza), dextera_corso_video, dextera_corso_scheda_video,
--    dextera_corso_video_visto (video delle schede, fase 7).
-- 4. dextera_corso_permessi(): per il gestionale, che cosa può fare chi chiama (voci del menu, classi e galassie fra cui scegliere).
--    dextera_admin_permessi_corso_salva(p): solo il super amministratore.
-- Da applicare dopo aver pubblicato l'app 0.233.0 e dopo i file delle fasi 3–8 (20270210…, 20270211…, 20270212…, 20270213…). Funzioni nuove in
-- «interno» con il ponte in «public». Si può rieseguire; se si riesegue 20270127…, 20270210… o 20270213… va rieseguito anche questo.

begin;

-- ---------- 1. dove si salvano i permessi ----------
alter table public.dextera_gestionale_conf add column if not exists permessi jsonb not null default '{}'::jsonb;
alter table public.dextera_gestionale_conf drop constraint if exists dextera_gestionale_conf_permessi_ok;
alter table public.dextera_gestionale_conf add constraint dextera_gestionale_conf_permessi_ok check (jsonb_typeof(permessi) = 'object');

alter table public.dextera_ruoli drop constraint if exists dextera_ruoli_permessi_check;
alter table public.dextera_ruoli drop constraint if exists dextera_ruoli_permessi_ok;
alter table public.dextera_ruoli add constraint dextera_ruoli_permessi_ok check (permessi <@ array['vedi', 'studenti', 'leggi_studenti', 'pagamenti',
  'contenuti', 'offerta', 'casate', 'badge', 'classi', 'calendario', 'schede', 'reel']::text[]
  and (tipo = 'ente' or permessi <@ array['calendario', 'schede', 'reel']::text[]));

create or replace function private.corso_perm_ok(p text) returns boolean
language sql immutable set search_path = '' as $$ select p in ('calendario', 'schede', 'reel') $$;

-- permesso del corso dei ruoli di sempre (configurazione del super amministratore)
create or replace function private.conf_corso(p_ruolo text, p_perm text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select (c.permessi -> p_ruolo) ? p_perm from public.dextera_gestionale_conf c where c.id), false)
$$;

-- ruoli dell'ente: i permessi del corso non li ha nessuno di serie, nemmeno il referente
create or replace function private.ente_ruolo_puo(r text, p text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case when p in ('calendario', 'schede', 'reel') then
      private.conf_corso(r, p) or exists (select 1 from public.dextera_ruoli x where x.id = r and x.tipo = 'ente' and p = any (x.permessi))
    else case r
      when 'referente' then true
      when 'amministrazione' then p in ('vedi', 'studenti', 'leggi_studenti', 'pagamenti')
      when 'ldm' then p in ('vedi', 'contenuti', 'offerta', 'casate', 'badge', 'classi')
      when 'collaboratore' then p in ('vedi', 'leggi_studenti')
      when 'docente' then false
      else exists (select 1 from public.dextera_ruoli x where x.id = r and x.tipo = 'ente' and p = any (x.permessi)) end end
$$;

-- ---------- 2. chi può, e dove ----------
-- ovunque: super amministratore, oppure persona di Dextera (con la verifica in due passaggi) il cui ruolo ha il permesso
create or replace function private.corso_dx(p_u uuid, p_perm text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_u is not null and (private.e_superadmin(p_u) or exists (select 1 from public.staff_role s
    where s.user_id = p_u and s.ruolo in ('admin', 'segreteria') and (private.e_admin(p_u) or private.e_segreteria(p_u))
      and case when s.profilo is not null then exists (select 1 from public.dextera_ruoli x where x.id = s.profilo and p_perm = any (x.permessi))
               else private.conf_corso(s.ruolo, p_perm) end))
$$;

-- staff di un ente valido con il permesso (il docente no: vale solo per le sue classi)
create or replace function private.ente_corso(p_u uuid, p_ente text, p_perm text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_u is not null and p_ente is not null and exists (select 1 from public.dextera_ente_staff s join public.dextera_enti e on e.id = s.ente_id
    where s.ente_id = p_ente and s.user_id = p_u and s.ruolo <> 'docente' and not e.archiviato and private.ente_ruolo_puo(s.ruolo, p_perm))
$$;

-- docente della classe, se il ruolo «docente» ha il permesso
create or replace function private.docente_corso(p_u uuid, p_classe uuid, p_perm text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_u is not null and private.conf_corso('docente', p_perm)
     and exists (select 1 from public.dextera_classe_docenti d where d.classe_id = p_classe and d.user_id = p_u)
$$;

create or replace function private.puo_classe(p_u uuid, p_classe uuid, p_perm text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.corso_dx(p_u, p_perm)
      or exists (select 1 from public.dextera_classi c where c.id = p_classe and private.ente_corso(p_u, c.ente, p_perm))
      or private.docente_corso(p_u, p_classe, p_perm)
$$;

create or replace function private.puo_galassia(p_u uuid, p_g text, p_perm text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.corso_dx(p_u, p_perm)
      or (p_g is not null and private.ente_corso(p_u, private.galassia_ente(p_g), p_perm))
      or (p_g is not null and private.conf_corso('docente', p_perm) and exists (select 1 from public.dextera_classi c
            join public.dextera_classe_docenti d on d.classe_id = c.id where c.percorso = p_g and not c.archiviata and d.user_id = p_u))
$$;

create or replace function private.corso_classe(p_classe uuid, p_perm text) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid());
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  if p_classe is null or not exists (select 1 from public.dextera_classi where id = p_classe) then
    raise exception 'classe non trovata' using errcode = 'P0001', hint = 'dextera_classe';
  end if;
  if not private.puo_classe(u, p_classe, p_perm) then
    raise exception 'non hai il permesso «%» per questa classe', p_perm using errcode = '42501', hint = 'dextera_permesso_corso';
  end if;
  return u;
end $$;

create or replace function private.corso_galassia(p_g text, p_perm text) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid());
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  if not private.puo_galassia(u, p_g, p_perm) then
    raise exception 'non hai il permesso «%» per questa galassia', p_perm using errcode = '42501', hint = 'dextera_permesso_corso';
  end if;
  return u;
end $$;

-- galassie in cui chi chiama ha il permesso (oltre a «ovunque»): quelle dei suoi enti e quelle delle sue classi
create or replace function private.galassie_corso(p_u uuid, p_perm text) returns text[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(distinct g order by g), '{}') from (
    select unnest(private.galassie_di(s.ente_id)) g from public.dextera_ente_staff s
      where s.user_id = p_u and private.ente_corso(p_u, s.ente_id, p_perm)
    union all
    select c.percorso from public.dextera_classi c join public.dextera_classe_docenti d on d.classe_id = c.id
      where d.user_id = p_u and not c.archiviata and c.percorso is not null and private.conf_corso('docente', p_perm)) x
  where g is not null
$$;

-- satelliti di una galassia secondo i suoi nodi (bozza, poi ultima versione); vuoto per le galassie che stanno solo nei file
create or replace function private.satelliti_galassia(p_g text) returns text[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(distinct x.id order by x.id), '{}') from (
    select n.id from public.nodes n where n.ambito = p_g and n.tipo = 'satellite' and not n.tolto
    union all
    select e ->> 'id' from jsonb_array_elements(private.ultima_righe()) e
      where e ->> 'ambito' = p_g and e ->> 'tipo' = 'satellite' and not coalesce((e ->> 'tolto')::boolean, false)
        and not exists (select 1 from public.nodes n where n.ambito = p_g and n.id = e ->> 'id')) x
$$;

-- il satellite si può toccare con il permesso «schede» di quella galassia?
create or replace function private.corso_satellite(p_g text, p_sat text) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := private.corso_galassia(p_g, 'schede');
begin
  if not private.corso_dx(u, 'schede') and not (p_sat = any (private.satelliti_galassia(p_g))) then
    raise exception 'il satellite non è di questa galassia' using errcode = '42501', hint = 'dextera_permesso_corso';
  end if;
  return u;
end $$;

-- ---------- 3. calendario (fase 3) e reel (fase 8): il permesso al posto del super amministratore ----------
do $$
declare x record; d text;
begin
  for x in select * from (values
    ('interno.dextera_admin_lezioni(uuid)', 'perform private.solo_superadmin();', 'perform private.corso_classe(p_classe, ''calendario'');'),
    ('interno.dextera_admin_lezione_salva(uuid,integer,jsonb)', 'u uuid := private.solo_superadmin();', 'u uuid := private.corso_classe(p_classe, ''calendario'');'),
    ('interno.dextera_admin_lezione_togli(uuid,integer)', 'u uuid := private.solo_superadmin();', 'u uuid := private.corso_classe(p_classe, ''calendario'');'),
    ('interno.dextera_admin_lezione_apri(uuid,integer,timestamptz)', 'u uuid := private.solo_superadmin();', 'u uuid := private.corso_classe(p_classe, ''calendario'');'),
    ('interno.dextera_admin_lezioni_copia(uuid,uuid,integer,boolean)', 'u uuid := private.solo_superadmin(); n integer;',
       'u uuid := private.corso_classe(p_a, ''calendario''); n integer;'),
    ('interno.dextera_admin_lezioni_copia(uuid,uuid,integer,boolean)', '  if p_da is null or p_a is null or p_da = p_a',
       '  perform private.corso_classe(p_da, ''calendario'');' || chr(10) || '  if p_da is null or p_a is null or p_da = p_a'),
    ('interno.dextera_admin_reel_salva(jsonb)', 'u uuid := private.solo_superadmin(); r public.dextera_reel;', 'u uuid := (select auth.uid()); r public.dextera_reel;'),
    ('interno.dextera_admin_reel_salva(jsonb)', 'hint = ''dextera_trovata''; end if;' || chr(10) || '  else',
       'hint = ''dextera_trovata''; end if;' || chr(10) || '    perform private.corso_galassia(r.galassia, ''reel'');' || chr(10) || '  else'),
    ('interno.dextera_admin_reel_salva(jsonb)', '  if r.galassia is null or r.galassia !~',
       '  perform private.corso_galassia(r.galassia, ''reel'');' || chr(10) || '  if r.galassia is null or r.galassia !~'),
    ('interno.dextera_admin_reel_visto(bigint,boolean)', 'u uuid := private.solo_superadmin(); g text;',
       'u uuid := private.corso_galassia((select x.galassia from public.dextera_reel x where x.id = p_id), ''reel''); g text;'),
    ('interno.dextera_admin_reel_togli(bigint)', 'u uuid := private.solo_superadmin(); g text;',
       'u uuid := private.corso_galassia((select x.galassia from public.dextera_reel x where x.id = p_id), ''reel''); g text;'),
    ('interno.dextera_admin_reel_accendi(text,boolean)', 'u uuid := private.solo_superadmin();', 'u uuid := private.corso_galassia(p_galassia, ''reel'');')
  ) v(f, vecchio, nuovo) loop
    d := pg_get_functiondef(to_regprocedure(x.f));
    if d is null then raise exception 'v0.233.0: manca %', x.f; end if;
    if position(x.nuovo in d) > 0 then continue; end if;
    if position(x.vecchio in d) = 0 then raise exception 'v0.233.0: % non contiene «%»', x.f, x.vecchio; end if;
    execute replace(d, x.vecchio, x.nuovo);
  end loop;
end $$;

-- elenco e reel di una galassia: chi non ha il permesso ovunque vede solo le sue galassie
create or replace function interno.dextera_admin_reel(p_galassia text default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); tutte boolean; mie text[];
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  tutte := private.corso_dx(u, 'reel');
  if p_galassia is not null then perform private.corso_galassia(p_galassia, 'reel'); end if;
  mie := case when tutte then null else private.galassie_corso(u, 'reel') end;
  if not tutte and cardinality(mie) = 0 then
    raise exception 'non hai il permesso «reel»' using errcode = '42501', hint = 'dextera_permesso_corso';
  end if;
  return jsonb_build_object(
    'galassie', coalesce((select jsonb_agg(jsonb_build_object('galassia', g.galassia, 'acceso', coalesce(c.acceso, false),
        'reel', (select count(*) from public.dextera_reel r where r.galassia = g.galassia),
        'attivi', (select count(*) from public.dextera_reel r where r.galassia = g.galassia and r.attivo)) order by g.galassia)
      from (select galassia from public.dextera_reel union select galassia from public.dextera_reel_conf union select unnest(coalesce(mie, '{}'))) g
      left join public.dextera_reel_conf c on c.galassia = g.galassia
      where tutte or g.galassia = any (mie)), '[]'::jsonb),
    'galassia', p_galassia,
    'acceso', coalesce((select acceso from public.dextera_reel_conf where galassia = p_galassia), false),
    'items', coalesce((select jsonb_agg(private.reel_json(r, true) order by r.ordine, r.id) from public.dextera_reel r where r.galassia = p_galassia), '[]'::jsonb));
end $$;

-- ---------- 4. schede di «Leggi e guarda» (fasi 6–7) per chi ha il permesso ----------
-- bozza utile all'editor: voce del catalogo e nodi della galassia, righe della mappa dei suoi satelliti
create or replace function interno.dextera_corso_struttura(p_galassia text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := private.corso_galassia(p_galassia, 'schede'); s text[] := private.satelliti_galassia(p_galassia); tutte boolean := private.corso_dx(u, 'schede');
begin
  return jsonb_build_object('galassia', p_galassia, 'tutte', tutte, 'satelliti', to_jsonb(s),
    'bozza', (select coalesce(jsonb_agg(jsonb_build_object('ambito', n.ambito, 'id', n.id, 'tipo', n.tipo, 'dati', n.dati, 'nuovo', n.nuovo,
                'tolto', n.tolto, 'il', n.aggiornato_il, 'da', private.nome_di(n.aggiornato_da)) order by n.ambito, n.id), '[]'::jsonb)
              from public.nodes n
              where n.ambito = p_galassia or (n.ambito = 'catalogo' and n.id = p_galassia)
                 or (n.ambito = 'mappa' and n.tipo = 'satellite' and (tutte or n.id = any (s)))),
    'ultima', (select jsonb_build_object('numero', r.numero, 'struttura', '[]'::jsonb) from public.releases r order by r.numero desc limit 1),
    'versioni', '[]'::jsonb);
end $$;

-- salva schede e strategia di un satellite della mappa: gli altri campi della riga devono restare quelli della bozza
create or replace function interno.dextera_corso_nodo_salva(p_galassia text, p_ambito text, p_id text, p_tipo text, p_dati jsonb,
  p_nuovo boolean, p_tolto boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.corso_satellite(p_galassia, p_id); n public.nodes;
begin
  if p_ambito is distinct from 'mappa' or p_tipo is distinct from 'satellite' or coalesce(p_tolto, false)
     or p_dati is null or jsonb_typeof(p_dati) <> 'object' then
    raise exception 'si cambiano solo schede e strategia dei satelliti' using errcode = '42501', hint = 'dextera_permesso_corso';
  end if;
  select * into n from public.nodes where ambito = 'mappa' and id = p_id;
  if (p_dati - 'leggi' - 'strategia') is distinct from (coalesce(n.dati, '{}'::jsonb) - 'leggi' - 'strategia')
     or coalesce(p_nuovo, false) is distinct from coalesce(n.nuovo, false) or coalesce(n.tolto, false) then
    raise exception 'si cambiano solo schede e strategia' using errcode = '42501', hint = 'dextera_permesso_corso';
  end if;
  perform private.nodo_valido('mappa', p_id, 'satellite', p_dati, coalesce(n.nuovo, false), false);
  if n.id is null and (select count(*) from public.nodes) >= 3000 then
    raise exception 'troppi nodi nella bozza' using errcode = 'P0001', hint = 'dextera_nodo_troppi';
  end if;
  insert into public.nodes as x (ambito, id, tipo, dati, nuovo, tolto, aggiornato_da, aggiornato_il)
    values ('mappa', p_id, 'satellite', p_dati, coalesce(n.nuovo, false), false, u, now())
  on conflict (ambito, id) do update set dati = excluded.dati, aggiornato_da = excluded.aggiornato_da, aggiornato_il = excluded.aggiornato_il
    where x.ambito = excluded.ambito and x.id = excluded.id;
  perform private.registra('schede', u, null, jsonb_build_object('galassia', p_galassia, 'satellite', p_id, 'cosa', 'schede salvate nella bozza'));
  return jsonb_build_object('il', now());
end $$;

-- «Come nei file»: toglie schede e strategia dalla riga (la riga resta se ha altri campi)
create or replace function interno.dextera_corso_nodo_togli(p_galassia text, p_ambito text, p_id text) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.corso_satellite(p_galassia, p_id); n public.nodes;
begin
  if p_ambito is distinct from 'mappa' then
    raise exception 'si cambiano solo schede e strategia dei satelliti' using errcode = '42501', hint = 'dextera_permesso_corso';
  end if;
  select * into n from public.nodes where ambito = 'mappa' and id = p_id;
  if n.id is null then return; end if;
  if (n.dati - 'leggi' - 'strategia') = '{}'::jsonb and not n.nuovo and not n.tolto then
    delete from public.nodes where ambito = 'mappa' and id = p_id;
  else
    update public.nodes set dati = dati - 'leggi' - 'strategia', aggiornato_da = u, aggiornato_il = now() where ambito = 'mappa' and id = p_id;
  end if;
  perform private.registra('schede', u, null, jsonb_build_object('galassia', p_galassia, 'satellite', p_id, 'cosa', 'schede come nei file'));
end $$;

-- «Pubblica le schede»: versione nuova = ultima versione con schede e strategia dei satelliti della galassia prese dalla bozza
-- (gli altri cambiamenti della bozza restano da pubblicare dagli amministratori)
create or replace function interno.dextera_corso_struttura_pubblica(p_galassia text, p_nota text) returns integer
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.corso_galassia(p_galassia, 'schede'); s text[] := private.satelliti_galassia(p_galassia);
  ult jsonb := private.ultima_righe(); nuovo jsonb; v int;
begin
  if cardinality(s) = 0 then raise exception 'niente da pubblicare' using errcode = 'P0001', hint = 'dextera_uguale'; end if;
  with b as (select n.id, n.dati, n.nuovo from public.nodes n where n.ambito = 'mappa' and n.id = any (s)),
  campi as (select b.id, coalesce((select jsonb_object_agg(k, b.dati -> k) from unnest(array['leggi', 'strategia']) k where b.dati ? k), '{}'::jsonb) c
            from b where not b.nuovo),
  vecchie as (select e, e ->> 'ambito' a, e ->> 'id' i from jsonb_array_elements(ult) e),
  righe as (
    select case when v.a = 'mappa' and v.i = any (s) then
             jsonb_set(v.e, '{dati}', (coalesce(v.e -> 'dati', '{}'::jsonb) - 'leggi' - 'strategia') || coalesce((select c.c from campi c where c.id = v.i), '{}'::jsonb))
           else v.e end r, v.a, v.i
    from vecchie v
    where not (v.a = 'mappa' and v.i = any (s) and not exists (select 1 from b where b.id = v.i and b.nuovo) and
               ((coalesce(v.e -> 'dati', '{}'::jsonb) - 'leggi' - 'strategia') || coalesce((select c.c from campi c where c.id = v.i), '{}'::jsonb)) = '{}'::jsonb
               and not coalesce((v.e ->> 'nuovo')::boolean, false) and not coalesce((v.e ->> 'tolto')::boolean, false))
    union all
    select jsonb_build_object('ambito', 'mappa', 'id', c.id, 'tipo', 'satellite', 'dati', c.c, 'nuovo', false, 'tolto', false), 'mappa', c.id
    from campi c where c.c <> '{}'::jsonb and not exists (select 1 from vecchie v where v.a = 'mappa' and v.i = c.id))
  select coalesce(jsonb_agg(r order by a, i), '[]'::jsonb) into nuovo from righe;
  if nuovo = ult then raise exception 'niente da pubblicare' using errcode = 'P0001', hint = 'dextera_uguale'; end if;
  insert into public.releases (contenuto, nota, creato_da)
    values (jsonb_build_object('struttura', nuovo),
            left(coalesce(nullif(btrim(p_nota), ''), 'Schede di «Leggi e guarda» · ' || p_galassia), 300), u)
    returning numero into v;
  perform private.registra('schede', u, null, jsonb_build_object('galassia', p_galassia, 'numero', v, 'cosa', 'schede pubblicate'));
  return v;
end $$;

-- video delle schede (fase 7) dei satelliti della galassia, con i prodotti che li possono sbloccare
create or replace function interno.dextera_corso_video(p_galassia text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := private.corso_galassia(p_galassia, 'schede'); s text[] := private.satelliti_galassia(p_galassia);
  tutte boolean := private.corso_dx(u, 'schede'); en text := private.galassia_ente(p_galassia);
begin
  return jsonb_build_object(
    'items', coalesce((select jsonb_agg(private.item_json(i, true) || jsonb_build_object('prodotto', i.prodotto, 'visto_nome', i.visto_nome, 'scheda', true) order by i.id)
      from public.study_items i where i.scheda and i.tipo = 'video' and (tutte or i.nodo = any (s))), '[]'::jsonb),
    'prodotti', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'nome', p.nome) order by p.nome)
      from public.products p where p.ente is null or p.ente = en), '[]'::jsonb));
end $$;

-- crea o aggiorna il video di una scheda (stessi controlli di dextera_admin_studia_salva per i campi di un video)
create or replace function interno.dextera_corso_scheda_video(p_galassia text, p jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare u uuid; v text; nid bigint; vecchio public.study_items; r public.study_items; en text := private.galassia_ente(p_galassia);
begin
  if p is null or jsonb_typeof(p) <> 'object' or coalesce(p ->> 'tipo', 'video') <> 'video' then
    raise exception 'video non valido' using errcode = 'P0001', hint = 'dextera_studia';
  end if;
  u := private.corso_satellite(p_galassia, p ->> 'nodo');
  nid := nullif(p ->> 'id', '')::bigint;
  if nid is not null then
    select * into vecchio from public.study_items where id = nid for update;
    if vecchio.id is null or not vecchio.scheda then raise exception 'non è il video di una scheda' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
    perform private.corso_satellite(p_galassia, vecchio.nodo);
  end if;
  v := nullif(p ->> 'video', '');
  if v is not null and v !~ '^[A-Za-z0-9_-]{11}$' then raise exception 'video' using errcode = 'P0001', hint = 'dextera_video'; end if;
  if nullif(p ->> 'prodotto', '') is not null and not exists (select 1 from public.products x where x.id = p ->> 'prodotto' and (x.ente is null or x.ente = en)) then
    raise exception 'prodotto' using errcode = 'P0001', hint = 'dextera_prodotto';
  end if;
  begin
    r.nodo := p ->> 'nodo'; r.corso := p ->> 'corso'; r.titolo := btrim(coalesce(p ->> 'titolo', '')); r.video := v;
    r.minuti := nullif(p ->> 'minuti', '')::numeric; r.ordine := coalesce(nullif(p ->> 'ordine', '')::int, 0);
    r.attivo := coalesce((p ->> 'attivo')::boolean, false); r.pagamento := coalesce((p ->> 'pagamento')::boolean, false);
    r.prodotto := nullif(p ->> 'prodotto', '');
  exception when invalid_text_representation or numeric_value_out_of_range or datatype_mismatch then
    raise exception 'contenuto non valido' using errcode = 'P0001', hint = 'dextera_studia';
  end;
  if vecchio.id is not null and r.video is not distinct from vecchio.video then
    r.visto_da := vecchio.visto_da; r.visto_nome := vecchio.visto_nome; r.visto_il := vecchio.visto_il;
  end if;
  if r.attivo and r.visto_il is null then raise exception 'video non visto' using errcode = 'P0001', hint = 'dextera_video_visto'; end if;
  begin
    if vecchio.id is null then
      insert into public.study_items (nodo, corso, tipo, titolo, anteprima, testo, video, minuti, breve, domande, ordine, attivo, pagamento, prodotto, scheda, aggiornato_da)
      values (r.nodo, r.corso, 'video', r.titolo, '', '', r.video, r.minuti, false, '{}', r.ordine, r.attivo, r.pagamento, r.prodotto, true, u)
      returning id into nid;
    else
      update public.study_items set nodo = r.nodo, corso = r.corso, titolo = r.titolo, video = r.video, minuti = r.minuti, ordine = r.ordine,
        attivo = r.attivo, pagamento = r.pagamento, prodotto = r.prodotto, visto_da = r.visto_da, visto_nome = r.visto_nome, visto_il = r.visto_il,
        aggiornato_da = u, aggiornato_il = now()
      where id = nid;
    end if;
  exception when check_violation or not_null_violation then
    raise exception 'contenuto non valido' using errcode = 'P0001', hint = 'dextera_studia';
  end;
  perform private.registra('schede', u, null, jsonb_build_object('galassia', p_galassia, 'satellite', r.nodo, 'video', nid, 'cosa', 'video della scheda salvato'));
  return nid;
end $$;

create or replace function interno.dextera_corso_video_visto(p_galassia text, p_id bigint, p_visto boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid; r public.study_items;
begin
  select * into r from public.study_items where id = p_id and scheda and tipo = 'video';
  if r.id is null then raise exception 'contenuto inesistente' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  u := private.corso_satellite(p_galassia, r.nodo);
  if p_visto then
    update public.study_items set visto_da = u, visto_nome = private.nome_staff(u), visto_il = now() where id = p_id returning * into r;
  else
    update public.study_items set visto_da = null, visto_nome = null, visto_il = null, attivo = false where id = p_id returning * into r;
  end if;
  perform private.registra('schede', u, null, jsonb_build_object('galassia', p_galassia, 'video', p_id, 'cosa', case when p_visto then 'video visto' else 'segno «visto» tolto' end));
  return private.item_json(r, true) || jsonb_build_object('prodotto', r.prodotto, 'visto_nome', r.visto_nome);
end $$;

-- ---------- 5. che cosa può fare chi chiama (gestionale) ----------
create or replace function interno.dextera_corso_permessi() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); o jsonb := '{}'::jsonb; p text; tutte boolean; ha boolean; gal text[];
begin
  if u is null then return null; end if;
  foreach p in array array['calendario', 'schede', 'reel'] loop
    tutte := private.corso_dx(u, p);
    ha := tutte or exists (select 1 from public.dextera_ente_staff s where s.user_id = u and private.ente_corso(u, s.ente_id, p))
       or (private.conf_corso('docente', p) and exists (select 1 from public.dextera_classe_docenti d join public.dextera_classi c on c.id = d.classe_id
             where d.user_id = u and not c.archiviata));
    if p = 'calendario' then
      o := o || jsonb_build_object(p, jsonb_build_object('ha', ha, 'tutte', tutte,
        'classi', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'percorso', c.percorso, 'ente', c.ente, 'archiviata', c.archiviata,
            'studenti', (select count(*) from public.dextera_classe_studenti s where s.classe_id = c.id)) order by c.archiviata, c.nome)
          from public.dextera_classi c where ha and private.puo_classe(u, c.id, p)), '[]'::jsonb)));
    else
      gal := case when ha and not tutte then private.galassie_corso(u, p) else '{}' end;
      o := o || jsonb_build_object(p, jsonb_build_object('ha', ha, 'tutte', tutte, 'galassie', to_jsonb(gal)));
    end if;
  end loop;
  return o || jsonb_build_object('super', private.e_superadmin(u));
end $$;

-- ---------- 6. «Ruoli e permessi»: il super amministratore dà i permessi ----------
create or replace function interno.dextera_gestionale_conf() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('nascoste', coalesce((select nascoste from public.dextera_gestionale_conf where id), '{"admin": ["str", "uni", "pk"]}'::jsonb),
                            'voci', private.gestionale_voci(), 'ruoli', private.ruoli_personali(),
                            'permessi', coalesce((select permessi from public.dextera_gestionale_conf where id), '{}'::jsonb))
$$;

-- p: {ruolo: ["calendario", "schede", "reel"]} per i ruoli di sempre e per i ruoli nuovi (id p_…). Un ruolo assente non cambia.
create or replace function interno.dextera_admin_permessi_corso_salva(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_superadmin(); r text; l text[]; c jsonb;
begin
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'formato non valido' using errcode = 'P0001', hint = 'dextera_permessi_formato'; end if;
  c := coalesce((select permessi from public.dextera_gestionale_conf where id), '{}'::jsonb);
  for r in select jsonb_object_keys(p) loop
    if jsonb_typeof(p -> r) <> 'array' then raise exception 'formato non valido' using errcode = 'P0001', hint = 'dextera_permessi_formato'; end if;
    select coalesce(array_agg(distinct x order by x), '{}') into l from jsonb_array_elements_text(p -> r) x;
    if not l <@ array['calendario', 'schede', 'reel']::text[] then
      raise exception 'permesso non valido' using errcode = 'P0001', hint = 'dextera_ruolo_permesso';
    end if;
    if r in ('admin', 'segreteria', 'referente', 'amministrazione', 'ldm', 'collaboratore', 'docente') then
      c := case when cardinality(l) = 0 then c - r else c || jsonb_build_object(r, to_jsonb(l)) end;
    elsif exists (select 1 from public.dextera_ruoli where id = r) then
      update public.dextera_ruoli set permessi = array(select distinct q from unnest(
          array(select q from unnest(permessi) q where not private.corso_perm_ok(q)) || l) q order by q)
        where id = r;
    else
      raise exception 'ruolo sconosciuto: %', r using errcode = 'P0001', hint = 'dextera_permessi_ruolo';
    end if;
  end loop;
  insert into public.dextera_gestionale_conf (id, permessi, aggiornato_da, aggiornato_il) values (true, c, a, now())
    on conflict (id) do update set permessi = excluded.permessi, aggiornato_da = a, aggiornato_il = now();
  perform private.registra('gestionale_permessi', a, null, jsonb_build_object('permessi_corso', p));
  return interno.dextera_gestionale_conf();
end $$;

-- i ruoli nuovi tengono i permessi del corso anche quando si rinominano o si cambiano gli altri permessi
do $$
declare d text; x record;
begin
  d := pg_get_functiondef(to_regprocedure('interno.dextera_admin_ruolo_personale_salva(jsonb)'));
  if position('private.corso_perm_ok' in d) > 0 then return; end if;
  for x in select * from (values
    ('    update public.dextera_ruoli set nome = nm, permessi = pm where id = i;',
     '    update public.dextera_ruoli set nome = nm, permessi = array(select distinct q from unnest(pm || array(select q from unnest(permessi) q where private.corso_perm_ok(q))) q order by q) where id = i;')
  ) v(vecchio, nuovo) loop
    if position(x.vecchio in d) = 0 then raise exception 'v0.233.0: dextera_admin_ruolo_personale_salva non contiene «%»', x.vecchio; end if;
    d := replace(d, x.vecchio, x.nuovo);
  end loop;
  execute d;
end $$;

-- ---------- 7. permessi delle funzioni e funzioni ponte ----------
revoke all on function private.corso_perm_ok(text), private.conf_corso(text, text), private.ente_ruolo_puo(text, text), private.corso_dx(uuid, text),
  private.ente_corso(uuid, text, text), private.docente_corso(uuid, uuid, text), private.puo_classe(uuid, uuid, text), private.puo_galassia(uuid, text, text),
  private.corso_classe(uuid, text), private.corso_galassia(text, text), private.galassie_corso(uuid, text), private.satelliti_galassia(text),
  private.corso_satellite(text, text) from public, anon, authenticated;

do $$ declare f record; begin
  for f in select * from (values
      ('dextera_admin_reel', 'p_galassia text default null', 'jsonb', 'stable', 'select interno.dextera_admin_reel($1)'),
      ('dextera_corso_struttura', 'p_galassia text', 'jsonb', 'stable', 'select interno.dextera_corso_struttura($1)'),
      ('dextera_corso_nodo_salva', 'p_galassia text, p_ambito text, p_id text, p_tipo text, p_dati jsonb, p_nuovo boolean, p_tolto boolean', 'jsonb', 'volatile',
         'select interno.dextera_corso_nodo_salva($1, $2, $3, $4, $5, $6, $7)'),
      ('dextera_corso_nodo_togli', 'p_galassia text, p_ambito text, p_id text', 'void', 'volatile', 'select interno.dextera_corso_nodo_togli($1, $2, $3)'),
      ('dextera_corso_struttura_pubblica', 'p_galassia text, p_nota text', 'integer', 'volatile', 'select interno.dextera_corso_struttura_pubblica($1, $2)'),
      ('dextera_corso_video', 'p_galassia text', 'jsonb', 'stable', 'select interno.dextera_corso_video($1)'),
      ('dextera_corso_scheda_video', 'p_galassia text, p jsonb', 'bigint', 'volatile', 'select interno.dextera_corso_scheda_video($1, $2)'),
      ('dextera_corso_video_visto', 'p_galassia text, p_id bigint, p_visto boolean', 'jsonb', 'volatile', 'select interno.dextera_corso_video_visto($1, $2, $3)'),
      ('dextera_corso_permessi', '', 'jsonb', 'stable', 'select interno.dextera_corso_permessi()'),
      ('dextera_gestionale_conf', '', 'jsonb', 'stable', 'select interno.dextera_gestionale_conf()'),
      ('dextera_admin_permessi_corso_salva', 'p jsonb', 'jsonb', 'volatile', 'select interno.dextera_admin_permessi_corso_salva($1)')
    ) v(nome, args, rit, vol, corpo) loop
    execute format('revoke all on function interno.%I from public, anon, authenticated, service_role', f.nome);
    execute format('grant execute on function interno.%I to authenticated', f.nome);
    execute format('create or replace function public.%I(%s) returns %s language sql %s security invoker set search_path = %L as %L',
      f.nome, f.args, f.rit, f.vol, '', f.corpo);
    execute format('comment on function public.%I is %L', f.nome,
      'Funzione ponte: chiama interno.' || f.nome || ' (security definer, non esposta dall''API).');
    execute format('revoke all on function public.%I from public, anon, authenticated, service_role', f.nome);
    execute format('grant execute on function public.%I to authenticated', f.nome);
  end loop;
end $$;

commit;

notify pgrst, 'reload schema';
