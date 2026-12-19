// Unità: componente degli errori (js/errori-ui.js), senza browser: HTML prodotto, contratto informativo, sicurezza.
import test from 'node:test';
import assert from 'node:assert/strict';
import {erroreHtml} from '../../js/errori-ui.js';
import {normalizza, contratto, errore, esitoDaValidazione} from '../../js/errori.js';

test('inline: titolo, spiegazione, dove, cosa fare, dettagli chiusi con codice e trace', () => {
 const c = contratto(errore('PACCHETTO_VALIDAZIONE_MANIFESTO', {contesto: {modulo: 'Pacchetti', operazione: 'Lettura del pacchetto', file: 'x.zip'}}));
 const h = erroreHtml(c, {id: 'pk-esito'});
 assert.match(h, /role="alert"/);
 assert.match(h, /id="pk-esito" tabindex="-1"/);
 assert.match(h, /class="dxe-t"[^]*Manifesto non valido/);
 assert.match(h, /Dove:<\/span> Pacchetti · Lettura del pacchetto · file «x\.zip»/);
 assert.match(h, /Cosa fare:/);
 assert.match(h, /<details class="dxe-det"><summary>Dettagli tecnici<\/summary>/);
 assert.ok(h.includes(c.error_code) && h.includes(c.trace_id) && h.includes(c.timestamp));
 assert.match(h, /data-dxerr-copia="dx-/);
 assert.doesNotMatch(h, /<details class="dxe-det" open/);
});

test('l\'HTML dei messaggi è sempre escapato', () => {
 const c = contratto(normalizza({code: 'P0001', message: '<img src=x onerror=alert(1)>'}, {modulo: '<b>m</b>'}));
 const h = erroreHtml(c);
 assert.ok(!h.includes('<img src=x') && !h.includes('<b>m</b>'));
 assert.ok(h.includes('&lt;img'));
});

test('warning: role status; riprova solo se si può riprovare', () => {
 const w = esitoDaValidazione({err: [], avv: ['A: forse.']});
 assert.match(erroreHtml(w), /role="status"/);
 const r = contratto(normalizza(new TypeError('Failed to fetch')));
 assert.match(erroreHtml(r, {riprova: 'pkretry'}), /data-a="pkretry">Riprova/);
 const nr = contratto(errore('AUTH_PERMESSO_NEGATO'));
 assert.doesNotMatch(erroreHtml(nr, {riprova: 'x'}), />Riprova</);
});

test('pannello degli errori multipli: gruppi per gravità e «Mostra gli altri» oltre 8', () => {
 const err = Array.from({length: 12}, (_, i) => `Attività 1, esercizio ${i + 1}: «x» manca.`);
 const c = esitoDaValidazione({err, avv: ['Attività 2: controlla.']}, {codice: 'PACCHETTO_VALIDAZIONE_CONTENUTO'});
 const h = erroreHtml(c);
 assert.match(h, /dxe-v-pannello/);
 assert.match(h, /Da correggere \(12\)/); assert.match(h, /Da controllare \(1\)/);
 assert.match(h, /Mostra gli altri 4/);
 assert.ok(h.indexOf('Da correggere') < h.indexOf('Da controllare'));
 assert.match(h, /<span class="dxe-dove">Attività 1, esercizio 1<\/span> «x» manca\./);
});

test('un bug non mostra mai lo stack né il messaggio tecnico fuori dai dettagli', () => {
 let e; try { const n = 10; for (const _ of n) {} } catch (x) { e = x; }
 const c = contratto(normalizza(e, {modulo: 'Pacchetti'}));
 const h = erroreHtml(c);
 const fuori = h.split('<details class="dxe-det">')[0];
 assert.doesNotMatch(fuori, /iterable|TypeError|\.js:\d+/);
 assert.doesNotMatch(h, /\n\s+at\s/);
 assert.match(h, /Errore interno/);
});
