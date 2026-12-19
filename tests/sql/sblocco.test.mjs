// Prove SQL (PGlite) dello sblocco e della frequenza per offerta o per classe (Livello 1 senza docente, fase di codice 1).
// File: supabase/migrations/20270303090000_dextera_sblocco_offerta.sql. Senza PGlite la prova si salta (vedi docs/testing.md).
// Coprono: regole di serie, offerta «senza docente», precedenza della classe sull'offerta, più fonti nella stessa galassia,
// permessi per ruolo (super, segreteria, referente dell'ente, referente di un altro ente, docente, studente, anonimo),
// isolamento fra enti, valori non validi, registro.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { caricaPGlite, creaDatabase, come } from './carica.mjs';

const PGlite = await caricaPGlite();
const salta = PGlite ? false : 'PGlite non trovato (PGLITE_DIR=<cartella con node_modules/@electric-sql/pglite>)';

/**
 * Prepara due enti, un super amministratore, una segreteria, i referenti dei due enti, un docente dell'ente A, tre studenti,
 * un'offerta «con docente» con la sua classe e un'offerta «senza docente» dell'ente A, un'offerta dell'ente B e una di Dextera.
 * @param {Object} db database PGlite (superutente)
 * @returns {Promise<Object>} id degli utenti, delle offerte e delle classi
 */
async function prepara(db){
  const u = async email => (await db.query(`insert into auth.users (email) values ($1) returning id`, [email])).rows[0].id;
  const q1 = async (sql, p = []) => (await db.query(sql, p)).rows[0];
  await db.exec(`insert into public.dextera_enti (id, nome, codice) values ('ente-a', 'Ente A', 'AAAAAAAA'), ('ente-b', 'Ente B', 'BBBBBBBB')`);
  const sup = await u('super@x.it'), seg = await u('seg@x.it'), refA = await u('ref@a.it'), refB = await u('ref@b.it'), doc = await u('doc@a.it');
  const s1 = await u('s1@a.it'), s2 = await u('s2@a.it'), s3 = await u('s3@a.it');
  await db.query(`insert into public.dextera_admin (user_id) values ($1)`, [sup]);
  await db.query(`insert into public.dextera_superadmin (user_id) values ($1)`, [sup]);
  await db.query(`insert into public.staff_role (user_id, ruolo) values ($1, 'segreteria')`, [seg]);
  await db.query(`insert into public.dextera_ente_staff (ente_id, user_id, ruolo) values ('ente-a', $1, 'referente'), ('ente-b', $2, 'referente'), ('ente-a', $3, 'docente')`, [refA, refB, doc]);
  const cl = (await q1(`insert into public.dextera_classi (nome, percorso, codice, ente) values ('Edizione 1', 'aba-x', 'ABCDEF', 'ente-a') returning id`)).id;
  const conD = (await q1(`insert into public.dextera_offerte (nome, percorso, classe_id, ente) values ('L1 con docente', 'aba-x', $1, 'ente-a') returning id`, [cl])).id;
  const senzaD = (await q1(`insert into public.dextera_offerte (nome, percorso, ente) values ('L1 senza docente', 'aba-x', 'ente-a') returning id`)).id;
  const offB = (await q1(`insert into public.dextera_offerte (nome, percorso, ente) values ('B', 'b-x', 'ente-b') returning id`)).id;
  const offD = (await q1(`insert into public.dextera_offerte (nome, percorso) values ('Dextera', 'base') returning id`)).id;
  await db.query(`insert into public.dextera_classe_docenti (classe_id, user_id) values ($1, $2)`, [cl, doc]);
  return { sup, seg, refA, refB, doc, s1, s2, s3, cl, conD, senzaD, offB, offD };
}
const iscrivi = (db, uid, off) => db.query(`insert into public.dextera_iscrizioni (user_id, offerta_id, stato) values ($1, $2, 'attiva')`, [uid, off]);
const regole = async (db, uid) => (await come(db, uid, tx => tx.query(`select public.dextera_mie_regole_corso() r`))).rows[0].r.regole;
const salva = (db, uid, tipo, id, p, aal) => come(db, uid, tx => tx.query(`select public.dextera_regole_sblocco_salva($1, $2, $3) r`, [tipo, id, p]), { aal, tieni: true });
/**
 * Come `come`, ma un errore della query annulla solo un savepoint: così l'errore vero arriva alla prova (non «transazione interrotta»).
 * @returns {Promise<any>} il risultato della query; rilancia l'errore del server
 */
const sp = (db, uid, sql, par, aal) => come(db, uid, async tx => { await tx.exec('savepoint p');
  try { return await tx.query(sql, par); } catch (e) { await tx.exec('rollback to savepoint p'); throw e; } }, { aal });
const prova = (db, uid, tipo, id, p, aal) => sp(db, uid, `select public.dextera_regole_sblocco_salva($1, $2, $3) r`, [tipo, id, p], aal);
const rifiuta = async (f, re = /./) => { await assert.rejects(f, re); };

test('regole per offerta e classe, permessi e isolamento fra enti', { skip: salta }, async () => {
  const { db } = await creaDatabase(PGlite);
  const x = await prepara(db);

  // valori di serie: come oggi
  const c = (await db.query(`select sblocco, frequenza from public.dextera_offerte where id = $1`, [x.conD])).rows[0];
  assert.deepEqual(c, { sblocco: 'data', frequenza: true });

  // senza iscrizioni né classi: nessuna regola (l'app fa come prima); anonimo rifiutato
  assert.deepEqual(await regole(db, x.s1), {});
  await rifiuta(sp(db, null, `select public.dextera_mie_regole_corso()`, []));

  // il referente dell'ente A imposta l'offerta senza docente
  const r = (await salva(db, x.refA, 'offerta', x.senzaD, { sblocco: 'avanzamento', frequenza: false })).rows[0].r;
  assert.deepEqual(r, { sblocco: 'avanzamento', frequenza: false });
  // registro
  assert.equal((await db.query(`select count(*)::int n from public.dextera_registro where azione = 'sblocco'`)).rows[0].n, 1);

  // studente senza docente
  await iscrivi(db, x.s1, x.senzaD);
  assert.deepEqual(await regole(db, x.s1), { 'aba-x': { sblocco: 'avanzamento', frequenza: false } });

  // studente con docente: classe (anche senza iscrizione) e offerta con classe → regole di oggi
  await db.query(`insert into public.dextera_classe_studenti (classe_id, user_id) values ($1, $2)`, [x.cl, x.s2]);
  assert.deepEqual(await regole(db, x.s2), { 'aba-x': { sblocco: 'data', frequenza: true } });

  // tutte e due le offerte: vince «dopo la lezione dal vivo», la frequenza vale
  await iscrivi(db, x.s3, x.senzaD); await iscrivi(db, x.s3, x.conD);
  assert.deepEqual(await regole(db, x.s3), { 'aba-x': { sblocco: 'data', frequenza: true } });

  // la classe sovrascrive l'offerta collegata (referente con permesso «classi»)
  await salva(db, x.refA, 'classe', x.cl, { sblocco: 'avanzamento', frequenza: false });
  assert.deepEqual(await regole(db, x.s2), { 'aba-x': { sblocco: 'avanzamento', frequenza: false } });
  // «come l'offerta» (null) torna all'offerta della classe
  await salva(db, x.refA, 'classe', x.cl, { sblocco: null, frequenza: null });
  assert.deepEqual(await regole(db, x.s2), { 'aba-x': { sblocco: 'data', frequenza: true } });
  const lc = (await come(db, x.refA, tx => tx.query(`select public.dextera_regole_sblocco('classe', $1) r`, [x.cl]))).rows[0].r;
  assert.equal(lc.sblocco, null); assert.equal(lc.offerta.nome, 'L1 con docente');

  // valori non validi
  await rifiuta(prova(db, x.refA, 'offerta', x.senzaD, { sblocco: 'boh' }), /sblocco/);
  await rifiuta(prova(db, x.refA, 'offerta', x.senzaD, { sblocco: null }), /sblocco/); // l'offerta non eredita
  await rifiuta(prova(db, x.refA, 'offerta', x.senzaD, { frequenza: 'si' }), /frequenza/);

  // isolamento: il referente dell'ente B non legge né cambia le offerte e le classi dell'ente A, e viceversa
  await rifiuta(prova(db, x.refB, 'offerta', x.senzaD, { sblocco: 'data' }));
  await rifiuta(sp(db, x.refB, `select public.dextera_regole_sblocco('classe', $1)`, [x.cl]));
  await rifiuta(prova(db, x.refA, 'offerta', x.offB, { sblocco: 'data' }));
  // il referente non tocca le offerte di Dextera; docente e studente niente
  await rifiuta(prova(db, x.refA, 'offerta', x.offD, { sblocco: 'avanzamento' }));
  await rifiuta(prova(db, x.doc, 'classe', x.cl, { sblocco: 'avanzamento' }));
  await rifiuta(prova(db, x.s1, 'offerta', x.senzaD, { sblocco: 'data' }));
  await rifiuta(sp(db, null, `select public.dextera_regole_sblocco('offerta', $1)`, [x.senzaD]));

  // segreteria (con la verifica in due passaggi) e super amministratore: Dextera e tutti gli enti
  await rifiuta(prova(db, x.seg, 'offerta', x.offD, { frequenza: false }, 'aal1'), /due passaggi|mfa/i);
  assert.equal((await salva(db, x.seg, 'offerta', x.offD, { frequenza: false }, 'aal2')).rows[0].r.frequenza, false);
  assert.equal((await salva(db, x.sup, 'offerta', x.offB, { sblocco: 'avanzamento' }, 'aal2')).rows[0].r.sblocco, 'avanzamento');

  // proposte di attestato: solo segreteria e amministratori
  const ad = (await come(db, x.seg, tx => tx.query(`select public.dextera_admin_regole_corso($1) r`, [[x.s1, x.s2]]), { aal: 'aal2' })).rows[0].r;
  assert.equal(ad[x.s1]['aba-x'].frequenza, false);
  await rifiuta(sp(db, x.refA, `select public.dextera_admin_regole_corso($1)`, [[x.s1]]));

  // un'iscrizione ritirata non conta più
  await db.query(`update public.dextera_iscrizioni set stato = 'ritirata' where user_id = $1`, [x.s1]);
  assert.deepEqual(await regole(db, x.s1), {});

  // nessun accesso diretto alle colonne nuove
  await rifiuta(sp(db, x.s1, `update public.dextera_offerte set sblocco = 'avanzamento'`, []));
  await db.close();
});

test('il file si può rieseguire', { skip: salta }, async () => {
  const { db } = await creaDatabase(PGlite);
  const { readFileSync } = await import('node:fs');
  const f = new URL('../../supabase/migrations/20270303090000_dextera_sblocco_offerta.sql', import.meta.url);
  await db.exec(readFileSync(f, 'utf8'));
  assert.equal((await db.query(`select count(*)::int n from information_schema.columns where table_name = 'dextera_classi' and column_name in ('sblocco', 'frequenza')`)).rows[0].n, 2);
  await db.close();
});
