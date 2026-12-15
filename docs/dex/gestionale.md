# Battute di DEX nel gestionale

Chiesto dall'autore il 15/12/2026: una sezione del gestionale per verificare e modificare le battute di DEX, poi diramazioni nuove
(trigger → battuta, immagine o animazione). Approvati tre rilasci, uno alla volta.

| Rilascio | Contenuto | Stato |
|---|---|---|
| 1 | Battute dei momenti che esistono già: modifica, aggiunta, rimozione, «verificata», bozza, «Pubblica», versioni | fatto (v0.172.0) |
| 2 | Diramazioni nuove: evento scelto da un elenco fisso (+ condizioni), battuta o dialogo con le pose di DEX, pulsante, frequenza | fatto (v0.173.0) |
| 3 | Immagini caricate dal gestionale e animazioni (serie di immagini con velocità e ripetizioni; con «riduci movimento» solo l'ultima) | fatto (v0.174.0) |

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

## Rilascio 2: diramazioni (v0.173.0, file SQL `20270101090000_dextera_dex_rami.sql`)
Le immagini caricate dal gestionale passano al rilascio 3, insieme alle animazioni: hanno bisogno della stessa cosa (archivio dei file, copia
sul telefono per l'uso offline, CSP che non permette immagini da Supabase). Qui DEX usa le sue pose.
- **Cos'è**: evento + condizioni → battute (una o un dialogo, ognuna con la sua posa) → pulsante facoltativo → quante volte. Prende il posto
  della battuta di sempre di quel momento. Per un evento vale la prima diramazione attiva dell'elenco le cui condizioni valgono (precedenza
  con «↑ Prima»). Si salvano e pubblicano insieme alle battute (colonna `rami`), solo il super amministratore.
- **Eventi** (`EVENTI` in `js/dex-rami.js`, uguali nel file SQL): apertura dell'Universo (al posto del saluto del giorno: vale come saluto),
  apertura di un pianeta, risposta giusta, risposta sbagliata, maestria 3, fine lezione, satellite acceso, esame superato, esame non superato,
  serie di giorni. Segnaposto: `{nome}` (pianeta, struttura o satellite secondo l'evento), `{n}` (giorni di serie).
- **Condizioni**: galassia, sistema, pianeta, satellite, struttura (secondo l'evento), «solo se il pianeta è da iniziare», giorni di serie
  esatti; per tutti fascia oraria (anche a cavallo della mezzanotte) e periodo dell'anno (giorno/mese, anche a cavallo di Capodanno).
- **Quante volte**: una sola, al massimo una al giorno, ogni volta; ricordato sul telefono (`dextera-dex-rami-visti`).
- **Pulsante** (solo Universo e pianeta, all'ultima battuta): Continua, Ripasso del giorno, Apri un pianeta.
- **Silenzio**: le regole di `dex-voce.js` restano (DEX in silenzio, esami e prove in corso). Nelle risposte una diramazione parla anche
  fuori dal ritmo di una battuta ogni 3 risposte, poi il ritmo riparte. A fine lezione l'ordine è: esame, satellite acceso, serie, fine lezione.
- **Gestionale**: riquadro «Diramazioni» nella sezione DEX: nome, evento, frequenza, attiva, condizioni con gli elenchi di galassie, sistemi,
  pianeti e satelliti (da `content/`), battute con posa e «verificata», pulsante, ordine, elimina. Stessi controlli dell'app
  (`erroreRamo()`); senza il file SQL il riquadro lo dice e le diramazioni non si salvano (le battute sì).
- **Prove**: `node --test docs/dex/voce.test.mjs` (controlli, condizioni con date e ore a cavallo, frequenza, precedenza); SQL su PGlite
  (40 prove, anche le diramazioni rifiutate e il salvataggio senza `p_rami` che le lascia com'erano); gestionale nel browser con un finto
  Supabase (creazione, condizioni, errori, pulsante, ordine, salvataggio); app con diramazioni finte: Universo (dialogo con pulsante),
  pianeta («una volta sola»: la seconda volta torna la battuta di sempre), risposta sbagliata in una lezione. Fine lezione ed esame non
  provati nel browser. Niente su un telefono vero.

## Rilascio 3: immagini e animazioni (v0.174.0, file SQL `20270102090000_dextera_dex_immagini.sql`)
- **Cosa**: ogni battuta di una diramazione può avere un'immagine caricata dal gestionale al posto della posa di DEX: un file = immagine ferma,
  da 2 a 12 file = animazione (ordine dei nomi dei file: `1.png`, `2.png`, … `10.png`), con la durata di ogni immagine (60–2000 ms) e quante
  volte ripeterla (0 = sempre; finita, resta l'ultima). WebP, PNG o JPEG, al massimo 512 KB l'uno. La posa resta come riserva.
- **Archivio**: Supabase Storage, archivio pubblico `dextera-dex` (leggono tutti, scrive solo il super amministratore: regola
  `dextera_dex_super` con `interno.dex_super()`). Il nome di ogni file è l'impronta sha256 del contenuto (`img/<sha256>.<tipo>`): lo stesso file
  caricato due volte non fa doppioni, e l'app scarta un file il cui contenuto non corrisponde al nome.
- **App** (`js/dex-immagini.js`): dopo aver letto le diramazioni pubblicate scarica le immagini che mancano, le tiene in Cache Storage
  (`dextera-dex-img`, valgono offline, contate in «Spazio usato» come «Immagini di DEX») e toglie quelle non più usate. Le mostra come `blob:`
  (la CSP non permette immagini da Supabase; `connect-src` sì). Se un file manca (prima volta senza rete) DEX usa la posa. Un solo orologio
  per tutte le animazioni della pagina (`animaDex()`), si ferma da solo; con «riduci movimento» si vede solo l'ultima immagine.
- **Gestionale**: sotto ogni battuta «🖼 Immagine o animazione…» (o «Sostituisci…»), anteprima animata con le miniature, durata, ripetizioni,
  «Togli l'immagine». Senza il file SQL il pulsante non c'è e il riquadro lo dice. I file caricati e poi non usati restano nell'archivio
  (pochi KB; si tolgono dal pannello di Supabase, Storage → dextera-dex).
- **Prove**: `node --test docs/dex/voce.test.mjs` (controlli dell'immagine, percorsi, sha256); SQL su PGlite (55 prove, anche 11 immagini
  rifiutate e l'archivio creato pubblico, 512 KB, senza SVG); gestionale con un finto Supabase (caricamento di 3 file in ordine numerico, nome
  = sha256 del contenuto, anteprima che si anima, durata non valida segnalata, salvataggio); app: scaricamento e copia (3 file), animazione
  nel fumetto dell'Universo, passaggio alla battuta con la posa e ritorno, immagini dalla copia senza rete. Niente su un telefono vero e
  niente caricamento sul vero Storage.
