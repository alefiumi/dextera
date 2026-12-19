// Prove di «Metti in fila» (motore ordina, v0.267.0): node --test docs/giochi-luiss/ordina.test.mjs
// Ogni esercizio del pacchetto: la fila scritta rispetta i vincoli ed è l'unica (contate a forza bruta qui, senza js/ordina.js), gli indizi
// nominano tutti gli elementi che compaiono nei vincoli; più le regole del solutore e del validatore.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {soluzioni,controlla,rispetta,mescolaFila,vincoloErr,VINCOLI} from '../../js/ordina.js';
import {valida} from '../../js/pacchetto.js';

const man=JSON.parse(fs.readFileSync(new URL('./pacchetti/luiss-metti-in-fila/dextera-pack.json',import.meta.url),'utf8'));
const X=man.attivita[0].esercizi;

// tutte le permutazioni, scritte di nuovo
const perm=n=>n===0?[[]]:perm(n-1).flatMap(p=>[...Array(n).keys()].map(i=>[...p.slice(0,i),n-1,...p.slice(i)]));
const vale=(fila,v,n)=>{const pos=[];fila.forEach((e,k)=>{pos[e]=k;});const a=pos[v.a],b=pos[v.b];
 return {prima:a<b,subito:b===a+1,vicini:Math.abs(a-b)===1,non_vicini:Math.abs(a-b)!==1,posto:a===v.n-1,non_posto:a!==v.n-1,distanza:Math.abs(a-b)===v.n+1,non_estremi:a>0&&a<n-1}[v.t];};

test('il pacchetto ha 12 ordinamenti validi', () => {
 const {err,avv}=valida(man,{});
 assert.deepEqual(err,[]);assert.deepEqual(avv,[]);
 assert.equal(X.length,12);
});

for(const x of X)test(`«${x.id}»: soluzione unica, quella scritta`, () => {
 const n=x.elementi.length,buone=perm(n).filter(f=>x.vincoli.every(v=>vale(f,v,n)));
 assert.equal(buone.length,1,`${x.id}: ${buone.length} file possibili`);
 assert.deepEqual(buone[0],[...Array(n).keys()]);
 const c=controlla(n,x.vincoli);assert.ok(c.ok);
 // ogni elemento usato da un vincolo è nominato negli indizi
 const txt=x.indizi.join(' ').toLowerCase();
 for(const v of x.vincoli)for(const k of [v.a,v.b])if(k!=null)assert.ok(txt.includes(x.elementi[k].toLowerCase()),`${x.id}: «${x.elementi[k]}» non è negli indizi`);
});

test('solutore: conta le file e trova i vincoli rotti', () => {
 assert.equal(soluzioni(4,[]).length,2);                       // si ferma a 2
 assert.equal(soluzioni(3,[{t:'prima',a:0,b:1},{t:'prima',a:1,b:2}],5).length,1);
 assert.equal(soluzioni(3,[{t:'prima',a:0,b:1}],10).length,3);
 const c=controlla(3,[{t:'prima',a:1,b:0}]);assert.deepEqual(c.rotti,[0]);
 const d=controlla(3,[{t:'prima',a:0,b:1}]);assert.equal(d.ok,false);assert.ok(d.altra);
 assert.ok(rispetta([0,1,2,3],{t:'distanza',a:0,b:3,n:2},4));
 assert.ok(!rispetta([0,1,2,3],{t:'non_estremi',a:0},4));
});

test('mescolaFila non parte mai dalla fila giusta', () => {
 let s=1;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
 for(let n=2;n<=8;n++)for(let k=0;k<200;k++){const f=mescolaFila(n,rnd);assert.equal(new Set(f).size,n);assert.ok(f.some((e,i)=>e!==i));}
});

test('forma dei vincoli', () => {
 assert.deepEqual(vincoloErr({t:'prima',a:0,b:1},3),[]);
 assert.ok(vincoloErr({t:'boh',a:0},3).length);
 assert.ok(vincoloErr({t:'prima',a:0,b:0},3).length);
 assert.ok(vincoloErr({t:'posto',a:0,n:4},3).length);
 assert.ok(vincoloErr({t:'distanza',a:0,b:2,n:2},3).length);
 assert.equal(Object.keys(VINCOLI).length,8);
});

test('il validatore rifiuta file sbagliate o non uniche', () => {
 const base=x=>({formato:1,id:'prova-or',versione:'1.0.0',tipo:'esercizi',titolo:'P',licenza:'x',attivita:[{id:'a',motore:'ordina',titolo:'P',esercizi:[{id:'e1',consegna:'Metti in fila i tre',indizi:['A prima di B','B prima di C'],elementi:['A','B','C'],x:'…',...x}]}]});
 assert.deepEqual(valida(base({vincoli:[{t:'prima',a:0,b:1},{t:'prima',a:1,b:2}]}),{}).err,[]);
 assert.ok(valida(base({vincoli:[{t:'prima',a:0,b:1}]}),{}).err.some(e=>/non è unica/.test(e)));
 assert.ok(valida(base({vincoli:[{t:'prima',a:1,b:0},{t:'prima',a:1,b:2}]}),{}).err.some(e=>/non rispetta/.test(e)));
 assert.ok(valida(base({}),{}).avv.some(e=>/vincoli/.test(e)));
 assert.ok(valida(base({elementi:['A','B']}),{}).err.length);
 assert.ok(valida(base({elementi:['A','A','C']}),{}).err.length);
});
