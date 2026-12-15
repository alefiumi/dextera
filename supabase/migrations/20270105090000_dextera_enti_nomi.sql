-- Enti, correzione (Dextera v0.176.1, 15/12/2026): nella scheda dell'ente le persone senza nome utente comparivano come «?».
-- Ora: nome utente, altrimenti nome e cognome dell'anagrafica; ad amministratori e segreteria anche l'email di staff e membri (al referente e ai
-- collaboratori mai). Riscrive solo interno.dextera_ente_scheda. Da applicare dopo 20270104090000_dextera_enti.sql e dopo aver pubblicato
-- l'app 0.176.1 (la pagina funziona anche prima: l'email è facoltativa). Si può rieseguire.

begin;

create or replace function interno.dextera_ente_scheda(p_ente text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare e public.dextera_enti; r text;
  em boolean := exists (select 1 from public.dextera_admin where user_id = (select auth.uid()))
    or exists (select 1 from public.staff_role where user_id = (select auth.uid()) and ruolo = 'segreteria');
begin
  perform private.solo_ente(p_ente, false);
  select * into e from public.dextera_enti where id = p_ente;
  if not found then raise exception 'ente non trovato' using errcode = 'P0001', hint = 'dextera_ente_id'; end if;
  select ruolo into r from public.dextera_ente_staff where ente_id = p_ente and user_id = (select auth.uid());
  return private.ente_json(e) - case when r = 'collaboratore' then 'codice' else '' end || jsonb_build_object('mio_ruolo', coalesce(r, 'admin'),
    -- persone dell'ente: nome utente, altrimenti nome e cognome dell'anagrafica; l'email solo ad amministratori e segreteria
    'staff', coalesce((select jsonb_agg(jsonb_build_object('user_id', s.user_id, 'ruolo', s.ruolo,
        'nome', coalesce(p.username, nullif(btrim(concat_ws(' ', g.nome, g.cognome)), '')),
        'email', case when em then u.email end) order by s.ruolo desc, p.username)
       from public.dextera_ente_staff s left join public.profiles p on p.id = s.user_id
       left join public.dextera_anagrafica g on g.user_id = s.user_id left join auth.users u on u.id = s.user_id where s.ente_id = p_ente), '[]'::jsonb),
    'membri', coalesce((select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'nome', p.username,
        'nome_vero', nullif(btrim(concat_ws(' ', g.nome, g.cognome)), ''), 'via', m.via, 'entrato_il', m.entrato_il, 'xp', p.xp,
        'email', case when em then u.email end,
        'ultimo', (select max(x.giorno) from public.fleet_days x where x.user_id = m.user_id)) order by p.username nulls last)
      from public.dextera_ente_membri m left join public.profiles p on p.id = m.user_id
      left join public.dextera_anagrafica g on g.user_id = m.user_id left join auth.users u on u.id = m.user_id where m.ente_id = p_ente), '[]'::jsonb),
    'iscrizioni', coalesce((select jsonb_agg(jsonb_build_object('nome', p.username, 'offerta', o.nome, 'stato', i.stato, 'il', i.aggiornata_il) order by i.aggiornata_il desc)
      from public.dextera_iscrizioni i join public.dextera_offerte o on o.id = i.offerta_id left join public.profiles p on p.id = i.user_id
      where o.ente = p_ente), '[]'::jsonb));
end $$;

commit;
