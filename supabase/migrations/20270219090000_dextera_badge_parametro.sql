-- Dextera, fase G4 del registro delle risposte e della gamification degli enti (v0.240.0,
-- docs/corso-standard-aba/piano-gamification-tracciamento.md): badge dell'ente con un parametro, per i badge e i titoli dei corsi (Corso
-- Standard ABA), e tipi di traguardo che lo usano:
--   prova_finita   = prova intera finita (parametro: id della prova, es. partenza, sim1, finale; soglia: volte)
--   punti_prova    = punteggio migliore in una prova intera (parametro: id della prova; soglia: punti)
--   sistema        = sistema completato, tutti i satelliti accesi (parametro: id del sistema, es. aba-verbale; soglia 1)
--   livello_accesi = tutti i satelliti dei sistemi di un livello accesi (parametro: numero del livello; soglia 1)
--   frequenza      = frequenza di «Leggi e guarda» nella galassia del badge (soglia: percentuale)
-- Li conta l'app (js/badges.js, js/attivita.js). Il parametro si dà nel gestionale o con il file «dextera-galassie» (admin/scambio.js).
-- Si applica dopo aver pubblicato l'app 0.240.0 e dopo 20270218090000_dextera_badge_tipi.sql. Si può rieseguire; se si riesegue
-- 20270121090000_dextera_ente_c2.sql o 20270123090000_dextera_ente_ruoli.sql, va rieseguito questo.
alter table public.dextera_ente_badge add column if not exists parametro text;
alter table public.dextera_ente_badge drop constraint if exists dextera_ente_badge_parametro_check;
alter table public.dextera_ente_badge add constraint dextera_ente_badge_parametro_check check (parametro is null or parametro ~ '^[a-z0-9.-]{1,60}$');

create or replace function private.badge_tipi() returns text[]
language sql immutable set search_path = '' as $$
  select array['partite', 'perfetti', 'serie', 'xp', 'livello', 'giuste', 'maestria', 'sfide3d', 'casi', 'moduli', 'satelliti',
               'pianeti', 'corsi', 'sistemi', 'ripassi', 'prove', 'stagioni', 'equipaggio',
               'minuti', 'minuti_fila', 'accessi', 'letti', 'video', 'live', 'prove_intere',
               'prova_finita', 'punti_prova', 'sistema', 'livello_accesi', 'frequenza']
$$;

do $$
declare x record; d text;
begin
  for x in select * from (values
    ('private.ente_badge_json(text)', '''soglia'', d.soglia', '''soglia'', d.soglia, ''parametro'', d.parametro'),
    ('interno.dextera_miei_badge_ente()', '''soglia'', d.soglia', '''soglia'', d.soglia, ''parametro'', d.parametro'),
    ('interno.dextera_ente_badge_salva(text,text,jsonb,boolean)', '  perform private.registra(''ente_badge'',',
      '  if t in (''prova_finita'', ''punti_prova'', ''sistema'', ''livello_accesi'') and nullif(p ->> ''parametro'', '''') is null' || chr(10) ||
      '     or coalesce(nullif(p ->> ''parametro'', ''''), ''x'') !~ ''^[a-z0-9.-]{1,60}$''' || chr(10) ||
      '     or (t = ''frequenza'' and s > 100) then' || chr(10) ||
      '    raise exception ''parametro non valido'' using errcode = ''P0001'', hint = ''dextera_badge_parametro'';' || chr(10) ||
      '  end if;' || chr(10) ||
      '  update public.dextera_ente_badge set parametro = case when t is null then null else nullif(p ->> ''parametro'', '''') end' || chr(10) ||
      '    where id = p_id and ente_id = p_ente;' || chr(10) ||
      '  perform private.registra(''ente_badge'',')
  ) v(f, vecchio, nuovo) loop
    d := pg_get_functiondef(to_regprocedure(x.f));
    if d is null then raise exception 'v0.240.0: manca %', x.f; end if;
    if position('parametro' in d) > 0 then continue; end if;
    if position(x.vecchio in d) = 0 then raise exception 'v0.240.0: % non contiene «%»', x.f, x.vecchio; end if;
    execute replace(d, x.vecchio, x.nuovo);
  end loop;
end $$;
