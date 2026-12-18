# Gamification degli enti, gamification del Corso Standard ABA e tracciamento delle risposte: piano

Richiesta dell'autore del 18/12/2026, dopo aver importato e pubblicato la galassia `aba-test-docente`. Scelte dell'autore (stesso giorno):
- risposte e contenuti dello studente **anonimizzati dopo 1 anno di inattività**: non si sa più di chi sono, restano come base per lo
  studio del metodo;
- le risposte una per una le vedono lo studente («Scarica i miei dati»), lo **staff dell'ente** (solo i suoi studenti) e gli
  **amministratori di Dextera**; per gli altri solo statistiche;
- i badge li propone l'AI (questo file); si cambiano anche dopo dal gestionale.

## Com'è oggi (controllato il 18/12/2026)
- Badge dell'ente: il sistema c'è (v0.200.0, `dextera_ente_badge`: tipo e soglia oppure a mano, galassia facoltativa, titolo), ma **l'ente 001
  non ne ha nessuno** e il file `dextera-galassie` non porta badge. Tipi di traguardo: 18 (`private.badge_tipi()`); mancano minuti di studio,
  giorni di accesso, «Leggi e guarda», video, lezioni dal vivo, prove superate, sistema completato.
- Risposte: al server arrivano solo i conteggi per domanda (`answer_counts`), le partite (`game_results`) e la maestria. Delle prove intere
  resta solo il punteggio sul telefono; della domanda sul video solo la data della prima risposta giusta. **Nessuna risposta singola è salvata.**

## Fase G1 – Registro delle risposte e delle azioni (SQL nuovo)
- Tabella `dextera_eventi` (solo aggiunte, mai modifiche), una riga per azione dello studente, formato vicino a xAPI:
  `id` (uuid fatto dal telefono: un doppione si ignora), `user_id`, `quando`, `sessione` (uuid di una sessione di studio), `verbo`
  (`risposto`, `visto`, `iniziato`, `finito`, `saltato`, `aperto`, `scritto`), `attivita` (`lezione`, `ripasso`, `esame`, `prova`, `palestra`,
  `sfida`, `caso`, `scheda`, `video`, `reel`, `sondaggio`, `live`), `oggetto` (id del quesito, della scheda, del video, della prova),
  contesto (`ente`, `galassia`, `corso`, `satellite`, `passo`, `prova`, `tentativo`), `risultato` jsonb: risposta data (id e testo
  dell'opzione), opzioni nell'ordine mostrato, giusta sì/no, testo scritto, valore Likert, tempo in millisecondi, indizi usati, cuori
  rimasti, punteggio; versione dell'app e dei contenuti.
- Dall'app: ogni risposta di lezione, ripasso, esame del pianeta, prova intera (anche le lasciate in bianco), Palestra, sfida, caso clinico
  (ipotesi e indizi), domanda sul video e sul reel; schede viste (quale, per quanto), video aperti, «Collegati» alla live, inizio e fine di ogni
  attività. Coda sul telefono `dextera-eventi` (offline-first, invio a blocchi, al massimo ~2000 in attesa), poi `dextera_eventi`.
- RLS: la persona inserisce e legge le sue righe; limite di righe al giorno (trigger); funzioni per staff dell'ente e amministratori (G2).
- «Scarica i miei dati» con tutti gli eventi; `privacy.html` (nuova versione, tutti riaccettano): che cosa si registra, perché (studio, statistiche,
  futura didattica adattiva), chi lo vede, anonimizzazione dopo 1 anno di inattività; nessuna decisione automatica con effetti sullo studente.

## Fase G2 – Anonimizzazione e lettura per lo staff
- pg_cron ogni notte: per chi non ha attività da 1 anno (e per gli account cancellati) gli eventi passano in `dextera_eventi_anon`: al posto della
  persona un numero a caso (lo stesso per tutti i suoi eventi, ma senza legame con l'account, che si butta), **testi scritti tolti** (possono
  contenere dati personali), data al giorno (senza ora), ente e galassia restano. Nota: con classi molto piccole l'anonimato è più debole;
  le statistiche si mostrano solo per gruppi di almeno 5 persone.
- Gestionale: nella scheda dello studente (staff dell'ente per i suoi membri, amministratori) «Risposte e attività»: cronologia, filtri per
  galassia, satellite, prova, CSV; nel cruscotto dell'ente per ogni quesito le risposte scelte (quante volte ogni distrattore), tempi medi.

## Fase G3 – Tipi di traguardo nuovi e badge generali dell'ente
Fatta come v0.239.0: il tipo delle prove intere si chiama `prove_intere` (`prove` era già «Lo so già»); `sistema`, `frequenza` e `punti_prova`,
che hanno bisogno di un parametro (quale sistema, quale prova), passano alla G4.
Tipi nuovi (calcolati sul telefono dal registro, come gli altri): `minuti` (minuti di studio in tutto), `minuti_fila` (la sessione più lunga
senza pause oltre 5 minuti), `accessi` (giorni diversi in cui si è studiato), `letti` («Leggi e guarda» letti fino in fondo), `video` (video
con la domanda risposta), `live` (lezioni dal vivo con «Collegati» aperto), `prove` intere finite, `sistema` (un sistema scelto completato),
`frequenza` (percentuale di «Leggi e guarda»), `punti_prova` (punteggio in una prova scelta).
Pulsante «🏅 Aggiungi i badge di base» nei badge dell'ente (li crea tutti, attivi, modificabili). Badge di base proposti (valgono in ogni galassia
dell'ente):

| Icona | Nome | Traguardo | Titolo |
|---|---|---|---|
| 🔥 | Tre di fila | 3 giorni di fila | |
| 📅 | Una settimana | 7 giorni di fila | |
| 🗓️ | Un mese costante | 30 giorni di fila | Costante |
| 🚪 | Sempre qui | 10 giorni di studio | |
| 🏠 | Di casa | 40 giorni di studio | Di casa |
| ⏱️ | Concentrato | 25 minuti di fila | |
| 🌊 | In flusso | 50 minuti di fila | Mente in flusso |
| ⌛ | Prima ora | 60 minuti di studio in tutto | |
| 📚 | Dieci ore | 600 minuti di studio in tutto | Studioso |
| ✅ | Cento giuste | 100 risposte giuste | |
| 🎯 | Cinquecento giuste | 500 risposte giuste | Preciso |
| 📖 | Lettore | 5 «Leggi e guarda» letti | |
| 🎬 | Spettatore attento | 5 video con la domanda risposta | |
| 🎓 | In aula | 5 lezioni dal vivo | |

## Fase G4 – Badge e titoli del Corso Standard ABA nel file d'importazione
Fatta come v0.240.0: tipi `prova_finita`, `punti_prova`, `sistema`, `livello_accesi` (con il parametro «quale») e `frequenza`; i badge del
file si creano subito importando, non nella bozza.
Il file `dextera-galassie` ha una sezione nuova `badge` per galassia (e `badge_ente` per quelli di base); «⬆ Importa galassie…» li crea o li
aggiorna nei badge dell'ente proprietario della galassia (`admin/scambio.js`). Badge del corso proposti (galassia `aba-test-docente`):

| Icona | Nome | Traguardo | Titolo |
|---|---|---|---|
| 🧭 | Punto di partenza | Test di partenza finito | |
| 🧠 | Memoria allenata | sistema «Metodo di studio e memoria» completato | Memoria d'acciaio |
| 📖 | Lettore attento | sistema «Ragionamento verbale» completato | Lettore attento |
| 🔢 | Mente numerica | sistema «Ragionamento quantitativo» completato | Mente numerica |
| 🧩 | Logico | sistema «Deduzione logica» completato | Logico |
| 📊 | Analista | sistema «Interpretazione dei dati» completato | Analista dei dati |
| 🏁 | Prima simulazione | simulazione 1 finita | |
| 📈 | Oltre metà | almeno 30 punti nella simulazione 2 | |
| 🎖️ | Prova finale | prova finale finita | |
| 🏆 | Pronto per il test | almeno 35 punti nella prova finale | Pronto per il test |
| 🛰️ | Tutto acceso | tutti i satelliti del Livello 2 accesi | |
| 🎓 | Sempre presente | frequenza di «Leggi e guarda» all'80% | Sempre presente |

Le soglie di punteggio (30 e 35 su 50) sono indicative: il test non pubblica una soglia di superamento.

## Fase G5 – Domande Likert e aperte
Fatta come v0.241.0: anche una scheda «domanda» a sé in «Leggi e guarda» (scelta, Likert o aperta); risposta aperta al massimo 300 caratteri.
Nelle schede di «Leggi e guarda», dopo i video e nei reel: oltre alla scelta multipla, **scala Likert** (1–5 con le etichette agli estremi) e
**risposta aperta** (testo breve), scritte nell'editor delle schede; ogni risposta va nel registro (G1). Niente XP per Likert e aperte (non
c'è una risposta giusta).

## Ordine
G1 → G2 → G3 → G4 → G5, una versione per fase; prima l'app, poi il file SQL (lo applica l'autore). Regole di sempre: funzioni in `interno` con il
ponte, niente dati di BodyMania, testi in italiano, prove in Chrome e PGlite nella cartella delle note.
