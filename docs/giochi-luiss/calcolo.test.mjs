// Prove di «Calcolo a mente» (motore calcolo, v0.266.0): node --test docs/giochi-luiss/calcolo.test.mjs
// Per ogni modello, ogni livello e tutte e due le modalità, su molti esempi: la risposta giusta è quella ricalcolata qui con una formula
// scritta a parte; le opzioni sono 4, tutte diverse, una sola giusta; le sbagliate hanno il loro «perché»; nel conto esatto la risposta ha
// al massimo due decimali ed è nei limiti del livello; nella stima le opzioni sono lontane fra loro e la giusta è la più vicina al conto vero.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {MODELLI,domanda,conStima,val,tondoStima} from '../../js/calcolo.js';
import {valida} from '../../js/pacchetto.js';

const rng=seed=>()=>(seed=(seed*16807)%2147483647)/2147483647;
const v=x=>typeof x==='object'?x.n/x.d:x;
// le formule, scritte di nuovo e in virgola mobile
const FORMULE={
 percentuale:p=>v(p.p)*v(p.N)/100,
 sconto:p=>v(p.P)*(100-p.s)/100,
 aumento_sconto:p=>v(p.P)*(1+p.p/100)*(1-p.p/100),
 successive:p=>((1+p.a/100)*(1+p.b/100)-1)*100,
 frazione:p=>p.a/p.b*v(p.N),
 proporzione:p=>v(p.c)/p.a*p.b,
 media:p=>v(p.M)*(p.v.length+1)-p.v.reduce((s,x)=>s+x,0),
 variazione:p=>p.p,
 interesse:p=>v(p.C)*p.i/100*p.t,
 velocita:p=>v(p.s)/p.v*60,
 scala:p=>v(p.d)*p.k/100000
};
// tetto della risposta per livello (numeri «nei limiti»)
const TETTO={1:5000,2:20000,3:60000};
const num=t=>parseFloat(String(t).replace('circa ','').replace('−','-').replace(/\.(?=\d{3})/g,'').replace(',','.').match(/[-+]?\d+(\.\d+)?/)[0]);

test('ci sono tutti i modelli del piano, ognuno con la sua formula', () => {
 assert.deepEqual(Object.keys(MODELLI).sort(),Object.keys(FORMULE).sort());
 assert.ok(Object.keys(MODELLI).length>=10);
});

for(const m of Object.keys(MODELLI))test(`modello «${m}»: conto esatto, livelli 1–3`, () => {
 for(const l of [1,2,3])for(let k=0;k<250;k++){
  const q=domanda(m,l,'esatto',rng(1000*l+k+1));
  assert.ok(q,`${m} liv ${l}: nessuna domanda`);
  const atteso=FORMULE[m](q.p);
  assert.ok(Math.abs(val(q.valore)-atteso)<1e-9,`${m}: ${q.d} → ${val(q.valore)} invece di ${atteso}`);
  assert.ok(Math.abs(Math.round(atteso*100)-atteso*100)<1e-6,`${m}: ${q.d} → più di due decimali (${atteso})`);
  assert.ok(Math.abs(atteso)<=TETTO[l],`${m} liv ${l}: ${atteso} fuori dai limiti`);
  assert.equal(q.opts.length,4);
  assert.equal(new Set(q.opts.map(o=>o.t)).size,4,`${m}: opzioni ripetute ${q.opts.map(o=>o.t)}`);
  assert.equal(q.opts.filter(o=>o.ok).length,1);
  const g=q.opts.find(o=>o.ok);
  assert.ok(Math.abs(num(g.t)-atteso)<0.051,`${m}: il testo «${g.t}» non è ${atteso}`);
  for(const o of q.opts)if(!o.ok){assert.ok(o.perche,`${m}: sbagliata senza perché`);assert.ok(Math.abs(num(o.t)-atteso)>1e-9,`${m}: «${o.t}» è uguale alla giusta`);}
 }
});

for(const m of Object.keys(MODELLI).filter(conStima))test(`modello «${m}»: stima, livelli 1–3`, () => {
 for(const l of [1,2,3])for(let k=0;k<200;k++){
  const q=domanda(m,l,'stima',rng(7000*l+k+3));
  assert.ok(q,`${m} liv ${l}: nessuna domanda di stima`);
  const vero=FORMULE[m](q.p),N=q.opts.map(o=>num(o.t)),g=q.opts.findIndex(o=>o.ok);
  assert.equal(new Set(q.opts.map(o=>o.t)).size,4);
  for(const o of q.opts)assert.match(o.t,/^circa /);
  // la giusta è la più vicina al conto vero, e le altre sono lontane (almeno circa il 30%, dopo l'arrotondamento a due cifre)
  const d=N.map(x=>Math.abs(x-vero));
  assert.equal(d.indexOf(Math.min(...d)),g,`${m}: ${q.d} vero ${vero}, opzioni ${q.opts.map(o=>o.t)}`);
  for(let i=0;i<4;i++)if(i!==g)assert.ok(Math.abs(N[i]-N[g])/Math.max(N[i],N[g])>=0.28,`${m}: «${q.opts[i].t}» troppo vicina a «${q.opts[g].t}»`);
  assert.match(q.x,/Arrotonda/);
 }
});

test('modelli senza stima: i numeri sono già tondi', () => {
 for(const m of Object.keys(MODELLI).filter(x=>!conStima(x)))assert.deepEqual(MODELLI[m].ruvidi,[]);
 assert.deepEqual([591,229,122,19,1073].map(tondoStima),[600,250,120,20,1000]);
});

test('pacchetto di esercizi valido', () => {
 const m=JSON.parse(fs.readFileSync(new URL('./pacchetti/luiss-calcolo/dextera-pack.json',import.meta.url),'utf8'));
 const {err,avv}=valida(m,{});
 assert.deepEqual(err,[]);assert.deepEqual(avv,[]);
 const usati=new Set(m.attivita.flatMap(a=>a.modelli));
 assert.deepEqual([...usati].sort(),Object.keys(MODELLI).sort(),'ogni modello è in almeno un\'attività');
});

test('il validatore rifiuta le attività sbagliate', () => {
 const base=a=>({formato:1,id:'prova-ca',versione:'1.0.0',tipo:'esercizi',titolo:'P',licenza:'x',attivita:[{id:'a',motore:'calcolo',titolo:'P',...a}]});
 const ok={modelli:['percentuale','sconto'],livello:1};
 assert.deepEqual(valida(base(ok),{}).err,[]);
 assert.ok(valida(base({...ok,modelli:[]}),{}).err.length);
 assert.ok(valida(base({...ok,modelli:['boh']}),{}).err.length);
 assert.ok(valida(base({...ok,livello:4}),{}).err.length);
 assert.ok(valida(base({...ok,domande:30}),{}).err.length);
 assert.ok(valida(base({...ok,modo:'stima',modelli:['media']}),{}).err.some(e=>/non ha la stima/.test(e)));
 assert.ok(valida(base({...ok,rif:{frazione:'q.luiss.calc.11'}}),{}).err.length);
 assert.deepEqual(valida(base({...ok,rif:{sconto:'q.luiss.calc.15'}}),{}).err,[]);
});
