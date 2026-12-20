# Sicurezza e privacy

Questo documento riassume come Dextera protegge account, dati e pagamenti. È scritto sul codice e sulle migrazioni.
Quello che non si può verificare nel repository è segnato **TODO / DA VERIFICARE**.

Documenti collegati:

- [`multi-tenancy-domains.md`](multi-tenancy-domains.md): enti, domini propri, isolamento tra enti;
- [`universo.md`](universo.md): scelte dell'autore sugli enti;
- [`errori.md`](errori.md): errori, hint `dextera_*`, oscuramento di token ed email nei registri;
- [`database.md`](database.md), [`api.md`](api.md), [`architecture.md`](architecture.md), [`testing.md`](testing.md).

Regola di base (da `CLAUDE.md`, «Vincoli»): nel browser va **solo la chiave pubblica** di Supabase. La chiave
`service_role` non entra mai nel repository né nel codice del browser. I punteggi sono calcolati sul telefono e quindi
falsificabili: è una scelta accettata.

---

## 1. Ruoli

| Ruolo | Dove si decide | Controllo sul server |
|---|---|---|
| Anonimo | nessun account | solo funzioni con `grant … to anon` (catalogo pubblicato, regole, correzioni, `dextera_ente_dominio`, `dextera_conta`, verifica degli attestati…) |
| Studente | account normale | RLS con `(select auth.uid())`: legge e scrive solo le sue righe |
| Docente di classe | `dextera_classe_docenti` | vede solo le sue classi (`dextera_classe`, permessi del corso se dati) |
| Revisore | `staff_role.ruolo = 'revisore'` con `aree` | propone correzioni solo nelle sue aree (`private.tipo_dato`) |
| Segreteria | `staff_role.ruolo = 'segreteria'` | `private.e_segreteria` / `private.solo_segreteria()`, **con aal2** |
| Amministratore | `dextera_admin` (allineata a `staff_role`) | `private.e_admin` / `private.solo_admin()`, **con aal2** |
| Super amministratore | `dextera_superadmin` | `private.e_superadmin` / `private.solo_superadmin()` |
| Staff dell'ente | `dextera_ente_staff` | `private.ente_puo`, `private.solo_ente` (vedi [`multi-tenancy-domains.md`](multi-tenancy-domains.md#3-ruoli-dellente-e-permessi)) |

Funzioni di controllo (tutte `security definer`, `search_path = ''`, eseguibili solo dove serve):

- `private.e_admin(u)` (`20261212090000_dextera_mfa.sql`): `u` è in `dextera_admin` **e**, se `u` è chi chiama, il token
  ha `aal = 'aal2'`. Per altri utenti (pg_cron, SQL Editor) non serve aal2.
- `private.solo_admin()`: amministratore senza aal2 → errore hint `dextera_mfa`; non amministratore → hint
  `dextera_admin`.
- `private.e_segreteria(u)` e `private.solo_segreteria()` (`20261214090000_dextera_segreteria.sql`): segreteria con aal2,
  altrimenti ricade su `solo_admin()`.
- `private.e_superadmin(u)` e `private.solo_superadmin()` (`20261219090000_dextera_superadmin.sql`): prima `solo_admin()`,
  poi una riga in `dextera_superadmin` (hint `dextera_superadmin`). Il super si nomina solo dallo SQL Editor
  (`admin.aggiungi_superadmin`).
- `private.e_staff(u)`: amministratori e revisori, per sbloccare i contenuti a pagamento (non la segreteria).

**Verifica in due passaggi (MFA, TOTP di Supabase Auth)**: il gestionale (`gate()`, `showMfa()` in `admin/admin.js`)
chiede il codice dopo l'accesso. Telefono perso: `admin.azzera_mfa('email')` dallo SQL Editor.

Il gestionale nasconde le voci di menu per ruolo (`vede()`, `puo()`), ma **è solo interfaccia**: ogni azione è
ricontrollata dalle funzioni qui sopra.

---

## 2. Blindatura

File `20261211090000_dextera_blindatura.sql`:

- Le funzioni `security definer` stanno nello schema **`interno`** (non esposto da PostgREST). In `public` resta una
  **funzione ponte** `security invoker` con lo stesso nome e gli stessi argomenti, che chiama quella di `interno`.
- I permessi `EXECUTE` dati di serie da Supabase alle funzioni nuove si tolgono e si ridanno solo a chi serve.
- Tabelle con RLS e senza regole: regola **`nessun_accesso_diretto`** (`using (false) with check (false)`).
- `dextera_conta` (senza account): al massimo 1000 dispositivi nuovi al giorno; dal file
  `20261213090000_dextera_conta_vera.sql` conta solo con l'intestazione `Origin` dell'app (poi anche dei domini degli
  enti, `20270113090000_dextera_conta_domini.sql`). L'intestazione `Origin` si può falsificare fuori dal browser:
  è un filtro contro le prove, non una protezione.
- Regola per i file nuovi: una funzione `security definer` va scritta in `interno` con la funzione ponte, oppure va
  rieseguita la blindatura.

Altre regole del database (da `CLAUDE.md`, «Privacy (GDPR) e sicurezza»):

- `profiles`: colonne leggibili limitate (grant per colonna), viste `security_invoker`, profilo completo con
  `my_profile()`.
- Grant per colonna sugli `update` (es. `dextera_anagrafica`): per questo l'app non usa `upsert` su quelle tabelle.
- Nelle regole `(select auth.uid())` invece di `auth.uid()`.

---

## 3. Validazione degli input

### Sul server (vale anche se l'app è manomessa)

- `check` sulle colonne (regex di id, lunghezze, formati di immagine `data:image/…;base64`, domini DNS).
- Trigger di pulizia e limiti: per esempio `dextera_eventi` (5000 righe al giorno, date non oltre 30 giorni, futuro →
  adesso, `ente` azzerato se la persona non è in `dextera_ente_membri` di quell'ente: `20270302090000_dextera_eventi_ente_membri.sql`), `dextera_azioni` (400 in 24 ore), `dextera_notifiche` (200 dall'app in 24 ore), `dextera_visti` (3000 a testa).
- Struttura del corso: `private.nodo_campi` (campi ammessi per tipo) e `private.nodo_valido` (controlli), riscritte da più
  file.
- `private.senza_html(p)` (`20270211090000_dextera_schede.sql`): rifiuta `<` seguito da lettera, `/`, `!`, `?`.
  Usata per schede, strategie, domande e campi dei quesiti.
- Pacchetti: `private.pacchetto_valido` ricontrolla la forma del manifesto e l'elenco dei motori
  (`20261221090000_dextera_pacchetti.sql` e successivi, fino a `20270227090000_dextera_giochi_luiss.sql`).
- Link della vetrina: solo `https` (`private.nodo_valido`, stessa regex `LINK_RE` di `js/path.js` e
  `admin/struttura.js`).

### Nel client

- `js/pacchetto.js`: validatore unico dei pacchetti (app, gestionale, `node --test docs/pacchetti.test.mjs`). Un motore
  sconosciuto fa ignorare il pacchetto. Le immagini si scaricano con controllo sha256.
- Moduli del gestionale con controlli prima del salvataggio (es. `parseRule`, controlli delle schede e dei quesiti).
- Il client non è una protezione: serve a dare errori chiari prima del server.

---

## 4. XSS

- `esc()` in `js/util.js` sostituisce `& < > " '`. Tutto il testo che arriva da utenti, server o pacchetti passa da `esc()`
  prima di finire in `innerHTML`.
- `md()` in `js/studia-testo.js`: formato semplice (titoli, elenchi, grassetto, corsivo). Ogni riga passa da `esc()`;
  niente HTML e niente link.
- Link esterni: `extA()` in `js/path.js` usa `esc()` sull'indirizzo e `rel="noopener noreferrer"`; `linkHtml()` accetta solo
  indirizzi che passano `LINK_RE` (https).
- Id messi in un filtro `.or()` passano dalla regex `UUID` in `js/social.js`.
- TODO / DA VERIFICARE: non c'è un controllo automatico che **ogni** `innerHTML` usi `esc()`. È una regola di scrittura,
  non uno strumento.

---

## 5. Content-Security-Policy

Le CSP sono in `<meta http-equiv="Content-Security-Policy">` (GitHub Pages non permette intestazioni HTTP proprie).

| Pagina | Punti principali |
|---|---|
| `index.html` | `script-src 'self'` + Turnstile; `connect-src` solo il progetto Supabase; `frame-src` Turnstile, `'self'`, `youtube-nocookie.com`; `manifest-src` anche Supabase (manifest degli enti); `object-src 'none'`; `base-uri 'self'`; `form-action 'self'` |
| `admin/index.html` | come sopra senza `wss`; `form-action 'none'` |
| `revisione/index.html` | `frame-src` solo Turnstile |
| `atlante/index.html` | nessuna rete esterna; `script-src` con l'impronta sha256 della mappa degli import e `'wasm-unsafe-eval'` |
| `verifica/index.html`, `privacy.html`, `termini.html` | solo `'self'` (verifica: più Supabase in `connect-src`) |
| `gioco/index.html` | `default-src 'none'`, `connect-src 'none'`, script e stili in linea permessi (servono al gioco nel sandbox) |

Limiti noti:

- `style-src 'unsafe-inline'` in tutte le pagine.
- Con un `<meta>` non si possono usare `frame-ancestors`, `X-Frame-Options` né altre intestazioni (HSTS,
  `Referrer-Policy`). TODO / DA VERIFICARE: protezione dal clickjacking del gestionale; sui domini degli enti dipende
  dal server dell'ente (Plesk).

---

## 6. CSRF

Valutazione (non c'è un meccanismo CSRF dedicato):

- Le chiamate a Supabase usano il token nell'intestazione `Authorization: Bearer`, letto da `localStorage`
  (`dextera-auth`). Il browser **non** lo manda da solo da un altro sito, quindi il CSRF classico (basato sui cookie) non
  si applica.
- Il rischio si sposta sull'XSS: chi esegue codice nella pagina legge il token. Per questo contano `esc()` e la CSP.
- Webhook dei pagamenti (Edge Functions senza «Verify JWT»):
  - **Stripe**: firma `Stripe-Signature` verificata con HMAC SHA-256 e tolleranza 5 minuti (`verifySignature()` in
    `supabase/functions/_shared/stripe.ts`); due segreti (account di Dextera e account collegati).
  - **PayPal** (`dextera-paypal-webhook?ente=<id>`): la firma si fa verificare a PayPal
    (`/v1/notifications/verify-webhook-signature`) con le credenziali e il `webhook_id` dell'ente; se non è `SUCCESS`
    → 400.
  - **Satispay** (`dextera-satispay-webhook?ente=…&payment_id=…`): l'avviso non è firmato; la funzione non si fida e
    **rilegge il pagamento** da Satispay con la chiave dell'ente.
- Gli eventi di pagamento passano tutti da `dextera_stripe_evento` (solo `service_role`), che si può ricevere più volte.
- TODO / DA VERIFICARE: PayPal e Satispay non sono mai stati provati con i servizi veri (vedi `CLAUDE.md`, «Prove da fare»).

---

## 7. Anti-robot (Turnstile)

- `js/captcha.js`: `captcha()` carica la libreria di Cloudflare la prima volta e chiede un **gettone nuovo** per ogni
  chiamata di Supabase Auth con email (accesso, registrazione, password dimenticata, reinvio, verifica della password).
- In locale (`localhost`, `127.0.0.1`) usa la chiave di prova di Cloudflare.
- La chiave del sito è pubblica (`TURNSTILE_KEY` in `js/config.js`); la chiave segreta è solo nel pannello di Supabase.
- Ogni dominio di un ente va aggiunto fra gli hostname del widget.

---

## 8. Domini personalizzati

Dettagli in [`multi-tenancy-domains.md`](multi-tenancy-domains.md#7-domini-propri). In breve:

- **CORS limitato**: `corsEnte()` ammette solo l'origine di `APP_URL`, `http://localhost`/`127.0.0.1` e i domini `https`
  che `dextera_ente_dominio` riconosce come enti validi.
- **Ritorno dopo il pagamento**: `ritornoBase()` accetta solo indirizzi che iniziano con `APP_URL`, il server locale o
  l'origine ammessa; tiene solo origine e percorso.
- `dominio` dell'ente: regex di nome DNS, unico (`20270106090000_dextera_enti_marchio.sql`).
- Manifest: `dextera-manifest` valida il dominio con una regex e serve solo immagini `data:image/(png|jpeg)`.
- Ogni dominio ha la sua origine: sessione, dati locali e service worker separati.

Valutazione:

- L'ammissione di `http://localhost` vale anche in produzione. Il token non parte da solo, quindi il rischio è basso,
  ma va tenuto presente. TODO / DA VERIFICARE se toglierlo in produzione.
- La copia del sito sul dominio dell'ente può restare indietro rispetto a `main` (successo nel dicembre 2026):
  anche le correzioni di sicurezza arrivano in ritardo.

---

## 9. Dati personali e minori

- **Immagini per ricordare** (v0.276.0): testo personale in `dextera_immagini`, RLS solo sulla persona (nessuno staff, nemmeno i
  super amministratori dall'app); il testo non entra mai nel registro delle risposte (`dextera_eventi`, leggibile dallo staff dell'ente):
  lì va solo «scritta / modificata / cancellata». In «Scarica i miei dati» e cancellato con l'account. Informativa del 19/12/2026.
- **Giorni e ora di studio** (v0.277.0): in `dextera_ritmo`, RLS solo sulla persona; in «Scarica i miei dati» e cancellati con
  l'account. Promemoria solo dentro l'app (nessuna notifica push, nessun servizio esterno). Informativa del 20/12/2026 (`PRIVACY_V`).

- **Età**: la registrazione, «Scegli la tua password» e la schermata dei termini chiedono la spunta «ho almeno 14 anni»
  (`js/gate.js`). Con Google c'è l'avviso sopra il pulsante e poi la schermata dei termini. Non c'è una verifica
  dell'età reale.
- **Informativa versionata**: `PRIVACY_V` e `TERMS_V` in `js/account.js` = le date stampate in `privacy.html` e
  `termini.html`. L'accettazione va nei metadati dell'utente: `dx_privacy_v`, `dx_terms_v`, `dx_privacy_at`
  (`acceptTerms()`). Se non coincidono (`needTerms()`), `showTerms()` chiede di nuovo la spunta; senza, si esce.
  Quando cambia una delle due pagine si aggiornano **la data nella pagina e la costante**.
- **Scarica i miei dati**: Impostazioni → Privacy e dati (`myData()` in `js/account.js`): dati del dispositivo e del
  server in JSON (il calendario senza i link delle live).
- **Cancellazione in due tempi** (`20261119120000_cancellazione_ripristino.sql`): `delete_my_account()` segna
  `deleted_at`, blocca l'accesso e chiude le sessioni; dopo **30 giorni** `admin.pulisci_cancellati()` (pg_cron) cancella
  `auth.users` e a cascata il resto.
- **Registro delle risposte**: dopo **1 anno** senza attività `private.anonimizza_inattivi()` (pg_cron 03:05 UTC) sposta
  gli eventi in `dextera_eventi_anon` (id a caso, solo il giorno, testi scritti tolti); un trigger lo fa anche prima
  della cancellazione dell'account (`20270217090000_dextera_eventi_anon.sql`).
- **Strumenti di terzi**: regola in `CLAUDE.md` (v0.222.0): niente script, iframe, pixel o font di terzi senza un tocco
  esplicito e una riga nel punto 6 di `privacy.html`. Il lettore di YouTube (`youtube-nocookie.com`) si carica solo dopo
  «Guarda il video»; Turnstile è dichiarato nell'informativa. TODO / DA VERIFICARE: l'anteprima dei video nel gestionale
  (solo staff) carica il lettore subito.
- **Statistiche anonime** (`js/uso.js`): una volta al giorno, spegnibili da Impostazioni; niente da localhost né con
  `navigator.webdriver`.
- **Dati personali nell'ente**: email, matricola e anagrafica solo con `private.ente_dati_personali`.
- Dati su Supabase in UE (Parigi), da `privacy.html`.

---

## 10. Segreti

Solo per **nome**, mai per valore. Si salvano tra i segreti delle Edge Functions nel pannello di Supabase.

| Nome | Usato da |
|---|---|
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | dati da Supabase alle funzioni |
| `APP_URL` (facoltativo) | indirizzo dell'app per CORS e ritorni |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | pagamenti Stripe di Dextera |
| `STRIPE_CONNECT_CLIENT_ID`, `STRIPE_CONNECT_WEBHOOK_SECRET` | Stripe Connect degli enti |
| `PAYPAL_CHIAVE` | chiave AES-GCM che cifra il Secret PayPal e la chiave privata Satispay degli enti |

- Le funzioni leggono i segreti con `env('…')` (alias di `Deno.env.get`).
- La chiave segreta di Stripe sceglie la modalità: `sk_test_…` = prova, `sk_live_…` = vero; la funzione rifiuta se non
  coincide con l'interruttore del gestionale (hint `dextera_stripe_modalita`).
- Il Secret PayPal e la chiave privata Satispay dell'ente stanno cifrati in tabelle dello schema `private`, non leggibili
  dall'API. Se `PAYPAL_CHIAVE` cambia, ogni ente deve ricollegare PayPal e Satispay.
- `js/config.js` contiene solo indirizzo del progetto, chiave pubblica e chiave del sito Turnstile (pubbliche per natura).
- `js/errori.js` oscura token, chiavi ed email nei registri (`oscura()`).

---

## 11. Giochi HTML dei pacchetti

- Solo gli amministratori caricano pacchetti (anche i giochi HTML).
- `js/giocohtml.js` apre `gioco/index.html` (stessa origine, servita offline) e lì il codice del pacchetto gira in un
  **iframe `sandbox="allow-scripts"`** scritto con `srcdoc` (`gioco/gioco.js`): origine opaca, niente accesso a account,
  `localStorage`, cookie o pagina dell'app; `referrerpolicy="no-referrer"`.
- La CSP di `gioco/index.html` vieta la rete (`connect-src 'none'`) e altri frame.
- L'app accetta solo messaggi dalla finestra del gioco e dalla stessa origine (`e.source`, `e.origin`) e conta XP e
  maestria con le sue regole.
- Valutazione: il codice del gioco può falsificare il proprio punteggio (come tutti i punteggi, calcolati sul
  dispositivo).

---

## 12. TODO / DA VERIFICARE (riepilogo)

1. Clickjacking: nessun `frame-ancestors` possibile con GitHub Pages; valutare un controllo in JavaScript nel gestionale.
2. `http://localhost` ammesso da `corsHeaders()` anche in produzione.
3. ~~`dextera_eventi.ente` scritto dal client: le statistiche per ente possono ricevere eventi etichettati da non membri.~~
   Corretto (19/12/2026) da `20270302090000_dextera_eventi_ente_membri.sql`: il trigger azzera l'ente dei non membri, una
   pulizia una volta lo toglie agli eventi già salvati (anche agli anonimi, non più riconducibili), e
   `dextera_eventi_statistiche` conta gli eventi personali solo di chi è oggi membro dell'ente. Prova:
   `tests/sql/eventi-ente.test.mjs` (`make test-sql`). Applicato sul server dall'autore il 19/12/2026.
4. Nessun limite di tentativi su `dextera_ente_entra` (codice dell'ente).
5. Sui domini degli enti intestazioni HTTP, certificato e aggiornamento della copia dipendono dal provider.
6. PayPal e Satispay mai provati con i servizi veri.
7. Nessun controllo automatico che ogni `innerHTML` passi da `esc()`.
8. Protezione dalle password trapelate di Supabase non attiva (solo piano a pagamento, da `CLAUDE.md`).
