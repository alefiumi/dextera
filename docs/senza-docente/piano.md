# Livello 1 senza docente – fase di codice 1: sblocco e frequenza per offerta o per classe

Decisione dell'autore del 19/12/2026 (specifica, sezione 2, galassia ABA, «Livello 1 anche senza docente»): un solo contenuto e due offerte.
**Con docente**: sblocco per data (calendario della classe) e frequenza all'80%, come oggi. **Senza docente**: un satellite si apre quando
si finisce il satellite prima, nessuna regola di frequenza. «Il tipo di sblocco e la regola della frequenza si scelgono per offerta o per
classe, non per galassia.» Video, promemoria e «capire prima di memorizzare» sono fasi successive o di altre sessioni (promemoria e ritmo: fase 5,
`docs/senza-docente/promemoria.md`, v0.277.0).

## Modello dei dati (file `supabase/migrations/20270303090000_dextera_sblocco_offerta.sql`)
- `dextera_offerte.sblocco` = `data` (dopo la lezione dal vivo, di serie) | `avanzamento` (dopo il satellite precedente);
  `dextera_offerte.frequenza` boolean, di serie vero.
- `dextera_classi.sblocco` e `.frequenza`, null = come l'offerta collegata alla classe (`dextera_offerte.classe_id`).
- Nessuna tabella nuova: le due tabelle hanno già RLS senza accesso diretto; tutto passa da funzioni in `interno` con il ponte in `public`.
- `private.regole_corso(u)` → `{<galassia>: {sblocco, frequenza}}`. Fonti: le classi non archiviate in cui la persona è studente (valore
  della classe, altrimenti dell'offerta della classe, altrimenti quello di serie) e le iscrizioni attive o sospese (classe dell'offerta, poi
  offerta; galassia = galassia dell'offerta o della sua classe). Più fonti per la stessa galassia: vince «dopo la lezione dal vivo» se almeno
  una lo dice; la frequenza vale se almeno una la chiede (chi ha anche l'offerta con docente tiene le regole di oggi).
- `dextera_mie_regole_corso()` (iscritti): le regole di chi chiama. `dextera_regole_sblocco(tipo, id)` e `_salva(tipo, id, p)`: lettura e
  modifica dal gestionale; permessi di oggi (offerta di Dextera: segreteria e amministratori, `private.solo_segreteria`; offerta dell'ente:
  `ente_puo(ente,'pagamenti')`; classe di Dextera: `solo_segreteria`; classe dell'ente: `ente_puo(ente,'classi')`), registro `sblocco`.
  `dextera_admin_regole_corso(utenti)` (segreteria e amministratori) per le proposte di attestato.

## App (offline-first)
- `js/calendario.js` legge anche `dextera_mie_regole_corso()` insieme al calendario e salva le regole in `dextera-calendario` (legate
  all'account). `regolaCorso(pid)`: null = come oggi (senza account, senza il file SQL, staff, docente di una classe della galassia, nessuna fonte).
- `js/percorso.js`: con `avanzamento` il calendario non chiude nulla (`calSat` null); `satPrima(sat)` = il satellite prima nello stesso
  sistema (ordine dei pianeti, poi dei satelliti) se non è acceso; `satCal`/`passoCal` danno `Infinity` finché c'è; il primo satellite di ogni
  sistema è aperto. Le prove con `lezione` N si aprono quando sono accesi i satelliti con lezione ≤ N. `quandoApre(t, sat)` scrive «quando
  finisci «…»» al posto della data. Con `frequenza` falsa il Profilo non mostra il riquadro della frequenza.
- Prima del file SQL: funzione mancante → nessuna regola → tutto come la versione di prima.

## Gestionale
- Riquadro «Come si aprono i satelliti» (`admin/sblocco.js`, stesso schema del riquadro del negozio: salva subito al cambio) nel modulo
  dell'offerta di Dextera (🎓 Iscrizioni → Offerte), nell'offerta dell'ente (🎓 Offerte), nel modulo della classe di Dextera e nelle classi
  dell'ente. Due scelte: «Tipo di sblocco» e «Regola della frequenza»; nella classe anche «Come l'offerta».
- 🏅 Attestati: con la frequenza spenta per quella persona e quella galassia la colonna dice «Non richiesta» e la proposta passa il filtro.

## Prove
- PGlite: `tests/sql/sblocco.test.mjs` (`make test-sql`): permessi per ruolo, fonti e precedenze, isolamento fra enti.
- Unità: `tests/unit/sblocco.test.mjs` (regola del satellite precedente e precedenza delle fonti, logica senza DOM in `js/sblocco-logica.js`).
- Browser (375×812 e 1280×800, tocchi veri): studente senza docente (secondo satellite chiuso, si apre dopo il primo), con docente invariato,
  gestionale con le due scelte.
