# DEX e DexAtlante: roadmap, decisioni, stato, criteri di accettazione

Le fasi di DEX si chiamano **DEX fase 0–5** per non confonderle con le fasi 0–7 della specifica di Dextera in `CLAUDE.md`.
Non si passa da soli alla fase successiva: ogni fase parte solo con il via dell'autore.

## Stato iniziale dell'app (prima di DEX, 13/12/2026)
- Dextera alpha **v0.132.0** pubblicata dal ramo `main`; contenuti `version` 52 (`app_min` 0.130.0); `MODEL_VERSION` 1.
- 4 galassie con file (Completo, MCB, Test UCBM, Test LUISS) più 2 «in arrivo» (Fisioterapia, Medicina); 11 sistemi in `content/mappa.json`,
  4 con un modulo 2D (corpo, cervello, cuore, polmoni), gli altri a quiz.
- Barra in basso: Universo, Palestra, **Atlante** (🦴, scheda `atlas`), Flotta. Nella sezione, interruttore «Atlante 2D / Atlante 3D» (`#asw`),
  scelta salvata in `dextera-atlante`. L'Atlante **non dipendeva dal corso**: mostrava il modulo 2D aperto per ultimo (anche dalla Palestra o dalle
  lezioni) e il 3D come lasciato.
- Nessuna mascotte, nessun disegno di personaggio, nessuna cartella di documentazione oltre a `CLAUDE.md`, `README.md`,
  `Dextera-descrizione-e-didattica.md`, `atlante/CREDITI.md`.
- Tour a fumetti `js/tour.js` versione 1 (12 passi, il decimo «🦴 Atlante»); guida del gestionale; glossario dell'app in `path.js`.
- Testi «Atlante» censiti in [censimento-testi.md](censimento-testi.md).

## Fasi
| Fase | Contenuto | Stato |
|---|---|---|
| **DEX fase 0** | analisi, documentazione (questi file), stato iniziale, criteri di accettazione della fase 1 | fatta (13/12/2026) |
| **DEX fase 1** | 1A mascotte statica; 1B pulsante e contenuti di DexAtlante dal corso; 1C tutorial; 1D legende e terminologia; 1E verifica | 1A e 1B fatte (v0.133.0); 1C e 1D fatte dopo il via dell'autore (v0.134.0); 1E fatta; pubblicata (13/12/2026) |
| DEX fase 2 | animazioni e metamorfosi leggere, interrompibili; con «riduci movimento» sola dissolvenza | fatta (v0.135.0–0.138.0, pubblicata); disegni veri dalla v0.139.0 |
| DEX fase 3 | assistente contestuale con dialoghi già scritti, senza modelli linguistici, offline | fatta (v0.141.0–0.143.0), pubblicata (14/12/2026) |
| DEX fase 4 | tutor con regole fisse sui dati veri dello studente (maestria, ripasso, errori) | fatta (v0.170.0, 15/12/2026): elenco dei consigli approvato dall'autore |
| DEX fase 5 | assistente con AI, solo con l'approvazione esplicita dell'autore: backend, nessuna chiave nel frontend, facoltativo, offline preservato | **in attesa** (deciso dall'autore il 15/12/2026: non si fa finché non la chiede lui; troppo presto e non necessaria) |
| DEX nel gestionale | battute modificabili e verificabili dal gestionale, poi diramazioni con trigger, immagini e animazioni ([gestionale.md](gestionale.md)) | rilasci 1, 2 e 3 fatti (v0.172.0, v0.173.0, v0.174.0, 15/12/2026) |

In DEX fase 1 non si usa nessun servizio di intelligenza artificiale.

### DEX fase 3, 4, 5 (specifica per dopo)
- **3:** motore locale (il pacchetto ha un prototipo in `starter/`: dialoghi, modalità silenzioso/contestuale/copilota, limiti, schema di risposta),
  adattatore dagli eventi veri dell'app (vedi la tabella delle incompatibilità in [dexatlante.md](dexatlante.md)), preferenza `dextera-dex-mode`,
  test con `node --test`. Mai durante prove valutate.
- **4:** regole fisse sui dati che l'app ha già (`S.mastery`, `S.rev`, errori nelle lezioni): suggerimenti di ripasso, punti deboli. Nessun dato inventato.
- **5:** Edge Function Supabase con il segreto lato server, verifica del token, limiti di uso, contesto minimo (niente email, foto, dati sanitari,
  dati di altri), risposta validata con lo schema, sempre come testo; offline e senza account si torna ai dialoghi della fase 3. Prompt del
  personaggio nel pacchetto (`docs/prompt-runtime.md`), separato dal lavoro di sviluppo. Costi e servizio da approvare.

## DEX fase 3: cosa è stato fatto (v0.141.0)
Piano approvato dall'autore il 14/12/2026. Nessuna AI, nessun modello linguistico, nessuna rete: battute già scritte sul dispositivo.
- **File.** `js/dex-dialoghi.js`: solo le battute, per momento, con la posa (per cambiare una frase basta questo file e `APP_VERSION` +1).
  `js/dex-voce.js`: le regole (modalità, quando parla, scelta della battuta), senza DOM. `dexBolla(momento, vars)` in `js/dex.js` disegna il fumetto.
  Prove: `node --test docs/dex/voce.test.mjs` (tono e lunghezza di ogni battuta, prove valutate, modalità, ritmo, priorità del risultato, saluto).
- **Modalità** (Impostazioni → DEX, `dextera-dex-mode`): silenzioso (DEX non parla), contestuale (scelta iniziale), copilota (in più, nell'Universo,
  «💬 Un consiglio di DEX» con consigli generali sull'uso dell'app; i consigli sui dati dello studente sono la fase 4).
- **Quando parla.** Nelle lezioni solo dopo la risposta (mai nella domanda), al massimo una volta ogni 3 risposte (`GAP`), solo nei tipi
  `lezione`, `quiz`, `palestra`, `ripasso`, `caso`: errore, tempo scaduto, giusta dopo un errore, 3/6/10 giuste di fila, struttura a maestria 3
  (non per i quesiti a scelta del test). Sulla schermata del risultato una battuta sola, in quest'ordine: esame superato o no (solo a prova
  finita), satellite acceso, cuori finiti, traguardo della serie (7, 14, 30, 50, 100, 150, 200, 365 giorni) o giorno che ha appena iniziato a
  contare per la serie, tre stelle, passo fatto, altrimenti una battuta generica. Nell'Universo il saluto del primo accesso del giorno
  (mattina, pomeriggio, sera; `dextera-dex-giorno`), sotto DEX, finché non si cambia livello. Negli stati vuoti di Palestra e DexAtlante.
- **Quando tace.** Esame del pianeta (domande e caso), simulazione UCBM, prove LUISS, «Lo so già», sfide della Flotta: il controllo è un elenco
  di tipi ammessi, quindi un tipo nuovo o sconosciuto fa tacere DEX («fallisce chiuso»). Mai avvisi di serie a rischio o persa.
- **Dove.** Fumetto `.dxsay` nel flusso del pannello: sotto «✅ Esatto!»/«❌ Non è giusto», sotto le caselle del risultato, sotto DEX nell'Universo
  e negli stati vuoti. Mai sopra figura, modello o domanda. Compare in dissolvenza di sola opacità (uguale con «riduci movimento»); DEX nel
  fumetto è a 40 px, quindi senza comparsa né fluttuazione. Non è una regione live (l'esito è già annunciato dall'app); «DEX:» per i lettori di schermo.
- Ogni battuta: 4–16 parole, al massimo 2 frasi, neutra rispetto al genere, mai la stessa due volte di seguito nello stesso momento.
  Le battute sono dell'AI di sviluppo, su indicazione dell'autore: da rileggere.
- Provato nel browser (Chromium): saluto, battute dopo le risposte e ritmo, risultato (cuori finiti, giorno della serie, esame non superato),
  esame di 20 domande senza battute, copilota, stati vuoti di Palestra e DexAtlante (galassia LUISS), modalità silenziosa; console pulita.
  «Riduci movimento» non simulabile nel browser integrato: la sola animazione nuova è di opacità. Non provato su iPhone.

### Correzioni dopo la prova dell'autore (v0.142.0, 14/12/2026)
- Alle 2 di notte DEX diceva «Sera tranquilla: un ripasso breve prima di chiudere?»: dalle 0 alle 5 c'è il saluto della notte, con la frase
  scelta dall'autore («A bordo anche di notte. Una cosa breve, poi si riposa.») e **DEX assonnato** (`assonnato`, `img/dex/dex-sleepy.webp`,
  disegno dell'autore). Fasce: mattina 5–12, pomeriggio 12–18, sera 18–24, notte 0–5 (dalla v0.144.1 notte 0–6 e mattina 6–12, decisione dell'autore).
- Nell'Universo due DEX uguali uno sopra l'altro (riga «DEX ti accompagna» e fumetto) sembravano un doppione: dove DEX è già visibile subito
  sopra, il fumetto è una nuvoletta senza immagine con la punta verso di lui (`.dxsay-c`, `dexBolla(…, coda=true)`), e quel DEX prende la posa
  del momento (`dexPosa()` in `dex.js`). Nelle lezioni, sul risultato e negli stati vuoti il fumetto resta con il suo DEX.
- v0.143.0 (chiesto dall'autore): la stessa disposizione ovunque. Nell'Universo la riga «DEX ti accompagna in <galassia>» sopra la mappa con la
  nuvoletta sotto (prima il saluto stava nel riquadro «Cosa studi?», sul telefono sotto la mappa). Nelle lezioni, sul risultato e negli stati vuoti
  DEX sta sopra la nuvoletta e la punta guarda verso di lui (dopo la prova dell'autore: prima era a sinistra). Sul telefono la riga sopra la mappa ha le scritte su due righe accanto a DEX, come nel satellite.

- v0.153.0 (chiesto dall'autore): in modalità copilota il pulsante per chiedere un consiglio è un 💬 tondo a destra nella riga di DEX
- v0.167.0 (chiesto dall'autore): presentazione e saluto del giorno si segnano come visti solo dopo 2 s davvero sullo schermo (schermata di avvio chiusa, niente tour, pagina in primo piano) o quando si tocca il fumetto; prima si segnavano già disegnandoli sotto la schermata di avvio e, se la pagina si ricaricava per una versione nuova, non comparivano più. Nei dialoghi «‹» torna alla battuta precedente (con la sua espressione)
- v0.168.0 (chiesto dall'autore): il tour dell'app lo guida DEX. Si presenta nel primo passo, spiega che è un mutaforma e intanto passa per tutte le sue forme (osso, cuore, encefalo, neurone, polmoni: `forme` nella battuta, `giroForme()` in `tour.js`) (la presentazione non è più un fumetto nell'Universo) e spiega ogni parte con battute brevi, una per volta con la sua espressione (`TOUR` in `dex-dialoghi.js`, testi approvati dall'autore il 15/12/2026). Con DEX in silenzio il tour resta quello neutro. Corretto anche un conflitto: il testo dei fumetti usava la classe `.dxt` del tour, che dopo un tour lo rendeva fisso a tutto schermo
- v0.170.0, **DEX fase 4** (elenco approvato dall'autore il 15/12/2026): consigli sui dati veri, con regole fisse, offline, nessun dato inventato
  (`consigliDa()` in `dex-voce.js`, dati da `datiConsiglio()` in `path.js`, battute in `CONSIGLI` di `dex-dialoghi.js`). In ordine: esame di un
  pianeta entro 7 giorni (data nel Profilo), ritorno dopo 3+ giorni (solo se c'è un ripasso: la battuta dice «ripartiamo dal ripasso»), ripasso di
  oggi, pianeta pronto per l'esame, satellite a un passo dall'accendersi, struttura ancora incerta (maestria 0–1, vista da più di 3 giorni, non i
  quesiti), satellite che si spegne, obiettivo del giorno oltre il 70%. Ognuno con un pulsante che fa la cosa («Ripassa ora», «Vai al pianeta»,
  «Apri il satellite», «Continua»). Contestuale: al massimo uno al giorno nell'Universo (esame, ritorno, ripasso), insieme al saluto come dialogo,
  segnato quando è stato visto (`dextera-dex-consiglio`). Copilota: 💬 li scorre uno per tocco, poi i consigli generali. Fine lezione: una
  struttura sbagliata 2+ volte e già nel calendario del ripasso → «ha dato filo da torcere: torna domani nel ripasso» (al posto di «fine»).
  Nomi tra «» e singolare/plurale nelle battute («Manca 1 giorno», «torna 1 struttura»); «La struttura «…» è ancora incerta» invece di «… è ancora incerta».
  (prima «💬 Un consiglio di DEX» copriva l'angolo della mappa); il consiglio compare come nuvoletta sopra la mappa.
- v0.152.0 (chiesto dall'autore): la riga di DEX torna sopra la mappa su ogni schermo (annullata la v0.150.1); le nuvolette sopra la mappa
  sono in sovrimpressione (`.pmain>.dxtalk` alto 0, figli in posizione assoluta), così la mappa resta intera e al suo posto.
- v0.151.0 (chiesto dall'autore): ogni fumetto di DEX si chiude con ✕ (in alto a destra) e resta chiuso anche se la schermata si
  ridisegna (`data-dxk`, `CHIUSE` e un MutationObserver in `dex.js`). Dialoghi: un momento con `passi` (in `dex-dialoghi.js`) mostra una
  battuta per volta con «n/tot» e «›»; a ogni battuta DEX cambia posa in dissolvenza e il testo compare sfumando; all'ultima resta solo ✕.
  Primo dialogo: `presentazione` (tre battute, testo proposto dall'AI da rivedere), una volta sola nell'Universo al posto del primo saluto
  (`dextera-dex-presentato`).
- v0.150.1 (chiesto dall'autore): su computer (finestra larga, `wide()` in `path.js`) la riga di DEX e le sue nuvolette stanno in cima
  ai riquadri di destra e la mappa resta al suo posto; sul telefono restano sopra la mappa.
- v0.150.0 (chiesto dall'autore): aprendo un pianeta ancora da iniziare, nella mappa una nuvoletta con DEX curioso (`pianeta_nuovo`); il
  saluto del giorno, se c'è, vale prima.
- v0.149.0 (chiesto dall'autore): la risposta giusta dopo un errore (`giusta_ripresa`, DEX sornione) parla sempre, anche subito dopo la
  battuta sull'errore.
- v0.148.0 (chiesto dall'autore): al terzo errore di fila nella stessa lezione DEX determinato incoraggia (`errore_fila`), anche se ha
  parlato da meno di tre risposte.
- v0.147.0 (chiesto dall'autore): l'esame che completa una galassia (tutti i sistemi giocabili del percorso aperto completati) ha una
  battuta sua (`fine_galassia`) con DEX sorpreso; vale prima di quella del sistema.
- v0.146.0 (chiesto dall'autore): l'esame che completa un sistema (tutti i pianeti con l'esame superato) ha una battuta sua
  (`fine_sistema`) con DEX felice, senza passaggio a determinato.
- v0.145.2 (chiesto dall'autore): satellite acceso di nuovo con DEX sorpreso, come la maestria 3.
- v0.145.1 (dopo la prova dell'autore): di notte il DEX della riga «DEX ti accompagna» è sempre assonnato (prima lo era solo con il saluto, che
  arriva una volta: l'autore non lo vedeva); un saluto per la notte e uno per il giorno (`dextera-dex-giorno` = data, o data con «-notte»);
  struttura a maestria 3 con DEX sorpreso (prima felice).
- v0.145.0 (deciso con l'autore): sul risultato dell'esame due espressioni. Superato: felice, poi determinato verso la prossima sfida; non superato:
  pensieroso (non triste, per non dare colpa), poi determinato a riprovare. Dopo 1,5 s dissolvenza lenta (0,9 s) verso DEX determinato (`poi` in
  `dex-dialoghi.js`, `dexPoi()` in `dex.js`); un tocco o un tasto la porta subito alla fine; la battuta non cambia e contiene già i due tempi.
  Di notte resta DEX assonnato, senza seconda espressione.
- v0.144.3 (chiesto dall'autore): esame superato con DEX determinato (prima felice).
- v0.144.2 (chiesto dall'autore): quando si accende un satellite DEX è felice (prima sorpreso).
- v0.144.0 (chiesto dall'autore): di notte (0–5, dalla v0.144.1 da mezzanotte alle 6; `notte()` in `dex-voce.js`) DEX è assonnato anche nelle lezioni: nei fumetti dopo le
  risposte, sul risultato e nell'intestazione.

## DEX fase 2: cosa è stato fatto (v0.135.0)
L'autore ha chiesto la fase 2 anche senza i disegni, insieme allo stato vuoto della Palestra. Quindi il punto 5 qui sotto è superato: le
animazioni lavorano sul segnaposto e useranno i disegni da soli quando saranno in `ASSET`.
- Comparsa: DEX dai 48 px in su entra con 0,42 s di dissolvenza e piccola scala (`.dx-in`, solo CSS, una volta, niente ciclo).
- Metamorfosi nella barra di DexAtlante (vedi [dexatlante.md](dexatlante.md)): dalla v0.137.0 dissolvenza incrociata (0,3 s di comparsa della forma sopra DEX, 1,4 s nella forma, 0,3 s di ritorno, testo fermo: l'autore ha trovato brutta la prima versione con rotazione e sfocatura);
  interrompibile; con «riduci movimento» (`prefers-reduced-motion`, in CSS) dalla v0.138.0 dissolvenza semplice senza ingrandimento,
  chiesta dall'autore il 14/12/2026 (ha l'opzione attiva sull'iPhone); la comparsa `.dx-in` resta spenta. Nessuna fluttuazione continua.
- v0.137.0: nel sistema e nel pianeta la riga di DEX sta sopra la mappa, compatta (sul telefono sotto la mappa restava fuori schermo e la
  metamorfosi non si vedeva); nel satellite resta in cima ai riquadri.
- v0.140.0 (chiesto dall'autore il 14/12/2026): fluttuazione lenta di DEX (3 px, circa 20 s poi ferma, `translate`) nei riquadri calmi
  (Universo, «Cosa studi?», stati vuoti, riga «DEX ti accompagna»), mai in lezioni e domande, spenta con «riduci movimento»; niente battito
  di ciglia (i disegni sono immagini ferme). Forma del neurone nei pianeti di Neurologia «Basi del sistema nervoso» e «Midollo e sistema
  periferico» (`FORMA_PIANETA` in `js/dex.js`), anche nelle loro lezioni; uscendo dal pianeta DEX torna all'encefalo.
- Metamorfosi anche nello studio (v0.136.0): riga «DEX ti accompagna in <sistema>» nell'Universo dentro un sistema e DEX nell'intestazione
  delle lezioni (vedi [dexatlante.md](dexatlante.md)).
- Palestra (v0.136.0, deciso dall'autore il 13/12/2026): la regola è **per galassia**, non per sistema. Le galassie dei test d'ammissione
  (UCBM, LUISS: `SENZA_GIOCHI` in `js/dex.js`) mostrano «Niente giochi in questa galassia», come DexAtlante, con le galassie che i giochi li
  hanno e «Vai all'Universo»; Completo, MCB (e in futuro Fisioterapia e Medicina) hanno tutti i giochi qualunque sistema si studi. Nella
  v0.135.0 la regola era per sistema (i sistemi a quiz di MCB non avevano giochi): superata. Allenamenti per zone e sfide della Flotta già
  aperti non cambiano.
- Provato nel browser (Chromium): passaggio, ritorno, interruzione con un tasto, nessuna metamorfosi rifacendo lo stesso corso, nessuna
  con «riduci movimento» simulato, stato vuoto della Palestra e ritorno ai giochi cambiando corso; console pulita. Non provato su iPhone.

## Proposta per la DEX fase 2 (scritta prima, per memoria)
1. Componente unico `dexMorph(forma)` in `js/dex.js`: mostra la forma del sistema (es. cuore) con dissolvenza e leggera scala, 300–600 ms, poi
   torna alla forma naturale; si interrompe a ogni tocco o cambio di schermata; con «riduci movimento» nessuna animazione (si vede subito la posa finale).
2. Dove: all'ingresso in DexAtlante quando il corso è cambiato, e nella scheda del sistema nell'Universo. Mai sopra la figura o il modello: nella
   barra di DexAtlante o nel riquadro, con la scritta «Illustrazione stilizzata».
3. Solo CSS (`@keyframes`, `prefers-reduced-motion`), nessuna libreria, nessun ciclo continuo: niente lavoro quando la pagina è ferma
   (l'atlante 3D disegna solo quando serve e deve restare così).
4. Lievi movimenti di DEX (fluttuazione 3–4 s, battito di ciglia) solo se l'autore li vuole e solo dove non distraggono dallo studio; fermi in
   secondo piano e fuori schermo.
5. Prerequisito: i disegni delle forme (`forma-cuore`, `forma-encefalo`, `forma-osso`, `forma-neurone`) e della forma naturale; per i polmoni
   decidere se serve una forma. Senza disegni la fase 2 non ha senso: non si animano segnaposto.
6. Criteri: nessuna perdita di fluidità sull'iPhone dell'autore, nessuna animazione con «riduci movimento», nessun ritardo all'apertura delle
   sezioni (la metamorfosi non blocca mai i comandi), console pulita.

## Registro delle decisioni
| Data | Decisione | Chi |
|---|---|---|
| 13/12/2026 | DEX: nome, ruolo, tratti, narrativa (vedi [identita.md](identita.md)); la tavola concept master vale più delle varianti | autore |
| 13/12/2026 | «DexAtlante» è il nome della sezione Atlante (2D e 3D); Dextera resta l'app; Dexpedia solo idea futura | autore |
| 13/12/2026 | Nome della sezione in un solo punto; identificatori, rotte, chiavi e dati non si rinominano | autore |
| 13/12/2026 | Il contesto di DexAtlante viene solo dal corso aperto, senza una seconda scelta | autore |
| 13/12/2026 | La tavola intera non si usa come avatar: segnaposto dichiarati finché mancano i disegni isolati | autore |
| 13/12/2026 | Tutorial e testi (1C, 1D) si cambiano solo dopo aver mostrato all'autore censimento, proposte e glossario | autore |
| 13/12/2026 | Il nome è in `js/dex.js` (`NOMI`); un modulo `js/dex.js` invece della cartella `js/dex/` del pacchetto | sviluppo |
| 13/12/2026 | «Corso» = sistema aperto (`P.corso()`); UCBM usa i moduli dei suoi satelliti ospiti; i sistemi a quiz hanno lo stato vuoto | sviluppo; confermato dall'autore il 15/12/2026 (Sistema = materia, come nella presentazione all'Accademia) |
| 13/12/2026 | Una partita 3D della Palestra e una voce della maestria del Profilo aprono DexAtlante anche con un corso senza atlante (richiesta esplicita) | sviluppo; **cambiato dall'autore il 15/12/2026** (v0.169.0): con un sistema senza atlante la voce della maestria apre la schermata «Niente da esplorare»; le partite 3D della Palestra restano come sono (la Palestra decide già per galassia) |
| 13/12/2026 | Al cambio di corso il 3D riparte da una scena pulita (gli strati accesi a mano si spengono) | sviluppo; confermato dall'autore il 15/12/2026 |
| 13/12/2026 | Documentazione in `docs/dex/` (non c'era una cartella di documentazione; richiesta dall'autore) | sviluppo |
| 14/12/2026 | DEX fase 3: momenti, posizione del fumetto, tre modalità (contestuale di base), silenzio nelle prove valutate, battute di esempio | autore (piano approvato) |
| 14/12/2026 | Regole in `js/dex-voce.js`, battute in `js/dex-dialoghi.js`; prove con `node --test` in `docs/dex/voce.test.mjs`; «Lo so già» e sfide della Flotta contano come prove | sviluppo |
| 15/12/2026 | DEX fase 5 (AI) in attesa finché l'autore non la chiede: troppo presto e non necessaria | autore |
| 15/12/2026 | Battute di DEX nel gestionale (bozza, «Pubblica», versioni, «verificata»); poi diramazioni con trigger da un elenco fisso, immagini e animazioni; tre rilasci | autore (proposta approvata) |

## Criteri di accettazione della DEX fase 1 e risultati
Provato in locale con `python3 -m http.server` (configurazione «dextera» del pannello del browser, porta 8790) nel browser integrato
(Chromium), il 13/12/2026, su una copia di lavoro alla v0.133.0. **Non provato su iPhone o Android veri.**

| # | Criterio | Esito |
|---|---|---|
| 1 | Pulsante in basso «DexAtlante» con DEX, etichetta accessibile che dice a cosa serve | ✅ |
| 2 | Nome della sezione in un solo punto (`NOMI` in `js/dex.js`) | ✅ `js/nomi.js` (v0.134.0): pulsante, barra, iframe, stato vuoto, tour, testi dell'app, atlante 3D, glossari |
| 3 | Nessun identificatore, chiave salvata, rotta o dato rinominato | ✅ (scheda `atlas`, `dextera-atlante`, `atlante/` invariati) |
| 4 | DEX statico dove ha senso, mai il ritaglio della tavola, segnaposto sostituibile | ✅ pulsante, barra di DexAtlante, «Cosa studi?», riquadro dell'Universo, stato vuoto; icona di DEX nel passo 10 del tour |
| 5 | DexAtlante 2D sul modulo del corso, solo i moduli del corso | ✅ muscolo-scheletrico → corpo; neurologia → cervello; UCBM → 4 moduli |
| 6 | DexAtlante 3D sull'apparato del corso | ✅ neurologia → Encefalo; cuore e vasi → Cuore e vasi (corpo intero); respiratorio → Polmoni; muscolo-scheletrico e UCBM → vista iniziale |
| 7 | Cambio di corso con DexAtlante aperto, in 2D e in 3D | ✅ (scelta cambiata con `setStudio`, come fa la sincronizzazione) |
| 8 | Corso senza contenuti: stato vuoto chiaro | ✅ LUISS («non ha sistemi di anatomia»), MCB Patologia e clinica (elenca i 4 sistemi con l'atlante) |
| 9 | Nessuna seconda scelta del corso | ✅ lo stato vuoto manda all'Universo |
| 10 | Giochi 3D della Palestra anche con un corso senza atlante; «Esci» come prima | ✅ |
| 11 | Voce della maestria del Profilo apre la struttura | ✅ (osso etmoide, con LUISS aperto) |
| 12 | Palestra (tutti i moduli, gioco Trova) e lezione dopo DexAtlante | ✅ |
| 13 | Tour: il fumetto del passo 10 si posa su DexAtlante | ✅ testo nuovo (v0.134.0) |
| 14 | Telefono 375 e 320 px, computer 1280 px, sfondo chiaro e scuro | ✅ (sotto 360 px il sottotitolo si nasconde) |
| 15 | Accessibilità: etichette, gruppo 2D/3D con nome, immagini di DEX decorative, niente animazioni | ✅ controllato con l'albero di accessibilità; nessuna prova con VoiceOver |
| 16 | Offline e PWA: `js/dex.js` nella copia offline; con il server spento app, DexAtlante 2D e 3D (encefalo) si aprono | ✅ |
| 17 | Progressi conservati, nessuna chiave nuova, niente dati di BodyMania | ✅ nessuna scrittura nuova in localStorage; nessuna chiave fuori da `dextera-` |
| 18 | Console senza errori | ✅ |
| 19 | Tutorial aggiornati senza rifare tutto l'onboarding (1C) | ✅ tour `VER = 2`: chi aveva la versione 1 vede solo «Novità» (2 fumetti), chi è nuovo il tour intero (12); provato |
| 20 | Legende e testi senza riferimenti vecchi, glossario permanente (1D) | ✅ 20 voci del censimento applicate o lasciate come deciso; DEX e DexAtlante nel glossario dell'app e del gestionale |

Da provare sul telefono dell'autore: leggibilità del segnaposto a 24 px nella barra in basso, barra di DexAtlante su iPhone, cambio di sistema
e ritorno in DexAtlante, uso offline nell'app installata.

- v0.182.0 (15/12/2026, chiesto dall'autore): DEX nella riga «DEX ti accompagna in…» è un pulsante che riapre il fumetto con un consiglio (`dexGuida()` in `js/dex.js`, azione `dexc` in `js/path.js`). Saluto e consiglio restano una volta al giorno per dispositivo.
