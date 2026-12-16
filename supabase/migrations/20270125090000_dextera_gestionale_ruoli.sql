-- Dextera v0.207.0: gestionale semplice per ruolo (scelte dell'autore del 16/12/2026). L'app non cambia permessi: mostra solo le sezioni di ogni ruolo.
-- Questo file aggiunge una cosa sola: il collaboratore dell'ente vede gli studenti in sola lettura (elenco e scheda), senza email,
-- matricola né anagrafica. Email, matricola e anagrafica restano al referente, all'amministrazione dell'ente, agli amministratori e alla segreteria.
-- Nuovo permesso 'leggi_studenti': referente, amministrazione, collaboratore (non l'LDM, non il docente).
-- Da applicare dall'autore dallo SQL Editor dopo aver pubblicato l'app 0.207.0. Si può rieseguire (anche il file del rilascio D dopo questo).

begin;

create or replace function private.ente_ruolo_puo(r text, p text) returns boolean
language sql immutable set search_path = '' as $$
  select case r
    when 'referente' then true
    when 'amministrazione' then p in ('vedi', 'studenti', 'leggi_studenti', 'pagamenti')
    when 'ldm' then p in ('vedi', 'contenuti', 'offerta', 'casate', 'badge', 'classi')
    when 'collaboratore' then p in ('vedi', 'leggi_studenti')
    else false end
$$;

-- dati personali degli studenti (email, matricola, anagrafica): amministratori, segreteria, referente e amministrazione dell'ente
create or replace function private.ente_dati_personali(p_ente text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.e_admin((select auth.uid())) or private.e_segreteria((select auth.uid()))
      or exists (select 1 from public.dextera_ente_staff s where s.ente_id = p_ente and s.user_id = (select auth.uid())
                 and s.ruolo in ('referente', 'amministrazione'))
$$;
revoke all on function private.ente_ruolo_puo(text, text), private.ente_dati_personali(text) from public, anon, authenticated;

-- riscrive elenco e scheda degli studenti (come il rilascio D: legge la definizione, sostituisce, si ferma se non è quella attesa).
-- Il commento lascia nel testo il controllo di prima, così il file del rilascio D, se rieseguito, la riconosce già fatta.
do $$
declare x record; d text; n text;
begin
  for x in select * from (values
    ('interno.dextera_ente_riepilogo(text)', 'perform private.ente_puo(p_ente, ''studenti'');',
       'perform private.ente_puo(p_ente, ''leggi_studenti''); -- v0.207.0, prima: private.ente_puo(p_ente, ''studenti'')'),
    ('interno.dextera_ente_riepilogo(text)', '''email'', u.email,', '''email'', case when private.ente_dati_personali(p_ente) then u.email end,'),
    ('interno.dextera_ente_riepilogo(text)', '''matricola'', a.matricola,', '''matricola'', case when private.ente_dati_personali(p_ente) then a.matricola end,'),
    ('interno.dextera_ente_studente(text,uuid)', 'perform private.ente_puo(p_ente, ''studenti'');',
       'perform private.ente_puo(p_ente, ''leggi_studenti''); -- v0.207.0, prima: private.ente_puo(p_ente, ''studenti'')'),
    ('interno.dextera_ente_studente(text,uuid)', '''email'', (select email from auth.users where id = p_user),',
       '''email'', case when private.ente_dati_personali(p_ente) then (select email from auth.users where id = p_user) end,'),
    ('interno.dextera_ente_studente(text,uuid)', '''anagrafica'', (select to_jsonb(a) - ''user_id'' from public.dextera_anagrafica a where a.user_id = p_user),',
       '''anagrafica'', case when private.ente_dati_personali(p_ente) then (select to_jsonb(a) - ''user_id'' from public.dextera_anagrafica a where a.user_id = p_user) end,')
  ) v(f, vecchio, nuovo) loop
    d := pg_get_functiondef(to_regprocedure(x.f));
    if position(x.nuovo in d) > 0 then continue; end if;
    if position(x.vecchio in d) = 0 then raise exception 'v0.207.0: % non contiene «%»', x.f, x.vecchio; end if;
    n := replace(d, x.vecchio, x.nuovo);
    execute n;
  end loop;
end $$;

commit;
notify pgrst, 'reload schema';
