-- Dextera, fase G3 del registro delle risposte e della gamification degli enti (v0.239.0,
-- docs/corso-standard-aba/piano-gamification-tracciamento.md): tipi di traguardo nuovi, contati sul telefono dall'attività registrata
-- (js/attivita.js): minuti di studio, minuti di fila, giorni di studio, «Leggi e guarda» letti, video con la domanda risposta, lezioni dal
-- vivo seguite, prove intere finite. Valgono per i badge dell'ente (dextera_ente_badge_salva) e per i badge nuovi del gestionale (dx-…).
-- Si applica dopo aver pubblicato l'app 0.239.0 (un'app più vecchia non sa contare questi tipi: il badge non si prenderebbe). Si può rieseguire.
create or replace function private.badge_tipi() returns text[]
language sql immutable set search_path = '' as $$
  select array['partite', 'perfetti', 'serie', 'xp', 'livello', 'giuste', 'maestria', 'sfide3d', 'casi', 'moduli', 'satelliti',
               'pianeti', 'corsi', 'sistemi', 'ripassi', 'prove', 'stagioni', 'equipaggio',
               'minuti', 'minuti_fila', 'accessi', 'letti', 'video', 'live', 'prove_intere']
$$;

-- i nomi dei tipi nuovi hanno il trattino basso: il controllo della colonna li deve ammettere
alter table public.dextera_ente_badge drop constraint if exists dextera_ente_badge_tipo_check;
alter table public.dextera_ente_badge add constraint dextera_ente_badge_tipo_check check (tipo is null or tipo ~ '^[a-z0-9_]{1,20}$');
