// Gestione centralizzata degli errori (v0.269.0), la stessa per l'app, il gestionale e le prove (nessuna dipendenza, gira anche in Node).
// Ogni errore, da qualunque parte arrivi (database, Edge Function, rete, validazione, bug del codice), passa da normalizza() e diventa
// un «esito» con lo stesso contratto (docs/errori.schema.json): titolo, spiegazione, contesto, azione consigliata, gravità, se si può
// riprovare, codice, trace_id e ora. Lo mostra js/errori-ui.js; registra() lo scrive nel registro locale (con la causa tecnica, mai in
// vista dell'utente). Regole, tassonomia e checklist per i codici nuovi: docs/errori.md.

// Categorie: «operativo» = errore del dominio o dell'uso (validazione, permessi, conflitti, stati non validi, import), si risolve
// correggendo o chiedendo; «tecnico» = rete, timeout, server, file SQL mancante, bug inatteso.
// Nome dei codici: DOMINIO_CATEGORIA_MOTIVO, in maiuscolo (es. PACCHETTO_VALIDAZIONE_CONTENUTO).
export const GRAVITA = ['blocking', 'warning', 'info'];
export const CATEGORIE = ['operativo', 'tecnico'];
const RIPROVA = 'Riprova tra qualche istante.';
const ASSIST = 'Se si ripete, copia i dettagli tecnici e mandali all\'assistenza.';

export const CODICI = {
 // tecnici
 APP_BUG_INATTESO: {cat: 'tecnico', g: 'blocking', retry: false, http: 500, titolo: 'Errore interno',
  spiega: 'Il programma ha incontrato un errore imprevisto: non dipende da te né dai dati che hai inserito.',
  azione: 'Ricarica la pagina e riprova. ' + ASSIST},
 RETE_TECNICO_IRRAGGIUNGIBILE: {cat: 'tecnico', g: 'blocking', retry: true, http: 0, titolo: 'Server non raggiungibile',
  spiega: 'La richiesta non è arrivata al server: la connessione manca o è instabile.', azione: 'Controlla la connessione e riprova.'},
 RETE_TECNICO_TIMEOUT: {cat: 'tecnico', g: 'blocking', retry: true, http: 504, titolo: 'Il server non ha risposto in tempo',
  spiega: 'Il server ci ha messo troppo a rispondere.', azione: RIPROVA},
 RETE_LIMITE_TROPPE_RICHIESTE: {cat: 'tecnico', g: 'warning', retry: true, http: 429, titolo: 'Troppe richieste in poco tempo',
  spiega: 'Il server limita le richieste ripetute (con il piano gratuito anche le email sono poche all\'ora).', azione: 'Aspetta qualche minuto e riprova.'},
 SERVER_TECNICO_INTERNO: {cat: 'tecnico', g: 'blocking', retry: true, http: 500, titolo: 'Errore del server',
  spiega: 'Il server non è riuscito a completare l\'operazione.', azione: RIPROVA + ' ' + ASSIST},
 SERVER_CONFIG_SQL_MANCANTE: {cat: 'tecnico', g: 'blocking', retry: false, http: 501, titolo: 'Funzione del server non installata',
  spiega: 'Sul server manca un file SQL di Dextera: questa parte non può funzionare finché non viene applicato.',
  azione: 'L\'autore deve applicare il file dallo SQL Editor di Supabase.'},
 // operativi: accesso e permessi
 AUTH_CREDENZIALI_ERRATE: {cat: 'operativo', g: 'blocking', retry: true, http: 401, titolo: 'Accesso non riuscito',
  spiega: 'Email o password sbagliate.', azione: 'Controlla email e password, oppure usa «Password dimenticata».'},
 AUTH_EMAIL_NON_CONFERMATA: {cat: 'operativo', g: 'blocking', retry: false, http: 403, titolo: 'Email da confermare',
  spiega: 'L\'account esiste ma l\'email non è ancora confermata.', azione: 'Apri il link che ti abbiamo mandato per email, poi accedi di nuovo.'},
 AUTH_SESSIONE_SCADUTA: {cat: 'operativo', g: 'blocking', retry: false, http: 401, titolo: 'Sessione scaduta',
  spiega: 'Per sicurezza l\'accesso è scaduto.', azione: 'Esci ed entra di nuovo, poi ripeti l\'operazione.'},
 AUTH_PERMESSO_NEGATO: {cat: 'operativo', g: 'blocking', retry: false, http: 403, titolo: 'Non hai il permesso',
  spiega: 'Il tuo ruolo non permette questa operazione.', azione: 'Chiedi a un amministratore di darti il permesso, se serve.'},
 AUTH_VERIFICA_RICHIESTA: {cat: 'operativo', g: 'blocking', retry: false, http: 403, titolo: 'Serve la verifica in due passaggi',
  spiega: 'Questa operazione è riservata agli amministratori che hanno fatto la verifica in due passaggi.', azione: 'Esci, rientra e scrivi il codice dell\'app di autenticazione.'},
 AUTH_CAPTCHA_FALLITO: {cat: 'operativo', g: 'blocking', retry: true, http: 400, titolo: 'Controllo anti-robot non riuscito',
  spiega: 'Il controllo anti-robot non è andato a buon fine.', azione: 'Riprova; se non passa, ricarica la pagina.'},
 // operativi: dati
 DATI_CONFLITTO_DUPLICATO: {cat: 'operativo', g: 'blocking', retry: false, http: 409, titolo: 'Esiste già',
  spiega: 'C\'è già un elemento con gli stessi dati.', azione: 'Controlla l\'elenco: modifica quello che c\'è o cambia i dati.'},
 DATI_REGOLA_VIOLATA: {cat: 'operativo', g: 'blocking', retry: false, http: 422, titolo: 'Operazione non valida',
  spiega: 'Il server ha rifiutato i dati perché non rispettano una regola.', azione: 'Correggi i dati indicati e riprova.'},
 DATI_VALIDAZIONE_CAMPO: {cat: 'operativo', g: 'blocking', retry: false, http: 422, titolo: 'Dati da correggere',
  spiega: 'Alcuni campi non sono validi.', azione: 'Correggi i campi indicati e riprova.'},
 DATI_VALIDAZIONE_AVVISO: {cat: 'operativo', g: 'warning', retry: false, http: 200, titolo: 'Da controllare',
  spiega: 'Si può proseguire, ma alcuni dati meritano un controllo.', azione: 'Leggi gli avvisi; se vanno bene, prosegui.'},
 // operativi: pacchetti di contenuto
 PACCHETTO_FILE_ILLEGGIBILE: {cat: 'operativo', g: 'blocking', retry: false, http: 422, titolo: 'File non leggibile',
  spiega: 'Non riesco ad aprire i file scelti come pacchetto.', azione: 'Scegli il file .zip del pacchetto (o la sua cartella) e riprova.'},
 PACCHETTO_VALIDAZIONE_MANIFESTO: {cat: 'operativo', g: 'blocking', retry: false, http: 422, titolo: 'Manifesto non valido',
  spiega: 'Il file dextera-pack.json manca o non è un JSON valido.', azione: 'Correggi dextera-pack.json (formato in docs/pacchetti.md) e ricarica il pacchetto.'},
 PACCHETTO_VALIDAZIONE_CONTENUTO: {cat: 'operativo', g: 'blocking', retry: false, http: 422, titolo: 'Il pacchetto ha degli errori',
  spiega: 'Il pacchetto è stato letto ma alcune parti non rispettano il formato: non si può caricare finché non sono corrette.',
  azione: 'Correggi i punti elencati qui sotto e ricarica il pacchetto.'},
 PACCHETTO_VERSIONE_CONFLITTO: {cat: 'operativo', g: 'blocking', retry: false, http: 409, titolo: 'Versione già usata',
  spiega: 'Questa versione del pacchetto è già stata caricata o è più vecchia di una caricata.', azione: 'Aumenta «versione» nel manifesto (es. 1.0.1) e ricarica.'},
 PACCHETTO_VALIDAZIONE_AVVISI: {cat: 'operativo', g: 'warning', retry: false, http: 200, titolo: 'Da controllare',
  spiega: 'Il pacchetto si può caricare, ma alcune parti meritano un controllo.', azione: 'Leggi gli avvisi; se vanno bene, prosegui.'},
};

const CODE_RE = /^[A-Z][A-Z0-9]*(_[A-Z0-9]+){2,}$/;
/**
 * @param {string} c codice d'errore
 * @returns {boolean} true se ha la forma DOMINIO_CATEGORIA_MOTIVO ed è definito in CODICI
 */
export const codiceValido = c => CODE_RE.test(c || '') && !!CODICI[c];

// id per collegare quello che vede l'utente con il registro (e con i log delle Edge Functions, che rimandano lo stesso formato)
export function nuovoTrace(){
 const r = (globalThis.crypto && crypto.getRandomValues) ? [...crypto.getRandomValues(new Uint8Array(5))].map(b => b.toString(16).padStart(2, '0')).join('')
  : Math.random().toString(16).slice(2, 12).padEnd(10, '0');
 return 'dx-' + Date.now().toString(36) + '-' + r;
}

// toglie da un testo tecnico ciò che non deve finire nei dettagli copiati: token, chiavi, email
export function oscura(s){
 return String(s == null ? '' : s)
  .replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '[token]')
  .replace(/\b(sk|pk|rk|whsec|ca)_(live|test)?_?[A-Za-z0-9]{8,}\b/g, '[chiave]')
  .replace(/(apikey|authorization|password|secret|token)(["'\s:=]+)[^\s"',&]+/gi, '$1$2[nascosto]')
  .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]');
}
// prima riga, senza stacktrace, al massimo 200 caratteri
const primaRiga = s => oscura(String(s || '').split('\n')[0]).slice(0, 200);

/**
 * Errore normalizzato di Dextera: porta codice, testi per le persone, contesto, punti (issues) e trace_id.
 * Un codice sconosciuto diventa APP_BUG_INATTESO. La causa tecnica è oscurata e ridotta a una riga; lo stack resta solo per il
 * registro locale (stackInterno), mai nel contratto.
 */
export class DxErrore extends Error {
 /**
  * @param {string} codice chiave di CODICI
  * @param {{titolo?: string, spiega?: string, azione?: string, contesto?: object, issues?: object[], motivo?: string,
  *   causa?: string, stack?: string, trace_id?: string, timestamp?: string, gravita?: 'blocking'|'warning'|'info'}} [o]
  *   testi che sostituiscono quelli del codice e dati tecnici; gravita forza la gravità del contratto
  */
 constructor(codice, o = {}){
  const d = CODICI[codice] || CODICI.APP_BUG_INATTESO;
  super(o.spiega || d.spiega);
  this.name = 'DxErrore';
  this.error_code = CODICI[codice] ? codice : 'APP_BUG_INATTESO';
  this.titolo = o.titolo || d.titolo;
  this.spiega = o.spiega || d.spiega;
  this.azione = o.azione || d.azione;
  this.contesto = {...(o.contesto || {})};
  this.issues = o.issues || [];
  this.motivo = o.motivo || null; // hint del server o sotto-motivo
  this.causa = o.causa != null ? primaRiga(o.causa) : null; // solo nei dettagli tecnici
  this.stackInterno = o.stack || null; // solo nel registro locale
  this.trace_id = o.trace_id || nuovoTrace();
  this.timestamp = o.timestamp || new Date().toISOString();
  if (o.gravita && GRAVITA.includes(o.gravita)) this.gravitaForzata = o.gravita;
 }
 get definizione(){ return CODICI[this.error_code]; }
}

// scorciatoia per gli errori operativi lanciati dal codice: throw errore('PACCHETTO_VALIDAZIONE_MANIFESTO', {spiega:…, contesto:{file}})
export const errore = (codice, o) => new DxErrore(codice, o);

// issue di un errore multiplo (batch): {error_code, gravita, messaggio, percorso?, campo?, riga?}
export function issue(messaggio, gravita = 'blocking', o = {}){
 const it = {error_code: o.error_code || (gravita === 'blocking' ? 'DATI_VALIDAZIONE_CAMPO' : 'DATI_VALIDAZIONE_AVVISO'), gravita, messaggio: oscura(messaggio).slice(0, 600)};
 // «Attività 2 («Conti»), esercizio 3: …» → percorso leggibile dal prefisso prima dei due punti
 const m = /^([^:]{2,120}):\s/.exec(it.messaggio);
 if (o.percorso || m) it.percorso = o.percorso || m[1];
 if (o.campo) it.campo = o.campo; else { const c = /«([a-z_][a-z0-9_.]{0,39})»/.exec(m ? it.messaggio.slice(m[0].length) : it.messaggio); if (c) it.campo = c[1]; }
 if (o.riga != null) it.riga = o.riga;
 return it;
}

// Esito di una validazione con più punti (es. il controllo di un pacchetto): {err:[testi], avv:[testi]} → contratto con issues[].
// Con errori: codice bloccante (o.codice); con soli avvisi: o.codiceAvvisi (warning); niente → null. o.classifica(testo) può dare un
// codice più preciso a un singolo punto (es. versione già usata).
export function esitoDaValidazione(v, o = {}){
 const err = (v && v.err) || [], avv = (v && v.avv) || [];
 if (!err.length && !avv.length) return null;
 const cl = t => (o.classifica && o.classifica(t)) || undefined;
 const issues = [...err.map(t => issue(t, 'blocking', {error_code: cl(t) || (o.codice || 'DATI_VALIDAZIONE_CAMPO')})), ...avv.map(t => issue(t, 'warning', {error_code: o.codiceAvvisi || 'DATI_VALIDAZIONE_AVVISO'}))];
 const codice = err.length ? (err.every(t => cl(t)) && new Set(err.map(cl)).size === 1 ? cl(err[0]) : (o.codice || 'DATI_VALIDAZIONE_CAMPO')) : (o.codiceAvvisi || 'DATI_VALIDAZIONE_AVVISO');
 const x = new DxErrore(codice, {contesto: o.contesto, issues});
 return contratto(x);
}

const testo = e => [e && e.message, e && e.code, e && e.hint, e && e.details, e && e.error_description, e && e.msg].filter(Boolean).join(' ');
const ERRA = {'Invalid login credentials': 'AUTH_CREDENZIALI_ERRATE', 'Email not confirmed': 'AUTH_EMAIL_NON_CONFERMATA'};
const PERMESSO_HINT = /^dextera_(admin|superadmin|staff_solo|permesso\w*|accesso|non_membro|account_permesso)$/;

// Traduce qualunque cosa sia stata lanciata (o restituita come {error}) in un DxErrore.
// ctx: {modulo, operazione, file?, riga?, campo?}; opt.hints: messaggi dei hint dextera_* del database (le tabelle HINT già esistenti).
export function normalizza(e, ctx = {}, opt = {}){
 const unisci = x => { for (const [k, v] of Object.entries(ctx || {})) if (v != null && x.contesto[k] == null) x.contesto[k] = v; return x; };
 if (e instanceof DxErrore) return unisci(e);
 if (e && typeof e === 'object' && e.error && typeof e.error === 'object' && e.error.error_code) e = e.error; // {error:{…}} dalle Edge Functions
 if (e && typeof e === 'object' && e.error_code && !(e instanceof Error)){ // contratto già pronto (Edge Function)
  return unisci(new DxErrore(e.error_code, {titolo: e.titolo, spiega: e.spiega, azione: e.azione, contesto: e.contesto, issues: e.issues, trace_id: e.trace_id, timestamp: e.timestamp, motivo: e.motivo}));
 }
 const hints = opt.hints || {};
 const s = testo(e) || (typeof e === 'string' ? e : '');
 const m = (e && e.message) || (typeof e === 'string' ? e : '');
 const st = Number(e && (e.status ?? e.statusCode)) || 0;
 const base = {causa: s || String(e), stack: e && e.stack, contesto: ctx};
 const h = e && (e.hint || e.errore) ? String(e.hint || e.errore) : null; // {errore: hint} = risposta delle Edge Functions di prima
 if (/PGRST202|Could not find the function|schema cache/i.test(s)) return new DxErrore('SERVER_CONFIG_SQL_MANCANTE', {...base, spiega: opt.sql ? `Sul server manca il file ${opt.sql}: questa parte non può funzionare finché non viene applicato.` : undefined});
 // 1. hint del database (errori di dominio scritti nelle funzioni SQL con «raise … using hint»)
 // messaggio scritto per le persone nelle funzioni SQL («raise exception '…'»): si mostra se il hint non ha un testo suo
 const umano = e && e.message && !/\b(PGRST|JWT|syntax|relation|column|function|null value|violates|duplicate|permission)\b/i.test(e.message) ? primaRiga(e.message) : undefined;
 if (h && /^dextera_/.test(h)){
  if (h === 'dextera_mfa') return new DxErrore('AUTH_VERIFICA_RICHIESTA', {...base, motivo: h, spiega: hints[h] || umano});
  if (/_sql$/.test(h)) return new DxErrore('SERVER_CONFIG_SQL_MANCANTE', {...base, motivo: h, spiega: hints[h]});
  if (PERMESSO_HINT.test(h)) return new DxErrore('AUTH_PERMESSO_NEGATO', {...base, motivo: h, spiega: hints[h] || umano});
  if (/limite|troppe|troppi/.test(h)) return new DxErrore('RETE_LIMITE_TROPPE_RICHIESTE', {...base, motivo: h, spiega: hints[h] || umano});
  if (/esiste|gia$|doppio/.test(h)) return new DxErrore('DATI_CONFLITTO_DUPLICATO', {...base, motivo: h, spiega: hints[h] || umano});
  return new DxErrore('DATI_REGOLA_VIOLATA', {...base, motivo: h, spiega: hints[h] || umano});
 }
 if (e && e.code === 'P0001' && umano) return new DxErrore('DATI_REGOLA_VIOLATA', {...base, spiega: umano});
 // 2. Supabase Auth
 if (ERRA[m]) return new DxErrore(ERRA[m], base);
 if (/captcha/i.test(s)) return new DxErrore('AUTH_CAPTCHA_FALLITO', base);
 if (/JWT expired|invalid JWT|refresh token|session.*(missing|expired)/i.test(s) || (st === 401 && !/login/i.test(s))) return new DxErrore('AUTH_SESSIONE_SCADUTA', base);
 // 3. PostgREST e PostgreSQL
 if (/PGRST202|Could not find the function|schema cache/i.test(s)) return new DxErrore('SERVER_CONFIG_SQL_MANCANTE', {...base, spiega: opt.sql ? `Sul server manca il file ${opt.sql}: questa parte non può funzionare finché non viene applicato.` : undefined});
 if (/\b23505\b|duplicate key|already exists/i.test(s) || st === 409) return new DxErrore('DATI_CONFLITTO_DUPLICATO', base);
 if (/\b42501\b|row-level security|permission denied/i.test(s) || st === 403) return new DxErrore('AUTH_PERMESSO_NEGATO', base);
 if (/\b(23502|23514|22P02|22001)\b|violates check constraint|invalid input syntax/i.test(s)) return new DxErrore('DATI_VALIDAZIONE_CAMPO', base);
 if (/\b429\b|rate limit|too many/i.test(s) || st === 429) return new DxErrore('RETE_LIMITE_TROPPE_RICHIESTE', base);
 // 4. rete
 if ((e && e.name) === 'AbortError' || /timeout|timed out|\b504\b/i.test(s) || st === 504 || st === 408) return new DxErrore('RETE_TECNICO_TIMEOUT', base);
 if (/Failed to fetch|NetworkError|Load failed|network|ERR_INTERNET|fetch failed/i.test(s) || (e && e.name === 'FunctionsFetchError')) return new DxErrore('RETE_TECNICO_IRRAGGIUNGIBILE', base);
 if (st >= 500) return new DxErrore('SERVER_TECNICO_INTERNO', base);
 // 5. bug del codice (TypeError, ReferenceError, RangeError, SyntaxError…) e tutto il resto
 // un «new Error('testo per le persone')» lanciato dal nostro codice vale come errore operativo generico (compatibilità con il codice
 // di prima: i codici nuovi usano errore(CODICE)); i bug del motore JavaScript hanno un nome loro (TypeError, ReferenceError…)
 if (e instanceof Error && e.name === 'Error' && e.message && !e.code) return new DxErrore('DATI_REGOLA_VIOLATA', {...base, spiega: primaRiga(e.message)});
 if (e instanceof Error && /^(TypeError|ReferenceError|RangeError|SyntaxError|URIError|EvalError|InternalError)$/.test(e.name)) return new DxErrore('APP_BUG_INATTESO', base);
 if (e && typeof e === 'object' && (e.code || e.message)) return new DxErrore('SERVER_TECNICO_INTERNO', base); // errore del server non riconosciuto
 return new DxErrore('APP_BUG_INATTESO', base);
}

// Contratto JSON (docs/errori.schema.json): quello che si mostra, si copia e (dalle Edge Functions) si manda. Mai lo stack.
const CTX = ['modulo', 'operazione', 'file', 'riga', 'campo'];
/**
 * @param {DxErrore} x errore normalizzato
 * @returns {object} contratto JSON (docs/errori.schema.json): error_code, categoria, gravita (da issues se ci sono, salvo gravità
 *   forzata), retry, http, testi, contesto filtrato sulle chiavi CTX (riga come numero), trace_id, timestamp, issues, motivo e causa
 *   se presenti. Mai lo stack.
 */
export function contratto(x){
 const d = x.definizione || CODICI[x.error_code] || CODICI.APP_BUG_INATTESO;
 const iss = (x.issues || []);
 const gravita = x.gravitaForzata || (iss.length && !iss.some(i => i.gravita === 'blocking') ? (iss.some(i => i.gravita === 'warning') ? 'warning' : 'info') : d.g);
 const c = {error_code: x.error_code, categoria: d.cat, gravita, retry: d.retry, http: d.http,
  titolo: x.titolo, spiega: x.spiega, azione: x.azione, contesto: Object.fromEntries(Object.entries(x.contesto || {}).filter(([k, v]) => v != null && v !== '' && CTX.includes(k)).map(([k, v]) => [k, k === 'riga' ? Number(v) : String(v)])),
  trace_id: x.trace_id, timestamp: x.timestamp, issues: iss.map(i => ({...i}))};
 if (x.motivo) c.motivo = x.motivo;
 if (x.causa) c.causa = x.causa;
 return c;
}

// testo breve per i messaggi di stato che esistono già (una riga): la spiegazione, o il titolo se manca
export const testoBreve = x => (x.spiega || x.titolo || 'Errore');

// testo dei dettagli tecnici da copiare per l'assistenza
export function dettagliTesto(c){
 return [`Codice: ${c.error_code}`, `Trace: ${c.trace_id}`, `Ora: ${c.timestamp}`,
  c.contesto && (c.contesto.modulo || c.contesto.operazione) ? `Dove: ${[c.contesto.modulo, c.contesto.operazione, c.contesto.file, c.contesto.campo].filter(Boolean).join(' · ')}` : '',
  c.motivo ? `Motivo: ${c.motivo}` : '', c.causa ? `Causa: ${c.causa}` : '',
  c.issues && c.issues.length ? `Punti: ${c.issues.length}` : '',
  typeof navigator !== 'undefined' ? `Browser: ${oscura(navigator.userAgent).slice(0, 160)}` : ''].filter(Boolean).join('\n');
}

// registro locale strutturato (console + sessionStorage «dextera-errori», ultimi 30): qui, e solo qui, c'è anche lo stack
const REG = 'dextera-errori', REG_MAX = 30;
let memoria = [];
/**
 * Scrive l'errore nel registro locale: memoria e sessionStorage 'dextera-errori' (ultimi REG_MAX, con lo stack oscurato e il percorso
 * della pagina) e, se con è vero, una riga in console (error per i tecnici, warn per gli operativi).
 * @param {DxErrore} x errore normalizzato
 * @param {{console?: boolean}} [opzioni]
 * @returns {object} il contratto dell'errore
 */
export function registra(x, {console: con = true} = {}){
 const c = contratto(x);
 const riga = {...c, stack: x.stackInterno ? oscura(x.stackInterno).slice(0, 2000) : null, url: typeof location !== 'undefined' ? location.pathname : null};
 memoria = [riga, ...memoria].slice(0, REG_MAX);
 try { if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(REG, JSON.stringify(memoria)); } catch (_) {}
 if (con && typeof console !== 'undefined') (c.categoria === 'tecnico' ? console.error : console.warn)('[dextera:errore]', JSON.stringify({error_code: c.error_code, trace_id: c.trace_id, contesto: c.contesto, causa: c.causa}));
 return c;
}
/**
 * @returns {object[]} righe del registro locale (dalla memoria, altrimenti da sessionStorage 'dextera-errori'), dalla più recente
 */
export function registro(){
 if (memoria.length) return memoria;
 try { return JSON.parse(sessionStorage.getItem(REG) || '[]'); } catch (_) { return []; }
}
/**
 * Svuota il registro locale (memoria e sessionStorage 'dextera-errori').
 */
export function svuotaRegistro(){ memoria = []; try { sessionStorage.removeItem(REG); } catch (_) {} }

// Esegue fn e trasforma l'eccezione in un esito: const r = await prova(() => …, {modulo, operazione}); if (r.errore) mostra(r.errore)
export async function prova(fn, ctx, opt){
 try { return {ok: true, valore: await fn()}; }
 catch (e) { const x = normalizza(e, ctx, opt); registra(x); return {ok: false, errore: contratto(x)}; }
}
// Per le chiamate Supabase che restituiscono {data, error}: dati o DxErrore lanciato
export function dati(r, ctx, opt){ if (r && r.error) throw normalizza(r.error, ctx, opt); return r ? r.data : null; }

// Confine globale: errori non gestiti (window.error, promesse rifiutate). Filtra il rumore dei browser e delle estensioni.
const RUMORE = /ResizeObserver loop|^Script error\.?$|chrome-extension:|moz-extension:|safari-web-extension:|AbortError: The play\(\) request/;
/**
 * Installa una volta per pagina (window.__dxConfine) i listener 'error' e 'unhandledrejection' di window: ogni errore non filtrato
 * (RUMORE, script di altre origini) passa da normalizza() e registra(); mostra(contratto) al massimo una volta ogni «ogni» ms.
 * In Node (senza window) non fa niente.
 * @param {{mostra?: function(object): void, contesto?: object, ogni?: number}} [o] funzione che mostra l'avviso, contesto di base, intervallo minimo in ms
 */
export function installaConfine({mostra, contesto = {modulo: 'Applicazione'}, ogni = 8000} = {}){
 if (typeof window === 'undefined' || window.__dxConfine) return;
 window.__dxConfine = true;
 let ultimo = 0;
 const gestisci = (e, op) => {
  const s = (e && (e.stack || e.message)) || String(e || '');
  if (RUMORE.test(s)) return;
  const x = normalizza(e, {...contesto, operazione: op}); registra(x);
  const ora = Date.now();
  if (mostra && ora - ultimo > ogni){ ultimo = ora; try { mostra(contratto(x)); } catch (_) {} }
 };
 window.addEventListener('error', ev => { if (ev.filename && !String(ev.filename).startsWith(location.origin)) return; gestisci(ev.error || ev.message, 'errore non gestito'); });
 window.addEventListener('unhandledrejection', ev => gestisci(ev.reason, 'operazione non completata'));
}
