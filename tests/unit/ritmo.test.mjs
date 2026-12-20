// Prove della logica di giorni e ora di studio, promemoria e ritmo consigliato (Livello 1 senza docente, fase 5; js/ritmo-logica.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { giornoSett, normaScelta, attiva, prossimoPromemoria, promemoriaDovuto, inizioSettimana, contaSettimana, sceltaTesto, isoGiorno }
  from '../../js/ritmo-logica.js';

// 21/12/2026 è un lunedì (ora locale)
const D = (g, h = 12, m = 0) => new Date(2026, 11, g, h, m, 0, 0);

test('giorno della settimana: lunedì = 1, domenica = 7', () => {
  assert.equal(giornoSett(D(21)), 1); assert.equal(giornoSett(D(26)), 6); assert.equal(giornoSett(D(27)), 7);
});

test('normaScelta pulisce giorni e ora; attiva vuole giorni, ora e niente «Non ora»', () => {
  assert.deepEqual(normaScelta({ giorni: [5, '1', 1, 9, 0, 3.5, 3], ora: '18:30' }), { giorni: [1, 3, 5], ora: '18:30' });
  assert.deepEqual(normaScelta({ giorni: 'x', ora: '25:00' }), { giorni: [], ora: null });
  assert.deepEqual(normaScelta(null), { giorni: [], ora: null });
  assert.equal(attiva({ giorni: [1], ora: '08:00' }), true);
  assert.equal(attiva({ giorni: [1], ora: '08:00', salta: 1 }), false);
  assert.equal(attiva({ giorni: [], ora: '08:00' }), false);
  assert.equal(attiva({ giorni: [1], ora: null }), false);
});

test('prossimo promemoria: oggi se l\'ora non è passata, altrimenti il primo giorno scelto dopo', () => {
  const s = { giorni: [1, 3, 5], ora: '18:30' };
  assert.deepEqual(prossimoPromemoria(s, D(21, 10)), D(21, 18, 30), 'lunedì mattina → lunedì 18:30');
  assert.deepEqual(prossimoPromemoria(s, D(21, 18, 30)), D(21, 18, 30), 'proprio all\'ora → adesso');
  assert.deepEqual(prossimoPromemoria(s, D(21, 19)), D(23, 18, 30), 'lunedì sera → mercoledì');
  assert.deepEqual(prossimoPromemoria(s, D(25, 20)), D(28, 18, 30), 'venerdì sera → lunedì dopo');
  assert.deepEqual(prossimoPromemoria({ giorni: [1], ora: '07:00' }, D(21, 8)), D(28, 7, 0), 'un giorno solo: la settimana dopo');
  assert.equal(prossimoPromemoria({ giorni: [1], ora: '07:00', salta: 1 }, D(21, 6)), null);
});

test('promemoria dovuto: solo nei giorni scelti e dopo l\'ora', () => {
  const s = { giorni: [1, 3], ora: '18:00' };
  assert.equal(promemoriaDovuto(s, D(21, 17, 59)), null);
  assert.equal(promemoriaDovuto(s, D(21, 18, 0)), '2026-12-21');
  assert.equal(promemoriaDovuto(s, D(21, 23, 50)), '2026-12-21');
  assert.equal(promemoriaDovuto(s, D(22, 20)), null, 'martedì non è scelto');
  assert.equal(promemoriaDovuto(null, D(21, 20)), null);
});

test('settimana da lunedì: conteggio dei satelliti accesi questa settimana', () => {
  assert.equal(isoGiorno(inizioSettimana(D(27, 23))), '2026-12-21', 'domenica → il lunedì prima');
  assert.equal(isoGiorno(inizioSettimana(D(21, 0))), '2026-12-21');
  const date = [D(20, 23, 59).toISOString(), D(21, 0, 1).toISOString(), D(24).toISOString(), D(28, 0, 0).toISOString(), null, 'x'];
  assert.equal(contaSettimana(date, D(26)), 2, 'domenica 20 e lunedì 28 fuori, date non valide ignorate');
  assert.equal(contaSettimana([], D(26)), 0);
});

test('testo della scelta', () => {
  assert.equal(sceltaTesto({ giorni: [5, 1, 3], ora: '18:30' }), 'lun, mer e ven alle 18:30');
  assert.equal(sceltaTesto({ giorni: [2], ora: '09:00' }), 'il martedì alle 09:00');
  assert.equal(sceltaTesto({ giorni: [7], ora: '09:00' }), 'la domenica alle 09:00');
  assert.equal(sceltaTesto({ giorni: [1, 2, 3, 4, 5, 6, 7], ora: '21:00' }), 'tutti i giorni alle 21:00');
  assert.equal(sceltaTesto({ giorni: [1], ora: '09:00', salta: 1 }), '');
});
