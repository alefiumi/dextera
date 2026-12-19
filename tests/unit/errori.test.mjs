// Unità: tassonomia, normalizzazione, contratto e sicurezza dei messaggi (js/errori.js). node --test tests/unit
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {CODICI, GRAVITA, CATEGORIE, codiceValido, normalizza, contratto, errore, issue, oscura, esitoDaValidazione, DxErrore, prova, dati, registra, registro, svuotaRegistro, dettagliTesto} from '../../js/errori.js';
import {controlla} from '../helpers/schema.mjs';

const SCHEMA = JSON.parse(fs.readFileSync(new URL('../../docs/errori.schema.json', import.meta.url)));
const valido = c => { const e = controlla(SCHEMA, JSON.parse(JSON.stringify(c))); assert.deepEqual(e, [], e.join('\n')); };
const cod = (e, ctx, o) => contratto(normalizza(e, ctx, o)).error_code;
const STACK = /\n\s+at\s|\.js:\d+:\d+|\.mjs:\d+|webpack|node:internal/;

test('ogni codice rispetta DOMINIO_CATEGORIA_MOTIVO e ha tutti i campi', () => {
 for (const [k, d] of Object.entries(CODICI)){
  assert.ok(codiceValido(k), k);
  assert.ok(CATEGORIE.includes(d.cat), k + ' categoria');
  assert.ok(GRAVITA.includes(d.g), k + ' gravità');
  assert.equal(typeof d.retry, 'boolean', k);
  assert.ok(Number.isInteger(d.http) && d.http >= 0 && d.http < 600, k + ' http');
  for (const c of ['titolo', 'spiega', 'azione']) assert.ok(d[c] && d[c].length > 3 && !/\d{3}\b.*error|stack/i.test(d[c]), `${k}.${c}`);
 }
 assert.equal(codiceValido('ERRORE'), false);
 assert.equal(codiceValido('PACCHETTO_INVENTATO_X'), false);
});

test('ogni codice produce un contratto valido per lo schema', () => {
 for (const k of Object.keys(CODICI)) valido(contratto(errore(k, {contesto: {modulo: 'Prova', operazione: 'x'}})));
});

test('errori operativi (dominio e validazione) dal database', () => {
 const hints = {dextera_soglia: 'La soglia è un numero intero da 1 in su.'};
 const x = contratto(normalizza({message: 'soglia', code: 'P0001', hint: 'dextera_soglia'}, {modulo: 'Regole'}, {hints}));
 assert.equal(x.error_code, 'DATI_REGOLA_VIOLATA');
 assert.equal(x.categoria, 'operativo');
 assert.equal(x.spiega, hints.dextera_soglia);
 assert.equal(x.motivo, 'dextera_soglia');
 assert.equal(cod({hint: 'dextera_admin', message: 'x'}), 'AUTH_PERMESSO_NEGATO');
 assert.equal(cod({hint: 'dextera_mfa', message: 'x'}), 'AUTH_VERIFICA_RICHIESTA');
 assert.equal(cod({hint: 'dextera_account_esiste'}), 'DATI_CONFLITTO_DUPLICATO');
 assert.equal(cod({hint: 'dextera_account_sql'}), 'SERVER_CONFIG_SQL_MANCANTE');
 assert.equal(cod({hint: 'dextera_account_email_limite'}), 'RETE_LIMITE_TROPPE_RICHIESTE');
 assert.equal(cod({code: '23505', message: 'duplicate key value violates unique constraint "x_pkey"'}), 'DATI_CONFLITTO_DUPLICATO');
 assert.equal(cod({code: '42501', message: 'new row violates row-level security policy for table "mastery"'}), 'AUTH_PERMESSO_NEGATO');
 assert.equal(cod({code: '23514', message: 'new row violates check constraint'}), 'DATI_VALIDAZIONE_CAMPO');
 // messaggio di una «raise exception» senza hint: si mostra (è scritto per le persone)
 const r = contratto(normalizza({code: 'P0001', message: 'Questa classe è archiviata.'}));
 assert.equal(r.error_code, 'DATI_REGOLA_VIOLATA'); assert.equal(r.spiega, 'Questa classe è archiviata.');
 // un hint senza testo usa il messaggio, ma non quello tecnico
 assert.equal(contratto(normalizza({hint: 'dextera_x', message: 'column "foo" does not exist'})).spiega, CODICI.DATI_REGOLA_VIOLATA.spiega);
});

test('accesso: credenziali, email, sessione, captcha', () => {
 assert.equal(cod({message: 'Invalid login credentials', status: 400}), 'AUTH_CREDENZIALI_ERRATE');
 assert.equal(cod({message: 'Email not confirmed'}), 'AUTH_EMAIL_NON_CONFERMATA');
 assert.equal(cod({message: 'JWT expired', code: 'PGRST301'}), 'AUTH_SESSIONE_SCADUTA');
 assert.equal(cod({message: 'captcha protection: request disallowed'}), 'AUTH_CAPTCHA_FALLITO');
});

test('errori tecnici e infrastrutturali', () => {
 const net = new TypeError('Failed to fetch');
 const x = contratto(normalizza(net, {modulo: 'Utenti'}));
 assert.equal(x.error_code, 'RETE_TECNICO_IRRAGGIUNGIBILE'); assert.equal(x.categoria, 'tecnico'); assert.equal(x.retry, true);
 assert.equal(cod(new TypeError('Load failed')), 'RETE_TECNICO_IRRAGGIUNGIBILE');
 assert.equal(cod({name: 'FunctionsFetchError', message: 'Failed to send a request to the Edge Function'}), 'RETE_TECNICO_IRRAGGIUNGIBILE');
 const ab = new Error('signal is aborted'); ab.name = 'AbortError';
 assert.equal(cod(ab), 'RETE_TECNICO_TIMEOUT');
 assert.equal(cod({message: 'upstream error', status: 503}), 'SERVER_TECNICO_INTERNO');
 assert.equal(cod({code: 'PGRST202', message: 'Could not find the function public.dextera_x'}), 'SERVER_CONFIG_SQL_MANCANTE');
 assert.match(contratto(normalizza({code: 'PGRST202'}, {}, {sql: '20270227090000_x.sql'})).spiega, /20270227090000_x\.sql/);
 assert.equal(cod({message: 'Too many requests', status: 429}), 'RETE_LIMITE_TROPPE_RICHIESTE');
 assert.equal(cod({code: 'XX000', message: 'qualcosa di strano'}), 'SERVER_TECNICO_INTERNO');
});

test('bug del codice: categoria tecnica, niente stack in vista, causa oscurata', () => {
 let e; try { const n = 10; for (const _ of n) {} } catch (x) { e = x; }
 const x = normalizza(e, {modulo: 'Pacchetti', operazione: 'Lettura', file: 'luiss-calcolo.zip'});
 const c = contratto(x);
 assert.equal(c.error_code, 'APP_BUG_INATTESO');
 assert.equal(c.categoria, 'tecnico'); assert.equal(c.gravita, 'blocking'); assert.equal(c.retry, false);
 assert.equal(c.contesto.file, 'luiss-calcolo.zip');
 assert.match(c.causa, /not iterable/);
 for (const k of ['titolo', 'spiega', 'azione', 'causa']) assert.doesNotMatch(c[k], STACK, k);
 assert.ok(!('stack' in c));
 assert.doesNotMatch(c.spiega, /iterable|TypeError/); // il messaggio tecnico non è la spiegazione
 valido(c);
});

test('new Error con un testo per le persone resta operativo (compatibilità)', () => {
 const c = contratto(normalizza(new Error('Scegli prima una galassia.')));
 assert.equal(c.error_code, 'DATI_REGOLA_VIOLATA'); assert.equal(c.spiega, 'Scegli prima una galassia.');
});

test('oscura token, chiavi, email e password', () => {
 const s = oscura('eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abcDEF_123 sk_live_ABCDEFGH1234 mario.rossi@example.com password=segreta apikey: xyz');
 for (const x of ['eyJhbGci', 'sk_live_ABCD', 'mario.rossi', 'segreta', 'xyz']) assert.ok(!s.includes(x), x + ' → ' + s);
 const c = contratto(normalizza({message: 'Errore per mario@x.it con token eyJa.eyJb.ccc', code: 'XX000'}));
 assert.ok(!c.causa.includes('mario@x.it') && !c.causa.includes('eyJa.eyJb'));
});

test('contesto: si uniscono i livelli e restano solo i campi ammessi', () => {
 const x = errore('PACCHETTO_VALIDAZIONE_MANIFESTO', {contesto: {file: 'dextera-pack.json'}});
 const c = contratto(normalizza(x, {modulo: 'Pacchetti', operazione: 'Lettura', segreto: 'no', riga: '7'}));
 assert.deepEqual(c.contesto, {file: 'dextera-pack.json', modulo: 'Pacchetti', operazione: 'Lettura', riga: 7});
});

test('issue() ricava percorso e campo dal testo del validatore', () => {
 const i = issue('Attività 1 («Calcolo a mente»): «livello» 1, 2 o 3.');
 assert.equal(i.percorso, 'Attività 1 («Calcolo a mente»)'); assert.equal(i.campo, 'livello'); assert.equal(i.gravita, 'blocking');
 assert.equal(issue('x').percorso, undefined);
});

test('esitoDaValidazione: errori multipli, soli avvisi, nulla', () => {
 assert.equal(esitoDaValidazione({err: [], avv: []}), null);
 const w = esitoDaValidazione({err: [], avv: ['Attività 2: il modello «media» non ha la stima.']}, {codice: 'PACCHETTO_VALIDAZIONE_CONTENUTO', codiceAvvisi: 'PACCHETTO_VALIDAZIONE_AVVISI'});
 assert.equal(w.error_code, 'PACCHETTO_VALIDAZIONE_AVVISI'); assert.equal(w.gravita, 'warning'); valido(w);
 const b = esitoDaValidazione({err: ['A: «x» manca.', 'B: «y» manca.'], avv: ['C: forse.']}, {codice: 'PACCHETTO_VALIDAZIONE_CONTENUTO', contesto: {modulo: 'Pacchetti'}});
 assert.equal(b.error_code, 'PACCHETTO_VALIDAZIONE_CONTENUTO'); assert.equal(b.gravita, 'blocking'); assert.equal(b.issues.length, 3);
 assert.deepEqual(b.issues.map(i => i.gravita), ['blocking', 'blocking', 'warning']); valido(b);
 const v = esitoDaValidazione({err: ['La versione 1.0.0 di «p» è già stata pubblicata: aumenta la versione nel manifesto.']}, {codice: 'PACCHETTO_VALIDAZIONE_CONTENUTO', classifica: t => /già stata pubblicata/.test(t) ? 'PACCHETTO_VERSIONE_CONFLITTO' : null});
 assert.equal(v.error_code, 'PACCHETTO_VERSIONE_CONFLITTO'); assert.equal(v.http, 409);
});

test('contratto delle Edge Functions riconosciuto così com\'è', () => {
 const srv = {error: {error_code: 'SERVER_TECNICO_INTERNO', titolo: 'Errore del server', spiega: 'S', azione: 'A', contesto: {modulo: 'Nuovi account'}, trace_id: 'dx-abc-0123456789', timestamp: '2026-12-19T10:00:00.000Z', issues: []}};
 const c = contratto(normalizza(srv, {operazione: 'Crea'}));
 assert.equal(c.trace_id, 'dx-abc-0123456789'); assert.equal(c.contesto.modulo, 'Nuovi account'); assert.equal(c.contesto.operazione, 'Crea'); valido(c);
});

test('prova() e dati(): eccezioni e {error} diventano esiti', async () => {
 svuotaRegistro();
 const r = await prova(async () => { throw new TypeError('Failed to fetch'); }, {modulo: 'X'});
 assert.equal(r.ok, false); assert.equal(r.errore.error_code, 'RETE_TECNICO_IRRAGGIUNGIBILE');
 assert.equal((await prova(() => 5)).valore, 5);
 assert.throws(() => dati({error: {hint: 'dextera_admin'}}), x => x instanceof DxErrore && x.error_code === 'AUTH_PERMESSO_NEGATO');
 assert.equal(dati({data: [1]}).length, 1);
 // il registro locale tiene anche lo stack, il contratto no
 let e; try { null.x; } catch (x) { e = x; }
 registra(normalizza(e), {console: false});
 const L = registro(); assert.ok(L.length >= 2); assert.ok(L[0].stack && /TypeError|Cannot read/.test(L[0].stack));
});

test('dettagli da copiare: codice, trace, ora; niente stack', () => {
 let e; try { undefined.y; } catch (x) { e = x; }
 const c = contratto(normalizza(e, {modulo: 'App'}));
 const t = dettagliTesto(c);
 assert.match(t, /Codice: APP_BUG_INATTESO/); assert.match(t, /Trace: dx-/); assert.match(t, /Ora: \d{4}-/);
 assert.doesNotMatch(t, STACK);
});
