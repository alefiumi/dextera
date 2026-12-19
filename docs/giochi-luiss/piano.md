# Giochi del percorso LUISS: piano a fasi

Prima serie di giochi approvata dall'autore il 19/12/2026 con la revisione pedagogica (specifica, «Giochi del percorso LUISS»).
Sei fasi, una versione dell'app per fase, nell'ordine deciso. Approvato dall'autore il 19/12/2026 con le proposte D1–D4.

**Stato**: fase 1 fatta e pubblicata (v0.263.0; restano il file SQL e il caricamento del pacchetto). Fase 2 fatta e pubblicata (v0.264.0, «Leggi il
grafico», pacchetto `luiss-leggi-grafico`). Fase 3 fatta e pubblicata (v0.265.0, «Smonta il «se… allora»», pacchetto `luiss-se-allora`). Fase 4 fatta e pubblicata (v0.266.0, «Calcolo a mente»,
11 modelli in `js/calcolo.js`, pacchetto `luiss-calcolo`). Fase 5 fatta e pubblicata (v0.267.0, «Metti in fila», pacchetto `luiss-metti-in-fila`). Fase 6 fatta (v0.268.0, «Trova l'errore», pacchetto
`luiss-trova-errore`, 15 esercizi in due attività): piano chiuso.
Dextera non è prodotta né approvata da LUISS: la frase resta in ogni gioco del percorso.

## In breve: come è fatto

- **Ogni gioco è un motore nuovo dei pacchetti** (`js/pacchetto.js`, come `quiz`, `caso`, `grafico`). Il pacchetto contiene solo
  dati: brani, frasi, grafici, modelli scelti. Il gioco lo fa il codice dell'app. Così ogni gioco:
  - si scrive e si modifica nel gestionale, in 📦 Pacchetti → «Scrivi un'attività» e nel blocco «🎮 Attività» dell'editor delle galassie;
  - compare nel catalogo «🧩 Tipi di contenuto» dell'editor;
  - si mette in qualunque galassia: LUISS, `aba-test-docente`, enti (campo `attivita` del satellite e `dove.corsi` del pacchetto);
  - funziona offline come gli altri pacchetti.
- **I primi esercizi** li scrivo io come pacchetti pronti, in `docs/giochi-luiss/pacchetti/` (cartella e zip, come
  `docs/esempi/ossa-e-regioni/`). L'autore li carica dal gestionale dopo la pubblicazione. Ogni voce ha lo stato «da verificare».
- **La galassia LUISS non cambia** oltre ai giochi: nessun quesito, passo o satellite toccato.

## Regole comuni a tutti i giochi (fase 1, poi riusate)

### Layout: un componente comune, `js/stimolo.js`
- Su computer in orizzontale (almeno 900 px e più largo che alto, la stessa regola della figura): a sinistra quello che si guarda
  (brano, grafico, tabella, formula, schema), a destra domanda, opzioni e spiegazione. È la disposizione delle domande di anatomia.
- Parte da ciò che esiste già: la **lavagna** (`js/lavagna.js`, `#lav` nell'area della figura) mostra oggi solo i grafici. La allargo
  a ogni stimolo (testo con paragrafi, tabelle, formule KaTeX, grafici di `js/grafici.js`).
- Su telefono in colonna: lo stimolo sta nella scheda, sopra la domanda, nello stesso scorrimento. L'area fissa in alto della figura
  (circa 180 px) è troppo bassa per un brano.
- Il brano resta in vista mentre si risponde alle sue frasi: cambia solo la parte di destra.
- Accessibilità: lo stimolo è una regione con un nome («Brano», «Grafico»); il fuoco va sulla domanda a ogni passaggio.
- Lo usano anche «Leggi il grafico» di oggi e, dove serve, il quiz dei pacchetti: niente più codice separato per la lavagna.

### «Escludi le opzioni»
- Pulsante «✂️ Escludi» sopra le opzioni. Acceso, un tocco su un'opzione la barra e la spegne; un secondo tocco la riattiva.
- Spento, il tocco risponde come sempre. Le opzioni barrate non si possono scegliere.
- Per tastiera e lettore di schermo: ogni opzione ha `aria-pressed` in modalità esclusione e il nome dice «esclusa».
- Vale in tutti i giochi nuovi e nei quiz dei pacchetti. Non entra nelle lezioni del percorso né nelle prove intere.
- L'esclusione non cambia XP né padronanza; va nel registro delle risposte (`risultato.escluse`).

### XP e padronanza
- Giochi facoltativi: non servono per accendere i satelliti.
- XP solo dalle risposte giuste: `xp.giusta` delle regole, come nei quiz dei pacchetti.
- Ogni voce ha la sua chiave di padronanza: `q.pk.<pacchetto>.<attività>.<voce>`, come i quiz dei pacchetti di oggi.
- **Legame con il satellite**: una voce può avere `rif`, l'id di un quesito del satellite che allena (per esempio `q.luiss.vf.12`).
  Una risposta giusta fa salire di un livello anche la padronanza di quel quesito; una sbagliata non la tocca.
  Così sale la luce del satellite, nella LUISS e nel Corso Standard ABA, che usa gli stessi quesiti.
- Proposta da decidere (D1): con il gioco la padronanza del quesito legato arriva al massimo ad **argento**; l'oro resta ai passi e
  all'esame del pianeta.
- Non tocco le regole del ripasso: le cambia la sessione «capire prima di memorizzare». Chiamo solo le funzioni che ci sono.

### Cronometro
- Spento all'inizio di ogni partita.
- Si propone («⏱ Vuoi provarci a tempo?») solo con padronanza almeno argento: media delle chiavi delle voci dell'attività ≥ 2.
- Niente conto alla rovescia, niente numeri durante il gioco: il tempo compare solo alla fine.
- Alla fine: tempo della partita, tempo per domanda e confronto con il proprio record («nuovo record» o «record: …»). Record solo sul
  dispositivo (`S.giochi`), nessuna classifica, nessun XP.
- Solo come informazione, nelle galassie in stile LUISS: «Nel test vero hai circa 90 secondi per domanda» (`luiss.simulazione`:
  75 minuti per 50 quesiti, già nelle regole).

### Dove si vedono
- **Palestra**: oggi `SENZA_GIOCHI` (`js/dex.js`) toglie la Palestra a `ucbm`, `luiss` e `aba-test-docente`. Tolgo `luiss` e
  `aba-test-docente`. Togliere il nome non basta: senza una regola nuova mostrerebbero i giochi di anatomia. Regola nuova: in una
  galassia i cui sistemi sono tutti senza corpo la Palestra mostra solo i giochi dei pacchetti della galassia (più «Leggi il grafico»
  e l'atlante dei grafici dove c'erano). Senza giochi resta lo stato vuoto di oggi. UCBM non cambia.
- **Satellite**: blocco «🎮 Attività» (T6), con i giochi assegnati dal gestionale.
- Alla fine di un gioco aperto da un satellite si torna al satellite, non alla Palestra. Oggi si torna sempre alla Palestra (limite
  rimasto da T9).

### Server
- Il server ricontrolla la forma dei pacchetti (`private.pacchetto_valido`) e accetta solo i motori che conosce.
- Per non chiedere all'autore sei file SQL, **un solo file nella fase 1** fa accettare tutti e sei i motori nuovi con un controllo
  minimo. I controlli completi restano in `js/pacchetto.js`, comune ad app e gestionale.
- Nessuna tabella nuova: record e tempi restano sul dispositivo; le risposte vanno nel registro (`dextera_eventi`) come oggi.
- L'autore applica il file dopo la pubblicazione dell'app. Prima del file i giochi si provano solo in locale.

## Le sei fasi

| Fase | Versione (circa) | Gioco | Motore | Esercizi scritti | Satelliti | SQL |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | v0.263.0 | Layout comune, «Escludi», cronometro, Palestra; Vero, falso o non ricavabile | `vfn` | 8 brani, circa 40 frasi | `luiss-vf` | sì, uno per tutti i motori |
| 2 | v0.264.0 | Leggi il grafico | `leggigrafico` | 8 grafici o tabelle, 5 modelli di domanda | `luiss-grafici` | no |
| 3 | v0.265.0 | Smonta il «se… allora» | `seallora` | 15 frasi, 3–4 domande ciascuna | `luiss-condizioni` | no |
| 4 | v0.266.0 | Calcolo a mente, con «stima» | `calcolo` | 10–12 modelli | `luiss-calcolo`, `luiss-problemi` | no |
| 5 | v0.267.0 | Metti in fila | `ordina` | 12 ordinamenti | `luiss-negazioni` | no |
| 6 | v0.268.0 | Trova l'errore | `errore` | 15 calcoli o ragionamenti | `luiss-calcolo`, `luiss-condizioni`, `luiss-problemi` | no |

Geometria e analogie restano ai quiz. Ogni fase finisce con la prova nel browser, con tocchi veri, a 1280×800 e a 375×812, con
`CLAUDE.md` aggiornato e la richiesta all'autore prima del commit.

### Fase 1: layout, regole comuni e Vero, falso o non ricavabile
- `js/stimolo.js`, «Escludi», cronometro e regola della Palestra, come sopra.
- Motore `vfn`. Dati: `brani: [{id, titolo?, testo, frasi: [{id, f, r: 'vero'|'falso'|'nr', x, rif?, stato}]}]`.
- Gioco: brano a sinistra, una frase alla volta a destra, tre pulsanti «Vero», «Falso», «Non ricavabile», sempre in quest'ordine.
- Dopo la risposta la spiegazione; se è sbagliata dice perché, con la riga del brano che decide (per esempio «Il brano dice
  "quasi tutti", non "tutti"»).
- Fine brano: quante giuste; poi il brano dopo, fino a 3 brani per partita.
- Gestionale: editor del brano (testo, frasi, risposta, spiegazione, quesito legato), anteprima come sul telefono.
- Contenuti: 8 brani nuovi scritti a mano, 4–6 frasi ciascuno, con le trappole tipiche del test (quantificatori, causa e
  correlazione, informazioni plausibili ma non scritte). Voci `rif` legate ai quesiti di `luiss-vf`.

### Fase 2: Leggi il grafico
- Motore `leggigrafico`. Dati: `grafici: [{id, titolo, fonte, grafico (formato di js/grafici.js) oppure tabella, domande: [...]}]`.
- Grafico o tabella a sinistra, con `js/grafici.js`.
- Dati scritti a mano e verosimili (vendite, presenze, prezzi; nessun dato presentato come reale).
- Domande da modelli: variazione assoluta, variazione percentuale, rapporto fra due valori, massimo o minimo, quota sul totale.
  La risposta la calcola l'app dai dati, con frazioni esatte; le opzioni sbagliate dagli errori tipici (base sbagliata della
  percentuale, punti percentuali al posto della percentuale, serie scambiate).
- Nel gestionale si scelgono i modelli per grafico; si possono aggiungere domande scritte a mano.
- «Leggi il grafico» di oggi (i 22 quesiti con un grafico) resta e passa sul layout comune.

### Fase 3: Smonta il «se… allora»
- Motore `seallora`. Dati: `frasi: [{id, f, domande: [{tipo: 'segue'|'negazione'|'contronominale'|'non_segue', d?, o, x, rif?}]}]`.
- La frase resta a sinistra; a destra 3–4 domande una dopo l'altra: che cosa ne segue, la negazione, la contronominale, che cosa
  invece non segue (gli errori dell'inverso e del contrario).
- Spiegazione con lo schema della frase: «Se A allora B: ne segue "se non B allora non A"».
- Contenuti scritti a mano: 15 frasi, anche con «tutti», «nessuno», «solo se», «a meno che».

### Fase 4: Calcolo a mente, con la modalità «stima»
- Motore `calcolo`. I modelli sono codice (`js/calcolo.js`), scritti e controllati a mano; il pacchetto sceglie quali modelli, il
  livello e il numero di domande. Così nel gestionale si compone un'attività senza scrivere numeri.
- Modelli previsti: percentuale di un numero, sconto, aumento e poi sconto (non si sommano), percentuali successive, frazione di
  un numero, proporzione, media, variazione percentuale, interesse semplice, velocità, tempo e spazio, scala delle mappe.
- Numeri scelti perché i conti tornino; calcolo con frazioni esatte (niente virgola mobile nelle risposte).
- Opzioni sbagliate dagli errori tipici, scritte per ogni modello: per esempio sommare due percentuali invece di applicarle una
  dopo l'altra, dividere per la base sbagliata, invertire la proporzione.
- Modalità «stima»: opzioni lontane fra loro; si sceglie la più vicina senza il conto esatto. La spiegazione mostra l'arrotondamento.
- Un test automatico per modello su molti esempi (`docs/giochi-luiss/calcolo.test.mjs`, con `node --test`): risposta esatta giusta,
  opzioni tutte diverse, sbagliate davvero sbagliate, numeri nei limiti del livello.

### Fase 5: Metti in fila
- Motore `ordina`. Dati: `esercizi: [{id, consegna, indizi: [...], elementi: [...] (nell'ordine giusto), x, rif?}]`.
- Tre modi per ordinare, tutti attivi: trascinamento; pulsanti ↑ ↓ su ogni elemento; «tocca per scegliere il posto» (tocco su un
  elemento, poi sul posto).
- Il lettore di schermo annuncia la posizione nuova (regione `aria-live`). WCAG 2.1 AA: niente che si faccia solo trascinando.
- «Controlla»: gli elementi al posto giusto diventano verdi, gli altri restano da spostare; un secondo tentativo, poi la soluzione.
- Contenuti scritti a mano: 12 ordinamenti con indizi (persone in fila, classifiche, giorni), con soluzione unica controllata da un
  test automatico.

### Fase 6: Trova l'errore
- Motore `errore`. Dati: `esercizi: [{id, titolo, testo?, passaggi: [...], sbagliato: <numero da 1>, corretto, x, rif?, stato, fonte?}]` (fatto: `sbagliato` è il
  numero del primo passaggio sbagliato, contato da 1; `corretto` è quel passaggio scritto giusto).
- Un calcolo o un ragionamento a passaggi numerati; si tocca il passaggio sbagliato; poi la spiegazione e il passaggio corretto.
- Contenuti scritti a mano: 15 esercizi (percentuali, equazioni, sillogismi, problemi con le unità di misura).

## Decisioni da chiedere all'autore

- **D1.** Padronanza del quesito legato dal gioco fino ad **argento** al massimo, con l'oro solo dai passi e dall'esame? (Proposta: sì.)
- **D2.** Primi esercizi come pacchetti da caricare dal gestionale (proposta), invece che come contenuti fissi nel repository.
  Con i pacchetti si correggono e si assegnano senza un rilascio; nel repository resta la copia in `docs/giochi-luiss/pacchetti/`.
- **D3.** Un solo file SQL nella fase 1 per tutti e sei i motori (proposta), invece di un file per fase.
- **D4.** I giochi nel blocco «🎮 Attività» dei satelliti LUISS: li assegno io nella bozza della struttura, o li assegna l'autore dal
  gestionale dopo averli caricati? (Proposta: l'autore, così decide lui dove vanno.)

## Coordinamento

- La sessione «capire prima di memorizzare» lavora sul ripasso e sui nomi della padronanza (grigio, bronzo, argento, oro). Non
  cambio `reviewAnswer`, la maestria né i suoi file; nei testi uso i nomi dei livelli che userà lei. Nei file comuni (`js/lezione.js`,
  `css/style.css`, `sw.js`, `CLAUDE.md`) aggiungo righe in parti separate e, prima di ogni commit, controllo che cosa è cambiato su `main`.
- Il numero della versione si decide al momento del commit, dopo quelli delle altre sessioni.
