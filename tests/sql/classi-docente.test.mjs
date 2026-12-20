// Prove SQL (PGlite) di supabase/migrations/20270304100000_dextera_classi_docente_interno.sql: la funzione security definer
// delle classi del docente sta in «interno», in public resta un ponte security invoker con lo stesso risultato.
// Coprono: attributi delle due funzioni, risultato per docente, referente dell'ente, studente e anonimo, file rieseguibile.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { caricaPGlite, creaDatabase, come } from './carica.mjs';

const PGlite = await caricaPGlite();
const salta = PGlite ? false : 'PGlite non trovato (PGLITE_DIR=<cartella con node_modules/@electric-sql/pglite>)';
const FILE = new URL('../../supabase/migrations/20270304100000_dextera_classi_docente_interno.sql', import.meta.url);

test('classi del docente: definer in interno, ponte invoker in public, stesso risultato', { skip: salta }, async () => {
  const { db } = await creaDatabase(PGlite);
  const def = async f => (await db.query(`select prosecdef d from pg_proc where oid = to_regprocedure($1)`, [f])).rows[0]?.d;
  assert.equal(await def('public.dextera_classi_docente()'), false, 'il ponte in public non è security definer');
  assert.equal(await def('interno.dextera_classi_docente()'), true, 'la funzione vera sta in interno');

  const u = async email => (await db.query(`insert into auth.users (email) values ($1) returning id`, [email])).rows[0].id;
  await db.exec(`insert into public.dextera_enti (id, nome, codice) values ('ente-a', 'Ente A', 'AAAAAAAA')`);
  const doc = await u('doc@a.it'), ref = await u('ref@a.it'), stu = await u('stu@a.it');
  await db.query(`insert into public.dextera_ente_staff (ente_id, user_id, ruolo) values ('ente-a', $1, 'referente'), ('ente-a', $2, 'docente')`, [ref, doc]);
  const cl = (await db.query(`insert into public.dextera_classi (nome, percorso, codice, ente) values ('Edizione 1', 'aba-x', 'ABCDEF', 'ente-a') returning id`)).rows[0].id;
  await db.query(`insert into public.dextera_classe_docenti (classe_id, user_id) values ($1, $2)`, [cl, doc]);
  await db.query(`insert into public.dextera_classe_studenti (classe_id, user_id) values ($1, $2)`, [cl, stu]);

  const classi = uid => come(db, uid, async tx => (await tx.query(`select public.dextera_classi_docente() r`)).rows[0].r);
  const perDoc = await classi(doc);
  assert.equal(perDoc.length, 1); assert.equal(perDoc[0].id, cl); assert.equal(perDoc[0].studenti, 1);
  assert.equal((await classi(stu)).length, 0, 'lo studente non vede classi come docente');
  const perRef = await classi(ref);
  assert.ok(Array.isArray(perRef), 'il referente riceve un elenco (le classi dell\'ente se la funzione classi è accesa)');
  const puo = async (ruolo, f) => (await db.query(`select has_function_privilege($1, $2, 'execute') p`, [ruolo, f])).rows[0].p;
  assert.equal(await puo('anon', 'public.dextera_classi_docente()'), false, 'gli anonimi non la chiamano');
  assert.equal(await puo('anon', 'interno.dextera_classi_docente()'), false);
  assert.equal(await puo('authenticated', 'public.dextera_classi_docente()'), true);

  await db.exec(readFileSync(FILE, 'utf8')); // rieseguibile
  assert.equal(await def('public.dextera_classi_docente()'), false);
  assert.deepEqual((await classi(doc)).map(c => c.id), [cl]);
});
