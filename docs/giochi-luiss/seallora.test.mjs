// Prove di «Smonta il «se… allora»» (motore seallora, v0.265.0): node --test docs/giochi-luiss/seallora.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {valida,SA_TIPI} from '../../js/pacchetto.js';

const pacco=()=>JSON.parse(fs.readFileSync(new URL('./pacchetti/luiss-se-allora/dextera-pack.json',import.meta.url),'utf8'));
const base=fr=>({formato:1,id:'prova-sa',versione:'1.0.0',tipo:'esercizi',titolo:'P',licenza:'x',attivita:[{id:'a',motore:'seallora',titolo:'P',frasi:[fr]}]});
const ok={id:'f1',f:'Se piove, la partita viene rinviata.',domande:[{tipo:'negazione',o:['Piove e non viene rinviata','Non piove'],x:'perché'}]};

test('pacchetto di esercizi: valido, 15 frasi, domande di tipo diverso', () => {
 const m=pacco(),{err,avv}=valida(m,{});
 assert.deepEqual(err,[]);assert.deepEqual(avv,[]);
 const F=m.attivita[0].frasi;
 assert.equal(F.length,15);
 for(const f of F){
  assert.ok(f.domande.length>=3,f.id);
  for(const q of f.domande){
   assert.ok(q.tipo in SA_TIPI);
   assert.ok(q.x&&q.x.length>20,`${f.id}/${q.tipo}: spiegazione`);
   assert.match(q.rif,/^q\.luiss\.cond\.\d\d$/);
   assert.equal(q.stato,'da verificare');
   assert.ok(q.o.length>=3,`${f.id}/${q.tipo}: almeno 3 risposte`);
  }
 }
 // ci sono tutte le parole del piano: «tutti», «nessuno», «solo se», «a meno che»
 const t=F.map(f=>f.f.toLowerCase()).join(' ');
 for(const w of ['tutti','nessun','solo se','a meno che','se e solo se'])assert.ok(t.includes(w),w);
});

test('il validatore accetta una frase giusta', () => {
 assert.deepEqual(valida(base(ok),{}).err,[]);
});

test('il validatore rifiuta le frasi sbagliate', () => {
 const E=fr=>valida(base(fr),{}).err;
 assert.ok(E({...ok,domande:[]}).length);
 assert.ok(E({...ok,domande:[...ok.domande,ok.domande[0]]}).some(e=>/già una domanda di questo tipo/.test(e)));
 assert.ok(E({...ok,domande:[{tipo:'segue',o:['a','b']}]}).some(e=>/fatto in più/.test(e)));
 assert.ok(E({...ok,domande:[{tipo:'boh',o:['a','b']}]}).length);
 assert.ok(E({...ok,domande:[{tipo:'negazione',o:['a','A']}]}).some(e=>/ripetute/.test(e)));
 assert.ok(E({...ok,domande:Array.from({length:5},(_,i)=>({tipo:Object.keys(SA_TIPI)[i%4],o:['a','b']}))}).length);
});
