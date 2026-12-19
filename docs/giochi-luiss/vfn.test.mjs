// Prova del motore «vfn» (Vero, falso o non ricavabile) e del pacchetto di esercizi: node --test docs/giochi-luiss/vfn.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {valida,MOTORI_GX} from '../../js/pacchetto.js';

const PK=JSON.parse(readFileSync(new URL('./pacchetti/luiss-vero-falso/dextera-pack.json',import.meta.url)));
const base=()=>JSON.parse(JSON.stringify(PK));

test('il pacchetto di esercizi è valido, senza avvisi', ()=>{
 const v=valida(PK,{corsi:new Set(['luiss','aba-verbale'])});
 assert.deepEqual(v.err,[]);assert.deepEqual(v.avv,[]);
});
test('vfn è fra i motori dei giochi', ()=>assert.ok(MOTORI_GX.includes('vfn')));
test('ogni frase ha risposta, spiegazione, quesito legato e stato «da verificare»', ()=>{
 for(const b of PK.attivita[0].brani)for(const f of b.frasi){
  assert.ok(['vero','falso','nr'].includes(f.r));assert.ok(f.x.length>10);assert.match(f.rif,/^q\.luiss\.vf\.\d\d$/);assert.equal(f.stato,'da verificare');}
});
test('risposta sconosciuta, id ripetuto, brano troppo corto, quesito legato sbagliato: errori', ()=>{
 const m=base(),b=m.attivita[0].brani[0];
 b.frasi[0].r='forse';b.frasi[1].id=b.frasi[0].id;b.frasi[2].rif='luiss.vf.1';
 m.attivita[0].brani[1].testo='corto';
 const e=valida(m).err.join('\n');
 assert.match(e,/«r» è «vero», «falso» o «nr»/);assert.match(e,/«id» ripetuto/);assert.match(e,/«rif»/);assert.match(e,/da 20 a 2500/);
});
test('senza spiegazione: un avviso, non un errore', ()=>{
 const m=base();delete m.attivita[0].brani[0].frasi[0].x;
 const v=valida(m);assert.equal(v.err.length,0);assert.ok(v.avv.some(t=>t.includes('senza «x»')));
});
test('la chiave di padronanza più lunga sta nei limiti del server (110 caratteri)', ()=>{
 const id='a'.repeat(30),a='b'.repeat(30),k=`q.pk.${id}.${a}.${'c'.repeat(12)}-${'d'.repeat(12)}`;
 assert.ok(k.length<=110&&/^[a-z]{1,2}\.[a-z0-9._-]{1,100}$/.test(k));
});
