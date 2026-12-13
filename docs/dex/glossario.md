# Glossario dei termini ufficiali (proposta del 13/12/2026, da approvare)

Tre livelli, da non mescolare:
1. **Interfaccia**: nomi delle parti dell'app (pulsanti, sezioni, comandi).
2. **Narrativa di Dextera**: i nomi a tema dello spazio e di DEX. Nell'app dello studente la prima volta (e nell'`aria-label`) hanno vicino il
   nome semplice; nel gestionale, nelle iscrizioni, nei documenti, negli attestati e nella privacy si usa il nome semplice (decisione del 03/12/2026).
3. **Scienza e anatomia**: nomenclatura anatomica (Terminologia Anatomica 2, italiano e latino, dai dati in `testi/` e `atlante/dati.json`), viste,
   piani, rapporti. **Non si tocca e non si sostituisce mai** con parole narrative: la narrazione la accompagna.

Gli identificatori del codice e del database non cambiano mai con i nomi. La tabella «Nomi a tema» di `CLAUDE.md` e `GLOSS` in `admin/admin.js`
devono restare uguali a questo glossario.

## 1. Interfaccia
| Termine | Significato | Nel codice |
|---|---|---|
| Universo | scheda iniziale: mappa e scelta di cosa studiare | scheda `path` |
| Palestra | giochi liberi 2D e 3D, allenamento per zone | scheda `play` |
| **DexAtlante** | atlante anatomico, figura **2D** e modello **3D** da ruotare, a strati; contenuti del sistema aperto | scheda `atlas`, `atlante/` |
| Flotta | comunità: amici, classifiche, casate, equipaggi | scheda `soc` |
| Profilo | foto in alto: badge, competenze, maestria | `prog` |
| Impostazioni e aiuto | ⚙️: account, aspetto, musica, offline, privacy, aiuto, «Rivedi il tour» | `set` |
| Continua | il prossimo passo consigliato | `data-p="cont"` |
| Ripasso del giorno | fino a 10 strutture da richiamare oggi | `data-p="rip"` |
| Lo so già | prova per saltare un passo | |
| Strati | (DexAtlante 3D) parti del modello da accendere e spegnere: ossa, muscoli, encefalo… | |
| Sezione | (DexAtlante 3D) taglio del modello su un piano anatomico | |
| Tour | i fumetti che presentano l'app | `js/tour.js` |

## 2. Narrativa di Dextera
| A tema | Nome semplice | Note |
|---|---|---|
| **DEX** | mascotte, compagno di esplorazione | creatura eterica mutaforma; in futuro assistente. Mai «DEX-42» |
| Forma naturale | aspetto di base di DEX | |
| Metamorfosi | DEX prende la forma di una struttura | illustrazione stilizzata, mai al posto del modello; dalla DEX fase 2 |
| Galassia | percorso di studio | Completo, MCB, Test UCBM, Test LUISS |
| Sistema | materia | nel codice «corso» |
| Pianeta | unità | |
| Satellite | argomento | |
| Passo | attività | |
| Satellite acceso | argomento completato | |
| Esame del pianeta | verifica dell'unità | |
| Luce | quanto è fresco il ricordo di un satellite o pianeta | |
| Stella guida ★ | passo consigliato | |
| Flotta, Casata, Equipaggio, Stagione, Capo e vice | comunità, squadra, gruppo di studio, periodo di gara, rappresentanti | come in `CLAUDE.md` |
| XP e livello, Serie 🔥, Maestria | punti e livello, giorni di fila, padronanza (0–3) | |

## 3. Scienza e anatomia (non si cambiano)
- Nomi delle strutture: italiano e latino della TA2 con le correzioni di `testi/correzioni.json` (refusi), descrizioni in `testi/`.
- Viste: anteriore, posteriore, laterale destra e sinistra, superiore (craniale), inferiore (basale), mediale; viste di zona (mano palmare e dorsale,
  piede dorsale e plantare).
- Piani di sezione: assiale, coronale, sagittale.
- Origine e inserzione, reperi, azione, innervazione; lobi e aree del cervello; nervi cranici (numeri romani).
- Legende di colore: maestria (da studiare, iniziato, in corso, padroneggiato), lato destro e sinistro del cuore, vasi arteriosi e venosi.
- Ogni testo scritto dall'AI resta «da verificare» finché un docente non lo controlla.

## Parole da non usare più (nell'app dello studente)
| Vecchio | Nuovo | Dove resta |
|---|---|---|
| Atlante (nome della sezione) | DexAtlante | «atlante» come nome comune: «atlante anatomico», «verificati su un atlante» (Termini), descrizione del manifest |
| Esplora (vecchio nome dell'Atlante 2D, ereditato da BodyMania) | DexAtlante | da nessuna parte |
| Percorso, corso (nell'app dello studente) | Galassia, Sistema | gestionale e documenti |
