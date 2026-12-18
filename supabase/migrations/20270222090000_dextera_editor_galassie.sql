-- Dextera v0.246.0, Editor delle galassie fase E4: permesso «Editor delle galassie» (decisioni dell'autore del 18/12/2026).
-- Permesso «editor» accanto a calendario, schede e reel della fase 9 del Corso Standard ABA (20270214090000_dextera_permessi_corso.sql), dato dal
-- super amministratore in «🔐 Ruoli e permessi». Di serie ad amministratore, referente, LDM e docente (il super sempre): questo file lo aggiunge
-- una volta sola nella configurazione (segno «_editor»), poi lo cambia solo il super.
-- Dove vale:
-- - amministratore di Dextera (e super): tutto l'editor, sulla bozza di Dextera, con le funzioni degli amministratori di sempre (il permesso
--   decide il menu; i salvataggi li controllano quelle funzioni, come prima);
-- - staff dell'ente (referente, LDM, ruoli nuovi dell'ente con «editor») e persone di Dextera senza ruolo di amministratore (segreteria, ruoli
--   nuovi): i contenuti (schede di «Leggi e guarda», strategia, video delle schede) dei satelliti delle galassie del loro ente, o di tutte;
-- - docente: i contenuti dei satelliti delle galassie delle sue classi, niente struttura (deciso dall'autore).
-- Per questi le funzioni dextera_corso_* della fase 9 accettano «editor» al posto di «schede» (private.corso_galassia, private.corso_satellite,
-- dextera_corso_struttura). Nessuna funzione di scrittura nuova.
-- Riscrive private.corso_perm_ok, private.ente_ruolo_puo, private.corso_galassia, private.corso_satellite, dextera_corso_permessi e
-- dextera_admin_permessi_corso_salva (copie della fase 9 con «editor»): se si riapplica 20270214090000… va rieseguito questo.
-- Da applicare dopo aver pubblicato l'app 0.246.0 (senza, l'editor resta degli amministratori come nella 0.245.0). Si può rieseguire.

begin;

alter table public.dextera_ruoli drop constraint if exists dextera_ruoli_permessi_ok;
alter table public.dextera_ruoli add constraint dextera_ruoli_permessi_ok check (permessi <@ array['vedi', 'studenti', 'leggi_studenti', 'pagamenti',
  'contenuti', 'offerta', 'casate', 'badge', 'classi', 'calendario', 'schede', 'reel', 'editor']::text[]
  and (tipo = 'ente' or permessi <@ array['calendario', 'schede', 'reel', 'editor']::text[]));

create or replace function private.corso_perm_ok(p text) returns boolean
language sql immutable set search_path = '' as $$ select p in ('calendario', 'schede', 'reel', 'editor') $$;

create or replace function private.ente_ruolo_puo(r text, p text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case when p in ('calendario', 'schede', 'reel', 'editor') then
      private.conf_corso(r, p) or exists (select 1 from public.dextera_ruoli x where x.id = r and x.tipo = 'ente' and p = any (x.permessi))
    else case r
      when 'referente' then true
      when 'amministrazione' then p in ('vedi', 'studenti', 'leggi_studenti', 'pagamenti')
      when 'ldm' then p in ('vedi', 'contenuti', 'offerta', 'casate', 'badge', 'classi')
      when 'collaboratore' then p in ('vedi', 'leggi_studenti')
      when 'docente' then false
      else exists (select 1 from public.dextera_ruoli x where x.id = r and x.tipo = 'ente' and p = any (x.permessi)) end end
$$;

-- «schede» di una galassia: vale anche chi ha «editor» lì
create or replace function private.corso_galassia(p_g text, p_perm text) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid());
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  if not private.puo_galassia(u, p_g, p_perm) and not (p_perm = 'schede' and private.puo_galassia(u, p_g, 'editor')) then
    raise exception 'non hai il permesso «%» per questa galassia', p_perm using errcode = '42501', hint = 'dextera_permesso_corso';
  end if;
  return u;
end $$;

create or replace function private.corso_satellite(p_g text, p_sat text) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := private.corso_galassia(p_g, 'schede');
begin
  if not private.corso_dx(u, 'schede') and not private.corso_dx(u, 'editor') and not (p_sat = any (private.satelliti_galassia(p_g))) then
    raise exception 'il satellite non è di questa galassia' using errcode = '42501', hint = 'dextera_permesso_corso';
  end if;
  return u;
end $$;

-- dextera_corso_struttura: «tutte» anche con «editor» ovunque (leggendone la definizione)
do $$
declare d text; m text := 'tutte boolean := private.corso_dx(u, ''schede'');';
begin
  d := pg_get_functiondef('interno.dextera_corso_struttura(text)'::regprocedure);
  if position('''editor''' in d) > 0 then return; end if;
  if position(m in d) = 0 then raise exception 'interno.dextera_corso_struttura non è quella attesa: applica prima 20270214090000_dextera_permessi_corso.sql'; end if;
  execute replace(d, m, 'tutte boolean := private.corso_dx(u, ''schede'') or private.corso_dx(u, ''editor'');');
end $$;

create or replace function interno.dextera_corso_permessi() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); o jsonb := '{}'::jsonb; p text; tutte boolean; ha boolean; gal text[];
begin
  if u is null then return null; end if;
  foreach p in array array['calendario', 'schede', 'reel', 'editor'] loop
    tutte := private.corso_dx(u, p);
    ha := tutte or exists (select 1 from public.dextera_ente_staff s where s.user_id = u and private.ente_corso(u, s.ente_id, p))
       or (private.conf_corso('docente', p) and exists (select 1 from public.dextera_classe_docenti d join public.dextera_classi c on c.id = d.classe_id
             where d.user_id = u and not c.archiviata));
    if p = 'calendario' then
      o := o || jsonb_build_object(p, jsonb_build_object('ha', ha, 'tutte', tutte,
        'classi', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'percorso', c.percorso, 'ente', c.ente, 'archiviata', c.archiviata,
            'studenti', (select count(*) from public.dextera_classe_studenti s where s.classe_id = c.id)) order by c.archiviata, c.nome)
          from public.dextera_classi c where ha and private.puo_classe(u, c.id, p)), '[]'::jsonb)));
    else
      gal := case when ha and not tutte then private.galassie_corso(u, p) else '{}' end;
      o := o || jsonb_build_object(p, jsonb_build_object('ha', ha, 'tutte', tutte, 'galassie', to_jsonb(gal)));
    end if;
  end loop;
  return o || jsonb_build_object('super', private.e_superadmin(u));
end $$;

create or replace function interno.dextera_admin_permessi_corso_salva(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_superadmin(); r text; l text[]; c jsonb;
begin
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'formato non valido' using errcode = 'P0001', hint = 'dextera_permessi_formato'; end if;
  c := coalesce((select permessi from public.dextera_gestionale_conf where id), '{}'::jsonb);
  for r in select jsonb_object_keys(p) loop
    if jsonb_typeof(p -> r) <> 'array' then raise exception 'formato non valido' using errcode = 'P0001', hint = 'dextera_permessi_formato'; end if;
    select coalesce(array_agg(distinct x order by x), '{}') into l from jsonb_array_elements_text(p -> r) x;
    if not l <@ array['calendario', 'schede', 'reel', 'editor']::text[] then
      raise exception 'permesso non valido' using errcode = 'P0001', hint = 'dextera_ruolo_permesso';
    end if;
    if r in ('admin', 'segreteria', 'referente', 'amministrazione', 'ldm', 'collaboratore', 'docente') then
      c := case when cardinality(l) = 0 then c - r else c || jsonb_build_object(r, to_jsonb(l)) end;
    elsif exists (select 1 from public.dextera_ruoli where id = r) then
      update public.dextera_ruoli set permessi = array(select distinct q from unnest(
          array(select q from unnest(permessi) q where not private.corso_perm_ok(q)) || l) q order by q)
        where id = r;
    else
      raise exception 'ruolo sconosciuto: %', r using errcode = 'P0001', hint = 'dextera_permessi_ruolo';
    end if;
  end loop;
  insert into public.dextera_gestionale_conf (id, permessi, aggiornato_da, aggiornato_il) values (true, c, a, now())
    on conflict (id) do update set permessi = excluded.permessi, aggiornato_da = a, aggiornato_il = now();
  perform private.registra('gestionale_permessi', a, null, jsonb_build_object('permessi_corso', p));
  return interno.dextera_gestionale_conf();
end $$;

-- di serie: «editor» ad amministratore, referente, LDM e docente, una volta sola (poi decide il super)
do $$
declare c jsonb; r text;
begin
  c := coalesce((select permessi from public.dextera_gestionale_conf where id), '{}'::jsonb);
  if c ? '_editor' then return; end if;
  foreach r in array array['admin', 'referente', 'ldm', 'docente'] loop
    c := c || jsonb_build_object(r, (select coalesce(jsonb_agg(distinct x order by x), '[]'::jsonb)
                                     from jsonb_array_elements_text(coalesce(c -> r, '[]'::jsonb) || '["editor"]'::jsonb) x));
  end loop;
  c := c || '{"_editor": true}'::jsonb;
  insert into public.dextera_gestionale_conf (id, permessi) values (true, c)
    on conflict (id) do update set permessi = excluded.permessi;
end $$;

revoke all on function private.corso_perm_ok(text), private.ente_ruolo_puo(text, text), private.corso_galassia(text, text),
  private.corso_satellite(text, text) from public, anon, authenticated;
revoke all on function interno.dextera_corso_permessi(), interno.dextera_admin_permessi_corso_salva(jsonb) from public, anon, authenticated, service_role;
grant execute on function interno.dextera_corso_permessi(), interno.dextera_admin_permessi_corso_salva(jsonb) to authenticated;

commit;

notify pgrst, 'reload schema';
