# ADR – Sblocco dei satelliti e regola della frequenza per offerta o per classe

- **Stato**: accettata
- **Data**: 19/12/2026
- **Chi decide**: l'autore (specifica, sezione 2, «Livello 1 anche senza docente»); dettagli tecnici della sessione di codice
- **Versione dell'app interessata**: v0.272.0 (numero da sistemare al commit, sessioni in parallelo)
- **File SQL**: `20270303090000_dextera_sblocco_offerta.sql`

## Contesto

Il Livello 1 di ABA si vende in due offerte con lo stesso contenuto: con docente (live da calendario, sblocco per data, frequenza
all'80%) e senza docente (video, sblocco quando si finisce il satellite prima, nessuna regola di frequenza). Oggi lo sblocco per data
dipende dalle classi (`apertura()` in `js/calendario.js`) e la frequenza vale in ogni galassia con «Leggi e guarda». La specifica chiede
che le due regole si scelgano per offerta o per classe, mai per galassia (niente copie della galassia).

## Decisione

Due colonne su `dextera_offerte` (`sblocco` = `data` | `avanzamento`, `frequenza`) e due su `dextera_classi` (null = come l'offerta). Il
server calcola le regole effettive per persona e galassia (`private.regole_corso`, letto con `dextera_mie_regole_corso`); l'app le salva
nella copia del calendario e le applica offline: con `avanzamento` il calendario non chiude nulla e un satellite si apre quando è acceso
quello prima nello stesso sistema. Più fonti per la stessa galassia: vince `data` e la frequenza vale se una la chiede.

## Alternative considerate

| Alternativa | Pro | Contro | Perché no |
|---|---|---|---|
| Regola sulla galassia | semplice | serve una seconda galassia uguale | vietato dalla specifica |
| Regola solo sulla classe | un posto solo | lo studente senza docente non ha bisogno di una classe | la specifica dice «per offerta o per classe» |
| Sblocco per avanzamento calcolato dal server | non si aggira | non funziona offline, i progressi sono sul telefono | offline-first |
| Più fonti: vince la più aperta | meno blocchi | chi ha anche l'offerta con docente perderebbe il calendario | la con docente è l'offerta più ricca |

## Conseguenze

- Codice: `js/calendario.js` (`regolaCorso`), `js/percorso.js` (`avanzamento`, `satPrima`, `quandoApre`, `frequenzaRichiesta`),
  `js/sblocco-logica.js`, testi in `js/path.js`, `js/mappa-disegno.js`, `js/progress.js`; gestionale `admin/sblocco.js` nei moduli di
  offerte e classi, «Non richiesta» in `admin/documenti.js`.
- Database: nessuna tabella nuova; colonne su tabelle che hanno già RLS senza accesso diretto; funzioni in `interno` con il ponte.
- Compatibilità: senza il file SQL la funzione manca e l'app fa come prima; con il file e i valori di serie non cambia niente.
- Lo sblocco per avanzamento è calcolato sul telefono: come gli altri progressi, si può aggirare (accettato, come XP e punteggi).

## Verifica

`make test-sql` (`tests/sql/sblocco.test.mjs`), `make test-unit` (`tests/unit/sblocco.test.mjs`), prove nel browser `app.mjs` e
`gest.mjs` nelle note della sessione. `TODO / DA VERIFICARE`: telefono vero; offerta e classe dell'ente provate dal gestionale solo
con la stessa funzione del riquadro (non con il modulo dell'ente in un browser).
