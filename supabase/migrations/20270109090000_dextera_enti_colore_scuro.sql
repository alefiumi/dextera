-- Dextera v0.179.0: colore dell'ente per il tema scuro (richiesta dell'autore del 15/12/2026, docs/universo.md sezione 4).
-- Da applicare dopo l'app 0.179.0 e dopo 20270108090000_dextera_enti_logo_scuro.sql. Si può rieseguire.
-- colore_scuro (#rrggbb): colore principale nel tema scuro; vuoto = l'app schiarisce da sola il colore dell'ente.
begin;

alter table public.dextera_enti add column if not exists colore_scuro text;
alter table public.dextera_enti drop constraint if exists enti_colore_scuro;
alter table public.dextera_enti add constraint enti_colore_scuro check (colore_scuro is null or colore_scuro ~ '^#[0-9a-f]{6}$');

create or replace function private.ente_marchio(e public.dextera_enti) returns jsonb
language sql stable set search_path = '' as $$
  select case when e.app_nome is null and e.logo is null and e.logo_scuro is null and e.colore is null and e.colore_scuro is null then null
    else jsonb_build_object('nome', coalesce(e.app_nome, e.nome), 'ente', e.nome, 'logo', e.logo, 'logo_scuro', e.logo_scuro, 'colore', e.colore,
      'colore_scuro', e.colore_scuro) end
$$;
revoke all on function private.ente_marchio(public.dextera_enti) from public, anon, authenticated;

-- copia di 20270108090000_dextera_enti_logo_scuro.sql con colore_scuro
create or replace function interno.dextera_admin_ente_dati(p_ente text, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_segreteria(); e public.dextera_enti;
begin
  if jsonb_typeof(coalesce(p, 'null'::jsonb)) <> 'object' then raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_ente'; end if;
  select * into e from public.dextera_enti where id = p_ente for update;
  if not found then raise exception 'ente non trovato' using errcode = 'P0001', hint = 'dextera_ente_id'; end if;
  if p ? 'sigla' and nullif(upper(btrim(coalesce(p ->> 'sigla', ''))), '') is distinct from e.sigla
     and exists (select 1 from public.dextera_ricevute q where q.emittente ->> 'ente' = p_ente) then
    raise exception 'sigla con ricevute già emesse' using errcode = 'P0001', hint = 'dextera_ente_sigla';
  end if;
  begin
    update public.dextera_enti set
      app_nome = case when p ? 'app_nome' then nullif(btrim(p ->> 'app_nome'), '') else app_nome end,
      logo = case when p ? 'logo' then nullif(p ->> 'logo', '') else logo end,
      logo_scuro = case when p ? 'logo_scuro' then nullif(p ->> 'logo_scuro', '') else logo_scuro end,
      colore = case when p ? 'colore' then nullif(lower(btrim(p ->> 'colore')), '') else colore end,
      colore_scuro = case when p ? 'colore_scuro' then nullif(lower(btrim(p ->> 'colore_scuro')), '') else colore_scuro end,
      dominio = case when p ? 'dominio' then nullif(lower(btrim(p ->> 'dominio')), '') else dominio end,
      intestazione = case when p ? 'intestazione' then nullif(btrim(p ->> 'intestazione'), '') else intestazione end,
      indirizzo = case when p ? 'indirizzo' then nullif(btrim(p ->> 'indirizzo'), '') else indirizzo end,
      codice_fiscale_iva = case when p ? 'codice' then nullif(btrim(p ->> 'codice'), '') else codice_fiscale_iva end,
      email = case when p ? 'email' then nullif(btrim(p ->> 'email'), '') else email end,
      telefono = case when p ? 'telefono' then nullif(btrim(p ->> 'telefono'), '') else telefono end,
      firmatario = case when p ? 'firmatario' then nullif(btrim(p ->> 'firmatario'), '') else firmatario end,
      firmatario_ruolo = case when p ? 'firmatario_ruolo' then nullif(btrim(p ->> 'firmatario_ruolo'), '') else firmatario_ruolo end,
      sigla = case when p ? 'sigla' then nullif(upper(btrim(p ->> 'sigla')), '') else sigla end,
      incassa = case when p ? 'incassa' then coalesce((p ->> 'incassa')::boolean, false) else incassa end
    where id = p_ente;
  exception
    when unique_violation then raise exception 'sigla o dominio già usati' using errcode = 'P0001', hint = 'dextera_ente_doppio_dato';
    when check_violation or invalid_text_representation then raise exception 'dati dell''ente non validi' using errcode = 'P0001', hint = 'dextera_ente_dati';
  end;
  perform private.registra('ente_dati', a, null, jsonb_build_object('ente', p_ente, 'campi', (select jsonb_agg(k) from jsonb_object_keys(p) k)));
  return interno.dextera_ente_scheda(p_ente);
end $$;

commit;

notify pgrst, 'reload schema';
