-- Dextera: animazioni di DEX scelte per galassia (rilascio 4 della sezione DEX del gestionale, v0.180.0; spiegazione in docs/dex/gestionale.md).
-- Libreria di animazioni caricate dal gestionale e scelta di quale usare in ogni momento (riga «DEX ti accompagna», battute della
-- presentazione nel tour, pose di DEX), per tutte le galassie ("*") o per una galassia; battute dell'ingresso nella galassia.
-- Stanno nella stessa bozza e nelle stesse versioni di battute e diramazioni (colonna `anim`); solo il super amministratore le cambia.
-- L'app ricontrolla tutto (erroreAnim() in js/dex-anim.js: tenere uguali i controlli).
-- Da applicare dall'autore dallo SQL Editor DOPO aver pubblicato l'app 0.180.0 e dopo 20270102090000_dextera_dex_immagini.sql. Si può rieseguire.
--
--   anim  {"lib": [{"id": "luiss-ciao", "nome": "Saluto LUISS", "tipo": "seq" | "file" | "lottie", "f": ["img/<sha256>.webp", …],
--                   "ms": 120, "giri": 0, "fermo": "img/<sha256>.png"}],
--          "usa": {"*": {"guida": "luiss-ciao", "pres.0": "…", "posa.felice": "…"}, "luiss": {"guida": "-"}},     "-" = DEX di sempre
--          "ingresso": {"luiss": [{"t": "Benvenuto in {galassia}!", "p": "curioso", "a": "luiss-ciao"}]}}
begin;

alter table public.dextera_dex_bozza add column if not exists anim jsonb not null default '{}'::jsonb;
alter table public.dextera_dex add column if not exists anim jsonb not null default '{}'::jsonb;

-- forma delle animazioni (tenere uguale a erroreAnim(), erroreVoce() ed erroreIngresso() in js/dex-anim.js)
create or replace function private.dex_anim_validi(p jsonb) returns void
language plpgsql immutable set search_path = '' as $$
declare a jsonb; g text; m jsonb; k text; v jsonb; x jsonb; n int; ids text[] := '{}';
  momenti constant text := '^(guida|pres\.[0-9]|posa\.(naturale|curioso|felice|assonnato|pensieroso|sorpreso|determinato|sornione))$';
  galassia constant text := '^([*]|[a-z0-9][a-z0-9_-]{0,39})$';
begin
  if p is null or jsonb_typeof(p) <> 'object' or octet_length(p::text) > 100000
     or (p ? 'lib' and jsonb_typeof(p->'lib') <> 'array') or (p ? 'usa' and jsonb_typeof(p->'usa') <> 'object')
     or (p ? 'ingresso' and jsonb_typeof(p->'ingresso') <> 'object')
     or jsonb_array_length(coalesce(p->'lib', '[]'::jsonb)) > 40
     or (select count(*) from jsonb_object_keys(coalesce(p->'usa', '{}'::jsonb))) > 60
     or (select count(*) from jsonb_object_keys(coalesce(p->'ingresso', '{}'::jsonb))) > 60 then
    raise exception 'animazioni non valide' using errcode = 'P0001', hint = 'dextera_dex_anim';
  end if;
  for a in select * from jsonb_array_elements(coalesce(p->'lib', '[]'::jsonb)) loop
    if jsonb_typeof(a) <> 'object' or coalesce(a->>'id', '') !~ '^[a-z0-9][a-z0-9-]{0,39}$' or (a->>'id') = any(ids)
       or jsonb_typeof(a->'nome') is distinct from 'string' or char_length(btrim(a->>'nome')) not between 1 and 60 or a->>'nome' ~ '[<>]'
       or coalesce(a->>'tipo', '') not in ('seq', 'file', 'lottie')
       or jsonb_typeof(a->'f') is distinct from 'array'
       or exists (select 1 from jsonb_array_elements(a->'f') f where jsonb_typeof(f) <> 'string') then
      raise exception 'animazione non valida: %', left(coalesce(a->>'id', '?'), 40) using errcode = 'P0001', hint = 'dextera_dex_anim';
    end if;
    n := jsonb_array_length(a->'f');
    if (a->>'tipo' = 'seq' and (n not between 2 and 12
          or exists (select 1 from jsonb_array_elements_text(a->'f') f where f !~ '^img/[0-9a-f]{64}\.(webp|png|jpg)$')
          or jsonb_typeof(a->'ms') is distinct from 'number' or (a->>'ms') !~ '^[0-9]{2,4}$' or (a->>'ms')::int not between 60 and 2000))
       or (a->>'tipo' = 'file' and (n <> 1 or (a->'f'->>0) !~ '^img/[0-9a-f]{64}\.(webp|png|jpg|gif)$'))
       or (a->>'tipo' = 'lottie' and (n <> 1 or (a->'f'->>0) !~ '^img/[0-9a-f]{64}\.json$'))
       or (a->>'tipo' <> 'file' and (jsonb_typeof(a->'giri') is distinct from 'number' or (a->>'giri') !~ '^[0-9]{1,2}$' or (a->>'giri')::int > 20))
       or (a ? 'fermo' and jsonb_typeof(a->'fermo') <> 'null' and (a->>'tipo' <> 'file' or jsonb_typeof(a->'fermo') <> 'string'
           or (a->>'fermo') !~ '^img/[0-9a-f]{64}\.(webp|png|jpg)$')) then
      raise exception 'file dell''animazione non validi: %', left(a->>'id', 40) using errcode = 'P0001', hint = 'dextera_dex_anim';
    end if;
    ids := ids || (a->>'id');
  end loop;
  for g, m in select * from jsonb_each(coalesce(p->'usa', '{}'::jsonb)) loop
    if g !~ galassia or jsonb_typeof(m) <> 'object' then
      raise exception 'scelte non valide: %', left(g, 40) using errcode = 'P0001', hint = 'dextera_dex_anim';
    end if;
    for k, v in select * from jsonb_each(m) loop
      if k !~ momenti or jsonb_typeof(v) <> 'string' or not ((v #>> '{}') = '-' or (v #>> '{}') = any(ids)) then
        raise exception 'scelta non valida: % %', left(g, 40), left(k, 40) using errcode = 'P0001', hint = 'dextera_dex_anim';
      end if;
    end loop;
  end loop;
  for g, m in select * from jsonb_each(coalesce(p->'ingresso', '{}'::jsonb)) loop
    if g !~ galassia or jsonb_typeof(m) <> 'array' or jsonb_array_length(m) not between 1 and 5 then
      raise exception 'ingresso non valido: %', left(g, 40) using errcode = 'P0001', hint = 'dextera_dex_anim';
    end if;
    for x in select * from jsonb_array_elements(m) loop
      if jsonb_typeof(x) <> 'object' or jsonb_typeof(x->'t') is distinct from 'string' or char_length(btrim(x->>'t')) not between 1 and 200
         or x->>'t' ~ '[<>]' or coalesce(x->>'p', '') !~ '^[a-z-]{3,24}$'
         or (x ? 'a' and jsonb_typeof(x->'a') <> 'null' and (jsonb_typeof(x->'a') <> 'string' or not ((x->>'a') = any(ids)))) then
        raise exception 'battuta dell''ingresso non valida: %', left(g, 40) using errcode = 'P0001', hint = 'dextera_dex_anim';
      end if;
    end loop;
  end loop;
end $$;
revoke all on function private.dex_anim_validi(jsonb) from public, anon, authenticated;

-- ---------- per l'app: anche le animazioni ----------
create or replace function interno.dextera_dex() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('versione', r.versione, 'battute', r.battute, 'rami', r.rami, 'anim', r.anim, 'il', r.pubblicata_il)
  from public.dextera_dex r order by r.versione desc limit 1
$$;

-- ---------- gestionale (solo super amministratore) ----------
create or replace function interno.dextera_admin_dex() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  perform private.solo_superadmin();
  select jsonb_build_object(
    'bozza', (select jsonb_build_object('battute', b.battute, 'rami', b.rami, 'anim', b.anim, 'il', b.aggiornata_il,
                'da', coalesce((select s.nome from public.staff_role s where s.user_id = b.aggiornata_da),
                               (select p.username from public.profiles p where p.id = b.aggiornata_da)))
              from public.dextera_dex_bozza b where b.id = 1),
    'pubblicata', (select jsonb_build_object('versione', v.versione, 'battute', v.battute, 'rami', v.rami, 'anim', v.anim) from public.dextera_dex v order by v.versione desc limit 1),
    'versioni', (select coalesce(jsonb_agg(private.dex_json(v) || jsonb_build_object('rami', jsonb_array_length(v.rami),
                   'anim', jsonb_array_length(coalesce(v.anim->'lib', '[]'::jsonb))) order by v.versione desc), '[]'::jsonb)
                 from (select * from public.dextera_dex order by versione desc limit 50) v),
    'rami', true,
    'anim', true,
    'img', exists (select 1 from storage.buckets where id = 'dextera-dex')
  ) into r;
  return r;
end $$;

-- salva: p_rami null = lascia le diramazioni come sono, p_anim null = lascia le animazioni come sono (gestionale di prima)
drop function if exists public.dextera_admin_dex_salva(jsonb, jsonb);
drop function if exists interno.dextera_admin_dex_salva(jsonb, jsonb);
create or replace function interno.dextera_admin_dex_salva(p_battute jsonb, p_rami jsonb default null, p_anim jsonb default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_superadmin();
begin
  perform private.dex_valide(p_battute);
  if p_rami is not null then perform private.dex_rami_validi(p_rami); end if;
  if p_anim is not null then perform private.dex_anim_validi(p_anim); end if;
  insert into public.dextera_dex_bozza (id, battute, rami, anim, aggiornata_da, aggiornata_il)
    values (1, p_battute, coalesce(p_rami, '[]'::jsonb), coalesce(p_anim, '{}'::jsonb), a, now())
  on conflict (id) do update set battute = excluded.battute, rami = coalesce(p_rami, public.dextera_dex_bozza.rami),
    anim = coalesce(p_anim, public.dextera_dex_bozza.anim), aggiornata_da = excluded.aggiornata_da, aggiornata_il = excluded.aggiornata_il;
  return jsonb_build_object('il', now());
end $$;

create or replace function interno.dextera_admin_dex_pubblica(p_nota text) returns integer
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_superadmin(); b public.dextera_dex_bozza; v int;
begin
  select * into b from public.dextera_dex_bozza where id = 1;
  if b.id is null then
    raise exception 'nessuna bozza' using errcode = 'P0001', hint = 'dextera_bozza';
  end if;
  perform private.dex_valide(b.battute);
  perform private.dex_rami_validi(b.rami);
  perform private.dex_anim_validi(b.anim);
  if exists (select 1 from public.dextera_dex r where r.versione = (select max(versione) from public.dextera_dex)
             and r.battute = b.battute and r.rami = b.rami and r.anim = b.anim) then
    raise exception 'niente da pubblicare' using errcode = 'P0001', hint = 'dextera_uguale';
  end if;
  insert into public.dextera_dex (battute, rami, anim, nota, pubblicata_da) values (b.battute, b.rami, b.anim, nullif(left(btrim(p_nota), 300), ''), a)
    returning versione into v;
  perform private.registra('dex', a, null, jsonb_build_object('cosa', 'pubblicate', 'versione', v, 'nota', nullif(left(btrim(p_nota), 300), '')));
  return v;
end $$;

create or replace function interno.dextera_admin_dex_ripristina(p_versione int, p_nota text) returns integer
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_superadmin(); o public.dextera_dex; v int;
begin
  select * into o from public.dextera_dex where versione = p_versione;
  if o.versione is null then
    raise exception 'versione inesistente' using errcode = 'P0001', hint = 'dextera_versione_dex';
  end if;
  insert into public.dextera_dex (battute, rami, anim, nota, da_versione, pubblicata_da)
    values (o.battute, o.rami, o.anim, coalesce(nullif(left(btrim(p_nota), 300), ''), 'Ritorno alla versione ' || o.versione), o.versione, a)
    returning versione into v;
  insert into public.dextera_dex_bozza (id, battute, rami, anim, aggiornata_da, aggiornata_il) values (1, o.battute, o.rami, o.anim, a, now())
  on conflict (id) do update set battute = excluded.battute, rami = excluded.rami, anim = excluded.anim,
    aggiornata_da = excluded.aggiornata_da, aggiornata_il = excluded.aggiornata_il;
  perform private.registra('dex', a, null, jsonb_build_object('cosa', 'ripristinate', 'versione', v, 'da_versione', o.versione));
  return v;
end $$;

revoke all on function interno.dextera_dex(), interno.dextera_admin_dex(), interno.dextera_admin_dex_salva(jsonb, jsonb, jsonb),
  interno.dextera_admin_dex_pubblica(text), interno.dextera_admin_dex_ripristina(int, text) from public, anon, authenticated, service_role;
grant execute on function interno.dextera_dex() to anon, authenticated;
grant execute on function interno.dextera_admin_dex(), interno.dextera_admin_dex_salva(jsonb, jsonb, jsonb),
  interno.dextera_admin_dex_pubblica(text), interno.dextera_admin_dex_ripristina(int, text) to authenticated;

create or replace function public.dextera_admin_dex_salva(p_battute jsonb, p_rami jsonb default null, p_anim jsonb default null) returns jsonb
language sql security invoker set search_path = '' as 'select interno.dextera_admin_dex_salva($1, $2, $3)';
comment on function public.dextera_admin_dex_salva(jsonb, jsonb, jsonb) is 'Funzione ponte: chiama interno.dextera_admin_dex_salva (security definer, non esposta dall''API).';
revoke all on function public.dextera_admin_dex_salva(jsonb, jsonb, jsonb) from public, anon, authenticated, service_role;
grant execute on function public.dextera_admin_dex_salva(jsonb, jsonb, jsonb) to authenticated;

commit;

-- ---------- Storage: nello stesso archivio anche GIF e Lottie (JSON), fino a 2 MB a file ----------
do $$
begin
  if to_regclass('storage.buckets') is null then
    raise notice 'Storage non trovato: le animazioni si salvano, ma senza file caricati.';
    return;
  end if;
  update storage.buckets set file_size_limit = 2097152,
    allowed_mime_types = array['image/webp', 'image/png', 'image/jpeg', 'image/gif', 'application/json']
    where id = 'dextera-dex';
  if not found then
    raise notice 'Archivio dextera-dex non trovato: applica prima 20270102090000_dextera_dex_immagini.sql, poi di nuovo questo file.';
  end if;
end $$;

notify pgrst, 'reload schema';
