# Battute di DEX nel gestionale

Chiesto dall'autore il 15/12/2026: una sezione del gestionale per verificare e modificare le battute di DEX, poi diramazioni nuove
(trigger → battuta, immagine o animazione). Approvati tre rilasci, uno alla volta.

| Rilascio | Contenuto | Stato |
|---|---|---|
| 1 | Battute dei momenti che esistono già: modifica, aggiunta, rimozione, «verificata», bozza, «Pubblica», versioni | fatto (v0.172.0) |
| 2 | Diramazioni nuove: trigger scelto da un elenco fisso (+ condizioni), battuta o dialogo, immagine di DEX (posa o caricata), pulsante | da fare |
| 3 | Animazioni: serie di immagini con velocità e ripetizioni; con «riduci movimento» solo l'ultima immagine | da fare |

## Solo il super amministratore (v0.172.1, file SQL `20261231090000_dextera_dex_super.sql`, scelta dell'autore il 15/12/2026)
La sezione «🪐 DEX» e la sua voce nella guida compaiono solo al super amministratore (`SUPER_TABS` in `admin/admin.js`); sul server le
funzioni del gestionale usano `private.solo_superadmin()`: un amministratore normale riceve «dextera_superadmin» e nessun dato.
`dextera_dex()` (lettura dell'app) resta pubblica. Provato su PGlite (26 prove) e nel gestionale con un finto Supabase (amministratore
normale: niente voce, la scheda salvata torna al Cruscotto; super amministratore: la sezione si apre).

## Rilascio 1 (v0.172.0, file SQL `20261230090000_dextera_dex_battute.sql`)
- **Gestionale**: Contenuti → «🪐 DEX» (`admin/dex.js`). I momenti sono divisi in gruppi (lezione, esame, fine lezione, Universo, consigli,
  tour) con «quando compare», i segnaposto validi e la posa. Per ogni battuta: testo, posa (nei dialoghi e nel tour), «✔ Verificata»,
  ordine (dialoghi), «Togli»; per il momento «＋ Aggiungi battuta», «Segna tutte verificate», «Torna come nel codice». Filtri: tutte,
  da verificare, verificate, modificate. L'immagine della posa accanto a ogni battuta fa da anteprima.
- **Controlli** (gli stessi nel gestionale e nell'app, `erroreRiga()` in `js/dex-battute.js`): testo non vuoto, al massimo 200 caratteri,
  niente `<` `>`, solo i segnaposto che il momento usa già nel codice (l'app sa riempire solo quelli), posa esistente; nel gestionale anche
  4–16 parole. Con un errore non si pubblica. Il server ricontrolla la forma (`private.dex_valide`).
- **Verificate**: partono verificate le battute già approvate dall'autore (presentazione, tour, saluto di notte, consigli della fase 4);
  le altre 78 sono «da verificare». Lo stato non cambia cosa vede lo studente: serve all'autore per la revisione.
- **Server**: `dextera_dex_bozza` (una riga) e `dextera_dex` (versioni), nessun accesso diretto; funzioni in `interno` con ponte in public:
  `dextera_dex()` (anche anon: l'ultima versione), `dextera_admin_dex()`, `_salva`, `_pubblica`, `_ripristina`; voci `dex` nel registro.
- **App**: `js/dex-battute.js` legge `dextera_dex()` insieme a regole e pacchetti (`loadContent()`, 1,5 s), tiene la copia in
  `dextera-dex-battute` e sostituisce le battute del codice momento per momento. Battute non valide scartate; un momento senza battute
  valide, o una versione ritirata, torna come nel codice. Senza il file SQL (404) resta la copia di prima.
- **Cosa non si cambia qui**: quando DEX parla (regole in `js/dex-voce.js`: silenzio nelle prove, una battuta ogni 3 risposte…), i momenti
  stessi (arrivano con il rilascio 2) e le immagini.
- **Attenzione**: una versione pubblicata vale sopra il codice. Se una battuta del codice cambia in una versione nuova dell'app, nel gestionale
  il momento risulta «modificato» rispetto al codice: «Torna come nel codice» la riprende.
- **Prove**: `node --test docs/dex/voce.test.mjs` (controlli e sostituzione); SQL su PGlite con un finto schema `auth` (24 prove: permessi
  di anon e non amministratori, forma rifiutata, pubblica, uguale, versioni, ripristino, registro); gestionale nel browser con un finto
  Supabase (modifica, errori, aggiunta, ordine e posa nel tour, salva, pubblica, torna a una versione); app con una copia pubblicata finta
  (sostituzione, HTML scartato, ripiego sul codice). Niente su un telefono vero.
