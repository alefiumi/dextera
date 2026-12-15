# Pacchetti di contenuto (Palestra e DexAtlante dal gestionale)

**Stato: rilascio 1 fatto (v0.154.0, file SQL `20261221090000_dextera_pacchetti.sql`), pubblicato e file SQL applicato il 14/12/2026.** Proposta del 14/12/2026 approvata
dall'autore («Sì, rilascio 1»); alle domande aperte valgono le risposte consigliate: carica solo l'amministratore, pacchetti tutti liberi.
Rilascio 2 (modelli 3D e motore `trova3d`): v0.155.0, file SQL `20261222090000_dextera_pacchetti_3d.sql`, pubblicato il 14/12/2026; file SQL da applicare. Cosa c'è davvero nel
codice: sezioni «Com'è fatto» in fondo.

Obiettivo dell'autore: dal gestionale si inseriscono giochi, esercizi e modelli 3D nuovi per la Palestra e per DexAtlante, impacchettati
secondo uno standard, e l'app li usa senza una nuova versione del codice.

## Com'è oggi
- **Palestra**: i giochi sono scritti nel codice (`js/game.js`: elenco dei pulsanti 2D e 3D; `atlante/atlante.js`: `startGame(set)` per gli
  11 giochi 3D). I passi della mappa scelgono i giochi per nome (`giochi: ["find","3d-ossa",…]` in `content/mappa.json`).
- **DexAtlante**: 11 file `.glb` fissi in `atlante/` (Z-Anatomy, circa 8 MB), descritti da `atlante/dati.json`; strati in `LAYERS`, apparati in
  `SYS`, contesto in `MODULI`/`atlasCtx()` di `js/dex.js`. Cache a parte nel service worker (`MODEL_CACHE`, `fillModels()`).
- **Gestionale**: modifica già senza rilasci struttura dei corsi, domande, casi, regole e badge (bozza → «Pubblica» → versioni, letti
  dall'app all'avvio con 1,5 s di attesa e copia locale) e i contenuti di Studia (tabella). Usa già Supabase Storage (bucket
  `dextera-documenti`). Mancano: file binari pubblici (modelli, immagini) e giochi come oggetti a sé.

## Gli standard esistenti
| Standard | Cos'è | Pro | Contro per Dextera |
|---|---|---|---|
| **SCORM 1.2/2004** | zip con `imsmanifest.xml` e pagine HTML/JS che parlano con l'LMS tramite un'API JavaScript | diffusissimo, molti strumenti d'autore lo esportano | il pacchetto è **codice** che gira nella pagina: con la stessa origine di BodyMania leggerebbe la sessione di Supabase e i dati delle due app; XML; pensato per il computer e per la rete, non per l'offline né per il tocco; nessun legame con maestria, ripasso, figure e modello 3D |
| **cmi5 / xAPI** | unità lanciate da un URL che mandano «dichiarazioni» (attore, verbo, oggetto, risultato) a un archivio (LRS) | moderno, risultati ricchi e standard, adatto ai telefoni | anche qui il contenuto è una pagina con il suo codice; serve un LRS e un'autenticazione a gettoni; offline va costruito; non sa niente di strutture anatomiche e modelli |
| **QTI 3.0** (IMS) | formato XML delle domande | standard per le domande | solo domande; XML pesante; i nostri tipi (tocca sulla figura, sul 3D) andrebbero estesi comunque |
| **glTF 2.0 / GLB** (Khronos) | formato standard dei modelli 3D | è già quello dell'atlante; aperto, compatto, letto da three.js | descrive la forma, non il significato anatomico: nomi, strati e reperi vanno aggiunti a parte |

## Raccomandazione: «Pacchetto Dextera», formato nostro con manifesto JSON versionato
Un formato piccolo e nostro, che prende in prestito le idee buone degli standard:
- da SCORM/cmi5: **un manifesto per pacchetto**, id stabile, versione, requisiti minimi, risultati verso il gestionale;
- da xAPI: **vocabolario dei risultati** (tentato, risposto, giusto/sbagliato, completato, punteggio), che finisce nelle code che ci sono già
  (`game_results`, maestria, ripasso);
- da glTF: i **modelli 3D sono GLB glTF 2.0**, con un file di significato accanto (come oggi `dati.json` accanto ai `.glb`).

**La regola chiave: un pacchetto contiene solo dati, mai codice.** Niente JavaScript, HTML o SVG con script. I giochi li fanno i **motori**
che sono già nell'app (quiz, tocca sulla figura, tocca sul 3D, caso clinico, ricomponi, tendine-ponte…); il pacchetto dice quale motore usare e
con quali strutture, domande e modello. Così un pacchetto nuovo non richiede un rilascio, non può leggere sessioni o dati (stessa origine di
BodyMania) e la CSP resta com'è. Un tipo di gioco davvero nuovo (una meccanica che nessun motore fa) è l'unico caso che richiede codice: si
aggiunge un motore una volta, poi tutti i pacchetti lo usano.

Pro: sicuro, offline facile (solo file statici), legato a maestria/ripasso/figure/3D, verificabile (fonte e stato per ogni dato, come `testi/`),
validabile per intero prima di pubblicare, niente dipendenze nuove. Contro: non importa pacchetti SCORM fatti con altri strumenti; le meccaniche
sono limitate ai motori dell'app.

## Il pacchetto
Cartella (o `.zip`) con un `dextera-pack.json` e i file che usa:
```
anca-giochi/                     id del pacchetto (minuscole, cifre, trattini)
  dextera-pack.json              manifesto
  modelli/anca.glb               facoltativo, GLB glTF 2.0
  immagini/rx-anca.webp          facoltativo (webp, png, jpeg)
```
Manifesto (bozza dello schema):
```json
{
  "formato": 1,
  "id": "anca-giochi",
  "versione": "1.0.0",
  "tipo": "giochi",                       // giochi | esercizi | modello3d
  "titolo": "Anca: sfide sul bacino",
  "descrizione": "…",
  "app_min": "0.154.0",                   // l'app più vecchia lo ignora
  "motori": ["quiz", "trova3d"],          // l'app lo ignora se non ha un motore
  "dove": { "palestra": "3D", "corsi": ["msk"], "passi": ["anca.1"] },
  "licenza": "CC BY-SA 4.0", "crediti": "Z-Anatomy; Dextera",
  "offline": "subito",                    // subito | a richiesta (modelli grandi)
  "attivita": [
    { "id": "sias", "motore": "trova3d", "titolo": "Trova la SIAS",
      "strutture": ["r.anterior-superior-iliac-spine"], "cuori": 3 },
    { "id": "q1", "motore": "quiz", "d": "Quale muscolo…", "o": ["Sartorio", "…"], "x": "spiegazione",
      "fonte": "docente", "stato": "da verificare" }
  ],
  "file": { "modelli/anca.glb": { "byte": 812345, "sha256": "…" } }
}
```
- **Id stabili** (nel rilascio 1: `q.pk.<pacchetto>.<attività>.<id della domanda>`, vedi in fondo): le chiavi di maestria e ripasso sono `pk.<pacchetto>.<attività>` e non cambiano tra le versioni; strutture già esistenti
  (`o.femur`, `r.…`) usano le loro chiavi di sempre.
- **Versione** semver: patch = correzioni di testo, minor = attività aggiunte, major = attività tolte o cambiate di senso. I file di una
  versione pubblicata non cambiano mai (percorso `<id>/<versione>/…`).
- **Verificabilità**: ogni dato anatomico ha `fonte` e `stato` (come `testi/`); l'app mostra «Da verificare» come per Studia.

### Modello 3D (`tipo: "modello3d"`)
- GLB glTF 2.0, unità in metri, Y in alto, +Z davanti (gli assi dell'atlante), al massimo 3 MB; estensioni ammesse: solo quelle che
  l'atlante sa già leggere (`EXT_meshopt_compression`, `KHR_mesh_quantization`); Draco no (servirebbe un decodificatore nuovo).
- Nel manifesto: `parti` (nome del nodo → id della struttura, nome italiano e latino, strato, gruppo), `reperi` facoltativi (punto e
  direzione, come `lm`), `strati` e `viste` pronte (come `SYS`), `ancora`: `corpo` (si accende sopra lo scheletro, come uno strato) o
  `scena` (apparato a sé, come Cuore e vasi). DexAtlante lo mostra nel pannello Strati e nei corsi di `dove.corsi`, senza toccare `MODULI`.

## Dal gestionale all'app
1. **Gestionale**, sezione nuova «Pacchetti» (gruppo Contenuti): «Carica pacchetto» (cartella o `.zip`), **validazione** in pagina (schema del
   manifesto, file elencati presenti e con l'impronta giusta, dimensioni, id delle strutture esistenti, motori conosciuti, GLB: intestazione,
   estensioni, nomi delle parti, triangoli), **anteprima** (gioco provato nel motore vero; modello nel visualizzatore), poi bozza → «Pubblica»
   → versioni con «Torna a questa versione» e «Ritira», come Struttura e Regole.
2. **Server**: file in un bucket Storage `dextera-pacchetti` (lettura pubblica solo dei pubblicati, scrittura solo amministratori); tabella
   delle versioni con il manifesto; `dextera_pacchetti()` (anche anon) dà l'elenco dei pubblicati. Il server ricontrolla lo schema
   (`private.pacchetto_valido`), come fa per i nodi.
3. **App**: `js/pacchetti.js` legge l'elenco insieme a regole e struttura in `loadContent()` (1,5 s, copia in `dextera-pacchetti`); i pulsanti
   compaiono in Palestra (sezione da `dove.palestra`) e nei passi che li citano (`giochi: ["pk.anca-giochi.sias"]`).
4. **Offline**: il service worker scarica in sottofondo i pacchetti `offline: subito` (come `fillModels()`) in cache `dextera-pk-<id>-<versione>`,
   controlla lo sha256 e tiene al massimo due versioni. I file si chiedono a un indirizzo della stessa origine
   (`pacchetti/<id>/<versione>/<file>`) che il service worker serve dalla cache o da Storage: così l'atlante, che non può chiamare Supabase
   (CSP), carica i GLB senza cambiare la sua CSP. La spunta verde conta solo i pacchetti `subito`; quelli «a richiesta» hanno «Scarica per offline».
5. **Risultati**: stessa coda di oggi (`module: 'pacchetto'`, `mode: <id>`), maestria e ripasso sulle chiavi `pk.…`.

## Rilasci: cosa è fatto
La proposta iniziale aveva tre rilasci; i primi due sono fatti, con qualche aggiunta chiesta strada facendo (dettagli nelle sezioni sotto):
1. **Giochi ed esercizi** (v0.154.0): formato, validatore, sezione «Pacchetti» del gestionale, file SQL, cache offline; motori `quiz`, `trova`
   (sulla figura 2D, era `trova2d` nella proposta) e `caso`.
2. **Modelli 3D** (v0.155.0–v0.158.0): `.glb` nei pacchetti, strati in DexAtlante o modelli a sé, motore `trova3d`; poi eliminazione dei
   pacchetti, «Guarda in 3D» nel gestionale e modelli a sé.
   - Ambiti, Laboratorio 3D, grafici e formule (v0.159.0) e corsi con ambiti (v0.160.0): aggiunti su richiesta dell'autore.
   - Motori `ricomponi3d` e `ponte3d` (v0.161.0): completano il rilascio 2, vedi «Ricomponi e Collega 3D».
3. **Giochi HTML** con codice proprio in un iframe isolato (v0.163.0), vedi «Giochi HTML».
4. **Pacchetti a pagamento** con prodotti e accessi di Studia (v0.162.0), vedi «Pacchetti a pagamento».
5. **Acquisto diretto** dei pacchetti a pagamento con Stripe, senza la segreteria (v0.166.0), vedi «Acquisto diretto».

I giochi di oggi restano come sono; potranno diventare «pacchetti di sistema» più avanti, senza fretta.

## Decisioni dell'autore
- Formato: «Pacchetto Dextera» (manifesto JSON nostro), non SCORM né cmi5.
- Si è partiti dal rilascio 1 (giochi ed esercizi), poi i modelli 3D.
- Caricano e pubblicano **solo gli amministratori**, dal gestionale con la verifica in due passaggi (deciso il 14/12/2026: niente docenti).
- **Pacchetti a pagamento sì**, con i prodotti e gli accessi di Studia (deciso il 14/12/2026). Fatto: «Pacchetti a pagamento».
- **Giochi HTML sì**, caricati solo dagli amministratori (deciso il 14/12/2026). Fatti in v0.163.0, vedi «Giochi HTML».

## Com'è fatto (rilascio 1, v0.154.0)
Differenze dalla proposta qui sopra, decise scrivendo il codice:
- **Motori**: `quiz` (domande come quelle di UCBM e LUISS: scelta, risposte scritte `s`, immagine con `alt`), `trova` (tocca sulla figura 2D: le
  strutture devono esistere e stare tutte in una figura) e `caso` (indizi, opzioni, risposta, spiegazione). Il pacchetto si gioca come un
  allenamento della Palestra (`startPack()` in `js/lezione.js`, `kind:'palestra'`, 8 domande, prima le più deboli). Tipi: `giochi`, `esercizi`.
- **Chiavi**: domanda del quiz `q.pk.<pacchetto>.<attività>.<id>` (senza `id`, la posizione da 1: meglio dare sempre `id`); `trova` usa le
  chiavi delle strutture di sempre (`o.femur`). Partite in coda con `module: 'pacchetto'`, `mode: <id del pacchetto>`.
- **Dove compaiono**: solo nella Palestra (`dove.palestra`: `quiz` sotto il Quiz, `2D` sopra; `dove.corsi` limita ai corsi elencati). I passi
  della mappa non usano il campo `giochi`, quindi `dove.passi` non c'è. Nelle galassie senza giochi (UCBM, LUISS) quiz e casi dei pacchetti per
  quel corso compaiono nello stato vuoto della Palestra.
- **File**: solo immagini (webp, png, jpeg; ≤ 1 MB l'una, ≤ 5 MB e 50 file per pacchetto). L'app li scarica dall'archivio pubblico di Supabase
  (`connect-src` lo permetteva già), controlla byte e sha256 e li tiene in Cache Storage `dextera-pk-<id>-<versione>`; li mostra come `blob:`.
  Niente indirizzo virtuale nel service worker (servirà ai GLB del rilascio 2). Cache dei pacchetti non più pubblicati cancellate da `fillPacchetti()`.
  Senza rete e senza immagine salvata: testo alternativo e «Immagine non disponibile senza connessione».
- **Verificabilità**: piede della domanda «✔ Verificato» o «da verificare» (dallo `stato` del pacchetto), senza «Segnala»: i dati non stanno in
  `testi/` e si correggono con una versione nuova del pacchetto.
- **Gestionale** (`admin/pacchetti.js`, sezione «📦 Pacchetti» in Contenuti, solo amministratori): sceglie uno `.zip` (letto senza librerie, con
  `DecompressionStream`), una cartella o i file; se il manifesto non ha `file` li aggiunge con dimensione e impronta; controlla tutto con lo stesso
  validatore dell'app (`js/pacchetto.js`) più strutture e corsi veri; anteprima dei testi e delle immagini (non dentro il motore vero). «Salva come
  bozza» scrive prima la riga (il server rifiuta una versione già pubblicata) e poi i file in `dextera-pacchetti/<id>/<versione>/`; «Pubblica»
  ricontrolla i file nell'archivio; «Pubblica questa versione» per tornare indietro, «Ritira», «Elimina la bozza» (anche le immagini).
- **Server**: tabella `dextera_pacchetti` (nessun accesso diretto), funzioni in `interno` con il ponte in `public`, ricontrollo del manifesto
  (`private.pacchetto_valido`), registro (azione `pacchetti`), bucket pubblico `dextera-pacchetti` (scrittura solo amministratori con la verifica
  in due passaggi). Le immagini di una bozza si leggono da chi conosce l'indirizzo: detto nel gestionale.
- **Versione dell'app**: `app_min` più nuova dell'app → il pacchetto è ignorato; un motore sconosciuto → il pacchetto è ignorato.
- **Prove**: `node --test docs/pacchetti.test.mjs` (validatore); SQL provato su PGlite (48 prove: permessi, versioni, pubblica/ritira/elimina);
  gestionale e app in Chrome con un finto Supabase (59 prove, script nella cartella delle note della sessione).

## Com'è fatto (rilascio 2, v0.155.0)
Differenze dalla proposta, decise scrivendo il codice:
- **Tipo `modello3d`**: un pacchetto con `modello` = `{file: "m/anca.glb", strato: "Anca", colore: "#7c3aed", parti: {<nome del nodo senza .r/.l>:
  {n, la, g, desc, fonte, stato}}}`. Il `.glb` (glTF 2.0, al massimo 3 MB e 300.000 triangoli, estensioni solo `EXT_meshopt_compression` e
  `KHR_mesh_quantization`, unità in metri e assi dell'atlante: Y in alto, +Z davanti, −X lato destro) diventa uno **strato** in DexAtlante:
  pannello Strati, sezione «📦 Dai pacchetti» (solo nei corsi di `dove.corsi`, vuoto = tutti). Un nodo per parte, con un solo materiale; i nodi
  con `.r`/`.l` in fondo al nome sono i due lati della stessa parte. Le parti senza voce in `parti` si vedono ma non hanno nome (avviso).
  Le attività sono facoltative (un modello può aggiungere solo lo strato). Solo `ancora: corpo` (strato sopra lo scheletro): l'apparato a sé
  («scena», come Cuore e vasi) è rimandato.
- **Scheda della parte**: nome italiano e latino, gruppo, descrizione e, al posto di «Z-Anatomy», «📦 Dal pacchetto … · fonte · verificato o da
  verificare · licenza · crediti». Le parti stanno sotto il nome interno `pk:<id>:<parte>` (mai mostrato), così non si confondono con l'atlante.
- **Motore `trova3d`**: `serie` `ossa`, `muscoli` o `reperi` (strutture dell'atlante, id come nei passi: `o.femur`, `<muscolo>`, `r.<repere>`; la
  partita è quella dei giochi 3D di sempre con solo quelle strutture, chiavi di maestria `3d:<serie>:…` in comune) oppure `modello` (le parti del
  modello del pacchetto, chiave `pk.<pacchetto>.<parte>`). Tessere nella Palestra (sezione `3D`, predefinita per i pacchetti `modello3d`).
  Fine partita in coda con `module: 'pacchetto'`.
- **File del modello**: niente indirizzo virtuale nel service worker. L'atlante legge il `.glb` dalla cache del pacchetto (`dextera-pk-<id>-<versione>`,
  già controllato con l'impronta dall'app) come blob; se non c'è, chiede all'app di scaricarlo (messaggio `pkneed` → `pkready`), perché la CSP
  dell'atlante non permette Supabase. Nessun cambio di CSP. Atlante aperto da solo e senza la copia: avviso come per gli strati non salvati.
- **Gestionale**: legge il `.glb` (intestazione, estensioni richieste, triangoli, nomi dei nodi), controlla che ogni parte del manifesto ci sia e che
  le strutture delle serie dell'atlante esistano (`atlante/dati.json`); l'anteprima elenca strato, parti e strutture con i nomi italiani. Niente
  visualizzatore 3D nel gestionale: il modello si guarda in DexAtlante dopo la pubblicazione (si può ritirare subito).
- **Server** (`20261222090000_dextera_pacchetti_3d.sql`): nuovo `private.pacchetto_valido` (tipo, `modello`, `trova3d` e serie, `.glb` fino a 3 MB solo
  nei modelli, 10 MB in tutto) e archivio con file fino a 3 MB anche `model/gltf-binary`. Tabelle e funzioni del rilascio 1 invariate.
- **Prove**: `node --test docs/pacchetti.test.mjs` (22); SQL su PGlite (67); browser con finto Supabase: rilascio 1 (59) e rilascio 2 (46: gestionale,
  Palestra, gioco sulle ossa e sulle parti con tocchi veri sul modello, strato e scheda in DexAtlante, 375 px).

## Eliminare (v0.156.0, file SQL `20261223090000_dextera_pacchetti_elimina.sql`)
Pubblicato il 14/12/2026; file SQL da applicare.
- «🗑 Elimina il pacchetto…» in fondo a ogni pacchetto del gestionale: tutte le versioni (anche quella in uso, che sparisce dall'app alla prossima
  apertura con la rete; la maestria degli studenti resta) e i loro file nell'archivio. Chiede conferma con il numero di versioni; l'id torna libero.
  Funzione `dextera_admin_pacchetto_cancella(id)` (solo amministratori, registro «pacchetto eliminato»).
- «Elimina questa versione…» anche per le versioni superate e ritirate, non solo per le bozze; la versione in uso no (prima si ritira).
- Se l'archivio non toglie qualche file, il gestionale lo dice e indica la cartella da pulire dal pannello di Supabase.

## Anteprima 3D nel gestionale (v0.157.0, nessun file SQL)
- «🧊 Guarda in 3D» nell'anteprima del caricamento (prima di salvare: il modello non va sul server) e in ogni versione di un pacchetto `modello3d`
  (il `.glb` si scarica dall'archivio). Apre DexAtlante in una finestra (`atlante/index.html?anteprima`, stessa origine; CSP del gestionale:
  `frame-src 'self'`) e gli manda manifesto e `.glb` con un messaggio (`pkanteprima`, `pkAnteprima()` in `atlante.js`): lo strato si accende sopra
  lo scheletro e si inquadra; si toccano le parti per vederne la scheda.
- L'atlante risponde con il numero di pezzi, quelli senza nome nel manifesto, le misure in metri e se il modello tocca lo scheletro; il gestionale
  avvisa se sembra in centimetri o millimetri (più di 2,5 m o meno di 5 mm) o fuori posto (assi sbagliati).
- In anteprima l'atlante non legge i pacchetti pubblicati (`ANTEPRIMA`); chiudendo la finestra l'atlante si scarica.

## Modelli a sé (v0.158.0, nessun file SQL)
Non ogni modello sta sul corpo: neuroni, cellule, circuiti elettrici per altri corsi. `modello.ancora`:
- `corpo` (predefinito): strato sopra lo scheletro, in metri e con gli assi dell'atlante (Strati → «Dai pacchetti»).
- `scena`: **modello a sé**. In DexAtlante si apre da Strati → «Modelli a sé dai pacchetti» e si vede da solo (scheletro e strati nascosti,
  `S.scena` e `openScena()`/`closeScena()` in `atlante.js`); il pannello elenca le parti con nome (toccandole si apre la scheda) e ha
  «🧍 Torna al corpo». Misure e unità qualsiasi: al caricamento il modello si porta al centro del corpo e a 4/5 della sua altezza (`PKDIM` tiene le
  misure del file), così viste, ⟲ e zoom funzionano come sempre. Encefalo, apparati e giochi chiudono la scena; il gioco `trova3d` sulle parti
  (`serie: modello`) si fa dentro la scena, senza scheletro.
- Nel gestionale l'anteprima dice «Modello a sé» e non controlla misure e posizione rispetto allo scheletro.
- Il server non controlla `ancora` (campo in più accettato dal rilascio 2): nessun file SQL.

## Ambiti, laboratorio, grafici e formule (v0.159.0, file SQL `20261224090000_dextera_pacchetti_ambiti.sql`)
- **Ambiti** (`ambito` nel manifesto, facoltativo, predefinito `anatomia`): 🦴 anatomia, 🧬 biologia, 🔌 elettronica, 📈 economia,
  📐 matematica (`AMBITI` in `js/pacchetto.js`). Solo l'anatomia può mettere un modello sul corpo (`ancora: corpo`) e giocare
  ossa, muscoli e reperi dell'atlante; negli altri ambiti `ancora` vale `scena` (`ancoraDi()`). La Palestra mostra l'ambito nel
  titolo della sezione; il gestionale nella riga del pacchetto.
- **Laboratorio 3D**: un modello a sé di un ambito diverso dall'anatomia si apre con la tessera 🔬 «Esplora: <strato>» nel
  Laboratorio di quell'ambito (`enterLab()`/`exitLab()` in `atlante.js`, classe `body.lab`): niente corpo, niente Encefalo, Strati
  e apparati; nel pannello gli altri modelli dello stesso ambito e «Esci dal laboratorio». ⟲ inquadra il modello.
- **Grafici** (`js/grafici.js`, SVG senza librerie): `{tipo: torta|barre|linee|funzione, titolo, cat, serie:[{n,v}], x, y,
  curve:[{f,n}], param:{a:{v,min,max,passo,n}}, punti:[{x,y,n,guide}]}`. Le funzioni passano da un lettore di espressioni
  proprio (niente `eval`: numeri, `x`, parametri, + − * / ^, sin cos tan sqrt ln log exp abs, pi, e; moltiplicazione implicita
  `2x`, `5(2+3)`). Usi: domanda di quiz con `grafico`, e il motore **`grafico`** («Grafico da esplorare»: testo, grafico e un
  cursore per ogni parametro; non dà punti, niente cuori, senza la figura del corpo).
- **Formule** (KaTeX 0.19.1 in `vendor/katex/`, licenza MIT, caricato solo alla prima formula): `$…$` in linea, `$$…$$` a sé,
  `\$` per il simbolo del dollaro. Valgono solo nei testi dei pacchetti (elementi con la classe `.tex`), così i testi dell'app
  con «M$» restano come sono.
- **Quesiti LUISS**: le tabelle il cui titolo dice «grafico a torta», «istogramma…» o «grafico lineare» diventano il grafico
  vero (`daTabella()`), con i valori in «Dati del grafico in tabella» sotto; 22 quesiti. Le tabelle vere restano tabelle.
- SQL: il controllo del manifesto accetta `ambito` e il motore `grafico` e rifiuta ossa/muscoli/reperi e `ancora: corpo` fuori
  dall'anatomia. Da applicare dopo aver pubblicato l'app 0.159.0.

## Corsi con ambiti: niente corpo dove non serve (v0.160.0, nessun file SQL)
Chiesto dall'autore il 14/12/2026: con il corso della LUISS (economia) Palestra e DexAtlante non mostrano lo scheletro ma contenuti del corso.
- **Ambiti dei corsi** (`ambiti` in `content/mappa.json`): `["anatomia"]` nei corsi del corpo e MCB, `["economia","matematica"]` nella
  LUISS; UCBM senza (nessun filtro). `P.ambitiCorso()`, `P.senzaCorpo()` in `percorso.js`. La Palestra mostra solo i pacchetti degli
  ambiti del corso (un pacchetto con `dove.corsi` che nomina il corso compare sempre).
- **Lavagna** (`js/lavagna.js`, `#lav` in `index.html`, classe `lv` sul body): il riquadro dei grafici e delle formule nello stesso posto
  della figura (a sinistra sul computer, in alto sul telefono). Nella Palestra ci va il grafico della domanda o quello da esplorare
  (`lavSync()` in `lezione.js` sposta il grafico dalla scheda alla lavagna); vale per tutti i giochi della Palestra con un grafico.
- **Palestra della LUISS** (`gymAmbito()` in `js/ambiti.js`): «📊 Leggi il grafico» (i 22 quesiti del corso con un grafico, le più
  deboli prima, senza «concetto nuovo»; `startLeggi()` in `lezione.js`), «📐 Atlante dei grafici», i pacchetti di economia e
  matematica; sulla lavagna la formula del giorno.
- **DexAtlante della LUISS** (`atlasGrafici()`): 2D = atlante dei grafici e delle formule, `content/grafici.json` (20 voci: mercato,
  impresa, macroeconomia, matematica finanziaria, percentuali, statistica, funzioni), grafico sulla lavagna, spiegazione, formule KaTeX e
  cursori nella scheda; voce scelta in `dextera-grafici-voce`. 3D = il Laboratorio con i modelli a sé dei pacchetti di quegli ambiti
  (senza «Esci dal laboratorio»: messaggio `lab` con `fisso`), oppure «Nessun modello 3D, per ora».
- Testi, formule e grafici dell'atlante scritti dall'AI: da verificare. Formato di una voce: `{id, ambito, tema, n, testo, formule[],
  grafico, fonte, stato}`; il grafico come nei pacchetti. Controllati da `docs/pacchetti.test.mjs` (grafici validi, formule KaTeX).
- Due classi dell'app avevano lo stesso nome di altre: `.mord` (anche di KaTeX: sfondo bianco dietro le formule) e `.gbox` (schermata
  di avvio): i grafici usano `.gfxbox` e `.katex .mord` è ripulita.

## Ricomponi e Collega 3D (v0.161.0, file SQL `20261225090000_dextera_pacchetti_giochi3d.sql`)
Gli ultimi due motori del rilascio 2: i giochi Ricomponi e Tendine-ponte di DexAtlante, con le strutture scelte dal pacchetto o sulle parti del
suo modello.
- **`ricomponi3d`** `{serie, strutture}`: i pezzi diventano trasparenti; si sceglie un pezzo e si tocca il suo posto (3 cuori, al massimo 8 pezzi
  a partita, scelti a caso).
  - `serie: "ossa"`: ossa dell'atlante (`o.<slug>`, da 2 a 200), solo nell'ambito anatomia; una zona sola col titolo dell'attività, solo le ossa
    che si vedono da fuori; maestria `3d:ricomponi:<osso>` come il gioco di sempre.
  - `serie: "modello"`: parti del modello del pacchetto (solo `modello3d`); maestria `pk.<pacchetto>.<parte>`, la stessa di `trova3d`.
- **`ponte3d`** (nella Palestra «Collega»):
  - `serie: "muscoli"`, `strutture`: Tendine-ponte dell'atlante (tocca l'osso di origine, poi quello di inserzione) solo con i muscoli scelti,
    solo nell'ambito anatomia; maestria `3d:ponte:<muscolo>`.
  - `serie: "modello"`, `coppie: [{id, n, da, a, spiegazione}]` (da 1 a 100), `etichette: {da, a}` (predefinite «partenza» e «arrivo»): una
    domanda per coppia, si tocca la parte `da`, poi la parte `a`; dopo la risposta il nome delle due parti e la spiegazione. Va bene per tutto
    ciò che collega due punti (origine e inserzione su un modello nuovo, un circuito, una via metabolica in 3D). Maestria
    `pk.<pacchetto>.<id della coppia>` (senza `id`, la posizione da 1: meglio dare sempre `id`).
- Esempio:
  ```json
  {"id":"collega","motore":"ponte3d","titolo":"Dal bacino al femore","serie":"modello",
   "etichette":{"da":"origine","a":"inserzione"},
   "coppie":[{"id":"ileopsoas","n":"Ileopsoas","da":"Fossa iliaca","a":"Piccolo trocantere","spiegazione":"…"}]}
  ```
- Codice: `js/pacchetto.js` (`SERIE_RIC`, `SERIE_PONTE`, `MOTORI3D`), `play3dPk()` in `js/ui.js` (set `ricomponi` o `ponte` con `pk`),
  `pkGioco()` nell'atlante (strato del modello in `GAME.lay`; `startZone()`, `ponteTap()` e `partHit()` cercano i tocchi in quello strato),
  tessere 🧩 e 🌉 nella Palestra, anteprima nel gestionale (le coppie con le due parti).
- Server: `private.pacchetto_valido` accetta i due motori, le serie dell'atlante solo in anatomia e la serie modello solo nei pacchetti
  `modello3d`; il resto lo controlla l'app. Prima pubblicare l'app, poi applicare il file (prima il server rifiuterebbe questi pacchetti).
- Prove: `node --test docs/pacchetti.test.mjs` (32); SQL su PGlite (103); in Chrome `giochi3d.mjs` (18: tessere, Ricomponi e Collega sul
  modello, ossa e muscoli scelti) più le prove di prima (59, 59, 16, 22, 22). Non provato su un telefono vero.

## Pacchetti a pagamento (v0.162.0, file SQL `20261226090000_dextera_pacchetti_pagamento.sql`)
Deciso dall'autore il 14/12/2026: i pacchetti possono essere a pagamento, con i prodotti e gli accessi di Studia.
- **Dove si decide**: nel gestionale, sul pacchetto («Accesso»: «Gratuito (per tutti)» o un prodotto di Studia), non nel manifesto: vale per
  tutte le versioni e si cambia senza una versione nuova. Gli accessi si danno come per Studia: a mano nella scheda della persona o con le
  iscrizioni (che creano l'accesso al prodotto dell'offerta).
- **Chi lo apre** (`private.pk_sbloccato`, la stessa regola di Studia): gratuito, docente revisore o amministratore, oppure un accesso valido oggi
  (ora italiana) al prodotto del pacchetto o a un prodotto con lo stesso corso.
- **Server**: tabella `dextera_pacchetti_prodotto` (pacchetto → prodotto, nessun accesso diretto; un prodotto in uso non si cancella: il gestionale
  lo dice). `dextera_pacchetti()` riconosce la persona dall'accesso: ai pacchetti non sbloccati dà solo titolo, descrizione, tipo, ambito, dove
  e il nome del prodotto (`chiuso: true`), senza manifesto (niente domande, parti né file). `dextera_admin_pacchetto_prodotto(id, prodotto)`
  (null = gratuito), nel registro.
- **File**: quelli dei pacchetti a pagamento stanno nell'archivio privato `dextera-pacchetti-privati`; li legge solo chi ha il pacchetto
  sbloccato e solo la versione pubblicata (`interno.pk_file_ok`), li scrive solo un amministratore. Cambiando l'accesso il gestionale copia i
  file di tutte le versioni nell'altro archivio, poi cambia il prodotto sul server e solo alla fine li toglie dal primo: se qualcosa va storto i
  file restano dove erano.
- **App** (`js/pacchetti.js`): l'elenco si chiede con l'accesso della persona (`setPkToken` da `main.js`; prima che l'account parta, la sessione
  salvata se non è scaduta) e si richiede quando cambia l'account (entrata, uscita). Pacchetto chiuso: nella Palestra titolo, descrizione e
  e le tessere dei suoi giochi come le altre (icona, titolo, descrizione), velate di nero, con 🔒 in alto a destra e in fondo una striscia
  scura «Fa parte di «<prodotto>»: per giocarlo serve un accesso. Chiedilo all'autore dell'app.»; toccandole lo stesso avviso (`pkChiusi`,
  v0.165.0). Titoli, descrizioni, icone e motori arrivano dal server (`info.attivita`, file `20261228090000_dextera_pacchetti_vetrina.sql`),
  senza contenuti; senza quel file una sola tessera con il nome del pacchetto (v0.164.0). Sbloccato: come gli altri; i file si scaricano
  dall'archivio privato con l'accesso. Quando l'accesso finisce, al primo avvio con la rete il pacchetto torna chiuso: le sue domande escono
  dalla memoria e la copia offline si cancella (`fillPacchetti`). Un modello già acceso in DexAtlante resta fino alla prossima apertura.
- **Limite onesto**: chi ha l'accesso tiene sul telefono una copia dei contenuti e può copiarla; il server protegge solo lo scaricamento. Non c'è
  un pagamento dentro i pacchetti: si paga con le iscrizioni (anche con Stripe) o l'accesso si dà a mano.
- Vetrina (v0.165.0): PGlite 151 (i pacchetti chiusi danno solo id, motore, titolo, descrizione e icona dei giochi, niente domande), Chrome
  `pagamento.mjs` 30 (una tessera per gioco con il velo, avviso al tocco).
- Prove: SQL su PGlite (134, 31 nuove: chiuso e aperto per anon, senza accesso, accesso scaduto, futuro, di oggi, prodotto dello stesso corso,
  revisore, amministratore; archivio privato; ordine e permessi), in Chrome `pagamento.mjs` (27: lucchetto, apertura con l'accesso, archivio
  privato, chiusura con la copia cancellata; gestionale: scelta, spostamento dei file nei due sensi, pubblica dall'archivio privato) più le prove
  di prima. Provato dall'autore con il Supabase vero (14/12/2026: prodotto «Giochi extra di anatomia» sul gioco HTML di prova).

## Giochi HTML (v0.163.0, file SQL `20261227090000_dextera_pacchetti_html.sql`)
- **Motore `html`** `{id, titolo, descrizione?, icona?, file, dati?, fonte?, stato?}`: un gioco fatto di HTML, JavaScript, CSS e immagini dentro
  il pacchetto. `file` è il file `.html` iniziale, elencato in `file`; `dati` (facoltativo, oggetto o elenco JSON ≤ 64 KB) arriva al gioco come
  `DEXTERA.dati`. I file `.html`, `.js`, `.css` sono ammessi solo nei pacchetti con un gioco HTML; valgono i limiti di sempre (1 MB a file,
  10 MB in tutto). Il manifesto senza `file`: il gestionale aggiunge tutti i file della cartella (il codice del gioco li usa).
- **Isolamento, su due livelli** (diverso dalla proposta: Chrome non fa passare dal service worker le pagine caricate in un iframe con sandbox,
  quindi offline il gioco non si sarebbe aperto):
  - l'app apre `gioco/index.html` (file dell'app, nella cache offline) in un iframe normale, stessa origine, dentro una finestra a tutto schermo
    (`js/giocohtml.js`, `dialog.ghdlg`);
  - quella pagina ha una CSP sua senza rete (`connect-src 'none'`, immagini, stili e script solo `blob:`/`data:`/in linea, niente frame,
    worker, moduli, form) e crea il gioco in un iframe interno `sandbox="allow-scripts"` con `srcdoc` (eredita la CSP): origine opaca, niente
    account, salvataggio, cookie, pagina dell'app, `window.open`, `top.location`;
  - l'app manda i file del pacchetto dalla sua copia offline (`pkDati()` in `js/pacchetti.js`); il gioco li trasforma in indirizzi `blob:`
    (riscrive `src`, `href`, `poster` e `url()` nei file `.html` e `.css`) e scrive la pagina iniziale. `DEXTERA.file(percorso)` dà l'indirizzo
    `blob:` di un file;
  - se il gioco cambia pagina (più di due caricamenti dell'iframe interno) la pagina lo toglie e l'app lo chiude.
- **Dialogo con l'app**: il gioco chiama `DEXTERA.risposta(id, giusta)` e `DEXTERA.fine(punti, totale)`. `gioco/gioco.js` passa all'app solo
  messaggi controllati (`id` 1–40 caratteri minuscoli, cifre e trattini; `fine` con interi, `0 < totale ≤ 100`, `0 ≤ punti ≤ totale`); l'app
  accetta solo quelli del suo iframe e della sua origine. Risposta giusta +10 XP e maestria `pk.<pacchetto>.<id>` +1 (sbagliata −1), al massimo
  100 risposte a partita; fine una volta sola, +20 XP e partita in coda (`module: 'pacchetto'`, `mode` = id del pacchetto). «Rigioca» riapre il
  gioco da capo. L'altezza la prende tutta la finestra (niente messaggio `altezza`).
- **Palestra**: tessera 🕹️ come le altre attività del pacchetto, anche nei corsi senza figura. Offline il gioco si apre dalla copia salvata;
  la prima volta serve la rete.
- **Gestionale**: nell'anteprima del caricamento e su ogni versione salvata «▶ Prova il gioco»: lo stesso isolamento dell'app, con l'elenco dei
  messaggi che il gioco manda (nessun XP). Avviso: il codice del gioco non viene controllato, caricare solo giochi di cui ci si fida.
- **Server**: `private.pacchetto_valido` accetta il motore `html` e i file `.html|.js|.css` solo con un gioco HTML; gli archivi
  `dextera-pacchetti` e `dextera-pacchetti-privati` accettano `text/html`, `text/javascript`, `text/css`. Un gioco HTML può essere a pagamento
  come ogni pacchetto.
- **Esempio da caricare**: `docs/esempi/ossa-e-regioni/` (e lo stesso in `ossa-e-regioni.zip`): «Ossa e regioni», 8 ossa a caso su 12 da
  mettere nella regione giusta, con una spiegazione breve dopo ogni risposta (`perche`, scritta dall'AI, da 1.1.0; rilette dall'autore il 15/12/2026: 1.1.1 è «verificato») e «Avanti»; domande in `dati` del manifesto, CSS, immagine e script in file a parte, manifesto senza `file` (li aggiunge il
  gestionale). Mostra come usare `DEXTERA.dati`, `DEXTERA.risposta` e `DEXTERA.fine`.
- Provato in Chrome (isolamento: niente localStorage, cookie, rete, pagina dell'app, `eval`, finestre; partita, XP, maestria, coda, Rigioca,
  gioco che cambia pagina chiuso, risposta con id non valido scartata, offline, telefono, prova nel gestionale) e con PGlite (file SQL).
  Provato dall'autore su iPhone (14/12/2026) con l'esempio «Ossa e regioni».

## Acquisto diretto (v0.166.0, file SQL `20261229090000_dextera_acquisto_diretto.sql`)
Decisione dell'autore (14/12/2026): chi vede un pacchetto chiuso lo può comprare subito, senza aspettare la segreteria.
- **Gestionale**, Iscrizioni e pagamenti → Offerte: casella «🛒 Acquisto immediato». Vuole un prodotto (quello del pacchetto) e un prezzo; la rata
  è una sola, di oggi, e la fa il server (le rate scritte a mano non contano). Le offerte senza la casella funzionano come prima.
- **App**: con l'account, se un'offerta aperta ad acquisto immediato vende il prodotto di un pacchetto chiuso, la striscia delle sue tessere dice
  «Acquista · prezzo» (`js/acquisti.js`, offerte lette con `dextera_acquisti` al massimo ogni 2 minuti, solo se ci sono pacchetti chiusi).
  Toccando: finestra con pacchetto, prezzo e (in modalità di prova) «non viene addebitato niente»; «Acquista» chiama `dextera_acquista`, che crea
  l'iscrizione già attiva con la rata (o riusa quella di un acquisto lasciato a metà), poi apre la pagina di Stripe come le rate delle
  iscrizioni (`iscrPaga`). Al ritorno, quando la rata risulta pagata, l'accesso al prodotto c'è già (`private.iscr_aggiorna`): l'app rilegge i
  pacchetti, torna nella Palestra e dice «… è tuo». Il segno `dextera-acquisto` (con la rata) distingue l'acquisto dal pagamento di una rata.
- Senza account o con il pagamento online spento la tessera resta come in v0.165.0 («Chiedilo all'autore dell'app»).
- **Acquisti lasciati a metà** (nessuna rata pagata): non sono insoluti; `private.acquisti_abbandonati()` li cancella dopo 2 giorni (pg_cron
  ogni notte alle 3:40), se non c'è un pagamento online aperto o pagato. Chi ci riprova ritrova la stessa rata.
- Ricevuta e storico restano in ⚙️ Impostazioni → Iscrizioni e pagamenti, come per le altre rate.
- Provato con PGlite (offerta immediata, elenco, acquisto, rata a Stripe, pacchetto aperto solo dopo il pagamento, abbandonati, insoluti) e in
  Chrome con un finto Supabase (tessere, finestra, errori, ritorno da Stripe, gestionale). Il pagamento vero su Stripe in modalità di prova è
  da provare dall'autore dopo aver applicato il file SQL.
