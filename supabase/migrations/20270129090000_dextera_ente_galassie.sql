-- Dextera v0.211.0: galassie dell'ente modificate e pubblicate dallo staff dell'ente (scelte dell'autore del 16/12/2026).
--   «Anche una copia delle comprate»: lo staff cambia le galassie dell'ente (voce del catalogo con dati.ente) e può farsi una copia propria di
--     una galassia comprata da Dextera; l'originale non si tocca.
--   «Pubblica da solo»: l'ente pubblica le sue galassie quando vuole, senza approvazione di Dextera; le regole dell'app restano di Dextera.
--   «Il referente, entro il contratto»: crea galassie nuove chi ha il permesso 'contenuti' (referente, LDM, ruoli nuovi con 'contenuti'),
--     fino al limite «galassie» del contratto (vuoto = senza limite).
-- Che cosa è dell'ente: la voce del catalogo con dati.ente = ente e le righe con ambito = id di una sua galassia (quali materie, unità e
-- argomenti include, in che ordine, quali attività, casi, esame). Le materie della mappa, le domande e i casi clinici restano di Dextera:
-- lo staff dell'ente li sceglie ma non li cambia (ambiti 'mappa', 'domande', 'casi' rifiutati).
-- Pubblicazione separata: la bozza resta una sola (tabella nodes), ma
--   - «Pubblica» dell'ente: versione nuova = ultima versione con le righe dell'ente sostituite dalla sua bozza;
--   - «Pubblica» di Dextera: versione nuova = bozza di Dextera con le righe degli enti com'erano nell'ultima versione (prima pubblicava
--     anche le bozze degli enti a metà); «Torna a questa versione» non tocca più le galassie degli enti.
-- Amministratori di Dextera passano sempre (anche oltre il limite del contratto) e pubblicano le galassie di un ente con la funzione dell'ente.
-- Da applicare dopo aver pubblicato l'app 0.211.0. Si può rieseguire.

begin;

-- ---------- chi possiede che cosa ----------
create or replace function private.ultima_righe() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce((select r.contenuto -> 'struttura' from public.releases r order by r.numero desc limit 1), '[]'::jsonb)
$$;

-- ente di ogni riga di un elenco (null = Dextera): la voce del catalogo dice di chi è la galassia; vale la bozza, poi l'ultima versione
create or replace function private.con_ente(righe jsonb) returns table (r jsonb, a text, i text, ente text)
language sql stable security definer set search_path = '' as $$
  with u as (select e from jsonb_array_elements(private.ultima_righe()) e),
  own as (select n.id as p, n.dati ->> 'ente' as ente from public.nodes n where n.ambito = 'catalogo'
          union all
          select u.e ->> 'id', u.e -> 'dati' ->> 'ente' from u
          where u.e ->> 'ambito' = 'catalogo' and not exists (select 1 from public.nodes n where n.ambito = 'catalogo' and n.id = u.e ->> 'id'))
  select e, e ->> 'ambito', e ->> 'id',
    case when e ->> 'ambito' = 'catalogo' then coalesce((select o.ente from own o where o.p = e ->> 'id' limit 1), e -> 'dati' ->> 'ente')
         when e ->> 'ambito' in ('mappa', 'domande', 'casi') then null
         else (select o.ente from own o where o.p = e ->> 'ambito' limit 1) end
  from jsonb_array_elements(coalesce(righe, '[]'::jsonb)) e
$$;

-- righe di una versione nuova: per un ente (p_ente) la sua bozza e il resto come nell'ultima versione; per Dextera (null) il contrario
create or replace function private.righe_per(p_ente text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x.r order by x.a, x.i), '[]'::jsonb) from (
    select c.r, c.a, c.i from private.con_ente(private.bozza_righe()) c
    where case when p_ente is null then c.ente is null else c.ente = p_ente end
    union all
    select c.r, c.a, c.i from private.con_ente(private.ultima_righe()) c
    where case when p_ente is null then c.ente is not null else c.ente is distinct from p_ente end) x
$$;

-- di chi è una galassia (null = di Dextera)
create or replace function private.galassia_ente(p text) returns text
language sql stable security definer set search_path = '' as $$
  select case when exists (select 1 from public.nodes n where n.ambito = 'catalogo' and n.id = p)
    then (select n.dati ->> 'ente' from public.nodes n where n.ambito = 'catalogo' and n.id = p)
    else (select e -> 'dati' ->> 'ente' from jsonb_array_elements(private.ultima_righe()) e
          where e ->> 'ambito' = 'catalogo' and e ->> 'id' = p limit 1) end
$$;

-- chi chiama può cambiare i contenuti dell'ente? (amministratori di Dextera; staff dell'ente con 'contenuti')
create or replace function private.ente_contenuti(p_ente text) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); r text;
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  if not exists (select 1 from public.dextera_enti where id = p_ente) then
    raise exception 'ente non trovato' using errcode = 'P0001', hint = 'dextera_ente_id';
  end if;
  if private.e_admin(u) then return u; end if;
  select ruolo into r from public.dextera_ente_staff where ente_id = p_ente and user_id = u;
  if r is not null and private.ente_ruolo_puo(r, 'contenuti') then return u; end if;
  raise exception 'non puoi cambiare i contenuti di questo ente' using errcode = '42501', hint = 'dextera_ente_contenuti';
end $$;

-- galassie dell'ente (non tolte) nella bozza o nell'ultima versione
create or replace function private.galassie_di(p_ente text) returns text[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(distinct x.i order by x.i), '{}') from private.con_ente(
    (select coalesce(jsonb_agg(c.r), '[]'::jsonb) from private.con_ente(private.bozza_righe()) c where c.a = 'catalogo')
    || (select coalesce(jsonb_agg(c.r), '[]'::jsonb) from private.con_ente(private.ultima_righe()) c
        where c.a = 'catalogo' and not exists (select 1 from public.nodes n where n.ambito = 'catalogo' and n.id = c.i))) x
  where x.ente = p_ente and not coalesce((x.r ->> 'tolto')::boolean, false)
$$;

-- ---------- contratto: limite «galassie» ----------
create or replace function private.ente_conf(p_ente text) returns jsonb
language sql stable security definer set search_path = '' as $$
  with c as (select coalesce((select contratto_conf from public.dextera_enti where id = p_ente), '{}'::jsonb) c)
  select jsonb_build_object(
    'funzioni', (select jsonb_object_agg(f, coalesce((c.c -> 'funzioni' ->> f)::boolean, true)) from unnest(array['offerta', 'casate', 'badge', 'classi', 'incassi']) f),
    'limiti', (select jsonb_object_agg(l, case when jsonb_typeof(c.c -> 'limiti' -> l) = 'number' then c.c -> 'limiti' -> l else 'null'::jsonb end)
               from unnest(array['amministrazione', 'ldm', 'docente', 'collaboratore', 'classi', 'galassie']) l),
    'delega', case when jsonb_typeof(c.c -> 'delega') = 'array' then c.c -> 'delega' else '["amministrazione", "ldm", "docente", "collaboratore"]'::jsonb end)
  from c
$$;

do $$
declare d text; v text := 'array[''amministrazione'', ''ldm'', ''docente'', ''collaboratore'', ''classi''] loop';
  n text := 'array[''amministrazione'', ''ldm'', ''docente'', ''collaboratore'', ''classi'', ''galassie''] loop';
begin
  d := pg_get_functiondef(to_regprocedure('interno.dextera_admin_ente_contratto(text,jsonb)'));
  if position(n in d) > 0 then return; end if;
  if position(v in d) = 0 then raise exception 'v0.211.0: dextera_admin_ente_contratto non contiene il ciclo dei limiti'; end if;
  execute replace(d, v, n);
end $$;

-- ---------- gestionale dell'ente ----------
-- bozza come la vedrà l'app dopo «Pubblica» dell'ente: righe di Dextera dell'ultima versione e righe dell'ente della bozza
create or replace function interno.dextera_ente_struttura(p_ente text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare a uuid := private.ente_contenuti(p_ente); mie text[] := private.galassie_di(p_ente);
begin
  return jsonb_build_object(
    'ente', p_ente, 'nome', (select nome from public.dextera_enti where id = p_ente),
    'bozza', private.righe_per(p_ente),
    'ultima', (select jsonb_build_object('numero', r.numero, 'struttura', coalesce(r.contenuto -> 'struttura', '[]'::jsonb))
               from public.releases r order by r.numero desc limit 1),
    'versioni', '[]'::jsonb,
    'mie', to_jsonb(mie),
    'comprate', (select coalesce(jsonb_agg(p.percorso order by p.percorso), '[]'::jsonb) from public.dextera_ente_percorsi p
                 where p.ente_id = p_ente and not (p.percorso = any (mie))),
    'limite', private.ente_conf(p_ente) -> 'limiti' -> 'galassie',
    'admin', private.e_admin(a));
end $$;

create or replace function interno.dextera_ente_nodo_salva(p_ente text, p_ambito text, p_id text, p_tipo text, p_dati jsonb,
  p_nuovo boolean, p_tolto boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.ente_contenuti(p_ente); d jsonb := p_dati; nu boolean := coalesce(p_nuovo, false); b public.nodes; k text;
begin
  if p_ambito in ('mappa', 'domande', 'casi') then
    raise exception 'materie, domande e casi sono di Dextera' using errcode = '42501', hint = 'dextera_ente_solo_galassie';
  end if;
  if p_ambito = 'catalogo' then
    if private.galassia_ente(p_id) is distinct from p_ente then
      raise exception 'galassia non dell''ente' using errcode = '42501', hint = 'dextera_ente_galassia';
    end if;
    -- l'ente cambia solo nome, descrizione ed etichetta «bozza»; il resto (di chi è, vetrina in Dextera…) resta com'è
    select * into b from public.nodes where ambito = 'catalogo' and id = p_id;
    d := coalesce(b.dati, (select e -> 'dati' from jsonb_array_elements(private.ultima_righe()) e
                           where e ->> 'ambito' = 'catalogo' and e ->> 'id' = p_id limit 1), '{}'::jsonb);
    foreach k in array array['nome', 'descrizione', 'bozza'] loop
      if p_dati ? k then
        d := d - k;
        if jsonb_typeof(p_dati -> k) <> 'null' then d := d || jsonb_build_object(k, p_dati -> k); end if;
      end if;
    end loop;
    d := d || jsonb_build_object('ente', p_ente);
    nu := coalesce(b.nuovo, false);
  elsif private.galassia_ente(p_ambito) is distinct from p_ente then
    raise exception 'galassia non dell''ente' using errcode = '42501', hint = 'dextera_ente_galassia';
  end if;
  perform private.nodo_valido(p_ambito, p_id, p_tipo, d, nu, p_tolto);
  if not exists (select 1 from public.nodes where ambito = p_ambito and id = p_id)
     and (select count(*) from public.nodes) >= 3000 then
    raise exception 'troppi nodi nella bozza' using errcode = 'P0001', hint = 'dextera_nodo_troppi';
  end if;
  insert into public.nodes (ambito, id, tipo, dati, nuovo, tolto, aggiornato_da, aggiornato_il)
    values (p_ambito, p_id, p_tipo, d, nu, coalesce(p_tolto, false), a, now())
  on conflict (ambito, id) do update set tipo = excluded.tipo, dati = excluded.dati, nuovo = excluded.nuovo, tolto = excluded.tolto,
    aggiornato_da = excluded.aggiornato_da, aggiornato_il = excluded.aggiornato_il;
  return jsonb_build_object('il', now());
end $$;

-- toglie una riga dalla bozza dell'ente; la voce del catalogo toglie la galassia intera
create or replace function interno.dextera_ente_nodo_togli(p_ente text, p_ambito text, p_id text) returns void
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.ente_contenuti(p_ente);
begin
  if p_ambito in ('mappa', 'domande', 'casi') then
    raise exception 'materie, domande e casi sono di Dextera' using errcode = '42501', hint = 'dextera_ente_solo_galassie';
  end if;
  if p_ambito = 'catalogo' then
    if private.galassia_ente(p_id) is distinct from p_ente then
      raise exception 'galassia non dell''ente' using errcode = '42501', hint = 'dextera_ente_galassia';
    end if;
    -- la galassia si toglie con tutto il suo contenuto (sparisce dall'app con la prossima «Pubblica» dell'ente); mai pubblicata: anche
    -- dalle galassie dell'ente
    delete from public.nodes where ambito = p_id;
    if not exists (select 1 from jsonb_array_elements(private.ultima_righe()) e where e ->> 'ambito' = 'catalogo' and e ->> 'id' = p_id) then
      delete from public.dextera_ente_percorsi where ente_id = p_ente and percorso = p_id;
    end if;
    perform private.registra('ente_galassia_tolta', a, null, jsonb_build_object('ente', p_ente, 'id', p_id));
  elsif private.galassia_ente(p_ambito) is distinct from p_ente then
    raise exception 'galassia non dell''ente' using errcode = '42501', hint = 'dextera_ente_galassia';
  end if;
  delete from public.nodes where ambito = p_ambito and id = p_id;
end $$;

-- galassia nuova dell'ente (vuota o da riempire con la copia di una comprata): id «<ente>-…», dentro il limite del contratto
create or replace function interno.dextera_ente_galassia_nuova(p_ente text, p_id text, p_nome text, p_descrizione text default null)
returns text
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.ente_contenuti(p_ente); lim int := (private.ente_conf(p_ente) -> 'limiti' ->> 'galassie')::int;
  d jsonb := jsonb_build_object('nome', btrim(coalesce(p_nome, '')), 'ente', p_ente, 'solo_enti', true);
begin
  if p_id is null or p_id !~ '^[a-z0-9-]{1,30}$' or left(p_id, char_length(p_ente) + 1) <> p_ente || '-' or p_id = p_ente || '-' then
    raise exception 'id non valido' using errcode = 'P0001', hint = 'dextera_ente_galassia_id';
  end if;
  if exists (select 1 from public.nodes where (ambito = 'catalogo' and id = p_id) or ambito = p_id)
     or exists (select 1 from jsonb_array_elements(private.ultima_righe()) e where (e ->> 'ambito' = 'catalogo' and e ->> 'id' = p_id) or e ->> 'ambito' = p_id)
     or exists (select 1 from public.dextera_ente_percorsi where percorso = p_id) then
    raise exception 'id già usato' using errcode = 'P0001', hint = 'dextera_percorso_esiste';
  end if;
  if lim is not null and not private.e_admin(a) and cardinality(private.galassie_di(p_ente)) >= lim then
    raise exception 'limite di galassie del contratto' using errcode = 'P0001', hint = 'dextera_contratto_limite';
  end if;
  if nullif(btrim(coalesce(p_descrizione, '')), '') is not null then d := d || jsonb_build_object('descrizione', btrim(p_descrizione)); end if;
  perform private.nodo_valido('catalogo', p_id, 'percorso', d, true, false);
  insert into public.nodes (ambito, id, tipo, dati, nuovo, tolto, aggiornato_da, aggiornato_il)
    values ('catalogo', p_id, 'percorso', d, true, false, a, now());
  insert into public.dextera_ente_percorsi (ente_id, percorso) values (p_ente, p_id) on conflict do nothing;
  perform private.registra('ente_galassia_nuova', a, null, jsonb_build_object('ente', p_ente, 'id', p_id));
  return p_id;
end $$;

-- «Pubblica» dell'ente: solo le sue galassie
create or replace function interno.dextera_ente_struttura_pubblica(p_ente text, p_nota text) returns integer
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.ente_contenuti(p_ente); s jsonb := private.righe_per(p_ente); u jsonb; v int;
begin
  select coalesce(r.contenuto -> 'struttura', '[]'::jsonb) into u from public.releases r order by r.numero desc limit 1;
  if (u is null and s = '[]'::jsonb) or u = s then
    raise exception 'niente da pubblicare' using errcode = 'P0001', hint = 'dextera_uguale';
  end if;
  insert into public.releases (contenuto, nota, creato_da)
    values (jsonb_build_object('struttura', s),
            left(coalesce(nullif(btrim(p_nota), ''), 'Galassie di ' || (select nome from public.dextera_enti where id = p_ente)), 300), a)
    returning numero into v;
  perform private.registra('ente_pubblica', a, null, jsonb_build_object('ente', p_ente, 'numero', v));
  return v;
end $$;

-- ---------- Dextera: «Pubblica» e «Torna a questa versione» senza le galassie degli enti ----------
create or replace function interno.dextera_admin_struttura_pubblica(p_nota text) returns integer
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_admin(); s jsonb := private.righe_per(null); u jsonb; v int;
begin
  select coalesce(r.contenuto -> 'struttura', '[]'::jsonb) into u from public.releases r order by r.numero desc limit 1;
  if (u is null and s = '[]'::jsonb) or u = s then
    raise exception 'niente da pubblicare' using errcode = 'P0001', hint = 'dextera_uguale';
  end if;
  insert into public.releases (contenuto, nota, creato_da) values (jsonb_build_object('struttura', s), nullif(left(btrim(p_nota), 300), ''), a)
    returning numero into v;
  return v;
end $$;

create or replace function interno.dextera_admin_struttura_ripristina(p_numero int, p_nota text) returns integer
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_admin(); o public.releases; v int; dx jsonb; s jsonb;
begin
  select * into o from public.releases where numero = p_numero;
  if o.numero is null then
    raise exception 'versione inesistente' using errcode = 'P0001', hint = 'dextera_versione_struttura';
  end if;
  select coalesce(jsonb_agg(c.r order by c.a, c.i), '[]'::jsonb) into dx from private.con_ente(o.contenuto -> 'struttura') c where c.ente is null;
  select coalesce(jsonb_agg(x.r order by x.a, x.i), '[]'::jsonb) into s from (
    select y.r, y.a, y.i from private.con_ente(dx) y
    union all select c.r, c.a, c.i from private.con_ente(private.ultima_righe()) c where c.ente is not null) x;
  insert into public.releases (contenuto, nota, da_numero, creato_da)
    values (jsonb_build_object('struttura', s), coalesce(nullif(left(btrim(p_nota), 300), ''), 'Ritorno alla versione ' || o.numero), o.numero, a)
    returning numero into v;
  delete from public.nodes n using private.con_ente(private.bozza_righe()) c where c.ente is null and n.ambito = c.a and n.id = c.i;
  insert into public.nodes (ambito, id, tipo, dati, nuovo, tolto, aggiornato_da, aggiornato_il)
    select e ->> 'ambito', e ->> 'id', e ->> 'tipo', coalesce(e -> 'dati', '{}'::jsonb), coalesce((e ->> 'nuovo')::boolean, false),
           coalesce((e ->> 'tolto')::boolean, false), a, now()
    from jsonb_array_elements(dx) e
  on conflict (ambito, id) do nothing;
  return v;
end $$;

-- ---------- permessi e ponti ----------
revoke all on function private.ultima_righe(), private.con_ente(jsonb), private.righe_per(text), private.galassia_ente(text),
  private.ente_contenuti(text), private.galassie_di(text) from public, anon, authenticated;
revoke all on function interno.dextera_ente_struttura(text), interno.dextera_ente_nodo_salva(text, text, text, text, jsonb, boolean, boolean),
  interno.dextera_ente_nodo_togli(text, text, text), interno.dextera_ente_galassia_nuova(text, text, text, text),
  interno.dextera_ente_struttura_pubblica(text, text), interno.dextera_admin_struttura_pubblica(text),
  interno.dextera_admin_struttura_ripristina(int, text) from public, anon, authenticated, service_role;
grant execute on function interno.dextera_ente_struttura(text), interno.dextera_ente_nodo_salva(text, text, text, text, jsonb, boolean, boolean),
  interno.dextera_ente_nodo_togli(text, text, text), interno.dextera_ente_galassia_nuova(text, text, text, text),
  interno.dextera_ente_struttura_pubblica(text, text), interno.dextera_admin_struttura_pubblica(text),
  interno.dextera_admin_struttura_ripristina(int, text) to authenticated;

create or replace function public.dextera_ente_struttura(p_ente text) returns jsonb
  language sql stable security invoker set search_path = '' as 'select interno.dextera_ente_struttura($1)';
create or replace function public.dextera_ente_nodo_salva(p_ente text, p_ambito text, p_id text, p_tipo text, p_dati jsonb,
  p_nuovo boolean, p_tolto boolean) returns jsonb
  language sql security invoker set search_path = '' as 'select interno.dextera_ente_nodo_salva($1, $2, $3, $4, $5, $6, $7)';
create or replace function public.dextera_ente_nodo_togli(p_ente text, p_ambito text, p_id text) returns void
  language sql security invoker set search_path = '' as 'select interno.dextera_ente_nodo_togli($1, $2, $3)';
create or replace function public.dextera_ente_galassia_nuova(p_ente text, p_id text, p_nome text, p_descrizione text default null) returns text
  language sql security invoker set search_path = '' as 'select interno.dextera_ente_galassia_nuova($1, $2, $3, $4)';
create or replace function public.dextera_ente_struttura_pubblica(p_ente text, p_nota text) returns integer
  language sql security invoker set search_path = '' as 'select interno.dextera_ente_struttura_pubblica($1, $2)';
revoke all on function public.dextera_ente_struttura(text), public.dextera_ente_nodo_salva(text, text, text, text, jsonb, boolean, boolean),
  public.dextera_ente_nodo_togli(text, text, text), public.dextera_ente_galassia_nuova(text, text, text, text),
  public.dextera_ente_struttura_pubblica(text, text) from public, anon;
grant execute on function public.dextera_ente_struttura(text), public.dextera_ente_nodo_salva(text, text, text, text, jsonb, boolean, boolean),
  public.dextera_ente_nodo_togli(text, text, text), public.dextera_ente_galassia_nuova(text, text, text, text),
  public.dextera_ente_struttura_pubblica(text, text) to authenticated;

commit;
notify pgrst, 'reload schema';
