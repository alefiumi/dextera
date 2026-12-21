# Kit di produzione dei 10 video del Livello 1 senza docente

Tutto quello che serve per fare i video con l'AI, ricavato dai copioni di [`../video.md`](../video.md) (rivisti dalla revisione pedagogica il
20/12/2026). I file `video-NN*` e `controllo.md` li scrive `python3 docs/senza-docente/build_kit.py`: **non modificarli a mano**. Se cambia un
copione, si corregge `video.md` e si rilancia lo script.

## Che cosa c'è

| File | A che cosa serve |
|---|---|
| `video-NN.md` | La scaletta del video, riga per riga: tempo, durata, che cosa va sullo schermo, la richiesta per l'immagine, la voce. In cima c'è la lista delle cose da preparare. |
| `video-NN-voce.txt` | Il testo della voce diviso per riga del copione (`--- 01-05 (1:30) ---`), da incollare nel sintetizzatore vocale. `[silenzio 3 secondi]` = 3 secondi senza voce. |
| `video-NN.srt` | I sottotitoli in italiano, con i tempi del copione. Vanno riallineati all'audio vero alla fine del montaggio. |
| `controllo.md` | Le righe in cui la voce non sta nel tempo del copione (oggi una sola: 04-09, la frase sull'aiuto per l'ansia). Basta far durare di più quella riga. |

Ogni riga della scaletta è di uno di questi tipi:
- **Scritta / diapositiva**: solo testo sullo schermo (titoli, regole, riassunti). Si fa nell'editor video o in Canva.
- **Grafica da fare nel montaggio**: schemi con forme, icone e testo (curve, linee del tempo, post-it, cerchio del respiro, calendario).
  Non si chiedono a un generatore di immagini perché sbaglia scritte e numeri.
- **Immagine**: c'è la richiesta pronta da incollare nel generatore (33 in tutto, più due da riusare).

## Passi per ogni video

1. **Voce.** Apri `video-NN-voce.txt` e genera un file audio per ogni riga (ElevenLabs, oppure le voci di CapCut o Canva).
   - Voce italiana **di catalogo**: niente copie della voce di persone reali. Usa la stessa voce in tutti e 10 i video.
   - Ritmo calmo, circa 130 parole al minuto. Ascolta i nomi e le parole del codice (Canberra, Ottawa, mina, palla, topo, riva…) e
     correggi la pronuncia se serve.
2. **Immagini.** Per ogni riga «Immagine» incolla la richiesta nel generatore (ChatGPT, Gemini, Midjourney, Canva Magic Media).
   - Ogni richiesta finisce con la stessa frase di stile: non toglierla, è quella che fa sembrare i 10 video una serie.
   - Se il generatore lo permette, dai come riferimento la prima immagine riuscita, così lo stile resta uguale.
   - Le scritte tra « » del copione non sono nelle richieste: si aggiungono nel montaggio.
   - Da riusare: il canguro della riga 01-08 torna nel video 6 (06-09); la scena di Colombo (08-11) resta ferma nella riga 08-12.
     Il personaggio dei fumetti del video 3 si genera una volta e si riusa in tutte e sei le righe.
3. **Montaggio** (CapCut, Canva Video o Clipchamp), riga per riga nell'ordine della scaletta:
   - audio della riga + immagine, diapositiva o grafica;
   - nei primi secondi la scritta: «Questo video è realizzato con l'intelligenza artificiale e verrà sostituito da un video dei docenti.»;
   - dove c'è **PAUSA**: la scritta «Metti in pausa e prova» per i 3 secondi di silenzio;
   - un leggero zoom lento sulle immagini ferme le rende meno statiche; i suoni indicati nel copione («boing», scariche) sono facoltativi;
   - formato 16:9, 1080p.
4. **Sottotitoli.** Importa `video-NN.srt` e spostalo sull'audio vero, oppure usa i sottotitoli automatici dell'editor e confrontali con il
   file. Il testo deve restare quello del copione. Esporta il `.srt` finale.
5. **Durata vera.** Con la sola voce i video durano circa 2½–4 minuti (le durate dei copioni lasciano spazio a pause e immagini). Nel
   gestionale scrivi i minuti del video finito, non quelli del copione.
6. **Caricamento e collegamento**: come scritto in `video.md` («Come si caricano e si collegano»): YouTube «Non in elenco», «Contenuti
   alterati o sintetici» = Sì, descrizione e domanda dalla sezione del video, gestionale «＋ Video» come prima scheda del satellite.

## Consigli

- Comincia dal **video 5** (il limone): è il più breve e quasi tutto a immagini. Ti serve a fissare voce, stile e tempi.
- Prima di pubblicare ogni video riguardalo intero con i sottotitoli accesi, come lo vedrà chi studia.
- I testi sono dell'AI, rivisti dalla revisione pedagogica: prima di caricarli è bene che li legga un docente (`video.md`, ultima sezione).
