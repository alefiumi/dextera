-- Dextera: battute e tour di DEX diversi per galassia e per ente (v0.190.0, chiesto dall'autore il 16/12/2026).
-- Accanto alle battute predefinite (colonna `battute`, uguali per tutti) la colonna `varianti` tiene, per una galassia o per un ente,
-- solo i momenti cambiati, nella stessa forma delle battute:
--
--   varianti  {"g:luiss": {"presentazione": {"righe": [{"t": "…", "p": "curioso", "f": true}]}, "tour.universo": {…}},
--              "e:001":   {"saluto_mattina": {"posa": "felice", "righe": [{"t": "…"}]}}}
--
-- Nell'app vince la più specifica: ente, poi galassia, poi le predefinite (momento per momento). L'ente è quello del dominio su cui si
-- apre l'app o, sull'indirizzo generale, l'ente dell'iscritto a cui appartiene la galassia aperta (enteAttivo() in js/enti.js).
-- Le varianti si leggono come le battute, anche senza account: non scriverci dati riservati.
-- L'app ricontrolla tutto (js/dex-battute.js). Solo il super amministratore le cambia, nella stessa bozza e nelle stesse versioni.
-- Da applicare dall'autore dallo SQL Editor DOPO aver pubblicato l'app 0.190.0 e dopo 20270110090000_dextera_dex_animazioni.sql.
-- Si può rieseguire.
begin;

alter table public.dextera_dex_bozza add column if not exists varianti jsonb not null default '{}'::jsonb;
alter table public.dextera_dex add column if not exists varianti jsonb not null default '{}'::jsonb;

-- forma delle varianti: chiavi «g:<galassia>» o «e:<ente>», ognuna con battute valide come quelle predefinite (private.dex_valide)
create or replace function private.dex_varianti_valide(p jsonb) returns void
language plpgsql immutable set search_path = '' as $$
declare k text; v jsonb;
begin
  if p is null or jsonb_typeof(p) <> 'object' or octet_length(p::text) > 600000
     or (select count(*) from jsonb_object_keys(p)) > 60 then
    raise exception 'varianti non valide' using errcode = 'P0001', hint = 'dextera_dex_varianti';
  end if;
  for k, v in select * from jsonb_each(p) loop
    if k !~ '^[ge]:[a-z0-9][a-z0-9_-]{0,39}$' or jsonb_typeof(v) <> 'object' then
      raise exception 'variante non valida: %', left(k, 45) using errcode = 'P0001', hint = 'dextera_dex_varianti';
    end if;
    if v <> '{}'::jsonb then perform private.dex_valide(v); end if;
  end loop;
end $$;
revoke all on function private.dex_varianti_valide(jsonb) from public, anon, authenticated;

-- ---------- per l'app (anche senza account): anche le varianti ----------
create or replace function interno.dextera_dex() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('versione', r.versione, 'battute', r.battute, 'rami', r.rami, 'anim', r.anim, 'varianti', r.varianti, 'il', r.pubblicata_il)
  from public.dextera_dex r order by r.versione desc limit 1
$$;

-- ---------- gestionale (solo super amministratore): anche le varianti e l'elenco degli enti per sceglierle ----------
create or replace function interno.dextera_admin_dex() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  perform private.solo_superadmin();
  select jsonb_build_object(
    'bozza', (select jsonb_build_object('battute', b.battute, 'rami', b.rami, 'anim', b.anim, 'varianti', b.varianti, 'il', b.aggiornata_il,
                'da', coalesce((select s.nome from public.staff_role s where s.user_id = b.aggiornata_da),
                               (select p.username from public.profiles p where p.id = b.aggiornata_da)))
              from public.dextera_dex_bozza b where b.id = 1),
    'pubblicata', (select jsonb_build_object('versione', v.versione, 'battute', v.battute, 'rami', v.rami, 'anim', v.anim, 'varianti', v.varianti)
                   from public.dextera_dex v order by v.versione desc limit 1),
    'versioni', (select coalesce(jsonb_agg(private.dex_json(v) || jsonb_build_object('rami', jsonb_array_length(v.rami),
                   'anim', jsonb_array_length(coalesce(v.anim->'lib', '[]'::jsonb)),
                   'varianti', (select count(*) from jsonb_object_keys(v.varianti))) order by v.versione desc), '[]'::jsonb)
                 from (select * from public.dextera_dex order by versione desc limit 50) v),
    'rami', true,
    'anim', true,
    'varianti', true,
    'enti', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'nome', e.nome) order by e.nome) from public.dextera_enti e where not e.archiviato), '[]'::jsonb),
    'img', exists (select 1 from storage.buckets where id = 'dextera-dex')
  ) into r;
  return r;
end $$;

-- salva: p_rami, p_anim, p_varianti null = li lascia come sono (gestionale di prima)
drop function if exists public.dextera_admin_dex_salva(jsonb, jsonb, jsonb);
drop function if exists interno.dextera_admin_dex_salva(jsonb, jsonb, jsonb);
create or replace function interno.dextera_admin_dex_salva(p_battute jsonb, p_rami jsonb default null, p_anim jsonb default null,
  p_varianti jsonb default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_superadmin();
begin
  perform private.dex_valide(p_battute);
  if p_rami is not null then perform private.dex_rami_validi(p_rami); end if;
  if p_anim is not null then perform private.dex_anim_validi(p_anim); end if;
  if p_varianti is not null then perform private.dex_varianti_valide(p_varianti); end if;
  insert into public.dextera_dex_bozza (id, battute, rami, anim, varianti, aggiornata_da, aggiornata_il)
    values (1, p_battute, coalesce(p_rami, '[]'::jsonb), coalesce(p_anim, '{}'::jsonb), coalesce(p_varianti, '{}'::jsonb), a, now())
  on conflict (id) do update set battute = excluded.battute, rami = coalesce(p_rami, public.dextera_dex_bozza.rami),
    anim = coalesce(p_anim, public.dextera_dex_bozza.anim), varianti = coalesce(p_varianti, public.dextera_dex_bozza.varianti),
    aggiornata_da = excluded.aggiornata_da, aggiornata_il = excluded.aggiornata_il;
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
  perform private.dex_varianti_valide(b.varianti);
  if exists (select 1 from public.dextera_dex r where r.versione = (select max(versione) from public.dextera_dex)
             and r.battute = b.battute and r.rami = b.rami and r.anim = b.anim and r.varianti = b.varianti) then
    raise exception 'niente da pubblicare' using errcode = 'P0001', hint = 'dextera_uguale';
  end if;
  insert into public.dextera_dex (battute, rami, anim, varianti, nota, pubblicata_da)
    values (b.battute, b.rami, b.anim, b.varianti, nullif(left(btrim(p_nota), 300), ''), a)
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
  insert into public.dextera_dex (battute, rami, anim, varianti, nota, da_versione, pubblicata_da)
    values (o.battute, o.rami, o.anim, o.varianti, coalesce(nullif(left(btrim(p_nota), 300), ''), 'Ritorno alla versione ' || o.versione), o.versione, a)
    returning versione into v;
  insert into public.dextera_dex_bozza (id, battute, rami, anim, varianti, aggiornata_da, aggiornata_il)
    values (1, o.battute, o.rami, o.anim, o.varianti, a, now())
  on conflict (id) do update set battute = excluded.battute, rami = excluded.rami, anim = excluded.anim, varianti = excluded.varianti,
    aggiornata_da = excluded.aggiornata_da, aggiornata_il = excluded.aggiornata_il;
  perform private.registra('dex', a, null, jsonb_build_object('cosa', 'ripristinate', 'versione', v, 'da_versione', o.versione));
  return v;
end $$;

revoke all on function interno.dextera_dex(), interno.dextera_admin_dex(), interno.dextera_admin_dex_salva(jsonb, jsonb, jsonb, jsonb),
  interno.dextera_admin_dex_pubblica(text), interno.dextera_admin_dex_ripristina(int, text) from public, anon, authenticated, service_role;
grant execute on function interno.dextera_dex() to anon, authenticated;
grant execute on function interno.dextera_admin_dex(), interno.dextera_admin_dex_salva(jsonb, jsonb, jsonb, jsonb),
  interno.dextera_admin_dex_pubblica(text), interno.dextera_admin_dex_ripristina(int, text) to authenticated;

create or replace function public.dextera_admin_dex_salva(p_battute jsonb, p_rami jsonb default null, p_anim jsonb default null,
  p_varianti jsonb default null) returns jsonb
language sql security invoker set search_path = '' as 'select interno.dextera_admin_dex_salva($1, $2, $3, $4)';
comment on function public.dextera_admin_dex_salva(jsonb, jsonb, jsonb, jsonb) is 'Funzione ponte: chiama interno.dextera_admin_dex_salva (security definer, non esposta dall''API).';
revoke all on function public.dextera_admin_dex_salva(jsonb, jsonb, jsonb, jsonb) from public, anon, authenticated, service_role;
grant execute on function public.dextera_admin_dex_salva(jsonb, jsonb, jsonb, jsonb) to authenticated;

commit;
