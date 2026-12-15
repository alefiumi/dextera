-- Dextera: diramazioni di DEX (rilascio 2 della sezione DEX del gestionale, v0.173.0; spiegazione in docs/dex/gestionale.md).
-- Una diramazione: evento (da un elenco fisso), condizioni, battute con la posa, pulsante facoltativo, frequenza. Stanno nella stessa bozza e
-- nelle stesse versioni delle battute (colonna `rami`), solo il super amministratore le cambia. L'app ricontrolla tutto (js/dex-rami.js).
-- Da applicare dall'autore dallo SQL Editor DOPO aver pubblicato l'app 0.173.0 e dopo 20261231090000_dextera_dex_super.sql. Si può rieseguire.
--
--   rami  [{"id": "natale", "nome": "Auguri di Natale", "attivo": true, "evento": "universo", "freq": "giorno",
--           "cond": {"date": {"da": "12-24", "a": "12-26"}, "ore": {"da": 6, "a": 22}, "sistema": "neurologia", "giorni": 30, "nuovo": true},
--           "righe": [{"t": "testo", "p": "felice", "ok": true}], "azione": {"p": "cont", "label": "Si riparte", "id": "…"}}]
begin;

alter table public.dextera_dex_bozza add column if not exists rami jsonb not null default '[]'::jsonb;
alter table public.dextera_dex add column if not exists rami jsonb not null default '[]'::jsonb;

-- forma delle diramazioni (tenere uguale a erroreRamo() in js/dex-rami.js: eventi, condizioni, frequenze, pulsanti)
create or replace function private.dex_rami_validi(p jsonb) returns void
language plpgsql immutable set search_path = '' as $$
declare r jsonb; x jsonb; k text; v jsonb; ids text[] := '{}';
  ev constant text[] := array['universo','pianeta','giusta','sbagliata','maestria3','fine_lezione','satellite_acceso','esame_ok','esame_ko','serie'];
begin
  if p is null or jsonb_typeof(p) <> 'array' or jsonb_array_length(p) > 60 or octet_length(p::text) > 200000 then
    raise exception 'diramazioni non valide' using errcode = 'P0001', hint = 'dextera_dex_ramo';
  end if;
  for r in select * from jsonb_array_elements(p) loop
    if jsonb_typeof(r) <> 'object' or coalesce(r->>'id', '') !~ '^[a-z0-9][a-z0-9-]{0,39}$' or (r->>'id') = any(ids)
       or jsonb_typeof(r->'nome') is distinct from 'string' or char_length(btrim(r->>'nome')) not between 1 and 80 or r->>'nome' ~ '[<>]'
       or not (r->>'evento' = any(ev)) or coalesce(r->>'freq', '') not in ('una', 'giorno', 'sempre')
       or (r ? 'attivo' and jsonb_typeof(r->'attivo') <> 'boolean')
       or (r ? 'cond' and jsonb_typeof(r->'cond') <> 'object')
       or jsonb_typeof(r->'righe') is distinct from 'array' or jsonb_array_length(r->'righe') not between 1 and 10
       or (r ? 'azione' and jsonb_typeof(r->'azione') <> 'null' and (jsonb_typeof(r->'azione') <> 'object'
           or coalesce(r->'azione'->>'p', '') not in ('cont', 'rip', 'dxpl') or r->>'evento' not in ('universo', 'pianeta')
           or char_length(btrim(coalesce(r->'azione'->>'label', ''))) not between 1 and 40 or r->'azione'->>'label' ~ '[<>]'
           or (r->'azione' ? 'id' and coalesce(r->'azione'->>'id', '') !~ '^[A-Za-z0-9._-]{0,120}$'))) then
      raise exception 'diramazione non valida: %', left(coalesce(r->>'id', '?'), 40) using errcode = 'P0001', hint = 'dextera_dex_ramo';
    end if;
    ids := ids || (r->>'id');
    for k, v in select * from jsonb_each(coalesce(r->'cond', '{}'::jsonb)) loop
      if not (
        (k in ('galassia', 'sistema', 'pianeta', 'satellite', 'struttura') and jsonb_typeof(v) = 'string' and v #>> '{}' ~ '^[A-Za-z0-9._-]{1,120}$')
        or (k = 'nuovo' and v = 'true'::jsonb)
        or (k = 'giorni' and jsonb_typeof(v) = 'number' and (v #>> '{}') ~ '^[0-9]{1,4}$')
        or (k = 'ore' and jsonb_typeof(v) = 'object' and (v->>'da') ~ '^[0-9]{1,2}$' and (v->>'a') ~ '^[0-9]{1,2}$')
        or (k = 'date' and jsonb_typeof(v) = 'object' and (v->>'da') ~ '^[01][0-9]-[0-3][0-9]$' and (v->>'a') ~ '^[01][0-9]-[0-3][0-9]$')) then
        raise exception 'condizione non valida in %', left(r->>'id', 40) using errcode = 'P0001', hint = 'dextera_dex_ramo';
      end if;
    end loop;
    for x in select * from jsonb_array_elements(r->'righe') loop
      if jsonb_typeof(x) <> 'object' or jsonb_typeof(x->'t') is distinct from 'string' or char_length(btrim(x->>'t')) not between 1 and 200
         or x->>'t' ~ '[<>]' or coalesce(x->>'p', '') !~ '^[a-z-]{3,24}$' or (x ? 'ok' and jsonb_typeof(x->'ok') <> 'boolean') then
        raise exception 'battuta non valida in %', left(r->>'id', 40) using errcode = 'P0001', hint = 'dextera_dex_ramo';
      end if;
    end loop;
  end loop;
end $$;
revoke all on function private.dex_rami_validi(jsonb) from public, anon, authenticated;

-- ---------- per l'app: anche le diramazioni ----------
create or replace function interno.dextera_dex() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('versione', r.versione, 'battute', r.battute, 'rami', r.rami, 'il', r.pubblicata_il)
  from public.dextera_dex r order by r.versione desc limit 1
$$;

-- ---------- gestionale (solo super amministratore) ----------
create or replace function interno.dextera_admin_dex() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  perform private.solo_superadmin();
  select jsonb_build_object(
    'bozza', (select jsonb_build_object('battute', b.battute, 'rami', b.rami, 'il', b.aggiornata_il,
                'da', coalesce((select s.nome from public.staff_role s where s.user_id = b.aggiornata_da),
                               (select p.username from public.profiles p where p.id = b.aggiornata_da)))
              from public.dextera_dex_bozza b where b.id = 1),
    'pubblicata', (select jsonb_build_object('versione', v.versione, 'battute', v.battute, 'rami', v.rami) from public.dextera_dex v order by v.versione desc limit 1),
    'versioni', (select coalesce(jsonb_agg(private.dex_json(v) || jsonb_build_object('rami', jsonb_array_length(v.rami)) order by v.versione desc), '[]'::jsonb)
                 from (select * from public.dextera_dex order by versione desc limit 50) v),
    'rami', true
  ) into r;
  return r;
end $$;

-- salva: p_rami null = lascia le diramazioni della bozza come sono (gestionale di prima)
drop function if exists public.dextera_admin_dex_salva(jsonb);
drop function if exists interno.dextera_admin_dex_salva(jsonb);
create or replace function interno.dextera_admin_dex_salva(p_battute jsonb, p_rami jsonb default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_superadmin();
begin
  perform private.dex_valide(p_battute);
  if p_rami is not null then perform private.dex_rami_validi(p_rami); end if;
  insert into public.dextera_dex_bozza (id, battute, rami, aggiornata_da, aggiornata_il) values (1, p_battute, coalesce(p_rami, '[]'::jsonb), a, now())
  on conflict (id) do update set battute = excluded.battute, rami = coalesce(p_rami, public.dextera_dex_bozza.rami),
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
  if exists (select 1 from public.dextera_dex r where r.versione = (select max(versione) from public.dextera_dex)
             and r.battute = b.battute and r.rami = b.rami) then
    raise exception 'niente da pubblicare' using errcode = 'P0001', hint = 'dextera_uguale';
  end if;
  insert into public.dextera_dex (battute, rami, nota, pubblicata_da) values (b.battute, b.rami, nullif(left(btrim(p_nota), 300), ''), a)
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
  insert into public.dextera_dex (battute, rami, nota, da_versione, pubblicata_da)
    values (o.battute, o.rami, coalesce(nullif(left(btrim(p_nota), 300), ''), 'Ritorno alla versione ' || o.versione), o.versione, a)
    returning versione into v;
  insert into public.dextera_dex_bozza (id, battute, rami, aggiornata_da, aggiornata_il) values (1, o.battute, o.rami, a, now())
  on conflict (id) do update set battute = excluded.battute, rami = excluded.rami, aggiornata_da = excluded.aggiornata_da, aggiornata_il = excluded.aggiornata_il;
  perform private.registra('dex', a, null, jsonb_build_object('cosa', 'ripristinate', 'versione', v, 'da_versione', o.versione));
  return v;
end $$;

revoke all on function interno.dextera_dex(), interno.dextera_admin_dex(), interno.dextera_admin_dex_salva(jsonb, jsonb),
  interno.dextera_admin_dex_pubblica(text), interno.dextera_admin_dex_ripristina(int, text) from public, anon, authenticated, service_role;
grant execute on function interno.dextera_dex() to anon, authenticated;
grant execute on function interno.dextera_admin_dex(), interno.dextera_admin_dex_salva(jsonb, jsonb),
  interno.dextera_admin_dex_pubblica(text), interno.dextera_admin_dex_ripristina(int, text) to authenticated;

create or replace function public.dextera_admin_dex_salva(p_battute jsonb, p_rami jsonb default null) returns jsonb
language sql security invoker set search_path = '' as 'select interno.dextera_admin_dex_salva($1, $2)';
comment on function public.dextera_admin_dex_salva(jsonb, jsonb) is 'Funzione ponte: chiama interno.dextera_admin_dex_salva (security definer, non esposta dall''API).';
revoke all on function public.dextera_admin_dex_salva(jsonb, jsonb) from public, anon, authenticated, service_role;
grant execute on function public.dextera_admin_dex_salva(jsonb, jsonb) to authenticated;

commit;
