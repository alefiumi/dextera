# API di Dextera: Edge Functions, RPC e autenticazione

Documento scritto leggendo il codice al 19/12/2026 (v0.269.0). Descrive **che cosa c'è davvero**; quello che dal codice non si può
confermare è segnato `TODO / DA VERIFICARE`. Nessun valore di chiave o segreto compare qui: i segreti sono indicati solo per nome.

Documenti collegati:
- [errori.md](errori.md): contratto degli errori (codici, gravità, `trace_id`), componente dell'interfaccia, checklist.
- [pacchetti.md](pacchetti.md): pacchetti di contenuto (RPC `dextera_pacchetti*` e archivi di Storage).
- [database.md](database.md): tabelle, RLS, schema `interno` e funzioni ponte.
- [multi-tenancy-domains.md](multi-tenancy-domains.md): enti, domini propri, CORS dei domini degli enti, manifest.
- [security-privacy.md](security-privacy.md): chiavi, segreti, RLS, privacy.
- [architecture.md](architecture.md): visione d'insieme.
- [gamification.md](gamification.md): XP, livelli, badge, Flotta.

---

## 1. Panoramica

| Strato | Dove | Come si chiama |
|---|---|---|
| Funzioni del database (RPC) | `supabase/migrations/*.sql` (schema `interno` con funzione ponte in `public`) | `sb.rpc('<nome>', {...})` di supabase-js, oppure `fetch(SUPABASE_URL + '/rest/v1/rpc/<nome>')` con la chiave pubblica |
| Tabelle lette o scritte direttamente | stesse migrazioni, protette da RLS | `sb.from('<tabella>')` |
| Edge Functions (Deno) | `supabase/functions/<nome>/handler.ts` (logica) e `index.ts` (`Deno.serve`) | `sb.functions.invoke('<nome>', {body})` oppure `fetch` (manifest, webhook) |
| Storage | bucket `dextera-documenti`, archivi dei pacchetti | `sb.storage.from(<bucket>)` (solo gestionale: `admin/documenti.js`, `admin/pacchetti.js`) |

Indirizzo delle Edge Functions: `https://<progetto>.supabase.co/functions/v1/<nome>`. Nel browser c'è solo la chiave pubblica
(`js/config.js`); la chiave `service_role` vive solo come segreto delle Edge Functions (`SUPABASE_SERVICE_ROLE_KEY`, data da Supabase).

---

## 2. Edge Functions

### 2.1 Regole comuni

- **Niente librerie**: Stripe, PayPal, Satispay, Supabase Auth e PostgREST si chiamano con `fetch`; firme e cifratura con WebCrypto.
- **Struttura**: `index.ts` fa solo `Deno.serve((req) => handle(req, (k) => Deno.env.get(k)))`; `handle(req, env, fetchFn)` sta in
  `handler.ts` ed è provabile con un `fetch` finto (prove: `supabase/functions/_shared/paypal.test.ts`, `satispay.test.ts`,
  `dextera-manifest/handler.test.ts`; lanciate da `make test-edge`).
- **RPC dal server**: `rpc(env, fetchFn, nome, args, token, key)` di `_shared/stripe.ts` chiama `POST {SUPABASE_URL}/rest/v1/rpc/<nome>`
  con `apikey: key` e `Authorization: Bearer <token>`. Due modi:
  - con il **token dell'utente** e la chiave anon: il permesso lo decide il database (RLS, `private.solo_admin()` ecc.);
  - con la **chiave di servizio** come token e come apikey: solo per le funzioni riservate a `service_role` (registrazioni, eventi dei webhook).
- **Segreti sempre presenti** (li dà Supabase): `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`. Facoltativo `APP_URL`
  (predefinito `https://alefiumi.github.io/dextera/`).
- **CORS**:
  - `corsHeaders(origin, appUrl)`: ammette l'origine dell'app pubblicata e `http://localhost|127.0.0.1[:porta]`; metodi `POST, OPTIONS`.
  - `corsEnte(req, env, fetchFn, appUrl)` (v0.220.0): in più ammette `https://<dominio>` se `dextera_ente_dominio(p_host)` (chiave anon)
    lo riconosce come dominio di un ente. Restituisce anche `origine`, usata da `ritornoBase()` per l'indirizzo di ritorno dopo il pagamento.
  - `dextera-manifest`: `Access-Control-Allow-Origin: *`, metodi `GET, HEAD, OPTIONS`.
- **Metodo**: tutte rispondono `OPTIONS` con `ok` (204 il manifest) e `405` agli altri metodi non previsti.

### 2.2 Formato degli errori

Oggi convivono due formati:

1. **Formato storico `{errore: '<hint>'}`** (tutte le funzioni di pagamento): `<hint>` è l'hint `dextera_*` del database se l'errore viene
   da una RPC, altrimenti un codice scritto nella funzione (tabella 2.14). I webhook rispondono con testo semplice (`firma non valida`,
   `errore del database`…).
2. **Contratto nuovo `{error: <contratto>}`** di `_shared/errori.ts` (v0.269.0), lo stesso di `js/errori.js` e `docs/errori.schema.json`:
   `error_code` (`DOMINIO_CATEGORIA_MOTIVO`), `categoria`, `gravita`, `retry`, `http`, `titolo`, `spiega`, `azione`, `contesto`,
   `trace_id`, `timestamp`, `issues`, `motivo?`. Ogni risposta passata da `conErrori()` ha l'intestazione `x-dextera-trace`.
   - `conErrori(handler, {modulo, headers})`: gestore globale; un'eccezione non gestita diventa `500 {error: SERVER_TECNICO_INTERNO}` e una
     riga JSON nei log (con lo stack solo lì). **Lo usa solo `dextera-admin-account`** (`index.ts`).
   - `rispostaErrore(codice, {status, legacy, …})`: risposta prevista con il contratto e, se dato, anche il vecchio `{errore: legacy}`.
     **Non è ancora usata da nessuna funzione** (TODO: migrare le funzioni di pagamento quando si toccano, come dice [errori.md](errori.md)).
   - Codici disponibili sul server: `SERVER_TECNICO_INTERNO`, `AUTH_SESSIONE_SCADUTA`, `AUTH_PERMESSO_NEGATO`, `DATI_REGOLA_VIOLATA`,
     `DATI_CONFLITTO_DUPLICATO`, `RETE_LIMITE_TROPPE_RICHIESTE`, `SERVER_CONFIG_SQL_MANCANTE`.

Nel browser i due formati e gli hint li traduce `normalizza()` di `js/errori.js` (vedi [errori.md](errori.md), sezioni 2–3).

### 2.3 Autenticazione e «Verify JWT»

| Funzione | Chi la chiama | Token | Verify JWT (pannello) |
|---|---|---|---|
| `dextera-stripe-checkout` | app (studente) | utente | acceso (`supabase functions deploy` senza flag, da CLAUDE.md) |
| `dextera-stripe-connect` | gestionale | utente | TODO / DA VERIFICARE (presumibilmente acceso) |
| `dextera-stripe-webhook` | Stripe | nessuno: firma | **spento** (`--no-verify-jwt`) |
| `dextera-paypal-connect` | gestionale | utente | TODO / DA VERIFICARE (presumibilmente acceso) |
| `dextera-paypal-checkout` | app | utente | TODO / DA VERIFICARE (presumibilmente acceso) |
| `dextera-paypal-webhook` | PayPal | nessuno: firma verificata da PayPal | **spento** |
| `dextera-satispay-connect` | gestionale | utente | TODO / DA VERIFICARE (presumibilmente acceso) |
| `dextera-satispay-checkout` | app | utente | TODO / DA VERIFICARE (presumibilmente acceso) |
| `dextera-satispay-webhook` | Satispay | nessuno: rilettura del pagamento | **spento** |
| `dextera-manifest` | browser (manifest, icone) | nessuno | **spento** |
| `dextera-admin-account` | gestionale | utente | **acceso** |

Le funzioni chiamate con il token controllano comunque la presenza di `Authorization: Bearer …` (`401 {errore:'dextera_accesso'}`)
e lasciano il permesso vero al database. Un errore PostgREST con codice `42501` o messaggio che contiene «JWT» diventa `401`.

### 2.4 `dextera-stripe-checkout`

Crea la sessione di Stripe Checkout per una rata (file SQL `20261217090000_dextera_stripe.sql`; Connect da `20270202090000_…`).

- **Metodo**: `POST`. **Chiamata da**: `js/iscrizioni.js` (`functions.invoke`).
- **Input**: `{rata: uuid, ritorno?: string}`.
- **Passi**:
  1. `STRIPE_SECRET_KEY` deve avere il formato `sk_|rk_` `test_|live_` (`keyMode`: prova/vero), altrimenti `503 dextera_stripe_chiave`.
  2. RPC `dextera_rata_online(p_rata)` **con il token dello studente**: la rata deve essere sua e da pagare. Dà `modo`, `conto`, `conto_live`,
     `commissione_cent`, `importo_cent`, `descrizione`, `email`, `ente`, `iscrizione`, `user_id`, `aperta`.
  3. La modalità del gestionale (`modo`) deve essere quella della chiave, e per un conto Connect anche `conto_live` (`409 dextera_stripe_modalita`).
  4. Sessione ancora aperta → `200 {url, riusata: true}`.
  5. `POST https://api.stripe.com/v1/checkout/sessions` (form urlencoded): euro, scadenza 31 minuti, `success_url`/`cancel_url` =
     `<base>?pagamento=ok|annullato&rata=<id>` (base da `ritornoBase`), metadati `rata`, `user_id`, `iscrizione`; con il conto di un ente
     `Stripe-Account: acct_…` (direct charge) e `application_fee_amount` = commissione. `Idempotency-Key` per rata, importo, conto e minuto.
  6. RPC `dextera_stripe_sessione(p)` **con la chiave di servizio** (se fallisce, il webhook ricostruisce dai metadati).
- **Output**: `200 {url}` (pagina di Stripe) o `{url, riusata:true}`.
- **Errori**: `405 metodo`, `503 dextera_stripe_chiave`, `401 dextera_accesso`, `400 dextera_trovata` (rata non uuid), `400|401 <hint della RPC>`,
  `409 dextera_stripe_modalita`, `502 dextera_stripe`.
- **Segreti**: `STRIPE_SECRET_KEY`; `APP_URL` facoltativo.

### 2.5 `dextera-stripe-webhook`

Riceve gli eventi di Stripe e li passa al database.

- **Metodo**: `POST` (corpo letto come testo). **Chiamata da**: Stripe (due endpoint: account di Dextera e Connect).
- **Firma**: intestazione `Stripe-Signature` (`t=…,v1=…`), HMAC-SHA256 di `t.corpo`, confronto a tempo costante, tolleranza 300 s
  (`verifySignature`/`verifyAny` in `_shared/stripe.ts`). Vale uno qualsiasi dei due segreti. Firma sbagliata → `400 firma non valida`.
- **Eventi gestiti**:

| Evento | Azione |
|---|---|
| `checkout.session.completed` (pagato o senza pagamento) | `dextera_stripe_evento({tipo:'pagato', …})` |
| `checkout.session.async_payment_succeeded` | `tipo:'pagato'` |
| `checkout.session.async_payment_failed`, `checkout.session.expired` | `tipo:'scaduto'` |
| `charge.refunded` con `refunded === true` (solo rimborso completo) | `tipo:'rimborsato'` |
| `account.updated` (Connect) | `dextera_ente_stripe_salva({account, pronto, nome})` |
| `account.application.deauthorized` (Connect) | `dextera_ente_stripe_salva({account, tolto:true})` |
| altri | `200 {ignorato: <tipo>}` |

- **RPC**: `dextera_stripe_evento(p)`, `dextera_ente_stripe_salva(p)`, entrambe con la chiave di servizio. Errore del database → `500`
  (Stripe riprova). Il payload `p` della sessione: `tipo, sessione, payment_intent, importo_cent, valuta, live, rata`.
- **Output**: `200` con il risultato della RPC.
- **Segreti**: `STRIPE_WEBHOOK_SECRET`, `STRIPE_CONNECT_WEBHOOK_SECRET`.

### 2.6 `dextera-stripe-connect`

Collega l'account Stripe (Standard, OAuth) di un ente. Dextera salva solo `acct_…`.

- **Metodo**: `POST`. **Chiamata da**: `admin/prodotti.js` (`functions.invoke`). CORS: `corsHeaders` (solo app pubblicata e localhost).
- **Input e output** per `azione`:

| `azione` | Input | RPC | Output |
|---|---|---|---|
| `inizia` | `{ente, ritorno?}` | `dextera_ente_stripe_inizia(p_ente)` con il token | `{url}` verso `connect.stripe.com/oauth/authorize` (`state` = richiesta valida 30 minuti) |
| `completa` | `{code, stato}` | `dextera_ente_stripe_verifica(p_stato)` con il token, poi `oauth/token` di Stripe, poi `dextera_ente_stripe_salva` con la chiave di servizio | `{ente, pronto}` |
| `aggiorna` | `{ente}` | `dextera_ente_stripe_conto(p_ente)` con il token, `GET /v1/accounts/<acct>`, `dextera_ente_stripe_salva` | `{pronto}` |
| `scollega` | `{ente}` | `dextera_ente_stripe_conto`, `oauth/deauthorize`, `dextera_ente_stripe_salva({tolto:true})` | `{ok:true}` |

- Il ritorno OAuth è `admin/` del sito pubblicato (o localhost). Se `dextera_ente_stripe_salva` rifiuta (account già di un altro ente)
  l'autorizzazione appena data si revoca.
- **Errori**: `503 dextera_stripe_chiave`, `503 dextera_stripe_connect` (client id mancante o non valido), `401 dextera_accesso`,
  `400 dextera_ente_id`, `400 dextera_stripe_stato`, `409 dextera_stripe_modalita`, `502 dextera_stripe`, `400 dextera_azione`, hint delle RPC.
- **Segreti**: `STRIPE_SECRET_KEY`, `STRIPE_CONNECT_CLIENT_ID`; `APP_URL` facoltativo.

### 2.7 `dextera-paypal-connect`

Collega o scollega il conto PayPal Business (app REST) di un ente (`20270207090000_dextera_paypal.sql`).

- **Metodo**: `POST`. **Chiamata da**: `admin/vendite.js`. CORS: `corsEnte`.
- **Input**: `{ente, client_id, secret, live}` per collegare; `{ente, scollega: true}` per scollegare.
- **Passi**: `dextera_ente_pagamenti(p_ente)` con il token (permesso dei pagamenti; altrimenti `403`); `PAYPAL_CHIAVE` valida (32 byte in
  base64); collegamento solo se l'ente `incassa`; credenziali verificate con `POST /v1/oauth2/token`; crea l'avviso
  `…/functions/v1/dextera-paypal-webhook?ente=<id>` con gli eventi di `EVENTI` (riusa quello che c'è già); salva con
  `dextera_paypal_salva(p)` (chiave di servizio) il Secret **cifrato** AES-GCM (`cifra()`, AAD = id dell'ente, formato `v1.<iv>.<ct>`).
  Scollegare toglie l'avviso da PayPal se possibile e chiama `dextera_paypal_salva({tolto:true})`.
- **Output**: lo stato dei metodi dell'ente (risultato di `dextera_ente_pagamenti`).
- **Errori**: `401 dextera_accesso`, `400 dextera_trovata` (ente non valido), `401|403 <hint>|dextera_permesso`, `503 dextera_paypal_chiave`,
  `409 dextera_paypal_non_incassa`, `400 dextera_paypal_dati`, `400 dextera_paypal_credenziali`, `502 dextera_paypal_webhook`,
  `502 dextera_paypal_troppi_webhook`, `500 dextera_errore`.
- **Segreti**: `PAYPAL_CHIAVE`; `APP_URL` facoltativo.

### 2.8 `dextera-paypal-checkout`

Pagamento di una rata con PayPal sul conto dell'ente.

- **Metodo**: `POST`. **Chiamata da**: `js/iscrizioni.js`. CORS: `corsEnte`.
- **Input**: `{rata, ritorno?}` per creare l'ordine; `{rata, ordine}` per catturarlo al ritorno (`?pagamento=paypal&rata=…&token=<ordine>`).
- **Passi**: `dextera_rata_paypal(p_rata)` con il token (se l'hint è `dextera_pagata` durante la cattura → `200 {stato:'pagato'}`);
  `contoToken()` legge il conto con `dextera_paypal_conto(p_ente)` (chiave di servizio), decifra il Secret, chiede il gettone; Sandbox/Live
  deve corrispondere a prova/vero (`409 dextera_stripe_modalita`). Creazione: `POST /v2/checkout/orders` (`intent: CAPTURE`, `custom_id` = rata,
  `PayPal-Request-Id` per minuto), registrazione con `dextera_stripe_sessione` (id `paypal_<ordine>`, scade dopo 3 ore). Cattura: `cattura()`
  (`/capture`, poi `dextera_stripe_evento({tipo:'pagato', sessione:'paypal_<ordine>', payment_intent:'paypal_<cattura>'…})`).
- **Output**: `{url}` (o `{url, riusata:true}`); cattura: `{stato: pagato|in_attesa, ricevuta?}` oppure `409 {errore}`.
- **Errori**: `401`, `400 dextera_trovata`, hint della RPC, `503 dextera_paypal_chiave|dextera_paypal_scollegato`,
  `502 dextera_paypal_credenziali`, `409 dextera_stripe_modalita`, `409 dextera_paypal_ordine|dextera_paypal_rifiutato|dextera_paypal`, `502 dextera_paypal`.
- **Segreti**: `PAYPAL_CHIAVE`; `APP_URL` facoltativo.

### 2.9 `dextera-paypal-webhook`

- **Metodo**: `POST`, indirizzo `…?ente=<id>`. **Chiamata da**: PayPal.
- **Firma**: chiesta a PayPal stesso (`POST /v1/notifications/verify-webhook-signature`) con le intestazioni `paypal-auth-algo`,
  `paypal-cert-url`, `paypal-transmission-id`, `paypal-transmission-sig`, `paypal-transmission-time`, il `webhook_id` dell'ente e le sue
  credenziali. Non `SUCCESS` → `400 firma non valida`. Ente scollegato → `200 {ignorato:'scollegato'}` (PayPal non riprova).
- **Eventi**: `CHECKOUT.ORDER.APPROVED` (cattura se lo studente non è tornato), `PAYMENT.CAPTURE.COMPLETED` (`pagato`),
  `PAYMENT.CAPTURE.DENIED` (`scaduto`), `PAYMENT.CAPTURE.REFUNDED` e `REVERSED` (rilegge la cattura: solo se rimborsata del tutto → `rimborsato`).
- **RPC**: `dextera_paypal_conto`, `dextera_stripe_evento` (chiave di servizio). Errori temporanei → `500` (PayPal riprova).
- **Segreti**: `PAYPAL_CHIAVE`.

### 2.10 `dextera-satispay-connect`

Collega o scollega il conto Satispay Business di un ente (`20270208090000_dextera_satispay.sql`).

- **Metodo**: `POST`. **Chiamata da**: `admin/vendite.js`. CORS: `corsEnte`.
- **Input**: `{ente, codice, live}` (codice di attivazione di 6–12 caratteri, vale una volta); `{ente, scollega:true}`.
- **Passi**: permesso con `dextera_ente_pagamenti` (token); `PAYPAL_CHIAVE` valida; ente che incassa; nuova coppia RSA 4096 (`nuoveChiavi()`);
  `POST /g_business/v1/authentication_keys` (non firmata) con la chiave pubblica e il codice; salva `key_id` e chiave privata cifrata
  (AES-GCM, AAD `satispay:<ente>`) con `dextera_satispay_salva(p)` (chiave di servizio).
- **Output**: lo stato dei metodi dell'ente.
- **Errori**: `401`, `400 dextera_trovata`, `403 <hint>`, `503 dextera_satispay_chiave`, `409 dextera_satispay_non_incassa`,
  `400 dextera_satispay_codice`, `400 dextera_satispay_codice_rifiutato`, `502 dextera_satispay`, `500 dextera_errore`.
- **Segreti**: `PAYPAL_CHIAVE` (la stessa di PayPal); `APP_URL` facoltativo.

### 2.11 `dextera-satispay-checkout`

- **Metodo**: `POST`. **Chiamata da**: `js/iscrizioni.js`. CORS: `corsEnte`.
- **Input**: `{rata, ritorno?}` per creare il pagamento; `{rata, verifica:true}` al ritorno (`?pagamento=satispay&rata=…`).
- **Passi**: `dextera_rata_satispay(p_rata)` con il token (in verifica, hint `dextera_pagata` → `200 {stato:'pagato'}`); `contoFirma()` con
  `dextera_satispay_conto` (chiave di servizio); modalità uguale (`409 dextera_stripe_modalita`). Creazione: `POST /g_business/v1/payments`
  firmata (`flow: MATCH_CODE`, `external_code` = rata, `callback_url` = webhook con `payment_id={uuid}`, `redirect_url`,
  `Idempotency-Key` per minuto); la pagina deve essere `https://*.online.satispay.com/`; registrazione con `dextera_stripe_sessione`
  (id `satispay_<uuid>`). Verifica: `controlla()` rilegge l'ultimo pagamento (`d.ultimo`) e chiama `dextera_stripe_evento`.
- **Output**: `{url}` / `{url, riusata:true}`; verifica: `{stato: pagato|in_attesa|annullato|nessuno, ricevuta?}`.
- **Firma delle richieste a Satispay**: `sp()` in `_shared/satispay.ts`: intestazioni `Host`, `Date`, `Digest: SHA-256=…` e
  `Authorization: Signature keyId=…, algorithm="rsa-sha256", headers="(request-target) host date digest"`. TODO / DA VERIFICARE con
  Satispay vero (CLAUDE.md: mai provato in Sandbox).
- **Errori**: `401`, `400 dextera_trovata`, hint della RPC, `503 dextera_satispay_chiave|dextera_satispay_scollegato`,
  `409 dextera_stripe_modalita`, `409 dextera_satispay_pagamento|dextera_satispay|dextera_errore`, `502 dextera_satispay`.
- **Segreti**: `PAYPAL_CHIAVE`; `APP_URL` facoltativo.

### 2.12 `dextera-satispay-webhook`

- **Metodo**: `GET` (anche `POST`), `…?ente=<id>&payment_id=<uuid>`. **Chiamata da**: Satispay a ogni cambio di stato.
- **Sicurezza**: l'avviso non è firmato e non dice lo stato: la funzione **rilegge** il pagamento da Satispay con la chiave dell'ente
  (`controlla()`); un id inventato non esiste sul conto dell'ente. `ACCEPTED` → `pagato`, `CANCELED` → `scaduto`.
- **Risposte**: `400` se ente o id non validi; `200 {ignorato:'scollegato'|'pagamento'}`; `500` per errori temporanei (Satispay riprova, 3 volte).
- **Segreti**: `PAYPAL_CHIAVE`.

### 2.13 `dextera-manifest`

Manifest e icone dell'app installata dal dominio di un ente (`20270114090000_dextera_enti_app.sql`). Usata da `js/marchio.js`.

- **Metodo**: `GET`/`HEAD`. **Input (query)**: `d=<dominio>` (obbligatorio, ≤ 120 caratteri), `f=manifest|icona|icona_m|favicon` (predefinito `manifest`).
- **RPC**: `dextera_ente_app(p_host)` con la **chiave anon** (dati pubblici del marchio). Nessun import da `_shared`.
- **Output**:
  - `f=manifest`: `application/manifest+json` con `start_url`/`scope` = `https://<dominio>/`, nome «… – con Dextera» (o senza con
    `senza_dextera`), icone servite dalla funzione stessa; dominio sconosciuto o file SQL mancante → manifest di Dextera.
  - icone: il PNG/JPEG decodificato dal `data:` URL salvato; senza icona `302` verso `https://<dominio>/icons/icon-512.png` (o `icon-192.png`).
  - `Cache-Control: public, max-age=600`.
- **Errori**: `400 dominio`, `400 file`, `405 metodo` (testo semplice).
- **Segreti**: solo `SUPABASE_URL`, `SUPABASE_ANON_KEY`.

### 2.14 `dextera-admin-account`

Crea un account dal gestionale (`20261218090000_dextera_account.sql`, sezione «Nuovi account», `admin/account.js`).

- **Metodo**: `POST`. **Gestore**: `conErrori` (contratto nuovo per le eccezioni). CORS: `corsHeaders`. Risposte con `Cache-Control: no-store`.
- **Input**: `{email, ruolo: studente|docente|revisore|segreteria|admin, modo: password|invito}`.
- **Passi**:
  1. `dextera_admin_account_prepara(p_email, p_ruolo)` **con il token di chi chiama**: permesso (segreteria con aal2 o amministratore;
     ruoli dello staff solo amministratore; `admin` solo super), email pulita, account già esistente. Funzione assente (`PGRST202`) →
     `501 dextera_account_sql`.
  2. Email già registrata → `{id, gia:true}` (o `{id, gia:true, cancellato:true}` se in cancellazione).
  3. Account nuovo con la chiave di servizio: `POST /auth/v1/admin/users` (password temporanea di 12 caratteri, `email_confirm`,
     `user_metadata.dx_cambia_pw`) oppure `POST /auth/v1/invite?redirect_to=<app>` (`dx_invito`, `dx_cambia_pw`).
  4. `dextera_admin_account_creato(p_user, p_modo, p_ruolo)` con il token (registro).
- **Output**: `{id, password?}` (password solo nel modo «password»).
- **Errori** `{errore}`: `401 dextera_accesso`, `501 dextera_account_sql`, `401|403 <hint>` (es. `dextera_account_permesso`,
  `dextera_superadmin`, `dextera_account_troppi`), `409 dextera_account_esiste`, `429 dextera_account_email_limite`,
  `400 dextera_account_smtp` (SMTP di prova di Supabase), `400 dextera_account_email`, `502 dextera_account_auth`;
  eccezioni → `500 {error: SERVER_TECNICO_INTERNO}`.
- **Segreti**: solo quelli di Supabase; `APP_URL` facoltativo.

### 2.15 Codici `errore` delle Edge Functions (riepilogo)

| Codice | Significato |
|---|---|
| `metodo` | metodo HTTP non ammesso |
| `dextera_accesso` | manca il token |
| `dextera_trovata` | rata o ente non validi nella richiesta |
| `dextera_errore` | errore generico (database) |
| `dextera_stripe_chiave` | chiave Stripe mancante o di formato sconosciuto |
| `dextera_stripe_connect` | `STRIPE_CONNECT_CLIENT_ID` mancante o non valido |
| `dextera_stripe_modalita` | prova/vero del gestionale diverso dalla chiave o dal conto (anche PayPal e Satispay) |
| `dextera_stripe`, `dextera_paypal`, `dextera_satispay` | risposta inattesa del fornitore |
| `dextera_ente_id`, `dextera_stripe_stato`, `dextera_azione` | input di `dextera-stripe-connect` non validi |
| `dextera_paypal_*`, `dextera_satispay_*` | vedi sezioni 2.7–2.12 |
| `dextera_account_*` | vedi sezione 2.14 |
| altri `dextera_*` | hint della RPC del database, girati così come sono |

---

## 3. Contratto degli errori

Il contratto completo (campi, gravità, categorie, tabelle `HINT`, regole per aggiungere un codice) è in [errori.md](errori.md) e
nello schema [errori.schema.json](errori.schema.json). Qui basta sapere:

- le RPC rispondono come PostgREST: `{code, message, details, hint}`; gli errori voluti hanno `hint = 'dextera_*'`;
- le Edge Functions rispondono `{errore: hint}` (storico) o `{error: contratto}` (nuovo, oggi solo per le eccezioni di `dextera-admin-account`);
- nel browser tutto passa da `normalizza()` di `js/errori.js`.

---

## 4. RPC di PostgREST usate dall'app e dal gestionale

Elenco ricavato con `grep` su `rpc(`, `rpcN(`, `rpcS(`, `vrpc(`, i wrapper locali (`RPC`, `conf`, `anon`) e `fetch('/rest/v1/rpc/…')`
in `js/`, `admin/` e `verifica/`. Tutte le funzioni elencate esistono in `supabase/migrations/` (controllato con `grep` sulla
definizione `function public|interno.<nome>(`). Le firme SQL non sono state verificate una per una.

**Chi può chiamarla** (dove si capisce da nomi, CLAUDE.md e grant):
- **anon**: anche senza account (chiave pubblica);
- **iscritto**: utente con sessione, agisce solo su di sé;
- **staff ente**: staff dell'ente con il permesso indicato (`private.ente_puo()` / ruoli nuovi);
- **segreteria**: segreteria con verifica in due passaggi (`private.solo_segreteria()`, che lascia passare anche gli amministratori);
- **admin**: amministratore con sessione `aal2` (`private.solo_admin()`);
- **super**: super amministratore (`private.solo_superadmin()`).

### 4.1 Varianti automatiche dei wrapper

- `rpcN(n, a)` (`admin/struttura.js`): in modalità ente cambia `dextera_admin_*` in `dextera_ente_*` e aggiunge `p_ente`; in modalità
  «corso» (permesso schede/editor) in `dextera_corso_*` con `p_galassia`. Usata con `dextera_admin_nodo_salva`, `_nodo_togli`,
  `_struttura_pubblica`, `_galassie_studenti`. Nota: `dextera_ente_galassie_studenti` e `dextera_corso_galassie_studenti` **non esistono**
  nelle migrazioni: in quelle modalità la chiamata fallirebbe (TODO / DA VERIFICARE se il codice la raggiunge: l'editor non chiede
  la scelta delle copie in modo ente/corso).
- `rpcS(n, a)` (`admin/studia.js`): `dextera_admin_studia_salva|_togli` → `dextera_ente_studia_salva|_togli` in modalità ente.
- `vrpc(n, a)` (`admin/schede.js`): in modalità corso `dextera_admin_studia` → `dextera_corso_video`, `dextera_admin_scheda_video` →
  `dextera_corso_scheda_video`, `dextera_studia_visto` → `dextera_corso_video_visto`.

### 4.2 App pubblica (anche senza account)

Chiamate con `fetch` e la chiave pubblica (o `sb.rpc` da ospite), con timeout breve; il risultato si copia in `localStorage`.

| RPC | Dove | Scopo | Chi |
|---|---|---|---|
| `dextera_struttura` | `js/struttura.js`, `admin/` | versione pubblicata della struttura (bozza → `releases`) | anon |
| `dextera_regole` | `js/regole.js`, `admin/documenti.js` | regole e badge pubblicati dal gestionale | anon |
| `dextera_correzioni` | `js/correzioni.js` | correzioni dei docenti accettate e non ancora nei file | anon |
| `dextera_pacchetti` | `js/pacchetti.js` | elenco dei pacchetti pubblicati | anon |
| `dextera_studia` | `js/studia.js` | contenuti di 📚 Studia (testo/video solo se sbloccati) | anon |
| `dextera_schede_video` | `js/video.js` | video delle schede (id YouTube solo se sbloccato) | anon |
| `dextera_reel` | `js/reel.js` | reel aperti per chi chiama | anon (DA VERIFICARE il grant) |
| `dextera_dex` | `js/dex-battute.js` | battute di DEX pubblicate | anon |
| `dextera_vetrina_prezzi` | `js/acquisti.js` | prezzi della vetrina | anon |
| `dextera_conta` | `js/uso.js` | conteggio anonimo dei dispositivi (solo da `Origin` del sito, tetto 1000/giorno) | anon |
| `dextera_ente_dominio` | `js/enti.js`, Edge Functions | marchio e vista dell'ente di un dominio | anon |
| `dextera_ente_info` | `js/enti.js` | dati dell'ente da un codice `?ente=` | anon |
| `dextera_ente_privacy` | `js/enti.js` | informativa dell'ente | anon |
| `dextera_flotta_conf` | `js/flotta.js`, `admin/lms.js` | configurazione della Flotta (casate delle galassie accese) | anon |
| `dextera_attestato_verifica` | `verifica/verifica.js` | verifica pubblica di un attestato dal codice | anon (DA VERIFICARE il grant) |
| `dextera_ente_app` | solo `dextera-manifest` | dati per il manifest dell'ente | anon |
| `dextera_negozio_conf` | `js/negozio-dati.js` | vetrina e sezioni nascoste del negozio (con l'account anche la classe) | anon |
| `dextera_negozio` | `js/negozio-dati.js` | prodotti del negozio con offerte aperte, prezzo del giorno, `ho` | anon |

### 4.3 Account e dati personali (iscritto)

| RPC | Dove | Scopo |
|---|---|---|
| `my_profile` | `js/account.js` | profilo completo proprio (le colonne di `profiles` non sono tutte leggibili) |
| `delete_my_account` | `js/account.js` | cancellazione in due tempi (30 giorni) |
| `dextera_mfa_stato` | `js/impostazioni.js`, `admin/admin.js` | `{admin, segreteria, aal}`: serve la verifica in due passaggi? |
| `dextera_classi_mie`, `dextera_classe_entra`, `dextera_classe_esci` | `js/classi.js` | classi dello studente, ingresso con codice, uscita |
| `dextera_mie_iscrizioni`, `dextera_iscrizione_richiedi`, `dextera_iscrizione_annulla` | `js/iscrizioni.js` | iscrizioni, rate, richieste |
| `dextera_pagamenti_modo` | `js/acquisti.js`, `js/iscrizioni.js` | modalità del pagamento online (spento/prova/vero) |
| `dextera_acquista`, `dextera_acquisti` | `js/acquisti.js` | acquisto immediato e stato degli acquisti |
| `dextera_miei_documenti` | `js/documenti.js` | documenti richiesti e attestati |
| `dextera_mio_calendario` | `js/calendario.js` | lezioni dal vivo delle proprie classi (link solo nella finestra di tempo) |
| `dextera_mie_regole_corso` | `js/calendario.js` | `{regole: {<galassia>: {sblocco: 'data'|'avanzamento', frequenza}}}` dalle proprie offerte (iscrizioni attive o sospese) e classi; più fonti: vince `data`, frequenza se una la chiede (v0.272.0, `20270303…sblocco_offerta`) |
| `dextera_miei_corsi_sbloccati` | `js/sblocchi.js` | sistemi a pagamento sbloccati |
| `dextera_miei_percorsi` | `js/enti.js` | galassie visibili per gli enti (anche anon secondo i grant) |
| `dextera_ente_entra`, `dextera_ente_esci`, `dextera_ente_privacy_letta` | `js/enti.js` | ingresso in un ente, uscita, informativa letta |
| `dextera_miei_badge_ente`, `dextera_ente_badge_prendi` | `js/enti.js`, `js/badges.js` | badge dell'ente: elenco e assegnazione presa sul telefono |
| `dextera_studia_visto` | `js/studia.js`, gestionale | segno «visto» di un video (solo staff: hint `dextera_staff_solo`) |

### 4.4 Flotta e gruppi (iscritto)

| RPC | Dove | Scopo |
|---|---|---|
| `dextera_stagione` | `js/flotta.js` | stagione attuale, prossima e recenti |
| `dextera_mio_mondo`, `dextera_classifica_mondo` | `js/social.js` | mondo (Dextera o `ente-<id>`) e classifica del mondo |
| `dextera_crew_traguardo` | `js/social.js` | avanzamento dell'equipaggio con obiettivo «traguardo» |
| `dextera_tabellone` | `js/tabellone.js` | migliori, giorni e azioni del gruppo (solo membri, hint `dextera_non_membro`) |
| `dextera_gruppi`, `dextera_miei_gruppi` | `js/gruppi.js`, `js/account.js` | capi, voto, bacheche; dati propri per «Scarica i miei dati» |
| `dextera_vota`, `dextera_annuncio`, `dextera_banner`, `dextera_segnala` | `js/gruppi.js` | voto di capo e vice, bacheca, segnalazioni |
| `dextera_moderazione`, `dextera_modera` | `js/gruppi.js` | contenuti segnalati (admin) |

### 4.5 Gestionale: comune e ruoli

| RPC | Scopo | Chi |
|---|---|---|
| `dextera_staff` | ruolo nel gestionale (`super` compreso) | iscritto |
| `dextera_gestionale_conf` | voci del menu nascoste per ruolo | staff |
| `dextera_corso_permessi` | permessi calendario/schede/reel/editor | staff |
| `dextera_enti_staff_miei` | enti in cui si lavora | staff ente |
| `dextera_classi_docente`, `dextera_classe`, `dextera_classe_togli` | «Le mie classi» del docente | docente, admin |
| `dextera_editor_conf` | impostazioni dell'editor delle galassie | iscritto |
| `dextera_regole_sblocco`, `dextera_regole_sblocco_salva` | «Come si aprono i satelliti» di un'offerta o di una classe (`sblocco`, `frequenza`; classe: null = come l'offerta), registro `sblocco` (v0.272.0) | offerta/classe di Dextera: segreteria e amministratori; dell'ente: `ente_puo(ente,'pagamenti')` per l'offerta, `'classi'` per la classe |
| `dextera_admin_regole_corso` | regole di più persone per le proposte di 🏅 Attestati (frequenza «Non richiesta») | segreteria, admin |
| `dextera_eventi_persona`, `dextera_eventi_statistiche` | registro delle risposte di una persona; statistiche per domanda | admin, segreteria, staff ente con `leggi_studenti` |
| `dextera_archivio`, `dextera_archivio_ripristina`, `dextera_cestino_metti`, `_ripristina`, `_elimina`, `_struttura`, `dextera_cestino_giorni_salva` | archivio e cestino (`giorni_salva`: super) | admin, staff ente (DA VERIFICARE il dettaglio) |

### 4.6 Gestionale: `dextera_admin_*` (admin con aal2 salvo dove indicato)

Raggruppate per sezione. «S» = anche segreteria (secondo CLAUDE.md, «Segreteria e anagrafica» e seguenti); «★» = solo super.

- **Utenti e accesso**: `dextera_admin_cerca` (S), `_utente` (S), `_utenti` (S), `_cruscotto` (S), `_accesso` (S), `_conferma_email` (S),
  `_registra` (S), `_scollega` (★), `_ripristina` (★), `_azzera` (★), `_ruolo` (admin; ruolo admin ★), `_profilo` (★), `_staff`,
  `_registro` (S), `_azzera_dispositivi`.
- **Anagrafica**: `_anagrafica` (S), `_anagrafica_salva` (S), `_anagrafica_importa` (S).
- **Classi**: `_classi` (S), `_classe_salva` (S), `_classe_codice`, `_classe_elimina`, `_classe_persone` (S).
- **Casate e stagioni**: `_casate`, `_casata_assegna`, `_casata_membri`, `_casata_sblocca`, `_casata_salva`, `_casata_togli`,
  `_flotta_conf_salva`, `_stagioni`, `_stagione_salva`, `_stagione_elimina`, `_stagioni_chiudi`.
- **Iscrizioni e pagamenti**: `_offerte` (S), `_offerta_salva` (S), `_iscrizioni` (S), `_iscrizione` (S), `_iscrivi` (S), `_iscrizione_stato` (S),
  `_rate_salva` (S), `_rata_paga` (S), `_rata_annulla` (S), `_insoluti` (S), `_segreteria_conf_salva` (S), `_pagamenti_online` (S),
  `_online_salva` (S; modalità «vero» ★).
- **Documenti e attestati**: `_documenti_home`, `_documenti`, `_documento_salva`, `_documento_togli`, `_doc_tipo_salva`,
  `_documenti_conf_salva`, `_doc_cancellati`, `_attestati`, `_attestato_emetti`, `_attestato_revoca` (tutte S).
- **Messaggi**: `_avviso` (S a una persona; a tutti ★), `_avvisi` (S).
- **Segnalazioni e revisioni**: `_segnalazioni`, `_segnalazione`, `_revisioni`, `_revisione`.
- **Regole e badge**: `_regole`, `_regole_salva`, `_regole_pubblica`, `_regole_ripristina`.
- **Struttura ed editor**: `_struttura`, `_nodo_salva`, `_nodo_togli`, `_struttura_pubblica`, `_struttura_ripristina`, `_struttura_versione`,
  `_galassie_studenti`, `_editor_conf_salva` (★), `_scheda_video`.
- **Studia e prodotti**: `_studia`, `_studia_salva`, `_studia_togli`, `_studia_accendi` (★), `_prodotti`, `_prodotto_salva` (★),
  `_prodotto_togli` (★), `_prodotto_corsi` (★), `_sblocchi` (S), `_sblocco_dai` (S), `_sblocco_togli` (S).
- **Calendario** (permesso `calendario`): `_lezioni`, `_lezione_salva`, `_lezione_togli`, `_lezioni_copia`, `_lezione_apri`.
- **Reel** (permesso `reel`): `_reel`, `_reel_salva`, `_reel_visto`, `_reel_togli`, `_reel_accendi`.
- **Pacchetti**: `_pacchetti`, `_pacchetti_galassie`, `_pacchetto_salva`, `_pacchetto_pubblica`, `_pacchetto_ritira`, `_pacchetto_elimina`,
  `_pacchetto_cancella`, `_pacchetto_prodotto`, `_pacchetto_galassia` (vedi [pacchetti.md](pacchetti.md)).
- **DEX** (★): `_dex`, `_dex_salva`, `_dex_pubblica`, `_dex_ripristina`.
- **Enti**: `_enti` (S), `_ente_salva` (S), `_ente_codice`, `_ente_collega`, `_ente_staff`, `_ente_membro`, `_ente_dati`, `_ente_vista`,
  `_ente_vista_salva`, `_ente_app`, `_ente_app_salva`, `_ente_privacy_salva`, `_ente_contratto` (admin), `_ente_commissione` (★).
- **Ruoli e permessi** (★): `_gestionale_conf_salva`, `_permessi_corso_salva`, `_ruolo_personale_salva`, `_ruolo_personale_togli`.

### 4.7 Gestionale: `dextera_ente_*` (staff dell'ente)

Il permesso si controlla sul server con il ruolo nell'ente (vedi [multi-tenancy-domains.md](multi-tenancy-domains.md)); amministratori e
segreteria passano comunque.

- **Scheda e cruscotto**: `dextera_ente_scheda`, `dextera_ente_cruscotto`, `dextera_ente_errori`, `dextera_ente_riepilogo`.
- **Studenti** (`studenti` / `leggi_studenti`): `dextera_ente_studente`, `dextera_ente_aggiungi`.
- **Staff e classi**: `dextera_ente_staff_salva`, `dextera_ente_classi`, `dextera_ente_classe_salva`, `dextera_ente_classe_persona`.
- **Badge e casate**: `dextera_ente_badge_lista`, `_badge_salva`, `_badge_assegna`, `_badge_togli`, `dextera_ente_casate`, `_casate_persone`.
- **Offerta e vendite** (`pagamenti`/`offerta`): `dextera_ente_offerta`, `_offerta_salva`, `_vendite`, `_vendita_salva`, `_iscrizione_stato`,
  `_pagamenti`, `_pagamenti_salva`, `_rata_paga`, `_prodotti`, `_prodotto_salva`, `_prodotto_togli`, `_stripe`.
- **Contenuti** (`contenuti`): `dextera_ente_struttura`, `_galassia_nuova`, `_nodo_salva`*, `_nodo_togli`*, `_struttura_pubblica`, `_studia`,
  `_studia_salva`*, `_studia_togli`* (* tramite `rpcN`/`rpcS`).
- **Negozio** (v0.270.0–0.271.0, `admin/negozio.js`): `dextera_admin_negozio_conf` e `_conf_salva` (vetrina e sezioni nascoste; permessi in
  `private.negozio_puo`), `dextera_admin_negozio_prodotti(p_ente)` e `dextera_admin_prodotto_negozio` (prodotti di Dextera solo il super,
  dell'ente chi ha i pagamenti, `private.negozio_prodotti_puo`).
- **Usate solo dalle Edge Functions**: `dextera_ente_stripe_inizia`, `_stripe_verifica`, `_stripe_conto` (token), `_stripe_salva` (servizio).

### 4.8 Gestionale: `dextera_corso_*` (permessi calendario/schede/reel/editor)

`dextera_corso_struttura`, `dextera_corso_nodo_salva`*, `dextera_corso_nodo_togli`*, `dextera_corso_struttura_pubblica`,
`dextera_corso_video`*, `dextera_corso_scheda_video`*, `dextera_corso_video_visto`* (* tramite `rpcN`/`vrpc`). Solo i campi `leggi` e
`strategia` dei satelliti della galassia del permesso.

### 4.9 RPC usate solo dalle Edge Functions

| RPC | Chiave | Funzione |
|---|---|---|
| `dextera_rata_online`, `dextera_rata_paypal`, `dextera_rata_satispay` | token studente | checkout |
| `dextera_stripe_sessione`, `dextera_stripe_evento` | servizio | checkout e webhook (anche PayPal e Satispay) |
| `dextera_paypal_conto`, `dextera_paypal_salva`, `dextera_satispay_conto`, `dextera_satispay_salva` | servizio | conti cifrati degli enti |
| `dextera_ente_pagamenti` | token | permesso dei pagamenti (connect) |
| `dextera_admin_account_prepara`, `dextera_admin_account_creato` | token | nuovi account |

### 4.10 Tabelle usate direttamente dall'app (`sb.from`)

Tutte in `js/`; il gestionale usa solo RPC (più Storage). Operazioni viste nel codice:

| Tabella / vista | Operazioni | Dove |
|---|---|---|
| `profiles` | select, update | `account.js` |
| `mastery`, `game_results`, `badge_assertions`, `review_items`, `answer_counts` | select, upsert | `account.js` |
| `path_progress` | select, upsert, delete | `account.js` |
| `dextera_settings`, `dextera_studio`, `dextera_percorsi_xp`, `dextera_profili`, `dextera_visti`, `dextera_eventi`, `dextera_azioni` | select, upsert | `account.js`, `flotta.js`, `social.js`, `eventi.js` |
| `dextera_anagrafica` | select, insert, update, delete (mai upsert: grant per colonna) | `anagrafica.js`, `account.js` |
| `dextera_notifiche` | select, upsert, update, delete | `notifiche.js`, `account.js` |
| `dextera_azzeramenti`, `entitlements`, `error_report_flags` | select | `account.js` |
| `error_reports` | select, upsert | `account.js` |
| `fleet_days`, `crew_weeks`, `crew_challenge_answers` | select, upsert | `flotta.js`, `account.js` |
| `constellation_members`, `dextera_casate` | select, insert/upsert, update | `flotta.js`, `social.js` |
| `constellations`, `season_scores`, `seasons`, `leaderboard`, `leaderboard_friends`, `public_profiles`, `dextera_classifica_settimana` | select | `social.js` |
| `crews`, `crew_challenges`, `crew_members`, `friendships` | select, insert, update/delete | `social.js` |

---

## 5. Autenticazione

- **Supabase Auth, flusso PKCE**: client in `js/account.js` (`client()`) con `storageKey: 'dextera-auth'` (`AUTH_KEY`), `persistSession`,
  `autoRefreshToken`, `flowType: 'pkce'`. La chiave predefinita `sb-<progetto>-auth-token` è di BodyMania: usarne una diversa fa sì che
  uscire da un'app non faccia uscire dall'altra. Il gestionale (`admin/admin.js`) usa la stessa `storageKey`: la sessione è condivisa.
- **Accesso**: email e password (`signInWithPassword`) o Google (OAuth). La libreria `vendor/supabase.js` si carica solo quando serve.
- **Link «implicit»** (`#access_token=…`): il gestionale manda le email di recupero password e di conferma da un client a parte con
  `flowType: 'implicit'` e senza sessione salvata (`mail()` in `admin/admin.js`), perché con PKCE il codice segreto resterebbe nel browser
  dell'amministratore. L'app, finché il link è nell'indirizzo, crea il client con `detectSessionInUrl` spento e apre la sessione con
  `setSession`; `type=recovery`/`invite` apre «Scegli una nuova password» / «Scegli la tua password».
- **Client temporanei**: `storageKey` `dextera-verifica` e `dextera-vecchio` (senza sessione salvata) per verificare la password attuale e
  il vecchio account senza toccare la sessione.
- **MFA (aal2)**: gli amministratori (e la segreteria) hanno i poteri solo con sessione `aal2` (TOTP di Supabase Auth). Sul server
  `private.e_admin(u)` vale solo con `aal2`; `private.solo_admin()` risponde con hint `dextera_mfa`. Il gestionale chiede il codice dopo
  `dextera_mfa_stato()`; l'app usa `getAuthenticatorAssuranceLevel()` quando serve (cambio password di account con MFA).
- **Cloudflare Turnstile**: `captcha()` in `js/captcha.js` chiede un gettone a ogni chiamata di Auth con email (accesso, registrazione,
  recupero, reinvio, verifiche) e lo passa come `captchaToken`; Google non lo usa. Chiave del sito in `js/config.js`; la chiave segreta
  sta solo nel pannello di Supabase (Attack Protection).
- **Edge Functions**: il token della sessione arriva in `Authorization: Bearer`; `functions.invoke` lo aggiunge da sé.

---

## 6. TODO / DA VERIFICARE

1. Stato reale di «Verify JWT» delle funzioni connect/checkout di PayPal e Satispay e di `dextera-stripe-connect` (dal pannello).
2. Migrare le funzioni di pagamento a `rispostaErrore()` (contratto nuovo con `{errore}` mantenuto).
3. Grant anon di `dextera_reel` e `dextera_attestato_verifica` (il codice le chiama senza account; il grant non è stato trovato con la ricerca semplice).
4. `dextera_ente_galassie_studenti` / `dextera_corso_galassie_studenti` mancanti (vedi 4.1).
5. Dettaglio dei permessi di archivio/cestino e di alcune `dextera_admin_*` per la segreteria (qui ricavati da CLAUDE.md, non dalle definizioni SQL).
6. Firma di Satispay e pagine di PayPal/Satispay mai provate con i servizi veri (CLAUDE.md, «Prove da fare»).
