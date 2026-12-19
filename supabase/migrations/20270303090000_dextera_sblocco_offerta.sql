-- Livello 1 senza docente, fase di codice 1 (docs/senza-docente/piano.md): tipo di sblocco dei satelliti e regola della frequenza
-- scelti per offerta e, se serve, per classe.
--   sblocco = 'data'        dopo la lezione dal vivo (calendario della classe, come oggi: è il valore di serie)
--             'avanzamento' dopo il satellite precedente (lo calcola l'app con i progressi, anche offline)
--   frequenza = true        conta la frequenza all'80% di «Leggi e guarda» (come oggi) | false: nessuna regola di frequenza
-- Classe: null = come l'offerta collegata alla classe (dextera_offerte.classe_id).
-- Nessuna tabella nuova: dextera_offerte e dextera_classi hanno già RLS senza accesso diretto; tutto passa dalle funzioni qui sotto
-- (in «interno», con la funzione ponte in «public», regola della blindatura 20261211090000).
-- Da applicare DOPO aver pubblicato l'app: senza questo file l'app non trova dextera_mie_regole_corso e fa come prima. Si può rieseguire.

begin;

alter table public.dextera_offerte add column if not exists sblocco text not null default 'data';
alter table public.dextera_offerte add column if not exists frequenza boolean not null default true;
alter table public.dextera_classi add column if not exists sblocco text;
alter table public.dextera_classi add column if not exists frequenza boolean;
alter table public.dextera_offerte drop constraint if exists off_sblocco;
alter table public.dextera_offerte add constraint off_sblocco check (sblocco in ('data', 'avanzamento'));
alter table public.dextera_classi drop constraint if exists classe_sblocco;
alter table public.dextera_classi add constraint classe_sblocco check (sblocco is null or sblocco in ('data', 'avanzamento'));

-- private.regole_corso(u): regole di sblocco e frequenza della persona u per galassia.
-- Ritorna {<galassia>: {sblocco, frequenza}}; una galassia senza fonti non c'è (l'app fa come prima).
-- Fonti: (a) classi non archiviate in cui u è STUDENTE: valore della classe, altrimenti dell'offerta non archiviata più recente della
-- classe, altrimenti quello di serie ('data', true); (b) iscrizioni attive o sospese: classe dell'offerta (se ha un valore), poi offerta;
-- galassia = galassia dell'offerta, altrimenti della sua classe. Più fonti per la stessa galassia: 'data' se almeno una dice 'data';
-- frequenza vera se almeno una la chiede. Solo lettura; la chiamano funzioni security definer.
create or replace function private.regole_corso(u uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with fonti as (
    select k.percorso as g,
           coalesce(k.sblocco, (select o.sblocco from public.dextera_offerte o where o.classe_id = k.id and not o.archiviata order by o.creata_il desc limit 1), 'data') as s,
           coalesce(k.frequenza, (select o.frequenza from public.dextera_offerte o where o.classe_id = k.id and not o.archiviata order by o.creata_il desc limit 1), true) as f
      from public.dextera_classe_studenti cs join public.dextera_classi k on k.id = cs.classe_id and not k.archiviata
     where cs.user_id = u
    union all
    select coalesce(o.percorso, k.percorso), coalesce(k.sblocco, o.sblocco), coalesce(k.frequenza, o.frequenza)
      from public.dextera_iscrizioni i join public.dextera_offerte o on o.id = i.offerta_id
      left join public.dextera_classi k on k.id = o.classe_id
     where i.user_id = u and i.stato in ('attiva', 'sospesa')
  )
  select coalesce(jsonb_object_agg(g, v), '{}'::jsonb)
    from (select g, jsonb_build_object('sblocco', case when bool_or(s = 'data') then 'data' else 'avanzamento' end, 'frequenza', bool_or(f)) as v
            from fonti where g is not null group by g) x
$$;
revoke all on function private.regole_corso(uuid) from public, anon, authenticated;

-- dextera_mie_regole_corso(): regole di chi chiama. {regole: {<galassia>: {sblocco, frequenza}}}. Solo iscritti; nessuna scrittura.
create or replace function interno.dextera_mie_regole_corso() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid());
begin
  if u is null then raise exception 'serve l''accesso' using errcode = '42501'; end if;
  return jsonb_build_object('regole', private.regole_corso(u));
end $$;

-- permesso per cambiare le regole di un'offerta o di una classe: ritorna chi chiama o solleva l'errore.
-- Offerta di Dextera: segreteria e amministratori; offerta dell'ente: permesso «pagamenti» dell'ente (come 🎓 Offerte).
-- Classe di Dextera: segreteria e amministratori; classe dell'ente: permesso «classi». Super amministratore e amministratori passano sempre.
create or replace function private.sblocco_puo(p_tipo text, p_id uuid) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare en text; ok boolean;
begin
  if p_tipo = 'offerta' then select ente, true into en, ok from public.dextera_offerte where id = p_id;
  elsif p_tipo = 'classe' then select ente, true into en, ok from public.dextera_classi where id = p_id;
  else raise exception 'tipo non valido' using errcode = 'P0001', hint = 'dextera_sblocco'; end if;
  if ok is null then raise exception 'non trovata' using errcode = 'P0001', hint = 'dextera_trovata'; end if;
  if en is null then return private.solo_segreteria(); end if;
  return private.ente_puo(en, case p_tipo when 'offerta' then 'pagamenti' else 'classi' end);
end $$;
revoke all on function private.sblocco_puo(text, uuid) from public, anon, authenticated;

-- dextera_regole_sblocco(tipo, id): {sblocco, frequenza} dell'offerta o della classe; per la classe anche «offerta» = valori dell'offerta
-- collegata (null se non c'è). Stessi permessi della modifica. Nessuna scrittura.
create or replace function interno.dextera_regole_sblocco(p_tipo text, p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.sblocco_puo(p_tipo, p_id);
  if p_tipo = 'offerta' then
    return (select jsonb_build_object('sblocco', sblocco, 'frequenza', frequenza) from public.dextera_offerte where id = p_id);
  end if;
  return (select jsonb_build_object('sblocco', k.sblocco, 'frequenza', k.frequenza,
      'offerta', (select jsonb_build_object('nome', o.nome, 'sblocco', o.sblocco, 'frequenza', o.frequenza) from public.dextera_offerte o
                   where o.classe_id = k.id and not o.archiviata order by o.creata_il desc limit 1))
    from public.dextera_classi k where k.id = p_id);
end $$;

-- dextera_regole_sblocco_salva(tipo, id, p): p = {sblocco?, frequenza?} (chiave assente = resta; per la classe null = come l'offerta).
-- Scrive dextera_offerte o dextera_classi, riga nel registro (azione «sblocco»). Hint: dextera_sblocco (valore non valido), dextera_trovata.
create or replace function interno.dextera_regole_sblocco_salva(p_tipo text, p_id uuid, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.sblocco_puo(p_tipo, p_id); s text; f boolean;
begin
  if jsonb_typeof(coalesce(p, '{}'::jsonb)) <> 'object' then raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_sblocco'; end if;
  s := p ->> 'sblocco';
  if p ? 'sblocco' and not (s in ('data', 'avanzamento') or (s is null and p_tipo = 'classe')) then
    raise exception 'tipo di sblocco non valido' using errcode = 'P0001', hint = 'dextera_sblocco'; end if;
  if p ? 'frequenza' and not (jsonb_typeof(p -> 'frequenza') = 'boolean' or (jsonb_typeof(p -> 'frequenza') = 'null' and p_tipo = 'classe')) then
    raise exception 'regola della frequenza non valida' using errcode = 'P0001', hint = 'dextera_sblocco'; end if;
  f := (p ->> 'frequenza')::boolean;
  if p_tipo = 'offerta' then
    update public.dextera_offerte set sblocco = case when p ? 'sblocco' then s else sblocco end,
      frequenza = case when p ? 'frequenza' then f else frequenza end, aggiornata_il = now() where id = p_id;
  else
    update public.dextera_classi set sblocco = case when p ? 'sblocco' then s else sblocco end,
      frequenza = case when p ? 'frequenza' then f else frequenza end where id = p_id;
  end if;
  perform private.registra('sblocco', u, null, jsonb_build_object('tipo', p_tipo, 'id', p_id, 'cosa', p));
  return interno.dextera_regole_sblocco(p_tipo, p_id);
end $$;

-- dextera_admin_regole_corso(utenti): {<user_id>: {<galassia>: {sblocco, frequenza}}} per le proposte di attestato (🏅 Attestati).
-- Solo segreteria e amministratori (come dextera_admin_attestati); al massimo 2000 persone. Nessuna scrittura.
create or replace function interno.dextera_admin_regole_corso(p_utenti uuid[]) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.solo_segreteria();
  if coalesce(array_length(p_utenti, 1), 0) > 2000 then raise exception 'troppe persone' using errcode = 'P0001', hint = 'dextera_troppi'; end if;
  return coalesce((select jsonb_object_agg(x, private.regole_corso(x)) from (select distinct unnest(p_utenti) as x) t where x is not null), '{}'::jsonb);
end $$;

revoke all on function interno.dextera_mie_regole_corso(), interno.dextera_regole_sblocco(text, uuid), interno.dextera_regole_sblocco_salva(text, uuid, jsonb),
  interno.dextera_admin_regole_corso(uuid[]) from public, anon, authenticated, service_role;
grant execute on function interno.dextera_mie_regole_corso(), interno.dextera_regole_sblocco(text, uuid), interno.dextera_regole_sblocco_salva(text, uuid, jsonb),
  interno.dextera_admin_regole_corso(uuid[]) to authenticated;

create or replace function public.dextera_mie_regole_corso() returns jsonb
language sql stable security invoker set search_path = '' as 'select interno.dextera_mie_regole_corso()';
create or replace function public.dextera_regole_sblocco(p_tipo text, p_id uuid) returns jsonb
language sql stable security invoker set search_path = '' as 'select interno.dextera_regole_sblocco($1, $2)';
create or replace function public.dextera_regole_sblocco_salva(p_tipo text, p_id uuid, p jsonb) returns jsonb
language sql security invoker set search_path = '' as 'select interno.dextera_regole_sblocco_salva($1, $2, $3)';
create or replace function public.dextera_admin_regole_corso(p_utenti uuid[]) returns jsonb
language sql stable security invoker set search_path = '' as 'select interno.dextera_admin_regole_corso($1)';
revoke all on function public.dextera_mie_regole_corso(), public.dextera_regole_sblocco(text, uuid), public.dextera_regole_sblocco_salva(text, uuid, jsonb),
  public.dextera_admin_regole_corso(uuid[]) from public, anon, authenticated, service_role;
grant execute on function public.dextera_mie_regole_corso(), public.dextera_regole_sblocco(text, uuid), public.dextera_regole_sblocco_salva(text, uuid, jsonb),
  public.dextera_admin_regole_corso(uuid[]) to authenticated;

commit;
