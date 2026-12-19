# Multi-tenancy e domini personalizzati

Questo documento spiega come Dextera serve più **enti** (scuole, accademie) con un solo codice e un solo
database: chi vede che cosa, come un ente ha il suo marchio e il suo dominio, e come i dati di un ente restano
separati da quelli degli altri.

È scritto sul codice e sulle migrazioni. Storia, scelte dell'autore e piani sono in [`universo.md`](universo.md)
(sezioni 3–9): qui non si ripetono. Altri documenti collegati:

- [`database.md`](database.md): tabelle e regole RLS in generale;
- [`api.md`](api.md): funzioni RPC ed Edge Functions;
- [`architecture.md`](architecture.md): struttura dell'app;
- [`security-privacy.md`](security-privacy.md): ruoli, MFA, CSP, segreti;
- [`testing.md`](testing.md): come si provano queste parti;
- [`errori.md`](errori.md): come si mostrano gli errori (hint `dextera_*`).

Nomi: nell'app «galassia» = nel codice «percorso» (`base`, `luiss`, `aba-test-docente`…). Vedi la tabella dei
nomi a tema in `CLAUDE.md`.

---

## 1. Modello in breve

- C'è **un solo progetto Supabase** e **una sola app** (stesso codice su GitHub Pages e sui domini degli enti).
- Un **ente** è una riga di `dextera_enti`. Non è un database a parte né un branch a parte.
- Le galassie di Dextera e quelle degli enti stanno nello **stesso catalogo** (righe `ambito = 'catalogo'` della
  struttura). Una galassia è «dell'ente» se ha il campo `ente`.
- L'isolamento è fatto **nel database**: RLS su ogni tabella, nessun permesso diretto sulle tabelle degli enti,
  funzioni `security definer` che controllano chi chiama.
- Il filtro nell'app (`galassieEnte()`, `vistaEnte()`) serve all'interfaccia. **Non** è una protezione: la protezione è
  sul server.

---

## 2. Tabelle degli enti

Migrazione di base: `20270104090000_dextera_enti.sql`.

| Tabella | A cosa serve |
|---|---|
| `dextera_enti` | L'ente: `id`, `nome`, `codice` (8 caratteri, alfabeto senza 0, 1, I, O), `posti`, date del contratto, `archiviato`. Poi marchio, dominio, app, vetrina (colonne aggiunte dai file successivi). |
| `dextera_ente_percorsi` | Galassie che l'ente offre (comprate o sue). |
| `dextera_ente_staff` | Persone che lavorano nell'ente, con il `ruolo`. |
| `dextera_ente_membri` | Studenti dell'ente; `via` = `codice` o `gestionale`. |
| `dextera_ruoli` | Ruoli nuovi creati dal super amministratore (`tipo` `ente` o `dextera`, `permessi`). File `20270127090000_dextera_ruoli_personali.sql`. |

Colonna `ente` anche in `dextera_classi` e `dextera_offerte` (stesso file di base), e in altre tabelle aggiunte dopo
(per esempio `products.ente` in `20270202090000_dextera_enti_stripe_prodotti.sql`, `study_items.ente` in
`20270130090000_dextera_ente_studia.sql`).

Colonne di `dextera_enti` per file (elenco non completo, vedi le migrazioni):

| File | Colonne |
|---|---|
| `20270106090000_dextera_enti_marchio.sql` | marchio (nome, logo, colore), `dominio` (unico, regex di nome DNS, ≤ 120 caratteri), intestazione, `sigla`, `incassa` |
| `20270108…_logo_scuro`, `20270109…_colore_scuro`, `20270111…_logo_scala` | logo e colore per il tema scuro, scala del logo |
| `20270114090000_dextera_enti_app.sql` | `app_breve`, `app_icona`, `app_icona_m`, `app_favicon`, `app_sfondo`, `senza_dextera` |
| `20270115090000_dextera_enti_accesso.sql` | `accesso_logo`, `accesso_logo_scuro`, `accesso_usa` |
| `20270116090000_dextera_enti_avvio.sql` | `avvio_neutro` |
| `20270118090000_dextera_enti_vetrina.sql` | `gratis`, `gratis_ospiti`, `vetrina`, `vetrina_ospiti`, `vetrina_percorsi` |
| `20270202090000_dextera_enti_stripe_prodotti.sql` | `stripe_account`, `stripe_live`, `stripe_pronto`, `commissione` |

Tutte le tabelle hanno RLS e nessun permesso diretto: si leggono e si scrivono solo con le funzioni `dextera_ente_*`
e `dextera_admin_ente_*` (schema `interno` con funzione ponte in `public`, vedi
[`security-privacy.md`](security-privacy.md#blindatura)).

### Come si entra in un ente

- **Codice**: Impostazioni → Enti, oppure link `?ente=<codice>`. `js/enti.js` legge il parametro all'avvio, lo toglie
  dall'indirizzo (`history.replaceState`) e lo tiene in `EN.pend` finché c'è un account; poi chiama
  `dextera_ente_entra(p_codice)`, che occupa un posto. Fuori dalle date del contratto il codice non vale.
- **Gestionale**: amministratori, segreteria o staff dell'ente con il permesso aggiungono la persona.
- TODO / DA VERIFICARE: non si è trovato un limite di tentativi su `dextera_ente_entra`. Il codice ha 32⁸ combinazioni
  (circa 10¹²), quindi indovinarlo è difficile, ma un limite di frequenza non c'è.

---

## 3. Ruoli dell'ente e permessi

Ruoli di serie (check in `20270123090000_dextera_ente_ruoli.sql`, poi un trigger in
`20270127090000_dextera_ruoli_personali.sql` ammette anche i ruoli di `dextera_ruoli`):

| Ruolo | Permessi (`private.ente_ruolo_puo`) |
|---|---|
| `referente` | tutti |
| `amministrazione` | `vedi`, `studenti`, `leggi_studenti`, `pagamenti` |
| `ldm` | `vedi`, `contenuti`, `offerta`, `casate`, `badge`, `classi` |
| `collaboratore` | `vedi`, `leggi_studenti` |
| `docente` | nessuno nell'ente: vede solo «Le mie classi» |
| ruolo nuovo (`p_xxxxxxxx`) | i permessi scritti nella riga di `dextera_ruoli` (mai `staff`) |

Permessi del corso (`calendario`, `schede`, `reel`, `editor`): non sono di serie. Li dà il super amministratore in
«Ruoli e permessi»; si leggono da `dextera_gestionale_conf.permessi` (`private.conf_corso`) o da `dextera_ruoli`.
File: `20270214090000_dextera_permessi_corso.sql` e `20270222090000_dextera_editor_galassie.sql` (ultima versione di
`private.ente_ruolo_puo`).

Funzioni di controllo:

- `private.ente_puo(p_ente, p)` (`20270123090000_dextera_ente_ruoli.sql`): amministratore o segreteria (con aal2) passano;
  altrimenti serve un ruolo nello staff di **quell'**ente con il permesso, e la funzione del contratto accesa
  (`private.ente_funzione`, hint `dextera_contratto_funzione`). Se no, ricade su `private.solo_segreteria()` che rifiuta.
- `private.solo_ente(p_ente, p_referente)`: con `p_referente` solo il referente; altrimenti referente,
  amministrazione, LDM o collaboratore di quell'ente; se no `solo_segreteria()`.
- `private.ente_dati_personali(p_ente)` (`20270127090000_dextera_ruoli_personali.sql`): email, matricola e anagrafica
  degli studenti solo ad amministratori, segreteria e staff dell'ente con il permesso `studenti`.
- Il gestionale ripete le regole in `puo()` di `admin/enti-ruoli.js` **solo per il menu**: il server decide.

---

## 4. Galassie dell'ente e che cosa si vede

### Campi del catalogo

| Campo | Significato | File |
|---|---|---|
| `riservato` | si vede solo con classe, iscrizione, prodotto o membro dell'ente che la offre | `20270104090000_dextera_enti.sql` |
| `solo_enti` | non si offre nell'app madre (salvo a chi la vede) | `20270118090000_dextera_enti_vetrina.sql` |
| `vetrina` | nell'app madre con il lucchetto | `20270118090000_dextera_enti_vetrina.sql` |
| `ente` | proprietario della galassia | `20270119090000_dextera_enti_offerta.sql` |
| `modello` | modello per gli enti, non si offre | `20270203090000_dextera_galassie_vetrina_modelli.sql` |

Il percorso completo (`base`) non può essere riservato, nascosto, tolto né `solo_enti` (hint `dextera_percorso_base`).

### Sul server

- `private.ente_vista(e)` (`20270119090000_dextera_enti_offerta.sql`): galassie gratuite, «come in Dextera», vetrina,
  testi per ente.
- `private.vede_percorso` (`20270107090000_dextera_quesiti_privati.sql`): chi vede una galassia riservata.
- `dextera_miei_percorsi()`: per chi ha fatto l'accesso dà `tutti` (staff di Dextera), `solo` (galassie dei suoi enti
  più le gratuite) e `vetrina`.
- `private.con_ente(righe)` (`20270129090000_dextera_ente_galassie.sql`, riscritta in `20270131090000_dextera_ente_materie.sql`):
  per ogni riga della struttura dice di quale ente è (catalogo, mappa tramite `private.mappa_enti()`, domande, casi,
  nodi di una galassia dell'ente). Lo staff dell'ente pubblica **solo** le righe del suo ente; «Pubblica» di Dextera
  non porta le bozze degli enti.
- `private.galassia_ente(g)`: l'ente proprietario di una galassia (usato dai permessi del corso).

### Nell'app (`js/enti.js`)

- `vistaEnte()` restituisce `{aperte, come, vetrina, testi}` oppure `null` (nessun filtro):
  - staff di Dextera (`EN.tutti`): `null`, vede tutto;
  - sul dominio di un ente (`EN.dom`): solo le galassie di quell'ente, per tutti; senza account e con
    `gratis_ospiti = false` nessuna;
  - membro o staff di uno o più enti: l'unione delle loro galassie (`EN.solo` dal server);
  - altrimenti `null`.
- `galassieEnte()` = `aperte` + `come`. La usa `percorsiCat()` in `js/percorso.js`; `vetrinaCat()` usa `vetrina`.
- Stato salvato in `localStorage` alla chiave `dextera-enti` (vale offline) e legato all'uid.
- Negozio (v0.270.0–0.271.0): il negozio in cui ci si trova è quello dell'ente del dominio, altrimenti dell'ente della galassia aperta
  (`enteAttivo()`), altrimenti Dextera. Vetrina e sezioni si nascondono per Dextera, per ente o per classe (`dextera_negozio_conf`,
  permessi in `private.negozio_puo`). TODO / DA VERIFICARE: nessuna prova di isolamento fra enti nel repository per queste funzioni
  (prova PGlite `negozio_rls.mjs` solo nelle note della sessione).

---

## 5. Mondi separati

File `20270120090000_dextera_mondi.sql`.

- `private.mondo(u, p)`: il «mondo» di una giornata di gioco nella galassia `p`. È `'ente-<id>'` se `u` è membro di un
  ente che offre `p`, altrimenti `'dextera'`.
- `interno.si_vedono(a, b)`: due persone si vedono (profili, classifiche, amici) se:
  - sono la stessa persona; oppure
  - sono tutte e due «fuori» dagli enti (`private.fuori`: non membri, o con XP in una galassia del mondo Dextera); oppure
  - `a` è staff dell'ente di cui `b` è membro; oppure
  - sono membri dello stesso ente e hanno XP nella stessa galassia di quel mondo.
- La regola di lettura di `profiles` (tabella in comune con BodyMania) usa `si_vedono`.
- Casate dell'ente con ambito `'ente-<id>'`; `interno.vede_ente(e)` dice chi legge casate e punti di un ente.
- Equipaggi solo nello stesso mondo del capo (trigger `a_crew_mondo`).

---

## 6. Marchio e app installata per ente

### Marchio (`js/marchio.js`)

- Script classico in testa a `index.html`. Applica subito il marchio salvato in `localStorage` (`dextera-marchio`),
  prima di disegnare.
- `js/enti.js` sceglie il marchio (`marchio()`: quello del dominio, oppure quello dell'ente a cui appartiene la galassia
  aperta) e chiama `window.dexMarchio(m)`.
- `valido(m)` controlla la forma; i loghi devono essere `data:image/(png|jpeg|webp);base64`, i colori `#rrggbb`.
- Il server dà il marchio con `private.ente_marchio(e)` (ridefinita da più file; ultima versione: vedi
  `20270116090000_dextera_enti_avvio.sql` e i precedenti).

### Manifest e icone (`supabase/functions/dextera-manifest`)

- Pubblica, **«Verify JWT» spento**: il browser scarica il manifest senza token.
- `GET ?d=<dominio>` → manifest con `start_url` e `scope` `https://<dominio>/`; `&f=icona|icona_m|favicon` → immagine.
- Legge i dati con `dextera_ente_app(p_host)` usando la chiave pubblica (`SUPABASE_ANON_KEY`). Niente segreti.
- Dominio con forma non valida → 400. Dominio sconosciuto, ente non valido o errore → manifest di Dextera.
- Icona mancante → `302` verso `https://<dominio>/icons/…`.
- `js/marchio.js` punta i link del manifest e delle icone alla funzione **solo** sui domini degli enti e solo se il
  marchio salvato ha `app_icona`. Altrimenti restano quelli di Dextera. Per questo la CSP di `index.html` ha il
  progetto Supabase in `manifest-src` e `img-src`.

---

## 7. Domini propri

### DNS e SSL

Sono **fuori dal repository**: li gestisce il provider dell'ente. Esempio documentato in `CLAUDE.md`
(«Dominio proprio: edu.aba2020.it», 15/12/2026):

- il sottodominio è servito da Plesk del provider come **copia del repository** (estensione Git di Plesk, branch `main`,
  aggiornamento a ogni push), non come proxy verso GitHub Pages;
- Apache di quel Plesk riservava `/icons/`: risolto servendo i file statici con nginx;
- il certificato SSL è del provider.

TODO / DA VERIFICARE:

- chi rinnova il certificato e come (Let's Encrypt su Plesk?) non è scritto nel repository;
- `CLAUDE.md` segnala che il 19/12/2026 la copia Git di Plesk **non si aggiornava** (serviva la v0.236.0). Non c'è un
  controllo automatico che la copia sul dominio dell'ente sia uguale a `main`.
- Nessuna intestazione HTTP di sicurezza è controllata dal repository sui domini degli enti (dipende da Plesk).

### Routing: come l'app capisce l'ente

1. `js/enti.js`: `HOST = location.hostname`. È «dominio proprio» (`PROPRIO`) se non è `github.io`, `localhost`,
   `*.localhost`, `*.test` né un indirizzo IP.
2. Con la rete chiama senza token `dextera_ente_dominio(p_host)` (`20270119090000_dextera_enti_offerta.sql`, ultima
   versione). La funzione cerca `dextera_enti.dominio`; se l'ente non c'è o non è valido (`private.ente_valido`)
   restituisce `null`.
3. La risposta (`id`, `nome`, `percorsi`, `marchio`, `vista`) va in `EN.dom` e in `dextera-enti`; poi si ridisegna.

### CORS delle Edge Functions di pagamento

`supabase/functions/_shared/stripe.ts`:

- `corsHeaders(origin, appUrl)`: ammette l'origine di `APP_URL` e `http://localhost` / `http://127.0.0.1`.
- `corsEnte(req, env, fetch, appUrl)`: ammette in più un'origine `https://<nome DNS>` se `dextera_ente_dominio` la
  riconosce come dominio di un ente valido. Restituisce le intestazioni e l'`origine` ammessa.
- `ritornoBase(rit, appUrl, origine)`: dopo il pagamento si torna solo all'app pubblicata, al server locale o
  all'origine ammessa; altrimenti a `APP_URL`. Si tengono solo origine e percorso (niente query).

### Sessioni e accesso per dominio

- Ogni dominio è un'**origine diversa**: `localStorage`, `sessionStorage`, Cache Storage e service worker sono separati.
  La sessione di Supabase (`dextera-auth`) non passa da github.io al dominio dell'ente: si accede di nuovo.
  L'app installata è un'altra app.
- Il dominio va aggiunto a mano (dall'autore) in:
  - Supabase → Redirect URLs (`https://<dominio>/**`), per Google e i link delle email;
  - hostname del widget Cloudflare Turnstile;
  - `dextera_enti.dominio` dal gestionale.
- Il conteggio anonimo dei dispositivi accetta anche i domini degli enti (`20270113090000_dextera_conta_domini.sql`).

### Ripieghi

| Caso | Cosa succede |
|---|---|
| Dominio sconosciuto o ente non valido | `dextera_ente_dominio` → `null`: l'app è Dextera normale. |
| Prima apertura, risposta non ancora arrivata | classe `dexattesa`: niente marchio di Dextera per al massimo 8 s. |
| Senza rete | vale la copia `dextera-enti` e `dextera-marchio`; se non c'è, Dextera. |
| Manifest per dominio sconosciuto | manifest di Dextera con `scope` sul dominio. |
| Origine non ammessa da `corsEnte` | `Access-Control-Allow-Origin` = origine di `APP_URL`: il browser blocca la chiamata. |

---

## 8. Isolamento dei dati tra enti

Riepilogo dei controlli (tutti sul server):

| Dato | Controllo |
|---|---|
| Tabelle degli enti | RLS, nessun permesso diretto; solo funzioni `dextera_ente_*` / `dextera_admin_ente_*` |
| Funzioni dell'ente | `private.ente_puo(ente, permesso)`, `private.solo_ente(ente, referente)` |
| Email, matricola, anagrafica | `private.ente_dati_personali(ente)` |
| Struttura, materie, domande, casi | `private.con_ente` + `private.mappa_enti`: lo staff salva e pubblica solo righe del suo ente |
| Calendario, schede, reel, editor | `private.corso_classe`, `corso_galassia`, `corso_satellite`, `puo_galassia`, `puo_classe` (file `20270214…` e `20270222…`); hint `dextera_permesso_corso` |
| Prodotti e offerte | trigger `private.offerta_prodotto_ok`: un'offerta usa solo prodotti di Dextera o del suo ente |
| Registro delle risposte | `dextera_eventi_persona(p_user, p)` (`20270217090000_dextera_eventi_anon.sql`): con `p.ente` servono `leggi_studenti` nell'ente, che la persona sia membro, e solo eventi con `ente` = quell'ente |
| Statistiche per quesito | `dextera_eventi_statistiche(p_ente, …)`: permesso `vedi` nell'ente, solo con almeno 5 persone; contano solo gli eventi dei membri dell'ente (il trigger di `dextera_eventi` azzera l'ente dei non membri, `20270302090000_dextera_eventi_ente_membri.sql`) |
| Profili e classifiche | `interno.si_vedono` (mondi separati) |
| Badge dell'ente | `dextera_ente_badge_*` (`20270121090000_dextera_ente_c2.sql`) |

Punti da tenere d'occhio:

- La colonna `dextera_eventi.ente` la scrive **l'app dello studente**. Il server controlla solo la forma. Lo staff
  dell'ente legge solo i suoi membri, quindi non vede eventi di altri. Ma le **statistiche** per ente filtrano solo su
  `e.ente = p_ente`: uno studente può etichettare eventi con un ente non suo e sporcare i numeri di quell'ente
  (non vede dati altrui). TODO / DA VERIFICARE se aggiungere il controllo di appartenenza.
- Molte funzioni sono state riscritte «leggendo la definizione» di quelle precedenti. Se si riesegue un file vecchio,
  vanno rieseguiti i successivi (ogni sezione di `CLAUDE.md` dice quali).

---

## 9. Onboarding di un ente con dominio proprio (riassunto)

Passi già descritti in `CLAUDE.md` e in [`universo.md`](universo.md); qui solo l'ordine.

1. Gestionale → Enti → nuovo ente (nome, codice, posti, date).
2. Galassie: dare galassie di Dextera all'ente o crearne di sue (Struttura dell'ente).
3. Staff: aggiungere referente e altri ruoli.
4. Marchio, app installata, schermata d'accesso (scheda dell'ente).
5. Dominio: l'ente crea il record DNS e il certificato sul suo provider; la copia del sito va aggiornata da `main`.
6. L'autore aggiunge il dominio in Supabase (Redirect URLs) e in Turnstile, e scrive `dominio` nell'ente.
7. Provare dal dominio: marchio, accesso con email e con Google, «Acquista» (CORS), ritorno dopo il pagamento.

TODO / DA VERIFICARE: non c'è una lista di controllo automatica per i passi 5–6.
