-- Dextera: immagini e animazioni di DEX caricate dal gestionale (rilascio 3 della sezione DEX, v0.174.0; spiegazione in docs/dex/gestionale.md).
-- Una battuta di una diramazione può avere "img": {"f": ["img/<sha256>.webp", …], "ms": 150, "giri": 2} (1 file = immagine ferma, fino a 12 =
-- animazione; giri 0 = sempre). I file stanno nell'archivio pubblico `dextera-dex` (lettura per tutti, scrittura solo super amministratore).
-- Il nome di ogni file è l'impronta sha256 del contenuto: l'app la ricontrolla prima di usarlo.
-- Da applicare dall'autore dallo SQL Editor DOPO aver pubblicato l'app 0.174.0 e dopo 20270101090000_dextera_dex_rami.sql. Si può rieseguire.
begin;

-- forma delle diramazioni, con le immagini (tenere uguale a erroreRamo() ed erroreRigaRamo() in js/dex-rami.js)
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
         or x->>'t' ~ '[<>]' or coalesce(x->>'p', '') !~ '^[a-z-]{3,24}$' or (x ? 'ok' and jsonb_typeof(x->'ok') <> 'boolean')
         -- v0.174.0: immagine o animazione caricata (da 1 a 12 file dell'archivio dextera-dex, nome = sha256 del contenuto)
         or (x ? 'img' and jsonb_typeof(x->'img') <> 'null' and (jsonb_typeof(x->'img') <> 'object'
             or jsonb_typeof(x->'img'->'f') is distinct from 'array' or jsonb_array_length(x->'img'->'f') not between 1 and 12
             or exists (select 1 from jsonb_array_elements(x->'img'->'f') f where jsonb_typeof(f) <> 'string' or f #>> '{}' !~ '^img/[0-9a-f]{64}\.(webp|png|jpg)$')
             or jsonb_typeof(x->'img'->'ms') is distinct from 'number' or (x->'img'->>'ms') !~ '^[0-9]{2,4}$' or (x->'img'->>'ms')::int not between 60 and 2000
             or jsonb_typeof(x->'img'->'giri') is distinct from 'number' or (x->'img'->>'giri') !~ '^[0-9]{1,2}$' or (x->'img'->>'giri')::int > 20)) then
        raise exception 'battuta non valida in %', left(r->>'id', 40) using errcode = 'P0001', hint = 'dextera_dex_ramo';
      end if;
    end loop;
  end loop;
end $$;
revoke all on function private.dex_rami_validi(jsonb) from public, anon, authenticated;

-- il gestionale sa se l'archivio delle immagini c'è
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
    'rami', true,
    'img', exists (select 1 from storage.buckets where id = 'dextera-dex')
  ) into r;
  return r;
end $$;

-- per la regola sullo Storage: chi chiama è super amministratore (con la verifica in due passaggi, come private.e_admin)
create or replace function interno.dex_super() returns boolean
language sql stable security definer set search_path = '' as $$
  select (select auth.uid()) is not null and private.e_superadmin((select auth.uid()))
$$;
revoke all on function interno.dex_super() from public, anon, authenticated, service_role;
grant execute on function interno.dex_super() to authenticated;

commit;

-- ---------- Storage: archivio pubblico in lettura, scrittura solo super amministratore ----------
do $$
begin
  if to_regclass('storage.buckets') is null then
    raise notice 'Storage non trovato: le diramazioni funzionano, ma senza immagini caricate.';
    return;
  end if;
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('dextera-dex', 'dextera-dex', true, 524288, array['image/webp', 'image/png', 'image/jpeg'])
    on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
  begin
    execute 'drop policy if exists dextera_dex_super on storage.objects';
    execute $p$create policy dextera_dex_super on storage.objects for all to authenticated
      using (bucket_id = 'dextera-dex' and (select interno.dex_super()))
      with check (bucket_id = 'dextera-dex' and (select interno.dex_super()))$p$;
  exception when insufficient_privilege then
    raise notice 'Regola sullo Storage non creata (permessi): aggiungila dal pannello (Storage → Policies → dextera-dex): per authenticated, tutte le operazioni, condizione: (select interno.dex_super())';
  end;
end $$;

notify pgrst, 'reload schema';
