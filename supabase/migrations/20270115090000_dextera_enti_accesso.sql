-- Dextera: immagine della schermata d'accesso dell'app scelta dal gestionale, in positivo e in negativo (richiesta dell'autore del 15/12/2026:
-- «voglio la possibilità di scegliere l'immagine da mostrare nel login dell'app sia in positivo che negativo»).
--
-- Nuove colonne di dextera_enti (riquadro «📱 App installata e accesso» della scheda dell'ente nel gestionale):
--   accesso_logo        immagine in positivo (colori pieni, mostrata su un riquadro bianco)
--   accesso_logo_scuro  immagine in negativo (chiara su fondo trasparente, mostrata direttamente sul cielo scuro dell'accesso)
--   accesso_usa         quale mostrare: 'positivo' o 'negativo' (null = il negativo se c'è, altrimenti il positivo)
-- Anche immagini larghe (un logo orizzontale): l'app le mostra fino a 260×120 px. Senza immagini dell'accesso restano i loghi del marchio.
-- private.ente_marchio le dà all'app (accesso, accesso_scuro, accesso_usa); le funzioni del gestionale le leggono e le salvano.
--
-- Ordine: prima l'app 0.185.0 (compatibile con prima e dopo), poi questo file. Si può rieseguire.
-- Richiede 20270114090000_dextera_enti_app.sql. Se si riapplica quel file, rieseguire questo (ridefinisce le stesse funzioni).

begin;

alter table public.dextera_enti add column if not exists accesso_logo text;
alter table public.dextera_enti add column if not exists accesso_logo_scuro text;
alter table public.dextera_enti add column if not exists accesso_usa text;
alter table public.dextera_enti drop constraint if exists enti_accesso;
alter table public.dextera_enti add constraint enti_accesso check (
  (accesso_logo is null or (char_length(accesso_logo) <= 200000 and accesso_logo ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$'))
  and (accesso_logo_scuro is null or (char_length(accesso_logo_scuro) <= 200000 and accesso_logo_scuro ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$'))
  and (accesso_usa is null or accesso_usa in ('positivo', 'negativo')));

-- marchio per l'app: come 20270114090000_dextera_enti_app.sql più le immagini dell'accesso
create or replace function private.ente_marchio(e public.dextera_enti) returns jsonb
language sql stable set search_path = '' as $$
  select case when e.app_nome is null and e.logo is null and e.logo_scuro is null and e.colore is null and e.colore_scuro is null
      and e.accesso_logo is null and e.accesso_logo_scuro is null then null
    else jsonb_build_object('nome', coalesce(e.app_nome, e.nome), 'ente', e.nome, 'logo', e.logo, 'logo_scuro', e.logo_scuro, 'colore', e.colore,
      'colore_scuro', e.colore_scuro, 'logo_scala', e.logo_scala, 'logo_scuro_scala', e.logo_scuro_scala,
      'breve', e.app_breve, 'senza_dextera', e.senza_dextera, 'app_icona', e.app_icona is not null,
      'accesso', e.accesso_logo, 'accesso_scuro', e.accesso_logo_scuro, 'accesso_usa', e.accesso_usa) end
$$;
revoke all on function private.ente_marchio(public.dextera_enti) from public, anon, authenticated;

-- per il gestionale: i dati dell'app più le immagini dell'accesso
create or replace function private.ente_app_gestionale(e public.dextera_enti) returns jsonb
language sql stable set search_path = '' as $$
  select private.ente_app(e) || jsonb_build_object('accesso', e.accesso_logo, 'accesso_scuro', e.accesso_logo_scuro, 'accesso_usa', e.accesso_usa)
$$;
revoke all on function private.ente_app_gestionale(public.dextera_enti) from public, anon, authenticated;

create or replace function interno.dextera_admin_ente_app(p_ente text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare a uuid := private.solo_segreteria(); e public.dextera_enti;
begin
  select * into e from public.dextera_enti where id = p_ente;
  if not found then raise exception 'ente non trovato' using errcode = 'P0001', hint = 'dextera_ente_id'; end if;
  return private.ente_app_gestionale(e);
end $$;

-- p: {breve, icona, icona_m, favicon, sfondo, senza_dextera, accesso, accesso_scuro, accesso_usa}; le chiavi assenti restano come sono,
-- null o '' toglie il valore
create or replace function interno.dextera_admin_ente_app_salva(p_ente text, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_segreteria(); e public.dextera_enti;
begin
  if jsonb_typeof(coalesce(p, 'null'::jsonb)) <> 'object' then raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_ente'; end if;
  perform 1 from public.dextera_enti where id = p_ente for update;
  if not found then raise exception 'ente non trovato' using errcode = 'P0001', hint = 'dextera_ente_id'; end if;
  begin
    update public.dextera_enti set
      app_breve = case when p ? 'breve' then nullif(btrim(p ->> 'breve'), '') else app_breve end,
      app_icona = case when p ? 'icona' then nullif(p ->> 'icona', '') else app_icona end,
      app_icona_m = case when p ? 'icona_m' then nullif(p ->> 'icona_m', '') else app_icona_m end,
      app_favicon = case when p ? 'favicon' then nullif(p ->> 'favicon', '') else app_favicon end,
      app_sfondo = case when p ? 'sfondo' then nullif(lower(btrim(p ->> 'sfondo')), '') else app_sfondo end,
      senza_dextera = case when p ? 'senza_dextera' then coalesce((p ->> 'senza_dextera')::boolean, false) else senza_dextera end,
      accesso_logo = case when p ? 'accesso' then nullif(p ->> 'accesso', '') else accesso_logo end,
      accesso_logo_scuro = case when p ? 'accesso_scuro' then nullif(p ->> 'accesso_scuro', '') else accesso_logo_scuro end,
      accesso_usa = case when p ? 'accesso_usa' then nullif(p ->> 'accesso_usa', '') else accesso_usa end
    where id = p_ente;
  exception
    when check_violation or invalid_text_representation then raise exception 'dati dell''app non validi' using errcode = 'P0001', hint = 'dextera_ente_app';
  end;
  perform private.registra('ente_app', a, null, jsonb_build_object('ente', p_ente, 'campi', (select jsonb_agg(k) from jsonb_object_keys(p) k)));
  select * into e from public.dextera_enti where id = p_ente;
  return private.ente_app_gestionale(e);
end $$;

revoke all on function interno.dextera_admin_ente_app(text), interno.dextera_admin_ente_app_salva(text, jsonb) from public, anon, authenticated, service_role;
grant execute on function interno.dextera_admin_ente_app(text), interno.dextera_admin_ente_app_salva(text, jsonb) to authenticated;

commit;

notify pgrst, 'reload schema';
