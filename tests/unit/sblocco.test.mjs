// Prove di unità dello sblocco «dopo il satellite precedente» (Livello 1 senza docente, fase di codice 1; js/sblocco-logica.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { satPrimaDi, provaApertaAv, combina } from '../../js/sblocco-logica.js';

const S = [{ id: 'a', lezione: 1 }, { id: 'b', lezione: 2 }, { id: 'c', lezione: 3 }, { id: 'd' }];
const accesi = (...ids) => s => ids.includes(s.id);

test('il primo satellite è sempre aperto, gli altri dopo il precedente acceso', () => {
  assert.equal(satPrimaDi(S, 'a', accesi()), null);
  assert.equal(satPrimaDi(S, 'b', accesi())?.id, 'a');
  assert.equal(satPrimaDi(S, 'b', accesi('a')), null);
  assert.equal(satPrimaDi(S, 'c', accesi('a'))?.id, 'b');   // a catena: c aspetta b
  assert.equal(satPrimaDi(S, 'c', accesi('b')), null);      // conta solo quello subito prima
});

test('un satellite fuori dall\'elenco (ospite) e un elenco vuoto non chiudono', () => {
  assert.equal(satPrimaDi(S, 'zz', accesi()), null);
  assert.equal(satPrimaDi([], 'a', accesi()), null);
  assert.equal(satPrimaDi(null, 'a', accesi()), null);
});

test('prove: aperte quando sono accesi i satelliti con lezione fino alla loro', () => {
  assert.equal(provaApertaAv(S, 2, accesi('a')), false);
  assert.equal(provaApertaAv(S, 2, accesi('a', 'b')), true);
  assert.equal(provaApertaAv(S, 0, accesi()), true);
  assert.equal(provaApertaAv(S, 9, accesi('a', 'b', 'c')), true); // «d» non ha lezione: non conta
});

test('più fonti: vince «dopo la lezione dal vivo», la frequenza vale se una la chiede', () => {
  assert.equal(combina([]), null);
  assert.deepEqual(combina([{ sblocco: 'avanzamento', frequenza: false }]), { sblocco: 'avanzamento', frequenza: false });
  assert.deepEqual(combina([{ sblocco: 'avanzamento', frequenza: false }, { sblocco: 'data', frequenza: true }]), { sblocco: 'data', frequenza: true });
  assert.deepEqual(combina([{ sblocco: 'avanzamento', frequenza: false }, { sblocco: 'avanzamento', frequenza: true }]), { sblocco: 'avanzamento', frequenza: true });
});
