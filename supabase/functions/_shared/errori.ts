// Errori delle Edge Functions con lo stesso contratto dell'app (js/errori.js, docs/errori.schema.json), v0.269.0.
// conErrori(handler) è il gestore globale: ogni eccezione non gestita diventa una risposta JSON 500 con error_code, trace_id e ora,
// senza stack (lo stack va solo nei log della funzione, in una riga JSON con lo stesso trace_id). Ogni risposta ha l'intestazione
// x-dextera-trace. rispostaErrore() serve agli errori previsti: tiene anche il vecchio campo {errore: hint} per le pagine di prima.

/** Gravità dell'errore (come in js/errori.js): `blocking` ferma l'operazione, `warning` e `info` la lasciano proseguire. */
export type Gravita = 'blocking' | 'warning' | 'info';
/**
 * Contratto JSON di un errore (docs/errori.schema.json), uguale a quello dell'app.
 * Invariante: niente stack né segreti; `trace_id` collega la risposta alla riga di log della funzione.
 * `motivo` porta il vecchio hint `dextera_*` quando c'è.
 */
export interface Esito {
  error_code: string; categoria: 'operativo' | 'tecnico'; gravita: Gravita; retry: boolean; http: number;
  titolo: string; spiega: string; azione: string; contesto: Record<string, unknown>;
  trace_id: string; timestamp: string; issues: unknown[]; motivo?: string;
}

// sottoinsieme dei codici di js/errori.js usati sul server (stessi testi)
/**
 * Testi e proprietà dei codici d'errore usati sul server (sottoinsieme di `CODICI` di js/errori.js: tenerli uguali).
 * Un codice sconosciuto ricade su `SERVER_TECNICO_INTERNO` (vedi {@link esito}).
 */
const CODICI: Record<string, Omit<Esito, 'error_code' | 'contesto' | 'trace_id' | 'timestamp' | 'issues'>> = {
  SERVER_TECNICO_INTERNO: { categoria: 'tecnico', gravita: 'blocking', retry: true, http: 500, titolo: 'Errore del server',
    spiega: 'Il server non è riuscito a completare l\'operazione.', azione: 'Riprova tra qualche istante. Se si ripete, copia i dettagli tecnici e mandali all\'assistenza.' },
  AUTH_SESSIONE_SCADUTA: { categoria: 'operativo', gravita: 'blocking', retry: false, http: 401, titolo: 'Sessione scaduta',
    spiega: 'Per sicurezza l\'accesso è scaduto.', azione: 'Esci ed entra di nuovo, poi ripeti l\'operazione.' },
  AUTH_PERMESSO_NEGATO: { categoria: 'operativo', gravita: 'blocking', retry: false, http: 403, titolo: 'Non hai il permesso',
    spiega: 'Il tuo ruolo non permette questa operazione.', azione: 'Chiedi a un amministratore di darti il permesso, se serve.' },
  DATI_REGOLA_VIOLATA: { categoria: 'operativo', gravita: 'blocking', retry: false, http: 422, titolo: 'Operazione non valida',
    spiega: 'Il server ha rifiutato i dati perché non rispettano una regola.', azione: 'Correggi i dati indicati e riprova.' },
  DATI_CONFLITTO_DUPLICATO: { categoria: 'operativo', gravita: 'blocking', retry: false, http: 409, titolo: 'Esiste già',
    spiega: 'C\'è già un elemento con gli stessi dati.', azione: 'Controlla l\'elenco: modifica quello che c\'è o cambia i dati.' },
  RETE_LIMITE_TROPPE_RICHIESTE: { categoria: 'tecnico', gravita: 'warning', retry: true, http: 429, titolo: 'Troppe richieste in poco tempo',
    spiega: 'Il server limita le richieste ripetute.', azione: 'Aspetta qualche minuto e riprova.' },
  SERVER_CONFIG_SQL_MANCANTE: { categoria: 'tecnico', gravita: 'blocking', retry: false, http: 501, titolo: 'Funzione del server non installata',
    spiega: 'Sul server manca un file SQL di Dextera.', azione: 'L\'autore deve applicare il file dallo SQL Editor di Supabase.' },
};

/**
 * Crea un identificativo di traccia per collegare risposta e log.
 * @returns Stringa `dx-<ms in base 36>-<10 cifre esadecimali casuali>` (5 byte da `crypto.getRandomValues`).
 */
export function nuovoTrace(): string {
  const r = [...crypto.getRandomValues(new Uint8Array(5))].map((b) => b.toString(16).padStart(2, '0')).join('');
  return 'dx-' + Date.now().toString(36) + '-' + r;
}

/**
 * Costruisce l'esito completo di un codice d'errore, con i testi di {@link CODICI}.
 * @param codice Codice `DOMINIO_CATEGORIA_MOTIVO`; se non è fra quelli noti diventa `SERVER_TECNICO_INTERNO`.
 * @param o Opzioni: `contesto` (dove è successo), `spiega` (sostituisce la spiegazione di serie), `motivo` (hint `dextera_*`),
 *   `trace_id` (se manca se ne crea uno nuovo).
 * @returns {@link Esito} con `timestamp` ISO di adesso e `issues` vuoto. Nessun effetto collaterale.
 */
export function esito(codice: string, o: { contesto?: Record<string, unknown>; spiega?: string; motivo?: string; trace_id?: string } = {}): Esito {
  const d = CODICI[codice] || CODICI.SERVER_TECNICO_INTERNO;
  return { error_code: CODICI[codice] ? codice : 'SERVER_TECNICO_INTERNO', ...d, ...(o.spiega ? { spiega: o.spiega } : {}),
    contesto: o.contesto || {}, trace_id: o.trace_id || nuovoTrace(), timestamp: new Date().toISOString(), issues: [],
    ...(o.motivo ? { motivo: o.motivo } : {}) };
}

// log strutturato su una riga (Supabase → Edge Functions → Logs): cercare il trace_id
/**
 * Scrive l'errore nei log della Edge Function come una sola riga JSON (`livello`, `error_code`, `trace_id`, `contesto` e i campi di `extra`).
 * @param e Esito da registrare.
 * @param extra Campi in più (es. messaggio e stack, già accorciati da chi chiama). Non metterci token né chiavi.
 * @returns Niente. Effetto collaterale: `console.error`.
 */
export function logErrore(e: Esito, extra: Record<string, unknown> = {}) {
  console.error(JSON.stringify({ livello: 'error', error_code: e.error_code, trace_id: e.trace_id, contesto: e.contesto, ...extra }));
}

/**
 * Risposta HTTP per un errore previsto, con il contratto nuovo e, se richiesto, il campo legacy per le pagine di prima.
 * @param codice Codice d'errore (vedi {@link CODICI}).
 * @param o `status` (predefinito: `http` del codice, altrimenti 500), `headers` in più (es. CORS), `contesto`, `spiega`,
 *   `legacy` = hint `dextera_*` messo anche in `{errore}` e in `motivo`.
 * @returns Response JSON `{error: Esito, errore?: string}` con l'intestazione `x-dextera-trace`. Nessuna scrittura né chiamata esterna.
 */
export function rispostaErrore(codice: string, o: { status?: number; headers?: Record<string, string>; contesto?: Record<string, unknown>; legacy?: string; spiega?: string } = {}): Response {
  const e = esito(codice, { contesto: o.contesto, spiega: o.spiega, motivo: o.legacy });
  return new Response(JSON.stringify({ error: e, ...(o.legacy ? { errore: o.legacy } : {}) }),
    { status: o.status ?? (e.http || 500), headers: { ...(o.headers || {}), 'content-type': 'application/json', 'x-dextera-trace': e.trace_id } });
}

// gestore globale: Deno.serve(conErrori(handler, {modulo, headers}))
/**
 * Avvolge un handler HTTP nel gestore globale degli errori (uso: `Deno.serve(conErrori(handler, {modulo, headers}))`).
 * Invarianti: la traccia è quella dell'intestazione `x-dextera-trace` della richiesta, altrimenti nuova; ogni risposta riuscita
 * riceve `x-dextera-trace` se non l'ha già (se le intestazioni sono immutabili si lascia stare).
 * @param handler Handler della funzione; può lanciare o restituire una Promise rifiutata.
 * @param o `modulo` = nome mostrato nel contesto; `headers(req)` = intestazioni da aggiungere alla risposta d'errore (es. CORS);
 *   se `headers` lancia, si usano intestazioni vuote.
 * @returns Handler che non lancia mai: in caso di eccezione risponde 500 `{error: Esito}` con `SERVER_TECNICO_INTERNO`, senza stack.
 *   Effetto collaterale: messaggio (300 caratteri) e stack (2000) dell'eccezione nei log con {@link logErrore}.
 */
export function conErrori(handler: (req: Request) => Response | Promise<Response>,
  o: { modulo?: string; headers?: (req: Request) => Record<string, string> } = {}) {
  return async (req: Request): Promise<Response> => {
    const trace = req.headers.get('x-dextera-trace') || nuovoTrace();
    try {
      const r = await handler(req);
      if (!r.headers.has('x-dextera-trace')) { try { r.headers.set('x-dextera-trace', trace); } catch (_) { /* intestazioni immutabili */ } }
      return r;
    } catch (err) {
      const e = esito('SERVER_TECNICO_INTERNO', { contesto: { modulo: o.modulo || 'Edge Function', operazione: req.method + ' ' + new URL(req.url).pathname }, trace_id: trace });
      const x = err as Error;
      logErrore(e, { messaggio: String(x && x.message || x).slice(0, 300), stack: String(x && x.stack || '').slice(0, 2000) });
      let h: Record<string, string> = {};
      try { h = o.headers ? o.headers(req) : {}; } catch (_) { h = {}; }
      return new Response(JSON.stringify({ error: e }), { status: 500, headers: { ...h, 'content-type': 'application/json', 'x-dextera-trace': e.trace_id } });
    }
  };
}
