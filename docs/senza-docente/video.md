# Livello 1 senza docente – copioni dei 10 video

Scritto il 20/12/2026 dalla chat principale per la decisione dell'autore dello stesso giorno: **per ora video fatti con l'AI**, caricati sul
canale YouTube dell'autore, poi sostituiti da video girati con i docenti (stessi copioni come traccia). Un video per satellite del Livello 1
«Metodo di studio e memoria» (`docs/corso-standard-aba/livello1.json`), da 4 a 6 minuti. I contenuti seguono le schede di «Leggi e guarda» e le
correzioni scientifiche del 17/12/2026; gli esempi costruiti nei video sono nuovi, così il video aggiunge qualcosa alle schede invece di
ripeterle. **Testi scritti dall'AI: da far rileggere al docente prima di produrre i video.**

## Regole per tutti i video

- **Dichiarazione dell'AI**, a voce e in sovrimpressione nei primi secondi, e nella descrizione su YouTube: «Questo video è realizzato con
  l'intelligenza artificiale e verrà sostituito da un video dei docenti.»
- **Voce e volti**: nessuna imitazione di persone reali (né docenti di ABA né personaggi noti). Meglio una voce neutra e, al posto del volto,
  grafiche, scritte e disegni semplici che si costruiscono mentre la voce parla.
- **Ragionare ad alta voce**: la voce non elenca regole, costruisce davvero l'esempio, prova, si corregge («no, troppo generico…»). È il cuore
  del video: le schede danno la teoria, il video mostra come si fa.
- **Mai**: prezzi, promesse di risultato («passerai il test», «memoria infallibile»), concorrenti, nomi registrati di metodi, il nome LUISS.
  I numeri sono indicativi quando le schede dicono che lo sono (curva dell'oblio, durata dei blocchi).
- **Pausa attiva**: dove il copione dice **[PAUSA]**, sullo schermo compare «Metti in pausa e prova» per 3 secondi, poi il video continua.
- **Sottotitoli** in italiano (file `.srt` dal copione: la voce legge esattamente il testo della colonna «Voce»). L'app li accende da sola.
- **Formato**: orizzontale 16:9, 1080p. Ritmo della voce calmo, circa 130 parole al minuto (le durate qui sotto vengono da lì).
- **Chiusura** uguale per tutti: «Ora torna nell'app: nel satellite trovi gli esempi, gli esercizi e la domanda su questo video.»

## Kit di produzione

Voce divisa per riga, richieste per le immagini, scaletta e sottotitoli `.srt` di ogni video stanno in [`kit/`](kit/README.md),
generati da questo file con `python3 docs/senza-docente/build_kit.py` (da rilanciare se cambia un copione).

## Come si caricano e si collegano

1. YouTube → Carica video → visibilità **Non in elenco** (non compare nelle ricerche né sul canale; nell'app l'id del video arriva dal server
   solo a chi ha l'accesso). Titolo e descrizione dalla sezione del video qui sotto. «Non è destinato ai bambini». Nella sezione
   «Contenuti alterati o sintetici» di YouTube rispondi **Sì**. Carica il file dei sottotitoli in italiano.
2. Gestionale → la galassia ABA → «Leggi e guarda» del satellite → **＋ Video** come **prima scheda**: titolo, indirizzo YouTube, minuti,
   sottotitoli «italiano», **Video riservato** con «Chi lo vede» = il prodotto `001-metodo-di-studio-e-memoria`, domanda (testo, risposta
   giusta, sbagliate, spiegazione, dalla sezione del video).
3. Guarda l'anteprima, poi **✔ Ho visto il video**, **Attivo**, **Pubblica**.
4. Quando ci sono tutti e 10, l'offerta «Metodo di studio e memoria – senza docente» si può mettere in vendita (`offerta.md`).

## Indice

| # | Satellite (id) | Titolo del video | Durata |
|---|---|---|---|
| 1 | Le tre basi della memoria (`aba-basi`) | Sensi, collegamenti, emozioni: costruiamo un ricordo | ~5 min |
| 2 | Attenzione e pause (`aba-attenzione`) | Organizziamo un pomeriggio di studio | ~4 min |
| 3 | Test di partenza e falsi miti (`aba-miti`) | Vero o mito? Tre domande per capirlo | ~4 min |
| 4 | Calma prima della prova (`aba-calma`) | Da «agitato» a «attivato»: proviamo insieme | ~5 min |
| 5 | Visualizzare con tutti i sensi (`aba-sensi`) | Un'immagine con tutti i sensi | ~4 min |
| 6 | Immagini assurde e parole astratte (`aba-assurdo`) | Dal nome all'immagine: Volta e Canberra | ~6 min |
| 7 | Pensare in modo flessibile (`aba-flessibile`) | Brainstorming dal vivo: oltre il blocco | ~4 min |
| 8 | Codice fonetico e 100 immagini (`aba-codice`) | Dai numeri alle parole: 1492 | ~6 min |
| 9 | Liste, sequenze e mappe mentali (`aba-liste`) | Cinque cose in ordine, e un paragrafo da studiare | ~6 min |
| 10 | Ripasso a intervalli e impegno (`aba-ripasso`) | Ripassare provando a ricordare | ~5 min |

---

## Video 1 – Sensi, collegamenti, emozioni: costruiamo un ricordo

**Satellite**: Le tre basi della memoria (`aba-basi`, pianeta «Come funziona la memoria») · **Durata**: circa 5 minuti · **Minuti nel gestionale**: 5

**Descrizione per YouTube**
> Le tre basi della memoria, sensi, associazioni ed emozioni, applicate a un esempio dall'inizio alla fine: come trasformare un dato che si
> dimentica in una scena che resta. Video del Livello 1 «Metodo di studio e memoria».
> Questo video è realizzato con l'intelligenza artificiale e verrà sostituito da un video dei docenti.

**Copione**

| Tempo | Sullo schermo | Voce |
|---|---|---|
| 0:00 | Titolo del video; in basso la scritta della dichiarazione dell'AI. | Questo video è realizzato con l'intelligenza artificiale e verrà sostituito da un video dei docenti. Oggi costruiamo insieme un ricordo, passo per passo, con le tre basi della memoria. |
| 0:15 | Scritta: «La capitale dell'Australia è Canberra». | Partiamo da un dato che molti sbagliano: la capitale dell'Australia è Canberra, non Sydney. È un dato senza logica: non c'è un ragionamento che porti a Canberra. Si poteva chiamare in un altro modo. Per questo si dimentica. |
| 0:40 | Le tre parole compaiono una alla volta: SENSI · COLLEGAMENTI · EMOZIONI. | Lo trasformiamo con le tre basi. Uno, i sensi: qualcosa che si vede, si sente, si tocca. Due, un collegamento con qualcosa che so già. Tre, un'emozione: sorpresa, divertimento, esagerazione. |
| 1:00 | La parola CANBERRA si divide in CAN… e …BERRA. | Primo problema: «Canberra» non si vede. È un nome. Allora non parto dal significato, parto dal suono. Can… berra. Can, come cane. Berra… birra. Un cane e una birra. Questo sì che si vede. |
| 1:30 | Disegno semplice: un cane accanto a un boccale di birra. | Primo tentativo: un cane vicino a un boccale di birra. Chiudo gli occhi… è debole. Sono due cose una accanto all'altra, non fanno niente. Fra due giorni non me la ricordo. |
| 1:50 | Il cane afferra il boccale con le zampe e beve; la schiuma gli finisce sul muso. | Le faccio agire una sull'altra: il cane prende il boccale con le zampe e beve tutto d'un fiato, la schiuma gli cola sul muso. Va meglio: adesso c'è un'azione. |
| 2:15 | Compare l'Australia: il cane è seduto nel marsupio di un canguro gigante che salta. | Ma manca il collegamento con l'Australia. Che cosa so già dell'Australia? I canguri. Allora il cane è seduto nel marsupio di un canguro, e beve la birra mentre il canguro salta. |
| 2:40 | Il canguro diventa enorme, salta sopra il Teatro dell'Opera di Sydney; la birra schizza ovunque; suono «boing». | Ora l'emozione. Il canguro è alto come un palazzo, e a ogni salto la birra schizza in faccia ai turisti. E salta proprio sopra Sydney, senza fermarsi: Sydney non è la capitale, il canguro la scavalca e va oltre. |
| 3:10 | Scritta: «Chiudi gli occhi: la scena c'è?» | Ultimo controllo, sempre: chiudo gli occhi. Vedo il canguro gigante, il cane nel marsupio con la birra, Sydney che resta indietro. Sì, la scena c'è. Cane… birra… Canberra. |
| 3:35 | **[PAUSA]** Scritta: «Tocca a te: la capitale del Canada è Ottawa». | Tocca a te. La capitale del Canada è Ottawa. Metti in pausa e prova: trova nel suono una parola che si vede, falla agire con qualcosa che sai del Canada, e rendila esagerata. |
| 3:55 | Esempio possibile: un enorme numero 8 di ghiaccio («otto») che pattina su un lago gelato e travolge un alce. | Un esempio, tra i tanti possibili: «Ottawa» comincia come «otto». Un otto enorme, di ghiaccio, che pattina su un lago gelato e travolge un alce. Il tuo può essere diverso: va bene, anzi, è meglio se è tuo. |
| 4:20 | Riassunto: immagine + collegamento + emozione = ricordo che dura. Poi: ripassi (satellite 10). | La formula è questa: immagine, collegamento, emozione. Ricorda però: serve per i dati senza logica, non per tutto. E per tenere il ricordo nel tempo servono i ripassi, che vedrai nell'ultimo satellite. |
| 4:45 | Chiusura comune. | Ora torna nell'app: nel satellite trovi gli esempi, gli esercizi e la domanda su questo video. |

**Domanda sul video**
- Testo: Nel video, perché il primo tentativo (un cane accanto a un boccale di birra) è stato scartato?
- Giusta: Le due immagini stavano solo vicine, senza agire una sull'altra.
- Sbagliate: Il cane e la birra non si possono vedere. · Mancava il nome «Canberra» scritto nella scena. · Una scena deve sempre essere realistica.
- Spiegazione: Il collegamento è forte quando le immagini agiscono una sull'altra: il cane che beve dal boccale, non un cane vicino a un boccale.

---

## Video 2 – Organizziamo un pomeriggio di studio

**Satellite**: Attenzione e pause (`aba-attenzione`) · **Durata**: circa 4 minuti · **Minuti**: 4

**Descrizione per YouTube**
> Come dividere un pomeriggio di studio in blocchi con le pause, e come fare una pausa che fa davvero riposare. Video del Livello 1
> «Metodo di studio e memoria».
> Questo video è realizzato con l'intelligenza artificiale e verrà sostituito da un video dei docenti.

**Copione**

| Tempo | Sullo schermo | Voce |
|---|---|---|
| 0:00 | Titolo; dichiarazione dell'AI. | Questo video è realizzato con l'intelligenza artificiale e verrà sostituito da un video dei docenti. Oggi pianifichiamo insieme un pomeriggio di studio vero. |
| 0:12 | Una linea del tempo dalle 15:00 alle 19:00, tutta piena: «STUDIO». | Ecco come lo pianificano in molti: dalle tre alle sette, quattro ore di fila. Sembra il massimo dell'impegno. Ma l'attenzione non resta costante: sale nei primi minuti, resta alta per un po', poi cala. Nell'ultima ora leggi, ma trattieni poco. |
| 0:45 | Una curva dell'attenzione che sale e poi scende lentamente. | Questa curva è solo un'immagine per capire, non una misura esatta: cambia da persona a persona e con la materia. Il punto è che dopo un certo tempo continuare costa tanto e rende poco. |
| 1:05 | La linea si divide: blocchi da 30 minuti, pause da 5–10. | Allora ragioniamo a blocchi. Come indicazione pratica, da venti a quaranta minuti. Io scelgo trenta per cominciare. Tre e zero zero, primo blocco, timer. Tre e trenta, pausa di cinque, dieci minuti. |
| 1:35 | Dopo il terzo blocco una pausa più lunga, evidenziata. | Secondo blocco, terzo blocco. Dopo tre o quattro blocchi faccio una pausa più lunga, per esempio venti minuti. Poi riprendo. |
| 1:55 | Due colonne: a sinistra telefono e social (barrati), a destra alzarsi, acqua, finestra, stretching. | E durante la pausa che cosa faccio? La tentazione è il telefono. Ma i social catturano l'attenzione con cose nuove, la pausa si allunga e tornare a studiare è più difficile. Meglio alzarmi, camminare, bere un bicchiere d'acqua, guardare fuori dalla finestra. |
| 2:25 | Il pomeriggio completo, con un segno a fine giornata: «Che cosa ha funzionato?» | A fine giornata guardo il piano: trenta minuti erano troppi? Troppo pochi? Domani aggiusto. La durata giusta la trovi provando, non te la può dare nessuno. |
| 2:50 | Una luna e un letto. | Un'ultima cosa: anche il sonno fa parte dello studio. Dormire bene aiuta a fissare ciò che hai studiato. La notte in bianco prima di una verifica peggiora proprio attenzione e memoria. |
| 3:10 | **[PAUSA]** Una griglia vuota della settimana. | Tocca a te. Metti in pausa: prendi un giorno della settimana, conta le ore che hai e dividile in blocchi con le pause. Scrivilo. Nell'app puoi anche scegliere giorni e ora di studio, e ti ricorderà quando è il momento. |
| 3:35 | Riassunto: blocchi 20–40 minuti · pausa 5–10 senza telefono · pausa lunga ogni 3–4 blocchi · aggiusta. | Riassumendo: blocchi da venti a quaranta minuti, pause brevi senza telefono, una pausa lunga ogni tre o quattro blocchi, e alla fine della giornata aggiusti. |
| 3:55 | Chiusura comune. | Ora torna nell'app: nel satellite trovi gli esempi, gli esercizi e la domanda su questo video. |

**Domanda sul video**
- Testo: Perché nel video la pausa non si fa con il telefono?
- Giusta: I social catturano l'attenzione: la pausa si allunga e tornare a studiare è più difficile.
- Sbagliate: Il telefono stanca la vista più dello studio. · Le pause devono durare almeno venti minuti. · Durante la pausa bisogna ripassare.
- Spiegazione: Una pausa che riposa davvero è alzarsi, bere, guardare fuori: così si torna al blocco successivo senza fatica.

---

## Video 3 – Vero o mito? Tre domande per capirlo

**Satellite**: Test di partenza e falsi miti sulla memoria (`aba-miti`) · **Durata**: circa 4 minuti · **Minuti**: 4

**Descrizione per YouTube**
> Tre domande per riconoscere i falsi miti sulla mente e sullo studio, provate su alcune affermazioni che si sentono spesso. Video del
> Livello 1 «Metodo di studio e memoria».
> Questo video è realizzato con l'intelligenza artificiale e verrà sostituito da un video dei docenti.

**Copione**

| Tempo | Sullo schermo | Voce |
|---|---|---|
| 0:00 | Titolo; dichiarazione dell'AI. | Questo video è realizzato con l'intelligenza artificiale e verrà sostituito da un video dei docenti. Sulla memoria si sentono molte frasi sicure. Oggi impariamo a metterle alla prova. |
| 0:12 | Tre domande in colonna: PROVE? · PROMETTE TROPPO? · «SEI FATTO COSÌ»? | Tre domande. Uno: su quali prove si basa? Due: promette troppo, tutto, subito, per sempre? Tre: mi dice che sono fatto in un certo modo e non posso cambiare? Se la risposta è sì, probabilmente è un mito. |
| 0:40 | Fumetto: «Usiamo solo il 10% del cervello». | Prima frase: «Usiamo solo il dieci per cento del cervello». Domanda uno, le prove: le immagini del cervello in attività mostrano che lo usiamo tutto, con aree più attive in momenti diversi. Domanda due: promette che c'è un novanta per cento nascosto da sbloccare. Promette troppo. È un mito. |
| 1:15 | Fumetto: «La memoria è un dono: o ce l'hai o no». | Seconda: «La memoria è un dono: o ce l'hai o no». Domanda tre: mi dice che sono fatto così e non posso cambiare. Campanello d'allarme. In realtà con un metodo e con i ripassi si ricorda meglio. È proprio quello che faremo in questo corso. Mito. |
| 1:45 | Fumetto: «Rileggere tante volte è il modo migliore per studiare». | Terza: «Rileggere tante volte è il modo migliore». Questa sembra ragionevole, e rileggere dà la sensazione di sapere. Ma le ricerche mostrano che provare a ricordare senza guardare funziona di più. Mito anche questo. |
| 2:15 | Fumetto: «Non sono creativo». | E una frase che diciamo di noi stessi: «Non sono creativo». Domanda tre di nuovo: «sono fatto così». In realtà la fantasia si allena come qualsiasi abilità. Spesso a scuola si allena meno della logica, e ci confrontiamo con chi si esercita da anni. |
| 2:45 | Fumetto: «Le intelligenze multiple». Scritta: «modello utile, non misura dimostrata». | Attenzione però: non tutto quello che non è dimostrato va buttato. Il modello delle intelligenze multiple non è una misura dimostrata, ma è utile per ricordare che ognuno ha punti di forza diversi. Basta sapere che cos'è: un modo di pensare, non una legge. |
| 3:10 | **[PAUSA]** Fumetto: «Si studia meglio la notte prima dell'esame». | Tocca a te. Metti in pausa e passa questa frase per le tre domande: «Si studia meglio la notte prima dell'esame». … È un mito: il sonno aiuta a fissare ciò che hai studiato. |
| 3:35 | Ricordo del test di partenza: «Nessun voto, serve a vedere da dove parti». | Ultima cosa: all'inizio del percorso trovi il test di partenza. Non ha un voto e non conta per l'esame: serve a vedere da dove parti, così più avanti vedi i tuoi progressi. |
| 3:55 | Chiusura comune. | Ora torna nell'app: nel satellite trovi gli esempi, gli esercizi e la domanda su questo video. |

**Domanda sul video**
- Testo: «Con questo integratore ricorderai tutto in una settimana»: quale delle tre domande del video fa scattare subito l'allarme?
- Giusta: Promette troppo, tutto, subito, per sempre?
- Sbagliate: È una frase troppo lunga? · L'ha detta una persona famosa? · Parla di numeri precisi?
- Spiegazione: Promettere tutto e subito è il segnale tipico di un mito.

---

## Video 4 – Da «agitato» a «attivato»: proviamo insieme

**Satellite**: Calma prima della prova (`aba-calma`) · **Durata**: circa 5 minuti · **Minuti**: 5

**Descrizione per YouTube**
> L'ansia come attivazione del corpo, due modi di leggerla e un esercizio di respirazione lenta da fare insieme. Non è un trattamento: se
> l'ansia ti blocca spesso o ti fa stare male, parlane con qualcuno di cui ti fidi o con un professionista, per esempio il medico di
> base o lo sportello di ascolto della tua scuola o università. Video del Livello 1 «Metodo di studio e memoria».
> Questo video è realizzato con l'intelligenza artificiale e verrà sostituito da un video dei docenti.

**Copione**

| Tempo | Sullo schermo | Voce |
|---|---|---|
| 0:00 | Titolo; dichiarazione dell'AI. | Questo video è realizzato con l'intelligenza artificiale e verrà sostituito da un video dei docenti. Perché parlare di calma in un corso di memoria? Perché con troppa tensione è più difficile concentrarsi, creare immagini e ricordare. |
| 0:20 | Una sagoma: cuore che batte, mani sudate, testa con un punto di domanda. | Pensa all'ultima verifica importante. Cuore che batte forte, mani sudate, testa che sembra vuota. Che cos'è? È il corpo che si prepara a qualcosa di importante per te. È attivazione. |
| 0:45 | Due frecce dalla stessa sagoma: «Sono agitato, andrà male» → blocco · «Sono attivato, sono pronto» → energia. | Lo stesso segnale si può leggere in due modi. «Sono agitato, andrà male»: porta al blocco. «Sono attivato, sono pronto»: porta energia. Il corpo è lo stesso, cambia l'interpretazione. Non serve eliminare l'ansia: serve usarla e tenerla a un livello gestibile. |
| 1:20 | Scritta: 4 · 7 · 8. | Ora un esercizio da fare insieme: la respirazione lenta quattro, sette, otto. Inspiri contando fino a quattro, trattieni fino a sette, espiri lentamente fino a otto. Se trattenere ti dà fastidio, accorcia i tempi: quello che conta è che l'espirazione sia più lunga dell'inspirazione. |
| 1:50 | Un cerchio che si gonfia (4 s), resta fermo (7 s), si sgonfia (8 s), con il conteggio. Tre cicli. | Mettiti comodo. Facciamo tre cicli. Inspira… due, tre, quattro. Trattieni… due, tre, quattro, cinque, sei, sette. Espira piano… due, tre, quattro, cinque, sei, sette, otto. (Ripetere per il secondo e il terzo ciclo, stesso ritmo.) |
| 2:50 | Il cerchio si ferma. Scritta: «Sono attivato, sono pronto». | Bene. Ora, sottovoce o nella testa: «Sono attivato, sono pronto». |
| 3:05 | Tre momenti: prima di studiare · prima della prova · quando ti blocchi. | Quando usarla? Prima di studiare, anche solo un paio di minuti. Prima della prova, tre o quattro cicli. E durante la prova, se ti blocchi: un respiro lento, rileggi la domanda una volta, poi decidi e vai avanti. |
| 3:35 | Scritta: «Non garantisce un risultato: aiuta a ritrovare la calma». | Che cosa aspettarsi? È una delle tecniche di respirazione lenta che aiutano molte persone a calmarsi. Non garantisce un voto migliore: è un modo per ritrovare la calma. Prova anche gli altri modi delle schede, come contrarre e rilasciare i muscoli, e tieni quello che funziona per te. |
| 4:05 | Nota su schermo: «Se l'ansia ti blocca spesso, parlane con qualcuno di cui ti fidi o con un professionista». | E se l'ansia ti blocca spesso o ti fa stare male, non restare da solo: parlane con qualcuno di cui ti fidi o con un professionista, per esempio il medico di base o lo sportello di ascolto della tua scuola o università. |
| 4:20 | Una nota musicale, barrata a metà: musica calma sì, parole cantate no. | Un'ultima domanda frequente: la musica. Molti trovano utile una musica calma, senza parole, a basso volume. Le parole cantate di solito disturbano la lettura. Non esiste una musica che attiva il cervello per imparare: conta ciò che aiuta te. |
| 4:45 | Chiusura comune. | Ora torna nell'app: nel satellite trovi gli esempi, gli esercizi e la domanda su questo video. |

**Domanda sul video**
- Testo: Nella respirazione 4-7-8 del video, se trattenere il respiro dà fastidio che cosa si fa?
- Giusta: Si accorciano i tempi, tenendo l'espirazione più lunga dell'inspirazione.
- Sbagliate: Si smette e si respira più in fretta. · Si allunga l'inspirazione. · Si trattiene il respiro più a lungo.
- Spiegazione: Conta che l'espirazione sia più lunga dell'inspirazione; i numeri 4-7-8 si possono adattare.

---

## Video 5 – Un'immagine con tutti i sensi

**Satellite**: Visualizzare con tutti i sensi (`aba-sensi`, pianeta «Immagini e associazioni») · **Durata**: circa 4 minuti · **Minuti**: 4

**Descrizione per YouTube**
> Visualizzare non vuol dire solo vedere: costruiamo un'immagine con vista, udito, olfatto, gusto, tatto e movimento, e vediamo perché le
> immagini precise si ricordano meglio. Video del Livello 1 «Metodo di studio e memoria».
> Questo video è realizzato con l'intelligenza artificiale e verrà sostituito da un video dei docenti.

**Copione**

| Tempo | Sullo schermo | Voce |
|---|---|---|
| 0:00 | Titolo; dichiarazione dell'AI. | Questo video è realizzato con l'intelligenza artificiale e verrà sostituito da un video dei docenti. Visualizzare non vuol dire solo vedere con la mente: vuol dire rappresentarsi qualcosa con qualunque senso. Proviamo. |
| 0:15 | La parola LIMONE, in nero su bianco. | Parto da una parola: limone. Così, scritta, è piatta. Facciamola diventare una scena, un senso alla volta, con cinque domande. |
| 0:30 | Il limone appare: giallo acceso, buccia porosa, una foglia verde. | Uno: com'è? Colore, forma, dimensione. Non un limone qualsiasi: giallo acceso, con la buccia piena di piccoli pori, una foglia verde ancora attaccata. Ed è grande come un pallone. |
| 0:55 | Un coltello lo taglia; suono di taglio e di goccioline. | Due: che suono fa? Lo taglio a metà: sento il coltello che entra nella buccia e le gocce che cadono sul tagliere. |
| 1:15 | Spruzzi di succo, una nuvoletta di profumo. | Tre: che odore, che sapore? Il profumo acido arriva subito. Lo assaggio: è così aspro che strizzo gli occhi. Magari ti è venuta un po' di acquolina in bocca: è la scena che funziona. |
| 1:40 | Una mano che stringe la metà del limone; il succo cola tra le dita. | Quattro: che cosa sento al tatto? Lo stringo: è freddo, la buccia è ruvida, il succo appiccicoso mi cola tra le dita. |
| 2:00 | Il limone rotola giù dal tavolo e rimbalza. | Cinque: si muove? Mi scivola di mano, rotola giù dal tavolo e rimbalza sul pavimento. |
| 2:15 | Le cinque domande in colonna, tutte spuntate. | Ecco: da una parola piatta a una scena con cinque strade per ritrovarla. Ogni senso in più è un'altra strada verso il ricordo. |
| 2:35 | Scritte: «visivo / uditivo / cinestesico?» con un punto di domanda. | Forse hai sentito dire che ognuno ha un canale dominante, visivo, uditivo o cinestesico, e deve studiare solo con quello. Si possono avere preferenze, ma le ricerche non mostrano che studiare solo nel proprio canale faccia imparare di più. Combinare i sensi, invece, aiuta tutti. |
| 3:00 | **[PAUSA]** La parola CHIAVE. | Tocca a te. Metti in pausa: la parola è chiave. Fatti le cinque domande. Com'è, che suono fa, che odore ha, che cosa senti al tatto, si muove? Più è precisa, meglio è: la chiave di casa tua, non una chiave qualsiasi. |
| 3:30 | Riassunto: le cinque domande. Poi: «30 secondi al giorno». | Allenamento per la settimana: ogni giorno un oggetto, trenta secondi, con più dettagli possibile. Come la fantasia, anche la visualizzazione migliora con l'esercizio. |
| 3:50 | Chiusura comune. | Ora torna nell'app: nel satellite trovi gli esempi, gli esercizi e la domanda su questo video. |

**Domanda sul video**
- Testo: Che cosa dice il video del «canale dominante» (visivo, uditivo, cinestesico)?
- Giusta: Si possono avere preferenze, ma studiare solo nel proprio canale non fa imparare di più.
- Sbagliate: Va scoperto con un test prima di studiare. · I visivi ricordano sempre meglio degli altri. · Chi è uditivo non deve usare immagini.
- Spiegazione: Le ricerche non sostengono lo studio nel solo canale preferito; combinare più sensi rende la scena più forte per tutti.

---

## Video 6 – Dal nome all'immagine: Volta e Canberra

**Satellite**: Immagini assurde, in movimento, vivide, e le parole astratte (`aba-assurdo`) · **Durata**: circa 6 minuti · **Minuti**: 6

**Descrizione per YouTube**
> Come si costruisce una scena assurda con i tre ingredienti (fuori misura, in azione, vivida) e come dare un'immagine a un nome che non ne ha
> una, partendo dal suono. E quando non serve farlo. Video del Livello 1 «Metodo di studio e memoria».
> Questo video è realizzato con l'intelligenza artificiale e verrà sostituito da un video dei docenti.

**Copione**

| Tempo | Sullo schermo | Voce |
|---|---|---|
| 0:00 | Titolo; dichiarazione dell'AI. | Questo video è realizzato con l'intelligenza artificiale e verrà sostituito da un video dei docenti. Oggi costruiamo scene assurde, e diamo un'immagine anche ai nomi che non ne hanno una. |
| 0:15 | Tre etichette: FUORI MISURA · IN AZIONE · VIVIDA. Sotto: «agiscono una sull'altra». | Tre ingredienti. Fuori misura: dimensioni sbagliate. In azione: qualcosa si muove. Vivida: un'emozione forte. E una regola sopra tutte: le immagini devono agire una sull'altra, non stare solo vicine. |
| 0:40 | Scritta: «Alessandro Volta inventò la pila elettrica». | Il dato: Alessandro Volta inventò la pila elettrica. Che la pila produca corrente si può capire, e lo capirai studiando fisica. Ma il nome di chi l'ha inventata è un dato senza logica. Ecco dove serve un'immagine. |
| 1:05 | La parola VOLTA; poi tre idee: «volta» di una chiesa · «una volta» · «giravolta». | «Volta» è un nome, non si vede. Parto dal suono. Che cosa conosco che suona così? La volta di una chiesa… «c'era una volta»… una giravolta. La giravolta mi piace: è già un movimento. |
| 1:30 | Una ballerina fa una giravolta accanto a una pila stilo. | Primo tentativo: una ballerina che fa una giravolta vicino a una pila. Mi fermo: sono vicine, non agiscono. E la pila è piccola, non la noto. |
| 1:50 | La pila diventa alta come un grattacielo; la ballerina piroetta in cima. | Fuori misura: la pila è alta come un grattacielo. In azione: la ballerina fa la giravolta in cima alla pila, sul polo positivo. |
| 2:10 | Scintille azzurre; i capelli della ballerina si rizzano; suono di scariche. | Vivida: a ogni giravolta parte una scarica, scintille azzurre ovunque, e i capelli della ballerina si rizzano come se avesse preso la scossa. Ora sì: la giravolta e la pila agiscono una sull'altra. |
| 2:35 | Scritta: «10–20 secondi». La scena resta ferma. | Tengo la scena davanti agli occhi per dieci, venti secondi. Giravolta… Volta… la pila. |
| 2:55 | Torna il canguro del video 1. | Ricordi Canberra del primo video? Era lo stesso metodo: dal suono, cane e birra, poi una scena fuori misura, in azione e vivida. |
| 3:15 | Scritta: CAPIRE o ANCORARE? | Ora la parte più importante: quando non farlo. Le immagini assurde non servono per tutto. Ciò che ha una logica si capisce: perché succede, come funziona. L'immagine serve per i dati senza logica: un nome, una data, una sigla, un elenco; di una formula, solo la forma esatta, dopo averla capita. |
| 3:45 | Due esempi affiancati: «Perché la pila produce corrente» → capisci · «Chi l'ha inventata» → immagine. | Perché la pila produce corrente? Si capisce, e si spiega. Chi l'ha inventata? È un dato: immagine. Trasformare ogni frase in immagine stanca e fa perdere il filo. |
| 4:10 | **[PAUSA]** Scritta: «Il fisico Enrico Fermi». | Tocca a te. Metti in pausa: devi ricordare il nome del fisico Enrico Fermi. Parti dal suono, trova una parola che si vede, poi i tre ingredienti. |
| 4:30 | Esempio possibile: un vigile gigante con il fischietto che grida «Fermi!» e blocca un neutrone che corre come un'auto, rallentandolo. | Un esempio: «Fermi» suona proprio come il comando «fermi!». Un vigile gigante fischia e grida «Fermi!» a un neutrone che sfreccia come un'auto da corsa, e il neutrone rallenta con una frenata fumante: Fermi studiò proprio i neutroni lenti. La tua scena può essere diversa. |
| 5:00 | Nell'app: «🧩 Dato da ricordare», con un campo per scrivere la propria immagine. | Nell'app, accanto a questi dati trovi «Dato da ricordare»: puoi scrivere la tua immagine e la ritrovi nei ripassi. |
| 5:20 | Riassunto: suono → immagine precisa → agiscono → fuori misura, in azione, vivida → 10–20 secondi. Solo per i dati. | Riassumendo: dal suono un'immagine precisa, falle agire, fuori misura, in azione, vivida, e tienila davanti agli occhi qualche secondo. Solo per i dati, dopo aver capito. |
| 5:45 | Chiusura comune. | Ora torna nell'app: nel satellite trovi gli esempi, gli esercizi e la domanda su questo video. |

**Domanda sul video**
- Testo: Nel video, per quale parte dell'informazione sulla pila serve davvero un'immagine assurda?
- Giusta: Il nome di chi l'ha inventata, Volta.
- Sbagliate: Il motivo per cui la pila produce corrente. · Il funzionamento di un circuito. · Tutte le frasi del paragrafo.
- Spiegazione: Ciò che ha una logica si capisce e si spiega; l'immagine serve per i dati senza logica, come un nome.

---

## Video 7 – Brainstorming dal vivo: oltre il blocco

**Satellite**: Pensare in modo flessibile: il brainstorming (`aba-flessibile`) · **Durata**: circa 4 minuti · **Minuti**: 4

**Descrizione per YouTube**
> Un brainstorming fatto davanti a te, con un timer: le prime idee ovvie, il momento del blocco e come ripartire cambiando punto di vista.
> Video del Livello 1 «Metodo di studio e memoria».
> Questo video è realizzato con l'intelligenza artificiale e verrà sostituito da un video dei docenti.

**Copione**

| Tempo | Sullo schermo | Voce |
|---|---|---|
| 0:00 | Titolo; dichiarazione dell'AI. | Questo video è realizzato con l'intelligenza artificiale e verrà sostituito da un video dei docenti. Creare vuol dire unire cose che esistono già in combinazioni nuove e utili. È quello che fai quando colleghi due immagini. Oggi lo alleniamo. |
| 0:15 | Due regole: NESSUN GIUDIZIO · QUANTITÀ PRIMA DELLA QUALITÀ. | Il brainstorming ha due regole. Nessun giudizio: ogni idea si scrive, anche la più strana. Quantità prima della qualità: meglio dieci idee mediocri che restare bloccati a cercarne una perfetta. |
| 0:35 | Un cucchiaio al centro; un timer di 3 minuti parte. | Problema: tutti gli usi possibili di un cucchiaio. Timer di tre minuti. Via. |
| 0:45 | Le idee compaiono come post-it: mangiare, mescolare, assaggiare, misurare lo zucchero. | Mangiare la minestra. Mescolare il caffè. Assaggiare il sugo. Misurare lo zucchero. Ecco: queste sono le idee che verrebbero a chiunque. Le prime idee sono le più ovvie, uguali per tutti. |
| 1:10 | Il flusso si ferma; post-it vuoto; scritta: «Non mi viene più niente». | E… niente. Non mi viene più niente. Ecco il momento importante. È qui che si allena la flessibilità: quando pensi di aver finito. |
| 1:25 | Cinque frecce: FORMA · MATERIALE · PESO · DIMENSIONI · CHI LO USA. | Per ripartire cambio punto di vista. La forma: è concavo, curvo. Il materiale: metallo. Il peso: leggero. Le dimensioni. Chi lo usa: un bambino, un meccanico, un musicista. |
| 1:50 | Nuovi post-it, più veloci: specchio deformante, catapulta per palline di carta, leva per aprire un barattolo, strumento musicale battendolo, segnalibro, pala per una pianta in vaso, stampo per piccole palline di gelato. | Forma curva: uno specchio deformante, se lo guardo dalla parte bombata. Una piccola catapulta per palline di carta. Metallo: una leva per aprire un barattolo. Due cucchiai battuti insieme: uno strumento musicale. Leggero: un segnalibro. Chi lo usa? Un giardiniere: una paletta per una pianta in vaso. Un gelataio: uno stampo per palline di gelato. |
| 2:30 | Il timer suona. Si contano i post-it: 11. Si cerchiano due idee. | Tempo. Undici idee. Solo adesso, alla fine, scelgo: le più originali sono arrivate dopo il blocco, non prima. |
| 2:50 | Scritta: «emisfero sinistro logico, destro creativo?» con una correzione: «lavorano insieme». | Una nota: si sente dire che l'emisfero sinistro è logico e il destro creativo. È una semplificazione. Logica e creatività usano tutte e due le metà del cervello, che lavorano insieme. Non c'è un emisfero da allenare a parte: si allena un'abitudine. |
| 3:15 | **[PAUSA]** Un elastico; timer di 3 minuti. | Tocca a te. Metti in pausa, timer di tre minuti: tutti gli usi di un elastico. Quando ti blocchi, cambia punto di vista. |
| 3:35 | Un quaderno: «10 idee al giorno, stesso problema, qualche settimana». | Per allenarti: un quaderno, un problema semplice, dieci soluzioni al giorno, sempre lo stesso problema per qualche settimana. Restare sullo stesso problema ti costringe a superare le idee facili. |
| 3:55 | Chiusura comune. | Ora torna nell'app: nel satellite trovi gli esempi, gli esercizi e la domanda su questo video. |

**Domanda sul video**
- Testo: Nel brainstorming del video, quando sono arrivate le idee più originali?
- Giusta: Dopo il blocco, cambiando punto di vista.
- Sbagliate: Nei primi secondi, prima di pensare. · Solo dopo aver scartato le idee strane. · Quando il timer era già finito.
- Spiegazione: Le prime idee sono le associazioni più comuni; quelle originali arrivano quando insisti oltre il blocco cambiando prospettiva.

---

## Video 8 – Dai numeri alle parole: 1492

**Satellite**: Il codice fonetico dei numeri e le 100 immagini (`aba-codice`, pianeta «Sistemi per ricordare e ripasso») · **Durata**: circa 6 minuti · **Minuti**: 6

**Descrizione per YouTube**
> Il codice che trasforma le cifre in suoni e i numeri in immagini, provato in tutti e due i sensi, fino a ricordare una data. Video del
> Livello 1 «Metodo di studio e memoria».
> Questo video è realizzato con l'intelligenza artificiale e verrà sostituito da un video dei docenti.

**Copione**

| Tempo | Sullo schermo | Voce |
|---|---|---|
| 0:00 | Titolo; dichiarazione dell'AI. | Questo video è realizzato con l'intelligenza artificiale e verrà sostituito da un video dei docenti. I numeri sono i dati più difficili da ricordare: non si vedono. Oggi li trasformiamo in parole, e le parole in immagini. |
| 0:15 | La tabella del codice, una riga alla volta: 1 T D · 2 N GN · 3 M · 4 R · 5 L GL · 6 C/G dolci · 7 C/G duri · 8 F V · 9 P B · 0 S Z SC. | Ecco il codice: a ogni cifra uno o più suoni consonantici. Uno: T, D. Due: N, GN. Tre: M. Quattro: R. Cinque: L, GL. Sei: C e G dolci, come in «ciao» e «gelo». Sette: C e G duri, come in «casa» e «gatto». Otto: F, V. Nove: P, B. Zero: S, Z, SC. |
| 0:50 | Tre regole: le vocali non contano · le doppie valgono una · conta il suono, non la lettera. | Tre regole. Le vocali non contano. Una doppia vale un solo suono. E conta il suono, non la lettera: la H non si sente, e la C di «casa» è diversa da quella di «cena». |
| 1:10 | La parola PIZZA: si cancellano le vocali; restano P e ZZ. | Prima direzione: dalla parola al numero. Pizza. Tolgo le vocali: P, ZZ. La doppia vale una: P e Z. P è nove, Z è zero. Pizza vale novanta. |
| 1:35 | CHIODO: CH e D. | Chiodo. CH è una C dura: sette. D: uno. Chiodo vale settantuno. Attenzione: la H non conta, ma qui ci dice che la C è dura. |
| 1:55 | **[PAUSA]** La parola CIELO. | Tocca a te: cielo. Metti in pausa. … C dolce, sei. L, cinque. Cielo vale sessantacinque. |
| 2:15 | L'altra direzione: il numero 32 → «mano» (barrata: è l'immagine del 6) → «mina», la mina della matita. | Ora la direzione opposta: dal numero alla parola. Trentadue. Tre è M, due è N. M… N… aggiungo vocali a piacere: mano, mina, menù. «Mano» la scarto: la mano che saluta è già l'immagine del sei. Scelgo «mina», la mina della matita: sottile, grigia, si spezza. |
| 2:40 | Il numero 85: «F/V + L» → «villa», «fila», «vela». | Ottantacinque. Otto è F o V, cinque è L. Villa, fila, vela. Scelgo «vela»: la vedo subito, bianca, gonfia di vento. Una regola: tra le parole possibili scegli sempre quella che si vede meglio. |
| 3:05 | Scritta: «Cristoforo Colombo arrivò in America nel 1492». | Ora usiamo il codice per ricordare una data. Cristoforo Colombo arrivò in America nel millequattrocentonovantadue. Divido il numero in due: quattordici e novantadue. |
| 3:25 | 14 → T/D + R → «toro». 92 → P/B + N → «pane». | Quattordici: T o D, poi R. Toro. Ed è anche l'immagine del quattordici nelle cento immagini. Novantadue: P o B, poi N. Pane, panna, bene. Scelgo «pane». |
| 3:50 | Colombo → «colomba». Scena: una colomba gigante cavalca un toro che nuota nell'oceano e addenta una pagnotta enorme. | E Colombo? Dal suono: colomba. Ora la scena. Una colomba gigante cavalca un toro che attraversa l'oceano a nuoto, e il toro addenta una pagnotta enorme che galleggia davanti a lui. Colomba, Colombo. Toro, quattordici. Pane, novantadue. Millequattrocentonovantadue. |
| 4:25 | La scena resta ferma; scritta «10–20 secondi». | Tengo la scena davanti agli occhi qualche secondo. Perché quel viaggio conta lo capisci studiando la storia; l'immagine serve solo al numero, che altrimenti non ha un posto dove stare. |
| 4:45 | Le immagini da 1 a 10 in griglia, poi da 10 a 19 tutte con T. | Il codice serve anche per un'altra cosa: le cento immagini fisse, da uno a cento. Nelle schede trovi quelle da uno a venti. Lo schema aiuta: da dieci a diciannove cominciano tutte con T o D, perché la prima cifra è uno. |
| 5:10 | Un calendario: «un po' per volta, 1–2 settimane». | Non impararle tutte insieme. Un po' per volta, in una o due settimane, nei due sensi: dal numero all'immagine e dall'immagine al numero. Le userai nel prossimo satellite per ricordare le liste in ordine. |
| 5:35 | Chiusura comune. | Ora torna nell'app: nel satellite trovi gli esempi, gli esercizi e la domanda su questo video. |

**Domanda sul video**
- Testo: Con il codice del video, quale parola vale 95?
- Giusta: Palla
- Sbagliate: Tela · Vino · Muro
- Spiegazione: 9 = P o B, 5 = L, la doppia vale una: P-L → 95. Tela è 15, vino 82, muro 34.

---

## Video 9 – Cinque cose in ordine, e un paragrafo da studiare

**Satellite**: Ricordare liste, sequenze e mappe mentali (`aba-liste`) · **Durata**: circa 6 minuti · **Minuti**: 6

**Descrizione per YouTube**
> Le immagini dei numeri al lavoro: una lista di cinque elementi da ricordare in ordine e a salti, poi un paragrafo studiato con «capire
> prima di memorizzare». Video del Livello 1 «Metodo di studio e memoria».
> Questo video è realizzato con l'intelligenza artificiale e verrà sostituito da un video dei docenti.

**Copione**

| Tempo | Sullo schermo | Voce |
|---|---|---|
| 0:00 | Titolo; dichiarazione dell'AI. | Questo video è realizzato con l'intelligenza artificiale e verrà sostituito da un video dei docenti. Oggi mettiamo al lavoro le immagini dei numeri: prima con una lista, poi con un paragrafo da studiare. |
| 0:15 | Il metodo: posizione → immagine del numero → scena. | Il metodo ha tre passi. Guardo la posizione dell'elemento. Richiamo l'immagine di quel numero. Collego immagine ed elemento con una scena assurda, dieci, venti secondi. |
| 0:30 | La lista numerata da 6 a 10: 6 latte · 7 forbici · 8 ombrello · 9 candela · 10 pallone. | Immagina che siano gli elementi dal sesto al decimo di una lista più lunga: così usiamo immagini nuove. Sei, latte. Sette, forbici. Otto, ombrello. Nove, candela. Dieci, pallone. |
| 0:45 | 6 = una mano che saluta (ciao). Scena: la mano saluta così forte che rovescia un cartone di latte, che schizza ovunque. | Sei: l'immagine è una mano che saluta, «ciao». Una mano gigante che saluta così forte da rovesciare un cartone di latte: il latte schizza ovunque. |
| 1:10 | 7 = go-kart. Scena: un go-kart con due forbici enormi al posto delle ruote davanti, taglia la pista. | Sette: il go-kart. Al posto delle ruote davanti ha due forbici enormi, e mentre corre taglia l'asfalto a strisce. |
| 1:30 | 8 = fungo. Scena: un fungo gigante si apre come un ombrello quando inizia a piovere. | Otto: il fungo. Comincia a piovere e il fungo si apre di colpo come un ombrello, con le stecche che scattano fuori. |
| 1:50 | 9 = fiume Po. Scena: una candela accesa enorme galleggia sul Po; la fiamma non si spegne nemmeno sotto le onde. | Nove: il fiume Po. Sul Po galleggia una candela alta come un campanile, e la fiamma resta accesa anche quando le onde la coprono. |
| 2:10 | 10 = tasso. Scena: un tasso palleggia di testa con un pallone, poi lo buca con i denti. | Dieci: il tasso. Un tasso palleggia di testa con un pallone, sempre più in alto, finché lo morde e il pallone si sgonfia fischiando. |
| 2:30 | **[PAUSA]** Domande sparse: «Che cosa c'era all'8? E al 6?» | Ora verifico, in ordine sparso. Metti in pausa e rispondi: che cosa c'era all'otto? E al sei? … All'otto, il fungo che si apre: ombrello. Al sei, la mano che saluta: latte. Ogni posizione è indipendente: non serve ripartire dall'inizio. |
| 3:00 | Scritta: CAPIRE PRIMA DI MEMORIZZARE · 1 Capisci · 2 Filtra i dati · 3 Spiega a libro chiuso · 4 Ricostruisci a mente. | Ma nello studio vero non hai liste di oggetti: hai paragrafi. Qui servono quattro passaggi. Capisci. Filtra i dati. Spiega a libro chiuso. Nei giorni dopo ricostruisci a mente. |
| 3:20 | Il paragrafo: «La Costituzione italiana è entrata in vigore il 1° gennaio 1948. Stabilisce i diritti dei cittadini e come funziona lo Stato, e la sua modifica richiede una procedura più difficile di quella delle leggi ordinarie.» | Ecco il paragrafo. Primo passaggio, capisco. Perché cambiarla deve essere più difficile? Perché è la regola che sta sopra tutte le altre: se una maggioranza qualsiasi potesse cambiarla da un giorno all'altro, non proteggerebbe nessuno. Questo si capisce. Nessuna immagine. |
| 4:00 | Si evidenzia solo «1° gennaio 1948». | Secondo passaggio, filtro i dati. Che cosa potrebbe essere diverso senza cambiare il senso? La data. Solo a quella do un'immagine. |
| 4:15 | 19 → «topo»; 48 → R + V → «riva». Scena: un topo che stappa lo spumante di Capodanno sulla riva di un fiume, con in mano un libro enorme: la Costituzione. | Millenovecentoquarantotto. Il secolo è chiaro, ma lo teniamo: diciannove, T-P, topo. Quarantotto: R e V, riva. Primo gennaio: Capodanno. Un topo, sulla riva di un fiume, stappa lo spumante di Capodanno e il tappo colpisce un libro enorme: la Costituzione. |
| 4:50 | Una mappa mentale semplice: «Costituzione» al centro, rami: in vigore 1948 · diritti · funzionamento dello Stato · modifica difficile. | Terzo passaggio: chiudo il libro e lo spiego con parole mie. E se l'argomento ha più parti collegate, una mappa mentale mi dà la visione d'insieme: l'argomento al centro, i rami intorno, parole chiave e non frasi. |
| 5:20 | Scritta: lista in ordine → 100 immagini · parti collegate → mappa mentale · spesso insieme. | Quale strumento usare? Un elenco in cui l'ordine conta: le immagini dei numeri. Un argomento con parti collegate: la mappa mentale. Spesso si usano insieme. Il quarto passaggio, ricostruire a mente, lo vedrai nell'ultimo satellite. |
| 5:45 | Chiusura comune. | Ora torna nell'app: nel satellite trovi gli esempi, gli esercizi e la domanda su questo video. |

**Domanda sul video**
- Testo: Nel paragrafo sulla Costituzione, a quale informazione il video ha dato un'immagine?
- Giusta: La data di entrata in vigore, il 1° gennaio 1948.
- Sbagliate: Il motivo per cui modificarla è più difficile. · Il fatto che stabilisce i diritti dei cittadini. · Tutte le informazioni del paragrafo.
- Spiegazione: Ciò che ha una logica si capisce e si spiega; l'immagine va solo ai dati che potrebbero essere diversi senza cambiare il senso, come una data.

---

## Video 10 – Ripassare provando a ricordare

**Satellite**: Ripasso a intervalli e impegno con sé stessi (`aba-ripasso`) · **Durata**: circa 5 minuti · **Minuti**: 5

**Descrizione per YouTube**
> Perché si dimentica, quando ripassare e come: provare a ricordare prima di guardare. Un diario dei ripassi e un autocontratto scritti
> insieme, poi la prova finale del livello. Video del Livello 1 «Metodo di studio e memoria».
> Questo video è realizzato con l'intelligenza artificiale e verrà sostituito da un video dei docenti.

**Copione**

| Tempo | Sullo schermo | Voce |
|---|---|---|
| 0:00 | Titolo; dichiarazione dell'AI. | Questo video è realizzato con l'intelligenza artificiale e verrà sostituito da un video dei docenti. Capire non è ricordare. Oggi vediamo come tenere nel tempo quello che hai studiato. |
| 0:15 | **[PAUSA]** Scritta: «Video 9: che cosa c'era al 7? E al 9? E la data della Costituzione?» | Prima, una prova. Nel video precedente abbiamo memorizzato una lista e una data. Metti in pausa e, senza guardare niente, rispondi: che cosa c'era al sette? E al nove? E quando è entrata in vigore la Costituzione? |
| 0:40 | Le risposte: 7 forbici (il go-kart) · 9 candela (sul Po) · 1° gennaio 1948 (il topo sulla riva). | Al sette le forbici, sul go-kart. Al nove la candela, sul Po. La Costituzione: il topo sulla riva a Capodanno, primo gennaio millenovecentoquarantotto. Quello che hai appena fatto è uno dei modi più efficaci di ripassare: provare a ricordare prima di guardare. |
| 1:10 | Una curva che scende in fretta e poi rallenta. Scritta: «quanto si perde cambia molto». | Senza ripassi si dimentica in fretta, soprattutto nelle prime ore e nei primi giorni; poi il calo rallenta. Quanto si perde cambia molto: dipende dal materiale e da quanto è chiaro e collegato. Numeri precisi, come «l'ottanta per cento in un giorno», sono solo indicativi. |
| 1:40 | La curva con quattro ripassi: 10 minuti · 1 giorno · 1 settimana · 1 mese; ogni volta la curva risale e scende più piano. | L'idea è ripassare prima che il ricordo svanisca. Uno schema pratico: dopo dieci minuti, dopo un giorno, dopo una settimana, dopo un mese. Ogni ripasso rafforza il ricordo, e il successivo può essere più breve. |
| 2:05 | Una pagina del diario: «Costituzione – studiata lunedì 15:00» e quattro date scritte a mano. | Facciamolo davvero. Ho studiato il paragrafo sulla Costituzione lunedì alle tre. Scrivo subito nel diario: lunedì, tre e dieci. Martedì. Il lunedì dopo. E tra un mese. Se ne salto uno, lo faccio appena posso e riprendo lo schema da lì. |
| 2:35 | Due colonne: rileggere (sensazione di sapere) · ricostruire a mente (allena il richiamo). | Al ripasso non rileggo: rileggere dà la sensazione di sapere, ma non allena il richiamo. Ricostruisco a mente, spiego a libro chiuso. Se mi blocco su un passaggio logico, torno a capirlo. Se mi sfugge un nome o un numero, l'immagine era debole: la rendo più assurda e più vivida. Poi controllo sul libro. |
| 3:05 | Nell'app: il Ripasso del giorno e «Ricostruisci a mente». | Nell'app è lo stesso: il ripasso del giorno ti ripropone le cose al momento giusto, e «Ricostruisci a mente» ti chiede di provare prima di vedere la risposta. Sii onesto quando dici se ci eri riuscito: serve a te. |
| 3:30 | Un foglio: «AUTOCONTRATTO» con tre domande e risposte di esempio. | Ultimo strumento: l'autocontratto, un impegno scritto con te stesso. Tre domande. Quando userò le tecniche? «Storia e diritto, lunedì, mercoledì e venerdì dalle diciassette.» Come terrò il diario dei ripassi? «Sul quaderno, segno le date appena finisco.» Che cosa farò se salto una settimana? «Recupero il sabato mattina e riprendo lo schema.» |
| 4:05 | Scritta: «Rileggilo una volta a settimana». | Un obiettivo concreto, con quando e come, si mantiene meglio di «studierò di più». Rileggilo una volta a settimana. |
| 4:20 | La prova finale: 10 elementi, 20 secondi ciascuno. | Alla fine del livello c'è una prova: dieci elementi, venti secondi ciascuno, da ricordare con le immagini dei numeri e le scene assurde. Confronta il risultato con il test di partenza. E poi ripassa anche questa lista con lo schema a intervalli. |
| 4:45 | Chiusura comune. | Ora torna nell'app: nel satellite trovi gli esempi, gli esercizi e la domanda su questo video. |

**Domanda sul video**
- Testo: Nel video, che cosa si fa se a un ripasso sfugge un nome o un numero?
- Giusta: Si rende l'immagine più assurda e più vivida, poi si controlla sul libro.
- Sbagliate: Si rilegge tutto il capitolo dall'inizio. · Si salta il ripasso successivo. · Si cambia metodo e si ripete a voce dieci volte.
- Spiegazione: Se manca un dato l'immagine era debole: va rafforzata. Se manca un passaggio logico, invece, si torna a capirlo.

---

## Da controllare prima di produrre (docente)

- Fatti negli esempi nuovi: Canberra capitale dell'Australia, Ottawa del Canada, Volta e la pila, Fermi fisico, Colombo nel 1492, Costituzione
  in vigore dal 1° gennaio 1948 e con una procedura di modifica più difficile di quella delle leggi ordinarie.
- Codici dei numeri: pizza 90, chiodo 71, cielo 65, mina 32 («mano» scartata perché è l'immagine del 6), vela 85, palla 95, toro 14, pane 92, topo 19, riva 48 (controllati con la tabella del
  satellite 8).
- Immagini da 6 a 10 usate nel video 9 (mano che saluta, go-kart, fungo, fiume Po, tasso): sono quelle delle schede del satellite 8.
- Il video 4 tocca l'ansia: la frase sul professionista resta; nessuna promessa di effetti.
- Se un docente gira poi il video vero, può tenere gli stessi esempi (le domande sul video restano valide) o cambiarli e aggiornare la domanda.
