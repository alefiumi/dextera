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
**Dalla v0.139.0 (14/12/2026) ci sono i disegni**, generati dall'autore con un'AI dalla tavola concept seguendo
[prompt-disegni.md](prompt-disegni.md). In `img/dex/`, WebP 256×256 con trasparenza (ritagliati al bordo del disegno e messi al centro di un
quadrato; originali dell'autore più grandi, non nel repository):

| File | Posa in `ASSET` (`js/dex.js`) | Dove si vede |
|---|---|---|
| `dex-neutral.webp` (versione pulita del 14/12/2026) | `naturale` | dai 48 px (stati vuoti, «Cosa studi?» se curioso manca); sotto i 48 px si usa l'icona, perché la forma alta e sfrangiata non si legge |
| `dex-curious.webp` | `curioso`, `icona` | «Cosa studi?», riquadro dell'Universo, pulsante DexAtlante, barra di DexAtlante, riga «DEX ti accompagna», lezioni |
| `dex-happy`, `dex-thoughtful`, `dex-surprised`, `dex-determined`, `dex-sly` (`.webp`) | `felice`, `pensieroso`, `sorpreso`, `determinato`, `sornione` | fumetti della DEX fase 3 (v0.141.0): la posa di ogni momento è in `js/dex-dialoghi.js` |
| `dex-sleepy.webp` (v0.142.0, disegno dell'autore; dalla v0.142.1 senza le «zzz», niente scritte nei disegni) | `assonnato` | di notte (da mezzanotte alle 6, dalla v0.144.1; prima 0–5): saluto nell'Universo e, dalla v0.144.0, fumetti e intestazione delle lezioni |
| `dex-morph-heart`, `-brain`, `-femur`, `-neuron`, `-lungs` (`.webp`) | `forma-cuore`, `forma-encefalo`, `forma-osso`, `forma-neurone`, `forma-polmoni` | metamorfosi (Cuore e vasi, Neurologia, Muscolo-scheletrico, Apparato respiratorio; il neurone dalla v0.140.0 nei pianeti di Neurologia «Basi del sistema nervoso» e «Midollo e sistema periferico») |

Da fare: un'icona dedicata (`dex-icon`, prompt 2), oggi sostituita da DEX curioso. La forma dell'osso (rifatta dall'autore il 14/12/2026) è un
femore stilizzato con testa, collo, grande trocantere e condili. Le forme restano illustrazioni e non sostituiscono i modelli.

### Segnaposto
Se una posa non ha file, `dexImg(posa, px)` disegna un segnaposto dichiarato: un tondo turchese con il bordo ramato e la scritta «DEX»
(le forme: l'emoji della struttura). Sempre decorativo (`aria-hidden`), perché accanto c'è sempre il testo.

**Per cambiare un disegno:** file in `img/dex/`, nome del file nella posa giusta di `ASSET` (`js/dex.js`), file in `APP_FILES` di `sw.js`,
`APP_VERSION` +1. Nessun altro cambiamento: tutti i punti in cui DEX compare usano `dexImg()`.

### Formato per i disegni nuovi
PNG master RGBA almeno 1024×1024 con trasparenza; stessa vista 3/4, scala, tratti e anello in tutti; niente scritte, bordi, sfondi o ombre
esterne pesanti; controllati su sfondo chiaro e scuro.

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

**DEX fase 3 (fatta, v0.141.0):** fumetti con battute già scritte, regole e momenti in [roadmap.md](roadmap.md).

**Dalle fasi successive (solo specifica):**
- DEX parla solo su richiesta o su eventi veri dell'app, con un limite (il pacchetto propone 45 s tra due suggerimenti e al massimo
  2 per schermata) e tre modalità: silenzioso, contestuale, copilota (preferenza locale `dextera-dex-mode`).
- Mai durante esame del pianeta, simulazione UCBM, prove intere LUISS: il controllo deve «fallire chiuso» (se non si sa se è una prova, DEX tace).
- Pannello solo a richiesta, chiudibile con Esc, fuoco restituito, `aria-live` educato solo per messaggi significativi.
- «Riduci movimento»: sempre posa statica. Audio di DEX assente; un'eventuale voce solo a scelta.
- Nessun dato personale, nessuna foto, nessuna identità memorizzata. Nessun dato di BodyMania.
