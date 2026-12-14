# DexAtlante: specifica

**DexAtlante** è il nome della sezione Atlante (2D e 3D) dal 13/12/2026, deciso dall'autore. **Dextera** resta il nome dell'app, **DEX** quello
della mascotte. «Dexpedia» è solo un'idea per il futuro: non è implementata.

## Il nome in un punto solo
- `NOMI` in `js/dex.js`: `atlante` («DexAtlante»), `atlanteLungo` (etichetta accessibile del pulsante in basso), `atlanteSotto`
  («atlante anatomico», sottotitolo). Cambiando qui cambiano pulsante in basso, barra 2D/3D, titolo dell'iframe e stato vuoto.
- In `index.html` i testi non sono scritti: `data-nome="atlante"` e `data-nome-label="atlanteLungo"`, riempiti da `js/ui.js` all'avvio.
- **Non cambiano** (regola dell'autore): scheda `atlas`, `#tab-atlas`, cartella `atlante/`, chiavi `dextera-atlante`, `dextera-fold3d`,
  messaggi `bm:1`, eventi `dextera-atlante3d`, id delle strutture, file di contenuto, tabelle, badge (`Esploratore 3D` è in comune con BodyMania).
- Gli altri testi che dicono ancora «Atlante» sono nel censimento ([censimento-testi.md](censimento-testi.md)) e cambiano solo con il via
  dell'autore.

## Pulsante e barra (Fase 1, v0.133.0)
- Pulsante in basso: DEX (segnaposto, 24 px) e «DexAtlante»; `aria-label` e `title` «DexAtlante, atlante anatomico 2D e 3D», così si capisce
  a cosa serve anche senza vedere l'icona.
- Barra in alto nella sezione (`#asw`): DEX (30 px), «DexAtlante» e sotto «atlante anatomico» (nascosto sotto i 360 px di larghezza), poi i
  pulsanti **2D** e **3D** (`aria-pressed`). Il gruppo ha l'`aria-label` «DexAtlante: vista 2D o 3D» (da `NOMI`).

## Il contesto viene dal corso aperto
Il corso è il **sistema** aperto nell'app, `P.corso()` in `js/percorso.js` (scelto nell'Universo e in «Cosa studi?», salvato in
`dextera-percorso-ui` e `S.studio`). È l'unica fonte del contesto: DexAtlante non ha una sua scelta del corso.

`atlasCtx()` in `js/dex.js` ricava dal corso:
1. corso con `modulo` in `content/mappa.json` → quel modulo 2D;
2. corso senza modulo che ospita satelliti di anatomia (Test UCBM, satelliti ospiti) → i moduli dei corsi ospiti;
3. altrimenti → nessun modulo: **stato vuoto**.

Configurazione estendibile per modulo: `MODULI` in `js/dex.js` (`d3`: cosa apre l'atlante 3D; `forma`: forma di DEX prevista).
Un modulo nuovo = una riga; un corso nuovo con `modulo` funziona da solo.

| Corso (sistema) | Galassie | Moduli 2D | Atlante 3D | Forma di DEX prevista |
|---|---|---|---|---|
| Apparato muscolo-scheletrico | Completo, MCB | corpo | vista iniziale (corpo intero, scheletro) | osso (femore) |
| Neurologia | Completo, MCB | cervello | pannello Encefalo | encefalo |
| Cuore e vasi | Completo, MCB | cuore | apparato Cuore e vasi | cuore |
| Apparato respiratorio | Completo, MCB | polmoni | apparato Polmoni | naturale (nessuna forma nella tavola) |
| Test d'ingresso UCBM | UCBM | corpo, cervello, cuore, polmoni (ospiti di Biologia) | vista iniziale | naturale |
| Patologia e clinica, Terapie fisiche e rieducazione, Scienze di base e fisiologia, Igiene sicurezza e professione, Altri apparati | MCB | nessuno | — | — (stato vuoto) |
| Test di ammissione LUISS | LUISS | nessuno | — | — (stato vuoto) |

Oggi tutte le forme mostrano il segnaposto: nessun disegno esiste (vedi [identita.md](identita.md)).

### Come si comporta (`setTab()` in `js/ui.js`)
- **2D:** a ogni apertura della sezione, se la figura aperta non è di un modulo del corso, passa al primo modulo del corso (`useMod`). I pulsanti
  dei moduli in alto sulla figura mostrano solo quelli del corso (più quello aperto, se arrivato da una richiesta esplicita). Con più moduli
  (UCBM) la scelta tra loro resta libera.
- **3D:** quando il corso è cambiato dall'ultima volta, l'app manda all'atlante `{bm:1,type:'corso',sys}`; `useCorso()` in `atlante/atlante.js`
  riparte da una scena pulita e dal corpo intero, poi apre l'apparato (`openBrain`, `openSys`). Mai durante una partita o nella vista ridotta
  della lezione.
- **Cambio di corso con DexAtlante aperto** (per esempio la scelta arrivata dal server con `syncStudio`): `setCorso()` e `applyStudio()` mandano
  l'evento `dextera-corso`; se la sezione è aperta si ridisegna.
- **Stato vuoto** (corsi senza contenuti): DEX, «Niente da esplorare per <sistema>», perché, quali sistemi della galassia hanno l'atlante e
  «🪐 Vai all'Universo». Niente figura, niente barra 2D/3D.
- **Richieste esplicite** (`atlForce`): una partita 3D della Palestra o una voce della maestria del Profilo aprono DexAtlante anche con un corso
  senza atlante, finché si resta nella sezione.
- Lezioni con il 3D (vista ridotta), «🧊 Vedi sul 3D» e giochi 3D funzionano come prima.

## DEX, corsi e metamorfosi
- Ogni corso può avere una **forma** di DEX (tabella sopra). Un corso senza forma dedicata usa la forma naturale.
- In Fase 1 la forma è solo configurazione: nessuna metamorfosi, nessuna animazione, nessuna forma disegnata.
- **Fatto nella DEX fase 2 (v0.135.0, chiesta dall'autore il 13/12/2026)**: entrando in DexAtlante con un corso diverso dall'ultimo (anche la
  prima volta dopo l'avvio) DEX, nella barra in alto, prende per 1,9 s la forma del sistema e torna naturale (`dexMorph()` in `js/dex.js`, chiamata
  da `setTab` in `js/ui.js`). Dalla v0.137.0 è una dissolvenza incrociata (la forma compare sopra DEX e svanisce) e il sottotitolo non cambia più: l'autore
  ha trovato brutto il passaggio di prima (scambio di colpo con rotazione e sfocatura, testo che saltava). La metamorfosi non sta mai sopra la figura o il modello. Si ferma subito con un tocco o un tasto ovunque, con il cambio di
  scheda o la pagina in secondo piano; con «riduci movimento» dalla v0.138.0 è una dissolvenza semplice (solo opacità; scelta dell'autore,
  che ha l'opzione attiva sull'iPhone e prima non vedeva nulla). Senza disegni la forma è il segnaposto con l'emoji del sistema
  (🦴 🧠 🫀); i polmoni non hanno forma (DEX resta naturale).
- **Nello studio (v0.136.0, chiesto dall'autore: «sarà DEX che guiderà lo studente nello studio»)**: nell'Universo, dentro un sistema
  (sistema, pianeta, satellite), la riga «DEX ti accompagna in <sistema>» sopra «Continua»; entrando in un sistema DEX fa la metamorfosi
  (una volta finché non si torna all'Universo o si cambia sistema). Nelle lezioni DEX piccolo nell'intestazione, con la metamorfosi al primo
  schermo di ogni lezione. Stesse regole: breve, interrompibile, sola dissolvenza con «riduci movimento»; corsi a quiz senza forma, DEX naturale.
- Proposta iniziale (per memoria): entrando in DexAtlante o scegliendo un sistema, DEX può mostrare per un attimo la forma del sistema
  (dissolvenza o scala, 300–600 ms, interrompibile, ferma con «riduci movimento»), con la scritta «Illustrazione stilizzata», poi lascia il posto
  al modello vero. Una forma generica introduce un sistema, **non identifica una struttura diversa** (la forma di femore non vale per «un osso
  qualsiasi»). I colori dei modelli e delle legende non si toccano. DEX vive nell'interfaccia, non come oggetto nelle scene 3D.

## Dove il pacchetto non combacia con l'architettura vera
| Nel pacchetto | Nell'app | Cosa si è fatto |
|---|---|---|
| «corso selezionato» | due livelli: galassia (percorso: Completo, MCB, UCBM, LUISS) e sistema (corso: 11 in `mappa.json`, 4 con l'atlante) | il contesto è il sistema aperto, `P.corso()` |
| una Home | non c'è: la scheda iniziale è l'Universo | DEX nel riquadro dell'Universo e in «Cosa studi?» |
| eventi `app_open`, `quiz_correct`, `atlas_structure_selected`… | non esistono; ci sono `dextera-risposta`, `dextera-3d`, `dextera-atlante3d` e ora `dextera-corso` | DEX fase 3 (v0.141.0): niente adattatore, i momenti sono agganciati dove succedono (`answer`, `endScreen` in `lezione.js`, `renderPath`) |
| `assessmentActive` nel contesto | le prove sono `app.L.kind` (`esame`, simulazione UCBM `sim`, prove LUISS `amm`) | DEX fase 3: elenco dei tipi in cui DEX parla (`PARLA_RISPOSTA` in `js/dex-voce.js`), gli altri tacciono |
| motore `starter/` (dialoghi, modalità, schema di risposta) e test Node | nessun dialogo in Fase 1 | DEX fase 3: motore piccolo scritto da capo (`js/dex-voce.js`), prove in `docs/dex/voce.test.mjs` |
| cartella `js/dex/` con più file e `css/dex.css` | moduli piatti in `js/`, un solo `css/style.css` | un modulo `js/dex.js`, stili in fondo a `style.css` |
| fasi A–D | fasi 0–5 dell'autore | valgono quelle dell'autore ([roadmap.md](roadmap.md)) |
| nome «DexAtlante — Atlante anatomico» | lettori di schermo e spazio sul telefono | «DexAtlante, atlante anatomico 2D e 3D» nell'etichetta, «atlante anatomico» come sottotitolo |
| «Bentornato» nei dialoghi | regola di genere neutro del pacchetto stesso | segnalato in [identita.md](identita.md) |
| asset `dex-*.webp` nel manifest | non esistono | segnaposto dichiarato, elenco dei disegni mancanti |
| la parola «Fase» | `CLAUDE.md` ha già le fasi 0–7 della specifica | qui si scrive «DEX fase 1» per non confonderle |
