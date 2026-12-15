-- Dextera: app installata dal dominio dell'ente, scelta dal gestionale (richiesta dell'autore del 15/12/2026: «voglio che tutte queste
-- modifiche di icone etc si possano fare da gestionale inoltre voglio la possibilità di rimuovere la scritta con dextera»).
--
-- Nuove colonne di dextera_enti (sezione «📱 App installata» della scheda dell'ente nel gestionale):
--   app_breve       nome breve sotto l'icona (vuoto = nome dell'app)
--   app_icona       icona 512×512 (PNG o JPEG, data:…), anche per iPhone
--   app_icona_m     icona 512×512 con il margine per Android (maskable)
--   app_favicon     favicon 64×64 (vuota = icona)
--   app_sfondo      colore di fondo dell'icona e della schermata d'apertura dell'app installata (#rrggbb)
--   senza_dextera   nasconde «con Dextera» (titolo, schermata d'avvio, nome dell'app installata)
-- La Edge Function dextera-manifest legge questi dati con dextera_ente_app(dominio) (anche senza account) e fa manifest e icone.
-- private.ente_marchio ha in più breve, senza_dextera (titolo e schermata d'avvio) e app_icona (vero se l'ente ha l'icona: solo allora l'app
-- chiede manifest e icone alla funzione, così funziona prima e dopo questo file e la funzione).
--
-- Ordine: prima l'app 0.184.0 (compatibile con prima e dopo), poi questo file, poi la Edge Function. Si può rieseguire.
-- Se si riapplica 20270111090000_dextera_enti_logo_scala.sql (che ridefinisce private.ente_marchio), rieseguire questo.

begin;

alter table public.dextera_enti add column if not exists app_breve text;
alter table public.dextera_enti add column if not exists app_icona text;
alter table public.dextera_enti add column if not exists app_icona_m text;
alter table public.dextera_enti add column if not exists app_favicon text;
alter table public.dextera_enti add column if not exists app_sfondo text;
alter table public.dextera_enti add column if not exists senza_dextera boolean not null default false;
alter table public.dextera_enti drop constraint if exists enti_app;
alter table public.dextera_enti add constraint enti_app check (
  (app_breve is null or char_length(btrim(app_breve)) between 1 and 15)
  and (app_icona is null or (char_length(app_icona) <= 400000 and app_icona ~ '^data:image/(png|jpeg);base64,[A-Za-z0-9+/=]+$'))
  and (app_icona_m is null or (char_length(app_icona_m) <= 400000 and app_icona_m ~ '^data:image/(png|jpeg);base64,[A-Za-z0-9+/=]+$'))
  and (app_favicon is null or (char_length(app_favicon) <= 60000 and app_favicon ~ '^data:image/png;base64,[A-Za-z0-9+/=]+$'))
  and (app_sfondo is null or app_sfondo ~ '^#[0-9a-f]{6}$'));

-- marchio per l'app: come 20270111090000_dextera_enti_logo_scala.sql più breve e senza_dextera
create or replace function private.ente_marchio(e public.dextera_enti) returns jsonb
language sql stable set search_path = '' as $$
  select case when e.app_nome is null and e.logo is null and e.logo_scuro is null and e.colore is null and e.colore_scuro is null then null
    else jsonb_build_object('nome', coalesce(e.app_nome, e.nome), 'ente', e.nome, 'logo', e.logo, 'logo_scuro', e.logo_scuro, 'colore', e.colore,
      'colore_scuro', e.colore_scuro, 'logo_scala', e.logo_scala, 'logo_scuro_scala', e.logo_scuro_scala,
      'breve', e.app_breve, 'senza_dextera', e.senza_dextera, 'app_icona', e.app_icona is not null) end
$$;
revoke all on function private.ente_marchio(public.dextera_enti) from public, anon, authenticated;

create or replace function private.ente_app(e public.dextera_enti) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('nome', coalesce(e.app_nome, e.nome), 'ente', e.nome, 'breve', e.app_breve, 'icona', e.app_icona,
    'icona_m', e.app_icona_m, 'favicon', e.app_favicon, 'sfondo', e.app_sfondo, 'colore', e.colore, 'senza_dextera', e.senza_dextera,
    'dominio', e.dominio)
$$;
revoke all on function private.ente_app(public.dextera_enti) from public, anon, authenticated;

-- per la Edge Function dextera-manifest (anche senza account): l'app dell'ente che ha questo dominio, solo se l'ente è valido
create or replace function interno.dextera_ente_app(p_host text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare e public.dextera_enti;
begin
  select * into e from public.dextera_enti where dominio = lower(btrim(coalesce(p_host, '')));
  if not found or not private.ente_valido(e) then return null; end if;
  return private.ente_app(e);
end $$;

-- gestionale (amministratori e segreteria)
create or replace function interno.dextera_admin_ente_app(p_ente text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare a uuid := private.solo_segreteria(); e public.dextera_enti;
begin
  select * into e from public.dextera_enti where id = p_ente;
  if not found then raise exception 'ente non trovato' using errcode = 'P0001', hint = 'dextera_ente_id'; end if;
  return private.ente_app(e);
end $$;

-- p: {breve, icona, icona_m, favicon, sfondo, senza_dextera}; le chiavi assenti restano come sono, null o '' toglie il valore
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
      senza_dextera = case when p ? 'senza_dextera' then coalesce((p ->> 'senza_dextera')::boolean, false) else senza_dextera end
    where id = p_ente;
  exception
    when check_violation or invalid_text_representation then raise exception 'dati dell''app non validi' using errcode = 'P0001', hint = 'dextera_ente_app';
  end;
  perform private.registra('ente_app', a, null, jsonb_build_object('ente', p_ente, 'campi', (select jsonb_agg(k) from jsonb_object_keys(p) k)));
  select * into e from public.dextera_enti where id = p_ente;
  return private.ente_app(e);
end $$;

revoke all on function interno.dextera_ente_app(text), interno.dextera_admin_ente_app(text), interno.dextera_admin_ente_app_salva(text, jsonb)
  from public, anon, authenticated, service_role;
grant execute on function interno.dextera_ente_app(text) to anon, authenticated;
grant execute on function interno.dextera_admin_ente_app(text), interno.dextera_admin_ente_app_salva(text, jsonb) to authenticated;

create or replace function public.dextera_ente_app(p_host text) returns jsonb language sql stable security invoker set search_path = '' as 'select interno.dextera_ente_app($1)';
create or replace function public.dextera_admin_ente_app(p_ente text) returns jsonb language sql stable security invoker set search_path = '' as 'select interno.dextera_admin_ente_app($1)';
create or replace function public.dextera_admin_ente_app_salva(p_ente text, p jsonb) returns jsonb language sql security invoker set search_path = '' as 'select interno.dextera_admin_ente_app_salva($1, $2)';
do $$
declare f text;
begin
  foreach f in array array['dextera_ente_app(text)', 'dextera_admin_ente_app(text)', 'dextera_admin_ente_app_salva(text, jsonb)'] loop
    execute format('comment on function public.%s is %L', f, 'Funzione ponte: chiama interno.' || split_part(f, '(', 1) || ' (security definer, non esposta dall''API).');
    execute format('revoke all on function public.%s from public, anon, authenticated, service_role', f);
    execute format('grant execute on function public.%s to %s', f, case when f like 'dextera_ente_app(%' then 'anon, authenticated' else 'authenticated' end);
  end loop;
end $$;

commit;

notify pgrst, 'reload schema';
