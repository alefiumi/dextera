-- Dextera: giochi del percorso LUISS (Dextera v0.263.0, piano in docs/giochi-luiss/piano.md, decisione D3: un solo file per i sei giochi).
-- Da applicare dall'autore dallo SQL Editor DOPO aver pubblicato l'app 0.263.0 e dopo 20261227090000_dextera_pacchetti_html.sql.
-- Si può rieseguire.
--
-- private.pacchetto_valido accetta i sei motori nuovi dei pacchetti, con un controllo minimo della forma (l'elenco che il gioco usa):
--   vfn           Vero, falso o non ricavabile   «brani» (elenco)
--   leggigrafico  Leggi il grafico               «grafici» (elenco)
--   seallora      Smonta il «se… allora»         «frasi» (elenco)
--   calcolo       Calcolo a mente                «modelli» (elenco)
--   ordina        Metti in fila                  «esercizi» (elenco)
--   errore        Trova l'errore                 «esercizi» (elenco)
-- I controlli completi stanno in js/pacchetto.js (comune ad app e gestionale), come per gli altri motori.
-- La funzione si aggiorna leggendone la definizione: se si riesegue 20261227090000_dextera_pacchetti_html.sql, rieseguire questo.
-- Nessuna tabella nuova: record e tempi dei giochi restano sul dispositivo, le risposte vanno nel registro (dextera_eventi) come oggi.

do $$
declare
  d text;
  vecchio text := $v$or coalesce(a ->> 'motore', '') not in ('quiz', 'trova', 'caso', 'trova3d', 'grafico', 'ricomponi3d', 'ponte3d', 'html')$v$;
  nuovo text := $n$or coalesce(a ->> 'motore', '') not in ('quiz', 'trova', 'caso', 'trova3d', 'grafico', 'ricomponi3d', 'ponte3d', 'html', 'vfn', 'leggigrafico', 'seallora', 'calcolo', 'ordina', 'errore')
         -- giochi del percorso LUISS (v0.263.0): l'elenco che il gioco usa c'è ed è un elenco non vuoto
         or (a ->> 'motore' = 'vfn' and (jsonb_typeof(a -> 'brani') is distinct from 'array' or jsonb_array_length(a -> 'brani') not between 1 and 30))
         or (a ->> 'motore' = 'leggigrafico' and (jsonb_typeof(a -> 'grafici') is distinct from 'array' or jsonb_array_length(a -> 'grafici') not between 1 and 30))
         or (a ->> 'motore' = 'seallora' and (jsonb_typeof(a -> 'frasi') is distinct from 'array' or jsonb_array_length(a -> 'frasi') not between 1 and 60))
         or (a ->> 'motore' = 'calcolo' and (jsonb_typeof(a -> 'modelli') is distinct from 'array' or jsonb_array_length(a -> 'modelli') not between 1 and 40))
         or (a ->> 'motore' in ('ordina', 'errore') and (jsonb_typeof(a -> 'esercizi') is distinct from 'array' or jsonb_array_length(a -> 'esercizi') not between 1 and 60))$n$;
begin
  d := pg_get_functiondef(to_regprocedure('private.pacchetto_valido(jsonb)'));
  if d is null then raise exception 'v0.263.0: manca private.pacchetto_valido (applicare prima i file dei pacchetti)'; end if;
  if position('''leggigrafico''' in d) > 0 then return; end if; -- già applicato
  if position(vecchio in d) = 0 then raise exception 'v0.263.0: private.pacchetto_valido non è quella attesa (manca l''elenco dei motori della v0.163.0)'; end if;
  execute replace(d, vecchio, nuovo);
end $$;
revoke all on function private.pacchetto_valido(jsonb) from public, anon;

-- Impostazioni dell'editor delle galassie (T4/E5): i sei giochi sono tipi del catalogo «🧩 Tipi di contenuto» (admin/tipi.js, chiavi «g-<motore>»).
-- private.editor_conf_ok accetta anche le loro chiavi. Se si riesegue 20270224090000_dextera_editor_tipi.sql, rieseguire questo.
do $$
declare
  d text;
  vecchio text := $v$'trova2d', 'trova3d', 'ricomponi3d', 'collega3d', 'grafico', 'html')$v$;
  nuovo text := $n$'trova2d', 'trova3d', 'ricomponi3d', 'collega3d', 'grafico', 'html',
                          'g-vfn', 'g-leggigrafico', 'g-seallora', 'g-calcolo', 'g-ordina', 'g-errore')$n$;
begin
  d := pg_get_functiondef(to_regprocedure('private.editor_conf_ok(jsonb)'));
  if d is null then return; end if; -- impostazioni dell'editor non installate: niente da fare
  if position('''g-vfn''' in d) > 0 then return; end if;
  if position(vecchio in d) = 0 then raise exception 'v0.263.0: private.editor_conf_ok non è quella attesa (applicare prima 20270224090000_dextera_editor_tipi.sql)'; end if;
  execute replace(d, vecchio, nuovo);
end $$;
