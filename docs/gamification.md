# Gamification di Dextera: XP, livelli, serie, padronanza, badge e Flotta

Documento scritto leggendo il codice al 19/12/2026 (v0.269.0). I numeri stanno in `content/regole.json` (versione 11) e il gestionale li può
cambiare (`dextera_regole`, applicati da `applyRegole()` in `js/regole.js`): qui si citano i valori **dei file**, che valgono finché il
gestionale non ne pubblica altri. Quello che non si è potuto confermare dal codice è segnato `TODO / DA VERIFICARE`.

Documenti collegati: [api.md](api.md) (RPC e tabelle), [database.md](database.md) (tabelle, RLS, trigger), [errori.md](errori.md),
[pacchetti.md](pacchetti.md) (XP e padronanza dei giochi dei pacchetti), [multi-tenancy-domains.md](multi-tenancy-domains.md) (mondi
degli enti), [security-privacy.md](security-privacy.md), [architecture.md](architecture.md).

---

## 1. Principio: tutto si calcola sul telefono

Dextera è offline-first. XP, livelli, serie, padronanza, ripasso, stati dei satelliti, badge e punti della Flotta si calcolano sul dispositivo
(stato `S` in `js/state.js`, salvato in `localStorage` `dextera-v1`) **prima di ogni salvataggio** (`onBeforeSave` in `js/percorso.js`:
`ensureRev()`, `dayTick()`, `logoTick()`), poi si sincronizzano quando c'è la rete (`sync()` in `js/account.js`). Il server non ricalcola i
punteggi: li accetta entro limiti (sezione 12). Questo vuol dire che **i punteggi sono falsificabili** da chi modifica il proprio browser:
è una scelta accettata (CLAUDE.md, «Vincoli»: uso tra amici e studenti).

---

## 2. XP

### 2.1 Da dove arrivano

Funzione unica `gain(n, progress, pls)` in `js/percorso.js`: aggiunge `n` a `S.xp`; se `progress` è vero conta anche come **XP di
progresso** (`S.pxp`) e manda i punti alla Flotta con `fleetGain(n, pls)` (`pls` = pianeti da cui vengono, per il raddoppio del pianeta scelto).

| Quando | Valore (`regole.json → …`) | Progresso? | Dove |
|---|---|---|---|
| Risposta giusta | `xp.giusta` = 10 | no | `answer()` in `js/lezione.js`, `rispondi()` in `js/giochi.js` |
| Risposta giusta su una voce già a padronanza 3 | `xp.giusta_gia_3` = 2 | no | idem |
| Livello di padronanza nuovo raggiunto su una chiave | `xp.livello_nuovo` = 5 | sì | `lezione.js` (riga con `mmax`) |
| Lezione o allenamento finiti con i cuori | `xp.lezione_con_cuori` = 20 | no | `finish()` in `lezione.js` |
| Passo fatto | `xp.passo_fatto` = 30 | sì | `checkProgress()` |
| Satellite acceso | `xp.satellite_acceso` = 100 | sì | `checkProgress()` |
| Ripasso puntuale (nel Ripasso del giorno) | `ripasso.xp_puntuale` = 2 | sì | `lezione.js` |
| Esame del pianeta superato (solo la prima volta) | `esame.xp` = 250 | sì | `examPass()` |
| Obiettivo del giorno raggiunto | `xp.obiettivo` = 10 | — (aggiunto in `dayTick`) | `dayTick()` |
| Obiettivo d'equipaggio della settimana | `flotta.equipaggio.xp` = 50 | no | `js/social.js` |
| Prove intere e simulazioni | `…simulazione.xp_giusta` per giusta | no | `js/ammissione.js`, `js/simulazione.js` |
| Domanda dopo un video o un reel (solo la prima giusta) | `xp.giusta` | no | `rispostaVideo()`/`rispostaReel()` in `js/path.js` |

Likert, risposte aperte e scelte delle schede a sé non danno XP (fase G5).

### 2.2 XP per galassia (percorso)

`dayTick()` prende la differenza `S.xp − S.lastXp` (quindi anche gli XP dati fuori da `gain`, come i giochi della Palestra) e la assegna al
percorso aperto con `xpTo()`: `S.xpBy {percorso: XP}`, `S.xpU = 1` (da inviare a `dextera_percorsi_xp`). Gli XP di prima della v0.92 vanno
a `base`. `xpOf(id)` legge gli XP di una galassia. All'accesso per ogni percorso vince il valore più alto tra telefono e server.

Dentro un ente livello e XP mostrati sono quelli delle sole galassie dell'ente (`xpEnte()` in `js/badges.js`, `setXpMondo` in `js/state.js`).

---

## 3. Livelli e titoli

- `levelOf(xp) = floor(sqrt(xp / 30)) + 1` (`js/state.js`): il livello L parte da `30·(L−1)²` XP (L2 = 30, L3 = 120, L4 = 270…).
- `TITLES` = Matricola, Tirocinante, Studente di fisio, Terapista junior, Terapista esperto, Maestro di anatomia: il titolo del livello è
  `TITLES[min(5, L−1)]`. TODO / DA VERIFICARE: i titoli sono pensati per l'anatomia e valgono anche nelle galassie dei test d'ammissione.
- `head()` disegna l'anello dell'esperienza intorno alla foto e il titolo; il titolo può essere scelto nel Profilo (`S.prof.titolo`) fra quelli
  guadagnati (`titoli()` in `js/competenze.js`: livelli, «Esperto di …» degli esami, `title` di alcuni badge).

---

## 4. Giorno, obiettivo, serie e scudi

`dayTick()` in `js/percorso.js`, chiamata prima di ogni salvataggio:

- `S.day {d, xp, goal, rip}`: XP del giorno (data del telefono).
- **Obiettivo del giorno** (`goal()`): una delle scelte `obiettivo.scelte` = 30/60/120 (Leggero/Normale/Intenso), predefinito 60
  (`setGoal()`, salvato in `S.set.obiettivo` → `dextera_settings`). Raggiunto: +`xp.obiettivo` una volta al giorno.
- **Serie** (`S.streak`, `S.last`): un giorno vale con almeno `serie.xp_giorno` = 30 XP **oppure** con il Ripasso del giorno finito
  (`S.day.rip`). Giorno consecutivo → +1; giorni saltati coperti dagli **scudi** (`S.shields`) → la serie continua e gli scudi calano;
  altrimenti ripartenza da 1.
- **Scudi**: uno ogni `serie.scudo_ogni` = 7 giorni di serie, al massimo `serie.scudi_max` = 2.
- Serie e scudi sono unici per persona (non per galassia).

---

## 5. Padronanza (maestria) 0–3 e chiavi per aspetto

- `S.mastery {chiave: 0..3}`; `bump(id, d)` in `js/state.js` la tiene fra 0 e `maestria.max` = 3 e avvisa gli agganci (`onBump`).
- Limiti per tipo di domanda (`regole.json → maestria`): con la scelta fino a 1 (`scelta_max`), con il tocco fino a 2 (`tocco_max`), scrivendo
  il nome fino a 3 (`nome_max`); un errore −1 (`errore`). Nei corsi a quiz `ucbm.scelta_max` = 2 per le voci senza risposta scritta.
- **Chiave per aspetto** (`key(sid, asp)` in `js/percorso.js`): ossa e reperi `o.`/`r.` (l'id), muscoli `m.<id>`, origine e inserzione
  `oi.<id>`, funzione `fn.<id>`; neurologia `n.` (nome e posizione), `nd.` (dove), `nf.` (funzione), `nl.` (lesione), `nc.` (connessioni);
  cuore e polmoni `c.`/`p.` e `cd.`/`pd.` (descrizione); quesiti (`q.…`) = l'id stesso. Le chiavi dei giochi dei pacchetti sono `q.pk.…`
  (vedi [pacchetti.md](pacchetti.md)).
- **Passo fatto** (`stepDone`): tutte le strutture usabili del passo con padronanza ≥ `maestria.passo_fatto` = 2; un passo fatto resta fatto.
- **Stati del satellite** (`satState`): `nuovo` (Da iniziare), `orbita` (almeno un passo fatto), `acceso` (tutti i passi fatti).
- Sul server: tabella `mastery` (in comune con BodyMania), `level between 0 and 3`; all'accesso vince il valore più alto per voce.
- Migrazione da BodyMania: `fromLegacy()` porta le chiavi dei giochi liberi al massimo a 1 («visto»).

---

## 6. Ripasso a intervalli

Sezione «ripasso a intervalli» di `js/percorso.js`, numeri in `regole.json → ripasso`.

- Una chiave del percorso entra nel calendario a padronanza `da_maestria` = 2 (`ensureRev()`): `S.rev {chiave: {i, due, t, u}}`.
- **Intervalli**: `[1, 3, 7, 14, 30, 60]` giorni (poi resta a 60).
- `reviewAnswer(k, ok, recall)`: conta anche le risposte per voce (`S.ans`, inviate ad `answer_counts`). Sbagliata → intervallo 0, torna domani.
  Giusta di richiamo su una chiave che scade entro `entro_giorni` = 1 → intervallo successivo (vale come ripasso fatto). Le risposte dei giochi
  della Palestra contano come richiamo (`onBump`).
- **Data d'esame** del pianeta (`S.set.date_esame`): `nextGap()` accorcia l'intervallo così che restino almeno 2 ripassi prima della data.
- **Ripasso del giorno** (`daily()`): scelto una volta al giorno, al massimo `al_giorno` = 10, le più in ritardo prima; «Altre 10» (`altre`).
- Sul server: `review_items` (vince il ripasso più recente, trigger).

### 6.1 Capire prima di memorizzare (v0.274.0–v0.276.0, [piano](capire-memorizzare/piano.md))

- **«Prova a ricostruirlo a mente»** (`js/mente.js`, `chiediMente()`): prima di un quesito mostrato a scelta l'app nasconde le risposte
  («Mostra le risposte»). Vale nel ripasso (sempre) e in lezione, quiz e Palestra con padronanza ≥ 1; mai a tempo (passo dei quesiti
  del test, esame), nelle prove intere, nelle sfide, nei pacchetti. Le strutture (tocco, nome) sono già richiamo attivo. In «Leggi e
  guarda», con il satellite già letto, «🧠 Ricostruisci a mente»: di ogni scheda di testo prima solo il titolo.
- **Autovalutazione** «Ci eri riuscito?» (Sì · In parte · No): **niente XP, padronanza e ripasso invariati**; l'ultima per voce in
  `S.mente` (solo sul dispositivo, al massimo 3000), ogni conferma nel registro (attività `mente`, `risultato.autovalutazione`).
- Interruttori `regole.json → ricostruisci` (`ripasso`, `lezioni`, `schede`: 1/0), modificabili da «Regole e badge».
- **Dato da ricordare**: quesito con `dr` (`nome`, `data`, `sigla`, `formula`, `elenco`) o passo con `ricordare` (`true` o elenco di
  strutture); `P.datoDaRicordare(sid, ps)`. Sotto la soluzione «🧩 Dato da ricordare» e l'immagine dello studente (`js/immagini.js`,
  `S.imm`): nel ripasso, dopo una risposta sbagliata su una voce che aveva già l'immagine, torna davanti con «rendila più assurda e
  vivida». Nessun XP.
- **Ritmo consigliato** (v0.277.0, Livello 1 senza docente; `docs/senza-docente/promemoria.md`): solo nelle galassie con lo sblocco
  `avanzamento`. «Ritmo consigliato: N satelliti a settimana · questa settimana k su N» (`regole.json → ritmo.satelliti_settimana`, 2;
  k = satelliti della galassia accesi da lunedì, `fatto_il`). **Solo un consiglio: nessun blocco, nessuna penalità, nessun XP**, nessun
  effetto su serie e Flotta. Promemoria di studio nella campanella nei giorni e all'ora scelti (`S.ritmo`, `dextera_ritmo`), solo se quel
  giorno non si è ancora studiato. Interruttore `ritmo.acceso` (1/0) da «Regole e badge».

---

## 7. Luce di satelliti e pianeti

- **Satellite** (`light()`, `look()`): luce = quota delle sue chiavi non scadute. Acceso e luce < `ripasso.luce_min` = 0,7 → «Da ripassare»;
  acceso, niente in ritardo e tutte le chiavi a intervalli ≥ `brillante_giorni` = 30 → «Brillante». Solo aspetto: i conti usano `lit()`.
- **Pianeta** (`planetGlow()`, numeri `luce_pianeta`): «Da iniziare»; «In corso» con luce da `min_corso` = 0,25 a `max_corso` = 0,85 secondo
  l'avanzamento medio dei passi; «Pronto per l'esame» con tutti i satelliti accesi; dopo l'esame «Completato» con luce da `min_esperto` = 0,45
  a 1 secondo la freschezza (`planetFresh()`, `meta_intervallo` = 0,5); «Da ripassare» se un satellite lo è o la freschezza è sotto 1 − 0,7.
- **Logo** (`logoTick()`): `S.logo` con lo stato di ogni corso, per la schermata d'avvio.

---

## 8. Esame del pianeta

Regole in `js/percorso.js` («esame del pianeta»), gioco in `js/lezione.js`; numeri `regole.json → esame`.

- Si apre con tutti i satelliti del pianeta accesi (`examOpen`).
- `domande` = 20 (almeno `per_satellite` = 3 per satellite e una per tipo di passo), `secondi` = 60 a domanda (allo scadere conta sbagliata),
  niente cuori; poi il caso clinico (al massimo `caso_indizio_max` = 3 indizi e `caso_errori_max` = 1 errore).
- Superato con almeno `soglia` = 16/20 (in proporzione) e il caso risolto: `examPass()` segna il pianeta acceso, dà `esame.xp` = 250 **solo
  la prima volta** e il titolo «Esperto di …». Non superato: `weakSats()` propone i 2 satelliti più deboli.
- Stato degli esami sul telefono (`S.path.esami`), il superamento nei nodi (`path_progress`, colonna `percorso` per le galassie parziali).

---

## 9. Badge

### 9.1 Come funzionano

- Dati del codice in `js/badge-dati.js` (`BADGE_DATI`: id, icona, nome, descrizione, tipo, soglia, titolo, per percorso, fase 5) e nomi dei
  tipi (`TIPI_NOMI`); logica in `js/badges.js`.
- Ogni badge è **«tipo ≥ soglia»**. `TIPI` in `js/badges.js` sa contare ogni tipo: `partite`, `perfetti`, `serie`, `xp`, `livello`, `giuste`,
  `maestria` (voci a 3), `sfide3d`, `casi`, `moduli`, `satelliti`, `pianeti`, `corsi`, `sistemi`, `ripassi`, `prove`, `stagioni`,
  `equipaggio`; dalla G3 `minuti`, `minuti_fila`, `accessi`, `letti`, `video`, `live`, `prove_intere` (da `js/attivita.js`); dalla G4 tipi
  con parametro `prova_finita`, `punti_prova`, `sistema`, `livello_accesi` (`TIPI_PARAM`) e `frequenza`. Gli stessi nomi devono stare in
  `private.badge_tipi()` (SQL).
- `checkBadges()` dopo ogni salvataggio: assegna i badge nuovi in `S.badges {id: data}`, dà i punti badge alla Flotta (`fleetBadge`) e
  restituisce quelli nuovi per l'avviso.
- **28 badge del codice**: 20 in comune con BodyMania (le loro righe di `badge_classes` non si toccano) e 8 della fase 5 (`f5`), inviati a parte.
- **Badge per galassia** (`pp`: `sat1`, `pianeta1`, `corso1`, `sistema`): nel percorso completo l'id di sempre, nelle altre galassie
  `<id>-<galassia>` (`ppBadgeId`); ogni galassia nuova vuole le sue quattro righe in `badge_classes` (trigger `nodes_catalogo_badge` per le
  galassie create dal gestionale).
- **Badge del gestionale** (`dx-<nome>`): tipo e soglia scelti in «Regole e badge»; «Pubblica» scrive la riga `dx-…` in `badge_classes`.
  Il gestionale può anche cambiare nome, descrizione, icona, soglia, titolo, ambito e spegnere i badge del codice (solo nella versione di
  Dextera, non in `badge_classes`). Chi ha già un badge lo tiene.
- **Ambito** (`nelMondo()`): `generale`, `anatomia`, `galassia:<id>`, `corso:<id>`: il badge si vede solo nel mondo giusto.
- **Badge dell'ente** (`en-<ente>-…`): dal server (`dextera_miei_badge_ente`), con `tipo`, `soglia` e `parametro` (`dextera_ente_badge.parametro`,
  G4); quelli «a mano» (senza tipo) li assegna il referente. Presi sul telefono vanno in `S.ebadges` e al server con
  `dextera_ente_badge_prendi`. XP e livello contano solo nelle galassie dell'ente (`enteConto()`).

### 9.2 Open Badges: che cosa c'è e che cosa manca

Struttura del database (`supabase/migrations/20261117000000_schema.sql`):
- `badge_classes (id, name, description, criteria, image)`: corrisponde alla **BadgeClass** di Open Badges;
- `badge_assertions (id uuid, user_id, badge_id, issued_at)`, unica per persona e badge: corrisponde all'**Assertion**.
- L'**emittente** non ha una tabella: oggi è implicito (Dextera); per gli enti i badge stanno in `dextera_ente_badge`.

Per un Open Badges vero (2.0 o 3.0 / Verifiable Credentials) **mancano** (TODO):
- un Issuer (profilo dell'emittente con URL, email, chiave pubblica) e l'emittente per i badge degli enti;
- URL pubblici e stabili di BadgeClass e Assertion in JSON-LD (`@context`, `type`), immagini ospitate;
- `recipient` con identità (email con hash e salt) e `verification` (hosted o firmata);
- esportazione o «baking» del badge nell'immagine e una pagina di verifica (come `verifica/` per gli attestati);
- le assegnazioni dei badge dell'ente e dei badge per galassia allineate allo stesso modello.

---

## 10. Flotta: classifiche, casate, equipaggi, stagioni

### 10.1 Punti per tipo e tetto giornaliero (`js/flotta.js`)

- `fleetGain(n, pls, tipo)`, tipi `TIPI_PUNTI` = `lezioni` (XP di progresso; doppi se vengono dal pianeta scelto `S.set.pianeta`,
  `flotta.pianeta_scelto` = 2), `palestra` (`round(xp × flotta.punti.palestra)` delle partite finite fuori dal percorso, meno i punti di
  lezione della stessa partita; `onGameEnd`), `badge` (`flotta.punti.badge` = 25 per badge nuovo, `fleetBadge`).
- Giorno in `S.fleet.days {'AAAA-MM-GG': {xp, raw, u, p: {percorso: {xp, raw, t: {tipo: punti}, xt}}}}`; `points()` applica il tetto
  `flotta.tetto_giorno` = **300 punti al giorno per galassia**; giorni tenuti `flotta.giorni` = 40.
- `fleetXp(n)`: tutta l'esperienza del giorno (`xt`), per «il migliore per XP» del tabellone.
- **Azioni** del tabellone (`fleetAction`): ogni partita, badge o progresso diventa `{id, quando, percorso, modo, cosa, xp, punti}` in
  `S.fleet.az` (7 giorni, al massimo 400), inviate a `dextera_azioni`.

### 10.2 Classifiche

- **Settimana tra amici**: vista `dextera_classifica_settimana` (somma di `fleet_days.xp`, cioè gli XP di progresso, dal lunedì, ora di Roma).
- **Tutti**: vista `leaderboard` (XP totali).
- **Mondo** (dalla v0.199.0): `dextera_mio_mondo` e `dextera_classifica_mondo` (`js/social.js`); il mondo di una giornata lo decide il server
  (`private.mondo(u, galassia)`: `ente-<id>` o `dextera`); nell'ente ci si vede solo fra chi ha la stessa galassia.

### 10.3 Casate su due livelli

- **Casata grande** (ambito `app`: Nova, Pulsar, Quasar, Nebula) e **casata della galassia** (completo: Osteon, Myon, Neuron, Cor in
  `constellation_members`; altre galassie in `dextera_casate`). Ogni punto vale per tutte e due: le decide il server
  (`fleet_days.constellation_id` e `macro_id`, `private.casata_del_giorno()`).
- Assegnazione alla meno numerosa; cambio una volta per stagione (hint `dextera_cambio`, `private.casata_cambio()`); l'amministratore può
  assegnare e bloccare (`bloccata_fino`, hint `dextera_bloccata`).
- Dalla v0.206.0 le casate delle galassie di Dextera si possono spegnere (`dextera_flotta_conf.casate_galassie`): spente, i punti vanno solo
  alla casata grande. Negli enti: casate dell'ente, niente casata grande.
- In app: `ensureCasate()`, `myCasata()`, `canChange()`, `blockedUntil()` in `js/flotta.js`.

### 10.4 Equipaggi

- Gruppi fino a 10 persone (`crews`, `crew_members`), al massimo 3 a testa; si entra solo con il codice. Dalla v0.206.0 obiettivo
  `settimana` (pianeta), `traguardo` (satelliti di un pianeta, sistema o galassia, `dextera_crew_traguardo`) o `libero`.
- **Contributi** (`fleetContrib`): una chiave che entra nel ripasso (padronanza 2, una volta) o è ripassata in tempo vale 1 per ogni suo pianeta
  (`S.fleet.wk`). Obiettivo della settimana `equipaggio.per_membro` = 6 contributi a membro; raggiunto: +50 XP a testa una volta (`social.js`).
- Sfide: 5 strutture (`sfida.strutture`), al massimo 10 al giorno per equipaggio (trigger `private.sfida_nuova()`).

### 10.5 Stagioni e tabellone

- Stagione = mese, oppure date decise dal gestionale (`dextera_stagioni`, `private.stagione_al()`); in app `seasonAt()`/`loadSeason()`.
- `season_scores` ricontati dai trigger su `fleet_days` (`private.flotta_punti()` → `private.flotta_stagione()`); chiusura con pg_cron
  (`admin.chiudi_stagione()`, ogni notte alle 00:30 UTC dalla v0.118.0); vince la casata grande con più punti.
- Voto di capo e vice nella casata (`dextera_vota`, `private.chiudi_voti_scaduti()`).
- **Tabellone** (`js/tabellone.js`, `dextera_tabellone`): migliori della settimana e del mese per punti e per XP, giorni e azioni dei membri.

---

## 11. Attività di studio (`js/attivita.js`)

`contaEvento(ev)` è agganciata al registro degli eventi (`setEventiHook` di `js/eventi.js`) e aggiorna `S.att`:
- `ms`: tempo di studio = somma degli intervalli tra eventi vicini (pause oltre 5 minuti non contano); `fila`/`filaMax`: studio senza pause;
- `gg`/`ultimo`: giorni diversi con almeno un evento; `vid`: video e reel con la domanda risposta; `live`: lezioni con «Collegati» aperto;
- `intere` e `pf {prova: {n, best}}`: prove intere finite e punteggio migliore.
Solo sul telefono: un dispositivo nuovo riparte da zero (i badge già presi restano). Lettura: `minuti()`, `minutiFila()`, `giorni()`, `letti()`
(da `S.visti`), `videoRisposti()`, `lezioniLive()`, `proveIntere()`, `provaFinita(id)`, `puntiProva(id)`.

---

## 12. Lato server e anti-abuso

I punteggi nascono sul dispositivo e sono **falsificabili** (accettato). Il server mette solo limiti e regole di coerenza:

| Limite | Dove |
|---|---|
| `fleet_days.punti between 0 and 300`, `xp between 0 and 20000`, `xp_tutto between 0 and 100000` | `20261123090000_dextera_flotta.sql`, `20261208090000_dextera_tabellone.sql` |
| `private.flotta_giorno()`: in update vince il valore più alto (`greatest`, `private.tipi_max` per i tipi); giorno accettato solo tra oggi − 35 e oggi + 1 (hint `dextera_giorno`); casata del giorno e mondo decisi dal server | versione attuale in `20270124090000_dextera_flotta_dextera.sql` |
| `dextera_percorsi_xp.xp between 0 and 100000000`, vince il più alto | `20261126090000_dextera_percorsi.sql` |
| `profiles`: `xp <= 100000000`, `streak <= 100000`, risposte entro 100000000; `game_results`: `score/total <= 1000`, `xp <= 10000` | `20261119100000_privacy_sicurezza.sql` |
| `mastery.level between 0 and 3` | `20261117000000_schema.sql` |
| `dextera_azioni`: `xp between 0 and 5000`, solo ultimi 7 giorni e non oltre 1 ora nel futuro, 400 in 24 ore, si cancellano le più vecchie | `20261208090000_dextera_tabellone.sql` |
| `dextera_eventi`: più vecchio di 30 giorni rifiutato, futuro → adesso, 5000 righe al giorno a persona | `20270216090000_dextera_eventi.sql` |
| `dextera_visti`: futuro → adesso, 3000 righe a testa, niente update | `20270215090000_dextera_visti.sql` |
| `dextera_notifiche`: 200 dall'app in 24 ore (hint `dextera_troppe`) | `20261209090000_dextera_notifiche.sql` |
| `dextera_profili`: vetrina ≤ 3, solo badge presenti in `badge_assertions`, data futura → oggi (`private.dextera_profilo()`) | `20261124090000_dextera_badge.sql` |
| `badge_assertions`: unica per persona e badge, inserisce solo sé stessi, legge solo i propri | `20261117000000_schema.sql`, `20261119100000_privacy_sicurezza.sql` |
| Equipaggi: 10 membri, 3 a testa, 10 sfide al giorno; casata: un cambio per stagione | `20261123090000_dextera_flotta.sql` |
| `dextera_conta`: al massimo 1000 dispositivi nuovi al giorno, solo da `Origin` del sito | blindatura e `20261213090000_dextera_conta_vera.sql` |

Nota: il tetto di 300 limita i punti della casata, non gli XP totali né `dextera_percorsi_xp` (che restano nei limiti larghi qui sopra).
TODO / DA VERIFICARE: non c'è un controllo sul server che leghi gli XP alle risposte registrate (`dextera_eventi`): un controllo a campione
sarebbe la base di un anti-abuso più forte, se un giorno servisse (per esempio con premi veri).

---

## 12b. Sblocco dei satelliti e frequenza per offerta o classe (v0.272.0)

Il Livello 1 senza docente (specifica, sezione 2) usa lo stesso contenuto con regole diverse, scelte sull'offerta e, se serve, sulla
classe (`dextera_offerte.sblocco`/`frequenza`, `dextera_classi.sblocco`/`frequenza`; piano in `docs/senza-docente/piano.md`):
- `data` (di serie): il calendario della classe apre i satelliti (`apertura()` di `js/calendario.js`), la frequenza all'80% vale.
- `avanzamento`: un satellite si apre quando è acceso quello prima nello stesso sistema (`satPrima()` in `js/percorso.js`,
  `satPrimaDi()` in `js/sblocco-logica.js`); le prove con `lezione` N quando sono accesi i satelliti con lezione ≤ N. XP, padronanza
  e soglia dell'esame non cambiano.
- `frequenza: false`: nessun riquadro della frequenza nel Profilo, «Non richiesta» nelle proposte di attestato.
Più fonti per la stessa galassia: vince `data`; la frequenza vale se una fonte la chiede. Staff e docenti: nessuna regola.

## 13. TODO / DA VERIFICARE

1. Open Badges vero: emittente, JSON-LD pubblico, verifica (sezione 9.2).
2. `S.att` e i conteggi dei badge G3 solo sul telefono: valutare se ricavarli da `dextera_eventi` sul server.
3. Titoli dei livelli legati all'anatomia anche nelle galassie dei test.
4. Nessun ricalcolo lato server di XP e punti: anti-abuso solo con limiti.
5. Valori in vigore: quelli di `content/regole.json` possono essere cambiati dal gestionale (`dextera_regole`); per i numeri reali in
   produzione leggere l'ultima versione pubblicata.
