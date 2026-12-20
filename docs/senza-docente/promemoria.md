# Livello 1 senza docente – fase di codice 5: giorni e ora di studio, promemoria, ritmo consigliato (v0.277.0)

Specifica (sezione 2, galassia ABA): «Contro gli abbandoni: all'inizio lo studente sceglie giorni e ora di studio e i promemoria partono
da lì; ritmo consigliato di 2 satelliti a settimana (5 settimane), solo come consiglio; il ripasso riprende i satelliti precedenti; serie
ed equipaggi.» Ripasso, serie ed equipaggi ci sono già (ripasso a intervalli, `S.streak`, Flotta): questa fase fa solo giorni, ora,
promemoria e ritmo. Piano scritto dalla sessione di codice il 20/12/2026 e seguito senza aspettare l'approvazione (autore non presente).

## Chi lo vede
Solo chi ha la galassia aperta con lo sblocco `avanzamento` (`P.avanzamento()` = `regolaCorso(galassia).sblocco === 'avanzamento'`, fase 1:
offerta o classe «senza docente»). Con docente, staff, ospiti, senza il file SQL della fase 1 e in tutte le altre galassie non cambia niente.

## Cosa esiste e si riusa
- Notifiche nell'app (`js/notifiche.js`): `add()` con chiave unica e controlli del giorno in `tick()` (ripasso pronto, serie a rischio, date
  d'esame). Il promemoria è un controllo in più di `tick()`: niente notifiche push del telefono (vorrebbero un server di invio e chiavi:
  fuori dall'architettura di oggi, **TODO / DA VERIFICARE** se l'autore le chiede). Quindi il promemoria compare nella campanella quando
  l'app è aperta o torna in primo piano nel giorno scelto, dopo l'ora scelta.
- Regole modificabili dal gestionale (`content/regole.json`, «Regole e badge»), come gli interruttori `ricostruisci`.
- Sincronizzazione dei dati personali come `js/immagini.js` (tabella con RLS solo proprietario, senza la tabella resta sul dispositivo).

## Dati
- Sul dispositivo `S.ritmo = {giorni: [1..7] (1 = lunedì), ora: 'HH:MM' | null, salta: 0|1, at: ISO, s: 1 se già sul server}`. Una scelta
  per persona (non per galassia): è l'orario di studio della persona. `salta: 1` = «Non ora» (non si chiede più, nessun promemoria).
- Tabella `dextera_ritmo` (file `supabase/migrations/20270304090000_dextera_ritmo.sql`): una riga per persona, RLS solo proprietario,
  vince la modifica più recente (`aggiornato_il`). Senza il file l'app tiene la scelta sul dispositivo, senza avvisi.
- `regole.json → ritmo: {acceso: 1, satelliti_settimana: 2}` (0 = niente riquadro del ritmo né promemoria).

## Logica (senza DOM, `js/ritmo-logica.js`, prove `tests/unit/ritmo.test.mjs`)
- `giornoSett(d)` 1–7 (lunedì = 1); `prossimoPromemoria(scelta, ora)` → il prossimo momento (giorno scelto e ora) da adesso in poi;
  `promemoriaDovuto(scelta, ora)` → la data (AAAA-MM-GG) se oggi è un giorno scelto e l'ora è passata, altrimenti null.
- `inizioSettimana(d)` (lunedì, ora locale) e `contaSettimana(date, ora)`: quanti satelliti accesi questa settimana (`fatto_il` dei nodi).
- `normaScelta(x)` pulisce giorni e ora (stessa regola del trigger SQL).

## App
- `js/ritmo.js`: stato, `scegli()`, `salta()`, `unisciRitmo()`, `syncRitmo()` (chiamata da `sync()` in `js/account.js`, errori ignorati).
- Percorso (galassia e sistema, solo con `avanzamento`): senza scelta il riquadro «Quando studi?» con i 7 giorni (caselle) e l'ora, «Salva» e
  «Non ora»; poi il riquadro «Ritmo consigliato: 2 satelliti a settimana · questa settimana 1 su 2» con la barra, il prossimo satellite,
  i promemoria («lun, mer e ven alle 18:30 · prossimo: mercoledì») e «Cambia giorni e ora». Solo consiglio: nessun blocco, nessuna penalità,
  nessun XP. Con tutti i satelliti accesi: «Hai acceso tutti i satelliti».
- Promemoria: in `tick()` di `js/notifiche.js`, se c'è una galassia «senza docente» fra le regole (`CAL.regole`), il ritmo è acceso, oggi è un
  giorno scelto, l'ora è passata e oggi non si è ancora studiato (XP del giorno a 0): notifica «È l'ora di studiare» con il satellite da fare
  (se la galassia aperta è quella), gruppo `studio`, link al Percorso, chiave `studio:<data>` (una al giorno). `tick()` riparte ogni 5 minuti
  mentre l'app è aperta (prima solo dopo i salvataggi e al ritorno in primo piano).

## Prove
- Unità: `tests/unit/ritmo.test.mjs`. PGlite: `tests/sql/ritmo.test.mjs` (`make test-sql`).
- Browser 375×812 e 1280×800 con regole finte nella copia `dextera-calendario` (nessun account vero).
