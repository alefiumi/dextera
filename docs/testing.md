# Prove (testing)

Come si prova Dextera, cosa c'è nel repository e cosa manca. Le prove che servono solo sull'app vera (telefono, Stripe,
PayPal, Satispay veri) sono elencate in `CLAUDE.md`, «Prove da fare».

Documenti collegati: `docs/architecture.md`, `docs/operations-runbook.md`, `docs/errori.md`, `docs/pacchetti.md`;
fratelli `docs/database.md`, `docs/multi-tenancy-domains.md`, `docs/security-privacy.md`.

## 1. Strategia

- **Unità** (Node, `node --test`): logica senza DOM, in moduli che girano anche in Node (`js/errori.js`,
  `js/pacchetto.js`, motori dei giochi).
- **Integrazione** (Node e Deno): pezzi che parlano fra loro con il server finto (errori di Supabase, Edge Functions con
  `fetch` finto).
- **Contenuti**: validatore dei pacchetti e motori dei giochi su dati veri (`docs/`).
- **End-to-end** (Chrome headless via DevTools Protocol, senza Puppeteer): il componente del gestionale con i pacchetti veri.
- **SQL e RLS** (PGlite) e **prove dell'app nel browser con un Supabase finto**: esistono, ma **fuori dal repository**
  (vedi 4).
- Regola di sempre: un'Edge Function separa `index.ts` (solo `Deno.serve`) da `handler.ts` (logica con `env` e `fetch`
  passati come argomenti), così si prova senza rete.

## 2. In locale

Requisiti: Node 20 o più (`./setup.sh --check`), Python 3 per il server delle prove e2e; Deno e Chrome facoltativi
(senza, le loro prove si saltano e lo dicono).

| Comando | Cosa lancia |
|---|---|
| `make` o `make help` | l'elenco dei target |
| `make test` | `test-unit`, `test-integration` (con Deno se c'è), `test-contenuti`, `test-e2e` |
| `make test-unit` | `tests/unit/*.test.mjs` |
| `make test-integration` | `tests/integration/*.test.mjs`, poi `test-edge` se c'è Deno |
| `make test-contenuti` | `docs/pacchetti.test.mjs`, `docs/giochi-luiss/*.test.mjs` |
| `make test-sql` | `tests/sql/*.test.mjs` (PGlite con tutte le migrazioni; si saltano senza `PGLITE_DIR`) |
| `make test-edge` | `tests/integration/edge-errori.test.ts`, `supabase/functions/_shared/paypal.test.ts`, `_shared/satispay.test.ts` |
| `make test-e2e` | `tests/e2e/pacchetto.e2e.mjs` (Chrome; `CHROME=percorso` per indicarlo) |
| `make test-errors` | solo le prove della gestione degli errori |

Ogni target esce con un codice diverso da 0 se una prova fallisce.

Prove nel repository **non lanciate da `make`** (da aggiungere al Makefile: `TODO / DA VERIFICARE` se è voluto):
- `deno test supabase/functions/dextera-manifest/handler.test.ts` (manifest e icone del dominio dell'ente);
- `node --test docs/dex/voce.test.mjs` (regole delle battute di DEX).

Controlli a mano utili prima di un commit:
- `node --check <file>.js` su ogni file JS cambiato;
- `python3 atlante/build/testi.py` se cambia `testi/` (controlla id, figure, casi, percorsi);
- l'app nel browser con `python3 -m http.server` (mai `npx serve`, vedi il runbook).

## 3. CI

**Non c'è CI**: nessuna cartella `.github/`, nessun workflow. Le prove si lanciano solo a mano.

`TODO / DA VERIFICARE`: un workflow (per esempio GitHub Actions) con Node 20, Deno e Chrome che lanci `make test` sui
push e sulle pull request, più un controllo che `APP_VERSION` in `sw.js` salga quando cambiano file dell'app.

## 4. Fixture e prove fuori dal repository

### 4.1 Nel repository
- `tests/helpers/schema.mjs`: controllo minimo di JSON Schema (il sottoinsieme di `docs/errori.schema.json`).
- `tests/unit/mente.test.mjs`, `tests/unit/immagini.test.mjs`: «capire prima di memorizzare» (quando si chiede il passo a mente,
  autovalutazione, immagine sul dispositivo e sincronizzazione con un Supabase finto).
- `tests/sql/capire-memorizzare.test.mjs` (PGlite, `make test-sql`): `dr` e `ricordare` controllati; `dextera_immagini` letta e cambiata
  solo dalla persona (non da un altro studente, non da un amministratore, non da anonimo), cancellata con l'account.
- `tests/unit/ritmo.test.mjs`: giorni e ora di studio (prossimo promemoria, promemoria dovuto oggi, satelliti accesi nella settimana).
- `tests/sql/ritmo.test.mjs` (PGlite, `make test-sql`): `dextera_ritmo` letta e cambiata solo dalla persona, valori controllati,
  cancellata con l'account. Prova nel browser (fuori dal repository, rilanciabile): `senza-docente/ritmo.mjs` nella cartella delle note
  della sessione `local_179cbc13-…` (`node ritmo.mjs <cartella di Dextera> <cartella screenshot>`, finto Supabase, 375×812 e 1280×800).
- `tests/e2e/pagina-pacchetti.html`: pagina che carica il componente dei pacchetti del gestionale per la prova e2e.
- `docs/giochi-luiss/pacchetti/*.zip` (e le cartelle): pacchetti veri dei giochi LUISS, usati dall'e2e e dalle prove dei
  motori.
- Le Edge Functions si provano con `env` e `fetch` finti scritti nel file di prova (es. `finto()` in
  `dextera-manifest/handler.test.ts`).

### 4.2 Fuori dal repository (lacuna)
Quasi tutte le prove scritte finora **non sono nel repository**: stanno nelle note delle sessioni di lavoro dell'AI
(`CLAUDE.md` le cita per nome: `*_rls.mjs` con PGlite, `*.mjs` con Chrome headless e un Supabase finto, `stripe_fn.ts`,
`account_fn.ts`…). Per esempio: `enti_rls.mjs`, `enti_solo_rls.mjs`, `enti_offerta_rls.mjs`, `ruoli_rls.mjs`,
`permessi_rls.mjs`, `permessi_corso_rls.mjs`, `gestionale_menu.mjs`, `enti_vetrina.mjs`.

Conseguenze:
- nessuno può rilanciarle da un clone del repository;
- le regole RLS e i permessi (il controllo vero della sicurezza) non hanno prove automatiche nel repository;
- non c'è uno schema `auth` finto né un caricatore delle 110 migrazioni in PGlite nel repository.

Primo passo fatto (19/12/2026): `tests/sql/carica.mjs` (schema `auth`, `storage` e ruoli finti, applica tutte le migrazioni
in PGlite in circa 2 s; `come(db, uid, f)` esegue come un iscritto) e `tests/sql/eventi-ente.test.mjs` (isolamento fra
enti nel registro delle risposte), lanciati da `make test-sql`. PGlite non è nel repository: `PGLITE_DIR=<cartella con
node_modules/@electric-sql/pglite>` (per esempio `npm i @electric-sql/pglite` in una cartella fuori dal repository); senza,
le prove si saltano.

`TODO / DA VERIFICARE`: portare in `tests/sql/` le altre prove PGlite delle note delle sessioni, e (es. `tests/browser/`) l'impianto Chrome con il Supabase finto; aggiungere
`@electric-sql/pglite` come dipendenza di sviluppo documentata (oggi non c'è `package.json`).

## 5. Test obbligatori

Ogni modifica che tocca enti, domini o permessi deve avere le sue prove. Stato attuale:

### 5.1 Isolamento fra enti
Cosa deve valere: lo staff di un ente vede e cambia solo dati del suo ente (studenti, classi, galassie, badge, casate,
offerte, pagamenti, eventi); un membro vede solo le galassie dei suoi enti; mondi separati in classifiche e Flotta.

Nel repository:
- `supabase/functions/_shared/paypal.test.ts` e `satispay.test.ts`: credenziali cifrate legate all'ente (non si
  decifrano con l'id di un altro ente), ente scollegato o sconosciuto, pagamento sul conto dell'ente giusto.
- `tests/sql/sblocco.test.mjs` (`make test-sql`, v0.272.0): il referente di un ente non legge né cambia offerte e classi di un
  altro ente né le offerte di Dextera; permessi di segreteria (con aal2), super, docente, studente, anonimo.

Manca (`TODO / DA VERIFICARE`):
- prove RLS sulle funzioni `dextera_ente_*` e sulle regole `private.ente_puo`, `private.solo_ente`,
  `private.con_ente`, `interno.si_vedono`, `private.mondo` (esistono solo fuori dal repository: `enti_rls.mjs`,
  `mondi_rls.mjs`, `c2_rls.mjs`…);
- prova che `dextera_eventi_persona` con `p.ente` non dia eventi di altri enti;
- prova dell'app che `galassieEnte()` / `vistaEnte()` (`js/enti.js`) filtrino le galassie (oggi `enti_solo.mjs`, fuori).

### 5.2 Domini propri e ripiego
Cosa deve valere: un dominio noto dà marchio, galassie e manifest dell'ente; un dominio sconosciuto, o il server senza
il file SQL, torna a Dextera senza errori.

Nel repository:
- `supabase/functions/dextera-manifest/handler.test.ts`: manifest dell'ente con e senza «con Dextera», dominio
  sconosciuto o file SQL mancante → manifest di Dextera, icone con ripiego, richieste non valide. **Non è in `make`.**
- `supabase/functions/_shared/satispay.test.ts` («dominio dell'ente»): CORS e ritorno sul dominio dell'ente, dominio
  sconosciuto rifiutato (usa `corsEnte()` di `_shared/stripe.ts`).

Manca (`TODO / DA VERIFICARE`):
- prova diretta di `corsEnte()` e `ritornoBase()` per Stripe e PayPal;
- prova SQL di `dextera_ente_dominio` (ente archiviato o scaduto, maiuscole, dominio vuoto);
- prova dell'app sul dominio: classe `dexattesa` tolta anche senza risposta (8 s), `js/marchio.js` con marchio salvato
  e senza, nessuna galassia senza account con `gratis_ospiti` falso.

### 5.3 Permessi per ruolo
Cosa deve valere: super, amministratore, segreteria (con la verifica in due passaggi), revisore, staff dell'ente
(referente, amministrazione, LDM, collaboratore, docente, ruoli nuovi) e studente vedono e fanno solo ciò che il ruolo
permette, **sul server**; il menu del gestionale è solo comodità.

Nel repository:
- `tests/integration/supabase-errori.test.mjs` e `tests/unit/errori.test.mjs`: gli hint dei rifiuti (es.
  `dextera_admin`, `dextera_superadmin`, `dextera_mfa`) diventano messaggi chiari. Non provano il permesso in sé.
- `supabase/functions/_shared/satispay.test.ts` («collega: … permesso …»): la funzione rifiuta chi non ha il permesso
  dei pagamenti, con il server finto.
- `tests/sql/sblocco.test.mjs`: «Come si aprono i satelliti» (super, segreteria con e senza aal2, referente, docente, studente,
  anonimo) e `tests/unit/sblocco.test.mjs` (regola del satellite precedente, precedenza delle fonti).

Manca (`TODO / DA VERIFICARE`):
- prove RLS di `private.solo_admin`, `private.solo_superadmin`, `private.solo_segreteria`, `private.e_admin` con `aal1`
  e `aal2`, `private.ente_ruolo_puo`, `private.corso_*`, `dextera_corso_permessi` (oggi `superadmin_rls.mjs`,
  `ruoli_rls.mjs`, `permessi_corso_rls.mjs`, `editor_rls.mjs`, fuori);
- prova che ogni funzione `security definer` stia in `interno` con il ponte in `public` (oggi `blind_rls.mjs`, fuori);
- prova di `dextera-admin-account` (ruolo `admin` solo dal super; oggi `account_fn.ts`, fuori);
- prova del menu per ruolo del gestionale (`vede()`, `sezioniEnte()`; oggi `gestionale_menu.mjs`, fuori).

## 6. Cosa non si prova in automatico

- Telefoni veri (tocco, Safari, app installata su iPhone), lettori di schermo veri.
- Stripe, PayPal e Satispay veri; Google vero; email vere.
- La copia offline nel pannello del browser integrato (il service worker non si registra lì).
- I testi anatomici e i quesiti: li verificano i docenti dalla pagina `revisione/`.
