// Prova di regressione (PGlite): l'ente degli eventi del registro vale solo per i membri di quell'ente.
// File: supabase/migrations/20270302090000_dextera_eventi_ente_membri.sql. Senza PGlite la prova si salta (vedi docs/testing.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { caricaPGlite, creaDatabase, come } from './carica.mjs';

const FILE = '20270302090000_dextera_eventi_ente_membri.sql';
const PRIMA = '20270301090000_dextera_negozio.sql'; // ultimo file prima della correzione
const PGlite = await caricaPGlite();
const salta = PGlite ? false : 'PGlite non trovato (PGLITE_DIR=<cartella con node_modules/@electric-sql/pglite>)';

/**
 * Prepara due enti (a, b), un referente di «a» non membro, 6 membri di «a», un membro di «b» e un iscritto senza ente.
 * @param {Object} db database PGlite (superutente).
 * @returns {Promise<Object>} id degli utenti: {ref, m: [6], b, x}.
 */
async function prepara(db){
  const u = async email => (await db.query(`insert into auth.users (email) values ($1) returning id`, [email])).rows[0].id;
  await db.exec(`insert into public.dextera_enti (id, nome, codice) values ('ente-a', 'Ente A', 'AAAAAAAA'), ('ente-b', 'Ente B', 'BBBBBBBB')`);
  const ref = await u('ref@a.it'), b = await u('b@b.it'), x = await u('x@x.it'), m = [];
  for (let i = 0; i < 6; i++) m.push(await u(`m${i}@a.it`));
  await db.query(`insert into public.dextera_ente_staff (ente_id, user_id, ruolo) values ('ente-a', $1, 'referente')`, [ref]);
  for (const id of m) await db.query(`insert into public.dextera_ente_membri (ente_id, user_id) values ('ente-a', $1)`, [id]);
  await db.query(`insert into public.dextera_ente_membri (ente_id, user_id) values ('ente-b', $1)`, [b]);
  return { ref, m, b, x };
}

/**
 * Inserisce come `uid` (ruolo authenticated, come fa l'app) una risposta al quesito `ogg` con l'ente scritto dal client.
 * @returns {Promise<string>} id dell'evento.
 */
async function rispondi(db, uid, ente, ogg = 'q.prova.01'){
  const id = crypto.randomUUID();
  await come(db, uid, tx => tx.query(
    `insert into public.dextera_eventi (id, user_id, verbo, attivita, oggetto, ente, risultato)
     values ($1, $2, 'risposto', 'lezione', $3, $4, '{"risposta":"a","giusta":true,"ms":1200,"tipo":"scelta"}')`,
    [id, uid, ogg, ente]), { tieni: true });
  return id;
}

/** @returns {Promise<Object|undefined>} la riga del quesito nelle statistiche dell'ente, letta dal referente. */
async function statistica(db, ref, ogg = 'q.prova.01'){
  const r = await come(db, ref, tx => tx.query(`select public.dextera_eventi_statistiche('ente-a', null, 365) s`));
  return r.rows[0].s.quesiti.find(q => q.oggetto === ogg);
}
const enteDi = async (db, id) => (await db.query(`select ente from public.dextera_eventi where id = $1`, [id])).rows[0].ente;

test('senza la correzione il problema si riproduce; il file pulisce gli eventi già salvati', { skip: salta }, async () => {
  const { db } = await creaDatabase(PGlite, { fino: PRIMA });
  const p = await prepara(db);
  for (const id of p.m.slice(0, 4)) await rispondi(db, id, 'ente-a');
  const falso = await rispondi(db, p.x, 'ente-a'); // iscritto senza ente che scrive l'ente di un altro
  assert.equal((await statistica(db, p.ref))?.persone, 5, 'prima della correzione l\'evento falso fa superare la soglia');
  await db.exec(readFileSync(new URL(`../../supabase/migrations/${FILE}`, import.meta.url), 'utf8'));
  assert.equal(await enteDi(db, falso), null, 'la pulizia toglie l\'ente all\'evento già salvato');
  assert.equal(await statistica(db, p.ref), undefined, 'con 4 membri veri il quesito resta sotto la soglia');
  await db.close();
});

test('con la correzione: l\'ente falso si azzera, i membri contano, soglia di 5 invariata', { skip: salta }, async () => {
  const { db, file } = await creaDatabase(PGlite);
  assert.ok(file.includes(FILE));
  const p = await prepara(db);
  for (const id of p.m.slice(0, 4)) assert.equal(await enteDi(db, await rispondi(db, id, 'ente-a')), 'ente-a');
  assert.equal(await enteDi(db, await rispondi(db, p.x, 'ente-a')), null, 'iscritto senza ente');
  assert.equal(await enteDi(db, await rispondi(db, p.b, 'ente-a')), null, 'membro di un altro ente');
  assert.equal(await enteDi(db, await rispondi(db, p.b, 'ente-b')), 'ente-b', 'il suo ente resta');
  assert.equal(await enteDi(db, await rispondi(db, p.ref, 'ente-a')), null, 'staff non membro');
  assert.equal(await statistica(db, p.ref), undefined, '4 membri + 3 falsi: sotto la soglia');
  await rispondi(db, p.m[4], 'ente-a');
  const q = await statistica(db, p.ref);
  assert.equal(q?.persone, 5); assert.equal(q.risposte, 5); assert.equal(q.giuste, 5);
  // doppio controllo della funzione: un evento con l'ente giusto di chi poi esce dall'ente non conta più
  await db.query(`delete from public.dextera_ente_membri where ente_id = 'ente-a' and user_id = $1`, [p.m[0]]);
  assert.equal(await statistica(db, p.ref), undefined, 'uscito dall\'ente: torna sotto la soglia');
  // gli eventi anonimi (ente controllato all'arrivo) contano con il loro ente
  await db.query(`insert into public.dextera_eventi_anon (anon_id, giorno, verbo, attivita, oggetto, ente, risultato)
    values (gen_random_uuid(), current_date, 'risposto', 'lezione', 'q.prova.01', 'ente-a', '{"risposta":"b","giusta":false,"tipo":"scelta"}')`);
  const q2 = await statistica(db, p.ref);
  assert.equal(q2?.persone, 5); assert.deepEqual(q2.per_opzione, { a: 4, b: 1 });
  // un iscritto senza permessi sull'ente non legge le statistiche
  await assert.rejects(come(db, p.x, tx => tx.query(`select public.dextera_eventi_statistiche('ente-a', null, 365)`)));
  await db.close();
});

test('ponte e permessi come prima (blindatura); il file si può rieseguire', { skip: salta }, async () => {
  const { db } = await creaDatabase(PGlite);
  await db.exec(readFileSync(new URL(`../../supabase/migrations/${FILE}`, import.meta.url), 'utf8'));
  const r = await db.query(`select n.nspname, p.prosecdef, has_function_privilege('anon', p.oid, 'execute') anon,
      has_function_privilege('authenticated', p.oid, 'execute') auth
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where p.proname = 'dextera_eventi_statistiche' order by 1`);
  assert.deepEqual(r.rows.map(x => [x.nspname, x.prosecdef, x.anon, x.auth]),
    [['interno', true, false, true], ['public', false, false, true]]);
  await db.close();
});
