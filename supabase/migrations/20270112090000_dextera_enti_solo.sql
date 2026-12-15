-- Dextera v0.181.0: chi è in un ente vede solo le galassie dell'ente (scelte dell'autore del 15/12/2026, docs/universo.md).
-- dextera_miei_percorsi() restituisce anche «solo»: le galassie degli enti validi di cui si è membri, più quelle degli enti di cui si è
-- referenti o collaboratori; null per lo staff di Dextera (amministratori, segreteria, docenti: vedono tutto) e per chi non è in nessun ente.
-- Classi e iscrizioni non aggiungono galassie a «solo» (restano in «percorsi», che apre le galassie riservate come prima).
-- L'app (js/enti.js, galassieEnte) usa «solo» per «Cosa studi?»; con il server di prima ricava la lista dagli enti di cui si è membri.
-- Ridefinisce la funzione di 20270106090000_dextera_enti_marchio.sql (ultima versione): se si riapplica quel file, rieseguire questo.
-- Si applica dopo aver pubblicato l'app 0.181.0 (le app di prima ignorano la chiave nuova).

begin;

create or replace function interno.dextera_miei_percorsi() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); t boolean; s jsonb;
begin
  if u is null then return jsonb_build_object('tutti', false, 'percorsi', '[]'::jsonb, 'enti', '[]'::jsonb, 'solo', null); end if;
  t := exists (select 1 from public.staff_role where user_id = u) or exists (select 1 from public.dextera_admin where user_id = u);
  if not t then
    select jsonb_agg(distinct x.p) into s from (
        select p.percorso p from public.dextera_ente_membri m join public.dextera_enti e on e.id = m.ente_id
          join public.dextera_ente_percorsi p on p.ente_id = e.id where m.user_id = u and private.ente_valido(e)
        union select p.percorso from public.dextera_ente_staff st join public.dextera_enti e on e.id = st.ente_id
          join public.dextera_ente_percorsi p on p.ente_id = e.id where st.user_id = u and not e.archiviato) x;
  end if;
  return jsonb_build_object(
    'tutti', t,
    'solo', s,
    'percorsi', coalesce((select jsonb_agg(distinct x.p) from (
        select p.percorso p from public.dextera_ente_membri m join public.dextera_enti e on e.id = m.ente_id
          join public.dextera_ente_percorsi p on p.ente_id = e.id where m.user_id = u and private.ente_valido(e)
        union select p.percorso from public.dextera_ente_staff s join public.dextera_ente_percorsi p on p.ente_id = s.ente_id where s.user_id = u
        union select c.percorso from public.dextera_classe_studenti s join public.dextera_classi c on c.id = s.classe_id
          where s.user_id = u and not c.archiviata
        union select o.percorso from public.dextera_iscrizioni i join public.dextera_offerte o on o.id = i.offerta_id
          where i.user_id = u and i.stato = 'attiva' and o.percorso is not null) x), '[]'::jsonb),
    'enti', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'nome', e.nome, 'valido', private.ente_valido(e),
        'percorsi', private.ente_percorsi(e.id), 'entrato_il', m.entrato_il, 'marchio', private.ente_marchio(e)) order by e.nome)
      from public.dextera_ente_membri m join public.dextera_enti e on e.id = m.ente_id where m.user_id = u), '[]'::jsonb));
end $$;

revoke all on function interno.dextera_miei_percorsi() from public;
grant execute on function interno.dextera_miei_percorsi() to anon, authenticated;

commit;
