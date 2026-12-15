-- Dextera: battute di DEX solo per il super amministratore (v0.172.1, scelta dell'autore il 15/12/2026).
-- Sostituisce le funzioni del gestionale di 20261230090000_dextera_dex_battute.sql: al posto di private.solo_admin() ora
-- private.solo_superadmin() (file 20261219090000_dextera_superadmin.sql). Un amministratore normale riceve l'errore
-- «dextera_superadmin» e nessun dato. dextera_dex() (lettura dell'app, anche senza account) non cambia.
-- Si può applicare prima o dopo la pubblicazione dell'app 0.172.1 (che nasconde la sezione agli altri). Si può rieseguire.
begin;

create or replace function interno.dextera_admin_dex() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  perform private.solo_superadmin();
  select jsonb_build_object(
    'bozza', (select jsonb_build_object('battute', b.battute, 'il', b.aggiornata_il,
                'da', coalesce((select s.nome from public.staff_role s where s.user_id = b.aggiornata_da),
                               (select p.username from public.profiles p where p.id = b.aggiornata_da)))
              from public.dextera_dex_bozza b where b.id = 1),
    'pubblicata', (select jsonb_build_object('versione', v.versione, 'battute', v.battute) from public.dextera_dex v order by v.versione desc limit 1),
    'versioni', (select coalesce(jsonb_agg(private.dex_json(v) order by v.versione desc), '[]'::jsonb)
                 from (select * from public.dextera_dex order by versione desc limit 50) v)
  ) into r;
  return r;
end $$;

create or replace function interno.dextera_admin_dex_salva(p_battute jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_superadmin();
begin
  perform private.dex_valide(p_battute);
  insert into public.dextera_dex_bozza (id, battute, aggiornata_da, aggiornata_il) values (1, p_battute, a, now())
  on conflict (id) do update set battute = excluded.battute, aggiornata_da = excluded.aggiornata_da, aggiornata_il = excluded.aggiornata_il;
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
  if exists (select 1 from public.dextera_dex r where r.versione = (select max(versione) from public.dextera_dex) and r.battute = b.battute) then
    raise exception 'niente da pubblicare' using errcode = 'P0001', hint = 'dextera_uguale';
  end if;
  insert into public.dextera_dex (battute, nota, pubblicata_da) values (b.battute, nullif(left(btrim(p_nota), 300), ''), a)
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
  insert into public.dextera_dex (battute, nota, da_versione, pubblicata_da)
    values (o.battute, coalesce(nullif(left(btrim(p_nota), 300), ''), 'Ritorno alla versione ' || o.versione), o.versione, a)
    returning versione into v;
  insert into public.dextera_dex_bozza (id, battute, aggiornata_da, aggiornata_il) values (1, o.battute, a, now())
  on conflict (id) do update set battute = excluded.battute, aggiornata_da = excluded.aggiornata_da, aggiornata_il = excluded.aggiornata_il;
  perform private.registra('dex', a, null, jsonb_build_object('cosa', 'ripristinate', 'versione', v, 'da_versione', o.versione));
  return v;
end $$;

-- i permessi non cambiano con «create or replace»: si ribadiscono per sicurezza
revoke all on function interno.dextera_admin_dex(), interno.dextera_admin_dex_salva(jsonb),
  interno.dextera_admin_dex_pubblica(text), interno.dextera_admin_dex_ripristina(int, text) from public, anon, service_role;
grant execute on function interno.dextera_admin_dex(), interno.dextera_admin_dex_salva(jsonb),
  interno.dextera_admin_dex_pubblica(text), interno.dextera_admin_dex_ripristina(int, text) to authenticated;

commit;
