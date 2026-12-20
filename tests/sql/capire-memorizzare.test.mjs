// Prova SQL (PGlite) di «Capire prima di memorizzare», fasi 2 e 3 (docs/capire-memorizzare/piano.md):
// - 20270303100000_dextera_dati_ricordare.sql: «dr» dei quesiti e «ricordare» dei passi ammessi e controllati;
// - 20270303110000_dextera_immagini.sql: l'immagine la legge, la scrive e la cancella solo lo studente (RLS), nemmeno lo staff;
//   testo controllato, data nel futuro → adesso, cancellata con l'account. Senza PGlite la prova si salta (vedi docs/testing.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { caricaPGlite, creaDatabase, come } from './carica.mjs';

const PGlite = await caricaPGlite();
const salta = PGlite ? false : 'PGlite non trovato (PGLITE_DIR=<cartella con node_modules/@electric-sql/pglite>)';
const valido = (db, amb, id, tipo, dati, tolto = false) =>
  db.query(`select private.nodo_valido($1, $2, $3, $4::jsonb, false, $5)`, [amb, id, tipo, JSON.stringify(dati), tolto]);
// esegue come uid e restituisce il messaggio d'errore ('' se non c'è); il savepoint lascia la transazione usabile per il rollback
const errore = (db, uid, sql, par = []) => come(db, uid, async tx => { await tx.exec('savepoint s');
  try { await tx.query(sql, par); return ''; } catch (e) { await tx.exec('rollback to savepoint s'); return e.message; } });
const Q = { passo: 'luiss-vf.2', d: 'Domanda?', o: ['giusta', 'sbagliata'], x: 'Perché.' };

test('dato da ricordare: dr dei quesiti e ricordare dei passi', { skip: salta }, async () => {
  const { db } = await creaDatabase(PGlite);
  for (const dr of ['nome', 'data', 'sigla', 'formula', 'elenco']) await valido(db, 'domande', 'q.luiss.vf.11', 'domanda', { ...Q, dr });
  await valido(db, 'domande', 'q.luiss.vf.11', 'domanda', { ...Q, dr: null });
  await assert.rejects(valido(db, 'domande', 'q.luiss.vf.11', 'domanda', { ...Q, dr: 'logica' }), /dato da ricordare/);
  await assert.rejects(valido(db, 'domande', 'q.luiss.vf.11', 'domanda', { ...Q, dr: 3 }), /dato da ricordare/);
  await valido(db, 'mappa', 'piede.1', 'passo', { ricordare: true });
  await valido(db, 'mappa', 'piede.1', 'passo', { ricordare: ['o.calcaneus', 'o.talus'] });
  await assert.rejects(valido(db, 'mappa', 'piede.1', 'passo', { ricordare: false }), /dati da ricordare/);
  await assert.rejects(valido(db, 'mappa', 'piede.1', 'passo', { ricordare: ['o.talus', 'o.talus'] }), /dati da ricordare/);
  await assert.rejects(valido(db, 'mappa', 'piede.1', 'passo', { ricordare: ['<b>'] }), /dati da ricordare/);
  await assert.rejects(valido(db, 'mappa', 'piede', 'satellite', { ricordare: true }), /campo non ammesso/); // solo sul passo
  // i campi di prima restano ammessi (copia di nodo_campi)
  await valido(db, 'domande', 'q.luiss.vf.11', 'domanda', { ...Q, t: 'Trappola', ty: 'Tipo', f: [1, 0] });
  await valido(db, 'mappa', 'piede', 'satellite', { attivita: ['pacco/attivita'] });
  // il file si può rieseguire
  await db.exec(readFileSync(new URL('../../supabase/migrations/20270303100000_dextera_dati_ricordare.sql', import.meta.url), 'utf8'));
  await assert.rejects(valido(db, 'domande', 'q.luiss.vf.11', 'domanda', { ...Q, dr: 'x' }), /dato da ricordare/);
  await db.close();
});

test('immagini: solo lo studente le vede e le cambia, nemmeno lo staff; cancellate con l\'account', { skip: salta }, async () => {
  const { db } = await creaDatabase(PGlite);
  const u = async e => (await db.query(`insert into auth.users (email) values ($1) returning id`, [e])).rows[0].id;
  const a = await u('a@x.it'), b = await u('b@x.it'), adm = await u('adm@x.it');
  await db.query(`insert into public.dextera_admin (user_id) values ($1)`, [adm]).catch(() => {});
  await come(db, a, tx => tx.query(`insert into public.dextera_immagini (user_id, voce, testo, aggiornata_il)
    values ($1, 'q.aba.basi.01', '  un elefante che balla il tango  ', now() + interval '3 days')`, [a]), { tieni: true });
  const mia = await come(db, a, tx => tx.query(`select testo, aggiornata_il <= now() + interval '1 second' as ok from public.dextera_immagini`));
  assert.deepEqual(mia.rows, [{ testo: 'un elefante che balla il tango', ok: true }], 'testo ripulito, data nel futuro riportata a adesso');
  assert.equal((await come(db, b, tx => tx.query(`select * from public.dextera_immagini`))).rows.length, 0, 'un altro studente non la vede');
  assert.equal((await come(db, adm, tx => tx.query(`select * from public.dextera_immagini`), { aal: 'aal2' })).rows.length, 0, 'nemmeno un amministratore');
  assert.equal((await come(db, null, tx => tx.query(`select 1`))).rows.length, 1);
  assert.match(await errore(db, null, `select * from public.dextera_immagini`), /permission denied/, 'anonimo: nessun permesso');
  assert.match(await errore(db, b, `insert into public.dextera_immagini (user_id, voce, testo) values ($1, 'q.x.01', 'finta')`, [a]), /row-level security/, 'scrivere per un altro: rifiutato');
  const up = await come(db, b, tx => tx.query(`update public.dextera_immagini set testo = 'cambiata' where user_id = $1`, [a]), { tieni: true });
  const del = await come(db, b, tx => tx.query(`delete from public.dextera_immagini where user_id = $1`, [a]), { tieni: true });
  assert.equal(up.affectedRows || 0, 0); assert.equal(del.affectedRows || 0, 0);
  assert.equal((await db.query(`select testo from public.dextera_immagini where user_id = $1`, [a])).rows[0].testo, 'un elefante che balla il tango');
  assert.match(await errore(db, a, `update public.dextera_immagini set user_id = $1`, [b]), /permission denied/, 'user_id non si cambia');
  assert.match(await errore(db, a, `insert into public.dextera_immagini (user_id, voce, testo) values ($1, 'q.x.02', '   ')`, [a]), /vuota/);
  assert.match(await errore(db, a, `insert into public.dextera_immagini (user_id, voce, testo) values ($1, 'q.x.03', $2)`, [a, 'x'.repeat(501)]), /check constraint/);
  assert.match(await errore(db, a, `insert into public.dextera_immagini (user_id, voce, testo) values ($1, 'Q x', 'ok')`, [a]), /check constraint/);
  await come(db, a, tx => tx.query(`update public.dextera_immagini set testo = 'più assurda' where voce = 'q.aba.basi.01'`), { tieni: true });
  assert.equal((await db.query(`select testo from public.dextera_immagini where user_id = $1`, [a])).rows[0].testo, 'più assurda', 'lo studente la cambia');
  await db.query(`delete from auth.users where id = $1`, [a]);
  assert.equal((await db.query(`select count(*)::int n from public.dextera_immagini`)).rows[0].n, 0, 'cancellata con l\'account');
  // il file si può rieseguire
  await db.exec(readFileSync(new URL('../../supabase/migrations/20270303110000_dextera_immagini.sql', import.meta.url), 'utf8'));
  await db.close();
});
