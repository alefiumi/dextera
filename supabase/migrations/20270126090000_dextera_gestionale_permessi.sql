-- Dextera v0.208.0: «Ruoli e permessi» nel gestionale (scelta dell'autore del 16/12/2026: «si potranno modificare queste cose»).
-- Il super amministratore sceglie quali voci del menu vede ogni ruolo. Si possono solo togliere voci a quelle del ruolo: i permessi veri
-- restano quelli di sempre sul server (private.solo_admin, private.ente_puo…). Il super vede sempre tutto, così nessuno resta chiuso fuori.
-- Ruoli: amministratore e segreteria di Dextera; referente, amministrazione, LDM e collaboratore dell'ente. La panoramica dell'ente ('gen')
-- e il cruscotto ('dash') non si tolgono. Senza riga valgono le scelte della v0.207.0: all'amministratore mancano Struttura, Universo, Pacchetti.
-- Da applicare dall'autore dallo SQL Editor dopo aver pubblicato l'app 0.208.0. Si può rieseguire.

begin;

create table if not exists public.dextera_gestionale_conf (
  id             boolean primary key default true check (id),
  nascoste       jsonb not null default '{}'::jsonb check (jsonb_typeof(nascoste) = 'object'),
  aggiornato_da  uuid references auth.users (id) on delete set null,
  aggiornato_il  timestamptz not null default now()
);
create index if not exists dextera_gestionale_conf_da on public.dextera_gestionale_conf (aggiornato_da);
insert into public.dextera_gestionale_conf (id, nascoste) values (true, '{"admin": ["str", "uni", "pk"]}') on conflict do nothing;
alter table public.dextera_gestionale_conf enable row level security;
revoke all on public.dextera_gestionale_conf from public, anon, authenticated;
drop policy if exists nessun_accesso_diretto on public.dextera_gestionale_conf;
create policy nessun_accesso_diretto on public.dextera_gestionale_conf for all to authenticated using (false) with check (false);

-- voci che ogni ruolo può avere (le altre non si possono né togliere né dare)
create or replace function private.gestionale_voci() returns jsonb
language sql immutable set search_path = '' as $$
  select '{"admin": ["uni", "enti", "isc", "pk", "str", "studia", "rev", "segn", "reg", "utenti", "nacc", "classi", "doc", "att", "cas", "stag", "msg", "log", "arc"],
           "segreteria": ["enti", "isc", "utenti", "nacc", "classi", "doc", "att", "msg", "log"],
           "referente": ["pers", "stud", "cls", "cas", "badge", "priv", "arc", "vista", "soldi"],
           "amministrazione": ["pers", "stud", "priv", "soldi"],
           "ldm": ["cls", "cas", "badge", "arc", "vista"],
           "collaboratore": ["stud"]}'::jsonb
$$;
revoke all on function private.gestionale_voci() from public, anon, authenticated;

-- letta da chiunque entri nel gestionale (contiene solo nomi di voci)
create or replace function interno.dextera_gestionale_conf() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('nascoste', coalesce((select nascoste from public.dextera_gestionale_conf where id), '{"admin": ["str", "uni", "pk"]}'::jsonb),
                            'voci', private.gestionale_voci())
$$;
create or replace function interno.dextera_admin_gestionale_conf_salva(p_nascoste jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.solo_superadmin(); v jsonb := private.gestionale_voci(); r text; n jsonb := '{}'::jsonb; l jsonb;
begin
  if p_nascoste is null or jsonb_typeof(p_nascoste) <> 'object' then
    raise exception 'formato non valido' using errcode = 'P0001', hint = 'dextera_permessi_formato';
  end if;
  for r in select jsonb_object_keys(p_nascoste) loop
    if not v ? r then raise exception 'ruolo sconosciuto: %', r using errcode = 'P0001', hint = 'dextera_permessi_ruolo'; end if;
    if jsonb_typeof(p_nascoste -> r) <> 'array' then raise exception 'formato non valido' using errcode = 'P0001', hint = 'dextera_permessi_formato'; end if;
    -- tiene solo le voci del ruolo, senza doppioni e in ordine
    select coalesce(jsonb_agg(x order by x), '[]'::jsonb) into l
      from (select distinct x from jsonb_array_elements_text(p_nascoste -> r) x where v -> r ? x) t;
    if jsonb_array_length(l) > 0 then n := n || jsonb_build_object(r, l); end if;
  end loop;
  insert into public.dextera_gestionale_conf (id, nascoste, aggiornato_da, aggiornato_il) values (true, n, a, now())
    on conflict (id) do update set nascoste = excluded.nascoste, aggiornato_da = a, aggiornato_il = now();
  perform private.registra('gestionale_permessi', a, null, jsonb_build_object('nascoste', n));
  return interno.dextera_gestionale_conf();
end $$;

revoke all on function interno.dextera_gestionale_conf(), interno.dextera_admin_gestionale_conf_salva(jsonb) from public, anon, authenticated, service_role;
grant execute on function interno.dextera_gestionale_conf(), interno.dextera_admin_gestionale_conf_salva(jsonb) to authenticated;
create or replace function public.dextera_gestionale_conf() returns jsonb language sql stable security invoker set search_path = '' as 'select interno.dextera_gestionale_conf()';
create or replace function public.dextera_admin_gestionale_conf_salva(p_nascoste jsonb) returns jsonb language sql security invoker set search_path = '' as 'select interno.dextera_admin_gestionale_conf_salva($1)';
revoke all on function public.dextera_gestionale_conf(), public.dextera_admin_gestionale_conf_salva(jsonb) from public, anon;
grant execute on function public.dextera_gestionale_conf(), public.dextera_admin_gestionale_conf_salva(jsonb) to authenticated;

commit;
notify pgrst, 'reload schema';
