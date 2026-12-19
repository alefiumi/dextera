# Manuale operativo (runbook)

Come si pubblica Dextera, quali segreti servono, come si aggiunge un ente con il suo dominio, cosa fare quando qualcosa va
storto. Lo stato dei rilasci e le prove ancora da fare sull'app vera stanno in `CLAUDE.md` («Dove eravamo rimasti»).

Documenti collegati: `docs/architecture.md`, `docs/testing.md`, `docs/universo.md`, `docs/pacchetti.md`,
`docs/errori.md`; fratelli `docs/database.md`, `docs/api.md`, `docs/multi-tenancy-domains.md`, `docs/security-privacy.md`.

**Regola fissa**: in questo documento e in ogni altro file del repository i segreti si scrivono solo per nome, mai per
valore. Nel browser va solo la chiave pubblica di Supabase; la chiave `service_role` non entra mai nel repository.

## 1. Checklist di pubblicazione

### 1.1 Prima

- [ ] Lavoro su un branch, non su `main`. Pubblicare = portare `main` al commit voluto (push su `main`). GitHub Pages
      pubblica `main`, cartella radice.
- [ ] `make test` passa (vedi `docs/testing.md`). Non c'è CI: le prove si lanciano a mano.
- [ ] Ogni file dell'app cambiato → **`APP_VERSION` aumentata in `sw.js`** (MAGGIORE.MINORE.CORREZIONE: funzione nuova
      = numero di mezzo +1; correzione = ultimo +1).
- [ ] File dell'app aggiunti o tolti → **`APP_FILES` aggiornato in `sw.js`**. Le pagine `admin/`, `revisione/`,
      `verifica/` non sono in `APP_FILES`.
- [ ] Cambiati `atlante/vendor/` o un `.glb` → `MODEL_VERSION` aumentata in `sw.js`.
- [ ] Contenuti cambiati → `version` del file e di `content/index.json` aumentate (`testi.py` lo fa da solo). Un file di
      contenuto nuovo che non è un modulo va in `files` di `content/index.json`.
- [ ] I contenuti nuovi vogliono codice nuovo → `app_min` di `content/index.json` alzato alla versione che li capisce
      (un service worker più vecchio non li scarica).
- [ ] `content/` e `atlante/dati.json` rigenerati con `python3 atlante/build/testi.py`, mai corretti a mano.
- [ ] Cambiato `privacy.html` o `termini.html` → data nella pagina e costante `PRIVACY_V`/`TERMS_V` in `js/account.js`
      aggiornate (tutti riaccettano al primo accesso).
- [ ] Nessun segreto nel diff.

### 1.2 Pubblicazione dell'app

1. Push su `main` (solo avanzamento, mai riscrivere la storia di `main`).
2. Aspettare GitHub Pages. Controllare la versione: nell'app «Dextera alpha vX.Y.Z» (Impostazioni → App), nel gestionale
   sotto «Esci».
3. Domini degli enti con copia Git del provider (es. Plesk): controllare che anche lì sia arrivata la versione nuova
   (vedi 4.3).

### 1.3 SQL (sempre a mano, sempre dopo l'app)

- L'autore applica i file di `supabase/migrations/` dallo SQL Editor di Supabase, **dopo** la pubblicazione dell'app che
  li sa usare, e **nell'ordine del nome del file** (data in testa).
- Motivo: l'app nuova funziona sia senza sia con il file; l'app vecchia può rompersi con il file nuovo.
- Molti file riscrivono funzioni di file precedenti. Se si riesegue un file vecchio, vanno rieseguiti anche quelli
  successivi che lo dicono (le note sono in testa ai file e in `CLAUDE.md`).
- Dopo un file che crea una funzione `security definer` in `public`: rieseguire la blindatura
  (`20261211090000_dextera_blindatura.sql`), oppure scrivere la funzione direttamente in `interno` con il ponte.
- Supabase ha l'estensione safeupdate: un `update` senza `where` fallisce anche nei trigger. Ogni `update` vuole il `where`.
- I falsi allarmi del pannello («tabelle senza RLS», «operazioni distruttive») sono spiegati in `CLAUDE.md`.

### 1.4 Edge Functions

Si pubblicano con la CLI (`supabase functions deploy <nome>`) o dal pannello Edge Functions. Ripubblicare una funzione
quando cambia il suo codice o un file di `_shared/` che usa.

| Funzione | Verifica del JWT | Note |
|---|---|---|
| `dextera-admin-account` | accesa | crea gli account dal gestionale |
| `dextera-stripe-checkout` | accesa (di serie) | |
| `dextera-stripe-connect` | accesa (di serie) | `TODO / DA VERIFICARE` sul pannello |
| `dextera-stripe-webhook` | **spenta** (`--no-verify-jwt`) | la chiama Stripe; firma controllata nel codice |
| `dextera-paypal-checkout` | accesa (di serie) | |
| `dextera-paypal-connect` | accesa (di serie) | |
| `dextera-paypal-webhook` | **spenta** | la chiama PayPal |
| `dextera-satispay-checkout` | accesa (di serie) | |
| `dextera-satispay-connect` | accesa (di serie) | |
| `dextera-satispay-webhook` | **spenta** | GET non firmato; rilegge il pagamento con la chiave dell'ente |
| `dextera-manifest` | **spenta** | manifest e icone del dominio dell'ente, chiamata senza account |

Le funzioni con la verifica accesa che non sono elencate in `CLAUDE.md` con un'indicazione esplicita sono segnate «di
serie»: `TODO / DA VERIFICARE` sul pannello di Supabase.

## 2. Variabili e segreti (solo nomi)

### 2.1 Browser

- `js/config.js`: indirizzo del progetto Supabase e chiave pubblica (anon). Basta così: i dati li proteggono le regole RLS.
- `js/config.js` contiene anche `TURNSTILE_KEY` (chiave del sito di Turnstile, pubblica; `js/captcha.js` in locale usa
  la chiave di prova di Cloudflare). La chiave segreta di Turnstile sta solo nel pannello di Supabase
  (Authentication → Attack Protection).

### 2.2 Edge Functions

Letti con `Deno.env.get` (funzione `env(k)` passata a `handle`).

| Nome | Chi lo mette | Usato da |
|---|---|---|
| `SUPABASE_URL` | Supabase | quasi tutte |
| `SUPABASE_ANON_KEY` | Supabase | funzioni chiamate con il token dell'utente, `dextera-manifest` |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase | scritture lato server (account, pagamenti, webhook) |
| `APP_URL` | autore (facoltativo) | indirizzo di ritorno di base; senza, il sito di GitHub Pages |
| `STRIPE_SECRET_KEY` | autore | Stripe checkout e connect; prefisso di prova o «live» decide la modalità |
| `STRIPE_WEBHOOK_SECRET` | autore | `dextera-stripe-webhook` (eventi di Dextera) |
| `STRIPE_CONNECT_CLIENT_ID` | autore | `dextera-stripe-connect` (OAuth degli enti) |
| `STRIPE_CONNECT_WEBHOOK_SECRET` | autore | `dextera-stripe-webhook` (eventi degli account collegati) |
| `PAYPAL_CHIAVE` | autore | cifratura delle credenziali PayPal e Satispay degli enti; se cambia, ogni ente ricollega |

Altre impostazioni fuori dal codice (le fa l'autore nei pannelli):
- Supabase Auth: Redirect URLs (sito di GitHub Pages e domini degli enti), SMTP personalizzato per gli inviti, CAPTCHA.
- Stripe: endpoint dei webhook con i loro eventi; redirect OAuth di Connect verso `admin/`.
- PayPal e Satispay: le credenziali le inserisce ogni ente dal gestionale.

## 3. Nuovo ente con dominio proprio

Riferimenti: `CLAUDE.md` sezioni «Enti», «Dominio proprio: edu.aba2020.it», «App installata dal gestionale»;
`docs/universo.md`; `docs/multi-tenancy-domains.md`.

### 3.1 Nel gestionale

1. 🏢 Enti → nuovo ente: nome, codice, posti, date, galassie dell'ente.
2. Staff dell'ente (referente e altri ruoli) e, se serve, ruoli nuovi in «🔐 Ruoli e permessi».
3. Marchio (colori, loghi chiaro e scuro), intestazione di ricevute e attestati, sigla se incassa.
4. Campo `dominio` dell'ente (es. il sottodominio dell'ente).
5. «App installata e schermata d'accesso»: nome breve, icone, favicon, «Nascondi con Dextera», «Nascondi Dextera nel
   caricamento». **Salvare un'icona solo dopo** che `dextera-manifest` è pubblicata: con l'icona l'app chiede la funzione.
6. Offerta («A chi si offre…»), prodotti, metodi di pagamento.

### 3.2 Fuori dal gestionale (autore)

- [ ] DNS del sottodominio verso l'hosting scelto dall'ente.
- [ ] Hosting: oggi il dominio dell'ente è una **copia del repository** (esempio: estensione Git di Plesk, ramo `main`,
      aggiornamento a ogni push), non un proxy.
- [ ] Su Plesk: Apache riserva `/icons/` alle sue icone (404 su `icons/icon-192.png`, il service worker non si installa).
      Rimedio: «Servi file statici direttamente da Nginx» nelle impostazioni Apache e nginx del sottodominio.
- [ ] Supabase → Authentication → Redirect URLs: `https://<dominio>/**`.
- [ ] Cloudflare Turnstile: aggiungere il dominio fra gli hostname del widget.
- [ ] Le Edge Functions accettano già i domini degli enti salvati nel database (CORS con `dextera_ente_dominio`): niente
      da cambiare nel codice. `TODO / DA VERIFICARE` per ogni funzione nuova.
- [ ] Conteggio dei dispositivi dai domini degli enti: file `20270113090000_dextera_conta_domini.sql` (già applicato).

### 3.3 Prove

- Apertura dal dominio: niente pianeta di Dextera durante il caricamento (se richiesto), marchio e galassie dell'ente.
- Accesso con email e con Google dal dominio.
- Installazione: nome e icona dell'ente (su iPhone serve reinstallare per vedere il nome nuovo).
- «Acquista» e «Paga» dal dominio: il ritorno torna sul dominio dell'ente.

## 4. Problemi frequenti

### 4.1 L'app mostra file vecchi
- Il service worker serve la cache finché `APP_VERSION` non cambia. Controllare di averla aumentata.
- In sviluppo: finestra in incognito o «Update on reload» negli strumenti per sviluppatori.
- Su iPhone l'app installata può avere una memoria separata da Safari: aprirla dall'icona una volta con la rete.

### 4.2 In locale non parte o l'atlante è vuoto
- Serve un server: `python3 -m http.server`. Con `file://` moduli e JSON non si caricano.
- **Non usare `npx serve`**: reindirizza `/atlante/index.html` → `/atlante` e il service worker rifiuta le risposte
  reindirizzate.

### 4.3 Il dominio dell'ente non si aggiorna
- Visto il 19/12/2026: il dominio di un ente serviva una versione vecchia mentre GitHub Pages era aggiornato.
- Controllare nell'estensione Git di Plesk: aggiornamento automatico, errori dell'ultimo pull; fare un pull a mano.

### 4.4 Accesso con email in locale
- In locale c'è la chiave di prova di Turnstile. Con il CAPTCHA acceso su Supabase il server la rifiuta («Controllo
  anti-robot non riuscito»). In locale l'accesso con email si prova solo con il CAPTCHA spento.

### 4.5 Errori SQL
- `update` senza `where` → safeupdate (vedi 1.3).
- Funzione chiamabile direttamente da `/rest/v1/rpc` che non dovrebbe → manca la blindatura (vedi 1.3).
- L'app dice «manca il file SQL …» → applicare il file indicato, dopo la pubblicazione.

### 4.6 Pagamenti
- La Edge Function rifiuta il pagamento se la modalità del gestionale (prova / vero) non è quella della chiave di Stripe.
- PayPal e Satispay: mai provati con i conti veri (vedi `CLAUDE.md`, «Prove da fare»).

## 5. Rollback

### 5.1 App
- `git revert` del commit sbagliato su un branch, poi push su `main`. Mai `push --force` su `main`.
- Aumentare `APP_VERSION` anche nel revert, altrimenti chi ha l'app installata non riceve la correzione.
- Contenuti: se si torna indietro con `content/`, la `version` deve comunque **salire** (il service worker scarica solo
  versioni diverse). `TODO / DA VERIFICARE`: comportamento con una `version` più bassa.

### 5.2 SQL
- Non c'è rollback automatico. I file sono scritti per essere rieseguiti (`create or replace`, `if not exists`,
  `drop … if exists`), ma non tornano indietro.
- Per annullare: un file nuovo che rimette lo stato voluto, oppure rieseguire la versione precedente della funzione (e
  poi i file successivi che la riscrivono).
- Le prove sul database vero si fanno dentro `begin … rollback`.

### 5.3 Dati pubblicati dal gestionale
- Struttura, domande, casi, catalogo: Struttura → versioni → «Torna a questa versione» (crea una versione nuova uguale).
- Regole e badge: stesso meccanismo in «Regole e badge».
- Battute di DEX: versioni nel gestionale (🪐 DEX).
- Pacchetti: una versione pubblicata non cambia; si carica una versione più alta. Le versioni non in uso si possono
  eliminare (vedi `docs/pacchetti.md`).

## 6. Lacune

- `TODO / DA VERIFICARE`: nessuna CI e nessun controllo automatico di `APP_VERSION`/`APP_FILES` prima del push.
- `TODO / DA VERIFICARE`: nessun registro nel repository di quali file SQL sono applicati in produzione (lo dice solo
  `CLAUDE.md`).
- `TODO / DA VERIFICARE`: nessuno script di deploy delle Edge Functions (si fa a mano).
- `TODO / DA VERIFICARE`: backup del database (piano gratuito di Supabase) non documentato.
