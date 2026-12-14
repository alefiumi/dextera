-- Dextera: pacchetti a pagamento (Dextera v0.162.0). Spiegazione in docs/pacchetti.md, «Pacchetti a pagamento».
-- Da applicare dall'autore dallo SQL Editor DOPO aver pubblicato l'app 0.162.0, dopo i file dei pacchetti (20261221…20261225) e dopo
-- 20261204090000_dextera_studia.sql (prodotti e accessi). Si può rieseguire.
--
--   dextera_pacchetti_prodotto   pacchetto (id, tutte le versioni) → prodotto di Studia. Senza riga il pacchetto è gratuito. Un prodotto
--                                in uso da un pacchetto non si cancella (prima si rende gratuito il pacchetto o si sceglie un altro prodotto).
--   private.pk_sbloccato(u, id)  gratuito, docente revisore o amministratore, oppure un accesso valido oggi (ora italiana) al prodotto del
--                                pacchetto o a un prodotto dello stesso corso: la stessa regola dei contenuti di Studia.
--   dextera_pacchetti()          per i pacchetti a pagamento non sbloccati dà solo titolo, descrizione, tipo, ambito, dove e il nome del
--                                prodotto (chiuso: true), senza manifesto: niente attività né elenco dei file.
--   bucket dextera-pacchetti-privati (Storage, privato): file dei pacchetti a pagamento, «<id>/<versione>/<file>» come nell'archivio
--                                pubblico; li legge solo chi ha il pacchetto sbloccato (versione pubblicata), li scrive solo un amministratore.
--                                Il gestionale sposta i file tra i due archivi quando cambia il prodotto.
-- Gestionale: dextera_admin_pacchetto_prodotto(id, prodotto o null); dextera_admin_pacchetti() dice il prodotto di ogni riga.
begin;

create table if not exists public.dextera_pacchetti_prodotto (
  id         text primary key check (id ~ '^[a-z0-9][a-z0-9-]{1,29}$'),
  prodotto   text not null references public.products (id) on delete restrict,
  deciso_da  uuid references auth.users (id) on delete set null,
  deciso_il  timestamptz not null default now()
);
create index if not exists dextera_pacchetti_prodotto_prodotto on public.dextera_pacchetti_prodotto (prodotto);
create index if not exists dextera_pacchetti_prodotto_deciso_da on public.dextera_pacchetti_prodotto (deciso_da);
alter table public.dextera_pacchetti_prodotto enable row level security;
revoke all on public.dextera_pacchetti_prodotto from public, anon, authenticated;
drop policy if exists nessun_accesso_diretto on public.dextera_pacchetti_prodotto;
create policy nessun_accesso_diretto on public.dextera_pacchetti_prodotto for all to anon, authenticated using (false) with check (false);

-- il pacchetto si può usare: gratuito, staff, o un accesso valido oggi al suo prodotto o a un prodotto dello stesso corso
create or replace function private.pk_sbloccato(p_user uuid, p_id text) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.dextera_pacchetti_prodotto x where x.id = p_id)
    or private.e_staff(p_user)
    or (p_user is not null and exists (
      select 1 from public.dextera_pacchetti_prodotto x
        join public.products pp on pp.id = x.prodotto
        join public.entitlements e on e.user_id = p_user
        join public.products pr on pr.id = e.prodotto
      where x.id = p_id and e.dal <= private.oggi_it() and (e.al is null or e.al >= private.oggi_it())
        and (e.prodotto = x.prodotto or (pp.corso is not null and pr.corso = pp.corso))))
$$;

create or replace function private.pk_json(r public.dextera_pacchetti) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', r.id, 'versione', r.versione, 'stato', r.stato, 'nota', r.nota, 'titolo', r.manifesto ->> 'titolo',
    'tipo', r.manifesto ->> 'tipo', 'manifesto', r.manifesto, 'caricato_il', r.caricato_il, 'pubblicato_il', r.pubblicato_il,
    'caricato', private.chi(r.caricato_da), 'pubblicato', private.chi(r.pubblicato_da),
    'prodotto', (select x.prodotto from public.dextera_pacchetti_prodotto x where x.id = r.id))
$$;
revoke all on function private.pk_sbloccato(uuid, text), private.pk_json(public.dextera_pacchetti) from public, anon;

-- ---------- per l'app: i pubblicati; quelli a pagamento non sbloccati senza manifesto ----------
create or replace function interno.dextera_pacchetti() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(
    case when private.pk_sbloccato((select auth.uid()), p.id) then
      jsonb_build_object('id', p.id, 'versione', p.versione, 'manifesto', p.manifesto)
        || coalesce((select jsonb_build_object('prodotto', jsonb_build_object('id', pr.id, 'nome', pr.nome))
             from public.dextera_pacchetti_prodotto x join public.products pr on pr.id = x.prodotto where x.id = p.id), '{}'::jsonb)
    else
      jsonb_build_object('id', p.id, 'versione', p.versione, 'chiuso', true,
        'info', jsonb_strip_nulls(jsonb_build_object('titolo', p.manifesto -> 'titolo', 'descrizione', p.manifesto -> 'descrizione',
          'tipo', p.manifesto -> 'tipo', 'ambito', p.manifesto -> 'ambito', 'dove', p.manifesto -> 'dove')),
        'prodotto', (select jsonb_build_object('id', pr.id, 'nome', pr.nome)
             from public.dextera_pacchetti_prodotto x join public.products pr on pr.id = x.prodotto where x.id = p.id))
    end order by p.id), '[]'::jsonb)
  from public.dextera_pacchetti p where p.stato = 'pubblicato'
$$;

-- ---------- gestionale: prodotto del pacchetto (null = gratuito) ----------
create or replace function interno.dextera_admin_pacchetto_prodotto(p_id text, p_prodotto text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_admin(); prima text;
begin
  if not exists (select 1 from public.dextera_pacchetti where id = p_id) then
    raise exception 'pacchetto non trovato' using errcode = 'P0001', hint = 'dextera_pk_manca';
  end if;
  select prodotto into prima from public.dextera_pacchetti_prodotto where id = p_id;
  if nullif(btrim(p_prodotto), '') is null then
    delete from public.dextera_pacchetti_prodotto where id = p_id;
  else
    if not exists (select 1 from public.products where id = p_prodotto) then
      raise exception 'prodotto inesistente' using errcode = 'P0001', hint = 'dextera_pk_prodotto';
    end if;
    insert into public.dextera_pacchetti_prodotto (id, prodotto, deciso_da) values (p_id, p_prodotto, u)
      on conflict (id) do update set prodotto = excluded.prodotto, deciso_da = u, deciso_il = now();
  end if;
  perform private.registra('pacchetti', u, null, jsonb_build_object('cosa', 'prodotto', 'nome', p_id,
    'nota', coalesce(prima, 'gratuito') || ' → ' || coalesce(nullif(btrim(p_prodotto), ''), 'gratuito')));
  return jsonb_build_object('id', p_id, 'prodotto', nullif(btrim(p_prodotto), ''));
end $$;

-- il pacchetto intero si elimina anche dal prodotto (i file li toglie il gestionale da tutti e due gli archivi)
create or replace function interno.dextera_admin_pacchetto_cancella(p_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_admin(); f jsonb; n int;
begin
  select coalesce(jsonb_agg(p.id || '/' || p.versione || '/' || k), '[]'::jsonb) into f
    from public.dextera_pacchetti p, jsonb_object_keys(coalesce(p.manifesto -> 'file', '{}'::jsonb)) k where p.id = p_id;
  delete from public.dextera_pacchetti where id = p_id;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'pacchetto non trovato' using errcode = 'P0001', hint = 'dextera_pk_manca'; end if;
  delete from public.dextera_pacchetti_prodotto where id = p_id;
  perform private.registra('pacchetti', u, null, jsonb_build_object('cosa', 'pacchetto eliminato', 'nome', p_id, 'nota', n || ' versioni'));
  return f;
end $$;

-- per la regola sull'archivio privato: «<id>/<versione>/…» è la versione pubblicata di un pacchetto sbloccato per chi chiama
create or replace function interno.pk_file_ok(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.dextera_pacchetti p
    where p.id = split_part(p_name, '/', 1) and p.versione = split_part(p_name, '/', 2) and p.stato = 'pubblicato'
      and private.pk_sbloccato((select auth.uid()), p.id))
$$;

revoke all on function interno.dextera_admin_pacchetto_prodotto(text, text), interno.pk_file_ok(text)
  from public, anon, authenticated, service_role;
grant execute on function interno.dextera_admin_pacchetto_prodotto(text, text) to authenticated;
grant execute on function interno.pk_file_ok(text) to anon, authenticated;

create or replace function public.dextera_admin_pacchetto_prodotto(p_id text, p_prodotto text) returns jsonb
language sql security invoker set search_path = '' as 'select interno.dextera_admin_pacchetto_prodotto($1, $2)';
comment on function public.dextera_admin_pacchetto_prodotto(text, text) is 'Funzione ponte: chiama interno.dextera_admin_pacchetto_prodotto (security definer, non esposta dall''API).';
revoke all on function public.dextera_admin_pacchetto_prodotto(text, text) from public, anon, authenticated, service_role;
grant execute on function public.dextera_admin_pacchetto_prodotto(text, text) to authenticated;

commit;

-- ---------- Storage: archivio privato dei pacchetti a pagamento ----------
do $$
begin
  if to_regclass('storage.buckets') is null then
    raise notice 'Storage non trovato: i pacchetti a pagamento funzionano, ma senza file.';
    return;
  end if;
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('dextera-pacchetti-privati', 'dextera-pacchetti-privati', false, 3145728,
      array['image/webp', 'image/png', 'image/jpeg', 'model/gltf-binary'])
    on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
  begin
    execute 'drop policy if exists dextera_pacchetti_privati_admin on storage.objects';
    execute $p$create policy dextera_pacchetti_privati_admin on storage.objects for all to authenticated
      using (bucket_id = 'dextera-pacchetti-privati' and (select interno.pk_admin()))
      with check (bucket_id = 'dextera-pacchetti-privati' and (select interno.pk_admin()))$p$;
    execute 'drop policy if exists dextera_pacchetti_privati_leggi on storage.objects';
    execute $p$create policy dextera_pacchetti_privati_leggi on storage.objects for select to anon, authenticated
      using (bucket_id = 'dextera-pacchetti-privati' and interno.pk_file_ok(name))$p$;
  exception when insufficient_privilege then
    raise notice 'Regole sullo Storage non create (permessi): aggiungile dal pannello (Storage → Policies → dextera-pacchetti-privati): per authenticated tutte le operazioni con (select interno.pk_admin()); per anon e authenticated SELECT con interno.pk_file_ok(name)';
  end;
end $$;

notify pgrst, 'reload schema';
