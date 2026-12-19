// Integrazione: il caso «pacchetto calcolo» dall'origine al contratto. Validatore vero (js/pacchetto.js), pacchetti veri
// (docs/giochi-luiss/pacchetti/), normalizzazione e componente degli errori.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {valida, fileUsati} from '../../js/pacchetto.js';
import {normalizza, contratto, esitoDaValidazione, errore} from '../../js/errori.js';
import {erroreHtml} from '../../js/errori-ui.js';
import {controlla} from '../helpers/schema.mjs';

const SCHEMA = JSON.parse(fs.readFileSync(new URL('../../docs/errori.schema.json', import.meta.url)));
const DIR = new URL('../../docs/giochi-luiss/pacchetti/', import.meta.url);
const PACCHI = fs.readdirSync(DIR).filter(d => fs.existsSync(new URL(d + '/dextera-pack.json', DIR)));
const man = d => JSON.parse(fs.readFileSync(new URL(d + '/dextera-pack.json', DIR)));
const ESITO = (v, file) => esitoDaValidazione(v, {codice: 'PACCHETTO_VALIDAZIONE_CONTENUTO', codiceAvvisi: 'PACCHETTO_VALIDAZIONE_AVVISI',
 contesto: {modulo: 'Pacchetti', operazione: 'Controllo del pacchetto', file},
 classifica: t => /già stata pubblicata|deve essere più alta/.test(t) ? 'PACCHETTO_VERSIONE_CONFLITTO' : null});

test('regressione: «domande» numerica (Calcolo a mente) non rompe la lettura dei file', () => {
 const m = man('luiss-calcolo');
 assert.ok(m.attivita.some(a => typeof a.domande === 'number'), 'il pacchetto ha davvero domande numeriche');
 assert.doesNotThrow(() => fileUsati(m, []));
 assert.equal(fileUsati(m, []).size, 0);
 // il codice di prima falliva proprio così
 assert.throws(() => { for (const a of m.attivita) for (const q of (a && a.domande) || []) void q; }, /not iterable/);
});

test('tutti i pacchetti LUISS: file usati calcolati e pacchetto valido senza errori', () => {
 assert.ok(PACCHI.length >= 6, PACCHI.join(','));
 for (const d of PACCHI){
  const m = man(d);
  assert.doesNotThrow(() => fileUsati(m, []), d);
  const v = valida(m, {file: {}, app: '9.9.9'});
  assert.deepEqual(v.err, [], d + ': ' + v.err.join(' | '));
  const e = ESITO(v, d + '.zip');
  if (e) { assert.equal(e.gravita, 'warning', d); assert.deepEqual(controlla(SCHEMA, e), []); }
 }
});

test('pacchetto calcolo con più errori: un esito con issues[] e il percorso di ogni punto', () => {
 const m = man('luiss-calcolo');
 m.attivita[0] = {...m.attivita[0], livello: 9, domande: 'dieci', modelli: ['percentuale', 'inesistente']};
 m.attivita[1] = {...m.attivita[1], modo: 'a occhio'};
 const v = valida(m, {file: {}, app: '9.9.9'});
 assert.ok(v.err.length >= 4, v.err.join(' | '));
 const e = ESITO(v, 'luiss-calcolo.zip');
 assert.equal(e.error_code, 'PACCHETTO_VALIDAZIONE_CONTENUTO');
 assert.equal(e.categoria, 'operativo'); assert.equal(e.gravita, 'blocking'); assert.equal(e.retry, false); assert.equal(e.http, 422);
 assert.equal(e.contesto.file, 'luiss-calcolo.zip');
 assert.equal(e.issues.filter(i => i.gravita === 'blocking').length, v.err.length);
 assert.ok(e.issues.every(i => i.percorso && /^Attività \d/.test(i.percorso)), JSON.stringify(e.issues));
 assert.ok(e.issues.some(i => i.campo === 'livello'));
 assert.deepEqual(controlla(SCHEMA, e), []);
 const h = erroreHtml(e);
 assert.match(h, /Il pacchetto ha degli errori/); assert.match(h, new RegExp(`Da correggere \\(${v.err.length}\\)`));
});

test('versione già pubblicata: codice di conflitto 409', () => {
 const e = ESITO({err: ['La versione 1.0.0 di «luiss-calcolo» è già stata pubblicata: aumenta la versione nel manifesto.'], avv: []}, 'luiss-calcolo.zip');
 assert.equal(e.error_code, 'PACCHETTO_VERSIONE_CONFLITTO'); assert.equal(e.http, 409);
});

test('manifesto non JSON e zip rovinato: errori operativi con il file', () => {
 const j = contratto(normalizza(errore('PACCHETTO_VALIDAZIONE_MANIFESTO', {spiega: 'dextera-pack.json non è un JSON valido (Unexpected token).', contesto: {file: 'dextera-pack.json'}}), {modulo: 'Pacchetti', operazione: 'Lettura del pacchetto', file: 'x.zip'}));
 assert.equal(j.categoria, 'operativo'); assert.equal(j.contesto.file, 'dextera-pack.json'); assert.deepEqual(controlla(SCHEMA, j), []);
 const z = contratto(errore('PACCHETTO_FILE_ILLEGGIBILE'));
 assert.equal(z.error_code, 'PACCHETTO_FILE_ILLEGGIBILE'); assert.match(z.azione, /\.zip/);
});

test('l\'errore dello screenshot nel nuovo standard: errore interno, contesto, niente testo tecnico in vista', () => {
 let raw; try { for (const q of 10) void q; } catch (x) { raw = x; }
 const e = contratto(normalizza(raw, {modulo: 'Pacchetti', operazione: 'Lettura del pacchetto', file: 'luiss-calcolo.zip'}));
 assert.equal(e.error_code, 'APP_BUG_INATTESO'); assert.equal(e.categoria, 'tecnico');
 assert.equal(e.titolo, 'Errore interno');
 assert.deepEqual(e.contesto, {modulo: 'Pacchetti', operazione: 'Lettura del pacchetto', file: 'luiss-calcolo.zip'});
 const h = erroreHtml(e, {id: 'pk-esito'});
 assert.doesNotMatch(h.split('<details class="dxe-det">')[0], /iterable|Symbol/);
 assert.match(h, /is not iterable/); // solo nei dettagli tecnici, per l'assistenza
 assert.deepEqual(controlla(SCHEMA, e), []);
});
