# Dextera – il percorso dell'anatomia

App web per studiare l'anatomia muscolo-scheletrica, la neuroanatomia, il cuore e i vasi e l'apparato respiratorio, con un
percorso guidato a forma di universo (galassia → sistema → pianeta → satellite → passi). Prepara anche agli esami del
percorso MCB (Massaggiatore e Capo Bagnino) e al test d'ingresso di Medicina UCBM.

**Usala qui:** https://alefiumi.github.io/dextera

> ⚠️ Fase **alpha**. I testi anatomici e clinici sono in gran parte scritti con l'aiuto dell'intelligenza artificiale e sono
> in corso di verifica da parte di docenti: non sono una fonte validata e non sostituiscono libri di testo, docenti o il parere
> di un professionista sanitario.

## Cosa c'è dentro

- **Universo**: percorso guidato con lezioni brevi, ripasso a intervalli, esame del pianeta e caso clinico finale.
- **Palestra**: giochi 2D e 3D (Trova la struttura, Ricomponi, Origine e inserzione, Casi clinici…), anche per zone.
- **DexAtlante**: atlante anatomico, figura 2D e modello 3D a strati (ossa, muscoli, legamenti, sistema nervoso, vasi, visceri).
- **Flotta**: amici, classifiche, casate ed equipaggi.
- Funziona **offline** (PWA installabile); l'account è facoltativo.
- **Gestionale** (`admin/`) per amministratori, segreteria, docenti e staff degli enti (scuole con galassie, marchio e dominio
  propri); pagina di **revisione** dei contenuti (`revisione/`) e **verifica degli attestati** (`verifica/`).

## Tecnologie

Pagine statiche su GitHub Pages, moduli JavaScript senza framework, three.js per il 3D, Supabase (Auth, PostgreSQL con RLS,
Storage, Edge Functions) per account e funzioni sociali, Stripe (anche Connect per gli enti), PayPal e Satispay per i pagamenti
online, Cloudflare Turnstile come controllo anti-robot.

## Prerequisiti

- **Per usare l'app in locale**: Python 3 (solo per `python3 -m http.server`) e un browser recente.
- **Per le prove**: Node 20 o successivo (nessun pacchetto da installare: niente `package.json`). Facoltativi: Deno (Edge Functions)
  e Google Chrome o Chromium (prove end-to-end).
- **Per rigenerare i contenuti** da `testi/`: Python 3 (`atlante/build/testi.py`). Per rigenerare i modelli 3D servono Blender e i
  pacchetti npm indicati in `atlante/build/` (vedi `CLAUDE.md`, «Atlante 3D»).
- `./setup.sh` controlla e installa gli strumenti elencati in `requisiti.txt` (`./setup.sh --check` solo controlla).

Non c'è un passo di build: i file del repository sono quelli pubblicati su GitHub Pages dal ramo `main`.

## Configurazione e variabili d'ambiente

- **App (browser)**: `js/config.js` contiene l'indirizzo del progetto Supabase, la sua chiave **pubblica** e la chiave del sito di
  Cloudflare Turnstile. Con i valori vuoti l'app funziona solo in locale, senza account. Nel browser non va mai altro: la chiave
  `service_role` non entra nel repository.
- **Edge Functions (segreti nel pannello di Supabase, qui solo i nomi)**: `SUPABASE_URL`, `SUPABASE_ANON_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY` (date da Supabase), `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_CONNECT_CLIENT_ID`,
  `STRIPE_CONNECT_WEBHOOK_SECRET`, `PAYPAL_CHIAVE` (cifra anche le chiavi di Satispay), `APP_URL` (facoltativa). Dettagli in
  [`docs/operations-runbook.md`](docs/operations-runbook.md) e [`docs/api.md`](docs/api.md).

## Avvio in locale

Serve un server locale (con `file://` moduli e JSON non si caricano):

```bash
python3 -m http.server 8000
```

poi apri http://localhost:8000. Non usare `npx serve` (reindirizza le pagine e il service worker le rifiuta).
Le note di lavoro dettagliate sono in [`CLAUDE.md`](CLAUDE.md).

## Test

Servono Node 20+ (le prove usano `node --test`, senza pacchetti da installare). Facoltativi: Deno, per le Edge Functions, e Google
Chrome, per le prove end-to-end. Se mancano, quelle prove si saltano e lo dicono.

```bash
make test              # tutto: unità, integrazione, contenuti, Deno ed e2e (se ci sono)
make test-unit         # tests/unit
make test-integration  # tests/integration (più le Edge Functions con Deno)
make test-errors       # solo la gestione degli errori, e2e compreso
make test-e2e          # tests/e2e nel browser (CHROME=percorso per indicare Chrome)
```

Ogni comando esce con un codice diverso da 0 se una prova fallisce. Non ci sono ancora lint, typecheck né CI: vedi
[`docs/testing.md`](docs/testing.md). La gestione centralizzata degli errori (codici, contratto,
componente, come aggiungere un errore) è in [`docs/errori.md`](docs/errori.md).

## Script utili

| Comando | Che cosa fa |
|---|---|
| `python3 -m http.server 8000` | Serve l'app in locale |
| `make help` | Elenca i comandi di prova |
| `python3 atlante/build/testi.py` | Rigenera `content/` e `atlante/dati.json` dai dati verificabili di `testi/` |
| `python3 atlante/build/importa_revisione.py risposte.csv [--applica]` | Riporta in `testi/` le correzioni dei docenti |
| `python3 atlante/build/importa_struttura.py versione.json [--applica]` | Riporta nei file una versione della struttura pubblicata dal gestionale |
| `./setup.sh [--check]` | Controlla e installa gli strumenti di `requisiti.txt` |

## Documentazione

- [`docs/README.md`](docs/README.md): indice della documentazione tecnica.
- [`docs/architecture.md`](docs/architecture.md) · [`docs/multi-tenancy-domains.md`](docs/multi-tenancy-domains.md) ·
  [`docs/database.md`](docs/database.md) · [`docs/api.md`](docs/api.md) · [`docs/gamification.md`](docs/gamification.md) ·
  [`docs/security-privacy.md`](docs/security-privacy.md) · [`docs/testing.md`](docs/testing.md) ·
  [`docs/operations-runbook.md`](docs/operations-runbook.md) · [`docs/adr/`](docs/adr/)
- Dettagli: [`docs/errori.md`](docs/errori.md), [`docs/pacchetti.md`](docs/pacchetti.md), [`docs/universo.md`](docs/universo.md),
  [`docs/dex/`](docs/dex/).
- Regole di lavoro e stato del progetto: [`CLAUDE.md`](CLAUDE.md).

## Licenza

**© 2026 Alessandro Fiumicelli. Tutti i diritti riservati.** Il codice e i contenuti di questo repository **non sono open
source**: il fatto che il repository sia visibile non concede il permesso di copiarli, modificarli, ripubblicarli o usarli in
altri progetti.

Lo stesso vale per il **metodo Dextera**, pensato per qualsiasi materia (anatomia e medicina sono solo la prima applicazione):
la struttura di studio a universo con i suoi nomi, il percorso guidato, la padronanza e il ripasso a intervalli, le meccaniche
di gioco e di gruppo e il modo in cui sono combinate non si possono riprodurre in altri prodotti, per nessuna materia, senza
un permesso scritto. I dettagli sono nel file [`LICENSE`](LICENSE).

Fanno eccezione le parti di terzi, che restano soggette alla loro licenza:

- modelli 3D, dati dell'atlante e disegni 2D derivati da [Z-Anatomy](https://github.com/Z-Anatomy/Models-of-human-anatomy)
  (da BodyParts3D, © The Database Center for Life Science): **CC BY-SA 4.0**;
- nomi della Terminologia Anatomica 2 (da Z-Anatomy): CC BY-SA 4.0;
- [three.js](https://threejs.org) e [supabase-js](https://github.com/supabase/supabase-js): licenza MIT.

Crediti completi in [`atlante/CREDITI.md`](atlante/CREDITI.md).

Per licenze del metodo e della piattaforma (scuole, enti, aziende, altre materie), collaborazioni o versioni personalizzate:
alessandro.fiumicelli@gmail.com.

## Privacy e termini

- [Informativa sulla privacy](https://alefiumi.github.io/dextera/privacy.html)
- [Termini di servizio](https://alefiumi.github.io/dextera/termini.html)
