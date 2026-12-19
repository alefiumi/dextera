/* «Calcolo a mente» (motore «calcolo», v0.266.0; giochi del percorso LUISS, fase 4, docs/giochi-luiss/piano.md).
   Senza DOM e senza import: lo usano il gioco (js/giochi.js), il validatore (js/pacchetto.js), il gestionale e le prove
   (node --test docs/giochi-luiss/calcolo.test.mjs). I modelli sono codice, scritti e controllati a mano: il pacchetto sceglie solo quali
   modelli, il livello (1–3), quante domande e la modalità (esatto o stima). Così nel gestionale si compone un'attività senza scrivere numeri.
   Ogni modello: gen(liv, rnd) → parametri «tondi» (il conto torna); calc(p) → risposta in frazione esatta; testo(p); errori(p) → risposte
   sbagliate dagli errori tipici, ognuna con il suo «perché»; spiega(p); ruvidi = parametri che la stima rende meno tondi.
   Stima: si parte dai parametri tondi e se ne cambiano un po' alcuni (412 al posto di 400): le opzioni sono lontane fra loro (almeno il
   35%), si sceglie la più vicina senza fare il conto esatto; la spiegazione mostra l'arrotondamento. */

/* ---------- frazioni esatte ---------- */
const gcd=(a,b)=>{a=Math.abs(a);b=Math.abs(b);while(b){[a,b]=[b,a%b];}return a||1;};
export const fr=(n,d=1)=>{if(d<0){n=-n;d=-d;}const g=gcd(n,d);return {n:n/g,d:d/g};};
const daNum=v=>{let d=1;while(Math.abs(v*d-Math.round(v*d))>1e-9&&d<1e6)d*=10;return fr(Math.round(v*d),d);};
const F=v=>typeof v==='object'?v:daNum(v);
const piu=(a,b)=>(a=F(a),b=F(b),fr(a.n*b.d+b.n*a.d,a.d*b.d)),meno=(a,b)=>(a=F(a),b=F(b),fr(a.n*b.d-b.n*a.d,a.d*b.d));
const per=(a,b)=>(a=F(a),b=F(b),fr(a.n*b.n,a.d*b.d)),div=(a,b)=>(a=F(a),b=F(b),fr(a.n*b.d,a.d*b.n));
export const val=a=>a.n/a.d;
const tondo=(a,c=2)=>{const k=10**c;return (a.n*k)%a.d===0;};
const pc=p=>div(F(p),100);

/* ---------- testo ---------- */
export function numTxt(a,{segno=false}={}){
 const v=val(a),ex=tondo(a,2);
 let s=(ex?Math.round(v*100)/100:Math.round(v*10)/10).toLocaleString('it-IT',{maximumFractionDigits:2});
 if(s==='-0')s='0';s=s.replace('-','−');if(segno&&v>0)s='+'+s;
 return (ex?'':'circa ')+s;
}
// numero intero o decimale dei parametri, all'italiana (1.200; 3,5)
const n=v=>numTxt(F(v));
const eur=a=>{const v=val(F(a));return (Number.isInteger(v)?n(a):(Math.round(v*100)/100).toLocaleString('it-IT',{minimumFractionDigits:2,maximumFractionDigits:2}))+' €';};
// risposta con l'unità del modello
export function conUnita(a,u,segno){
 if(u==='%')return numTxt(a,{segno})+'%';
 if(u==='€')return eur(a);
 if(u==='volte')return numTxt(a)+(val(a)===1?' volta':' volte');
 return numTxt(a,{segno})+(u?' '+u:'');
}
// stima: due cifre significative («circa 78», «circa 1.200»)
export function stimaTxt(a,u){
 const v=val(a),k=10**(Math.floor(Math.log10(Math.abs(v)||1))-1),r=Math.round(v/k)*k;
 const t=(Math.round(r*100)/100).toLocaleString('it-IT',{maximumFractionDigits:2});
 return 'circa '+(u==='%'?t+'%':u==='€'?t+' €':u==='minuti'&&r===1?t+' minuto':u?t+' '+u:t);
}

/* ---------- casuale ---------- */
const R=(rnd,a,b)=>a+Math.floor(rnd()*(b-a+1));
const pick=(rnd,A)=>A[Math.floor(rnd()*A.length)];
const mescola=(A,rnd)=>{const B=A.slice();for(let i=B.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[B[i],B[j]]=[B[j],B[i]];}return B;};

/* ---------- modelli ---------- */
export const MODELLI={
 percentuale:{n:'Percentuale di un numero',u:()=> '',
  gen(l,r){const p=pick(r,l===1?[10,20,25,50]:l===2?[5,15,30,40,75]:[12,35,45,60,85]);const q=100/gcd(p,100);return {p,N:q*R(r,1,l===1?10:l===2?20:40)*(l===3?1:1)};},
  calc:({p,N})=>per(pc(p),N),
  testo:({p,N})=>`Quanto è il ${p}% di ${n(N)}?`,
  errori:({p,N})=>[{v:per(fr(p,10),N),perche:'Hai diviso per 10 invece che per 100.'},{v:meno(N,per(pc(p),N)),perche:'Questo è quello che resta, non il '+p+'%.'},{v:div(N,p),perche:'Hai diviso per la percentuale invece di moltiplicare per '+p+' e dividere per 100.'}],
  spiega:({p,N})=>`Il ${p}% è ${p}/100: ${n(N)} × ${p} ÷ 100 = ${numTxt(per(pc(p),N))}.`,ruvidi:['N','p']},
 sconto:{n:'Prezzo scontato',u:()=> '€',
  gen(l,r){const s=pick(r,l===1?[10,20,50]:l===2?[15,25,30,40]:[12,35,45,65]);const q=100/gcd(s,100);return {s,P:q*R(r,1,l===1?5:l===2?10:20)*(l===1?2:1)};},
  calc:({s,P})=>per(P,pc(100-s)),
  testo:({s,P})=>`Un articolo costa ${eur(P)} ed è scontato del ${s}%. Quanto si paga?`,
  errori:({s,P})=>[{v:per(P,pc(s)),perche:'Questo è lo sconto, non il prezzo da pagare: va tolto dal prezzo.'},{v:meno(P,s),perche:`Hai tolto ${s} euro invece del ${s}%.`},{v:per(P,pc(100+s)),perche:'Hai aumentato il prezzo invece di scontarlo.'}],
  spiega:({s,P})=>`Si paga il ${100-s}% del prezzo: ${eur(P)} × ${100-s} ÷ 100 = ${eur(per(P,pc(100-s)))}.`,ruvidi:['P']},
 aumento_sconto:{n:'Aumento e poi sconto',u:()=> '€',
  gen(l,r){const p=pick(r,l===1?[10,20,50]:l===2?[10,20,25,30]:[15,25,40]);const q=10000/gcd(p*p,10000);return {p,P:q*R(r,1,l===1?3:l===2?5:6)};},
  calc:({p,P})=>per(per(P,pc(100+p)),pc(100-p)),
  testo:({p,P})=>`Un prezzo di ${eur(P)} aumenta del ${p}% e poi cala del ${p}%. Quanto vale alla fine?`,
  errori:({p,P})=>[{v:F(P),perche:'Aumento e sconto non si annullano: lo sconto si calcola sul prezzo già aumentato, che è più alto.'},{v:per(P,pc(100+p)),perche:'Questo è il prezzo dopo l\'aumento: manca lo sconto.'},{v:per(P,pc(100-p)),perche:'Questo è il prezzo con il solo sconto: manca l\'aumento.'},{v:per(P,pc(100-2*p)),perche:'Hai tolto due volte il '+p+'%.'}],
  spiega:({p,P})=>`Dopo l'aumento: ${eur(P)} × ${100+p}% = ${eur(per(P,pc(100+p)))}. Poi lo sconto su questo prezzo: × ${100-p}% = ${eur(per(per(P,pc(100+p)),pc(100-p)))}. Si perde il ${numTxt(fr(p*p,100))}% del prezzo iniziale.`,ruvidi:['P']},
 successive:{n:'Percentuali successive',u:()=> '%',segno:true,
  gen(l,r){const A=l===1?[10,20,50]:l===2?[10,20,25,30,40]:[5,15,25,35,60];const a=pick(r,A);let b=pick(r,A);if(l>1&&b===a)b=pick(r,A);return {a,b};},
  calc:({a,b})=>meno(per(per(pc(100+a),pc(100+b)),100),100),
  testo:({a,b})=>a===b?`Un prezzo aumenta del ${a}% e poi, l'anno dopo, di un altro ${b}%. Di quanto è aumentato in tutto, in percentuale?`:`Un prezzo aumenta del ${a}% e poi del ${b}%. Di quanto è aumentato in tutto, in percentuale?`,
  errori:({a,b})=>[{v:fr(a+b),perche:'Le percentuali successive non si sommano: il secondo aumento si calcola sul prezzo già aumentato.'},{v:fr(a*b,100),perche:'Questo è solo l\'«aumento sull\'aumento»: manca la somma dei due aumenti.'},{v:fr(a+b,2),perche:'Hai fatto la media dei due aumenti.'}],
  spiega:({a,b})=>`Si moltiplicano i fattori: ${numTxt(pc(100+a))} × ${numTxt(pc(100+b))} = ${numTxt(per(pc(100+a),pc(100+b)))}, cioè ${numTxt(meno(per(per(pc(100+a),pc(100+b)),100),100),{segno:true})}%: un po' più di ${a+b}%.`,ruvidi:[]},
 frazione:{n:'Frazione di un numero',u:()=> '',
  gen(l,r){const [a,b]=pick(r,l===1?[[1,2],[1,4],[3,4],[1,5],[2,5]]:l===2?[[2,3],[3,5],[5,6],[3,8],[4,5]]:[[5,8],[7,12],[4,9],[7,10],[5,12]]);return {a,b,N:b*R(r,2,l===1?10:l===2?20:30)};},
  calc:({a,b,N})=>per(fr(a,b),N),
  testo:({a,b,N})=>a===1?`Quanto è 1/${b} di ${n(N)}?`:`Quanto sono i ${a}/${b} di ${n(N)}?`,
  errori:({a,b,N})=>[{v:per(fr(b,a),N),perche:'Hai usato la frazione rovesciata.'},{v:div(N,b),perche:`Questo è un ${b}° (1/${b}): va moltiplicato per ${a}.`},{v:meno(N,per(fr(a,b),N)),perche:'Questo è quello che resta, non i '+a+'/'+b+'.'}],
  spiega:({a,b,N})=>a===1?`1/${b} vuol dire dividere per ${b}: ${n(N)} ÷ ${b} = ${numTxt(per(fr(a,b),N))}.`:`Si divide per il denominatore e si moltiplica per il numeratore: ${n(N)} ÷ ${b} × ${a} = ${numTxt(per(fr(a,b),N))}.`,ruvidi:['N']},
 proporzione:{n:'Proporzione (prezzo unitario)',u:()=> '€',
  gen(l,r){const a=R(r,2,l===1?4:6);let b=R(r,2,l===1?6:12);if(b===a)b=a+1;const u=l===1?R(r,1,5):l===2?R(r,3,15)/2:R(r,13,40)/4;return {a,b,c:per(a,fr(Math.round(u*100),100))};},
  calc:({a,b,c})=>div(per(c,b),a),
  testo:({a,b,c})=>`${a} quaderni costano ${eur(c)}. Quanto costano ${b} quaderni uguali?`,
  errori:({a,b,c})=>[{v:div(per(c,a),b),perche:'Hai rovesciato la proporzione: più quaderni costano di più.'},{v:piu(c,b-a),perche:'Hai aggiunto la differenza dei quaderni agli euro: serve il prezzo di un quaderno.'},{v:per(c,b),perche:'Hai dimenticato di dividere per '+a+' (il prezzo di un quaderno).'}],
  spiega:({a,b,c})=>`Un quaderno costa ${eur(c)} ÷ ${a} = ${eur(div(c,a))}; ${b} quaderni costano ${eur(div(c,a))} × ${b} = ${eur(div(per(c,b),a))}.`,ruvidi:['c']},
 media:{n:'Media (il valore che manca)',u:()=> '',
  gen(l,r){for(;;){const k=l===1?3:4,M=l===3?R(r,11,17)/2:R(r,6,8),v=Array.from({length:k},()=>R(r,4,10));const x=(k+1)*M-v.reduce((s,y)=>s+y,0);if(x>=4&&x<=10&&(l>1||Number.isInteger(x)))return {v,M:fr(Math.round(M*2),2)};}},
  calc:({v,M})=>meno(per(M,v.length+1),v.reduce((s,y)=>s+y,0)),
  testo:({v,M})=>`Nei primi ${v.length} compiti Sara ha preso ${v.slice(0,-1).map(n).join(', ')} e ${n(v[v.length-1])}. Che voto le serve nel compito successivo per avere ${numTxt(M)} di media?`,
  errori:({v,M})=>{const S=v.reduce((s,y)=>s+y,0),me=fr(S,v.length);return [{v:M,perche:'La media voluta non è il voto che serve: dipende dai voti già presi.'},{v:meno(per(M,2),me),perche:'Hai fatto come se il nuovo voto pesasse quanto tutti gli altri insieme.'},{v:meno(per(M,v.length),S),perche:`Hai contato ${v.length} compiti invece di ${v.length+1}.`}];},
  spiega:({v,M})=>{const S=v.reduce((s,y)=>s+y,0);return `Con ${v.length+1} compiti e media ${numTxt(M)} la somma dei voti deve essere ${numTxt(M)} × ${v.length+1} = ${numTxt(per(M,v.length+1))}. I voti presi fanno ${S}: serve ${numTxt(per(M,v.length+1))} − ${S} = ${numTxt(meno(per(M,v.length+1),S))}.`;},ruvidi:[]},
 variazione:{n:'Variazione percentuale',u:()=> '%',segno:true,
  gen(l,r){const p=pick(r,l===1?[10,20,25,50,-10,-20,-50]:l===2?[5,15,30,40,-25,-30,-40]:[12,35,60,-15,-35,-60]);const q=100/gcd(Math.abs(p),100);return {A:q*R(r,1,l===1?10:20)*(l===1?2:1),p};},
  calc:({A,p})=>fr(p),
  B:({A,p})=>per(A,pc(100+p)),
  testo(P){return `Un prezzo passa da ${eur(P.A)} a ${eur(this.B(P))}. Di quanto è cambiato, in percentuale?`;},
  errori(P){const B=this.B(P),d=meno(B,P.A);return [{v:per(div(d,B),100),perche:'Hai diviso per il valore di arrivo: la percentuale si calcola sul valore di partenza.'},{v:d,perche:'Questa è la differenza in euro, non la variazione in percentuale.'},{v:per(div(B,P.A),100),perche:'Questo è il rapporto tra i due prezzi, non la variazione.'},{v:fr(-P.p),perche:'È il verso sbagliato.'}];},
  spiega(P){const B=this.B(P),d=meno(B,P.A);return `Differenza: ${eur(B)} − ${eur(P.A)} = ${numTxt(d,{segno:true})} €. Si divide per il prezzo di partenza: ${numTxt(d,{segno:true})} ÷ ${n(P.A)} × 100 = ${numTxt(fr(P.p),{segno:true})}%.`;},ruvidi:[]},
 interesse:{n:'Interesse semplice',u:()=> '€',
  gen(l,r){const t=R(r,2,l===1?3:5),i=pick(r,l===1?[2,5,10]:l===2?[3,4,5,6]:[1.5,2.5,3.5,4]);const q=l===3?200:100;return {C:q*R(r,l===1?5:10,l===1?50:100),i,t};},
  calc:({C,i,t})=>per(per(C,fr(Math.round(i*10),1000)),t),
  testo:({C,i,t})=>`Un capitale di ${eur(C)} è investito all'interesse semplice del ${n(i)}% all'anno. Quanto interesse matura in ${t} anni?`,
  errori:({C,i,t})=>{const I=per(per(C,fr(Math.round(i*10),1000)),t),c=fr(Math.round(i*10),1000);let k=F(C);for(let y=0;y<t;y++)k=per(k,piu(1,c));return [{v:per(C,c),perche:'Questo è l\'interesse di un anno solo.'},{v:piu(C,I),perche:'Questo è il montante (capitale più interesse), non l\'interesse.'},{v:meno(k,C),perche:'Questo è l\'interesse composto: con l\'interesse semplice ogni anno si calcola sul capitale iniziale.'}];},
  spiega:({C,i,t})=>`In un anno: ${eur(C)} × ${n(i)}% = ${eur(per(C,fr(Math.round(i*10),1000)))}. In ${t} anni: × ${t} = ${eur(per(per(C,fr(Math.round(i*10),1000)),t))}.`,ruvidi:['C']},
 velocita:{n:'Velocità, spazio e tempo',u:()=> 'minuti',
  gen(l,r){const v=pick(r,l===1?[30,60,90,120]:l===2?[40,45,50,75,80]:[24,36,48,72,96]);const m=pick(r,l===1?[30,40,90,120]:l===2?[15,36,48,75,84]:[25,35,50,70,105]);return {v,s:fr(v*m,60)};},
  calc:({v,s})=>per(div(s,v),60),
  testo:({v,s})=>`Un treno viaggia a ${v} km/h. Quanti minuti impiega a percorrere ${n(s)} km?`,
  errori:({v,s})=>{const h=div(s,v);return [{v:per(h,100),perche:'Un\'ora ha 60 minuti, non 100: «1,5 ore» sono 90 minuti.'},{v:per(div(v,s),60),perche:'Hai diviso la velocità per lo spazio: il tempo è spazio diviso velocità.'},{v:h,perche:'Questo è il tempo in ore, non in minuti.'}];},
  spiega:({v,s})=>`Tempo = spazio ÷ velocità: ${n(s)} ÷ ${v} = ${numTxt(div(s,v))} ore, cioè × 60 = ${numTxt(per(div(s,v),60))} minuti.`,ruvidi:['s']},
 scala:{n:'Scala delle mappe',u:()=> 'km',
  gen(l,r){const k=pick(r,l===1?[100000,50000]:l===2?[25000,50000,200000]:[25000,250000,500000]);const d=l===3?R(r,5,39)/2:R(r,2,15);return {k,d:fr(Math.round(d*2),2)};},
  calc:({k,d})=>div(per(d,k),100000),
  testo:({k,d})=>`Su una carta in scala 1:${n(k)} due paesi distano ${n(d)} cm. Quanti km sono nella realtà?`,
  errori:({k,d})=>[{v:div(per(d,k),1000),perche:'Da centimetri a chilometri si divide per 100.000 (1 km = 100.000 cm), non per 1.000.'},{v:div(per(d,k),10000),perche:'Da centimetri a chilometri si divide per 100.000, non per 10.000.'},{v:div(per(d,k),1000000),perche:'Hai diviso per 1.000.000: 1 km è 100.000 cm.'}],
  spiega:({k,d})=>`Nella realtà ${n(d)} cm × ${n(k)} = ${numTxt(per(d,k))} cm; 1 km = 100.000 cm, quindi ${numTxt(div(per(d,k),100000))} km.`,ruvidi:['d']}
};
export const MOD_N=Object.fromEntries(Object.entries(MODELLI).map(([k,m])=>[k,m.n]));
export const N_OPZ=4;

// passo «tondo» per le sbagliate vicine
const passo=a=>{const v=Math.abs(val(a))||1,p=10**Math.floor(Math.log10(v/5||1)),m=v/5/p;return fr(Math.round((m<1.5?1:m<3.5?2:m<7.5?5:10)*p*100),100);};
// stima: un parametro tondo reso meno tondo (±2–5%, mai uguale), con lo stesso numero di decimali; sotto 10 resta com'è
function ruvido(v,rnd){
 const x=val(F(v)),dec=Number.isInteger(x)?0:1;if(x<10)return x;
 for(let k=0;k<20;k++){const f=1+(rnd()<.5?-1:1)*(0.02+rnd()*0.03),y=Math.round(x*f*10**dec)/10**dec;if(y!==x&&y>0)return y;}
 return x+1;
}
// il numero tondo con cui si fa la stima: 591 → 600, 229 → 250, 122 → 120, 19 → 20 (prima cifra 1: multipli di 2·10^(k−1); 2: di 5·10^(k−1))
export function tondoStima(x){
 if(x<10)return x;
 const p=10**Math.floor(Math.log10(x)),m=x/p<2?p/5:x/p<3?p/2:p;return Math.round(x/m)*m;
}
/* Una domanda: {d, opts:[{id,t,ok,perche}], giusta, x}. modo 'esatto' o 'stima'. */
export function domanda(mod,liv=1,modo='esatto',rnd=Math.random){
 const M=MODELLI[mod];if(!M)return null;
 for(let tent=0;tent<30;tent++){
  const P0=M.gen(liv,rnd),stima=modo==='stima'&&M.ruvidi.length;
  const P=stima?{...P0}:P0,Pt=stima?{...P0}:null;
  if(stima){for(const k of M.ruvidi){P[k]=ruvido(P0[k],rnd);Pt[k]=tondoStima(val(F(P[k])));}
   if(M.ruvidi.every(k=>val(F(P[k]))===val(F(P0[k]))))continue;} // niente da arrotondare: un altro tentativo
  const c=M.calc.call(M,P),u=M.u(P),seg=!!M.segno;
  if(!stima&&!tondo(c,2))continue;
  if(val(c)<=0&&!seg)continue;
  if(stima&&val(c)<5)continue;
  const err=M.errori.call(M,P).filter(e=>e&&Number.isFinite(val(e.v)));
  let O;
  if(stima){
   const vc=val(c),far=(a,b)=>Math.abs(a-b)/Math.max(Math.abs(a),Math.abs(b))>=0.35;
   const cand=[...err,...[2,0.5,3,1/3,1.5,0.6].map(f=>({v:fr(Math.round(vc*f*100),100),perche:'È lontano dal conto con i numeri arrotondati.'}))];
   const scelte=[];
   for(const e of cand){const v=val(e.v);if(v<=0&&!seg||Math.abs(v)<0.5)continue;if(!far(v,vc)||scelte.some(s=>!far(val(s.v),v)))continue;const t=stimaTxt(e.v,u);if(t===stimaTxt(c,u)||scelte.some(s=>s.t===t))continue;scelte.push({...e,t});if(scelte.length===N_OPZ-1)break;}
   if(scelte.length<N_OPZ-1)continue;
   O=[{t:stimaTxt(c,u),ok:true},...scelte];
  }else{
   const vis=new Set([conUnita(c,u,seg)]),sb=[];
   for(const e of err){const t=conUnita(e.v,u,seg);if(vis.has(t)||(val(e.v)<0&&!seg))continue;vis.add(t);sb.push({t,perche:e.perche});if(sb.length===N_OPZ-1)break;}
   const st=passo(c);
   for(let k=1;sb.length<N_OPZ-1&&k<30;k++){const v=piu(c,per(st,k%2?Math.ceil(k/2):-Math.ceil(k/2)));if(val(v)<=0&&!seg)continue;const t=conUnita(v,u,seg);if(vis.has(t))continue;vis.add(t);sb.push({t,perche:'Rifai il conto: il risultato non è questo.'});}
   if(sb.length<N_OPZ-1)continue;
   O=[{t:conUnita(c,u,seg),ok:true},...sb];
  }
  const opts=mescola(O,rnd).map((o,i)=>({id:'o'+i,t:o.t,ok:!!o.ok,perche:o.perche||''}));
  let x=M.spiega.call(M,P);
  if(stima){const a=M.calc.call(M,Pt),ar=M.ruvidi.filter(k=>val(F(P[k]))!==val(F(Pt[k])));x=`Arrotonda${ar.length?': '+ar.map(k=>`${n(P[k])} ≈ ${n(Pt[k])}`).join(', '):' a mente'}. Con i numeri tondi il risultato è ${conUnita(a,u,seg)}, quindi la risposta più vicina è ${stimaTxt(c,u)}. (Il conto esatto dà ${conUnita(c,u,seg)}.)`;}
  return {d:M.testo.call(M,P),opts,giusta:opts.find(o=>o.ok).id,x,p:P,valore:c};
 }
 return null;
}
// modelli che sanno fare la stima (hanno parametri da arrotondare)
export const conStima=mod=>!!MODELLI[mod]&&MODELLI[mod].ruvidi.length>0;
