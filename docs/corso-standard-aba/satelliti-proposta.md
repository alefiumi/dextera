# «Test di ammissione LUISS con Docente» (ABA): satelliti

Approvati dall'autore il 17/12/2026 in revisione pedagogica, con le correzioni qui sotto. Niente codice.

**Galassia:** non se ne crea una nuova. Si trasforma quella che c'è già, «Test di ammissione LUISS con Docente» (id `aba-test-docente`,
ente 001, righe di `nodes` con ambito `aba-test-docente`), aperta dall'offerta «Test ammissione LUISS con Docente». Oggi è una copia della LUISS
(sistema `luiss`, 9 satelliti); la galassia «Test di ammissione LUISS» di Dextera resta com'è.

**Correzioni approvate:** i satelliti 1 e 2 diventano uno solo («Regole, tempi e punteggio»); il 30 entra come «Leggi e guarda» nei satelliti
31–33. Livello 2: 31 satelliti. Lezioni 11–13 come nel materiale docente; lezione 16 dal file da 26 slide; almeno 10 quesiti per satellite
(nuovi dell'AI, «da verificare»); esercizi del «file 02» riscritti da zero (l'autore non lo ha); Livello 1 con le tecniche e senza le
affermazioni senza basi; F.A.R.E. resta (è di ABA); simulazione 2 senza probabilità.
Fonti: il syllabus V4 (indice dei micro-argomenti e pagine delle lezioni), l'agenda del materiale docente delle lezioni 11–20 e i 320
quesiti di `content/luiss.json`.

Regola usata: **un satellite appartiene a una sola lezione live**, così lo sblocco per data è semplice: il passo 1 si apre 2 giorni prima
della live, i passi 2 e 3 all'inizio. I satelliti sono 35 nel Livello 2 e 14 nel Livello 1.
Per ogni satellite indico:
- **L** = la lezione;
- **P1** = gli esercizi obbligatori del syllabus che diventano il passo 1, con la soluzione passo passo;
- **Q** = da dove vengono i quesiti dei passi 2–3: il satellite di `luiss.json` e il concetto (`c`), oppure *nuovi*.

## 📖 Ragionamento verbale

**Pianeta: Architettura del test e strategia**

| # | Satellite | L | P1 | Q |
|---|---|---|---|---|
| 1 | Regole, tempi e punteggio (50 domande, 75 minuti, niente ritorno indietro, niente calcolatrice, +1 / 0 / −0,25, 90 s a quesito) | 11 | Quiz di autoverifica sulle regole (6 domande) | *nuovi* |

**Pianeta: Lettura strategica**

| # | Satellite | L | P1 | Q |
|---|---|---|---|---|
| 3 | Comprendere, non interpretare (e i quantificatori universali) | 12 | Demenza associata ad AIDS | vf: quantificatori, «solo il brano» |
| 4 | Vero, falso o non deducibile | 12 | Avocado; Ristrutturazione delle aziende | vf (la maggior parte) |
| 5 | Tema centrale e scopo dell'autore | 12 | Car sharing | brano: tema centrale |
| 6 | Cancellazioni e distorsioni (soggetti mancanti, paragoni senza termine, causa ed effetto non detti) | 13 | Mercato delle traduzioni | vf: successione e causa; brano: associazione e causa |
| 7 | Possibile o certo: operatori modali e doppie negazioni | 13 | Risate sincere o finte | brano: modali, doppia negazione |
| 8 | Dettagli, implicazioni e fonte, anche su brani lunghi | 13 | WWF e turismo; Scimpanzé (domande 1–5); Dieta mediterranea (domande 6–10) | brano: dettagli e numeri, «quale è corretta» |

**Pianeta: Valutazioni e distrattori**

| # | Satellite | L | P1 | Q |
|---|---|---|---|---|
| 9 | Conferma, va contro, non ha influenza | 20 | Esempi base ed esempi aziendali (slide 5–24) | valutazioni (tutti i 30) |
| 10 | Dati superflui e distrattori | 20 | Domande 1–3 (Segreteria, Marco, Giulio) | *nuovi*, più i distrattori delle simulazioni |

## 🔢 Ragionamento quantitativo

**Pianeta: Aritmetica e algebra**

| # | Satellite | L | P1 | Q |
|---|---|---|---|---|
| 11 | Numeri, frazioni, potenze e radici (razionali e irrazionali, da decimale a frazione, esponenti frazionari) | 14 | Quiz 1–2, 20–21, 38 | calcolo: frazioni, potenze |
| 12 | Equivalenze e proporzioni | 14 | Quiz 1–8 (equivalenze, litri) | calcolo: equivalenze, proporzioni |
| 13 | Percentuali e media (anche a scaglioni e con le formule inverse) | 14 | Quiz 9–11, 15–17 | calcolo: percentuali, media |
| 14 | Equazioni e sistemi (primo grado, sistemi, grado superiore, quadrato di binomio) | 14 | Quiz 12–14, 22–23, 39 | calcolo: equazioni |

**Pianeta: Problem solving**

| # | Satellite | L | P1 | Q |
|---|---|---|---|---|
| 15 | Il metodo e i problemi con le equazioni (età, numeri) | 15 | Roberto e Carlo; Numero e quadruplo; Q7–8, Q12 | problemi: equazioni |
| 16 | Lavoro a ritmo uguale e diverso | 15 | 8 meccanici; Marco, Pietro e Luigi | problemi: lavoro |
| 17 | Moto e ingranaggi (andata e ritorno, verso opposto, rapporti) | 15 | Angelo e l'autobus; Ingranaggi; Domanda 12 (file 02) | problemi: velocità, proporzioni |
| 18 | Costi, pareggio e scaglioni | 15 | Q6 muro, Q15 evento, Q16 libri, Q17 taxi | problemi: rapporti; *nuovi* |
| 19 | Conteggi e somme (tornei, somme in fila) | 15 | Domanda 3 scoiattoli; Domanda 14 torneo | *nuovi* |

**Pianeta: Geometria**

| # | Satellite | L | P1 | Q |
|---|---|---|---|---|
| 20 | Rette nel piano cartesiano (punti allineati, y = mx + q, parallele e perpendicolari) | 16 | Quiz 18, 24–25, 32–37 | geometria: rette |
| 21 | Figure piane: perimetri, aree, cerchio | 16 | Quiz 19 (perimetro) | geometria: aree, cerchio, angoli |
| 22 | Pitagora ed Euclide | 16 | Quiz 31 | geometria: Pitagora |
| 23 | Solidi e spazio (volumi, superfici, prismi, piramidi, rette e piani, diedri) | 16 | *nessun esercizio nel syllabus: da scrivere* | *nuovi* |

## 🧩 Deduzione logica

**Pianeta: Logica formale e sillogismi**

| # | Satellite | L | P1 | Q |
|---|---|---|---|---|
| 24 | Condizione sufficiente e contronominale | 17 | Studente che si applica; Giovanna e Matteo; Marco e il sole | condizioni: sufficiente |
| 25 | Condizione necessaria, «se e solo se», «oppure» | 17 | Fido; Benedetta; Domande 6–8 | condizioni: necessaria, almeno e al massimo |
| 26 | Sillogismi e insiemi | 17 | Francesco, ciclisti e biscotti; Domande 1–3 | condizioni: sillogismi |

**Pianeta: Logica concettuale e relazionale**

| # | Satellite | L | P1 | Q |
|---|---|---|---|---|
| 27 | Negazioni e doppie negazioni («non tutti» = «almeno uno no») | 18 | Doppia negazione 1 e 2 | negazioni: quantificatori, «e» e «o» |
| 28 | Analogie, sinonimi e contrari (anche unità di misura e grandezze) | 18 | Intonso/Territorio; Serratura/Soluzione; Lama/Libro; Domande 14 e 16 (file 02) | negazioni: analogie |
| 29 | Ordinamenti, posizioni e mentitori | 18 | Ordine del diploma; Gemelli (file 02) | negazioni: relazioni d'ordine; *nuovi* |

## 📊 Interpretazione dei dati

**Pianeta: Grafici e tabelle**

| # | Satellite | L | P1 | Q |
|---|---|---|---|---|
| 30 | Le tre regole di lettura e la stima dalle opzioni | 19 | — (sono la base degli altri tre) | grafici: le tre regole, stima |
| 31 | Grafici lineari e istogrammi | 19 | Import auto; Settimanali; Abaco (Domande 9–12) | grafici: lineari |
| 32 | Grafici a torta | 19 | Agriturismo; Negozio 2009; Trasporti; Michele | grafici: quote |
| 33 | Tabelle a doppia entrata | 19 | Pallacanestro; Occhiali; Impiegati; Stipendi | grafici: tabelle, unità |

Approvato: il 30 non è un satellite; le tre regole e la stima sono il «Leggi e guarda» dei satelliti 31–33.

## 🧠 Metodo di studio e memoria (Livello 1, offerta a parte)

**Pianeta: Memoria e concentrazione**
1. Come si ricorda: sensi, associazioni, emozioni (lezione 1)
2. Attenzione e pause (lezione 2)
3. Tanti modi di essere intelligenti, e la fantasia si allena (lezione 3)
4. Calma prima della prova: rilassamento e ansia (lezione 4)

**Pianeta: Visualizzazione e associazione**

5. Immagini, suoni e sensazioni (lezione 5)
6. Immagini strane, in movimento, vivide (lezione 6)
7. Dare un'immagine alle parole astratte (lezione 6)
8. Pensare in modo flessibile e brainstorming (lezione 7)

**Pianeta: Sistemi per ricordare e ripasso**

9. Il codice fonetico dei numeri (lezione 8)
10. Le 100 immagini dei numeri (lezione 8)
11. Liste e date (lezione 9)
12. Mappe mentali (lezione 9)
13. Ripasso a intervalli (lezione 10)
14. Il piano di studio e l'impegno con sé stessi (lezione 10)

Nomi generici al posto di quelli del libro e del syllabus: «P.A.V.», «Schedario Mentale», «Metodo Cordua» non compaiono.

## Decisioni (17/12/2026)

Tutti i punti sotto sono stati decisi come in «Correzioni approvate». Resta il testo per memoria.

1. **Lezioni 11–13: il syllabus e il materiale non coincidono.** Secondo il syllabus la lezione 11 tratta già comprendere e interpretare,
   quantificatori e vero/falso, con i tre brani (AIDS, avocado, aziende). Il materiale docente invece li mette nella 12. Allo stesso modo,
   cancellazioni, distorsioni e modali sono nella 12 per il syllabus e nella 13 per il materiale. **Ho seguito il materiale**, perché è
   quello che si fa in aula: la lezione 11 resta solo struttura, regole e punteggio.
2. **Quesiti dei passi 2–3.** Dividendo i 270 quesiti di LUISS sui nuovi satelliti, molti restano con 4–8 quesiti. Nove satelliti non ne
   hanno nessuno: 1, 2, 10, 18, 19, 23, 29 in parte e i due di logica senza fonte. Propongo di arrivare ad almeno 10 quesiti per
   satellite con quesiti nuovi, scritti dall'AI sul modello delle slide e marcati «da verificare». In tutto sono circa 150 quesiti nuovi.
   I 50 quesiti `dt` del Test di partenza restano al diagnostico.
3. **Esercizi che citano il «file 02»** (scoiattoli, incontro, torneo, gemelli, grandezze fisiche, tenace/duttile). Nella cartella non c'è
   quel file e il materiale docente della lezione 18 non ha mentitori né ordinamenti. Servono quel file o la scelta di riscriverli da zero.
4. **Lezione 16: due file.** Uno ha 26 slide (`…NumericoIII_Geometria_Materiale_Docente`), l'altro 13 (`…Ragionamento_numerico_III_e_Geometria`).
   Userei il primo: va bene?
5. **Livello 1 e precisione scientifica** (è un corso a pagamento e l'app promette contenuti affidabili). Il libro e il syllabus presentano
   come fatti alcune idee che la ricerca non sostiene:
   - i «280 quintilioni di bit» del cervello;
   - la musica barocca a 60 battute che induce uno «stato alpha» e la suggestopedia;
   - gli stili di apprendimento visivo, uditivo e cinestesico come canale dominante da individuare;
   - la divisione netta tra emisfero sinistro logico ed emisfero destro creativo.

   Propongo di tenere le tecniche, che funzionano davvero come esercizi di memoria (immagini, associazioni, codice fonetico, luoghi,
   ripasso a intervalli, pause), e di togliere o correggere queste affermazioni: per esempio «molti trovano utile una musica calma»
   invece di «induce lo stato alpha». La scelta spetta all'autore, perché cambia il programma delle lezioni 1, 4, 5 e 7.
6. **«F.A.R.E.»** (Focalizzare, Analizzare, Risolvere, Eseguire) per il problem solving è nel syllabus: lo tengo come nome del metodo del
   corso, oppure va trattato come i nomi del Livello 1?
7. **Simulazione parziale 2:** il syllabus cita la probabilità, che nessuna lezione spiega. La simulazione va tenuta sugli argomenti delle
   lezioni.

## Ragionamento verbale: scritto il 17/12/2026

I contenuti sono in `verbale.json`, prodotto da `build_verbale.py`. Il formato delle voci è quello di `testi/luiss-*.json`.

**Cosa c'è:** 9 satelliti, 80 voci (33 dalle slide, 47 nuove) e 90 quesiti LUISS assegnati ai nuovi satelliti. Ogni satellite ha almeno
10 quesiti nei passi 2–3, il riquadro «Leggi e guarda» e la strategia.

**Esercizi spostati rispetto alla tabella:**
- satellite 6: l'intervista sulla musica (lezione 13, slide 9);
- satellite 7: Marco e il magistrato, Andrea;
- satellite 8: le risate (fonte) e le traduzioni (dettagli);
- satellite 9: le domande 1–3 della lezione 20, che sono valutazioni;
- satellite 10: esercizi nuovi dell'AI, perché la lezione 20 non ha esercizi sui distrattori.

**Ids dei nuovi nodi:**
- sistema `aba-verbale`;
- pianeti `aba-architettura`, `aba-lettura`, `aba-valdistr`;
- satelliti `aba-regole`, `aba-comprendere`, `aba-vf`, `aba-tema`, `aba-cancellazioni`, `aba-modali`, `aba-dettagli`,
  `aba-valutazioni`, `aba-distrattori`;
- quesiti `aba.<argomento>.<nn>`.

**Per il codice:** 3 voci delle slide hanno 5 opzioni (oggi i quesiti LUISS ne hanno 3 o 4).

## Decisioni del 18/12/2026 e Ragionamento quantitativo

**Verbale aggiornato** (`verbale.json`):
- Nel primo satellite c'è il nuovo contenuto «Com'è fatto il test».
- Il nome di Boulez è stato rimesso.
- Le valutazioni seguono il criterio del docente. Nel passo 1 sono tornati i 6 esempi delle slide.
- I 30 quesiti di valutazione LUISS sono copiati come `aba.val.31–60`. In due la risposta cambia in «conferma»: l'abbaiare dal giardino del vicino (val.10) e il capo che assegna un progetto (val.17). La galassia LUISS non cambia.

**Quantitativo** (`quantitativo.json`, prodotto da `build_quantitativo.py`):
- 13 satelliti, ognuno con almeno 10 quesiti nei passi 2–3.
- 125 voci: dalle slide, dagli esercizi di problem solving del file 02 (presi così come sono) e nuove.
- Tutti i 90 quesiti LUISS di calcolo, problemi e geometria sono assegnati.
- Il quiz 8 aveva due opzioni «50»: la quarta è diventata «100».
- Nella soluzione della portaerei vale la correzione del materiale docente: la risposta è la terza.

## Da far vedere al docente

Correzioni fatte nei contenuti di Dextera. Il docente deve controllarle e correggere anche le sue slide, così l'app e la lezione live dicono la stessa cosa.

**Lezione 11 (regole, tempi, punteggio)**
1. Slide 10: il consiglio «rispondi prima alle sicure, salta le incerte e tornaci» non vale, perché la navigazione è solo in avanti. Diventa: ogni domanda si chiude quando la incontri; 68 minuti per rispondere e 7 per controllare.
2. Slide 11: «rispondere a caso non conviene quasi mai» è sbagliato. Con −0,25 una risposta a caso vale in media 0 con 5 opzioni, +0,06 con 4 e +0,17 con 3. Conviene rispondere appena si esclude un'opzione.

**Lezione 12**
3. Quantificatori universali («tutti», «sempre»…): sono un segnale da controllare, non la regola che l'opzione sia «quasi sempre quella giusta».

**Lezione 13**
4. Scimpanzé, domanda 4: c'erano due risposte giuste («flessibile» e «morbido»). La terza opzione ora è «il legno più forte».
5. Andrea: la soluzione «potrebbe aver detto la verità» andava oltre il testo. Ora è «è possibile che non abbia affermato il falso».

**Lezione 20 (valutazioni) e quesiti di Dextera riallineati al criterio del docente**
6. val.10, il cane che abbaia spesso dal giardino del vicino: la risposta passa da «non ha influenza» a «conferma».
7. val.17, il capo che «ha assegnato» un progetto importante: la risposta passa da «non ha influenza» a «conferma».
8. Da confermare: val.19 (Dario va in ufficio in bicicletta → abita in città?) e val.30 (Lisa e Nadia hanno lo stesso cognome → sono sorelle?). Restano «non ha influenza» perché manca la parola chiave.

**Lezioni 14–16 (quantitativo)**
9. Quiz 8 (proporzione): due opzioni erano «50». La quarta ora è «100».
10. Quiz 35 (y = −8 e y = −3x): la slide non ha la soluzione. Messa «incidenti»: il prodotto dei coefficienti è 0, non −1.
11. Portaerei: nelle slide V0 la soluzione indica la quarta opzione, ma la giusta è la terza. Il materiale docente la corregge già.
12. File 02, problem solving, domanda 12 (due auto): il conto dà 46,7 km/h e l'opzione giusta dice «circa 45». Resta, perché è la più vicina; la spiegazione dà il conto esatto.
13. File 02, problem solving, domanda 9 (spot): la soluzione presuppone il testimonial pagato una volta sola per tutti gli spot. Resta così; la spiegazione lo dice.

**Lezioni 17–18 (deduzione logica)**
14. Lezione 17, grattacielo di fronte al tribunale: anche la quarta opzione («non ci sono Studi associati di commercialisti») è certa, e lo dice il docente stesso. Due risposte giuste: la quarta ora è «ci sono più aziende multinazionali che studi di avvocati».
15. Lezione 18, «non c'è alcun motivo di affermare che a casa non vi sia nessuno»: la soluzione «si può affermare che vi sia qualcuno» va oltre il testo, come Andrea nella lezione 13. La mancanza di motivi lascia solo una possibilità: la terza opzione ora è «è possibile che a casa vi sia qualcuno».
16. Lezione 17, Fido: nella proposta era nel satellite della condizione necessaria, ma è una condizione sufficiente. Spostato nel primo satellite.
17. File 02, logica, domanda 11 (Far West): nella tabella delle soluzioni il segno «ESATTA» sta accanto a una cella con le opzioni 2–4, e non si capisce quale indichi. Risposta messa: la terza («senza cappello → senza stivali» rovescia l'implicazione). La quarta è vera.
18. File 02, logica, domanda 12 (prova orale): la soluzione indica Elena (media 8/10, ammessa). Il testo però non dice nulla delle sue prove scritte, e così nessuna situazione è incompatibile. Opzione riscritta: «… non ha superato una delle prove scritte ed è ammessa alla prova orale».
19. File 02, logica, domande 24–31: sono valutazioni, non logica. Sono state messe nel satellite delle valutazioni (aba.val.61–68). Le risposte del file 02 sono coerenti con il criterio del docente.

**Lezione 19 (interpretazione dei dati)**
20. File 02, dati, domande 1–3 (vendite per zona): nel file la tabella non si legge, e la soluzione della domanda 3 divide per il totale della riga (490/750), mentre la domanda 1 divide per il totale della zona. Con il criterio della domanda 1 la risposta della 3 cambierebbe. Non usate: servono la tabella originale e il criterio.
21. File 02, dati, domanda 4 (settimanali di uomini e donne): i valori mese per mese delle donne non si leggono nel file. Non usata (gli uomini ci sono già nella lezione 19).
22. File 02, dati, domanda 13: il testo è uguale alla 12, ma la soluzione parla del 37% del budget con opzioni diverse; nessuna coppia di città fa 37%. Non usata.
23. File 02, dati, domanda 5 (annunci): nel file il grafico non si legge; la tabella riporta solo le righe «Divertimenti» e «Totale», con i valori della soluzione.
24. Lezione 19, occhiali (slide 17): «la differenza è molto vicina allo zero» si può difendere. La risposta resta «5.000 pezzi in più», come dice il docente; la spiegazione lo chiarisce.

## 🧠 Livello 1: satelliti proposti, uno per lezione live (18/12/2026, da approvare)

Sistema «Metodo di studio e memoria» 🧠. Fonte: materiale docente in `kb/Livello1` (lezioni 1–10); il libro solo con parole nostre. Nessun nome
registrato: le tecniche hanno nomi descrittivi. Correzioni scientifiche già decise (punto 5 delle decisioni del 17/12).

**Pianeta: Come funziona la memoria** (lezioni 1–4)
| # | Satellite | L | Cosa contiene | Correzioni |
|---|---|---|---|---|
| 1 | Le tre basi della memoria: sensi, associazioni, emozioni | 1 | perché si dimentica, i tre ingredienti, esercizi su sensi e associazioni | via i «280 quintilioni di bit» e «l'hard disk mnemonico» come dato: «la memoria a lungo termine non ha un limite pratico» |
| 2 | Attenzione e pause | 2 | curva dell'attenzione, blocchi di 20–40 minuti, la pausa giusta, il proprio piano settimanale | il tour della piattaforma del corso diventa «Come si usa Dextera» (calendario, Leggi e guarda, giochi) |
| 3 | Test di partenza e falsi miti sulla memoria | 3 | il diagnostico (i 50 quesiti `dt` già esistenti), «non ho fantasia», la fantasia si allena | le intelligenze multiple presentate come un modo di vedere, non come fatto dimostrato |
| 4 | Calma prima della prova | 4 | rilassamento guidato, ansia da prestazione come energia da indirizzare, respiro lento (4-7-8) | via «stato Alpha» e musica barocca a 60 battute: «molti trovano utile una musica calma»; il respiro come tecnica per calmarsi, senza promesse |

**Pianeta: Immagini e associazioni** (lezioni 5–7)
| # | Satellite | L | Cosa contiene | Correzioni |
|---|---|---|---|---|
| 5 | Visualizzare con tutti i sensi | 5 | immaginare con vista, udito, tatto; la visualizzazione si allena; combinare i sensi | via il «canale dominante» VAK da scoprire: tutti usano tutti i sensi, e combinarli aiuta |
| 6 | Immagini strane, in movimento, vivide, e le parole astratte | 6 | la tecnica delle «immagini assurde» (nome descrittivo al posto di P.A.V.), coppie di parole; dare un'immagine a parole astratte e cognomi partendo dal suono | — |
| 7 | Pensare in modo flessibile: il brainstorming | 7 | regole del brainstorming, il momento di rottura, catene di associazioni, allenamento quotidiano | via «emisfero sinistro logico, destro creativo»: le due metà lavorano sempre insieme |

**Pianeta: Sistemi per ricordare e ripasso** (lezioni 8–10)
| # | Satellite | L | Cosa contiene | Correzioni |
|---|---|---|---|---|
| 8 | Il codice fonetico dei numeri e le 100 immagini | 8 | tabella numeri–consonanti, regole (doppie, vocali), dal numero alla parola, le immagini da 0 a 100 (nome descrittivo al posto di «Schedario Mentale») | — |
| 9 | Ricordare liste, sequenze e mappe mentali | 9 | il metodo in tre passi su una lista, due immagini in sequenza per informazioni complesse, quando usare una mappa mentale | — |
| 10 | Ripasso a intervalli e impegno con sé stessi | 10 | comprendere non è ricordare, curva dell'oblio, cicli di ripasso, diario dei ripassi, autocontratto, prova finale | la curva dell'oblio con numeri indicativi, non come legge esatta |

Giochi (passi 2–3): esercizi di memoria con il tempo (liste, coppie, numeri con il codice fonetico, date), domande su cosa funziona e cosa è un mito,
riconoscere l'errore in un piano di studio. Almeno 10 quesiti per satellite, tutti «AI» e da verificare: il materiale del Livello 1 non ha quiz.

**Livello 1 (lezioni 1–10), scritto il 18/12/2026 in `livello1.json`**
25. Lezione 4: lo «stato Alpha» e le onde cerebrali come chiave dell'apprendimento, e la musica barocca a 60 battute che lo «favorisce», non hanno basi solide. Nell'app: calma vigile, respirazione lenta, rilassamento muscolare; «molti trovano utile una musica calma, senza parole e a basso volume».
26. Lezione 4: il respiro 4-7-8 è presentato come una delle tecniche di respirazione lenta che a molti aiuta a calmarsi, senza effetti dimostrati sulla prova; se trattenere dà fastidio, si accorciano i tempi.
27. Lezione 5: il «canale dominante» (visivo, uditivo, cinestesico) da scoprire non ha prove. Nell'app: tutti usano tutti i sensi, si possono avere preferenze, combinarli aiuta.
28. Lezione 7: emisfero sinistro logico e destro creativo, e «la scuola allena solo il sinistro», sono una semplificazione; anche «la tecnica lavora sull'emisfero destro» (lezioni 7 e 8). Nell'app: il cervello lavora intero.
29. Lezione 6: «la mente non distingue un'esperienza vissuta da una immaginata» è attenuata: immaginare in modo vivido usa in parte gli stessi meccanismi della percezione.
30. Lezioni 6, 9 e 10: aggiunto «capire prima di memorizzare» (approvato dall'autore il 19/12/2026). L'immagine assurda serve solo per i dati senza logica (nomi, date, sigle, formule, elenchi), dopo aver capito; quattro passaggi (capire, filtrare i dati, spiegare a libro chiuso, richiamo mirato); esempio dell'azione revocatoria (art. 2901 c.c., con 29 «nube» e 01 «seta»). Il docente dovrebbe dirlo anche nelle lezioni live.
30. Lezione 8: tolto il consiglio della musica barocca mentre si imparano le 100 immagini.
31. Lezione 9, slide 14: «1800 → T-S → tassa» è un errore: con il codice «tassa» vale 10. Togliendo gli zeri finali, 1800 → 18 → T-F → «tuffo» (che è anche l'immagine del 18).
32. Lezione 10: «nelle prime 24 ore si perde circa l'80%» è un numero indicativo, non una legge: dipende dal materiale. Penfield e Buzan non sono citati come prove. Aggiunto il ripasso attivo (provare a ricordare senza guardare) come modo migliore di ripassare.
33. Lezione 3: le intelligenze multiple sono presentate come un modello utile, non come una misura dimostrata. Il test di partenza è richiamato, non copiato (resta una prova della galassia).
34. Lezione 2: «20–40 minuti» è un'indicazione pratica da adattare, non una regola esatta.
35. Nomi: «tecnica della scena assurda» al posto di P.A.V., «le 100 immagini dei numeri» al posto di Schedario Mentale; il Metodo Cordua non compare.

**Livello 1, fase 2 dei contenuti (19/12/2026): esempi svolti ed esercizi con l'aiuto che cala.** Approvata dall'autore insieme al «Livello 1 senza
docente», per sostituire la correzione in diretta della live. Scritti dall'AI in `build_livello1.py`: da verificare tutti dal docente di ABA.
Forma: quesiti nuovi del passo 1 («Il metodo»), con gli id che proseguono la numerazione. Non sono schede, perché i satelliti 6, 9 e 10 ne hanno già 10.
L'esempio svolto e l'esempio modello stanno nel «concetto», che l'app mostra prima della domanda. Nella prima lezione arrivano in quest'ordine, dopo i
quesiti di prima: al massimo 8 per passo, quante sono le domande di una lezione (lo script si ferma se sono di più). Campo `forma` della voce:
`esempio`, `aiuto-alto` (quasi tutti i passi dati), `aiuto-medio` (solo il primo passo), `solo-consegna`, `modello` (esempio modello e lista di controllo).
Campo `ricordare`: i «dati da ricordare» (nomi, date, sigle, formule, elenchi senza logica). Si mette sui quesiti nuovi e su 11 di prima: Canberra,
mitocondrio, Gronchi, Kanchenjunga, Mesopotamia, Pascoli, Termopili, 1500, 1700, 1800 e l'art. 2901. `importa_aba.py` lo porta in `testi/aba-metodo.json`.
`testi.py` per ora non lo porta in `content/`: lo userà «capire prima di memorizzare».
36. Satellite 1 (`aba.bas.14–17`): esempio «pillow» = cuscino (pila che dà la scossa); sodio = Na (nano che rovescia la saliera); re Giovanni Senzaterra
    e la Magna Carta; Ottawa (otto uova e un alce).
37. Satellite 2 (`aba.att.14–17`): esempio del piano di Chiara (150 minuti, quattro blocchi da 30 minuti, pausa lunga dopo il terzo); pause; due ore di storia; sabato
    9:00–12:30 con due materie.
38. Satellite 3 (`aba.miti.13–16`): esempio «imparare l'inglese dormendo» con le tre domande della strategia; mancini più creativi; «21 giorni per
    qualsiasi abitudine»; caffè prima di dormire.
39. Satellite 4 (`aba.calma.14–17`): esempio di Davide prima della prova (segnale, «sono attivato», 4-7-8, blocco alla domanda 12); interrogazione
    di latino; sera prima della prova; cinque minuti prima di una verifica.
40. Satellite 5 (`aba.sensi.14–18`): esempio del globulo rosso con i cinque passi; mercato medievale; deserto del Sahara; modello del neurone con la
    lista di controllo (precisa, due sensi oltre la vista, movimento, dettaglio unico, ritrovarla in pochi secondi); ghiacciaio.
41. Satellite 6 (`aba.sce.17–20`): esempio «litio, il metallo più leggero» (lite + piuma); Palazzo della Consulta (medico con lo stetoscopio); modello
    «squirrel» → «squillo» con la lista di controllo in 6 punti; Versailles («versa»). Due soli esercizi per restare nelle 8 domande del passo 1.
42. Satellite 7 (`aba.fle.14–17`): esempio della bottiglia di plastica (8 idee, cambi di punto di vista al blocco); cucchiaio; immagine per
    «democrazia»; 50 bicchieri di carta.
43. Satellite 8 (`aba.cod.14–18`), con il codice degli esempi che c'erano già: 1492 = toro (14) + pane (92); 1948 = topo (19) + riva (48); 1989 = topo
    + fibbia (89); modello del Concilio di Trento 1545 = tela (15) + rullo (45), con la lista di controllo per un numero; errore da trovare: Nicea
    325 con «mulo» + «neo» dà 352 (meglio mano + leone); 1861 = tuffo + gita (61).
44. Satellite 9 (`aba.lis.18–21`): esempio dei primi quattro elementi (idrante, palloncino, lite, birillo con tè, neo, peluche, re); re di Roma
    (leone e tacchino per Tarquinio Prisco); modello delle fasi della mitosi con la lista di controllo per una lista; Mercurio, Venere, Terra. Due
    soli esercizi per restare nelle 8 domande.
45. Satellite 10 (`aba.rip.16–19`): esempio del diario di Sara (10 marzo: 17:10, 11 marzo, 17 marzo, 10 aprile; Anco Marzio dimenticato e
    immagine rafforzata); quarta data del diario; ripasso del giorno dopo, con il ragionamento da capire e le date da ricordare; piano a tre settimane dalla prova.
46. Da guardare in particolare: le parole trovate dal suono (pillow/pila, squirrel/squillo, Tarquinio/tacchino, Versailles/versa) e i fatti usati
    negli esempi (Consulta sede della Corte costituzionale, litio metallo meno denso, sodio nel sale, Concilio di Trento 1545, Nicea 325).

**Livello 1: «Leggi e guarda» a carosello (18/12/2026).** In `livello1.json` ogni sezione di «leggi» è una scheda con una sola idea (30–55 parole, conteggio per spazi), da 6 a 9 schede per satellite (`formato: "carosello"`). Tabella del codice fonetico, immagini da 1 a 20 ed esempi svolti stanno interi in schede lunghe (`lunga: true`). Nessun testo promette XP per video o reel.

### Livello 2: «Leggi e guarda» in schede (18/12/2026)
Verbale, quantitativo, logica e dati hanno ora `"formato": "carosello"`, con le stesse regole del Livello 1: una sola idea per scheda, 30–70
parole, al massimo 10 schede per satellite, formule e tabelle in schede `"lunga": true`. La divisione sta in `carosello.py`, che i quattro build
usano prima di scrivere il .json, e si ferma se una scheda esce dalle regole. Sono cambiate 21 sezioni: le lunghe sono state divise, le corte
completate con un esempio. Nel primo satellite, «Il giorno della prova» e «Le regole della piattaforma» ripetevano la navigazione: ora non la
ripetono, e il punteggio è nella stessa scheda di «Rispondere o lasciare in bianco?». Quesiti invariati.
