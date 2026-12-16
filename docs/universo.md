# Universo: catalogo dei percorsi e commercializzazione

Scritto il 15/12/2026 (v0.175.0). La parte 1 è fatta; la parte 2 è una **proposta da decidere con l'autore**: niente codice finché non la sceglie.

## 1. Perché i percorsi non si potevano nascondere, creare né eliminare (risolto nella v0.175.0)

L'elenco delle galassie (Universo = catalogo dei percorsi) stava solo nel file `content/index.json` → `percorsi`. La sezione Struttura del
gestionale lo leggeva ma non aveva un modo per cambiarlo: poteva modificare solo i nodi *dentro* i percorsi che hanno un file. Per questo
Fisioterapia e Medicina (voci senza file, «in arrivo») non comparivano nemmeno, e non c'era un pulsante per creare, nascondere o togliere.

Ora il catalogo è nella stessa bozza della struttura (righe `ambito: 'catalogo'`) e si pubblica con lei. Nel gestionale: Struttura → 🌌 Universo.

| Azione | Che cosa fa nell'app (dopo «Pubblica») |
|---|---|
| 🙈 Nascondi | Il percorso non si offre più in «Cosa studi?». Chi l'aveva già scelto lo tiene (i suoi progressi non si rompono). |
| 👁 Mostra | Torna come nei file. |
| + Nuovo percorso | Nasce vuoto («in arrivo»). Si riempie da «Contenuti →» scegliendo materie, unità e argomenti della mappa. Il server aggiunge i 4 badge del percorso. |
| Modifica | Nome, descrizione (si legge in «Cosa studi?»), etichetta «bozza», posizione nel catalogo. |
| Elimina… | Il percorso sparisce dal catalogo; chi lo studiava torna al percorso completo. I progressi restano sul server. Un percorso nuovo si cancella del tutto dalla bozza. |

Il percorso completo non si nasconde né si elimina: è quello di partenza di tutti.

Sotto ogni percorso, «Che cosa contiene» è l'albero della slide della presentazione: Percorso (galassia) › Materia (sistema) › Unità (pianeta) ›
Argomento (satellite) › Attività (passo). Ogni livello si apre; nelle attività si vedono strutture o domande, tipi di domanda, giochi, casi
clinici, e i testi e video di Studia collegati a quel nodo.

## 2. Proposta: commercializzazione per ente (da decidere)

### Che cosa c'è già
- **Prodotti e accessi** (`products`, `entitlements`): un prodotto sblocca contenuti di Studia o pacchetti a pagamento; l'accesso ha date.
- **Offerte e iscrizioni** (`dextera_offerte`, `dextera_iscrizioni`, rate, ricevute, Stripe): un'offerta ha percorso, classe e prodotto facoltativi.
- **Classi** (`dextera_classi`): percorso, docenti, codice d'ingresso; il docente vede solo le sue classi.
- **Intestazione** di ricevute e attestati: una sola (`dextera_segreteria_conf`).

Manca il concetto di **ente cliente** (chi compra: Accademia delle Terapie Manuali, ABA2020) e di **percorso visibile solo ai suoi iscritti**.

### Modello proposto
1. **Enti** (tabella nuova `dextera_enti`): nome, logo e colori, referenti, contratto (dal/al), posti acquistati, intestazione propria per
   ricevute e attestati.
2. **Percorsi venduti a un ente** (`dextera_ente_percorsi`): ente, percorso, dal/al. Es.: ATM → `mcb`; ABA2020 → `luiss`.
3. **Terzo stato di visibilità nel catalogo**: oltre a «visibile» e «nascosto», **«riservato»**: il percorso compare in «Cosa studi?» solo a chi
   ha un accesso valido: classe di quel percorso, iscrizione attiva a un'offerta di quel percorso, oppure accesso al prodotto del percorso.
4. **Classi, offerte e prodotti con l'ente** (una colonna `ente`): l'ente vende con i suoi prezzi e le sue rate; le ricevute escono con la sua
   intestazione.
5. **Referente dell'ente** (ruolo nuovo, come il docente di oggi): nel gestionale vede solo i suoi studenti, classi, iscrizioni e i posti
   usati e rimasti.
6. **Marchio dell'ente** nell'app per i suoi studenti (nome, logo e colori: la slide lo promette).

### Limite da sapere
Struttura e quesiti dei corsi a quiz stanno in file pubblici (`content/`): «riservato» li nasconde dal catalogo ma non li rende segreti.
Per proteggere davvero un contenuto venduto servono le strade già usate per Studia e pacchetti a pagamento (dati dal server solo a chi ha
l'accesso). Proposta: rilascio 1 con visibilità ed enti; i quesiti protetti in un rilascio dopo, solo per i percorsi dove conta.

### Scelte dell'autore (15/12/2026)
1. **Riservato**: tutte e due le strade. Lo vede chi ha una classe, un'iscrizione o un prodotto di quel percorso, **e** chi entra con il
   codice dell'ente (vede i percorsi comprati dall'ente).
2. **Referente**: l'ente ha un referente nel gestionale e può avere una o più persone con accesso (solo ai dati del suo ente).
3. **Marchio** (nome, logo, colori nell'app): nel rilascio 2.
4. **Vendita**: tutte e due. Licenze a posti (l'ente compra N posti per un periodo) e iscrizioni singole pagate dagli studenti.
5. **Da decidere più avanti**: un sottodominio per ente con la sua grafica, oppure tutti su Dextera. Vincolo dell'autore: un'azienda con un
   solo corso deve poter dare un indirizzo da cui lo studente entra direttamente nel suo corso, senza scegliere.

### Sottodominio o Dextera: che cosa permette di non decidere ora
Proposta: un **link d'ingresso dell'ente** (`…/dextera/?ente=atm`, poi anche un codice QR). Chi entra da lì vede solo i percorsi dell'ente; se
l'ente ne ha uno solo, l'app lo apre direttamente, senza «Cosa studi?». Il link vale anche più avanti: un sottodominio dell'ente (per esempio
`atm.dextera.it`) potrà rimandare a quel link. Da sapere per il sottodominio vero: GitHub Pages dà un solo dominio per repository; un indirizzo
diverso è un'«origine» diversa (dati sul telefono, accesso con Google e indirizzi autorizzati di Supabase separati), quindi va deciso con calma.

### Piano del rilascio 1 (proposta; fatto nella v0.176.0, vedi sotto)
- **SQL**: `dextera_enti` (nome, codice d'ingresso, link, contratto dal/al, posti, intestazione per ricevute e attestati, archiviato),
  `dextera_ente_percorsi` (ente, percorso, dal/al), `dextera_ente_staff` (persona, ente, ruolo `referente` o `collaboratore`),
  `dextera_ente_membri` (persona, ente, da codice o da iscrizione, entrata il; conta i posti). Colonna `ente` facoltativa in classi, offerte e
  prodotti. Funzioni in `interno` con ponti in `public`; il referente passa da `private.solo_ente(ente)`; registro con `private.registra`.
- **Catalogo**: terzo stato «riservato» (`dati.riservato: true`). Il server dice all'app quali percorsi riservati può vedere la persona
  (`dextera_miei_percorsi()`: classe, iscrizione, prodotto, ente); senza account o senza accesso il percorso non si offre.
- **App**: link d'ingresso `?ente=<id>` (apre l'unico percorso dell'ente, o mostra solo i suoi), codice dell'ente in Impostazioni (come il
  codice classe), con il controllo dei posti sul server.
- **Gestionale**: sezione «🏢 Enti» per l'amministratore (ente, percorsi, posti usati e rimasti, persone con accesso, link e codice);
  referenti e collaboratori vedono solo il loro ente: studenti, classi, iscrizioni, posti.
- **Rilascio 2**: nome, logo e colori dell'ente nell'app; quesiti dei percorsi riservati serviti dal server solo a chi ha l'accesso.

## 3. Rilascio 1 degli enti (v0.176.0, file SQL `20270104090000_dextera_enti.sql`)
Nomi: l'**Universo** è il catalogo di tutte le galassie; ogni **galassia** è un percorso. Un ente non aggiunge un livello: chi entra dal suo codice
vede l'Universo con in più le galassie riservate dell'ente (l'«universo dell'ente»).
- **Ente**: id (2–30 caratteri), nome, codice di 8 caratteri (lettere e cifre senza 0/O/1/I), galassie comprate, posti (vuoto = senza limite),
  contratto dal/al, nota interna, archiviato. Fuori dalle date o archiviato: il codice non vale e le galassie riservate non si vedono più.
- **Ingresso**: dalle Impostazioni → 🏢 Enti con il codice, oppure dal link `…/dextera/?ente=<codice>` (anche QR, nella scheda dell'ente). Senza
  account il codice resta in attesa e si entra da soli dopo l'accesso. Ogni persona occupa un posto; i posti li conta il server
  (`dextera_ente_entra`, «posti finiti»). Se l'ente ha una sola galassia, l'app la apre subito; con più galassie le trovi in «Cosa studi?».
- **Galassia riservata**: in Struttura → 🌌 Universo → Modifica → «Riservata 🔒». Si offre solo a chi la vede (`dextera_miei_percorsi`: membri di un
  ente valido che l'ha comprata, staff dell'ente, studenti di una classe di quel percorso, iscrizione attiva a un'offerta di quel percorso;
  amministratori, revisori e segreteria vedono tutto). Chi esce dall'ente torna al percorso completo; offline si tiene l'ultima scelta.
  **Riservata non vuol dire segreta**: struttura e quesiti restano file pubblici (rilascio 2: quesiti serviti dal server).
- **Gestionale**: «🏢 Enti» (amministratori e segreteria): nuovo ente, scheda con codice, link, QR, posti, persone dell'ente (referente /
  collaboratore), membri (aggiunti anche a mano, oltre i posti), classi e offerte collegate, iscrizioni, CSV. Referenti e collaboratori entrano
  nel gestionale con la sola voce «Il mio ente» (senza verifica in due passaggi, come i docenti delle classi): vedono membri (nome utente, nome
  e cognome dell'anagrafica, XP, ultima attività; mai l'email: la vedono solo amministratori e segreteria, v0.176.1), classi e iscrizioni; il referente toglie un membro e cambia il codice.
- **Informativa**: riga «Enti» in `privacy.html`; il referente vede nome e cognome dei membri.
- **Non ancora** (fatto nel rilascio 2, sezione 4): prodotti legati all'ente, intestazione delle ricevute per ente, marchio dell'ente nell'app, dominio.

## 4. Rilascio 2 degli enti (v0.177.0, file SQL `20270106090000_dextera_enti_marchio.sql` e `20270107090000_dextera_quesiti_privati.sql`)
Scelte dell'autore (15/12/2026): marchio **completo**; ricevute: **incassa l'ente**; quesiti privati: **sia caricando un file sia scrivendoli nel
gestionale**; dominio: **al contrario**, un indirizzo sul sito dell'ente (`dextera.atm.it` o `lms.atm.it`) invece di un sottodominio di Dextera.
- **Marchio** (scheda dell'ente → «🎨 Marchio e dominio», amministratori e segreteria): nome dell'app, logo (ridotto a 256 px, PNG/JPEG/WebP in base64,
  al massimo ~150 kB), logo negativo per il tema scuro e la schermata d'avvio (v0.178.0, `20270108090000_dextera_enti_logo_scuro.sql`; senza, il
  logo normale su un riquadro bianco), «Dimensione nel riquadro» di ogni logo (40–100%, v0.180.0, `20270111090000_dextera_enti_logo_scala.sql`: si salva come
  percentuale `logo_scala`/`logo_scuro_scala` e l'app ridisegna il logo più piccolo dentro la stessa tela, con copia in `dextera-marchio-rid`;
  nella v0.179.0 il gestionale rimpiccioliva l'immagine e il cursore tornava a 100%, sembrava non salvato), colore e colore nel tema scuro (v0.179.0, `20270109090000_dextera_enti_colore_scuro.sql`;
  «Automatico» = il colore schiarito). Il colore va solo su pulsanti, barre e riquadri: i testi che in Dextera sono colorati restano del colore del
  testo (`--acc-t` in `css/style.css`, v0.179.1); sopra il colore il testo è bianco o nero, quello con il contrasto più alto. Lo vedono i membri dell'ente, chi apre il suo link d'ingresso e chi apre il suo dominio: schermata d'avvio (logo e
  nome, «Ente · con Dextera»), titolo della pagina, logo nell'intestazione, colore principale (`--acc`, schiarito nel tema scuro). `js/marchio.js`
  (script classico dopo il foglio di stile) lo applica prima di disegnare dalla copia `dextera-marchio`; `js/enti.js` sceglie quale: dominio → ente
  della galassia che si studia (galassia non ancora scelta: il primo ente con il marchio) → link in attesa; nelle altre galassie, anche nel percorso completo, l'app resta Dextera (v0.177.1). L'icona dell'app installata e il suo
  nome (manifest) restano quelli di Dextera.
- **Dominio dell'ente**: l'app aperta da un indirizzo che non è github.io né locale chiede `dextera_ente_dominio(host)` (anche senza account; mai il
  codice) e mostra il marchio. Per entrare nell'ente serve ancora il codice. Da fare fuori dall'app per ogni ente: un inoltro dal dominio
  dell'ente alla copia su GitHub Pages (GitHub Pages serve un solo dominio per sito: Worker di Cloudflare o sito Netlify che fa da proxy), il dominio
  negli indirizzi di ritorno di Supabase e nel client OAuth di Google. Progressi: stesso account, ma il telefono tiene una copia separata per indirizzo.
- **Intestazione e incassi** (scheda → «🧾 Intestazione e incassi»): intestazione, indirizzo, codice fiscale o P. IVA, email, telefono, firmatario
  degli attestati, sigla, «incassa l'ente». Gli attestati delle offerte dell'ente hanno la sua intestazione e il suo firmatario. Se l'ente incassa:
  ricevute delle sue offerte con la sua intestazione e numerazione **SIGLA-anno-numero** (contatore per ente e anno, la sigla non si cambia dopo la
  prima ricevuta), pagamento online e acquisto diretto spenti per quelle offerte (i soldi andrebbero sullo Stripe del titolare; l'app dice di pagare
  all'ente), i pagamenti li registra il **referente** (o amministratori e segreteria) in «💶 Pagamenti» della scheda; il collaboratore li vede.
  Le offerte (prodotti) si legano all'ente come nel rilascio 1 («Collega all'ente»). Annullare un pagamento resta alla segreteria (Iscrizioni).
- **Quesiti privati**: un **pacchetto** (docs/pacchetti.md) legato a una galassia (`dextera_pacchetti_galassia`) arriva solo a chi vede la galassia
  (`private.vede_percorso`, stesse regole di `dextera_miei_percorsi`); gli altri non lo vedono neppure chiuso; i file stanno nell'archivio privato.
  Con anche un prodotto servono tutti e due gli accessi. Nel gestionale (📦 Pacchetti): «✏️ Scrivi un quiz» (editor: id, titolo, galassia,
  domande con la prima opzione giusta, spiegazione, fonte, stato → stesso controllo e anteprima dei pacchetti caricati, poi bozza e «Pubblica»),
  «✏️ Modifica» sui quiz scritti così (versione minor nuova, id delle domande uguali) e la scelta «Galassia riservata» su ogni pacchetto.
  Non vanno mai nei file di `content/` né nella Struttura, che sono pubblici. Scrivere i quesiti resta agli amministratori (non al referente).
- **Ordine**: pubblicare l'app 0.177.0, poi applicare `20270106090000_dextera_enti_marchio.sql` e `20270107090000_dextera_quesiti_privati.sql`.
  Il primo copia con il ramo dell'ente `private.rata_registra`, `dextera_rata_online`, `dextera_acquista`, `dextera_admin_attestato_emetti`,
  `dextera_mie_iscrizioni` e le funzioni degli enti; il secondo `private.pk_sbloccato` e `dextera_pacchetti`: se si riapplica uno dei file
  originali, rieseguirli.
- **Informativa**: riga «Enti» di `privacy.html`: con «incassa» il referente vede le rate dei corsi dell'ente.

## 5. Chi è in un ente vede solo le galassie dell'ente (v0.181.0, file SQL `20270112090000_dextera_enti_solo.sql`)
Prima un membro di ABA vedeva in «Cosa studi?» anche il percorso completo e le galassie libere (MCB): `percorsiCat()` nascondeva solo le galassie
riservate non sue. Scelte dell'autore (15/12/2026):
- un membro di un ente vede **solo le galassie dell'ente**, niente percorso completo;
- ogni ente avrà la sua app (dominio proprio): **sul dominio dell'ente** solo le galassie di quell'ente, per tutti, anche ospiti e chi non è nell'ente
  (le riservate solo a chi le vede); **sull'indirizzo generale** l'unione delle galassie di tutti i suoi enti;
- classi e iscrizioni a offerte di altre galassie **non aggiungono** galassie a chi è in un ente;
- **referenti e collaboratori** come i membri; **amministratori e staff di Dextera** vedono sempre tutto, anche se sono in un ente.

Come funziona: `dextera_miei_percorsi()` restituisce `solo` (galassie degli enti validi di cui si è membri e di quelli di cui si è staff, null per lo
staff di Dextera e per chi non è in un ente); l'app la ricorda in `dextera-enti` e la usa anche offline (`galassieEnte()` in `js/enti.js`). Se la
galassia scelta non è dell'ente, l'app apre la prima galassia dell'ente; la scelta salvata resta, così chi esce dall'ente ritrova la sua. Un ente
scaduto non filtra più (le sue galassie riservate si chiudono come prima). Ordine: pubblicare l'app 0.181.0, poi applicare il file SQL; finché non è
applicato la lista viene dagli enti di cui si è membri (referenti e collaboratori non ancora filtrati).


## 6. Enti, rilascio 3: accesso libero, vetrina, galassie a pagamento, gamification per ente (piano, 16/12/2026)
Richiesta dell'autore (16/12/2026, video e screenshot di un iscritto ABA nel corso LUISS). Cosa non va oggi:
- su `edu.aba2020.it` chi entra senza account vede il **percorso completo**: ABA ha solo LUISS, riservata; non c'è nessuna galassia da offrire e
  l'app ripiega su quella già aperta (`percorsiCat()`, v0.181.0);
- non c'è una **vetrina** dei corsi a pagamento: le riservate o si vedono aperte o non si vedono;
- l'app madre di Dextera e gli enti mostrano lo stesso catalogo: non si sceglie cosa mostrare in Dextera;
- profilo, badge, titoli, notifiche e maestria sono **mescolati**: un iscritto ABA in LUISS vede i badge di anatomia (Esploratore 3D, Occhio
  clinico, Giramondo…) e la «Maestria 0 su 121 strutture» di Corpo/Cervello/Cuore/Polmoni sotto «Account e impostazioni».

Scelte dell'autore (16/12/2026): ordine **A, poi C, poi B**; vetrina **sul dominio dell'ente e in Dextera, a scelta**; nel profilo dell'ente
**badge generali più quelli delle sue galassie**; accesso senza account **deciso dall'ente** (sotto). Tutto si gestisce dal gestionale.

### Rilascio A: cosa si vede (accesso libero, vetrina, catalogo di Dextera) — fatto nella v0.192.0, SQL `20270118090000_dextera_enti_vetrina.sql`
- **Galassie gratuite dell'ente**: nella scheda dell'ente si scelgono una o più galassie del catalogo da offrire gratis (anche non dell'ente, per
  esempio una demo). Spunta «Mostra le galassie gratuite anche senza account» (accesa di serie); spenta = chi non è registrato non vede nulla e
  l'app chiede di registrarsi o di entrare.
- **Vetrina dell'ente**: interruttore per ente; le galassie riservate dell'ente compaiono con il lucchetto e una scheda (descrizione, prezzo,
  «Acquista» o «Chiedi l'iscrizione alla segreteria», a seconda di come incassa l'ente). Spunta «Vetrina anche senza account». Per ogni galassia
  dell'ente: in vetrina o nascosta.
- **Catalogo di Dextera**: nel Gestionale → Universo ogni galassia ha «Mostra in Dextera» (aperta) e «In vetrina su Dextera» (con il lucchetto).
  L'app madre mostra solo quelle; sul dominio dell'ente valgono le scelte dell'ente.
- Membri dell'ente: le galassie dell'ente più quelle gratuite dell'ente (resta la regola della v0.181.0: niente altro del catalogo).
- Server: colonne nuove di `dextera_enti` (galassie gratuite, senza account, vetrina, vetrina senza account, galassie in vetrina), lette da
  `dextera_ente_dominio` (anche senza account) e `dextera_miei_percorsi`; campi nuovi del catalogo. Le scelte si ricordano sul telefono (offline).

### Rilascio C: gamification separata per galassia e per ente
- Badge e titoli con un **ambito**: generale, di galassia, di corso (gestionale → Regole e badge). Nel profilo dell'ente: badge generali e quelli
  delle sue galassie; niente badge di corsi che l'ente non ha. Notifiche dei badge non visibili: non si mostrano.
- **Profilo per ente**: radar, sagoma e maestria solo dei corsi delle galassie dell'ente; il riquadro «Maestria» di anatomia (Corpo/Cervello/
  Cuore/Polmoni) solo dove la galassia ha quei corsi.
- **Casate e classifiche** dell'ente solo con le sue persone; gli **equipaggi** restano dentro ogni corso, come ora.

**Decisioni dell'autore del 16/12/2026 sul rilascio C** (diviso in due parti, C1 e C2):
- **Mondi separati come app diverse**: l'app di Dextera e ogni ente. Competizioni, classifiche, badge, casate e tutta la gamification
  sono separati; chi è in un mondo non vede chi è in un altro (né nome, né profilo, né richiesta d'amicizia). Vale **sul server**, non solo
  nell'app. Chi ha l'account in tutti e due ha due «vite»: sul dominio dell'ente è nell'ente, su Dextera è in Dextera (lo studio, XP e
  maestria, resta in comune).
- **Dentro un ente**: nomi, profili, classifica personale, amicizie ed equipaggi solo tra chi ha la **stessa galassia**; le casate dell'ente
  mostrano solo i totali (punti, quante persone). **Nell'app di Dextera** ci si vede anche tra galassie diverse, come oggi.
- **Casate dell'ente**: solo casate generali dell'ente (di solito 3), per tutte le sue galassie; dentro le galassie ci sono gli equipaggi.
  Le casate grandi di Dextera e quelle delle galassie restano solo in Dextera. Ogni studente entra in una casata in automatico; amministratori e
  referente creano, modificano e cancellano le casate dell'ente, spostano le persone e avviano lo smistamento di chi non ha casata. In Dextera
  lo stesso, solo amministratori e super amministratore.
- **Badge dell'ente**: li creano, modificano e cancellano super amministratore, amministratori e referente; si vedono solo nell'ente.
- **Riepilogo degli studenti** per il referente, con tutti i dati (per ora solo il referente; filtri per permesso più avanti).
- **BodyMania** (scelta dell'autore del 16/12/2026, eccezione alla regola «Dextera non tocca BodyMania»): profili e classifiche sono in comune,
  quindi il file SQL di C1 cambia le **regole** (non i dati) di classifiche e ricerca di BodyMania perché non mostrino chi è in un ente e non ha
  mai giocato in BodyMania. L'app BodyMania non cambia.
- **Chi è nel mondo di Dextera**: chi non è in nessun ente, oppure chi ha almeno una galassia aperta su Dextera (codice, acquisto, o gratuita già
  usata dall'indirizzo di Dextera). Gli altri esistono solo nel loro ente.
- Le **amicizie** che attraversano i mondi (o le galassie di un ente) restano **nascoste**, non cancellate.
- **C1**: mondi separati sul server, casate dell'ente con gestione e smistamento, classifiche e amicizie solo nel proprio mondo (e galassia,
  nell'ente). **C2**: badge con ambito (generale, galassia, corso, ente), profilo per ente, riepilogo per il referente.

**Fatto C1 (v0.199.0)**: mondi separati sul server, casate dell'ente con gestione e smistamento, classifiche e amicizie per mondo (file SQL
`20270120090000_dextera_mondi.sql`). Resta **C2**: badge con ambito, profilo per ente, riepilogo degli studenti per il referente.

**Decisioni dell'autore del 16/12/2026 su C2**:
- Badge dell'ente: con tipo e soglia (contati nelle galassie dell'ente) **e anche a mano** (il referente o un amministratore li assegna a persone
  scelte, es. «Miglior tutor del mese»).
- Nel profilo dentro un ente livello e XP sono quelli delle **sole galassie dell'ente**; su Dextera resta il totale.
- Il **referente è l'amministratore dell'ente** nella gestione ordinaria e straordinaria, dentro ciò che amministratori e super amministratore di
  Dextera impostano (configurazioni del contratto). Gli studenti sono dell'ente: il referente vede la loro **scheda completa, email compresa**,
  e li iscrive e disiscrive. Ogni ente ha una sua **parte privacy dedicata e personalizzabile** (è un ente di formazione, titolare dei dati dei
  suoi studenti). Più avanti il referente avrà utenti dell'**amministrazione** e **docenti / learning development manager**.

**Fatto C2 (v0.200.0)**, file SQL `20270121090000_dextera_ente_c2.sql`:
- **Ambito dei badge** di Dextera (generale, anatomia, galassia): nel profilo e negli avvisi solo quelli delle galassie del mondo in cui si è; quelli di
  anatomia (maestria, 3D, casi clinici, Giramondo) solo dove una galassia ha corsi di anatomia. Si cambia in Regole e badge («Dove si vede»).
- **Badge dell'ente** (scheda dell'ente → «🏅 Badge»): con tipo e soglia (si prendono nell'app; XP contati nelle galassie dell'ente) o a mano (il
  referente li dà e li toglie, con notifica). Tabelle proprie (`dextera_ente_badge`, `dextera_ente_badge_assegnati`), non quelle in comune con BodyMania.
- **Profilo nell'ente**: livello e XP delle sole galassie dell'ente (anche nell'intestazione), badge del mondo e dell'ente, niente Maestria di
  anatomia dove l'ente non ha anatomia.
- **Referente amministratore dell'ente**: vede le email (membri e staff), aggiunge persone con l'email del loro account, «📋 Studenti» con il
  riepilogo di tutti i dati (CSV) e la scheda completa di ogni studente, «Togli dall'ente».
- **Informativa dell'ente** («🔒 Privacy»): testo del referente; l'app la mostra a chi è nell'ente finché non la dichiara letta (e di nuovo quando
  cambia); si rilegge da Impostazioni → Enti.
Restano per il rilascio **D**: ruoli sotto il referente (amministrazione, docenti / learning development manager) e configurazioni del contratto.

**Decisioni dell'autore del 16/12/2026 sul rilascio D**:
- **Amministrazione** = segreteria dell'ente: studenti (scheda completa con email, aggiungi, togli), iscrizioni, rate e ricevute. Niente offerta,
  marchio, badge, casate, privacy né staff.
- **Docente** e **learning development manager** sono due ruoli: il docente vede solo le sue classi; l'LDM anche i contenuti dell'ente (offerta,
  badge, casate), ma non studenti e pagamenti.
- **Configurazioni del contratto** (amministratori e super amministratore di Dextera): funzioni accese o spente, limiti numerici, ruoli che il
  referente nomina da sé.
- Il **collaboratore** resta com'è (sola lettura).

**Fatto D (v0.205.0)**, file SQL `20270123090000_dextera_ente_ruoli.sql`:
- Ruoli dello staff: referente, amministrazione, ldm, docente, collaboratore; permessi sul server in `private.ente_puo()` (le funzioni già
  scritte sono riscritte con il permesso giusto). L'LDM, oltre ai contenuti, crea le classi dell'ente e ne vede l'avanzamento (come il referente).
- Contratto (`dextera_enti.contratto_conf`, scheda dell'ente → «Ente e contratto»): funzioni offerta, casate, badge, classi, incassi; limiti di
  amministrazione, LDM, docenti, collaboratori e classi non archiviate; delega. Spenta = lo staff dell'ente non la usa, anche sul server;
  Dextera fa sempre tutto. I limiti di galassie non ci sono: le galassie di un ente le dà Dextera.
- «Persone e staff»: il referente aggiunge con l'email e cambia i ruoli della delega, dentro i limiti; i referenti li nomina Dextera.
- «🏫 Classi»: LDM e referente creano le classi nelle galassie dell'ente, danno docenti (staff docente, LDM, referente) e studenti (membri);
  il docente le trova in «Le mie classi» del gestionale (avanzamento senza email) e non vede la scheda dell'ente.

### Rilascio B: galassie a pagamento
- Una galassia «a pagamento» si apre con un'iscrizione attiva a una delle sue **offerte** (le tabelle di iscrizioni, rate e Stripe ci sono già);
  più offerte = più **versioni** (annuale, con tutor…) con prezzi diversi.
- Dextera incassa in app con Stripe; l'ente sceglie Stripe o «incassa l'ente» (richiesta alla segreteria, il referente registra il pagamento).
- Nessuna credenziale nel codice: le chiavi di Stripe restano nei segreti delle Edge Functions di Supabase.

Fatto nel rilascio A (v0.192.0): la vetrina per ora porta a Impostazioni → Iscrizioni e pagamenti (con l'account) o all'accesso; prezzo e
«Acquista» per galassia arrivano con il rilascio B (offerte legate alla galassia). Chi non ha nessuna galassia da aprire vede «Accedi per
iniziare» (senza account) o «Nessun corso aperto per te» con la vetrina; Palestra e DexAtlante riportano lì.

## 7. Gestionale: Universo separato dai contenuti (v0.193.0, scelta dell'autore del 16/12/2026)

L'autore: il gestionale sembrava «tutto confusionario e messo insieme»; serve una voce Universo con il catalogo di Dextera e degli enti, tenendo
Struttura per creare galassie, sistemi e il resto. Fatto così:
- **Menu**: Panoramica · **Universo** (🌌 Universo, 🏢 Enti, 🎓 Iscrizioni, 📦 Pacchetti: che cosa si offre e a chi) · **Contenuti** (🧭 Struttura,
  📚 Studia, Revisioni, Segnalazioni, 🪐 DEX, Regole e badge: come sono fatti) · Persone · Comunicazione.
- **🌌 Universo**: «🪐 Dextera · app madre» (ogni galassia: a chi si offre in Dextera, quali enti la hanno e come, contenuto; Nascondi, «A chi si
  offre…», contenuti in Struttura, battute di DEX) e «🏢 Enti» (comprate, gratuite, vetrina, cosa vede chi non ha l'account; «Cosa si vede…» e
  scheda dell'ente). Le scelte sulle galassie di Dextera restano nella bozza della struttura e valgono dopo «Pubblica» (pulsante anche
  nell'Universo); quelle degli enti valgono subito.
- **🧭 Struttura**: il laboratorio. Sotto-scheda «🌀 Galassie» (prima «🌌 Universo»): crea, elimina, nome e descrizione, che cosa contiene.
- **Scheda dell'ente** in schede: Ente e contratto · Persone e classi · 🌐 Cosa si vede · 🎨 Marchio e app · 🧾 Incassi.
- Dove andranno i rilasci successivi: badge della galassia (C) e prezzo e «Acquista» (B) nella scheda della galassia dell'Universo.
- v0.194.0 (chiesto dall'autore): «← Torna a …» quando si arriva in una sezione da un link (dall'Universo alla scheda dell'ente, ai contenuti, a DEX),
  «← Torna alle galassie» in Struttura; nell'Universo ogni ente ha il suo riquadro con le galassie che offre, come l'app madre.

## 8. Offerta dell'ente con il menu dell'app madre (v0.195.0, scelte dell'autore del 16/12/2026; SQL `20270119090000_dextera_enti_offerta.sql`)

L'autore: le galassie di un ente, sia quelle che si è creato da solo (UCBM per ABA) sia quelle fatte da Dextera e vendute all'ente, devono avere
«il menu modificabile come per Dextera app madre, tutto quanto identico». Il test LUISS si divide in due: quello di Dextera e una copia di ABA.
Risposte dell'autore: LUISS per ABA = **copia propria di ABA** (stesso contenuto di partenza, poi cambia a parte); galassie create da un ente =
**di proprietà dell'ente**, e se e come si offrono anche in Dextera lo decide il suo menu del catalogo; l'offerta dell'ente la cambia **anche il
referente** (il collaboratore la vede soltanto).
- **Proprietà**: campo `ente` della voce del catalogo («Di chi è» in Struttura → Galassie). Il percorso completo non può essere di un ente.
  Nell'Universo una galassia di un ente sta nel riquadro del suo ente; «In Dextera…» apre il solito menu del catalogo (nascosta, riservata,
  solo enti, vetrina).
- **Offerta dell'ente** (`dextera_enti.offerta`, galassia per galassia): nascosta; si apre «come in Dextera» (di serie per le comprate: aperta a
  tutti se nel catalogo non è riservata, altrimenti ai membri), «solo ai membri» o «a tutti sul dominio dell'ente»; vetrina; posizione e
  descrizione in «Cosa studi?». Restano a livello dell'ente: «anche senza account» e «vetrina anche senza account». Valgono subito, senza
  pubblicare. Le gratuite della v0.192.0 diventano galassie aggiunte «aperte a tutti».
- **Copia per un ente** (Struttura → Galassie → «📄 Copia per un ente…»): nasce una galassia nuova dell'ente (di solito `ente-galassia`, es.
  `aba-luiss`), non offerta in Dextera, con gli stessi nodi del percorso nella bozza; va pubblicata. Le materie (corsi, unità, domande) restano
  quelle della mappa, comuni alle due galassie: cambiare una domanda la cambia in tutte e due. Si separano la scelta e l'ordine dei nodi, XP,
  classifiche e badge della galassia.
- Il server dà ancora le chiavi della v0.192.0 (`gratis`, `vetrina_percorsi`…) più `come_dextera`, `nascosti` e `testi`: le versioni
  precedenti dell'app continuano a funzionare.
- v0.196.0 (richiesta dell'autore dopo le prime prove): le galassie di un ente **non sono nel catalogo di Dextera**. In Struttura → Galassie
  stanno sotto «Galassie degli enti» con «di ABA2020» al posto del posto nel catalogo; nell'app madre non si offrono (solo a chi le vede per
  l'ente, una classe o un'iscrizione) e al massimo si mostrano in vetrina: «In Dextera…» ha solo «In vetrina su Dextera». «A chi si offre…»
  dell'ente ha le spunte come l'app madre (nascosta, riservata, vetrina) più le due «senza account» dell'ente; dal riquadro dell'ente
  «🌀 Galassia in Struttura →» porta alla sua scheda in Struttura.

## 9. Esporta e importa galassie, una galassia a più enti (v0.198.0, richiesta dell'autore del 16/12/2026)

- **Esporta** (Struttura → «⬇ Esporta galassie…»): si scelgono una o più galassie; il file ha tutto (scheda del catalogo, percorso,
  materie con pianeti, satelliti e attività, quesiti, casi clinici dei moduli delle materie) come lo vede il gestionale, bozza compresa.
  Serve come copia di riserva, per passare una galassia a un ente o farne una variante, e per riportarla nei file del codice (il file ha
  anche le righe della bozza che la riguardano, nel formato di `atlante/build/importa_struttura.py`).
- **Importa** (Struttura → «⬆ Importa galassie…»): per ogni galassia del file che c'è già si sceglie «Sostituisci» o «Galassia nuova» con
  un altro id (scelta dell'autore: chiedere ogni volta). Va nella bozza e vale dopo «Pubblica»; si scrivono solo le differenze. Materie,
  quesiti e casi sono comuni a tutte le galassie che li usano: si importano solo con la casella accesa.
- **Dai agli enti** (Universo, galassia di Dextera → «🏢 Dai agli enti…»): la stessa galassia, fatta da Dextera, comprata da più enti in un
  colpo (corsi fatti ad hoc). A pagamento: prezzo e «Acquista» arrivano con il rilascio B.
- **Archivio e cestino** (v0.204.0, gestionale → «🗄 Archivio e cestino»; referente: scheda «🗄 Archivio» dell'ente): ciò che si archivia
  (enti, classi, corsi, tipi di documento, casate) resta in archivio e si rimette in uso; da lì va nel cestino. Nel cestino finiscono anche i
  badge dell'ente cancellati e ciò che si elimina in Struttura (galassie, corsi, pianeti, satelliti: si ripristina com'era nella bozza).
  Dopo 30 giorni (li cambia il super amministratore) si cancella da solo; una voce con storico non si cancella e resta in archivio.
