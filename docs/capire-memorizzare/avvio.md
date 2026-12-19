# Capire prima di memorizzare: avvio della sessione di codice

Approvata dall'autore il 19/12/2026. Riferimenti:
- il paragrafo «Capire prima di memorizzare (deciso il 19/12/2026)» nella sezione Ripasso della specifica;
- `CLAUDE.md`, in particolare ripasso, lezioni, maestria, gestionale, editor delle galassie e privacy.

## Compito
Realizzare la funzione in Dextera, per tutte le galassie, a piccole fasi, una versione per fase.
Per prima cosa scrivere il piano a fasi in `docs/capire-memorizzare/piano.md` e mostrarlo all'autore prima di scrivere codice.

## Cosa deve fare, nell'ordine di priorità
1. **«Prova a ricostruirlo a mente»** (la parte più importante, va per prima). Nel ripasso, e dove ha senso nelle lezioni, prima di
   mostrare la scheda o la soluzione l'app chiede di provare a ricordare. Poi lo studente vede la scheda e dice se ci era riuscito.
   Questa conferma non dà XP.
2. **Voci «dato da ricordare».** Dal gestionale, nell'editor dei quesiti e delle domande, si segna un quesito o una voce come dato
   senza logica: nome, data, sigla, formula, elenco.
3. **Immagine dello studente.** Sulle voci «dato da ricordare» lo studente può scrivere la sua immagine. Nel ripasso, quando sbaglia,
   gli torna davanti con l'invito a renderla più assurda e vivida. È un testo personale:
   - la vede solo lui, con una regola RLS sul suo `user_id`;
   - funziona anche offline;
   - compare in «Scarica i miei dati» (`myData()`);
   - si cancella con l'account.
4. **«Spiegalo con parole tue»**, facoltativo: un campo da scrivere prima di vedere la soluzione. Non dà XP.
5. **Sfide.** «Immagine assurda» e «Spiegalo a un bambino», senza cronometro o con un cronometro facoltativo. Non danno XP sulla
   parola: si verificano con il ripasso dei giorni dopo.
6. **Nomi della padronanza.** I livelli 0–3 prendono i nomi grigio, bronzo, argento e oro, solo nell'interfaccia; i dati non
   cambiano. La soglia dell'esame del pianeta resta 16 su 20.

## Regole fisse
- XP e serie solo dalle risposte giuste.
- Tutto modificabile dal gestionale, con i permessi del super amministratore.
- Il frontend resta offline-first.
- Interfaccia in italiano.
- Mai il nome «P.A.V.»: si dice «immagini assurde».
- Nel browser solo la chiave pubblica di Supabase, mai `service_role`.
- RLS su ogni tabella.
- SQL in `supabase/migrations/`, applicato dall'autore a mano, dopo la pubblicazione dell'app.
- Ogni fase finisce con la prova nel browser.
- Chiedere all'autore prima di ogni commit, push, unione in `main` o pubblicazione.
- Non committare `.DS_Store`.
- Aggiornare `CLAUDE.md` a ogni fase.
- Non toccare `docs/corso-standard-aba/` (contenuti del Livello 1, di un'altra sessione).
