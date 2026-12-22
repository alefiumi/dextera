# Dextera – il percorso dell'anatomia

App web per studiare anatomia muscolo-scheletrica (pubblico: fisioterapisti e studenti) con un percorso guidato
stile Duolingo e il metodo bottom-up della 42: corso (sole) → pianeta (regione) → satellite (zona, è un progetto)
→ 6 passi (ossa, reperi, muscoli, connessioni, funzione, caso clinico). Nasce dal codice di BodyMania
(repository `alefiumi/bodymania`, ramo `pwa`: prima il commit e3e4b6f, poi unito fino all'app 63, commit ebf728d), che resta com'è
per i suoi utenti.

Specifica (regole e numeri): documento «Dextera – Specifica per il codice»
(https://claude.ai/artifact/1Zvq6SfQgEcVYbm3P7N5wC); motivazioni: https://claude.ai/artifact/8Jq6iojKUaU2JxDw6Hp57x.
Dove questo file e la specifica differiscono, vale la specifica.

## Regole di ingegneria, documentazione e test (obbligatorie per ogni modifica, dal 19/12/2026)
Valgono per ogni sessione e ogni modifica, insieme alle regole già scritte in questo file (versioni in `sw.js`, prefisso `dextera-`,
SQL applicato dall'autore dopo la pubblicazione, niente segreti). Documentazione tecnica: [`docs/README.md`](docs/README.md).

**Strumenti reali del repository** (controllati il 19/12/2026): sito statico, moduli ES senza framework né build, niente
`package.json`. Edge Functions in Deno (`supabase/functions/`), migrazioni SQL in `supabase/migrations/`. Prove: `make test`
(unità, integrazione, contenuti, e2e), `make test-unit`, `make test-integration` (più Deno se c'è), `make test-contenuti`,
`make test-edge` (Deno), `make test-e2e` (Chrome headless, si salta se manca), `make test-errors`; Node 20+. Prove delle RLS con
PGlite e prove di pagina con Chrome headless: quasi tutte nelle note delle sessioni; nel repository il caricatore
`tests/sql/carica.mjs` e `make test-sql` (PGlite da `PGLITE_DIR`, altrimenti si saltano). **Non ci sono** lint, typecheck
né CI (nessun `.github/`): il controllo minimo della sintassi è `node --check <file>.js` (per i moduli ES:
`node --input-type=module --check < file.js`) e `deno check` per le Edge Functions dove Deno c'è.

1. **Docblock nel codice.** Ogni funzione, metodo, classe, handler (eventi, API, Edge Function) e schema pubblico (formato di un
   JSON, contratto di una RPC) **creato o modificato** ha un docblock JSDoc/TSDoc che dice:
   - scopo e invarianti (cosa resta sempre vero);
   - `@param` con tipo e vincoli (formato, intervallo, nullo ammesso);
   - `@returns` (anche `Promise<…>` e la forma dell'oggetto);
   - `@throws` ed **effetti collaterali**: scritture su localStorage/Cache Storage, chiamate a Supabase (tabella o RPC), scritture
     sul database, chiamate esterne (Stripe, PayPal, Satispay, YouTube…), eventi del DOM, XP, padronanza, badge, notifiche.
   Niente commenti ovvi («incrementa i»). Se cambiano firma o logica, il docblock si aggiorna **nello stesso commit**. Nei file SQL
   ogni funzione nuova ha un commento in testa con lo stesso contenuto (chi può chiamarla, controlli, tabelle scritte, hint d'errore).
2. **Documentazione in `docs/` (Docs-as-Code)**, aggiornata nella stessa modifica quando cambiano:
   - enti, domini propri, marchio per ente → `docs/multi-tenancy-domains.md`;
   - schema del database, migrazioni, RLS, `pg_cron` → `docs/database.md`;
   - Edge Functions, RPC usate dall'app, webhook, autenticazione → `docs/api.md`;
   - XP, livelli, serie, padronanza, badge, casate, classifiche → `docs/gamification.md`;
   - decisioni architetturali → un ADR in `docs/adr/YYYY-MM-DD-titolo.md` (modello `docs/adr/0001-template.md`);
   - architettura, sicurezza, test, operazioni → `docs/architecture.md`, `docs/security-privacy.md`, `docs/testing.md`,
     `docs/operations-runbook.md`.
   Ciò che non è ancora fatto o non si è potuto verificare si scrive **`TODO / DA VERIFICARE`**, mai come fatto. I documenti di
   dettaglio che ci sono già (`docs/errori.md`, `docs/pacchetti.md`, `docs/universo.md`, `docs/dex/`) si collegano e si aggiornano,
   non si riscrivono altrove. Questo file resta il diario dello stato; `docs/` descrive come funziona il sistema oggi.
3. **Test obbligatori**, con i comandi qui sopra:
   - ogni logica nuova ha una prova (unità, integrazione o e2e) e ogni bug corretto una prova di regressione che fallisce sul codice
     di prima;
   - prove esplicite, quando la modifica li tocca, su: **isolamento fra enti** (nessun dato di un ente visibile o scrivibile da un
     altro ente o da Dextera senza permesso: RLS e funzioni `security definer`), **risoluzione dei domini propri** con il ritorno a
     Dextera (dominio sconosciuto, ente archiviato, rete assente), **permessi per ruolo** (super, amministratore, segreteria,
     referente, amministrazione, LDM, collaboratore, docente, studente, anonimo);
   - una prova nuova che si può lanciare qui va in `tests/` ed entra in un target del `Makefile`; quelle che vogliono il database
     (PGlite) o il browser si scrivono in modo che si possano rilanciare e si dice dove sono.
4. **Chiusura di ogni task**: lanciare le verifiche pertinenti (`make test` e le prove della parte toccata; `node --check` sui file
   JS cambiati) e chiudere con un riepilogo compatto: file modificati e docblock scritti o aggiornati, file di `docs/` aggiornati,
   prove aggiunte ed eseguite con l'esito, rischi residui (cose non provate: telefono vero, Stripe/PayPal/Satispay veri, SQL non
   ancora applicato).

## Dove eravamo rimasti (aggiornato il 18/12/2026; ricordarlo all'autore quando si riprende il lavoro)
Stato al 18/12/2026: **Corso Standard ABA chiuso** (piano `docs/corso-standard-aba/piano-codice.md`): fasi 1–10 su main (v0.225.0–v0.234.0), fase 12 di chiusura come v0.235.0 (informativa del 18/12/2026, `PRIVACY_V='2026-12-18'`: tutti riaccettano al primo accesso) e **fase 11 come v0.236.0** (simulazione 1, simulazione 2 e prova finale composte con i quesiti già approvati, perché la revisione pedagogica non ha scritto prove a parte: l'autore ha detto «la revisione va bene, procedi»; da rileggere). **Dopo** (stesso giorno, chiesto dall'autore dopo aver importato la galassia): piano `docs/corso-standard-aba/piano-gamification-tracciamento.md` approvato, fasi G1–G5 (registro di ogni risposta e azione, anonimizzazione dopo 1 anno di inattività, badge di base degli enti, badge e titoli del corso nel file d'importazione, domande Likert e aperte). **G1 fatta come v0.237.0** (SQL `20270216090000_dextera_eventi.sql` da applicare dopo la pubblicazione; informativa «18/12/2026, seconda revisione», `PRIVACY_V='2026-12-18.2'`: tutti riaccettano). **G2 fatta come v0.238.0** (SQL `20270217090000_dextera_eventi_anon.sql`, da applicare dopo quello della G1: anonimizzazione dopo 1 anno, risposte una per una nel gestionale, statistiche per domanda). **G3 fatta come v0.239.0** (SQL `20270218090000_dextera_badge_tipi.sql`: tipi di traguardo nuovi e «🏅 Aggiungi i badge di base» nei badge dell'ente). **G4 fatta come v0.240.0** (SQL `20270219090000_dextera_badge_parametro.sql`: badge con il parametro; i 12 badge e titoli del corso e i 14 di base sono nel file d'importazione della galassia). **G5 fatta come v0.241.0** (SQL `20270220090000_dextera_domande_likert.sql`: domande Likert e aperte dopo i video, nei reel e come scheda a sé). Piano G1–G5 chiuso. **Editor delle galassie** (chiesto dall'autore il 18/12/2026, piano E1–E6 approvato): E1 fatta come v0.242.0, E2 come v0.243.0, E2b come v0.244.0 (SQL `20270221090000_dextera_editor_copie.sql` da applicare dopo la pubblicazione), E3 come v0.245.0, E4 come v0.246.0, E5 come v0.247.0, E6 come v0.248.0, piano chiuso (online v0.248.0, i tre file SQL applicati dall'autore il 18/12/2026; vedi la sezione «Editor delle galassie»). **Editor dei tipi di contenuto** (chiesto dall'autore il 18/12/2026, piano T1–T9 approvato): T1–T9 fatte come v0.249.0–v0.257.0,
piano chiuso, online (push del 18/12/2026, v0.257.0); i tre file SQL `20270224090000_dextera_editor_tipi.sql` (T4),
`20270225090000_dextera_quesiti_campi.sql` (T5) e `20270226090000_dextera_satellite_attivita.sql` (T6) applicati dall'autore il 19/12/2026;
vedi la sezione «Editor dei tipi di contenuto». **Editor delle galassie, seconda passata** (19/12/2026): U1 (v0.258.0), U2 (v0.259.0), U3 (v0.260.0), niente SQL, vedi la sezione.
**Giochi del percorso LUISS** (19/12/2026, piano `docs/giochi-luiss/piano.md` approvato): fase 1 fatta e pubblicata come v0.263.0 (layout comune, «Escludi», cronometro, Vero, falso o non ricavabile; SQL `20270227090000_dextera_giochi_luiss.sql` da applicare, poi caricare il pacchetto `docs/giochi-luiss/pacchetti/luiss-vero-falso.zip`); fase 2 fatta e pubblicata come v0.264.0 («Leggi il grafico», niente SQL, pacchetto `luiss-leggi-grafico.zip`); fase 3 fatta e pubblicata come v0.265.0 («Smonta il «se… allora»», niente SQL, pacchetto `luiss-se-allora.zip`); fase 4 fatta e pubblicata come v0.266.0 («Calcolo a mente», niente SQL, pacchetto `luiss-calcolo.zip`); fase 5 fatta e pubblicata come v0.267.0 («Metti in fila», niente SQL, pacchetto `luiss-metti-in-fila.zip`); fase 6 fatta e pubblicata come v0.268.0 («Trova l'errore», niente SQL, pacchetto `luiss-trova-errore.zip`): piano chiuso, vedi la sezione.
**Registro delle risposte, ente solo per i membri** (19/12/2026, correzione di sicurezza G1/G2): `dextera_eventi.ente` lo scriveva l'app e chiunque poteva falsare le «Risposte per domanda» di un altro ente; SQL `20270302090000_dextera_eventi_ente_membri.sql` (pubblicato su main e applicato dall'autore il 19/12/2026: nessun evento con l'ente di un non membro; niente app nuova): il trigger azzera l'ente dei non membri (anche staff non membro), pulizia una volta degli eventi già salvati (anche degli anonimi), statistiche per ente solo dagli eventi personali dei membri di oggi più gli anonimi. Prova `tests/sql/eventi-ente.test.mjs` con il caricatore PGlite `tests/sql/carica.mjs` (`make test-sql`, `PGLITE_DIR=<cartella con node_modules/@electric-sql/pglite>`). Nello stesso lavoro unito il ramo `docs/setup-standards-and-tech-docs` (regole di ingegneria, `docs/`, docblock).
**Classi del docente in `interno`** (20/12/2026, chat principale): il Security Advisor segnalava `public.dextera_classi_docente()` (security definer esposta,
avviso 0029); SQL `20270304100000_dextera_classi_docente_interno.sql` (**da applicare**, l'app non cambia) la sposta in `interno` con il ponte invoker,
prova PGlite `tests/sql/classi-docente.test.mjs`. Le prove SQL girano solo con `PGLITE_DIR` (senza, `make test` le salta in silenzio).
**Capire prima di memorizzare** (19/12/2026, approvata dall'autore, piano `docs/capire-memorizzare/piano.md`): fasi 1–3 fatte e pubblicate su main il 20/12/2026
(commit 0924b71): v0.274.0 «Prova a ricostruirlo a mente» (niente SQL), v0.275.0 voci «dato da ricordare» (SQL `20270303100000_dextera_dati_ricordare.sql`),
v0.276.0 immagine dello studente (SQL `20270303110000_dextera_immagini.sql`, informativa del 19/12/2026, `PRIVACY_V='2026-12-19'`: tutti riaccettano). I due file SQL sono applicati dall'autore il 20/12/2026 (funzioni e tabella con RLS controllate nel database).
Contenuti 60, `regole.json` v12 (sezione `ricostruisci`): versioni da sistemare al commit con la sessione del Livello 1 senza docente. Fasi 4–6 da fare.
Vedi la sezione «Capire prima di memorizzare».
**Gestione centralizzata degli errori** (19/12/2026, chiesta dall'autore dopo «number 10 is not iterable» con `luiss-calcolo.zip`): fatta come v0.269.0, niente SQL, vedi la sezione «Gestione degli errori»; `dextera-admin-account` da ripubblicare.
**Pannello delle galassie e negozio** (19/12/2026, approvato dall'autore con la revisione pedagogica, piano `docs/pannello-negozio/piano.md`): fase 1 (pannello) fatta come v0.270.0, SQL `20270228090000_dextera_pannello.sql` da applicare dopo la pubblicazione; fase 2 (negozio con le sezioni) fatta come v0.271.0, SQL `20270301090000_dextera_negozio.sql` da applicare dopo quello della fase 1; fase 3 (scambio di prodotti tra Dextera ed enti) ferma in attesa di Stripe Connect e del contratto. Vedi la sezione «Pannello delle galassie».
**Revisione dei distrattori del corso «Test di ammissione LUISS con Docente»** (notte del 19/12/2026, chiesta dall'autore, contenuti 58):
159 quesiti su 783 con distrattori nuovi (11 brani, 11 numeri, 16 logica, 5 Test di partenza della LUISS; 82 Livello 1, 17 verbale, 17
quantitativo del corso ABA), solo opzioni sbagliate, trappole e spiegazioni; risposta giusta, numero di opzioni e ordine fissi invariati;
non toccati i quesiti delle slide e dei file del docente (fonte «lezione»/«file 02») né i formati fissi (vero/falso/non ricavabile,
valutazioni). Riepilogo per il docente con i quesiti deboli da decidere: `luiss-rev/RIEPILOGO-docente.md` nelle note della sessione
`local_0ab77b4c-…` (regole in `BRIEF.md`, controllo `controlla.py`). **Attenzione**: il 19/12/2026 `edu.aba2020.it` serviva ancora la
v0.236.0 (contenuti 57) mentre GitHub Pages la v0.259.0: la copia Git di Plesk del provider non si aggiorna più (controllare
nell'estensione Git di Plesk: aggiornamento automatico, errori dell'ultimo pull). Controllato nel database (18/12/2026, in sola lettura): i file SQL delle fasi 2–10 risultano già applicati; la galassia `aba-test-docente` nella bozza ha ancora i 13 nodi della copia LUISS (l'importazione della fase 1 non è fatta); nessuna lezione nel calendario, nessun reel né video delle schede; un prodotto con «Sblocca i sistemi». Le prove sull'app vera sono nell'elenco ordinato qui sotto. Stato al 17/12/2026: online v0.224.0; tutti i file SQL fino a `20270208090000_dextera_satispay.sql` risultano applicati (controllato nel
database); Edge Functions di Stripe, PayPal e Satispay pubblicate. «Acquista» dal dominio dell'ente (edu.aba2020.it) provato dall'autore: funziona.

**Prove da fare (solo l'autore, sull'app vera; togliere le voci man mano che le conferma)**
- **Corso Standard ABA, in quest'ordine** (fasi 1–10 e 12, v0.225.0–v0.235.0). File SQL, dopo la pubblicazione e uno dopo l'altro (al
  18/12/2026 risultano già applicati tutti; se se ne riesegue uno, rieseguire anche i successivi): 1) `20270209090000_dextera_corsi_prodotto.sql`
  (fase 2), 2) `20270210090000_dextera_calendario.sql` (fase 3), 3) `20270211090000_dextera_schede.sql` (fase 6), 4)
  `20270212090000_dextera_video_schede.sql` (fase 7), 5) `20270213090000_dextera_reel.sql` (fase 8), 6) `20270214090000_dextera_permessi_corso.sql`
  (fase 9), 7) `20270215090000_dextera_visti.sql` (fase 10). Le fasi 1, 4, 5 e 12 non hanno SQL. Poi, sull'app vera:
  1. **Galassia** (fase 1): gestionale → Struttura → «⬆ Importa galassie…» con `docs/corso-standard-aba/dextera-galassie-aba-test-docente.json` →
     «Sostituisci quella che c'è» → «Pubblica». Da un membro di ABA la galassia mostra i 5 sistemi; il Test di partenza c'è.
  2. **Livello 1 a parte** (fase 2): 🏷 Prodotti → il prodotto del Livello 1 con «Sblocca i sistemi» → 🧠; offerta «Livello 1» dell'ente 001 con
     quel prodotto; Universo → `aba-test-docente` → «a pagamento a parte» su 🧠 → «Pubblica». Da un account con il solo Livello 2: 🧠 col
     lucchetto e «Acquista»; dopo il pagamento si apre; da staff tutto aperto.
  3. **Permessi** (fase 9): 🔐 Ruoli e permessi → «Corso: calendario, schede e reel»: 📅 al «Docente», 🎬 e 📖 al «Referente» (o come si decide).
  4. **Calendario** (fase 3): 📅 Calendario → una classe dell'edizione → le 20 lezioni (data, ora, link); «Copia da un'altra classe», «Apri in
     anticipo», CSV. Con il docente della classe: solo la sua classe. Prova del promemoria: una lezione tra poco più di un'ora → «Tra poco la
     lezione…» (pg_cron ogni 10 minuti; il giorno prima dalle 9).
  5. **Calendario nell'app** (fase 4), con un account studente della classe: una lezione tra 3 giorni → riquadro «Prossima lezione dal vivo»,
     «🗓 Aggiungi al calendario» (il .ics si apre nel Calendario dell'iPhone?), satellite chiuso con «Si apre il …»; il giorno prima si apre il
     passo 1; 30 minuti prima «Collegati»; dopo la fine «Guarda la registrazione»; «Apri in anticipo» apre; da staff e docente nessun blocco.
     Attenzione: una lezione non inserita nel calendario resta aperta a tutti.
  6. **Schede** (fase 6): Struttura → Mappa dei corsi (o 📖 Schede per il referente) → un satellite ABA → «📖 Leggi e guarda»: testo, misura
     «Grande», sposta e aggiungi, strategia, «Salva nella bozza», «Pubblica»; sull'iPhone le schede nuove; poi «Come nei file».
  7. **Carosello** (fase 5), sull'iPhone: swipe, tocco sulle due metà, «☰ Indice», scheda lunga che scorre, testo più grande con le Dimensioni
     testo di iOS, in fondo «Inizia il passo 1» e «Guarda la registrazione», poi «✓ letto».
  8. **Video delle schede** (fase 7): «＋ Video» con indirizzo YouTube, «Video riservato», domanda, «✔ Ho visto il video», «Attivo», «Pubblica».
     Sull'iPhone nessun lettore finché non si tocca «Guarda il video», ▶ con i sottotitoli, si ferma cambiando scheda, +10 XP la prima risposta
     giusta; senza l'accesso il lucchetto. Per il Livello 2 l'offerta deve avere un prodotto con «Sblocca i sistemi» (i 4 sistemi), oppure il
     video si lascia non riservato.
  9. **Reel** (fase 8): 🎬 Reel → `aba-test-docente` → «Accendi i reel», un reel (anche /shorts/, 1–3 minuti, satellite, domanda), «✔ Ho visto
     il video», «Attiva». Sull'iPhone «🎬 Reel» nella galassia: scorrimento verticale, solo il tratto scelto, si ferma scorrendo via, cartello
     finale; con una lezione futura il reel del suo satellite non c'è finché la lezione non comincia; con il solo Livello 2 niente reel del 🧠.
  10. **Frequenza** (fase 10): leggere fino in fondo «Leggi e guarda» di un satellite aperto → Profilo «Frequenza del corso»; su un secondo
      dispositivo torna «✓ letto»; 🏅 Attestati → colonna «Frequenza» (serve un'iscrizione attiva all'offerta della galassia), «Solo chi ha
      almeno l'80%»; «Scarica i miei dati» con `leggi_e_guarda_visti` e `calendario_delle_lezioni` (senza link).
  11. **Informativa** (fase 12): al primo accesso dopo la v0.235.0 compare «Informativa e termini sono cambiati» (anche sull'app installata,
      tornando in primo piano); accettata, non ricompare.
  12. **Prove della galassia** (fase 11, v0.236.0, niente SQL): con un account studente della classe, nel riquadro di un sistema ABA, prima della
      fine della lezione 16 «🔒 Simulazione 1 · Si apre alla fine della lezione dal vivo 16, il …»; dopo, «Inizia la prova», 50 quesiti, resoconto
      per area con «Studia …»; simulazione 2 dopo la lezione 19, prova finale dopo la lezione 20 («Apri in anticipo» della lezione apre anche la
      prova). Rileggere le tre prove (`docs/corso-standard-aba/prove.json`).
  13. **Registro delle risposte** (G1, v0.237.0): applicare `20270216090000_dextera_eventi.sql` dopo la pubblicazione; poi con un account
      studente rispondere a qualche domanda, fare il Test di partenza, aprire «Leggi e guarda» con il video e la domanda; nel SQL Editor
      `select verbo, attivita, oggetto, risultato from dextera_eventi order by quando desc limit 50;` mostra le risposte una per una.
  14. **Risposte nel gestionale** (G2, v0.238.0): applicare `20270217090000_dextera_eventi_anon.sql` dopo quello della G1; Utenti → scheda dello
      studente → «🧾 Risposte e attività» → «Mostra le risposte» (filtri, «Mostra altri 300», CSV); dal referente di ABA la stessa sezione nella
      scheda dello studente dell'ente (solo eventi dell'ente); nel cruscotto dell'ente «Risposte per domanda» compare quando almeno 5 persone
      hanno risposto alla stessa domanda. Controllare che il pg_cron `dextera-eventi-anonimi` esista (`select * from cron.job`).
  15. **Badge di base dell'ente** (G3, v0.239.0): applicare `20270218090000_dextera_badge_tipi.sql`; ente ABA → 🏅 Badge → «🏅 Aggiungi i badge
      di base (14)»; con un account studente di ABA studiare 25 minuti di fila (pause sotto i 5 minuti) → «Concentrato»; leggere un «Leggi e
      guarda» fino in fondo, rispondere alla domanda di un video, aprire «Collegati» di una live: i conti salgono (Profilo → badge).
  16. **Badge del corso** (G4, v0.240.0): applicare `20270219090000_dextera_badge_parametro.sql` (dopo quello della G3); Struttura → «⬆ Importa
      galassie…» con `docs/corso-standard-aba/dextera-galassie-aba-test-docente.json`: il modulo dice «E 26 badge dell'ente 001 da creare o
      aggiornare» (12 del corso, 14 di base; quelli di base già creati con il pulsante non si doppiano); importato, ente ABA → 🏅 Badge li mostra
      con «Quale» (es. «Punti in una prova intera «finale» ≥ 35»). Con un account studente: finire il Test di partenza → «Punto di partenza».
  17. **Domande Likert e aperte** (G5, v0.241.0): applicare `20270220090000_dextera_domande_likert.sql`; 📖 Schede (o Struttura → «📖 Leggi e
      guarda») di un satellite ABA → «＋ Domanda» (Likert con le etichette, poi «Salva nella bozza» e «Pubblica»), e su un video «Domanda dopo il
      video» → «Risposta aperta»; nei 🎬 Reel «Tipo di domanda» → Likert. Sull'iPhone: 5 pulsanti con le etichette, la casella della risposta
      aperta (la tastiera non fa cambiare scheda), «Grazie: risposta salvata», nessun XP; nel gestionale la scheda dello studente → «🧾 Risposte
      e attività» mostra il numero scelto e il testo scritto.
- **Editor dei tipi di contenuto** (T1–T9, v0.249.0–v0.257.0; i tre file SQL applicati il 19/12/2026). Nel gestionale: 🪄 Editor delle galassie → «🧩 Tipi di contenuto» (19 tipi, nessuno «in arrivo»); un quesito LUISS con tabella e
  trappola cambiato e l'anteprima; «Vero, falso o non ricavabile»; un satellite → blocco «🎮 Attività» → «＋ 🎯 Trova sulla figura»,
  «Salva e pubblica» (copia o modifica se il satellite è in più galassie), «Pubblica…» della galassia; sull'iPhone il riquadro «🎮 Attività»
  nel satellite e il gioco nella Palestra. «🧊 Scegli sul modello 3D» con il dito (tocchi veri) e un «Grafico da esplorare» con i cursori.
  Staff di un ente con i contenuti: editor sulle sue galassie e «📄 Copia nella mia materia…». Reel e Studia dal pannello del satellite.
- **Editor delle galassie** (E1–E5, v0.242.0–v0.247.0): file SQL `20270221090000_dextera_editor_copie.sql`, `20270222090000_dextera_editor_galassie.sql` e `20270223090000_dextera_editor_conf.sql` applicati dall'autore il 18/12/2026 (online v0.248.0); dal super «⚙️ Impostazioni dell'editor» (spegnere un blocco, salvare, vederlo sparire dalla tavolozza di un docente); con un docente di una classe ABA: «🪄 Editor delle galassie» nel menu, solo la galassia della classe, «＋» e una scheda nuova, «Pubblica i contenuti»; gestionale →
  🪄 Editor delle galassie → un satellite usato anche in MCB → ✏️ Modifica → cambiare il nome → «Crea una copia per questa galassia»: in Elenco la copia
  al posto dell'originale, nella galassia MCB il nome di prima; poi «Pubblica…» e nell'app i passi già fatti risultano fatti anche nella copia.
  Ricordarsi di togliere dalla bozza le modifiche di prova prima di pubblicare una galassia vera.
- Pagamenti:
  1. Satispay in Sandbox: chiedere il codice di prova a Satispay, poi «Collega Satispay» e «Paga con Satispay» (passi sotto).
  2. PayPal in Sandbox: tutto pronto, manca solo la prova (passi sotto).
  3. Stripe dell'ente (v0.215.0): scheda ente → Incassi → «Collega Stripe» in prova, pagamento di un'offerta dell'ente dall'app (soldi
     sull'account dell'ente, con la commissione), «Aggiorna», poi «Scollega». Servono Connect attivo sull'account Stripe e i segreti
     `STRIPE_CONNECT_CLIENT_ID` e `STRIPE_CONNECT_WEBHOOK_SECRET` con l'endpoint del webhook Connect (l'AI non li può controllare).
  4. 🏷 Prodotti, sia di Dextera sia dell'ente.
- Contenuti dell'ente:
  5. 📚 Studia dell'ente (v0.212.0): un testo su LUISS per ABA lo vede un membro di ABA solo dentro quella galassia.
  6. Materie a quiz dell'ente (v0.213.0, v0.214.0): una materia con una domanda, la lezione nell'app, «Opzioni per domanda» e nel
     cruscotto «Domande più sbagliate».
  7. Quiz privati: «✏️ Scrivi un quiz» su una galassia riservata; lo vede un membro dell'ente e non un altro utente; «✏️ Modifica» → versione 1.1.0.
  8. Animazioni di DEX (v0.180.0) assegnate alla galassia LUISS («DEX ti accompagna»).
- Marchio, ricevute e attestati dell'ente:
  9. Il logo resta della dimensione scelta (anche nella schermata d'avvio), il colore funziona nel tema scuro, il marchio si vede solo
     nella galassia dell'ente (v0.177.1–v0.180.0).
  10. Intestazione e «Ricevuta di prova» in PDF; un pagamento registrato dal referente dà la ricevuta SIGLA-anno-0001; il collaboratore
      vede ma non registra.
  11. Attestato di un'offerta dell'ente con intestazione e firmatario dell'ente.
  12. Un referente o collaboratore vede in «Cosa studi?» solo le galassie del suo ente (v0.181.0).

**Lavori chiesti dall'autore il 15/12/2026 e non ancora iniziati** (dettagli in «Da fare» in fondo a questo file)
- ~~Accettazione di informativa e termini~~: verificata il 17/12 e corretta nella v0.221.0 (vedi le versioni).
- Giochi del percorso LUISS da completare (la priorità indicata dall'autore): in corso, piano `docs/giochi-luiss/piano.md`, fasi 1–6 (v0.263.0–v0.268.0) fatte, piano chiuso.
- Giochi su computer con la disposizione delle domande di anatomia (cosa guardare a sinistra, domanda e opzioni a destra).
- Informativa e regolamento per ogni ente.
- Centro di gestione dal fumetto di DEX, con il selettore a ruota.
- Un branch per ogni ente: prima valutare pro e contro.
- Solo se un ente lo chiede: dominio proprio (es. dextera.atm.it).

**Nomi a tema: decisione del 19/12/2026.** Resta l'opzione attuale: Universo = catalogo, Galassia = corso (percorso), poi sistema,
pianeta, satellite. Scartata per ora «galassia = ente, costellazione = corso».
- **Idea per un futuro molto prossimo, da rivalutare: il Multiverso.** Ogni fornitore diventa un universo (Universo Dextera, Universo ABA,
  Universo ATM…) con le sue galassie; sotto non cambia niente. Dextera sta al centro: tiene l'equilibrio e da lei nascono tutti gli altri
  universi (ispirazione dell'autore: la serie TV «Loki»; solo un riferimento interno, nell'app niente nomi né elementi della serie).
  Chi ha un solo universo non vede il multiverso; sul dominio di un ente si entra nel suo universo. Il multiverso si apre dal menu
  laterale delle galassie (in alto l'universo e la galassia attuali, poi gli altri universi, poi la vetrina). Nel gestionale gli
  «ammassi» dell'Universo (v0.260.0) diventerebbero gli universi. Si cambiano solo i testi, non gli identificatori.
- **Livello 1 (metodo di memoria) anche senza docente**, proposta del 19/12/2026 mandata alla revisione: stessi contenuti e due offerte
  (con docente: live da calendario e registrazione; senza docente: video brevi girati apposta di 3–8 minuti per satellite, sblocco
  all'avanzamento, ritmo consigliato con promemoria). Approvata dall'autore il 19/12/2026. **Fase di codice 1 fatta come v0.272.0** (PR
  alefiumi/dextera#2, unita in main il 20/12/2026): tipo di sblocco e regola della frequenza per offerta o per classe, SQL
  `20270303090000_dextera_sblocco_offerta.sql` applicato dall'autore il 20/12/2026 (colonne e funzioni controllate nel database); vedi la sezione «Sblocco per offerta o classe».
  Prova sull'app vera (solo l'autore): gestionale → ente ABA → 🎓 Offerte → «Livello 1 senza docente» (stesso prodotto del Livello 1) →
  «Come si aprono i satelliti»: «Dopo il satellite precedente», frequenza «No»; con un account iscritto solo lì il 2° satellite del
  Livello 1 è chiuso («Si apre quando finisci «…»») finché il 1° non è acceso, e nel Profilo non c'è «Frequenza del corso».
  **Fase di codice 5 fatta come v0.277.0** (20/12/2026, non ancora pubblicata): giorni e ora di studio, promemoria nella campanella, ritmo
  consigliato di 2 satelliti a settimana; SQL `20270304090000_dextera_ritmo.sql` da applicare dopo la pubblicazione; informativa del
  20/12/2026 (`PRIVACY_V='2026-12-20'`: tutti riaccettano). Vedi la sezione «Giorni e ora di studio, ritmo consigliato». Prova sull'app vera
  (solo l'autore): con l'account iscritto a «Livello 1 senza docente», in Galassia «Quando studi?» → un giorno (oggi) e un'ora appena passata
  → Salva; riaprendo l'app compare «È l'ora di studiare» nella campanella; il riquadro dice «questa settimana k su 2»; su un secondo
  dispositivo la scelta c'è (dopo il file SQL); «Scarica i miei dati» ha `giorni_e_ora_di_studio`.

## Prove da fare (ricordarle all'autore all'inizio di ogni lavoro sui pagamenti)
- **PayPal degli enti (v0.219.0, 17/12/2026): mai provato con PayPal vero.** L'autore ha scelto di non provarlo subito: va ricordato.
  Prima della prova: pubblicare le Edge Functions `dextera-paypal-connect`, `dextera-paypal-checkout` e `dextera-paypal-webhook`
  (quest'ultima senza il controllo del token), mettere fra i segreti delle Edge Functions `PAYPAL_CHIAVE` (32 byte in base64, per esempio
  `openssl rand -base64 32`; se cambia, ogni ente deve ricollegare PayPal) e applicare `20270207090000_dextera_paypal.sql`.
  Prova in Sandbox con il pagamento online di Dextera in «prova»: su developer.paypal.com (conto dell'ente o di prova) creare un'app
  Sandbox; nel gestionale, ente → 🎓 Offerte → 💳 Metodi di pagamento: accendere PayPal e «Collega PayPal» con Client ID e Secret;
  un'offerta con PayPal; dall'app chiedere l'iscrizione scegliendo PayPal, farla confermare, «Paga con PayPal» con un conto personale
  Sandbox; controllare rata pagata e ricevuta; poi rimborso completo dal conto Sandbox dell'ente (la rata torna da pagare); poi chiudere
  la pagina di PayPal dopo l'approvazione senza tornare nell'app (deve pagare lo stesso con l'avviso CHECKOUT.ORDER.APPROVED); infine
  «Scollega PayPal». Provato solo con PayPal e Supabase finti (`supabase/functions/_shared/paypal.test.ts`) e con PGlite.
- **Satispay degli enti (v0.220.0, 17/12/2026): mai provato con Satispay vero.** Prima della prova: pubblicare `dextera-satispay-connect`,
  `dextera-satispay-checkout` e `dextera-satispay-webhook` (quest'ultima senza il controllo del token; usa lo stesso segreto `PAYPAL_CHIAVE`)
  e applicare `20270208090000_dextera_satispay.sql`. Per la Sandbox il codice di attivazione lo dà Satispay (richiesta dell'account di prova
  su satispay-sandbox.paperform.co); in Live si genera su business.satispay.com (negozio online «Sito e-commerce», 6 caratteri, vale una volta).
  Prova: nel gestionale accendere Satispay e «Collega Satispay» con il codice; offerta con Satispay; dall'app «Paga con Satispay» (pagina di
  Satispay: QR sul computer, app sul telefono); controllare rata pagata e ricevuta al ritorno e anche chiudendo la pagina senza tornare
  (avviso di Satispay); annullare un pagamento (resta da pagare). I rimborsi da Satispay Business non arrivano a Dextera (la rata si annulla a
  mano). Da controllare nella prova: che Satispay accetti la firma (intestazioni `Host`, `Date`, `Digest`) e l'indirizzo della pagina di
  pagamento in Sandbox (ammesso `https://*.online.satispay.com/`). Provato solo con Satispay e Supabase finti (`satispay.test.ts`) e PGlite.

## Decisioni prese
- **Frontend**: web app statica su GitHub Pages, repo `alefiumi/dextera` (indirizzo `alefiumi.github.io/dextera`).
  Niente framework finché non serve.
- **Stessa origine di BodyMania** (`alefiumi.github.io`): localStorage, sessionStorage e Cache Storage sono in comune
  tra le due app. Regola fissa: Dextera non legge, non scrive e non cancella mai dati di BodyMania.
  - Chiavi di memoria solo con prefisso `dextera-` (mai `bodymania-…` né `bm-…`).
  - Cache del service worker solo con prefisso `dextera-`; il service worker cancella solo cache `dextera-…`.
  - Sessione di Supabase in `dextera-auth` (`storageKey` in `js/account.js`): la chiave predefinita
    `sb-<progetto>-auth-token` è quella di BodyMania, quindi uscire da un'app non fa uscire dall'altra.
- **Backend**: lo stesso progetto Supabase di BodyMania e gli stessi account (`js/config.js` identico).
  Le funzioni nuove vanno in tabelle nuove; le tabelle esistenti non si modificano. RLS su ogni tabella.
  Gli indirizzi autorizzati (Redirect URLs, per Google e i link delle email) li aggiunge l'autore dal pannello.
- **Offline-first (PWA)**: punto fisso. Tutto si calcola sul telefono; partite e progressi vanno in coda e si inviano
  quando torna la rete. Solo classifiche e funzioni sociali richiedono la rete.
- **Dati anatomici verificabili** (sezione 12 della specifica): ogni dato sta in un file di dati in `testi/`, mai nel
  codice, con id stabile, fonte e stato di verifica. `content/` e `atlante/dati.json` sono generati dagli script e
  non si correggono mai a mano. I docenti dell'autore verificano dalla pagina `revisione/`.
- **Badge e trofei**: struttura compatibile con Open Badges (emittente, classe del badge, assegnazione).
- **Licenza** (03/12/2026): `LICENSE` «Tutti i diritti riservati» (codice, testi, quesiti, grafica, nome, musica), con le parti di terzi che
  restano con la loro licenza (derivati di Z-Anatomy CC BY-SA 4.0: `.glb`, `atlante/dati.json`, disegni e reperi 2D; three.js e supabase-js MIT).
  `README.md` breve; punto 6 dei Termini con la stessa regola. Un file nuovo di terzi va elencato in `LICENSE` e in `atlante/CREDITI.md`.
  Dal 03/12/2026 (v0.129.3, scelta dell'autore) `LICENSE` protegge anche il **metodo Dextera** (punto 2: struttura a universo e nomi a tema,
  percorso guidato, padronanza e ripasso a intervalli, meccaniche di gioco e di gruppo e la loro combinazione, «look and feel»), pensato per
  ogni materia (ingegneria, informatica, economia, giurisprudenza, design…), con il divieto di riprodurlo altrove e licenze su accordo scritto;
  stessa regola nel punto 6 dei Termini (impegno contrattuale di chi usa l'app) e nel README. Il diritto d'autore non protegge le idee in sé
  (solo la loro espressione): per una tutela più forte servono marchio registrato, deposito con data certa e consulenza di un legale.
- **Setup minimale**: `requisiti.txt` + `setup.sh`. Non aggiungere altri file di configurazione
  o documentazione senza motivo. Eccezione chiesta dall'autore (13/12/2026): `docs/dex/` con la specifica di DEX e DexAtlante.
  Altra eccezione chiesta dall'autore (19/12/2026): `Makefile`, `tests/` e `docs/errori.md` (gestione degli errori e prove).
- Lingua dell'interfaccia e dei contenuti: italiano. Telefono prima di tutto (iPhone, Safari), accessibilità WCAG 2.1 AA.

- **Nomi a tema** (decisi dall'autore il 03/12/2026): nell'app dello studente i nomi dello spazio, con il nome semplice vicino la
  prima volta e nell'`aria-label`; nel gestionale, nelle iscrizioni, nelle ricevute, negli attestati e nella privacy i nomi semplici.
  Gli identificatori del codice e del database non cambiano. Il gestionale ha il pulsante «📖 Glossario» sotto «❓ Guida» (`GLOSS` e
  `glossario()` in `admin/admin.js`: tenerlo uguale a questa tabella). Dalla v0.127.0 l'app usa Galassia e Sistema (prima «percorso» e «corso») e la scheda in basso si chiama **Universo** (id `path`, `#tab-path`); i badge di sempre (es. «Primo corso») restano come in `badge_classes`, in comune con BodyMania.

  | Nell'app (a tema) | Nome semplice (gestionale, documenti) | Nel codice | Esempi |
  |---|---|---|---|
  | Universo | Catalogo dei percorsi | `index.json` → `percorsi` | «Cosa studi?» |
  | Galassia | Percorso | percorso (`base`, `mcb`, `ucbm`, `luiss`) | Completo, MCB, Test UCBM, Test di ammissione LUISS |
  | Sistema | Materia | corso (`mappa.json`) | Neurologia, Patologia e clinica |
  | Pianeta | Unità | pianeta | Arto inferiore, Ortopedia e traumatologia |
  | Satellite | Argomento | satellite | Ginocchio, Fratture |
  | Passo | Attività | passo | Ossa, Reperi, Caso clinico |
  | Esame del pianeta | Verifica dell'unità | esame | 20 domande più un caso |
  | Satellite acceso | Argomento completato | `acceso` | tutti i passi fatti |
  | DexAtlante | Atlante anatomico | scheda `atlas`, `atlante/` | figura 2D e modello 3D (dal 13/12/2026, v0.133.0) |
  | DEX | Mascotte | `js/dex.js` | compagno di esplorazione (vedi «DEX e DexAtlante») |
  | Flotta | Comunità | `soc`, flotta | classifiche, casate, equipaggi |
  | Casata grande | Squadra dell'app | casata `app` | Nova, Pulsar, Quasar, Nebula |
  | Casata del percorso | Squadra del percorso | casata `base`/percorso | Osteon, Myon, Neuron, Cor |
  | Equipaggio | Gruppo di studio | crew | fino a 10 persone con un codice |
  | Stagione | Periodo di gara | stagione | di solito un mese |
  | Capo e vice | Rappresentanti eletti | capi | votati nella casata |
  | XP e livello | Punti e livello | xp | |
  | Serie 🔥 | Giorni di fila | streak | |
  | Maestria | Padronanza | mastery (0–3) | |

## Fasi (sezione 9 della specifica)
- **Fase 0 – Fondazione e contenuti verificabili** (in corso, niente SQL): nome, icone e manifest; chiavi e cache
  `dextera-`; barra a 4 schede; testi in `testi/`; `content/mappa.json`; pagina `revisione/`.
- Fase 1 – Percorso minimo (SQL: path_progress, dextera_settings, error_reports): online e SQL applicato il 18/11/2026.
- Fase 2 – Ripasso ed esame (SQL: review_items), in tre rilasci scelti dall'autore il 19/11/2026: 1) ripasso, luce dei satelliti,
  data d'esame (v0.76.0, vedi «Ripasso»); 2) esame del pianeta (v0.77.0, vedi «Esame del pianeta»); 3) Palestra con la figura per zone (v0.78.0, vedi «Palestra per zone»). Fasi 3–7: vedi la specifica.
- Fase 4 – Flotta (SQL: costellazioni, stagioni, equipaggi): v0.85.0, vedi «Flotta». File SQL applicato (verificato il 14/12/2026).
- Fase 5 – Profilo e competenze (SQL: righe in badge_classes, dextera_profili): v0.86.0, vedi «Profilo e competenze». Online e SQL applicato il 19/11/2026. Casata ed equipaggi nel Profilo: v0.87.0; obiettivo del giorno e date d'esame: v0.88.0.
- Fase 6 – Altri corsi e percorsi (SQL: dextera_studio): v0.89.0 (correzione v0.89.1), vedi «Altri corsi e percorsi». Online; SQL applicato di nuovo il 02/12/2026 (la tabella `dextera_studio` sul server mancava).
- Test UCBM, Biologia giocabile (nessun SQL): v0.90.0, vedi «Test UCBM». Chimica giocabile (solo contenuti); Fisica giocabile e simulazione completa: v0.90.1. Percorso UCBM con il solo Test e l'anatomia dentro Biologia (satelliti ospiti): v0.91.0, vedi «Satelliti ospiti».
- Più percorsi (SQL: colonna percorso, dextera_percorsi_xp): v0.92.0, vedi «Più percorsi». Online e SQL applicato il 20/11/2026.
- Casate su due livelli (SQL: dextera_casate, casate grandi e UCBM): v0.93.0, vedi «Casate su due livelli». Online e SQL applicato il 20/11/2026.
- Voto di capo e vice, annunci, banner (SQL: dextera_gruppi): v0.94.0, vedi «Pagina dei gruppi». Online e SQL applicato il 20/11/2026; l'autore è amministratore (`dextera_admin`).
  Supabase avvisa «tabelle senza RLS» e «operazioni distruttive»: falso allarme (RLS attivata in un ciclo `execute format`, i `drop … if exists` servono a rieseguire il file).
- Percorso MCB, primo rilascio (SQL: 4 righe in badge_classes, `20261129090000_dextera_mcb.sql`): v0.94.1, contenuti 34, vedi «Percorso MCB». Online e SQL applicato il 20/11/2026.
- Percorso MCB, rilascio 2: Patologia e clinica, corso a quiz (nessun SQL): v0.95.0, contenuti 35, vedi «Percorso MCB». Online il 20/11/2026.
- Percorso MCB: Cuore e vasi e Respiratorio interi (solo contenuti, `mcb.json` v3, contenuti 36), dopo l'unione con il programma della scuola dell'autore (specifica, sezione 2). Online il 20/11/2026.
- Percorso MCB: Patologia e clinica unita al programma della scuola, 6 pianeti e 26 satelliti (solo contenuti, `mcb.json` v4, `mappa.json` v7, contenuti 37). Online il 20/11/2026.
- Percorso MCB, rilascio 3: Terapie fisiche e rieducazione, corso a quiz (solo contenuti, `mcb.json` v5, `mappa.json` v8, contenuti 38).
- Percorso MCB, rilascio 4: Scienze di base e fisiologia, corso a quiz (solo contenuti, `mcb.json` v6, `mappa.json` v9, contenuti 40).
- Percorso MCB, rilascio 5: Igiene, sicurezza e professione, corso a quiz (solo contenuti, `mcb.json` v7, `mappa.json` v10, contenuti 42).
- Percorso MCB, rilascio 6: Altri apparati, corso a quiz (solo contenuti, `mcb.json` v8, `mappa.json` v11, contenuti 44). Online.
- Corso di neurologia: contenuti (primo rilascio) e corso giocabile (v0.81.0, vedi «Corso di neurologia giocabile»), Palestra sul cervello (v0.82.0), gioco 3D (v0.83.0).
- Fase 3 – Gestionale, in 5 rilasci scelti dall'autore il 25/11/2026 (specifica, sezione 11). Rilascio 1, utenti e segnalazioni (SQL: staff_role,
  dextera_admin_note, dextera_azzeramenti): v0.96.0, vedi «Gestionale». Online e SQL applicato il 30/11/2026.
  Rilascio 2, revisione online (SQL: staff_role.aree, content_reviews): v0.97.0, vedi «Revisione online». Online e SQL applicato (confermato dall'autore il 02/12/2026).
  Accesso degli account (SQL: dextera_admin_azioni): v0.98.0, vedi «Accesso degli account». Online e SQL applicato il 30/11/2026.
  Rilascio 3, regole e badge (SQL: dextera_regole_bozza, dextera_regole, righe `dx-…` in badge_classes): v0.99.0, vedi «Regole e badge». Online e SQL applicato il 30/11/2026.
  Rilascio 4, contenuti di studio spenti (SQL: dextera_studia_conf, products, study_items, entitlements): v0.100.0, vedi «Contenuti di studio». Online e SQL applicato il 30/11/2026.
  Rilascio 5, prima parte, struttura dei corsi e dei percorsi (SQL: nodes, releases): v0.101.0, vedi «Struttura dei corsi». Online e SQL applicato il 01/12/2026. Seconda parte, domande e casi clinici (SQL: controlli di nodes, nessuna tabella nuova): v0.102.0, vedi «Domande e casi». Online e SQL applicato il 01/12/2026.
  Domande del gestionale nella pagina di revisione (SQL: area «domande», `20261207090000_dextera_revisione_domande.sql`): online e SQL applicato il 01/12/2026.
- Tabellone e migliore della Flotta (SQL: colonne tipi e xp_tutto di fleet_days, dextera_azioni, `20261208090000_dextera_tabellone.sql`): v0.103.0, vedi «Tabellone». Online e SQL applicato il 01/12/2026.
- Migrazione da BodyMania (nessun SQL): v0.104.0, vedi «Migrazione da BodyMania»; in BodyMania l'invito a Dextera (app 64).
- Mappa del Percorso a galassia, navigabile con spostamento, zoom e pizzico (nessun SQL): v0.105.0, vedi «Mappa a galassia».
- Notifiche: campanella in alto e pagina delle notifiche, dall'app e dal server, messaggi dell'amministratore (SQL: dextera_notifiche, dextera_avvisi, `20261209090000_dextera_notifiche.sql`): v0.106.0, vedi «Notifiche». Online e SQL applicato il 01/12/2026.
- Notifiche a tendina, universo in 2D centrato, percorso in un menu a scomparsa (nessun SQL): v0.107.0, vedi «Notifiche» e «Mappa a galassia».
- Universo a galassia in 2D, numero delle notifiche in un cerchietto, «‹ Indietro» nelle lezioni, ritocchi grafici (nessun SQL): v0.108.0.
- Universo con tutti i sistemi in vista sul telefono, grafica della Palestra e del Profilo (nessun SQL): v0.109.0.
- Sistemi dell'universo più grandi sul telefono, grafica della Flotta (nessun SQL): v0.110.0.
- Reperi segnati sulla figura 2D, decorso dei muscoli, passaggio 2D ↔ 3D nelle schede di spiegazione e nell'Atlante 2D, grafica dell'Atlante (nessun SQL, contenuti 46): v0.111.0, vedi «Reperi e muscoli nel 2D».
- Grafica del Percorso e delle lezioni (nessun SQL): v0.112.0.
- Grafica della Palestra e del Profilo, seconda passata (nessun SQL): v0.113.0.
- Grafica della schermata di avvio (nessun SQL): v0.114.0.
- Musica e suoni, grafica della Flotta, seconda passata (nessun SQL): v0.115.0, vedi «Musica e suoni».
- Musica che non partiva su iPhone (nessun SQL): v0.115.1, vedi «Musica e suoni».
- Impostazioni e aiuto sotto ⚙️ (account, sfondo, musica, app, privacy, Aiuto anche senza account) e musica più leggera (nessun SQL): v0.116.0 (correzione delle colonne sul computer v0.116.1), vedi «Impostazioni e aiuto».
- Intestazione con l'anello dell'esperienza intorno alla foto e 🔥 ⭐ sotto il titolo, 🚀 e 🔖 sui corsi dell'universo (nessun SQL): v0.117.0, vedi «Intestazione e segni dei corsi».
- Mappa, reperi e zoom della figura (contenuti 48): barra sotto la mappa, briciole accorciate, reperi sulla superficie dell'osso e nelle viste di zona, figura che segue il riquadro, 3D dei reperi (nessun SQL): v0.117.2, vedi «Reperi sull'osso e zoom (v0.117.2)».
- Gestionale nuovo: cruscotto, utenti con filtri e CSV, casate assegnate dall'amministratore, stagioni decise dal gestionale, classi con docenti, registro, conteggio anonimo dei dispositivi, menu laterale (SQL: `20261210090000_dextera_gestionale2.sql`): v0.118.0, vedi «Gestionale nuovo». Online e SQL applicato il 02/12/2026; le funzioni non falliscono se manca `dextera_studio` (`private.studio_percorsi()`).
- Tour a fumetti dell'app e guida del gestionale (nessun SQL): v0.119.0, vedi «Tour e guida». Riquadro Account delle Impostazioni senza l'email ripetuta, con «✅ Google collegato» allineato e staccato dal riquadro dell'amministrazione (v0.119.1).
- Blindatura (SQL: schema `interno`, funzioni ponte, regole che negano tutto, tetto al contatore; `20261211090000_dextera_blindatura.sql`) e CSP nella pagina `revisione/`; controllo anti-robot Turnstile (v0.120.0): vedi «Blindatura». SQL applicato il 02/12/2026 (Security Advisor: resta solo la protezione dalle password trapelate).
- Verifica in due passaggi per gli amministratori (SQL: `20261212090000_dextera_mfa.sql`): v0.121.0, vedi «Verifica in due passaggi». Online, SQL applicato e verifica attivata dall'autore il 02/12/2026.
- Conteggio dei dispositivi senza le prove e con l'azzeramento (SQL: `20261213090000_dextera_conta_vera.sql`): v0.122.0, vedi «Gestionale nuovo». Online, SQL applicato e conteggio azzerato dall'autore il 02/12/2026 (107 dispositivi, quasi tutti prove): i numeri valgono dal 03/12/2026.
- Schermata di avvio su iPhone: l'alone del logo era tagliato in alto (sporgeva nel margine di `#gate`); ora lo spazio sopra il logo è suo (`margin-top`), stessa posizione (v0.122.1, solo CSS). Confermato dall'autore sul suo iPhone 15.
- Segreteria e anagrafica, primo rilascio della parte amministrativa (SQL: `20261214090000_dextera_segreteria.sql`): v0.123.0, vedi «Segreteria e anagrafica». Online e SQL applicato il 02/12/2026. Rilascio 3, documenti e attestati: v0.125.0, vedi «Documenti e attestati».
- Iscrizioni e pagamenti, rilascio 2 della parte amministrativa (SQL: `20261215090000_dextera_iscrizioni.sql`): v0.124.0, vedi «Iscrizioni e pagamenti». Online e SQL applicato il 02/12/2026. Pagamento online con Stripe: v0.126.0, vedi «Pagamento online con Stripe».
- Documenti e attestati, rilascio 3 della parte amministrativa (SQL: `20261216090000_dextera_documenti.sql`, bucket `dextera-documenti`): v0.125.0, vedi «Documenti e attestati». Online e SQL applicato il 02/12/2026.
- Iscrivere dal gestionale senza passare dalla scheda della persona (nessun SQL): v0.126.1, vedi «Iscrizioni e pagamenti».
- Dati personali che non si salvavano nell'app (visto dall'autore il 03/12/2026) e spazi di «Iscrivi uno studente» nel gestionale (nessun SQL): v0.126.2.
  L'app usava `upsert`, che sul server riscrive anche `user_id`, colonna senza permesso di aggiornamento (grant per colonna): ora `update` se la riga
  c'è e `insert` se manca (`saveAnag()` in `js/anagrafica.js`). Non usare `upsert` sulle tabelle con il permesso di update solo su alcune colonne.
- Glossario dei nomi a tema nel gestionale («📖 Glossario» sotto «❓ Guida», nessun SQL): v0.126.3, vedi «Nomi a tema» in «Decisioni prese».
- Nomi a tema nell'app dello studente (nessun SQL): v0.127.0. Galassia al posto di percorso e Sistema al posto di corso in «Cosa studi?» (con il nome semplice tra parentesi), universo, sistema, Profilo, Flotta, tour, aiuto e avvisi; scheda in basso «Universo»; «Torna all'universo» nelle lezioni. Prova: `nomi.mjs` nelle note delle sessioni.
- Pagamento online con Stripe, per ora in modalità di prova (SQL: `20261217090000_dextera_stripe.sql`; Edge Functions `dextera-stripe-checkout` e `dextera-stripe-webhook`): v0.126.0, vedi «Pagamento online con Stripe». Online il 02/12/2026: SQL applicato, Edge Functions pubblicate (webhook senza controllo del token), segreti di prova salvati dall'autore; manca solo «Prova» nel gestionale e il primo pagamento di prova.
- Nuovi account dal gestionale: studenti, docenti delle classi, docenti revisori, segreteria e amministratori (SQL: `20261218090000_dextera_account.sql`;
  Edge Function `dextera-admin-account`): v0.128.0, vedi «Nuovi account». Online; funzione pubblicata il 03/12/2026 (versione in un file solo, uguale al codice del repository) e SQL applicato il 03/12/2026.
- Super amministratore (SQL: `20261219090000_dextera_superadmin.sql`): v0.129.0, vedi «Super amministratore». Da applicare dall'autore dopo la
  pubblicazione, poi `select admin.aggiungi_superadmin('alessandro.fiumicelli@gmail.com');` dallo SQL Editor.
- Galassia «Test di ammissione LUISS», primo rilascio (SQL: 4 righe in badge_classes, `20261220090000_dextera_luiss.sql`): v0.130.0, `app_min` 0.130.0,
  contenuti 50, `mappa.json` v12, vedi «Galassia LUISS». Pubblicata; file SQL applicato dall'autore (09/12/2026, i 4 badge `*-luiss` letti dal server).
- Galassia LUISS, secondo rilascio (nessun SQL): v0.131.0, contenuti 51, `mappa.json` v13: tutti i 9 satelliti giocabili (270 quesiti), riquadro
  «Le materie del test» anche per LUISS, colonna centrale corretta su computer. Pubblicata (09/12/2026).
- Controllo dopo il secondo rilascio (nessun SQL): v0.132.0, contenuti 52. Rilettura dei 150 quesiti nuovi (risposte e calcoli giusti, una frase
  corretta in `luiss.neg.09`); tutti i passi 1 dei 4 satelliti non ancora aperti giocati nel browser. Risposte scritte (`qOk()` in `lezione.js`,
  ora esportata): accetta anche «x = 5», «25%» quando l'unità è % e i punti delle migliaia («1.000»); provato su tutte le risposte scritte di UCBM
  (391) e LUISS (44). Introduzione di «Lo so già: mettimi alla prova» senza «da toccare sulla figura» nei corsi a quiz. Pubblicata (10/12/2026).
- DEX e DexAtlante, DEX fase 0 e fase 1 (nessun SQL, v0.133.0–0.134.0, **non pubblicata**, nessun commit): mascotte DEX statica con segnaposto,
  sezione Atlante rinominata DexAtlante e legata al sistema aperto; 1C (tour) e 1D (testi e glossari) applicate dopo il via dell'autore.
  DEX fase 2 (v0.135.0): comparsa breve di DEX, metamorfosi interrompibile nella barra di DexAtlante (nessuna con «riduci movimento»),
  stato vuoto della Palestra per i corsi senza giochi a tema. v0.136.0: DEX e metamorfosi anche nello studio (Universo dentro un sistema,
  intestazione delle lezioni); Palestra senza giochi solo nelle galassie dei test d'ammissione (UCBM, LUISS). Pubblicata (13/12/2026).
  v0.137.0: metamorfosi rifatta come dissolvenza incrociata (`.dxov` sopra DEX, classe `.dx-on`), senza rotazione, sfocatura né testo che cambia;
  la riga di DEX sta sopra la mappa in sistema e pianeta (sotto, sul telefono, era fuori schermo), mappa più bassa di 56 px. Pubblicata (14/12/2026).
  v0.138.0: con «riduci movimento» la metamorfosi è una dissolvenza semplice (solo opacità) invece di non partire (chiesto dall'autore). Pubblicata (14/12/2026).
  v0.139.0: disegni veri di DEX (generati dall'autore con un'AI dalla tavola, `docs/dex/prompt-disegni.md`) in `img/dex/`, WebP 256 px:
  naturale, curioso (anche icona e DEX sotto i 48 px), 5 espressioni per la Fase 3, 5 forme (cuore, encefalo, osso, neurone, polmoni:
  ora anche l'Apparato respiratorio ha la sua forma). Vedi `docs/dex/identita.md`. Pubblicata (14/12/2026).
  v0.140.0: fluttuazione lenta di DEX nei riquadri calmi (circa 20 s, poi ferma; mai in lezioni), forma del neurone per pianeta
  (`FORMA_PIANETA`: Basi del sistema nervoso, Midollo e sistema periferico). Pubblicata (14/12/2026).
  v0.141.0 (DEX fase 3, piano approvato dall'autore il 14/12/2026, pubblicata il 14/12/2026): DEX parla con battute già scritte, senza AI e offline
  (fumetti dopo le risposte, sul risultato, saluto del giorno, stati vuoti; modalità in Impostazioni; muto nelle prove valutate).
  v0.142.0: saluto della notte (0–5) con DEX assonnato (`dex-sleepy.webp`); sotto un DEX già visibile nuvoletta senza secondo DEX (`.dxsay-c`).
  v0.143.0: riga «DEX ti accompagna in <galassia>» anche nell'Universo; negli altri fumetti DEX sopra la nuvoletta, punta verso di lui; riga sopra la mappa su due righe.
  v0.153.0: in copilota il 💬 per il consiglio sta nella riga di DEX, a destra.
  v0.167.0: saluto e presentazione si segnano come visti solo quando lo sono davvero (`dxVisto()` in `path.js`, `daSalutare`/`segnaSaluto` in `dex-voce.js`); «‹» nei dialoghi.
  v0.168.0: il tour lo guida DEX (battute in `TOUR` di `dex-dialoghi.js`, approvate dall'autore; primo passo = `presentazione`, non più un fumetto nell'Universo, con DEX mutaforma che passa per tutte le forme: `giroForme()` in `tour.js`); `guida.js` accetta `passi:[{ic,x}]` per passo; testo dei fumetti `.dxtxt` (prima `.dxt`, la stessa classe del tour che lo rendeva fisso a tutto schermo).
  v0.169.0: dal Profilo una voce della maestria con un sistema aperto senza atlante apre la schermata «Niente da esplorare» (deciso dall'autore); confermati «corso = sistema» e 3D pulito al cambio di corso.
  v0.170.0: DEX fase 4, consigli sui dati veri (`consigliDa()` in `dex-voce.js`, `datiConsiglio()` in `path.js`, `CONSIGLI` in `dex-dialoghi.js`, pulsante `.dxact`, `dexDialogo()` in `dex.js`); dettagli in `docs/dex/roadmap.md`.
  v0.171.0: Impostazioni → App e uso offline mostra lo spazio occupato sul dispositivo, per parti (`spazioUsato()` in `install.js`: cache `dextera-*` e chiavi `dextera-` di localStorage). DEX fase 5 (AI) in attesa finché l'autore non la chiede (15/12/2026).
  v0.172.0: battute di DEX nel gestionale (Contenuti → 🪐 DEX, `admin/dex.js`): modifica, «verificata», bozza, «Pubblica», versioni; l'app le legge con `js/dex-battute.js` (copia in `dextera-dex-battute`, ripiego sul codice). `ASSET` spostato in `dex-dialoghi.js`. SQL `20261230090000_dextera_dex_battute.sql` da applicare dopo la pubblicazione. Spiegazione in `docs/dex/gestionale.md`.
  v0.172.1: la sezione DEX del gestionale solo per il super amministratore (anche sul server: SQL `20261231090000_dextera_dex_super.sql`, da applicare).
  v0.173.0: diramazioni di DEX (evento + condizioni → battute con le pose, pulsante, frequenza) nel gestionale e nell'app (`js/dex-rami.js`, agganci in `path.js` e `lezione.js`). SQL `20270101090000_dextera_dex_rami.sql` da applicare dopo la pubblicazione. Immagini caricate e animazioni nel rilascio 3.
  v0.174.0: immagini e animazioni caricate dal gestionale per le battute delle diramazioni (`js/dex-immagini.js`, archivio pubblico `dextera-dex`, nome = sha256, copia offline `dextera-dex-img`). SQL `20270102090000_dextera_dex_immagini.sql` da applicare dopo la pubblicazione.
  v0.179.1: con il marchio i testi dell'app non prendono il colore dell'ente (`--acc-t` = colore del testo, richiesta dell'autore: niente scritte blu o celesti); testo sopra il colore bianco o nero secondo il contrasto (`--on-acc`, `--on-m`); riquadro del marchio nel gestionale riordinato (nome, colori, loghi).
  v0.203.0: battuta della presentazione con «Cambia forma mentre parla»: «Che forma prende» (campo `fa` della battuta: '' set di giri
  dell'ente o della galassia, `s:<set>` un set, `a:<voce>` un'animazione della libreria; `giroBattuta()` in `js/dex-anim.js`, `faSel()` in
  `admin/dex.js`; niente SQL: il server accetta campi in più nelle battute). Prove: `docs/dex/voce.test.mjs`, `anim_fa.mjs` nelle note.
  v0.204.0: «🗄 Archivio e cestino» nel gestionale (`admin/archivio.js`, gruppo Archivio del menu; scheda «🗄 Archivio» dell'ente per il
  referente, solo casate e badge del suo ente). Archivio: enti, classi, corsi, tipi di documento, casate archiviati (Ripristina / Sposta nel
  cestino, spento con il perché se c'è storico: corso con iscrizioni, ente con ricevute, casata con punti o membri). Cestino: colonna
  `cestino_il` per quei cinque tipi, copie in `dextera_cestino` per badge dell'ente (con chi li aveva) e ciò che si elimina in Struttura
  (`dextera_cestino_struttura` prima di cancellare i nodi della bozza); filtro per tipo e ricerca; dopo N giorni (`dextera_cestino_conf`,
  30, li cambia solo il super amministratore) la pulizia notturna (pg_cron 03:25) cancella; ciò che non si può cancellare torna in archivio.
  Le voci nel cestino spariscono dagli elenchi di Enti, Classi, Iscrizioni e Documenti (`inCestino()`). Esclusi: pacchetti e documenti
  (file nello storage), regole e badge di Dextera, battute, stagioni. SQL `20270122090000_dextera_archivio_cestino.sql` da applicare
  dopo la pubblicazione. Prove: `archivio_rls.mjs` (PGlite) e `gestionale_archivio.mjs` nelle note.
  v0.205.0: rilascio D, ruoli sotto il referente e contratto (`admin/enti-ruoli.js`; decisioni e dettagli in `docs/universo.md`). Ruoli
  amministrazione (studenti, iscrizioni, pagamenti), ldm (offerta, badge, casate, archivio, classi), docente (solo «Le mie classi»), oltre a
  referente e collaboratore; permessi in `private.ente_puo()` (`puo()` nel gestionale ripete le regole); `contratto_conf` con funzioni,
  limiti e delega (solo amministratori). SQL `20270123090000_dextera_ente_ruoli.sql` (applicato dall'autore il 16/12/2026): riscrive il controllo
  dei permessi delle funzioni dell'ente già esistenti leggendone la definizione (si ferma se una non è quella attesa).
  Prove: `ruoli_rls.mjs` (PGlite) e `gestionale_ruoli.mjs` nelle note.
  v0.206.0 (chiesto dall'autore il 16/12/2026, «ci sono ancora pochi utenti»): casate delle galassie di Dextera spente per ora ed equipaggi
  di tutta Dextera. Interruttore `dextera_flotta_conf.casate_galassie` (gestionale → Casate, solo amministratori; il file SQL le spegne):
  spente, `private.flotta_giorno()` lascia vuota la casata della galassia e i punti vanno solo alla casata grande; nessuna casata di galassia
  assegnata (`ensureCasate` chiede solo `app`), chi ne aveva una la ritrova riaccendendo; enti invariati. Equipaggi con `percorso='app'`
  (di tutta Dextera, ci entra chiunque abbia il codice ed è nel mondo di Dextera; quelli di prima passano ad `app`, quelli degli enti restano
  nella galassia). Obiettivo scelto da chi crea (`crews.obiettivo`): `settimana` (pianeta, come prima), `traguardo` (pianeta, sistema o
  galassia della galassia aperta: satelliti in `meta_sat`, avanzamento per membro con `dextera_crew_traguardo`, solo conteggi dei satelliti
  accesi, solo ai membri), `libero` (contributi su tutto: righe `crew_weeks` con pianeta `tutti`). SQL `20270124090000_dextera_flotta_dextera.sql`
  applicato dall'autore il 16/12/2026. Prove: `flotta_dextera_rls.mjs` (PGlite) e `flotta_dextera.mjs` (browser) nelle note.
  v0.207.0 (scelte dell'autore del 16/12/2026): gestionale semplice per ruolo, un solo menu che si accorcia scendendo di ruolo. DEX, Struttura,
  Universo e Pacchetti solo nel menu del super amministratore (`SUPER_TABS`; sul server per ora solo DEX è del super; poi le voci per ruolo
  si potranno cambiare dal gestionale, rilascio successivo). Segreteria invariata (10 voci). Chi lavora nell'ente ha nel menu le sezioni
  dell'ente (`sezioniEnte()`/`enteMenu()` in `admin/enti.js`, voci `esub`/`eopen`), niente linguette nella scheda; con più enti li sceglie
  nel menu. Referente: tutto tranne il marchio; amministrazione: persone, studenti, privacy, incassi; LDM: classi, casate, badge, archivio,
  cosa si vede; collaboratore: panoramica e studenti in sola lettura; docente: solo «Le mie classi». SQL
  `20270125090000_dextera_gestionale_ruoli.sql` (applicato il 16/12/2026): permesso `leggi_studenti` (referente, amministrazione,
  collaboratore) per elenco e scheda degli studenti; email, matricola e anagrafica solo a referente e amministrazione dell'ente
  (`private.ente_dati_personali`). Prove: `gestionale_ruoli_rls.mjs` (PGlite) e `gestionale_menu.mjs` nelle note.
  v0.208.0: «🔐 Ruoli e permessi» (gruppo Impostazioni, `admin/permessi.js`, solo super amministratore): per amministratore, segreteria,
  referente, amministrazione, LDM e collaboratore si tolgono voci del menu (tabella `dextera_gestionale_conf.nascoste`, voci possibili per
  ruolo in `private.gestionale_voci()`; cruscotto e panoramica dell'ente non si tolgono; il super vede sempre tutto). Solo il menu: i permessi
  del server restano quelli del ruolo. Di serie all'amministratore mancano Struttura, Universo, Pacchetti (come la v0.207.0, anche senza il file).
  `vede()` in `admin/admin.js` e `sezioniEnte()` in `admin/enti.js` leggono `V.gconf`. SQL `20270126090000_dextera_gestionale_permessi.sql`
  applicato il 16/12/2026. Prove: `permessi_rls.mjs` (PGlite) e `gestionale_menu.mjs` nelle note.
  v0.209.0 (chiesto dall'autore il 16/12/2026): «Ruoli nuovi» in «Ruoli e permessi», solo il super (tabella `dextera_ruoli`, id `p_xxxxxxxx`).
  Ruolo dell'ente: nome e permessi (studenti, leggi_studenti, classi, casate, badge, offerta, contenuti, pagamenti; mai `staff`), validi sul server:
  `private.ente_ruolo_puo` legge la tabella; classi, dati personali e scelta dei docenti controllano i permessi invece dei nomi; lo danno amministratori
  e segreteria (il referente no). Ruolo di Dextera: nome e base (amministratore o segreteria): sul server vale la base, `staff_role.profilo`
  (lo dà solo il super, `dextera_admin_profilo`; si toglie da solo se cambia la base), voci nel menu come gli altri ruoli (chiave = id). Un ruolo in uso
  non si cancella. «Nuovi account» e «Iscrizioni» (singola e da Utenti) mettono anche in un ente con il ruolo nell'ente (studente = membro, o staff,
  anche i ruoli nuovi): `mettiNellEnte()` in `admin/account.js`. SQL `20270127090000_dextera_ruoli_personali.sql` (applicato il 16/12/2026; dopo 20270125… e 20270126…;
  se si riesegue 20270125… va rieseguito anche questo). Prove: `ruoli_personali_rls.mjs` (PGlite) e `ruoli_nuovi.mjs` nelle note.
  v0.209.2: «Nuovi account» chiede prima per chi è l'account («🪐 Account di Dextera» o «🏢 Account per un ente»): con Dextera i ruoli di sempre
  (più quelli nuovi di Dextera per il super), classe e offerta; con un ente l'ente (obbligatorio) e solo i ruoli dell'ente con la descrizione (studente
  dell'ente con l'offerta facoltativa, referente, amministrazione, LDM, docente, collaboratore e i ruoli nuovi). L'account si crea come studente e poi entra nell'ente.
  v0.209.3: vista dello staff dell'ente: le voci del menu dell'ente hanno lo stile delle altre (`.side li>button`, prima erano pulsanti grigi), la scheda
  usa tutta la larghezza (`.cols.uno`) e il titolo dice la sezione («ABA2020 · Persone e staff»).
  v0.210.0: cruscotto dell'ente (scelta dell'autore del 16/12/2026): per lo staff dell'ente la «Panoramica» è la dashboard dei corsi, i dati dell'ente
  (codice, link, contratto) sono la voce «Dati dell'ente» in fondo; per amministratori e segreteria la scheda dell'ente si apre su «Ente e contratto» e ha
  la scheda «Cruscotto». `admin/ente-cruscotto.js` con `dextera_ente_cruscotto(p_ente, p_giorni)` (file `20270128090000_dextera_ente_cruscotto.sql`, da
  applicare dopo l'app): membri, attivi, XP del giorno (`fleet_days.xp_tutto`) e persone attive per 7, 30 o 90 giorni; XP e andamento per classe; i primi
  20 per XP (solo a chi legge gli studenti); galassie dell'ente (persone con progressi, satelliti, passi, XP); «Da ripassare» (strutture e domande con
  `review_items.intervallo = 0` tra i membri: non c'è un registro delle risposte, è il segnale più vicino); iscrizioni alle offerte; incassi (solo con
  'pagamenti'). Conta solo i membri e le galassie dell'ente.
  v0.211.0: galassie dell'ente cambiate e pubblicate dallo staff (scelte dell'autore del 16/12/2026: anche copie delle comprate, pubblica da sé, nuove
  entro il contratto). Menu dello staff: Panoramica, 🌌 Universo (prima «Cosa si vede»), 🧭 Struttura (chi ha 'contenuti': referente, LDM). La Struttura
  è quella di Dextera in modalità ente (`V.sxEnte`, `S().ente` in `admin/struttura.js`; `rpcN` manda le stesse chiamate a `dextera_ente_*`): solo le
  galassie dell'ente (nome, descrizione, «bozza», che cosa contengono), «+ Nuova galassia» con id «<ente>-…», «📄 Fai una copia» delle comprate,
  Elimina, «Pubblica» delle sue galassie; niente mappa, domande, casi, versioni, esporta. File `20270129090000_dextera_ente_galassie.sql`: è dell'ente la
  voce del catalogo con `ente` e le righe con ambito = sua galassia (`private.con_ente`); materie, domande e casi restano di Dextera. «Pubblica»
  dell'ente = ultima versione con le righe dell'ente prese dalla bozza; «Pubblica» di Dextera non porta più le bozze degli enti (in Struttura il
  riquadro «Galassie degli enti con modifiche da pubblicare» con «Pubblica le galassie di …»); «Torna a questa versione» non tocca le galassie degli
  enti. Limite «galassie proprie» nel contratto. Prossimo: Studia per le galassie dell'ente, e materie e domande proprie dell'ente.
  v0.211.1 (chiesto dall'autore dopo la prova): nell'Universo dell'ente i pulsanti verso la Struttura: «🧭 Apri la Struttura →», e per ogni galassia
  dell'ente «🧭 Contenuti in Struttura →» e «🌀 Galassia in Struttura →», per le comprate «📄 Fai una copia in Struttura →» (azione `estr`; l'Universo
  carica la Struttura dell'ente per sapere quali galassie sono sue).
  v0.212.0 (rilascio 3 delle scelte del 16/12/2026): **Studia dell'ente** (voce «📚 Studia» dopo Struttura, per chi ha il permesso dei contenuti):
  testi e video sulle galassie dell'ente con la stessa sezione di Dextera (`admin/studia.js` con `V.stEnte`, funzioni `dextera_ente_studia*`), senza
  pagamento né interruttore; acceso, un contenuto prende il segno «visto» di chi lo salva. `study_items.ente` e `.percorso`: nell'app (`js/studia.js`)
  si vedono anche con la scheda Studia di Dextera spenta e solo dentro la loro galassia; li ricevono membri e staff dell'ente, chi vede la galassia
  e tutti se l'ente la offre aperta. File `20270130090000_dextera_ente_studia.sql`.
  v0.213.0 (rilascio 4): **materie, domande e casi dell'ente** nella Struttura dell'ente (schede «📚 Materie dell'ente» e «❓ Domande e casi»):
  materia = corso nuovo con `dati.ente` e id `<ente>-…` (anche unità, argomenti, attività: di chi è la materia seguendo il genitore); le materie a quiz
  dell'ente hanno le attività nella mappa (tipi concetti, applicazione, quesiti del test); domande `q.dx.<ente>-…` solo nelle attività dell'ente; casi
  `<modulo>.<ente>-…` con `dati.ente`, che nell'app (`casesOf` in `js/percorso.js`, Palestra e atlante in `js/ui.js`) non entrano nelle scelte automatiche.
  Si pubblicano con «Pubblica» dell'ente (`private.con_ente`, `private.mappa_enti`). File `20270131090000_dextera_ente_materie.sql`.
  Attenzione: `atlante/build/importa_struttura.py` riporterebbe nei file del repository anche materie, domande e casi degli enti (non li filtra).
  v0.213.1 (chiesto dall'autore): in Struttura (di Dextera e dell'ente) le galassie non sono più schede: schede fisse (Galassie, Mappa o Materie,
  Domande e casi) e sotto l'elenco a tendina «📂 Contenuti di una galassia» (`galSel()`, `#sxgal`); tolto «＋ Nuova galassia» dalle schede (c'è nel pannello).
  v0.214.0 (i quattro punti aperti dopo i rilasci per gli enti): `importa_struttura.py` salta le righe degli enti (`di_enti()`: stesse regole di
  `private.con_ente` più il prefisso dell'id); un corso a quiz ha `opzioni` (5, 4, 3, «3 o 4», «4 o 5») scelte nel modulo del corso, controllate dal server
  (trigger `private.opzioni_ok` su `nodes`); risposte sbagliate e giuste per voce contate dall'app (`S.ans`, `countAnswer()` in `js/percorso.js`, inviate ad
  `answer_counts` da `syncRisposte()` in `js/account.js`, numero più alto tra dispositivi, anche in «scarica i miei dati») e nel cruscotto dell'ente
  «Domande più sbagliate» (`dextera_ente_errori`, sopra «Da ripassare»). File `20270201090000_dextera_quiz_opzioni_errori.sql`.
  L'azzeramento dei progressi dal gestionale non tocca `answer_counts` (sono solo statistiche).
  v0.214.1 (chiesto dall'autore): in Struttura → Galassie, sotto «+ Nuova galassia», filtro «🔎 Mostra» (`#sxgf`, `galFiltro()`/`gfOf()`, `X.gf`): tutte,
  Dextera o un ente (elenco a tendina con il gruppo Enti e il numero di galassie); con un ente scelto, «+ Nuova galassia» propone già quell'ente.
  v0.215.0 (scelte dell'autore del 17/12/2026; SQL `20270202090000_dextera_enti_stripe_prodotti.sql`, Edge Function nuova `dextera-stripe-connect`):
  **pagamento online degli enti con il loro account Stripe** (Stripe Connect, account Standard, OAuth: Dextera salva solo `acct_…` in
  `dextera_enti.stripe_account`, con `stripe_live`, `stripe_pronto` = charges_enabled, `stripe_nome`; richieste in `dextera_stripe_collega`, state di
  OAuth valido 30 minuti e usato una volta). Gestionale: scheda dell'ente → 🧾 Incassi → «💳 Pagamento online con Stripe» (`stripeHtml()` in
  `admin/prodotti.js`: «Collega Stripe» → pagina di Stripe → ritorno in `admin/?code=…&state=…` letto da `stripeRitorno()` dopo l'accesso, «Aggiorna»,
  «Apri Stripe ↗», «Scollega…»), per chi ha il permesso dei pagamenti, amministratori e segreteria. **Commissione di Dextera per ente**
  (`dextera_enti.commissione`, 0–50 %, solo il super amministratore, `dextera_admin_ente_commissione`): application fee sui pagamenti. Un ente che
  incassa e ha l'account pronto nella modalità del pagamento online di Dextera (`private.ente_stripe_ok`) incassa online: `dextera_rata_online` dà
  `conto` e `commissione_cent`, la sessione si crea sul suo account (`Stripe-Account`, direct charge), `dextera_pagamenti_online.conto`; ricevute con la
  sua numerazione come prima; `dextera_mie_iscrizioni` dà `ente_online` invece di `ente_incassa` (l'app mostra «Paga online»). Webhook: stesso
  endpoint con un secondo segreto `STRIPE_CONNECT_WEBHOOK_SECRET` (eventi degli account collegati: pagamenti e rimborsi delle offerte degli enti,
  `account.updated`, `account.application.deauthorized`). **Prodotti**: voce a sé «🏷 Prodotti» nel gruppo Universo (`prodottiHtml()`, filtro
  Tutti/Dextera/ente `#prodf`; in Studia resta un pulsante), `products.ente`, prodotti dell'ente nella sua scheda (🏷 Prodotti, `enteProdottiHtml()`:
  id `<ente>-…`, corso intero solo fra le sue materie, `dextera_ente_prodotti`/`_salva`/`_togli`); un'offerta usa solo prodotti di Dextera o del suo
  ente (trigger `private.offerta_prodotto_ok`). Da fare dall'autore: attivare Connect sul suo account Stripe, segreto `STRIPE_CONNECT_CLIENT_ID`
  (ca_…, della modalità della chiave), redirect `https://alefiumi.github.io/dextera/admin/` in Connect → OAuth, endpoint del webhook per gli
  account collegati con i suoi eventi e il segreto `STRIPE_CONNECT_WEBHOOK_SECRET`, pubblicare `dextera-stripe-connect` e ripubblicare
  `dextera-stripe-checkout` e `dextera-stripe-webhook`. Limiti: «Apri su Stripe» della vista 💳 Online di Iscrizioni apre la dashboard di Dextera
  anche per i pagamenti degli enti (sono sull'account dell'ente); PayPal e altri servizi più avanti.
  v0.216.0 (scelte dell'autore del 17/12/2026; SQL `20270203090000_dextera_galassie_vetrina_modelli.sql`, da applicare dopo la pubblicazione):
  **scheda della vetrina** nelle voci del catalogo: `scheda` (testo lungo fino a 1500 caratteri: a capo, righe con «- » in elenco), `link_info`
  («Scopri di più ↗») e `link_iscrizione` («Iscriviti ↗», accanto a «Chiedi l'iscrizione»), solo https (`LINK_RE` uguale in `admin/struttura.js`,
  `js/path.js` e `private.nodo_valido`). Si scrivono in Struttura → Galassie → Modifica (`vetrinaCampi()`), da Dextera e dallo staff dell'ente con
  i contenuti (`dextera_ente_nodo_salva` accetta anche questi campi); nell'app in «🔒 In vetrina» (`schedaHtml()`, `linkHtml()` in `js/path.js`,
  testo sempre come testo, link in una scheda nuova con `noopener noreferrer`). **Modelli**: casella «📐 Modello per gli enti» sulle galassie di
  Dextera (`modello`, mai con `ente` né sul percorso completo): non si offre nell'app né in vetrina (`offerta`/`vetrinaCat` in `js/percorso.js`).
  **«+ Nuova galassia» dell'ente con «Parti da»** (`partenzaCampi()`, `catSubmitEnte()`): vuota, struttura vuota (materia dell'ente a domande con
  1–10 unità «Unità n» e 1–10 argomenti «Argomento n.m», id `<ente>-<nome>-u<n>-a<m>`, e la galassia che la contiene), copia di una galassia
  dell'ente, di una comprata o di un modello (copia anche descrizione e scheda della vetrina). Prima la copia c'era solo per le comprate: il
  referente di ABA non poteva copiare le sue galassie (LUISS e UCBM sono di ABA).
  v0.216.1 (chiesto dall'autore; SQL `20270204090000_dextera_vetrina_testi_link.sql`, da applicare dopo la pubblicazione): testo dei due pulsanti
  scelto nel gestionale (`link_info_testo`, `link_iscrizione_testo`, al massimo 40 caratteri; senza, «Scopri di più» e «Iscriviti»); nell'app tutti e
  due pulsanti pieni come «Chiedi l'iscrizione» (`a.vbtn`), nell'ordine primo e secondo pulsante, con ↗ (si aprono fuori dall'app).
  v0.216.2 (chiesto dall'autore, nessun SQL): vetrina pulita, i tre pulsanti tutti della stessa misura, uno sotto l'altro a tutta larghezza su ogni
  schermo (`.vcard .vlink`), descrizione e scheda della stessa misura. **Una sola descrizione per le galassie dell'ente**: la descrizione
  dell'offerta dell'ente (Universo → «A chi si offre…», `offerta[g].descrizione`) vale solo per le galassie comprate (`conTesti` in
  `js/percorso.js` la salta se la galassia ha `ente`); per le sue il modulo dell'offerta non la mostra più, rimanda alla Struttura e salvando la
  toglie (prima ABA aveva una descrizione dell'offerta, tagliata a 300 caratteri, che copriva quella della galassia e non si trovava dove cambiarla).
  v0.216.3 (chiesto dall'autore): sul computer i pulsanti della vetrina stanno sulla stessa riga, stessa larghezza e stessa altezza (`flex:1 1 0`,
  `align-items:stretch`); sotto i 600 px uno sotto l'altro.
  v0.216.4 (errore trovato dall'autore sul referente di ABA): «Scegli la tua password» (link di recupero o primo accesso) per un account con la
  verifica in due passaggi chiede anche il codice dell'app di autenticazione (`recMfa()`/`mfaVerify()` in `js/account.js`): Supabase cambia la
  password solo in una sessione aal2 e rispondeva «AAL2 session is required…». Finché si sceglie la password niente sincronizzazione
  (`sync()` esce con `A.recovery`): con il link la sessione non era ancora pronta e l'invio della maestria partiva come ospite («new row
  violates row-level security policy for table mastery»); riparte dopo il salvataggio. `keep()` in `gate.js` tiene anche le spunte.
  v0.217.0 (chiesto dall'autore il 17/12/2026, file `20270205090000_dextera_enti_offerte_prezzi.sql` da applicare dopo la pubblicazione):
  stesso meccanismo dell'app madre per gli enti. Prodotto (🏷 Prodotti) → offerta (🎓 Offerte, nuova voce della scheda dell'ente per chi ha i
  pagamenti, `admin/vendite.js`): galassia dell'ente (sua o comprata, `private.ente_galassie_vendibili`), prodotto dell'ente, prezzo, rate,
  aperta, acquisto immediato; l'ente conferma o rifiuta le richieste (`dextera_ente_iscrizione_stato`, stesse regole e notifiche della
  segreteria in `private.iscr_stato`). Prezzi speciali (`dextera_offerte.prezzi`, al massimo 10 {nome, cent, dal, al}, editor comune in
  `admin/prezzi.js`, anche nelle offerte di Dextera in 🎓 Iscrizioni): vale il più basso fra quelli in corso (`private.offerta_prezzo`); chi
  chiede o compra tiene il prezzo del giorno (`dextera_iscrizioni.promo`) e le rate si riducono in proporzione (`private.rate_scala`).
  Vetrina dell'app: prezzo pieno barrato, prezzo speciale e scadenza (`dextera_vetrina_prezzi`, anche senza account con la chiave pubblica,
  `VP`/`vpLoad()` in `js/acquisti.js`); con l'acquisto immediato «🛒 Acquista · prezzo» (pagamento sul conto Stripe dell'ente, al ritorno
  si apre l'Universo), altrimenti «Chiedi l'iscrizione» apre la richiesta di quell'offerta. Una galassia comprata con l'acquisto immediato
  si apre solo a rata pagata (`dextera_miei_percorsi`). `.tw` del gestionale con `position:relative` (il testo `.sr` allargava la pagina).
  v0.218.0 (chiesto dall'autore il 17/12/2026, file `20270206090000_dextera_metodi_pagamento.sql` da applicare dopo la pubblicazione):
  metodi di pagamento. Nell'ente (🎓 Offerte, riquadro «💳 Metodi di pagamento», permesso dei pagamenti; `dextera_enti.metodi` e
  `dextera_enti.bonifico` con IBAN, intestatario, banca, causale): carta e online con Stripe, PayPal, Satispay, bonifico. Scelta dell'autore:
  PayPal e Satispay con integrazioni separate (conti propri dell'ente), non da Stripe: per ora si accendono ma sono «in arrivo» e non si usano
  (`private.offerta_metodi` li salta); il loro collegamento è il prossimo lavoro. In ogni offerta i metodi fra quelli dell'ente
  (`dextera_offerte.metodi`, null = tutti). Prezzi speciali con «Vale per» un metodo e sconto in % (`{metodo, pct}`, editor in
  `admin/prezzi.js`): lo studente sceglie «Come paghi?» nella richiesta (`p_metodo`, `dextera_iscrizioni.metodo`) e tiene il prezzo del
  metodo; con il bonifico vede IBAN (da copiare) e causale e non paga con la carta (`dextera_rata_online`). Vetrina: «🏦 Con il bonifico»
  e, con l'acquisto immediato, anche «Iscriviti con il bonifico».
  v0.220.0 (17/12/2026, file `20270208090000_dextera_satispay.sql`, **da provare**: vedi «Prove da fare»): Satispay con il conto Satispay
  Business dell'ente, come PayPal. «Collega Satispay» (`satispayHtml()` in `admin/vendite.js`) manda il codice di attivazione a
  `dextera-satispay-connect`, che crea una coppia di chiavi RSA (4096 bit), registra la pubblica su Satispay e salva KeyId e chiave privata
  cifrata (AES-GCM con `PAYPAL_CHIAVE`, dati aggiuntivi `satispay:<ente>`) in `private.dextera_ente_satispay`. Le richieste a Satispay sono
  firmate (`sp()` in `_shared/satispay.ts`). «Paga con Satispay» (`dextera-satispay-checkout`: pagamento MATCH_CODE, ritorno
  `?pagamento=satispay&rata=…`, poi `{verifica:true}` rilegge l'ultimo pagamento della rata); l'avviso di Satispay (GET non firmato,
  `dextera-satispay-webhook?ente=…&payment_id=…`) fa rileggere il pagamento con la chiave dell'ente. Pagamenti in `dextera_pagamenti_online`
  (id `satispay_<uuid>`, `fornitore` rifatto). Corretto anche: la carta riusava una sessione aperta di PayPal o Satispay
  (`dextera_rata_online` ora solo `fornitore = 'stripe'`).
  Nello stesso rilascio, segnalati dall'autore: dal dominio dell'ente (es. `edu.aba2020.it`) «Acquista» e «Paga» davano «Non riesco ad
  aprire il pagamento» perché le Edge Functions accettavano solo `alefiumi.github.io` (CORS): ora `corsEnte()` in `_shared/stripe.ts`
  ammette anche i domini degli enti (`dextera_ente_dominio`) e il ritorno dopo il pagamento va sul dominio dell'ente (`ritornoBase()`).
  «Come paghi?» nella richiesta d'iscrizione era sfasato (i pallini prendevano lo stile dei campi di testo): ora una riga per metodo
  (`.ismet label.ismo` in `css/style.css`). Un'offerta ad acquisto immediato in Impostazioni → Iscrizioni ha «🛒 Acquista» (stessa finestra
  della vetrina, `acqOk()` in `js/iscrizioni.js`) e «Pago in un altro modo» per la richiesta con bonifico e altri metodi.
  v0.221.0 (17/12/2026, niente SQL): accettazione di informativa e termini. Verifica: registrazione con email e primo accesso degli account
  creati dal gestionale avevano già la spunta obbligatoria; con Google c'era solo l'avviso e niente restava salvato; gli account nati in
  BodyMania entravano senza accettare quelli di Dextera; le versioni salvate non si controllavano mai. Ora dopo ogni accesso con rete, se
  l'account non ha accettato le versioni in vigore (`needTerms()` in `js/account.js`), la schermata «Informativa e termini di Dextera»
  (`showTerms()` in `js/gate.js`, «Aggiornamento» se ne aveva accettata una vecchia) chiede la stessa spunta; senza, si esce dall'account.
  Si salvano nei metadati dell'utente `dx_privacy_v`, `dx_terms_v`, `dx_privacy_at` (`acceptTerms()`), non più `privacy_v`/`terms_v`, che
  sono anche di BodyMania. `PRIVACY_V`/`TERMS_V` = le date stampate in `privacy.html` e `termini.html`: **quando si cambia una delle due
  pagine si aggiornano la data nella pagina e la costante**, e tutti riaccettano al primo accesso. All'avvio `getUser()` aggiorna i
  metadati (accettazione su un altro dispositivo). Informativa: aggiunti PayPal e Satispay (v0.219.0 e v0.220.0 non li elencavano),
  versione del 17/12/2026. Provato in Chrome con utente e server finti; non provato con Google vero né sul telefono.
  v0.222.0 (17/12/2026, niente SQL): cookie e strumenti di tracciamento. Norme controllate il 17/12/2026: valgono l'art. 122 del Codice
  privacy (art. 5, par. 3 della direttiva ePrivacy), le Linee guida del Garante del 10/06/2021 e le linee guida EDPB 2/2023 (versione 2.0 del
  07/10/2024: anche localStorage e simili sono «strumenti» come i cookie). Il Digital Omnibus (proposta UE di novembre 2025 che sposterebbe i
  cookie nel GDPR, art. 88a/88b) a dicembre 2026 non è in vigore e il testo è ancora in discussione: ricontrollare quando sarà approvato.
  Conclusione: niente banner né pagina dei cookie a parte, perché Dextera usa solo strumenti tecnici o equiparati, spiegati nel punto 6 di
  `privacy.html` (riscritto: memoria `dextera-…`, statistiche anonime `dextera-uso` equiparate perché proprie, aggregate e spegnibili,
  Cloudflare Turnstile, YouTube). Il punto 6 prima diceva «nessuno strumento di statistica», in contrasto con `js/uso.js`. Il lettore di
  YouTube in 📚 Studia (`body()` in `js/studia.js`) ora si carica solo dopo il tocco su «Guarda il video» (`data-s="yt"`, `.stplay` in
  `css/style.css`): prima si caricava all'apertura della scheda, senza un'azione della persona. L'anteprima del video nel gestionale
  (`vprev` in `admin/studia.js`, solo staff) carica ancora il lettore subito. **Regola**: niente strumenti di terzi (script, iframe, pixel,
  font esterni) senza un tocco esplicito e una riga nel punto 6; se un giorno servono statistiche di terzi o pubblicità, servono banner e
  consenso. Versione dell'informativa «17 dicembre 2026, seconda revisione» = `PRIVACY_V='2026-12-17.2'` (stesso giorno: suffisso .2), punto
  11 aggiornato (si riaccetta al primo accesso). Provato in Chrome: prima del tocco nessuna richiesta a YouTube, dopo il tocco il lettore.
  v0.223.0 (17/12/2026, niente SQL): l'autore non vedeva la schermata di informativa e termini sul telefono. Causa: si controllava solo
  all'avvio con rete, e l'app installata su iPhone resta aperta in secondo piano per giorni (al ritorno non riparte l'avvio). Ora il
  controllo vale anche ad app aperta: con la schermata di avvio chiusa il listener di `js/gate.js` mostra `showTerms()` appena c'è un
  utente con rete che non ha accettato le versioni in vigore, e tornando in primo piano (`visibilitychange`) `refreshUser()` in
  `js/account.js` rilegge i metadati dal server. Provato in Chrome con utente e server finti (comparsa ad app aperta, nessuna ricomparsa
  dopo l'accettazione, ricomparsa al ritorno con una versione vecchia sul server).
  v0.224.0 (17/12/2026, niente SQL): sul telefono, nella schermata di accesso, l'avviso «Continuando con Google accetti i termini…» stava
  sotto il pulsante e fuori dallo schermo (l'autore lo vedeva solo sul computer). Ora sta sopra «Accedi con Google» (`renderLogin()` in
  `js/gate.js`) e sotto i 900 px, con il modulo aperto, la presentazione è più corta (niente elenco delle funzioni, logo di 64 px; regola
  in fondo a `css/style.css`). Controllato in Chrome a 375×812: avviso a 563–615 px, spunta di «Registrati» a 497 px; computer invariato.
  v0.219.0 (chiesto dall'autore il 17/12/2026, file `20270207090000_dextera_paypal.sql`, **da provare**: vedi «Prove da fare» in cima):
  PayPal con il conto PayPal Business dell'ente (non da Stripe; Dextera non trattiene commissioni su PayPal). Il referente con il permesso
  dei pagamenti collega l'app REST dell'ente (Client ID e Secret, Sandbox o Live) nel riquadro «💳 Metodi di pagamento» (`paypalHtml()` in
  `admin/vendite.js`); la Edge Function `dextera-paypal-connect` controlla le credenziali, crea sul conto l'avviso dei pagamenti
  (`dextera-paypal-webhook?ente=<id>`) e salva il Secret cifrato (AES-GCM con `PAYPAL_CHIAVE`, legato all'id dell'ente) in
  `private.dextera_ente_paypal` (non leggibile dall'API). PayPal si usa se l'ente incassa, ha PayPal acceso e collegato nella modalità del
  pagamento online di Dextera (Sandbox = «prova», Live = «vero»; `private.ente_paypal_ok`). Nell'app «Paga con PayPal» sulle rate
  (`dextera-paypal-checkout`: ordine sul conto dell'ente, ritorno `?pagamento=paypal&rata=…&token=<ordine>`, cattura). Gli ordini stanno in
  `dextera_pagamenti_online` (id `paypal_<ordine>`, `fornitore` calcolato) e rata pagata, ricevuta, doppio e rimborso passano da
  `dextera_stripe_evento` come per Stripe (nel registro la voce dice ancora «pagamento online (Stripe)»). Satispay resta «in arrivo».
  v0.202.0: sezione Casate con un riquadro per ogni ente (non archiviato) sotto le casate di Dextera: crea, modifica, archivia, membri, smista,
  «Scheda dell'ente →» (`loadCasateEnti()`/`enteCasHtml()` in `admin/lms.js`, dati in `V.cas.enti`; `casateDi` in `casate.js` li usa nella sezione).
  v0.201.0: badge dell'ente con filtro «Mostra» (tutti, globali, una galassia; `bfil` in `admin/studenti.js`) e «🏅 Badge dell'ente →» sulle
  galassie dei riquadri degli enti nell'Universo (`ugbadge`, filtro già sulla galassia; il badge nuovo prende la galassia del filtro).
  v0.200.0 (rilascio C2, SQL `20270121090000_dextera_ente_c2.sql`, da applicare dopo la pubblicazione): ambito dei badge (`nelMondo()` in
  `js/badges.js`: generale, anatomia, galassia:<id>, corso:<id>; campo «ambito» delle regole, «Dove si vede» in Regole e badge); badge dell'ente
  (`EN.badge` da `dextera_miei_badge_ente`, presi in `S.ebadges` e inviati con `dextera_ente_badge_prendi`; a mano solo dal referente); livello e
  XP del mondo (`xpMondo()`/`setXpMondo` in `state.js`: nell'ente la somma delle sue galassie); informativa dell'ente (`apriPrivacy()` in
  `js/enti.js`, evento `dextera-ebadge` per i badge: `enti.js` e `badges.js` si importano a vicenda tramite `account.js`, niente chiamate al
  caricamento). Gestionale (`admin/studenti.js`): schede dell'ente «📋 Studenti» (riepilogo, CSV, scheda), «🏅 Badge», «🔒 Privacy», «Aggiungi
  con l'email»; il referente vede le email. Prove: `c2_rls.mjs` (PGlite, 47), `c2_app.mjs`, `gestionale_c2.mjs`.
  v0.199.0 (rilascio C1, SQL `20270120090000_dextera_mondi.sql`, da applicare dopo la pubblicazione): mondi separati. Il mondo di una
  giornata di gioco si decide dalla galassia (`private.mondo(u, galassia)`: 'ente-<id>' se l'ente di cui si è membri la offre, altrimenti
  'dextera'); `interno.si_vedono(a, b)` nella regola di lettura di `profiles` (eccezione approvata per BodyMania: classifiche e ricerca di
  BodyMania non mostrano chi esiste solo in un ente), di `dextera_profili` e delle giornate degli amici; nell'ente ci si vede solo con la
  stessa galassia (XP in comune), il referente vede i suoi membri; amicizie tra mondi nascoste (restano in tabella); equipaggi solo nello
  stesso mondo del capo (trigger `a_crew_mondo`). Casate dell'ente: ambito 'ente-<id>', `fleet_days.mondo`, punti in `season_scores`
  con percorso 'ente-<id>', niente casata grande; casate archiviabili (`archiviata_il`). App (`js/social.js`): `dextera_mio_mondo` e
  `dextera_classifica_mondo` (casate dell'ente con i soli totali, classifica della galassia nell'ente o di Dextera; senza il file come
  prima). Gestionale (`admin/casate.js`): nuova casata, modifica, archivia (Dextera: amministratori; ente: anche il referente, scheda
  «✨ Casate» dell'ente con spostamenti e smistamento). Prove: `mondi_rls.mjs` (PGlite, 52), `mondi_app.mjs`, `gestionale_casate.mjs`.
  v0.198.0: Struttura → «⬇ Esporta galassie…» (una o più, file `dextera-galassie` con voce del catalogo, nodi del percorso, materie della mappa, quesiti e casi; anche «struttura» e «numero» per `importa_struttura.py`) e «⬆ Importa galassie…» (per ogni galassia che c'è già: Sostituisci o Galassia nuova con un altro id; scrive nella bozza solo le differenze; materie, quesiti e casi solo con la casella accesa, perché sono comuni): `admin/scambio.js`. «＋ Nuova galassia» in fondo alle schede di Struttura. Universo: «🏢 Dai agli enti…» su una galassia di Dextera (la stessa galassia comprata da più enti in un colpo; prezzo e «Acquista» col rilascio B). Prova `gestionale_scambio.mjs` nelle note della sessione.
  v0.197.0: gestionale, spostamenti tra sezioni e dentro le sezioni (richiesta dell'autore: da computer saltavano, «senso di vomito»): `admin/vai.js` (`porta`, `arriva`, `dissolvi`, `installa`: ogni `focus()` del gestionale non fa più il salto del browser; un titolo porta in cima la sua sezione, il resto solo se non si vede; tragitti brevi con scorrimento dolce, lunghi o con «riduci movimento» subito al posto giusto con dissolvenza). `goTab(t,{dove})` aspetta il punto d'arrivo; «← Torna» rimette il pulsante di partenza nello stesso punto dello schermo (`from` con il riquadro: ente, galassia). Prova `gestionale_scorrimento.mjs` (1280×800) nelle note della sessione.
  v0.196.0: le galassie di un ente non sono nel catalogo di Dextera (in Struttura → Galassie sotto «Galassie degli enti», «di …» al posto del posto nel catalogo; nell'app madre solo a chi le vede o in vetrina); «In Dextera…» per loro ha solo «In vetrina su Dextera»; «A chi si offre…» dell'ente con le spunte come l'app madre (nascosta, riservata, vetrina, più le due «senza account» dell'ente); «🌀 Galassia in Struttura →» dal riquadro dell'ente (`uggal`). Solo app e gestionale, niente SQL.
  v0.195.0: offerta dell'ente galassia per galassia con lo stesso menu dell'app madre (nascosta, si apre come in Dextera / solo ai membri / a tutti, vetrina, posizione, descrizione), anche per il referente; galassie di proprietà di un ente (campo `ente` del catalogo) e «Copia per un ente» in Struttura. SQL `20270119090000_dextera_enti_offerta.sql` da applicare dopo la pubblicazione. Vedi docs/universo.md sezione 8.
  v0.194.0: gestionale: «← Torna a …» quando si passa da una sezione all'altra con un link (non dal menu), «← Torna alle galassie» in Struttura; nell'Universo un riquadro per ente con le galassie che offre (comprata, gratuita, vetrina, a chi si apre), come per Dextera.
  v0.193.0: gestionale riordinato (scelta dell'autore del 16/12/2026): gruppo «Universo» nel menu (🌌 Universo, Enti, Iscrizioni, Pacchetti) separato da «Contenuti»; la voce 🌌 Universo mostra che cosa si offre e a chi (galassie di Dextera ed enti), Struttura resta il laboratorio (sotto-scheda «🌀 Galassie»), la scheda dell'ente è divisa in schede. Solo gestionale, niente SQL. Vedi «Enti».
  v0.192.0: enti, rilascio 3 parte A: galassie gratuite dell'ente (anche senza account, o niente senza registrazione), vetrina dei corsi a pagamento con il lucchetto («Chiedi l'iscrizione» / «Accedi o registrati»), catalogo di Dextera separato dagli enti («Non mostrare in Dextera», «In vetrina su Dextera»). Gestionale: «🌐 Cosa si vede» nella scheda dell'ente, caselle nuove in Universo. SQL `20270118090000_dextera_enti_vetrina.sql` da applicare dopo la pubblicazione. Vedi «Enti».
  v0.181.0: chi è in un ente vede in «Cosa studi?» solo le galassie dei suoi enti (anche referenti e collaboratori; amministratori e staff di Dextera tutto; sul dominio dell'ente solo quelle dell'ente, per tutti). `galassieEnte()` in `js/enti.js`. Pubblicata; SQL `20270112090000_dextera_enti_solo.sql` applicato dall'autore (15/12/2026). Vedi «Enti».
  v0.182.0: toccando DEX nella riga «DEX ti accompagna in…» si riapre il fumetto (un consiglio per tocco, come 💬; non conta come saluto). Prima, passato il saluto del giorno, DEX sembrava sparito (segnalato dall'autore da PC). Con DEX «silenzioso» niente pulsante.
  v0.180.0: animazioni di DEX scelte per galassia (gestionale → 🪐 DEX → «Animazioni di DEX», solo super amministratore): libreria di animazioni caricate (sequenza di 2–12 immagini, file animato WebP/GIF/APNG con la prima immagine per «riduci movimento», Lottie JSON con `vendor/lottie/lottie_light.min.js`, MIT), scelta per momento (riga «DEX ti accompagna», battute della presentazione nel tour, ogni posa) per tutte le galassie o per una galassia sola, e «ingresso nella galassia» (battute con animazione, una volta per galassia, `dextera-dex-ingresso`). Logica in `js/dex-anim.js`, disegno in `js/dex-immagini.js`, gestionale in `admin/dex-anim.js`; colonna `anim` pubblicata con battute e diramazioni, file offline in `dextera-dex-img`. SQL `20270110090000_dextera_dex_animazioni.sql` da applicare dopo la pubblicazione (archivio a 2 MB con GIF e JSON). Vedi `docs/dex/gestionale.md`, «Rilascio 4».
  v0.179.0: colore dell'ente per il tema scuro (o automatico) e «Dimensione nel riquadro» dei loghi (rimpiccioliti con un margine trasparente al salvataggio). SQL `20270109090000_dextera_enti_colore_scuro.sql` da applicare dopo la pubblicazione.
  v0.178.0: logo negativo dell'ente per il tema scuro e la schermata d'avvio; nel gestionale scegliere un colore toglie «Senza colore» (prima il colore non si salvava). SQL `20270108090000_dextera_enti_logo_scuro.sql` da applicare dopo la pubblicazione.
  v0.177.1: il marchio dell'ente solo nelle galassie dell'ente (prima restava anche nel percorso completo e nelle altre galassie).
  v0.177.0: Enti, rilascio 2: marchio completo dell'ente nell'app (`js/marchio.js`), dominio proprio dell'ente, intestazione di ricevute e attestati, «incassa l'ente» (numerazione SIGLA-anno-numero, pagamenti registrati dal referente, niente Stripe per le sue offerte), quesiti privati delle galassie riservate (pacchetti legati a una galassia, editor «✏️ Scrivi un quiz»). SQL `20270106090000_dextera_enti_marchio.sql` e `20270107090000_dextera_quesiti_privati.sql` da applicare dopo la pubblicazione.
  v0.176.1: scheda dell'ente: persone senza nome utente con nome e cognome o email (non più «?»), email di staff e membri solo ad amministratori e segreteria, «👤 Scheda» apre la persona in Utenti, posti dell'elenco aggiornati. SQL `20270105090000_dextera_enti_nomi.sql` da applicare dopo la pubblicazione.
  v0.176.0: Enti (commercializzazione, rilascio 1): codice e link d'ingresso `?ente=`, posti, galassie «riservate», sezione 🏢 Enti nel gestionale e «Il mio ente» per referenti e collaboratori. SQL `20270104090000_dextera_enti.sql` da applicare dopo la pubblicazione. Vedi «Enti».
  v0.175.0: Universo nel gestionale (Struttura → 🌌 Universo; dalla v0.193.0 voce del menu a sé, in Struttura «🌀 Galassie»): catalogo dei percorsi modificabile (nascondi/mostra, nuovo, modifica, elimina) e albero dei contenuti di ogni percorso fino alle attività, con domande, giochi, casi, testi e video. SQL `20270103090000_dextera_catalogo.sql` da applicare dopo la pubblicazione. Vedi «Universo: catalogo dei percorsi».
  v0.152.0: riga di DEX di nuovo sopra la mappa ovunque; nuvolette in sovrimpressione sulla mappa.
  v0.151.0: ✕ per chiudere i fumetti di DEX; dialoghi a più battute (`passi`, «›»); presentazione di DEX una volta sola nell'Universo.
  v0.150.1: su computer la riga di DEX sta tra i riquadri a destra, la mappa resta in alto a sinistra.
  v0.150.0: pianeta nuovo aperto con DEX curioso (`pianeta_nuovo`).
  v0.149.0: la giusta dopo un errore ha sempre la sua battuta (DEX sornione).
  v0.148.0: tre errori di fila con DEX determinato (`errore_fila`).
  v0.147.0: galassia completata con DEX sorpreso e battuta propria (`fine_galassia`).
  v0.146.0: sistema completato (ultimo esame superato) con DEX felice e battuta propria (`fine_sistema`).
  v0.145.1: di notte DEX assonnato anche nella riga «DEX ti accompagna»; saluto separato per notte e giorno; maestria 3 con DEX sorpreso.
  v0.145.0: risultato dell'esame con due espressioni (felice o pensieroso, poi in dissolvenza determinato; `poi`, `dexPoi()`).
  v0.144.0: di notte (da mezzanotte alle 6 dalla v0.144.1) DEX assonnato anche nelle lezioni (fumetti, risultato, intestazione).
  Vedi «DEX e DexAtlante» e `docs/dex/`.
- Pacchetti di contenuto, rilascio 1 (SQL: `20261221090000_dextera_pacchetti.sql`): v0.154.0, pubblicata (14/12/2026); file SQL applicato dall'autore (14/12/2026, `dextera_pacchetti()` risponde, bucket presente). Vedi «Pacchetti di
  contenuto» e `docs/pacchetti.md`. Ordine: pubblicare l'app, poi applicare il file SQL (senza il file l'app non mostra pacchetti e il gestionale lo dice).
- Pacchetti di contenuto, rilascio 2: modelli 3D (strati in DexAtlante) e motore `trova3d` (SQL: `20261222090000_dextera_pacchetti_3d.sql`): v0.155.0,
  pubblicata (14/12/2026); file SQL applicato (le sue regole sono anche nei file successivi, applicati). Vedi «Pacchetti di contenuto» e `docs/pacchetti.md`.
- Pacchetti: eliminare un pacchetto intero e le versioni non in uso (SQL: `20261223090000_dextera_pacchetti_elimina.sql`): v0.156.0,
  pubblicata (14/12/2026); file SQL applicato (verificato: funzioni di cancellazione presenti). Vedi `docs/pacchetti.md`, «Eliminare».
- Pacchetti: «🧊 Guarda in 3D» nel gestionale (DexAtlante in una finestra con il modello non ancora pubblicato, `pkAnteprima()`): v0.157.0,
  pubblicata (14/12/2026), nessun file SQL. Vedi `docs/pacchetti.md`, «Anteprima 3D».
- Pacchetti: modelli a sé (`modello.ancora: 'scena'`: neuroni, cellule, circuiti, senza corpo, a grandezza di lettura; `openScena()` in `atlante.js`):
  v0.158.0, pubblicata (14/12/2026), nessun file SQL. Vedi `docs/pacchetti.md`, «Modelli a sé».
- Pacchetti: ambiti (anatomia, biologia, elettronica, economia, matematica), Laboratorio 3D per i modelli a sé degli altri ambiti,
  grafici SVG (`js/grafici.js`, motore «grafico» con cursori, grafici nelle domande) e formule KaTeX (`js/formule.js`, `vendor/katex/`,
  solo dentro `.tex`); 22 quesiti LUISS mostrano il grafico al posto della tabella: v0.159.0, pubblicata (14/12/2026); SQL
  `20261224090000_dextera_pacchetti_ambiti.sql` applicato (le sue regole sono anche nei file successivi, applicati). Vedi `docs/pacchetti.md`, «Ambiti, laboratorio, grafici e formule».
- Corsi con ambiti (`ambiti` in `mappa.json`; LUISS: economia e matematica): Palestra e DexAtlante senza corpo, con la lavagna dei
  grafici (`js/lavagna.js`, `js/ambiti.js`): «Leggi il grafico» (22 quesiti), atlante dei grafici e delle formule (`content/grafici.json`, 20 voci
  dell'AI da verificare), Laboratorio 3D dell'ambito; pacchetti filtrati per ambito: v0.160.0, contenuti 53, pubblicata (14/12/2026), nessun file SQL.
  Vedi `docs/pacchetti.md`, «Corsi con ambiti».
- Pacchetti, motori `ricomponi3d` (ossa dell'atlante o parti del modello) e `ponte3d` («Collega»: muscoli dell'atlante o coppie di parti del
  modello, `coppie` e `etichette`): v0.161.0, pubblicata (14/12/2026); SQL `20261225090000_dextera_pacchetti_giochi3d.sql` applicato. Vedi
  `docs/pacchetti.md`, «Ricomponi e Collega 3D».
- Pacchetti a pagamento (prodotto di Studia scelto sul pacchetto nel gestionale; pacchetti chiusi col lucchetto nella Palestra, file nell'archivio
  privato `dextera-pacchetti-privati`): v0.162.0, pubblicata (14/12/2026); SQL `20261226090000_dextera_pacchetti_pagamento.sql` applicato. Decisi il
  14/12/2026 anche: solo amministratori caricano; giochi HTML sì (solo amministratori). Vedi `docs/pacchetti.md`.
- Giochi HTML nei pacchetti (motore `html`: codice del pacchetto in `gioco/index.html`, pagina dell'app senza rete, e lì in un iframe interno con
  sandbox; `js/giocohtml.js` apre la finestra e conta XP, maestria `pk.<pacchetto>.<id>` e partita; «Prova il gioco» nel gestionale): v0.163.0,
  pubblicata (14/12/2026); SQL `20261227090000_dextera_pacchetti_html.sql` applicato (verificato: motore e archivi). Vedi `docs/pacchetti.md`, «Giochi HTML».
- Pacchetto a pagamento non sbloccato: nella Palestra una tessera come quelle dei giochi con un velo scuro, 🔒 e il testo dell'accesso
  (`.pkchiuso` in `js/game.js`): v0.164.0, pubblicata (14/12/2026), nessun file SQL.
- Vetrina dei pacchetti chiusi: le tessere dei loro giochi (titolo, icona, descrizione dal server, senza contenuti) velate di nero, 🔒 e la
  striscia con il testo dell'accesso: v0.165.0, pubblicata (14/12/2026); SQL `20261228090000_dextera_pacchetti_vetrina.sql`
  applicato (verificato: «Ossa e regioni» chiuso con la sua tessera, senza manifesto).
- Acquisto diretto dei pacchetti a pagamento: offerta di Iscrizioni e pagamenti con la casella «🛒 Acquisto immediato» (prodotto e prezzo, una
  rata); nella Palestra le tessere chiuse dicono «Acquista · prezzo», l'iscrizione nasce attiva e si paga subito con Stripe; pagata, il pacchetto
  si apre (`js/acquisti.js`): v0.166.0, pubblicata (14/12/2026); SQL `20261229090000_dextera_acquisto_diretto.sql` applicato (verificato: colonna,
  funzioni con ponte, pulizia notturna con pg_cron). Provato dall'autore il 15/12/2026 in modalità di prova con un account non dello staff
  (0,99 €: iscrizione, rata pagata con ricevuta, accesso al prodotto). Lo staff vede sempre aperti i pacchetti a pagamento: le prove si fanno
  con un account normale. v0.166.1: nel gestionale l'errore dell'acquisto immediato dice quale campo manca (prodotto o prezzo) e ci porta.
  Vedi `docs/pacchetti.md`, «Acquisto diretto».
- Pacchetto di esempio «Ossa e regioni» (`docs/esempi/ossa-e-regioni/` e `.zip`, gioco HTML, 8 ossa a caso su 12 da mettere nella regione):
  1.1.1 caricata su Supabase (15/12/2026), legata al prodotto «Giochi extra di anatomia» (a pagamento). Testi rivisti in 1.0.1 (regione
  «Colonna e torace», «Scafoide (carpo)»); da 1.1.0 dopo ogni risposta una spiegazione breve dell'osso (`perche` nei dati, scritta dall'AI) e
  «Avanti»; spiegazioni rilette dall'autore, attività «verificato» dalla 1.1.1. Restano sul server anche 1.0.0 e 1.1.0 (l'app usa la più recente).
- GitHub Pages attivo (ramo `main`, cartella radice): online su `alefiumi.github.io/dextera`.

## Situazione al 20/11/2026
- **Online** su `alefiumi.github.io/bodymania`: GitHub Pages pubblica dal branch `pwa`. App `APP_VERSION` 63, contenuti
  `version` 10 (`corpo` 11, `cervello` 2, `cuore` 1, `polmoni` 1). Usata dall'autore e da circa 40 amici.
- **Come si lavora**: le modifiche si fanno e si salvano sul branch di sviluppo della sessione (ultimo: `pwa-259gcu`); si
  pubblica solo quando l'autore dice "pubblica", portando `pwa` avanti allo stesso commit (solo avanzamento, mai riscrivere).
  Chiedere sempre prima di commit e push. A ogni file dell'app cambiato aumenta `APP_VERSION`; a ogni contenuto cambiato le `version`.
- **Supabase** (progetto `zxtamxgmvtgvpgngecyz`, piano gratuito, regione UE Parigi): applicati dall'autore tutti i file di
  `supabase/migrations/` fino a `20261120110000_trigger_privato.sql` (i due sui testi dei badge sono facoltativi: non verificato
  se applicati). Quando un file cambia regole lette dall'app, si pubblica prima l'app (compatibile con prima e dopo) e poi si
  applica il file. Security Advisor: restano solo gli avvisi voluti su `delete_my_account()` e `my_profile()` e la protezione
  dalle password trapelate (solo piani a pagamento). Query Performance azzerato il 20/11: le query dell'app stavano a 2–4 ms.
- **Accesso**: email e password (conferma dell'email attiva, minimo 8 caratteri anche sul server) e Google (client OAuth su
  Google Cloud, progetto "BodyMania", app pubblicata; Site URL e redirect `https://alefiumi.github.io/bodymania/`;
  per Dextera `https://alefiumi.github.io/dextera/` è nei Redirect URLs di Supabase; accesso con Google provato dall'autore).
  L'account dell'autore è `alessandro.fiumicelli@gmail.com` (Google più password); il vecchio `alefiumi42` è stato cancellato.
- **Ambiente cloud**: l'ambiente "bodymania" raggiunge solo l'host del progetto Supabase (prove dell'API con la chiave pubblica,
  nessuna chiave salvata). Nel container c'è PostgreSQL 16 per provare le migrazioni con un finto schema `auth`.

## Stato attuale
Codice di BodyMania con nome, chiavi e schede di Dextera. Diviso in:
- `index.html` (solo struttura), `css/style.css`.
- `js/`: moduli ES. `main.js` avvia, `content.js` carica i JSON, `shapes.js` trasforma le forme in SVG,
  `state.js` (stato condiviso `app`, salvataggio), `figure.js` (figura, zoom, pan), `explore.js`,
  `game.js` (Palestra, anche per zone), `puzzle.js`, `progress.js`, `ui.js` (cambio di modulo e tab, clic),
  `gate.js` (schermata di avvio), `account.js`, `badges.js`, `social.js` (scheda Flotta), `path.js` (scheda Percorso, per ora un segnaposto con pianeti e satelliti di `content/mappa.json`), `install.js` (pannello "Installa e usa offline": istruzioni per browser, stato della copia offline).
- Barra in basso a 4 schede (`setTab` in `js/ui.js`): **Percorso** (`path`, segnaposto fino alla fase 1),
  **Palestra** (`play`, l'ex Gioca: tutti i giochi 2D e 3D), **Atlante** (`atlas`, nell'app **DexAtlante** dalla v0.133.0: l'ex Esplora in 2D e l'atlante 3D,
  scelti con i pulsanti `#asw` in alto; scelta in `dextera-atlante`), **Flotta** (`soc`, l'ex Amici). Il **Profilo**
  (`prog`) non ha una scheda: si apre toccando la foto in alto a sinistra (`#me`, disegnata da `head()` in `state.js`).
  Percorso, Profilo e Flotta usano tutto lo schermo senza figura (classe `pg` su `body`).
- Computer e tablet in orizzontale (almeno 900 px e più larghi che alti, `@media` in fondo a `css/style.css` e in
  `atlante/index.html`): figura a sinistra e scheda a destra (griglia), senza la freccia `#fold`; in colonna la figura restava
  alta 180 px e le risposte uscivano dallo schermo. Se la finestra cambia forma e la figura era intera, si riadatta (`atHome()`).
  Segni di origine e inserzione (`ovDraw`/`drawOv()` in `figure.js`) in pixel dello schermo, ridisegnati a ogni zoom: prima
  erano in unità del disegno e su un computer (o ingrandendo) i cerchi O e I coprivano mezza figura.
- Figura: barra `.tbar` sopra il disegno (moduli a sinistra, zoom a destra), mai sovrapposta; l'svg occupa
  tutta la larghezza e mantiene le proporzioni (con lo zoom si vede anche ciò che sta ai lati).
  Zoom: pulsanti, rotella, pizzico a due dita con eventi touch (su iPhone gli eventi pointer a due dita
  vengono annullati dal sistema); un dito sposta la figura quando è ingrandita.
  Doppio tocco (`doubleTapZoom()` in `figure.js`): ingrandisce 2,5 volte sul punto, molto ingrandita torna alla vista intera;
  per distinguerlo il tocco singolo sulla figura vale dopo 260 ms (`DBL` in `ui.js`, `tapAt()`).
- Puzzle: `slotAt(x,y,id)` in `figure.js` sceglie il posto vuoto più vicino entro `SLOT_PX` (28 px), anche se
  coperto da altre ossa, con precedenza al pezzo in mano; altrimenti l'osso sotto il dito (errore).
  Il pezzo trascinato è disegnato alla scala della figura, con il centro 42 px sopra il dito. I pezzi sono la sagoma intera
  del lato principale della vista (`sf`, riquadro `sb`), anche delle parti coperte da altre ossa: una costa si vede intera.
  Il pezzo in mano vince se il suo posto è entro 8 px dal posto più vicino.
- Menu della figura: un pulsante per modulo ("🦴 Corpo · Anteriore ▾", "🧠 Cervello ▾") apre l'elenco delle viste del modulo
  (`viewMenu()` in `figure.js`, `#vmenu`); la vista scelta per ogni modulo è in `app.bases`, salvata in `dextera-2d` con `grp`.
  Con tre moduli, su schermi stretti i pulsanti dei moduli non aperti mostrano solo l'icona (`.mn`); un modulo può dare nel suo
  JSON i nomi di "singole/gruppi" (`grpn`) e il testo di Esplora (`expl`).
  Viste (`views` e nomi `vnames` nei contenuti): corpo `a` `p` `ld` `ls` `s` `i` (anteriore, posteriore, laterale destra e
  sinistra, superiore, inferiore); cervello `ls` `ld` (facce laterali), `m` (mediale: faccia mediale del destro), `f` anteriore, `p`
  posteriore, `s` superiore, `i` inferiore o basale. I nomi usano i termini dell'anatomia (`BODY_VIEWS`, `BRAIN_VIEWS`, `ZVIEWS` in
  `contenuti_2d.py`: "Superiore (craniale)", "Inferiore (basale)", "Piede · plantare"…). In Esplora, se una struttura nella vista
  si vede poco, la scheda dice in quali viste si vede bene (`seenIn()` in `explore.js`).
  Tutte le viste di un modulo stanno nello stesso spazio 300×H (stessa scala, ognuna centrata); cambiando vista e con ⟲ la
  figura si adatta al disegno della vista (`resetZoom`), il riquadro può essere più largo della figura (`maxW`, `clampT`).
- Viste di zona (`zviews` in `corpo.json`): `mp`/`md` mano palmare e dorsale, `pd`/`pp` piede dorsale e plantare, solo il
  lato destro. I gruppi `cranio` (vista `ld`), mano e piede hanno `zv` (vista preferita): Ricomponi li gioca lì e Trova chiede lì
  le loro ossa, con `setView(v,true)` (temporanea, non cambia `app.bases`); nel menu compare anche la coppia della zona.
  `baseView()` torna alla vista del menu a ogni domanda, al menu dei giochi e al cambio di scheda.
- `vis[v]`: quota della sagoma visibile in quella vista. Giochi e puzzle usano solo strutture con almeno il 25% visibile
  (`visibleIn`, `MIN_VIS`): niente pisiforme da dietro. Lo zoom sulla zona usa le proporzioni del riquadro sullo schermo.
- Safari a volte non ridisegna l'svg quando cambia altezza (scheda abbassata) e mostra la figura due volte: un ResizeObserver
  in `figure.js` lo costringe a ridisegnare. Non provato su Safari vero dall'AI.
- Altezza su iPhone: `body` usa `--app-h` = `innerHeight`, aggiornata in `main.js` a ogni resize, focusout, pageshow e ritorno
  in primo piano (con la pagina riportata in cima): nell'app installata, dopo la tastiera o il ritorno da Google, Safari lasciava
  la barra in basso a metà schermo con una fascia nera sotto. Non provato su iPhone vero dall'AI.
- Scheda sotto la figura dentro `#pw`: la freccia `#fold` sul bordo in alto a destra la abbassa (striscia di due righe
  scorrevole, in gioco resta la domanda) e la rialza; scelta in `dextera-fold`. Stessa freccia nell'atlante 3D (`dextera-fold3d`).
- Spunta verde in alto a destra (`#off`) quando la copia offline è pronta; il pulsante "Installa l'app"
  nell'Atlante 2D compare solo fuori dall'app installata.
  Installazione (`installNow()` in `install.js`): su Android con la richiesta del browser (`beforeinstallprompt`) un tocco apre
  la finestra di installazione; su iPhone (Apple non lascia installare i siti da soli) una guida a schermo intero (`#iguide`)
  con i tre passi, le icone di Condividi e "Aggiungi alla schermata Home" e una freccia verso Condividi; nei browser dentro
  altre app (Instagram, Facebook, Gmail…) dice di aprire in Safari o Chrome. Nel browser, dopo l'avvio, una striscia
  "📲 Installa l'app sul telefono" sopra la barra in basso (`#ibar`, chiusa con ✕ non torna: `dextera-installhint`).
- `content/`: `index.json` (versione globale, ordine dei moduli), `corpo.json`, `cervello.json`, `cuore.json`, `polmoni.json`,
  `neuro-strutture.json` (testi dei gruppi del cervello), `nervi-cranici.json`, `mappa.json` (percorso, vedi sotto). Ogni file ha `version`.
  Le forme sono descrizioni come `{"poly":"M…"}`, `{"ln":[x1,y1,x2,y2,spessore]}`, `{"stack":[x,y,w,h,n]}`
  (tipi in `js/shapes.js`). Quando cambi un contenuto, aumenta la `version` del file e quella di `index.json`.
- Serve un server locale (`python3 -m http.server`): con il doppio clic su `index.html` (`file://`) moduli e JSON non si caricano.
  Non usare `npx serve`: reindirizza `/atlante/index.html` → `/atlante` e il service worker rifiuta le risposte reindirizzate
  (atlante vuoto, app che non si apre offline). GitHub Pages non reindirizza.
- PWA: `manifest.webmanifest`, icone in `icons/` (pianeta con un satellite su fondo indaco; PNG generate da uno script
  Python senza pacchetti, lo script non è nel repo), `sw.js`. Cache: `dextera-app-<APP_VERSION>`, `dextera-content-<versione>`,
  `dextera-3d-<MODEL_VERSION>`.
  Il service worker copia in cache l'elenco `APP_FILES` all'installazione e serve l'app dalla cache; all'installazione
  scarica anche i contenuti se la versione è cambiata (una versione nuova dell'app può richiedere il formato nuovo).
  **Versione dell'app** (dal 19/11/2026, numerazione classica MAGGIORE.MINORE.CORREZIONE, fase «alpha»): `APP_VERSION` in `sw.js` è
  per esempio `'0.69.0'` e nell'app si legge «Dextera alpha v0.69.0» (profilo, Privacy e dati; pannello Installa; `appVersion()` in
  `install.js` la ricava dal nome della cache). 0 → 1 quando l'app esce dalla prova (rilascio pubblico); il numero di mezzo +1 per ogni
  funzione nuova (la correzione riparte da 0); l'ultimo +1 per ogni commit che cambia un file dell'app (correzioni e ritocchi).
  Prima del 19/11 era un numero solo (fino a 68). I contenuti (`version` dei JSON) restano numeri interi a parte.
  **Quando modifichi o aggiungi un file dell'app, aumenta `APP_VERSION` in `sw.js`** (e aggiorna `APP_FILES`
  se aggiungi o togli file), altrimenti chi ha l'app installata continua a usare la versione vecchia.
  I contenuti stanno in una cache separata per versione: a ogni avvio con rete il service worker legge
  `content/index.json` e, se `version` è cambiata, scarica tutto il set (moduli, `nc` e `files`) e lo usa
  dall'apertura successiva, mostrando un avviso. `content.js` chiede i file con `?v=<versione>` così una pagina
  aperta non mescola versioni diverse. Un file di contenuto nuovo che non è un modulo va elencato in `files`.
- Durante lo sviluppo il service worker serve i file vecchi finché `APP_VERSION` non cambia: per vedere subito
  le modifiche usa una finestra in incognito, oppure "Update on reload" negli strumenti per sviluppatori.
- Su iPhone l'app installata può avere una memoria separata da Safari: va aperta dall'icona una volta con la
  rete. L'app avvisa con "Pronta: da ora funziona anche senza connessione" e lo stato è nel pannello di installazione.
- Browser: iPhone con Safari, Chrome, Edge e Firefox (iOS 16.4+, voce "Aggiungi alla schermata Home");
  Android con Chrome, Firefox, Samsung Internet, Edge. Provati dall'AI solo Chrome desktop ed emulazione mobile.

Contenuto del gioco:
- Moduli 2D: `corpo` (121 ossa singole in 26 gruppi, sei viste; 208 muscoli), `cuore` ("🫀 Cuore e vasi", apparato
  cardiovascolare: 358 strutture in 16 gruppi, otto viste: cuore e grandi vasi da quattro lati, solo il cuore faccia anteriore e base,
  arterie e vene di tutto il corpo (`thin`: bordo del colore del vaso); vasi del corpo raggruppati per regione, calcolata in
  `proietta_2d.mjs` dalla posizione rispetto a sterno, omero e femore; 5 casi), `polmoni` ("🫁 Polmoni": 81 strutture in 5 gruppi,
  sei viste: quattro lati, bronchi con vasi polmonari, albero bronchiale; 4 casi) e `cervello` (106 strutture in sette viste; fino al
  18/11/2026 erano due moduli, `lat` e `sag`: gli id `b.*` e la maestria sono gli stessi), 12 nervi cranici.
- Disegni 2D ricavati dal modello 3D (non più a mano): `node atlante/build/proietta_2d.mjs <tmp.json>` (gira anche nel cloud:
  legge solo i `.glb` del repository, pochi secondi) proietta ossa, viste di zona di mano e piede (assi principali delle loro ossa),
  sagome intere delle singole ossa, encefalo e aree di origine e inserzione (z-buffer in software, contorni dei pixel visibili → tracciati SVG; senza pacchetti
  npm), poi `python3 atlante/build/contenuti_2d.py <tmp.json>` scrive `content/corpo.json`, `cervello.json`, `cuore.json` e `polmoni.json`
  con nomi, descrizioni (`desc` di `dati.json`), gruppi, muscoli e casi (tutti i testi da `testi/`, vedi sotto). Di solito li lancia
  `python3 atlante/build/testi.py`, che rifà tutto. Ogni struttura ha `s.<vista>` (forme per vista: ogni lato è
  un tracciato a sé, il primo è il lato principale della vista: destro, sinistro guardando da sinistra; nel cervello il sinistro
  nelle viste con i due emisferi), `c`, `sf`/`sb`/`vis` e `g` (gruppo); i gruppi hanno `m` (membri). Nel cervello i
  gruppi sono i lobi (partizione) più aree che si sovrappongono (`area: true`: Broca, Wernicke, giro precentrale, talamo…).
  Esclusi dal 2D: ossicini, cellule etmoidali, seni, cartilagini di naso e laringe, sesamoidi; denti e cartilagini costali
  sono una voce ciascuno; nel cervello i nuclei profondi (si vedrebbero attraverso gli spazi tra le superfici).
- Muscoli 2D: ossa di origine e inserzione dall'osso più vicino alle aree della fonte; dove la fonte non ha l'area, dal testo
  della scheda (`src: 'testo'`, segnalato nel pannello). 154 muscoli hanno origine e inserzione (usati nei giochi).
  Aree segnate dalla parte sbagliata nella fonte: correzioni `sposta_aree` in `testi/correzioni.json` (es. capo breve del bicipite femorale).
- Figura: menu Corpo/Cervello con le viste (vedi sopra) e "Ossa singole/Gruppi" ("Giri e solchi/Lobi e aree" nel cervello),
  scelte salvate in `dextera-2d`. Le viste sono nell'svg insieme (una sola visibile), le marcature valgono in tutte.
  Con i gruppi tutti i giochi usano i gruppi (`items()`, `itemOf()` in `state.js`); la risposta è giusta se si tocca un membro.
  Trova: con le singole si sceglie prima il gruppo, e per le ossa piccole la figura si ingrandisce sulla zona. Ricomponi: con le
  singole i pezzi sono le ossa di un gruppo (zona ingrandita), con i gruppi sono gruppi interi. Maestria: chiavi diverse per
  singole (`o.femur`, `b.precentral-gyrus`) e gruppi (gli id dei vecchi 22 gruppi: `femore`, `carpo`… e dei lobi).
- Modalità: Ricomponi (puzzle con trascinamento), Componi (`build`: puzzle vero su schermo vuoto, `.view.bare`: si vedono solo i pezzi
  già messi; il primo si sistema da solo al suo posto, gli altri sono giusti se il centro cade entro max(22 px, 18% della diagonale)
  dal loro posto, cioè nella posizione giusta rispetto ai pezzi già messi; `freeDrop()` in `puzzle.js`, posti misurati prima di
  nasconderli in `G.box`; vicino ma fuori: "ci sei quasi" con la direzione; 5 cuori; nel corpo zone intere di più gruppi,
  `BUILD_ZONES`: mano, piede, cranio e mandibola, colonna, gabbia toracica, arto superiore e inferiore), Tendine-ponte, Caso clinico (indizi progressivi),
  Trova la struttura, Origine e inserzione, Funzione → struttura, Nervi cranici, Misto.
- Zoom e pan sulla figura (pulsanti, pizzico, rotella), XP, livelli, serie di giorni, maestria per struttura.
- Salvataggio locale: `localStorage`, chiave `dextera-v1`. **L'account è facoltativo**: senza account si gioca e si
  esplora tutto come prima e i progressi restano solo sul dispositivo.
- Schermata di avvio (`js/gate.js`, `#gate` in `index.html`): l'app si prepara sotto. Con rete controlla se c'è una
  versione nuova del service worker (`reg.update()`; se si installa, attende `controllerchange` e ricarica una volta,
  guardia in `sessionStorage` `dextera-upd`), ricarica anche se arrivano contenuti nuovi mentre è aperta, poi sincronizza.
  Senza rete entra subito (tutto in locale). Se non c'è un account chiede di accedere (vista Accedi, sotto "Registrati"
  e "Continua senza account"; la scelta ospite si ricorda in `dextera-guest`). Dopo la prima registrazione chiede il nome.
- Account (`js/account.js`): email e password o Google (Supabase Auth, flusso PKCE). La libreria `vendor/supabase.js`
  (supabase-js 2.118.0, UMD) si carica solo se c'è una sessione o si apre l'accesso. Configurazione in `js/config.js`
  (indirizzo del progetto e chiave pubblica; vuoti = solo locale). `startAccount()` restituisce ok / offline / expired / none.
  `dextera-acct` ricorda l'ultimo account usato e `dirty` (progressi salvati qui e non ancora inviati, es. giocando
  offline): se la sessione non vale più, all'avvio con rete si chiede di accedere di nuovo con un avviso; chi continua
  senza accedere trova nel profilo "Accedi e sincronizza". Uscendo con "Esci" l'account si dimentica.
  I progressi del dispositivo ricordano l'account a cui appartengono (`S.owner` {uid, email}, dopo la prima sincronizzazione):
  entrando con un account diverso non si uniscono da soli: la schermata "Su questo telefono ci sono altri progressi"
  (`showOwner()` in `gate.js`, `A.conflict`) propone "Importa i dati del telefono in questo account" (`importDevice()`: se
  l'account non ha una password ne chiede una, così si entra con Google e con email e password; facoltativo, elimina il vecchio
  account con la sua password, usando un client Supabase a parte che non tocca la sessione) oppure "Inizia da zero"
  (`resetLocal()` in `state.js`). I progressi da ospite (senza `owner`) si uniscono come prima. Nel riquadro Account
  "Aggiungi password" per chi è entrato solo con Google. La cancellazione libera subito il nome utente
  (`20261119130000_nome_libero.sql`: resta in `deleted_username`, il ripristino lo restituisce se è ancora libero). Nel riquadro Account "Collega Google" (`linkIdentity`, serve "manual
  linking" attivo su Supabase) per entrare con Google nello stesso account invece di crearne un secondo.
  Password: il link "Password dimenticata" (evento `PASSWORD_RECOVERY`, `A.recovery`) apre a tutto schermo "Scegli una nuova
  password" (`showRecovery()` in `gate.js`, due campi; si esce solo salvando o con "Annulla ed esci"); "Cambia password" nel
  profilo chiede quella attuale (verificata con un client a parte, `setNewPassword()`); dopo ogni cambio si chiudono le sessioni
  sugli altri dispositivi (`signOut({scope:'others'})`).
  Rete: `online()` in `account.js` (usato da account, avvio, profilo e amici) non si fida di `navigator.onLine` falso (su Mac con
  VPN o schede di rete virtuali Chrome dice "senza rete" anche quando c'è e l'app non sincronizzava più): `checkNet()` prova a
  raggiungere Supabase (`/auth/v1/health`, `no-cors`) e se risponde la rete c'è.
  All'accesso i progressi locali si uniscono al server tenendo il valore più alto (XP, risposte, maestria per voce;
  per la serie vale il giorno più recente; profilo: vince la modifica più recente, `profile_at`), poi dopo ogni `save()`
  parte un invio (3 s). Le partite finite vanno in `dextera-queue` e si inviano con upsert che ignora i doppioni.
- Profilo (dalla foto in alto, `js/progress.js`, a tutto schermo senza figura): foto (ritagliata a 128×128 JPEG e salvata
  come testo `data:` in `profiles.avatar`, così si vede offline), nome (con account: unico, regola `NAME_RE`), ruolo,
  presentazione; statistiche, badge, riquadro Account (sincronizza, cambia password, esci) e maestria, con la scelta tra corpo
  e cervello (toccando una voce si apre nell'Atlante 2D nel suo modulo).
  Profilo locale in `S.prof`; funziona anche senza account.
- Badge (`js/badges.js`): 28 (20 di BodyMania e 8 della fase 5, vedi «Profilo e competenze»), calcolati sul dispositivo dopo ogni `save()` (avviso "Nuovo badge"); `S.badges` {id: data},
  statistiche delle partite in `S.stats` (aggiornate da `queue.add`). Con l'account vanno in `badge_assertions`.
  Gli id e i testi devono coincidere con `badge_classes` nel secondo file SQL (`20261117120000_profilo_badge.sql`,
  che aggiunge anche le colonne avatar, role, bio, profile_at e la foto nella classifica).
- Sfondo chiaro o scuro: senza scelta segue il sistema; il pulsante 🌙/☀️ nell'intestazione (e nella barra dell'atlante
  aperto da solo) mette `data-theme` su `<html>` e lo salva in `localStorage` (`dextera-theme`). Uno script in testa a
  `index.html` e `atlante/index.html` lo applica prima di disegnare; l'atlante nell'iframe segue l'app con l'evento `storage`.

Mai provato su un dispositivo reale dall'AI (vale per BodyMania e per Dextera): il tocco e il trascinamento li ha provati solo l'autore.

## DEX e DexAtlante (v0.133.0–0.136.0, nessun SQL, 13/12/2026)
Decisioni dell'autore: **DEX** è la mascotte (compagno di esplorazione anatomica, futuro assistente; creatura eterica mutaforma, turchese con le
estremità rosse e ramate, anello al lato del naso; niente robot, gadget, *Guida galattica*, «DEX-42»); **DexAtlante** è il nome della sezione
Atlante 2D e 3D; Dextera resta il nome dell'app; Dexpedia solo un'idea. Dettagli, fasi e criteri in `docs/dex/`: `identita.md` (personaggio,
direzione artistica, tono, regole, disegni mancanti), `dexatlante.md` (specifica e incompatibilità del pacchetto), `roadmap.md` (fasi DEX 0–5,
stato iniziale, registro delle decisioni, criteri e prove), `censimento-testi.md` e `glossario.md` (1C e 1D, approvate e applicate nella v0.134.0).
Le fasi di DEX si chiamano «DEX fase N» per non confonderle con le fasi della specifica. Chi sviluppa non impersona DEX.
- DEX fase 2 (v0.135.0): `dexMorph(el,forma)`/`stopMorph()` in `dex.js` (forma del sistema per 1,9 s nella barra `#aswh`, una volta per corso,
  `morphed` in `ui.js`; si ferma con tocco, tasto, cambio di scheda, secondo piano; niente con `prefers-reduced-motion`), `.dx-in` per DEX
  dai 48 px; segnaposto delle forme = tondo con l'emoji. v0.136.0: `dexGuida(C)`/`morphGuida()` in `dex.js`, riga in `renderPath` (`path.js`,
  `dexSys`) dentro un sistema; `.lhdex` in `headHtml` e `dexLesson()` in `lezione.js` (metamorfosi al primo schermo, `L.dxm`, 60 ms dopo il
  ridisegno). Palestra: `SENZA_GIOCHI` (UCBM, LUISS) e `giochiOk()` in `dex.js`; `setTab('play')` mostra `gymEmpty()` in quelle galassie, tranne
  con un allenamento aperto (`app.L.tab==='play'`); nelle altre tutti i giochi.
- `js/nomi.js` (v0.134.0, senza import): `NOMI`, il nome della sezione in un solo punto, usato dall'app, da `atlante/atlante.js` e dal gestionale.
  Tour (`js/tour.js`): `VER = 2`, passi con `nuovo: 2` (benvenuto con DEX, passo 10 DexAtlante); chi aveva visto la versione 1 vede solo quei
  due fumetti («Novità», `nt`/`nx`), chi è nuovo il tour intero.
  v0.168.0: `VER = 3`. Con DEX che parla ogni passo (chiave `k`) prende le battute di `TOUR` con le sue espressioni (‹ › tra le battute); chi aveva
  visto la 2 vede solo la presentazione di DEX; con DEX in silenzio restano i testi neutri e chi aveva visto la 2 non vede niente.
- `js/dex.js`: `NOMI` (riesportato da `nomi.js`; `index.html` ha `data-nome`/`data-nome-label` riempiti da `ui.js`), `ASSET`
  (disegni di DEX: oggi nessuno, solo la tavola concept del pacchetto dell'autore, che non si usa come avatar), `dexImg()` (file o segnaposto
  dichiarato `.dex-ph`), `MODULI` e `atlasCtx()`: contesto di DexAtlante dal sistema aperto `P.corso()` (modulo del corso; UCBM: moduli dei
  satelliti ospiti; corsi a quiz: stato vuoto). Identificatori, scheda `atlas`, chiavi `dextera-atlante…`, cartella `atlante/` invariati.
- `ui.js` `setTab('atlas')`: figura 2D sul modulo del corso e solo i suoi pulsanti; 3D: messaggio `{type:'corso',sys}` → `useCorso()` in
  `atlante.js` (Encefalo, Cuore e vasi, Polmoni o vista iniziale; mai in partita o nella vista ridotta); stato vuoto `atlasEmpty()`; evento
  `dextera-corso` da `setCorso()`/`applyStudio()` in `percorso.js` (cambio di corso con la sezione aperta); `atlForce` per partite 3D della
  Palestra e voci della maestria del Profilo.
- DEX fase 3 (v0.141.0): battute in `js/dex-dialoghi.js` (solo dati), regole in `js/dex-voce.js` (senza DOM; prove `node --test docs/dex/voce.test.mjs`),
  fumetto `dexBolla()` in `dex.js` (`.dxsay`). Modalità `dextera-dex-mode` (silenzioso, contestuale di base, copilota con «Un consiglio di DEX»
  nell'Universo, `dexTalk()` in `path.js`), sezione DEX in Impostazioni (`dexSec()`). Lezioni: `L.dx` (ritmo, una battuta ogni 3 risposte), `q.dxh`,
  `L.dxd` (giorno della serie all'inizio, in `renderLesson`), `L.dxEnd` sul risultato. Parla solo nei tipi di `PARLA_RISPOSTA` (lezione, quiz,
  palestra, ripasso, caso) e alla fine anche dell'esame: esame, `sim`, `amm`, `prova`, `sfida` e tipi nuovi tacciono. Dettagli in `docs/dex/roadmap.md`.
- DEX statico (segnaposto): pulsante in basso, barra di DexAtlante, «Cosa studi?», riquadro dell'Universo, stato vuoto. Niente AI.
- Prova: browser integrato con `python3 -m http.server`, 18 criteri su 20 (gli altri due sono 1C e 1D), offline con il server spento; non provato su telefoni veri.

## Atlante 3D (scheda "🦴 Atlante" dell'app, vista 3D; dal 13/12/2026 si chiama DexAtlante)
`atlante/` è un atlante 3D ruotabile in stile cartoon, a strati sovrapponibili (three.js in `atlante/vendor/`,
logica in `atlante/atlante.js`). È una pagina a sé (`atlante/index.html`, si apre anche da sola) che l'app mostra in un
iframe nella scheda Atlante, vista 3D: `showAtlas()` in `js/ui.js` la carica la prima volta che si apre e la tiene in
memoria (nascosta non disegna). Dentro l'iframe la pagina toglie la propria intestazione (classe `emb`).

Offline (in `sw.js`): pagina, `atlante.js` e `dati.json` stanno in `APP_FILES`; motore three.js e modelli `.glb` in una
cache a parte (`MODEL_CACHE`, versione `MODEL_VERSION`, da aumentare quando cambi `vendor/` o un `.glb`). All'installazione
si salva la base (motore e `ossa.glb`, circa 3 MB in più); poi, a ogni avvio con la rete finché manca qualcosa, il service worker
scarica in sottofondo tutti gli altri strati, uno alla volta (`fillModels()` in `sw.js`, circa 7 MB; dal 19/11/2026, v0.74.0: prima si salvavano
solo aprendoli con la rete e offline l'encefalo non si apriva). Finiti tutti scrive il segno `atlante/.offline-completo` nella cache dei modelli:
la spunta verde (`offlineState()` in `install.js`) compare solo con app, contenuti e tutto il 3D; avviso «Atlante 3D salvato» (`models-ready`).
Se offline manca uno strato, l'atlante avvisa (`loadFail()`, `#lfail`) invece di restare su «Carico…» e riprova con la rete.
Nel pannello Strati si vede quanti strati sono salvati e c'è "Scarica tutto per offline".

Fonte: **Z-Anatomy** (CC BY-SA 4.0, derivato da BodyParts3D), scelto al posto di BodyParts3D perché ha nello
stesso modello coerente ossa, muscoli completi, legamenti, sistema nervoso centrale e periferico, vasi, visceri,
le aree di origine e inserzione dei muscoli e le etichette dei reperi già posizionate. Nomi italiani e latini
dalla Terminologia Anatomica 2 (`build/TA2.csv`). Crediti e licenze in `atlante/CREDITI.md`: i file derivati
vanno distribuiti con la stessa licenza CC BY-SA 4.0. Rene e orecchio interno (licenza non commerciale nella
fonte) sono esclusi.

File (ogni strato si scarica solo quando viene acceso; `ossa.glb` all'avvio):
- `ossa.glb` (277 parti), `muscoli.glb` (464 muscoli più 205 fasce, tendini e borse), `legamenti.glb`,
  `inserzioni.glb` (705 aree di origine e inserzione), `encefalo.glb`, `midollo.glb`, `nervi.glb`,
  `meningi.glb`, `sensi.glb` (occhio e orecchio), `vasi.glb`, `visceri.glb`. In tutto circa 8 MB.
- `dati.json`: `names` (nome inglese senza lato → [italiano, latino]), `objs` (nome della parte → [strato,
  materiale della fonte, gruppo]), `lm` (606 reperi: nome, parte a cui appartiene, punto, direzione verso fuori),
  `mus` (208 muscoli per radice del nome: parti, aree di origine `o` e inserzione `e`, gruppo funzionale,
  e `card` con origine, inserzione, azione e innervazione per tutti i 208 muscoli).
- Nei nomi delle parti il suffisso indica il lato (`.r` destro, `.l` sinistro) e, per le aree, `.o…`/`.e…`
  origine/inserzione. three.js toglie punti e spazi da `mesh.name`: il nome vero è in `mesh.userData.name`.
- Assi: Y in alto, +Z davanti, −X lato destro del corpo. Il modello è simmetrico: i reperi di destra
  valgono a sinistra cambiando segno alla X.

Come si rigenera (serve Blender; i passaggi stanno in `atlante/build/`):
1. `Blender -b Startup.blend --python build/za_export.py -- <cartella>` esporta gli strati grezzi e `za_meta.json`
   (`Startup.blend` è dentro `Z-Anatomy.zip` del repository Z-Anatomy/Models-of-human-anatomy).
2. `node build/za_optimize.mjs <cartella> <uscita>` semplifica e comprime (pacchetti npm `@gltf-transform/*`, `meshoptimizer`).
3. `python3 build/za_dati.py <cartella>/za_meta.json atlante/dati.json` unisce metadati e TA2, poi applica `testi/`
   (non provato dopo il passaggio a `testi/`: serve l'esportazione da Blender). Per aggiornare solo i testi senza Blender:
   `python3 atlante/build/testi.py` (vedi «Testi verificabili»).

Funzioni dell'atlante (in `atlante.js`):
- Pulsante ⟲ all'inizio della barra (`homeView()`): torna alla vista iniziale, tutto il corpo da davanti.
- Muscolo: tre viste, "Forma e aree", "Punti e linee" (pallino blu al centro di ogni area di origine, arancione
  per l'inserzione, linea viola che li unisce, sempre in primo piano) ed "Entrambe"; reperi della fonte entro 2,5 cm dai punti.
- Gruppi (`COMBO`, da `DATA.combo`): zampa d'oca, ischiocrurali, cuffia dei rotatori, tricipite della sura, quadricipite.
- Ricerca senza accenti, con abbreviazioni e nomi comuni (`SYN`: SIAS, SIPS, zampa d'oca, Broca…).
- Encefalo (pulsante 🧠): sezioni assiale, coronale e sagittale con cursore (piano di taglio su tutta la scena;
  durante il taglio il contorno è spento e le superfici sono a due facce) e scomposizione in 9 strati (`ST`, da `DATA.strati`), dalla
  dura madre ai ventricoli. Dura madre e aracnoide craniche non sono nella fonte: `makeShells()` le genera
  avvolgendo la corteccia, forma schematica dichiarata nel pannello.

Cuore e vasi (🫀) e Polmoni (🫁), separati come voluto dall'autore (`SYS` e `openSys()` in `atlante.js`, pulsanti nella barra e
nel pannello Strati): ogni apparato mostra solo le sue parti, con strati da accendere (cuore e vasi: arterie, vene, grandi vasi della
base, cuore, coronarie e vene del cuore, valvole e muscoli papillari; polmoni: pleura trasparente, lobi, trachea e bronchi, vasi
polmonari), viste pronte (fra cui "Solo il cuore", come l'encefalo) e le sezioni sul riquadro dell'organo (`S.cutOn`).
I due apparati si accendono anche insieme (`S.on`, pulsante "Aggiungi …" nel pannello) e dal pannello Strati come strati
(`toggleSys()`, senza aprire il loro pannello). Nei pannelli di encefalo e apparati
"👁 Solo …" (`S.solo`) toglie tutto il resto (scheletro, muscoli, altri strati) e si rimette con lo stesso pulsante.
Nel pannello iniziale dell'atlante: "Sezione del corpo intero" assiale, coronale e sagittale con cursore (`cutHtml('body')`).
Con una sezione attiva il tocco scarta le intersezioni nella parte tagliata via (`kept()`): si seleziona ciò che si vede sul taglio.
Disegno solo quando serve (`loop()`/`wake()` in fondo ad `atlante.js`): si ridisegna durante tocchi, movimenti della vista e per 1,5 s
dopo ogni cambiamento (`refresh()`, caricamenti, messaggi dall'app); da fermo 0 fotogrammi, in secondo piano il ciclo si ferma
(`visibilitychange`). Prima disegnava 60 volte al secondo anche fermo e il telefono si scaldava e rallentava anche le altre app.
Memoria grafica: le parti nascoste (strati spenti) liberano subito la loro copia nella GPU (`m.userData.gpu`, `geometry.dispose()`:
three.js la ricarica da sola dai dati in memoria quando tornano visibili); in secondo piano o con l'atlante non in uso da 20 s
si libera tutta (`freeGPU()`).
`organOf()` in `atlante.js`, `organo()` in `build/torace.py` e in `proietta_2d.mjs` usano le stesse regole: tenerle uguali.
Colori: cuore destro blu e sinistro rosso; arterie polmonari blu e vene polmonari rosse (sangue venoso/ossigenato, come nei libri).
Testi di cuore, vasi principali e polmoni in `testi/torace.json` (scritti dall'AI, da verificare) con i nomi italiani corretti
(TA2 diceva "valvola canina" per la tricuspide…); gli altri vasi hanno un testo ricavato dalla gerarchia della fonte
("Arteria, ramo di…", fonte Z-Anatomy). Nomi e testi degli strati dei due apparati (`SYS`) in `DATA.sistemi`, da `testi/gruppi.json`. Giochi 3D **Cuore e grandi vasi** e **Polmoni** (serie `cuore`, `polmoni`): solo parti visibili
da fuori (dei bronchi solo trachea e bronchi principali). Nella fonte mancano il pericardio e il lembo anteriore della mitrale.
Sistema linfatico: **non esportato**. È nella collezione 6 di `Startup.blend`, che `za_export.py` salta (`LAYERS`); per averlo
serve rieseguire l'esportazione con Blender (non disponibile nel cloud) aggiungendo la collezione 6 come strato `linfatico`.

Correzione all'esportazione: `Ciliary body-curve.l` in `sensi.glb` esce con una trasformazione sbagliata (anello di 2 m
dietro lo scheletro); `atlante.js` lo sostituisce al caricamento con la copia speculare del destro (`MIRROR_FIX`, da `DATA.specchia`, cioè dalle correzioni `specchia` di `testi/correzioni.json`).

Correzioni alla fonte: in 12 muscoli Z-Anatomy ha origine e inserzione scambiate (piccolo pettorale, dentato anteriore,
trapezio, scaleni anteriore e medio, tiroioideo, retto dell'addome, retti e obliquo inferiore della testa; capo
sternocostale del grande pettorale). Sono correzioni `inverti_aree` e `aree_origine` in `testi/correzioni.json`, applicate da
`correggi_aree()` in `build/testi.py` (riparte sempre dal tipo scritto nel nome dell'area, quindi è idempotente); il pannello lo segnala.
I "muscoli qui vicino" di un repere contano solo le aree il cui osso più vicino è quello del repere.

Cosa viene dalla fonte e cosa no: forme, posizioni dei reperi, aree di origine e inserzione e nomi vengono
dalla fonte. Scritti dall'AI a memoria, da verificare su un atlante: le schede dei 208 muscoli, le descrizioni (tutte le ossa,
i reperi, quasi tutte le strutture dell'encefalo), i testi di gruppi, strati, nervi cranici e casi clinici. Tutti in `testi/`.
Giochi sul modello 3D (si rifanno uno alla volta; quelli 2D restano come sono). Fatto: **Trova la struttura** in tre
serie (ossa, muscoli, reperi), nella Palestra sotto "Sul modello 3D". Il menu chiama `play3d()` in `js/ui.js`, che apre l'Atlante
in 3D e manda all'iframe `{bm:1,type:'game',set}` (anche in attesa del messaggio `ready` se l'atlante non è ancora carico);
l'atlante gioca (`startGame`, `gameTap`, `gamePanel` in `atlante.js`) e rimanda `res` (ogni risposta: XP, serie, maestria
con chiave `3d:<serie>:<nome>`), `end` (bonus) e `menu`. XP e salvataggio restano solo nell'app.
Si chiede solo ciò che si vede da fuori ruotando il modello: `seenFrom()` disegna la scena da 26 direzioni con un colore
per candidato e conta i pixel (ossa e muscoli ≥ 4 su 200×400, reperi come pallini di 5 mm ≥ 4 su 300×600). Restano 131 ossa
(esclusi denti, ossicini, cellule etmoidali, seni, cartilagini di naso e laringe), 131 muscoli (esclusi i profondi, es.
sovraspinato) e 470 reperi (numeri di BodyMania; ricontati il 18/11/2026 con `node atlante/build/visibili.mjs`, che salva gli elenchi
in `atlante/build/visibili.json`: 131 ossa, 150 muscoli, 496 reperi, 204 domande di origine e inserzione). Le domande si scelgono prima per famiglia (`famOf`: coste, falangi, vertebre…).
Fatto anche: **Origine e inserzione** (serie `oi`): si chiede l'origine o l'inserzione di un muscolo e si tocca l'osso; la
risposta è giusta se il punto toccato dista al massimo 1,2 cm (`OI_TOL`) da un'area di quel tipo della fonte (distanza dai
triangoli, `distToArea`). Se sbagliata, il pannello dice se lì c'è l'area di un altro muscolo. Dopo la risposta si vedono
le aree e la linea del muscolo sul lato toccato (vista `mv:'areas'`, senza la forma) e il testo della scheda (dell'AI).
Domande: 120 origini e 83 inserzioni con almeno un'area visibile da fuori (conteggio a 400×800, le aree di mano e piede
sono piccole). Refusi della traduzione italiana di TA2: correzioni `refuso` in `testi/correzioni.json`.
Fatti anche (18/11/2026): **Ricomponi** (`ricomponi`: le ossa di una zona di `ZONES` diventano trasparenti, si sceglie un pezzo
e si tocca il suo posto; il raggio cerca solo tra i posti vuoti, anche dietro altre ossa), **Tendine-ponte** (`ponte`: osso di
origine e poi di inserzione, ossa = osso più vicino alle aree della fonte, come nel 2D; 76 muscoli), **Caso clinico** (`caso`:
indizi progressivi, si tocca il muscolo; casi di `content/corpo.json` mandati dall'app nel messaggio del gioco, solo quelli con
un muscolo visibile da fuori) e **Nervi cranici** (`nervi`: encefalo e solo i 12 nervi cranici accesi, ossa trasparenti; si
chiede il nome o la funzione da `nervi-cranici.json`, anche questi mandati dall'app; `crNum()` riconosce anche i rami di V,
VII, VIII). Funzione → struttura resta solo 2D: in 3D più muscoli hanno la stessa azione e il tocco sarebbe ambiguo.
I casi clinici del corpo sono 28 (12 scritti il 18/11 e 7 il 19/11/2026 dall'AI: da verificare; in `testi/casi.json`), validi anche nel 2D.
Badge "Esploratore 3D": quattro sfide 3D diverse (testo aggiornato in `20261118150000_badge_3d.sql`, facoltativo).

Requisiti dell'autore per il 3D (16/11/2026):
- Fluidità: 60 fps fissi su iPhone 15 con il solo scheletro della prima versione. Con più strati accesi
  non è ancora stata misurata sul telefono.
- Strati sovrapponibili, come nei software di visualizzazione anatomica: scheletro, muscoli con la forma vera,
  cervello con le sue aree, sistema nervoso, ciascuno da accendere o spegnere sopra gli altri.
- Precisione scientifica in ogni modalità di gioco: l'app serve per studiare e passare gli esami.

## Testi verificabili (`testi/`, sezione 12 della specifica)
Tutti i dati anatomici scritti a parole stanno in `testi/`, un file per tipo: `muscoli.json` (208: nome, latino, origine,
inserzione, azione, innervazione), `ossa.json` (159 del modello più denti e cartilagini costali del 2D, `solo2d`), `reperi.json`
(606; le 19 voci con `vedi` hanno nome e descrizione nella voce di un osso o dell'encefalo che ha lo stesso nome nella fonte),
`encefalo.json` (strutture di encefalo, midollo e meningi, 3D e 2D, area di Wernicke), `nervi-cranici.json`, `gruppi.json`
(gruppi di ossa `gruppo.ossa.*`, lobi e aree del cervello `gruppo.encefalo.*`, gruppi dei moduli `gruppo.cuore.*` e `gruppo.polmoni.*`,
gruppi di muscoli e strati dell'encefalo, del cuore e dei polmoni dell'atlante, descrizioni dei gruppi della fonte `gruppo.fonte.*` usate
quando una struttura non ha la sua), `casi.json` (66 casi: 28 del corpo, 14 di neurologia, gli altri di cervello, cuore e polmoni), `torace.json` (cuore, vasi, vie aeree e polmoni: nomi dove TA2 sbaglia e
descrizioni; quelle con fonte Z-Anatomy dicono da quale vaso nasce o dove sbocca un vaso secondo la gerarchia della fonte; `solo2d` = solo nel 2D).
- Casi del corpo: `muscolo` (nome inglese della fonte) oppure `struttura` (osso `o.<slug>` o gruppo di ossa del 2D, es. `rotula`, `carpo`):
  la pagina di revisione mette nel satellite giusto anche quelli con un osso (prima finivano in «Altri dati»).
- Formato: `{"version","tipo","nota","campi":{campo: etichetta},"voci":[{"id","ref",…,"dati":{campo:{"valore","fonte","stato","verifica"}}}]}`.
  L'id di un dato è `<id della voce>.<campo>` (es. `muscolo.semitendinosus.origine`). Gli id delle voci usano il nome inglese
  della fonte come gli id di `content/` (`o.femur` → `osso.femur`, muscolo `semitendinosus`, `b.precentral-gyrus` → `encefalo.precentral-gyrus`):
  non cambiano se si corregge il nome. `ref` è il nome nel modello (chiave di `dati.json`).
- Fonte: `Z-Anatomy`, `TA2`, `AI`, `docente`. Stato: `da verificare`, `verificato`, `corretto`, `segnalato`. `verifica`: null oppure
  `{"chi","quando","nota"}` (il nome del docente solo con il suo consenso; nell'app si vedrà solo «Verificato il …»).
- `testi/correzioni.json`: correzioni alla fonte con il motivo: `inverti_aree` (12 muscoli), `aree_origine` (capo sternocostale del
  grande pettorale), `sposta_aree` (6 muscoli), `refuso` (TA2), `specchia` (`Ciliary body-curve.l`).
- `python3 atlante/build/testi.py` applica tutto ad `atlante/dati.json` (senza Blender, idempotente), scrive
  `content/nervi-cranici.json` e `content/neuro-strutture.json`, rifà i moduli 2D e aumenta da sola le versioni dei file
  cambiati e di `content/index.json`. Poi va aumentato `APP_VERSION` in `sw.js` se è cambiato `atlante/dati.json`.
  `content/` e `atlante/dati.json` sono generati: mai correggerli a mano.
- I nomi di vasi, nervi, legamenti e visceri non sono in `testi/` (salvo quelli corretti in `torace.json`): vengono da TA2 (con i refusi corretti).
- `atlante/build/torace.py` tiene solo le regole per classificare cuore, vasi e polmoni (`organo()`, gruppi del 2D come regex).
- I testi sono stati portati in `testi/` dai file generati del 18/11/2026: l'uscita rigenerata è uguale, salvo i nomi italiani di
  19 strutture del cervello ora anche nel 3D, le descrizioni di ipofisi ed epifisi nel 3D e i gruppi e strati passati da `atlante.js` a `dati.json`.
- Dopo la fase 0 Dextera ha preso i 47 commit di BodyMania fino all'app 63 (cuore, polmoni, viste, Componi, privacy…): i testi di cuore,
  vasi e polmoni che BodyMania tiene in `torace.py` e `atlante.js` (SYS) sono passati in `testi/`; l'uscita rigenerata è uguale a quella di
  BodyMania 63, salvo i titoli «Atlante 2D · …» e i nomi e le descrizioni del cervello già detti sopra (più culmine e declive del verme).

## Percorso (fase 1: online dal 18/11/2026, app 65)
- File: `js/percorso.js` (regole e stato: chiavi di maestria per aspetto `o.`/`r.`/`m.`/`oi.`/`fn.`, passi fatti, stati dei satelliti,
  stella guida, giorno/obiettivo/serie con scudi in `dayTick` prima di ogni `save()`), `js/lezione.js` (lezione da 8 domande, gradi per
  maestria, prova «Lo so già», quiz finale, caso clinico con ipotesi), `js/path.js` (mappa SVG universo → sistema → pianeta → satellite,
  Elenco, Continua, glossario), `js/segnala.js` (coda `dextera-segnalazioni`, dati segnalati `dextera-segnalati`).
- Dati: `content/regole.json` (numeri), `content/percorsi/base.json` (formato dei nodi del gestionale; `caso: null` = quiz finale finché
  il satellite non ha un caso; dal 19/11/2026 (v5) tutti i 17 satelliti del corpo hanno il loro: gamba c3, ginocchio c8, coscia c6, anca c1,
  spalla c2, braccio c14, avambraccio c10, mano c9, collo c13, faccia c20, e i casi scritti apposta (dall'AI, da verificare) piede c22 (frattura
  da marcia del secondo metatarsale), schiena c23 (quadrato lombare), colonna c24 (multifido lombare), torace c25 (diaframma, paralisi del
  frenico), addome c26 (diastasi dei retti), cranio c27 (frattura della mandibola), visceri della testa c28 (retto laterale, paralisi del VI)), `content/lezioni.json` (generato da `testi.py`: reperi, id delle voci, stati non «da verificare»).
- Lezioni, quiz, ripassi, esami, allenamenti, sfide e simulazione: in alto a sinistra «‹ Indietro» (`.lback`, `data-l="quit"`, v0.108.0, al posto
  della ✕) con la destinazione nell'`aria-label` («Indietro: torna al satellite / al pianeta / al percorso / alla Palestra / alla Flotta»).
- Ritocchi grafici (v0.108.0, blocco in fondo a `style.css`): pulsanti dell'intestazione tutti da 36 px, scheda aperta della barra in basso con
- Palestra e Profilo (v0.109.0, blocco in fondo a `style.css`): un colore per sezione della Palestra (`gc-puzzle` arancio, `gc-quiz` verde
  acqua, `gc-d3` viola, classi messe da `sec()` in `game.js`), riquadri dei giochi con icona grande colorata, freccia e sollevamento al passaggio;
  «Tutte le zone» come pulsante a tendina; nel Profilo numeri con l'icona in un cerchio colorato, «Date degli esami» a tendina, badge guadagnati dorati.
- Palestra e Profilo, seconda passata (v0.113.0, blocco in fondo a `style.css`): intestazioni della Palestra con l'icona in un cerchio (`.ghero`,
  `.gic`: 🎯 zone, 🏋️ giochi) e un velo caldo; zone deboli come pulsanti che aprono la zona (`.zwl`, `data-z="open"`); riquadri dei giochi
  più bassi sul telefono (descrizione su due righe). Profilo: ogni riquadro con un bordo in alto e un'icona del suo colore (`--sc`, icona in
  `.kick::before` con testo alternativo vuoto); badge guadagnati per primi, quelli da prendere con il lucchetto e la descrizione su due righe.
- Flotta (v0.110.0, blocco in fondo a `style.css`): intestazione spaziale (`.ghead.fhero` in `HEAD` di `social.js`, cielo stellato e razzo),
  righe delle classifiche arrotondate con la propria in oro, casate con il velo del loro colore, equipaggi con il bordo viola, «I migliori» con
  l'intestazione in una fascia.
  l'icona in una pillola, pulsanti alti almeno 44 px con ombra e pressione, chip a pillola, riquadri con raggio 20 e ombra morbida.
- Percorso e lezioni (v0.112.0, blocco in fondo a `style.css`): nel cerchio di ogni passo l'icona del suo tipo (`STEPI` in `path.js`, classe
  `stpi`: `.si` e `.sti` sono già usate da altri stili) con il lucchetto in un cerchietto se bloccato; passo da fare con un velo del colore
  dell'app, consigliato dorato; righe dei satelliti del pianeta con la barra dei passi (`.sbar`). Lezioni: barra più spessa, etichetta in
  pillola, domanda in grande, risposte con la lettera A, B, C… (contatore CSS su `.q`, per `data-l` opt, cans, hyp), esito in una fascia verde
  o rossa (`.fbh`), «Ho capito», «Avanti» e «Inizia» a tutta larghezza; risultato con tre stelle disegnate (`.rstars`) e riquadri
  giuste, XP, cuori (`.rtiles`). Prova: `pgraf.mjs` (note delle sessioni, schermate di sistema, pianeta, satellite e lezione).
- Nelle lezioni muscoli e reperi non si toccano nel 2D (muscoli: scelta e nome; reperi: tocco sull'osso). Tocco sul 3D: vedi «Corso del corpo sul modello 3D».
- Casi con un osso per risposta (`bid`, gruppo del 2D: `rotula`, `carpo`): `caseIds()` in `percorso.js` li porta alle ossa del gruppo, così
  valgono per l'esame del pianeta (`esameCasi`) e per il distretto giusto (`caseSat`); prima finivano nel primo satellite del pianeta.
- SQL: `supabase/migrations/20261121090000_dextera_percorso.sql` (path_progress, dextera_settings, error_reports, error_report_flags,
  vista admin.segnalazioni), provato con PGlite (36 prove RLS). Applicato dall'autore il 18/11/2026 (tabelle, RLS e trigger controllati; Security Advisor senza avvisi nuovi).
- Aspetto (18/11/2026, sul modello del prototipo): due zone, `.pmain` (briciole, Mappa/Elenco e mappa su cielo stellato con pianeti sfumati)
  e `.pside` (Continua con obiettivo e serie, riquadro del livello con avanzamento e legenda, oppure i passi del satellite). Telefono: una
  sotto l'altra e la mappa alta al massimo lo schermo meno intestazione e barre, così si vede intera; nel satellite la mappa è nascosta.
  Computer in orizzontale: mappa a sinistra ferma e riquadri a destra (media query in fondo alla parte del Percorso di `style.css`).
  Palestra e Flotta con lo stesso stile (19/11/2026, v0.69.0): testata in un riquadro, giochi della Palestra in riquadri a due colonne
  divisi in sezioni 2D e 3D (`renderMenu` in `game.js`), Flotta a riquadri con classifica a barre, interruttore Tutti/Amici e l'anteprima
  «In arrivo» delle casate (dalla v0.93.0 le casate grandi Nova, Pulsar, Quasar, Nebula; `renderSocial` in `social.js`).
  Atlante nello stesso stile (19/11/2026, v0.70.0): scelta 2D/3D come interruttore `.seg3` (`#asw`, `aria-pressed`); scheda 2D con
  etichetta piccola e titolo (`.atl` in `explore.js`), legenda della maestria con i pallini del Percorso, riquadro «Usala come un'app»;
  nell'atlante 3D stessi colori dell'app (`--on-acc`), barra a pulsanti più alti, etichetta sopra ogni titolo, home con sei riquadri (`.hub`).
  Profilo nello stesso stile (19/11/2026, v0.71.0, `renderProg` in `progress.js`): riquadro con foto, nome, livello e barra verso il livello
  successivo, quattro numeri in riquadri, badge, account e privacy, maestria con barra; sul computer due colonne indipendenti (`.pcol`),
  sul telefono una colonna nell'ordine profilo, numeri, badge, account, privacy, maestria (`order` in `style.css`).
  Schermata di avvio nello stesso stile (19/11/2026, v0.72.0, `gate.js`): cielo stellato come la mappa, modulo in un riquadro con
  etichetta e titolo; interruttore Accedi/Registrati in alto (`.gtabs`, `data-g` login/signup) al posto del link in fondo.
  Caricamento (v0.75.1): il logo è un SVG (`.glogo`) in `index.html` e in `atlante/index.html`. Il satellite giallo gira con un'animazione CSS
  (`@keyframes lgorb`, 36 punti sull'orbita, in `style.css` e nello stile dell'atlante; due copie, dietro e davanti al pianeta con un clipPath).
  In v0.75.0 era animateMotion (SMIL) mostrato con `:has()` e su iPhone non girava. Avvio: `#gate.busy` (messo da `wireGate()` con un
  MutationObserver quando in `#gbody` c'è `.spin`) fa girare il satellite e mette il logo al centro dello schermo. Atlante 3D: logo al centro
  mentre si carica il modello (`#msg`) e in un riquadro sopra il modello mentre si carica uno strato (`#busy`, segue `S.loading` in `panel()`).
  Un giro al secondo, anche con «riduci movimento» (scelta dell'autore): è un indicatore di caricamento; in v0.75.2 stava fermo e sull'iPhone dell'autore non girava.
  Sotto la scritta di caricamento la versione («alpha v0.75.2», `#gver`, da `appVersion()`; solo durante il caricamento e se la copia c'è già).
  Schermata di avvio, grafica nuova (v0.114.0, blocco in fondo a `style.css`): nebulose e stelle che brillano (`#gate::before`, ferme con
  «riduci movimento»), orbite lontane (`#gate::after`), titolo in rilievo, tre punti dell'app in pillole (`.gfeat` in `index.html`, nascosti
  durante il caricamento), riquadro dell'accesso con il bordo a colori, «Accedi con Google» con il logo G (`.gg`), campi con `aria-label`;
  sul computer in orizzontale due colonne (presentazione a sinistra, accesso a destra, griglia su `.gbox` senza `busy`). Prova: `gate.mjs`.
  Copertina del profilo (19/11/2026, v0.73.0): sfondo da una galleria di sei (`BANNERS` in `progress.js`: notte, aurora, tramonto,
  oceano, foresta, sole) con sopra fino a 3 badge guadagnati in vetrina, scelti in «Modifica profilo»; foto sovrapposta al bordo.
  Dalla fase 5 (v0.86.0) sul server con il titolo scelto (`dextera_profili`) e visibili agli amici nella Flotta.
  Spazi nei riquadri: regola unica in fondo a `style.css` (`.card>.kick+…`), così righe e campi non toccano l'etichetta.
  Nel sistema ogni pianeta ha intorno le lune dei suoi satelliti (colore dello stato, `moons()`); nell'universo ogni corso è un piccolo
  sistema (dalla fase 6 cinque corsi e la scelta di «Cosa studi?»: vedi «Altri corsi e percorsi»). Intestazione: livello e titolo su due righe.
  Pulsante Indietro (‹, `.pback`) prima delle briciole: sale di un livello. Nel satellite sul telefono restano Indietro e briciole (ferme in
  alto mentre si scorrono i passi); nell'app installata su iPhone non c'è un tasto Indietro del browser.
- Sincronizzazione in `syncPercorso()` di `account.js`; senza tabelle i dati restano in coda (avviso nel profilo).

## Ripasso (fase 2, primo rilascio, v0.76.0)
- Regole in `js/percorso.js` (sezione «ripasso a intervalli»), numeri in `regole.json` → `ripasso` (e `esame` per il secondo rilascio).
  Una chiave della maestria del percorso (`o.`/`r.`/`m.`/`oi.`/`fn.`) entra nel calendario a maestria 2 (`ensureRev()` prima di ogni
  `save()`), torna dopo 1, 3, 7, 14, 30, 60 giorni (`S.rev {chiave: {i, due 'AAAA-MM-GG', t, u}}`). Risposta di richiamo giusta su una
  struttura che scade entro 1 giorno → intervallo successivo (`reviewAnswer()`: dalla lezione in `answer()` di `lezione.js`, risposte a
  scelta escluse, e dai giochi della Palestra con `onBump` in `state.js`); sbagliata → 1 giorno (la maestria scende dove si gioca).
- Ripasso del giorno (`daily()`, `S.revDay`): scelti una volta al giorno al massimo 10, i più in ritardo; i rimandati non contano come
  scaduti per la luce. Scheda in cima al Percorso con la stella guida quando c'è da ripassare (`ripHtml()` in `path.js`, prima di
  Continua); lezione `kind:'ripasso'` (`startReview()` in `lezione.js`: tocco o nome, senza cuori, +2 XP per ripasso fatto); finirlo vale un
  giorno di serie (`S.day.rip` in `dayTick`); «Altre 10» (`moreDaily()`). «Ripassa questo satellite» (`satReview()`, 5 domande).
- Luce del satellite (`light()`, `look()`): quota delle sue strutture non scadute; sotto il 70% «Da ripassare» (pieno arancio con
  l'orologio), acceso con tutto a 30 giorni o più «Brillante» (pieno dorato con i raggi). `satState()` resta nuovo/orbita/acceso;
  `look()` è solo per il disegno, i conteggi usano `lit()`.
- Data d'esame per pianeta (riquadro sotto il pianeta, `setExam()`): in `S.set.date_esame` → `dextera_settings.date_esame`; gli intervalli
  delle sue strutture si accorciano a metà dei giorni che mancano (almeno 2 ripassi prima), quelle che scadono più tardi si avvicinano subito.
- Caso dell'esame: `esame.caso` nei nodi pianeta di `content/percorsi/base.json` (formato del gestionale); null = in automatico i casi la cui
  risposta è un muscolo del pianeta (`esameCasi()`).
- SQL: `supabase/migrations/20261122090000_dextera_ripasso.sql` (review_items con RLS; vince il ripasso più recente, `ripassato_il`, con un
  trigger), provato con PGlite (20 prove). Applicato dall'autore (confermato il 19/11/2026); senza la tabella il calendario restava sul
  telefono (avviso nel profilo). Sincronizzazione in `syncRipasso()` di `account.js`; «Scarica i miei dati» include `ripasso`.

## Esame del pianeta (fase 2, secondo rilascio, v0.77.0)
- Regole in `js/percorso.js` (sezione «esame del pianeta»), numeri in `regole.json` → `esame` (domande 20, secondi 60, soglia 16,
  per_satellite 3, xp 250, caso_indizio_max 3, caso_errori_max 1); gioco in `js/lezione.js` (`startExam()`, `kind:'esame'`, `examNext()`).
- Si apre con tutti i satelliti del pianeta accesi (`examOpen()`); prima il riquadro «Esame del pianeta» (`examCard()` in `path.js`, nel
  riquadro del pianeta) dice «Esame: mancano N satelliti». Domande (`examSlots()`): almeno una per tipo di passo, almeno 3 per satellite,
  poi le altre fino a 20, senza doppioni; prima quelle che non erano nell'ultimo tentativo. Tipo: tocco o nome; a scelta solo sotto maestria 2.
- Cronometro: scadenza per domanda `q.end`, `#ltim` con `role="timer"` (numero e barra, rosso negli ultimi 10 s con un avviso a voce);
  allo scadere la risposta conta come sbagliata (`timeout()`: maestria −1, ripasso a 1 giorno). Se si cambia scheda la scadenza resta:
  al ritorno la domanda scaduta conta sbagliata. Niente cuori né aiuti; le risposte giuste di richiamo valgono come ripasso.
- Poi il caso clinico (`casoScreen`, senza tempo, ipotesi come nel progetto, al massimo 3 indizi): risolto con la risposta giusta e al
  massimo un errore; al secondo errore finisce. Caso: `P.esameCasi(pl)` (scelto in `esame.caso` o in automatico, diverso dall'ultimo se ce
  ne sono altri); senza casi l'esame è di sole 20 domande.
- Superato (almeno 16/20, in proporzione se le domande sono meno, e caso risolto): nodo del pianeta `acceso` in `path_progress` (`examPass()`),
  titolo «Esperto dell'arto inferiore» (`expertTitle()`: dell'/della/del dal nome del pianeta), +250 XP solo la prima volta. Il titolo si vede
  nel riquadro del pianeta e nell'Elenco. Non superato: i 2 satelliti più deboli (`weakSats()`: più errori, poi luce e maestria più basse) con
  «Ripassa …». `S.path.esami {pianeta: {keys, caso, n, best, t}}` resta sul telefono (non va sul server); si scrive quando si preme Inizia.
- Prova: `esame.mjs` (copia nelle note delle sessioni, Chrome headless, tutto offline): esame chiuso e aperto, non superato, tempo scaduto
  (anche in un'altra scheda), superato, XP una volta, caso con due errori, pianeta senza casi; dati e cache di BodyMania intatti.

## Palestra per zone (fase 2, terzo rilascio, v0.78.0)
- Solo nel modulo corpo (negli altri moduli la Palestra è quella di prima). In cima alla Palestra il riquadro «Tocca una zona per allenarti»
  (`zoneHead()` in `game.js`): la figura è già colorata per maestria (`refreshMastery`, le chiavi delle ossa `o.…` sono le stesse del
  Percorso), «💪 Allenati sulle zone deboli» con i nomi delle zone e «Tutte le zone» (elenco a pulsanti, l'alternativa al tocco per chi
  usa la tastiera o il lettore di schermo). Sotto, «Giochi liberi»: i giochi di prima, invariati.
- Zona = satellite. Il tocco su un osso fuori dai giochi (`zoneTap()`, da `tapAt` in `ui.js`) apre il foglio della zona (`app.Z {id, alt}`,
  `zoneSheet()`): maestria media, stato, le altre zone dell'osso («L'osso toccato sta anche in»), i giochi solo su quella zona (misto e uno
  per tipo di passo con almeno una struttura: ossa, reperi, muscoli, origine e inserzione, funzione) e «Vai al satellite» (`openSat()` in
  `path.js`). Le ossa della zona sono evidenziate e la figura si ingrandisce su di loro. Un osso condiviso apre prima la zona in cui ha meno
  compagni nel passo delle ossa (`satsOf()` in `percorso.js`: femore → coscia, poi ginocchio e anca).
- I giochi della zona sono allenamenti con il motore della lezione (`startZone()` in `lezione.js`, `kind:'palestra'`, `L.tab='play'`):
  presentazione, scelta, tocco e nome come nella lezione, 3 cuori, chiavi di maestria per aspetto e ripasso (`reviewAnswer`) come nel
  Percorso; domande dalle strutture più deboli (`zoneSlots()`, a turno tra le zone). Fine: «Ancora su …», «Vai al satellite», «Torna alla
  Palestra»; +20 XP (non di progresso) se finito con i cuori; in coda come `{module:'corpo', mode:'zona'}`. Niente stato dei passi.
- Zone deboli (`weakZones()`): tra le zone già cominciate (una chiave con maestria o vista) le `palestra.zone_deboli` (2) con la maestria
  media più bassa, escluse quelle tutte a 3; se mancano, le prossime nell'ordine del percorso. Numeri in `regole.json` → `palestra`.
- Una lezione del percorso aperta resta da parte durante l'allenamento (`app.Lp`) e torna all'uscita; cambiando scheda a metà
  l'allenamento si chiude (`leaveZone()` in `setTab`). Nella scheda Palestra i clic e le risposte scritte dell'allenamento vanno a
  `lessonClick`/`lessonSubmit`, il tocco a `lessonTap` (in `ui.js`, secondo `app.L.tab`).
- Prova: `zone.mjs` (copia nelle note delle sessioni, Chrome headless, tutto offline): tocco vero sulla figura, foglio, allenamento misto
  e per tipo, ripasso, cuori, lezione messa da parte, «Vai al satellite», zone deboli, elenco, cervello senza zone; dati e cache di
  BodyMania intatti.

## Luce dei pianeti e corsi nel logo (v0.80.0, chiesti dall'autore il 19/11/2026)
- Luce del pianeta (`planetGlow()` in `percorso.js`, disegno `planetBody()` in `path.js`, numeri in `regole.json` → `luce_pianeta`): «Da iniziare»
  colorato con un velo scuro e senza alone; «In corso» la luce va da `min_corso` a `max_corso` con l'avanzamento medio dei passi
  (`stepPct`); «Pronto per l'esame» con tutti i satelliti accesi; dopo l'esame superato «Completato» a luce piena, che cala piano piano
  quando si avvicina il ripasso (`planetFresh()`: ogni struttura piena nella prima metà del suo intervallo, poi giù fino alla scadenza),
  mai sotto `min_esperto`; «Da ripassare» con l'orologio se un suo satellite lo è o la freschezza scende sotto 1 − `luce_min`. Lo stato è
  scritto anche a parole (etichette, `aria-label`, riga `.glow` nel riquadro del pianeta, Elenco). Pianeti dell'universo, del sistema e del pianeta aperto.
  Sole: ogni corso ha il sole del colore del suo satellite nel logo di avvio (`SUNS` in `path.js`, stessa posizione in `mappa.json` di
  `COLORI` in `logo.js`: corpo giallo, neurologia lilla-viola, v0.84.2).
  Colore dei pianeti (v0.84.3, chiesto dall'autore): sempre colorati, anche «Da iniziare» (solo un velo scuro più forte e niente alone, non più
  grigi), nei toni del sole del loro corso e diversi tra loro (`PCS` in `path.js`, una famiglia di 5 toni per sole; `pcol()`: famiglia del
  corso, tono dalla posizione nel corso). Corpo: arancio, corallo, terracotta, ocra (niente oro: è il colore dei satelliti accesi);
  neurologia: viola, orchidea, indaco, malva. Uguale in universo, sistema e pianeta aperto.
- Logo della schermata di avvio (`js/logo.js`, chiamato da `wireGate()`): ogni corso iniziato è un satellite sull'orbita del logo nel suo
  colore (`COLORI`: il primo è il giallo di sempre e c'è anche prima di cominciare); un corso completato (tutti i pianeti con l'esame
  superato) ha un anello. Stato in `S.logo` [{id, st}], calcolato da `logoTick()` in `percorso.js` prima di ogni salvataggio per tutti
  i corsi di `mappa.json` (così il logo si disegna all'avvio senza contenuti). In caricamento i satelliti girano sfasati (`animation-delay`).
  Solo la schermata di avvio: i logo di caricamento dell'atlante 3D e l'icona dell'app restano quelli di sempre.
- Prova: `luce.mjs` (copia nelle note delle sessioni, Chrome headless, tutto offline).

## Corso di neurologia (contenuti, primo rilascio, 19/11/2026)
- Materiale dell'autore: guida «Guida Didattica Integrata di Neuroanatomia e Neurologia Clinica» (riassunto fatto da un'AI sulle
  registrazioni Neurologia_0001–0005 del Dott. Andrea Benevento) e `SNC.pptx` (28 slide). Non sono nel repository; arriverà altro materiale.
- Scelte dell'autore (19/11/2026): 4 pianeti (Basi del sistema nervoso, Encefalo, Corteccia e funzioni, Midollo e sistema periferico),
  20 satelliti; passi `strutture`, `dove`, `funzione`, `lesione`, `connessioni`, `progetto` (caso clinico; senza casi = quiz finale);
  gli errori della guida si correggono con la versione dei libri e si segnalano; prima i contenuti, poi il corso giocabile.
- `testi/neuro.json` (117 voci, campi nome, dove, funzione, lesione, connessioni): id `neuro.<slug del nome>`, `satellite`, `lezione`
  (dove se ne parla nel corso), `figura` (id del cervello 2D `b.*` o gruppi `g:<gruppo>`, per il tocco), `ref` (parte del modello 3D).
  Fonte nuova `lezione` (materiale del corso, in `FONTI` di `testi.py` e `revisione.js`); dove l'AI ha corretto o aggiunto, fonte `AI` e
  nel dato `nota` con quello che diceva la guida (la pagina di revisione la mostra). Tutto «da verificare».
- 14 casi in `testi/casi.json` (modulo `neuro`, `struttura` = `n.<voce>`).
- `content/mappa.json`: secondo corso `neurologia` (modulo `cervello`), strutture `n.<voce>`, passi con `casi` e `senza_figura`
  (strutture senza figura: domande a scelta). Scritto una volta da uno script (copia `neuro_genera.py` nelle note delle sessioni), poi
  si corregge a mano; `testi.py` controlla id, figure e casi e che ogni voce stia in un satellite.
- 14 casi: nell'app arrivano da `content/lezioni.json` → `casi_neuro` (con `src: 'neuro'`, id dei dati `caso.neuro.<id>`), non da un modulo 2D.

## Corso di neurologia giocabile (secondo rilascio, v0.81.0)
- Più corsi: `content/percorsi/base.json` (v3) contiene anche i nodi di `neurologia` (pianeti con `esame.caso` null, satelliti con `passi` e
  `caso` = il primo caso del passo progetto della mappa). In `percorso.js`: `corsi()` (corsi del percorso pubblicato, in ordine), `corso()`
  = corso aperto (`setCorso()`, scelto nella scheda Percorso e salvato in `dextera-percorso-ui` → `c`; senza scelta il corso del corpo),
  `corpoCorso()`, `corsoOf(satellite o pianeta)`. `pianeti(c)` e `satelliti(p, c)` prendono il corso; passi fatti (`checkProgress`), calendario
  del ripasso (`kidx`), `satById`, `planetOf` e il logo valgono per tutti i corsi; Palestra per zone solo sul corpo (`satsOf`, `weakZones`,
  `zoneHead` in `game.js`). Aprendo un satellite di un altro corso (ripasso, Palestra) il corso aperto lo segue (`renderPath`).
- Universo (`universeSvg` in `path.js`): un sistema per corso vero (tocco → `data-p="corso"`), Cuore e vasi e Respiratorio «in arrivo»;
  nel riquadro «Cosa studi?» l'elenco dei corsi; nel sistema «Cambia corso». Passi con i nomi di neurologia (`PROBN`).
- Dati (`lezioni()` in `testi.py`): `content/lezioni.json` → `neuro` {`n.<voce>`: {n, d, f, le, c, fig}} e `voci['n.x'] = 'neuro.x'`.
- Chiavi della maestria e del ripasso (`key()`): `n.<voce>` (strutture: nome e posizione), `nd.` (dove), `nf.` (funzione), `nl.` (lesione),
  `nc.` (connessioni). Rispettano la regola di `review_items` e `path_progress` (niente SQL nuovo). `usable()` vuole il campo del passo
  (`NCAMPO`); dati per la verifica e «Segnala un errore» in `NCAMPI`.
- Lezioni (`lezione.js`, sezione «corso di neurologia»): la figura giusta si sceglie a ogni domanda (`needMod()`: `n.` → cervello, altrimenti
  corpo; `renderLesson` chiama `useMod` tramite `setLessonExit`), così il Ripasso del giorno mescola i corsi. Strutture: presentazione con
  dove e funzione, struttura evidenziata sul cervello 2D (`showNeuro()`: vista in cui se ne vede di più, gruppi `g:` = tutti i membri),
  scelta e nome; tocco solo per le voci con `figura` (`canTap`). Altri passi: indizio con il testo del passo senza il nome (`nmask()`),
  scelta o nome della struttura. Caso: ipotesi «Quale distretto» tra i satelliti dello stesso corso e «Quale funzione» tra le funzioni delle
  voci. Esame: tipi di passo presi dal pianeta; titolo «Esperto delle basi del sistema nervoso» (`expertTitle`, anche `pl.titolo` nella mappa).
- Prova: `neuro.mjs` (copia nelle note delle sessioni, Chrome headless, tutto offline): universo, cambio di corso, lezione con presentazioni,
  scelta, tocco e nome sul cervello, tocco sbagliato, passo «Dove si trova», caso, ripasso misto corpo e cervello, esame superato, logo,
  lezione del corpo dopo, Palestra solo corpo; dati di BodyMania intatti.
- Tocco sul modello 3D: gioco 3D «Neurologia» (v0.83.0, vedi sotto).

## Palestra di neurologia (zone sul cervello, v0.82.0)
- Con la figura del cervello la Palestra ha le zone del corso di neurologia, come il corpo ha le sue (cuore e polmoni: nessuna zona).
  `zoneCorso()` in `percorso.js` sceglie il corso dalla figura aperta (corpo → muscolo-scheletrico, cervello → il corso con `modulo: 'cervello'`);
  `satsOf(sid, corso)`, `weakZones(corso)` e `zoneBones()` lo prendono. In neurologia le strutture della figura di una zona sono le parti del
  cervello 2D delle voci del passo «strutture» (`nfig()`, ora in `percorso.js`); il tocco su una parte apre prima la zona in cui ha meno compagni.
- `game.js`: tipi di allenamento di neurologia (`TIPIN`: strutture, dove, funzione, lesione, connessioni); la zona aperta (`app.Z`) vale solo se
  è del corso della figura; un allenamento continua solo se la figura è quella che serve (`lessonMod()` in `lezione.js`), cambiando figura
  si chiude. In coda come `{module:'cervello', mode:'zona'}`.
- Le strutture profonde (talamo…) non si vedono abbastanza in nessuna vista del 2D (`visibleIn`): si allenano dall'elenco «Tutte le zone».
- Prova: `zneuro.mjs` (copia nelle note delle sessioni): tocco vero sul giro precentrale, foglio della zona, allenamento misto e per tipo,
  cambio di figura a metà, zone deboli, «Vai al satellite», cuore senza zone; `zone.mjs` aggiornata (il cervello ora ha le zone).

## Neurologia sul modello 3D (v0.83.0)
- Gioco 3D `neuro` («🧠 Neurologia» nella sezione 3D della Palestra, e «🧊 Sul modello 3D» nel foglio di una zona del cervello con le sole
  strutture di quel satellite). L'app manda all'atlante le voci da toccare (`neuro3d(sats)` in `percorso.js`: voci usabili del passo
  «strutture» con `ref`, la parte del modello; `content/lezioni.json` → `neuro` ora ha anche `ref`) nel messaggio del gioco (`neuro`).
- Atlante (`atlante.js`, «Neurologia»): una domanda per parte (due voci con la stessa parte valgono una). A ogni domanda resta acceso solo lo
  strato della struttura (`NLAY`: encefalo, midollo, nervi, meningi): le parti del corso di quello strato sono intere e si toccano, il resto è
  trasparente (`neuroScene()`), così anche talamo, amigdala e i fasci del midollo si toccano; gli involucri (`SHELL`: sostanza bianca del
  telencefalo e del midollo, dura madre spinale) sono interi solo quando la domanda è su di loro. Si chiedono solo le parti che, tra le parti
  del corso del loro strato, si vedono almeno `NMIN` (12) pixel da una delle 26 direzioni: 33 parti su 46 voci con il modello. La telecamera
  guarda la struttura dal suo lato (spostamento in orizzontale rispetto al centro dello strato). Dopo la risposta si vedono solo la giusta
  (verde) e quella toccata (rossa).
- La risposta torna all'app sulla chiave del corso `n.<voce>` (non `3d:…`): sale la stessa maestria del tocco nel 2D e vale come ripasso.
  In coda `{module:'3d', mode:'neuro'}`.
- Prova: `neuro3d.mjs` (copia nelle note delle sessioni): gioco dalla Palestra, tocchi veri sul modello (punto trovato con il raggio),
  una risposta sbagliata, maestria `n.`, gioco dal foglio della zona con le sole strutture del satellite.

## Corso del corpo sul modello 3D (v0.84.0)
- Nei passi Ossa, Reperi e Muscoli aperti di un satellite del corpo c'è «🧊 Tocca sul modello 3D» (`data-p="3d"` in `path.js`); nel foglio di una
  zona della Palestra (corpo) i riquadri «Ossa/Reperi/Muscoli sul 3D» (`T3DN` in `game.js`). Aprono i giochi 3D di sempre (`ossa`, `reperi`,
  `muscoli`) con le sole strutture del satellite: `P.corpo3d([sat], tipo)` → [{id, key}] (strutture usabili del passo, chiave del corso),
  mandate da `play3d(set, sat)` in `ui.js` nel messaggio del gioco (`sel`, `lab` = nome del satellite).
- Atlante (`SEL_ID` in `atlante.js`): riconosce le parti dal nome inglese della fonte (`o.<slug>`, `r.<slug>`, `<slug>` del muscolo: tutti gli
  id della mappa coincidono), tiene solo quelle del satellite tra le visibili da fuori, titolo «Ossa · Gamba», vista sulla zona dal lato della
  struttura chiesta (`zoneView()`: il repere dalla sua direzione verso fuori, ossa e muscoli dallo spostamento rispetto al centro della zona).
  La risposta torna sulla chiave del corso (`o.`, `r.`, `m.`, campo `ck`): sale la stessa maestria della lezione e vale come ripasso.
  «Rigioca» resta sul satellite (`GAME.again`). Senza satellite i giochi 3D della Palestra restano quelli di prima (chiavi `3d:<serie>:<nome>`).
- Prova: `corpo3d.mjs` (copia nelle note delle sessioni): casi abbinati e distretti, pulsante nel satellite, tocchi veri su ossa, muscoli e
  reperi della gamba, maestria `o.`/`m.`/`r.`, Rigioca, foglio della zona, gioco 3D generale invariato; dati di BodyMania intatti.

## Flotta (fase 4, v0.85.0)
- Decisioni dell'autore (19/11/2026): casate Osteon 🦴 (oro), Myon 💪 (rosso), Neuron 🧠 (viola), Cor 🫀 (blu); si cambia casata al
  massimo una volta per stagione (mese, ora italiana) e i punti già fatti restano alla casata di prima; vince la stagione la casata con
  più **punti totali**; in questo rilascio solo il nucleo. Rimandati: voto di capo e vice delle casate, annunci, banner caricati
  (fatti nella v0.94.0, vedi «Pagina dei gruppi»), tabellone delle azioni, segnalazioni dei contenuti, membro migliore della settimana, badge «Vincitore di stagione» e
  «Obiettivo d'equipaggio» (fase 5).
- Conti sul telefono (`js/flotta.js`, numeri in `regole.json` → `flotta`): `gain(n, true, pls)` in `percorso.js` (XP di progresso:
  passo fatto, satellite acceso, livello nuovo, ripasso in tempo, che ora conta come progresso come dice la specifica, esame) chiama
  `fleetGain()`: `S.fleet.days {'AAAA-MM-GG': {xp, raw, u}}`, punti = min(300, raw), doppi se vengono dal pianeta scelto (`S.set.pianeta`,
  colonna `pianeta` di `dextera_settings`, che c'era già). `pls` = pianeti della chiave (`plsOf(k)`, dall'indice `kidx`).
  Contributi agli equipaggi (`fleetContrib()`): una chiave del percorso che entra nel calendario del ripasso (maestria 2, una volta) o
  ripassata in tempo vale 1 per ogni suo pianeta; `S.fleet.wk {w: lunedì, pl: {pianeta: n}}` (la settimana prima in `wkp` finché non
  parte). Casata in `S.fleet.casata`/`cambiata`, risposte alle sfide in coda `S.fleet.ans`, premi dati `S.fleet.premi`.
- Sincronizzazione: `syncFlotta()` (da `sync()` in `account.js`): casata (`ensureCasata`: se manca la assegna il server), giorni in
  `fleet_days` (ultimi 34), contributi in `crew_weeks` per ogni equipaggio (`S.fleet.crewPl`, aggiornato dalla scheda), risposte una alla
  volta. Senza il file SQL tutto resta sul telefono, avviso nel profilo e nella Flotta (`A.fleetMissing`). «Scarica i miei dati» ha `flotta`.
- Scheda Flotta (`js/social.js`), quattro viste (`.seg3.s4`): **Amici** (classifica della settimana per XP di progresso, vista
  `dextera_classifica_settimana`; senza il file SQL la vecchia per XP totali), **Casate** (la propria con punti di oggi e del mese, pianeta
  scelto, cambio una volta per stagione; stagione in corso da `season_scores`; albo da `seasons`), **Equipaggi** (codice con Copia e
  Condividi, obiettivo della settimana = 6 contributi per membro sul pianeta scelto da capo o vice, il proprio contributo visto solo da sé,
  +50 XP a testa una volta per settimana quando `crews.contributi` arriva all'obiettivo; il capo nomina il vice (da 3 membri) e toglie membri;
  sfide), **Tutti** (classifica generale di prima).
- Sfide: un membro sceglie 5 strutture del pianeta dell'equipaggio (passi ossa, reperi, muscoli, strutture: chiavi del percorso) e le
  lancia (`crew_challenges`); gli altri rispondono una volta: `startChallenge()` in `lezione.js` (`kind:'sfida'`, scheda Palestra, tocco o
  nome, a scelta sotto maestria 2, niente cuori), `useMod` e `setTab` arrivano da `ui.js` (`setSocialNav`). I nomi delle strutture si vedono
  solo dopo aver risposto. Fine: «Torna alla Flotta», risultato in coda e poi in `crew_challenge_answers`; in coda partite `mode:'sfida'`.
- SQL: `supabase/migrations/20261123090000_dextera_flotta.sql` (applicato, verificato il 14/12/2026; prima si pubblica l'app). Tabelle
  `constellations` (4 righe, `membri`), `constellation_members` (casata scelta dal server, la meno numerosa; cambio una volta per stagione,
  hint `dextera_cambio`), `fleet_days` (casata del giorno decisa dal server, ultimi 35 giorni, vince il valore più alto; leggono sé e gli
  amici), `season_scores` (ricontate da trigger), `seasons` (storico, `admin.chiudi_stagione()` con pg_cron il primo del mese alle 00:30 UTC;
  i punti arrivati dopo la chiusura non cambiano il vincitore), `crews` (codice di 6 caratteri senza 0, 1, I, O generato dal server,
  `membri_ids` tenuto dai trigger e usato dalle regole di accesso, al massimo 10 membri e 3 equipaggi a testa; se esce il capo lo diventa il
  vice o il primo entrato; senza membri si scioglie), `crew_members` (si entra solo con il codice), `crew_weeks`, `crew_challenges` (10 al
  giorno per equipaggio), `crew_challenge_answers`. Le modifiche interne dei trigger passano con `set_config('dextera.interno')`.
  Su Supabase l'estensione safeupdate rifiuta gli `update` senza `where`, anche nei trigger (PGlite no): ogni update ha un `where`
  (in v0.85.0 `private.casata_conta()` non l'aveva e la Flotta non si apriva; corretto dall'autore il 19/11/2026).
  Errori con `hint` `dextera_*`, tradotti in `HINTS` di `social.js`. Provato con PGlite: 82 prove (`flotta_rls.mjs` nelle note delle
  sessioni). Cancellazione dell'account: durante i 30 giorni la persona resta negli equipaggi (la funzione di BodyMania non cambia);
  dopo, la cascata la toglie e il capo passa a un altro.
- `privacy.html`: due righe nuove nella tabella dei dati (Flotta ed equipaggi).
- Prova: `flotta.mjs` (copia nelle note delle sessioni, Chrome headless con un finto Supabase in memoria): ospite, account senza il file
  SQL (avvisi, punti in coda), con il file (casata, invio dei giorni, classifica della settimana, pianeta doppio, tetto di 300, cambio di
  casata una volta), equipaggi (crea, codice sbagliato, entra, premio una volta, contributo inviato, sfida con 5 strutture, risposta giocata
  nella Palestra e inviata, esci), offline, dati e cache di BodyMania intatti.

## Profilo e competenze (fase 5, v0.86.0)
- Decisioni dell'autore (19/11/2026): radar con due viste (per passo e per regione); sagoma = figura 2D a satelliti; titoli da livelli,
  esami e badge; copertina, vetrina e titolo visibili agli amici.
- `js/competenze.js` (numeri in `regole.json` → `profilo` e `badge`):
  - **Radar** (`radar(c, modo)`, `radarSvg()`): «Per passo» un asse per tipo di passo del corso (corpo: Ossa, Reperi, Muscoli, Connessioni,
    Funzione, Casi clinici; neurologia: Strutture, Posizione, Funzione, Lesioni, Connessioni, Casi clinici), «Per regione» un asse per pianeta.
    Valore = maestria media (0–3 → 0–100%) di tutte le strutture usabili del corso per quell'aspetto, anche non iniziate; i casi clinici = quota
    dei satelliti con il passo progetto fatto. Percentuali scritte sulle etichette e nell'`aria-label`.
  - **Sagoma** (`sagoma(c)`): la figura 2D del corso (corpo: viste `a` e `p`; neurologia: cervello `ls` e `m`, `profilo.viste`), ogni parte del
    colore della maestria (corpo: chiave dell'osso, la stessa del percorso; cervello: la più alta tra le voci `n.` del corso che usano quella
    parte). Sopra ogni zona il simbolo dello stato del satellite (`sym()` esportato da `path.js`), al centro delle sue ossa nella vista in cui si
    vedono di più (`min_vis`), spostato di lato se tocca un altro simbolo. Simboli = pulsanti (Invio e Spazio); tocco su un osso → la zona di
    `satsOf()`; elenco «Stato dei satelliti» sotto. Corso scelto e vista del radar in `dextera-profilo` (solo comodità).
  - **Titoli** (`titoli()`, `titolo()`): titoli dei livelli raggiunti (`TITLES`, ora esportato da `state.js`), «Esperto di …» degli esami superati,
    `title` di alcuni badge (Primo corso, Sistema completo, Ripasso costante, Vincitore di stagione, Obiettivo d'equipaggio). Scelto in «Modifica
    profilo» (`select name="titolo"`), in `S.prof.titolo {id, t}`; si vede sotto il nome e nell'intestazione (`head()`; i titoli non si perdono).
- Profilo (`progress.js`): riquadri Sagoma (`.pfs`) e Competenze (`.pfc`); sul telefono dopo i numeri, sul computer nelle due colonne.
- **8 badge nuovi** (`BADGES5` in `badges.js`, `f5: true`, `NEW_BADGES`): `sat1` primo satellite acceso, `sapevo` prova «Lo so già» superata
  (`S.stats.prove`, contata in `finish()` di `lezione.js`), `pianeta1`, `corso1` (tutti i pianeti di un corso con l'esame), `sistema` (tutti i
  satelliti di un pianeta brillanti), `costante` (10 Ripassi del giorno, `S.stats.ripgiorni`: uno al giorno), `stagione` (`S.fleet.vinte`:
  `checkWins()` in `flotta.js`, chiamata da `loadFleet`, guarda una volta ogni stagione chiusa di `seasons` se in quel mese si sono portati punti
  alla casata vincitrice in `fleet_days`; `S.fleet.viste`), `equipaggio` (un premio in `S.fleet.premi`). Non retroattivi per prove e ripassi
  fatti prima della v0.86.0.
- Sincronizzazione (`account.js`): i badge della fase 5 partono in un invio a parte, così finché manca il loro file SQL non bloccano gli altri
  (avviso nel profilo, `A.badgeMissing`). Copertina, vetrina e titolo in `dextera_profili` (`syncCard()`: all'accesso vince la modifica più
  recente, `S.prof.ct` contro `aggiornato_il`; poi si invia quando `S.prof.cu`; senza tabella restano sul telefono, `A.cardMissing`).
  «Scarica i miei dati» ha `copertina_e_titolo`.
- Flotta: negli amici il pulsante «Profilo» apre la scheda dell'amico (copertina, foto, titolo, badge in vetrina; `friendCard()` in `social.js`,
  `SO.cards` da `dextera_profili`, copia offline in `dextera-social`).
- SQL: `supabase/migrations/20261124090000_dextera_badge.sql` (applicato dall'autore il 19/11/2026: 28 righe in `badge_classes`, RLS, 4 regole e trigger controllati; Security Advisor senza avvisi nuovi): 8 righe in `badge_classes`
  (stessi id e testi di `BADGES5`) e la tabella `dextera_profili` (copertina tra le 6 della galleria, vetrina di al massimo 3, titolo e id del
  titolo; la leggono sé e gli amici accettati, la scrive solo sé; il trigger `private.dextera_profilo()` toglie dalla vetrina i badge che la
  persona non ha in `badge_assertions` e riporta a oggi una data nel futuro; nessun `update` senza `where`). Provato con PGlite: 28 prove
  (`badge_rls.mjs` nelle note delle sessioni). `privacy.html`: una riga nuova (copertina, vetrina e titolo, visibili agli amici).
- Prova: `profilo.mjs` (note delle sessioni, Chrome headless con un finto Supabase): sagoma, radar nelle due viste, tocco e Invio sui satelliti,
  i badge (anche giocando prova e Ripasso del giorno), titoli, invio con e senza il file SQL, scheda dell'amica, stagione vinta, neurologia,
  niente scorrimento di lato, offline, dati di BodyMania intatti. `flotta.mjs` passa (salvo il controllo sulla versione 0.85.0).
- Casata ed equipaggi nel Profilo (v0.87.0, riquadro «Flotta», `.pfl`, dopo i numeri): `fleetCard()` in `social.js` dall'ultima copia della
  Flotta (`SO.fleet` in `dextera-social`, quindi anche offline) e dai conti del telefono: casata con simbolo e colore, posto nella stagione e punti
  della casata, tuoi punti di oggi e del mese; ogni equipaggio con membri, ruolo (capo o vice), barra dell'obiettivo della settimana e il tuo
  contributo. «Casate» ed «Equipaggi» aprono la Flotta sulla vista giusta (`openFleet()`). Aprendo il Profilo con la rete la Flotta si rilegge
  (`refreshFleet()`, al massimo ogni 10 minuti). Senza account: invito ad accedere; senza il file SQL della Flotta: avviso.
- Obiettivo del giorno e date d'esame nel Profilo (v0.88.0, riquadro «Studio», `.pfst`, subito dopo i numeri): `studyHtml()` in `progress.js`.
  Anello dell'obiettivo come nel Percorso, serie e scudi, scelta Leggero/Normale/Intenso (30/60/120 XP, `P.setGoal`); date degli esami di tutti i
  pianeti dei corsi, divise per corso, in «Date degli esami» (chiusa se non ci sono date, aperta con il numero di date se ci sono), con «Togli»:
  sono le stesse del riquadro sotto il pianeta (`P.setExam`, `S.set.date_esame` → `dextera_settings`). Con questo il Profilo ha tutto quello
  che chiede la sezione 7 della specifica.

## Altri corsi e percorsi (fase 6, v0.89.0)
- Scelte dell'autore (19/11/2026): due corsi nuovi semplici, **Cuore e vasi** e **Apparato respiratorio**; «Cosa studi?» alla prima apertura
  del Percorso, salvato sul server; il meccanismo dei percorsi più una bozza del **Test d'ingresso UCBM** (struttura di Biologia, Chimica e
  Fisica «in arrivo» più una parte di anatomia già giocabile); nessuna migrazione dei dati di BodyMania per ora.
- Corsi nuovi in `content/mappa.json` (v4; scritti una volta da `fase6_genera.py` nelle note delle sessioni, poi si correggono a mano):
  `cuore-vasi` (modulo `cuore`: pianeti Cuore, Grandi vasi, Vasi del corpo; 9 satelliti) e `respiratorio` (modulo `polmoni`: Polmoni, Vie aeree,
  Vasi polmonari; 6 satelliti). Tre passi per satellite: `strutture` (presentazione, scelta, tocco sulla figura del modulo, nome), `descrizione`
  (riconoscere la struttura dal testo, nome nascosto con `nmask`) e `progetto` (caso di `testi/casi.json` del modulo, oppure quiz finale).
  Si usano solo strutture con una descrizione scritta in `testi/torace.json`. Id delle strutture `c.<slug>` / `p.<slug>` (gli id dei moduli 2D);
  chiavi di maestria e ripasso: `c.`/`p.` (nome e posizione) e `cd.`/`pd.` (descrizione). Dati per la verifica dalle voci `torace.<slug>`
  (`content/lezioni.json` → `voci`). `testi.py` controlla che le strutture esistano nel modulo e in `torace.json` e che i casi siano del modulo.
- `lezione.js` (sezione «cuore e polmoni»): `showTor()` evidenzia la struttura nella vista in cui si vede di più, tocco solo se visibile
  (`torTap`); caso clinico con la sola ipotesi sul distretto (non ci sono funzioni come per i muscoli). Esame del pianeta, Ripasso del giorno,
  radar del Profilo (asse «Descrizione») e sfide della Flotta funzionano anche sui corsi nuovi. Niente pulsante 3D né Palestra per zone.
- Corsi «in arrivo» (`in_arrivo: true` in `mappa.json`, senza passi): non entrano in `corsi()`, sono in `corsiArrivo()`; nell'universo un
  sistema spento che apre il programma (`arrivoHtml()` in `path.js`). Il Test UCBM ha 3 pianeti (Biologia 9, Chimica 10, Fisica 7 satelliti,
  20 domande ciascuno nel test) con il testo del programma (`programma`); i contenuti si scriveranno più avanti.
- **Percorsi**: elenco in `content/index.json` → `percorsi` (id, nome, `file`; senza file = «in arrivo»: Fisioterapia, Medicina; `bozza`; MCB giocabile dalla v0.94.1).
  Ogni file di `content/percorsi/` ha i nodi del gestionale e `corso` (il primo corso da aprire). `content.js` li carica tutti (`app.PERCORSI`,
  `app.PCAT`, `app.PBASE` = base); `applyStudio()` in `percorso.js` mette in `app.PERCORSO` quello scelto. `content/percorsi/ucbm.json` (bozza):
  da v0.91.0 il solo corso Test UCBM; l'anatomia (cuore, respiratorio, neurologia, ossa) sta dentro Biologia come satelliti ospiti (vedi «Satelliti ospiti»).
  Nei percorsi parziali satellite acceso ed esame superato non sono nodi comuni (sono gli stessi nodi del percorso completo, dove
  servono tutti i passi): da v0.92.0 stanno in `S.path.pp` e vanno in `path_progress` con la colonna `percorso` (vedi «Più percorsi»;
  fino alla v0.91 restavano sul telefono in `S.path.loc`). Maestria, ripasso e passi fatti sono in comune tra i percorsi.
- **«Cosa studi?»** (`studioScreen()` in `path.js`): alla prima apertura del Percorso (`!S.studio`) a tutto schermo, percorso (radio) e corsi
  (caselle; almeno uno), «Inizia» o «Decidi dopo»; poi lo stesso riquadro nell'universo, dove ogni cambio vale subito. `S.studio {percorso, corsi,
  t, u}` (`setStudio()`; corsi vuoti = tutti). I corsi scelti vengono prima sulla mappa e da loro partono Continua e il Ripasso del giorno
  (`isMine()`, `dueKeys`); gli altri restano aperti. Colori dei soli: cuore rosso, respiratorio blu, UCBM verde.
- Sincronizzazione: `syncStudio()` in `account.js` (prima di `syncPercorso`): all'accesso vince la scelta più recente (`S.studio.t` contro
  `aggiornato_il`), poi si invia quando `S.studio.u`. Senza la tabella la scelta resta sul telefono e il riquadro Account lo dice
  (`A.studioMissing`, con il nome del file). «Scarica i miei dati» ha `cosa_studi`. `privacy.html`: una riga nuova.
- SQL: `supabase/migrations/20261125090000_dextera_studio.sql` (applicato dall'autore il 19/11/2026, dopo la pubblicazione dell'app): tabella `dextera_studio`
  (user_id, percorso, corsi fino a 20 con id controllati, aggiornato_il), RLS con `(select auth.uid())`, la legge e la scrive solo la persona;
  il trigger `private.dextera_studio()` toglie i corsi doppi e riporta a oggi una data nel futuro; nessun `update` senza `where`. Provato con
  PGlite: 27 prove (`studio_rls.mjs` nelle note delle sessioni).
- Prova: `fase6.mjs` (note delle sessioni, Chrome headless con un finto Supabase, 67 controlli): «Cosa studi?» alla prima apertura, scelta UCBM,
  universo con 5 corsi, programma del Test UCBM, lezioni del cuore (presentazione, scelta, tocco, nome, tocco sbagliato), descrizione, caso,
  satellite acceso, prova sui polmoni, esame del pianeta Cuore, neurologia in UCBM, percorso parziale (piede solo sul telefono), Ripasso del
  giorno solo dei corsi scelti, cambio di percorso e di corsi dall'universo, radar con «Descrizione», invio con e senza il file SQL, offline,
  niente scorrimento di lato, dati e cache di BodyMania intatti.
- Testi di cuore, vasi e polmoni, casi e programma UCBM sono scritti dall'AI (da verificare). Da v0.90.0 Biologia del Test UCBM è giocabile, poi Chimica e Fisica (v0.90.1, vedi «Test UCBM»).
- Correzione v0.89.1 (19/11/2026, visto dall'autore sul telefono): l'app 0.88 aveva scaricato i contenuti 27 della 0.89 prima di aggiornarsi
  (i contenuti vanno in una cache a parte), non riconosceva le strutture `c.`/`p.` e segnava fatti tutti i passi di Cuore e vasi e
  Respiratorio (+30 XP ciascuno, con un avviso lunghissimo) e con un menu dei percorsi senza il Test UCBM (era ancora l'app vecchia).
  Ora: un passo senza strutture usabili non si fa mai da solo (`stepDone`); `repairTor()` in `percorso.js` (una volta per telefono, `S.fix89`)
  toglie i passi di quei due corsi segnati fatti senza la maestria e i loro satelliti rimasti «iniziato», e li cancella dal server
  (`S.path.del`, cancellati in `syncPercorso` prima di leggere, perché il server tiene lo stato più alto); gli XP restano (sul server vince
  il valore più alto). Con più di due premi insieme l'avviso è un riassunto («🎉 5 passi fatti! +150 XP», `rwText()` in `path.js`).
  `content/index.json` ha `app_min`: un service worker più vecchio non scarica quei contenuti (`tooNew()` in `sw.js`), li scarica la
  versione nuova all'installazione. Quando i contenuti richiedono codice nuovo, alza `app_min` alla versione che li capisce.
  Prova: `fix891.mjs` nelle note delle sessioni.
- Materie del Test UCBM visibili (v0.89.2, chiesto dall'autore): con il percorso UCBM il riquadro «Cosa studi?» (prima apertura e universo)
  ha «Le materie del test»: Biologia, Chimica e Fisica (20 + 20 + 20 domande), ognuna apribile con gli argomenti (`materieHtml()` in `path.js`,
  `arrivoDi(pid)` in `percorso.js`) e la fonte (`fonte` del corso in `mappa.json`: Allegato B del bando UCBM 2026/27, copia del testo in
  `ucbm-allegato-b-programmi.txt` nelle note delle sessioni); sopra i corsi una riga dice che l'anatomia è dentro Biologia, nell'argomento «Anatomia e fisiologia» (v0.91.0).

## Test UCBM: Biologia, Chimica e Fisica giocabili (v0.90.0–0.90.1)
Scelte dell'autore: domande miste (nelle lezioni scelta tra 5 e risposta scritta, termine o numero; prove e simulazione solo formato del
test), 3 passi per satellite, una materia alla volta (prima Biologia), simulazione sempre aperta.
- Testi: `testi/ucbm-biologia.json`, 270 voci scritte dall'AI (fonte AI, stato «da verificare»): 9 argomenti × 30 (10 per passo). Ogni voce
  `q.bio.<arg>.<nn>` ha `sat`, `passo` (1–3), `domanda`, 5 `opzioni` diverse (la prima è la giusta, l'app le mescola), `spiegazione`;
  `concetto` (obbligatorio nel passo 1, mostrato come presentazione prima della prima domanda), `scritta` facoltativa (stringa con `alts` o
  numero; vietata nel passo 3). `ucbm()` in `testi.py` controlla tutto e scrive `content/ucbm.json` `{quesiti, passi}`: passi
  `<sat>.1/.2/.3` (Concetti, Applicazione, Quesiti del test; tipi `concetti`/`applicazione`/`test`, aspetto `q`).
- Chimica: `testi/ucbm-chimica.json`, 300 voci (10 argomenti × 30, stesso formato, id `ucbm.chi.<arg>.<nn>`), scritte dall'AI e da verificare;
  esercizi di calcolo nel passo 2 con risposta numerica. Le domande la cui risposta è una frase restano solo a scelta (niente `scritta`);
  una risposta in percentuale ha anche il valore diviso per 100 (`qNum('80%')` = 0,8). Nessun codice nuovo: `testi.py` legge ogni
  `testi/ucbm-*.json`, la revisione ha il tipo in `TIPI`.
- Fisica (v0.90.1): `testi/ucbm-fisica.json`, 210 voci (7 argomenti × 30, id `ucbm.fis.<arg>.<nn>`), stesso formato e stesse regole.
  Con tutte e tre le materie nessun pianeta è «in arrivo» e la simulazione è completa (60 domande, 100 minuti, soglia 12/60).
  `elenco()` in `path.js` scrive «Biologia, Chimica e Fisica»; l'introduzione della simulazione completa elenca «(Biologia 20, Chimica 20, Fisica 20)».
- `content/percorsi/ucbm.json` e `mappa.json` hanno i satelliti UCBM senza passi: `mergeUcbm()` in `content.js` li prende da `ucbm.json`;
  un pianeta senza passi ha `in_arrivo: true` (Chimica, Fisica), il corso perde `in_arrivo` appena una materia è pronta. Dati in `app.UCBM`.
- Chiavi: l'id della voce (`q.bio.…`) è anche la chiave di maestria e ripasso (compatibile con le regole SQL di `review_items`,
  `path_progress`, `segnalazioni`); nelle segnalazioni l'id è `ucbm.bio.<arg>.<nn>`. `isQ`, `qz`, `isUcbm`, `QCAMPI` in `percorso.js`.
- Lezioni (`lezione.js`): senza figura, a tutto schermo (`body.pg`). `qType()`: passo 3 ed esame solo scelta; prova e ripasso usano la
  scritta se c'è. Una voce senza scritta conta come «ricordo» con la scelta, fino a maestria `scelta_max` (2). `qNum()` legge virgola,
  frazioni, %, notazione scientifica e ×10^; `qOk()` confronta i numeri con `tolleranza` (2%). Passo 3 ed esame hanno il timer di 100 s
  a domanda. Il feedback mostra la risposta giusta e la spiegazione.
- Simulazione (`js/simulazione.js`, dalla scheda del sistema): con tutte e tre le materie 60 domande in 100 minuti; finché manca una materia,
  20 domande per materia pronta con tempo in proporzione (con Biologia e Chimica: 40 domande in 66 min 40 s). Domande a giro tra gli argomenti, prima quelle del passo 3, evitando quelle dell'ultima volta
  (`S.ucbm.last`). Timer unico, navigazione avanti/indietro, «Lascia in bianco», griglia dei numeri, «Consegna» con conferma. Punteggio
  +1 / −0,2 / 0, soglia 12/60 in proporzione; risultati per materia, 3 argomenti più deboli («Studia» apre il satellite), elenco con
  spiegazioni. Ogni risposta passa da `reviewAnswer`; 3 XP per giusta; storico in `S.ucbm.sim` (ultime 20); `queue.add` modalità `simulazione`.
- Regole in `content/regole.json` → `ucbm` (`scelta_max`, `secondi`, `tolleranza`, `simulazione`). `app_min` 0.90.0.
- Revisione: tipo `ucbm-biologia` in `revisione.js`, quesiti sotto il loro satellite con «Come lo vede lo studente» (`quizHtml()`).
  `importa_revisione.py` riporta a numero le correzioni numeriche di `scritta`.
- Prova: `ucbm/prova.mjs` (26 controlli, solo Biologia), `ucbm-chi/prova.mjs` (28, con Chimica: 40 domande in 66 min 40 s), `ucbm-fis/prova.mjs` (29, simulazione completa) e la copia
  aggiornata della prova di fase 6 nelle note delle sessioni. Generatori dei testi (`ucbm/*.py`, `ucbm-chi/*.py`, `ucbm-fis/*.py`, `build.py`) nelle stesse note.

## Satelliti ospiti (v0.91.0, `app_min` 0.91.0, contenuti 33, `ucbm.json` v5)
Chiesto dall'autore: percorsi separati (Test UCBM, corso MCB, Medicina), ognuno con il suo universo. Un percorso può mostrare dentro un
proprio satellite i satelliti di altri corsi, senza aprire quei corsi sulla mappa.
- Nodo satellite con `"ospite_di": "<satellite dello stesso percorso>"`: contenuti, passi, chiavi di maestria e progressi restano quelli del
  satellite originale (in comune con gli altri percorsi); la figura della lezione è quella del suo modulo. `controlla_percorsi` in `testi.py`
  vuole che `ospite_di` punti a un satellite non ospite dello stesso percorso.
- `percorso.js`: `ospiti(sat)` (gli ospiti di un satellite, per `ordine`), `hostOf(sat)`, `satById` li trova, `planetOf` dà il pianeta
  dell'ospitante, `corsoNav(x)` il corso della navigazione (invece `corsoOf` resta il corso dei contenuti). `checkProgress`, l'indice delle
  chiavi e il Ripasso del giorno contano anche gli ospiti; non entrano nella mappa del pianeta, nell'esame né nella simulazione.
- `path.js`: nella scheda del satellite ospitante il riquadro «Anatomia da studiare» (`ospitiHtml`, raggruppati per corso con i passi);
  le briciole e «su» di un ospite tornano all'ospitante. Caso clinico di un ospite: i distretti tra cui scegliere sono gli altri ospiti
  dello stesso corso (`lezione.js`).
- `ucbm.json`: 38 ospiti in `ucbm-bio-anatomia` (cuore e vasi, respiratorio, neurologia; muscolo-scheletrico con il solo passo Ossa).
- Da v0.92.0 Palestra per zone, badge, competenze, XP, campionato ed equipaggi sono per percorso: vedi «Più percorsi».
- Prova: `osp/prova.mjs` (13 controlli) e `fase6c.mjs` (71, la prova di fase 6 adattata) nelle note delle sessioni.

## Più percorsi (v0.92.0, file SQL `20261126090000_dextera_percorsi.sql`)
Decisioni dell'autore del 19/11/2026 (sezione «Più percorsi» del documento delle decisioni): la parte di gioco si separa per percorso;
maestria, ripasso e passi fatti restano in comune. Piano approvato il 20/11/2026: per percorso XP, campionato, equipaggi, titoli ed esami dei
pianeti; unici per persona serie e scudi; badge di abitudine unici, badge di contenuto per percorso. Casate: per ora le 4 di prima, che sommano
tutti i percorsi (fino alla v0.92; dalla v0.93.0 casate su due livelli, sezione qui sotto).
- **XP per percorso**: `S.xpBy {percorso: XP}`. In `dayTick` (prima di ogni `save()`) gli XP arrivati da allora (`S.xp − S.lastXp`, quindi anche
  giochi della Palestra, premi d'equipaggio, obiettivo del giorno) vanno al percorso aperto (`xpTo`, `S.xpU` = da inviare). Gli XP di prima vanno
  al percorso base. `P.xpOf(id)`. Totale (`S.xp`, livello nell'intestazione) = tutti i percorsi; `levelOf(xp)` in `state.js`.
  All'accesso (`sync(true)`): per ogni percorso il più alto tra telefono e `dextera_percorsi_xp`; se la somma supera `S.xp` il totale sale,
  se `S.xp` è più alto la differenza va al percorso base. Poi si inviano dopo `profiles` quando `S.xpU`.
- **Percorsi parziali**: `S.path.pp {percorso: {nodo: {stato:'acceso', fatto_il, u}}}` (`ppAll()`, `ppNode`, `ppSet` in `percorso.js`; `ppAll`
  porta `S.path.loc` della v0.91 in `pp` prima del primo salvataggio). In `path_progress` con la colonna `percorso`; i passi e i nodi interi si
  scrivono sempre con `base`. `withPercorso(pid, f)` calcola come se fosse aperto un altro percorso; `completamento()` = satelliti accesi
  (ospiti compresi) ed esami superati del percorso aperto.
- **Corsi ospiti**: `pianeti(c)` di un corso che non è nel percorso dà i pianeti con almeno un ospite (e `satelliti()` i soli ospiti);
  `corsiOspiti()`. Così Palestra per zone (`zoneCorso()`: corpo e cervello anche come ospiti), sagoma, radar e scelta del corso nel Profilo
  funzionano in UCBM. `tuttiSat()` = satelliti del percorso aperto, ospiti compresi.
- **Flotta** (`flotta.js`): ogni giorno ha `p {percorso: {xp, raw}}`, tetto di 300 punti per percorso (`dayPoints`, `todayPoints(p)`,
  `seasonPoints(p)`; senza `p` = tutti). Con il file SQL una riga di `fleet_days` per giorno e percorso; senza, solo il percorso base (gli altri
  restano da inviare). `PX.ok` / `probePx(sb)`: il file c'è se si legge `dextera_percorsi_xp`. Scheda Flotta (`social.js`): le casate sommano
  `season_scores` di tutti i percorsi (`scTot`); fuori dal percorso completo c'è anche il riquadro «Campionato · <percorso>» (`scOf`).
  Equipaggi: si vedono quelli del percorso aperto (`myCrews`) con una nota sugli altri; uno nuovo nasce nel percorso aperto (`crews.percorso`,
  non si cambia); il limite di 3 a testa vale per tutti i percorsi insieme. La classifica della settimana tra amici somma tutti i percorsi.
- **Badge** (`badges.js`): i badge di contenuto (`pp: true`: `sat1`, `pianeta1`, `corso1`, `sistema`) si controllano nel percorso aperto; nel
  completo hanno l'id di sempre, negli altri `<id>-<percorso>` (`ppBadgeId`, `badgeById`, `badgeList`: le varianti dei percorsi aperti o giocati,
  nome «… · <percorso>»). Partono a parte e solo con il file SQL, che ha le righe di `badge_classes` per `ucbm`: **un percorso nuovo vuole le
  sue quattro righe**. Badge di abitudine unici. Titoli: quelli degli esami del percorso aperto e dei badge, varianti comprese.
- **Profilo**: riquadro «Percorsi» (`pathsHtml()` in `progress.js`, `.pfpc`, dopo i numeri): per ogni percorso aperto o con XP livello, XP e
  completamento (barra, satelliti accesi, esami); in alto il livello totale.
- **SQL** `supabase/migrations/20261126090000_dextera_percorsi.sql` (applicato, verificato il 14/12/2026; si applica **dopo** aver pubblicato l'app e aspettato che si
  aggiorni: un'app 0.91 o più vecchia, dopo il file, non riesce più a inviare `path_progress` e `fleet_days` perché cambia la chiave; i dati le
  restano in coda finché non si aggiorna). In una transazione, si può rieseguire. Colonna `percorso` (default `base`, i dati di oggi vanno lì) in
  `path_progress` (chiave `user_id, percorso, node_id`), `fleet_days` (`user_id, giorno, percorso`), `season_scores` (`stagione, constellation_id,
  percorso`), `crews`, `crew_weeks` (copiata dall'equipaggio dal trigger). `private.flotta_stagione(c, g, p)`; `admin.chiudi_stagione()` somma i
  percorsi per casata. Tabella `dextera_percorsi_xp` (vince il valore più alto, la legge e la scrive solo la persona). 4 righe in `badge_classes`.
  Provato con PGlite: 39 prove (`percorsi_rls.mjs` nelle note delle sessioni). Senza il file l'app funziona come prima e il riquadro Account
  lo dice (`A.pxMissing`, `PX_WARN`). «Scarica i miei dati» ha `xp_per_percorso`; `privacy.html` una riga nuova.
- Prova: `percorsi.mjs` (39 controlli) e `fase6d.mjs` (la copia di `fase6c.mjs` adattata, 71) nelle note delle sessioni; `osp/prova.mjs` passa.
  `flotta.mjs` e `profilo.mjs` hanno gli stessi errori anche sulla v0.91 (prove vecchie: «Cosa studi?» alla prima apertura, versione):
  le copie aggiornate sono `flotta2.mjs` e `profilo2.mjs` (v0.93.0).

## Casate su due livelli (v0.93.0, file SQL `20261127090000_dextera_casate.sql`)
Decisioni dell'autore del 20/11/2026: casate grandi dell'app, uguali per tutti, in stile spaziale (scelte dall'AI, si possono cambiare):
**Nova** 🌟, **Pulsar** 💫, **Quasar** 🌀, **Nebula** 🌌. Casate di ogni percorso: nel completo Osteon, Myon, Neuron, Cor (quelle di prima);
in UCBM una per materia: **Bios** 🧬 (biologia), **Alchemia** ⚗️ (chimica), **Physis** ⚛️ (fisica). Ogni punto vale per la casata del
percorso in cui si gioca e per la casata grande; la stagione la vince una casata grande, e ogni percorso ha il suo campionato.
Nomi, simboli e colori stanno in `constellations` (colonna `ambito`: `app`, `base`, id del percorso): si cambiano con un update, senza l'app.
- **SQL**: `constellations.ambito` e `macro` (per le 4 di prima la casata grande in cui finisce chi c'era già: osteon→nova, cor→pulsar,
  neuron→quasar, myon→nebula). `constellation_members` resta la casata del percorso completo (ingresso e cambio solo tra quelle `base`, hint
  `dextera_ambito`). Tabella nuova `dextera_casate (user_id, ambito, constellation_id, precedente, cambiata_il, entrata_il)` per la casata grande
  (`app`) e quelle degli altri percorsi: la sceglie il server (la meno numerosa; la grande di chi c'era già segue `macro`), cambio una volta per
  stagione per ambito, la legge e la cambia solo la persona; un percorso senza casate dà l'hint `dextera_senza_casate`. `fleet_days.constellation_id`
  = casata del percorso del giorno (vuota se il percorso non ne ha), `macro_id` = casata grande; le decide `private.casata_del_giorno()` (la assegna
  se manca). `season_scores` ha righe con `percorso = 'app'` per le casate grandi. `seasons.vincitore` = casata grande, `seasons.percorsi`
  `{percorso: {vincitore, classifica}}`. Il file riempie `macro_id` dei giorni di prima, sposta i giorni UCBM della 0.92 sulle casate UCBM e
  riconta le stagioni degli ultimi due mesi. `app` è riservato: nessun percorso può chiamarsi così. Provato con PGlite: 44 prove (`casate_rls.mjs`).
  Da applicare **dopo** aver pubblicato la 0.93.0 (una 0.92 dopo il file mostrerebbe tutte le 11 casate nel cambio).
- **App**: `flotta.js` `CX.ok` / `probeCx(sb)` (il file c'è se si legge `dextera_casate`), `ensureCasate()` (casata grande e del percorso
  aperto, in `S.fleet.casate {ambito: {id, cambiata}}`), `myCasata(a)`, `canChange(a)`; `checkWins` confronta anche `macro_id`. `social.js`:
  con il file `houses2Html()` (casata grande con pianeta e cambio, stagione delle casate grandi, casata del percorso con il suo campionato e il
  suo cambio, albo con il vincitore del percorso); senza il file la vista della 0.92 (`housesHtml`). Profilo (`fleetCard`): casata grande e
  riga della casata del percorso. «Scarica i miei dati» ha `casata_grande_e_altri_percorsi`; riga di `privacy.html` aggiornata.
- Prova: `casate.mjs` (29 controlli, con e senza il file) nelle note delle sessioni; passano anche `percorsi.mjs`, `fase6d.mjs`, `flotta2.mjs`,
  `profilo2.mjs` e `osp/prova.mjs`.

## Pagina dei gruppi (v0.94.0, file SQL `20261128090000_dextera_gruppi.sql`)
Decisioni dell'autore (19/11 e 20/11/2026): si vota in ogni casata (casata grande e casata del percorso); immagini nel database come le foto
del profilo (non Storage); immagini caricate per i gruppi e per la copertina del profilo; **2 segnalazioni** di persone diverse nascondono
un contenuto finché un amministratore non decide: «rimuovi» (per sempre, non si può rimettere uguale) o «approva» (torna visibile e non si
può più nascondere con le segnalazioni).
- **Voto**: dal 1° al 7 del mese (ora italiana; una riga di `dextera_voto_finestre` cambia le date; il primo voto si apre quando si applica il
  file e dura 7 giorni). Si vota un membro della propria casata con nome e punti negli ultimi 35 giorni (`private.candidati`), non se stessi;
  si cambia o si ritira fino alla chiusura. Chiude `private.chiudi_voti_scaduti()` (pg_cron ogni notte alle 00:40 UTC e alla prima apertura
  della Flotta dopo la fine): contano i voti di chi è ancora nella casata per chi è ancora nella casata; più voti = capo, secondo = vice, a
  parità `random()` (`parita = true`, l'app mostra la moneta 🪙, solo effetto grafico). Nessun voto = nessun capo. Capo e vice restano fino al
  voto successivo (`private.capi`) e perdono il ruolo se escono dalla casata. Equipaggi come prima (capo chi crea, vice nominato).
- **Bacheca** (`dextera_bacheche`, una riga per casata o equipaggio): annuncio (al massimo 280 caratteri, solo testo) e banner (id della
  galleria + `banner_img` facoltativa). Li cambiano capo e vice (`private.puo_gestire`); li leggono solo i membri. Annunci e immagini di account
  cancellati si tolgono nella chiusura notturna (FK `set null` e la lettura li ignora già).
- **Segnalazioni**: `dextera_moderazione` (una riga per contenuto e impronta md5: `segnalato` → `nascosto` con la copia in `contenuto` →
  `rimosso`/`approvato`), `dextera_segnalazioni` (chi e perché, cancellate alla decisione). Un contenuto nascosto o rimosso non si può
  rimettere uguale (`private.bloccato`, hint `dextera_rimosso`); per la copertina il trigger `copertina_controllo` lo toglie in silenzio e
  rende il server la modifica più recente. Amministratori in `dextera_admin` (`select admin.aggiungi_admin('email')` dallo SQL Editor):
  vedono nel Profilo il riquadro «Controllo dei contenuti» (`dextera_moderazione()`, `dextera_modera()`); dallo SQL Editor
  `admin.segnalazioni_flotta` e `dextera_modera_admin(id, azione)`.
- **SQL**: tabelle nuove con RLS e nessun permesso diretto: tutto passa da funzioni `security definer` (`dextera_gruppi()` dà in una volta
  casate dell'utente con capi, voto e bacheca, bacheche degli equipaggi, nomi e se è amministratore; `dextera_vota`, `dextera_annuncio`,
  `dextera_banner`, `dextera_segnala`, `dextera_miei_gruppi` per «Scarica i miei dati»). `dextera_profili`: colonna `copertina_img`, il controllo
  su `copertina` ora accetta ogni id `^[a-z]{1,20}$`. Immagini `data:image/(jpeg|webp);base64` fino a 120 000 caratteri. Provato con PGlite:
  77 prove (`gruppi_rls.mjs` nelle note delle sessioni). Si applica **dopo** aver pubblicato la 0.94.0 (le app di prima non usano niente di questo file).
- **App**: `js/gruppi.js` (stato `GR` in `dextera-gruppi`, si vede anche offline; uscendo si cancella). Flotta (`social.js`): `houseTop()` nelle
  card della casata grande e del percorso (banner, capi, presentazione degli eletti ricordata in `GR.seen`, annuncio con «Segnala», voto con
  l'elenco dei candidati, «✏️ Annuncio e banner» per capo e vice), `crewTop()` negli equipaggi, `profileLine()` nel riquadro Flotta del Profilo,
  `adminCard()` nel Profilo. Galleria di 12 sfondi (`GALLERIA`; per il profilo galassia, cometa ed eclissi si sbloccano ai livelli 5, 10, 15).
  Immagini caricate: ritaglio 3:1, 960×320 JPEG sotto ~80 000 caratteri (`shrinkBanner`). Copertina del profilo caricata in `S.prof.bimg`,
  inviata con `syncCard` (senza la colonna resta qui, `S.prof.bu`); quella degli amici si scarica solo aprendo la loro scheda (`coverOf`).
  Senza il file: `GR.ok = false`, avviso nella scheda Casate (`missingNote`), tutto il resto come la 0.93. «Scarica i miei dati» ha `gruppi` e
  `foto_di_copertina`. `privacy.html`: tre righe nuove (voto, annunci e banner, segnalazioni) e la copertina caricata; `termini.html`: annunci e banner nelle regole.
- Prova: `gruppi.mjs` (56 controlli, con e senza il file) nella cartella delle note di questa sessione; passano anche `percorsi.mjs`, `fase6d.mjs`,
  `flotta2.mjs`, `profilo2.mjs` e `casate2.mjs` (la copia di `casate.mjs` che legge la versione da `sw.js`).

## Percorso MCB (v0.94.1–0.95.0, contenuti 38, `mcb.json` v5, file SQL `20261129090000_dextera_mcb.sql`)
Sezione 2 «Percorso MCB» della specifica (Massaggiatore e Capo Bagnino, decisa il 20/11/2026). Rilascio 1: solo i 4 corsi che esistono già,
con gli stessi nodi del percorso completo e meno satelliti o passi (maestria e progressi in comune); muscolo-scheletrico è il primo corso.
- `content/percorsi/mcb.json` (bozza, scritto a mano come `base.json`): muscolo-scheletrico con i 17 satelliti e i loro passi (il cranio ha
  1, 2 e 6 come nel completo); neurologia con Basi e Midollo e sistema periferico interi, Encefalo e Corteccia solo con i passi 1–3 (strutture,
  dove si trova, funzione; niente «Se si danneggia» né caso clinico, `caso` null); Cuore e vasi e Respiratorio interi (dal 20/11/2026,
  unione con il programma della scuola: prima erano senza `cv-coronarie` e con i soli `re-lobi` e `re-bronchi`). In `index.json` → `percorsi` MCB ha `file` e `bozza: true`, ed è in `files`.
- Regola dei percorsi parziali (già della v0.92.0): i satelliti di Encefalo e Corteccia e i loro pianeti accendono il satellite e superano
  l'esame solo in MCB (`S.path.pp.mcb`, colonna `percorso` di `path_progress`). Tutti gli altri pianeti di anatomia sono interi in MCB.
- `esameCasi()` sceglie il caso automatico dell'esame solo tra i satelliti del percorso (conta nei pianeti con meno
  satelliti di un percorso parziale); nel completo non cambia nulla. «Cosa studi?» conta i pianeti di ogni corso nel percorso che si sta scegliendo (`withPercorso`).
- `controlla_percorsi()` in `testi.py` controlla anche il catalogo di `index.json`: file esistente, stesso `id`, presente in `files`.
- SQL: le 4 righe `sat1-mcb`, `pianeta1-mcb`, `corso1-mcb`, `sistema-mcb` in `badge_classes` (testi come `badgeById`, nome «MCB»). Si applica
  dopo aver pubblicato l'app; prima i badge MCB restano sul telefono. MCB per ora non ha casate sue: i punti vanno solo alla casata grande.
- **Rilascio 2 (v0.95.0): Patologia e clinica**, corso a quiz `mcb-patologia` (quinto corso di MCB, solo in MCB). Dall'unione con il programma
  della scuola (contenuti 37): 6 pianeti (Patologia generale, Patologia degli organi, Ortopedia e traumatologia, Reumatologia e sport,
  Dermatologia, Sicurezza del trattamento), 26 satelliti `mcb-pat-<argomento>` (tolti `mcb-pat-farmaci` e `mcb-pat-referti`, sostituiti da
  farmacologia, antibiotici, cortisonici, miorilassanti e da semeiotica; nuovi organi, osteoporosi, infanzia), 3 passi da 10
  quesiti: Concetti, Applicazione, Quesiti d'esame (tipi `concetti`, `applicazione`, `test`: il passo 3 è solo a scelta e con il tempo, come
  nel Test UCBM). Quesiti in `testi/mcb-patologia.json` (780, v3, id `mcb.pat.<argomento>.<nn>`, chiave in app `q.mcb.pat.<argomento>.<nn>`),
  da verificare: i primi 480 scritti dall'AI a memoria (poi confrontati con i PDF delle lezioni dell'autore), i nuovi dai PDF (`~/Desktop/mcb`).
- Corsi a quiz generali: in `mappa.json` un corso con `quiz: "<file>"` (anche `ucbm`: `ucbm.json`) prende quesiti e passi da quel file di
  `content/`. `testi.py`: `quiz()` (prima `ucbm()`) controlla e scrive i file; `mcb()` fa un file per ogni `testi/mcb-<corso>.json` (MCB in TIPI).
  `content.js` carica il file di ogni corso a quiz (`mergeQuiz`) e mette tutti i quesiti in `app.UCBM` (nome rimasto per compatibilità).
  `isQuizC(c)` in `percorso.js`; in `path.js` le descrizioni dei passi MCB (`PROBM`). Simulazione e «materie del test» restano solo UCBM.
  La pagina di revisione mostra anche `mcb-patologia` (passo 3 «Quesiti d'esame»).
- **Rilascio 3 (contenuti 38): Terapie fisiche e rieducazione**, corso a quiz `mcb-terapie` (sesto corso di MCB): 3 pianeti (Rieducazione,
  Terapie fisiche, Acqua e terme), 15 satelliti `mcb-ter-<argomento>`, 450 quesiti in `testi/mcb-terapie.json` (id `mcb.ter.<argomento>.<nn>`,
  da verificare), stessi passi di Patologia e clinica. `controlla_percorsi()` controlla anche che il file di ogni corso a quiz sia in `files`.
- **Rilascio 4 (contenuti 40): Scienze di base e fisiologia**, corso a quiz `mcb-scienze` (settimo corso di MCB): 3 pianeti (Biologia di base,
  Fisica per l'MCB, Fisiologia), 15 satelliti `mcb-sci-<argomento>`, 450 quesiti in `testi/mcb-scienze.json` (id `mcb.sci.<argomento>.<nn>`,
  dai PDF delle lezioni e dall'AI: da verificare), stessi passi; `mcb.json` v6, `mappa.json` v9.
- **Rilascio 5 (contenuti 42): Igiene, sicurezza e professione**, corso a quiz `mcb-igiene` (ottavo corso di MCB): 3 pianeti (Igiene,
  Primo soccorso, Professione), 10 satelliti `mcb-igi-<argomento>`, 300 quesiti in `testi/mcb-igiene.json` (id `mcb.igi.<argomento>.<nn>`,
  110 dalle lezioni e 190 dall'AI: da verificare), stessi passi; `mcb.json` v7, `mappa.json` v10.
- **Rilascio 6 (contenuti 44): Altri apparati**, corso a quiz `mcb-apparati` (nono corso di MCB): 2 pianeti (Digestione ed escrezione,
  Riproduzione, ormoni e difese), 5 satelliti `mcb-app-<argomento>`, 150 quesiti in `testi/mcb-apparati.json` (id `mcb.app.<argomento>.<nn>`,
  tutti dalle lezioni: da verificare), stessi passi; `mcb.json` v8, `mappa.json` v11. Con questo ci sono tutti i corsi a quiz MCB della specifica.
- Un corso a quiz nuovo richiede `testi/mcb-<corso>.json`, il corso con `quiz` in `mappa.json`, i nodi in `mcb.json` e il file in `files`.
- Unione con il programma della scuola dell'autore (specifica, sezione 2, 20/11/2026; PDF delle lezioni in `~/Desktop/mcb`): fatta con
  i rilasci 2–6 (satelliti nuovi in Patologia e clinica, corsi Terapie, Scienze, Igiene e Altri apparati).
- Prova: `mcb.mjs` (57 controlli, con tutti i corsi a quiz) nella cartella delle note di questa sessione; passano anche `fase6d.mjs` (71, la riga
  di MCB aggiornata), `percorsi.mjs` (39) e `osp/prova.mjs` (13). `fase6c.mjs` ha 3 errori attesi (MCB non più «in arrivo» e i due controlli
  della v0.91); `ucbm-fis/prova.mjs` ha 1 errore atteso (conta tutti i quesiti di `app.UCBM`, ora 2910 con quelli MCB).

## Gestionale (fase 3, rilascio 1, v0.96.0, file SQL `20261130090000_dextera_gestionale.sql`)
Rilascio 1 dei 5 della sezione 11 della specifica: pagina `admin/` (`index.html` e `admin.js`, pagina a sé come `revisione/`, non è nella copia
offline né in `APP_FILES`) con **Utenti** e **Segnalazioni**, solo per gli amministratori. Usa la sessione dell'app (`dextera-auth`, stessa origine):
chi ha fatto l'accesso nell'app entra subito; altrimenti email e password (con Google: si accede dall'app e si torna). «Esci» esce anche dall'app.
- **Protezione sul server**: tutte le funzioni `dextera_admin_*` (security definer) chiamano `private.solo_admin()` (`private.e_admin()`, cioè
  `dextera_admin`); un utente normale o un revisore riceve l'errore con hint `dextera_admin` e nessun dato. La pagina chiede prima `dextera_staff()`
  (il mio ruolo o null) e senza ruolo admin mostra solo «Accesso non consentito». Tabelle nuove con RLS e nessun permesso diretto, salvo leggere
  i propri azzeramenti (`id, user_id, ambito, creato_il`).
- **`staff_role`** (user_id, ruolo `admin` o `revisore`, nome, area): parte da `dextera_admin`, che resta (la usano Flotta e gruppi); due trigger le
  tengono allineate in tutte e due le direzioni (`admin.aggiungi_admin('email')` funziona come prima). Il revisore arriva nel rilascio 2: oggi la
  pagina gli dice che la sua area non c'è ancora.
- **Utenti**: `dextera_admin_cerca(q)` (nome utente, email o id, almeno 2 caratteri, al massimo 30; `%` e `_` contano come lettere),
  `dextera_admin_utente(id)` (profilo, per ogni percorso XP, passi fatti, satelliti accesi ed esami, ultimo progresso; in comune maestria, ripasso,
  partite, badge, punti Flotta, segnalazioni; storico degli azzeramenti). Nomi dei percorsi da `content/index.json`.
- **Azzeramento** (scelta dell'autore del 25/11/2026, strada A): `dextera_admin_azzera(id, ambito, 'AZZERA')`; la pagina fa scrivere AZZERA in una
  finestra di conferma. Un percorso: `path_progress` e `dextera_percorsi_xp` di quel percorso, XP tolti anche da `profiles.xp` (per `base` senza
  riga: il totale meno gli altri percorsi, come l'app). Tutto: XP, giuste, sbagliate e serie in `profiles`; `mastery`, `review_items`, `path_progress`,
  `dextera_percorsi_xp`, `fleet_days`, `game_results`, `badge_assertions`, vetrina. Restano account, nome, foto, amici, casate, equipaggi, impostazioni.
  `profiles`, `mastery`, `game_results` e `badge_assertions` sono in comune con BodyMania: «tutto» azzera anche lì (la conferma lo dice).
  Il server scrive il segno in `dextera_azzeramenti`; l'app (`checkResets()` in `account.js`, a ogni sincronizzazione prima di inviare) legge i
  segni dopo l'ultimo visto (`S.azz {uid, t}`) e cancella la stessa parte dal telefono (`clearPart()`), con un avviso nel riquadro Account
  (`A.azzMsg`). Progressi da ospite o di un altro account non si toccano (si segna solo la data). Maestria e ripasso sono in comune: dopo
  l'azzeramento di un percorso i passi possono tornare fatti da soli. Un'app più vecchia della 0.96.0 non vede il segno e rimanderebbe i dati.
  «Scarica i miei dati» ha `azzeramenti`; `privacy.html` una riga nuova.
- **Segnalazioni**: `dextera_admin_segnalazioni(stato)` (`aperta`, `risolta`, `scartata`, `tutte`; al massimo 300 per tipo) con gli errori
  (`error_reports`: aperta = `aperta`, risolta = `corretta`, scartata = `respinta`, valori salvati invariati) e i gruppi (`dextera_moderazione`:
  aperta = `segnalato`/`nascosto`, risolta = `rimosso`, scartata = `approvato`), più i conteggi delle aperte. `dextera_admin_segnalazione(tipo, id,
  stato, nota, stesso_dato)`: errori in ogni stato (anche riaperti), con «anche le altre aperte sullo stesso dato»; gruppi con `private.modera()`
  della v0.94 (rimuovi o approva, per sempre, con conferma nella pagina). Nota dell'admin in `dextera_admin_note` (vuota = tolta; si cancella con la
  segnalazione). Scheda e filtro scelti in `dextera-admin` (solo comodità).
- Prove (cartella delle note di questa sessione): `gestionale_rls.mjs` (PGlite, 65: ruoli, rifiuti per utente normale, revisore e anon, ricerca,
  progressi, azzeramenti, segnalazioni, RLS, nessun update senza where) e `gestionale.mjs` (Chrome headless con un finto Supabase, 58: accesso,
  utente normale e revisore senza dati, file SQL mancante, ricerca, scheda, conferma dell'azzeramento, segnalazioni, tema scuro, niente scorrimento
  di lato a 375 px, azzeramento sul telefono per percorso e tutto, ospite, dati e cache di BodyMania intatti).

## Revisione online (fase 3, rilascio 2, v0.97.0, file SQL `20261201090000_dextera_revisioni.sql`)
Scelte dell'autore (30/11/2026): le correzioni accettate **valgono subito nell'app**; l'area di un docente è un **limite vero** (sul server);
il docente lavora dalla pagina `revisione/` (con l'accesso), l'amministratore decide nella scheda «Revisioni» di `admin/`.
- **Ruoli**: `staff_role.aree` (tipi di `testi/`: muscoli, ossa, …, mcb-apparati). `private.tipo_dato()` ricava il tipo dal prefisso dell'id del
  dato (`muscolo.` → muscoli, `mcb.pat.` → mcb-patologia…); il revisore può proporre solo nei suoi tipi, l'amministratore ovunque. Ruoli dati
  dal gestionale (Utenti → scheda della persona → «Ruolo nel gestionale», `dextera_admin_ruolo`; non si cambia il proprio ruolo); elenco
  «Docenti e amministratori» (`dextera_admin_staff`).
- **`content_reviews`**: storico di ogni proposta (dato, tipo, azione `verificato`/`correzione`/`sbagliato`, valore visto `prima`, valore proposto,
  nota, docente e nome, date), poi la decisione: `accettata` (esito `verificato`/`corretto`/`segnalato`, valore pubblicato `finale`, punti `ops`),
  `respinta`, `annullata`, `ritirata` (dal docente); `versione` = contenuti in cui è entrata in `testi/`. Una sola proposta aperta per docente e
  dato. Nessun accesso diretto: `dextera_rev_invia`, `dextera_rev_ritira`, `dextera_rev_mie` (docente), `dextera_admin_revisioni`,
  `dextera_admin_revisione` (amministratore), `dextera_correzioni()` (anche anon: accettate e non entrate, con `ops`).
- **Dove finisce ogni dato**: `testi.py` scrive `content/fonti.json` (`{files, d: {id del dato: [[file, ...percorso]]}}`, ~1,3 MB, solo per il
  gestionale, non è nella copia offline): `val()` restituisce il valore con l'id del dato (`_Str`/`_Lst`) e `registra()` annota dove compare in
  ogni file scritto (`scrivi_versionato`, `atlante/dati.json`; `contenuti_2d` usa il `dati.json` in memoria, `DATI_MEM`). Copre quasi tutti i dati
  (mancano 22 che non compaiono nei contenuti, es. `osso.teeth.nome`). Un valore trasformato (refusi di TA2) non si annota.
- **Accettare** (finestra in `admin/`): l'amministratore sceglie verificato, corretto (con il valore da pubblicare, modificabile) o segnalato;
  la pagina calcola `ops`: per ogni punto di `fonti.json` `{f, p, prima: valore di testi/, v: nuovo}` più lo stato del dato in
  `content/lezioni.json` → `stati` (`['corretto', data]`, `['verificato', data]`, `['segnalato']`, che toglie la struttura dalle lezioni).
- **App** (`js/correzioni.js`, in `APP_FILES`): `loadContent()` chiede `dextera_correzioni()` insieme all'indice (al massimo 1,5 s, fetch con la
  chiave pubblica, senza account), salva la copia in `dextera-correzioni` e applica gli `ops` a ogni file (`applyCorr`); l'atlante 3D li applica a
  `dati.json`. Un punto con `prima` si cambia solo se il valore è ancora quello: quando la correzione entra in `testi/` il punto si salta da solo.
  Senza rete o senza il file SQL resta la copia di prima. Una correzione accettata vale dalla prossima apertura dell'app con la rete.
- **Fissarle in `testi/`**: in «Revisioni → Accettate» «Esporta per testi/ (CSV)» (formato di `importa_revisione.py`: giusto/sbagliato,
  correzione, revisore, data); dopo `importa_revisione.py --applica` e la pubblicazione, «Segna tutte come entrate…» con la versione dei contenuti.
- **`revisione/`**: box «Sei un docente con un account?» (email e password; con Google si accede dall'app). Con il ruolo, ogni Giusto/Sbagliato
  (e la correzione, dopo una pausa di 1,2 s) va al server; togliere il segno ritira la proposta; i dati fuori area sono in sola lettura; sotto
  ogni dato lo stato della proposta (in attesa, accettata, non accettata con la nota) e la correzione già in vigore. Senza rete: coda in
  `dextera-revisione-coda`, parte al ritorno della rete. Da un altro dispositivo le segnature tornano dal server. Senza accesso come prima (CSV).
  Elenco dei tipi completato con i corsi MCB.
- `privacy.html`: una riga per i dati dei docenti revisori.
- Prove (cartella delle note di questa sessione): `revisioni_rls.mjs` (PGlite, 74) e `revisioni.mjs` (Chrome headless con un finto Supabase, 56);
  passano `gestionale.mjs` (aggiornata), `gestionale_rls.mjs` e `percorsi.mjs`.

## Accesso degli account (gestionale, v0.98.0, file SQL `20261202090000_dextera_accesso.sql`)
Chiesto dall'autore (30/11/2026) per aiutare chi non riesce a entrare. Riquadro «Accesso» nella scheda di una persona (`admin/` → Utenti,
`accHtml()`/`accAction()` in `admin.js`), solo per gli amministratori.
- Si vede: email confermata, come entra (email e password, Google), se ha una password (mai la password), ultimo accesso, blocco o
  cancellazione in corso (con la data in cui sparisce), dispositivi collegati (da `auth.sessions`, nome ricavato dallo user agent), registro.
- Azioni, ognuna con una conferma: conferma l'email a mano (`dextera_admin_conferma_email`), rimanda l'email di conferma, email per una nuova
  password (o per sceglierne una, per chi entra solo con Google), scollega da tutti i dispositivi (`dextera_admin_scollega`: sessioni e refresh
  token; non sul proprio account; il token già in mano all'app vale al massimo un'ora), ripristina un account in cancellazione
  (`dextera_admin_ripristina`, usa `admin.ripristina_account`). Account in comune con BodyMania: conferma e scollegamento valgono anche lì.
- Le email partono dalla pagina con le funzioni normali di Supabase Auth (`resetPasswordForEmail`, `resend`) da un client a parte con
  `flowType: 'implicit'` (`mail()`, chiave `dextera-invio`, senza sessione salvata): con PKCE il codice segreto resterebbe nel browser
  dell'amministratore e il link non funzionerebbe sul telefono della persona. Il link porta all'app (`../`). Poi `dextera_admin_registra`.
  Piano gratuito: poche email all'ora (messaggio «Troppe email in poco tempo»).
- App (`client()` in `account.js`): il client PKCE rifiuta i link «implicit» (`#access_token=…`), quindi l'app li toglie dall'indirizzo prima di
  creare il client e apre la sessione con `setSession`; con `type=recovery` mostra «Scegli una nuova password» come il link dell'app.
- SQL: tabella `dextera_admin_azioni` (registro: azione, esito, chi, quando; si cancella con l'account), RLS e nessun permesso diretto; funzioni
  security definer con `private.solo_admin()`; le sessioni si leggono con `to_jsonb` (niente dipendenza dalle colonne di una versione di Auth).
  `privacy.html`: una riga nuova. Prove (note delle sessioni): `accesso_rls.mjs` (PGlite, 31) e `accesso.mjs` (Chrome headless, 36: pagina
  admin/ con e senza il file, email con il client implicit, troppe email, scollega, link della password e di conferma che aprono l'app).

## Regole e badge (gestionale, rilascio 3, v0.99.0, file SQL `20261203090000_dextera_regole.sql`)
Scelte dell'autore (30/11/2026): modificabili tutti i numeri di `content/regole.json` tranne quelli legati al server; per i badge tutto, anche le
soglie, e badge nuovi; icona = un'emoji. Prima bozza → «Pubblica» del gestionale.
- **Gestionale** (`admin/` → scheda «Regole e badge», `regHtml()` in `admin.js`): regole raggruppate per sezione con ricerca, valore del file e
  «modificata»; controllo del valore (`parseRule`: intero se il file ha un intero, niente negativi se il file è positivo, quote da 0 a 1, elenchi
  separati da `;`, virgola o spazi). Badge del codice: nome, descrizione, emoji, soglia, titolo, attivo (cambiando la soglia il numero nella
  descrizione si aggiorna); «Rimetti come nel codice». Badge nuovo: tipo da un elenco di 18 (`TIPI_NOMI` in `js/badge-dati.js`) e soglia, id `dx-<nome>`.
  «Salva bozza», «Pubblica» (finestra con l'elenco di cosa cambia e una nota; salva anche la bozza), versioni con «Torna a questa versione»
  (crea una versione nuova uguale a quella). Avviso se si esce con modifiche non salvate.
- **Regole fisse** (`private.regola_fissa()` nello SQL e `FISSA` in `admin.js`, tenerle uguali): `version`, `maestria.max`, `flotta.tetto_giorno`,
  `flotta.giorni`, `flotta.invio_giorni`, `flotta.equipaggio.*` (min, max, max_per_persona, per_membro), `flotta.sfida.strutture`/`giorni`,
  `badge.ripassi_del_giorno`, note, `profilo.viste`, `ucbm.simulazione.*` salvo `xp_giusta`: le controllano anche le regole SQL o cambiano il
  formato del test.
- **App**: `js/regole.js` chiede `dextera_regole()` (anche senza account, al massimo 1,5 s, insieme alle correzioni in `loadContent()`), copia in
  `dextera-regole`; `applyRegole()` mette sopra `content/regole.json` solo numeri ed elenchi di numeri su chiavi che esistono già. Senza rete vale
  la copia; se il server dice «nessuna versione» la copia si toglie. Vale dalla prossima apertura con la rete.
- **Badge** (`js/badges.js`): ogni badge è «tipo ≥ soglia» (`TIPI`, dati dei 28 di sempre in `js/badge-dati.js`, senza dipendenze, letto anche da
  `admin/`). L'elenco si ricostruisce quando cambia la versione (`build()`): testi, emoji e soglie cambiate, badge spenti (`attivo: false`: non si
  assegnano più e non si vedono, salvo a chi li ha già), badge `dx-` nuovi. Chi ha già un badge lo tiene. I `dx-` vanno in `NEW_BADGES` e partono
  nell'invio a parte come quelli della fase 5.
- **SQL**: `dextera_regole_bozza` (una riga) e `dextera_regole` (versioni numerate che non cambiano, con nota, chi e quando, `da_versione`), RLS e
  nessun permesso diretto. `dextera_regole()` pubblica (anon e iscritti); `dextera_admin_regole`, `_salva`, `_pubblica` (hint `dextera_uguale` se non
  cambia niente), `_ripristina` con `private.solo_admin()`. Il server controlla chiavi, valori, regole fisse e badge (hint `dextera_regol*`,
  `dextera_badge*`, `dextera_soglia`). `badge_classes` è in comune con BodyMania: le righe di sempre non si toccano, alla pubblicazione si scrivono
  solo righe `dx-…` (servono a `badge_assertions`); le modifiche ai badge di sempre stanno solo nella versione di Dextera.
- Prove (note delle sessioni): `regole_rls.mjs` (PGlite, 42) e `regole.mjs` (Chrome headless con un finto Supabase, 49); passano `gestionale.mjs`,
  `revisioni.mjs`, `accesso.mjs` e le tre prove SQL. `profilo2.mjs` e `flotta2.mjs` fallivano anche sulla 0.98.0 (`setTab` prima della figura): dal 02/12/2026 le prove aspettano `app.MOD` dopo «contenuti in cache» e passano.

## Contenuti di studio (gestionale, rilascio 4, v0.100.0, file SQL `20261204090000_dextera_studia.sql`)
Sezione 11 della specifica, «4. Contenuti di studio, spenti». Scelte dell'autore (30/11/2026): mentre la scheda è spenta l'anteprima la vedono
amministratori e docenti (`staff_role`); le 3 domande di richiamo sono automatiche ma se ne possono scegliere fino a 3 nel gestionale;
il segno «visto» di un video lo mettono docenti e amministratori.
- **Contenuti** (`study_items`, solo nel database, non in `testi/` né in `content/`): testo o video YouTube (id di 11 caratteri), collegati a
  un nodo (corso, pianeta, satellite o passo `<sat>.<n>`), titolo, anteprima, minuti, ordine, `breve` (adatto a «Rivedi la spiegazione»),
  `domande` (fino a 3 `<passo>|<struttura>`), attivo, a pagamento con un prodotto. Un video si attiva solo con il segno «visto»
  (`visto_da`, `visto_nome`, `visto_il`; hint `dextera_video_visto`); cambiando tipo, testo o video il segno si toglie. Senza segno l'app scrive
  «Da verificare: preparato con l'AI…», con il segno «✔ Verificato da un docente il …» (senza il nome).
- **Testi**: formato semplice di `js/studia-testo.js` (`md()`: titoli `#`/`##`, elenchi `-` e `1.`, `**grassetto**`, `*corsivo*`; tutto passa da
  `esc`, niente HTML né link). Lo usa anche `admin/`.
- **Pagamento** (non c'è ancora un pagamento vero): `products` (id, nome, corso facoltativo = sblocca tutti i contenuti di quel corso),
  `entitlements` (persona, prodotto, dal, al, nota, chi l'ha dato), dati a mano nella scheda della persona del gestionale («Accessi ai contenuti»).
  Protezione sul server: `dextera_studia()` (anche anon) dà testo e video solo se il contenuto è sbloccato (`private.sbloccato`: gratuito, staff,
  oppure accesso valido oggi, ora italiana); agli altri titolo e anteprima con il lucchetto. La persona legge le sue righe di `entitlements` senza la
  nota (grant per colonna). «Scarica i miei dati» ha `accessi_ai_contenuti`.
- **Scheda spenta** (`dextera_studia_conf.acceso`, default false): `dextera_studia()` non dà contenuti a chi non è staff; lo staff vede tutto, anche i
  non attivi, con la scritta «Anteprima per docenti e amministratori». Si accende dal gestionale (scheda «Studia» → «Accendi la scheda per tutti»).
- **App** (`js/studia.js`, in `APP_FILES`): `refreshStudia()` all'avvio, al ritorno della rete e quando cambia l'account (al massimo ogni 2 minuti);
  copia in `dextera-studia` (con l'uid: cambiando account si butta), così i testi si leggono offline; i video vogliono la rete («📶 Serve la
  connessione»; se il browser dice «senza rete» si riprova con `checkNet()` prima di mostrare il lettore). Senza il file SQL (404) niente riquadro.
  Riquadro «Studia» (`studiaCard()`) nella scheda del sistema (corso), del pianeta e del satellite (con i passi). Finestra a tutto schermo sul
  telefono (`<dialog class="stdlg">`, fuoco sul titolo e ritorno sulla riga; la chiusura è in `finish()`, chiamata anche se si riapre prima che
  arrivi l'evento «close»). Video con `youtube-nocookie.com` (CSP `frame-src` in `index.html` e `admin/index.html`; riga in `privacy.html`).
- **Domande di richiamo** (`recallSlots()`): prima quelle scelte (se la struttura è usabile), poi le più deboli del nodo; lezione `kind:'ripasso'`
  con `label` («Richiamo · <titolo>»).
- **«Rivedi la spiegazione»** (`lezione.js`, `rivBtn`/`rivedi`): dopo una risposta sbagliata in lezione, quiz, Palestra e ripasso, se c'è un
  contenuto breve e sbloccato del passo o del satellite (preferito quello che ha la struttura tra le domande). Alla chiusura la stessa struttura
  torna dopo la domanda successiva come richiamo (`rc: true`: tocco o nome), una volta per struttura e lezione, solo se restano cuori.
- **Gestionale** (`admin/studia.js`, scheda «Studia»): accendi/spegni, contenuti per corso (modulo con corso, pianeta, satellite, passo a cascata,
  barra per grassetto, corsivo, titolo ed elenchi con anteprima dal vivo, anteprima del video dall'indirizzo, domande scelte tra le strutture del
  satellite con il nome italiano), segna visto, elimina, prodotti; accessi nella scheda della persona (Utenti).
- **SQL**: tabelle con RLS e nessun permesso diretto (salvo le colonne dei propri accessi); funzioni security definer: `dextera_studia()`,
  `dextera_studia_visto` (staff, hint `dextera_staff_solo`), `dextera_admin_studia*`, `dextera_admin_prodotto_*`, `dextera_admin_sblocc*` con
  `private.solo_admin()`; nessun `update` senza `where`. Si applica **dopo** aver pubblicato la 0.100.0 (l'app di prima non lo usa; senza il file
  l'app 0.100.0 non mostra il riquadro).
- Prove (note delle sessioni): `studia_rls.mjs` (PGlite, 69) e `studia.mjs` (Chrome headless con un finto Supabase, 76: app spenta, anteprima
  dello staff, accesa, testo, video con e senza rete, a pagamento, richiamo, «Rivedi», offline, file mancante; gestionale: modulo, video e visto,
  prodotti, accendi, accessi; 375 px, tema scuro, dati di BodyMania intatti).

## Struttura dei corsi (gestionale, rilascio 5, prima parte, v0.101.0, file SQL `20261205090000_dextera_struttura.sql`)
Scelte dell'autore (01/12/2026): rilascio 5 in due parti (prima la struttura, poi domande e casi clinici); versioni nel database come le regole;
si possono creare anche corsi nuovi.
- **Modello**: la bozza è un insieme di righe `{ambito: 'mappa' | <percorso>, id, tipo, dati, nuovo, tolto}`, una per nodo cambiato. Nella mappa
  «dati» ha solo i campi cambiati (null = campo tolto) o tutti i campi di un nodo nuovo; `genitore` sposta il nodo; in un percorso «dati» è il nodo
  intero (`genitore` null per un corso, come nei file). «Pubblica» copia le righe in una versione (`releases`); tornare a una versione ne crea una
  nuova uguale e rimette la bozza come quella. Una riga uguale ai file non cambia niente.
- **App** (`js/struttura.js`, in `APP_FILES`): `refreshStruttura()` chiede `dextera_struttura()` (anche senza account, al massimo 1,5 s, insieme a
  correzioni e regole in `loadContent()`), copia in `dextera-struttura`; `applyStruttura()` applica le righe dopo `mergeQuiz` e prima di `applyRegole`
  (`applica()`, che per i corsi a quiz ricalcola «in arrivo»). Senza rete o senza il file SQL (404) vale la copia; se il server dice «nessuna
  versione» la copia si toglie. Vale dalla prossima apertura con la rete. `app.STR` = numero della versione applicata.
- **Gestionale** (`admin/struttura.js`, scheda «Struttura»): mappa dei corsi (corso → pianeta → satellite → passo, con «Modifica», «+ Pianeta»,
  «+ Satellite», «+ Passo», «+ Nuovo corso» e i nodi tolti nella bozza) e una vista per percorso (incluso o no, ordine, passi, caso, caso dell'esame,
  ospite). Passi: strutture aggiunte per nome (elenco dai moduli), domande, giochi, casi; un passo nuovo prende i valori dal modello del tipo. Controlli
  prima di pubblicare (`controlli()`): errori (id doppi, strutture o casi che non esistono, nodo nel percorso senza il suo genitore…) che bloccano
  «Pubblica» e avvisi (corso o pianeta senza figli, passo senza strutture). «Pubblica…» con l'elenco di cosa cambia e una nota; versioni con
  «Torna a questa versione»; «Esporta per i file (JSON)». Attenzione: nel modulo c'è un campo `name="id"`, che nasconde `form.id`: per riconoscere
  il modulo si usa `getAttribute('id')`.
- **Riportare nei file**: `python3 atlante/build/importa_struttura.py versione.json` mostra cosa cambia; con `--applica` scrive `content/mappa.json`
  e `content/percorsi/*.json` (con `rilascio` {numero, pubblicato_il, da}), aumenta le versioni e `content/index.json` e lancia `testi.py`. Stesse
  regole di `applica()` in `js/struttura.js`: tenerle uguali. I passi dei corsi a quiz vengono dai file dei quesiti: si segnalano e non si scrivono.
- **SQL**: `nodes` (bozza, chiave `ambito, id`) e `releases` (versioni numerate che non cambiano, nota, chi e quando, `da_numero`), RLS e nessun permesso
  diretto. `dextera_struttura()` pubblica (anon e iscritti); `dextera_admin_struttura`, `_nodo_salva` (campi ammessi per tipo in
  `private.nodo_campi`, controlli in `private.nodo_valido`, al massimo 3000 righe), `_nodo_togli`, `_struttura_pubblica` (hint `dextera_uguale`),
  `_struttura_ripristina`, `_struttura_versione` con `private.solo_admin()`. Nessun `update` senza `where`. Si applica **dopo** aver pubblicato la 0.101.0.
- Prove (note delle sessioni): `struttura_rls.mjs` (PGlite, 73) e `struttura.mjs` (Chrome headless con un finto Supabase, 62: gestionale con e senza il
  file, modifica e ritorno uguale ai file, strutture di un passo, corso, pianeta, satellite e passo nuovi, percorsi, errore che blocca, pubblica,
  esporta, versioni e ritorno; app con la versione applicata, lezione del passo nuovo, MCB, offline, 404, nessuna versione, 375 px, tema scuro, dati
  di BodyMania intatti).

## Domande e casi (gestionale, rilascio 5, seconda parte, v0.102.0, file SQL `20261206090000_dextera_domande.sql`)
Scelte dell'autore (01/12/2026): domande e casi nuovi e anche modifiche e tolte di quelli che ci sono (quesiti UCBM e MCB, casi clinici); stessa bozza,
stesso «Pubblica» e stesse versioni della struttura; le domande scritte stanno nel loro passo (lezione, quiz finale, ripasso, esame del pianeta).
- **Righe della bozza** (`nodes`, nessuna tabella nuova): `ambito: 'domande'`, `tipo: 'domanda'`, id dell'app (`q.dx.<satellite>.NN` per le domande
  dell'anatomia, l'id del quesito per i corsi a quiz, es. `q.bio.chimica.11`); dati `passo` (`<sat>.<n>`), `d`, `o` (la prima è la giusta), `x`,
  `c`, `s`, `u`. `ambito: 'casi'`, `tipo: 'caso'`, id `<modulo>.<caso>` (`corpo`, `neuro`, `cuore`, `polmoni`); dati `clues`, `a`, `opts`, `r`, `mid`/`bid`.
  `tolto: true` toglie il quesito dal passo o il caso. Il file SQL cambia solo i controlli di `nodes` (`nodes_tipo_dx`, `nodes_ambito_tipo_dx`,
  `nodes_id_dx`), `private.nodo_campi` e `private.nodo_valido` (hint `dextera_domanda_id`, `dextera_domanda`, `dextera_caso_id`, `dextera_caso`).
- **App** (`applica()` in `js/struttura.js`, chiamata da `content.js` con `Q` = `app.UCBM` e `casi` = casi dei moduli e `casi_neuro`): la domanda va in
  `app.UCBM` e nelle `strutture` del suo passo (tolta da tutti gli altri); i casi si cambiano, aggiungono o tolgono negli elenchi. Le domande `q.`
  in un passo dell'anatomia funzionano già (`usable()`, `isQ` nella lezione): maestria e ripasso sulla chiave `q.dx.…`.
- **File**: le domande dell'anatomia stanno in `testi/domande.json` (voce `domanda.dx.<sat>.NN`, tipo `domande` di `testi.py`), che scrive
  `content/domande.json` `{quesiti}` (caricato da `content.js` insieme ai quesiti dei corsi a quiz); la domanda va anche nelle `strutture` del passo in
  `mappa.json`. `importa_struttura.py --applica` riporta tutto nei file: quesiti nel loro `testi/ucbm-*`/`mcb-*` (nuovi nel file del satellite),
  domande in `testi/domande.json`, casi in `testi/casi.json`; valore nuovo = fonte «docente», stato «da verificare»; valore cambiato = stato
  «corretto» con `verifica.prima`.
- **Gestionale** (`admin/domande.js`, scheda «Struttura» → «Domande e casi»): corso, satelliti apribili con le domande per passo («+ Domanda»,
  «Modifica»), domande tolte, casi per modulo («+ Nuovo caso»). Controlli nel modulo: 5 opzioni nei corsi a quiz (almeno 2 nell'anatomia), tutte
  diverse, concetto nel passo 1 dei corsi a quiz, niente risposte scritte nel passo dei quesiti del test; rimettere una domanda com'è nei file la
  toglie dalla bozza. Controlli prima di pubblicare (`dqControlli()`): un caso tolto ma usato da un passo o da un percorso blocca «Pubblica».
  Un `<details>` disegnato già aperto manda «toggle»: si ridisegna solo se lo stato cambia (altrimenti il modulo aperto si svuotava).
- **Revisione**: `revisione/` legge anche `testi/domande.json` (facoltativo: c'è solo dopo il primo `importa_struttura.py --applica`) e mostra ogni
  domanda nel satellite del suo passo («Domanda N · <nome del passo>: …», «Come lo vede lo studente», avviso se le opzioni non sono da 2 a 6).
  Area «domande» per i docenti revisori: file SQL `20261207090000_dextera_revisione_domande.sql` (aree ammesse e `private.tipo_dato`:
  `domanda.` → `domande`); senza il file la pagina le mostra e le esporta nel CSV, ma il server rifiuta le proposte online. Prove:
  `revdom.mjs` (Chrome, 5, su una copia con `testi/domande.json`) e `revdom_rls.mjs` (PGlite, 15).
- Prove (note delle sessioni): `domande_rls.mjs` (PGlite, 50) e `domande.mjs` (Chrome headless con un finto Supabase, 51: domanda nuova e modificata,
  quesito UCBM corretto e rimesso, quesito nuovo e tolto, casi cambiati, nuovi e tolti, errore che blocca, pubblica, file SQL mancante, 375 px, tema
  scuro; app con la domanda giocata in una lezione, quesito tolto, casi cambiati, nessuna versione, dati di BodyMania intatti).

## Tabellone (Flotta, v0.103.0, file SQL `20261208090000_dextera_tabellone.sql`)
Rimandati dalla fase 4. Scelte dell'autore (01/12/2026): casate ed equipaggi, tabellone completo con la cronologia; anche Palestra e badge danno
punti alla casata; migliori della settimana e del mese sia per punti portati sia per XP totali; cronologia di 7 giorni.
- **Punti per tipo** (`flotta.js`): `fleetGain(n, pls, tipo)` con tipo `lezioni` (il progresso di prima, doppio dal pianeta scelto), `palestra`
  (partite finite fuori dal Percorso, sfide escluse: `round(xp × flotta.punti.palestra)` meno i punti di lezione della stessa partita) e `badge`
  (`flotta.punti.badge` per badge nuovo, `fleetBadge()` da `checkBadges`). Tetto di 300 al giorno per percorso per tutti i tipi insieme. Numeri in
  `regole.json` → `flotta.punti` (modificabili dal gestionale). Il giorno ha per percorso `t {lezioni, palestra, badge}` e `xt` (XP totali,
  `fleetXp()` da `dayTick`).
- **Azioni**: ogni partita finita (`onGame` in `state.js`, chiamato da `queue.add`), badge o punti di progresso rimasti (`flushAction`) diventa
  `{id, quando, percorso, modo, cosa, xp, punti}` in `S.fleet.az` (7 giorni, al massimo 400); `cosa` = passo `<sat>.<n>`, satellite, badge o modulo;
  il 3D ha il modo `3d-<serie>`. Con il file SQL (`TB.ok`, `probeTb()`: si legge `dextera_azioni`) partono a blocchi in `dextera_azioni` e i giorni
  hanno anche `tipi` e `xp_tutto`; senza, i giorni partono come prima e le azioni restano in coda sul telefono.
- **Interfaccia** (`js/tabellone.js`, in `APP_FILES`): nelle card della casata grande, della casata del percorso (vista con le casate su due livelli)
  e di ogni equipaggio la tabella «I migliori» (settimana e mese × punti e XP, chiesta con `p_breve`, al massimo ogni 5 minuti) e «📋 Tabellone»
  (`aria-expanded`): «Per giorno» (Oggi, Ieri…, punti per tipo e XP di ognuno) e «Azioni» (ora, nome, gioco, satellite e passo o nome del badge,
  punti e XP), interruttore `.seg3` con `aria-pressed`. Solo con la rete, niente copia sul telefono. Se manca la funzione sul server non si vede nulla
  (si riprova dopo 10 minuti o cambiando account); chi non è più membro vede un avviso.
- **SQL**: `fleet_days.tipi` (jsonb, `private.tipi_ok`) e `xp_tutto`, `private.flotta_giorno` tiene per ogni tipo il valore più alto
  (`private.tipi_max`). `dextera_azioni` (RLS: si leggono e si scrivono solo le proprie, nessun update; il trigger rifiuta date oltre 7 giorni o nel
  futuro e più di 400 azioni in 24 ore e cancella quelle più vecchie di 7 giorni). `dextera_tabellone(p_casata, p_crew, p_breve)` (security
  definer, solo per i membri del gruppo, hint `dextera_non_membro`): membri, migliori, giorni (casata grande = `macro_id`, casata = `constellation_id`,
  equipaggio = percorso dell'equipaggio) e azioni dei membri degli ultimi 7 giorni, con i nomi. Applicato dall'autore il 01/12/2026, dopo la pubblicazione.
- «Scarica i miei dati» ha `flotta.azioni_del_tabellone`; `privacy.html`: riga nuova e riga della Flotta aggiornata.
- Prove (note delle sessioni): `tabellone_rls.mjs` (PGlite, 31) e `tabellone.mjs` (Chrome headless con un finto Supabase, 41: punti per tipo, XP totali,
  azioni, invio con e senza il file, migliori, per giorno, azioni, equipaggio, non membro, offline, 375 px, tema scuro, dati di BodyMania intatti).

## Migrazione da BodyMania (v0.104.0, nessun SQL)
Scelte dell'autore (01/12/2026): chi usa BodyMania senza account non si migra (Dextera non legge mai `bodymania-v1`); le strutture dei giochi
liberi entrano nel Percorso al massimo «viste»; in BodyMania una striscia invita a provare Dextera; in Dextera solo un avviso breve.
- Con l'account non serve altro per XP, serie, badge e maestria: `profiles`, `mastery` e `badge_assertions` sono in comune e all'accesso si
  uniscono (valore più alto). Le ossa singole `o.<slug>` hanno già la chiave del Percorso.
- Chiavi convertite (`legacyTargets()` e `fromLegacy()` in `percorso.js`): `3d:ossa|ricomponi:<nome>` → `o.`, `3d:muscoli:<radice>` → `m.`,
  `3d:reperi:<nome>` → `r.`, `3d:oi:<radice>|o/e` e `3d:ponte:<radice>` → `oi.` (slug del nome inglese, come `SEL_ID` dell'atlante), parti del
  cervello 2D `b.<id>` e lobi o aree (`frontale`…) → le voci di neurologia che le usano (`fig`), gruppi di ossa del 2D (`femore`) → le loro ossa.
  Restano fuori casi clinici e nervi cranici del 3D. Si convertono solo le chiavi arrivate dal server più alte di quelle del telefono, solo se la
  chiave del Percorso esiste in un percorso e vale 0: diventa 1 (non entra nel ripasso, che parte da 2; va confermata in lezione o con «Lo so
  già»). Le chiavi di partenza restano. Le chiavi nuove partono con il prossimo invio di `mastery`.
- In `sync(true)` di `account.js`; se i contenuti non sono ancora caricati le chiavi aspettano in `S.legacyQ` e `legacyFlush()` (in `main.js`
  dopo `loadContent`) le converte. Avviso in basso «🧭 Dai tuoi progressi di BodyMania: N strutture segnate come viste nel Percorso»; totale in
  `S.legacy`. Vale anche per la maestria dei giochi liberi della Palestra di Dextera arrivata da un altro dispositivo.
- BodyMania (repository `alefiumi/bodymania`, app 64): `dexteraHint()` in `js/install.js`, striscia «🪐 Prova Dextera: percorso guidato, stesso
  account» al posto di quella di installazione (una sola alla volta), link a `../dextera/`, chiusa con ✕ non torna (`bodymania-dexterahint`).
- Prove (note delle sessioni): `legacy.mjs` (Chrome headless con un finto Supabase, 22) e `bmdx.mjs` per BodyMania (8).

## Mappa a galassia (v0.105.0, nessun SQL)
Chiesto dall'autore (01/12/2026): pianeti e satelliti troppo piccoli e tutti in fila; mappa da esplorare con i gesti del telefono.
- Disegno (`universeSvg`, `systemSvg`, `planetSvg` in `js/path.js`): corpi celesti su orbite ellittiche inclinate, ad angoli diversi (angolo
  aureo da un punto che dipende dall'id: `hash()`, sempre uguale per lo stesso corso o pianeta), sul fondo di una galassia con nucleo, due
  bracci a spirale e nebulose (`galaxy()`). Corpi ed etichette più grandi. Universo: corsi a zig-zag (telefono dall'alto in basso, computer
  da sinistra a destra, quattro per fila). Sistema: ogni pianeta ha intorno le lune dei suoi satelliti con il nome, che si legge e si tocca
  ingrandendo (`a.mo`, classe `z2` sull'svg). Pianeta: satelliti su una orbita, su due da 7 in su. L'altezza del disegno si calcola dal
  contenuto. Computer in orizzontale (`WIDEQ`, come la griglia di `style.css`): disegni più larghi; cambiando forma la mappa si ridisegna.
- Navigazione (`js/mapnav.js`, `wireMap()` dopo ogni disegno): pizzico a due dita con eventi touch, un dito sposta la mappa quando c'è qualcosa
  fuori dallo schermo (altrimenti scorre la pagina: `touch-action` `none`/`pan-y`), doppio tocco o doppio clic su uno spazio vuoto, rotella
  (anche il pizzico del trackpad), trascinamento con il mouse, pulsanti + − ⟲ (`zoomBar()`); Tab su una luna o su un corpo fuori vista porta la
  mappa da lui. Un tocco senza movimento apre come prima; dopo un trascinamento il clic si scarta. La vista si calcola nel viewBox con le
  proporzioni del riquadro (altezza fissa in CSS); si parte leggibili (circa 1 px per unità: con tanti corsi solo una parte, il resto si
  raggiunge spostando o rimpicciolendo), zoom fino a 3 volte. Ogni mappa ricorda la sua vista finché l'app è aperta (in memoria, niente localStorage).
- Prova: `mappa.mjs` (note delle sessioni, Chrome headless, 40 controlli in due Chrome: dopo molti tocchi emulati Chrome headless non
  consegna più i tocchi). Passano `fase6d.mjs`, `percorsi.mjs`, `mcb.mjs`, `legacy.mjs`. Non provato su un iPhone vero.
- Universo in 2D (v0.107.0–0.108.0, chiesto dall'autore): solo al livello dell'universo i corsi sono come nella prima versione (sole e pianeti
  su orbite circolari tratteggiate), sparsi come in una galassia che riempie il riquadro (`universeSvg(bw, bh)` in `path.js`; nella 0.107.0
  erano in griglia): disposizioni candidate (girasole con l'angolo aureo da 8 partenze e file sfalsate con piccoli scarti, normalizzate sul
  riquadro), per ognuna la scala più grande a cui i sistemi, allontanati se si toccano, stanno dentro senza sovrapporsi (ricerca binaria);
  vince il girasole se arriva almeno all'88% della migliore. Partenze dal percorso (`hash`): sempre uguali. Un corso solo (Test UCBM) sta al
  centro, grande (`UKMAX` 1,8); sotto `UKMIN` (0,72) il disegno diventa più alto e si scorre. Dietro, una galassia tenue (`galaxy(…, faint)`).
  `renderPath` disegna, misura il riquadro e ridisegna con le misure vere (`fitUniverse()`, `ubox`; anche quando cambia la finestra);
  con tutto in vista i pulsanti dello zoom non si vedono (`.mapw.fit`).
  Dalla v0.109.0 tutti i sistemi stanno nel riquadro anche con 9 corsi (MCB): ogni corso ha il suo ingombro (sistema più nome su più righe e
  numeri, `foot(k)`), le scritte si disegnano fuori dalla scala a grandezza fissa (10,5–15 px), `UKMIN` 0,3; il riquadro dell'universo è alto
  lo schermo meno intestazione e barre (`.pv-universo .pmain .map`).
  Dalla v0.110.0 la larghezza delle scritte si misura davvero (`tw()`, canvas: prima la stima per eccesso lasciava 2 colonne invece di 3 e
  sistemi piccoli) e ogni sistema riempie il suo cerchio (scala fino a 1,6 volte per i corsi con meno pianeti, nel `g()` di `universeSvg`). Sistema e pianeta restano a galassia con orbite inclinate.
- «Cosa studi?» (v0.107.0): la scelta del percorso è un menu a scomparsa (`details.pmenu` in `studioForm()`, chiuso con il percorso scelto in
  vista; scegliendo si richiude e il fuoco torna sul menu).
- Colori dei corsi (v0.105.1, chiesto dall'autore): 10 soli diversi, uno per corso di `mappa.json` nello stesso ordine (`SUNS` e `PCS` in
  `path.js`, `COLORI` in `logo.js`): giallo, viola, rosso, azzurro, verde, rosa, ciano, arancio, lime, argento. Prima erano 5 e in MCB i corsi a
  quiz ripetevano i colori dell'anatomia. `controlla_percorsi()` in `testi.py` dà errore con più di 10 corsi (aggiungere colori nei tre elenchi).

- **Dove sei, sul telefono** (v0.187.0, 16/12/2026, chiesto dall'autore: le briciole «U… › Apparato mu… › Arto superi…» erano illeggibili):
  sul telefono (e tablet in verticale) al posto delle briciole c'è solo «‹ <livello sopra>» (`upNome` in `js/path.js`, un solo indietro) e il
  luogo in cui sei lo dice la riga «DEX ti accompagna in» (galassia, sistema, pianeta o satellite: prima diceva sempre il sistema). Su computer in
  orizzontale restano le briciole intere con «‹». Regole `.pbk-n` e `.phead .crumbs` in `css/style.css`.
- **«Galassia» al posto di «Universo»** (v0.188.0, 16/12/2026, deciso dall'autore: il livello con i sistemi è la galassia scelta). Nei testi visibili
  (scheda in basso, briciole, mappa, tour, aiuto, frasi di DEX, «Torna alla galassia» di lezioni e simulazioni) si dice «Galassia»; la prima briciola
  è il nome della galassia (`galNome()`). «Universo» resta solo per l'insieme delle galassie («Benvenuto nell'universo», «compagno di viaggio in
  questo universo», «lo stesso universo visto con lenti diverse»). Nel codice il livello si chiama ancora `universo` (`ui.lvl`, chiavi di DEX e del tour).
  Tasto 🪐 (`.phome`) sul telefono dal pianeta e dal satellite: torna subito alla mappa della galassia.
- **Giro del mutaforma con le forme scelte** (v0.189.0, 16/12/2026, l'autore non riusciva a far usare a DEX le animazioni caricate): la battuta della
  presentazione con «Cambia forma mentre parla» passava solo per le cinque forme fisse. Ora nel gestionale, Animazioni di DEX → «Giro del mutaforma»,
  si spuntano le forme (le cinque di sempre e le voci della libreria), nell'ordine dell'elenco; salvate in `anim.giro` (chiave in più, il server la
  accetta senza SQL nuovo), lette da `giroPubblicato()` in `js/dex-anim.js`, giro in `giroForme()` di `js/tour.js` (le animazioni restano 1,6 s, le
  forme 0,85 s). Senza scelta: le cinque di sempre. Se alla battuta è assegnata un'animazione (momento `pres.N`), il giro non parte.
- **Battute e tour per galassia e per ente** (v0.190.0, 16/12/2026, chiesto dall'autore). Nel gestionale, Battute di DEX → «Battute per»: tutti
  (predefinite), una galassia o un ente; per una galassia o un ente si personalizzano solo i momenti voluti («✏️ Personalizza per…», «Togli la
  personalizzazione»), tour compreso. Colonna `varianti` ({"g:<galassia>"|"e:<ente>": {<momento>: {posa, righe}}}) in bozza e versioni, file
  `supabase/migrations/20270117090000_dextera_dex_varianti.sql` (provato in rollback sul database: salva, pubblica, rifiuta chiavi e HTML, anon
  bloccato). Nell'app (`scegli()` in `js/dex-battute.js`) vince l'ente, poi la galassia, poi le predefinite, momento per momento; contesto da
  `setContestoBattute` (main.js: galassia aperta ed `enteAttivo()` di `js/enti.js`: ente del dominio o dell'iscritto a cui appartiene la galassia),
  riapplicato in `renderPath()` e all'avvio del tour (`aggiornaContestoBattute()`). Le varianti si leggono anche senza account (come le battute).
- **Controllo UX e disposizione regolare delle mappe** (v0.273.0, 19/12/2026, chiesto dall'autore: dal telefono i nomi di sistemi e pianeti
  non si leggevano). Rapporto e screenshot in `docs/controllo-ux/rapporto.md`. Proposta: disposizione `regolare` di sistema e pianeta
  (`systemReg`, `planetReg`, `anello` in `js/mappa-disegno.js`): corpi a punti fissi su un'orbita intorno al centro, o griglia centrata quando
  l'anello non sta; il disegno ha le misure del riquadro (`sbox`, `fitMappa` in `js/path.js`, `data-fit` letto da `baseOf()` in `js/mapnav.js`)
  e i nomi sono a grandezza vera. Scelta in Impostazioni → Aspetto (`dextera-mappa-disp`, di serie `DISP0='regolare'`; 'galassia' = come prima);
  con 'regolare' anche la galassia dell'app usa righe dritte. **Da far decidere all'autore** se tenerla di serie. Corretti anche: minimi dei nomi
  nella galassia (12,5/11 px), mappa sul computer coperta dalla barra in basso, 🎵 invisibile nel tema scuro, zona di tocco di 44 px
  nell'intestazione. Prova `tests/unit/mappa-regolare.test.mjs`. Gestionale (oltre l'accesso) ed editor delle galassie non controllati.
- **Set di giri del mutaforma per galassia ed ente** (v0.191.0, 16/12/2026, chiesto dall'autore). Nel gestionale, Animazioni di DEX → Giro del
  mutaforma: «Set di giri» con nome (nuovo, duplica, elimina; ognuno con le sue forme) e «Quale set usare» per tutti, per ogni galassia e per ogni ente.
  In `anim`: `giri` [{id, nome, forme}] e `giro_usa` {"*"|"g:<galassia>"|"e:<ente>": id}; nessun SQL (il server accetta chiavi in più). Nell'app
  `formeGiro(contesto())` in `js/dex-anim.js`: ente, poi galassia, poi «*», poi il vecchio `anim.giro`, poi le cinque forme di sempre. Il gestionale
  trasforma il vecchio giro unico nel set «Giro predefinito» usato da tutti.

## Notifiche (v0.106.0, file SQL `20261209090000_dextera_notifiche.sql`)
Scelte dell'autore (01/12/2026): campanella in alto; per ora solo dentro l'app (niente notifiche push del telefono); ogni tipo di notifica,
anche dell'amministratore, di sistema e degli errori; tabella sul server, così valgono su tutti i dispositivi.
- **App** (`js/notifiche.js`, in `APP_FILES`): campanella `#bell` nell'intestazione (prima di 🌙) con il numero delle non lette in un
  cerchietto rosso sull'angolo in alto a sinistra (`.ncount`; nella 0.106–0.107 la classe era `.bdg`, la stessa della griglia dei badge del
  Profilo, e su iPhone diventava una barra rossa larga) (`aria-label` «Notifiche, N non lette»). Dalla v0.107.0 (chiesto dall'autore) la campanella apre e chiude una **tendina** (`#npop` dopo l'intestazione in
  `index.html`, `role="dialog"`, `aria-expanded`/`aria-controls` sulla campanella; `openNotif`, `closeNotif`, `toggleNotif`): sopra la scheda in
  cui si è, che resta com'è; si chiude con la campanella, con ✕, con Esc (il fuoco torna sulla campanella), toccando fuori (`pointerdown`) e
  cambiando scheda (`setTab`). Telefono a tutta larghezza, computer 400 px a destra. Elenco diviso per giorno (Oggi, Ieri, Questa settimana,
  Prima), icona colorata per gruppo, punto per le nuove. Prima era la scheda `notif` a tutto schermo (non c'è più). Aprendola le non lette
  diventano lette (restano evidenziate finché è aperta), filtri per gruppo, «Apri ›» (link `{tab, fleet, sat}`, chiude la tendina), ✕ ed «Elimina tutte».
  Copia in `dextera-notifiche` (al massimo 200, 60 giorni, si legge offline; cambiando account si svuota, quelle da ospite passano al primo account).
- **Mandare una notifica dall'app**: `notify({tipo, gruppo, titolo, testo, link, chiave, loc})` di `js/util.js` (un evento `dextera-notifica`:
  nessun import circolare, la usa anche `account.js`). La `chiave` (`^[A-Za-z0-9:._-]{1,120}$`) è unica per persona: la stessa notifica da due
  telefoni è una sola. `loc: 1` = solo su questo telefono (errori di sincronizzazione, app e contenuti aggiornati). Gruppi: `traguardi`, `studio`,
  `gruppi`, `amici`, `errori`, `admin`, `sistema`; l'app può scrivere sul server solo traguardi, studio, gruppi, errori, sistema.
- Dall'app: badge (`main.js`), livello (`onSave`, chiave `liv:N`), satellite acceso ed esame superato (`P.onRewards` in `percorso.js`, chiavi
  `sat:`/`esame:<percorso>:<id>`), stagione vinta e obiettivo d'equipaggio (`social.js`), migrazione da BodyMania, segnalazione inviata
  (`segnala.js`), errori di sincronizzazione (`A.warn`), app aggiornata (`checkApp()`), contenuti aggiornati; controlli del giorno in `tick()`
  (all'avvio, al ritorno in primo piano, dopo i salvataggi, al massimo una volta al minuto): ripasso del giorno pronto (`rip:<data>`), serie a
  rischio dalle 19 (`serie:`), esame tra 7 giorni o meno e il giorno prima (`esd7:`/`esd1:`), voto di capo e vice aperto e non dato (`voto:`,
  dalla copia dei gruppi, riletta ogni 30 minuti).
- Sincronizzazione (`syncNotifiche()`): cancellate, nuove (upsert che ignora i doppioni, al massimo 50 per volta), lette, poi lettura dal server
  (al massimo ogni 2 minuti, sempre aprendo la pagina). Inviate e sparite dal server = cancellate su un altro dispositivo. Senza il file SQL
  tutto resta sul telefono (riprova dopo 10 minuti, avviso nella pagina).
- **SQL**: `dextera_notifiche` (persona, tipo, gruppo, titolo ≤140, testo ≤600, link, chiave, da_server, creata_il, letta_il; unica `user_id, chiave`;
  RLS: si leggono, si segnano lette e si cancellano solo le proprie; l'app scrive solo le sue con chiave e nei gruppi permessi; il trigger toglie
  quelle oltre 90 giorni e oltre le 300 per persona, e rifiuta più di 200 dall'app in 24 ore, hint `dextera_troppe`). Notifiche del server dai
  trigger con `private.notifica()`: richiesta e amicizia accettata, sfida d'equipaggio, annuncio nuovo (casata o equipaggio), capi eletti, annuncio
  o copertina nascosti, rimossi o approvati, esito delle segnalazioni di errore (con la nota dell'amministratore), proposte dei docenti accettate o
  no, azzeramenti, ruolo nel gestionale, accesso ai contenuti. Messaggi dell'amministratore: `dextera_admin_avviso(dest, titolo, testo)` (a tutti
  gli iscritti attivi o a una persona; storico in `dextera_avvisi`) e `dextera_admin_avvisi()` (ultimi 50 con ricevuti e letti).
- **Gestionale** (`admin/messaggi.js`, scheda «Messaggi»): titolo e testo, a tutti o a una persona (dalla sua scheda in Utenti, «✉️ Manda un
  messaggio»), conferma, elenco dei messaggi mandati.
- «Scarica i miei dati» ha `notifiche` (dispositivo e server); `privacy.html`: una riga nuova.
- Prove (note delle sessioni): `notifiche_rls.mjs` (PGlite, 49) e `notifiche.mjs` (Chrome headless con un finto Supabase, 41).

## Reperi e muscoli nel 2D, passaggio al 3D (v0.111.0, contenuti 46)
Chiesto dall'autore (01/12/2026): nelle lezioni non si capiva dov'è il repere né dove inizia e finisce il muscolo; nelle schede di spiegazione
si deve poter passare dal 2D al 3D.
- **Reperi nel 2D**: prima non avevano una posizione nel 2D (neanche in BodyMania). `proietta_2d.mjs` proietta i 606 reperi di `atlante/dati.json`
  (`lm`, lato destro e copia speculare a sinistra) in ogni vista del corpo, visibili solo se non coperti (z-buffer, 3×3 pixel): 485 si vedono
  almeno in una vista. `contenuti_2d.py` li scrive in `content/corpo.json` → `lm` {`r.<slug>`: {vista: [[x, y, 'r'|'l'], …]}}; nell'app `app.MOD.LM`.
- `showRepere(rid, nome, osso)` in `figure.js`: vista attuale o la prima in cui si vede, osso evidenziato, anello rosso che pulsa (`.rping`, fermo
  con «riduci movimento»), punto rosso ed etichetta col nome, zoom sul punto. Lezioni (`showRep` in `lezione.js`): presentazione «Segnato in rosso
  sulla figura, sull'osso …», domanda «Quale repere è segnato in rosso?», feedback con il punto; senza posizione resta l'osso evidenziato.
- `showMuscle`: oltre a O, I e linea, un fuso rosso dal punto di origine a quello di inserzione (il «ventre» del muscolo).
- **2D ↔ 3D nelle lezioni**: nelle schede di spiegazione (presentazione) e nel feedback l'interruttore `.l23` 2D / 🧊 3D (`sw3()`, `L.v3d`);
  non nelle domande (il 3D evidenziato darebbe la risposta) né sulle schermate a tempo. `renderLesson()` manda l'evento `dextera-3d`
  ({on, id, ref}; `id3d()`: ossa, reperi, muscoli, cuore e polmoni `{id}`, neurologia `{ref}`; quesiti senza 3D); `lesson3d()` in `ui.js` mette
  `body.l3d`, nasconde la figura e mostra l'atlante (iframe) al suo posto in modo ridotto (`{type:'show', mini:true}`, `setMini()`:
  senza barra né pannello dell'atlante, classe `mini`); il pannello della lezione resta sotto. Cambiando scheda il 3D si chiude.
- **Atlante 3D** (`showRef(d)` in `atlante.js`, messaggio `show`): `r.` → repere (lato destro), `o.` → osso, slug → muscolo con le aree; altrimenti
  la parte con lo stesso slug o `ref`, accendendo il suo strato (ossa trasparenti). Ignorato durante una partita.
- **Atlante 2D**: nella scheda di un osso «🧊 Vedi sul modello 3D» (`.v3`, evento `dextera-atlante3d`: apre l'Atlante 3D intero sulla
  struttura) e i reperi dell'osso (`data-rp`: punto sulla figura e testo, con «Vedi il repere sul 3D»); anche i muscoli hanno «Vedi il muscolo sul 3D».
- Grafica dell'Atlante: intestazione con l'icona del modulo (`.ahd`), reperi con il pallino rosso, ruolo dei muscoli in una pillola (origine
  blu, inserzione arancio scuro, entrambe viola), pulsante scelto evidenziato (`aria-pressed`), scheda del muscolo a riquadro, nervi cranici a
  riquadri; nell'atlante 3D etichetta a pillola, pulsanti da 44 px, velo di colore in cima al pannello. Arancio dell'inserzione `#c2410c` (contrasto AA).
- Prova: `reperi.mjs` (note delle sessioni, Chrome headless, 38 controlli su telefono e computer). Non provato su un iPhone vero.

## Musica e suoni (v0.115.0, nessun SQL)
Chiesto dall'autore (01/12/2026): canzoni da studio e da gioco (sue, in `~/Documents/Games`), scelta del brano, loop o sequenza, musica e suoni
spegnibili e con il volume.
- File in `audio/` (AAC 96 kbit/s, volume uniformato a −20 LUFS con ffmpeg `loudnorm`, poi `afconvert`): studio `studio-pioggia` (Steady Rain),
  `studio-deep-focus`, `studio-vinile` (Vinyl Warmth, dal `.wv`), `studio-gentle-focus`; gioco `gioco-focus-timer`, `gioco-curious-clicks`,
  `gioco-friendly-groove`; circa 3 MB l'uno. Suoni `suono-giusta` (primi 1,8 s del jingle di 11 s, sfumato) e `suono-errore` (da 1,95 s per 1,5 s
  del jingle di 8 s): i jingle interi erano troppo lunghi per ogni risposta. I suoni sono in `APP_FILES`; i brani no.
- `js/musica.js`: elenco `BRANI`; la scheda decide la musica (`setMusicTab()` da `setTab`: Palestra e Flotta → gioco, il resto → studio), con
  dissolvenza. Per modo: brano (o «Nessuna musica») e ordine (in sequenza, ripeti il brano, casuale); volume della musica, suoni sì/no e volume
  dei suoni; scelte in `dextera-musica` (solo comodità). Pulsante 🎵 `#mus` nell'intestazione (barrato in pausa o senza musica, anello che pulsa
  mentre suona) e tendina `#mpop` come quella delle notifiche (Esc, tocco fuori, cambio di scheda la chiudono): Pausa, Successivo, brani,
  volumi, «Prova giusta/sbagliata», «Salva tutti per offline».
- Brani: si scaricano con `fetch` la prima volta e si salvano nella cache `dextera-audio-1` (il service worker non la tocca né la cancella),
  poi si suonano da un blob (`media-src 'self' blob:` nella CSP di `index.html`). Volume con Web Audio (GainNode: su iPhone `audio.volume` non
  cambia); al primo tocco si crea l'AudioContext e ogni lettore si «sblocca» con un wav di silenzio fatto in JS; se un brano non parte si
  riprova al tocco dopo. In secondo piano si ferma. La musica si abbassa un attimo sotto il suono della risposta.
- Suoni delle risposte: `ding(ok)` di `util.js` (evento `dextera-risposta`) in `settle()` di `game.js`, `answer()` e `casoAns()` di `lezione.js`,
  `puzzle.js` e risposte del 3D (`ui.js`). Niente suono nella simulazione del Test UCBM.
- Intestazione sui telefoni stretti (≤430 px): pulsanti da 34 px e meno spazio.
- Sblocco su iPhone (v0.115.1, visto dall'autore: sul computer partiva, sul telefono no): `gesture()` ascolta solo `touchend`, `click`,
  `pointerup` e `keydown`, gli unici che Safari conta come gesto (in v0.115.0 c'era `pointerdown`: contesto e sblocco dei lettori nascevano fuori
  dal gesto e il riavvio non avveniva mai dentro un gesto valido). A ogni tocco riavvia il contesto se non è `running` (su iPhone anche
  «interrupted») e, se la musica dovrebbe suonare ed è ferma, chiama `play()` dentro il gesto. `navigator.audioSession.type = 'playback'`
  (Safari 17+): senza, la musica passata da Web Audio tace con l'interruttore del silenzio.
- Musica più leggera (v0.116.0, l'autore: «rallenta molto il telefono»): l'anello di 🎵 non pulsa più (animazione continua nell'intestazione);
  la musica passa da Web Audio solo dove il volume del lettore non si cambia (`VOLRO`: iPhone), altrove usa `audio.volume`; contesto creato con
  `latencyHint: 'playback'` e sospeso (`idle()`) quando nulla passa da Web Audio, riattivato dai suoni delle risposte e dai tocchi.
- Prova: `musica.mjs` (note delle sessioni, Chrome headless, 32 controlli) e `musica-tocco.mjs` (5, tocchi veri del telefono emulati).
  Non provato su un iPhone vero.

## Intestazione e segni dei corsi (v0.117.0, nessun SQL)
Scelte dell'autore (01/12/2026, tra due prove grafiche):
- Intestazione: niente più barra lunga dell'esperienza. L'avanzamento verso il livello successivo è un anello dorato intorno alla foto
  (`#mering`, variabile `--xp` di un `conic-gradient`) con il numero del livello in un tondino (`#mlv`); accanto il titolo (`#lv b`) e
  sotto, in piccolo, serie 🔥 e XP ⭐ (`#st`, dentro `#lv`). Il livello e gli XP mancanti sono scritti per il lettore di schermo (`.sr`) e
  nel `title`. Tutto in `head()` di `state.js`.
- Universo: al posto del cerchio bianco intorno al corso aperto, in alto a destra del sole 🚀 sul corso che si sta studiando ora e 🔖 sui
  corsi scelti in «Cosa studi?» (`mark()` in `universeSvg`, classe `.umark`, grandezza fissa).
- Prova: `barra.mjs` (note delle sessioni, Chrome headless, 11 controlli a 390, 320 e 1280 px).
- Icone dei pulsanti in alto: emoji senza spostamenti. In v0.117.0 erano spostate di 2 px (misura con `centri.mjs` nel Chrome headless,
  che disegna le emoji 1,5–2,5 px più a sinistra), ma sull'iPhone e nel Chrome vero dell'autore finivano a destra: tolto in v0.117.1.
  Il centramento delle emoji va controllato sulle schermate del dispositivo vero, non nel Chrome di prova.

## Reperi sull'osso e zoom (v0.117.2, contenuti 48, nessun SQL)
Visto dall'autore sul telefono (01/12/2026).
- Reperi: nella fonte il punto di un repere è la posizione dell'etichetta, in metà dei casi a più di 1 cm dall'osso (fino a 7 cm): nel 2D il
  punto finiva tra le dita, nel 3D i pallini galleggiavano sotto il piede. `snapLm()` in `proietta_2d.mjs` porta ogni punto sul punto più vicino
  della superficie della sua parte (triangoli di `ossa.glb`) e riscrive `atlante/dati.json` (idempotente; 422 spostati su 567, i reperi di parti
  che non sono in `ossa.glb` restano). Il punto più vicino non è sempre quello anatomico giusto (es. solco calcaneare): resta da verificare.
- Reperi delle ossa di mano e piede proiettati anche nelle viste di zona (`mp`, `md`, `pd`, `pp`, solo lato destro, `zoneR`); `repView(rid, osso)`
  in `figure.js` sceglie prima la vista di zona, poi quella attuale se l'osso ci si vede, poi quella in cui l'osso si vede di più; dei due lati
  il punto più vicino all'osso evidenziato.
- Zoom: `focusPts` ricorda l'ultimo riquadro chiesto (`lastF`); se il riquadro sullo schermo cambia forma (scheda più alta, figura che torna dal
  3D) il ResizeObserver lo rifà con le proporzioni nuove (prima la figura diventava piccola). Pan, pizzico, rotella e doppio tocco lo dimenticano.
  Domande «tocca l'osso» (`showBone` senza evidenza): prima la vista intera (prima restava lo zoom della domanda prima, anche uno spazio vuoto).
- Indizio di un repere (`clueRep()` in `lezione.js`): senza il nome, se restano meno di 3 parole non si mostra («___.»).
- Mappa: suggerimento e pulsanti dello zoom in una barra sotto il disegno (`.mapbar`), non più sopra i nomi dei pianeti. Briciole su una riga
  con i nomi accorciati da «…» (prima scorrevano e la parte iniziale restava tagliata).
- 3D nella lezione: telecamera da `lmView()` in `atlante.js` (dal centro dell'osso verso il punto, poi altre direzioni, la prima da cui il punto
  non è coperto da ossa; distanza secondo la grandezza dell'osso), solo il repere chiesto nella vista ridotta, pallino spostato sopra la
  superficie; la scheda dice «Segnato in giallo sul modello».
- Prova: `fix117.mjs` (note delle sessioni, Chrome headless, 28 controlli). Non provato su un iPhone vero.

## Impostazioni e aiuto (v0.116.0, nessun SQL)
Chiesto dall'autore (01/12/2026): raggruppare le impostazioni sotto un'icona, con l'account collegato e un aiuto che c'è anche senza account.
- Pulsante ⚙️ `#set` nell'intestazione al posto di 🌙 (lo sfondo è nelle impostazioni); apre la scheda nascosta `set` (come il Profilo, tutto
  schermo, `body.pg`); toccato di nuovo torna al Percorso. `js/impostazioni.js` (`renderSet`, `wireSet`, `refreshSet` sugli eventi dell'account,
  dei gruppi e `dextera-musica`, mandato da `store()` di `musica.js`).
- Sezioni: **Account** (`accountHtml()` di `account.js` con l'email collegata, più `adminCard()` e il link al gestionale per gli amministratori),
  **Aspetto** (sfondo: come il sistema, chiaro, scuro; «come il sistema» toglie `dextera-theme`), **Musica e suoni** (riassunto e pannello di 🎵),
  **App e uso offline** (stato della copia offline, guida all'installazione con «Indietro» che torna qui, «Cerca aggiornamenti»: `reg.update()`),
  **Privacy e dati** (scarica i dati, cancella dal dispositivo, elimina l'account: spostati dal Profilo), **Aiuto** (sempre: domande frequenti,
  accesso con «Recupera la password» che apre la vista `reset` dell'accesso, segnalazioni in attesa, email all'assistenza con `CONTATTO` e la
  versione nel testo, pagina di revisione per i docenti). Sul computer due colonne.
- Profilo: al posto di account e privacy un riquadro «Account e impostazioni» con il pulsante per aprirle. La notifica «Sincronizzazione non
  completa» apre le impostazioni.
- Correzione v0.116.1 (visto dall'autore sul computer, con l'account): la colonna di sinistra si allargava sotto quella di destra (un elemento
  largo nel riquadro dell'account o del controllo dei contenuti). Ora le colonne hanno `min-width: 0`, i testi lunghi vanno a capo
  (`overflow-wrap: anywhere`), pulsanti e chip si restringono; pagina larga fino a 980 px.
- Prova: `impostazioni.mjs` (note delle sessioni, Chrome headless, 28 controlli) e `imp-largo.mjs` (1000 px, sfondo scuro, contenuti lunghi).
- Flotta, seconda passata (v0.115.0): «I migliori» in quattro riquadri (`.tbtiles`: settimana e mese, per punti e per XP, iniziale, nome su una
  riga, numero grande; prima una tabella con i nomi a capo), tabellone con i giorni in pillole e le righe a riquadri, intestazione più compatta
  sul telefono con un pianeta, sezioni dell'equipaggio separate e con un'icona (`.sgoal`, `.ssfi`, `.smem`), numeri della casata col suo colore.

## Segreteria e anagrafica (v0.123.0, file SQL `20261214090000_dextera_segreteria.sql`)
Chiesto dall'autore (02/12/2026): il gestionale serve anche alla segreteria, non solo a docenti e learning architect; il CSV degli utenti
deve avere email, telefono e dati anagrafici. Scelte: quattro funzioni in tre rilasci (1: ruolo e anagrafica; 2: iscrizioni e pagamenti;
3: documenti e attestati); i dati li scrivono la segreteria nel gestionale, lo studente nell'app e lo studente all'iscrizione; **nessun campo
obbligatorio tranne l'email** (nessuno si deve bloccare: la segreteria contatta per email).
- **Ruolo `segreteria`** in `staff_role` (dato dall'amministratore nella scheda della persona, «Segreteria»). `private.e_segreteria(u)` (con `aal2`
  come gli amministratori), `private.solo_segreteria()`: lascia passare segreteria (con la verifica in due passaggi, altrimenti hint
  `dextera_mfa`) e amministratori. Il file riscrive in `interno` con `pg_get_functiondef` + `replace` (rieseguibile) le funzioni che la
  segreteria può usare: cruscotto, cerca, utente, utenti, classi (e docente di tutte le classi), accesso degli account (conferma email,
  scollega, ripristina, registra), messaggi, accessi ai contenuti, registro; più `dextera_admin_prodotti()`. Niente segnalazioni, revisioni,
  struttura, Studia, regole, casate, stagioni, ruoli, azzeramenti. `private.e_staff` (contenuti a pagamento) conta solo admin e revisore.
  `dextera_mfa_stato()` ha anche `segreteria`.
- **Gestionale**: la segreteria fa la verifica in due passaggi come l'amministratore («Sei nella segreteria»), poi vede Cruscotto, Utenti,
  Classi, Messaggi, Registro (`SEGR_TABS` in `admin/admin.js`); niente filtro né assegnazione di casate, niente ruolo né azzeramento; guida a
  fumetti con la sua chiave `dextera-guida-segreteria`. Codice in `admin/segreteria.js`.
- **`dextera_anagrafica`** (una riga per persona, tutto facoltativo): nome, cognome, telefono, data e luogo di nascita, codice fiscale (16
  caratteri o 11 cifre), indirizzo, CAP, comune, provincia, scuola o ente, matricola; `aggiornato_il`, `aggiornato_da`. RLS: la persona legge,
  scrive e cancella la sua (grant per colonna); il trigger pulisce (spazi, vuoto = null, maiuscole, data tra 1900 e oggi, hint
  `dextera_anag_data`). La segreteria la vede e la cambia nella scheda della persona (`dextera_admin_anagrafica`, `_salva`: notifica alla persona
  e riga nel registro con i nomi dei campi) e la importa da CSV (`dextera_admin_anagrafica_importa`, al massimo 2000 righe per volta, per email
  o id; un campo vuoto non cancella; risposta con cambiate, uguali, non trovate ed errori per riga). Modello del CSV scaricabile; intestazioni
  riconosciute anche con altri nomi (`COLMAP`), date anche gg/mm/aaaa, `;` o `,`.
- **Elenco degli utenti** (`dextera_admin_utenti`): la ricerca trova anche nome e cognome (in tutti e due gli ordini), codice fiscale, matricola,
  telefono (almeno 4 cifre); le righe hanno nome e cognome. **CSV**: dopo l'email le 12 colonne dell'anagrafica e il nome dell'account (Google).
- **App**: Impostazioni → «🪪 Dati personali» (`js/anagrafica.js`, in `APP_FILES`): solo con l'account e la rete, niente copia sul telefono; con
  la lettura non riuscita non mostra il modulo (non si sovrascrive ciò che non si è letto); «aggiornati dalla segreteria» se l'ultima modifica
  non è sua; «Cancella i miei dati personali». Nome e cognome proposti da Google. Registrazione (`gate.js`): tendina «Nome e telefono
  (facoltativi)»; i dati vanno nei metadati dell'utente (`dx_anag`, non c'è ancora una sessione) e `anagDaIscrizione()` in `account.js` li porta
  nella tabella al primo accesso (se non c'è già una riga) e poi li toglie dai metadati. Senza il file SQL la sezione non compare.
  «Scarica i miei dati» ha `account.dati_personali`; `privacy.html`: una riga nuova.
- Prove (note delle sessioni): `segreteria_rls.mjs` (PGlite, 66) e `segreteria.mjs` (Chrome headless con un finto Supabase, 45: segreteria
  con e senza verifica, menu, filtri, scheda con l'anagrafica, errori, CSV, importazione, registro, amministratore con il ruolo, registrazione,
  Dati personali, 375 px, tema scuro, copia offline, dati di BodyMania intatti).
  `gestionale2.mjs` passa (88) salvo i controlli del conteggio anonimo, che falliscono dalla v0.122.0 perché l'app non conta più da localhost.

## Iscrizioni e pagamenti (v0.124.0, file SQL `20261215090000_dextera_iscrizioni.sql`)
Scelte dell'autore (02/12/2026): pagamenti registrati a mano dalla segreteria ora, Stripe più avanti sulle stesse tabelle (metodo `online`
riservato); iscrizione a un corso o percorso con l'anno e a una classe, che sblocca i contenuti a pagamento; rate, insoluti, promemoria e
ricevuta in PDF; nell'app lo studente vede iscrizioni e rate e chiede l'iscrizione (la segreteria conferma).
- **Offerte** (`dextera_offerte`): nome, anno, percorso, classe e prodotto facoltativi, descrizione, istruzioni per pagare, prezzo e piano delle
  rate (`rate` [{importo_cent, scadenza}], la somma deve fare il prezzo, hint `dextera_rate_somma`), `accesso_fino`, `aperta` (si chiede dall'app),
  archiviata. **Iscrizioni** (`dextera_iscrizioni`): richiesta → attiva/rifiutata; attiva → sospesa/ritirata/conclusa; sospesa → attiva/ritirata;
  conclusa → attiva; una sola aperta per persona e offerta. **Rate** (`dextera_rate`): copiate dal piano alla conferma; la segreteria cambia solo
  quelle non pagate (rinumerate dopo l'ultima pagata). **Ricevute** (`dextera_ricevute`): numero `AAAA-NNNN` per anno (`dextera_ricevute_contatore`),
  copia di intestatario (anagrafica o nome utente), codice fiscale, causale ed emittente; un pagamento annullato tiene la ricevuta con data e
  motivo. Intestazione (scuola o ente) in `dextera_segreteria_conf`.
- `private.iscr_aggiorna`: con l'iscrizione attiva, un prodotto e (prezzo 0 o almeno una rata pagata) crea la riga di `entitlements` fino ad
  `accesso_fino`, altrimenti la toglie; con la classe l'iscritto entra all'attivazione (anche sospesa) ed esce se ritirata.
- Promemoria: `private.promemoria_rate()` con pg_cron (`dextera-promemoria-rate`, 06:45 UTC) manda la notifica 3 giorni prima della scadenza e
  una quando la rata è scaduta (chiavi `rata:<id>:p`/`:s`, una volta per rata). Notifiche anche a conferma, rifiuto, cambio di stato, pagamento.
  Registro: azione `iscrizione` con il dettaglio in `cosa` («Iscrizioni e pagamenti» in `admin/lms.js`).
- Funzioni (in `interno` con la funzione ponte, regola della blindatura): gestionale con `private.solo_segreteria()` (`dextera_admin_offerte`,
  `_offerta_salva`, `_iscrizioni`, `_iscrizione`, `_iscrivi`, `_iscrizione_stato`, `_rate_salva`, `_rata_paga`, `_rata_annulla`, `_insoluti`,
  `_segreteria_conf_salva`); studente `dextera_mie_iscrizioni()`, `dextera_iscrizione_richiedi` (al massimo 5 in attesa), `dextera_iscrizione_annulla`.
  Tabelle con RLS e nessun permesso diretto.
- **Gestionale** (`admin/iscrizioni.js`, voce «🎓 Iscrizioni» in Persone, anche per la segreteria; nel menu il numero delle richieste): viste
  Iscrizioni (filtri, CSV, scheda con stato, rate, «Registra pagamento», ricevute in PDF, annulla con il motivo, «Cambia le rate da pagare»),
  Offerte (modulo con «Calcola le rate»: rate uguali, il resto sull'ultima), Insoluti (con email e telefono, CSV), Ricevute (intestazione e
  ricevuta di prova). Nella scheda della persona (Utenti) il riquadro Iscrizioni con «Iscrivi a». Importi in centesimi (`parseEuro`).
  Dalla v0.126.1 si iscrive anche da Iscrizioni → «➕ Iscrivi uno studente» (cerca la persona con `dextera_admin_cerca`, sceglie l'offerta non
  archiviata, nota facoltativa; poi si apre la scheda della nuova iscrizione) e da Utenti, con le persone selezionate, «🎓 Iscrivi a un'offerta…»
  (`iscriviTanti()`: una chiamata di `dextera_admin_iscrivi` per persona, chi è già iscritto si salta, riepilogo iscritte / già iscritte / non riuscite).
  Prova: `iscrizioni2.mjs` nelle note delle sessioni.
- **Ricevuta in PDF** (`js/ricevuta.js`, in `APP_FILES`, usata da app e gestionale): PDF scritto a mano, una pagina A4, Helvetica WinAnsi (lettere
  accentate in ottale: tutto ASCII, così la tabella xref torna), ricevuta non fiscale.
- **App** (`js/iscrizioni.js`, in `APP_FILES`): Impostazioni → «🎓 Iscrizioni e pagamenti» con l'account e la rete (niente copia sul telefono,
  riletta al massimo ogni 2 minuti): iscrizioni con stato, rate pagate, scadute e da pagare, «Come pagare» (istruzioni dell'offerta, aperto con
  una rata scaduta), ricevute; offerte aperte con «Chiedi l'iscrizione» e un messaggio facoltativo; «Annulla la richiesta». Senza il file SQL, o
  senza niente da mostrare, la sezione non compare. «Scarica i miei dati» ha `account.iscrizioni_e_pagamenti`; `privacy.html`: una riga nuova.
- Prove (note delle sessioni): `iscrizioni_rls.mjs` (PGlite, 70) e `iscrizioni.mjs` (Chrome headless con un finto Supabase, 53: gestionale della
  segreteria, conferma, pagamento e ricevuta PDF, annullamento, rate cambiate, offerta nuova e somma sbagliata, insoluti e CSV, intestazione,
  iscrivi dalla scheda, registro, 375 px, tema scuro; app con rate, ricevuta, richiesta e annullamento, senza il file, copia offline, dati di
  BodyMania intatti). Passano `segreteria.mjs` (45, menu con «Iscrizioni») e la copia di `gestionale2.mjs` (88, menu di 13 voci, senza i
  controlli del conteggio anonimo).

## Documenti e attestati (v0.125.0, file SQL `20261216090000_dextera_documenti.sql`)
Scelte dell'autore (02/12/2026): file su Supabase Storage oppure su Google Drive come semplice link (scelta predefinita nel gestionale e per
ogni documento; nessun collegamento vero a Drive); i documenti li carica solo la segreteria, lo studente li manda per email; attestati
«proposti, poi firmati» (il gestionale propone chi ha finito, la segreteria emette; niente di automatico); verifica pubblica con codice e QR.
- **Tipi di documento** (`dextera_doc_tipi`): nome, descrizione, validità in mesi (facoltativa), offerte che lo richiedono, archiviato.
  `private.doc_richiesti(u)`: per ogni tipo richiesto da un'offerta con un'iscrizione aperta (richiesta, attiva, sospesa) lo stato
  mancante / ricevuto / approvato / rifiutato / scaduto / in_scadenza (entro 30 giorni).
- **Documenti** (`dextera_documenti`): persona, tipo, titolo, `archivio` `storage` (percorso `<persona>/<uuid>.<pdf|jpg|png|webp>` nel bucket
  privato `dextera-documenti`, 5 MB, PDF e immagini) o `drive` (link https), stato ricevuto/approvato/rifiutato con la nota, `valido_fino`
  (approvato senza data = oggi + validità del tipo). Il bucket e la sua regola su `storage.objects` (`(select interno.doc_staff())`: solo
  segreteria e amministratori) si creano dal file in un blocco DO; **se dal SQL Editor la regola non si crea, aggiungerla dal pannello di
  Storage con quella condizione**. Dal SQL non si cancellano i file: togliendo un documento il trigger mette il percorso in
  `dextera_doc_da_cancellare`, e il gestionale lo toglie dallo Storage (subito e all'apertura della scheda) e lo conferma con
  `dextera_admin_doc_cancellati`. Allo studente non arrivano mai file né link.
- **Attestati** (`dextera_attestati`): codice `XXXX-XXXX-XX` (senza 0, 1, I, O), copia di intestatario, codice fiscale, emittente,
  firmatario e ruolo (da `dextera_segreteria_conf`, colonne nuove `archivio`, `drive_cartella`, `firmatario`, `firmatario_ruolo`), titolo,
  descrizione, ore, data; revoca con il motivo; uno solo non revocato per iscrizione (hint `dextera_att_doppio`). Restano verificabili anche
  dopo la cancellazione dell'account (`user_id` diventa null). Proposte (`dextera_admin_attestati`): iscrizioni attive o concluse a offerte con
  un percorso, con nodi accesi e saldo; il completamento (satelliti accesi ed esami dei pianeti sul file del percorso) lo calcola la pagina.
- **Verifica pubblica** (`verifica/index.html`, `verifica.js`, fuori dalla copia offline): codice dal QR (`?c=`) o scritto, chiama
  `dextera_attestato_verifica` (anche anon) e mostra valido o revocato con nome, attestato, ore, data, ente e firmatario (mai il codice fiscale).
- **PDF**: `js/attestato.js` (A4 orizzontale, QR in basso a sinistra con il link di verifica) e `js/qr.js` (QR senza librerie, modo byte,
  correzione M, versioni 1–10, provato con jsQR). `js/ricevuta.js` ora esporta anche `pdfDoc`, `pdfStr`, `wrap`, `scarica`.
- **Gestionale** (`admin/documenti.js`, voci «📄 Documenti» e «🏅 Attestati» in Persone, anche per la segreteria; nel menu il numero dei
  documenti da controllare): da controllare (apri il file, approva, rifiuta con la nota), mancanti con CSV, tipi, impostazioni (archivio
  predefinito, cartella di Drive, firmatario); nella scheda della persona il riquadro Documenti e attestati (aggiungi con file o link, togli,
  emetti l'attestato); scheda Attestati con proposte, emessi, PDF, verifica e revoca. Registro: azioni `documento` e `attestato`.
- **App** (`js/documenti.js`, in `APP_FILES`): Impostazioni → «📄 Documenti e attestati» con l'account e la rete: documenti richiesti con lo
  stato, «✉️ Mandalo per email» (mailto all'email della segreteria in conf) per quelli mancanti, da rifare, scaduti o in scadenza; consegnati;
  attestati in PDF con il link alla verifica. Senza il file SQL o senza niente da mostrare la sezione non compare. Promemoria: pg_cron
  `dextera-promemoria-documenti` (06:50 UTC) 30 giorni prima della scadenza e alla scadenza. «Scarica i miei dati» ha
  `documenti_e_attestati`; `privacy.html`: una riga nuova.
- Prove (note delle sessioni): `documenti_rls.mjs` (PGlite con un finto Storage, 62) e `documenti.mjs` (Chrome headless con un finto Supabase e
  Storage, 56: da controllare, rifiuto, mancanti e CSV, tipo nuovo, impostazioni con Drive, caricamento nello Storage e limite di 5 MB, link
  di Drive, togli con il file, emissione e PDF con il QR, proposte, revoca, registro, 375 px, tema scuro, pagina di verifica valida, revocata,
  sconosciuta e scritta male, app con mailto e PDF, senza il file, copia offline). Passano `iscrizioni.mjs`, `segreteria.mjs` e la copia di
  `gestionale2.mjs` (menu di 15 voci).

## Pagamento online con Stripe (v0.126.0, file SQL `20261217090000_dextera_stripe.sql`, Edge Functions in `supabase/functions/`)
Scelta dell'autore (02/12/2026): prima tutto in modalità di prova di Stripe, i pagamenti veri quando il suo account è pronto.
- **Stesse tabelle delle iscrizioni**: una rata pagata online è una rata con metodo `online` (riferimento = id del pagamento `pi_…`), con
  ricevuta, sblocco dei contenuti, classe, notifica «Pagamento ricevuto» e riga nel registro (`chi` vuoto = Stripe). Il pagamento e
  l'annullamento di una rata sono ora in `private.rata_registra()` e `private.rata_annulla()`, usati sia dalla segreteria sia da Stripe
  (le funzioni `dextera_admin_rata_paga`/`_annulla` sono rifatte con gli stessi argomenti; la segreteria non può usare il metodo `online`).
- **Interruttore** `dextera_segreteria_conf.online`: `spento` (predefinito) | `prova` | `vero`. La segreteria accende e spegne la prova;
  `vero` lo sceglie (e lo toglie) solo un amministratore (dalla v0.129.0 solo il super amministratore). La Edge Function rifiuta il pagamento se la modalità non è quella della chiave di
  Stripe (`sk_test_…` = prova, `sk_live_…` = vero, hint `dextera_stripe_modalita`): con la prova accesa non si incassa mai per davvero.
- **Flusso**: «💳 Paga online» accanto a ogni rata da pagare (iscrizione attiva o sospesa; `js/iscrizioni.js`, `iscrPaga()`) →
  `functions.invoke('dextera-stripe-checkout', {rata, ritorno})`. La funzione legge la rata con il token dello studente
  (`dextera_rata_online`: sua, da pagare, al massimo 20 tentativi al giorno; riusa una sessione ancora aperta), crea la sessione di Stripe
  Checkout con l'API REST (importo, euro, email, metadati rata e persona, scade dopo 31 minuti, `Idempotency-Key` per minuto) e la registra
  con la chiave di servizio (`dextera_stripe_sessione`). La carta si scrive solo sulla pagina di Stripe. Ritorno a `…/dextera/?pagamento=ok|annullato&rata=…`
  (solo il sito o `localhost`): `pagamentoRitorno()` (chiamata da `main.js`) toglie i parametri, apre le Impostazioni e rilegge finché la rata
  risulta pagata (circa 30 s, poi un messaggio).
- **Webhook** (`dextera-stripe-webhook`, firma `Stripe-Signature` verificata con WebCrypto, tolleranza 5 minuti) → `dextera_stripe_evento`
  (solo service_role, si può ricevere più volte): `checkout.session.completed` pagato e `async_payment_succeeded` → rata pagata;
  `expired` e `async_payment_failed` → scaduto; `charge.refunded` completo → pagamento della rata annullato (ricevuta annullata, «Rimborsato
  con Stripe»). Rata già pagata in un altro modo → `doppio` (da rimborsare); importo o valuta diversi → `da_controllare`. Sessione non
  registrata → ricostruita dai metadati. Errore del database → 500 e Stripe riprova.
- **Tabella** `dextera_pagamenti_online` (id `cs_…`, rata, iscrizione, persona, importo, live, stato aperto/pagato/scaduto/doppio/
  da_controllare/rimborsato, url di Stripe, `payment_intent`, ricevuta, nota): RLS, nessun permesso diretto.
- **Gestionale**: Iscrizioni → vista «💳 Online» (numero dei pagamenti da controllare): interruttore della modalità, elenco con filtro e
  «Apri su Stripe ↗» (dashboard, `/test/` per la prova). Annullando a mano una rata pagata online l'avviso dice che i soldi si restituiscono
  solo dalla dashboard di Stripe. `privacy.html`: Stripe tra i fornitori, riga delle iscrizioni aggiornata.
- **Edge Functions**: `handler.ts` con la logica (provata con Deno), `index.ts` con `Deno.serve`, `_shared/stripe.ts` (chiamate REST,
  firma, CORS per il sito e `localhost`). Niente librerie. Segreti nel pannello di Supabase: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`,
  facoltativo `APP_URL`; `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` li dà Supabase. La chiave segreta di Stripe non
  entra mai nel repository né nel browser.
- **Per attivare la prova** (autore): 1) pubblicare l'app, poi applicare il file SQL; 2) account Stripe (la modalità di prova non chiede
  verifiche), copiare la chiave segreta di prova `sk_test_…`; 3) pubblicare le due funzioni (`supabase functions deploy dextera-stripe-checkout`
  e `supabase functions deploy dextera-stripe-webhook --no-verify-jwt`, oppure dal pannello Edge Functions con «Verify JWT» spento per il
  webhook); 4) in Stripe (prova) → Webhook: endpoint `https://zxtamxgmvtgvpgngecyz.supabase.co/functions/v1/dextera-stripe-webhook` con i
  cinque eventi, copiare il segreto `whsec_…`; 5) segreti `STRIPE_SECRET_KEY` e `STRIPE_WEBHOOK_SECRET` nel pannello; 6) gestionale →
  Iscrizioni → Online → «Prova». Per i pagamenti veri: account verificato, chiave e webhook «live», poi «Pagamenti veri» (solo amministratore).
- Prove (note delle sessioni): `stripe_rls.mjs` (PGlite, 49), `stripe_fn.ts` (Deno, 29: CORS, token, modalità, sessione riusata, parametri di
  Stripe, ritorno, firma giusta, vecchia e sbagliata, eventi, rimborso parziale ignorato, database giù) e `stripe.mjs` (Chrome headless con un
  finto Supabase e una pagina di Stripe finta, 34: vista Online, interruttore della segreteria e dell'amministratore, filtri, link, avviso
  sull'annullamento, «Paga online», errore, apertura di Stripe, ritorno pagato e annullato, 375 px, tema scuro). Passano anche
  `iscrizioni.mjs`, `segreteria.mjs`, `documenti.mjs`, la copia di `gestionale2.mjs` e le prove SQL di iscrizioni e documenti.
  Non provato con Stripe vero (serve l'account dell'autore).

## Nuovi account (v0.128.0, file SQL `20261218090000_dextera_account.sql`, Edge Function `dextera-admin-account`)
Chiesto dall'autore (03/12/2026): una sezione del gestionale per creare gli account di studenti, docenti, revisori, amministrazione e amministratori.
- **Gestionale** (`admin/account.js`, voce «➕ Nuovi account» in Persone, dopo Utenti, anche per la segreteria): chi è (studente; docente di classe
  = vede solo «Le mie classi»; docente revisore con le aree; amministrazione = ruolo `segreteria`; amministratore), classe (studente e docente) e
  offerta (studente) facoltative, come entra (password temporanea, scelta di partenza, oppure invito per email), una persona (email, nome, cognome,
  telefono) o un elenco (file CSV o righe incollate `email;nome;cognome;telefono`, con o senza intestazione, `;` `,` o tabulazione, doppioni tolti,
  al massimo 200). Risultato per persona con l'esito, la password temporanea (si vede solo lì, «Copia», «Scarica le credenziali (CSV)», poi
  «Ho consegnato le password: togli dalla pagina») e «Apri la scheda». La segreteria vede solo studente e docente.
- **Dopo la creazione** la pagina usa le funzioni di sempre: `dextera_admin_ruolo` (staff, solo amministratore, con nome e aree),
  `dextera_admin_classe_persone`, `dextera_admin_iscrivi`, `dextera_admin_anagrafica_salva` (solo per gli account nuovi: un'email già registrata usa
  l'account che c'è, senza toccare la sua anagrafica). Un account in cancellazione non si usa: si ripristina dalla scheda (riquadro Accesso).
- **Edge Function** (`supabase/functions/dextera-admin-account/handler.ts`, usa `rpc` e `corsHeaders` di `_shared/stripe.ts`; «Verify JWT» acceso):
  con il token di chi chiama `dextera_admin_account_prepara(email, ruolo)` (permesso, email pulita, account già esistente); poi con la chiave di
  servizio `POST /auth/v1/admin/users` (email confermata, password di 12 caratteri senza 0 O 1 l I, `user_metadata.dx_cambia_pw`) oppure
  `POST /auth/v1/invite?redirect_to=<app>` (`dx_invito`, `dx_cambia_pw`); infine `dextera_admin_account_creato` (registro, azione `account`).
  Errori come `{errore: hint}` (`dextera_account_*`, tradotti in `ERR` di `admin/account.js`). Niente librerie, niente segreti nuovi.
- **Invito per email**: l'SMTP di prova di Supabase manda solo agli indirizzi del team del progetto (errore `dextera_account_smtp`) e poche email
  all'ora: per gli inviti serve un SMTP personalizzato (Authentication → SMTP). Con la password temporanea non parte nessuna email.
- **SQL**: nessuna tabella nuova; `interno.dextera_admin_account_prepara` e `_creato` con la funzione ponte (solo `authenticated`): segreteria con la
  verifica in due passaggi o amministratore (`private.solo_segreteria()`); ruoli dello staff solo se `private.e_admin()` (hint
  `dextera_account_permesso`); al massimo 300 account al giorno per tutto il gestionale (`dextera_account_troppi`). Registro: tipo «Account creati».
- **App**: al primo accesso di un account con `dx_cambia_pw` (password temporanea, o link d'invito `#access_token…&type=invite`, tolto
  dall'indirizzo da `client()`) la schermata di `showRecovery()` diventa «Scegli la tua password» (`A.first`), con la spunta di termini, informativa e
  14 anni; `recoverPassword()` salva la password e nei metadati toglie `dx_cambia_pw`/`dx_invito` e scrive `privacy_v`, `terms_v`, `privacy_at`.
  «Annulla ed esci» esce: al prossimo accesso la richiesta torna. I link con `#access_token` (invito, nuova password del gestionale) restano
  nell'indirizzo finché `setSession` non ha finito (client con `detectSessionInUrl` spento intanto): alla prima apertura il service worker può
  ricaricare la pagina per i contenuti nuovi e prima della v0.128.0 il link si perdeva.
- **Per attivarla** (autore): 1) pubblicare l'app; 2) pubblicare la funzione (`supabase functions deploy dextera-admin-account`, «Verify JWT»
  acceso); 3) applicare il file SQL dallo SQL Editor. Prove (note delle sessioni): `account_rls.mjs` (PGlite, 36), `account_fn.ts` (Deno, 18),
  `account.mjs` (Chrome headless con un finto Supabase e un finto server Auth per il primo accesso nell'app, 43).

## Super amministratore (v0.129.0, file SQL `20261219090000_dextera_superadmin.sql`)
Scelta dell'autore (03/12/2026): un livello sopra l'amministratore, come nei gestionali di solito. Super amministratore per ora l'autore.
- **Amministratore**: vede tutto e fa il lavoro di ogni giorno (utenti, classi, iscrizioni, documenti, attestati, messaggi a una persona,
  segnalazioni, revisioni, struttura, domande, regole, contenuti di Studia); crea account di studenti, docenti, revisori e segreteria e dà i
  ruoli di revisore e segreteria. **Solo il super amministratore**: crea amministratori e dà, toglie o cambia il ruolo di un amministratore;
  azzera i progressi; accende e spegne i pagamenti veri di Stripe; accende la scheda Studia per tutti e gestisce i prodotti; manda il messaggio
  a tutti gli iscritti; ripristina un account in cancellazione; scollega da tutti i dispositivi (prima potevano anche la segreteria e
  l'amministratore).
- **Server** (il controllo vero): tabella `dextera_superadmin` (user_id → `dextera_admin` con cascata: chi smette di essere amministratore
  smette anche di essere super; RLS, nessun accesso diretto). `private.e_superadmin(u)` = `private.e_admin(u)` (quindi con aal2) e una riga;
  `private.solo_superadmin()` (prima `solo_admin()`, poi hint `dextera_superadmin`). Il file inserisce `perform private.solo_superadmin();`
  dopo il primo `begin` di `interno.dextera_admin_azzera`, `_scollega`, `_ripristina`, `_studia_accendi`, `_prodotto_salva`, `_prodotto_togli`
  (rieseguibile: se il controllo c'è già non tocca la funzione); in `_avviso` solo con `p_dest` nullo; in `_online_salva` `e_admin` → `e_superadmin`;
  in `_ruolo` il controllo vale se il ruolo nuovo è `admin` o la persona è già amministratore. `dextera_admin_account_prepara`/`_creato`: ruolo
  `admin` solo dal super (hint `dextera_superadmin`; la Edge Function lo passa così com'è, non serve ripubblicarla). `dextera_staff()` ha il campo `super`.
- **Si nomina solo dallo SQL Editor**: `select admin.aggiungi_superadmin('email');` (lo rende anche amministratore) e
  `select admin.togli_superadmin('email');` (resta amministratore). Consigliati due super amministratori (se uno perde l'accesso o il telefono
  della verifica in due passaggi: `admin.azzera_mfa` vale anche per lui).
- **Gestionale**: `V.super` da `dextera_staff` in `checkStaff()`; sotto l'email nel menu «⭐ Super amministratore» / «Amministratore» / «Segreteria».
  All'amministratore normale i pulsanti riservati non si vedono, con la riga «… lo può fare solo il super amministratore» (Azzera, Ripristina,
  Scollega, ruolo Amministratore, ruolo di un amministratore bloccato, accendi Studia, prodotti, messaggio a tutti, account di amministratore,
  «Pagamenti veri» disabilitato). Glossario con la tabella «Ruoli del gestionale»; guida aggiornata.
  Sotto «Esci» nel menu la versione dell'app («Dextera alpha v0.129.0», `.nver`, letta da `APP_VERSION` di `../sw.js`).
  v0.129.2: nella schermata di attivazione della verifica in due passaggi il QR lo disegna il gestionale dall'indirizzo `otpauth://` (`qrSvgOf()` in
  `admin/admin.js` con `js/qr.js`, in SVG; quello di supabase-js solo se il nostro non riesce: poteva cominciare con `<?xml` e non si vedeva),
  con la nota che si può inquadrare anche con un secondo dispositivo o salvare nel gestore di password prima di confermare. Prova: `mfaqr.mjs`
  (note delle sessioni: il QR della pagina letto con jsQR).
  v0.129.1: spazi del modulo «Nuovi account» (campo Telefono `type=tel` ora con lo stile degli altri campi, `#naform` a griglia con spazio tra le parti, più aria tra le opzioni di «Chi è»).
- Prove (note delle sessioni): `superadmin_rls.mjs` (PGlite, 51) e `superadmin.mjs` (Chrome headless con un finto Supabase, 45: amministratore e
  super). Nelle prove del gestionale il finto `dextera_staff` dell'amministratore deve avere `super: true` per vedere tutto (aggiornati
  `account.mjs`, `stripe.mjs`, `gestionale2.mjs`; gli ultimi due hanno un errore atteso sul numero di voci del menu, da «Nuovi account»).

## Galassia LUISS (v0.130.0, file SQL `20261220090000_dextera_luiss.sql`, 09/12/2026)
Dal pacchetto dell'autore «Sezione LUISS» (zip con programma, diagnostico di 50 quesiti, quattro moduli da 30 quesiti, regole del test):
percorso `luiss` («Test di ammissione LUISS», `bozza`), un solo sistema `luiss` (11° corso, colore indaco: `COLORI` in `logo.js`, `SUNS`/`PCS`
in `path.js`, controllo «≤ 11 corsi» in `testi.py`). Scelte dell'autore: tutti i 9 satelliti nella struttura, 4 giocabili (S1, S3, S5, S7) e gli
altri «in arrivo»; Test di partenza = il diagnostico; motore delle simulazioni «stile LUISS» pronto, simulazioni complete in un rilascio dopo;
Valutazioni (S3) pubblicato subito con il criterio rigoroso.
- **Struttura** (`mappa.json` v12, nodi in `content/percorsi/luiss.json`): pianeti Testo (`luiss-vf` S1, `luiss-brano`, `luiss-valutazioni` S3),
  Numeri e dati (`luiss-calcolo`, `luiss-problemi` S5, `luiss-geometria`, `luiss-grafici` S7), Logica (`luiss-condizioni`, `luiss-negazioni`; tutto
  in arrivo). Ogni satellite ha `programma`; i pianeti hanno `titolo` («Esperto di testi»…: la regola dell'articolo di `expertTitle` sbagliava).
  Un satellite senza passi dentro un pianeta pronto ha `s.in_arrivo` (`mergeQuiz` in `content.js`, anche in `struttura.js`): fuori da
  `P.satelliti()` e dai conti, elencato sotto «In arrivo» nel pianeta (`P.satellitiArrivo`, `arrSats()` in `path.js`).
- **Quesiti** (`testi/luiss-testo.json`, `luiss-numeri.json`, `luiss-partenza.json`, scritti dall'AI dal pacchetto: da verificare): 30 per
  satellite, 10 per passo (1 «Il metodo», 2 «Esercizi», 3 «Quesiti come nel test», `PASSI_LUISS`), id `luiss.<vf|val|prob|graf>.NN`; 50 del Test di
  partenza `luiss.dt.NN` (con `prova`, `n`, `area`, `errore`, fuori dai passi). `luiss()` in `testi.py` scrive `content/luiss.json` con
  `quiz(..., nopt=(3,4), extra=…)`: campi nuovi solo LUISS `f` (ordine fisso delle risposte, indici di `o`: vero/falso/non ricavabile e
  valutazioni), `tb` (tabella o grafico {titolo, colonne, righe}, disegnata dopo il primo paragrafo: `tabHtml()`/`qBody()` in `ammissione.js`,
  tabella vera con `caption` e `th scope`), `t` (trappola, nella risposta), `ty` (tipo di quesito); in più `strategie` (riquadro «Strategia» del
  satellite, `stratHtml()` in `path.js`) e `prove.partenza` {nome, ids}. Il server (domande del gestionale) accetta solo d, o, x, c, s, u: tabella,
  trappola, tipo e ordine stanno solo nei file e `struttura.js` li tiene da lì (`f` solo se il numero di opzioni non cambia). Gestionale:
  `quizOpt(c)` in `admin/struttura.js` (3 o 4 opzioni da `c.opzioni`, altrimenti 5). Revisione: tipi `luiss-*`, tabella, trappola, ordine fisso.
  Nelle lezioni: secondi per quesito `regole.json` → `luiss.secondi` (90) nel passo 3 e nell'esame del pianeta.
- **Prove intere, impaginazione** (v0.279.0, chiesta dall'autore il 22/12/2026: domande, risposte e pulsanti sempre negli stessi punti, tutto
  lo spazio sul computer): il testo del quesito è lo stimolo dei giochi (`stimolo()` di `js/stimolo.js`): su computer e tablet in orizzontale
  sulla lavagna a sinistra (`#lav`, come i giochi con i grafici), a destra la colonna `.amq` con Esci e avanzamento, tempo, ritmo, «Quesito N di 50»
  con il tipo su una riga sua (`.amk`), risposte e il pulsante in fondo (`.amnav`, `margin-top:auto`); provato: in tutti i 50 quesiti del Test di
  partenza le risposte partono alla stessa altezza e il pulsante sta nello stesso punto. Telefono: testo sopra le risposte e pulsante fermo in basso
  (sticky). Introduzione (`.ami`): regole a sinistra, riquadro con tempo e «Inizia la prova» a destra (prima il pulsante, inline, finiva fuori dalla
  colonna in basso a sinistra); riepilogo (`.amc`) e resoconto (`.amr`, 980 px) con i pulsanti larghi. `senzaLav()` toglie la lavagna e rimette
  `pg` fuori dai quesiti; `quitLesson()` toglie la lavagna. Dalla v0.280.0 anche la simulazione UCBM (`js/simulazione.js`) usa `.amq`, `.ami`,
  `.amc`, `.amr` (Precedente / Lascia in bianco / Successiva su una riga, poi «Consegna»).
- **Dove stanno le simulazioni** (v0.280.0, deciso dall'autore il 22/12/2026, `js/simulazioni.js`; registrato nel documento delle decisioni e nella
  specifica): (1) il Test di partenza si apre da solo alla fine del primo tour (`tour.js` manda `dextera-tour-fine`, `path.js` lo ascolta: solo se non
  è fatto, nessuna lezione aperta, scheda Galassia) e finché non è fatto è il primo riquadro della colonna a destra (`partenzaTop()`, `.sptop`);
  (2) sistema a sé nella mappa, «🏁 Simulazioni» (`simSys()`, disegnato da `simS()` in `mappa-disegno.js`, `data-p="arrivo" data-id="__sim"`,
  riquadro `simsHtml()`: partenza, prove complete, UCBM, avviso LUISS); (3) sezione «Simulazioni» in testa alla Palestra (`simGym()`, in
  `gymAmbito` e in `gymEmpty` per UCBM; pulsanti `data-sim="amm:<id>"` o `"sim:<materia>"`, che aprono la prova nella scheda Galassia), con
  «Complete» e la parziale del sistema aperto; (4) **simulazione parziale** dentro ogni sistema (`parzCard()`): `provaSistema(c)` in `ammissione.js`,
  id `sys:<sistema>`, 20 quesiti (`regole.parziale`, se manca 20) con almeno 3 opzioni presi a turno dai satelliti (`poolSistema`, `startParz`, evita
  quelli dell'ultima volta in `u.last`), opzioni mescolate, tempo proporzionale, solo nei sistemi in stile LUISS con almeno 5 quesiti; nella UCBM
  la parziale è per materia (`startSim(materia)`, `simInfo(only)`). `ammCard()` in `path.js` non c'è più.
- **Prove intere** (`js/ammissione.js`, `L.kind='amm'`): riquadro «Da dove parti» nel sistema (`ammCard()` in `path.js`, `data-p="amm"`) con
  l'avviso che Dextera non è prodotta né approvata da LUISS e il link alla pagina ufficiale di preparazione. Regole in `regole.json` →
  `luiss.simulazione` (50 quesiti, 75 minuti in proporzione ai quesiti, +1 / −0,25 / 0 da verificare sul bando, `solo_avanti`, `extra` [30, 50],
  `xp_giusta` 3, `ritmo` 90). Prima di iniziare: tempo standard o aggiuntivo del 30% o 50% (senza chiedere il motivo), carta e penna sì,
  calcolatrice no. Durante: un cronometro per tutta la prova (avviso a 5 minuti, invio automatico allo scadere), indicatore di ritmo discreto,
  solo in avanti («Lascia in bianco e vai avanti ›»), riepilogo e «Invia tutto e termina». Resoconto: punteggio grezzo su 50 (niente conversione in
  centesimi: non è pubblicata), per area, i due tipi più deboli e tutti i tipi, tempo per quesito, omessi, revisione con spiegazione, trappola ed
  errore tipico, «Studia …» sui satelliti delle aree sotto il 60%. Niente maestria né ripasso; XP per ogni giusta; storico sul telefono in
  `S.luiss.prove.<id>` (ultimi 20); partita in coda con modo `simulazione`. Una simulazione nuova è solo una voce in più in `prove` (file in
  `testi/`, `prova` nella voce): il motore è pronto.
- Non nominare: prezzi, calendario, nomi di corsi o metodi altrui, promesse di risultati. Il diagnostico è «una fotografia del punto di partenza,
  non un voto».
- **Secondo rilascio** (v0.131.0, 09/12/2026, chiesto dall'autore): i 5 satelliti «in arrivo» hanno i loro 30 quesiti (10 per passo, con
  `strategie`): `luiss-brano` (`luiss.br.NN`, 7 brani nuovi), `luiss-calcolo` (`luiss.calc.NN`), `luiss-geometria` (`luiss.geo.NN`, niente solidi)
  in `testi/luiss-testo.json` e `luiss-numeri.json`; `luiss-condizioni` (`luiss.cond.NN`) e `luiss-negazioni` (`luiss.neg.NN`, ordinamenti con
  soluzione unica controllata) nel file nuovo `testi/luiss-logica.json` (`testi.py` legge da solo ogni `testi/luiss-*.json`; tipo aggiunto in
  `TIPI` della revisione). Scritti dall'AI: da verificare. Nessun satellite resta «in arrivo» (il meccanismo resta per i rilasci futuri).
  Riquadro «Le materie del test» (`materieHtml()`/`testDi()` in `path.js`) anche per LUISS: icone 📖 🔢 🧩 in `MICO`, «con il Test di partenza»
  al posto di «con la simulazione del test», senza `domande_test` (la ripartizione per area non è pubblicata); la frase sull'anatomia dentro
  Biologia solo se c'è UCBM. Simulazioni intere: il pacchetto dice di usare solo le tre simulazioni ricevute, non ancora arrivate; nessuna
  simulazione estratta dalla banca come per UCBM finché l'autore non decide.
  Su computer, nelle schermate senza figura (`.pg`) riquadro «Esatto!» (`#panel .fbh`) e pulsanti Avanti/Inizia avevano un margine proprio che
  vinceva su `.pg #panel>*` e uscivano a sinistra della colonna: regola `body.pg #panel>:is(*,.fbh,button.btn)` in fondo a `style.css`.
- Provato in locale (python3 -m http.server, pannello del browser): scelta della galassia, sistema, Test di partenza con tempo aggiuntivo,
  invio, resoconto, satellite con tabella, strategia e trappola, revisione. Nel pannello il service worker non si registra (anche uno vuoto):
  la copia offline non è stata provata qui.

## Corso Standard ABA (dal 18/12/2026; piano in `docs/corso-standard-aba/piano-codice.md`, 12 fasi, una sessione per fase)
Corso a pagamento di ABA per il test LUISS (30 ore di live più materiale asincrono) nella galassia `aba-test-docente` dell'ente 001 (voce del
catalogo e nodi del percorso solo nel database). Contenuti approvati in `docs/corso-standard-aba/` (`livello1.json`, `verbale.json`,
`quantitativo.json`, `logica.json`, `dati.json`; formato in `satelliti-proposta.md` e `carosello.py`). Decisioni: calendario per edizione
(classe); passo 1 aperto 2 giorni prima della live, passi 2–3 all'ora della live; Livello 1 venduto come aggiunta della galassia, Livello 2 =
l'offerta esistente; protezione «Solo live e video» (schede e quesiti in file pubblici come la LUISS). Le decisioni di struttura le prende la
sessione «Revisione pedagogica e UX».
- **Fase 1, import dei contenuti (v0.225.0, contenuti 54, `mappa.json` v15, `app_min` 0.225.0, niente SQL)**. `atlante/build/importa_aba.py`
  legge i 5 file e scrive `testi/aba-metodo.json`, `aba-verbale.json`, `aba-quantitativo.json`, `aba-logica.json`, `aba-dati.json` (voci
  `aba.<argomento>.<nn>`, 3–5 opzioni, `ordine` = ordine fisso, `tabella`, `trappola`, `origine`; in testa `satelliti` con lezione live, minuti e
  quesiti LUISS riusati, `strategie`, `leggi` = schede di «Leggi e guarda» con `lunga`; fonte «file 02» → «AI» con la nota; tutto «da verificare»),
  aggiunge in fondo a `content/mappa.json` i 5 corsi a quiz `aba-metodo` (Livello 1), `aba-verbale`, `aba-quantitativo`, `aba-logica`, `aba-dati`
  (tutti `quiz: "aba.json"`, `opzioni` [3, 4, 5], `livello`, `lezione` su ogni satellite; il resto del file non si tocca) e scrive
  `docs/corso-standard-aba/dextera-galassie-aba-test-docente.json` (formato di `admin/scambio.js`, solo i 58 nodi del percorso; la voce del
  catalogo ripete nome, ente e solo_enti di oggi, così non cambia). **I testi ABA si correggono in `docs/corso-standard-aba/`** e poi si rilancia
  lo script (riscrive `testi/aba-*.json`): una correzione fatta solo in `testi/` (es. con `importa_revisione.py`) si perde al giro dopo.
  `aba()` in `testi.py` scrive `content/aba.json` (quesiti, passi, `leggi`, `strategie`, `prove.partenza` = i 50 `q.luiss.dt.*`); `quiz()` accetta
  più corsi con lo stesso file, `piu` (quesiti di altri file in coda ai passi) e `concetto1=False` (il concetto del passo 1 è facoltativo: la
  spiegazione sta in «Leggi e guarda»). I 240 quesiti LUISS riusati restano `q.luiss.*` (in `content/luiss.json`, invariato): passo 3 se lo erano
  nella LUISS, altrimenti passo 2. Limite dei corsi in `testi.py` portato a 16, con 5 colori nuovi in `COLORI` (`js/logo.js`), `SUNS`/`PCS` (`js/path.js`).
  App: `P.isAba(c)` e `P.stileLuiss(c)` in `js/percorso.js` (nomi dei passi, Test di partenza nel sistema, `corsoL()` in `ammissione.js` = corso
  aperto se ha le prove), `isLuissQ` vale anche per `q.aba.` (90 s nel passo 3 e nell'esame); `mergeQuiz` mette `s.leggi`; nel satellite il riquadro
  «📖 Leggi e guarda» (`leggiHtml()` in `js/path.js`, schede una sotto l'altra, `.leggi .lgs` in fondo a `css/style.css`; il carosello è la fase 5);
  Palestra senza giochi anche in `aba-test-docente` (`SENZA_GIOCHI` in `js/dex.js`). Revisione: tipi `aba-*` in `TIPI`, mostrati come LUISS
  (3–5 opzioni). Non c'è ancora: blocco del Livello 1 (fase 2), calendario e sblocco per data (fasi 3–4), «Studia …» del resoconto del Test di
  partenza verso i satelliti ABA (oggi nella galassia ABA non compare), area dei docenti revisori per i tipi `aba-*` (`private.tipo_dato`).
  Prova: `aba.mjs` nelle note della sessione (Chrome headless, 29 controlli: LUISS invariata, 5 sistemi, un satellite per sistema, quesiti riusati
  nel passo giusto, tabella, 5 e 3 opzioni, «Leggi e guarda», Test di partenza, revisione).
  **Per l'autore, dopo la pubblicazione**: gestionale → Struttura → «⬆ Importa galassie…» → il file sopra → «Sostituisci quella che c'è» (toglie i
  13 nodi della copia della LUISS e mette i 58 nuovi; la casella delle materie può restare accesa: il file non ne ha) → «Pubblica».
- **Fase 2, Livello 1 a pagamento a parte (v0.226.0, file SQL `20270209090000_dextera_corsi_prodotto.sql`, da applicare dopo la pubblicazione)**.
  Il Livello 2 resta l'offerta che apre la galassia. Voce del catalogo: `corsi_a_pagamento` (sistemi che si comprano a parte; controllo aggiunto a
  `private.nodo_valido` leggendone la definizione, `private.nodo_campi` riscritta: se si riapplica `20270204090000…` rieseguire questo); `products.corsi`
  (text[], `corso` resta; vale anche per i contenuti di 📚 Studia, `private.sbloccato`); `dextera_miei_corsi_sbloccati()` (ponte su `interno`):
  `{tutti, corsi, offerte}` (tutti = staff di Dextera o di un ente; corsi dagli accessi validi oggi; offerte aperte il cui prodotto sblocca sistemi);
  `dextera_admin_prodotti` con `corsi`, `dextera_admin_prodotto_corsi(id, corsi)` (solo super). App: `js/sblocchi.js` (copia `dextera-sblocchi`
  legata all'account; senza la funzione sul server nessun sistema chiuso, come la 0.225.0; ospite = chiuso), `P.aPagamento`/`P.corsoChiuso` in
  `js/percorso.js` (un sistema chiuso non diventa il corso aperto), in `js/path.js` 🔒 sul sistema e `lockScreen()` («Il Livello 1 si acquista a
  parte», contenuto, offerta con «🛒 Acquista» o «🎓 Chiedi l'iscrizione», «Accedi o registrati»; anche aprendo un suo satellite da fuori); dopo
  l'acquisto `main.js` rilegge gli sblocchi (`corso` nel segno di `js/acquisti.js`). Il Test di partenza resta negli altri sistemi. Gestionale:
  🏷 Prodotti → «🔓 Sblocca i sistemi» (`sbloccaHtml()` in `admin/prodotti.js`), «Sistemi a pagamento a parte» nel modulo «A chi si offre…» /
  «In Dextera…» della galassia (`pagamentoCampi()` in `admin/struttura.js`). Prove nelle note della sessione: `corsi_prodotto_rls.mjs` (PGlite, 412,
  sopra `satispay_rls.mjs`), `corsi_prodotto.mjs` (app, 22: ospite, solo L2, L2 + L1, staff, senza SQL, catalogo senza il campo),
  `gestionale_corsi_prodotto.mjs` (12); `aba.mjs` della fase 1 passa (29).
- **Fase 3, calendario: dati e gestionale (v0.227.0, file SQL `20270210090000_dextera_calendario.sql`, da applicare dopo la pubblicazione)**.
  Edizione = classe. `dextera_lezioni` (classe, numero 1–20 = campo `lezione` dei satelliti, titolo, inizio, durata in minuti, `link_live`,
  `link_registrazione` (solo https), `registrazione_il` (vuoto = dalla fine), nota, `aperto_dal`; nessun accesso diretto). Gestionale, per ora solo
  il super amministratore (permessi per ruolo e ente nella fase 9): `dextera_admin_lezioni(classe)`, `_lezione_salva(classe, numero, dati)` (chiave
  assente = resta; non tocca `aperto_dal`), `_lezione_togli`, `_lezioni_copia(da, a, giorni, link)` (stessi numeri sostituiti, link solo con
  `link`), `_lezione_apri(classe, numero, dal)` (null = segue il calendario; crea la lezione se manca); registro, azione `calendario`. App (nessuna
  vista prima della fase 4): `dextera_mio_calendario()` = `{ora, classi:[{id, nome, percorso, ente, docente, lezioni:[{numero, titolo, inizio, fine,
  durata, nota, aperto_dal, live, link_live, registrazione, link_registrazione}]}]}` delle classi non archiviate in cui si è studente o docente;
  allo studente `link_live` solo da 30 minuti prima alla fine, `link_registrazione` solo dopo la fine (e da `registrazione_il`), altrimenti null
  (`live`/`registrazione` dicono se ci sono); al docente sempre. Promemoria `private.promemoria_lezioni()` (pg_cron `dextera-promemoria-lezioni`
  ogni 10 minuti): il giorno prima dalle 9 (ora italiana) e entro 65 minuti dall'inizio, a studenti e docenti, tipo `lezione`, gruppo `studio`,
  link `{tab:'path'}`, chiave `lez:<id>:<g|h>:<inizio in secondi>` (lezione spostata = promemoria nuovo). Gestionale: `admin/calendario.js`, voce
  «📅 Calendario» nel gruppo Universo (`SUPER_TABS`): scelta della classe, filtro «Solo Livello N» (dai `livello` dei corsi della mappa), le 20
  lezioni con i titoli dei satelliti, modulo con data e ora italiane (`romaIso`/`romaParti`: regge l'ora legale), «🔓 Apri in anticipo…», «📋 Copia
  da un'altra classe…» con lo spostamento in giorni, CSV. Prove nelle note della sessione: `calendario_rls.mjs` (PGlite, 462, sopra
  `corsi_prodotto_rls.mjs`), `gestionale_calendario.mjs` (Chrome, 24); passano `corsi_prodotto.mjs` (22) e `aba.mjs` (29).
- **Fase 4, calendario nell'app e sblocco per data (v0.228.0, contenuti 55, niente SQL)**. `js/calendario.js` legge `dextera_mio_calendario()`
  (con l'account e la rete, al massimo ogni 2 minuti, all'accesso, al ritorno della rete e in primo piano) e salva in `dextera-calendario` una copia
  legata all'account **senza** `link_live` e `link_registrazione` (restano solo in memoria: offline «Serve la connessione»); `ora()` corregge l'orologio
  del telefono con `ora` del server se sbaglia di oltre 2 minuti; un orologio ogni 30 s ridisegna quando passa una soglia (apertura, inizio del link,
  fine) e rilegge il server. Regola (`apertura()` in `js/calendario.js`; `calSat`, `passoCal`, `satCal`, `pianetaCal`, `corsoCal` in `js/percorso.js`):
  un satellite con `lezione` N è chiuso solo per chi è **studente** in una classe della galassia aperta che ha la lezione N nel calendario; passo 1
  e «Leggi e guarda» `regole.json → calendario.passo1_giorni` (2) giorni prima dell'inizio, passi 2–3 all'inizio (poi vale anche l'ordine dei passi);
  `aperto_dal` apre tutto prima; lezione nel calendario senza data = chiusa. **Nessun blocco** (decisione di questa fase): senza account, senza la
  funzione sul server (come la 0.227.0), senza classi della galassia (chi ha comprato senza classe), docente di una classe della galassia, staff di
  Dextera o di un ente (`SB.tutti` di `js/sblocchi.js`, come la fase 2), **lezione non ancora inserita nel calendario della classe** (punto da far
  decidere alla revisione pedagogica: se lo staff non inserisce tutte le 20 date, gli studenti trovano aperte le lezioni mancanti); con più classi
  della stessa galassia vale l'apertura più presto. Pianeti e sistemi sono chiusi se lo sono tutti i loro satelliti (📅 sul sistema, «si apre il …»
  sul pianeta). `guide()` («Continua») salta i satelliti chiusi; `stepOpen` e il clic su «Inizia»/«Lo so già» rifiutano i passi chiusi.
  `js/path.js`: `lezioneCard()` nella galassia e nel sistema (prossima lezione con data e ora italiane e nota, «🎥 Collegati alla lezione» quando il
  server dà il link, ↻ Aggiorna se manca, «Guarda la registrazione» dell'ultima lezione finita, «Tutte le lezioni» con le registrazioni, «🗓
  Aggiungi al calendario» e «Aggiungi tutte»: file .ics fatto nell'app da `icsDi()`, orari UTC, promemoria 30 minuti prima, senza il link della
  live); dalla vigilia o durante la live il riquadro sta sopra «Continua»; il docente vede sempre il link. Satellite: riga «🎓 Lezione dal vivo N ·
  data» e «🔒 Si apre il 11/01 alle 15:30» (`calSatHtml()`), passi chiusi con la loro data, «Leggi e guarda» chiuso; lucchetto e «Si apre il …»
  sulla mappa del pianeta e nell'elenco. `calendario.link_minuti_prima` (30) deve restare uguale al server: è fra le regole fisse del gestionale
  (`FISSA` in `admin/admin.js`). Prova `calendario_app.mjs` (Chrome, 39: 3 giorni e 1 giorno prima, 20 minuti prima, durante, dopo, Apri in
  anticipo, offline con la copia, senza la funzione, staff, docente, classe di un'altra galassia, .ics, LUISS invariata) nelle note della sessione
  `local_bad18881-…`; passano `corsi_prodotto.mjs` (22) e `aba.mjs` (29).
- **Fase 5, carosello «Leggi e guarda» (v0.229.0, niente SQL)**. `js/carosello.js` (nuovo, in `APP_FILES`, senza dipendenze dall'app,
  riutilizzabile in ogni galassia): `openCarosello({titolo, schede:[{titolo,testo,lunga}], nota, registrazione:{testo,url,nota}, avvio:{ok,testo,nota},
  onAvvio, fine, close})` apre un `<dialog class="cardlg">` (tutto schermo sotto i 600 px, riquadro di 46rem sul computer) con una scheda alla volta
  (testo con `md()` di `js/studia-testo.js`), barra di avanzamento, «4 di 9», «☰ Indice» per saltare, «‹ Indietro»/«Avanti ›», tocco sulla metà
  destra o sinistra della scheda, swipe in orizzontale (≥ 50 px; la scheda ha `touch-action: pan-y`, così una scheda `lunga` scorre dentro in
  verticale), tasti ← → Inizio Fine e PagGiù/PagSu (in una scheda lunga prima scorre), Esc chiude e il fuoco torna sul pulsante. In fondo una
  scheda di chiusura in più (conta nel totale): registrazione della lezione del satellite (da `lezioniDi()`: link solo a lezione finita, altrimenti
  la data o il testo `registrazione` del contenuto) e «Inizia il passo 1: …» (chiude e apre la lezione, solo se il passo è aperto). Arrivati alla
  chiusura `fine()` segna il satellite in `S.visti {sat: {g: galassia, t: ISO}}` (solo sul telefono; al server nella fase 10). Nessun XP.
  Accessibilità: testo in rem (con `font: -apple-system-body` dove c'è, così su iPhone segue le dimensioni del testo di sistema), regione con
  `aria-roledescription` «carosello», ogni scheda `role=group` con `aria-roledescription` «scheda» e nome «4 di 9», fuoco sul titolo a ogni cambio,
  animazione d'ingresso (0,22 s) e transizione della barra tolte con «riduci movimento». `js/path.js`: `leggiHtml()` è ora un riquadro con
  «N schede · circa M min · da verificare», «✓ letto il …» e il pulsante «📖 Leggi e guarda» / «Rileggi» (`data-p="leggi"` → `apriLeggi()`); chiuso con
  la data come prima quando `P.satCal(sat)` > 0. Stile in fondo a `css/style.css` (il vecchio `.leggi .lgs` è tolto). Prova `carosello.mjs` (Chrome,
  40: 375×812 con tocchi emulati, swipe, tocco sulle metà, trascinamento corto e verticale senza cambio, tastiera, indice, chiusura con registrazione
  e «Inizia il passo 1», `S.visti`, XP invariati, Rileggi, Esc, scheda lunga al 200% che scorre, riduci movimento, satellite chiuso, senza calendario,
  1280×800) nelle note della sessione `local_cea17d6c-…`, con `aba.mjs` adattata al carosello (30); passano `calendario_app.mjs` (39) e `corsi_prodotto.mjs` (22).
- **Fase 6, editor delle schede nel gestionale (v0.230.0, file SQL `20270211090000_dextera_schede.sql`, da applicare dopo la pubblicazione)**.
  Righe della bozza della struttura sui satelliti della mappa con due campi in più: `leggi` = `{sezioni:[{titolo, testo, lunga?, misura?}],
  registrazione?}` (1–20 schede, titolo ≤ 120, testo ≤ 2000 caratteri, `misura` piccolo | medio | grande, registrazione ≤ 200; null = nessuna
  scheda) e `strategia` (testo ≤ 2000; null = nessuna). Il file SQL riscrive `private.nodo_campi` (copia di `20270209…` con i due campi) e
  aggiunge il controllo a `private.nodo_valido` leggendone la definizione (`private.schede_ok`, `private.senza_html`: rifiuta «<» seguito da
  lettera, «/», «!», «?»; «x < 5» resta ammesso); se si riapplica `20270204…` o `20270209…` va rieseguito questo. App: nessun codice nuovo
  per applicarle (`put()` di `applica()` in `js/struttura.js` mette i campi sul satellite sopra quelli di `content/aba.json`/`luiss.json`,
  perché content.js applica la struttura dopo `mergeQuiz`; offline vale la copia `dextera-struttura`); `js/carosello.js` rispetta `misura`
  (classi `m-piccolo`/`m-grande`, in fondo a `css/style.css`, medio = come prima). Gestionale: `admin/schede.js`, «📖 Leggi e guarda (N)» su
  ogni satellite della Mappa dei corsi e dell'albero delle galassie (lo staff dell'ente solo sulle materie del suo ente, `lgPuo()`): elenco
  delle schede (aggiungi, ↑ ↓, ✕), titolo, barra (grassetto, corsivo, elenchi), «Scheda lunga», «Misura del carattere», contatore delle parole
  (avviso sopra 60, «troppe» sopra 70 se non è lunga), avviso oltre 10 schede, errori (titolo o testo vuoti, HTML) che disabilitano «Salva»,
  registrazione e strategia, anteprima come nel carosello del telefono con ‹ ›, «Come nei file». Salva una riga del satellite (unita agli
  altri campi della riga; ciò che è uguale ai file esce dalla riga); salvando il modulo «Modifica» del satellite le schede restano.
  File: `importa_struttura.py` (`testi_schede()`) porta `leggi`/`strategia` in `testi/aba-*.json` (e le strategie LUISS in
  `testi/luiss-*.json`) con fonte «docente», stato «corretto» e in `verifica.prima` il testo della fonte (resta quello anche dopo più
  correzioni; tolte = sezioni vuote o strategia vuota, che `testi.py` salta); negli altri satelliti restano in `content/mappa.json`.
  **Correzioni ABA e `docs/`**: `importa_aba.py` (`tieni_corrette()`) tiene le schede e le strategie «corrette» finché la fonte in
  `docs/corso-standard-aba/` è uguale a `verifica.prima`; se la fonte cambia vince la fonte e lo script lo dice. Per far diventare fonte una
  correzione, copiarla a mano in `docs/`. `testi.py`: fino a 20 schede (avviso sopra 10), `misura` passata in `content/aba.json`.
  Prove nelle note della sessione `local_bcb80ae9-…`: `schede_rls.mjs` (PGlite su tutti i file, 32: campi ammessi, 20 sì e 21 no, HTML
  rifiutato in titolo, testo, registrazione e strategia, campi solo sui satelliti della mappa, utente normale, pubblica, file rieseguibile),
  `schede.mjs` (Chrome, 51: editor, contatore, misura, barra, aggiungi/sposta/togli, oltre 10, HTML, salva, «Modifica» del satellite, corpo,
  senza file SQL, pubblica, 375 px, «Come nei file»; app con 7 schede nel carosello, misura grande, strategia nuova, offline),
  `importa_schede.sh` (file e `importa_aba.py`); passano `carosello.mjs` (40), `aba.mjs` (30), `calendario_app.mjs` (39),
  `corsi_prodotto.mjs` (22), `gestionale_corsi_prodotto.mjs` (12).
- **Fase 7, video come scheda e domanda sul video (v0.231.0, file SQL `20270212090000_dextera_video_schede.sql`, da applicare dopo quello
  della fase 6)**. **Scelta**: il video è un contenuto di 📚 Studia (`study_items`, tipo video) con la colonna nuova `scheda`; la scheda del
  carosello (bozza della struttura, `content/aba.json`, `testi/aba-*.json`) ha solo `{tipo:'video', titolo, video: <id di study_items>,
  sottotitoli?, domanda?: {d, o (2–5, la prima è la giusta), x?}}` e **mai l'id di YouTube**. Motivo: l'id dei video a pagamento non deve
  stare nei file pubblici, e così si riusano pagamento, prodotti (`private.sbloccato`), «attivo» e il segno «visto» del docente
  (`dextera_studia_visto`) di Studia. Non bastava `dextera_studia()`: con la scheda Studia spenta non dà i contenuti di Dextera a chi non è
  staff, e i video delle schede sarebbero comparsi anche nel riquadro «Studia». Il file SQL: colonna `scheda`; `dextera_studia()` senza i
  video delle schede; `dextera_schede_video()` (anche senza account: video attivi, tutti allo staff; `video` = id di YouTube solo se
  sbloccato; staff = `private.e_staff` o staff di un ente non archiviato, come `dextera_miei_corsi_sbloccati`); `dextera_admin_scheda_video(p)`
  (solo amministratori; usa `dextera_admin_studia_salva`, quindi attivo solo dopo «visto»); `private.schede_ok` riscritta con le schede video
  (`private.domanda_video_ok`; se si riapplica `20270211…` va rieseguito questo). Funzioni in `interno` con il ponte. Un video riservato con
  `prodotto` vuoto si apre a chi ha un prodotto che sblocca il suo sistema (`products.corso`/`corsi`). App: `js/video.js` (nuovo, in
  `APP_FILES`) legge `dextera_schede_video` all'avvio, al ritorno della rete e aprendo il carosello (se più vecchia di 2 minuti, attesa al
  massimo 2 s); copia `dextera-video` legata all'account **senza** gli id di YouTube (offline «Serve la connessione»). `js/carosello.js`:
  `opt.video(scheda)` dà lo stato (`ok`, `rete`, `chiuso` = 🔒 «Video riservato», `manca` = «non ancora disponibile»); il lettore
  (`youtube-nocookie.com`, `cc_load_policy=1`, `cc_lang_pref`, `enablejsapi=1`) si carica solo al tocco su «Guarda il video», **senza autoplay**
  (si avvia con ▶ nel lettore: niente audio automatico) e cambiando scheda o chiudendo si mette in pausa e si toglie (tornando si ritocca
  «Guarda il video»); mai avanzamento automatico. Dopo un video sbloccato con la domanda, una scheda «❓ Domanda sul video» (risposte mescolate,
  A B C): `opt.risposta(scheda, giusta)` in `js/path.js` (`rispostaVideo()`) conta giuste e sbagliate (`S.ok`/`S.ko`), fa il suono e dà
  `regole.json → xp.giusta` (10) solo la prima risposta giusta per video (`S.vidq {id: data}`). **Niente maestria né ripasso**: la domanda vive
  solo nel carosello, dietro un video che offline non si guarda, e non è una struttura del passo (il Ripasso del giorno non saprebbe
  mostrarla). Guardare il video non dà XP. Gestionale (`admin/schede.js`): «＋ Video» (non per lo staff dell'ente fino alla fase 9): titolo,
  indirizzo YouTube (`ytId()`), minuti, sottotitoli (italiano, inglese), «Video riservato» con «Chi lo vede» (un prodotto o chi ha un
  prodotto che sblocca il sistema), «✔ Ho visto il video» (dopo il primo salvataggio), «Attivo» (solo con il segno «visto»), domanda facoltativa
  (testo, giusta, 2–4 sbagliate, spiegazione); anteprima con «▶ Anteprima del video» (lettore solo dopo il tocco). «Salva nella bozza» crea o
  aggiorna prima i video, poi salva la riga con i loro numeri. Python: `norm_leggi()` di `importa_struttura.py` e `aba()` di `testi.py`
  accettano le schede video (testi.py rifiuta un id di YouTube al posto del numero); `importa_aba.py` le tiene come le altre correzioni.
  `privacy.html` non cambia (il punto 6 parla già dei video di studio con il lettore caricato al tocco). Limiti: i video delle schede compaiono
  anche nell'elenco di 📚 Studia del gestionale (lì si possono cambiare o eliminare; eliminato, la scheda dice «non ancora disponibile»).
  Prove nelle note della sessione `local_5400c968-…`: `video_rls.mjs` (PGlite su tutti i file, 38), `video.mjs` (Chrome, 46: editor,
  salvataggio senza id di YouTube nella bozza e nella versione, visto, attivo, file mancante; app senza accesso con il lucchetto, con l'accesso:
  nessuna richiesta a YouTube prima del tocco, lettore con sottotitoli e senza autoplay, niente avanzamento, lettore tolto al cambio scheda e
  alla chiusura, domanda sbagliata e giusta, +10 XP una volta, offline, 375 px), `importa_video.sh`; passano `schede.mjs` (51),
  `schede_rls.mjs` (32), `importa_schede.sh`, `carosello.mjs` (40), `aba.mjs` (30), `calendario_app.mjs` (39), `corsi_prodotto.mjs` (22).
- **Fase 8, reel verticali (v0.232.0, file SQL `20270213090000_dextera_reel.sql`, da applicare dopo quello della fase 7)**. Tabelle
  `dextera_reel` (galassia, corso, nodo = satellite, lezione, `yt`, `inizio`/`fine` in secondi con `fine − inizio` fra 60 e 180, titolo,
  domanda `{d, o, x}` controllata da `private.domanda_video_ok` della fase 7, `attivo` solo con il segno «visto» del docente, `ordine`) e
  `dextera_reel_conf` (galassia → `acceso`); nessun accesso diretto. **Scelta: lo sblocco si decide sul server**, perché l'id di YouTube è la
  parte protetta («Solo live e video»): `dextera_reel(galassia)` (anche senza account) dà solo i reel aperti per chi chiama, con `chiusi` = quanti
  restano chiusi. Aperto = (a) galassia aperta a tutti (voce pubblicata del catalogo, `private.ultima_righe()`, senza `riservato` né `ente`, o fra
  le gratuite di un ente valido) oppure `private.vede_percorso` o docente di una sua classe; (b) se il sistema è nei `corsi_a_pagamento` della voce
  pubblicata, un accesso valido oggi a un prodotto con quel sistema (`products.corsi`/`corso`, fase 2); (c) con `lezione` N, chi è **studente** in
  classi non archiviate della galassia con la lezione N nel calendario lo vede **dall'inizio della lezione dal vivo** (come i passi 2–3, non i 2
  giorni prima del passo 1) o da `aperto_dal`, il più presto fra le classi; nessun blocco di data senza account, senza classi della galassia, da
  docente, per una lezione non ancora nel calendario (stesse regole di `apertura()` della fase 4). Lo staff (staff_role, amministratori, staff di un
  ente non archiviato, come `dextera_miei_corsi_sbloccati`) vede tutto, anche i non attivi e con l'interruttore spento (anteprima). Sistema e
  lezione del reel li copia il gestionale dal satellite scelto (`content/mappa.json`): se in mappa cambia `lezione`, il reel va risalvato.
  Gestionale per ora solo del super amministratore (`solo_superadmin`, voce in `SUPER_TABS`; permessi nella fase 9): `dextera_admin_reel(galassia)`
  (con l'elenco delle galassie che hanno reel), `_salva(p)` (cambiare `yt`, `inizio` o `fine` toglie «visto» e spegne), `_visto(id, visto)`,
  `_togli(id)`, `_accendi(galassia, acceso)`; registro, azione `reel`. App: `js/reel.js` (nuovo, in `APP_FILES`, riutilizzabile): `refreshReel(g)`
  (al massimo ogni 2 minuti, anche come ospite con la chiave pubblica), copia `dextera-reel` legata all'account e per galassia **senza** gli id di
  YouTube; `openReel({titolo, reels, chiusi, staff, risposta, close})`: `<dialog class="reeldlg">` a tutto schermo sul telefono, video uno sotto
  l'altro con `scroll-snap-type: y mandatory`, ▲ ▼ e frecce/PagSu/PagGiù, contatore «2 di 4»; lettore `youtube-nocookie.com` con `start`/`end`,
  sottotitoli, **senza autoplay**, caricato solo al tocco su «Guarda il video»; uscendo dallo schermo (IntersectionObserver sotto il 60%) pausa e
  rimozione; dopo un video con la domanda una scheda «❓ Domanda sul video»; in fondo «✅ Hai visto tutti i video sbloccati» (nessuna ripetizione,
  niente avanzamento automatico); con «riduci movimento» niente scorrimento animato. `js/path.js`: riquadro «🎬 Reel» al livello della galassia
  (`reelCard()`, solo se acceso o per lo staff), `apriReel()`: in cima i reel dei satelliti con strutture nel Ripasso del giorno (`P.daily().keys`
  → `P.revEntry(k).sat`, etichetta «★ Da ripassare oggi»), poi l'ordine del gestionale; `rispostaReel()` come `rispostaVideo()` (+`xp.giusta`
  alla prima giusta per reel, `S.reelq {id: data}`, giuste/sbagliate; niente maestria né ripasso; guardare non dà XP). Gestionale `admin/reel.js`
  («🎬 Reel» nel gruppo Universo): galassia, accendi/spegni, aggiungi o modifica (titolo, indirizzo YouTube anche /shorts/, il minuto `&t=` riempie
  l'inizio, inizio e fine come min:sec, satellite fra quelli dei sistemi della galassia con il numero della lezione, ordine, domanda con 1–4
  sbagliate e spiegazione), «✔ Ho visto il video», Attiva/Spegni, Togli, «▶ Anteprima del tratto» solo al tocco. `privacy.html` non cambia (il
  punto 6 copre già il lettore di YouTube caricato al tocco; la riga sui reel arriva con la fase 12). Prove nella cartella delle note
  `local_0af4d9b0-…/fase8`: `reel_rls.mjs` (PGlite su tutti i file, 36: salvataggio e controlli, visto e attivo, spenti/accesi, anonimo e utente
  senza galassia, solo L2, con L1, accesso scaduto, data della lezione, Apri in anticipo, docente, staff dell'ente, galassia aperta, permessi) e
  `reel.mjs` (Chrome, 39: gestionale e app a 375×812, scorrimento, cartello finale, ordine con il ripasso, nessuna richiesta a YouTube prima del
  tocco, riduci movimento, offline); passano `video_rls.mjs` (38), `video.mjs`, `carosello.mjs` (40), `aba.mjs` (30), `calendario_app.mjs` (39),
  `corsi_prodotto.mjs` (22).
- **Fase 9, permessi per ruolo e per ente (v0.233.0, file SQL `20270214090000_dextera_permessi_corso.sql`, da applicare dopo quello della fase 8)**.
  Permessi nuovi `calendario`, `schede`, `reel`, dati dal super amministratore in «🔐 Ruoli e permessi» → tabella «Corso: calendario, schede e
  reel» (`corsoHtml()` in `admin/permessi.js`, `dextera_admin_permessi_corso_salva(p)`): ai ruoli di sempre (amministratore, segreteria, referente,
  amministrazione, LDM, collaboratore, docente) nella colonna nuova `dextera_gestionale_conf.permessi` {ruolo: [...]}, ai ruoli nuovi in
  `dextera_ruoli.permessi` (il controllo ora ammette i tre anche per il tipo `dextera`; rinominare un ruolo li tiene). Nessuno li ha di serie,
  nemmeno il referente (`private.ente_ruolo_puo` li legge dalla configurazione per tutti). Dove valgono (`private.corso_dx`, `ente_corso`,
  `docente_corso`, `puo_classe`, `puo_galassia`, `corso_classe`, `corso_galassia`, `corso_satellite`): super sempre; persona di Dextera (admin o
  segreteria con aal2, o ruolo nuovo di Dextera col permesso) ovunque; staff di un ente non archiviato col permesso (non il docente) sulle classi
  dell'ente e sulle galassie di cui l'ente è proprietario (`private.galassia_ente`); docente di una classe (`dextera_classe_docenti`, dell'ente o
  di Dextera) se il ruolo «docente» ha il permesso: la sua classe e la galassia della sua classe. Altrimenti hint `dextera_permesso_corso` (ente
  diverso rifiutato). Le funzioni delle fasi 3 (`dextera_admin_lezion*`) e 8 (`dextera_admin_reel*`) sono riscritte leggendone la definizione
  (`dextera_admin_reel` copiata: chi non ha il permesso ovunque vede solo le sue galassie); **se si riesegue `20270127…`, `20270210…` o `20270213…`
  va rieseguito questo**. Schede: le funzioni degli amministratori (Struttura, `dextera_admin_nodo_salva`, `dextera_admin_scheda_video`) non
  cambiano; per chi ha il permesso ci sono `dextera_corso_struttura(galassia)` (voce del catalogo, nodi della galassia, righe della mappa dei suoi
  satelliti), `dextera_corso_nodo_salva`/`_togli` (solo i campi `leggi` e `strategia` dei satelliti della galassia; gli altri campi della riga
  devono restare quelli della bozza), `dextera_corso_struttura_pubblica` (versione nuova = ultima versione con schede e strategia di quei satelliti
  prese dalla bozza: gli altri cambiamenti della bozza restano agli amministratori), `dextera_corso_video`, `_scheda_video`, `_video_visto`
  (video delle schede; prodotti di Dextera o dell'ente della galassia). Satelliti della galassia = nodi di tipo satellite della galassia (bozza e
  ultima versione): per le galassie che stanno solo nei file (luiss, ucbm…) solo chi ha il permesso ovunque. `dextera_corso_permessi()`: per il
  gestionale `{super, calendario:{ha, tutte, classi}, schede:{ha, tutte, galassie}, reel:{ha, tutte, galassie}}`.
  Gestionale: 📅 Calendario e 🎬 Reel non sono più in `SUPER_TABS`; con 📖 Schede (voce nuova `sch` nel gruppo Contenuti, `admin/corso-schede.js`)
  compaiono a chi ha il permesso (`CORSO_TABS`, `haCorso()` in `admin/admin.js`, `V.cp`); docenti e staff dell'ente li hanno nel gruppo «Corso» del
  menu ridotto. Calendario: classi da `V.cp.calendario.classi` se il permesso non vale ovunque; Reel: solo le galassie del permesso (una sola =
  già scelta). 📖 Schede: galassia, satelliti per sistema, editor di sempre (`admin/schede.js`) con la Struttura in modalità «corso» (`V.sxCorso`,
  `V.sx.corso`: `rpcN` e `vrpc` mandano alle funzioni `dextera_corso_*`), «⬆ Pubblica le schede di questa galassia». Senza il file SQL tutto
  come la v0.232.0 (solo il super vede calendario e reel). App dello studente: niente. Prove nella cartella delle note
  `local_904edf72-…/fase9`: `permessi_corso_rls.mjs` (PGlite su tutti i file, 60: senza permessi, solo il super dà i permessi, amministratore,
  segreteria, docente sulla sua classe e non su un'altra, ruolo nuovo dell'ente sul suo ente e non su un altro, copia fra enti rifiutata,
  referente sui reel della sua galassia e non di Dextera né di un altro ente, ruolo nuovo di Dextera, schede limitate a leggi e strategia,
  pubblica solo quelle, video delle schede, registro) e `permessi_menu.mjs` (Chrome, 26: menu per ruolo, tabella «Corso», calendario del
  docente a 375 px, reel e schede del referente, senza il file); passano `reel_rls`, `video_rls`, `schede_rls`, `calendario_rls`, `permessi_rls`,
  `ruoli_rls`, `ruoli_personali_rls`, `gestionale_ruoli_rls` (i file vecchi riapplicati alla fine rimettono le loro versioni: ok come prima).

- **Fase 10, «visto» sul server e frequenza all'80% (v0.234.0, contenuti 56, `regole.json` v11, file SQL `20270215090000_dextera_visti.sql`, da
  applicare dopo quello della fase 9)**. Tabella `dextera_visti` (persona, galassia, satellite, quando; chiave tutti e tre): si leggono, si
  aggiungono e si cancellano solo le proprie righe (niente update: vale il primo «visto»), data nel futuro → adesso, al massimo 3000 righe a
  testa (hint `dextera_troppi`), si cancella con l'account. App: `S.visti {sat: {g, t, s}}` (`s` = già sul server); `syncVisti()` in
  `js/account.js` (dopo `syncRisposte`): alla sincronizzazione completa copia le righe del server che mancano (con `s:1`), poi invia quelle
  senza `s` con `upsert … ignoreDuplicates`; senza il file SQL restano sul telefono, senza avvisi (come la 0.233.0). «Scarica i miei dati» ha
  `account.leggi_e_guarda_visti`. **Frequenza** (`js/frequenza.js`, senza dipendenze, usata da app e gestionale): «Leggi e guarda» visti (in
  qualunque galassia: il contenuto è lo stesso) sui satelliti con le schede **già aperti** per la persona con la regola della fase 4 (si apre
  `calendario.passo1_giorni` prima della lezione dal vivo; senza classe della galassia, da docente, con la lezione non nel calendario: aperto;
  «Apri in anticipo» apre prima); un sistema a pagamento non sbloccato (fase 2) non conta. Soglia `regole.json → frequenza.soglia` (0,8,
  modificabile dal gestionale). Profilo (`freqHtml()` in `js/progress.js`, riquadro `.pfq`): solo nelle galassie con «Leggi e guarda»
  (satelliti di `P.tuttiSat()` con schede e sistema non chiuso, apertura da `P.satCal`): percentuale, barra con la tacca della soglia, «letti N
  su M già aperti (T in tutto)», quanti ne mancano, quando si apre il prossimo; senza account l'invito ad accedere. Gestionale (🏅 Attestati,
  `freqDi()` in `admin/documenti.js`): `dextera_admin_attestati` (riscritta: copia di `20261216090000_dextera_documenti.sql`, **se si riapplica
  quel file va rieseguito questo**) dà per ogni proposta `visti`, `lezioni` (classi non archiviate della galassia in cui è studente: numero,
  inizio, aperto_dal), `docente`, `sbloccati` (accessi validi oggi) e per ogni galassia `satelliti` (pubblicati, `private.satelliti_pubblicati`:
  ultima versione, niente bozza) e `a_pagamento` (dalla voce pubblicata del catalogo); il gestionale prende «lezione», sistema e schede da
  `content/mappa.json` e dai file dei quesiti (le schede cambiate in Struttura non contano qui) e le regole da `content/regole.json` più quelle
  pubblicate. Colonna «Frequenza» (✅ con la soglia, «24/28 «Leggi e guarda» (di 31)»), chi ha la soglia in cima con «Emetti…» evidenziato,
  pulsante «Solo chi ha almeno l'80% di frequenza»; senza il file SQL «Manca il file SQL della frequenza». L'azzeramento dei progressi dal
  gestionale non tocca `dextera_visti`. Prove nella cartella delle note `local_55ca5a40-…/fase10`: `visti_rls.mjs` (PGlite su tutti i file, 31:
  RLS, doppioni, futuro, tetto, cancellazione con l'account, proposte con visti, lezioni, docente, sblocchi, satelliti pubblicati, segreteria,
  frequenza con L1 escluso e lezioni future) e `visti_app.mjs` (Chrome, 27: copia dal server, carosello fino in fondo e invio, niente reinvii,
  Profilo prima e oltre l'80%, LUISS senza riquadro, senza file SQL, senza account, «Scarica i miei dati», gestionale con colonna, ordine,
  filtro, modulo e senza file); passano `permessi_corso_rls.mjs` (60), `carosello.mjs` e `calendario_app.mjs`.
- **Fase 11, prove della galassia (v0.236.0, contenuti 57, `app_min` 0.236.0, niente SQL)**. La revisione pedagogica non ha scritto prove a
  parte; l'autore (18/12/2026, «la revisione va bene, procedi») ha lasciato comporle con i quesiti già approvati. `docs/corso-standard-aba/build_prove.py`
  scrive `prove.json` (fonte delle prove, si rilegge e si corregge lì): tre prove da 50 quesiti (75 minuti), quesiti dei passi 2–3 (prima il 3),
  nessun quesito in due prove, mai quesiti sulla probabilità, niente quesiti di «Regole, tempi e punteggio», aree in alternanza come nel Test di
  partenza, scelta fissa (seme). **Simulazione 1** (`sim1`, dopo la lezione 16): verbale 25 (lezioni 12–13) e quantitativo 25 (14–16);
  **Simulazione 2** (`sim2`, dopo la 19): verbale 13, quantitativo 13, logica 12, dati 12; **Prova finale** (`finale`, dopo la 20): verbale 15 (con
  valutazioni e distrattori), quantitativo 12, logica 12, dati 11. Rilanciare lo script rifà le prove (le cambia): solo per rifarle. Ogni quesito
  ha `sat` (satellite della galassia: i quesiti LUISS riusati non hanno il satellite della LUISS) e `area` (nome del sistema). `importa_aba.py` copia
  il file in `testi/prove-aba.json`; `aba()` in `testi.py` controlla (quesiti nei passi 2–3 della galassia, mai in due prove) e scrive in
  `content/aba.json → prove` `{nome, lezione, ids, sat, ar}` accanto al Test di partenza. App: `aperturaProva(pid, n)` in `js/calendario.js` (fine
  della lezione dal vivo N, o «Apri in anticipo» se prima; stesse regole senza blocco di `apertura()`: senza account, senza calendario, staff,
  docente, nessuna classe della galassia, lezione non nel calendario) e `P.provaCal(p)` in `js/percorso.js`; `prove()` di `js/ammissione.js` dà
  `lezione`, `apre`, `sat`, `ar`, `opz`; `startAmm` rifiuta una prova chiusa; area del resoconto da `ar`, «Studia …» anche sui satelliti di un altro
  sistema (`P.satById`); introduzione con il nome della galassia e il numero di opzioni contato dai quesiti. `ammCard()` in `js/path.js`: «🔒 Si apre
  alla fine della lezione dal vivo 16, il 03/02 alle 17:30» con il pulsante spento, poi «Sugli argomenti fino alla lezione 16»; «Le simulazioni
  complete arriveranno qui» solo se c'è il solo Test di partenza (galassia LUISS invariata). Prova `fase11/prove.mjs` nella cartella delle note
  `local_342517b4-…` (Chrome, 26).
- **Fase 12, chiusura (v0.235.0, niente SQL).** `privacy.html` versione del 18/12/2026 (`PRIVACY_V='2026-12-18'` in `js/account.js`): righe nuove
  nel punto 3 su lezioni dal vivo (calendario, link della live da 30 minuti prima, registrazione dopo la fine, promemoria, copia sul telefono senza
  link, .ics fatto sul dispositivo, videoconferenza del servizio scelto dalla scuola), «Leggi e guarda» letti e frequenza per l'attestato (chi la
  vede: tu e segreteria/amministratori in 🏅 Attestati), video delle schede e reel (Dextera non registra quali video guardi; risposte alle domande nei
  progressi); YouTube nei punti 5 e 6 anche per schede e reel; nella memoria del dispositivo le copie di calendario e video senza link né id; nel
  punto 8 «Scarica i miei dati» ed «Elimina l'account» indicati in Impostazioni → Privacy e dati (non più nel Profilo). «Scarica i miei dati»
  (`myData()` in `js/account.js`) ha in più `account.calendario_delle_lezioni` (da `dextera_mio_calendario`, senza `link_live` e
  `link_registrazione`); `leggi_e_guarda_visti` c'era dalla fase 10, visti e risposte ai video sono nei progressi del dispositivo. Prova completa
  da studente `fase12/studente.mjs` nella cartella delle note `local_342517b4-…` (Chrome con un finto Supabase, 33: solo L2 con il lucchetto e
  «Acquista», L2 + L1, calendario 3 giorni prima, il giorno prima, durante e dopo la live, carosello con video e domanda +10 XP, visto inviato,
  reel con il tratto scelto, nessuna richiesta a YouTube prima del tocco, memoria senza id né link, Profilo con la frequenza, «Scarica i miei
  dati», schermata «Informativa e termini sono cambiati» per chi aveva la versione del 17/12, testo di `privacy.html`). Rilanciate tutte le prove
  delle fasi 2–10 (Chrome e PGlite) con `dx_privacy_v` aggiornato (vedi «Dove eravamo rimasti» per le prove sull'app vera).
  **Nelle prove Chrome con l'account, da qui i metadati finti vogliono `dx_privacy_v:'2026-12-18'` (dalla v0.237.0 `'2026-12-18.2'`)** (le prove vecchie con `2026-12-17.2` mostrano
  la schermata dell'informativa).
- **Livello 1, fase 2 dei contenuti (19/12/2026, contenuti 61, niente app né SQL)**. Approvata con il «Livello 1 senza docente». Nel passo 1 di ogni
  satellite ci sono 4–5 quesiti nuovi (42 in tutto, `aba.<arg>.<nn>` che proseguono la numerazione): un esempio svolto nel concetto, esercizi in cui
  l'aiuto cala e, nei satelliti 5, 6, 8 e 9, un esempio modello con la lista di controllo. Campi della voce: `forma` e `ricordare` («dati da ricordare»,
  portati in `testi/aba-metodo.json` da `importa_aba.py`). Dal 20/12/2026 (contenuti 62) i 29 quesiti con `ricordare` hanno anche `dato`, il tipo
  (`DATO` in `build_livello1.py`: 15 nomi, 8 date, 5 elenchi, 1 sigla), che arriva in `content/aba.json` come `dr` e mostra «🧩 Dato da ricordare» nell'app. Al massimo 8 quesiti nel passo 1 (lo controlla `build_livello1.py`).
  Elenco per il docente: `satelliti-proposta.md`, punti 36–46. Da verificare.

## Registro delle risposte e gamification degli enti (dal 18/12/2026; piano `docs/corso-standard-aba/piano-gamification-tracciamento.md`)
Richiesta dell'autore: ogni contenuto, scelta, risposta e testo dello studente salvato e tracciato (base per la futura didattica adattiva
con l'AI); per ogni prova non solo se è superata ma anche con quali risposte. Scelte: anonimizzazione dopo 1 anno di inattività (restano come
base per lo studio del metodo); le risposte una per una le vedono lo studente, lo staff dell'ente (solo i suoi studenti) e gli amministratori;
i badge li propone l'AI. Fasi G1–G5 nel piano.
- **G1, registro (v0.237.0, file SQL `20270216090000_dextera_eventi.sql`)**. Tabella `dextera_eventi` (formato vicino a xAPI: id fatto dal
  telefono, `quando`, `sessione` (nuova dopo 30 minuti senza eventi), `verbo` (risposto, visto, iniziato, finito, saltato, aperto, scritto),
  `attivita` (lezione, ripasso, esame, quiz, prova, palestra, sfida, caso, scheda, video, reel, live, registrazione, 3d…), `oggetto` (quesito,
  struttura, `prova.<id>`, `video:<n>`, `reel:<n>`, `lezione:<n>`, `<satellite>#<scheda>`), `ente`, `galassia`, `corso`, `satellite`, `passo`,
  `risultato` jsonb (risposta, testo dell'opzione o testo scritto, opzioni nell'ordine mostrato, giusta, scaduto, ms, maestria prima e dopo,
  indizi, area, punti…), `contesto` jsonb (kind, tentativo, cuori, prova, tempo aggiuntivo…), `app`). Solo aggiunte: la persona inserisce e
  legge le sue righe; 5000 al giorno; più vecchio di 30 giorni rifiutato, nel futuro → adesso; si cancella con l'account (fino alla G2).
  App: `js/eventi.js` (`traccia()`, coda `dextera-eventi` fino a 2000, `inviaEventi()` chiamata da `sync()` in `js/account.js`, a blocchi di
  200 con upsert che ignora i doppioni; senza il file la coda resta e si riprova dopo 10 minuti; contesto da `setEventiCtx` in `js/main.js`: il
  corso è quello del satellite dell'evento). Dove si traccia: `answer()`/`trRisposta()`, `casoHyp`, `casoAns`, inizio (`renderLesson`) e fine
  (`trFine()` in `finish`, `casoEnd`, `examNext`) in `js/lezione.js`; ogni quesito delle prove intere (anche in bianco, `saltato`), inizio e
  risultato in `js/ammissione.js`; schede viste con il tempo (oltre 1 s), video aperti, risposte alle domande sul video, carosello finito o
  lasciato in `js/carosello.js`; reel aperti e risposte in `js/reel.js`; «Collegati» e registrazioni (`data-tr` su `extA()`) in `js/path.js`;
  Palestra libera (`settle()` in `js/game.js`) e risposte del 3D (`js/ui.js`). «Scarica i miei dati»: `account.risposte_e_azioni` (a pagine da
  1000) e `dispositivo.eventi_da_inviare`. `privacy.html` 18/12/2026 seconda revisione: riga del registro, base giuridica (contratto più
  legittimo interesse per statistiche e miglioramento), anonimizzazione nel punto 7, «Dextera non registra quali video guardi» tolto.
  **Nelle prove Chrome i metadati finti vogliono `dx_privacy_v:'2026-12-18.2'`.** Prove nella cartella delle note `local_342517b4-…/g1`:
  `eventi_rls.mjs` (PGlite, 16) e `eventi_app.mjs` (Chrome, 25).
- **G2, anonimizzazione e lettura (v0.238.0, file SQL `20270217090000_dextera_eventi_anon.sql`, dopo quello della G1)**. Tabella
  `dextera_eventi_anon` (nessun accesso diretto): `anon_id` a caso per persona, sessioni con id nuovi, solo il giorno (ora italiana), testi
  scritti tolti (`private.risultato_anonimo`: verbo `scritto` o tipo nome/aperta/testo → `testo_tolto`). `private.anonimizza_eventi(u)` sposta
  e cancella gli originali; `private.anonimizza_inattivi()` (pg_cron `dextera-eventi-anonimi` alle 03:05 UTC) per chi non ha eventi né accessi
  da 1 anno; trigger `dextera_eventi_anonimi` prima della cancellazione di `auth.users` (anche dopo i 30 giorni della cancellazione
  dell'account restano solo anonimi). `dextera_eventi_persona(p_user, p)` (ponte su `interno`): amministratori e segreteria tutto; con
  `p.ente` lo staff dell'ente con `leggi_studenti` solo gli eventi di quell'ente e solo dei suoi membri; filtri galassia, satellite, attivita,
  prova, da, a, `dopo` (pagine), `limite` ≤ 1000; ogni lettura va nel registro (azione `eventi_letti`). `dextera_eventi_statistiche(p_ente,
  p_galassia, p_giorni)`: per quesito (personali più anonimi) risposte, persone, giuste, bianche, tempo mediano, scelte per opzione, solo con
  almeno 5 persone (null ente = amministratori e segreteria; ente = chi lo vede). Gestionale: `admin/eventi.js`, riquadro «🧾 Risposte e
  attività» nella scheda della persona (Utenti) e dello studente dell'ente (`admin/studenti.js`), caricato solo con «Mostra le risposte»,
  300 per volta, CSV; «Risposte per domanda» nel cruscotto dell'ente (`admin/ente-cruscotto.js`). Prove in `local_342517b4-…/g2`:
  `eventi_anon_rls.mjs` (PGlite, 20) e `eventi_admin.mjs` (Chrome, 11).
- **G3, tipi di traguardo nuovi e badge di base dell'ente (v0.239.0, file SQL `20270218090000_dextera_badge_tipi.sql`)**. Tipi nuovi in
  `private.badge_tipi()` (e controllo della colonna `dextera_ente_badge.tipo` con il trattino basso), in `TIPI` di `js/badges.js` e
  `TIPI_NOMI` di `js/badge-dati.js`: `minuti` (studio in tutto), `minuti_fila` (studio senza pause oltre 5 minuti, la volta più lunga),
  `accessi` (giorni diversi di studio), `letti` («Leggi e guarda» letti, da `S.visti`), `video` (video e reel con la domanda risposta),
  `live` (lezioni dal vivo con «Collegati» aperto), `prove_intere` (Test di partenza, simulazioni, prova finale; `prove` resta «Lo so già»).
  Li conta `js/attivita.js` (in `APP_FILES`) da ogni evento del registro (`setEventiHook` di `js/eventi.js`, agganciato in `js/main.js`) in
  `S.att` {ms, fila, filaMax, last, gg, ultimo, vid, live, intere}, solo sul telefono (un dispositivo nuovo riparte da zero; i badge presi
  restano). Gestionale: «🏅 Aggiungi i badge di base (N)» nei badge dell'ente (`BASE_ENTE` in `admin/studenti.js`: i 14 badge del piano,
  attivi, validi in tutte le galassie dell'ente, con i titoli Costante, Di casa, Mente in flusso, Studioso, Preciso; salta quelli che ci sono
  già per id o nome; usa `dextera_ente_badge_salva`). `sistema`, `frequenza` e `punti_prova` (con un parametro) arrivano con la G4.
  Prove in `local_342517b4-…/g3`: `badge_tipi_rls.mjs` (PGlite, 13) e `badge_app.mjs` (Chrome, 9).
- **G4, badge e titoli del corso nel file d'importazione (v0.240.0, file SQL `20270219090000_dextera_badge_parametro.sql`, dopo quello della
  G3: se si riesegue la G3 dopo, va rieseguito questo, che ha l'elenco dei tipi più lungo)**. Colonna `dextera_ente_badge.parametro`
  (`^[a-z0-9.-]{1,60}$`) e tipi con parametro: `prova_finita` (id della prova, soglia = volte), `punti_prova` (id della prova, soglia = punti,
  il migliore), `sistema` (id del sistema: tutti i suoi satelliti accesi), `livello_accesi` (numero del livello: tutti i satelliti dei sistemi
  con quel `livello`), più `frequenza` (soglia = percentuale, nella galassia del badge, come il Profilo). `dextera_ente_badge_salva` lo salva
  (obbligatorio per i primi quattro, hint `dextera_badge_parametro`), `private.ente_badge_json` e `dextera_miei_badge_ente` lo danno (patch
  leggendo la definizione: se si riesegue `20270121090000…` o `20270123090000…`, rieseguire questo). App: `S.att.pf` {prova: {n, best}} in
  `js/attivita.js` (dagli eventi «finito» delle prove); in `js/badges.js` i tipi hanno `par` e `enteConto()` passa `b.par` (sistema, livello e
  frequenza solo nella galassia del badge). Nei badge di Dextera (Regole e badge) i tipi con parametro non si offrono (`TIPI_PARAM` in
  `js/badge-dati.js`). Gestionale: campo «Quale» nel modulo del badge dell'ente. File `dextera-galassie` (`admin/scambio.js`): per le galassie
  di un ente `badge` (solo nella galassia) e `badge_ente` (tutte le galassie dell'ente) {id, icona, nome, desc, tipo, soglia, parametro, titolo,
  attivo, ordine}; esportando si scrivono, importando si creano o aggiornano **subito** (non nella bozza) con id `en-<ente>-<id>` (galassia
  nuova: `en-<ente>-<id nuovo>-<id>`), solo le differenze (`pianoBadge()`). I 12 badge del corso e i 14 di base stanno in `BADGE_CORSO` e
  `BADGE_BASE` di `atlante/build/importa_aba.py`, che li scrive in `docs/corso-standard-aba/dextera-galassie-aba-test-docente.json` (i 14 di base
  uguali a `BASE_ENTE` di `admin/studenti.js`). Prove in `local_342517b4-…/g4`: `badge_par_rls.mjs` (PGlite, 10) e `badge_corso.mjs` (Chrome, 12).
- **G5, domande Likert e aperte (v0.241.0, file SQL `20270220090000_dextera_domande_likert.sql`, dopo quelli delle fasi 7 e 8 del Corso Standard
  ABA; se si riesegue `20270212090000…`, rieseguire questo)**. Formato della domanda (dopo un video delle schede, nei reel, o in una scheda a sé
  `{tipo:'domanda', titolo, domanda}` di «Leggi e guarda»): scelta multipla `{d, o, x}` come prima, Likert `{k:'likert', d, min?, max?}` (1–5,
  etichette ≤ 40 caratteri), aperta `{k:'aperta', d}` (risposta ≤ 300 caratteri). Server: `private.domanda_video_ok` (anche il controllo della
  colonna `dextera_reel.domanda`) e `private.schede_ok` (copia con la scheda «domanda») riscritte. App: `js/sondaggio.js` (in `APP_FILES`:
  `tipoD`, `sondHtml`, `risultatoS`) usato da `js/carosello.js` (domande dopo i video e schede «domanda»; frecce e swipe non cambiano scheda
  mentre si scrive) e `js/reel.js`; Likert = verbo `risposto` con `risultato.likert`, aperta = verbo `scritto` con `risultato.testo`
  (attività `video`, `reel` o `scheda`, oggetto `<satellite>#<n>` per le schede a sé); **niente XP** per Likert, aperte e scelte delle schede a
  sé (gli XP restano solo alla scelta multipla dopo un video o un reel). Dopo 1 anno di inattività i testi delle aperte si tolgono (G2). Gestionale:
  «Tipo di domanda» e «＋ Domanda» nell'editor delle schede (`admin/schede.js`: `domForm`, `normD`, `errD`), «Tipo di domanda» nei reel
  (`admin/reel.js`). Python: `domanda_ok`/`domanda_pulita` in `testi.py` e `importa_struttura.py`. Prove in `local_342517b4-…/g5`:
  `likert_rls.mjs` (PGlite, 16), `likert_app.mjs` (Chrome, 15), `schede_g5.mjs` (la prova dell'editor della fase 6 con 5 controlli in più, 56).

## Editor delle galassie (dal 18/12/2026; piano a fasi E1–E6 approvato dall'autore il 18/12/2026)
Richiesta dell'autore: «voglio poter modificare ogni cosa della galassia e dei suoi contenuti», con un editor visuale a blocchi (modello
Gutenberg o H5P) al posto dell'albero di riquadri della Struttura, che resta. Fasi: **E1** vista (v0.242.0); **E2** scheda di modifica e
pulsanti «+» (prima, dopo, dentro, sopra); **E2b** elementi usati in più galassie (SQL, campo `origine`); **E3** blocchi di contenuto (testo,
video, domande a scelta, Likert e aperte, strategia, quesito, caso clinico, reel, Studia); **E4** permesso «Editor delle galassie» (SQL);
**E5** impostazioni dell'editor solo del super amministratore (tipi di blocco accesi per ruolo, modelli pronti, testi d'aiuto; SQL);
**E6** guida, accessibilità e chiusura. Decisioni dell'autore: (1) salvando un elemento usato anche in altre galassie l'editor mostra dove
si trova e chiede «Crea una copia per questa galassia» (copia solo per la galassia aperta, l'originale resta) oppure «Modifica anche nelle
altre galassie», con le caselle delle galassie: le spuntate ricevono la modifica, le non spuntate tengono la versione di prima (una sola: una
copia sua; più di una: una copia in comune fra loro); (2) il docente cambia solo i contenuti (blocchi) dei satelliti delle galassie delle sue
classi, non la struttura; (3) usano l'editor super, amministratore, referente, LDM e docente; lo staff dell'ente solo sulle galassie del suo
ente; (4) «cambiare l'editor stesso» = E5 (funzioni nuove vere restano codice, cioè un rilascio).
- **E1 (v0.242.0, niente SQL)**. `js/mappa-disegno.js` (nuovo, in `APP_FILES`): il disegno della mappa (universeSvg, systemSvg, planetSvg,
  galaxy, pianeti, lune, soli, colori `SUNS`/`PCS`, `sym`, `symIcon`) tolto da `js/path.js`, che lo importa e riesporta `sym`. Non legge lo
  stato del giocatore: lo prende dalla «fonte» `usaFonte(D)` (stesse funzioni di `js/percorso.js` più `apreTxt`, `mieiCorsi`, `arr`,
  `mappaCorsi`; `D.senzaAccesi` toglie «accesi» e «passi fatti» dalle scritte). L'app usa `{__proto__:P, …}`. Stile della mappa in
  `css/mappa.css` (nuovo, in `APP_FILES`, caricato prima di `css/style.css` da `index.html` e dal gestionale): le regole dell'impaginazione
  (`.pmain .map`…) restano in `style.css`. **Quando si cambia il disegno della mappa si cambia `js/mappa-disegno.js`.** Gestionale:
  `admin/editor.js`, voce «🪄 Editor delle galassie» (gruppo Contenuti, tab `ed`, azioni `gx…`; per ora super e amministratori, non la
  segreteria): galassia scelta, mappa galassia → sistema → pianeta → satellite con la bozza già applicata (`vistaEd()`: file della mappa,
  passi, strategie e schede dei corsi a quiz dai loro file come `mergeQuiz`, poi le righe della bozza) e tutto aperto, briciole, zoom e pizzico
  (`mapnav.js`), vista «Elenco» ad albero fino ai passi, pannello con i dati in sola lettura (nome a tema e semplice, id, programma, ordine,
  lezione, passi, schede, «Usato anche in» = altre galassie con lo stesso nodo). Stati nella mappa dell'editor: satellite dorato = come nei
  file, anello = cambiato nella bozza, raggi = nuovo nella bozza. mapnav scarta i clic nei primi 350 ms dopo il disegno: nelle prove aspettare.
  Prove nella cartella delle note `local_0ab77b4c-…/e1`: `identita.mjs` (Chrome, 36: SVG e stile della mappa dell'app identici prima e dopo,
  base, MCB, LUISS, satellite, 1280 e 390 px; la copia di prima con `git archive HEAD`) e `editor.mjs` (Chrome, 22); impianto comune in
  `../cdp.mjs`. Passano anche `aba.mjs` (1 errore come prima), `carosello.mjs`, `calendario_app.mjs`, `schede.mjs`.
- **E2 (v0.243.0, niente SQL)**. Nel pannello: «✏️ Modifica» (nodo della mappa) e «🌀 Nella galassia» (ordine, passi inclusi, caso) aprono
  i moduli della Struttura (`formHtml`, `openEdit`, `openNew` esportati da `admin/struttura.js`: stessa bozza, stessi controlli, «Come nei file»,
  «Togli dalla mappa»); sopra il modulo l'avviso «Questo elemento è anche in: …» (la scelta copia/modifica arriva con E2b). Pulsanti
  «＋ … prima» / «＋ … dopo» (stesso livello), «＋ … dentro» (livello sotto; niente passi nuovi nei corsi a quiz, che li prendono dai file dei
  quesiti), «＋ Pianeta sopra» sul satellite (pianeta nuovo nello stesso sistema, il satellite passa dentro: riga della mappa con `genitore` e
  nodo della galassia); sulla galassia «＋ Sistema nuovo». L'elemento nuovo entra da solo nella galassia aperta al posto scelto: `E.dopo`
  (chiamato da `strutturaSubmit` dopo il salvataggio) rinumera i fratelli nella galassia (`ordine` 1, 2, 3…, righe solo dove cambia; uguale ai
  file = niente nella bozza). «↑ Prima» / «↓ Dopo» cambiano l'ordine nella galassia; «Togli dalla galassia…» = riga `tolto` (o via la riga se
  il nodo c'è solo nella bozza), resta nella mappa. In testa «Pubblica…» (lo stesso della Struttura) con il numero delle modifiche della bozza.
  Per spostare un pianeta in un altro sistema resta «✏️ Modifica» → Corso. Prova `e2/modifica.mjs` (Chrome, 23).
- **E2b (v0.244.0, file SQL `20270221090000_dextera_editor_copie.sql`, da applicare dopo la pubblicazione)**. Salvando con «✏️ Modifica» un
  elemento della mappa usato anche in altre galassie (`galCon()` in `admin/editor.js`; un nodo della galassia con lo stesso id, ospiti compresi),
  la finestra `.edlg` chiede «Crea una copia per questa galassia» (la galassia aperta riceve la copia con la modifica, il resto non cambia),
  «Modifica anche nelle altre galassie…» (caselle: le spuntate ricevono la modifica, le non spuntate tengono la versione di prima, una copia in
  comune fra loro) o «Annulla» (il modulo resta). Gancio `E.prima(row)` in `strutturaSubmit` di `admin/struttura.js` (true = salva come sempre,
  false = ha salvato l'editor, null = annullato). Quale gruppo tiene l'id originale: quello con più studenti
  (`dextera_admin_galassie_studenti(galassie)`: «Cosa studi?» o XP nella galassia; senza il file SQL pari = lo tiene chi riceve la modifica).
  Copia (`copia()`): l'elemento e tutto ciò che contiene dalla bozza senza i file dei quesiti (`vistaSx`), nodi nuovi della mappa con id
  `<id>-<galassia>` (più galassie: `<id>-gruppo`; passi `<satellite nuovo>.<n>`) e `origine` = id di partenza (sempre il primo originale);
  nelle galassie del gruppo i nodi rifatti con gli id nuovi (genitore, passi, ospite_di) e i vecchi tolti. Il pannello segue la copia.
  Il file SQL ammette nella mappa `origine` (corso, pianeta, satellite, passo; id valido diverso dal nodo, hint `dextera_origine`) e i campi dei
  file che una copia deve tenere: `lezione` e `ossa` del satellite, `livello`, `icona`, `ambiti`, `bozza` del sistema (prima non si potevano
  salvare nella bozza); riscrive `private.nodo_campi` (se si riapplica `20270204…`, `20270209…` o `20270211…`, rieseguire questo). App:
  `copiaOrigine(mappa)` in `js/struttura.js` (dentro `applica()` e dopo `applyStruttura` in `js/content.js`) dà a un satellite copiato senza
  passi quelli dell'originale con id nuovi e `origine` (corsi a quiz: i passi vengono dai file dei quesiti per id del satellite), più schede e
  strategia; `origini(mappa)` → `app.ORIG`; `node()` e `ppNode()` di `js/percorso.js` usano i progressi dell'originale (passi fatti,
  satelliti accesi, esami). La maestria è per struttura: non cambia. Restano fuori (E3): le schede salvate da «📖 Leggi e guarda» e le domande
  e i casi, che non chiedono ancora; «Togli dalla mappa» toglie da tutte le galassie come prima. Prove: `e2b/copie.mjs` (Chrome, 23) e
  `e2b/copie_rls.mjs` (PGlite, 17; si lancia da una cartella con `node_modules/@electric-sql/pglite`).
- **E3 (v0.245.0, niente SQL)**. Nel pannello del satellite «Contenuti del satellite» (`blocchiSat()` in `admin/editor.js`): le schede di
  «Leggi e guarda» come blocchi nell'ordine dello studente (📄 testo, 🎬 video, ❓ domanda a scelta, 📊 scala da 1 a 5, ✍️ risposta aperta),
  il blocco Strategia, poi i rimandi a 📅 Calendario (con il numero della lezione dal vivo), 🎬 Reel, 📚 Studia e «Modifica il caso» del
  caso clinico della galassia. Fra un blocco e l'altro «＋» (`aria-expanded`) apre la tavolozza; il blocco nuovo o toccato (✏️) apre l'editor
  delle schede di sempre (`apriSchede`/`schedeHtml`/`schedeClick` di `admin/schede.js`, a tutta larghezza al posto della mappa) sulla scheda
  giusta, con i suoi controlli, l'anteprima come sul telefono e «Salva nella bozza». Ordine: trascinando un blocco (`editorDrag`, eventi in
  `admin/admin.js`) o con ↑ ↓ nell'editor delle schede (tastiera). Le schede di un satellite usato in altre galassie chiedono copia o modifica
  come in E2b (`L.prima` in `salva()` di `admin/schede.js`). Pannello del passo: «Quesiti del passo» (quesiti `q.` della bozza, ✏️ e
  «＋ Quesito» aprono il modulo di «Domande e casi» nel pannello). Reel e contenuti di Studia restano nelle loro sezioni (rimandi).
  Prova `e3/blocchi.mjs` (Chrome, 18).
- **E4 (v0.246.0, file SQL `20270222090000_dextera_editor_galassie.sql`, da applicare dopo la pubblicazione)**. Permesso `editor`
  («🪄 Editor delle galassie») nella tabella «Corso» di «🔐 Ruoli e permessi» (`PERM_C` in `admin/permessi.js`), accanto a calendario, schede e
  reel della fase 9 del Corso Standard ABA. Di serie ad amministratore, referente, LDM e docente: il file lo aggiunge una volta sola nella
  configurazione (segno `_editor` in `dextera_gestionale_conf.permessi`), poi lo cambia solo il super. Due modi in `admin/editor.js`
  (`E().modo`): «dx» per super e amministratori di Dextera (tutto l'editor, funzioni degli amministratori: il permesso decide il menu);
  «corso» per chi ha il permesso senza essere amministratore (staff dell'ente, segreteria, ruoli nuovi, docente): solo i blocchi dei
  satelliti delle galassie del permesso (`V.cp.editor.galassie`, o tutte), Struttura in modalità corso (`V.sxCorso`, anche con `V.tab==='ed'`
  in `loadStruttura`), niente struttura, quesiti, caso, Studia né domanda delle copie, «Pubblica i contenuti di questa galassia…»
  (`dextera_corso_struttura_pubblica`). Sul server le funzioni `dextera_corso_*` accettano «editor» al posto di «schede»
  (`private.corso_galassia`, `private.corso_satellite`, `tutte` di `dextera_corso_struttura`); riscrive anche `private.corso_perm_ok`,
  `private.ente_ruolo_puo`, `dextera_corso_permessi`, `dextera_admin_permessi_corso_salva` (se si riapplica `20270214090000…`, rieseguire
  questo). Menu: `CORSO_TABS.ed` in `admin/admin.js`; senza il file SQL l'editor resta degli amministratori come nella 0.245.0. Non fatto:
  lo staff dell'ente non cambia ancora dall'editor la struttura delle sue galassie (resta la Struttura dell'ente) né copia i contenuti di
  Dextera in una materia sua. Prove: `e4/permesso.mjs` (Chrome, 17) e `e4/editor_rls.mjs` (PGlite, 22).
- **E5 (v0.247.0, file SQL `20270223090000_dextera_editor_conf.sql`, da applicare dopo la pubblicazione)**. Impostazioni dell'editor,
  solo del super: riquadro «⚙️ Impostazioni dell'editor» in cima all'editor (`confHtml()` in `admin/editor.js`). Per ogni blocco (testo,
  video, domanda a scelta, scala da 1 a 5, risposta aperta): acceso o spento, per quali ruoli (admin, segreteria, referente, amministrazione,
  LDM, collaboratore, docente; nessuno = tutti), testo d'aiuto mostrato sotto il pulsante della tavolozza (`aria-describedby`); modelli
  pronti (nome e fino a 4 blocchi, aggiunti insieme con i titoli del modello, `aggiungiModello()`). Tabella `dextera_editor_conf` (una
  riga, colonna `conf` {blocchi, modelli}, controllata da `private.editor_conf_ok`: niente HTML, aiuto ≤ 200, al massimo 20 modelli da 1 a
  8 blocchi), `dextera_editor_conf()` (iscritti) e `dextera_admin_editor_conf_salva(conf)` (solo super, registro `editor_conf`). Senza
  riga o senza il file valgono le scelte di serie (`CONF0`). Il super vede sempre tutti i blocchi; i ruoli di chi usa l'editor da
  `ruoliMiei()`. Le funzioni nuove vere restano codice (un rilascio), come deciso dall'autore. Prove: `e5/conf.mjs` (Chrome, 13) e
  `e5/conf_rls.mjs` (PGlite, 17).
- **E6 (v0.248.0, niente SQL): chiusura, piano E1–E6 chiuso.** Guida a fumetti dell'editor (`guidaEd()` in `admin/editor.js`, motore
  `js/guida.js`): parte da sola la prima volta (`dextera-guida-editor` {v, t, come}), «❓ Come funziona» la rifà; passi diversi per il modo
  «solo contenuti» e per il super. Voce «🪄 Editor delle galassie» nella guida generale del gestionale (`GUIDA` in `admin/admin.js`,
  `GUIDA_V` invariato: la vedono solo i nuovi). Controllo WCAG 2.1 AA: nomi accessibili, Tab, fuoco visibile, Invio dall'elenco al pannello
  e all'editor delle schede, ordine anche con ↑ ↓, contrasto del testo ≥ 4,5:1 nel tema chiaro e scuro, 375 px con pulsanti alti almeno
  44 px. Trovato e corretto: i pulsanti rossi del gestionale (`.btn.bad`) nel tema scuro avevano testo bianco sul rosso chiaro (2,77:1): ora
  `--on-bad` (bianco nel chiaro, quasi nero nello scuro) in `admin/index.html`. Nelle prove Chrome del gestionale con l'editor mettere
  `dextera-guida-editor` a `{"v":1}` (lo fa `MOCK` di `e1/editor.mjs`). Prova `e6/chiusura.mjs` (Chrome, 20); rilanciate tutte le prove
  delle fasi E1–E5 (136 controlli Chrome, 56 PGlite), il confronto della mappa, il menu dei permessi della fase 9, schede, carosello e calendario.
  Non provato su un telefono vero né con un lettore di schermo vero (solo i controlli automatici). Restano da fare, se l'autore li chiede:
  struttura delle galassie dell'ente dall'editor e copia dei contenuti di Dextera in una materia dell'ente; reel e Studia modificati
  direttamente dal pannello (oggi rimandi); domanda delle copie anche per quesiti e casi clinici.

## Editor dei tipi di contenuto (dal 18/12/2026; piano T1–T9 approvato dall'autore il 18/12/2026)
Richiesta dell'autore: creare e modificare i corsi senza scrivere codice, con un editor per ogni tipo di contenuto come in H5P («content
types»: catalogo, modulo, anteprima), più i quattro punti rimasti fuori dall'editor delle galassie. Ordine scelto dall'autore: prima i
quattro punti (T1 copie di quesiti e casi, T2 reel e Studia dal pannello, T3 staff dell'ente), poi T4 catalogo «🧩 Tipi di contenuto» e
guscio modulo + anteprima, T5 quiz e domande (tabella, ordine fisso, trappola, tipo), T6 attività dei pacchetti senza zip e blocco
facoltativo «🎮 Attività» nei satelliti (deciso dall'autore: danno XP e maestria, non servono per accendere il satellite), T7 anatomia 3D,
T8 grafici, T9 chiusura. Piano in `tipi-contenuto-piano.md` nelle note della sessione `local_0ab77b4c-…`.
- **T1 (v0.249.0, niente SQL): domanda delle copie per quesiti e casi clinici.** Salvando nell'editor delle galassie (modo «dx») un
  quesito già esistente (`setPrimaDQ` in `admin/domande.js`, `primaQC()` in `admin/editor.js`) il cui satellite è anche in altre galassie,
  o un caso clinico scelto dai nodi di più galassie (caso del satellite, caso dell'esame), si sceglie come in E2b: copia per questa
  galassia, o modifica anche nelle altre con le caselle (il gruppo con più studenti tiene l'originale). Quesito: il gruppo che riceve la
  copia ha una copia del satellite con i passi scritti per intero (`copia(id, dati, gals, {passi, sost})`: passi dalla vista completa, anche
  quelli dei corsi a quiz) e, al posto del quesito, un quesito nuovo `<id>-<galassia|gruppo>` con la versione che gli spetta. Caso: un caso
  nuovo `<caso>-<galassia|gruppo>` (al massimo 20 caratteri) nello stesso modulo, e i nodi del gruppo puntano a quello. Regola cambiata in
  `applica()` di `js/struttura.js` e in `importa_struttura.py`: un quesito già nel passo di destinazione resta al suo posto; altrimenti esce
  solo dai passi dei satelliti originali (le copie, con `origine`, tengono il loro elenco) ed entra in fondo. La vista dell'editor (`vistaEd`)
  ora applica anche le domande della bozza. Limiti: la copia di un quesito LUISS/ABA perde tabella, trappola, tipo e ordine fisso (il server
  non li accetta: arrivano con T5); `importa_struttura.py` non riporta nei file le copie dei satelliti dei corsi a quiz. Prova `t1/copie_qc.mjs`
  (Chrome, 21); rilanciate le prove E1–E6, schede e aba (1 errore come prima). Nelle prove Chrome: un Chrome rimasto aperto da una prova
  interrotta tiene la porta e fa fallire la prova dopo (chiudere con `pkill -f remote-debugging-port=<porta>`).
- **T2 (v0.250.0, niente SQL): reel e Studia dal pannello.** Nel pannello del satellite dell'editor: «🎬 Reel di questo satellite» (chi ha il
  permesso dei reel: elenco con ✏️, «✔ Ho visto il video», Attiva/Spegni, Togli, «＋ Reel» con il satellite già scelto; stesso modulo e stesse
  funzioni della sezione 🎬 Reel: `reelPer`, `reelDi`, `reelStato`, `reelForm` in `admin/reel.js`; avviso se i reel della galassia sono spenti)
  e «📚 Studia» (modo «dx»: testi e video di Studia del satellite e dei suoi passi, senza i video delle schede; ✏️ e «＋ Testo o video di
  Studia» aprono il modulo di Studia al posto della mappa, già collegato al satellite, con «‹ Torna all'editor»: `studiaForm`, `studiaNuovo`,
  `studiaDi` in `admin/studia.js`). I dati si caricano dopo l'editor (`extra()`), anche cambiando galassia; `admin/admin.js` manda clic,
  invii, cambi e digitazione di reel e Studia ai loro moduli anche nella sezione dell'editor. Prova `t2/pannello.mjs` (Chrome, 17); rilanciate
  T1, E1–E6, schede e la prova dei reel della fase 8 (39).
- **T3 (v0.251.0, niente SQL): editor delle galassie per lo staff dell'ente.** Modo «ente» in `admin/editor.js` per chi lavora in un ente con
  il permesso dei contenuti (referente, LDM, ruoli nuovi con «contenuti»; `entiCont()` da `V.enteStaff` e `puo()` di `admin/enti-ruoli.js`),
  che prima entrava in modo «solo contenuti»: le galassie del suo ente (scelta dell'ente se sono più d'uno), con la Struttura dell'ente
  (`V.sxEnte`: `rpcN` manda alle funzioni `dextera_ente_*`, che controllano già sul server galassia, materia, quesiti e casi dell'ente).
  Si cambia tutto delle materie dell'ente (`mio()`: la materia dell'elemento ha `ente` uguale); degli elementi di Dextera nelle sue galassie
  solo posto, ordine e «Togli dalla galassia», più «📄 Copia nella mia materia…» sui satelliti (`copiaMateria()`): satellite
  `<ente>-<id>` con `origine` sotto un pianeta della materia scelto nella finestra, schede, strategia e passi (anche dei corsi a quiz), quesiti
  dei passi copiati come quesiti dell'ente `q.dx.<satellite nuovo>.NN`; nella galassia la copia prende il posto dell'originale con gli stessi
  passi scelti, e materia e pianeta entrano se mancavano. Niente domanda delle copie (E2b, T1) in modo ente; «Pubblica…» = pubblica le
  galassie dell'ente. Il docente delle classi e chi ha solo il permesso dell'editor restano in modo «solo contenuti». Prove `t3/ente.mjs`
  (Chrome, 21) e `t3/ente_rls.mjs` (PGlite sulle funzioni dell'ente, 13); rilanciate T1, T2, E1–E6, menu della fase 9, schede.
- **T4 (v0.252.0, file SQL `20270224090000_dextera_editor_tipi.sql`, da applicare dopo la pubblicazione): catalogo «🧩 Tipi di
  contenuto».** Pulsante nell'intestazione dell'editor (`gxtipi`, `aria-pressed`): al posto di mappa e pannello il catalogo (`catalogoHtml()`
  in `admin/editor.js`, dati in `admin/tipi.js`: 19 tipi in 5 gruppi, quiz e domande, testi e media, anatomia, grafici, giochi; per ognuno
  che cos'è, dove si usa e «Crea»). «Crea» chiede dove va nella galassia aperta (`dove()`: satellite, passo per il quesito, modulo per il
  caso) e apre l'editor che c'è già: schede di «Leggi e guarda» con il blocco nuovo, presentazione intera, strategia, modulo del quesito o
  del caso, reel nel pannello, Studia. Ogni tipo vale nei modi dell'editor scritti in `modi` (dx, ente, corso; il reel col permesso dei
  reel). I tipi delle fasi dopo dicono «In arrivo · fase T5…T8»; il gioco HTML rimanda a 📦 Pacchetti (è codice). Le impostazioni
  dell'editor (E5) valgono per tutti i 19 tipi (acceso, per chi, testo d'aiuto, mostrato nel catalogo); il file SQL riscrive
  `private.editor_conf_ok` con le chiavi nuove (se si riesegue `20270223090000…`, rieseguire questo); senza il file il server accetta
  solo i 5 blocchi delle schede e il salvataggio lo dice. Fumetto nuovo nella guida dell'editor. Prove `t4/catalogo.mjs` (Chrome, 20) e
  `t4/conf_tipi_rls.mjs` (PGlite, 23); `e5/conf.mjs` aggiornata (19 righe); rilanciate T1–T3, E1–E6, menu della fase 9.
- **T5 (v0.253.0, file SQL `20270225090000_dextera_quesiti_campi.sql`, da applicare dopo la pubblicazione): quiz e domande.** I quesiti
  della bozza accettano anche `tb` (tabella o grafico {titolo?, colonne 1–8, righe 1–40 con lo stesso numero di celle, ≤ 80 caratteri, niente
  HTML}), `t` trappola (≤ 600), `ty` tipo (≤ 80) e `f` ordine fisso (indici di `o`, tutti una volta); null = tolto. Il file riscrive
  `private.nodo_campi` (copia di `20270221…` con i quattro campi) e aggiunge `private.quesito_extra_ok` dentro `private.nodo_valido`
  (hint `dextera_quesito_extra`; se si riapplica `20270204…`, `20270209…`, `20270211…` o `20270221…`, rieseguire questo). App (`applica()` in
  `js/struttura.js`): i campi della riga vincono su quelli dei file, null li toglie, l'ordine fisso vale solo se le risposte sono quante sono
  gli indici. `importa_struttura.py` cerca i quesiti anche in `testi/luiss-*` e `testi/aba-*` e scrive `tabella` e `trappola` (dati
  verificabili) e `tipo` e `ordine` (campi della voce); per ABA vale ancora la regola di `importa_aba.py` (la fonte è in
  `docs/corso-standard-aba/`). Gestionale (`admin/domande.js`): nei corsi come i test d'ammissione (opzioni diverse dalle 5 fisse, `stileTest`)
  il riquadro «Come nei test d'ammissione» con tipo (suggeriti dai quesiti che ci sono), trappola, «Risposte sempre nello stesso ordine» con la
  posizione di ogni risposta, «Con una tabella o un grafico» (righe con «|», la prima è l'intestazione); quesito «Vero, falso o non
  ricavabile» con le tre risposte fisse (`VF`) e la scelta della giusta; in ogni quesito «Come lo vede lo studente», aggiornata mentre si
  scrive (`dqInput`), con la tabella o il grafico disegnati da `js/grafici.js` come `qBody` dell'app. Le copie dei quesiti (T1) tengono i
  campi. Catalogo: «Quesito con tabella e trappola» e «Vero, falso o non ricavabile» pronti (`test: true`: solo passi dei corsi come i test).
  Senza il file SQL il salvataggio di questi campi dice quale file manca. Prove `t5/quesiti.mjs` (Chrome, 20) e `t5/quesiti_rls.mjs`
  (PGlite, 18); `t4/catalogo.mjs` aggiornata; rilanciate T1–T4, E1–E6, schede (51), aba (1 errore come prima).
- **T6 (v0.254.0, file SQL `20270226090000_dextera_satellite_attivita.sql`, da applicare dopo la pubblicazione): attività dei pacchetti
  senza zip e blocco facoltativo «🎮 Attività» nei satelliti** (scelta dell'autore: danno XP e maestria, non servono per accendere il
  satellite). 📦 Pacchetti → «✏️ Scrivi un'attività» (prima «Scrivi un quiz», `admin/pacchetti.js`): un pacchetto con un'attività quiz,
  «Trova sulla figura» (strutture scelte per nome da un elenco dei moduli 2D, tutte della stessa figura; `dove.palestra` «2D») o «Caso
  clinico» (fino a 5 indizi, giusta e sbagliate, spiegazione, fonte e stato); `editabile()` vale anche per trova e caso; controlli di
  sempre (`valida` con i moduli). Campo `attivita` del satellite nella mappa (`["<pacchetto>/<attività>"]`, al massimo 20, niente doppioni,
  hint `dextera_attivita`; il file riscrive `private.nodo_campi`, copia di `20270225…`: se si riapplica `20270204…`, `20270209…`, `20270211…`,
  `20270221…` o `20270225…`, rieseguire questo). Editor delle galassie, pannello del satellite (modo «dx»): blocco «🎮 Attività» (`attSez`,
  `attClick`, `salvaAtt` in `admin/editor.js`) con le attività del satellite (↑, Togli, ✏️ se si può modificare: versione nuova), «＋ Aggiungi»
  fra quelle dei pacchetti pubblicati e «＋ ❓ Quiz / 🎯 Trova sulla figura / 🩺 Caso clinico»: l'editor delle attività al posto della mappa
  (`pkEditorHtml`), «Salva e pubblica» pubblica subito il pacchetto e l'attività entra nel satellite; un satellite usato in altre galassie
  chiede copia o modifica (E2b). Il campo resta salvando «✏️ Modifica» del satellite e passa nelle copie (`CAMPI.satellite`). Catalogo:
  «Trova sulla figura» pronto (blocco «🎮 Attività»). App (`attHtml()` in `js/path.js`): riquadro «🎮 Attività» nel satellite, dopo «Leggi e
  guarda», con le attività che ci sono in questa app (pacchetto pubblicato e non chiuso); il tocco manda l'evento `dextera-pk` e
  `giocaPk()` di `js/ui.js` (lo stesso della Palestra) apre il gioco nella Palestra (fine: «Torna alla Palestra»). Prove `t6/attivita.mjs`
  (Chrome, 24) e `t6/attivita_rls.mjs` (PGlite, 13); `t4/catalogo.mjs` aggiornata; rilanciate T1–T5, E1–E6, schede (51). La vecchia
  `enti2.mjs` (v0.177.0) si ferma prima dell'editor dei quiz, sulle schede dell'ente cambiate dalla v0.193.0.
- **T7 (v0.255.0, niente SQL): anatomia 3D.** L'editor delle attività dei pacchetti (`admin/pacchetti.js`) scrive anche «🧊 Trova sul modello
  3D» (serie ossa, muscoli o reperi), «🧩 Ricomponi sul modello 3D» (ossa, almeno 2) e «🔗 Collega sul modello 3D» (muscoli: osso di origine e
  d'inserzione), con le strutture dell'atlante (`SERIE_ED`; le parti di un modello caricato restano dei pacchetti con lo zip); `dove.palestra`
  «3D»; controlli con l'atlante (`valida` con `ctx.atlante`). Le strutture si scelgono per nome o id dall'elenco dell'atlante o con «🧊
  Scegli sul modello 3D» (`scegli3d()`): DexAtlante in una finestra in modalità scelta (`avviaScelta`/`sceltaTap` in `atlante/atlante.js`,
  messaggio `{type:'scegli', serie, sel}`): ogni tocco su un osso, un muscolo o un repere lo aggiunge o lo toglie (verde, `M_SCELTA`) e rimanda
  `{type:'scelto', id, nome, on}`; l'elenco sotto la finestra si aggiorna. Gli id sono quelli dei giochi 3D (`SEL_ID`). Nell'editor delle
  galassie il blocco «🎮 Attività» ha anche «＋ 🧊 / 🧩 / 🔗»; nel catalogo i tre tipi 3D sono pronti. Nell'app il tocco su un'attività 3D
  del satellite apre DexAtlante con il gioco (`play3dPk`). Prova `t7/anatomia3d.mjs` (Chrome, 20, con tocchi veri sul modello nella
  finestra di scelta); rilanciate T1–T6, E1–E6 e `corpo3d.mjs` (2 controlli sui muscoli instabili, uguali anche prima di T7).
- **T8 (v0.256.0, niente SQL): grafici.** Modulo comune del grafico (`grForm`, `grLeggi`, `grPrev` in `admin/pacchetti.js`) per i quattro
  tipi di `js/grafici.js`: funzione (x da/fino a, y facoltativa, nomi degli assi, curve «funzione | nome», fino a 4 parametri con cursore
  «nome | valore | minimo | massimo | passo | etichetta»; i punti del file restano), barre e linee (categorie con «;», serie «nome | valori»,
  unità), torta («nome | valore»). Anteprima con lo stesso disegno dell'app, ridisegnata mentre si scrive (`pacchettiInput`, instradata da
  `admin/admin.js`), con gli errori di `validaGrafico` al posto del disegno; cambiando tipo si parte da un esempio. Lo usano l'attività
  «📈 Grafico da esplorare» (testo con formule $…$, fonte, stato; niente punteggio) e le domande dei quiz («📈 Con un grafico nella
  domanda»): i quiz con i grafici restano modificabili (`editabile`). Nell'editor delle galassie i cambi dei moduli dei pacchetti vanno a
  `pacchettiChange` (prima li prendeva l'editor: la scelta del tipo di attività di T6 non ridisegnava il modulo lì). Catalogo: «Grafico da
  esplorare» pronto, nessun tipo resta «In arrivo» (solo il gioco HTML rimanda ai Pacchetti con lo zip). Nell'app il grafico si apre sulla
  lavagna con i cursori. Prova `t8/grafici.mjs` (Chrome, 19); rilanciate T1–T7 ed E1–E6.
- **T9 (v0.257.0, niente SQL): chiusura, piano T1–T9 chiuso.** Guida dell'editor alla versione 2 (`GUIDA_ED_V=2`): fumetti sul
  catalogo completo e sul blocco «🎮 Attività» (`n2`); chi aveva visto la versione 1 vede alla partenza da sola solo le novità («Novità ·
  …»), «❓ Come funziona» rifà la guida intera. Fumetto «Pacchetti» della guida del gestionale con «Scrivi un'attività». Accessibilità:
  campi senza `type` del gestionale con lo stile dei campi (`input:not([type])` in `admin/index.html`: erano alti 26 px a 375 px);
  controllati nomi, etichette, contrasto ≥ 4,5:1 nel tema chiaro e scuro, fuoco della finestra di scelta 3D, pulsanti alti 44 px, niente
  scorrimento di lato a 375 px, anche nel riquadro «🎮 Attività» dell'app. **Nelle prove Chrome del gestionale con l'editor
  `dextera-guida-editor` va messo a `{"v":9}`** (lo fa `MOCK` di `e1/editor.mjs`). Prova `t9/chiusura.mjs` (Chrome, 37); rilanciate tutte
  le prove T1–T8 ed E1–E6 (Chrome e PGlite), schede, carosello, aba (1 errore come prima). Non provato su un telefono vero né con un
  lettore di schermo vero. Restano fuori: le parti dei modelli 3D caricati (`serie: 'modello'`) e i giochi HTML si scrivono ancora solo
  con i pacchetti zip; l'attività del satellite si gioca nella Palestra e alla fine torna lì, non al satellite.

## Editor delle galassie, seconda passata (dal 19/12/2026; fasi U1–U3 proposte all'autore e approvate)
Richiesta dell'autore: dal pianeta non si arrivava a satelliti, passi ed esercizi; allineamenti e spazi sbagliati soprattutto sul
computer; Universo da vedere anche come mappa con gli ammassi di galassie (Dextera, ABA, ATM…). Fasi: **U1** arrivare a ogni contenuto,
**U2** grafica dell'editor, **U3** universo ad ammassi.
- **U1 (v0.258.0, niente SQL)**. Nel pannello di galassia, sistema, pianeta e satellite i figli sono righe da toccare (`figliHtml()`,
  `riassunto()` in `admin/editor.js`: pianeti con i satelliti, satelliti con passi, schede, attività e lezione, passi con strutture,
  quesiti, giochi, casi), il tocco (`gxgoto`, `vaiA()`) porta anche la mappa al livello giusto e il fuoco sul titolo del pannello. Sotto la
  mappa, a livello satellite, la fila dei passi (`passiStrip()`). Il pannello del passo ha «Contenuto del passo» (`contenutoPasso()`):
  strutture con i nomi dei moduli (`tutteNomi` esportata da `admin/struttura.js`), tipi di domanda e giochi con i nomi chiari (`DOM_N`,
  `GIO_N`, anche nelle caselle del modulo del passo), casi; il pulsante del passo dell'anatomia si chiama «✏️ Cambia strutture, domande e
  giochi» (apre il modulo di sempre). Prova `u1/contenuti.mjs` (Chrome, 15); `e1/editor.mjs` aggiornata (passi come righe); rilanciate
  E1–E6 e T1–T9.
- **U2 (v0.259.0, niente SQL): grafica dell'editor.** Pannello più largo sul computer (26rem da 1100 px, 30rem da 1400 px), fermo accanto
  alla mappa e con lo scorrimento suo (`max-height` alla finestra). Azioni in gruppi con il titolo (`azioni(t,id,'su'|'giu')`, `.edgrp`,
  `.edgl`, `.edgb`): «Modifica» e «Ordine nella galassia» subito sotto i dati, «Aggiungi» e «Togli» in fondo. Tavolozza dei blocchi a
  griglia di schede (icona a sinistra, titolo e aiuto), «Modelli pronti» come intestazione; attività nuove a griglia (`.edatt`), scelta delle
  attività pubblicate con il pulsante sulla stessa riga (`.edsel`); link del pannello alti 32 px; riquadro chiuso delle impostazioni
  dell'editor più basso. Il menu laterale che nelle schermate «scendeva» non è un difetto: è fermo in alto (sticky) e la schermata intera lo
  mostra alla posizione dello scorrimento. Prova `u2/foto.mjs` (Chrome, 13, con le schermate a 1440, 1280 e 375 px); rilanciate U1, E1–E6,
  T1–T9.
- **U3 (v0.260.0, niente SQL): universo ad ammassi.** 🌌 Universo ha l'interruttore «≡ Elenco | 🌌 Mappa» (scelta in
  `dextera-universo-vista`). La mappa (`ammassiSvg()` in `js/mappa-disegno.js`, stile `.uvmap` in `css/mappa.css`: pronta anche per l'app,
  non legge lo stato del giocatore) mostra un ammasso per Dextera (galassie del catalogo senza `ente`) e uno per ogni ente non archiviato
  (le sue galassie più quelle di Dextera che offre, da `entiPer()`: bordo tratteggiato), con segni 🔒 riservata, 🛍 vetrina, 📐 modello,
  🏢 solo negli enti e le nascoste più chiare; colonne scelte perché il disegno abbia le proporzioni del riquadro; zoom e pizzico con
  `js/mapnav.js` (`universoDopo()` dopo il disegno). Toccando una galassia (`ugmsel`, id `g:<ammasso>:<galassia>`) il pannello dice di chi
  è, a chi si offre in Dextera e nell'ente, quali enti la usano, con «🪄 Apri nell'editor delle galassie» (`ugmed`), «🧭 Contenuti in
  Struttura» e «A chi si offre…»; toccando il nome di un ammasso (`a:<ammasso>`) i dati dell'ente e le sue galassie. Nell'editor, modo
  «dx», le briciole partono da «🌌 Universo» (`ugmapda`), che torna alla mappa con la galassia scelta. Prova `u3/universo.mjs` (Chrome, 17,
  con due enti finti); `e1/identita.mjs`: mappa dell'app identica; rilanciate U1, U2, E1–E6, T1–T9.
- **Ritocchi di UI/UX (v0.261.0, niente SQL, chiesti dall'autore il 19/12/2026)**. Scheda dell'ente: le 14 schede non sono più etichette
  con le emoji su tre righe irregolari ma righe per gruppo (Ente, Persone, Vendite, Contenuti, Altro; `GRUPPI_SUB`/`gruppiSub()` in
  `admin/enti.js`, stile `.esubs .esg .esgt .esgb` in `admin/index.html`), riquadri della scheda staccati fra loro (`#endet` e colonne di
  `.cols` a colonna con 14 px di spazio), «Offerte» a tutta larghezza senza il modulo aperto (`cols uno` in `admin/vendite.js`), staff
  dell'ente come righe con ruolo, «Scheda» e ✕ sulla stessa riga (`.estaff li` a griglia), pulsanti dentro gli elenchi non più a tutta
  larghezza (`.list>li>button`), pulsanti da soli in un riquadro allineati a sinistra, pulsanti rossi negli elenchi bordati (pieni solo nelle
  finestre di conferma, `.warnbox` e `.btn.bad.pieno`). **Meno emoji**: nel gestionale `senzaEmoji()` di `admin/admin.js` (dopo ogni
  `render()` e con un MutationObserver su `#vista`) toglie l'emoji iniziale da titoli, pulsanti, etichette, `summary`, `.tag` e `th`, tranne
  nel menu laterale, nella mappa, nella tavolozza dell'editor e negli esiti ✅ ❌ ⚠️ (che dicono com'è andata); nelle prove Chrome cercare i
  testi senza l'emoji. App: spazio prima dell'ultima briciola, pulsanti dei passi tutti della stessa larghezza, glossario della colonna in un
  riquadro. Prove `ux/foto_enti.mjs` (gestionale, 1280 px, schede dell'ente per amministratore e referente) e `ux/foto_app.mjs` (app da
  ospite a 1280 e 375 px) nella cartella delle note `local_0ab77b4c-…`; rilanciate U1–U3, E1–E6, T1–T9, aba, carosello, calendario, schede,
  permessi della fase 9, studente della fase 12. Le prove vecchie `gestionale_menu`, `gestionale_universo`, `gestionale_ruoli` e
  `gestionale_c2` (sessione `local_85db5e72-…`) si aspettano l'ordine delle schede di prima e senza «Offerte»: errori attesi.
- **Zoom fino al passo e mappa del sistema leggibile (v0.262.0, niente SQL, chiesti dall'autore il 19/12/2026)**. `js/mapnav.js`:
  `wireMap(svg, key, focus, opt)` con `opt.deeper(a)`, `opt.up()` e `opt.maxz`. Continuando a ingrandire con lo zoom già al massimo (rotella,
  pizzico, «+», con una spinta `PUSH` = 1,45 che si azzera dopo 600 ms o cambiando verso) si apre il corpo celeste `[data-deep]` più vicino al
  punto dello zoom (il valore di `data-deep` dà la precedenza ai corpi grandi; quello con `aria-current` si salta); continuando a rimpicciolire
  con tutto in vista si sale di un livello. «+» e «−» restano attivi ai limiti quando c'è un livello sotto o sopra. Classe `z3` da 2,4 volte:
  nel pianeta i passi di ogni satellite (`passiOrb()` in `js/mappa-disegno.js`, gruppo `.zp`: ad arco sopra il satellite, numero o ✓, nome a
  raggiera; `data-p="step"`). App (`mapOpt()` in `js/path.js`): giù galassia → sistema → pianeta → satellite → passo (scheda del satellite
  scorsa sul passo, illuminato con `.psflash` e con il fuoco: `vaiPasso()`, `li.step[data-ps]`), su con «‹»; la mappa d'arrivo parte da tutta
  in vista, quella lasciata resta ingrandita (tornando su si continua a rimpicciolire). Editor (`wire()` in `admin/editor.js`): stesso zoom, il
  passo apre il suo pannello (`data-p="step"` → `vaiA`), su con l'ultima briciola (fino a «🌌 Universo» per chi lo vede). Universo ad ammassi
  (`universoDopo()` in `admin/universo.js`): ingrandendo su una galassia si entra nell'editor su quella galassia. **Il clic fatto da
  `opt.deeper` non è «isTrusted»**: passa anche subito dopo un pizzico. Mappa del sistema: animazione d'ingresso senza dissolvenza né rotazione
  (il primo fotogramma, se l'animazione tardava o si fermava, lasciava pianeti e scritte sbiaditi e storti: era il «pianeti illeggibili»),
  pianeti più grandi (raggio 27), velo dei pianeti «Da iniziare» più leggero, nomi e stato più grandi. Prova `zoom/zoom.mjs` (Chrome, 17) nella
  cartella delle note `local_0ab77b4c-…`. **Nelle prove Chrome lo screenshot può catturare il primo fotogramma di un'animazione**: aspettare.

## Giochi del percorso LUISS (dal 19/12/2026; piano `docs/giochi-luiss/piano.md`, approvato dall'autore con D1–D4)
Prima serie decisa con la revisione pedagogica (specifica, «Giochi del percorso LUISS»): sei giochi in sei fasi, una versione per fase.
Ogni gioco è un **motore dei pacchetti** (`MOTORI_GX` in `js/pacchetto.js`), giocato da `js/giochi.js` (non da `lezione.js`): si scrive nel
gestionale (📦 Pacchetti → «Scrivi un'attività», blocco «🎮 Attività» dell'editor delle galassie, catalogo «🧩 Tipi di contenuto» con chiavi
`g-<motore>` in `admin/tipi.js`) e va in qualunque galassia (`dove.corsi` del pacchetto, campo `attivita` del satellite).
- **Fase 1 (v0.263.0, file SQL `20270227090000_dextera_giochi_luiss.sql`, da applicare dopo la pubblicazione)**. Il file (decisione D3) fa
  accettare a `private.pacchetto_valido` tutti e sei i motori (`vfn`, `leggigrafico`, `seallora`, `calcolo`, `ordina`, `errore`) con il solo
  controllo dell'elenco che usano, e a `private.editor_conf_ok` le chiavi `g-<motore>`; tutte e due le funzioni si aggiornano leggendone la
  definizione (se si riesegue `20261227090000…` o `20270224090000…`, rieseguire questo). Prova PGlite: `t.mjs` nello scratchpad della sessione.
  - **Stimolo** (`js/stimolo.js`): `stimolo(html, nome)` mette quello che si guarda sulla lavagna (`#lav`, a sinistra) su computer in
    orizzontale (`WIDE`, la regola della griglia), altrimenti restituisce l'HTML da mettere in cima alla scheda (telefono: in colonna, stesso
    scorrimento); `suCambio(f)` ridisegna quando la finestra cambia forma. Sul telefono, cambiando frase dello stesso brano, la scheda va
    subito alla domanda (`G.vis` in `render()`).
  - **«✂️ Escludi»**: pulsante `data-gx="esc"` (`aria-pressed`); acceso, il tocco su una risposta la barra (`.escl`, `aria-pressed`, «(esclusa)»
    per il lettore di schermo) o la riattiva, almeno una resta; spento, le escluse non si scelgono. Anche nei quiz dei pacchetti e in «Leggi il
    grafico» (`L.esc`, `q.excl`, azione `escl` in `lezione.js`), non nelle lezioni del percorso né nelle prove.
  - **XP e padronanza** (`rispondi()`): XP `xp.giusta` (o `giusta_gia_3`) solo dalle giuste (il risultato mostra `G.xpG`, senza il bonus
    dell'obiettivo del giorno); chiave della voce `q.pk.<pacchetto>.<attività>.<brano>-<frase>` (+1 giusta, −1 sbagliata); con `rif` una giusta
    fa salire anche il quesito del satellite fino ad argento (`RIF_MAX` = 2, D1), una sbagliata non lo tocca. Niente `reviewAnswer`: il
    ripasso lo cambia la sessione «capire prima di memorizzare». Registro: attività `gioco` (iniziato, risposto con `escluse` e `rif`, finito).
  - **Cronometro**: «⏱ Prova a tempo» nell'introduzione solo con la padronanza media delle voci dell'attività ≥ 2; il tempo (somma dei tempi di
    risposta) si vede solo alla fine con il record per domanda (`S.giochi[<pacchetto>/<attività>]`, solo sul dispositivo), niente XP né
    classifica; nelle galassie in stile LUISS «nel test vero circa 90 secondi per domanda» (`luiss.simulazione`).
  - **Palestra**: `SENZA_GIOCHI` = solo `ucbm`; `giochiOk()` è falso anche nelle galassie con tutti i sistemi senza corpo (LUISS, ABA): lì la
    Palestra è quella degli ambiti (`gymAmbito`: «Leggi il grafico», atlante dei grafici, giochi dei pacchetti); `giochiAnatomia(pid)` per i
    testi. v0.278.0 (chiesto dall'autore il 22/12/2026: nella galassia ABA vedeva un solo gioco): `pkMaterie()` in `ambiti.js` mostra prima i giochi del sistema aperto, poi quelli degli altri sistemi della galassia (solo i pacchetti che li nominano in `dove.corsi`, sistemi a pagamento chiusi esclusi), ciascuno sotto il suo nome (`.gmat`); un pacchetto di più sistemi compare una volta (`pkSecs(dove, senzaFigura, {corso, visti})`). Con un solo sistema (LUISS gratuita) non cambia nulla. Un gioco si chiude cambiando scheda (`chiudiGioco()` in `setTab`); aperto dal satellite (`data-sat`, evento `dextera-pk` con `sat`)
    alla fine torna al satellite (`setGxExit` in `ui.js`), dalla Palestra alla Palestra.
  - **Vero, falso o non ricavabile** (motore `vfn`): `brani:[{id, titolo?, testo, fonte?, frasi:[{id, f, r: vero|falso|nr, x, rif?, stato}]}]`
    (id ≤ 12 caratteri); fino a 3 brani per partita, i più deboli prima, frasi nell'ordine dell'autore; tre pulsanti fissi. Editor in
    `admin/pacchetti.js` (`vfnHtml`, anteprima `vfnPrev`, azioni `pkedvbadd/del`, `pkedvfadd/del`). Esercizi: pacchetto
    `docs/giochi-luiss/pacchetti/luiss-vero-falso/` (e `.zip`): 8 brani, 43 frasi scritte dall'AI, «da verificare», ognuna legata a un quesito
    di `luiss-vf`, `dove.corsi` luiss e aba-verbale. **Per l'autore**: dopo la pubblicazione e il file SQL, caricarlo da 📦 Pacchetti e
    pubblicarlo; poi, se vuole, assegnarlo al satellite «Vero, falso o non ricavabile» dal blocco «🎮 Attività» (D4). Prova del motore:
    `node --test docs/giochi-luiss/vfn.test.mjs`. Provato nel browser a 1280×800 e 375×812 (tocchi veri: Palestra, Escludi, giusta,
    sbagliata, cronometro, ritorno al satellite; editor del gestionale con un H finto); non su un telefono vero.
  - Corretto in passando: il campo «Id del pacchetto» dell'editor aveva un `pattern` non valido per i browser (`[a-z0-9\\-]`).
- **Fase 2 (v0.264.0, niente SQL: il file della fase 1 accetta già il motore)**. «Leggi il grafico», motore `leggigrafico`:
  `grafici:[{id, titolo?, grafico (barre, linee o torta nel formato di js/grafici.js), come?: 'grafico'|'tabella', modelli:[…], domande?:[{id, d,
  o (la prima è la giusta), x, rif?, stato}], rif?, fonte?, stato}]`. Le domande dei modelli (`variazione`, `percentuale`, `rapporto`,
  `massimo`, `minimo`, `quota`) le fa `js/leggigrafico.js` (senza DOM né import, usato da gioco, validatore, gestionale e prove): a ogni
  partita valori scelti a caso fra quelli che danno un conto «tondo», frazioni esatte, risposte sbagliate dagli errori tipici (base della
  percentuale, punti percentuali al posto della percentuale e viceversa, verso, rapporto rovesciato, serie o categoria sbagliata), ognuna con il
  suo «perché» mostrato dopo una risposta sbagliata (`.gxperche`); con l'unità «%» la variazione è in punti percentuali e la quota non si usa;
  «più alto» e «più basso» solo se unici e con almeno 3 categorie. Chiave della voce `q.pk.<p>.<a>.<grafico>-<modello o domanda>`; per
  partita 3 grafici (i più deboli) e fino a 4 domande per grafico. Stimolo: grafico di `js/grafici.js` con la tabella dei dati chiusa sotto,
  oppure la tabella (`come: 'tabella'`). Il validatore (`js/pacchetto.js`) avvisa dei modelli che i dati non permettono e dà errore se un
  grafico resta senza domande. Editor: `lgHtml` in `admin/pacchetti.js` (dati con il modulo dei grafici senza «funzione», modelli da spuntare,
  domande di esempio aggiornate mentre si scrive, domande scritte); catalogo `g-leggigrafico`. Il vecchio «Leggi il grafico» (i 22 quesiti, in
  `js/lezione.js`) ora sul telefono tiene il grafico nella scheda, sopra la domanda (`lavSync` con `largo()`); sul computer resta sulla
  lavagna. Esercizi: `docs/giochi-luiss/pacchetti/luiss-leggi-grafico/` (e `.zip`): 8 grafici (2 come tabella) con dati inventati e 4 domande
  scritte, ambito matematica, `dove.corsi` luiss e aba-dati, attività «Grafici e tabelle: calcola dai dati» (nome diverso dal «Leggi il
  grafico» dei quesiti, che resta nella stessa Palestra), ogni grafico legato a un quesito di `luiss-grafici`, tutto «da verificare».
  Generatore nello scratchpad della sessione (`lg_pack.py`), da rifare a mano se si cambia. Prove: `node --test docs/giochi-luiss/leggigrafico.test.mjs`
  (400 grafici a caso, ogni modello ricalcolato dai numeri). Provato nel browser a 1280×800 e 375×812 (tocchi veri: Palestra, risposta sbagliata
  con il perché, giusta con +10 XP e quesito legato, Escludi, tabella sul telefono, vecchio Leggi il grafico sul telefono; editor con un H
  finto: anteprima dal vivo, domanda scritta, controllo, giro senza perdite del pacchetto). Non su un telefono vero.
- **Fase 3 (v0.265.0, niente SQL)**. «Smonta il «se… allora»», motore `seallora`: `frasi:[{id, f, schema?, fonte?, domande:[{tipo:
  'segue'|'negazione'|'contronominale'|'non_segue', d?, o (la prima è la giusta, 2–5), x, rif?, stato}]}]`, 1–4 domande per frase, una per
  tipo; per «segue» la domanda (con il fatto in più) è obbligatoria, per gli altri tipi c'è il testo di serie (`SA_TIPI` in `js/pacchetto.js`).
  La frase resta a sinistra (sul telefono sopra, `.sabq`), a destra le sue domande nell'ordine dell'autore; dopo la risposta la spiegazione e
  «Lo schema» (`.gxschema`). Per partita 3 frasi (le più deboli). Chiave `q.pk.<p>.<a>.<frase>-<tipo>` (`non-segue`). Editor `saHtml` in
  `admin/pacchetti.js` (tipo da un elenco, risposte, spiegazione, quesito legato; cambiando tipo il modulo si ridisegna); catalogo
  `g-seallora`. Esercizi: `docs/giochi-luiss/pacchetti/luiss-se-allora/` (e `.zip`): 15 frasi e 53 domande scritte dall'AI, «da verificare»
  («se… allora», «solo se», «tutti», «nessuno», «alcuni», «almeno», «a meno che», «se e solo se», catena di due regole, «chi non… non»),
  ognuna legata a un quesito di `luiss-condizioni`, `dove.corsi` luiss e aba-logica. Da far guardare al docente: in «a meno che non piova»
  la risposta giusta di «che cosa NON segue» è «se piove, la gita di sicuro non si fa» (lettura stretta: «a meno che non» = «se non»).
  Generatore `sa_pack.py` nello scratchpad della sessione. Prove: `node --test docs/giochi-luiss/seallora.test.mjs`. Provato nel browser a
  1280×800 e 375×812 (gioco aperto dal blocco «🎮 Attività» del satellite «Condizioni e sillogismi», risposta sbagliata con lo schema, giusta
  con il tocco, +10 XP, quesito legato, «Torna al satellite»; editor con un H finto, giro senza perdite del pacchetto). Non su un telefono vero.
- **Fase 4 (v0.266.0, niente SQL)**. «Calcolo a mente», motore `calcolo`: il pacchetto ha solo scelte, `{modelli:[…], livello: 1|2|3,
  domande?: 5–20 (10), modo?: 'esatto'|'stima', rif?: {modello: quesito}}`; i numeri li fa `js/calcolo.js` (senza DOM né import), 11 modelli
  scritti e controllati a mano: `percentuale`, `sconto`, `aumento_sconto`, `successive`, `frazione`, `proporzione`, `media`, `variazione`,
  `interesse`, `velocita`, `scala`. Ogni modello: `gen(liv, rnd)` sceglie numeri perché il conto torni (frazioni esatte, al massimo due
  decimali), `errori(p)` le risposte sbagliate dagli errori tipici (percentuali sommate invece che applicate una dopo l'altra, base sbagliata
  della variazione, sconto al posto del prezzo, ore al posto dei minuti, interesse composto al posto del semplice, 1 km = 1.000 cm…), ognuna
  con il suo «perché»; mancando sbagliate si aggiungono vicine. **Stima** (`ruvidi` del modello: chi non li ha, cioè successive, media e
  variazione, non ha la stima e il validatore lo dice): i parametri tondi diventano un po' meno tondi (±2–5%, da 10 in su), le opzioni sono a
  due cifre («circa 34»), lontane almeno il 35%, e la spiegazione mostra l'arrotondamento (`tondoStima`: 591 → 600, 229 → 250, 122 → 120).
  Niente stimolo: la scheda usa tutta la larghezza (`stimoloDi` in `js/giochi.js`); il risultato raggruppa per modello; le domande, fatte
  dal codice, non hanno «da verificare». Chiave `q.pk.<p>.<a>.c-<modello>` (`aumento-sconto`); i modelli più deboli vengono più spesso.
  Editor `caHtml` in `admin/pacchetti.js` (modalità, livello, domande, modelli da spuntare, quesiti legati, 4 domande di esempio aggiornate
  quando si cambia una scelta); catalogo `g-calcolo`. Esercizi: `docs/giochi-luiss/pacchetti/luiss-calcolo/` (e `.zip`): tre attività
  («percentuali e frazioni» livello 1, «problemi» livello 2, «Stima veloce» livello 2), `dove.corsi` luiss e aba-quantitativo, quesiti legati
  di `luiss-calcolo` e `luiss-problemi`; generatore `ca_pack.py` nello scratchpad della sessione. Prove: `node --test
  docs/giochi-luiss/calcolo.test.mjs` (per ogni modello, livello e modalità 200–250 esempi ricalcolati con una formula scritta a parte:
  risposta giusta, due decimali, nei limiti del livello, 4 opzioni diverse, sbagliate con il perché; nella stima la giusta è la più vicina al
  conto vero e le altre lontane). Provato nel browser a 1280×800 (Palestra, sbagliata con il perché, giusta +10 XP, quesito legato
  `q.luiss.calc.11` a 1) e 375×812 (dal blocco «🎮 Attività» del satellite «Aritmetica e algebra», Escludi, stima giusta, risultato, «Torna
  al satellite»); editor con un H finto (Stima spegne i modelli senza stima, controllo senza errori). Non su un telefono vero.
- **Fase 5 (v0.267.0, niente SQL)**. «Metti in fila», motore `ordina`: `esercizi:[{id, consegna, indizi:[…], elementi:[…] (3–8, nell'ordine
  giusto), vincoli?:[{t, a, b?, n?}], estremi?:[capo in alto, capo in basso], x, rif?, stato, fonte?}]`. I **vincoli** sono gli indizi detti
  al codice (`js/ordina.js`, senza DOM né import: `prima`, `subito`, `vicini`, `non_vicini`, `posto`, `non_posto`, `distanza` = posti in
  mezzo, `non_estremi`; a e b sono posti in «elementi»): il validatore controlla che la fila scritta li rispetti e che sia l'unica possibile
  (permutazioni contate, al massimo 8! = 40320), e lo dice con l'altra fila trovata; senza vincoli solo un avviso. Gioco (`ENG.ordina` e
  `ordScreen`/`ordFb` in `js/giochi.js`): indizi come stimolo (a sinistra su computer, sopra sul telefono), fila partita mescolata mai giusta
  (`mescolaFila`), tre modi per spostare tutti attivi: trascinamento (puntatore ascoltato sulla finestra, `ordDrag`; un tocco senza
  movimento resta un clic), ↑ ↓ su ogni riga, tocca un elemento e poi il posto; ogni spostamento annunciato in `#gxlive` («Teo ora è al posto
  1 di 4») con il fuoco che segue l'elemento. «Controlla»: tutta giusta = esatto; altrimenti i posti giusti diventano verdi (riquadro
  `role=status`) e c'è un secondo tentativo, poi la soluzione con «La tua fila» (✔ ✘). Niente «Escludi» (non ci sono risposte da scartare).
  Chiave `q.pk.<p>.<a>.o-<esercizio>`; per partita 4 file, le più deboli prima; `esito()` è il nucleo comune delle risposte. Editor `orHtml`
  in `admin/pacchetti.js`: consegna, capi, elementi e indizi uno per riga, vincoli a righe (elemento, tipo, elemento o posto, «Togli»),
  esito del controllo della soluzione aggiornato mentre si scrive; catalogo `g-ordina`. Esercizi: `docs/giochi-luiss/pacchetti/luiss-metti-in-fila/`
  (e `.zip`): 12 ordinamenti (altezze, gare, palazzo, panchina, prezzi, voti, età, settimana, classifica, scaffale, corsa campestre) scritti
  con l'AI, «da verificare», con il ragionamento passo per passo, `dove.corsi` luiss e aba-logica, legati ai quesiti «Relazioni d'ordine» di
  `luiss-negazioni`; generatore `or_pack.py` nello scratchpad della sessione. Prove: `node --test docs/giochi-luiss/ordina.test.mjs`
  (soluzione unica ricontata a forza bruta per ogni esercizio, elementi dei vincoli nominati negli indizi, solutore, mescolamento,
  validatore). Provato nel browser a 1280×800 (dal blocco «🎮 Attività» di «Negazioni, analogie, ordinamenti»: trascinamento con annuncio,
  primo «Controlla» con il verde, tocca-e-tocca, esatto al secondo tentativo +10 XP, quesito legato `q.luiss.neg.26` a 1) e 375×812 (indizi
  sopra la fila, ↑, due tentativi sbagliati con la soluzione, trascinamento, «Indietro» al satellite, niente scorrimento di lato); editor con
  un H finto (togliendo un vincolo dice l'altra fila possibile, giro senza perdite del pacchetto). Non su un telefono vero né con un lettore
  di schermo vero.
- **Fase 6 (v0.268.0, niente SQL): piano chiuso**. «Trova l'errore», motore `errore`: `esercizi:[{id, titolo (3–80), testo? (il problema,
  ≤ 600), passaggi:[3–8, ≤ 200 caratteri, nell'ordine], sbagliato: NUMERO del primo passaggio sbagliato (da 1, non un indice da 0), corretto
  (quel passaggio scritto giusto, diverso da quello sbagliato), x (spiegazione, obbligatoria), rif?, stato, fonte?}]` (validatore in
  `js/pacchetto.js`, `ER_MIN`/`ER_MAX`). Gioco (`ENG.errore` in `js/giochi.js`): il problema è lo stimolo (a sinistra su computer, sopra sul
  telefono; senza `testo` tutta la larghezza), i passaggi sono le risposte nell'ordine dell'autore con il numero al posto della lettera
  (`q.num`), «Escludi» scarta i passaggi controllati e giusti. Dopo la risposta (`erFb()`): tutti i passaggi in fila, il primo sbagliato barrato
  con sotto «✔ scritto giusto» (`.erl`, `.erx`, `.ercorr`), il «perché» della scelta (prima dell'errore: «è giusto»; dopo: «si porta dietro
  l'errore», `erPerche()`) e la spiegazione. Chiave `q.pk.<p>.<a>.e-<esercizio>`; per partita 5 esercizi, i più deboli prima. Editor `erHtml`
  in `admin/pacchetti.js` (titolo, problema, passaggi uno per riga, «Il primo sbagliato» dall'elenco dei passaggi, passaggio giusto,
  spiegazione, anteprima aggiornata mentre si scrive); catalogo `g-errore`. Esercizi: `docs/giochi-luiss/pacchetti/luiss-trova-errore/` (e
  `.zip`): due attività, «Trova l'errore nei conti» (10: aumento e sconto, prezzo prima dello sconto, variazione percentuale, tre equazioni,
  m² in cm², ore e minuti, lavoro, media) e «Trova l'errore nel ragionamento» (5: affermare il conseguente, sillogismo con «alcuni»,
  contronominale, «solo se», negazione di «tutti»), scritti con l'AI, «da verificare», legati ai quesiti di `luiss-calcolo`,
  `luiss-problemi` e `luiss-condizioni`, `dove.corsi` luiss, aba-quantitativo e aba-logica; generatore `er_pack.py` nello scratchpad della
  sessione. Prove: `node --test docs/giochi-luiss/errore.test.mjs` (pacchetto valido, conti delle spiegazioni ricalcolati, errori tipici di chi
  scrive). Provato nel browser a 1280×800 (dal blocco «🎮 Attività» di «Aritmetica e algebra»: Escludi, risposta sbagliata con il perché,
  giusta con +10 XP e padronanza 1 sul quesito legato `q.luiss.prob.19`) e 375×812 (problema sopra i passaggi, risultato per esercizio,
  «Torna al satellite», niente scorrimento di lato); editor con un H finto (scelta del passaggio sbagliato, controllo senza errori, giro senza
  perdite del pacchetto). Non su un telefono vero né con un lettore di schermo vero.

## Sblocco per offerta o classe (v0.272.0, file SQL `20270303090000_dextera_sblocco_offerta.sql` applicato il 20/12/2026)
Livello 1 senza docente, fase di codice 1 (piano `docs/senza-docente/piano.md`, ADR `docs/adr/2026-12-19-sblocco-per-offerta.md`).
- **Dati**: `dextera_offerte.sblocco` (`data` di serie = dopo la lezione dal vivo; `avanzamento` = dopo il satellite precedente) e
  `.frequenza` (di serie vero); `dextera_classi.sblocco`/`.frequenza` null = come l'offerta della classe. `private.regole_corso(u)` →
  `{<galassia>: {sblocco, frequenza}}` da classi non archiviate in cui si è studente (classe, poi offerta della classe) e iscrizioni attive o
  sospese (classe dell'offerta, poi offerta); più fonti: vince `data`, frequenza se una la chiede. RPC `dextera_mie_regole_corso()` (app),
  `dextera_regole_sblocco(tipo, id)`/`_salva` (gestionale: offerta o classe di Dextera = segreteria e amministratori; dell'ente =
  `ente_puo(ente,'pagamenti')` per l'offerta, `'classi'` per la classe; registro `sblocco`), `dextera_admin_regole_corso(utenti)` (attestati).
- **App**: `js/calendario.js` legge le regole con il calendario e le salva nella stessa copia `dextera-calendario` (`CAL.regole`, offline);
  `regolaCorso(pid)` null = come prima (senza account, senza il file SQL, staff, docente di una classe della galassia, nessuna fonte).
  `js/percorso.js`: `avanzamento()`, `satPrima(sat)` (satellite prima nello stesso sistema, ordine pianeti poi satelliti, non acceso;
  logica in `js/sblocco-logica.js`), `satCal`/`passoCal` = Infinity finché c'è, `provaCal` = aperta con i satelliti con lezione ≤ N accesi,
  `quandoApre(t, sat)` («quando finisci «…»» al posto della data; passato anche alla mappa come `apreTxt`), `frequenzaRichiesta()` (il Profilo
  nasconde «Frequenza del corso»). Testi in `js/path.js` e `js/mappa-disegno.js` («Si apre dopo il satellite prima»).
- **Gestionale**: `admin/sblocco.js` (`sbHtml(tipo, id)`, come il riquadro del negozio: salva al cambio) nel modulo dell'offerta di Dextera
  (`admin/iscrizioni.js`), dell'ente (`admin/vendite.js`), della classe (`admin/lms.js`, `admin/enti-ruoli.js`); solo per oggetti già salvati.
  🏅 Attestati: frequenza «Non richiesta» per chi ha la regola spenta (`freqDi()` in `admin/documenti.js`).
- Prove: `tests/sql/sblocco.test.mjs` (PGlite, `make test-sql`), `tests/unit/sblocco.test.mjs`; browser `app.mjs` (22) e `gest.mjs` (19) nella
  cartella delle note `local_179cbc13-…/senza-docente`. Non provati: telefono vero, i moduli dell'ente in un browser (stessa funzione).

## Giorni e ora di studio, ritmo consigliato (v0.277.0, file SQL `20270304090000_dextera_ritmo.sql`, 20/12/2026)
Livello 1 senza docente, fase di codice 5 (piano `docs/senza-docente/promemoria.md`). Solo nelle galassie con lo sblocco `avanzamento`
(`P.avanzamento()`); con docente, staff e nelle altre galassie non cambia niente.
- Logica senza DOM in `js/ritmo-logica.js` (giorni 1–7 con lunedì = 1, ora 'HH:MM' locale; `prossimoPromemoria`, `promemoriaDovuto`,
  `contaSettimana` da lunedì, `sceltaTesto`), prove `tests/unit/ritmo.test.mjs`. Stato in `js/ritmo.js`: `S.ritmo {giorni, ora, salta, at, s}`,
  `syncRitmo()` da `sync()` di `js/account.js` (senza la tabella resta sul dispositivo, senza avvisi), «Scarica i miei dati».
- Percorso (`ritmoCard()` in `js/path.js`, galassia e sistema): senza scelta «Quando studi?» in cima (7 caselle, ora, «Salva», «Non ora»);
  poi «Ritmo consigliato: 2 satelliti a settimana · questa settimana k su 2» (k = satelliti della galassia accesi da lunedì, `P.accesoIl`),
  il prossimo satellite, i promemoria e «Cambia giorni e ora». Solo consiglio: niente blocchi, penalità né XP.
- Promemoria: `studio()` nei controlli del giorno di `js/notifiche.js` (notifica dell'app, chiave `studio:<data>`, una al giorno) se fra
  `CAL.regole` c'è una galassia «avanzamento», il giorno e l'ora sono passati e oggi gli XP del giorno sono 0; `tick()` riparte ogni 5
  minuti ad app aperta. Niente notifiche push (servirebbero un server di invio e chiavi: fuori dall'architettura, da decidere con l'autore).
- `regole.json` v13 → `ritmo {acceso, satelliti_settimana}` (contenuti 63), modificabili da «Regole e badge». Tabella `dextera_ritmo`
  (RLS solo proprietario); prova `tests/sql/ritmo.test.mjs`; prova nel browser `senza-docente/ritmo.mjs` nelle note `local_179cbc13-…` (24).
  **Nelle prove Chrome con l'account i metadati finti vogliono `dx_privacy_v:'2026-12-20'`.**

## Pannello delle galassie (v0.270.0, file SQL `20270228090000_dextera_pannello.sql`, 19/12/2026)
Specifica, sezione 7 («Pannello delle galassie e negozio»); piano e scelte in `docs/pannello-negozio/piano.md` (approvato dall'autore; la
proposta 2 cambiata: prima apertura com'è). Una casa per ogni funzione: pannello = dove sono e dove vado; negozio = che cosa posso avere; centro di DEX = account e app.
- **Pannello** (`js/pannello.js`, logica senza DOM in `js/pannello-logica.js`, prova `tests/unit/pannello.test.mjs`): si apre con «Nome
  galassia ▾» (`data-p="gpan"`: in cima alla mappa della galassia su ogni schermo, prima briciola su computer ai livelli più bassi) o con un
  secondo tocco su «🪐 Galassia» della barra quando si è già nella galassia, fuori dalle lezioni e senza finestre aperte (`puoiAprire()`;
  click della barra in `js/ui.js`; segno ▾ `.gdn` sul pulsante, classe `gsec2`: fino alla v0.278.0 era `gsec`, lo stesso nome dei titoli di sezione, e il pulsante «Galassia» usciva più grande e con una riga). Contenuto: galassia attuale evidenziata (`.gcur`, tocco = mappa della
  galassia), altre galassie di `percorsiCat()` (spente «in arrivo» o, offline, «serve la rete»), vetrina corta (`vetrinaCorta(3)` di
  `js/vetrina.js`) con «Vedi tutto nel negozio», icona 🛍 in basso a destra. Finestra (`#gpan` role=dialog aria-modal, velo `#gpanv`) fra
  intestazione e barra (`--gpt`/`--gpb`), il resto `inert` tranne la barra; si chiude con velo, swipe a sinistra (anche col mouse), Esc, ✕,
  Indietro (`history.pushState({gpan:1})`, `popstate`) e cambio di scheda. Da 1200 px nella scheda Galassia fuori dalle lezioni resta aperto
  di lato (`panSync()` all'inizio di `renderPath` e in `setTab`; `body.gpin`, `#pw` con margine di 280 px; role=navigation).
  v0.279.0: `misura()` salta intestazione o barra nascoste (prima scriveva `--gpb` 0 e il pannello fisso scendeva sulla barra, con 🛍 sopra
  «Galassia») e si rifà a ogni `resize` e quando intestazione o barra cambiano misura (ResizeObserver, `border-box`), anche con il pannello fisso.
- **Cambio di galassia**: `cambiaGalassia(pid)` in `js/path.js` (mappa della galassia nuova, sistemi scelti tenuti se ci sono anche lì);
  alla prima apertura cambia solo la scelta in corso di «Cosa studi?». **«Cosa studi?» ora sceglie solo i sistemi**: niente più menu della
  galassia né vetrina dopo la prima apertura. Alla prima apertura (scelta dell'autore del 19/12/2026, «prima apertura com'è») resta l'elenco
  delle galassie di oggi (`details.pmenu`, radio `spercorso`), saltato quando c'è una sola galassia possibile. La vetrina resta anche in
  «Nessun corso aperto per te» (`vuotoScreen`).
- **Vetrina** in un modulo a sé (`js/vetrina.js`: `vetrinaHtml`, `vcardHtml`, `vetrinaCorta`, `vetrinaAzione` per `vlogin`/`viscr`/`vacq`),
  usato da galassia, pannello e negozio.
- **Negozio, fase 1** (`js/negozio.js`, scheda nascosta `shop` come `set`, `renderShop`/`shopClick`): per ora la vetrina intera e «‹ Torna
  alla galassia». Negozio dove ci si trova = ente del dominio, altrimenti ente della galassia aperta (`enteAttivo()`), altrimenti Dextera.
- **Vetrina nascosta** (`dextera_negozio_conf`, ambiti `dextera`, `e:<ente>`, `c:<classe>`; colonna `sezioni_nascoste` già pronta per la fase
  2): `dextera_negozio_conf(p_ente)` anche senza account (con l'account vale anche una classe non archiviata dello studente con la vetrina
  nascosta), copia in `dextera-negozio`; senza il file la vetrina si vede sempre. Gestionale (`admin/negozio.js`, `ngHtml(ambito)`, la
  casella salva subito): Universo → riquadro di Dextera (amministratori), scheda dell'ente → «Cosa si vede» (chi cambia l'offerta), modulo
  della classe di Dextera (`admin/lms.js`) e classi dell'ente (`admin/enti-ruoli.js`). Permessi sul server in `private.negozio_puo`; registro,
  azione `negozio`.
- **Tour**: `VER = 4`, passo `galassie` sul pulsante «Nome ▾» (battute `TOUR.galassie` in `js/dex-dialoghi.js`); chi aveva visto la 3 vede solo
  questo passo.
- Prove: `pannello_rls.mjs` (PGlite su tutti i file, 20) nelle note della sessione `local_179cbc13-…/pannello`; `tests/unit/pannello.test.mjs`
  (5, in `make test`); browser a 375×812 e 1280×800/1440×900 con tocchi veri (prima apertura con la scelta dall'elenco, secondo tocco
  su 🪐, Esc, Indietro, velo, swipe, ✕, fuoco che torna, pannello fisso, cambio di galassia, vetrina corta con 3 voci e «Vedi tutto», negozio,
  lezione e Palestra senza pannello, tour «Novità»). Non provati: gli interruttori del gestionale con un account vero (serve l'accesso) e un
  telefono vero. **Nelle prove Chrome vecchie** che cambiano galassia con `details.pmenu` dopo la prima apertura: ora si passa dal pannello.

## Negozio (v0.271.0, file SQL `20270301090000_dextera_negozio.sql`, da applicare dopo quello del pannello, 19/12/2026)
Fase 2 di `docs/pannello-negozio/piano.md`. La fase 3 (prodotti di Dextera negli enti e viceversa) aspetta Stripe Connect e il contratto.
- **Server**: `products` con `tipo` (corsi, pacchetti, materiali, altro; null = automatico con `private.prodotto_tipo`: corsi se sblocca un
  sistema, pacchetti se è di un pacchetto, altrimenti altro), `evidenza` (1–9 = posto in vetrina) e `descrizione` (≤ 600, niente HTML).
  `dextera_negozio(p_ente)` anche senza account: `conf` (vetrina e sezioni nascoste) e i prodotti del negozio (Dextera = prodotti e offerte
  senza ente, ente = i suoi) con almeno un'offerta aperta, con le offerte (prezzo del giorno, metodi, rate, acquisto immediato come
  `dextera_vetrina_prezzi`) e `ho` (accesso valido oggi). Gestionale: `dextera_admin_negozio_prodotti(p_ente)` e
  `dextera_admin_prodotto_negozio(id, {tipo, evidenza, descrizione})`: prodotti di Dextera solo il super amministratore, dell'ente chi ha i
  pagamenti (`private.negozio_prodotti_puo`); le sezioni nascoste si salvano con `dextera_admin_negozio_conf_salva` della fase 1.
- **App**: dati in `js/negozio-dati.js` (`loadNegozio`, `prodottiNegozio`, `sezioniNascoste`, `vetrinaNascosta`; copia in `dextera-negozio` per
  negozio e account; senza `dextera_negozio` ripiega su `dextera_negozio_conf`, prodotti = null), logica senza DOM in `js/negozio-logica.js`
  (`SEZIONI`, `sezioniNegozio`, `inEvidenza`, `galassieSenzaProdotto`; prove `tests/unit/negozio.test.mjs`). Pagina (`js/negozio.js`): sezioni
  fisse Corsi, Pacchetti di giochi, Materiali, Altro; vuote o nascoste non si vedono; le galassie in vetrina non vendute da un prodotto stanno
  in Corsi; senza il file SQL la vetrina delle galassie come nella fase 1. Scheda del prodotto `prodottoHtml()` in `js/vetrina.js`: prezzo e
  metodi più convenienti, «🛒 Acquista» (`data-p="nacq"` → `openAcquisto`), «🎓 Chiedi l'iscrizione» e «🏦 Iscriviti con il bonifico»
  (`viscr` con l'offerta), «Accedi o registrati», «✓ Ce l'hai già». Vetrina del pannello (`vetrinaCorta`): i primi 3 «in evidenza» (non delle
  sezioni nascoste); se il negozio non ne ha, le galassie in vetrina.
- **Gestionale** (`negozioBox()` in `admin/negozio.js`): riquadro «🛍 Negozio» in 🏷 Prodotti (super amministratore) e nella scheda
  dell'ente → Prodotti (chi ha i pagamenti): sezioni da nascondere, vetrina del pannello, e per ogni prodotto sezione (automatica o scelta),
  «In evidenza» (1°–9°), descrizione, quante offerte aperte (senza offerte non si vede nel negozio).
- Prove: `negozio_rls.mjs` (PGlite su tutti i file, 19) nelle note della sessione `local_179cbc13-…/pannello`; `tests/unit/negozio.test.mjs` (6,
  in `make test`); browser a 375×812 e 1280×800 con prodotti finti nella copia del negozio (vetrina con i primi 3 in evidenza, negozio a
  sezioni, sezione nascosta e vuota, «Ce l'hai già», «Acquista» che apre la finestra d'acquisto di Stripe, niente scorrimento di lato). Non
  provati: il gestionale con un account vero e un acquisto vero.

## Gestione degli errori (v0.269.0, niente SQL, chiesta dall'autore il 19/12/2026)
Nata dal bug «number 10 is not iterable» caricando `luiss-calcolo.zip`: nel gestionale la raccolta dei file usati percorreva
`a.domande` come elenco, ma in «Calcolo a mente» è un numero. Ora quella logica è `fileUsati()` in `js/pacchetto.js`, con la sua prova.
- **Architettura** in `docs/errori.md` (tassonomia, contratto in `docs/errori.schema.json`, checklist per un errore nuovo). `js/errori.js`
  (senza dipendenze, gira anche in Node): `CODICI` con nomi `DOMINIO_CATEGORIA_MOTIVO`, categoria operativo/tecnico, gravità
  blocking/warning/info, retry, http; `normalizza(e, contesto, {hints, sql})` traduce qualunque errore (hint `dextera_*` del database con
  i testi delle tabelle HINT, PostgREST/PostgreSQL, Supabase Auth, rete, contratto delle Edge Functions, `new Error('testo')` =
  operativo, TypeError & c. = `APP_BUG_INATTESO`); `contratto()` senza stack; `oscura()` toglie token, chiavi ed email; `registra()` scrive
  nel registro locale `sessionStorage` «dextera-errori» (ultimi 30, solo lì lo stack); `esitoDaValidazione({err, avv})` = errore multiplo
  con `issues[]`; `installaConfine()` per `window.error` e promesse rifiutate. `js/errori-ui.js`: `erroreHtml()` (titolo, spiegazione,
  Dove, punti per gravità, Cosa fare, Riprova, dettagli tecnici chiusi con «Copia i dettagli»), `toastErrore()`, `installaUI()`; stile
  `css/errori.css` (app e gestionale).
- **Agganci**: nel gestionale `errText()` passa da `normalizza()` (le chiamate di sempre restano) e il confine mostra un avviso; il
  caricamento dei pacchetti usa il componente (errori operativi `PACCHETTO_*` lanciati con `errore()`, controllo del pacchetto come
  pannello con i punti). Nell'app il confine registra e mostra un avviso al massimo ogni 60 s. Edge Functions:
  `supabase/functions/_shared/errori.ts` (`conErrori()` gestore globale con risposta `{error: <contratto>}` e `x-dextera-trace`,
  `rispostaErrore()` che tiene anche `{errore: hint}`), usato da `dextera-admin-account` (**da ripubblicare**). Le altre funzioni e i
  messaggi locali di app (`js/social.js`, `js/gruppi.js`, `js/iscrizioni.js`…) si migrano quando si toccano.
- **Prove**: `make test` (unità e integrazione con `node --test`, Deno per le Edge Functions, e2e con Chrome headless su
  `tests/e2e/pagina-pacchetti.html`, che carica i veri zip nel componente del gestionale); `make test-errors` solo gli errori.
  L'e2e fallisce sul codice della v0.268.0 (riproduce il bug) e passa ora.

## Capire prima di memorizzare (v0.274.0–v0.276.0, 19/12/2026, non ancora committata né pubblicata)
Specifica in `docs/capire-memorizzare/avvio.md` e nel paragrafo della specifica per il codice; piano `docs/capire-memorizzare/piano.md`; regole in
`docs/gamification.md` (6.1). Mai il nome «P.A.V.»: si dice «immagini assurde».
- **Fase 1 (v0.274.0, niente SQL)**: `js/mente.js` (`chiediMente`, `segnaMente`, `autoHtml`, `interruttori`). In `js/lezione.js` un quesito a scelta
  nel ripasso (e in lezione, quiz, Palestra con padronanza ≥ 1; mai a tempo, prove, sfide, pacchetti) parte con `q.mente=1`: domanda senza
  risposte e «Mostra le risposte» (`data-l="mshow"`); dopo la soluzione «A mente ci eri arrivato?» (`data-l="mau"`, `autoLezione()`). In
  «Leggi e guarda» già letto «🧠 Ricostruisci a mente» (`data-p="leggim"`, `apriLeggi(sat,{mente:true})`, opzioni `mente`/`autoval` di
  `js/carosello.js`: «Mostra la scheda», poi «Ci eri riuscito?»). Autovalutazione: niente XP né maestria, `S.mente {chiave: {e, t}}`
  (schede: `<satellite>#<n>`), evento `mente` nel registro. `regole.json → ricostruisci` (`ripasso`, `lezioni`, `schede`: 1/0).
- **Fase 2 (v0.275.0, SQL `20270303100000_dextera_dati_ricordare.sql`)**: `dr` dei quesiti (`nome|data|sigla|formula|elenco`; `dato` nelle voci
  di `testi/`, `testi.py` → `dr`, `importa_struttura.py` lo riporta), `ricordare` del passo nella mappa (`true` o elenco). Gestionale: casella
  «È un dato da ricordare» con il tipo nell'editor dei quesiti (`drFieldHtml` in `admin/domande.js`), «Le strutture di questo passo sono dati da
  ricordare» nel modulo del passo (`admin/struttura.js`). App: `P.datoDaRicordare(sid, ps)`, `P.DR_TIPI`; riquadro `.drbox` sotto la soluzione.
- **Fase 3 (v0.276.0, SQL `20270303110000_dextera_immagini.sql`)**: `js/immagini.js` (`S.imm {voce: {t, at, s}}`, `scriviImmagine`,
  `unisciImmagini`, `syncImmagini` chiamata da `sync()` in `js/account.js`, senza il file resta sul dispositivo senza avvisi). Nel `.drbox`:
  «Scrivi la tua immagine», poi Modifica/Cancella; nel ripasso, risposta sbagliata su una voce che aveva già l'immagine (`q.imPrima`): invito
  «rendila più assurda, esagerata e vivida». Il testo non va mai nel registro (solo `{azione}`). «Scarica i miei dati»:
  `account.immagini_per_ricordare`, `dispositivo.immagini_per_ricordare`. **Nelle prove Chrome con l'account i metadati finti vogliono
  `dx_privacy_v:'2026-12-19'`.**
- Prove: `tests/unit/mente.test.mjs`, `tests/unit/immagini.test.mjs`, `tests/sql/capire-memorizzare.test.mjs` (PGlite); browser a 375×812 e 1280×800
  con tocchi veri (ripasso, lezione, carosello, immagine scritta, modificata, invito dopo l'errore) e gestionale con il finto Supabase di
  `e1/editor.mjs` (`cm/dato.mjs` nella cartella delle note `local_179cbc13-…`). Non provati: telefono vero, sincronizzazione con Supabase vero.
- **Prove da fare (autore, dopo la pubblicazione e i due file SQL)**: un quesito LUISS o ABA segnato «dato da ricordare» nell'editor, «Pubblica»;
  nell'app risponderlo, scrivere l'immagine, sbagliarlo nel ripasso del giorno dopo; su un secondo dispositivo l'immagine c'è; «Scarica i miei dati».

## Universo: catalogo dei percorsi (v0.175.0, file SQL `20270103090000_dextera_catalogo.sql`, 15/12/2026)
Chiesto dall'autore: nel gestionale le galassie (Fisioterapia, Medicina…) non si potevano nascondere, eliminare né creare. Motivo: il catalogo
stava solo in `content/index.json` → `percorsi` e il gestionale lo leggeva senza poterlo cambiare (Fisioterapia e Medicina, senza file, non
comparivano nemmeno in Struttura). Spiegazione completa e proposta per la commercializzazione in `docs/universo.md`.
- Commercializzazione per ente (scelte dell'autore del 15/12/2026, piano del rilascio 1 in `docs/universo.md`, fatto nella v0.176.0: sezione «Enti»): percorso
  «riservato» visibile con classe, iscrizione o prodotto e con il codice dell'ente; referente e collaboratori dell'ente nel gestionale; licenze a
  posti e iscrizioni singole; marchio dell'ente nell'app nel rilascio 2; sottodominio per ente da decidere (intanto link d'ingresso `?ente=`).
- **Modello**: righe della stessa bozza della struttura, `{ambito:'catalogo', tipo:'percorso', id, dati:{nome, descrizione, nascosto, bozza,
  ordine}, nuovo, tolto}`, pubblicate con lei. Regola unica `applicaCatalogo()` in `js/struttura.js` (chiamata da `applica()` con `cat`), uguale
  in `applica_catalogo()` di `atlante/build/importa_struttura.py`: tenerle uguali. Nascosto = non si offre in «Cosa studi?» (chi l'ha già scelto lo
  tiene, `percorsiCat()` in `percorso.js`); tolto = sparisce (chi l'aveva torna al completo: `applyStudio()` vuole un percorso con nodi); nuovo =
  percorso vuoto `{id, nome, nodi:[]}` riempito con righe `ambito = id`, come quelli dei file; ogni voce senza file riceve un percorso vuoto; vuoto =
  «in arrivo». Il percorso completo (`base`) non si toglie né si nasconde (anche sul server). Id riservati: app, mappa, catalogo, domande, casi, tutto.
- **Gestionale** (`admin/struttura.js`, sezione «Universo»; Struttura si apre lì): una scheda per percorso con stato, numeri e «Nascondi/Mostra»,
  «Modifica», «Contenuti →» (la scheda del percorso, dove si scelgono le materie), «Come nei file», «Elimina…» (un percorso dei file diventa
  `tolto`, uno nuovo si cancella con tutte le sue righe); «+ Nuovo percorso». Sotto, «Che cosa contiene»: albero a schede annidate come la slide
  della presentazione, Percorso › Materia › Unità › Argomento › Attività (nomi semplici, con il nome a tema), con strutture o domande, tipi di
  domanda, giochi, casi e i contenuti di Studia (`dextera_admin_studia`) di ogni nodo. I figli si disegnano solo quando si apre un livello
  (`data-lazy`, `strutturaToggle`); i corsi a quiz prendono le attività dai file dei quesiti (`quizFiles()`). Stile `.ugal`, `.utree`, `.ul0–4` in
  `admin/index.html`. `nomiPercorsi()` in `admin/admin.js`: i nomi dei percorsi (classi, offerte, utenti) includono il catalogo pubblicato.
- **SQL**: controlli di `nodes` con il tipo `percorso`, `private.nodo_campi` e `private.nodo_valido` con il ramo del catalogo (copia di quella di
  `20261206090000_dextera_domande.sql`: se si riapplica quel file, rieseguire questo); trigger `nodes_catalogo_badge` che per un percorso nuovo
  aggiunge le quattro righe di `badge_classes` (`sat1-<id>`…). Si applica **dopo** aver pubblicato l'app: le app di prima ignorano le righe del
  catalogo; senza il file il gestionale dice quale file manca.
- Prove (note delle sessioni): `catalogo_rls.mjs` (PGlite, 27), `universo.mjs` (Chrome headless con un finto Supabase, 40: catalogo, nascondi,
  mostra, elimina, nuovo con id, posizione e controlli, riempimento, albero con video e testi di Studia, corso a quiz, pubblica, eliminazione del
  nuovo, 375 px, tema scuro, file mancante, app con «Cosa studi?» dal catalogo pubblicato), `cat.test.mjs` (regola, 7).

## Enti (v0.176.0, file SQL `20270104090000_dextera_enti.sql`, 15/12/2026)
Commercializzazione, rilascio 1 (scelte dell'autore e dettagli in `docs/universo.md`, sezione 3). Universo = catalogo di tutte le galassie; galassia =
percorso; l'ente non è un livello nuovo.
- **SQL**: `dextera_enti` (id, nome, codice 8 caratteri, posti, dal/al, nota, archiviato), `dextera_ente_percorsi`, `dextera_ente_staff` (referente,
  collaboratore), `dextera_ente_membri` (via codice o gestionale); colonna `ente` in `dextera_classi` e `dextera_offerte`. Tabelle con RLS e nessun
  permesso diretto; funzioni in `interno` con ponti in `public`; `private.solo_ente(ente, referente)` (staff dell'ente, altrimenti
  `solo_segreteria`); registro `ente_*`. Riscrive `private.nodo_campi`/`nodo_valido` con `riservato` nel catalogo (base non riservato): se si
  riapplica `20270103090000_dextera_catalogo.sql` o `…_domande.sql`, rieseguire questo. Si applica **dopo** l'app 0.176.0.
- **App**: `js/enti.js` (copia `dextera-enti`: percorsi visibili, enti, codice del link in attesa). Link `?ente=<codice>` letto all'avvio e tolto
  dall'indirizzo; con l'account si entra da soli (`startEnti` in `main.js`; una sola galassia → `setStudio`). `percorsiCat()` nasconde le galassie
  `riservato` non visibili (`vedoRiservato`), `applyStudio()` torna al completo se non si vedono più (`riservatoNo`, solo con dati del server di
  quell'account). Impostazioni → 🏢 Enti. `CAT_CAMPI` ha `riservato`; etichetta «🔒 riservata» in «Cosa studi?».
- **Gestionale**: `admin/enti.js`, voce «🏢 Enti» (anche segreteria; v0.176.1, `20270105090000_dextera_enti_nomi.sql`: nome di ripiego,
  email di staff e membri solo ad amministratori e segreteria, «👤 Scheda» → Utenti); staff dell'ente senza ruolo nel gestionale: solo «Il mio ente» (`V.enteStaff`,
  `ridotto()` in `admin.js`, insieme a «Le mie classi» se è anche docente). Casella «Riservata» nel modulo della galassia (Universo).
- Prove (note delle sessioni): `enti_rls.mjs` (PGlite con tutti i file di Dextera, 51), `enti.mjs` (Chrome headless con finto Supabase, 43:
  gestionale admin, referente, collaboratore, Universo riservata, file mancante; app con link da ospite, ingresso con l'account, galassia aperta,
  uscita e ritorno al completo).
- **Rilascio 2** (v0.177.0, `docs/universo.md` sezione 4): `20270106090000_dextera_enti_marchio.sql` (colonne del marchio, `dominio`, intestazione,
  `sigla`, `incassa` in `dextera_enti`; `dextera_ente_ricevute_contatore`; `dextera_ente_dominio`, `dextera_admin_ente_dati`, `dextera_ente_rata_paga`;
  copie con il ramo dell'ente di `private.rata_registra`, `dextera_rata_online`, `dextera_acquista`, `dextera_admin_attestato_emetti`,
  `dextera_mie_iscrizioni`) e `20270107090000_dextera_quesiti_privati.sql` (`dextera_pacchetti_galassia`, `private.vede_percorso`, `pk_sbloccato` e
  `dextera_pacchetti` ridefinite); v0.178.0 `20270108090000_dextera_enti_logo_scuro.sql` (`logo_scuro`, ridefinisce `private.ente_marchio` e
  `dextera_admin_ente_dati`: se si riapplica il file del marchio, rieseguirlo); v0.179.0 `20270109090000_dextera_enti_colore_scuro.sql` (`colore_scuro`); v0.180.0 `20270111090000_dextera_enti_logo_scala.sql` (`logo_scala`,
  `logo_scuro_scala`: ridefinisce di nuovo le stesse due, è l'ultima versione; l'app ridisegna il logo ridotto in `js/marchio.js`, `rid()`). App: `js/marchio.js` (logo `ml`/`ms` per tema) (dopo `css/style.css` in `index.html`, altrimenti il foglio di stile copre il colore),
  `marchio()`/`aggiornaMarchio()` e dominio in `js/enti.js` (all'avvio gli enti salvati non si svuotano finché c'è un account o una sessione:
  l'accesso arriva dopo), `ente_incassa` in `js/iscrizioni.js`. Gestionale: marchio, intestazione e «💶 Pagamenti» in `admin/enti.js`; galassia ed
  editor dei quiz in `admin/pacchetti.js`. Prove: `enti2_rls.mjs` (32), `quesiti_rls.mjs` (21), `enti2.mjs` (Chrome, 44).
- **Solo le galassie dell'ente** (v0.181.0, scelte dell'autore del 15/12/2026, `docs/universo.md` sezione 5): `galassieEnte()` in `js/enti.js` dà la
  lista delle galassie da offrire (null = nessun filtro): staff di Dextera (`tutti`) sempre tutto; sul dominio dell'ente (`EN.dom`) solo le sue, per
  tutti; altrimenti, per membri di enti validi e per referenti e collaboratori, l'unione delle galassie dei loro enti (`solo` di
  `dextera_miei_percorsi`, `20270112090000_dextera_enti_solo.sql`; col server di prima dagli enti di cui si è membri). Classi e iscrizioni non
  aggiungono galassie. `percorsiCat()` filtra con `offerta()`; `applyStudio()` apre la prima galassia dell'ente se quella scelta è fuori
  (`galassiaIniziale()`), senza cambiare `S.studio` (uscendo dall'ente torna). Si ricorda in `dextera-enti` (anche `solo`): vale offline; se
  l'accesso arriva dopo i dati salvati, `avvisa()` riapplica la scelta. Nomi delle galassie non offerte (classifiche, badge): `nomeGalassia()`.
  Prove: `enti_solo.mjs` (Chrome, 18) e `enti_solo_rls.mjs` (PGlite, 13) nelle note della sessione; in `enti2.mjs` il controllo «percorso completo:
  niente marchio» non vale più (un membro non apre il percorso completo).
- **Galassie gratuite, vetrina, catalogo di Dextera** (v0.192.0, rilascio 3 parte A, scelte dell'autore del 16/12/2026, `docs/universo.md` sezione 6;
  SQL `20270118090000_dextera_enti_vetrina.sql`). `dextera_enti`: `gratis` (galassie del catalogo aperte a tutti, anche non dell'ente),
  `gratis_ospiti` (di serie vero; falso = senza account sul dominio dell'ente non si vede nessuna galassia), `vetrina`, `vetrina_ospiti`,
  `vetrina_percorsi` (solo fra quelle dell'ente: `private.ente_vista`). `dextera_ente_dominio` dà `vista`; `dextera_miei_percorsi` mette le gratuite
  in `solo` e dà `vetrina`. Catalogo: `solo_enti` (non si offre nell'app madre, salvo a chi la vede) e `vetrina` (con il lucchetto nell'app madre);
  `private.nodo_campi`/`nodo_valido` riscritte (se si riapplica `20270104090000_dextera_enti.sql`, rieseguire questo). App: `vistaEnte()` in
  `js/enti.js` ({aperte, vetrina} o null; `galassieEnte()` = aperte), `vetrinaCat()` e `nessunaGalassia()` in `percorso.js`, `vetrinaHtml()` e
  `vuotoScreen()` («Accedi per iniziare» / «Nessun corso aperto per te») in `path.js`; Palestra e DexAtlante tornano alla Galassia quando non c'è
  nulla da aprire (`setTab`). Pulsanti della vetrina: eventi `dextera-login` e `dextera-iscrizioni` (Impostazioni → Iscrizioni e pagamenti) in
  `main.js`. Gestionale: «🌐 Cosa si vede» in `admin/enti.js` (`dextera_admin_ente_vista`, `_salva`, amministratori e segreteria), caselle in
  Universo (`admin/struttura.js`). Prove: `enti_vetrina.mjs` (Chrome, 17), `enti_vetrina_admin.mjs` (Chrome, 12), `enti_vetrina_rls.mjs` (PGlite, 22).
- **Gestionale: Universo separato dai contenuti** (v0.193.0, scelta dell'autore del 16/12/2026, `docs/universo.md` sezione 7). Menu: Panoramica ·
  **Universo** (🌌 Universo, 🏢 Enti, 🎓 Iscrizioni, 📦 Pacchetti) · **Contenuti** (🧭 Struttura, 📚 Studia, Revisioni, Segnalazioni, 🪐 DEX, Regole e badge) ·
  Persone · Comunicazione. `admin/universo.js` (solo amministratori): «🪐 Dextera · app madre» con le galassie del catalogo (`catalogoHtml()` in
  `admin/struttura.js`: in Dextera a chi, enti che la hanno e come, numeri; Nascondi, «A chi si offre…» = modulo dell'offerta `E.dove==='uni'`,
  contenuti in Struttura, battute di DEX con `V.dxScope0`) e «🏢 Enti» (comprate, gratuite, vetrina, senza account; «🌐 Cosa si vede…» e scheda
  dell'ente). Le scelte sulle galassie di Dextera restano nella bozza della struttura: l'Universo mostra quante sono e ha il suo «Pubblica…»
  (`bozzaCat()`). Struttura → «🌀 Galassie»: crea, elimina, nome e descrizione, contenuti; «🌌 A chi si offre →» (`ugo`). Cambio di sezione con
  `goTab(t,o)` in `admin/admin.js` (anche `{ente, sub, nuovo, scope}`). Scheda dell'ente in schede (`en.sub`, `esub`): Ente e contratto · Persone e
  classi · 🌐 Cosa si vede · 🎨 Marchio e app · 🧾 Incassi (le ultime tre per amministratori e segreteria, Incassi anche se l'ente incassa).
  v0.194.0: `V.back` (pila di {sezione, scorrimento, pulsante}; `goTab(t,{link,from})` aggiunge, il menu la svuota, `indietro()`, `backBar()`) e,
  nell'Universo, `enteBox()` per ente con `galassiaCard()` di `admin/struttura.js`.
  v0.195.0: `admin/offerta.js` (menu «A chi si offre» di un ente: `loadOfferta`, `offertaHtml(ente,{puo,dove})`, azioni `eoedit` `eocancel`
  `eotogli`, moduli `eoform`, `.eoosp`, `.eoadd`; stato `V.eof`, `V.eofEdit`) usato nella scheda dell'ente («🌐 Cosa si vede», ora anche per
  referente e collaboratore, che vede soltanto) e nel riquadro dell'ente dell'Universo; senza il file SQL resta il modulo della v0.192.0
  (`vistaHtml`). Catalogo: campo `ente` («Di chi è» in Struttura → Galassie); le galassie di un ente stanno nel suo riquadro, non tra quelle di
  Dextera (`catalogoHtml({senza})`), con «In Dextera…». «📄 Copia per un ente…» (`sxccopia`, `copiaSubmit` in `admin/struttura.js`): voce del
  catalogo nuova (`ente`, `solo_enti`), nodi del percorso copiati nella bozza con il nuovo ambito, galassia aggiunta all'ente; materie e domande
  restano quelle della mappa, comuni. App: `vistaEnte()` dà `{aperte, come, vetrina, testi}` (`come` = comprate «come in Dextera», aperte se il
  catalogo le apre), `percorsiCat`/`vetrinaCat` usano posizione e descrizione dell'ente (`conTesti`). Prove: `enti_offerta_rls.mjs` (PGlite, 34),
  `enti_offerta.mjs` (app, 9), `gestionale_offerta.mjs` (gestionale, 28) nelle note della sessione.
  Guida del gestionale riordinata come il menu (`GUIDA_V` 2: si rivede una volta). Prova: `gestionale_universo.mjs` (Chrome, 25) nelle note della
  sessione; in `enti.mjs` e `universo.mjs` (sessione dex-fase3) i controlli su membri nella prima scheda e «Nascondi» in Struttura non valgono più.
- **Dominio proprio: edu.aba2020.it** (15/12/2026, ente `aba2020`). Plesk del provider dell'ente: il sottodominio è una copia del repository
  (estensione Git di Plesk, branch `main`, aggiornamento a ogni push), non un proxy. Su quel Plesk Apache riserva `/icons/` alle sue icone
  (404 su `icons/icon-192.png` → il service worker non si installa): risolto con «Servi file statici direttamente da Nginx» nelle impostazioni
  Apache e nginx del sottodominio. Aggiunti anche: `https://edu.aba2020.it/**` nei Redirect URLs di Supabase, `edu.aba2020.it` negli hostname
  del widget Turnstile, `dominio` dell'ente nel gestionale, conteggio dei dispositivi dai domini degli enti (`20270113090000_dextera_conta_domini.sql`,
  applicato). Per il browser è un'altra app (installazione e dati locali separati da github.io).
- **(Superato in v0.186.2: cartella e `DOMINI` tolti, si usa il gestionale.)** **Nome e icona dell'app sul dominio dell'ente** (v0.183.0, scelta dell'autore): il manifest e le icone sono file fissi per dominio in
  `enti/<dominio>/` (`manifest.webmanifest` con `id`, `start_url` e `scope` "/", `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`,
  `apple-touch-icon.png`, `favicon.png`); il primo blocco di `js/marchio.js` (`DOMINI`) cambia in testa alla pagina i link del manifest,
  dell'icona e dell'icona di iPhone e il nome sotto l'icona (`apple-mobile-web-app-title`). Non sono in `APP_FILES`. Un dominio nuovo = cartella
  + riga in `DOMINI` (un rilascio). aba2020: icone dal logo positivo dell'ente su bianco (maskable con margine), favicon «edu» bianco su
  blu `#0b4a86`, nome «aba2020 – con Dextera», breve «aba2020». Chi aveva già installato da quel dominio vede il nome nuovo quando il browser
  ricontrolla il manifest (iPhone: reinstallare).
- **App installata dal gestionale e «Nascondi con Dextera»** (v0.184.0, 15/12/2026, richiesta dell'autore): nella scheda dell'ente
  (🏢 Enti, amministratori e segreteria) il riquadro «📱 App installata» (`appHtml()` in `admin/enti.js`): nome breve (max 15), icona
  (il gestionale prepara con un canvas l'icona 512×512 sul fondo scelto, «Dimensione dell'immagine nell'icona», la versione maskable
  con l'immagine al 56% e la favicon 64×64 con fondo colorato o trasparente; anteprima iPhone, Android a cerchio, scheda del browser),
  favicon facoltativa, casella «Nascondi "con Dextera"». File SQL `20270114090000_dextera_enti_app.sql`: colonne `app_breve`,
  `app_icona`, `app_icona_m`, `app_favicon`, `app_sfondo`, `senza_dextera` di `dextera_enti`; `dextera_admin_ente_app(_salva)` (segreteria);
  `dextera_ente_app(dominio)` per anon (solo enti validi); `private.ente_marchio` dà in più `breve`, `senza_dextera`, `app_icona`
  (se si riapplica `20270111090000`, rieseguire questo). Edge Function `supabase/functions/dextera-manifest` (index.ts e handler.ts, nessun import da _shared,
  «Verify JWT» spento; prove `deno test supabase/functions/dextera-manifest/handler.test.ts`): `?d=<dominio>` manifest con
  `start_url`/`scope` `https://<dominio>/`, `&f=icona|icona_m|favicon` le immagini dal database, dominio sconosciuto = manifest di Dextera,
  icona mancante = rinvio a `icons/` del dominio. `js/marchio.js`: sui domini degli enti (non github.io, non locale) se il marchio ha
  `app_icona` i link di manifest, favicon e apple-touch-icon vanno alla funzione (CSP: `manifest-src` e `img-src` con supabase.co),
  altrimenti restano quelli di Dextera (i file fissi di `DOMINI` per edu.aba2020.it sono stati tolti in v0.186.2); con
  `senza_dextera` titolo e schermata d'avvio senza «con Dextera». Ordine: app, file SQL, funzione pubblicata, e solo dopo si salva
  un'icona nel gestionale (con `app_icona` l'app chiede la funzione).
- **Anteprime e immagine della schermata d'accesso** (v0.185.0, 15/12/2026, richiesta dell'autore): il riquadro diventa «📱 App installata e
  schermata d'accesso»; ogni parte (icona, favicon, accesso) ha accanto l'anteprima di quella salvata, della bozza o di quella in uso ora (file
  fissi, tolti in v0.186.2, oppure Dextera). Immagine dell'accesso in positivo (su
  riquadro bianco) e in negativo (sul cielo), «Quale mostrare» se ci sono tutte e due (`accesso_usa`; senza scelta il negativo), anche larga
  (fino a 260×120, classe `gacc` in `css/style.css`); senza, restano i loghi del marchio. File SQL `20270115090000_dextera_enti_accesso.sql`:
  colonne `accesso_logo`, `accesso_logo_scuro`, `accesso_usa`; `private.ente_marchio` dà `accesso`, `accesso_scuro`, `accesso_usa`; le funzioni
  del gestionale le leggono e salvano (`private.ente_app_gestionale`; la funzione pubblica per il manifest non le dà).
- **Niente Dextera nel caricamento** (v0.186.0, 15/12/2026, richiesta dell'autore): sui domini degli enti, alla prima apertura (nessun marchio
  salvato), `js/marchio.js` mette la classe `dexattesa` su `<html>`: logo, nome, frase ed elenco dei punti di Dextera nascosti finché
  arriva la risposta di `dextera_ente_dominio` (anche «nessun ente») o per 8 s. Spunta del gestionale «Nascondi Dextera nel caricamento e
  nell'accesso» (colonna `avvio_neutro`, file SQL `20270116090000_dextera_enti_avvio.sql`, nel marchio): classe `dexneutro`, niente pianeta di
  Dextera ed elenco «Un universo… DexAtlante…»; restano nome e logo dell'ente. La versione («alpha 0.x») resta sempre, anche nella
  schermata d'accesso in fondo (v0.186.1, richiesta dell'autore; prima si vedeva solo durante il caricamento). Regole in fondo alla parte del marchio di
  `css/style.css`. v0.186.2: le classi `marchio` e `dexneutro` e il titolo si mettono subito in testa alla pagina (`applica()`), con `dexpre`
  che nasconde logo, nome e frase di Dextera fino a `dom()`: prima comparivano per un attimo sul telefono. «Nascondi con Dextera» (`senza_dextera`) resta a parte: titolo, scritta sotto il nome, nome dell'app installata.

## Pacchetti di contenuto (v0.154.0, file SQL `20261221090000_dextera_pacchetti.sql`)
Dal gestionale si aggiungono giochi ed esercizi alla Palestra senza un rilascio dell'app (decisione dell'autore del 14/12/2026, «Sì, rilascio 1»;
formato e motivi in `docs/pacchetti.md`). Un pacchetto è un `dextera-pack.json` (formato 1, id, versione semver, tipo, titolo, licenza, attività) più
immagini. **Solo dati, mai codice**: le attività usano i motori dell'app (`quiz`, `trova`, `caso`); un motore sconosciuto fa ignorare il pacchetto.
- Validatore unico `js/pacchetto.js` (app, gestionale e prove `docs/pacchetti.test.mjs`); il server ricontrolla con `private.pacchetto_valido`.
- App: `js/pacchetti.js` (elenco con `dextera_pacchetti()` in `loadContent()`, 1,5 s, copia in `dextera-pacchetti`; immagini in Cache Storage
  `dextera-pk-<id>-<versione>` con sha256), tessere in Palestra (`pkSecs()` in `game.js`, `startPack()` in `lezione.js`), chiavi `q.pk.…`,
  coda `module: 'pacchetto'`. Le immagini si leggono dall'archivio pubblico di Supabase; nessun cambio della CSP dell'app.
- Gestionale: `admin/pacchetti.js`, sezione «📦 Pacchetti» (solo amministratori; `img-src` del gestionale con `blob:` per l'anteprima). Una versione
  pubblicata non cambia mai: per correggere si carica una versione più alta.
- Solo amministratori caricano; pacchetti tutti liberi (nessun prodotto né accesso).
- Rilascio 2 (v0.155.0, file SQL `20261222090000_dextera_pacchetti_3d.sql`): tipo `modello3d` (un `.glb` ≤ 3 MB con il significato delle parti) che
  diventa uno strato in DexAtlante («📦 Dai pacchetti», `pkModels()` in `atlante.js`, parti sotto il nome `pk:<id>:<parte>`); l'atlante legge il modello
  dalla cache del pacchetto o lo fa scaricare all'app (`pkneed`/`pkready`, `pkScarica()`), senza toccare la sua CSP. Motore `trova3d` (serie `ossa`,
  `muscoli`, `reperi` dell'atlante o `modello`; `play3dPk()` in `ui.js`, set `modello` e `pkPool()` nell'atlante). Apparati a sé dai pacchetti: rimandati.

## Tour e guida (v0.119.0, nessun SQL)
Chiesto dall'autore (02/12/2026), forma scelta da lui: fumetti sulle parti vere dell'interfaccia con lo sfondo scurito (non schede a tutto schermo).
- Motore `js/guida.js` (in `APP_FILES`, senza dipendenze, lo stile lo aggiunge da sé con `<style id="dxt-css">`, colori `--card`/`--ink`/`--acc`
  di app e gestionale): `startTour({steps, onEnd, label, fallback})`, passo `{ic, t, x, el, before, round}`; elemento mancante o non visibile =
  scheda al centro. Buco illuminato con l'anello dorato (`.dxt-hole`, ombra enorme che scurisce il resto), fumetto sotto o sopra con la freccia,
  dentro lo schermo con 16 px di margine. Finestra modale: il resto della pagina è `inert`, fuoco sul titolo a ogni passo, Tab resta nel
  fumetto, Esc chiude (= Salta), frecce ← →; alla fine il fuoco torna dove era o su `fallback()`; con «riduci movimento» niente animazioni.
- **App** (`js/tour.js`, 12 passi: benvenuto, foto con l'anello, 🔥⭐, 🔔, 🎵, ⚙️, le 4 schede, Ripasso del giorno, «Continua»): parte una volta
  (`autoTour()` da `main.js`, controllo ogni 1,5 s, due volte di fila libero) solo con la schermata di avvio chiusa, i contenuti caricati, la
  scheda Percorso aperta, senza lezione o allenamento (`app.L`, `app.Lp`), senza «Cosa studi?» e senza finestre aperte. Anche chi usava già
  l'app lo vede una volta. Stato in `dextera-tour` {v, t, come}; `VER` in `tour.js` +1 = il tour torna una volta. ⚙️ → Aiuto → «🧭 Rivedi il
  tour» (apre la scheda Percorso e lo fa ripartire).
- **Gestionale** (`admin/admin.js`, sezione «guida a fumetti»): 14 passi sulle voci del menu (Domande e casi dentro Struttura), 2 per un docente
  («Le mie classi»); alla prima apertura (`autoGuida()`), poi «❓ Guida» in fondo al menu. Sul telefono apre il menu e alla fine lo rimette com'era.
  Stato in `dextera-guida-admin` / `dextera-guida-docente`.
- Prove in Chrome headless: il tour compare sopra l'app e rende `inert` il resto, quindi ogni prova (salvo `tour.mjs`) dopo `Page.enable`
  aggiunge uno script che a ogni caricamento mette `dextera-tour`, `dextera-guida-admin` e `dextera-guida-docente` a `{"v":1}` se mancano
  (aggiunto alle 53 prove delle note delle sessioni il 02/12/2026). Nelle prove nuove fare lo stesso.
- Prova: `tour.mjs` (note delle sessioni, Chrome headless con un finto Supabase, 63 controlli). Non provato su un iPhone vero.

## Gestionale nuovo (v0.118.0, file SQL `20261210090000_dextera_gestionale2.sql`)
Scelte dell'autore (02/12/2026): cruscotto, elenco degli utenti con filtri e CSV, registro delle attività, classi con docenti, conteggio
delle persone senza account e delle installazioni; casate assegnate dall'amministratore (una o più persone, a una casata scelta o a caso
in modo equilibrato) con la casella «Blocca il cambio fino alla fine della stagione» scelta ogni volta; stagioni con inizio e durata decisi
nel gestionale, e nei giorni senza una stagione decisa si torna al mese; gestionale riorganizzato (menu laterale sul computer, menu a
scomparsa sul telefono, colori dell'app chiari e scuri, WCAG 2.1 AA, niente scorrimento di lato a 375 px).
- **Pagina** (`admin/index.html`, `admin/admin.js`, sezioni nuove in `admin/lms.js`): menu `#nav` in quattro gruppi (Panoramica: Cruscotto;
  Persone: Utenti, Classi, Casate, Stagioni; Contenuti: Segnalazioni, Revisioni, Struttura, Studia, Regole e badge; Comunicazione: Messaggi,
  Registro), pulsanti `data-a="tab" data-v=…` con `aria-pressed` e `aria-current`; sotto i 900 px il pulsante «☰ Menu · sezione» (`.mbar`,
  `aria-expanded`). Si apre sul Cruscotto; senza il file nuovo (il cruscotto non risponde) su Utenti come prima e le sezioni nuove dicono
  quale file manca. Prova del file: `probeG2()` (`V.g2`).
- **Cruscotto** (`dextera_admin_cruscotto()`): iscritti, nuovi, attivi (oggi, 7, 30 giorni), passi fatti, satelliti accesi ed esami, numeri di
  segnalazioni, revisioni e classi; dispositivi (anche senza account) e installati; quattro grafici a barre di 30 giorni (CSS, con testo
  alternativo e la tabella dei giorni); percorsi (scelti, con progressi, XP).
- **Conteggio anonimo** (`js/uso.js`, in `APP_FILES`): una volta al giorno con la rete l'app chiama `dextera_conta()` (anche senza account) con
  un numero a caso del dispositivo, installata sì/no, account sì/no, piattaforma, versione. Stato in `dextera-uso` {id, giorno, no}; si
  spegne da Impostazioni → Privacy e dati («Conta questo dispositivo nelle statistiche anonime»). Tabelle `dextera_dispositivi` (un dispositivo,
  cancellato dopo 400 giorni) e `dextera_uso` (totali per giorno). Le app più vecchie non contano: i numeri partono dalla 0.118.0.
- **Utenti** (`dextera_admin_utenti(p)`): filtri nome/email/id, percorso, attività, ruolo, casata (anche «senza casata»), classe, data
  d'iscrizione, account in cancellazione, ordine; 100 alla volta («Mostra altre»); caselle per selezionare; con la selezione «Assegna
  casata…» e «Metti in una classe…»; «Esporta CSV» (tutti quelli del filtro, a blocchi di 1000; punto e virgola, BOM per Excel). La scheda della
  persona è quella di prima.
- **Casate**: per ogni ambito (casate grandi `app`, `base`, percorsi) membri, punti della stagione e bloccati; «Membri» con chi l'ha assegnata
  e «Sblocca»; «Assegna i N senza casata…». `dextera_admin_casata_assegna(ids, ambito, casata|null = a caso, blocca, senza)`: a caso = la
  casata con meno membri (ricontati a ogni persona). Colonne nuove in `constellation_members` e `dextera_casate`: `scelta_il` (cambio fatto
  dalla persona: conta per «una volta per stagione»), `assegnata_da`/`assegnata_il`, `bloccata_fino`; `cambiata_il` resta l'ultimo cambio di
  qualsiasi tipo (divide i punti con `precedente`). I trigger riconoscono l'amministratore dal GUC `dextera.casata_admin`. Hint `dextera_bloccata`.
  Nell'app `canChange()`/`blockedUntil()` in `flotta.js`, riga «🔒 fino al …» nella Flotta; la persona riceve una notifica.
- **Stagioni**: tabella `dextera_stagioni` (nome, inizio, fine, date del voto). id = `AAAA-MM` se comincia il primo del mese, altrimenti
  `AAAA-MM-GG` (l'ordine del testo è l'ordine delle date). I giorni non coperti vanno alla stagione del mese (o alla parte libera del
  mese). `private.stagione_al(giorno)` decide; `season_scores` si ricontano da `fleet_days` (`private.riconta_stagioni()`); pg_cron ogni notte
  chiude le stagioni finite (`admin.chiudi_stagione()`). Regole: una stagione nuova comincia da oggi in poi; di una cominciata si cambiano nome,
  fine (non prima di oggi) e date del voto; niente sovrapposizioni; al massimo 400 giorni. Voto di capo e vice: le date della stagione, senza
  date i primi 7 giorni (resta `dextera_voto_finestre`). App: `dextera_stagione()` letta da `loadSeason()` in `flotta.js`, copia in
  `dextera-stagione`; senza il file si torna al mese. Testi della Flotta e dei gruppi: «stagione» invece di «mese».
- **Classi**: `dextera_classi` (nome, percorso, descrizione, codice di 6 caratteri senza 0, 1, I, O, archiviata), `dextera_classe_docenti`,
  `dextera_classe_studenti`. L'amministratore le crea, cambia codice, aggiunge docenti e studenti (dalla ricerca o dalla selezione di Utenti);
  lo studente entra con il codice da Impostazioni → «Classi» (`js/classi.js`, al massimo 10 classi) ed esce quando vuole. Avanzamento:
  `dextera_classe(id)` (studenti con XP, serie, ultima attività, nodi del percorso; mai le email) e la pagina conta i satelliti accesi sui
  satelliti del file del percorso, con il CSV della classe. **Un docente che non è amministratore** (con almeno una classe) apre `admin/` e vede
  solo «Le mie classi» (`V.teacher`), può togliere uno studente (`dextera_classe_togli`).
- **Registro** (`dextera_admin_registro(tipo, prima, limite)`): azioni nuove in `dextera_registro` (casate, stagioni, classi, scritte da
  `private.registra()`) più quelle già salvate altrove (azzeramenti, accesso, regole, struttura, messaggi, revisioni, segnalazioni, ruoli);
  filtro per tipo e «Mostra le precedenti».
- Privacy: righe nuove in `privacy.html` (classi, casata assegnata e registro, statistiche anonime); «Scarica i miei dati» ha `classi` e
  `statistiche_anonime`.
- Prove (note delle sessioni): `gestionale2_rls.mjs` (PGlite, 93) e `gestionale2.mjs` (Chrome headless con un finto Supabase, 95: cruscotto,
  menu sul telefono e sul computer, utenti con filtri, selezione e CSV, casate e blocco, stagioni, classi, registro, tema scuro, file mancante,
  docente, utente normale, conteggio anonimo e interruttore, classi nelle impostazioni, stagioni della Flotta, 375 px, dati di BodyMania intatti).

- Conteggio più vero (v0.122.0, `20261213090000_dextera_conta_vera.sql`, 02/12/2026): il primo giorno il cruscotto mostrava 107 dispositivi,
  quasi tutti prove (browser in locale e automatici). `dextera_conta` conta solo con l'intestazione `Origin: https://alefiumi.github.io`;
  `js/uso.js` non manda niente da localhost né con `navigator.webdriver`, e manda la versione senza la «v» (prima era sempre vuota).
  Pulsanti «Azzera il conteggio di oggi» e «Azzera tutto il conteggio» nel riquadro Dispositivi (`dextera_admin_azzera_dispositivi(p_da)`,
  nel registro come «Conteggio dei dispositivi azzerato»; i dispositivi già contati quel giorno si ricontano dal giorno dopo) e la spiegazione
  «Quanto sono precisi questi numeri?». Nel riquadro, «iPhone 6» voleva dire 6 iPhone: ora «6 iPhone e iPad».

## Mappa del percorso (`content/mappa.json`)
Corso → 4 pianeti → 17 satelliti (con `ordine` della specifica) → 6 passi (`ossa`, `reperi`, `muscoli`, `connessioni`, `funzione`,
`progetto`). Ogni passo ha `strutture` (id di `content/corpo.json`: `o.<osso>` e muscoli; reperi `r.<slug del nome inglese>`), `aspetto`,
`domande`, `giochi`; `non_3d`/`solo_2d`/`solo_3d` dicono cosa manca in un'atlante; `salta: true` per i passi vuoti (Cranio: passi 3–5).
È un file di dati scritto una volta e poi corretto a mano (non lo genera `testi.py`, che però controlla che ogni id esista e che ogni
osso e muscolo del 2D stia in almeno un satellite). Reperi: solo quelli visibili da fuori (`visibili.json`); sulle ossa condivise tra più
satelliti la divisione per posizione sta in `divisione_reperi` (confermata dall'autore, con il motivo di ogni repere).
L'app la carica in `app.MAPPA` (elencata in `files` di `content/index.json`); la scheda Percorso per ora elenca pianeti e satelliti.

## Pagina di revisione (`revisione/`)
`revisione/index.html` e `revisione.js`: pagina a sé, senza account, per i docenti. Legge `testi/*.json` e `content/mappa.json` dalla
rete (non è nella cache offline) e mostra ogni dato con fonte e stato, diviso per satellite (più encefalo e nervi, altri dati e
correzioni alla fonte). Filtri per satellite, stato, fonte, testo e «solo da segnare»; avanzamento per satellite; Stampa; «Vedi
nell'atlante» apre `atlante/index.html?vedi=<ref>` (muscolo, repere o osso; per il resto la ricerca). Il docente segna Giusto/Sbagliato
e scrive correzione e nota: tutto resta nel browser (`dextera-revisione`) finché non esporta il CSV (punto e virgola, con BOM per Excel;
colonne id, tipo, voce, campo, valore, fonte, stato, esito, correzione, nota, revisore, data; gli elenchi con ` | `).
Casi clinici di neurologia: voce «Casi clinici di neurologia» (`#casin`, `CASIN` in `revisione.js`) nel filtro e nell'avanzamento, con i 14
casi divisi per satellite (campo `satellite` del caso); non compare in «Tutti», dove i casi stanno già sotto i loro satelliti. Ogni caso
ha sopra i suoi dati il riquadro «Come lo vede lo studente» (`casoHtml()`: struttura del corso, indizi in ordine, opzioni con la giusta
segnata, spiegazione; con una correzione scritta mostra il caso corretto), gli avvisi se la risposta non è tra le opzioni o ci sono
opzioni ripetute, e «Segna giusti i dati ancora da segnare». Gli id esportati restano `caso.neuro.<n>.<campo>`.
`python3 atlante/build/importa_revisione.py risposte.csv` mostra le differenze; con `--applica` scrive `testi/` (giusto → verificato,
correzione → fonte docente e stato corretto, valore di prima in `verifica.prima`; sbagliato senza correzione → segnalato), aumenta la
`version` dei file toccati e rilancia `testi.py`. Salta le righe il cui valore è cambiato dopo l'esportazione. `--senza-nomi` non salva
il nome del docente. I file di `testi/` si riscrivono sempre con `testi.scrivi_file()` (una riga per dato).

## Storia (da BodyMania)
Ereditato da BodyMania e già fatto: contenuti JSON versionati e moduli JS, PWA con controllo delle versioni, schema
Supabase (`supabase/migrations/`, quello che usa BodyMania), login con email e password (Google da attivare),
profilo, sincronizzazione con coda locale, amici e classifiche (scheda Flotta: una sola amicizia per coppia, ultima
classifica in `dextera-social` per vederla offline), 20 badge. I file SQL di `supabase/migrations/` sono quelli di
BodyMania: Dextera non li cambia; le tabelle nuove avranno file nuovi, che l'autore applica a mano.
Idee rimandate da BodyMania: livello tendini e legamenti, puzzle a strati, sfida a tempo, duello 1 contro 1.

## Modello dati (tabelle di BodyMania, in comune)
- `profiles` (id = utente, username, xp, serie di giorni)
- `friendships` (user_id, friend_id, stato: in attesa / accettata)
- `game_results` (id generato dal client, user_id, modulo, modalità, punteggio, totale, xp, giocata_il)
- `mastery` (user_id, item_id, livello 0–3, aggiornato_il)
- `badge_classes` (id, nome, descrizione, criterio, immagine)
- `badge_assertions` (id, user_id, badge_id, assegnato_il)
- Viste: classifica globale e classifica amici.

## Blindatura (02/12/2026, file SQL `20261211090000_dextera_blindatura.sql`)
Chiesta dall'autore perché l'app si sta diffondendo (scuole interessate a una versione propria): chiude gli avvisi del Security Advisor.
- Funzioni security definer (avvisi 0028/0029): stanno tutte nello schema `interno` (non esposto: non si chiamano con `/rest/v1/rpc`).
  In `public` resta una funzione ponte con lo stesso nome, argomenti (nomi e predefiniti), volatilità e permessi, `security invoker`,
  che chiama quella di `interno`. App, gestionale, revisione e BodyMania non cambiano. I controlli (auth.uid(), `private.solo_admin()`)
  restano nelle funzioni spostate. Su Supabase una funzione nuova in `public` riceve da sola EXECUTE per anon, authenticated e
  service_role: il file li toglie e ridà solo quelli dell'originale.
- **Regola**: dopo ogni file SQL che crea o ricrea una funzione security definer in `public`, rieseguire la blindatura (si può
  rieseguire); oppure scrivere le funzioni nuove direttamente in `interno` con la funzione ponte in `public` e i permessi giusti.
- Tabelle con RLS e senza regole (avviso 0008): regola `nessun_accesso_diretto` che nega tutto (comportamento uguale a prima).
- `dextera_conta` (chiamabile senza account): al massimo 1000 dispositivi nuovi al giorno, oltre non conta (prima con curl si
  potevano aggiungere righe senza limite).
- `revisione/index.html`: Content-Security-Policy come l'app, tema da `js/tema.js` invece dello script in linea.
- Prove: PGlite (`blind_rls.mjs` nelle note della sessione, 22 prove: nessuna definer in public, firme e permessi uguali, anon fuori
  dal cruscotto, tetto, file rieseguibile anche dopo aver riapplicato `gestionale2`) e due prove sul database vero dentro
  `begin … rollback` (permessi identici su 80 funzioni; chiamate da anonimo e da iscritto non amministratore).
- Controllo anti-robot (v0.120.0): Cloudflare Turnstile, widget «Managed» per `alefiumi.github.io` (vale anche per BodyMania, stesso
  progetto Supabase). `js/captcha.js`: `captcha()` scarica la libreria la prima volta, chiede un gettone nuovo a ogni chiamata (di
  solito invisibile; se Cloudflare vuole un tocco compare un riquadro al centro) e lo passa come `captchaToken` a ogni chiamata di
  Supabase Auth con email: accesso, registrazione, password dimenticata, reinvio della conferma, verifica della password attuale
  e del vecchio account (account.js), accesso e invio delle email del gestionale (admin.js), accesso della revisione. Google non
  lo usa. Chiave del sito in `config.js` (`TURNSTILE_KEY`), chiave segreta solo nel pannello di Supabase (Authentication → Attack
  Protection). CSP di app, gestionale e revisione con `https://challenges.cloudflare.com` in `script-src` e `frame-src`.
  In locale si usa la chiave di prova di Cloudflare (passa sempre): Supabase con il CAPTCHA acceso la rifiuta («Controllo anti-robot
  non riuscito»), quindi in locale l'accesso con email si prova solo col CAPTCHA spento. Cloudflare dichiarato in `privacy.html`.
  **Ordine**: il CAPTCHA su Supabase si accende solo quando Dextera e BodyMania con il widget sono online (prima nessuno entra con
  email e password). Online il 02/12/2026 con il CAPTCHA acceso su Supabase: l'autore ha provato l'accesso con email e password, funziona.
- Non si sistemano da SQL: protezione dalle password trapelate (solo piano Pro, l'autore per ora non lo prende). Limiti di
  frequenza dell'accesso lasciati a 30 ogni 5 minuti; MFA attiva sull'account Supabase dell'autore. Verifica in due passaggi
  degli amministratori dell'app: vedi «Verifica in due passaggi».

## Verifica in due passaggi (v0.121.0, file SQL `20261212090000_dextera_mfa.sql`, 02/12/2026)
- Un account in `dextera_admin` ha i poteri da amministratore solo con la sessione a livello `aal2` (codice di 6 cifre di un'app di
  autenticazione, TOTP di Supabase Auth, gratuito). Server: `private.e_admin(u)` vale solo con `aal2` quando `u` è chi chiama (per gli
  altri utenti, pg_cron e SQL Editor non cambia); `private.solo_admin()` risponde «serve la verifica in due passaggi» (hint
  `dextera_mfa`). Così tutti i controlli (gestionale, moderazione nell'app, `admin` in `dextera_gruppi`, docente di ogni classe)
  passano da lì. Restano i poteri da revisore di `staff_role` (proporre correzioni, contenuti a pagamento).
- `dextera_mfa_stato()` (in `interno` con la funzione ponte, solo iscritti): `{admin, aal}`.
- Gestionale (`gate()`, `showMfa()`, `mfaSubmit()` in `admin/admin.js`): dopo l'accesso, se è amministratore senza `aal2`, chiede il codice;
  la prima volta attiva la verifica (QR codificato da noi, link `otpauth://` per chi è sul telefono, chiave scritta) e toglie le
  attivazioni lasciate a metà. Senza il file SQL va avanti come prima. Sessione `dextera-auth` condivisa con app e revisione.
- App: nelle Impostazioni l'amministratore senza verifica vede comunque «Apri il gestionale» con la spiegazione (`adminLink()` in
  `js/impostazioni.js`); il «Controllo dei contenuti» compare dopo il codice, riaprendo l'app.
- Telefono perso: SQL Editor, `select admin.azzera_mfa('email');` (toglie i fattori; al prossimo accesso si riattiva).
- Prove: database vero in `begin … rollback` (aal1: cruscotto e moderazione bloccati, `admin` falso; aal2: tutto aperto; non
  amministratore con aal2 bloccato; anonimo fuori da `dextera_mfa_stato`); gestionale con un finto Supabase nel browser (attivazione,
  codice sbagliato, codice giusto → cruscotto; accesso successivo con il solo codice). Il 02/12/2026 l'autore l'ha attivata con un'app
  di autenticazione vera ed è entrato nel cruscotto.

## Privacy (GDPR) e sicurezza (19/11/2026)
- Database: righe dei profili visibili agli iscritti solo se attivi (o il proprio), colonne leggibili solo id, nome utente, foto,
  XP, serie, `last_day`, `deleted_at` (grant per colonna, `20261120090000_viste_senza_definer.sql`); le viste `leaderboard`,
  `leaderboard_friends`, `public_profiles` sono `security_invoker` (niente avviso critico del Security Advisor); il proprio
  profilo completo si legge con `my_profile()` (`ownProfile()` in `account.js`, con ripiego sulla tabella). Email solo in `auth.users` (mai leggibile dall'app: la vedono gli amministratori
  del progetto nel pannello di Supabase). Colonne modificabili del profilo elencate nel `grant update`; nelle amicizie si cambia
  solo `status` (prima chi riceveva una richiesta poteva cambiare `user_id`); badge visibili solo a chi li ha; limiti su lunghezze,
  XP e formato della foto (JPEG/PNG/WebP base64). Nessun ruolo di amministratore nelle tabelle.
  Cancellazione in due tempi (`20261119120000_cancellazione_ripristino.sql`): `delete_my_account()` mette `profiles.deleted_at`,
  blocca l'accesso (`auth.users.banned_until`), chiude le sessioni, toglie l'account da viste e amicizie; dopo 30 giorni
  `admin.pulisci_cancellati()` (pg_cron ogni notte) cancella `auth.users` e a cascata tutto il resto. Schema `admin` (non esposto,
  solo SQL Editor): vista `account_in_cancellazione`, `ripristina_account(email)`, `cancella_definitivamente(email)`.
  Richieste di amicizia solo verso profili di `public_profiles` (attivi e con nome).
  Nelle regole `(select auth.uid())` invece di `auth.uid()` (calcolato una volta per richiesta: avvisi del Performance Advisor,
  `20261120100000_prestazioni_rls.sql`, con indici su `friendships.friend_id` e `badge_assertions.badge_id`).
  Il trigger che crea il profilo alla registrazione usa `private.nuovo_profilo()` (schema non esposto,
  `20261120110000_trigger_privato.sql`). Restano due avvisi voluti del Security Advisor: `delete_my_account()` e `my_profile()`
  sono security definer chiamabili dagli iscritti (servono all'app e agiscono solo su chi le chiama).
  Le regole sono state provate su PostgreSQL 16 con un finto schema `auth` (utenti A, B, C che provano a leggere e scrivere i dati
  altrui): da rifare se si cambiano le policy.
- App: l'app non scrive SQL (PostgREST passa i valori come parametri); gli id che finiscono in un filtro `.or()` passano da
  `UUID` in `social.js`; tutto il testo degli utenti passa da `esc()`. Content-Security-Policy in `<meta>` di `index.html`,
  `atlante/index.html`, `privacy.html` e `termini.html`: niente script in linea (tema in `js/tema.js`, pagina dell'atlante in `atlante/pagina.js`),
  solo la mappa degli import dell'atlante con l'impronta sha256 (se la cambi, ricalcola l'impronta), rete solo verso Supabase.
- Informativa: `privacy.html` (titolare Alessandro Fiumicelli, dati su Supabase in UE, Parigi). Termini di servizio: `termini.html`
  (uso solo per studio, contenuti dell'AI da verificare, regole di comportamento, licenze, responsabilità); accettati con la
  stessa spunta della registrazione (`terms_v` nei metadati) e con l'avviso sotto "Accedi con Google".
  Registrazione con spunta obbligatoria (informativa letta, almeno 14 anni) e versione `PRIVACY_V` salvata nei metadati
  dell'utente; per Google un avviso sotto il pulsante. Impostazioni (⚙️) → "Privacy e dati": scarica i miei dati (JSON con dispositivo e
  server, `myData()`), cancella i dati da questo dispositivo, elimina l'account. Password di almeno 8 caratteri nell'app.

## Da fare (richieste dell'autore del 15/12/2026, non ancora iniziate)
Nell'ordine in cui le ha scritte l'autore; la priorità dichiarata è sui giochi del percorso LUISS (ultimo punto).
- **Distribuzioni per gli enti su branch separati**: un branch per ente (come le versioni di un software), con gli aggiornamenti di `main` portati
  anche lì. L'autore non è sicuro che sia una buona idea: prima di farlo valutare pro e contro e come tenere allineati i branch (merge o rebase
  da `main`, cosa può essere diverso per ente). Oggi un ente si personalizza dal gestionale (marchio, app installata, galassie) con un solo codice.
- **Centro di gestione con il fumetto di DEX**: punto centrale dell'app, assistente a tutto tondo. Dal fumetto di DEX sulla mappa, con uno swipe
  stile selettore a ruota (come quello dei videogiochi MOBA per i segnali sulla mappa), si scelgono consigli, aiuto, chat, lezioni, notifiche ecc.
- **Privacy e regolamento per ente**: informativa e regole specifiche per ogni ente, oltre a quelle di Dextera. (L'accettazione di quelle di
  Dextera è stata verificata e corretta nella v0.221.0.)
- **Giochi su computer con l'impostazione delle domande di anatomia**: nel percorso e nella Palestra alcuni giochi su computer hanno ancora la
  disposizione da telefono. Standard su computer: a sinistra quello che si deve guardare (modello 3D, immagine, grafico, formula da completare…),
  a destra la domanda con le opzioni, come nelle domande di anatomia.
- **Completare i giochi da inserire nell'app**, con priorità ai giochi per il percorso LUISS.

## Vincoli
- Nel frontend va solo la chiave pubblica di Supabase. La chiave `service_role` non entra mai
  nel repository né nel codice del browser.
- I punteggi sono calcolati sul dispositivo, quindi falsificabili: accettato per l'uso tra amici.
- Testi anatomici, casi clinici e disegni sono stati scritti dall'AI a memoria: sono da verificare
  su un atlante o con un professionista. Non presentarli come fonte validata.
- Lingua dell'interfaccia e dei contenuti: italiano.
