// Prova SQL (PGlite) dei giorni e dell'ora di studio (Livello 1 senza docente, fase 5; 20270304090000_dextera_ritmo.sql):
// la scelta la legge, la scrive e la cancella solo la persona (RLS), nemmeno lo staff; giorni puliti, ora controllata, data nel futuro
// → adesso, cancellata con l'account, file rieseguibile. Senza PGlite la prova si salta (vedi docs/testing.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { caricaPGlite, creaDatabase, come } from './carica.mjs';

const PGlite = await caricaPGlite();
const salta = PGlite ? false : 'PGlite non trovato (PGLITE_DIR=<cartella con node_modules/@electric-sql/pglite>)';
// esegue come uid e restituisce il messaggio d'errore ('' se non c'è); il savepoint lascia la transazione usabile per il rollback
const errore = (db, uid, sql, par = []) => come(db, uid, async tx => { await tx.exec('savepoint s');
  try { await tx.query(sql, par); return ''; } catch (e) { await tx.exec('rollback to savepoint s'); return e.message; } });

test('ritmo di studio: solo la persona lo vede e lo cambia; valori controllati; cancellato con l\'account', { skip: salta }, async () => {
  const { db } = await creaDatabase(PGlite);
  const u = async e => (await db.query(`insert into auth.users (email) values ($1) returning id`, [e])).rows[0].id;
  const a = await u('a@x.it'), b = await u('b@x.it'), adm = await u('adm@x.it');
  await db.query(`insert into public.dextera_admin (user_id) values ($1)`, [adm]).catch(() => {});
  await come(db, a, tx => tx.query(`insert into public.dextera_ritmo (user_id, giorni, ora, aggiornato_il)
    values ($1, '{5,1,3,1}', '18:30', now() + interval '2 days')`, [a]), { tieni: true });
  const mio = await come(db, a, tx => tx.query(`select giorni, ora, saltato, aggiornato_il <= now() + interval '1 second' as ok from public.dextera_ritmo`));
  assert.deepEqual(mio.rows, [{ giorni: [1, 3, 5], ora: '18:30', saltato: false, ok: true }], 'giorni in ordine senza doppioni, data riportata a adesso');
  assert.equal((await come(db, b, tx => tx.query(`select * from public.dextera_ritmo`))).rows.length, 0, 'un altro studente non lo vede');
  assert.equal((await come(db, adm, tx => tx.query(`select * from public.dextera_ritmo`), { aal: 'aal2' })).rows.length, 0, 'nemmeno un amministratore');
  assert.match(await errore(db, null, `select * from public.dextera_ritmo`), /permission denied/, 'anonimo: nessun permesso');
  assert.match(await errore(db, b, `insert into public.dextera_ritmo (user_id, giorni, ora) values ($1, '{1}', '08:00')`, [a]), /row-level security|duplicate/, 'scrivere per un altro: rifiutato');
  const up = await come(db, b, tx => tx.query(`update public.dextera_ritmo set ora = '07:00' where user_id = $1`, [a]), { tieni: true });
  const del = await come(db, b, tx => tx.query(`delete from public.dextera_ritmo where user_id = $1`, [a]), { tieni: true });
  assert.equal(up.affectedRows || 0, 0); assert.equal(del.affectedRows || 0, 0);
  assert.match(await errore(db, a, `update public.dextera_ritmo set user_id = $1`, [b]), /permission denied/, 'user_id non si cambia');
  assert.match(await errore(db, a, `update public.dextera_ritmo set ora = '24:00'`), /check constraint/);
  assert.match(await errore(db, a, `update public.dextera_ritmo set giorni = '{0}'`), /check constraint/);
  assert.match(await errore(db, a, `update public.dextera_ritmo set giorni = '{8}'`), /check constraint/);
  await come(db, a, tx => tx.query(`update public.dextera_ritmo set saltato = true, ora = null, giorni = '{}'`), { tieni: true });
  assert.deepEqual((await db.query(`select giorni, ora, saltato from public.dextera_ritmo where user_id = $1`, [a])).rows[0], { giorni: [], ora: null, saltato: true }, '«Non ora»');
  await db.query(`delete from auth.users where id = $1`, [a]);
  assert.equal((await db.query(`select count(*)::int n from public.dextera_ritmo`)).rows[0].n, 0, 'cancellato con l\'account');
  await db.exec(readFileSync(new URL('../../supabase/migrations/20270304090000_dextera_ritmo.sql', import.meta.url), 'utf8'));
  await db.close();
});
