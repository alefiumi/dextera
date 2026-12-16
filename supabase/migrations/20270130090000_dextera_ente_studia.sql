-- Dextera v0.212.0: Studia (testi e video) per le galassie dell'ente, scritti dallo staff dell'ente (rilascio 3 delle scelte dell'autore del
-- 16/12/2026: lo staff dell'ente con il permesso dei contenuti gestisce tutto ciò che è suo, mai quello di Dextera o di altri enti).
-- Un contenuto di Studia sta su un nodo della mappa (materia, unità, argomento, attività), che è in comune a tutte le galassie che lo usano.
-- Per questo il contenuto dell'ente ha anche la galassia (study_items.ente e .percorso, una galassia dell'ente) e l'app lo mostra solo dentro
-- quella galassia (js/studia.js dalla v0.212.0; le app di prima lo mostrerebbero sul nodo in ogni galassia, solo a chi lo riceve).
-- Chi lo riceve (dextera_studia): chi può vedere la galassia (membri, staff dell'ente, classi e iscrizioni: private.vede_percorso), tutti se
-- l'ente la offre aperta a tutti, lo staff di Dextera. Vale anche con la scheda Studia di Dextera spenta: i contenuti dell'ente sono dell'ente.
-- Niente pagamento né prodotti (sono di Dextera); acceso, un contenuto prende il segno «visto» di chi lo salva nello staff dell'ente.
-- Da applicare dopo aver pubblicato l'app 0.212.0 e dopo 20270129090000_dextera_ente_galassie.sql. Si può rieseguire.

begin;

alter table public.study_items add column if not exists ente text references public.dextera_enti (id) on delete cascade;
alter table public.study_items add column if not exists percorso text;
do $$ begin
  alter table public.study_items add constraint study_items_ente check ((ente is null) = (percorso is null)
    and (percorso is null or percorso ~ '^[a-z0-9-]{1,40}$'));
exception when duplicate_object then null; end $$;
create index if not exists study_items_ente on public.study_items (ente);

create or replace function private.item_json(i public.study_items, p_tutto boolean) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', i.id, 'nodo', i.nodo, 'corso', i.corso, 'tipo', i.tipo, 'titolo', i.titolo, 'anteprima', i.anteprima,
    'minuti', i.minuti, 'breve', i.breve, 'domande', to_jsonb(i.domande), 'ordine', i.ordine, 'attivo', i.attivo,
    'pagamento', i.pagamento, 'verificato', i.visto_il is not null, 'visto_il', i.visto_il, 'aggiornato_il', i.aggiornato_il,
    'sbloccato', p_tutto, 'testo', case when p_tutto then i.testo end, 'video', case when p_tutto then i.video end)
    || case when i.ente is not null then jsonb_build_object('ente', i.ente, 'percorso', i.percorso) else '{}'::jsonb end
$$;

-- la galassia è offerta aperta a tutti da un ente valido che la ha o ne è il proprietario (non nascosta, non riservata nell'ente o nel catalogo)
create or replace function private.percorso_aperto(p text, p_ente text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.dextera_enti e
    where (e.id = p_ente or exists (select 1 from public.dextera_ente_percorsi x where x.ente_id = e.id and x.percorso = p))
      and private.ente_valido(e)
      and not coalesce((e.offerta -> p ->> 'nascosto')::boolean, false)
      and not coalesce((e.offerta -> p ->> 'riservato')::boolean,
                       (select (c ->> 'riservato')::boolean from (
                          select coalesce((select n.dati from public.nodes n where n.ambito = 'catalogo' and n.id = p),
                                          (select r -> 'dati' from jsonb_array_elements(private.ultima_righe()) r
                                           where r ->> 'ambito' = 'catalogo' and r ->> 'id' = p limit 1)) c) z), false))
$$;

-- chi chiama è nello staff dell'ente (qualunque ruolo)?
create or replace function private.staff_di_ente(u uuid, p_ente text) returns boolean
language sql stable security definer set search_path = '' as $$
  select u is not null and exists (select 1 from public.dextera_ente_staff where ente_id = p_ente and user_id = u)
$$;

-- chi riceve un contenuto acceso dell'ente: i membri dell'ente proprietario (valido), chi vede la galassia per altre vie, tutti se è aperta
create or replace function private.studia_ente_vede(u uuid, p_ente text, p text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.percorso_aperto(p, p_ente) or private.vede_percorso(u, p)
    or (u is not null and exists (select 1 from public.dextera_ente_membri m join public.dextera_enti e on e.id = m.ente_id
                                  where m.user_id = u and e.id = p_ente and private.ente_valido(e)))
$$;

-- ---------- app ----------
create or replace function interno.dextera_studia() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); st boolean := private.e_staff(u); acc boolean;
begin
  select acceso into acc from public.dextera_studia_conf where id = 1;
  acc := coalesce(acc, false);
  return jsonb_build_object('acceso', acc, 'staff', st, 'items', coalesce((
    select jsonb_agg(private.item_json(i, i.ente is not null or private.sbloccato(u, i)) order by i.corso, i.nodo, i.ordine, i.id)
    from public.study_items i
    where (i.ente is null and (acc or st) and (i.attivo or st))
       or (i.ente is not null and (st or private.staff_di_ente(u, i.ente)
           or (i.attivo and private.studia_ente_vede(u, i.ente, i.percorso))))), '[]'::jsonb));
end $$;

-- ---------- gestionale dell'ente ----------
create or replace function interno.dextera_ente_studia(p_ente text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare a uuid := private.ente_contenuti(p_ente);
begin
  return jsonb_build_object('ente', p_ente, 'galassie', to_jsonb(private.galassie_di(p_ente)),
    'items', coalesce((select jsonb_agg(private.item_json(i, true) || jsonb_build_object('visto_nome', i.visto_nome)
                       order by i.percorso, i.corso, i.nodo, i.ordine, i.id) from public.study_items i where i.ente = p_ente), '[]'::jsonb));
end $$;

-- crea (senza id) o aggiorna un contenuto dell'ente; p: {id, percorso, nodo, corso, tipo, titolo, anteprima, testo, video, minuti, breve,
-- domande, ordine, attivo}. Un contenuto acceso prende il segno «visto» di chi lo salva (lo staff dell'ente non ha «Segna come visto»);
-- cambiando testo o video il segno si toglie.
create or replace function interno.dextera_ente_studia_salva(p_ente text, p jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.ente_contenuti(p_ente); r public.study_items; d text[]; x text; v text; nid bigint; vecchio public.study_items; cambia boolean;
begin
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'contenuto non valido' using errcode = 'P0001', hint = 'dextera_studia'; end if;
  if not coalesce(p ->> 'percorso', '') = any (private.galassie_di(p_ente)) then
    raise exception 'galassia non dell''ente' using errcode = '42501', hint = 'dextera_ente_galassia';
  end if;
  if p ? 'domande' and jsonb_typeof(p -> 'domande') <> 'array' then raise exception 'domande' using errcode = 'P0001', hint = 'dextera_domande'; end if;
  d := coalesce((select array_agg(e) from jsonb_array_elements_text(coalesce(p -> 'domande', '[]'::jsonb)) e), '{}');
  if cardinality(d) > 3 then raise exception 'domande' using errcode = 'P0001', hint = 'dextera_domande'; end if;
  foreach x in array d loop
    if x !~ '^[A-Za-z0-9_.-]{1,80}\|[A-Za-z0-9_.:-]{1,120}$' then raise exception 'domanda' using errcode = 'P0001', hint = 'dextera_domande'; end if;
  end loop;
  v := nullif(p ->> 'video', '');
  if v is not null and v !~ '^[A-Za-z0-9_-]{11}$' then raise exception 'video' using errcode = 'P0001', hint = 'dextera_video'; end if;
  nid := nullif(p ->> 'id', '')::bigint;
  if nid is not null then
    select * into vecchio from public.study_items where id = nid for update;
    if vecchio.id is null then raise exception 'contenuto inesistente' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
    if vecchio.ente is distinct from p_ente then
      raise exception 'contenuto non dell''ente' using errcode = '42501', hint = 'dextera_ente_galassia';
    end if;
  end if;
  begin
    r.nodo := p ->> 'nodo'; r.corso := p ->> 'corso'; r.tipo := p ->> 'tipo'; r.titolo := btrim(coalesce(p ->> 'titolo', ''));
    r.anteprima := btrim(coalesce(p ->> 'anteprima', '')); r.testo := coalesce(p ->> 'testo', '');
    r.video := case when r.tipo = 'video' then v end; if r.tipo = 'video' then r.testo := ''; end if;
    r.minuti := nullif(p ->> 'minuti', '')::numeric; r.breve := coalesce((p ->> 'breve')::boolean, false); r.domande := d;
    r.ordine := coalesce(nullif(p ->> 'ordine', '')::int, 0); r.attivo := coalesce((p ->> 'attivo')::boolean, false);
  exception when invalid_text_representation or numeric_value_out_of_range or datatype_mismatch then
    raise exception 'contenuto non valido' using errcode = 'P0001', hint = 'dextera_studia';
  end;
  cambia := vecchio.id is null or r.tipo is distinct from vecchio.tipo or r.testo is distinct from vecchio.testo or r.video is distinct from vecchio.video;
  if not cambia then r.visto_da := vecchio.visto_da; r.visto_nome := vecchio.visto_nome; r.visto_il := vecchio.visto_il; end if;
  if r.attivo and r.visto_il is null then
    r.visto_da := a; r.visto_nome := private.nome_staff(a); r.visto_il := now();
  end if;
  begin
    if vecchio.id is null then
      insert into public.study_items (nodo, corso, tipo, titolo, anteprima, testo, video, minuti, breve, domande, ordine, attivo, pagamento, prodotto,
                                      visto_da, visto_nome, visto_il, aggiornato_da, ente, percorso)
      values (r.nodo, r.corso, r.tipo, r.titolo, r.anteprima, r.testo, r.video, r.minuti, r.breve, r.domande, r.ordine, r.attivo, false, null,
              r.visto_da, r.visto_nome, r.visto_il, a, p_ente, p ->> 'percorso')
      returning id into nid;
    else
      update public.study_items set nodo = r.nodo, corso = r.corso, tipo = r.tipo, titolo = r.titolo, anteprima = r.anteprima, testo = r.testo,
        video = r.video, minuti = r.minuti, breve = r.breve, domande = r.domande, ordine = r.ordine, attivo = r.attivo, pagamento = false,
        prodotto = null, visto_da = r.visto_da, visto_nome = r.visto_nome, visto_il = r.visto_il, aggiornato_da = a, aggiornato_il = now(),
        percorso = p ->> 'percorso'
      where id = nid;
    end if;
  exception when check_violation or not_null_violation then
    raise exception 'contenuto non valido' using errcode = 'P0001', hint = 'dextera_studia';
  end;
  return nid;
end $$;

create or replace function interno.dextera_ente_studia_togli(p_ente text, p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare a uuid := private.ente_contenuti(p_ente);
begin
  if not exists (select 1 from public.study_items where id = p_id and ente = p_ente) then
    raise exception 'contenuto non dell''ente' using errcode = '42501', hint = 'dextera_ente_galassia';
  end if;
  delete from public.study_items where id = p_id and ente = p_ente;
end $$;

-- ---------- permessi e ponti ----------
revoke all on function private.percorso_aperto(text, text), private.staff_di_ente(uuid, text), private.studia_ente_vede(uuid, text, text)
  from public, anon, authenticated;
revoke all on function interno.dextera_ente_studia(text), interno.dextera_ente_studia_salva(text, jsonb), interno.dextera_ente_studia_togli(text, bigint)
  from public, anon, authenticated, service_role;
grant execute on function interno.dextera_ente_studia(text), interno.dextera_ente_studia_salva(text, jsonb), interno.dextera_ente_studia_togli(text, bigint)
  to authenticated;
create or replace function public.dextera_ente_studia(p_ente text) returns jsonb
  language sql stable security invoker set search_path = '' as 'select interno.dextera_ente_studia($1)';
create or replace function public.dextera_ente_studia_salva(p_ente text, p jsonb) returns bigint
  language sql security invoker set search_path = '' as 'select interno.dextera_ente_studia_salva($1, $2)';
create or replace function public.dextera_ente_studia_togli(p_ente text, p_id bigint) returns void
  language sql security invoker set search_path = '' as 'select interno.dextera_ente_studia_togli($1, $2)';
revoke all on function public.dextera_ente_studia(text), public.dextera_ente_studia_salva(text, jsonb), public.dextera_ente_studia_togli(text, bigint)
  from public, anon;
grant execute on function public.dextera_ente_studia(text), public.dextera_ente_studia_salva(text, jsonb), public.dextera_ente_studia_togli(text, bigint)
  to authenticated;

commit;
notify pgrst, 'reload schema';
