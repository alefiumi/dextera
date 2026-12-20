# Capire prima di memorizzare: piano a fasi

Scritto il 19/12/2026 dalla sessione di codice. La specifica è in [`avvio.md`](avvio.md) e nel paragrafo «Capire prima di memorizzare
(deciso il 19/12/2026)» della specifica per il codice. L'autore ha chiesto di andare avanti senza aspettare l'approvazione del piano:
le fasi 1–3 sono fatte qui, una versione per fase, senza commit. Le fasi 4–6 restano da fare.

Regole che valgono per tutte le fasi: XP e serie solo dalle risposte giuste; la conferma «ci ero riuscito» non dà XP né cambia la
maestria; tutto si spegne e si regola dal gestionale; offline-first; mai il nome «P.A.V.» (si dice «immagini assurde»); RLS su ogni
tabella; SQL applicato dall'autore dopo la pubblicazione, con l'app che funziona prima e dopo.

## Fase 1 · «Prova a ricostruirlo a mente» (v0.272.0, niente SQL)

Dove si chiede di ricostruire a mente e poi si conferma da sé:

1. **Ripasso** (Ripasso del giorno, «Ripassa questo satellite», richiami). Un quesito che nel ripasso arriva come scelta (non ha una
   risposta scritta) prima mostra solo la domanda: «🧠 Prova a ricostruire la risposta a mente», pulsante «Mostra le risposte». Poi si
   risponde come sempre (XP e maestria solo dalla risposta giusta). Dopo la soluzione: «A mente ci eri arrivato?» · Sì · In parte · No.
   Le strutture (tocco, nome) sono già richiamo attivo: lì non cambia niente.
2. **Lezioni, quiz, Palestra** («dove ha senso»): lo stesso passo prima di un quesito a scelta già visto (maestria ≥ 1), mai nelle
   domande a tempo (passo dei quesiti del test, esame del pianeta) né nelle prove intere, nelle sfide e nei pacchetti.
3. **«Leggi e guarda»**: con il satellite già letto c'è «🧠 Ricostruisci a mente». Il carosello mostra di ogni scheda di testo solo
   il titolo e «Prova a ricostruirla a mente»; «Mostra la scheda», poi «Ci eri riuscito?» · Sì · In parte · No. Video e domande come
   sempre.

Dati: l'ultima autovalutazione per voce in `S.mente {chiave: {e: 'si'|'parte'|'no', t}}` (solo sul dispositivo), ogni conferma nel
registro (`traccia`, verbo `risposto`, attività `mente`, `risultato.autovalutazione`). Interruttori in `regole.json → ricostruisci`
(`ripasso`, `lezioni`, `schede`: 1 acceso, 0 spento), modificabili da «Regole e badge». Prove: `tests/unit/mente.test.mjs` (regola di
quando si chiede), browser a 375×812 e 1280×800.

## Fase 2 · Voci «dato da ricordare» (v0.273.0, SQL `20270303100000_dextera_dati_ricordare.sql`)

- Quesiti e domande: campo `dr` (`nome`, `data`, `sigla`, `formula`, `elenco`; assente = non è un dato da ricordare). Gestionale:
  nell'editor dei quesiti «È un dato da ricordare (senza una logica da capire)» con il tipo. File: `dato` nella voce di `testi/` →
  `dr` in `content/` (`testi.py`), riportato da `importa_struttura.py`.
- Strutture dei passi dell'anatomia (le «voci»): campo `ricordare` del passo nella mappa (`true` = tutte, oppure l'elenco degli id).
  Gestionale: nel modulo del passo «Le strutture di questo passo sono dati da ricordare».
- App: `P.datoDaRicordare(sid, ps)`; nella soluzione di un dato da ricordare la riga «🧩 Dato da ricordare: qui serve la memoria, non
  la logica».
- SQL: `private.nodo_campi` con `dr` (domande) e `ricordare` (passo), controllo `private.dato_ricordare_ok` dentro
  `private.nodo_valido`. Senza il file il gestionale dice quale file manca.

## Fase 3 · Immagine dello studente (v0.274.0, SQL `20270303110000_dextera_immagini.sql`)

- Tabella `dextera_immagini` (`user_id`, `voce` = chiave della maestria, `testo` ≤ 500, `aggiornata_il`), RLS: si legge, si scrive e si
  cancella solo la propria riga; si cancella con l'account (`on delete cascade`).
- App (`js/immagini.js`): `S.imm {voce: {t, s, u}}` sul dispositivo (funziona offline), invio con la sincronizzazione (vince la modifica
  più recente), senza il file SQL resta sul telefono. Nella soluzione di un dato da ricordare: «🎨 La tua immagine» (scrivi, modifica,
  cancella). Nel ripasso, dopo una risposta sbagliata su un dato da ricordare con l'immagine: l'immagine torna davanti con «Rendila più
  assurda e vivida» e il pulsante per riscriverla. Nessun XP.
- «Scarica i miei dati»: `account.immagini_per_ricordare` e `dispositivo.immagini`. `privacy.html`: una riga nuova (testo personale,
  lo vede solo lo studente).

## Fasi dopo (non fatte)

4. «Spiegalo con parole tue»: campo facoltativo prima della soluzione, senza XP.
5. Sfide «Immagine assurda» e «Spiegalo a un bambino»: senza cronometro o con un cronometro facoltativo, senza XP, verificate dal
   ripasso dei giorni dopo.
6. Nomi della padronanza nell'interfaccia: grigio (0), bronzo (1), argento (2), oro (3); dati invariati; esame del pianeta 16 su 20.
