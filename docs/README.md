# Documentazione tecnica di Dextera

Questa cartella descrive **come funziona il sistema oggi** (Docs-as-Code: si aggiorna nello stesso commit del codice, regola 2 di
[`CLAUDE.md`](../CLAUDE.md)). Il diario dello stato, delle versioni e delle prove da fare resta in `CLAUDE.md`; le regole e i numeri
del prodotto stanno nella specifica esterna citata in testa a `CLAUDE.md`, che vale più di questi documenti.

Ciò che non è ancora fatto o non si è potuto verificare è segnato **`TODO / DA VERIFICARE`**.

## Documenti generali

| Documento | Di che cosa parla |
|---|---|
| [`architecture.md`](architecture.md) | Stack, moduli, flussi (avvio, offline, sincronizzazione, contenuti), confini tra app, gestionale, revisione, verifica, atlante ed Edge Functions |
| [`multi-tenancy-domains.md`](multi-tenancy-domains.md) | Enti, galassie degli enti, marchio e app installata, domini propri, isolamento dei dati |
| [`database.md`](database.md) | Schema, relazioni, indici, migrazioni, RLS e ruoli, `pg_cron`, retention |
| [`api.md`](api.md) | Edge Functions, webhook, RPC di PostgREST usate da app e gestionale, autenticazione |
| [`gamification.md`](gamification.md) | XP, livelli, serie, padronanza, ripasso, badge, casate, classifiche, anti-abuso |
| [`security-privacy.md`](security-privacy.md) | Ruoli, validazione, XSS, CSP, CSRF, Turnstile, domini propri, dati personali e minori |
| [`testing.md`](testing.md) | Strategia di prova, comandi, fixture, prove obbligatorie (enti, domini, ruoli) e lacune |
| [`operations-runbook.md`](operations-runbook.md) | Pubblicazione, SQL, Edge Functions, segreti (solo nomi), nuovo ente con dominio, guasti e rollback |
| [`adr/`](adr/) | Decisioni architetturali (modello: [`adr/0001-template.md`](adr/0001-template.md)) |

## Documenti di dettaglio (già esistenti)

| Documento | Di che cosa parla |
|---|---|
| [`errori.md`](errori.md) e [`errori.schema.json`](errori.schema.json) | Gestione centralizzata degli errori: codici, contratto, componente |
| [`pacchetti.md`](pacchetti.md) | Pacchetti di contenuto: formato, motori, modelli 3D, giochi HTML, pagamento |
| [`negozio/stripe-scambio.md`](negozio/stripe-scambio.md) | Scambio di prodotti tra Dextera ed enti con Stripe Connect (fase 3 del negozio): controllo tecnico, nessun codice |
| [`universo.md`](universo.md) | Catalogo delle galassie e commercializzazione per ente (rilasci e decisioni) |
| [`dex/`](dex/) | DEX e DexAtlante: identità, fasi, battute, gestionale |
| [`giochi-luiss/`](giochi-luiss/) | Piano e prove dei giochi del percorso LUISS |
| [`corso-standard-aba/`](corso-standard-aba/) | Contenuti e piani del Corso Standard ABA |
