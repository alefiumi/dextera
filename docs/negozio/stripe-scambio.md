# Scambio di prodotti tra Dextera ed enti con Stripe Connect (fase 3 del negozio)

Controllo tecnico del 19/12/2026, fatto sulla documentazione ufficiale di Stripe. **Niente codice**: questo documento serve all'autore per
decidere il contratto da «promotore» (fase 3 di `docs/pannello-negozio/piano.md`). Fatture e IVA sono domande per il commercialista (in fondo).

Legenda:
- **[Stripe]** = scritto su una pagina di Stripe (link nella riga o in fondo al caso).
- **[Deduzione]** = ragionamento nostro, non scritto da Stripe: va confermato con una prova in modalità di prova (sandbox) o con il supporto di Stripe.

Le pagine sono state lette il 19/12/2026; Stripe le cambia spesso. Alcune erano servite in italiano e in inglese misti: le frasi riportate sono
riassunte, non copiate.

## Com'è oggi (controllato nel codice)

- **Account Standard con OAuth**: ogni ente collega il suo conto Stripe (`supabase/functions/dextera-stripe-connect/`); Dextera salva solo
  `acct_…` in `dextera_enti.stripe_account`.
- **Direct charge**: la sessione di Checkout di una rata dell'ente si crea sul conto dell'ente con l'intestazione `Stripe-Account`
  (`supabase/functions/dextera-stripe-checkout/handler.ts`). Il venditore per il cliente è l'ente.
- **Commissione di Dextera**: `application_fee_amount` = percentuale fissa per ente (`dextera_enti.commissione`, 0–50 %, la sceglie solo il
  super amministratore; calcolata da `dextera_rata_online` in `commissione_cent`).
- **Rimborsi**: li fa l'ente dalla sua dashboard di Stripe; il webhook Connect (`dextera-stripe-webhook`) riceve `charge.refunded` completo e
  annulla la rata. Il codice non chiede mai a Stripe di restituire la commissione (`refund_application_fee`).
- **Contestazioni (dispute)**: il webhook oggi non riceve eventi `charge.dispute.*`.
- **Prodotti di Dextera**: si pagano sul conto Stripe di Dextera, senza Connect.
- **PayPal, Satispay e bonifico** degli enti: soldi direttamente sul conto dell'ente, nessuna divisione automatica; su PayPal Dextera non
  trattiene niente (CLAUDE.md, v0.219.0).

## Una regola di Stripe che pesa su tutto: gli account Standard

- **[Stripe]** La pagina dei tipi di account dice che il tipo «Standard» è una **funzione superata** (deprecated): vale solo per le piattaforme
  che lo usano già; per le nuove Stripe consiglia le «controller properties» o gli Accounts v2. Il tipo di un account non si cambia dopo la
  creazione. ([accounts](https://docs.stripe.com/connect/accounts))
- **[Stripe]** Nella tabella di confronto della stessa pagina, per gli account Standard i tipi di addebito supportati sono «**solo direct**».
  ([accounts](https://docs.stripe.com/connect/accounts))
- **[Stripe]** Stripe consiglia le direct charge per gli account con la dashboard completa (come gli Standard) e le destination charge per
  quelli senza. ([direct charges](https://docs.stripe.com/connect/direct-charges), [destination charges](https://docs.stripe.com/connect/destination-charges))
- **[Stripe]** Si possono fare trasferimenti solo verso account con la capability `transfers`.
  ([capabilities](https://docs.stripe.com/connect/account-capabilities?accounts-namespace=v1))
- **Non trovato**: nessuna pagina dice esplicitamente se un account Standard ha la capability `transfers` o se un `transfer` verso uno
  Standard viene rifiutato. La stessa tabella degli account dice però che per gli Standard la responsabilità delle contestazioni è
  «della piattaforma per le destination charge», come se fossero possibili.
- **[Deduzione]** Le strade che usano trasferimenti (destination charge, separate charges and transfers, transfer semplice) verso gli
  account Standard di oggi sono **incerte**: la documentazione dice «solo direct». Prima di costruirci sopra bisogna provarle in sandbox
  con un account Standard di prova, oppure chiedere al supporto di Stripe. Se non vanno, servono account con le controller properties
  (o Express), cioè far ricollegare gli enti: un lavoro grosso.

## Caso 1. Prodotto di un ente venduto nel negozio di Dextera

Il venditore è l'ente; Dextera prende una percentuale da promotore, diversa da quella di piattaforma.

**Strade possibili**
1. **Direct charge con application fee (come oggi)** — consigliata.
   - **[Stripe]** Il pagamento sta sul conto dell'ente, non su quello della piattaforma; i soldi si regolano nel paese dell'ente; in Checkout
     si vede il marchio dell'ente. ([charges](https://docs.stripe.com/connect/charges))
   - **[Stripe]** L'application fee è un importo positivo minore del pagamento; non ci sono commissioni di Stripe in più sulla fee.
     ([direct charges](https://docs.stripe.com/connect/direct-charges))
   - **[Deduzione]** A Stripe non interessa *perché* Dextera prende la fee: piattaforma o promotore è solo un numero diverso in
     `application_fee_amount`. Il flusso di oggi basta.
2. Destination charge sul conto di Dextera verso l'ente: sconsigliata (l'ente non sarebbe più il venditore senza `on_behalf_of`, e con gli
   Standard è dubbia, vedi sopra).

**Che cosa cambierebbe nel codice (solo descritto)**
- Una seconda percentuale per ente, per esempio `dextera_enti.commissione_promotore` (la decide il contratto), accanto a `commissione`.
- Sapere **dove** è stato venduto il prodotto: l'offerta o l'iscrizione dovrebbe ricordare il negozio d'origine (negozio di Dextera o
  dell'ente). `dextera_rata_online` sceglierebbe la percentuale in base a quello. Da decidere: vale per tutte le rate dell'iscrizione nata
  nel negozio di Dextera (consigliato) o solo per la prima.
- Il negozio di Dextera (`dextera_negozio` con ente nullo) dovrebbe mostrare anche i prodotti degli enti che aderiscono, con il nome
  dell'ente come venditore ben visibile.
- **PayPal, Satispay e bonifico**: non dividono il pagamento. Se il prodotto dell'ente si vende nel negozio di Dextera anche con questi
  metodi, la quota del promotore non arriva da sola: serve un resoconto mensile e una fattura o richiesta di pagamento di Dextera all'ente
  (vedi la strada D del caso 2). Più semplice: nel negozio di Dextera solo carta con Stripe.

## Caso 2. Prodotto di Dextera venduto nel negozio di un ente

Il venditore è Dextera; l'ente riceve una percentuale da promotore.

**Strada A. Separate charges and transfers**
- **[Stripe]** Il pagamento si fa sul conto della piattaforma, che paga commissioni di Stripe, rimborsi e contestazioni; poi la piattaforma
  manda uno o più `transfer` ai conti collegati. Con `source_transaction` il trasferimento parte quando i soldi del pagamento sono
  disponibili; senza, fallisce se il saldo della piattaforma non basta. `transfer_group` serve solo a collegare gli oggetti.
  ([separate charges and transfers](https://docs.stripe.com/connect/separate-charges-and-transfers?platform=web&integration=custom&ui=elements&api-integration=paymentintents))
- **[Stripe]** L'Italia è fra i paesi ammessi; Stripe la consiglia solo quando la piattaforma risponde dei saldi negativi dei conti collegati,
  e la descrive come più complessa, «solo se serve». (stessa pagina e [charges](https://docs.stripe.com/connect/charges))
- **[Stripe]** Stripe non ritenta un trasferimento fallito.
- **Conferma**: funziona per piattaforma ed enti in Italia, **ma** verso account Standard non è confermata (vedi «Una regola di Stripe…»).

**Strada B. Destination charge con `on_behalf_of`**
- **[Stripe]** Senza `on_behalf_of` il venditore («business of record») è la piattaforma; con `on_behalf_of` il pagamento si regola nel paese
  del conto collegato e il cliente vede sull'estratto conto il nome del conto collegato.
  ([destination charges](https://docs.stripe.com/connect/destination-charges))
- **[Deduzione]** `on_behalf_of` farebbe dell'ente il venditore agli occhi del cliente: è il contrario di quello che serve (il venditore è
  Dextera). **Smentita** come strada per il caso 2.
- Una destination charge **senza** `on_behalf_of` (Dextera venditrice, trasferimento automatico della quota all'ente) avrebbe il senso
  giusto: **[Stripe]** la piattaforma paga la commissione di Stripe, rimborsi e contestazioni. Con gli Standard resta il dubbio «solo direct».

**Strada C. Transfer verso un account Standard (pagamento normale di Dextera più un trasferimento a parte)**
- È la strada A senza Checkout speciale: Dextera incassa come oggi, poi un `transfer` all'ente (subito o a fine mese).
- **[Stripe]** Un trasferimento vuole che il saldo di Stripe copra l'importo e che il conto di destinazione abbia la capability
  `transfers`. ([create transfer](https://docs.stripe.com/api/transfers/create),
  [capabilities](https://docs.stripe.com/connect/account-capabilities?accounts-namespace=v1))
- **Non confermata** per gli Standard: nessuna pagina lo vieta, la tabella degli account dice «solo direct». Da provare in sandbox.

**Strada D. Quota pagata fuori da Stripe (resoconto mensile e bonifico)** — consigliata per partire.
- Dextera incassa come oggi sul suo conto (o con PayPal, Satispay, bonifico); a fine mese un resoconto per ente con le vendite fatte nel suo
  negozio e la quota; l'ente emette il suo documento e Dextera paga con un bonifico.
- **[Deduzione]** Non dipende da Stripe Connect: funziona con gli account Standard di oggi, con tutti i metodi di pagamento e anche con enti
  che non hanno collegato Stripe. I rimborsi si gestiscono sottraendo dal mese dopo.
- Costo: lavoro amministrativo mensile e bonifici fatti a mano.

**Consigliata**: **D** subito (sicura e indipendente dai metodi); **C** (o A) più avanti solo se una prova in sandbox con un account Standard
mostra che i trasferimenti passano. B solo senza `on_behalf_of` e con la stessa prova.

**Che cosa cambierebbe nel codice (solo descritto)**
- Comune: il negozio dell'ente (`dextera_negozio` con `p_ente`) mostrerebbe anche i prodotti di Dextera scelti dal contratto; il pagamento
  resta quello di Dextera (`dextera-stripe-checkout` senza `Stripe-Account`); l'iscrizione ricorda l'ente promotore e la percentuale del
  giorno (come `promo` ricorda il prezzo).
- Strada D: tabella delle quote maturate (pagamento, ente, importo, stato: maturata, in resoconto, pagata, stornata per rimborso), un
  resoconto mensile nel gestionale con il CSV, «segna come pagato». Niente chiamate nuove a Stripe.
- Strade A/C: in più, dopo il pagamento (webhook `checkout.session.completed`) una chiamata `POST /v1/transfers` con `destination` = conto
  dell'ente, `source_transaction` = il pagamento e `transfer_group` = la rata; salvare l'id del trasferimento; gestire il fallimento
  (Stripe non ritenta) e, per i rimborsi, `POST /v1/transfers/{id}/reversals`.
- Strada B: nella sessione di Checkout `payment_intent_data.transfer_data.destination` e `application_fee_amount` (o `transfer_data.amount`),
  senza `on_behalf_of`; ai rimborsi `reverse_transfer=true`.

## Caso 3. Rimborsi e contestazioni

| Strada | Chi rimborsa | Chi paga la contestazione | Come si recupera la quota del promotore |
|---|---|---|---|
| Direct charge (caso 1, oggi) | L'ente | L'ente | La fee di Dextera resta a Dextera se non la si restituisce |
| Separate charges and transfers (A, C) | Dextera | Dextera | Storno del trasferimento (`transfer reversal`), a mano |
| Destination charge (B) | Dextera | Dextera | `reverse_transfer=true` o storno a mano |
| Fuori da Stripe (D) | Dextera | Dextera | Si toglie dal resoconto del mese dopo |

Dettagli:
- **Direct charge** — **[Stripe]** il rimborso si toglie dal saldo dell'ente; l'application fee **non** si restituisce da sola: va chiesto con
  `refund_application_fee=true` (proporzionale nei rimborsi parziali) o a parte. Le contestazioni si tolgono dal saldo dell'ente; la
  commissione della contestazione la paga l'ente o la piattaforma secondo la configurazione del conto. Qualunque sia l'esito di una
  contestazione, Stripe non restituisce da solo l'application fee all'ente. ([charges](https://docs.stripe.com/connect/charges),
  [direct charges](https://docs.stripe.com/connect/direct-charges), [disputes](https://docs.stripe.com/connect/disputes))
  - **[Deduzione]** Oggi i rimborsi li fa l'ente dalla sua dashboard: Dextera tiene la sua commissione anche sui rimborsi, finché non la
    restituisce a mano. Il contratto dovrebbe dire se la quota del promotore si restituisce in caso di rimborso.
- **Destination charge** — **[Stripe]** di default il conto collegato tiene i soldi trasferiti; con `reverse_transfer=true` tornano (in
  proporzione nei rimborsi parziali); se si restituisce la fee bisogna anche stornare il trasferimento. Contestazioni e loro commissioni
  si tolgono dalla piattaforma, con o senza `on_behalf_of`; la piattaforma può stornare il trasferimento (se accetta la contestazione
  subito, se la contesta dopo l'esito). ([destination charges](https://docs.stripe.com/connect/destination-charges),
  [disputes](https://docs.stripe.com/connect/disputes))
- **Separate charges and transfers** — **[Stripe]** rimborso e contestazione si tolgono dal saldo della piattaforma, che può stornare i
  trasferimenti per recuperare. Uno storno può fallire se il conto collegato non ha abbastanza saldo disponibile (quando dei saldi negativi
  risponde Stripe): va ritentato. ([charges](https://docs.stripe.com/connect/charges),
  [separate charges and transfers](https://docs.stripe.com/connect/separate-charges-and-transfers?platform=web&integration=custom&ui=elements&api-integration=paymentintents),
  [risk management](https://docs.stripe.com/connect/risk-management))
- **Saldi negativi** — **[Stripe]** la piattaforma risponde sempre dei suoi; per i conti collegati lo dice `controller.losses.payments`
  (`stripe` o `application`) di ogni conto. Per gli Standard la pagina non dice il valore di serie: va letto conto per conto.
  ([risk management](https://docs.stripe.com/connect/risk-management))
- **Che cosa cambierebbe nel codice**: ricevere anche `charge.dispute.created` e `charge.dispute.closed` nel webhook (oggi non ci sono), per
  segnare la rata «contestata» e, nelle strade A/B/C, stornare o sospendere la quota dell'ente; nella strada D la quota passa a «stornata».

## Caso 4. Paese (Italia, euro)

- **[Stripe]** I trasferimenti fra piattaforma e conti collegati sono ammessi nello stesso paese o regione; fra paesi diversi sono ammessi
  tra Stati Uniti, Canada, Regno Unito, SEE e Svizzera; altrimenti la chiamata dà errore.
  ([capabilities](https://docs.stripe.com/connect/account-capabilities?accounts-namespace=v1),
  [cross-border payouts](https://docs.stripe.com/connect/cross-border-payouts))
- **[Stripe]** Per le destination charge, se piattaforma e conto collegato non sono nella stessa regione serve `on_behalf_of` (con eccezioni).
  ([destination charges](https://docs.stripe.com/connect/destination-charges))
- **[Deduzione]** Dextera ed enti in Italia, in euro: nessun limite di paese. Il limite vero è il tipo di account (Standard), non il paese.
  Un ente in un altro paese del SEE andrebbe comunque.

## Caso 5. Costi

Da [stripe.com/it/connect/pricing](https://stripe.com/it/connect/pricing), letta il 19/12/2026 (ricontrollare prima di decidere):
- **[Stripe]** Con «Stripe gestisce le tariffe dei tuoi utenti» (è il caso degli account Standard con direct charge): nessuna commissione per
  conto attivo né per i bonifici in uscita; le commissioni di Stripe sui pagamenti le paga il conto collegato.
- **[Stripe]** Con «Gestisci le tariffe in autonomia» (piattaforma che paga lei Stripe, tipico di destination e separate charges): 2 € per
  conto attivo al mese (attivo = ha ricevuto un bonifico in quel mese), 0,25 % + 0,10 € per bonifico in uscita, 1 % per i bonifici
  istantanei, da 0,25 % per i bonifici verso altri paesi. La pagina elenca anche una voce dell'1,4 % sugli «addebiti sull'account»: non è
  chiaro a che cosa si applichi, da ricontrollare.
- **[Stripe]** Nessuna commissione di Stripe sull'application fee in sé. ([direct charges](https://docs.stripe.com/connect/direct-charges))
- **Non trovato**: una commissione per il singolo `transfer` fra piattaforma e conto collegato nello stesso paese.
- **[Deduzione]** Caso 1 (direct charge): nessun costo in più rispetto a oggi. Caso 2 strada D: nessun costo di Connect, solo i bonifici
  bancari. Strade A/B/C: Dextera paga le commissioni di Stripe su tutto il pagamento (anche sulla parte che va all'ente) e forse le voci
  di Connect sopra, se il modello di prezzo cambia.

## In breve

- **Caso 1** (ente venduto da Dextera): **sì**, basta il flusso di oggi con una percentuale diversa; serve solo sapere in quale negozio è
  avvenuta la vendita.
- **Caso 2** (Dextera venduto dall'ente): `on_behalf_of` è la strada sbagliata (farebbe dell'ente il venditore); trasferimenti e destination
  charge verso account Standard **non sono confermati** (la documentazione dice «solo direct» per gli Standard): da provare in sandbox.
  Consigliato partire con **resoconto mensile e bonifico**, che va con ogni metodo di pagamento.
- **Rimborsi e contestazioni**: chi è il venditore ne risponde (ente nel caso 1, Dextera nel caso 2); la quota del promotore si recupera con
  lo storno del trasferimento o togliendola dal resoconto; il contratto deve dire che cosa succede alla quota in caso di rimborso.
- **Paese**: Italia ed euro, nessun limite.

## Da fare prima della fase 3 (TODO / DA VERIFICARE)

- Prova in sandbox: un account Standard di prova collegato con OAuth; controllare se ha la capability `transfers` e se `POST /v1/transfers`
  e una destination charge verso di lui passano. In alternativa, chiederlo al supporto di Stripe.
- Leggere `controller.losses.payments` e `controller.fees.payer` degli account collegati veri (dicono chi paga saldi negativi e commissioni
  delle contestazioni).
- Ricontrollare la pagina dei prezzi di Connect (la voce dell'1,4 %).

## Domande per il commercialista (nessuna risposta qui)

1. Nel caso 1 (prodotto dell'ente venduto nel negozio di Dextera), la quota trattenuta da Dextera con l'application fee è una provvigione da
   fatturare all'ente? Con quale IVA, e serve una fattura per ogni vendita o una riepilogativa mensile?
2. Nel caso 2 (prodotto di Dextera venduto nel negozio dell'ente), la quota dell'ente è una provvigione che l'ente fattura a Dextera? Con quale
   regime IVA, anche se l'ente è una scuola, un'associazione o un ente non commerciale?
3. Chi emette la ricevuta o fattura al cliente finale in ciascun caso, e con quale numerazione (oggi la ricevuta dell'ente ha la sua
   numerazione, quella di Dextera un'altra)?
4. I corsi e i contenuti digitali venduti sono servizi elettronici, formazione o altro? Cambia l'IVA (anche per enti di formazione
   accreditati o esenti)?
5. Se un cliente è rimborsato, come si storna la quota del promotore già fatturata (nota di credito)?
6. Con la strada D (resoconto mensile e bonifico), quali documenti servono ogni mese a Dextera e all'ente?
7. Le commissioni di Stripe pagate da Dextera sulla parte che poi passa all'ente (strade A/B/C) sono deducibili per Dextera? Cambia qualcosa
   per la base imponibile della provvigione?
8. Servono obblighi particolari se un ente promotore è fuori dall'Italia (nel SEE)?

## Pagine di Stripe usate

- https://docs.stripe.com/connect/charges
- https://docs.stripe.com/connect/direct-charges
- https://docs.stripe.com/connect/destination-charges
- https://docs.stripe.com/connect/separate-charges-and-transfers?platform=web&integration=custom&ui=elements&api-integration=paymentintents
- https://docs.stripe.com/connect/accounts
- https://docs.stripe.com/connect/account-capabilities?accounts-namespace=v1
- https://docs.stripe.com/connect/cross-border-payouts
- https://docs.stripe.com/connect/disputes
- https://docs.stripe.com/connect/risk-management
- https://docs.stripe.com/api/transfers/create
- https://stripe.com/it/connect/pricing
