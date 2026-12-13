# Censimento di tutorial e testi (DEX fase 1C e 1D) e modifiche proposte

Stato: **applicata nella v0.134.0** (13/12/2026), dopo il via dell'autore («Sì, applicale») su censimento, proposte e glossario
([glossario.md](glossario.md)). Applicate tutte le voci segnate →; per il punto 10 la proposta («i modelli 3D di DexAtlante»), non l'alternativa.
Il nome viene da `js/nomi.js` (senza import), usato da `dex.js`, dagli altri moduli, da `atlante/atlante.js` e dal gestionale; nell'HTML statico
(`index.html` schermata di avvio, `atlante/index.html`) c'è lo stesso testo come riserva, sostituito all'avvio dal nome unico.
Righe di codice citate sotto: quelle della v0.133.0, prima delle modifiche.
Nota: dove il nome sta in un'etichetta `.kick` il CSS lo mostra in maiuscolo («DEXATLANTE 2D»), come tutte le etichette.

## 1C. Tutorial: censimento completo
| Tutorial | Dove | Esiste? | Toccato da DEX/DexAtlante? |
|---|---|---|---|
| Tour iniziale dell'app (12 fumetti) | `js/tour.js` (`STEPS`, `VER = 1`), motore `js/guida.js` | sì | **sì**: passo 10 «🦴 Atlante»; il benvenuto può presentare DEX |
| Home | — | non esiste una Home: è l'Universo, coperto dal tour | — |
| Scelta dei corsi («Cosa studi?») | `studioScreen()` in `js/path.js`: testo introduttivo, non un tutorial | testo | no (DEX aggiunto come immagine) |
| Navigazione (4 schede, intestazione) | passi 2–11 del tour | sì | sì, solo il passo 10 |
| Universo / Percorso | passi 7, 8, 12 del tour; «Glossario: le parole dell'app» (`glossary()` in `path.js`); FAQ | sì | no (vedi criticità sotto) |
| Palestra | passo 9 del tour; descrizioni dei giochi | sì | no |
| DexAtlante 2D | nessun tutorial: testo d'introduzione nel riquadro (`renderExplore()` in `js/explore.js`, testi `expl` dei moduli) | testo | sì: etichetta «Atlante 2D» |
| DexAtlante 3D | nessun tutorial: pannello iniziale «Il corpo in 3D» (`atlante/atlante.js`, riga 523) | testo | sì: etichette «Atlante 3D» |
| Flotta | passo 11 del tour | sì | no |
| Tutorial dei singoli corsi | nessuno; i riquadri «Strategia» di LUISS sono contenuti, non tutorial | no | — |
| Guida all'installazione | `#iguide` in `js/install.js` | sì | no |
| Guida del gestionale (14 + 2 fumetti) | `admin/admin.js` | sì | no (il gestionale non ha l'atlante) |

Evidenziazioni: il tour cerca `#tab-atlas`, che non è cambiato: il fumetto si posa ancora sul pulsante giusto (controllato in locale).

### Modifiche proposte ai tutorial
1. **Passo 10** (`tour.js`): titolo dal punto unico (`NOMI.atlante`), icona DEX quando ci sarà il disegno (oggi 🧭 o il segnaposto), testo:
   «Il tuo **atlante anatomico**: la figura **2D** o il modello **3D** da ruotare, a strati. Mostra le strutture del sistema che stai studiando
   nell'Universo.»
2. **Benvenuto** (passo 1): aggiungere una frase su DEX, in terza persona (DEX non parla in Fase 1): «Ti accompagna **DEX**, il compagno di
   esplorazione: lo trovi nell'Universo e in DexAtlante.»
3. **Versione senza rifare l'onboarding**: oggi `VER = 1` e aumentarlo farebbe ripartire tutto il tour per tutti. Proposta: `VER = 2` e i passi
   nuovi o cambiati segnati `nuovo: 2`; chi ha già visto la versione 1 vede **solo quei due fumetti** («Novità»), chi apre l'app la prima volta
   vede il tour intero. Stato sempre in `dextera-tour`.

## 1D. Testi esplicativi: censimento
Livelli: **I** interfaccia, **N** narrativa, **S** scienza (vedi glossario). Nella colonna «Proposta» → = cambiare, = = lasciare.

| # | Dove | Testo di oggi | Livello | Proposta |
|---|---|---|---|---|
| 1 | `index.html` 22, schermata di avvio | «🧊 Atlante 2D e 3D» | I | → «🧊 DexAtlante: atlante 2D e 3D» |
| 2 | `js/explore.js` 22 | etichetta «Atlante 2D» sopra il titolo | I | → «DexAtlante 2D» (da `NOMI`) |
| 3 | `js/explore.js` 30 | «Atlante 2D · cervello» (nervi cranici) | I | → «DexAtlante 2D · cervello» |
| 4 | `atlante/atlante.js` 458, 465, 477, 487, 497, 519, 523 | etichette «Atlante 3D», «Atlante 3D · sezioni e strati», «· apparato», «· N muscoli» | I | → «DexAtlante 3D…» con il nome in un file piccolo `js/nomi.js` importato da `dex.js` e da `atlante.js` (l'atlante non può importare `dex.js`: si porterebbe dietro lo stato dell'app) |
| 5 | `atlante/index.html` 8 e 98 | titolo «Dextera – atlante 3D», intestazione «Atlante 3D» (pagina aperta da sola, per esempio dalla revisione) | I | → «Dextera – DexAtlante 3D», «DexAtlante 3D» |
| 6 | `js/game.js` 187 | «Cuori finiti: ripassa nella sezione **Esplora** e riprova.» (nome di BodyMania, sbagliato già oggi) | I | → «…ripassa in DexAtlante e riprova.» |
| 7 | `js/progress.js` 58 | «Tocca una voce per aprirla nell'Atlante.» | I | → «…per aprirla in DexAtlante.» |
| 8 | `js/impostazioni.js` 99 (FAQ) | «…lezioni, Palestra e Atlante funzionano anche in modalità aereo» | I | → «…Palestra e DexAtlante…» |
| 9 | `js/musica.js` 23 | «Universo, Atlante e Profilo» | I | → «Universo, DexAtlante e Profilo» |
| 10 | `js/install.js` 53, 54, 120; `js/main.js` 44, 48, 55; `js/impostazioni.js` 134 | «…compreso tutto l'atlante 3D», «sto salvando l'atlante 3D», «✅ Atlante 3D salvato…» | I | → «i modelli 3D di DexAtlante» (proposta); in alternativa lasciare «atlante 3D» come nome comune |
| 11 | `js/path.js` 520, «Glossario: le parole dell'app» | nessuna voce su DEX e DexAtlante | N | → aggiungere «DEX: il compagno di esplorazione di Dextera» e «DexAtlante: l'atlante anatomico 2D e 3D del sistema che studi» |
| 12 | `admin/admin.js` 262, `GLOSS` del gestionale | nessuna voce | N | → righe «DexAtlante · Atlante anatomico» e «DEX · Mascotte» |
| 13 | `js/tour.js` 22 | passo «🦴 Atlante» | I | vedi 1C |
| 14 | `README.md` | «**Atlante**: figura 2D e atlante 3D a strati» | I | → «**DexAtlante**: atlante anatomico, figura 2D e modello 3D a strati» |
| 15 | `manifest.webmanifest` 4 | «…giochi, atlante 3D e casi clinici» | I | = nome comune nella descrizione dell'app |
| 16 | `termini.html` 25 | «vanno verificati su un atlante o con un docente» | S | = è un atlante di carta, non la sezione |
| 17 | `js/badge-dati.js` 24 | badge «Esploratore 3D» | N | = in comune con BodyMania (`badge_classes`) |
| 18 | `content/*.json` `expl.h` «Atlante 2D · …» | prefisso tolto dal codice prima di mostrarlo (`explore.js` 20) | — | = non si vede; file generati, non si toccano a mano |
| 19 | legende, viste, piani, nomi delle strutture, testi dei muscoli | | S | = nomenclatura scientifica, non si tocca |
| 20 | `aria-label` di pulsanti e figura | «Figura anatomica», «Ingrandisci», «Vista intera»… | I | = nessuno nomina l'Atlante |

Nuovi testi già nell'app per 1A e 1B (da approvare anche questi):
«DexAtlante», «atlante anatomico», etichetta «DexAtlante, atlante anatomico 2D e 3D», pulsanti «2D» e «3D», stato vuoto «Niente da esplorare
per <sistema>» / «Il sistema che stai studiando, <sistema>, non ha figure né modelli nell'atlante: si studia con le domande dell'Universo.» /
«In questa galassia l'atlante c'è per … Apri uno di questi sistemi nell'Universo e DexAtlante mostrerà le sue strutture.» / «La galassia «…» non
ha sistemi di anatomia.» / «🪐 Vai all'Universo».

## Criticità trovate durante il censimento (fuori da DEX, non toccate)
- Passo 7 del tour e FAQ: «Ogni satellite ha 6 passi: ossa, reperi, muscoli…» non vale per i sistemi a quiz (UCBM, MCB, LUISS: 3 passi).
- `glossary()` in `path.js`: «Satellite: una zona da studiare in 6 passi» e «Passo: ossa, reperi, muscoli…», stessa cosa.
- `game.js` 187 usa ancora «Esplora» (punto 6).
