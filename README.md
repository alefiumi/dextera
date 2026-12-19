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
- **Gestionale** (`admin/`) per amministratori, segreteria e docenti; pagina di **revisione** dei contenuti (`revisione/`) e
  **verifica degli attestati** (`verifica/`).

## Tecnologie

Pagine statiche su GitHub Pages, moduli JavaScript senza framework, three.js per il 3D, Supabase (Auth, PostgreSQL con RLS,
Storage, Edge Functions) per account e funzioni sociali, Stripe per i pagamenti online, Cloudflare Turnstile come controllo
anti-robot.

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

Ogni comando esce con un codice diverso da 0 se una prova fallisce. La gestione centralizzata degli errori (codici, contratto,
componente, come aggiungere un errore) è in [`docs/errori.md`](docs/errori.md).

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
