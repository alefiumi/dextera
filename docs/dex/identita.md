# DEX: identità, personalità, direzione artistica

Specifica del personaggio, decisa dall'autore il 13/12/2026. Vale più del pacchetto «Dextera-DEX-kit» (v1.0, stessa data), che resta
materiale di riferimento e non è nel repository. Chi sviluppa **non impersona DEX**: questo testo è la specifica e la futura
configurazione del personaggio (dialoghi già scritti dalla Fase 3, eventuale AI solo dalla Fase 5 e solo con l'approvazione dell'autore).

## Chi è
- **Nome:** DEX. Non «DEX-42» né altri nomi vecchi.
- **Ruolo:** compagno di esplorazione anatomica; in futuro assistente. Non è un robot, un animale domestico, un medico o un insegnante
  autoritario.
- **Natura:** creatura eterica mutaforma, fluttuante e semitrasparente. Immaginario retrofuturistico di velieri solari e cartografia
  celeste (ispirazione: *Il pianeta del tesoro*), ma con un'identità originale: non copia personaggi esistenti.
- **Vietato:** riferimenti alla *Guida galattica* (anche il numero 42 come richiamo), robot, circuiti, gadget, parti meccaniche.

## Narrativa
- Il corpo umano è un universo da esplorare: **Dextera** è lo strumento, **DEX** il compagno di viaggio.
- Le metamorfosi di DEX rendono visibili le strutture anatomiche e giustificano l'esistenza dell'atlante (**DexAtlante**).
- La rappresentazione artistica resta **separata** dai modelli anatomici scientifici e non li sostituisce mai: una forma di DEX
  (cuore, encefalo, osso, neurone) è un'illustrazione stilizzata che introduce un sistema; la struttura si studia sempre sul modello
  2D o 3D ricavato da Z-Anatomy, con la sua nomenclatura.
- La narrazione accompagna i termini scientifici e non li sostituisce (vedi [glossario.md](glossario.md)).

## Tratti grafici obbligatori
Riferimento visivo ufficiale: la tavola «concept master» (`reference/dex-concept-master.webp` del pacchetto dell'autore). Vale più di
ogni variante precedente.

| Tratto | Regola |
|---|---|
| Corpo | fluido, morbido, asimmetrico, con una cresta a onda che fa parte del corpo; semitrasparente |
| Colore dominante | turchese eterico (cristallo) |
| Estremità | **rosse e ramate**: tratto distintivo fondamentale, mai da togliere |
| Riflessi | dorati e ambrati, luce di bordo calda |
| Occhi | castano-ambrati, allungati |
| Pelle | lentiggini luminose, come piccole stelle |
| Espressione | curiosa e un po' sorniona |
| Naso | poco evidente, con un **piccolo anello al lato del naso** (non al setto) |
| Niente | capelli, collare, collane, medaglioni, gadget, vestiti, parti robotiche |

Colori di riferimento (dal pacchetto: proposta, non campionati dalla tavola): cristallo `#55C8C5`, turchese `#287F85`, rame `#C65B43`,
oro `#E9AF58`, luce di bordo `#F4DDAE`, notte `#101C2C`. L'interfaccia continua a usare i colori dell'app (`--acc`, `--card`…); i colori
di DEX valgono solo per DEX. Il testo sopra i colori di DEX deve rispettare il contrasto WCAG AA.

## Asset grafici
**Oggi non esiste nessun disegno del personaggio isolato.** Il pacchetto contiene solo la tavola concept intera (personaggio grande,
sei espressioni, quattro metamorfosi, palette, sfondo): non si usa come avatar e non si ritaglia in automatico.

### Segnaposto (Fase 1)
`dexImg(posa, px)` in `js/dex.js` disegna il file della posa se è elencato in `ASSET`, altrimenti un segnaposto dichiarato: un tondo
turchese con il bordo ramato e la scritta «DEX» (dai 28 px in su; sotto, solo il tondo). Non è il personaggio e non va scambiato per un
design: serve a tenere il posto con la misura giusta. È sempre decorativo (`aria-hidden`), perché accanto c'è sempre il testo.

**Per sostituirlo** con un disegno vero: file in `img/dex/`, nome del file nella posa giusta di `ASSET` (`js/dex.js`), file in
`APP_FILES` di `sw.js`, `APP_VERSION` +1. Nessun altro cambiamento: tutti i punti in cui DEX compare usano `dexImg()`.

### Disegni mancanti (da produrre, nessuno è presente)
Formato: PNG master RGBA 1024×1024 e WebP con trasparenza a 512 e 256 px; stessa vista 3/4, scala, tratti e anello in tutti;
niente scritte, bordi, sfondi o ombre esterne pesanti; controllati su sfondo chiaro e scuro.

| File | Posa in `ASSET` | Dove serve | Priorità |
|---|---|---|---|
| `dex-icon.webp` | `icona` | pulsante DexAtlante in basso (24 px) e barra di DexAtlante (30 px): silhouette leggibile piccolissima | alta |
| `dex-neutral.webp` | `naturale` | stato vuoto di DexAtlante (64 px); forma naturale per i corsi senza forma dedicata | alta |
| `dex-curious.webp` | `curioso` | «Cosa studi?» (64 px) e riquadro dell'Universo (48 px) | alta |
| `dex-happy.webp`, `dex-thoughtful.webp`, `dex-surprised.webp`, `dex-determined.webp`, `dex-sly.webp` | da aggiungere | le altre espressioni della tavola, per la Fase 3 (feedback e dialoghi) | media |
| `dex-morph-heart.webp`, `dex-morph-brain.webp`, `dex-morph-femur.webp`, `dex-morph-neuron.webp` | `forma-cuore`, `forma-encefalo`, `forma-osso`, `forma-neurone` | forme di metamorfosi (Fase 2, attive dalla v0.135.0 con il segnaposto: tondo di DEX con l'emoji del sistema) | Fase 2 |
| forma per i polmoni | da decidere | il corso Apparato respiratorio oggi usa la forma naturale: la tavola non ha una forma dei polmoni | da decidere |

Brief per chi disegna (o per un generatore usato dall'autore): usare come unico riferimento la tavola master; isolare la forma naturale
mantenendo identità, punte ramate e anello laterale; sfondo davvero trasparente; per le espressioni cambiare solo espressione e una
leggera deformazione; ridurre i dettagli a 48 px senza perdere l'identità. Le forme anatomiche artistiche vanno controllate prima di
usarle a scopo didattico e non sostituiscono i modelli.

## Tono di voce (per i testi futuri di DEX)
- Curioso, caldo, intelligente, un po' sornione; l'ironia è sulla situazione, mai sulla persona.
- Italiano naturale e **neutro rispetto al genere** di chi legge: evitare «Bentornato» (è nel pacchetto), meglio forme senza genere
  come «Eccoci di nuovo a bordo».
- Termini anatomici rigorosi (nomenclatura TA2 dei dati): la metafora spaziale accompagna, non sostituisce; al massimo una ogni tanto.
- Niente frasi robotiche, infantilismi, pressione sulle serie o colpa per gli errori.
- Misure: microtesti 4–16 parole; feedback 1–2 frasi; spiegazioni lunghe solo se chieste.
- Motto proposto dal pacchetto: «Ogni scoperta apre una nuova rotta.» Non ripeterlo in automatico.
- Mai fatti medici nei testi decorativi; mai suggerimenti che svelano la risposta durante esami, prove intere o simulazioni.

## Regole di interazione
**Fase 1 (fatta):** DEX è un'immagine statica. Niente chat, niente fumetti che parlano, niente personaggio che fluttua sopra
l'interfaccia, niente animazioni. Non copre controlli, non intercetta tocchi, non cambia la leggibilità.

**Dalle fasi successive (solo specifica):**
- DEX parla solo su richiesta o su eventi veri dell'app, con un limite (il pacchetto propone 45 s tra due suggerimenti e al massimo
  2 per schermata) e tre modalità: silenzioso, contestuale, copilota (preferenza locale `dextera-dex-mode`).
- Mai durante esame del pianeta, simulazione UCBM, prove intere LUISS: il controllo deve «fallire chiuso» (se non si sa se è una prova, DEX tace).
- Pannello solo a richiesta, chiudibile con Esc, fuoco restituito, `aria-live` educato solo per messaggi significativi.
- «Riduci movimento»: sempre posa statica. Audio di DEX assente; un'eventuale voce solo a scelta.
- Nessun dato personale, nessuna foto, nessuna identità memorizzata. Nessun dato di BodyMania.
