-- Dextera v0.226.0, Corso Standard ABA fase 2 (docs/corso-standard-aba/piano-codice.md): un sistema dentro una galassia si vende a parte.
-- Il Livello 2 resta l'offerta che apre la galassia aba-test-docente; il Livello 1 (sistema aba-metodo) si compra come aggiunta.
--
-- 1. Voce del catalogo: campo «corsi_a_pagamento» (elenco dei sistemi della galassia che si comprano a parte; al massimo 20 id).
--    Riscrive private.nodo_campi (copia di 20270204090000_dextera_vetrina_testi_link.sql con il campo nuovo) e aggiunge il controllo a
--    private.nodo_valido leggendone la definizione (si ferma se non è quella attesa). Se si riapplica 20270204… va rieseguito questo.
-- 2. products.corsi text[]: i sistemi che un prodotto sblocca (products.corso resta: un corso solo, come prima). Anche i contenuti di
--    📚 Studia di quei sistemi (private.sbloccato riscritta con «corso = any(corsi)»).
-- 3. dextera_miei_corsi_sbloccati() (solo con l'account): {tutti, corsi, offerte}. tutti = staff di Dextera o dello staff di un ente
--    (vede tutto); corsi = sistemi sbloccati dagli accessi validi oggi (entitlements → products.corsi e products.corso); offerte = offerte
--    aperte il cui prodotto sblocca dei sistemi, a cui la persona non è già iscritta (per «Acquista» o «Chiedi l'iscrizione» nell'app).
-- 4. Gestionale: dextera_admin_prodotti() con «corsi»; dextera_admin_prodotto_corsi(id, corsi) (solo il super amministratore).
-- Da applicare dopo aver pubblicato l'app 0.226.0 (senza questo file l'app si comporta come la 0.225.0: nessun sistema chiuso).
-- Funzioni nuove in «interno» con il ponte in «public» (regola della blindatura). Si può rieseguire.

begin;

-- ---------- 1. catalogo: campo corsi_a_pagamento ----------
create or replace function private.nodo_campi(p_ambito text, p_tipo text) returns text[]
language sql immutable set search_path = '' as $$
  select case
    when p_ambito = 'catalogo' then array['nome', 'descrizione', 'nascosto', 'bozza', 'ordine', 'riservato', 'solo_enti', 'vetrina', 'ente',
                                       'scheda', 'link_info', 'link_iscrizione', 'modello',
                                       'link_info_testo', 'link_iscrizione_testo', 'corsi_a_pagamento']
    when p_ambito = 'domande' then array['passo', 'd', 'o', 'x', 'c', 's', 'u']
    when p_ambito = 'casi' then array['clues', 'a', 'opts', 'r', 'mid', 'bid', 'ente']
    when p_ambito <> 'mappa' then array['genitore', 'ordine', 'passi', 'caso', 'esame', 'ospite_di']
    when p_tipo = 'corso' then array['nome', 'modulo', 'quiz', 'in_arrivo', 'nota', 'fonte', 'ente', 'opzioni']
    when p_tipo = 'pianeta' then array['nome', 'genitore', 'titolo', 'domande_test']
    when p_tipo = 'satellite' then array['nome', 'genitore', 'ordine', 'programma']
    else array['nome', 'genitore', 'n', 'tipo', 'aspetto', 'domande', 'giochi', 'strutture', 'salta', 'senza_figura', 'casi',
               'non_3d', 'solo_2d', 'solo_3d']
  end
$$;

-- controllo del campo dentro private.nodo_valido, prima del controllo dei modelli (una volta sola)
do $$
declare d text; m text := '    -- un modello è una galassia di Dextera';
  c text := '    -- v0.226.0: sistemi della galassia che si comprano a parte (al massimo 20 id di corsi, tutti diversi)
    if p_dati ? ''corsi_a_pagamento'' and not (jsonb_typeof(p_dati -> ''corsi_a_pagamento'') = ''null''
        or (jsonb_typeof(p_dati -> ''corsi_a_pagamento'') = ''array'' and jsonb_array_length(p_dati -> ''corsi_a_pagamento'') <= 20
            and not exists (select 1 from jsonb_array_elements(p_dati -> ''corsi_a_pagamento'') e
                            where jsonb_typeof(e) <> ''string'' or (e #>> ''{}'') !~ ''^[a-z0-9-]{1,40}$'')
            and (select count(distinct e #>> ''{}'') from jsonb_array_elements(p_dati -> ''corsi_a_pagamento'') e) = jsonb_array_length(p_dati -> ''corsi_a_pagamento''))) then
      raise exception ''sistemi a pagamento non validi'' using errcode = ''P0001'', hint = ''dextera_corsi_pagamento'';
    end if;
';
begin
  d := pg_get_functiondef('private.nodo_valido(text, text, text, jsonb, boolean, boolean)'::regprocedure);
  if position('corsi_a_pagamento' in d) > 0 then return; end if;
  if position(m in d) = 0 then raise exception 'private.nodo_valido non è quella attesa (manca il controllo dei modelli): applica prima 20270204090000_dextera_vetrina_testi_link.sql'; end if;
  execute replace(d, m, c || m);
end $$;

-- ---------- 2. prodotti: sistemi sbloccati ----------
alter table public.products add column if not exists corsi text[] not null default '{}';
alter table public.products drop constraint if exists products_corsi_ok;
alter table public.products add constraint products_corsi_ok check (cardinality(corsi) <= 20
  and array_to_string(corsi, ',') ~ '^([a-z0-9-]{1,40}(,[a-z0-9-]{1,40})*)?$');

-- copia di 20261204090000_dextera_studia.sql con i sistemi del prodotto
create or replace function private.sbloccato(p_user uuid, p_item public.study_items) returns boolean
language sql stable security definer set search_path = '' as $$
  select not p_item.pagamento or private.e_staff(p_user) or (p_user is not null and exists (
    select 1 from public.entitlements e join public.products pr on pr.id = e.prodotto
    where e.user_id = p_user and e.dal <= private.oggi_it() and (e.al is null or e.al >= private.oggi_it())
      and (e.prodotto = p_item.prodotto or pr.corso = p_item.corso or p_item.corso = any (pr.corsi))))
$$;

-- ---------- 3. app: sistemi sbloccati e offerte che li vendono ----------
create or replace function interno.dextera_miei_corsi_sbloccati() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); t boolean;
begin
  if u is null then return jsonb_build_object('tutti', false, 'corsi', '[]'::jsonb, 'offerte', '[]'::jsonb); end if;
  t := exists (select 1 from public.staff_role where user_id = u) or exists (select 1 from public.dextera_admin where user_id = u)
    or exists (select 1 from public.dextera_ente_staff s join public.dextera_enti e on e.id = s.ente_id where s.user_id = u and not e.archiviato);
  return jsonb_build_object(
    'tutti', t,
    'corsi', coalesce((select jsonb_agg(distinct x.c order by x.c) from (
        select unnest(pr.corsi) c from public.entitlements e join public.products pr on pr.id = e.prodotto
          where e.user_id = u and e.dal <= private.oggi_it() and (e.al is null or e.al >= private.oggi_it())
        union select pr.corso from public.entitlements e join public.products pr on pr.id = e.prodotto
          where e.user_id = u and pr.corso is not null and e.dal <= private.oggi_it() and (e.al is null or e.al >= private.oggi_it())) x), '[]'::jsonb),
    'offerte', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'nome', o.nome, 'anno', o.anno, 'descrizione', o.descrizione,
        'percorso', o.percorso, 'corsi', to_jsonb(pr.corsi),
        'prezzo_cent', (z.pz ->> 'cent')::integer, 'prezzo_pieno', o.prezzo_cent, 'promo', z.pz ->> 'nome', 'promo_al', z.pz ->> 'al',
        'rate', jsonb_array_length(o.rate), 'metodi', private.offerta_prezzi_metodi(o),
        'immediato', o.immediato and 'stripe' = any (private.offerta_metodi(o)))
      order by (z.pz ->> 'cent')::integer, o.nome)
      from public.dextera_offerte o join public.products pr on pr.id = o.prodotto
        cross join lateral (select private.offerta_prezzo(o, private.oggi()) pz) z
      where cardinality(pr.corsi) > 0 and o.aperta and not o.archiviata and o.cestino_il is null
        and (o.accesso_fino is null or o.accesso_fino >= private.oggi())
        and not exists (select 1 from public.dextera_iscrizioni i where i.user_id = u and i.offerta_id = o.id
                        and i.stato in ('richiesta', 'attiva', 'sospesa'))), '[]'::jsonb));
end $$;

-- ---------- 4. gestionale: prodotti con i sistemi ----------
-- copia di 20270202090000_dextera_enti_stripe_prodotti.sql con «corsi»
create or replace function interno.dextera_admin_prodotti() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.solo_segreteria();
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'nome', p.nome, 'corso', p.corso, 'corsi', to_jsonb(p.corsi), 'ente', p.ente,
      'ente_nome', (select e.nome from public.dextera_enti e where e.id = p.ente)) order by p.ente nulls first, p.nome)
    from public.products p), '[]'::jsonb);
end $$;

create or replace function interno.dextera_admin_prodotto_corsi(p_id text, p_corsi text[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c text[];
begin
  perform private.solo_superadmin();
  select coalesce(array_agg(distinct x order by x), '{}') into c from unnest(coalesce(p_corsi, '{}')) x where btrim(x) <> '';
  if not exists (select 1 from public.products where id = p_id) then
    raise exception 'prodotto non trovato' using errcode = 'P0001', hint = 'dextera_prodotto';
  end if;
  if cardinality(c) > 20 or array_to_string(c, ',') !~ '^([a-z0-9-]{1,40}(,[a-z0-9-]{1,40})*)?$' then
    raise exception 'sistemi non validi' using errcode = 'P0001', hint = 'dextera_corsi_pagamento';
  end if;
  update public.products set corsi = c where id = p_id;
  return interno.dextera_admin_prodotti();
end $$;

do $$ declare f record; begin
  for f in select * from (values
      ('dextera_miei_corsi_sbloccati', '', 'stable', 'select interno.dextera_miei_corsi_sbloccati()', 'authenticated'),
      ('dextera_admin_prodotti', '', 'stable', 'select interno.dextera_admin_prodotti()', 'authenticated'),
      ('dextera_admin_prodotto_corsi', 'p_id text, p_corsi text[]', 'volatile', 'select interno.dextera_admin_prodotto_corsi($1, $2)', 'authenticated')
    ) v(nome, args, vol, corpo, chi) loop
    execute format('revoke all on function interno.%I from public, anon, authenticated, service_role', f.nome);
    execute format('grant execute on function interno.%I to %I', f.nome, f.chi);
    execute format('create or replace function public.%I(%s) returns jsonb language sql %s security invoker set search_path = %L as %L',
      f.nome, f.args, f.vol, '', f.corpo);
    execute format('comment on function public.%I is %L', f.nome,
      'Funzione ponte: chiama interno.' || f.nome || ' (security definer, non esposta dall''API).');
    execute format('revoke all on function public.%I from public, anon, authenticated, service_role', f.nome);
    execute format('grant execute on function public.%I to %I', f.nome, f.chi);
  end loop;
end $$;

commit;

notify pgrst, 'reload schema';
