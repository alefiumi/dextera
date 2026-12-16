-- Dextera v0.205.0: rilascio D, ruoli sotto il referente e configurazioni del contratto (scelte dell'autore del 16/12/2026).
-- Da applicare dall'autore dallo SQL Editor dopo aver pubblicato l'app 0.205.0. Si può rieseguire.
--
-- Ruoli dello staff di un ente (dextera_ente_staff.ruolo):
--   referente       amministratore dell'ente: tutto ciò che il contratto permette, e lo staff (dentro la delega e i limiti);
--   amministrazione segreteria dell'ente: studenti (scheda completa con email, aggiungi, togli), iscrizioni, rate e ricevute;
--                   niente offerta, badge, casate, classi, privacy né staff;
--   ldm             learning development manager: contenuti dell'ente (offerta delle galassie, badge, casate, archivio), classi
--                   dell'ente (crea, docenti, studenti) e avanzamento di tutte le classi; niente studenti (email) né pagamenti;
--   docente         solo le sue classi («Le mie classi» del gestionale, avanzamento senza email); non vede la scheda dell'ente;
--   collaboratore   come prima: vede la scheda dell'ente senza cambiare nulla.
-- Configurazioni del contratto (dextera_enti.contratto_conf, le cambiano amministratori e super amministratore di Dextera):
--   funzioni accese o spente: offerta, casate, badge, classi, incassi (spente: lo staff dell'ente non le usa, anche sul server);
--   limiti: quante persone per ruolo (amministrazione, ldm, docente, collaboratore) e quante classi non archiviate;
--   delega: quali ruoli il referente nomina da sé (gli altri li nomina Dextera). Vuoto = tutto acceso, nessun limite, delega piena.
-- Amministratori e segreteria di Dextera passano sempre (contratto compreso). Le funzioni già scritte si aprono ai nuovi ruoli cambiando
-- solo il loro controllo dei permessi (blocco «riscrive» più sotto: legge la definizione attuale e la riscrive con il permesso giusto).

begin;

-- ---------- ruoli ----------
do $$
declare c text;
begin
  for c in select conname from pg_constraint where conrelid = 'public.dextera_ente_staff'::regclass and contype = 'c'
           and pg_get_constraintdef(oid) like '%ruolo%' loop
    execute format('alter table public.dextera_ente_staff drop constraint %I', c);
  end loop;
end $$;
alter table public.dextera_ente_staff add constraint dextera_ente_staff_ruolo_check
  check (ruolo in ('referente', 'amministrazione', 'ldm', 'docente', 'collaboratore'));

-- ---------- contratto ----------
alter table public.dextera_enti add column if not exists contratto_conf jsonb not null default '{}'::jsonb;
do $$ begin
  alter table public.dextera_enti add constraint dextera_enti_contratto_conf_check
    check (jsonb_typeof(contratto_conf) = 'object' and pg_column_size(contratto_conf) < 4000);
exception when duplicate_object then null; end $$;

-- configurazione completa (con i valori di serie al posto di ciò che manca)
create or replace function private.ente_conf(p_ente text) returns jsonb
language sql stable security definer set search_path = '' as $$
  with c as (select coalesce((select contratto_conf from public.dextera_enti where id = p_ente), '{}'::jsonb) c)
  select jsonb_build_object(
    'funzioni', (select jsonb_object_agg(f, coalesce((c.c -> 'funzioni' ->> f)::boolean, true)) from unnest(array['offerta', 'casate', 'badge', 'classi', 'incassi']) f),
    'limiti', (select jsonb_object_agg(l, case when jsonb_typeof(c.c -> 'limiti' -> l) = 'number' then c.c -> 'limiti' -> l else 'null'::jsonb end)
               from unnest(array['amministrazione', 'ldm', 'docente', 'collaboratore', 'classi']) l),
    'delega', case when jsonb_typeof(c.c -> 'delega') = 'array' then c.c -> 'delega' else '["amministrazione", "ldm", "docente", "collaboratore"]'::jsonb end)
  from c
$$;
create or replace function private.ente_funzione(p_ente text, f text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((private.ente_conf(p_ente) -> 'funzioni' ->> f)::boolean, true)
$$;

-- che cosa fa ogni ruolo
create or replace function private.ente_ruolo_puo(r text, p text) returns boolean
language sql immutable set search_path = '' as $$
  select case r
    when 'referente' then true
    when 'amministrazione' then p in ('vedi', 'studenti', 'pagamenti')
    when 'ldm' then p in ('vedi', 'contenuti', 'offerta', 'casate', 'badge', 'classi')
    when 'collaboratore' then p = 'vedi'
    else false end
$$;
-- permesso p nell'ente per chi chiama; funzione del contratto spenta: «spenta nel contratto». Amministratori e segreteria passano sempre.
create or replace function private.ente_puo(p_ente text, p text) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); r text;
  f text := case p when 'offerta' then 'offerta' when 'casate' then 'casate' when 'badge' then 'badge' when 'classi' then 'classi'
                   when 'pagamenti' then 'incassi' end;
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  select ruolo into r from public.dextera_ente_staff where ente_id = p_ente and user_id = u;
  if private.e_admin(u) or private.e_segreteria(u) then return u; end if;
  if r is not null and private.ente_ruolo_puo(r, p) then
    if f is null or private.ente_funzione(p_ente, f) then return u; end if;
    raise exception 'funzione spenta nel contratto dell''ente' using errcode = 'P0001', hint = 'dextera_contratto_funzione';
  end if;
  return private.solo_segreteria();
end $$;
-- come prima: con p_referente solo il referente, altrimenti chi vede la scheda (non il docente, che vede solo le sue classi)
create or replace function private.solo_ente(p_ente text, p_referente boolean) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); r text;
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  select ruolo into r from public.dextera_ente_staff where ente_id = p_ente and user_id = u;
  if r = 'referente' or (not p_referente and r in ('amministrazione', 'ldm', 'collaboratore')) then return u; end if;
  return private.solo_segreteria();
end $$;
revoke all on function private.ente_conf(text), private.ente_funzione(text, text), private.ente_ruolo_puo(text, text), private.ente_puo(text, text),
  private.solo_ente(text, boolean) from public, anon, authenticated;

-- ---------- riscrive: le funzioni già scritte con il permesso giusto ----------
do $$
declare x record; d text; n text;
begin
  for x in select * from (values
    ('interno.dextera_ente_aggiungi(text,text)', 'private.solo_ente(p_ente, true)', 'private.ente_puo(p_ente, ''studenti'')'),
    ('interno.dextera_admin_ente_membro(text,uuid,boolean)', 'a := private.solo_ente(p_ente, true)', 'a := private.ente_puo(p_ente, ''studenti'')'),
    ('interno.dextera_ente_riepilogo(text)', 'private.solo_ente(p_ente, true)', 'private.ente_puo(p_ente, ''studenti'')'),
    ('interno.dextera_ente_studente(text,uuid)', 'private.solo_ente(p_ente, true)', 'private.ente_puo(p_ente, ''studenti'')'),
    ('interno.dextera_ente_rata_paga(uuid,date,text,text)', 'private.solo_ente(en, true)', 'private.ente_puo(en, ''pagamenti'')'),
    ('interno.dextera_ente_offerta_salva(text,text,jsonb)', 'private.solo_ente(p_ente, true)', 'private.ente_puo(p_ente, ''offerta'')'),
    ('interno.dextera_ente_badge_salva(text,text,jsonb,boolean)', 'private.solo_ente(p_ente, true)', 'private.ente_puo(p_ente, ''badge'')'),
    ('interno.dextera_ente_badge_togli(text,text)', 'private.solo_ente(p_ente, true)', 'private.ente_puo(p_ente, ''badge'')'),
    ('interno.dextera_ente_badge_assegna(text,text,uuid[],boolean)', 'private.solo_ente(p_ente, true)', 'private.ente_puo(p_ente, ''badge'')'),
    ('private.casate_permesso(text)', 'private.solo_ente(substr(amb, 6), true)', 'private.ente_puo(substr(amb, 6), ''casate'')'),
    ('private.cestino_permesso(text,text,text)', 'return private.solo_ente(p_ente, true)',
       'return private.ente_puo(p_ente, case when p_tipo = ''casata'' then ''casate'' else ''badge'' end)'),
    ('interno.dextera_archivio(text)', 'private.solo_ente(p_ente, true)', 'private.ente_puo(p_ente, ''contenuti'')'),
    ('interno.dextera_admin_ente_staff(text,uuid,text)', 'p_ruolo in (''referente'', ''collaboratore'')',
       'p_ruolo in (''referente'', ''amministrazione'', ''ldm'', ''docente'', ''collaboratore'')'),
    -- scheda: email anche all'amministrazione dell'ente; niente rate all'LDM; configurazione del contratto
    ('interno.dextera_ente_scheda(text)', 'and ruolo = ''referente'');', 'and ruolo in (''referente'', ''amministrazione''));'),
    ('interno.dextera_ente_scheda(text)', '''rate'', case when not e.incassa then', '''rate'', case when not e.incassa or r = ''ldm'' then'),
    ('interno.dextera_ente_scheda(text)', '''marchio'', private.ente_marchio(e),', '''marchio'', private.ente_marchio(e), ''contratto'', private.ente_conf(p_ente),')
  ) v(f, vecchio, nuovo) loop
    d := pg_get_functiondef(to_regprocedure(x.f));
    if position(x.nuovo in d) > 0 then continue; end if;
    if position(x.vecchio in d) = 0 then raise exception 'rilascio D: % non contiene «%»', x.f, x.vecchio; end if;
    n := replace(d, x.vecchio, x.nuovo);
    execute n;
  end loop;
end $$;

-- ---------- classi: LDM e referente vedono tutte le classi dell'ente (se le classi sono accese nel contratto) ----------
create or replace function private.docente_di(u uuid, c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select u is not null and (private.e_admin(u) or private.e_segreteria(u)
    or exists (select 1 from public.dextera_classe_docenti d where d.classe_id = c and d.user_id = u)
    or exists (select 1 from public.dextera_classi k join public.dextera_ente_staff s on s.ente_id = k.ente
               where k.id = c and s.user_id = u and s.ruolo in ('referente', 'ldm') and private.ente_funzione(k.ente, 'classi')))
$$;
create or replace function public.dextera_classi_docente() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid());
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'percorso', c.percorso, 'archiviata', c.archiviata, 'ente', c.ente,
      'studenti', (select count(*) from public.dextera_classe_studenti s where s.classe_id = c.id)) order by c.archiviata, c.nome)
    from public.dextera_classi c where exists (select 1 from public.dextera_classe_docenti d where d.classe_id = c.id and d.user_id = u)
      or exists (select 1 from public.dextera_ente_staff s where s.ente_id = c.ente and s.user_id = u and s.ruolo in ('referente', 'ldm')
                 and private.ente_funzione(c.ente, 'classi'))), '[]'::jsonb);
end $$;

-- classi dell'ente con docenti, e chi può farne il docente (staff docente, LDM, referente)
create or replace function interno.dextera_ente_classi(p_ente text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.solo_ente(p_ente, false);
  return jsonb_build_object('acceso', private.ente_funzione(p_ente, 'classi'),
    'limite', private.ente_conf(p_ente) -> 'limiti' -> 'classi',
    'classi', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'percorso', c.percorso, 'descrizione', c.descrizione,
        'archiviata', c.archiviata, 'codice', c.codice,
        'studenti', (select count(*) from public.dextera_classe_studenti s where s.classe_id = c.id),
        'docenti', (select coalesce(jsonb_agg(jsonb_build_object('id', d.user_id, 'nome', private.nome(d.user_id)) order by private.nome(d.user_id)), '[]'::jsonb)
                    from public.dextera_classe_docenti d where d.classe_id = c.id)) order by c.archiviata, c.nome)
      from public.dextera_classi c where c.ente = p_ente and c.cestino_il is null), '[]'::jsonb),
    'possibili', coalesce((select jsonb_agg(jsonb_build_object('id', s.user_id, 'nome', private.nome(s.user_id), 'ruolo', s.ruolo) order by private.nome(s.user_id))
      from public.dextera_ente_staff s where s.ente_id = p_ente and s.ruolo in ('referente', 'ldm', 'docente')), '[]'::jsonb));
end $$;

create or replace function interno.dextera_ente_classe_salva(p_ente text, p_id uuid, p_nome text, p_percorso text, p_descrizione text default null,
  p_archiviata boolean default false) returns uuid
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.ente_puo(p_ente, 'classi'); nm text := btrim(coalesce(p_nome, '')); ds text := nullif(btrim(coalesce(p_descrizione, '')), '');
  v uuid; lim integer := (private.ente_conf(p_ente) -> 'limiti' ->> 'classi')::integer; adm boolean := private.e_admin(a) or private.e_segreteria(a);
begin
  if char_length(nm) not between 1 and 80 or char_length(coalesce(ds, '')) > 300 then
    raise exception 'nome da 1 a 80 caratteri, descrizione fino a 300' using errcode = 'P0001', hint = 'dextera_classe_nome';
  end if;
  if not (private.ente_percorsi(p_ente) ? coalesce(p_percorso, '')) then
    raise exception 'galassia non dell''ente' using errcode = 'P0001', hint = 'dextera_ente_galassia';
  end if;
  if p_id is null or not coalesce(p_archiviata, false) then
    if not adm and lim is not null and (select count(*) from public.dextera_classi where ente = p_ente and not archiviata and cestino_il is null
                                        and id is distinct from p_id) >= lim then
      raise exception 'limite di classi del contratto' using errcode = 'P0001', hint = 'dextera_contratto_limite';
    end if;
  end if;
  if p_id is null then
    insert into public.dextera_classi (nome, percorso, descrizione, codice, creata_da, ente) values (nm, p_percorso, ds, private.codice_classe(), a, p_ente)
      returning id into v;
  else
    update public.dextera_classi set nome = nm, percorso = p_percorso, descrizione = ds, archiviata = coalesce(p_archiviata, false)
      where id = p_id and ente = p_ente returning id into v;
    if v is null then raise exception 'classe non dell''ente' using errcode = 'P0001', hint = 'dextera_classe'; end if;
  end if;
  perform private.registra('classe', a, null, jsonb_build_object('classe', v, 'nome', nm, 'percorso', p_percorso, 'nuova', p_id is null,
    'archiviata', coalesce(p_archiviata, false), 'ente', p_ente));
  return v;
end $$;

-- docente (staff docente, LDM o referente dell'ente) o studente (membro dell'ente) in una classe dell'ente
create or replace function interno.dextera_ente_classe_persona(p_ente text, p_id uuid, p_ruolo text, p_user uuid, p_togli boolean default false) returns boolean
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.ente_puo(p_ente, 'classi'); c public.dextera_classi;
begin
  select * into c from public.dextera_classi where id = p_id and ente = p_ente;
  if not found then raise exception 'classe non dell''ente' using errcode = 'P0001', hint = 'dextera_classe'; end if;
  if p_ruolo = 'docente' then
    if p_togli then delete from public.dextera_classe_docenti where classe_id = p_id and user_id = p_user;
    else
      if not exists (select 1 from public.dextera_ente_staff where ente_id = p_ente and user_id = p_user and ruolo in ('referente', 'ldm', 'docente')) then
        raise exception 'non è docente dell''ente' using errcode = 'P0001', hint = 'dextera_ente_docente';
      end if;
      insert into public.dextera_classe_docenti (classe_id, user_id) values (p_id, p_user) on conflict do nothing;
      if found then perform private.avvisa(p_user, 'classe', 'Sei docente della classe ' || c.nome, 'Vedi l''avanzamento degli studenti nel gestionale (admin/).',
        null, 'classe:' || p_id || ':docente'); end if;
    end if;
  elsif p_ruolo = 'studente' then
    if p_togli then delete from public.dextera_classe_studenti where classe_id = p_id and user_id = p_user;
    else
      if not exists (select 1 from public.dextera_ente_membri where ente_id = p_ente and user_id = p_user) then
        raise exception 'non è nell''ente' using errcode = 'P0001', hint = 'dextera_ente_membro';
      end if;
      insert into public.dextera_classe_studenti (classe_id, user_id, aggiunto_da) values (p_id, p_user, a) on conflict do nothing;
      if found then perform private.avvisa(p_user, 'classe', 'Sei nella classe ' || c.nome,
        'I docenti della classe vedono il tuo nome e i tuoi progressi nel percorso. Puoi uscire dalle impostazioni.', jsonb_build_object('tab', 'set'),
        'classe:' || p_id || ':studente'); end if;
    end if;
  else raise exception 'ruolo non valido' using errcode = 'P0001', hint = 'dextera_ruolo'; end if;
  perform private.registra(case when p_togli then 'classe_togli' else 'classe_aggiungi' end, a, p_user,
    jsonb_build_object('classe', p_id, 'ruolo', p_ruolo, 'ente', p_ente));
  return true;
end $$;

-- ---------- staff dell'ente: il referente nomina i ruoli della delega, dentro i limiti ----------
-- p_email per aggiungere (account esistente), p_user per cambiare o togliere; p_ruolo null = tolto dallo staff
create or replace function interno.dextera_ente_staff_salva(p_ente text, p_email text, p_user uuid, p_ruolo text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.ente_puo(p_ente, 'staff'); adm boolean := private.e_admin(a) or private.e_segreteria(a);
  k jsonb := private.ente_conf(p_ente); u uuid := p_user; prima text; lim integer; e public.dextera_enti;
begin
  select * into e from public.dextera_enti where id = p_ente for update;
  if not found then raise exception 'ente non trovato' using errcode = 'P0001', hint = 'dextera_ente_id'; end if;
  if u is null then
    select x.id into u from auth.users x join public.profiles p on p.id = x.id
    where lower(x.email) = lower(btrim(coalesce(p_email, ''))) and p.deleted_at is null;
    if u is null then raise exception 'nessun account con questa email' using errcode = 'P0001', hint = 'dextera_ente_email'; end if;
  end if;
  if p_ruolo is not null and p_ruolo not in ('referente', 'amministrazione', 'ldm', 'docente', 'collaboratore') then
    raise exception 'ruolo non valido' using errcode = 'P0001', hint = 'dextera_ente';
  end if;
  select ruolo into prima from public.dextera_ente_staff where ente_id = p_ente and user_id = u;
  if not adm then
    if u = a then raise exception 'il tuo ruolo lo cambia Dextera' using errcode = 'P0001', hint = 'dextera_ente_staff_io'; end if;
    if prima = 'referente' or p_ruolo = 'referente' then
      raise exception 'i referenti li nomina Dextera' using errcode = 'P0001', hint = 'dextera_ente_staff_delega';
    end if;
    if p_ruolo is not null and not (k -> 'delega') ? p_ruolo then
      raise exception 'ruolo non delegato dal contratto' using errcode = 'P0001', hint = 'dextera_ente_staff_delega';
    end if;
    if prima is not null and not (k -> 'delega') ? prima then
      raise exception 'ruolo non delegato dal contratto' using errcode = 'P0001', hint = 'dextera_ente_staff_delega';
    end if;
    lim := (k -> 'limiti' ->> p_ruolo)::integer;
    if p_ruolo is not null and p_ruolo is distinct from prima and lim is not null
       and (select count(*) from public.dextera_ente_staff where ente_id = p_ente and ruolo = p_ruolo) >= lim then
      raise exception 'limite del contratto per questo ruolo' using errcode = 'P0001', hint = 'dextera_contratto_limite';
    end if;
  end if;
  if p_ruolo is null then
    delete from public.dextera_ente_staff where ente_id = p_ente and user_id = u;
    if p_ruolo is null and prima is not null then delete from public.dextera_classe_docenti d using public.dextera_classi c
      where c.id = d.classe_id and c.ente = p_ente and d.user_id = u; end if;
  else
    insert into public.dextera_ente_staff (ente_id, user_id, ruolo, dato_da) values (p_ente, u, p_ruolo, a)
      on conflict (ente_id, user_id) do update set ruolo = excluded.ruolo, dato_da = a, dato_il = now();
    if prima is distinct from p_ruolo then
      perform private.avvisa(u, 'ente', e.nome || ': ' || case p_ruolo when 'referente' then 'sei referente' when 'amministrazione' then 'sei nell''amministrazione'
          when 'ldm' then 'sei learning development manager' when 'docente' then 'sei docente' else 'sei collaboratore' end,
        'Apri il gestionale (admin/) per lavorare con l''ente ' || e.nome || '.', null, 'ente-staff:' || p_ente);
    end if;
  end if;
  perform private.registra('ente_staff', a, u, jsonb_build_object('ente', p_ente, 'ruolo', p_ruolo, 'prima', prima));
  return jsonb_build_object('user_id', u, 'nome', private.nome(u), 'ruolo', p_ruolo);
end $$;

-- ---------- configurazione del contratto (amministratori di Dextera) ----------
create or replace function interno.dextera_admin_ente_contratto(p_ente text, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_admin(); f jsonb := '{}'; l jsonb := '{}'; d jsonb := '[]'; x text; v jsonb;
begin
  if not exists (select 1 from public.dextera_enti where id = p_ente) then raise exception 'ente non trovato' using errcode = 'P0001', hint = 'dextera_ente_id'; end if;
  foreach x in array array['offerta', 'casate', 'badge', 'classi', 'incassi'] loop
    v := p -> 'funzioni' -> x;
    if v is not null and jsonb_typeof(v) <> 'boolean' then raise exception 'funzione non valida' using errcode = 'P0001', hint = 'dextera_contratto'; end if;
    if v is not null then f := f || jsonb_build_object(x, v); end if;
  end loop;
  foreach x in array array['amministrazione', 'ldm', 'docente', 'collaboratore', 'classi'] loop
    v := p -> 'limiti' -> x;
    if v is not null and jsonb_typeof(v) <> 'null' then
      if jsonb_typeof(v) <> 'number' or (v #>> '{}')::numeric <> floor((v #>> '{}')::numeric) or (v #>> '{}')::numeric not between 0 and 10000 then
        raise exception 'limite non valido' using errcode = 'P0001', hint = 'dextera_contratto';
      end if;
      l := l || jsonb_build_object(x, v);
    end if;
  end loop;
  if p ? 'delega' then
    if jsonb_typeof(p -> 'delega') <> 'array' then raise exception 'delega non valida' using errcode = 'P0001', hint = 'dextera_contratto'; end if;
    for x in select jsonb_array_elements_text(p -> 'delega') loop
      if x not in ('amministrazione', 'ldm', 'docente', 'collaboratore') then raise exception 'ruolo non delegabile' using errcode = 'P0001', hint = 'dextera_contratto'; end if;
      if not d ? x then d := d || to_jsonb(x); end if;
    end loop;
  end if;
  update public.dextera_enti set contratto_conf = jsonb_build_object('funzioni', f, 'limiti', l) || case when p ? 'delega' then jsonb_build_object('delega', d) else '{}' end
    where id = p_ente;
  perform private.registra('ente_contratto', a, null, jsonb_build_object('ente', p_ente, 'conf', private.ente_conf(p_ente)));
  return private.ente_conf(p_ente);
end $$;

-- ---------- permessi e ponti ----------
revoke all on function interno.dextera_ente_classi(text), interno.dextera_ente_classe_salva(text, uuid, text, text, text, boolean),
  interno.dextera_ente_classe_persona(text, uuid, text, uuid, boolean), interno.dextera_ente_staff_salva(text, text, uuid, text),
  interno.dextera_admin_ente_contratto(text, jsonb) from public, anon, authenticated, service_role;
grant execute on function interno.dextera_ente_classi(text), interno.dextera_ente_classe_salva(text, uuid, text, text, text, boolean),
  interno.dextera_ente_classe_persona(text, uuid, text, uuid, boolean), interno.dextera_ente_staff_salva(text, text, uuid, text),
  interno.dextera_admin_ente_contratto(text, jsonb) to authenticated;
create or replace function public.dextera_ente_classi(p_ente text) returns jsonb language sql stable security invoker set search_path = '' as 'select interno.dextera_ente_classi($1)';
create or replace function public.dextera_ente_classe_salva(p_ente text, p_id uuid, p_nome text, p_percorso text, p_descrizione text default null, p_archiviata boolean default false) returns uuid language sql security invoker set search_path = '' as 'select interno.dextera_ente_classe_salva($1, $2, $3, $4, $5, $6)';
create or replace function public.dextera_ente_classe_persona(p_ente text, p_id uuid, p_ruolo text, p_user uuid, p_togli boolean default false) returns boolean language sql security invoker set search_path = '' as 'select interno.dextera_ente_classe_persona($1, $2, $3, $4, $5)';
create or replace function public.dextera_ente_staff_salva(p_ente text, p_email text, p_user uuid, p_ruolo text) returns jsonb language sql security invoker set search_path = '' as 'select interno.dextera_ente_staff_salva($1, $2, $3, $4)';
create or replace function public.dextera_admin_ente_contratto(p_ente text, p jsonb) returns jsonb language sql security invoker set search_path = '' as 'select interno.dextera_admin_ente_contratto($1, $2)';
revoke all on function public.dextera_ente_classi(text), public.dextera_ente_classe_salva(text, uuid, text, text, text, boolean),
  public.dextera_ente_classe_persona(text, uuid, text, uuid, boolean), public.dextera_ente_staff_salva(text, text, uuid, text),
  public.dextera_admin_ente_contratto(text, jsonb) from public, anon;
grant execute on function public.dextera_ente_classi(text), public.dextera_ente_classe_salva(text, uuid, text, text, text, boolean),
  public.dextera_ente_classe_persona(text, uuid, text, uuid, boolean), public.dextera_ente_staff_salva(text, text, uuid, text),
  public.dextera_admin_ente_contratto(text, jsonb) to authenticated;

commit;
notify pgrst, 'reload schema';
