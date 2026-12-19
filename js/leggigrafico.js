/* «Leggi il grafico» (motore «leggigrafico», v0.264.0; giochi del percorso LUISS, fase 2, docs/giochi-luiss/piano.md).
   Senza DOM e senza import: lo usano il gioco (js/giochi.js), il validatore (js/pacchetto.js), l'anteprima del gestionale e le prove
   (node --test docs/giochi-luiss/leggigrafico.test.mjs).
   Un grafico del pacchetto ha i dati (barre, linee o torta, nel formato di js/grafici.js) e i modelli di domanda scelti dall'autore.
   L'app sceglie a ogni partita i valori su cui chiedere, calcola la risposta con frazioni esatte e prende le risposte sbagliate dagli
   errori tipici (base sbagliata della percentuale, punti percentuali scambiati con la percentuale, verso della variazione, serie o
   categoria sbagliata). Ogni risposta sbagliata porta con sé il suo «perché». */

export const MODELLI={
 variazione:{n:'Variazione',d:'Di quanto cambia un valore da una categoria all\'altra.'},
 percentuale:{n:'Variazione percentuale',d:'Di quanto cambia in percentuale (attenzione alla base).'},
 rapporto:{n:'Rapporto',d:'Quante volte un valore è un altro.'},
 massimo:{n:'Massimo',d:'Dove il valore è più alto.'},
 minimo:{n:'Minimo',d:'Dove il valore è più basso.'},
 quota:{n:'Quota sul totale',d:'Che percentuale del totale è una voce.'}
};
export const N_OPZ=4;

/* ---------- frazioni esatte (numeri dei grafici: al massimo 4 decimali) ---------- */
const gcd=(a,b)=>{a=Math.abs(a);b=Math.abs(b);while(b){[a,b]=[b,a%b];}return a||1;};
const fr=(n,d=1)=>{if(d<0){n=-n;d=-d;}const g=gcd(n,d);return {n:n/g,d:d/g};};
const daNum=v=>{let d=1;while(Math.abs(v*d-Math.round(v*d))>1e-9&&d<1e6)d*=10;return fr(Math.round(v*d),d);};
const piu=(a,b)=>fr(a.n*b.d+b.n*a.d,a.d*b.d),meno=(a,b)=>fr(a.n*b.d-b.n*a.d,a.d*b.d);
const per=(a,b)=>fr(a.n*b.n,a.d*b.d),div=(a,b)=>fr(a.n*b.d,a.d*b.n);
const val=a=>a.n/a.d,neg=a=>fr(-a.n,a.d),cento={n:100,d:1};
const uguali=(a,b)=>a.n===b.n&&a.d===b.d;
// esatto con al massimo «cifre» decimali? (2^a·5^b al denominatore)
const tondo=(a,cifre=1)=>{const k=10**cifre;return (a.n*k)%a.d===0;};

/* ---------- testo all'italiana ---------- */
// fino a 2 decimali esatti; altrimenti 1 decimale preceduto da «circa»
export function numTxt(a,{segno=false}={}){
 const v=val(a),ex=tondo(a,2);
 let s=(ex?Math.round(v*100)/100:Math.round(v*10)/10).toLocaleString('it-IT',{maximumFractionDigits:2});
 if(s==='-0')s='0';
 s=s.replace('-','−');
 if(segno&&v>0)s='+'+s;
 return (ex?'':'circa ')+s;
}
const conU=(a,u,o)=>{const t=numTxt(a,o);if(u==='punti percentuali'&&Math.abs(val(a))===1)u='punto percentuale';return u?`${t} ${u}`:t;};

/* ---------- dati del grafico in una forma sola ---------- */
// {cat, serie:[{n, v:[frazioni], t}], unita, torta}
export function datiDi(g){
 if(!g)return null;
 if(g.tipo==='torta')return {cat:g.fette.map(f=>String(f.n)),serie:[{n:'',v:g.fette.map(f=>daNum(f.v)),num:g.fette.map(f=>f.v)}],unita:g.unita||'',torta:true};
 if(g.tipo==='barre'||g.tipo==='linee')return {cat:g.cat.map(String),serie:g.serie.map(s=>({n:s.n||'',v:s.v.map(daNum),num:s.v})),unita:g.unita||'',torta:false};
 return null;
}
// nome del valore: «le vendite di Rossi» se la serie ha un nome, altrimenti il titolo del grafico
const cosa=(D,si)=>D.serie[si].n?`«${D.serie[si].n}»`:'il valore';
const pct=u=>/^%$|percent/i.test(u||'');

/* ---------- casuale riproducibile per le prove ---------- */
const pick=(A,rnd)=>A[Math.floor(rnd()*A.length)];
const mescola=(A,rnd)=>{const B=A.slice();for(let i=B.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[B[i],B[j]]=[B[j],B[i]];}return B;};

/* ---------- opzioni ----------
   giusta: {t}; sbagliate: [{t, perche}] dagli errori tipici; riempi(k) dà altre sbagliate «vicine» se gli errori non bastano */
function opzioni(giusta,sbagliate,riempi,rnd){
 const visti=new Set([giusta.t]),O=[{...giusta,ok:true}];
 for(const s of sbagliate){if(O.length>=N_OPZ)break;if(!s||!s.t||visti.has(s.t))continue;visti.add(s.t);O.push(s);}
 for(let k=1;O.length<N_OPZ&&k<40;k++){const s=riempi(k);if(!s||visti.has(s.t))continue;visti.add(s.t);O.push(s);}
 return O.length<N_OPZ?null:mescola(O,rnd).map((o,i)=>({id:'o'+i,t:o.t,ok:!!o.ok,perche:o.perche||''}));
}
// passo «tondo» per le sbagliate vicine: 1, 2, 5, 10… intorno a un decimo del valore
const passo=a=>{const v=Math.abs(val(a))||1,p=10**Math.floor(Math.log10(v/5||1));const m=v/5/p;return daNum((m<1.5?1:m<3.5?2:m<7.5?5:10)*p);};

/* ---------- modelli ----------
   ogni modello: candidati(D) → elenco di parametri possibili; fa(D, c, tit, rnd) → {d, opts, x} oppure null */
const coppie=n=>{const C=[];for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)C.push([i,j]);return C;};
const M={
 variazione:{
  candidati:D=>D.torta?[]:D.serie.flatMap((s,si)=>coppie(D.cat.length).filter(([i,j])=>!uguali(s.v[i],s.v[j])).map(([i,j])=>({si,i,j}))),
  fa(D,{si,i,j},tit,rnd){
   const s=D.serie[si],a=s.v[i],b=s.v[j],dlt=meno(b,a),pp=pct(D.unita),u=pp?'punti percentuali':D.unita;
   const giusta={t:conU(dlt,u,{segno:true})},sb=[];
   sb.push({t:conU(neg(dlt),u,{segno:true}),perche:'È il verso sbagliato: si parte da «'+D.cat[i]+'» e si arriva a «'+D.cat[j]+'», quindi si fa arrivo meno partenza.'});
   if(pp&&!uguali(a,{n:0,d:1}))sb.push({t:numTxt(per(div(dlt,a),cento),{segno:true})+'%',perche:'Questa è la variazione in percentuale: tra due percentuali la differenza si dice in punti percentuali.'});
   D.serie.forEach((o,k)=>{if(k!==si)sb.push({t:conU(meno(o.v[j],o.v[i]),u,{segno:true}),perche:'È la variazione di «'+o.n+'», l\'altra serie del grafico.'});});
   if(j-i>1)sb.push({t:conU(meno(s.v[j-1],a),u,{segno:true}),perche:'Hai letto «'+D.cat[j-1]+'» al posto di «'+D.cat[j]+'».'});
   if(j+1<D.cat.length)sb.push({t:conU(meno(s.v[j+1],a),u,{segno:true}),perche:'Hai letto «'+D.cat[j+1]+'» al posto di «'+D.cat[j]+'».'});
   const st=passo(dlt);
   return {d:`Di quanto cambia ${cosa(D,si,tit)} da «${D.cat[i]}» a «${D.cat[j]}»?`,
    opts:opzioni(giusta,sb,k=>({t:conU(piu(dlt,fr(st.n*(k%2?Math.ceil(k/2):-Math.ceil(k/2)),st.d)),u,{segno:true}),perche:'Rileggi i due valori sul grafico: la differenza non è questa.'}),rnd),
    x:`Si fa arrivo meno partenza: ${numTxt(b)} − ${numTxt(a)} = ${numTxt(dlt,{segno:true})}${u?' '+u:''}.`+(pp?' Tra due percentuali la differenza si dice in punti percentuali, non in percentuale.':'')};
  }
 },
 percentuale:{
  candidati:D=>D.torta?[]:D.serie.flatMap((s,si)=>coppie(D.cat.length).filter(([i,j])=>s.v[i].n!==0&&!uguali(s.v[i],s.v[j])).map(([i,j])=>({si,i,j}))),
  pulito:(D,{si,i,j})=>{const s=D.serie[si];return tondo(per(div(meno(s.v[j],s.v[i]),s.v[i]),cento),1);},
  fa(D,{si,i,j},tit,rnd){
   const s=D.serie[si],a=s.v[i],b=s.v[j],dlt=meno(b,a),p=per(div(dlt,a),cento),P=t=>t+'%';
   const giusta={t:P(numTxt(p,{segno:true}))},sb=[];
   if(b.n!==0)sb.push({t:P(numTxt(per(div(dlt,b),cento),{segno:true})),perche:'Hai diviso per il valore di arrivo («'+D.cat[j]+'»): la percentuale si calcola sul valore di partenza.'});
   if(!pct(D.unita))sb.push({t:P(numTxt(dlt,{segno:true})),perche:'Questa è la differenza dei valori, non la variazione in percentuale.'});
   else sb.push({t:numTxt(dlt,{segno:true})+' punti percentuali',perche:'Questa è la differenza in punti percentuali; la domanda chiede la variazione in percentuale.'});
   sb.push({t:P(numTxt(per(div(b,a),cento))),perche:'Questo è il rapporto tra i due valori (arrivo diviso partenza), non la variazione.'});
   sb.push({t:P(numTxt(neg(p),{segno:true})),perche:'È il verso sbagliato: da «'+D.cat[i]+'» a «'+D.cat[j]+'» il valore '+(val(dlt)>0?'cresce':'cala')+'.'});
   D.serie.forEach((o,k)=>{if(k!==si&&o.v[i].n!==0)sb.push({t:P(numTxt(per(div(meno(o.v[j],o.v[i]),o.v[i]),cento),{segno:true})),perche:'È la variazione di «'+o.n+'», l\'altra serie.'});});
   return {d:`Di quanto cambia in percentuale ${cosa(D,si,tit)} da «${D.cat[i]}» a «${D.cat[j]}»?`,
    opts:opzioni(giusta,sb,k=>({t:P(numTxt(piu(p,fr(5*(k%2?Math.ceil(k/2):-Math.ceil(k/2)))),{segno:true})),perche:'Rifai il conto: differenza diviso valore di partenza, per 100.'}),rnd),
    x:`Differenza: ${numTxt(b)} − ${numTxt(a)} = ${numTxt(dlt,{segno:true})}. Si divide per il valore di partenza (${numTxt(a)}): ${numTxt(dlt,{segno:true})} ÷ ${numTxt(a)} × 100 = ${P(numTxt(p,{segno:true}))}.`};
  }
 },
 rapporto:{
  // due valori della stessa serie (categorie diverse) o della stessa categoria (serie diverse); il più grande sopra
  candidati:D=>{const C=[];
   D.serie.forEach((s,si)=>coppie(D.cat.length).forEach(([i,j])=>{if(s.v[i].n>0&&s.v[j].n>0&&!uguali(s.v[i],s.v[j]))C.push(val(s.v[i])>val(s.v[j])?{a:[si,i],b:[si,j]}:{a:[si,j],b:[si,i]});}));
   if(D.serie.length>1)D.cat.forEach((c,ci)=>coppie(D.serie.length).forEach(([x,y])=>{const p=D.serie[x].v[ci],q=D.serie[y].v[ci];if(p.n>0&&q.n>0&&!uguali(p,q))C.push(val(p)>val(q)?{a:[x,ci],b:[y,ci]}:{a:[y,ci],b:[x,ci]});}));
   return C;},
  pulito:(D,c)=>tondo(div(D.serie[c.a[0]].v[c.a[1]],D.serie[c.b[0]].v[c.b[1]]),2),
  fa(D,c,tit,rnd){
   const A=D.serie[c.a[0]].v[c.a[1]],B=D.serie[c.b[0]].v[c.b[1]],r=div(A,B),V=t=>t+(t==='1'?' volta':' volte');
   const giusta={t:V(numTxt(r))},sb=[];
   sb.push({t:V(numTxt(div(B,A))),perche:'Hai fatto il rapporto al contrario: il valore di cui si chiede «quante volte» va sopra.'});
   sb.push({t:V(numTxt(div(meno(A,B),B))),perche:'Questo dice di quanto è più grande (la differenza divisa per il più piccolo), non quante volte.'});
   sb.push({t:V(numTxt(meno(A,B))),perche:'Questa è la differenza dei due valori, non il rapporto.'});
   const stessa=c.a[0]===c.b[0],sn=D.serie[c.a[0]].n;
   const dom=D.torta?`«${D.cat[c.a[1]]}» è quante volte «${D.cat[c.b[1]]}»?`:stessa?`Il valore${sn?` di «${sn}»`:''} in «${D.cat[c.a[1]]}» è quante volte quello in «${D.cat[c.b[1]]}»?`:`In «${D.cat[c.a[1]]}», «${D.serie[c.a[0]].n}» è quante volte «${D.serie[c.b[0]].n}»?`;
   return {d:dom,
    opts:opzioni(giusta,sb,k=>({t:V(numTxt(piu(r,fr(k%2?Math.ceil(k/2):-Math.ceil(k/2),2)))),perche:'Rifai la divisione tra i due valori letti sul grafico.'}),rnd),
    x:`Si divide il primo per il secondo: ${numTxt(A)} ÷ ${numTxt(B)} = ${numTxt(r)}.`};
  }
 },
 massimo:{candidati:D=>estremi(D,1),fa:(D,c,tit,rnd)=>estremo(D,c,tit,rnd,1)},
 minimo:{candidati:D=>estremi(D,-1),fa:(D,c,tit,rnd)=>estremo(D,c,tit,rnd,-1)},
 quota:{
  // una voce della torta, o una categoria sul totale di una serie (con almeno 3 categorie)
  candidati:D=>pct(D.unita)?[]:D.serie.flatMap((s,si)=>D.torta||D.cat.length>=3?s.v.map((v,i)=>({si,i})).filter(({i})=>s.v[i].n>0):[]).filter(({si})=>D.serie[si].v.every(v=>v.n>=0)),
  pulito:(D,{si,i})=>{const s=D.serie[si],T=s.v.reduce(piu,fr(0));return tondo(per(div(s.v[i],T),cento),1);},
  fa(D,{si,i},tit,rnd){
   const s=D.serie[si],T=s.v.reduce(piu,fr(0)),q=per(div(s.v[i],T),cento),P=t=>t+'%',resto=meno(T,s.v[i]);
   const giusta={t:P(numTxt(q))},sb=[];
   if(resto.n>0)sb.push({t:P(numTxt(per(div(s.v[i],resto),cento))),perche:'Hai diviso per il resto (il totale senza «'+D.cat[i]+'»): la quota si calcola sul totale.'});
   if(!pct(D.unita))sb.push({t:P(numTxt(s.v[i])),perche:'Questo è il valore di «'+D.cat[i]+'», non la sua percentuale sul totale.'});
   s.v.forEach((v,k)=>{if(k!==i)sb.push({t:P(numTxt(per(div(v,T),cento))),perche:'È la quota di «'+D.cat[k]+'».'});});
   const dom=D.torta?`Che percentuale del totale è «${D.cat[i]}»?`:`Sommando tutte le categorie${s.n?` di «${s.n}»`:''}, che percentuale del totale è il valore di «${D.cat[i]}»?`;
   return {d:dom,
    opts:opzioni(giusta,sb,k=>({t:P(numTxt(piu(q,fr(5*(k%2?Math.ceil(k/2):-Math.ceil(k/2)))))),perche:'Rifai il conto: la voce divisa per il totale, per 100.'}),rnd),
    x:`Totale: ${s.v.map(v=>numTxt(v)).join(' + ')} = ${numTxt(T)}. Quota: ${numTxt(s.v[i])} ÷ ${numTxt(T)} × 100 = ${P(numTxt(q))}.`};
  }
 }
};
// massimo o minimo di una serie, solo se è unico (verso: 1 massimo, −1 minimo)
function estremi(D,verso){
 if(D.cat.length<3)return [];
 return D.serie.map((s,si)=>{const v=s.v.map(val),e=verso>0?Math.max(...v):Math.min(...v);return v.filter(x=>x===e).length===1?{si,i:v.indexOf(e)}:null;}).filter(Boolean);
}
function estremo(D,{si,i},tit,rnd,verso){
 const s=D.serie[si],v=s.v.map(val),ord=v.map((x,k)=>k).filter(k=>k!==i).sort((a,b)=>verso*(v[b]-v[a]));
 const parola=verso>0?'più alto':'più basso',giusta={t:D.cat[i]},sb=[];
 sb.push({t:D.cat[ord[0]],perche:'«'+D.cat[ord[0]]+'» viene subito dopo: guarda bene le altezze o i numeri.'});
 D.serie.forEach((o,k)=>{if(k===si)return;const w=o.v.map(val),e=verso>0?Math.max(...w):Math.min(...w),j=w.indexOf(e);if(j!==i)sb.push({t:D.cat[j],perche:'Lì è '+parola+' «'+o.n+'», l\'altra serie del grafico.'});});
 ord.slice(1).forEach(k=>sb.push({t:D.cat[k],perche:'In «'+D.cat[k]+'» il valore non è il '+parola+'.'}));
 const O=opzioni(giusta,sb,()=>null,rnd);
 const dove=D.cat.every(c=>/^\d{4}$/.test(c))?'In quale anno':'In quale categoria';
 return {d:D.torta?`Quale voce ha il valore ${parola}?`:`${dove} è ${parola} il valore${s.n?` di «${s.n}»`:''}?`,opts:O,
  x:`I valori sono: ${D.cat.map((c,k)=>c+' '+numTxt(s.v[k])).join(', ')}. Il ${parola} è «${D.cat[i]}» (${numTxt(s.v[i])}).`};
}

/* ---------- interfaccia ---------- */
// quanti modi diversi ha un modello per questo grafico (0 = il modello non si può usare)
export function possibili(g,mod){const D=datiDi(g),m=M[mod];if(!D||!m)return 0;return m.candidati(D).filter(c=>{const q=m.fa(D,c,g.titolo,()=>0.5);return q&&q.opts;}).length;}
// una domanda del modello sul grafico: {d, opts:[{id,t,ok,perche}], x, giusta} oppure null; preferisce i conti che vengono «tondi»
export function domanda(g,mod,rnd=Math.random){
 const D=datiDi(g),m=M[mod];if(!D||!m)return null;
 let C=m.candidati(D);if(!C.length)return null;
 if(m.pulito){const T=C.filter(c=>m.pulito(D,c));if(T.length)C=T;}
 for(const c of mescola(C,rnd)){const q=m.fa(D,c,g.titolo,rnd);if(q&&q.opts)return {...q,giusta:q.opts.find(o=>o.ok).id};}
 return null;
}
