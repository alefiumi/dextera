-- Pannello delle galassie, fase 1 (v0.270.0; docs/pannello-negozio/piano.md).
-- Impostazioni del negozio di Dextera, di ogni ente e di ogni classe: per ora «nascondi la vetrina nel pannello».
-- La fase 2 (negozio) userà anche sezioni_nascoste.
-- Da applicare DOPO aver pubblicato l'app 0.270.0: senza questo file l'app mostra sempre la vetrina (come prima).
-- Si può rieseguire.

begin;

create table if not exists public.dextera_negozio_conf (
  ambito           text primary key check (ambito = 'dextera' or ambito ~ '^e:[a-z0-9-]{2,30}$' or ambito ~ '^c:[0-9a-f-]{36}$'),
  vetrina_nascosta boolean not null default false,
  sezioni_nascoste text[] not null default '{}' check (sezioni_nascoste <@ array['corsi', 'pacchetti', 'materiali', 'altro']::text[]),
  aggiornato_il    timestamptz not null default now(),
  aggiornato_da    uuid references auth.users (id) on delete set null
);
alter table public.dextera_negozio_conf enable row level security;
drop policy if exists nessun_accesso_diretto on public.dextera_negozio_conf;
create policy nessun_accesso_diretto on public.dextera_negozio_conf as restrictive for all to public using (false) with check (false);
revoke all on public.dextera_negozio_conf from public, anon, authenticated;

-- ---------- lettura dall'app (anche senza account) ----------
-- p_ente: ente del negozio dove si è (dominio dell'ente o ente della galassia aperta), null = Dextera.
-- Con l'account la vetrina è nascosta anche se lo studente è in una classe non archiviata con la vetrina nascosta.
create or replace function interno.dextera_negozio_conf(p_ente text default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'negozio', coalesce(p_ente, 'dextera'),
    'vetrina_nascosta', coalesce((select c.vetrina_nascosta from public.dextera_negozio_conf c
                                   where c.ambito = case when p_ente is null then 'dextera' else 'e:' || p_ente end), false)
      or exists (select 1 from public.dextera_classe_studenti s
                   join public.dextera_classi k on k.id = s.classe_id and not k.archiviata
                   join public.dextera_negozio_conf c on c.ambito = 'c:' || k.id::text and c.vetrina_nascosta
                  where s.user_id = (select auth.uid())),
    'sezioni_nascoste', coalesce((select to_jsonb(c.sezioni_nascoste) from public.dextera_negozio_conf c
                                   where c.ambito = case when p_ente is null then 'dextera' else 'e:' || p_ente end), '[]'::jsonb))
$$;
revoke all on function interno.dextera_negozio_conf(text) from public, anon, authenticated, service_role;
grant execute on function interno.dextera_negozio_conf(text) to anon, authenticated;
create or replace function public.dextera_negozio_conf(p_ente text default null) returns jsonb
language sql stable security invoker set search_path = '' as 'select interno.dextera_negozio_conf($1)';
revoke all on function public.dextera_negozio_conf(text) from public, anon, authenticated, service_role;
grant execute on function public.dextera_negozio_conf(text) to anon, authenticated;

-- ---------- permesso su un ambito ----------
-- dextera: amministratori; e:<ente>: amministratori, segreteria, staff dell'ente con il permesso dell'offerta;
-- c:<classe>: chi gestisce le classi (amministratori e segreteria; per le classi di un ente lo staff con il permesso delle classi)
create or replace function private.negozio_puo(p_ambito text) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); en text;
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  if p_ambito = 'dextera' then
    if private.e_admin(u) then return u; end if;
  elsif p_ambito ~ '^e:' then
    return private.ente_puo(substr(p_ambito, 3), 'offerta');
  elsif p_ambito ~ '^c:[0-9a-f-]{36}$' then
    select k.ente into en from public.dextera_classi k where k.id = substr(p_ambito, 3)::uuid;
    if not found then raise exception 'classe non trovata' using errcode = 'P0001', hint = 'dextera_classe'; end if;
    if private.e_admin(u) or private.e_segreteria(u) then return u; end if;
    if en is not null then return private.ente_puo(en, 'classi'); end if;
  end if;
  raise exception 'non hai il permesso' using errcode = '42501', hint = 'dextera_admin';
end $$;
revoke all on function private.negozio_puo(text) from public, anon, authenticated;

-- ---------- gestionale ----------
create or replace function interno.dextera_admin_negozio_conf(p_ambito text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := private.negozio_puo(p_ambito); c public.dextera_negozio_conf;
begin
  select * into c from public.dextera_negozio_conf where ambito = p_ambito;
  return jsonb_build_object('ambito', p_ambito, 'vetrina_nascosta', coalesce(c.vetrina_nascosta, false),
    'sezioni_nascoste', to_jsonb(coalesce(c.sezioni_nascoste, '{}'::text[])), 'aggiornato_il', c.aggiornato_il);
end $$;

-- p: {vetrina_nascosta?, sezioni_nascoste?}: una chiave assente resta com'è
create or replace function interno.dextera_admin_negozio_conf_salva(p_ambito text, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.negozio_puo(p_ambito); vn boolean; sz text[];
begin
  if jsonb_typeof(coalesce(p, '{}'::jsonb)) <> 'object' then raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_negozio'; end if;
  if p ? 'vetrina_nascosta' and jsonb_typeof(p -> 'vetrina_nascosta') <> 'boolean' then
    raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_negozio'; end if;
  if p ? 'sezioni_nascoste' then
    if jsonb_typeof(p -> 'sezioni_nascoste') <> 'array' then raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_negozio'; end if;
    select coalesce(array_agg(distinct x), '{}') into sz from jsonb_array_elements_text(p -> 'sezioni_nascoste') x;
    if not sz <@ array['corsi', 'pacchetti', 'materiali', 'altro']::text[] then
      raise exception 'sezione sconosciuta' using errcode = 'P0001', hint = 'dextera_negozio'; end if;
  end if;
  vn := (p ->> 'vetrina_nascosta')::boolean;
  insert into public.dextera_negozio_conf as c (ambito, vetrina_nascosta, sezioni_nascoste, aggiornato_da)
    values (p_ambito, coalesce(vn, false), coalesce(sz, '{}'), u)
  on conflict (ambito) do update set
    vetrina_nascosta = coalesce(vn, c.vetrina_nascosta), sezioni_nascoste = coalesce(sz, c.sezioni_nascoste),
    aggiornato_il = now(), aggiornato_da = u
  where c.ambito = p_ambito;
  perform private.registra('negozio', u, null, jsonb_build_object('ambito', p_ambito, 'cosa', p));
  return interno.dextera_admin_negozio_conf(p_ambito);
end $$;

revoke all on function interno.dextera_admin_negozio_conf(text) from public, anon, authenticated, service_role;
revoke all on function interno.dextera_admin_negozio_conf_salva(text, jsonb) from public, anon, authenticated, service_role;
grant execute on function interno.dextera_admin_negozio_conf(text) to authenticated;
grant execute on function interno.dextera_admin_negozio_conf_salva(text, jsonb) to authenticated;
create or replace function public.dextera_admin_negozio_conf(p_ambito text) returns jsonb
language sql stable security invoker set search_path = '' as 'select interno.dextera_admin_negozio_conf($1)';
create or replace function public.dextera_admin_negozio_conf_salva(p_ambito text, p jsonb) returns jsonb
language sql security invoker set search_path = '' as 'select interno.dextera_admin_negozio_conf_salva($1, $2)';
revoke all on function public.dextera_admin_negozio_conf(text) from public, anon, authenticated, service_role;
revoke all on function public.dextera_admin_negozio_conf_salva(text, jsonb) from public, anon, authenticated, service_role;
grant execute on function public.dextera_admin_negozio_conf(text) to authenticated;
grant execute on function public.dextera_admin_negozio_conf_salva(text, jsonb) to authenticated;

commit;
