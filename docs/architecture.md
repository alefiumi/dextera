# Architettura di Dextera

Documento tecnico per chi lavora sul codice. Lo stato del progetto, le decisioni e la storia dei rilasci stanno in
`CLAUDE.md`; qui c'è solo il «come è fatto». Dove `CLAUDE.md` e la specifica differiscono, vale la specifica.

Documenti collegati:
- `docs/errori.md`: gestione degli errori (contratto, codici, componente).
- `docs/pacchetti.md`: pacchetti di contenuto (formato, motori, archivi).
- `docs/universo.md`: catalogo delle galassie, enti, offerte.
- `docs/dex/`: la mascotte DEX e DexAtlante.
- `docs/operations-runbook.md`: pubblicazione, segreti, nuovo ente, problemi e rollback.
- `docs/testing.md`: prove automatiche e lacune.
- Fratelli scritti a parte: `docs/database.md`, `docs/api.md`, `docs/multi-tenancy-domains.md`, `docs/gamification.md`,
  `docs/security-privacy.md`.

## 1. Stack reale

- **Sito statico** su GitHub Pages, ramo `main`, cartella radice. Niente `package.json`, niente framework, niente build:
  HTML, CSS e moduli ES (`js/*.js`) serviti così come sono.
- **Librerie di terzi copiate nel repository** (nessun npm a runtime):
  - `vendor/supabase.js`: supabase-js in formato UMD (licenza in `vendor/LICENSE-supabase.txt`). Si carica solo se serve
    (sessione presente o accesso aperto).
  - `atlante/vendor/`: three.js (`three.module.js`, `three.core.js`, `addons/`).
  - `vendor/katex/`: formule (solo dentro `.tex`, `js/formule.js`).
  - `vendor/lottie/`: animazioni Lottie di DEX (`js/dex-immagini.js`).
- **Service worker** `sw.js`: copia offline dell'app e dei contenuti. Cache solo con prefisso `dextera-`:
  `dextera-app-<APP_VERSION>`, `dextera-content-<versione>`, `dextera-3d-<MODEL_VERSION>`. Altre cache dell'app (audio,
  pacchetti, immagini di DEX) le apre il codice dell'app, sempre con il prefisso `dextera-`.
- **Supabase** (stesso progetto e stessi account di BodyMania):
  - Auth: email e password, Google, verifica in due passaggi (TOTP) per gli amministratori.
  - Postgres con RLS su ogni tabella. Le funzioni `security definer` stanno nello schema `interno`, con una funzione ponte
    in `public` (vedi «Blindatura» in `CLAUDE.md`). 110 file in `supabase/migrations/`, applicati a mano dall'autore.
  - Storage: archivi per documenti, pacchetti e immagini di DEX.
  - Edge Functions in Deno: `supabase/functions/` (11 funzioni più `_shared/`).
- **Pagamenti**: Stripe (Checkout e Connect), PayPal e Satispay degli enti, solo dalle Edge Functions.
- **Anti-robot**: Cloudflare Turnstile (`js/captcha.js`) sulle chiamate di Auth con email.
- **Configurazione del browser**: `js/config.js` contiene solo l'indirizzo del progetto Supabase e la chiave pubblica.

## 2. Confini

```
                         stessa origine (alefiumi.github.io) — oppure dominio dell'ente
 ┌───────────────────────────────────────────────────────────────────────────────────────────┐
 │  index.html  (app dello studente, PWA)                                                     │
 │     js/*.js ── content/*.json (offline) ── sw.js (cache dextera-*)                         │
 │     ├─ iframe atlante/index.html   (DexAtlante 3D, three.js, messaggi postMessage)         │
 │     └─ finestra gioco/index.html   (giochi HTML dei pacchetti, iframe sandbox="allow-scripts")│
 │  admin/      gestionale (super, amministratori, segreteria, staff degli enti, docenti)     │
 │  revisione/  pagina dei docenti revisori (legge testi/)                                    │
 │  verifica/   verifica pubblica degli attestati (codice o QR)                               │
 │  privacy.html, termini.html                                                                │
 └──────────────┬───────────────────────────────────────────────┬────────────────────────────┘
                │ supabase-js (chiave pubblica + RLS)            │ functions.invoke / fetch
        ┌───────▼────────────┐                         ┌────────▼──────────────────────┐
        │ Supabase Auth       │                         │ Edge Functions (Deno)          │
        │ Postgres (RLS,      │◄──── rpc con il token ──┤ dextera-stripe-*, -paypal-*,   │
        │  schema interno)    │      o service_role     │ -satispay-*, -admin-account,   │
        │ Storage             │                         │ -manifest                      │
        └─────────────────────┘                         └────────┬──────────────────────┘
                                                                 │ REST
                                                   Stripe · PayPal · Satispay · Auth admin
```

- **App** (`index.html`): tutto il gioco, il percorso e il profilo. Funziona anche senza account e senza rete.
- **Gestionale** (`admin/`): pagina a sé, non è nella copia offline né in `APP_FILES`. Usa la stessa sessione dell'app
  (`dextera-auth`). Il menu dipende dal ruolo; il controllo vero è sul server (funzioni `dextera_admin_*`, `private.solo_*`).
- **Revisione** (`revisione/`) e **verifica** (`verifica/`): pagine a sé, fuori dalla copia offline.
- **DexAtlante 3D** (`atlante/`): pagina a sé in un iframe (`showAtlas()` in `js/ui.js`). Dialoga con l'app con messaggi
  (`type: 'game' | 'show' | 'corso' | 'scegli' …`). XP e salvataggio restano nell'app.
- **Giochi HTML** (`gioco/`): pagina senza rete; il codice del pacchetto gira in un iframe interno con
  `sandbox="allow-scripts"` (origine opaca). `js/giocohtml.js` apre la finestra e passa solo i messaggi permessi.
- **Edge Functions**: tutto ciò che vuole un segreto (chiavi di Stripe, chiave di servizio, cifratura dei conti PayPal e
  Satispay) o che chiama servizi esterni. La chiave `service_role` vive solo lì, come segreto.

### Stessa origine di BodyMania

Su `alefiumi.github.io` Dextera e BodyMania condividono localStorage, sessionStorage e Cache Storage. Regola fissa:
- chiavi di memoria e cache solo con prefisso `dextera-` (mai `bodymania-…` né `bm-…`);
- il service worker cancella solo cache `dextera-…`;
- sessione Supabase in `dextera-auth` (`storageKey` in `js/account.js`), non nella chiave predefinita.

Sui domini degli enti (es. `edu.aba2020.it`) l'app è per il browser un'altra origine, con dati e installazione separati.

## 3. Mappa dei moduli di `js/`

Una riga per modulo. I nomi delle funzioni citate sono nel codice.

**Avvio, stato e infrastruttura**
- `main.js`: avvio; collega moduli, eventi e ganci; chiama `loadContent()` e la sincronizzazione.
- `gate.js`: schermata di avvio, accesso, registrazione, informativa e termini, scelta della password.
- `content.js`: carica i JSON di `content/` e applica correzioni, struttura, regole, pacchetti.
- `state.js`: stato condiviso `app` e `S`, salvataggio in `dextera-v1`, intestazione.
- `util.js`: piccoli aiuti (`$`, `esc`, `toast`, `notify`, `ding`).
- `config.js`: indirizzo e chiave pubblica di Supabase.
- `install.js`: installazione, stato della copia offline, versione dell'app.
- `tema.js`: tema chiaro o scuro prima del disegno.
- `nomi.js`: nomi a tema in un solo punto.
- `errori.js`, `errori-ui.js`: errori normalizzati e loro componente (vedi `docs/errori.md`).
- `uso.js`: conteggio anonimo dei dispositivi.
- `captcha.js`: Turnstile.
- `guida.js`, `tour.js`: fumetti della guida e tour dell'app.

**Account e server**
- `account.js`: Supabase Auth, sincronizzazione con coda locale, «Scarica i miei dati», controllo dei termini.
- `correzioni.js`: correzioni dei docenti pubblicate (`dextera_correzioni`).
- `regole.js`: regole numeriche pubblicate dal gestionale (`dextera_regole`).
- `struttura.js`: bozza della struttura pubblicata (righe dei nodi, catalogo, domande, casi).
- `eventi.js`: registro delle risposte e delle azioni (coda `dextera-eventi`).
- `enti.js`, `marchio.js`: enti, dominio proprio, marchio e icone dell'app.
- `sblocchi.js`: sistemi a pagamento sbloccati.
- `notifiche.js`: campanella e notifiche.
- `anagrafica.js`, `classi.js`, `iscrizioni.js`, `documenti.js`, `acquisti.js`: dati personali, classi, iscrizioni e
  pagamenti, documenti e attestati, acquisto immediato.
- `ricevuta.js`, `attestato.js`, `qr.js`: PDF e QR scritti a mano.

**Percorso e studio**
- `percorso.js`: regole del percorso (passi, satelliti, ripasso, esami, percorsi, XP per percorso).
- `path.js`: scheda Universo/Galassia, schede dei satelliti, vetrina.
- `mappa-disegno.js`, `mapnav.js`: disegno della mappa e navigazione (zoom, pizzico).
- `lezione.js`: lezioni, quiz, ripasso, esame del pianeta, caso clinico.
- `ammissione.js`, `simulazione.js`: prove intere stile test d'ammissione.
- `calendario.js`, `frequenza.js`: lezioni dal vivo, sblocco per data, frequenza.
- `carosello.js`, `video.js`, `reel.js`, `sondaggio.js`: «Leggi e guarda», video, reel, domande Likert e aperte.
- `studia.js`, `studia-testo.js`: contenuti di Studia e formato dei testi.
- `segnala.js`: segnalazioni di errore.

**Giochi e figura**
- `figure.js`, `shapes.js`, `explore.js`, `ui.js`: figura 2D, forme, atlante 2D, schede e clic.
- `game.js`, `puzzle.js`: Palestra e puzzle.
- `pacchetto.js`, `pacchetti.js`, `giocohtml.js`: validatore e caricamento dei pacchetti, giochi HTML.
- `giochi.js`, `stimolo.js`, `calcolo.js`, `leggigrafico.js`, `ordina.js`: giochi dei pacchetti (motori LUISS).
- `grafici.js`, `lavagna.js`, `ambiti.js`, `formule.js`: grafici SVG, lavagna, corsi con ambiti, KaTeX.

**Profilo, Flotta e gamification**
- `progress.js`, `competenze.js`: profilo, radar, sagoma.
- `badges.js`, `badge-dati.js`, `attivita.js`: badge e tipi di traguardo.
- `flotta.js`, `social.js`, `gruppi.js`, `tabellone.js`: casate, equipaggi, amici, bacheche, tabellone.
- `impostazioni.js`, `musica.js`, `logo.js`: impostazioni, musica, logo di avvio.

**DEX**
- `dex.js`, `dex-voce.js`, `dex-dialoghi.js`, `dex-battute.js`, `dex-rami.js`, `dex-anim.js`, `dex-immagini.js`:
  mascotte, battute, diramazioni, animazioni (vedi `docs/dex/`).

Il gestionale ha i suoi moduli in `admin/` (`admin.js` è il punto d'ingresso; `struttura.js`, `editor.js`, `enti.js`,
`permessi.js`, `pacchetti.js`, `iscrizioni.js`…). L'elenco ragionato dei moduli del gestionale è `TODO / DA VERIFICARE`.

## 4. Flussi principali

### 4.1 Avvio

1. `index.html` carica `js/main.js` (e `js/tema.js` per il tema).
2. Il service worker serve l'app dalla cache `dextera-app-<versione>`.
3. `gate.js` mostra la schermata di avvio. Con rete controlla un service worker nuovo (`reg.update()`, ricarica una volta).
4. `loadContent()` (`js/content.js`):
   - legge `content/index.json` e i file elencati;
   - chiede in parallelo al server, con un tempo massimo di 1,5 s: correzioni, regole, struttura, pacchetti, battute di DEX;
   - unisce i quesiti dei corsi a quiz (`mergeQuiz`);
   - applica la struttura pubblicata (`applyStruttura`), poi le regole (`applyRegole`);
   - senza rete usa le copie salvate (`dextera-correzioni`, `dextera-regole`, `dextera-struttura`…).
5. Con un account: `account.js` sincronizza; altrimenti l'app funziona solo in locale.

### 4.2 Offline-first e sincronizzazione

- Tutto si calcola sul telefono. I progressi stanno in `dextera-v1`.
- Partite, eventi, notifiche e altri dati vanno in code locali (`dextera-queue`, `dextera-eventi`…).
- `account.js` invia con `upsert` che ignora i doppioni. All'accesso unisce telefono e server tenendo il valore più alto
  (XP, maestria per voce; per la serie il giorno più recente).
- Se una tabella sul server manca (file SQL non ancora applicato), i dati restano in coda e l'app lo dice.
- Solo classifiche e funzioni sociali richiedono la rete.

### 4.3 Contenuti verificabili

```
testi/*.json  ──(python3 atlante/build/testi.py)──►  content/*.json  e  atlante/dati.json
  (dati con fonte e stato)                              (generati: mai correggerli a mano)
```

- I dati anatomici e i quesiti stanno in `testi/` con id stabile, fonte e stato di verifica.
- `testi.py` rifà `content/`, aumenta le `version` dei file cambiati e di `content/index.json`.
- Il Corso Standard ABA ha la fonte in `docs/corso-standard-aba/` (`atlante/build/importa_aba.py`).
- Le risposte dei docenti dal CSV della revisione: `atlante/build/importa_revisione.py`.

### 4.4 Struttura modificabile dal gestionale

```
gestionale (Struttura, Editor delle galassie)
      │ dextera_admin_nodo_salva …
      ▼
nodes (bozza) ──«Pubblica»──► releases (versioni numerate, non cambiano)
                                    │ dextera_struttura()  (anche senza account)
                                    ▼
                       app: js/struttura.js applica le righe sopra i file
                       file: atlante/build/importa_struttura.py --applica (riporta nel repository)
```

- Le righe hanno ambiti: `mappa`, un percorso, `catalogo`, `domande`, `casi`.
- «Torna a questa versione» crea una versione nuova uguale a una vecchia.
- Regole uguali in `applica()` di `js/struttura.js` e in `importa_struttura.py`: tenerle allineate.
- Stesso schema per le regole numeriche (`dextera_regole_bozza` → `dextera_regole`) e per le battute di DEX.

### 4.5 Pagamenti

L'app chiama una Edge Function (`dextera-stripe-checkout`, `dextera-paypal-checkout`, `dextera-satispay-checkout`) con il
token dello studente. La funzione controlla la rata con una RPC, crea il pagamento dal fornitore e torna con l'indirizzo.
I webhook (`dextera-*-webhook`) registrano l'esito con la chiave di servizio. Dettagli: `docs/api.md`
(`TODO / DA VERIFICARE` che esista e copra questo).

### 4.6 Enti e domini propri

- Sul dominio dell'ente, `js/enti.js` chiede `dextera_ente_dominio` (anche senza account) e mostra solo le galassie
  dell'ente; `js/marchio.js` applica marchio, titolo e icone.
- Il manifest dell'app installata sul dominio dell'ente lo dà la Edge Function `dextera-manifest`
  (dominio sconosciuto → manifest di Dextera).
- Dettagli in `docs/universo.md` e `docs/multi-tenancy-domains.md`.

## 5. Punti delicati

- `APP_VERSION` in `sw.js` va aumentata a ogni file dell'app cambiato, altrimenti chi ha l'app installata resta alla
  versione vecchia (vedi `docs/operations-runbook.md`).
- I punteggi si calcolano sul dispositivo: sono falsificabili (accettato).
- Niente strumenti di terzi (script, iframe, pixel) senza un tocco esplicito e una riga nel punto 6 di `privacy.html`.
- Funzioni `security definer` nuove: in `interno` con ponte in `public`, oppure rieseguire la blindatura.
- `TODO / DA VERIFICARE`: un diagramma delle dipendenze fra i moduli di `js/` (gli import circolari sono evitati con
  eventi del DOM, es. `dextera-notifica`, `dextera-ebadge`; non c'è un elenco completo).
