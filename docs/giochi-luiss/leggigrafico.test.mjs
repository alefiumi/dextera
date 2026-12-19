// Prove di «Leggi il grafico» (motore leggigrafico, v0.264.0): node --test docs/giochi-luiss/leggigrafico.test.mjs
// Su molti grafici a caso, per ogni modello: la risposta giusta è quella ricalcolata qui con i numeri, le opzioni sono 4 e tutte diverse,
// una sola è giusta, ogni sbagliata ha il suo «perché». Poi il pacchetto di esercizi e il validatore.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {domanda,possibili,MODELLI,N_OPZ} from '../../js/leggigrafico.js';
import {valida} from '../../js/pacchetto.js';

// casuale riproducibile
const rng=seed=>()=>(seed=(seed*16807)%2147483647)/2147483647;
const R=rng(12345);
const intra=(a,b)=>a+Math.floor(R()*(b-a+1));
function grafico(){
 const t=['barre','linee','torta'][intra(0,2)];
 if(t==='torta')return {tipo:'torta',titolo:'T',fette:Array.from({length:intra(3,6)},(_,i)=>({n:'V'+i,v:intra(1,40)*5}))};
 const n=intra(3,6),ns=intra(1,3);
 return {tipo:t,titolo:'G',cat:Array.from({length:n},(_,i)=>String(2018+i)),serie:Array.from({length:ns},(_,s)=>({n:ns>1?'S'+s:'',v:Array.from({length:n},()=>intra(1,60)*(R()<.3?2.5:5))})),...(R()<.2?{unita:'%'}:{})};
}
// numero dal testo dell'opzione: «+25%», «circa −33,3%», «1,5 volte», «−10 euro»
const num=t=>parseFloat(String(t).replace('circa ','').replace('−','-').replace(/\./g,'').replace(',','.').match(/[-+]?\d+(\.\d+)?/)[0]);
const valori=g=>g.tipo==='torta'?{cat:g.fette.map(f=>f.n),S:[g.fette.map(f=>f.v)]}:{cat:g.cat,S:g.serie.map(s=>s.v)};

test('ogni modello: risposta giusta ricalcolata, 4 opzioni diverse, una sola giusta', () => {
 let fatte=0;
 for(let k=0;k<400;k++){
  const g=grafico(),{cat,S}=valori(g);
  for(const m of Object.keys(MODELLI)){
   if(!possibili(g,m))continue;
   const q=domanda(g,m,rng(k+7));
   assert.ok(q,`${m}: nessuna domanda ma possibili > 0`);
   assert.equal(q.opts.length,N_OPZ);
   assert.equal(new Set(q.opts.map(o=>o.t)).size,N_OPZ,`${m}: opzioni ripetute ${q.opts.map(o=>o.t)}`);
   assert.equal(q.opts.filter(o=>o.ok).length,1);
   assert.equal(q.opts.find(o=>o.ok).id,q.giusta);
   for(const o of q.opts)if(!o.ok)assert.ok(o.perche,`${m}: sbagliata senza perché`);
   const giusta=q.opts.find(o=>o.ok).t;
   // ricalcolo dai numeri del grafico, leggendo le categorie dalla domanda
   const cats=[...q.d.matchAll(/«([^»]+)»/g)].map(x=>x[1]).filter(x=>cat.includes(x));
   const si=Math.max(0,g.tipo==='torta'?0:g.serie.findIndex(s=>s.n&&q.d.includes(`«${s.n}»`)));
   const v=c=>S[si][cat.indexOf(c)];
   if(m==='variazione'){const [a,b]=cats;assert.ok(Math.abs(num(giusta)-(v(b)-v(a)))<0.051,`${q.d} → ${giusta}`);}
   if(m==='percentuale'){const [a,b]=cats;assert.ok(Math.abs(num(giusta)-(v(b)-v(a))/v(a)*100)<0.051,`${q.d} → ${giusta}`);}
   if(m==='quota'){const c=cats[cats.length-1],T=S[si].reduce((x,y)=>x+y,0);assert.ok(Math.abs(num(giusta)-v(c)/T*100)<0.051,`${q.d} → ${giusta}`);}
   if(m==='massimo'||m==='minimo'){const e=(m==='massimo'?Math.max:Math.min)(...S[si]);assert.equal(v(giusta),e,`${q.d} → ${giusta}`);}
   if(m==='rapporto'){
    // stessa serie (due categorie) o stessa categoria (due serie): il rapporto è sempre ≥ 1
    assert.ok(num(giusta)>=1,`${q.d} → ${giusta}`);
    if(cats.length===2&&g.tipo!=='torta'&&q.d.startsWith('Il valore'))assert.ok(Math.abs(num(giusta)-v(cats[0])/v(cats[1]))<0.051,`${q.d} → ${giusta}`);
    if(g.tipo==='torta'){const [a,b]=cats;assert.ok(Math.abs(num(giusta)-v(a)/v(b))<0.051,`${q.d} → ${giusta}`);}
   }
   fatte++;
  }
 }
 assert.ok(fatte>1500,`solo ${fatte} domande provate`);
});

test('preferisce i conti «tondi» quando ci sono', () => {
 const g={tipo:'barre',cat:['A','B','C'],serie:[{n:'',v:[40,50,47]}]};
 for(let k=0;k<30;k++){const q=domanda(g,'percentuale',rng(k+1));assert.doesNotMatch(q.opts.find(o=>o.ok).t,/circa/);}
});

test('tra percentuali la variazione è in punti percentuali', () => {
 const g={tipo:'linee',cat:['2020','2021'],serie:[{n:'Tasso',v:[24,18]}],unita:'%'};
 const q=domanda(g,'variazione',rng(3));
 assert.equal(q.opts.find(o=>o.ok).t,'−6 punti percentuali');
 assert.ok(q.opts.some(o=>o.t==='−25%'),'manca l\'errore «percentuale al posto dei punti»');
 assert.equal(possibili(g,'quota'),0);
});

test('modelli che non si possono usare', () => {
 assert.equal(possibili({tipo:'barre',cat:['A','B'],serie:[{n:'',v:[3,3]}]},'variazione'),0);
 assert.equal(possibili({tipo:'barre',cat:['A','B'],serie:[{n:'',v:[3,5]}]},'massimo'),0); // servono almeno 3 categorie
 assert.equal(possibili({tipo:'barre',cat:['A','B','C'],serie:[{n:'',v:[5,5,2]}]},'massimo'),0); // massimo non unico
 assert.equal(possibili({tipo:'torta',fette:[{n:'A',v:1},{n:'B',v:2}]},'variazione'),0);
});

test('pacchetto di esercizi valido, ogni grafico con domande', () => {
 const m=JSON.parse(fs.readFileSync(new URL('./pacchetti/luiss-leggi-grafico/dextera-pack.json',import.meta.url),'utf8'));
 const {err,avv}=valida(m,{});
 assert.deepEqual(err,[]);assert.deepEqual(avv,[]);
 const G=m.attivita[0].grafici;
 assert.ok(G.length>=8);
 for(const g of G){
  assert.ok(g.modelli.every(x=>possibili(g.grafico,x)>0),g.id);
  assert.match(g.rif,/^q\.luiss\.graf\.\d\d$/);
  assert.equal(g.stato,'da verificare');
 }
});

test('il validatore rifiuta i grafici sbagliati', () => {
 const base=g=>({formato:1,id:'prova-lg',versione:'1.0.0',tipo:'esercizi',titolo:'P',licenza:'x',attivita:[{id:'a',motore:'leggigrafico',titolo:'P',grafici:[g]}]});
 const ok={id:'g1',grafico:{tipo:'barre',cat:['A','B','C'],serie:[{n:'',v:[1,2,3]}]},modelli:['variazione']};
 assert.deepEqual(valida(base(ok),{}).err,[]);
 assert.ok(valida(base({...ok,grafico:{tipo:'funzione',x:[0,1],curve:[{f:'x'}]}}),{}).err.length);
 assert.ok(valida(base({...ok,modelli:['boh']}),{}).err.length);
 assert.ok(valida(base({...ok,modelli:['massimo'],grafico:{tipo:'barre',cat:['A','B'],serie:[{n:'',v:[1,2]}]}}),{}).err.some(e=>/nessuna domanda/.test(e)));
 assert.ok(valida(base({...ok,domande:[{id:'variazione',d:'Domanda?',o:['a','b']}]}),{}).err.length);
 assert.deepEqual(valida(base({...ok,modelli:[],domande:[{id:'d1',d:'Domanda?',o:['a','b'],x:'perché'}]}),{}).err,[]);
});
