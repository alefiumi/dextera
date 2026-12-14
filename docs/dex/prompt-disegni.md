# DEX: prompt per i disegni (da passare a un'AI che genera immagini)

Scritto il 14/12/2026 su richiesta dell'autore. Serve a ottenere i disegni che in `js/dex.js` (`ASSET`) oggi sono segnaposto.
Specifica del personaggio: [identita.md](identita.md).

## Cosa serve prima di iniziare
- **La tavola di riferimento**: `dex-concept-master.webp` (nel pacchetto `Dextera-DEX-kit.zip`, cartella `reference/`). Va caricata
  nella chat dell'AI insieme a ogni richiesta.
- **Un generatore che accetti un'immagine di riferimento** (es. ChatGPT o Gemini nelle loro app). Senza riferimento DEX esce diverso
  a ogni posa.

## Come procedere (ordine importante)
1. Prima il **disegno di base** (prompt 1). Rifallo finché non è giusto: tutti gli altri partono da lui.
2. Poi, nella **stessa chat**, carica anche il disegno di base appena ottenuto e chiedi le altre pose una alla volta (prompt 2–5).
   Così l'AI tiene lo stesso personaggio.
3. Scarica ogni immagine in PNG alla massima risoluzione e rinominala come nella tabella in fondo.

Se il generatore non sa fare lo sfondo trasparente, chiedi invece **uno sfondo pieno e uniforme verde #00FF00** (nessuna sfumatura,
nessuna ombra): lo sfondo si toglie dopo. In quel caso nel prompt sostituisci «fully transparent background» con
«solid flat pure green (#00FF00) background, no gradient, no shadow».

I prompt sono in inglese perché i generatori li seguono meglio. Le parti tra [quadre] sono quelle che cambiano.

---

## Prompt 1 — disegno di base (forma naturale)

```
Use the attached concept sheet as the ONLY reference for the character "DEX". Isolate and redraw ONLY the character, as a single
clean character illustration, keeping its identity exactly:
- ethereal, shapeshifting, floating, semi-transparent creature; soft fluid asymmetric body with a wave-shaped crest that is part of
  the body (no hair)
- dominant color: ethereal crystal turquoise (#55C8C5, darker turquoise #287F85)
- red and copper tips/extremities (#C65B43) — essential, never remove them
- golden and amber highlights, warm rim light (#E9AF58, #F4DDAE)
- elongated amber-brown eyes, curious and slightly sly expression
- small glowing freckles like tiny stars
- barely visible nose with a small gold ring on the SIDE of the nose (not the septum)
Pose: neutral, calm, friendly, three-quarter view facing slightly left, whole body visible and centered, filling about 80% of the
frame. Same rendering style as the sheet (soft glossy 3D-like illustration).
Do NOT add: text, labels, frame, border, background scenery, stars, ship, palette, drop shadow, clothes, collar, jewelry other than
the nose ring, robotic or mechanical parts, gadgets.
Output: square 1024x1024 PNG, fully transparent background.
```

## Prompt 2 — icona piccola

Serve leggibile a 24–30 px (pulsante DexAtlante in basso).

```
Using the attached DEX character (same identity, colors, copper tips, nose ring), make a simplified ICON version for use at very small
sizes (24–48 px): same three-quarter pose, bold readable silhouette, fewer and larger details, slightly stronger outline/rim light,
eyes clearly visible, freckles reduced to a few. Centered, filling about 90% of the frame.
No text, no frame, no background, no shadow.
Output: square 1024x1024 PNG, fully transparent background.
```

## Prompt 3 — espressioni (una richiesta per espressione)

Ripeti sei volte, cambiando solo la parte tra [quadre].

```
Same DEX character as the attached base image: identical body shape, crest, colors, copper tips, freckles, nose ring, view angle,
scale and framing. Change ONLY the facial expression and add at most a slight body squash/stretch to match it.
Expression: [EXPRESSION]
No text, no frame, no background, no shadow.
Output: square 1024x1024 PNG, fully transparent background.
```

| File | [EXPRESSION] |
|---|---|
| `dex-curious` | curious: eyes wide open, looking slightly up and to the side, small interested smile |
| `dex-happy` | happy: eyes closed in joy, wide open smile, body slightly bouncing |
| `dex-thoughtful` | thoughtful: eyes looking up and aside, mouth small and pursed, pondering |
| `dex-surprised` | surprised: eyes very wide, small round open mouth |
| `dex-determined` | determined: eyebrows lowered, focused narrowed eyes, confident closed smile |
| `dex-sly` | sly: one eye closed in a wink, half smile, playful and a bit mischievous |

## Prompt 4 — metamorfosi (una richiesta per forma)

Le forme sono illustrazioni stilizzate, non tavole anatomiche: si studia sempre sul modello 2D/3D dell'app.

```
DEX transforms into a stylized [ORGAN]. Use the attached concept sheet section "Esempi di metamorfosi anatomica" as the style
reference: the shape is made of the same ethereal semi-transparent turquoise crystal material as DEX, with glowing golden-amber inner
veins/highlights and copper-red accents, warm rim light. Anatomically recognizable but simplified and elegant. Single object,
centered, filling about 80% of the frame. No face, no text, no frame, no background, no shadow.
Output: square 1024x1024 PNG, fully transparent background.
```

| File | [ORGAN] |
|---|---|
| `dex-morph-heart` | human heart, anterior view, with the great vessels (aorta, pulmonary trunk, venae cavae) |
| `dex-morph-brain` | human brain, lateral view, with recognizable lobes, sulci and gyri, cerebellum and brainstem |
| `dex-morph-femur` | human femur (long bone), slightly diagonal, with head, neck, shaft and condyles |
| `dex-morph-neuron` | neuron with a glowing cell body, branching dendrites and a long axon |
| `dex-morph-lungs` | human lungs with trachea and main bronchi, anterior view (three lobes on the right, two on the left) — **nuova, non è nella tavola** |

## Prompt 5 — controllo finale (facoltativo)

Prima di scaricare, chiedi all'AI:

```
Show all the images you made side by side on a light gray background and then on a dark navy background, at large size and at
48 px, so I can check that DEX is the same character in all of them and that the small versions stay readable.
```

---

## Cosa mandarmi
Metti i file in una cartella e dimmi dov'è (anche solo i primi: si possono aggiungere poco alla volta).

| Nome del file (PNG 1024×1024) | Dove va nell'app | Priorità |
|---|---|---|
| `dex-icon.png` | pulsante DexAtlante in basso, barra di DexAtlante | alta |
| `dex-neutral.png` | forma naturale: riga «DEX ti accompagna», lezioni, stati vuoti | alta |
| `dex-curious.png` | «Cosa studi?» e riquadro dell'Universo | alta |
| `dex-morph-heart.png`, `dex-morph-brain.png`, `dex-morph-femur.png` | metamorfosi di Cuore, Neurologia, Muscolo-scheletrico | alta |
| `dex-morph-lungs.png` | metamorfosi dell'Apparato respiratorio (oggi senza forma) | media |
| `dex-morph-neuron.png` | metamorfosi per i sistemi del sistema nervoso periferico (da decidere) | media |
| `dex-happy.png`, `dex-thoughtful.png`, `dex-surprised.png`, `dex-determined.png`, `dex-sly.png` | fase 3: DEX che commenta risposte e progressi | bassa |

Da lì li converto in WebP a 512 e 256 px, li metto in `img/dex/`, nell'elenco `ASSET` di `js/dex.js` e in `APP_FILES` di `sw.js`;
i segnaposto spariscono da soli in tutta l'app.

## Controlli prima di mandarli
- DEX è lo stesso in tutte le pose (forma, cresta, colori, anellino al lato del naso, punte ramate).
- Sfondo davvero trasparente (o verde pieno uniforme), nessuna scritta, nessuna cornice, nessuna ombra sotto.
- A 48 px si riconosce ancora (occhi e sagoma).
- Le forme anatomiche sono plausibili: vanno guardate da te prima dell'uso, sono illustrazioni e non sostituiscono i modelli.
