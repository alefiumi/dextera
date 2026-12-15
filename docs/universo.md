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
- **Non ancora**: prodotti legati all'ente, intestazione delle ricevute per ente, marchio dell'ente nell'app (rilascio 2), sottodominio.
