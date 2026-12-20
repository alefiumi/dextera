# Controllo UX e UI di Dextera (19/12/2026, v0.271.0 → v0.272.0)

Controllo fatto nella preview locale (server statico senza cache sulla porta 8791, Chrome del pannello del browser), con tocchi veri e
screenshot. Formati: telefono piccolo 375×667, telefono grande 430×932, tablet 768×1024, computer 1280×800. Temi chiaro e scuro.
Senza account (ospite): galassie «Percorso completo», MCB, Test UCBM (aperta a mano). Ente ABA: marchio simulato con `window.dexMarchio()`
(colore e nome, senza logo): le galassie dell'ente stanno solo nel database e non si vedono senza account.

## Non controllato
- **Gestionale oltre la pagina d'accesso**: serve un account con ruolo; nel repository non ci sono account di prova. Controllata solo
  la pagina «Accedi» (375 px, a posto). Editor delle galassie, Universo ad ammassi, scheda dell'ente: **non controllati**. Attenzione:
  la disposizione regolare vale anche nella mappa dell'editor delle galassie (stessa `mappa-disegno.js`), lì non provata.
- **App dell'ente con le sue galassie e con il dominio vero** (edu.aba2020.it): non controllata; solo intestazione e colori.
- Computer 1440×900: non fotografato a parte (stessa impaginazione di 1280, il disegno si adatta al riquadro).
- Telefono vero, lettore di schermo vero: no.

## Problemi trovati

| # | Dove | Dimensione | Gravità | Stato | Screenshot |
|---|------|-----------|---------|-------|-----------|
| 1 | Mappa del **sistema** | telefono (375, 430), tablet | **Alta** | Proposta pronta (sotto) | `prima-sistema-375.jpg` |
| 2 | Mappa del sistema con 6 pianeti (MCB · Patologia) | telefono | **Alta** | Proposta pronta | `prima-sistema6-375.jpg` |
| 3 | Mappa del **pianeta** con 7–10 satelliti (UCBM · Chimica, MCB · Fisiologia) | telefono | Media | Proposta pronta | `anello-chimica-scartato.jpg` |
| 4 | Mappa della **galassia** (livello «universo» dell'app) con 9 sistemi (MCB) | 375 | Media | Corretto | `prima-universo9-375.jpg` |
| 5 | Barra in basso copre i tasti dello zoom e il suggerimento sotto la mappa | computer 1280×800 | Media | Corretto | `prima-computer-1280-zoom-coperto.jpg` |
| 6 | Nota 🎵 dell'intestazione quasi invisibile nel tema scuro | tutti | Media | Corretto | `prima-scuro-nota.png` |
| 7 | Pulsanti dell'intestazione (🔔 🎵 ⚙️ ✓) da 34 e 28 px, sotto i 44 px consigliati | telefono ≤ 430 | Bassa | Corretto | — |
| 8 | Tasti zoom e Mappa/Elenco alti 40 px | tutti | Bassa | Corretto (44 e 42 px) | — |
| 9 | Nuvoletta di DEX sopra la mappa: copre il nome del satellite (o pianeta) in alto finché non si chiude | telefono | Media | **Non toccato** (decisione v0.152.0) | `dex-nuvoletta-copre.jpg` |
| 10 | Ente senza logo: il nome dell'ente nell'intestazione si tronca («ABA…») con nomi utente lunghi | 375 | Bassa | Non toccato | `ente-intestazione-375.png` |
| 11 | In Impostazioni → Aspetto i gruppi di scelte erano attaccati | tutti | Bassa | Corretto | `dopo-scuro-impostazioni.jpg` |

Dettagli:

1. **Sistema sul telefono.** Il disegno «a galassia» è alto circa il doppio del riquadro (es. 380×≈700 contro 347×355) e la mappa parte
   ingrandita per tenere i nomi a 1 px per unità: si legge un solo nome di pianeta su quattro, gli altri sono fuori dal riquadro o tagliati.
   È il problema segnalato dall'autore.
2. Con 6 pianeti i nomi si accavallano (orbite inclinate e posizioni sparse): «Patologia generale» e «Reumatologia e sport» sono
   attaccati a pianeti sbagliati, la ★ copre il testo.
3. Pianeti con molti satelliti: due orbite e nomi lunghi, che si toccano.
4. Galassia con 9 sistemi su 375: nomi a 10,5 px e numeri a **8,6 px** (minimi di `universeSvg`), sotto la soglia di lettura.
5. Sul computer la barra in basso è alta 96 px (sul telefono meno) e la mappa era calcolata con 312 px di margine: 21 px dei tasti dello
   zoom finivano sotto la barra.
6. 🎵 è un'emoji nera: sul fondo scuro del pulsante il contrasto è sotto 1,5:1 (🔔 e ⚙️ sono colorate e si vedono).
7. WCAG 2.1 (2.5.5, livello AAA) e le linee guida Apple chiedono 44 px; 34 px bastano per il 2.5.8 di WCAG 2.2 AA, ma sul telefono
   l'intestazione è dove si tocca di più.
9. La nuvoletta sta in sovrimpressione per scelta dell'autore (la mappa non si accorcia). Si chiude con ✕. Possibile correzione minima, se
   l'autore vuole: chiuderla da sola dopo qualche secondo, o lasciare uno spazio in alto nel disegno regolare.
10. Con il logo (il caso vero di ABA) il problema non c'è: l'immagine ha una larghezza fissa.

Livelli controllati e a posto: galassia con 4 sistemi (375, 430, 1280, scuro), satellite (375), pannello delle galassie (375, scuro;
si apre con il secondo tocco su 🪐, ✕ e velo), negozio (375, scuro; vuoto da ospite), pagina d'accesso del gestionale (375), tablet.
Nessuno scorrimento di lato, nessun testo fuori dallo schermo nelle viste viste.

## Correzioni fatte (v0.272.0)
- `css/style.css`, blocco «controllo UX» in fondo: altezza della mappa sul computer (n. 5), 🎵 chiara nel tema scuro (n. 6), zona di tocco
  di 44 px per 🔔 🎵 ⚙️ ✓ senza cambiarne il disegno (n. 7), tasti zoom 44 px e Mappa/Elenco 42 px (n. 8), spazio fra i gruppi di Aspetto (n. 11).
- `js/mappa-disegno.js` → `universeSvg`: nomi almeno 12,5 px e numeri almeno 11 px (n. 4); con la disposizione regolare i sistemi stanno
  su righe dritte e centrate invece del girasole (se non stanno nel riquadro, la mappa si scorre partendo dal sistema aperto).

## Proposta: sistemi e pianeti «regolari e centrati, a punti fissi»

**Come funziona.** Nuova disposizione `regolare` in `js/mappa-disegno.js` (`systemReg`, `planetReg`, `anello`), come quella dei satelliti:
- i corpi stanno a punti fissi su un'orbita intorno al centro (sole o pianeta), il primo in alto e poi alla stessa distanza;
- il disegno ha le misure vere del riquadro (1 unità = 1 px, `fitMappa` in `js/path.js` lo misura): si vede tutto subito, senza ingrandire,
  e i nomi sono a grandezza vera, 14–15 px (numeri 12–13 px); nomi sotto il corpo, sopra per quelli della metà alta;
- un controllo delle sovrapposizioni allarga l'orbita se due etichette o due corpi si toccano;
- se l'anello non sta nel riquadro (da 7 corpi, o con nomi lunghi su un telefono stretto) si usa una **griglia** centrata sotto il centro;
  vince la disposizione che sta nel riquadro, altrimenti la meno alta (la mappa si allunga e si scorre, i nomi non rimpiccioliscono);
- lune dei satelliti e passi restano come prima (si vedono ingrandendo); zoom attraverso i livelli invariato.

**Scelta facile da togliere.** Impostazioni → Aspetto → «Mappa di sistemi e pianeti»: *Regolare* (di serie) o *A galassia* (come prima).
Si salva sul dispositivo (`dextera-mappa-disp`). Per tornare alla galassia per tutti basta `DISP0 = 'galassia'` in `js/mappa-disegno.js`;
per togliere del tutto la proposta si cancellano `systemReg`, `planetReg`, `anello` e le due righe che li chiamano.

**L'universo ad ammassi** (gestionale, v0.260.0) non cambia.

### Prima e dopo

| | Prima (a galassia) | Dopo (regolare) |
|---|---|---|
| Sistema, 4 pianeti, 375 | ![](img/prima-sistema-375.jpg) | ![](img/dopo-sistema-375.jpg) |
| Sistema, 6 pianeti, 375 | ![](img/prima-sistema6-375.jpg) | ![](img/dopo-sistema6-375.jpg) |
| Sistema, 4 pianeti con nomi lunghi (Neurologia), 375 | anello troppo alto: ![](img/anello-neurologia-scartato.jpg) | griglia 2×2: ![](img/dopo-neurologia-375.jpg) |
| Pianeta, 10 satelliti (UCBM · Chimica), 375 | anello affollato: ![](img/anello-chimica-scartato.jpg) | griglia (si scorre): ![](img/dopo-pianeta-10sat-375.jpg) |
| Galassia, 9 sistemi (MCB), 375 | ![](img/prima-universo9-375.jpg) | ![](img/dopo-universo9-375.jpg) |

Altri: `dopo-sistema6-430.jpg` (telefono grande: anello intero), `dopo-computer-1280.jpg` (computer: anello e tasti dello zoom visibili),
`prima-pianeta-375.jpg` (pianeta con 5 satelliti: già leggibile prima, uguale dopo).

**Da decidere per l'autore:** tenere *Regolare* come scelta di serie, lasciarla solo come opzione (di serie *A galassia*), oppure toglierla.

## Prove
- `make test`: tutte passate (con la prova nuova `tests/unit/mappa-regolare.test.mjs`: 42 casi, 1–10 corpi in 4 riquadri, nessuna
  sovrapposizione, etichette dentro il disegno, griglia da 7 corpi, anello simmetrico). `node --check` sui file JS cambiati.
- Browser: tocchi veri su pianeti (anello e griglia), pannello, negozio, Impostazioni; screenshot qui sopra.
- Rischi: le vecchie prove Chrome nelle note delle sessioni che confrontano l'SVG della mappa (es. `e1/identita.mjs`) o cercano i pianeti
  nelle posizioni di prima vanno lanciate con `localStorage['dextera-mappa-disp']='galassia'`. Mappa dell'editor delle galassie non provata.
