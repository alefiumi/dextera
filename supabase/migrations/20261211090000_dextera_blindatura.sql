-- Blindatura (02/12/2026, chiesta dall'autore): chiude gli avvisi del Security Advisor di Supabase e il contatore anonimo gonfiabile.
--
-- 1. Contatore dei dispositivi (dextera_conta, chiamabile senza account): al massimo 1000 dispositivi nuovi al giorno. Prima chiunque con
--    curl poteva aggiungere righe senza limite (numeri del cruscotto falsati e database che si riempie). Oltre il tetto la chiamata non fa
--    nulla: il conteggio di quel giorno resta fermo, le app funzionano come prima.
-- 2. Funzioni security definer fuori dallo schema esposto (avvisi 0028 e 0029): ogni funzione security definer di public si sposta nello
--    schema `interno` (non esposto dall'API: non si chiama con /rest/v1/rpc) e al suo posto in public resta una funzione con lo stesso nome,
--    gli stessi argomenti (nomi e valori predefiniti) e gli stessi permessi, security invoker, che chiama quella di `interno`.
--    App, gestionale, BodyMania e le altre funzioni SQL continuano a chiamare public.<nome> senza cambiare nulla.
--    I controlli di chi chiama restano dentro le funzioni spostate (auth.uid(), private.solo_admin(), regole per riga).
-- 3. Tabelle con RLS e senza regole (avviso 0008): una regola esplicita che nega tutto («nessun_accesso_diretto»). Il comportamento non
--    cambia (già oggi senza regole nessuno le leggeva): si leggono e si scrivono solo dalle funzioni.
--
-- Il file si può rieseguire. **Va rieseguito dopo ogni file SQL che crea o ricrea una funzione security definer in public** (per esempio
-- se si riapplica un file vecchio): la sposta e rimette la funzione ponte. Le funzioni nuove si possono anche scrivere direttamente in
-- `interno` con la funzione ponte in public.
-- Non si sistema da SQL: la protezione dalle password trapelate (solo piani a pagamento di Supabase).

begin;

-- ---------- 1. contatore dei dispositivi con un tetto giornaliero ----------
create index if not exists dextera_dispositivi_primo on public.dextera_dispositivi (primo);

-- se la funzione è già stata spostata (file rieseguito), si ricrea quella vera in public e il punto 2 la risposta
drop function if exists interno.dextera_conta(uuid, boolean, boolean, text, text);
drop function if exists public.dextera_conta(uuid, boolean, boolean, text, text);
create function public.dextera_conta(p_id uuid, p_installata boolean, p_account boolean, p_piattaforma text,
  p_versione text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare o date := private.oggi(); u date; pf text := coalesce(p_piattaforma, 'altro'); v text := p_versione;
begin
  if p_id is null then return; end if;
  if pf not in ('ios', 'android', 'desktop', 'altro') then pf := 'altro'; end if;
  if v is not null and v !~ '^[0-9.]{1,20}$' then v := null; end if;
  select ultimo into u from public.dextera_dispositivi where id = p_id;
  if found and u >= o then
    update public.dextera_dispositivi set installata = installata or coalesce(p_installata, false),
      account = coalesce(p_account, false), versione = coalesce(v, versione) where id = p_id;
    return;
  end if;
  -- tetto: al massimo 1000 dispositivi nuovi al giorno (oggi ce ne sono poche decine in tutto)
  if not found and (select count(*) from public.dextera_dispositivi where primo = o) >= 1000 then return; end if;
  insert into public.dextera_dispositivi (id, primo, ultimo, giorni, installata, account, piattaforma, versione)
    values (p_id, o, o, 1, coalesce(p_installata, false), coalesce(p_account, false), pf, v)
    on conflict (id) do update set ultimo = o, giorni = public.dextera_dispositivi.giorni + 1,
      installata = coalesce(p_installata, false), account = coalesce(p_account, false), piattaforma = pf,
      versione = coalesce(v, public.dextera_dispositivi.versione);
  insert into public.dextera_uso (giorno, installata, account, piattaforma, dispositivi)
    values (o, coalesce(p_installata, false), coalesce(p_account, false), pf, 1)
    on conflict (giorno, installata, account, piattaforma) do update set dispositivi = public.dextera_uso.dispositivi + 1;
  if random() < 0.02 then
    delete from public.dextera_dispositivi where ultimo < o - 400;
    delete from public.dextera_uso where giorno < o - 800;
  end if;
end $$;
revoke all on function public.dextera_conta(uuid, boolean, boolean, text, text) from public;
grant execute on function public.dextera_conta(uuid, boolean, boolean, text, text) to anon, authenticated;

-- ---------- 2. funzioni security definer nello schema non esposto ----------
create schema if not exists interno;
revoke all on schema interno from public;
grant usage on schema interno to anon, authenticated, service_role;
comment on schema interno is 'Funzioni security definer di Dextera e BodyMania, non esposte dall''API: si chiamano dalle funzioni ponte omonime in public.';

do $blind$
declare
  r record; a record; chiamata text; args text; i int; n int; modi "char"[]; tipi oid[]; ret text; vol text; corpo text;
begin
  for r in
    select p.oid, p.proname, pg_get_function_identity_arguments(p.oid) as ia, pg_get_function_arguments(p.oid) as fa,
           pg_get_function_result(p.oid) as res, p.proretset, p.provolatile, p.proacl, p.proargmodes, p.pronargs,
           p.proallargtypes, p.proargtypes, p.provariadic
    from pg_proc p join pg_namespace s on s.oid = p.pronamespace
    where s.nspname = 'public' and p.prosecdef and p.prokind = 'f' and p.prorettype <> 'trigger'::regtype
  loop
    -- una copia rimasta in interno da un giro precedente (stessa firma) lascia il posto a quella nuova
    execute format('drop function if exists interno.%I(%s)', r.proname, r.ia);
    execute format('alter function public.%I(%s) set schema interno', r.proname, r.ia);

    -- argomenti della chiamata: solo quelli in ingresso, per posizione ($1, $2…); l'ultimo variadico con «variadic»
    args := '';
    n := r.pronargs;
    for i in 1..n loop
      args := args || case when i > 1 then ', ' else '' end
        || case when i = n and r.provariadic <> 0 then 'variadic ' else '' end || '$' || i;
    end loop;
    chiamata := format('interno.%I(%s)', r.proname, args);

    vol := case r.provolatile when 'i' then 'immutable' when 's' then 'stable' else 'volatile' end;
    if r.proretset or r.res like 'TABLE(%' or r.res = 'record' then
      corpo := 'select * from ' || chiamata;
    else
      corpo := 'select ' || chiamata;
    end if;
    execute format('create function public.%I(%s) returns %s language sql %s security invoker set search_path = %L as %L',
      r.proname, r.fa, r.res, vol, '', corpo);
    execute format('comment on function public.%I(%s) is %L', r.proname, r.ia,
      'Funzione ponte: chiama interno.' || r.proname || ' (security definer, non esposta dall''API).');

    -- stessi permessi della funzione originale (che li conserva anche in interno). Su Supabase una funzione nuova in public riceve da
    -- sola EXECUTE per anon, authenticated e service_role (permessi predefiniti dello schema): si tolgono tutti e si ridanno solo quelli
    -- che aveva l'originale.
    execute format('revoke all on function public.%I(%s) from public, anon, authenticated, service_role', r.proname, r.ia);
    if r.proacl is null then
      execute format('grant execute on function public.%I(%s) to public', r.proname, r.ia);
    else
      for a in select (aclexplode(r.proacl)).* loop
        if a.privilege_type = 'EXECUTE' then
          if a.grantee = 0 then
            execute format('grant execute on function public.%I(%s) to public', r.proname, r.ia);
          else
            execute format('grant execute on function public.%I(%s) to %I', r.proname, r.ia, a.grantee::regrole::text);
          end if;
        end if;
      end loop;
    end if;
  end loop;
end
$blind$;

-- ---------- 3. regola esplicita sulle tabelle chiuse ----------
do $chiuse$
declare t record;
begin
  for t in
    select c.relname from pg_class c join pg_namespace s on s.oid = c.relnamespace
    where s.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
      and not exists (select 1 from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname)
  loop
    execute format('create policy nessun_accesso_diretto on public.%I as permissive for all to public using (false) with check (false)', t.relname);
    execute format('comment on policy nessun_accesso_diretto on public.%I is %L', t.relname,
      'Tabella chiusa: si legge e si scrive solo dalle funzioni (schema interno).');
  end loop;
end
$chiuse$;

commit;

notify pgrst, 'reload schema';
