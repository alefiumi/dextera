/* Giochi del percorso LUISS (dalla v0.263.0; piano in docs/giochi-luiss/piano.md, specifica «Giochi del percorso LUISS», 19/12/2026).
   Ogni gioco è un motore dei pacchetti (js/pacchetto.js, MOTORI_GX): il pacchetto ha solo dati, il gioco lo fa questo file. Si giocano
   nella Palestra, anche quando si aprono dal blocco «🎮 Attività» di un satellite (alla fine si torna lì). Regole comuni a tutti:
   - disposizione: stimolo a sinistra su computer, sopra la domanda su telefono (stimolo.js);
   - «✂️ Escludi»: acceso, un tocco su una risposta la scarta (e la riattiva); spento, il tocco risponde; le scartate non si scelgono;
   - facoltativi: niente stato dei passi; XP solo dalle risposte giuste (xp.giusta, xp.giusta_gia_3 sulla voce già a oro);
   - padronanza: ogni voce ha la sua chiave q.pk.<pacchetto>.<attività>.<voce> (+1 giusta, −1 sbagliata, come le lezioni); con «rif» (un
     quesito del satellite) una giusta fa salire anche quello, al massimo fino ad argento (2: decisione D1 del piano), una sbagliata non lo tocca;
   - cronometro: spento; si propone solo con la padronanza media delle voci dell'attività almeno argento; il tempo si vede solo alla fine,
     con il proprio record (S.giochi, solo sul dispositivo), senza XP né classifica; nelle galassie in stile LUISS il tempo medio per
     domanda del test vero come informazione (luiss.simulazione).
   Motori: «errore» (Trova l'errore, v0.268.0: passaggi numerati nell'ordine dell'autore, si tocca il primo sbagliato), «vfn» (Vero, falso o non ricavabile, v0.263.0), «seallora» (Smonta il «se… allora», v0.265.0), «leggigrafico» (Leggi il grafico, v0.264.0: domande calcolate dai dati da
   js/leggigrafico.js, risposte sbagliate dagli errori tipici, ognuna con il suo «perché»). */
import {$,shuffle,ding} from './util.js';
import {app,S,save,head,queue} from './state.js';
import * as P from './percorso.js';
import {esc} from './studia-testo.js';
import {traccia} from './eventi.js';
import {stimolo,paragrafi,suCambio} from './stimolo.js';
import {pkVerificato} from './pacchetti.js';
import {graficoSvg} from './grafici.js';
import {SA_TIPI} from './pacchetto.js';
import {domanda as caDomanda,MODELLI as CA_MOD} from './calcolo.js';
import {mescolaFila} from './ordina.js';
import {domanda as lgDomanda,possibili as lgPossibili,datiDi,numTxt as lgNum} from './leggigrafico.js';

const LUISS_NO='Dextera non è prodotta né approvata da LUISS.';
const RIF_MAX=2; // argento: fin dove un gioco porta la padronanza del quesito del satellite (D1)
const LET='ABCDEFGH';
let exitFn=()=>{};
export const setGxExit=f=>{exitFn=f;};
export const gxAttivo=()=>!!app.GX;

/* ---------- motori ---------- */
const VF=[{id:'vero',t:'Vero'},{id:'falso',t:'Falso'},{id:'nr',t:'Non ricavabile'}];
const vfNome=id=>VF.find(o=>o.id===id)?.t||id;
export const vfKey=(p,a,b,f)=>`q.pk.${p}.${a}.${b}-${f}`; // chiave di una voce: «<brano o grafico>-<frase, modello o domanda>»
const BRANI=3; // brani per partita
const GRAFICI=3,PER_GRAFICO=4; // grafici per partita, domande per grafico
const ENG={
 vfn:{
  nome:'Vero, falso o non ricavabile',stimNome:'Brano',
  chiavi:(m,a)=>(a.brani||[]).flatMap(b=>(b.frasi||[]).map(f=>vfKey(m.id,a.id,b.id,f.id))),
  // i brani più deboli prima; dentro il brano le frasi nell'ordine dell'autore
  round(m,a){
   const avg=b=>{const F=b.frasi||[];return F.length?F.reduce((s,f)=>s+P.mastery(vfKey(m.id,a.id,b.id,f.id)),0)/F.length:0;};
   const B=shuffle(a.brani||[]).sort((x,y)=>avg(x)-avg(y)).slice(0,BRANI);
   return B.flatMap((b,bi)=>(b.frasi||[]).map((f,j,F)=>({stim:b.id,stimTit:b.titolo||'Brano '+(bi+1),stimHtml:(b.titolo?`<h2 class="stt">${esc(b.titolo)}</h2>`:'')+`<div class="stb">${paragrafi(b.testo)}</div>`,
    kick:`Frase ${j+1} di ${F.length}`,prompt:'Secondo il brano, questa frase è…',d:f.f,opts:VF.map(o=>({id:o.id,t:o.t})),giusta:f.r,
    x:f.x,key:vfKey(m.id,a.id,b.id,f.id),rif:f.rif||null,stato:f.stato||'da verificare',rispTxt:vfNome(f.r)})));
  }
 }
};
// Leggi il grafico: le voci di un grafico sono i suoi modelli usabili e le sue domande scritte
const lgVoci=g=>[...(g.modelli||[]).filter(m=>lgPossibili(g.grafico,m)).map(m=>({mod:m,id:m})),...(g.domande||[]).map(q=>({q,id:q.id}))];
// tabella dei dati (per «come: tabella» e, chiusa sotto il grafico, per il lettore di schermo)
function lgTabella(g){
 const D=datiDi(g.grafico);if(!D)return '';
 const tit=g.titolo||g.grafico.titolo||'',u=D.unita&&!tit.includes(D.unita)?' ('+esc(D.unita)+')':'';
 if(D.torta)return `<table class="qt"><caption>${esc(tit)}</caption><thead><tr><th scope="col">Voce</th><th scope="col">Valore${D.unita?' ('+esc(D.unita)+')':''}</th></tr></thead><tbody>${D.cat.map((c,i)=>`<tr><th scope="row">${esc(c)}</th><td>${esc(lgNum(D.serie[0].v[i]))}</td></tr>`).join('')}</tbody></table>`;
 return `<table class="qt"><caption>${esc(tit)}${u}</caption><thead><tr><th scope="col"></th>${D.cat.map(c=>`<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${D.serie.map(s=>`<tr><th scope="row">${esc(s.n||'Valore')}</th>${s.v.map(v=>`<td>${esc(lgNum(v))}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
export const lgStimolo=g=>{
 const gr={...g.grafico,titolo:g.titolo||g.grafico.titolo};
 return (g.come==='tabella'?`<div class="qtw">${lgTabella(g)}</div>`:graficoSvg(gr,{tabella:lgTabella(g)}))+(g.fonte?`<p class="mut small">Fonte: ${esc(g.fonte)}</p>`:'');
};
// Smonta il «se… allora»: la frase resta in vista, a destra le sue domande una dopo l'altra (nell'ordine dell'autore)
const FRASI=3; // frasi per partita
ENG.seallora={
 nome:'Smonta il «se… allora»',stimNome:'Frase',
 chiavi:(m,a)=>(a.frasi||[]).flatMap(f=>(f.domande||[]).map(q=>vfKey(m.id,a.id,f.id,q.tipo.replace('_','-')))),
 round(m,a){
  const K=(f,q)=>vfKey(m.id,a.id,f.id,q.tipo.replace('_','-')),avg=f=>{const D=f.domande||[];return D.length?D.reduce((s,q)=>s+P.mastery(K(f,q)),0)/D.length:0;};
  const F=shuffle(a.frasi||[]).sort((x,y)=>avg(x)-avg(y)).slice(0,FRASI);
  return F.flatMap((f,fi)=>(f.domande||[]).map((q,j,D)=>{const opts=shuffle(q.o.map((t,i)=>({id:'o'+i,t,ok:i===0})));
   return {stim:f.id,stimTit:'Frase '+(fi+1),stimHtml:`<p class="stt">Frase ${fi+1}</p><blockquote class="sabq">${esc(f.f)}</blockquote>`,
    kick:`Domanda ${j+1} di ${D.length} su questa frase`,prompt:q.d||SA_TIPI[q.tipo],d:'',opts,giusta:'o0',x:q.x,schema:f.schema||'',key:K(f,q),
    rif:q.rif||null,stato:q.stato||'da verificare',rispTxt:q.o[0]};}));
 }
};
// Calcolo a mente: niente stimolo; i modelli più deboli più spesso; ogni domanda calcolata al momento (js/calcolo.js)
ENG.calcolo={
 nome:'Calcolo a mente',stimNome:'',
 chiavi:(m,a)=>(a.modelli||[]).map(k=>vfKey(m.id,a.id,'c',k.replace(/_/g,'-'))),
 round(m,a){
  const K=k=>vfKey(m.id,a.id,'c',k.replace(/_/g,'-')),N=a.domande||10,liv=a.livello||1,modo=a.modo||'esatto';
  const ord=shuffle(a.modelli||[]).sort((x,y)=>P.mastery(K(x))-P.mastery(K(y))),seq=[];
  while(seq.length<N&&ord.length)for(const k of ord){if(seq.length<N)seq.push(k);}
  return seq.map(k=>{const q=caDomanda(k,liv,modo);if(!q)return null;
   return {stim:k,stimTit:CA_MOD[k].n,stimHtml:'',kick:(modo==='stima'?'Stima · ':'')+CA_MOD[k].n,prompt:q.d,d:'',opts:q.opts,giusta:q.giusta,x:q.x,key:K(k),
    rif:(a.rif&&a.rif[k])||null,stato:null,rispTxt:q.opts.find(o=>o.ok).t};}).filter(Boolean);
 }
};
// Metti in fila: indizi a sinistra (sopra sul telefono), la fila a destra; si sposta trascinando, con ↑ ↓ o toccando un elemento e poi il
// suo posto; «Controlla» colora di verde i posti giusti e dà un secondo tentativo, poi la soluzione. Niente «Escludi» (non ci sono risposte da scartare)
const FILE=4; // esercizi per partita
ENG.ordina={
 nome:'Metti in fila',stimNome:'Gli indizi',
 chiavi:(m,a)=>(a.esercizi||[]).map(x=>vfKey(m.id,a.id,'o',x.id)),
 round(m,a){
  const K=x=>vfKey(m.id,a.id,'o',x.id);
  return shuffle(a.esercizi||[]).sort((x,y)=>P.mastery(K(x))-P.mastery(K(y))).slice(0,FILE).map((x,i)=>({tipo:'ordina',stim:x.id,stimTit:'Fila '+(i+1),
   stimHtml:`<p class="stt">Gli indizi</p><ul class="ordind">${x.indizi.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>${x.fonte?`<p class="small mut">Fonte: ${esc(x.fonte)}</p>`:''}`,
   kick:'Metti in fila',prompt:x.consegna,d:'',opts:[],el:x.elementi,ord:mescolaFila(x.elementi.length),estremi:x.estremi||['primo','ultimo'],tent:0,verdi:new Set(),sel:null,
   x:x.x||'',key:K(x),rif:x.rif||null,stato:x.stato||'da verificare',rispTxt:x.elementi.join(' · ')}));
 }
};
// Trova l'errore: i passaggi sono le risposte, numerati e nell'ordine dell'autore; si tocca il primo sbagliato. «Escludi» scarta i passaggi
// che si sono controllati e sono giusti. Dopo la risposta: perché, spiegazione e il passaggio scritto giusto
const ERRORI=5; // esercizi per partita
const erPerche=(q,id)=>{const k=+id.slice(1),g=+q.giusta.slice(1);
 return k<g?`Il passaggio ${k} è giusto: l'errore viene dopo.`:k>g?`Il passaggio ${k} è sbagliato solo perché si porta dietro l'errore di un passaggio prima.`:'';};
ENG.errore={
 nome:"Trova l'errore",stimNome:'Il problema',
 chiavi:(m,a)=>(a.esercizi||[]).map(x=>vfKey(m.id,a.id,'e',x.id)),
 round(m,a){
  const K=x=>vfKey(m.id,a.id,'e',x.id);
  return shuffle(a.esercizi||[]).sort((x,y)=>P.mastery(K(x))-P.mastery(K(y))).slice(0,ERRORI).map((x,i)=>({tipo:'errore',num:true,stim:x.id,stimTit:x.titolo,
   stimHtml:x.testo?`<p class="stt">${esc(x.titolo)}</p><div class="stb">${paragrafi(x.testo)}</div>${x.fonte?`<p class="small mut">Fonte: ${esc(x.fonte)}</p>`:''}`:'',
   kick:`Esercizio ${i+1} · ${x.titolo}`,prompt:'Tocca il primo passaggio sbagliato.',d:'',opts:x.passaggi.map((t,k)=>({id:'p'+(k+1),t})),giusta:'p'+x.sbagliato,
   corretto:x.corretto,x:x.x,key:K(x),rif:x.rif||null,stato:x.stato||'da verificare',rispTxt:`il passaggio ${x.sbagliato}`,sbTxt:x.passaggi[x.sbagliato-1]}));
 }
};
ENG.leggigrafico={
 nome:'Leggi il grafico',stimNome:'Grafico',
 chiavi:(m,a)=>(a.grafici||[]).flatMap(g=>lgVoci(g).map(v=>vfKey(m.id,a.id,g.id,v.id))),
 // i grafici più deboli prima; per grafico fino a 4 domande (un modello o una domanda scritta ciascuna), le più deboli prima
 round(m,a){
  const K=(g,v)=>vfKey(m.id,a.id,g.id,v.id),avg=g=>{const V=lgVoci(g);return V.length?V.reduce((s,v)=>s+P.mastery(K(g,v)),0)/V.length:0;};
  const Gs=shuffle((a.grafici||[]).filter(g=>lgVoci(g).length)).sort((x,y)=>avg(x)-avg(y)).slice(0,GRAFICI);
  return Gs.flatMap((g,gi)=>{
   const V=shuffle(lgVoci(g)).sort((x,y)=>P.mastery(K(g,x))-P.mastery(K(g,y))).slice(0,PER_GRAFICO);
   const st=lgStimolo(g),tit=g.titolo||g.grafico.titolo||'Grafico '+(gi+1);
   const Q=V.map(v=>{
    let d,opts,x;
    if(v.mod){const q=lgDomanda(g.grafico,v.mod);if(!q)return null;d=q.d;opts=q.opts;x=q.x;}
    else{opts=shuffle(v.q.o.map((t,i)=>({id:'o'+i,t,ok:i===0})));d=v.q.d;x=v.q.x;}
    return {stim:g.id,stimTit:tit,stimHtml:st,prompt:d,d:'',opts,giusta:opts.find(o=>o.ok).id,x,key:K(g,v),
     rif:(v.q&&v.q.rif)||g.rif||null,stato:(v.q&&v.q.stato)||g.stato||'da verificare',rispTxt:opts.find(o=>o.ok).t};
   }).filter(Boolean);
   Q.forEach((q,j)=>{q.kick=`Domanda ${j+1} di ${Q.length} su questo grafico`;});
   return Q;
  });
 }
};
export const motoriGx=()=>Object.keys(ENG);

/* ---------- stato e avvio ---------- */
const mediaChiavi=K=>K.length?K.reduce((s,k)=>s+P.mastery(k),0)/K.length:0;
const recK=(m,a)=>m.id+'/'+a.id;
const luissStile=()=>{try{return P.ready()&&P.stileLuiss(P.corso());}catch(e){return false;}};
export function startGioco(m,a,{sat=null}={}){
 const E=ENG[a.motore];if(!E)return false;
 const R=E.round(m,a);if(!R.length)return false;
 app.GX={m,a,E,sat,screen:'intro',R,i:0,ok:0,n:0,xp0:S.xp,xpG:0,esc:false,excl:new Set(),tempo:null,ms:0,ris:[]};
 suCambio(()=>{if(app.GX&&app.tab==='play')render();});
 traccia({verbo:'iniziato',attivita:'gioco',oggetto:'pk:'+m.id+'/'+a.id,satellite:sat,contesto:{kind:'gioco',motore:a.motore,pacchetto:m.id}});
 render();return true;
}
export function chiudiGioco(){if(!app.GX)return;app.GX=null;suCambio(null);stimolo(null);}
const esci=()=>{const sat=app.GX?.sat;chiudiGioco();exitFn(sat);};

/* ---------- disegno ---------- */
const backTxt=G=>G.sat?'al satellite':'alla Palestra';
const headG=G=>`<div class="lh gxh"><button class="lback" data-gx="quit" aria-label="Indietro: torna ${backTxt(G)}" title="Torna ${backTxt(G)}"><span aria-hidden="true">‹</span> Indietro</button>
 <div class="gxt">${G.a.titolo!==G.E.nome?`<small>${esc(G.E.nome)}</small>`:'<small>Palestra</small>'}<b>${esc(G.a.titolo)}</b></div>${G.screen==='q'||G.screen==='fb'?`<span class="gxn" aria-label="${G.a.motore==='ordina'?'Fila':G.a.motore==='errore'?'Esercizio':'Domanda'} ${G.i+1} di ${G.R.length}">${G.i+1}/${G.R.length}</span>`:''}</div>`+
 (G.screen==='q'||G.screen==='fb'?`<div class="gxbar" aria-hidden="true"><i style="width:${Math.round(100*(G.i+(G.screen==='fb'?1:0))/G.R.length)}%"></i></div>`:'');
const foot=()=>luissStile()?`<p class="gxno mut small">${LUISS_NO}</p>`:'';
const vtag=q=>{if(q.stato===null)return '';const ok=pkVerificato({stato:q.stato});return `<div class="lfoot"><span class="vtag${ok?' ok':''}">${ok?'✔ Verificato':'da verificare'}</span></div>`;};

// stimolo della domanda; senza (Calcolo a mente) la scheda usa tutta la larghezza
const stimoloDi=(G,q)=>{if(q.stimHtml)return stimolo(q.stimHtml,G.E.stimNome);stimolo(null);document.body.classList.add('pg');return '';};
function render(){
 const G=app.GX;if(!G)return;
 const p=$('panel');
 if(G.screen==='intro')introScreen(G,p);
 else if(G.screen==='q')qScreen(G,p);
 else if(G.screen==='fb')fbScreen(G,p);
 else endScreen(G,p);
 const f=p.querySelector('#gxf');if(f)f.focus({preventScroll:true});
 if(G.screen!=='q'&&G.screen!=='fb'){p.scrollTop=0;G.vis=null;return;}
 // telefono: lo stimolo sta sopra la domanda; se è lo stesso di prima si va subito alla domanda (o all'esito), senza rileggere il brano
 const q=G.R[G.i],k=q.stim+'|'+G.i+'|'+G.screen;
 if(p.querySelector('.stim')&&G.vis&&G.vis.split('|')[0]===q.stim&&G.vis!==k)(G.screen==='fb'?f:p.querySelector('.gxq'))?.scrollIntoView({block:'start'});
 else if(!G.vis||G.vis.split('|')[0]!==q.stim)p.scrollTop=0;
 G.vis=k;
}
function introScreen(G,p){
 stimolo(null);document.body.classList.add('pg');
 const K=G.E.chiavi(G.m,G.a),avg=mediaChiavi(K),cron=avg>=2,rec=(S.giochi||{})[recK(G.m,G.a)];
 p.innerHTML=headG(G)+`<div class="card gxintro"><h2 id="gxf" tabindex="-1">${esc(G.a.icona||'🎮')} ${esc(G.a.titolo)}</h2>
  ${G.a.descrizione?`<p>${esc(G.a.descrizione)}</p>`:''}
  ${G.a.motore==='ordina'?`<p class="mut">${G.R.length} file da ordinare, con due tentativi ciascuna. Facoltativo: dà XP per ogni fila giusta e fa salire la padronanza; non serve per accendere i satelliti.</p>`:
  `<p class="mut">${G.R.length} ${G.a.motore==='errore'?'esercizi: in ognuno tocca il primo passaggio sbagliato':'domande'}. Facoltativo: dà XP per ogni risposta giusta e fa salire la padronanza; non serve per accendere i satelliti.</p>
  <p class="mut small">Con <b>✂️ Escludi</b> puoi scartare ${G.a.motore==='errore'?'i passaggi che hai controllato e sono giusti':'le risposte che di sicuro non sono giuste'}, prima di scegliere.</p>`}
  <button class="btn wide" data-gx="go">Inizia</button>
  ${cron?`<button class="btn alt wide" data-gx="go" data-t="1">⏱ Prova a tempo</button><p class="mut small">Il tempo non si vede mentre giochi: lo trovi alla fine${rec?`, con il tuo record (${secTxt(rec.best)} a domanda)`:''}. Non dà XP e non va in classifica.</p>`:''}
 </div>`+foot();
}
function optsHtml(G,q){
 return q.opts.map((o,i)=>{const ex=G.excl.has(o.id);
  return `<button class="opt gxo${ex?' escl':''}" data-gx="o" data-id="${esc(o.id)}"${G.esc?` aria-pressed="${ex}"`:ex?' aria-disabled="true"':''}><span class="ol" aria-hidden="true">${q.num?i+1:LET[i]}</span>${q.num?`<span class="sr">Passaggio ${i+1}: </span>`:''} ${esc(o.t)}${ex?'<span class="sr"> (esclusa)</span>':''}</button>`;}).join('');
}
function qScreen(G,p){
 const q=G.R[G.i];if(!q.t0)q.t0=Date.now();
 if(q.tipo==='ordina'){ordScreen(G,p,q);return;}
 const st=stimoloDi(G,q);
 p.innerHTML=headG(G)+st+`<div class="q qz gxq"><small>${q.kick}</small><p class="gxp" id="gxf" tabindex="-1">${esc(q.prompt)}</p>${q.d?`<blockquote class="gxd">${esc(q.d)}</blockquote>`:''}</div>
  <div class="gxescw"><button class="gxesc" data-gx="esc" aria-pressed="${G.esc}">✂️ Escludi</button><span class="mut small" id="gxesct">${q.num?(G.esc?'Tocca i passaggi giusti da scartare, poi spegni «Escludi» e rispondi.':'Scarta i passaggi che hai controllato e sono giusti.'):(G.esc?'Tocca le risposte da scartare, poi spegni «Escludi» e rispondi.':'Scarta le risposte che di sicuro non sono giuste.')}</span></div>
  <div class="gxopts${G.esc?' escon':''}" role="group" aria-label="${q.num?'Passaggi':'Risposte'}">${optsHtml(G,q)}</div><p class="sr" aria-live="polite" id="gxlive"></p>`+foot();
}
function fbScreen(G,p){
 const q=G.R[G.i],ok=q.ok,last=G.i===G.R.length-1,pk=q.opts.find(o=>o.id===q.picked);
 if(q.tipo==='ordina'){ordFb(G,p,q,last);return;}
 const st=stimoloDi(G,q);
 p.innerHTML=headG(G)+st+`<div class="h fbh ${ok?'okh':'koh'}" id="gxf" tabindex="-1">${ok?'✅ Esatto!':'❌ Non è giusto'}</div>
  <div class="q qz gxq"><small>${q.kick}</small>${q.d?`<blockquote class="gxd">${esc(q.d)}</blockquote>`:q.tipo==='errore'?'':`<p class="gxp">${esc(q.prompt)}</p>`}
  ${q.tipo==='errore'?erFb(q,ok,pk):`<p>La risposta è <b>${esc(q.rispTxt)}</b>${ok?'':`, non «${esc(pk?.t||'')}»`}.</p>`}${!ok&&pk?.perche?`<p class="gxperche"><b>Perché no:</b> ${esc(pk.perche)}</p>`:''}${q.x?`<p class="gxx">${esc(q.x)}</p>`:''}${q.schema?`<p class="gxschema"><b>Lo schema:</b> ${esc(q.schema)}</p>`:''}</div>
  <button class="btn wide" data-gx="next">${last?'Vedi il risultato':'Avanti'}</button>`+vtag(q)+foot();
}
function erFb(q,ok,pk){
 const g=+q.giusta.slice(1),mia=pk?+pk.id.slice(1):0;
 const li=q.opts.map((o,k)=>{const n=k+1,s=n===g?' class="erx"':n===mia?' class="ermia"':'';
  return `<li${s}><span>${esc(o.t)}</span>${n===g?`<span class="sr"> (il primo sbagliato)</span><div class="ercorr">✔ ${esc(q.corretto)}<span class="sr"> (scritto giusto)</span></div>`:''}${n===mia&&n!==g?'<span class="sr"> (la tua scelta)</span>':''}</li>`;}).join('');
 return `<p>${ok?'Proprio così: il primo passaggio sbagliato è il':'Il primo passaggio sbagliato è il'} <b>${g}</b>${ok?'':`, non il ${mia}`}.</p>
  <ol class="erl">${li}</ol>
  ${!ok&&pk?`<p class="gxperche">${esc(erPerche(q,pk.id))}</p>`:''}`;
}
const secTxt=ms=>{if(ms<9950)return (Math.round(ms/100)/10).toLocaleString('it-IT')+' s';const s=Math.round(ms/1000);return s<60?s+' s':Math.floor(s/60)+' min '+String(s%60).padStart(2,'0')+' s';};
function endScreen(G,p){
 stimolo(null);document.body.classList.add('pg');
 const gain=G.xpG; // solo gli XP delle risposte giuste (l'obiettivo del giorno raggiunto dà i suoi a parte)
 let tempo='';
 if(G.tempo){const per=G.ms/Math.max(1,G.n),r=G.rec;
  const L=P.R().luiss?.simulazione,vero=luissStile()&&L?Math.round(L.minuti*60/L.domande):0;
  tempo=`<div class="card gxtempo"><span class="kick">⏱ Il tuo tempo</span><p><b>${secTxt(G.ms)}</b> in tutto, <b>${secTxt(per)}</b> a domanda.</p>
   <p>${r.nuovo?'🏅 <b>Nuovo record!</b>'+(r.prima?` Prima era ${secTxt(r.prima)} a domanda.`:''):`Il tuo record è ${secTxt(r.best)} a domanda.`}</p>
   ${vero?`<p class="mut small">Per informazione: nel test vero hai circa ${vero} secondi per domanda.</p>`:''}
   <p class="mut small">Il tempo non dà XP e non va in classifica: serve solo a te.</p></div>`;}
 const sb=G.R.reduce((o,q)=>{(o[q.stim]||(o[q.stim]={k:q.stimTit,ok:0,n:0}));o[q.stim].n++;if(q.ok)o[q.stim].ok++;return o;},{});
 p.innerHTML=`<div class="res"><div class="kick">Risultato</div><div class="h" id="gxf" tabindex="-1">${esc(G.a.titolo)}</div>
  <div class="rtiles"><div><b>${G.ok}/${G.n}</b><small>giuste</small></div><div><b>+${gain}</b><small>XP</small></div></div>
  ${Object.keys(sb).length>1?`<ul class="gxsb">${Object.values(sb).map(s=>`<li>${esc(s.k)}: <b>${s.ok}/${s.n}</b></li>`).join('')}</ul>`:''}
  ${tempo}
  <button class="btn wide" data-gx="again">Ancora</button><button class="btn alt wide" data-gx="quit">Torna ${backTxt(G)}</button></div>`+foot();
}

/* ---------- Metti in fila ---------- */
const ordNome=(q,k)=>q.el[q.ord[k]];
const ordVerde=(q,k)=>q.tent>0&&q.ord[k]===k&&q.verdi.has(k);
function ordLi(q,k){
 const n=q.el.length,nm=esc(ordNome(q,k)),sel=q.sel===k,v=ordVerde(q,k);
 return `<li class="ordi${sel?' sel':''}${v?' ok':''}" data-p="${k}">
  <button class="ordh" data-gx="osel" data-p="${k}" aria-pressed="${sel}" aria-label="${nm}, posto ${k+1} di ${n}${v?', al posto giusto':''}. ${q.sel!=null&&!sel?'Tocca per metterci '+esc(ordNome(q,q.sel)):sel?'Scelto: ora tocca il posto':'Tocca per spostarlo'}"><span class="ordn" aria-hidden="true">${k+1}</span><span class="ordt">${nm}</span>${v?'<span class="ordok" aria-hidden="true">✔</span>':''}<span class="ordg" aria-hidden="true">⠿</span></button>
  <button class="ordm" data-gx="osu" data-p="${k}" aria-label="Sposta ${nm} su"${k===0?' disabled':''}>↑</button><button class="ordm" data-gx="ogiu" data-p="${k}" aria-label="Sposta ${nm} giù"${k===n-1?' disabled':''}>↓</button></li>`;
}
function ordScreen(G,p,q){
 const st=stimoloDi(G,q),n=q.el.length,ok=q.tent>0?[...Array(n).keys()].filter(k=>ordVerde(q,k)).length:0;
 p.innerHTML=headG(G)+st+`<div class="q qz gxq"><small>${q.kick}</small><p class="gxp" id="gxf" tabindex="-1">${esc(q.prompt)}</p>
  <p class="mut small">Trascina, usa ↑ ↓, oppure tocca un elemento e poi il posto dove va.</p></div>
  ${q.tent>0?`<p class="ordmsg" role="status">${ok} su ${n} al posto giusto (in verde). Sposta gli altri e controlla di nuovo: è l'ultimo tentativo.</p>`:''}
  <p class="ordcapo mut small">↑ ${esc(q.estremi[0])}</p>
  <ol class="ordl" aria-label="La fila, da «${esc(q.estremi[0])}» a «${esc(q.estremi[1])}»">${q.ord.map((_,k)=>ordLi(q,k)).join('')}</ol>
  <p class="ordcapo mut small">↓ ${esc(q.estremi[1])}</p>
  <button class="btn wide" data-gx="octl">Controlla</button><p class="sr" aria-live="assertive" id="gxlive"></p>`+foot();
 ordDrag(G,p,q);
}
function ordFb(G,p,q,last){
 const st=stimoloDi(G,q),mia=q.ord.slice();
 p.innerHTML=headG(G)+st+`<div class="h fbh ${q.ok?'okh':'koh'}" id="gxf" tabindex="-1">${q.ok?(q.tent?'✅ Esatto, al secondo tentativo!':'✅ Esatto!'):'❌ Non è la fila giusta'}</div>
  <div class="q qz gxq"><small>${q.kick}</small><p class="gxp">${esc(q.prompt)}</p>
  <p><b>La fila giusta</b> (da «${esc(q.estremi[0])}» a «${esc(q.estremi[1])}»):</p><ol class="ordsol">${q.el.map(t=>`<li>${esc(t)}</li>`).join('')}</ol>
  ${q.ok?'':`<p><b>La tua fila:</b></p><ol class="ordsol mia">${mia.map((e,k)=>`<li class="${e===k?'ok':'ko'}">${esc(q.el[e])} <span aria-hidden="true">${e===k?'✔':'✘'}</span><span class="sr">${e===k?' (giusto)':' (posto sbagliato)'}</span></li>`).join('')}</ol>`}
  ${q.x?`<p class="gxx">${esc(q.x)}</p>`:''}</div>
  <button class="btn wide" data-gx="next">${last?'Vedi il risultato':'Avanti'}</button>`+vtag(q)+foot();
}
// sposta l'elemento dal posto «da» al posto «a» e ridisegna, con il fuoco sul pulsante giusto e l'annuncio
function ordSposta(G,q,da,a,foc){
 const n=q.el.length;if(a<0||a>=n||da===a){q.sel=null;return ordRidisegna(G,q,foc,a,null);}
 const [e]=q.ord.splice(da,1);q.ord.splice(a,0,e);q.sel=null;
 ordRidisegna(G,q,foc,a,`${q.el[e]} ora è al posto ${a+1} di ${n}.`);
}
function ordRidisegna(G,q,foc,k,msg){
 const p=$('panel'),pos=p.scrollTop;ordScreen(G,p,q);p.scrollTop=pos;
 if(foc&&k!=null){const b=p.querySelector(`[data-gx="${foc}"][data-p="${k}"]`);(b&&!b.disabled?b:p.querySelector(`[data-gx="osel"][data-p="${k}"]`))?.focus({preventScroll:true});}
 const l=$('gxlive');if(l&&msg)l.textContent=msg;
}
function ordControlla(G,q){
 const n=q.el.length,giusti=[...Array(n).keys()].filter(k=>q.ord[k]===k);
 if(giusti.length===n){esito(G,q,true,ordRis(q));return;}
 if(q.tent>=1){esito(G,q,false,ordRis(q));return;}
 q.tent=1;q.verdi=new Set(giusti);q.sel=null;
 ordRidisegna(G,q,null,null,null); // il riquadro .ordmsg (role=status) lo legge il lettore di schermo
 $('panel').querySelector('[data-gx="osel"]')?.focus({preventScroll:true});
}
const ordRis=q=>({tipo:'ordina',ordine:q.ord.map(e=>q.el[e]),tentativi:q.tent+1});
// trascinamento con il puntatore (dito o mouse) sulla riga; il tocco senza movimento resta un clic («tocca per scegliere»)
function ordDrag(G,p,q){
 const L=p.querySelector('.ordl');if(!L)return;
 L.addEventListener('pointerdown',e=>{
  const h=e.target.closest('.ordh');if(!h||e.button>0)return;
  const li=h.closest('.ordi'),da=+li.dataset.p,y0=e.clientY,R=[...L.children].map(x=>x.getBoundingClientRect());
  let su=false,a=da;
  const mv=ev=>{const dy=ev.clientY-y0;if(!su&&Math.abs(dy)<8)return;
   if(ev.pointerId!==e.pointerId)return;
   if(!su){su=true;li.classList.add('drag');}
   ev.preventDefault();li.style.transform=`translateY(${dy}px)`;
   const c=R[da].top+R[da].height/2+dy;a=R.findIndex(r=>c<r.bottom);if(a<0)a=R.length-1;
   [...L.children].forEach((x,k)=>{x.classList.toggle('dove',su&&k===a&&k!==da);});};
  const up=ev=>{if(ev.pointerId!==e.pointerId)return;removeEventListener('pointermove',mv);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);
   if(!su)return;G.noClick=Date.now();li.style.transform='';ordSposta(G,q,da,a,'osel');};
  addEventListener('pointermove',mv,{passive:false});addEventListener('pointerup',up);addEventListener('pointercancel',up); // sulla finestra: il puntatore lascia subito la riga
 });
}

/* ---------- risposte ---------- */
function rispondi(G,id){
 const q=G.R[G.i],ok=id===q.giusta;q.picked=id;
 esito(G,q,ok,{tipo:'scelta',risposta:id,testo:q.opts.find(o=>o.id===id)?.t||null,opzioni:q.opts.map(o=>o.id),escluse:[...G.excl]});
}
function esito(G,q,ok,ris){
 const ms=Date.now()-(q.t0||Date.now());
 q.ok=ok;G.n++;G.ms+=ms;
 const M=P.R().maestria,X=P.R().xp,m=P.mastery(q.key);
 const nm=ok?Math.min(M.max,m+1):Math.max(0,m+M.errore);
 S.mastery[q.key]=nm;(S.seen||(S.seen={}))[q.key]=Date.now();
 let rif=null;
 if(ok&&q.rif){const r=P.mastery(q.rif);if(r<RIF_MAX){S.mastery[q.rif]=r+1;rif={k:q.rif,da:r,a:r+1};}}
 ding(ok);
 if(ok){const x=m>=M.max?X.giusta_gia_3:X.giusta;S.ok++;G.ok++;G.xpG+=x;P.gain(x,false);}else S.ko++;
 try{traccia({verbo:'risposto',attivita:'gioco',oggetto:q.key,satellite:G.sat,
  risultato:{...ris,giusta:ok,ms,maestria_prima:m,maestria_dopo:nm,rif:rif?rif.k:null},contesto:{kind:'gioco',motore:G.a.motore,pacchetto:G.m.id,a_tempo:!!G.tempo,n:G.n}});}catch(e){}
 save();head();
 G.screen='fb';render();
}
function fine(G){
 if(G.tempo){const k=recK(G.m,G.a),A=S.giochi||(S.giochi={}),old=A[k],per=Math.round(G.ms/Math.max(1,G.n));
  const nuovo=!old||per<old.best;A[k]={best:nuovo?per:old.best,n:(old?.n||0)+1,t:new Date().toISOString()};G.rec={nuovo,prima:old?.best||0,best:A[k].best};}
 queue.add({module:'pacchetto',mode:String(G.m.id).slice(0,30),score:G.ok,total:G.n,xp:Math.max(0,S.xp-G.xp0)});
 try{traccia({verbo:'finito',attivita:'gioco',oggetto:'pk:'+G.m.id+'/'+G.a.id,satellite:G.sat,risultato:{giuste:G.ok,totale:G.n,ms:G.tempo?G.ms:null},contesto:{kind:'gioco',motore:G.a.motore,pacchetto:G.m.id,a_tempo:!!G.tempo}});}catch(e){}
 save();head();G.screen='fine';render();
}

/* ---------- tocchi ---------- */
export function gxClick(e){
 const G=app.GX;if(!G)return;
 const b=e.target.closest('[data-gx]');if(!b)return;
 const a=b.dataset.gx;
 if(a==='quit'){esci();return;}
 if(a==='go'){G.tempo=b.dataset.t?{on:1}:null;G.screen='q';render();return;}
 if(a==='esc'){G.esc=!G.esc;const pos=$('panel').scrollTop;qScreen(G,$('panel'));$('panel').scrollTop=pos;$('panel').querySelector('[data-gx="esc"]')?.focus();
  const l=$('gxlive');if(l)l.textContent=G.esc?'Escludi acceso: tocca le risposte da scartare.':'Escludi spento: tocca una risposta per rispondere.';return;}
 if(a==='o'){const id=b.dataset.id,q=G.R[G.i];if(G.screen!=='q'||q.picked)return;
  if(G.esc){if(G.excl.has(id))G.excl.delete(id);else{if(G.excl.size>=q.opts.length-1){const l=$('gxlive');if(l)l.textContent='Deve restare almeno una risposta.';return;}G.excl.add(id);}
   const pos=$('panel').scrollTop;qScreen(G,$('panel'));$('panel').scrollTop=pos;
   const nb=$('panel').querySelector(`[data-gx="o"][data-id="${CSS.escape(id)}"]`);nb?.focus();
   const l=$('gxlive');if(l)l.textContent=`${q.opts.find(o=>o.id===id)?.t}: ${G.excl.has(id)?'esclusa':'di nuovo possibile'}.`;return;}
  if(G.excl.has(id)){const l=$('gxlive');if(l)l.textContent='Questa risposta è esclusa: accendi «Escludi» per riattivarla.';return;}
  rispondi(G,id);return;}
 if(a==='osel'||a==='osu'||a==='ogiu'||a==='octl'){const q=G.R[G.i];if(G.screen!=='q'||q.tipo!=='ordina')return;
  if(a==='octl'){ordControlla(G,q);return;}
  if(G.noClick&&Date.now()-G.noClick<400)return; // clic che chiude un trascinamento
  const k=+b.dataset.p;
  if(a==='osu'){ordSposta(G,q,k,k-1,'osu');return;}
  if(a==='ogiu'){ordSposta(G,q,k,k+1,'ogiu');return;}
  if(q.sel==null){q.sel=k;ordRidisegna(G,q,'osel',k,`${ordNome(q,k)} scelto: ora tocca il posto dove va.`);return;}
  if(q.sel===k){q.sel=null;ordRidisegna(G,q,'osel',k,'Scelta annullata.');return;}
  ordSposta(G,q,q.sel,k,'osel');return;}
 if(a==='next'){G.excl=new Set();G.esc=false;if(G.i>=G.R.length-1){fine(G);return;}G.i++;G.screen='q';render();return;}
 if(a==='again'){const {m,a:act,sat}=G;chiudiGioco();startGioco(m,act,{sat});}
}
