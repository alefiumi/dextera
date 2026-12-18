# Corso Standard ABA dentro Dextera: piano del codice a fasi piccole

Scritto il 18/12/2026 (fase 0). Contenuti già approvati in questa cartella (`livello1.json`, `verbale.json`, `quantitativo.json`,
`logica.json`, `dati.json`; formato in `satelliti-proposta.md` e `carosello.py`). Le decisioni di struttura le prende la sessione
«Revisione pedagogica e UX» con l'autore; qui si decide solo **come** metterle in codice. Ogni fase si fa in una sessione sua, finisce con
un commit e un push (chiesti all'autore) e si prova da sola. Il SQL lo applica l'autore a mano, **dopo** aver pubblicato l'app compatibile.

## Che cosa c'è già (controllato il 18/12/2026)

- **Galassia `aba-test-docente`**: voce del catalogo nel database (`nodes`, ambito `catalogo`) con `ente: "001"` (ABA, dominio
  edu.aba2020.it), aperta dall'offerta «Test ammissione LUISS con Docente». I suoi nodi (ambito `aba-test-docente`) sono una copia del
  percorso LUISS: 1 corso (`luiss`, la materia comune di Dextera), 3 pianeti, 9 satelliti. Nessuna materia propria.
- **Galassia LUISS gratuita**: materia a quiz `luiss` in `content/mappa.json`, quesiti da `testi/luiss-*.json` → `content/luiss.json`
  (scritto da `luiss()` in `atlante/build/testi.py` con i campi in più `f`, `tb`, `t`, `ty`, `strategie`, `prove`). Non si tocca.
- **Contenuti ABA**: 5 sistemi (Livello 1: `aba-metodo`; Livello 2: `aba-verbale`, `aba-quantitativo`, `aba-logica`, `aba-dati`),
  11 pianeti, 41 satelliti, 463 voci `aba.<arg>.<nn>` (3, 4 o 5 opzioni; `ordine` = ordine fisso delle opzioni, come `f` di LUISS;
  `tabella` come `tb`), 240 quesiti LUISS riusati per id (`satellite.luiss`, oggi non messi in nessun passo), 191 schede di «Leggi e
  guarda» (11 `lunga`), `strategia` e `lezione` (1–20) per ogni satellite.
- **Che cosa manca nell'app**: blocco di un sistema dentro una galassia (oggi si blocca la galassia intera o un contenuto di Studia),
  calendario delle live, sblocco per data, carosello, video come scheda, reel, editor delle schede, permessi per queste parti.
- **Vincoli del gestionale già esistenti**: le materie e le domande «dell'ente» devono avere id `001-…` / `q.dx.001-…`
  (`private.con_ente`); gli id dei contenuti ABA sono `aba-…`: quindi diventano **materie di Dextera** (come `luiss`), modificabili
  dagli amministratori di Dextera. È in linea con la richiesta dell'autore (crea tutto il super amministratore, poi delega).
  `products.corso` sblocca un solo corso; il Livello 2 ne ha quattro.

## Decisioni (specifica, sezione 2, e registro del 17–18/12/2026, riassunti dalla revisione pedagogica)

- **Calendario per edizione**, non per galassia: ogni live ha data, ora, link e il file .ics. Date provvisorie: dalla seconda settimana di
  gennaio 2027, lunedì e mercoledì 15:30–17:30. Nel codice l'edizione è la **classe** (`dextera_classi`, già legata a offerta ed ente).
- **Sblocco per satellite**: passo 1 («Leggi e guarda») 2 giorni prima della sua live, passi 2–3 all'ora della live; chi si iscrive tardi
  trova aperto ciò che è già passato; lo staff dell'ente può aprire in anticipo.
- **«Leggi e guarda»** si segna «visto» e conta per l'attestato di frequenza (80%), ma non blocca i passi.
- **Prove della galassia**: diagnostico (comune, anche a chi ha solo il Livello 2), simulazione 1, simulazione 2 (senza probabilità),
  prova finale; le simulazioni solo su argomenti già fatti. Oggi esiste solo il diagnostico: le altre tre aspettano i contenuti.
- **Acquisto**: il Livello 2 è l'offerta che esiste già («Test ammissione LUISS con Docente»); il Livello 1 (🧠 Metodo di studio e memoria)
  si vende a parte come aggiunta della stessa galassia. «Come si usa Dextera» sta nel primo satellite del Livello 2.
- Quesiti da 3 a 5 opzioni; i quesiti di valutazione seguono il criterio del docente (la LUISS libera no); limite di 11 corsi in `testi.py`.

- **Quesiti LUISS riusati** (`satellite.luiss`): quelli che nella LUISS erano nel passo 3 vanno nel passo 3, gli altri nel passo 2
  (deciso dalla revisione pedagogica il 18/12/2026).

- **Protezione dei contenuti a pagamento** (scelta dell'autore del 18/12/2026, «Solo live e video»): sul server si proteggono solo link
  delle live, registrazioni e video (li vede solo chi ha l'accesso). Schede e quesiti, anche del Livello 1, vanno in file pubblici come la
  LUISS (`content/aba.json`); l'app mostra chiusi i sistemi non comprati. Niente archivio privato; `docs/corso-standard-aba` resta.

## Fasi

Ogni fase: **file e tabelle**, **SQL**, **studente**, **gestionale**, **prova**. Dopo ogni fase si aggiorna `CLAUDE.md` (sezione
«Corso Standard ABA») e la riga «Prove da fare».

### Fase 1 – Import dei contenuti (niente SQL)
- **File**: `atlante/build/importa_aba.py` (nuovo: legge i 5 .json di questa cartella e scrive `testi/aba-*.json` nel formato di
  `testi/luiss-*.json`, con `leggi` e `strategia` per satellite); `atlante/build/testi.py` (funzione `aba()` sul modello di `luiss()`,
  scrive `content/aba.json`: quesiti, passi, `leggi`, `strategie`, `prove.partenza` = i 50 `q.luiss.dt.*`; 5 opzioni ammesse; i quesiti
  riusati restano `q.luiss.*` e non si copiano); `content/mappa.json` (5 corsi a quiz `quiz: "aba"`, id dei sistemi del file, `bozza`);
  colori di altri 5 corsi in `COLORI` (`js/logo.js`), `SUNS`/`PCS` (`js/path.js`) e controllo «≤ N corsi» di `testi.py`; file
  `dextera-galassie` generato per i nodi del percorso `aba-test-docente` (5 sistemi, pianeti, satelliti con i passi), da importare dal
  gestionale con «⬆ Importa galassie… → Sostituisci» (toglie la copia di LUISS); `content/index.json` (`files`, versione), `app_min`.
  `revisione/revisione.js`: tipo `aba-*` in `TIPI`.
- **Studente**: dopo la pubblicazione della struttura, la galassia ABA mostra i 5 sistemi con pianeti, satelliti, passi 1–3 e
  quesiti (tabelle, ordine fisso, trappola, strategia) e il test di partenza. «Leggi e guarda» per ora come riquadro semplice (testo
  delle schede uno sotto l'altro, come la strategia). Niente blocchi: chi apre la galassia vede tutto.
- **Gestionale**: Struttura → Galassie → `aba-test-docente` mostra i nuovi sistemi; Domande e casi mostra i quesiti `aba.*`.
- **Prova**: `python3 atlante/build/testi.py` senza errori; prova in Chrome (`aba.mjs` nelle note): galassia, un satellite per sistema,
  un quesito con tabella e uno con 5 opzioni, test di partenza; la galassia LUISS gratuita invariata (stessi conteggi). Pagina di
  revisione con le voci ABA.

### Fase 2 – Livello 1 venduto come aggiunta della galassia
- **File e tabelle**: il Livello 2 resta l'offerta che c'è già (apre la galassia `aba-test-docente`). Per il Livello 1: campo
  `corsi_a_pagamento` nella voce del catalogo della galassia (qui `["aba-metodo"]`), `products.corsi text[]` (`corso` resta) e
  `dextera_miei_corsi_sbloccati()` (con il ponte in `interno`); `js/percorso.js` (sistema bloccato), `js/path.js` (lucchetto sul sistema
  e scheda «Il Livello 1 si acquista a parte» con «Acquista» o «Chiedi l'iscrizione» dell'offerta del Livello 1), `js/acquisti.js`.
- **SQL**: `2027xxxx_dextera_corsi_prodotto.sql` (colonna, funzione, controlli di `nodo_campi`).
- **Studente**: con il solo Livello 2 vede 🧠 col lucchetto e l'invito ad aggiungerlo; il diagnostico è aperto a tutti quelli che vedono
  la galassia. Lo staff vede tutto.
- **Gestionale**: 🏷 Prodotti con «Sblocca i sistemi» (più scelte); in Universo → «A chi si offre…» della galassia la spunta «a pagamento
  a parte» per sistema; offerta «Livello 1» dell'ente 001 con quel prodotto.
- **Prova**: PGlite (`corsi_prodotto_rls.mjs`: con e senza accesso, scaduto, staff); Chrome con un finto Supabase (solo L2, L2 + L1,
  ospite); senza il file SQL l'app si comporta come in fase 1.

### Fase 3 – Calendario: dati e gestionale
- **File e tabelle**: tabella `dextera_lezioni` (classe, numero 1–20, titolo, inizio, durata, `link_live`, `link_registrazione`,
  `registrazione_il`, nota); funzioni `dextera_admin_lezioni*` (super amministratore, poi chi avrà il permesso in fase 9) e
  `dextera_mio_calendario()` (solo le classi della persona; il link della live solo da 30 minuti prima alla fine, la registrazione solo
  dopo); promemoria con pg_cron il giorno prima e un'ora prima (`private.notifica`). `admin/calendario.js` (nuovo).
- **SQL**: `2027xxxx_dextera_calendario.sql`.
- **Studente**: niente ancora (la vista arriva in fase 4); le notifiche dei promemoria sì.
- **Gestionale**: voce «📅 Calendario» (gruppo Universo): scelta della classe, le 20 lezioni (o solo quelle del livello), data e ora,
  link, registrazione dopo la lezione; «Copia da un'altra classe» spostando le date; «Apri in anticipo» per un satellite (staff dell'ente, colonna `aperto_dal`); CSV.
- **Prova**: PGlite (`calendario_rls.mjs`: chi vede che cosa e quando, link nascosti prima del tempo); Chrome sul gestionale.

### Fase 4 – Calendario nell'app e sblocco per data (niente SQL)
- **File**: `js/calendario.js` (nuovo: legge `dextera_mio_calendario`, copia in `dextera-calendario` per l'uso offline senza i link),
  `js/percorso.js` (un satellite con `lezione` è chiuso finché la regola di `regole.json` → `calendario` non lo apre; pianeti e sistemi
  seguono i loro satelliti; passo 1 due giorni prima, passi 2–3 all'ora della live; chi si iscrive tardi trova aperto il passato), `js/path.js` (riquadro «Prossima
  lezione» nella galassia con data, ora, «Collegati» quando è il momento, «Guarda la registrazione», «Aggiungi al calendario» (.ics generato nell'app); lucchetto con «Si apre il 12/03»).
- **Studente**: calendario delle sue lezioni, link al momento giusto, registrazione dopo; satelliti che si aprono da soli alla data.
- **Gestionale**: niente di nuovo.
- **Prova**: Chrome con un finto Supabase e l'orologio spostato (prima, durante e dopo la live; offline con la copia).

### Fase 5 – Carosello «Leggi e guarda» (niente SQL)
- **File**: `js/carosello.js` (nuovo, riutilizzabile in ogni galassia: riceve le schede di un satellite), `js/path.js` (pulsante
  «📖 Leggi e guarda» nel satellite), stile in fondo a `css/style.css`. Scheda breve o `lunga` (scorre dentro, senza spezzarsi).
- **Studente**: schede in orizzontale, una idea per scheda; barra di avanzamento e «4 di 9»; tocco a destra e sinistra e swipe; indice
  per saltare; frecce e tastiera sul computer; ultima scheda con la registrazione della lezione (da fase 4) e «Inizia il passo 1». Arrivati in fondo il «Leggi e guarda» si segna visto (`S.visti`, sincronizzato in fase 10 per l'attestato).
  Accessibilità: testo in `rem` che segue le dimensioni del sistema, niente animazioni con «riduci movimento», `aria-roledescription`
  «scheda» e «4 di 9» letto dagli screen reader, fuoco sul titolo a ogni cambio. Nessun XP. I quesiti dei passi restano uno alla volta.
- **Gestionale**: niente.
- **Prova**: Chrome a 375×812 e 1280×800 (swipe emulato, tastiera, indice, scheda lunga che scorre, riduci movimento, zoom del testo 200%).

### Fase 6 – Editor delle schede nel gestionale
- **File e tabelle**: righe della bozza della struttura: campo `leggi` dei satelliti (schede `{titolo, testo, lunga, misura}`, `misura`
  piccolo/medio/grande) e `strategia`; `private.nodo_campi`/`nodo_valido` con il ramo nuovo; `js/struttura.js` e
  `atlante/build/importa_struttura.py` (riportano le schede in `testi/aba-*.json`, stato «corretto»); `admin/schede.js` (nuovo).
- **SQL**: `2027xxxx_dextera_schede.sql` (solo controlli di `nodes`).
- **Studente**: vede le schede corrette dopo «Pubblica», senza rilascio dell'app.
- **Gestionale**: Struttura → satellite → «📖 Leggi e guarda»: elenco delle schede (aggiungi, sposta, togli), barra di formattazione
  (grassetto, corsivo, elenchi: `js/studia-testo.js`), misura del carattere, anteprima come sul telefono, contatore delle parole con
  l'avviso sopra 70 (60 consigliate) e oltre 10 schede. Vale per qualunque satellite di qualunque galassia.
- **Prova**: PGlite (campi ammessi, troppe schede, HTML rifiutato); Chrome (modifica, pubblica, app che la mostra).

### Fase 7 – Video come scheda e domanda sul video
- **File e tabelle**: scheda `{tipo: 'video', yt, titolo, sottotitoli, domanda?}`; per i video a pagamento l'id YouTube arriva dal
  server (`study_items` di tipo video legati al satellite, già protetti da `private.sbloccato`), non dal file; `js/carosello.js`.
- **SQL**: nessuno se bastano `study_items` (decidere nella fase; altrimenti un campo `scheda` in `study_items`).
- **Studente**: il lettore si carica solo al tocco (regola dei cookie del 17/12), niente audio automatico, pausa quando si cambia scheda,
  sottotitoli accesi (`cc_load_policy`), mai avanzamento automatico; dopo il video una scheda con la domanda (la risposta dà XP come le
  altre risposte; il video no).
- **Gestionale**: nell'editor delle schede «＋ Video» (indirizzo YouTube, anteprima, segno «visto» del docente come in Studia, domanda).
- **Prova**: Chrome (nessuna richiesta a YouTube prima del tocco, pausa al cambio scheda, domanda, XP solo dalla risposta).

### Fase 8 – Reel verticali
- **File e tabelle**: tabella `dextera_reel` (galassia, nodo, YouTube id, inizio e fine in secondi, 1–3 minuti, titolo, domanda
  facoltativa, attivo, ordine, visto dal docente) e interruttore per galassia; `dextera_reel(galassia)` dà solo i reel dei nodi sbloccati
  (prodotto della fase 2 e data della fase 4); `js/reel.js` (nuovo, riutilizzabile), `admin/reel.js` (nuovo).
- **SQL**: `2027xxxx_dextera_reel.sql`.
- **Studente**: pulsante «🎬 Reel» nella galassia se acceso: video verticali a scorrimento, in cima quelli degli argomenti da ripassare
  oggi (`daily()` del ripasso), cartello finale «Hai visto tutti i video sbloccati», nessuna ripetizione infinita; domanda facoltativa
  dopo il video; niente XP per guardare.
- **Gestionale**: «🎬 Reel» (accendi per galassia, aggiungi con indirizzo e minuto di inizio e fine, collega al satellite, domanda).
- **Prova**: PGlite (solo sbloccati); Chrome a 375×812 (scorrimento, cartello finale, ordine con il ripasso, riduci movimento).

### Fase 9 – Permessi per ruolo e per ente
- **File e tabelle**: permessi nuovi `calendario`, `schede`, `reel` in `dextera_ruoli.permessi` e `private.ente_ruolo_puo` (oggi solo
  il super amministratore li ha); voci del menu in `private.gestionale_voci()` e `admin/permessi.js`; le funzioni delle fasi 3, 6, 8
  controllano il permesso (per l'ente solo sulle sue classi e galassie).
- **SQL**: `2027xxxx_dextera_permessi_corso.sql`.
- **Studente**: niente.
- **Gestionale**: in «🔐 Ruoli e permessi» il super amministratore dà calendario, schede e reel a un ruolo di Dextera o dell'ente
  (es. il docente di ABA gestisce link e registrazioni della sua classe).
- **Prova**: PGlite (chi può e chi no, ente diverso rifiutato); Chrome sul menu per ruolo.

### Fase 10 – «Visto» sul server e attestato di frequenza all'80%
- **File e tabelle**: tabella `dextera_visti` (persona, galassia, satellite, quando) inviata dall'app; nelle proposte di attestato
  (`dextera_admin_attestati`) la frequenza = «Leggi e guarda» visti sui satelliti già aperti; soglia 80% in `regole.json`.
- **SQL**: `2027xxxx_dextera_visti.sql`. **Studente**: in Profilo la frequenza del corso. **Gestionale**: 🏅 Attestati propone chi ha l'80%.
- **Prova**: PGlite e Chrome.

### Fase 11 – Prove della galassia (quando ci sono i contenuti)
- Simulazione 1, simulazione 2 e prova finale nel motore delle prove di LUISS (`js/ammissione.js`, voci in `prove`), aperte dopo la
  lezione dell'ultimo argomento che contengono. Si fa quando la revisione pedagogica le ha scritte.

### Fase 12 – Chiusura
- `privacy.html` (calendario e link delle live, reel su YouTube), `CLAUDE.md`, prova completa da studente con un account normale (L1,
  L2, calendario, carosello, reel), elenco delle «Prove da fare» per l'autore sull'app vera.

## Regole che valgono in ogni fase
Chiedere all'autore prima di ogni commit e push; mai committare `.DS_Store`; prima l'app, poi il SQL (e la blindatura: funzioni nuove in
`interno` con il ponte in `public`); interfaccia in italiano; i testi dell'AI restano «da verificare»; niente prezzi né concorrenti nei
contenuti; «Dextera non è prodotta né approvata da LUISS»; la galassia LUISS gratuita non cambia; nessun dato di BodyMania; nel frontend
solo la chiave pubblica; XP e serie solo dalle risposte. Ogni fase, finita, avvia la successiva in una sessione nuova (context `fresh`,
brief completo che rimanda a questo file).
