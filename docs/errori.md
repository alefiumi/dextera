# Gestione degli errori (dalla v0.269.0)

Un solo modo di catturare, tradurre, mostrare e registrare gli errori in tutta Dextera: app, gestionale, pagine di prova ed Edge
Functions. Il codice è in `js/errori.js` (tassonomia, traduzione, contratto, registro), `js/errori-ui.js` (componente) e
`css/errori.css` (stile), più `supabase/functions/_shared/errori.ts` per le Edge Functions. Il contratto è in
[`errori.schema.json`](errori.schema.json).

## 1. Flusso dall'origine alla pagina

```
 origine                         traduzione unica                      pagina                       registro
 ───────                         ────────────────                      ──────                       ────────
 funzione SQL  raise … using hint ┐
 PostgREST / PostgreSQL (codici)  │
 Supabase Auth (AuthApiError)     ├─► normalizza(e, contesto, {hints}) ─► contratto() ─► erroreHtml()  ─► registra()
 Edge Function {error:{…}}        │        = DxErrore con codice          (JSON, senza    inline / toast    console (una riga JSON)
 rete (Failed to fetch, Abort)    │                                        stack)         / pannello       + sessionStorage
 validatore (err[], avv[]) ───────┼─► esitoDaValidazione() ──────────────┘                              «dextera-errori» (ultimi 30,
 codice: throw errore(CODICE) ────┤                                                                      con lo stack, solo qui)
 bug (TypeError, …) ──────────────┘
 window.error / unhandledrejection ─► installaConfine() ─► toast (al massimo uno ogni 8 s nel gestionale, 60 s nell'app)
```

- **Database**: le funzioni SQL lanciano gli errori di dominio con `raise exception '…' using hint = 'dextera_<motivo>'`. Il hint diventa
  il `motivo`. La spiegazione viene dalle tabelle dei hint (`HINT` del gestionale, `PK_HINT`, `LMS_HINT`…), e se il hint non ha un testo
  dal messaggio della `raise` (è scritto per le persone). Hint `*_sql` = file SQL mancante, `*_limite` = troppe richieste,
  `*_esiste`/`*_gia` = conflitto, `dextera_admin`, `dextera_permesso*`… = permesso negato, `dextera_mfa` = verifica in due passaggi.
- **Edge Functions**: `Deno.serve(conErrori(handler, {modulo, headers}))` è il gestore globale. Un'eccezione non gestita diventa una
  risposta 500 `{error: <contratto>}`; lo stack va solo nel log della funzione, una riga JSON con lo stesso `trace_id`. Ogni risposta ha
  l'intestazione `x-dextera-trace`. Per gli errori previsti si usa `rispostaErrore(CODICE, {legacy: 'dextera_…'})`, che tiene anche il
  vecchio campo `errore` per le pagine di prima. Oggi lo usa `dextera-admin-account` (va ripubblicata); le altre si migrano quando si
  toccano.
- **Pagine**: `normalizza()` riconosce anche il contratto già pronto di una Edge Function e conserva il suo `trace_id`. Nel gestionale
  `errText(e)` resta (ci sono più di 300 chiamate), ma passa da `normalizza()` e scrive nel registro. Per un riquadro completo si usa
  `erroreHtml(contratto(normalizza(e, ctx, {hints})))`.

## 2. Tassonomia e codici

**Nome**: `DOMINIO_CATEGORIA_MOTIVO`, in maiuscolo, almeno tre parti (es. `PACCHETTO_VALIDAZIONE_CONTENUTO`). Il dominio è l'area
(`APP`, `RETE`, `SERVER`, `AUTH`, `DATI`, `PACCHETTO`, …), la categoria il tipo di problema (`TECNICO`, `CONFIG`, `VALIDAZIONE`,
`CONFLITTO`, `PERMESSO`, `LIMITE`, `BUG`…), il motivo il caso preciso.

**Categorie**: `operativo` = dominio o uso (validazione, permessi, conflitti, stati non validi, import ed export): si risolve correggendo
o chiedendo. `tecnico` = rete, timeout, server, configurazione, bug inatteso.

**Gravità**: `blocking` (l'operazione non è avvenuta), `warning` (avvenuta o possibile, ma da controllare), `info`. In un errore
multiplo vale la più alta fra i punti.

| Codice | Categoria | Gravità | Riprova | HTTP | Quando |
|---|---|---|---|---|---|
| `APP_BUG_INATTESO` | tecnico | blocking | no | 500 | eccezione del codice (TypeError, ReferenceError…) |
| `RETE_TECNICO_IRRAGGIUNGIBILE` | tecnico | blocking | sì | 0 | Failed to fetch, Load failed, FunctionsFetchError |
| `RETE_TECNICO_TIMEOUT` | tecnico | blocking | sì | 504 | AbortError, timeout, 408/504 |
| `RETE_LIMITE_TROPPE_RICHIESTE` | tecnico | warning | sì | 429 | 429, rate limit, hint `*_limite` |
| `SERVER_TECNICO_INTERNO` | tecnico | blocking | sì | 500 | 5xx, errore del server non riconosciuto |
| `SERVER_CONFIG_SQL_MANCANTE` | tecnico | blocking | no | 501 | PGRST202, hint `*_sql` |
| `AUTH_CREDENZIALI_ERRATE` | operativo | blocking | sì | 401 | «Invalid login credentials» |
| `AUTH_EMAIL_NON_CONFERMATA` | operativo | blocking | no | 403 | «Email not confirmed» |
| `AUTH_SESSIONE_SCADUTA` | operativo | blocking | no | 401 | JWT scaduto, 401 |
| `AUTH_PERMESSO_NEGATO` | operativo | blocking | no | 403 | 42501, RLS, 403, hint di permesso |
| `AUTH_VERIFICA_RICHIESTA` | operativo | blocking | no | 403 | hint `dextera_mfa` |
| `AUTH_CAPTCHA_FALLITO` | operativo | blocking | sì | 400 | Turnstile rifiutato |
| `DATI_CONFLITTO_DUPLICATO` | operativo | blocking | no | 409 | 23505, 409, hint `*_esiste` |
| `DATI_REGOLA_VIOLATA` | operativo | blocking | no | 422 | hint `dextera_*`, `raise exception` (P0001), `new Error('testo')` |
| `DATI_VALIDAZIONE_CAMPO` | operativo | blocking | no | 422 | 23514/23502/22P02, punto di una validazione |
| `DATI_VALIDAZIONE_AVVISO` | operativo | warning | no | 200 | avviso di una validazione |
| `PACCHETTO_FILE_ILLEGGIBILE` | operativo | blocking | no | 422 | zip non valido o compressione non supportata, `.glb` rovinato |
| `PACCHETTO_VALIDAZIONE_MANIFESTO` | operativo | blocking | no | 422 | `dextera-pack.json` mancante o non JSON |
| `PACCHETTO_VALIDAZIONE_CONTENUTO` | operativo | blocking | no | 422 | controllo del pacchetto con errori (`issues[]`) |
| `PACCHETTO_VALIDAZIONE_AVVISI` | operativo | warning | no | 200 | controllo del pacchetto con soli avvisi |
| `PACCHETTO_VERSIONE_CONFLITTO` | operativo | blocking | no | 409 | versione già caricata o più vecchia |

`HTTP` è lo stato equivalente: lo usano le Edge Functions come stato della risposta, e serve a chi legge i log.

## 3. Contratto

Schema completo in `docs/errori.schema.json`. Lo stesso contratto vale per un errore singolo (`issues: []`) e per uno multiplo.

```ts
interface Esito {
  error_code: string;                 // DOMINIO_CATEGORIA_MOTIVO
  categoria: 'operativo' | 'tecnico';
  gravita: 'blocking' | 'warning' | 'info';
  retry: boolean;                     // riprovare uguale può funzionare
  http: number;                       // stato equivalente (0 = nessuna risposta)
  titolo: string;                     // cosa non è andato a buon fine
  spiega: string;                     // perché, in parole semplici
  azione: string;                     // cosa fare subito
  contesto: { modulo?: string; operazione?: string; file?: string; riga?: number; campo?: string };
  trace_id: string;                   // dx-<tempo>-<10 hex>, uguale nel registro e nei log del server
  timestamp: string;                  // ISO 8601, UTC
  issues: { error_code: string; gravita: 'blocking'|'warning'|'info'; messaggio: string; percorso?: string; campo?: string; riga?: number }[];
  motivo?: string;                    // hint del database (solo nei dettagli)
  causa?: string;                     // prima riga del messaggio tecnico, oscurata (solo nei dettagli)
}
```

**Mai nel contratto**: stack, token, chiavi, email, password. `oscura()` toglie token JWT, chiavi `sk_…`/`whsec_…`, email e valori di
`password=`, `apikey:` e simili da `causa` e dai messaggi dei punti. Lo stack resta solo nel registro locale del dispositivo
(`sessionStorage`, non va al server).

## 4. Componente

`erroreHtml(contratto, {variante, id, riprova})` mostra sempre, in quest'ordine:

1. titolo;
2. spiegazione;
3. **Dove** (modulo · operazione · file · riga · campo);
4. i punti, divisi in «Da correggere» e «Da controllare»: oltre 8 per gruppo, gli altri sono in «Mostra gli altri N»;
5. **Cosa fare**;
6. «Riprova» (solo con `retry` e un'azione da collegare);
7. «Dettagli tecnici», chiusi: codice, trace, ora, motivo e causa, con «Copia i dettagli».

Le varianti:

- `inline`: riquadro nella pagina;
- `pannello`: di serie quando ci sono dei punti;
- `toast`: in basso, con «Chiudi», usato dal confine globale tramite `toastErrore()`.

`role="alert"` per i bloccanti, `role="status"` per avvisi e informazioni. Con `id` il riquadro può prendere il fuoco. Tutto il testo
passa dall'escape. `installaUI()`, una volta per pagina, collega «Copia i dettagli» e «Chiudi».

## 5. Il caso «pacchetto calcolo»

**Prima**: caricando `luiss-calcolo.zip` il gestionale mostrava «Pacchetto non letto · number 10 is not iterable (cannot read
property Symbol(Symbol.iterator))». Era un bug: nella lettura dei file usati, `domande` veniva percorso come elenco, ma in «Calcolo
a mente» è il numero di domande per partita.

**Ora**:

- Il bug è corretto: la funzione pura `fileUsati()` in `js/pacchetto.js` ha la sua prova di regressione.
- Se un errore così capitasse di nuovo, `prepara()` lo cattura e lo traduce con `normalizza(e, {modulo:'Pacchetti',
  operazione:'Lettura del pacchetto', file:'luiss-calcolo.zip'})`. Il risultato è:
  - codice `APP_BUG_INATTESO`, categoria tecnica, gravità bloccante, senza riprova;
  - titolo «Errore interno»;
  - spiegazione «non dipende da te né dai dati che hai inserito»;
  - «Dove: Pacchetti · Lettura del pacchetto · file «luiss-calcolo.zip»»;
  - azione «Ricarica la pagina e riprova; se si ripete, copia i dettagli tecnici…».
  
  Il testo «10 is not iterable» compare solo nei dettagli tecnici, come `causa`, accanto a codice, trace e ora. Lo stack va nel registro.
- Un pacchetto con dati sbagliati (es. `livello: 9`, `domande: "dieci"`, `modo: "a occhio"`) non è un bug: il validatore restituisce
  `err[]` e `avv[]`, e `esitoDaValidazione()` li trasforma in `PACCHETTO_VALIDAZIONE_CONTENUTO` con un punto per ogni riga. Ogni punto
  ha `percorso` («Attività 1 «base»») e `campo` («livello»). Il pannello elenca i punti e «Salva» resta spento. Versione già usata:
  `PACCHETTO_VERSIONE_CONFLITTO` (409). Manifesto non JSON: `PACCHETTO_VALIDAZIONE_MANIFESTO`. Zip rovinato:
  `PACCHETTO_FILE_ILLEGGIBILE`.

## 6. Prove

`make test`. Le cartelle:

- `tests/unit`: tassonomia, traduzione, contratto, oscuramento, componente;
- `tests/integration`: pacchetti veri e pacchetto rotto, errori con la forma di supabase-js, tutti gli hint delle migrazioni, Edge
  Functions con Deno;
- `tests/e2e`: caricamento degli zip nel componente vero del gestionale, con Chrome headless.

Vedi il `README.md`.

## 7. Aggiungere un errore: checklist

1. **Serve davvero un codice nuovo?** Se un codice esistente descrive il caso, usalo e passa una `spiega` più precisa e il `contesto`.
2. **Codice** in `CODICI` di `js/errori.js`, con nome `DOMINIO_CATEGORIA_MOTIVO`. Servono `cat`, `g`, `retry`, `http`, `titolo`
   (cosa non è andato), `spiega` (perché, senza codici né gergo) e `azione` (cosa fare subito). Se lo usa anche una Edge Function,
   copialo in `_shared/errori.ts` con gli stessi testi.
3. **Origine**:
   - nel codice: `throw errore('CODICE', {spiega, contesto:{file, campo}})`;
   - in SQL: `raise exception '…' using hint = 'dextera_<motivo>'`, con il testo del hint nella tabella del modulo
     (`PK_HINT`, `LMS_HINT`…). Se il motivo deve diventare un codice diverso da `DATI_REGOLA_VIOLATA`, aggiungi la regola in
     `normalizza()`;
   - in una validazione: `esitoDaValidazione({err, avv}, {codice, contesto, classifica})`.
4. **Pagina**: cattura una volta sola, al punto dell'operazione. Usa `normalizza(e, {modulo, operazione, file?})`, poi `registra(x)`,
   poi `erroreHtml(contratto(x), {id})`, e porta il fuoco sul riquadro. Niente `try/catch` che inghiotte o mostra `e.message`.
5. **Prova** in `tests/unit/errori.test.mjs`, o in un file d'integrazione del modulo: codice giusto, contratto valido per lo schema,
   nessuno stack né dato sensibile nel testo visibile.
6. `make test-errors`, poi `make test`.
