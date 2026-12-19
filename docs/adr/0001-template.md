# ADR 0001 – Modello per le decisioni architetturali

> Copia questo file in `docs/adr/YYYY-MM-DD-titolo-breve.md` (data della decisione, titolo in minuscolo con i trattini) e
> riempi le sezioni. Un ADR non si riscrive: se la decisione cambia, se ne scrive uno nuovo che lo **sostituisce** e qui si
> aggiorna solo lo stato.

- **Stato**: proposta | accettata | sostituita da `<file>` | abbandonata
- **Data**: GG/MM/AAAA
- **Chi decide**: (es. l'autore; la sessione «Revisione pedagogica e UX»)
- **Versione dell'app interessata**: (es. v0.270.0)
- **File SQL**: (nomi dei file di `supabase/migrations/`, oppure «nessuno»)

## Contesto

Qual è il problema, quali vincoli valgono (offline-first, stessa origine di BodyMania e prefisso `dextera-`, nessun segreto nel
browser, RLS su ogni tabella, SQL applicato a mano dopo la pubblicazione, enti isolati fra loro). Che cosa succede oggi nel codice
(file e funzioni).

## Decisione

Che cosa si fa, in poche frasi chiare.

## Alternative considerate

| Alternativa | Pro | Contro | Perché no |
|---|---|---|---|
| … | … | … | … |

## Conseguenze

- Effetti sul codice (moduli toccati), sul database (tabelle, funzioni, RLS), sui dati che già ci sono.
- Compatibilità con le app già installate (versione minima, `app_min`) e ordine di pubblicazione.
- Effetti su enti, domini propri, ruoli e privacy.
- Documenti di `docs/` da aggiornare.

## Verifica

Prove che dimostrano la decisione (comando o file di prova) e che cosa resta `TODO / DA VERIFICARE`.
