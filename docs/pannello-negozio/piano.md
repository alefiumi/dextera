# Pannello delle galassie e negozio: piano del codice

Scritto il 19/12/2026. **Stato**: piano approvato dall'autore il 19/12/2026 (proposte 1, 3 e 4 così; la 2 cambiata: alla prima apertura resta l'elenco delle galassie di oggi, saltato con una sola galassia possibile); fase 1 fatta come v0.270.0 (vedi «Pannello delle galassie» in `CLAUDE.md`), fase 2 fatta come v0.271.0 (vedi «Negozio» in `CLAUDE.md`; file SQL `20270301090000_dextera_negozio.sql`, non più `20270229…`). Decisioni dell'autore con la revisione pedagogica: specifica, sezione 7, «Pannello delle galassie e negozio
(deciso il 19/12/2026)». Due fasi, una versione per fase: **fase 1 = v0.270.0**, **fase 2 = v0.271.0**. La fase 3 (prodotti di Dextera
nel negozio dell'ente e viceversa, con il contratto da promotore) **non si fa**: aspetta il controllo su Stripe Connect e la decisione
sul contratto.

Regola che guida tutto: **una casa per ogni funzione**. Pannello = dove sono e dove vado. Negozio = che cosa posso avere. Centro di DEX
(non ancora fatto) = account e app. Quindi la scelta della galassia esce da «Cosa studi?» e la vetrina esce da «Cosa studi?».

## Come è oggi (punti che il piano tocca)

- Barra in basso: `body>nav` in `index.html`, clic gestiti da `setTab()` in `js/ui.js`. «🪐 Galassia» = `setTab('path')`.
- «Cosa studi?» (`studioForm()` in `js/path.js`): menu a scomparsa con la scelta della galassia (`details.pmenu`), poi la vetrina
  (`vetrinaHtml()`), poi le materie del test e i sistemi. Alla prima apertura a tutto schermo (`studioScreen()`), poi nel riquadro
  della galassia.
- Galassie offerte: `percorsiCat()` in `js/percorso.js` (regole di enti, riservate, solo_enti, modelli). Vetrina: `vetrinaCat()`
  (galassie in vetrina dell'app madre o dell'ente) con i prezzi di `dextera_vetrina_prezzi` (`vpLoad()` in `js/acquisti.js`).
- Acquisto: `openAcquisto()` in `js/acquisti.js` (offerta ad acquisto immediato, Stripe dell'ente o di Dextera); richiesta d'iscrizione
  da Impostazioni → Iscrizioni e pagamenti (evento `dextera-iscrizioni`); PayPal e Satispay degli enti pagano le rate da lì.
- Prodotti: tabella `products` (id, nome, corso, corsi, ente), gestionale «🏷 Prodotti» (`admin/prodotti.js`) e scheda dell'ente →
  Prodotti. Un'offerta (`dextera_offerte`) ha prodotto, galassia, ente, prezzo, rate, «acquisto immediato».

## Fase 1: pannello delle galassie (v0.270.0)

### Che cosa vede lo studente
1. **Pulsante 🪐 Galassia della barra.** Da un'altra scheda riporta alla galassia (come oggi, all'ultimo livello aperto). Se si è già
   nella scheda Galassia, fuori da una lezione, e non sono aperti Impostazioni, Profilo, musica, notifiche né altre finestre
   (`dialog[open]`, tour), il tocco apre il pannello. Nella scheda Galassia sull'icona compare una piccola ▾ (`aria-label`
   «Galassia: tocca di nuovo per cambiare galassia»).
2. **Pulsante «Nome galassia ▾»** in cima alla schermata della galassia (nella testata `.phead`, a ogni livello: galassia, sistema,
   pianeta, satellite), con `aria-haspopup="dialog"` e `aria-expanded`. È l'ingresso principale: il secondo tocco è una scorciatoia.
   Sul telefono sta al posto della prima riga di briciole; su computer la prima briciola (nome della galassia) diventa questo pulsante.
3. **Pannello** (`<div id="gpan" role="dialog" aria-modal="true">` dopo l'intestazione in `index.html`), da sinistra, alto dallo
   spazio sotto l'intestazione fino alla barra in basso, che resta visibile e toccabile. Dall'alto:
   - **galassia attuale** in un riquadro evidenziato (fondo del colore dell'app o dell'ente, testo `--on-acc`), con «Stai studiando»;
   - **altre galassie sbloccate** (`percorsiCat()` senza l'attuale): toccandone una si cambia galassia (stessa azione di oggi:
     `setStudio()` con i sistemi scelti per quella galassia, poi mappa della galassia nuova e pannello chiuso). Le «in arrivo» spente con
     «in arrivo»; offline quelle senza contenuti sul telefono spente con «serve la rete»;
   - dopo uno spazio, la **vetrina corta**: al massimo 3 voci e «Vedi tutto nel negozio ›». In fase 1 (prima del campo «in evidenza»)
     le voci sono le galassie in vetrina di oggi (`vetrinaCat()`, con prezzo e «Acquista» / «Chiedi l'iscrizione» come adesso);
     se ce ne sono di più, le prime 3 nell'ordine del catalogo o dell'offerta dell'ente;
   - in basso a destra, appena sopra la barra, l'**icona del negozio** 🛍 («Negozio»). In fase 1 il negozio è la pagina con la vetrina
     intera (le stesse schede `vcard` di oggi); in fase 2 diventa il negozio con le sezioni.
4. **Vetrina dell'app giusta**: nell'app madre quella di Dextera, sull'app o sul dominio di un ente quella dell'ente (lo fa già
   `vetrinaCat()` con `vistaEnte()`). Se il negozio dove si è ha la vetrina nascosta (per l'ente o per una classe dello studente),
   la vetrina corta non c'è; restano galassie e icona del negozio.
5. **Chiusura**: tocco fuori (velo sopra la pagina, non sopra la barra), swipe verso sinistra sul pannello, Esc, ✕, pulsante Indietro
   del browser o di Android (`history.pushState` all'apertura, `popstate` chiude), cambio di scheda. Il fuoco va sul titolo all'apertura,
   resta nel pannello (Tab, `inert` sul resto della pagina tranne la barra) e torna al pulsante che l'ha aperto. Con «riduci
   movimento» nessuna animazione di scorrimento.
6. **Computer da 1200 px in su**: nella scheda Galassia (fuori dalle lezioni) il pannello resta aperto di lato, a sinistra della
   mappa, senza velo e senza `aria-modal` (diventa una `nav` «Galassie»); il pulsante «Nome ▾» porta il fuoco nel pannello. Nelle
   altre schede e nelle lezioni non c'è. Sotto i 1200 px si comporta come sul telefono.
7. **«Cosa studi?» solo per i sistemi**: tolti dal riquadro la scelta della galassia (`details.pmenu`) e la vetrina. Nella prima
   apertura (`studioScreen()`) la galassia proposta è quella di oggi (`galassiaIniziale()`) e accanto al titolo c'è «Nome ▾» per
   cambiarla dal pannello; poi si scelgono i sistemi come ora. Nella schermata «Nessun corso aperto per te» (`vuotoScreen()`) la
   vetrina resta, perché lì non c'è una galassia.
8. **Tour**: passo nuovo sul pulsante «Nome ▾» («Qui cambi galassia e trovi il negozio; tocca di nuovo 🪐 per la scorciatoia»), con le
   battute di DEX nel tour (`TOUR` in `js/dex-dialoghi.js`) e la versione neutra. `VER` del tour da 3 a 4: chi aveva visto la 3 vede
   solo questo passo («Novità»).

### Gestionale (fase 1)
- **Interruttore «Nascondi la vetrina nel pannello»**: per Dextera nell'Universo (riquadro «🪐 Dextera · app madre», amministratori),
  per un ente nella scheda dell'ente → «Cosa si vede» (amministratori, segreteria, referente con il permesso dell'offerta), per una
  classe nel suo modulo in Classi (chi gestisce le classi). La classe nasconde la vetrina ai suoi studenti, in qualunque negozio.

### Server (fase 1): file `20270228090000_dextera_pannello.sql`
- Tabella `dextera_negozio_conf` (chiave `ambito`: `dextera`, `e:<ente>`, `c:<classe>`; colonne `vetrina_nascosta`, e per la fase 2
  `sezioni_nascoste text[]`; `aggiornato_il`, `aggiornato_da`). RLS attiva, regola che nega tutto, nessun permesso diretto.
- `dextera_negozio_conf(p_ente)` (anche senza account): `{vetrina_nascosta}` per il negozio dove si è, più `true` se lo studente è in
  una classe non archiviata con la vetrina nascosta.
- `dextera_admin_negozio_conf_salva(p_ambito, p)` con i controlli di permesso (Dextera: amministratori; ente: `private.ente_puo(ente,
  'offerta')` o segreteria; classe: chi può gestire la classe). Registro, azione `negozio`.
- Funzioni in `interno` con il ponte in `public`, come la blindatura. Senza il file l'app mostra sempre la vetrina (come oggi) e il
  gestionale dice quale file manca. Copia nell'app in `dextera-negozio` (offline vale l'ultima).

### File toccati (fase 1)
`index.html` (pannello, ▾ sulla barra), `js/pannello.js` (nuovo: disegno, apertura, chiusura, fuoco, swipe, indietro),
`js/ui.js` (secondo tocco su 🪐), `js/path.js` (pulsante «Nome ▾», «Cosa studi?» senza galassia e vetrina, vetrina riutilizzabile),
`js/negozio.js` (nuovo: pagina del negozio, in fase 1 la vetrina intera; scheda nascosta `shop` come `set`), `css/style.css`,
`js/tour.js` e `js/dex-dialoghi.js`, `admin/universo.js`, `admin/offerta.js` o `admin/enti.js`, `admin/lms.js` (classi), `sw.js`
(`APP_VERSION`, `APP_FILES`), `privacy.html` non cambia (nessun dato nuovo della persona).

### Prove della fase 1
- `tests/`: prova di unità della logica senza DOM (quali galassie, quali spente, quali 3 voci in vetrina, vetrina nascosta).
- PGlite (note della sessione): tabella, RLS, permessi per Dextera, ente, classe; anonimo legge solo il proprio negozio.
- Chrome con tocchi veri, a 375×812 e 1280×800 e 1440×900: secondo tocco su 🪐 (e niente pannello con musica, notifiche o
  impostazioni aperte), «Nome ▾», cambio di galassia, vetrina corta e «Vedi tutto», chiusura con tocco fuori, swipe, Esc, Indietro;
  fuoco; pannello fisso da 1200 px; offline con «serve la rete»; dominio dell'ente con la sua vetrina; vetrina nascosta per l'ente e
  per la classe; tour nuovo; niente scorrimento di lato. Più le prove di sempre (`make test`, carosello, calendario, aba).

## Fase 2: negozio (v0.271.0)

### Che cosa vede lo studente
- Pagina **Negozio** (scheda nascosta `shop`, tutto schermo, si apre dall'icona 🛍 e da «Vedi tutto nel negozio»), con le sezioni fisse
  nell'ordine **Corsi** (galassie e sistemi aggiuntivi come il Livello 1), **Pacchetti di giochi**, **Materiali**, **Altro**. Una
  sezione vuota non si vede; una sezione nascosta dal gestionale non si vede.
- Ogni prodotto è una scheda: nome, descrizione, prezzo (con il prezzo speciale di oggi e i metodi più convenienti, come la vetrina),
  e i pulsanti dei flussi che ci sono già: «🛒 Acquista · prezzo» per le offerte ad acquisto immediato (`openAcquisto()`, Stripe), «🎓
  Chiedi l'iscrizione» per le altre (richiesta con la scelta del metodo: carta, PayPal, Satispay, bonifico, come oggi), «Accedi o
  registrati» senza account, «✓ Ce l'hai già» se l'accesso c'è. Le galassie in vetrina senza un prodotto restano in Corsi come oggi.
- Nell'app madre i prodotti di Dextera (`products.ente` vuoto, offerte senza ente), nell'app o sul dominio di un ente i prodotti
  dell'ente e le sue offerte.
- **Vetrina = prodotti «in evidenza»** del negozio dove si è (al massimo 3 nel pannello, nell'ordine scelto). Finché un negozio non ha
  prodotti in evidenza, la vetrina corta resta quella della fase 1 (galassie in vetrina): nessun negozio resta vuoto il giorno dopo.

### Gestionale (fase 2)
- «🏷 Prodotti» (Dextera) e scheda dell'ente → Prodotti: campi nuovi **Tipo** (corso, pacchetto di giochi, materiale, altro; di serie
  «corso» se il prodotto sblocca un corso o dei sistemi, «pacchetto» se è legato a un pacchetto, altrimenti «altro»), **In evidenza**
  (casella e ordine), **Descrizione** (fino a 600 caratteri, solo testo), più un'anteprima della scheda.
- Riquadro **«Negozio»** accanto ai prodotti: le quattro sezioni con «nascondi sezione» e l'interruttore della vetrina della fase 1.

### Server (fase 2): file `20270229090000_dextera_negozio.sql`
- `products`: colonne `tipo` (check sui quattro valori, di serie calcolato come sopra per i prodotti che ci sono), `evidenza` (intero:
  null = no, 1–3 = posto in vetrina), `descrizione`. Riscrive `dextera_admin_prodotti`, `dextera_admin_prodotto_salva`,
  `dextera_ente_prodotti`, `dextera_ente_prodotto_salva` con i campi nuovi (leggendone la definizione, come gli altri file).
- `dextera_negozio(p_ente)` (anche senza account): conf del negozio e prodotti con le loro offerte aperte (prezzo del giorno, metodi,
  rate, immediato), presi dalle stesse funzioni di `dextera_vetrina_prezzi`; con l'account anche quali prodotti si hanno già.
- `dextera_negozio_conf.sezioni_nascoste` si salva con la funzione della fase 1.

### Prove della fase 2
- PGlite: colonne e controlli, prodotti di Dextera e dell'ente separati, sezioni nascoste, anonimo, prodotto già posseduto.
- Chrome con tocchi veri a 375 e 1280 px: negozio di Dextera e dell'ente, sezioni vuote e nascoste, acquisto con Stripe finto fino alla
  pagina di pagamento, richiesta d'iscrizione con PayPal o Satispay, vetrina dai prodotti in evidenza, ritorno dopo il pagamento.

## Che cosa non tocco
- Ripasso e padronanza (sessione «capire prima di memorizzare»); regole di ingegneria e documenti tecnici (branch
  `docs/setup-standards-and-tech-docs`): se arrivano su `main` prima della fine, le seguo (docblock, `docs/`, test).
- Lo scambio di prodotti tra Dextera ed enti (fase 3) e il centro di DEX.

## Decisioni dell'autore (19/12/2026)
Proposte 1, 3 e 4 approvate così. Proposta 2 cambiata («Sì, prima apertura com'è»): alla prima apertura resta l'elenco delle galassie di
«Cosa studi?», saltato quando c'è una sola galassia possibile; il pannello serve per cambiare galassia dopo.

Proposte di partenza:
1. **Computer da 1200 px**: pannello fisso solo nella scheda Galassia fuori dalle lezioni (proposta) oppure anche in Palestra, DexAtlante
   e Flotta.
2. **Prima apertura**: la galassia proposta in «Cosa studi?» con «Nome ▾» per cambiarla dal pannello (proposta), invece della scelta in
   elenco di oggi.
3. **Vetrina in fase 1**: le galassie in vetrina di oggi (proposta); le offerte ad acquisto immediato dei pacchetti entrano col negozio.
4. **Chi nasconde la vetrina di una classe**: chi gestisce le classi (amministratori, segreteria, LDM e referente dell'ente) (proposta).
