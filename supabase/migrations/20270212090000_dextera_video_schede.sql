-- Dextera v0.231.0, Corso Standard ABA fase 7 (docs/corso-standard-aba/piano-codice.md): video come scheda di «Leggi e guarda» e domanda
-- sul video.
--
-- Scelta (scritta anche in CLAUDE.md): il video è un contenuto di 📚 Studia (study_items, tipo «video») segnato con la colonna nuova
-- «scheda». La scheda del carosello, nella bozza della struttura e nei file pubblici, ha solo il numero del contenuto
-- ({tipo: 'video', titolo, video: <id di study_items>, sottotitoli?, domanda?}), mai l'id di YouTube: l'id arriva dal server, e solo a chi
-- ha l'accesso (private.sbloccato: gratuito, prodotto o sistema sbloccato, staff). Si riusano così pagamento, prodotti, «attivo» e il segno
-- «visto» del docente di Studia (dextera_studia_visto). Non basta dextera_studia(): con la scheda Studia spenta non dà i contenuti di
-- Dextera a chi non è staff, mentre i video delle schede devono arrivare a chi studia il satellite; e i video delle schede non devono
-- comparire due volte (riquadro «Studia» e carosello).
--
-- 1. study_items.scheda (vero = video di una scheda di «Leggi e guarda»): escluso da dextera_studia() (riquadro «Studia»).
-- 2. dextera_schede_video() (anche senza account): i video delle schede attivi (tutti allo staff), con l'id di YouTube solo se sbloccati;
--    staff = private.e_staff, oppure staff di un ente non archiviato (come «tutti» di dextera_miei_corsi_sbloccati).
-- 3. dextera_admin_scheda_video(p): crea o aggiorna il video con dextera_admin_studia_salva (stessi controlli: attivo solo con il segno
--    «visto») e lo segna «scheda». Solo amministratori (lo staff dell'ente nella fase 9).
-- 4. private.schede_ok: le schede possono essere anche video {tipo: 'video', titolo 1–120, video: intero > 0, sottotitoli: lingua di due
--    lettere o null, domanda: null o {d 1–500, o: 2–5 opzioni diverse 1–200 (la prima è la giusta), x fino a 600}}, sempre senza HTML.
-- Funzioni nuove in «interno» con il ponte in «public» (blindatura). Da applicare dopo aver pubblicato l'app 0.231.0 e dopo
-- 20270211090000_dextera_schede.sql. Si può rieseguire.

begin;

alter table public.study_items add column if not exists scheda boolean not null default false;

-- schede di «Leggi e guarda» (copia di 20270211090000_dextera_schede.sql con le schede video)
create or replace function private.domanda_video_ok(v jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_typeof(v) = 'null' or (
    jsonb_typeof(v) = 'object'
    and not exists (select 1 from jsonb_object_keys(v) k where k not in ('d', 'o', 'x'))
    and jsonb_typeof(v -> 'd') = 'string' and char_length(btrim(v ->> 'd')) between 1 and 500 and private.senza_html(v ->> 'd')
    and jsonb_typeof(v -> 'o') = 'array' and jsonb_array_length(v -> 'o') between 2 and 5
    and not exists (select 1 from jsonb_array_elements(v -> 'o') o
                    where jsonb_typeof(o) <> 'string' or char_length(btrim(o #>> '{}')) not between 1 and 200 or not private.senza_html(o #>> '{}'))
    and (select count(distinct lower(btrim(o #>> '{}'))) from jsonb_array_elements(v -> 'o') o) = jsonb_array_length(v -> 'o')
    and (not v ? 'x' or jsonb_typeof(v -> 'x') = 'null'
         or (jsonb_typeof(v -> 'x') = 'string' and char_length(v ->> 'x') <= 600 and private.senza_html(v ->> 'x')))), false)
$$;

create or replace function private.schede_ok(v jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_typeof(v) = 'null' or (
    jsonb_typeof(v) = 'object'
    and not exists (select 1 from jsonb_object_keys(v) k where k not in ('sezioni', 'registrazione'))
    and (not v ? 'registrazione' or jsonb_typeof(v -> 'registrazione') = 'null'
         or (jsonb_typeof(v -> 'registrazione') = 'string' and char_length(v ->> 'registrazione') <= 200 and private.senza_html(v ->> 'registrazione')))
    and jsonb_typeof(v -> 'sezioni') = 'array' and jsonb_array_length(v -> 'sezioni') between 1 and 20
    and not exists (
      select 1 from jsonb_array_elements(v -> 'sezioni') z
      where jsonb_typeof(z) <> 'object'
         or jsonb_typeof(z -> 'titolo') is distinct from 'string' or char_length(btrim(z ->> 'titolo')) not between 1 and 120
         or not private.senza_html(z ->> 'titolo')
         or case when z ->> 'tipo' = 'video' then
              -- v0.231.0: scheda video (numero del contenuto di Studia, mai l'id di YouTube)
              exists (select 1 from jsonb_object_keys(z) k where k not in ('tipo', 'titolo', 'video', 'sottotitoli', 'domanda'))
              or jsonb_typeof(z -> 'video') is distinct from 'number' or (z ->> 'video') !~ '^[1-9][0-9]{0,17}$'
              or (z ? 'sottotitoli' and jsonb_typeof(z -> 'sottotitoli') <> 'null' and coalesce(z ->> 'sottotitoli', '') !~ '^[a-z]{2}$')
              or (z ? 'domanda' and not private.domanda_video_ok(z -> 'domanda'))
            else
              exists (select 1 from jsonb_object_keys(z) k where k not in ('titolo', 'testo', 'lunga', 'misura'))
              or jsonb_typeof(z -> 'testo') is distinct from 'string' or char_length(btrim(z ->> 'testo')) not between 1 and 2000
              or not private.senza_html(z ->> 'testo')
              or (z ? 'lunga' and jsonb_typeof(z -> 'lunga') not in ('boolean', 'null'))
              or (z ? 'misura' and jsonb_typeof(z -> 'misura') <> 'null' and coalesce(z ->> 'misura', '') not in ('piccolo', 'medio', 'grande'))
            end)
    and pg_column_size(v) <= 50000), false)
$$;

-- riquadro «Studia» (copia di 20270130090000_dextera_ente_studia.sql): senza i video delle schede
create or replace function interno.dextera_studia() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); st boolean := private.e_staff(u); acc boolean;
begin
  select acceso into acc from public.dextera_studia_conf where id = 1;
  acc := coalesce(acc, false);
  return jsonb_build_object('acceso', acc, 'staff', st, 'items', coalesce((
    select jsonb_agg(private.item_json(i, i.ente is not null or private.sbloccato(u, i)) order by i.corso, i.nodo, i.ordine, i.id)
    from public.study_items i
    where not i.scheda and (
          (i.ente is null and (acc or st) and (i.attivo or st))
       or (i.ente is not null and (st or private.staff_di_ente(u, i.ente)
           or (i.attivo and private.studia_ente_vede(u, i.ente, i.percorso)))))), '[]'::jsonb));
end $$;

-- video delle schede per l'app
create or replace function interno.dextera_schede_video() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); st boolean;
begin
  st := private.e_staff(u) or (u is not null and exists (select 1 from public.dextera_ente_staff s join public.dextera_enti e on e.id = s.ente_id
                                                          where s.user_id = u and not e.archiviato));
  return jsonb_build_object('staff', st, 'items', coalesce((
    select jsonb_agg(jsonb_build_object('id', i.id, 'nodo', i.nodo, 'corso', i.corso, 'titolo', i.titolo, 'minuti', i.minuti,
             'attivo', i.attivo, 'pagamento', i.pagamento, 'verificato', i.visto_il is not null, 'visto_il', i.visto_il,
             'sbloccato', ok, 'video', case when ok then i.video end) order by i.id)
    from (select x.*, (st or private.sbloccato(u, x)) as ok from public.study_items x
          where x.scheda and x.tipo = 'video' and (x.attivo or st)) i), '[]'::jsonb));
end $$;

-- gestionale: crea o aggiorna il video di una scheda (stessi campi e controlli di dextera_admin_studia_salva)
create or replace function interno.dextera_admin_scheda_video(p jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare nid bigint;
begin
  perform private.solo_admin();
  if p is null or jsonb_typeof(p) <> 'object' or coalesce(p ->> 'tipo', 'video') <> 'video' then
    raise exception 'video non valido' using errcode = 'P0001', hint = 'dextera_studia';
  end if;
  if nullif(p ->> 'id', '') is not null and not exists (select 1 from public.study_items where id = (p ->> 'id')::bigint and scheda) then
    raise exception 'non è il video di una scheda' using errcode = 'P0001', hint = 'dextera_trovata';
  end if;
  nid := interno.dextera_admin_studia_salva(p || jsonb_build_object('tipo', 'video', 'breve', false, 'domande', '[]'::jsonb, 'testo', ''));
  update public.study_items set scheda = true where id = nid;
  return nid;
end $$;

revoke all on function private.domanda_video_ok(jsonb) from public, anon;
revoke all on function interno.dextera_schede_video(), interno.dextera_admin_scheda_video(jsonb) from public, anon, authenticated;
grant execute on function interno.dextera_schede_video() to anon, authenticated;
grant execute on function interno.dextera_admin_scheda_video(jsonb) to authenticated;

create or replace function public.dextera_schede_video() returns jsonb
  language sql stable security invoker set search_path = '' as 'select interno.dextera_schede_video()';
create or replace function public.dextera_admin_scheda_video(p jsonb) returns bigint
  language sql security invoker set search_path = '' as 'select interno.dextera_admin_scheda_video($1)';
revoke all on function public.dextera_schede_video(), public.dextera_admin_scheda_video(jsonb) from public, anon, authenticated;
grant execute on function public.dextera_schede_video() to anon, authenticated;
grant execute on function public.dextera_admin_scheda_video(jsonb) to authenticated;

commit;

notify pgrst, 'reload schema';
