/* Prove intere della galassia «Test di ammissione LUISS» (9/12/2026): il Test di partenza e, quando l'autore le manderà, le simulazioni
   complete «stile LUISS». Le prove stanno in content/luiss.json → prove ({nome, ids}, ordine fisso), i quesiti in app.UCBM.
   Regole in regole.json → luiss.simulazione: minuti per 50 quesiti (in proporzione se la prova ne ha meno), +1 / 0 / −0,25 (da verificare
   sul bando: è un parametro), solo_avanti (niente ritorno ai quesiti passati, riepilogo prima di «Invia tutto e termina», invio automatico
   a tempo scaduto; con false si può tornare indietro come nella simulazione UCBM), extra (tempo aggiuntivo in percentuale, scelto prima di
   iniziare senza chiedere il motivo), ritmo (secondi per quesito dell'indicatore). Le opzioni restano nell'ordine della prova (f).
   Resoconto: punteggio grezzo (la conversione in centesimi non è pubblicata e non si inventa), per area e per tipo, tempo per quesito,
   quesiti omessi, i due tipi più deboli, i satelliti da studiare. Effetti: niente maestria e niente ripasso (è una misura); XP per ogni
   giusta. Storico sul telefono in S.luiss {prove: {<id>: [{d, pt, n, ok, ko, bl, sec, extra}]}}. */
import {traccia} from './eventi.js';
import {$,shuffle} from './util.js';
import {app,S,save,head,queue} from './state.js';
import * as P from './percorso.js';
import {daTabella,graficoSvg} from './grafici.js';
import {stimolo,suCambio} from './stimolo.js';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paras=t=>String(t||'').split(/\n+/).filter(Boolean).map(x=>`<p>${esc(x)}</p>`).join('');
const live=t=>{const l=$('live');if(l){l.textContent='';setTimeout(()=>{l.textContent=t;},50);}};
export const LINK_UFFICIALE='https://www.luiss.it/it/orientamento-e-ammissioni/orientamento/orientamento-studenti-scuole-superiori/preparazione-al-test-di-ammissione';
const R=()=>({domande:50,minuti:75,giusta:1,sbagliata:-.25,vuota:0,solo_avanti:true,extra:[30,50],xp_giusta:3,ritmo:90,...(P.R().luiss?.simulazione||{})});
const num=(x,d=2)=>(Math.round(x*10**d)/10**d).toLocaleString('it-IT',{maximumFractionDigits:d});
const mmss=ms=>{const s=Math.max(0,Math.ceil(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return (h?h+':'+String(m).padStart(2,'0'):m)+':'+String(x).padStart(2,'0');};
const LET='ABCD';
let exitTo=()=>{};export const setAmmExit=f=>{exitTo=f;};
const U=()=>S.luiss||(S.luiss={prove:{}});
const galNome=()=>(P.percorsiCat().find(x=>x.id===P.percorsoId())||{}).nome||'Test di ammissione LUISS';
const opzTxt=p=>{const [a,b]=p.opz||[3,4];return a===b?`${a} opzioni`:b-a===1?`${a} o ${b} opzioni`:`da ${a} a ${b} opzioni`;};
export {opzTxt};
// corso delle prove: quello aperto se è della LUISS o del Corso Standard ABA (Test di partenza comune), altrimenti il corso LUISS
const corsoL=()=>{const c=P.ready()&&P.corso();return c&&P.stileLuiss(c)&&c.prove?c:app.MAPPA?.corsi.find(P.isLuiss)||null;};

// tabella o grafico di un quesito (tb {titolo, colonne, righe}): tabella vera, leggibile con il lettore di schermo
// se il quesito parla di un grafico (titolo «grafico a torta: …», «istogramma …», «grafico lineare: …») si disegna il grafico vero, con la
// tabella sotto, chiusa (graficoSvg in grafici.js); le tabelle vere restano tabelle
export function tabHtml(tb){
 if(!tb||!Array.isArray(tb.colonne))return '';
 const g=daTabella(tb);
 if(g)return graficoSvg(g,{tabella:tabVera({...tb,titolo:''})});
 return tabVera(tb);
}
function tabVera(tb){
 return `<div class="qtw"><table class="qt">${tb.titolo?`<caption>${esc(tb.titolo)}</caption>`:''}<thead><tr>${tb.colonne.map(c=>`<th scope="col">${esc(c)}</th>`).join('')}</tr></thead>
  <tbody>${(tb.righe||[]).map(r=>`<tr>${r.map((v,i)=>i===0?`<th scope="row">${esc(v)}</th>`:`<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
// testo del quesito con la tabella dopo il primo paragrafo (dove la domanda dice «si consideri la tabella che segue»)
export function qBody(Q){
 const ps=String(Q.d||'').split(/\n+/).filter(Boolean);
 if(Q.gr)return paras(Q.d)+graficoSvg(Q.gr); // domanda di un pacchetto con un grafico (funzioni, barre, linee, torta)
 if(!Q.tb)return paras(Q.d);
 return paras(ps[0]||'')+tabHtml(Q.tb)+paras(ps.slice(1).join('\n'));
}

/* ---------- prove disponibili ---------- */
// prove del corso LUISS con i quesiti presenti sul telefono: [{id, nome, n, sec}]
// v0.236.0 (fase 11, Corso Standard ABA): una prova può avere lezione (si apre alla fine di quella lezione dal vivo, P.provaCal), sat e ar
// (satellite e area di ogni quesito, in parallelo con ids: i quesiti LUISS riusati hanno il satellite della galassia, non quello della LUISS)
export function prove(){
 const c=corsoL();if(!c||!c.prove)return [];
 const Rs=R();
 return Object.entries(c.prove).map(([id,p])=>{const j=(p.ids||[]).map((k,i)=>i).filter(i=>P.qz(p.ids[i])),ids=j.map(i=>p.ids[i]);
  const on=ids.map(k=>(P.qz(k).o||[]).length);
  return {id,nome:p.nome||id,ids,sat:j.map(i=>p.sat?.[i]||null),ar:j.map(i=>p.ar?.[i]||null),lezione:+p.lezione||0,apre:P.provaCal(p),
   opz:[Math.min(...on),Math.max(...on)],n:ids.length,sec:ids.length*Rs.minuti*60/Rs.domande};}).filter(p=>p.n>0);
}
export const ultima=id=>(U().prove?.[id]||[]).at(-1)||null;
/* v0.280.0 (chiesta dall'autore il 22/12/2026): simulazione parziale di un sistema, 20 quesiti (regole.json → luiss.simulazione.parziale)
   presi dai passi dei suoi satelliti, a turno tra gli argomenti, senza ripetere quelli dell'ultima volta se ce ne sono abbastanza; tempo per
   quesito e punteggio come le prove intere. Compare solo dentro il sistema (path.js) e nella Palestra del sistema aperto (ambiti.js).
   id della prova: 'sys:<id del sistema>'. */
export const PARZ='sys:';
function poolSistema(c){
 const out=[],seen=new Set();
 for(const sat of P.satelliti(null,c))for(const ps of sat.passi||[])for(const sid of P.usable(ps))
  if(P.isQ(sid)&&!seen.has(sid)&&(P.qz(sid).o||[]).length>=3){seen.add(sid);out.push({sid,sat});}
 return out;
}
/** @param {Object} c sistema. @returns {{id,nome,n,sec,parziale:true,corso:Object}|null} la simulazione parziale del sistema (null se non ha quesiti) */
export function provaSistema(c){
 if(!c||!P.stileLuiss(c))return null;
 const Rs=R(),n=Math.min(Rs.parziale||20,poolSistema(c).length);if(n<5)return null;
 return {id:PARZ+c.id,nome:`Simulazione parziale · ${c.nome}`,n,sec:n*Rs.minuti*60/Rs.domande,parziale:true,corso:c,ids:[],sat:[],ar:[],opz:[3,5]};
}
function startParz(id){
 const c=P.corsi().find(x=>PARZ+x.id===id),p=provaSistema(c);if(!p)return null;
 const last=new Set(U().last?.[id]||[]),by=new Map();
 for(const x of shuffle(poolSistema(c))){(by.get(x.sat)||by.set(x.sat,[]).get(x.sat)).push({...x,r:last.has(x.sid)?1:0});}
 const groups=shuffle([...by.values()].map(g=>g.sort((a,b)=>a.r-b.r))),pick=[];
 while(pick.length<p.n&&groups.some(g=>g.length))for(const g of groups){if(pick.length>=p.n)break;if(g.length)pick.push(g.shift());}
 const on=pick.map(x=>(P.qz(x.sid).o||[]).length);
 return {...p,ids:pick.map(x=>x.sid),sat:pick.map(x=>x.sat.id),ar:pick.map(()=>null),opz:[Math.min(...on),Math.max(...on)]};
}
export function startAmm(id){
 const p=String(id).startsWith(PARZ)?startParz(id):prove().find(x=>x.id===id);if(!p||p.apre)return false;
 const slots=p.ids.map((sid,j)=>{const Q=P.qz(sid),si=p.sat[j]||Q.sat;return {sid,ps:{tipo:'test',id:'prova.'+id},sat:P.satById(si)||null,satId:si,ar:p.ar[j]||null};});
 // ordine delle opzioni: quello della prova (f); i quesiti dei satelliti senza f si mescolano (la giusta è sempre la prima nei dati)
 const opts=slots.map(x=>{const Q=P.qz(x.sid),o=Q.o||[],hasF=Array.isArray(Q.f)&&Q.f.length===o.length,f=hasF?Q.f:p.parziale?shuffle(o.map((_,i)=>i)):o.map((_,i)=>i);return f.map(i=>({id:String(i),label:o[i]}));});
 app.L={kind:'amm',screen:'intro',prova:p,slots,opts,ans:slots.map(()=>null),t:slots.map(()=>0),i:0,at:0,end:0,extra:0,xp0:S.xp,cur:null,tab:'path',
  si:0,pres:new Set(),presAt:{},wrong:[],up:[]};
 return true;
}

/* ---------- cronometro unico ---------- */
let TK=null;
const stopT=()=>{if(TK){clearInterval(TK);TK=null;}};
function tick(){
 const L=app.L;if(!L||L.kind!=='amm'||L.screen==='end'||L.screen==='intro'){stopT();return;}
 const left=L.end-Date.now(),el=$('atim');
 if(left<=0){stopT();live('Tempo scaduto: la prova è inviata.');return finish(L,true);}
 if(el){el.querySelector('b').textContent=mmss(left);el.classList.toggle('warn',left<=5*60e3);}
 const pe=$('apace');if(pe&&L.screen==='q')pe.textContent=paceTxt(L);
 if(left<=5*60e3&&!L.warned){L.warned=1;live('Restano 5 minuti.');}
}
const startT=()=>{if(!TK)TK=setInterval(tick,1000);tick();};
// tempo sul quesito aperto: si conta mentre è a schermo (L.at = quando è comparso)
const leaveQ=L=>{if(L.at){L.t[L.i]+=Date.now()-L.at;L.at=0;}};
const enterQ=L=>{L.at=Date.now();};
// indicatore di ritmo discreto: quesiti fatti rispetto al tempo passato (ritmo × tempo aggiuntivo)
function paceTxt(L){
 const per=R().ritmo*(1+L.extra/100)*1000,used=L.dur-(L.end-Date.now()),exp=L.i*per,d=Math.round((used-exp)/60000);
 return d>=2?`Ritmo: indietro di circa ${d} minuti`:d<=-2?`Ritmo: avanti di circa ${-d} minuti`:'Ritmo: in linea';
}

/* ---------- disegno ---------- */
const timer=L=>{const left=L.end-Date.now();return `<div class="ltim stim${left<=5*60e3?' warn':''}" id="atim" role="timer" aria-label="Tempo rimasto per tutta la prova"><span aria-hidden="true">⏱</span> <b>${mmss(left)}</b></div>`;};
const headH=L=>{const tot=L.slots.length,done=L.screen==='check'?tot:L.i;
 return `<div class="lh"><button class="lback" data-l="quit" aria-label="Indietro: esci dalla prova (le risposte date si perdono)" title="Esci dalla prova"><span aria-hidden="true">‹</span> Esci</button>
  <div class="lbar" role="progressbar" aria-label="Quesiti passati" aria-valuemin="0" aria-valuemax="${tot}" aria-valuenow="${done}"><i style="width:${done/tot*100}%"></i></div><span class="pn">${Math.min(L.i+1,tot)}/${tot}</span></div>`;};
const foot=L=>{const x=L.slots[L.i],v=P.voce(x.sid),vf=P.verifica(P.dataIds(x.sid,'test'));
 return `<div class="lfoot"><span class="vtag${vf.ok?' ok':''}">${vf.ok?'✔ ':''}${esc(vf.txt)}</span>${v?'<button class="lnk" data-l="report">⚑ Segnala un errore</button>':''}</div>`;};
const disclaimer=()=>`<p class="mut"><small>Prova di allenamento di Dextera, non prodotta né approvata da LUISS. Formato dalle indicazioni pubbliche sul test; punteggio e navigazione da verificare sul bando dell'anno. Materiali ufficiali: <a href="${LINK_UFFICIALE}" target="_blank" rel="noopener">pagina di preparazione al test</a>.</small></p>`;
export function ammRender(L){
 if(L.screen==='intro')return intro(L);
 if(L.screen==='end')return results(L);
 if(L.screen==='check')return check(L);
 if(Date.now()>=L.end)return finish(L,true);
 const Rs=R(),x=L.slots[L.i],Q=P.qz(x.sid),a=L.ans[L.i],n=L.slots.length,last=L.i===n-1;
 L.cur={slot:x};if(!L.at)enterQ(L);
 const opts=L.opts[L.i].map((o,j)=>`<button class="opt${a===o.id?' sel':''}" data-l="aopt" data-id="${esc(o.id)}" aria-pressed="${a===o.id}"><span class="ol" aria-hidden="true">${LET[j]||''}</span>${esc(o.label)}</button>`).join('');
 const nextTxt=last?'Vai al riepilogo ›':a===null?'Lascia in bianco e vai avanti ›':'Avanti ›';
 const back=Rs.solo_avanti?'':`<button class="btn alt" data-l="aprev"${L.i?'':' disabled'}>‹ Precedente</button>`;
 /* v0.279.0 (chiesto dall'autore il 22/12/2026: domande, risposte e pulsanti sempre negli stessi punti, tutto lo spazio sul computer):
    il testo del quesito è lo stimolo dei giochi (stimolo.js): sul computer sulla lavagna a sinistra, a destra una colonna fissa con
    intestazione, risposte e pulsanti; sul telefono sopra le risposte. Il pulsante «Avanti» sta sempre in fondo alla colonna (.amq, flex)
    e sul telefono resta visibile mentre si scorre il brano (sticky). */
 const st=stimolo(`<p class="amk2">${esc(L.prova.nome)} · quesito ${L.i+1} di ${n}</p><div class="qq">${qBody(Q)}</div>`,`Quesito ${L.i+1} di ${n}`);
 suCambio(()=>{if(app.L===L&&L.screen==='q'&&app.tab==='path')ammRender(L);});
 $('panel').innerHTML=`<div class="amq${st?'':' amlav'}">`+headH(L)+timer(L)+`<p class="mut apace" id="apace" aria-live="off">${esc(paceTxt(L))}</p>
  <h2 class="amk" id="lq" tabindex="-1">Quesito ${L.i+1} <small>di ${n}</small><span class="mut">${Q.ty?esc(Q.ty):'&nbsp;'}</span></h2>
  ${st}<div class="sopts" role="group" aria-label="Risposte">${opts}</div>
  ${Rs.solo_avanti?`<p class="mut amh"><small>Solo in avanti: dopo «Avanti» non si torna a questo quesito.${a!==null?' Tocca di nuovo la risposta scelta per toglierla.':''}</small></p>`:''}
  <div class="snav amnav">${back}<button class="btn" data-l="anext">${nextTxt}</button></div>`+foot(L)+`</div>`;
 try{$('lq').focus({preventScroll:true});}catch(e){}
 startT();
}
// schermate senza quesito (introduzione, riepilogo, resoconto): niente lavagna, colonna centrale
const senzaLav=()=>{suCambio(null);stimolo(null);document.body.classList.add('pg');};
function intro(L){
 const Rs=R(),p=L.prova,last=ultima(p.id),mm=s=>Math.round(s/60),part=p.id==='partenza';
 const ex=[0,...(Rs.extra||[])];
 senzaLav();
 $('panel').innerHTML=`<div class="ami"><div class="lh"><button class="lback" data-l="quit" aria-label="Indietro: torna alla galassia" title="Torna alla galassia"><span aria-hidden="true">‹</span> Indietro</button></div>
  <div class="amic"><div class="q" id="lq" tabindex="-1"><small>Galassia «${esc(galNome())}»</small><br><b>${esc(p.nome)}</b></div>
  ${part?'<p>Una fotografia del tuo punto di partenza, non un voto: alla fine vedi come vai in ogni area e da quale satellite conviene cominciare.</p>':''}
  ${p.parziale?`<p>Solo gli argomenti di «${esc(p.corso.nome)}», presi a turno da tutti i suoi satelliti: una prova breve, con il tempo e il punteggio del test.</p>`:''}
  <ul><li>${p.n} quesiti a risposta multipla (${opzTxt(p)}, una sola giusta), ${mm(p.sec)} minuti in tutto.</li>
  <li>Risposta giusta: +${num(Rs.giusta)} · sbagliata: ${num(Rs.sbagliata)} · non data: ${num(Rs.vuota)}.</li>
  ${Rs.solo_avanti?'<li>Solo in avanti: un quesito lasciato non si riprende. Prima dell\'invio vedi il riepilogo; a tempo scaduto la prova si invia da sola.</li>':'<li>Puoi tornare indietro ai quesiti già visti.</li>'}
  <li>Carta e penna sì, calcolatrice no.</li>
  <li>Risposte giuste, spiegazioni e trappole si vedono alla fine.</li></ul>
  <p class="mut">Quesiti scritti per Dextera, non ufficiali: da verificare con un docente.</p>${disclaimer()}</div>
  <div class="amis"><fieldset class="pstudio aextra"><legend class="kick">Tempo</legend>${ex.map(e=>`<label class="popt"><input type="radio" name="aextra" data-l="aextra" value="${e}"${e===L.extra?' checked':''}><span><b>${e?`${mm(p.sec*(1+e/100))} minuti`:`${mm(p.sec)} minuti`}</b>${e?` <small class="mut">tempo aggiuntivo del ${e}%</small>`:' <small class="mut">tempo standard</small>'}</span></label>`).join('')}</fieldset>
  ${last?`<p class="pn">Ultima volta: ${num(last.pt)} punti su ${last.n} (${esc(P.itDate(last.d))})</p>`:''}
  <button class="btn amgo" data-l="ago">Inizia la prova</button></div></div>`;
 try{$('lq').focus({preventScroll:true});}catch(e){}
}
function check(L){
 const Rs=R(),n=L.slots.length,d=L.ans.filter(a=>a!==null).length,left=L.end-Date.now();
 const bl=L.ans.map((a,j)=>a===null?j+1:0).filter(Boolean);
 senzaLav();
 $('panel').innerHTML=`<div class="amc">`+headH(L)+timer(L)+`<div class="q" id="lq" tabindex="-1"><small>Riepilogo</small><br><b>Hai finito i quesiti</b></div>
  <p>Hai risposto a ${d} quesiti su ${n}${bl.length?`; ${bl.length} ${bl.length===1?'è':'sono'} senza risposta (valgono ${num(Rs.vuota)})`:''}. Restano ${mmss(left)}.</p>
  ${bl.length?`<p class="mut">Senza risposta: ${bl.join(', ')}.</p>`:''}
  ${Rs.solo_avanti?'<p class="mut">Come nel test, i quesiti passati non si possono riaprire.</p>':''}
  <div class="amnav"><button class="btn" data-l="adone">Invia tutto e termina</button>${Rs.solo_avanti?'':'<button class="btn alt" data-l="aback">Torna ai quesiti</button>'}</div></div>`;
 try{$('lq').focus({preventScroll:true});}catch(e){}
 startT();
}

/* ---------- invio e resoconto ---------- */
const areaOf=(Q,x)=>x.ar||Q.ar||P.planetOf(x.sat)?.nome||'Altro';
function finish(L,late){
 stopT();if(L.screen==='end')return;
 if(L.screen==='q')leaveQ(L);
 const Rs=R();let ok=0,ko=0,bl=0;const per=new Map(),ty=new Map();
 L.res=L.slots.map((x,j)=>{const Q=P.qz(x.sid),a=L.ans[j],r=a===null?'b':a==='0'?'ok':'ko';
  if(r==='ok')ok++;else if(r==='ko')ko++;else bl++;
  const ar=areaOf(Q,x),m=per.get(ar)||per.set(ar,{ok:0,ko:0,b:0,n:0,sats:new Set()}).get(ar);m[r]++;m.n++;m.sats.add(x.satId);
  const t=Q.ty||'Altro',k=ty.get(t)||ty.set(t,{ok:0,ko:0,b:0,n:0}).get(t);k[r]++;k.n++;
  return r;});
 const pt=ok*Rs.giusta+ko*Rs.sbagliata+bl*Rs.vuota,sec=Math.round(L.t.reduce((a,b)=>a+b,0)/1000);
 // i due tipi più deboli: quota di risposte non giuste, poi quante; solo tipi con almeno una risposta non giusta
 const weakT=[...ty.entries()].filter(([,v])=>v.ok<v.n).sort((a,b)=>(b[1].n-b[1].ok)/b[1].n-(a[1].n-a[1].ok)/a[1].n||(b[1].n-b[1].ok)-(a[1].n-a[1].ok)).slice(0,2);
 L.sum={ok,ko,bl,pt,per,ty,weakT,late:!!late,sec};
 // v0.237.0 (eventi.js): ogni quesito della prova nel registro (anche quelli in bianco), poi il risultato
 try{const tent=(U().prove?.[L.prova.id]||[]).length+1;
  L.slots.forEach((x,j)=>{const Q=P.qz(x.sid),a=L.ans[j];traccia({verbo:a===null?'saltato':'risposto',attivita:'prova',oggetto:x.sid,satellite:x.satId||null,passo:'prova.'+L.prova.id,
   risultato:{tipo:'scelta',risposta:a,testo:a===null?null:(Q.o||[])[+a]??null,opzioni:L.opts[j].map(o=>o.id),giusta:a==='0',ms:Math.round(L.t[j]),area:areaOf(Q,x),n:j+1},
   contesto:{prova:L.prova.id,tentativo:tent,extra:L.extra}});});
  traccia({verbo:'finito',attivita:'prova',oggetto:'prova.'+L.prova.id,risultato:{punti:Math.round(pt*100)/100,giuste:ok,sbagliate:ko,bianche:bl,quesiti:L.slots.length,
   secondi:sec,scaduto:!!late,aree:Object.fromEntries([...per.entries()].map(([k,v])=>[k,{giuste:v.ok,sbagliate:v.ko,bianche:v.b}]))},contesto:{prova:L.prova.id,tentativo:tent,extra:L.extra}});
 }catch(e){}
 if(ok)P.gain(ok*Rs.xp_giusta,false);
 const u=U(),h=u.prove[L.prova.id]||(u.prove[L.prova.id]=[]);
 if(L.prova.parziale)(u.last||(u.last={}))[L.prova.id]=L.slots.map(x=>x.sid);h.push({d:P.today(),pt:Math.round(pt*100)/100,n:L.slots.length,ok,ko,bl,sec,extra:L.extra});u.prove[L.prova.id]=h.slice(-20);
 queue.add({module:'percorso',mode:'simulazione',score:ok,total:L.slots.length,xp:Math.max(0,S.xp-L.xp0)});
 save();head();
 L.gain=Math.max(0,S.xp-L.xp0);L.screen='end';L.cur=null;results(L);
}
function results(L){
 const s=L.sum,n=L.slots.length,Rs=R(),pct=v=>v.n?Math.round(v.ok/v.n*100)+'%':'—';
 const rowsA=[...s.per.entries()].map(([a,m])=>`<tr><th scope="row">${esc(a)}</th><td>${m.ok}</td><td>${m.ko}</td><td>${m.b}</td><td>${pct(m)}</td></tr>`).join('');
 const rowsT=[...s.ty.entries()].sort((a,b)=>a[1].ok/a[1].n-b[1].ok/b[1].n).map(([t,m])=>`<tr><th scope="row">${esc(t)}</th><td>${m.ok} su ${m.n}</td></tr>`).join('');
 // satelliti da studiare: quelli delle aree sotto il 60%, prima i giocabili
 const satIds=[...new Set([...s.per.values()].filter(m=>m.ok/m.n<.6).flatMap(m=>[...m.sats]))];
 const all=corsoL()?.pianeti.flatMap(p=>p.satelliti)||[],sats=satIds.map(id=>all.find(x=>x.id===id)||P.satById(id)).filter(Boolean);
 const play=sats.filter(x=>!x.in_arrivo&&P.satById(x.id)),arr=sats.filter(x=>x.in_arrivo);
 const per=Rs.ritmo*(1+L.extra/100);
 const item=(x,j)=>{const Q=P.qz(x.sid),a=L.ans[j],r=L.res[j],o=a===null?null:Q.o[+a],ts=Math.round(L.t[j]/1000),slow=ts>per*2;
  const right=L.opts[j].findIndex(z=>z.id==='0'),mine=a===null?-1:L.opts[j].findIndex(z=>z.id===a);
  return `<li><details${r==='ok'?'':' open'}><summary><span aria-hidden="true">${r==='ok'?'✅':r==='ko'?'❌':'⚪'}</span> ${j+1}. ${esc(Q.ty||'')} <span class="mut">· ⏱ ${mmss(ts*1000)}${slow?' (lento)':''}</span> <span class="sr">${r==='ok'?'giusta':r==='ko'?'sbagliata':'senza risposta'}</span></summary>
   <div class="qq">${qBody(Q)}</div><p>${o===null?'Lasciato senza risposta. ':r==='ok'?'':`Hai risposto ${LET[mine]||''}) «${esc(o)}». `}Risposta giusta: <b>${LET[right]||''}) ${esc(Q.o[0])}</b>.</p>
   ${Q.x?`<div class="qx">${paras(Q.x)}</div>`:''}${Q.t?`<p class="qtrap"><b>Trappola:</b> ${esc(Q.t)}</p>`:''}<p class="mut">${esc(areaOf(Q,x))}${Q.er?` · errore tipico: ${esc(Q.er)}`:''}</p></details></li>`;};
 const order=L.slots.map((x,j)=>j).sort((a,b)=>(L.res[a]==='ok')-(L.res[b]==='ok')||a-b);
 const bl=L.res.map((r,j)=>r==='b'?j+1:0).filter(Boolean);
 senzaLav();
 $('panel').innerHTML=`<div class="res amr"><div class="h" id="lq" tabindex="-1">${esc(L.prova.nome)}</div>
  ${s.late?'<p class="party">⏱ Tempo scaduto: la prova è stata inviata così com\'era.</p>':''}
  <p class="big">${num(s.pt)} <small>punti su ${n}</small></p>
  <p class="mut">Punteggio grezzo (+${num(Rs.giusta)} / ${num(Rs.sbagliata)} / ${num(Rs.vuota)}): la conversione in centesimi della graduatoria non è pubblicata.${L.prova.id==='partenza'?' Questo test serve a vedere da dove parti: guarda soprattutto le aree.':''}</p>
  <p>${s.ok} giuste · ${s.ko} sbagliate · ${s.bl} senza risposta · tempo usato ${mmss(s.sec*1000)} · <b>+${L.gain} XP</b></p>
  <table class="stab"><caption class="sub">Per area</caption><thead><tr><th scope="col">Area</th><th scope="col">Giuste</th><th scope="col">Sbagliate</th><th scope="col">Senza risposta</th><th scope="col">Giuste in %</th></tr></thead><tbody>${rowsA}</tbody></table>
  ${s.weakT.length?`<div class="sub">I tipi di quesito più deboli</div><ul>${s.weakT.map(([t,m])=>`<li><b>${esc(t)}</b>: ${m.ok} giuste su ${m.n}</li>`).join('')}</ul>`:''}
  <details class="atipi"><summary>Tutti i tipi di quesito</summary><table class="stab"><thead><tr><th scope="col">Tipo</th><th scope="col">Giuste</th></tr></thead><tbody>${rowsT}</tbody></table></details>
  ${bl.length?`<p class="mut">Quesiti senza risposta: ${bl.join(', ')}.</p>`:''}
  ${play.length||arr.length?`<div class="sub">Da dove ripartire</div>${play.map(t=>`<button class="btn alt" data-l="asat" data-id="${esc(t.id)}">Studia «${esc(t.nome)}»</button>`).join('')}${arr.length?`<p class="mut">In arrivo: ${esc(arr.map(t=>t.nome).join(', '))}.</p>`:''}`:''}
  <div class="sub">I quesiti, uno per uno</div><p class="mut">Prima quelli sbagliati e senza risposta, con il tempo che ci hai messo (lento: più del doppio di ${Math.round(per)} secondi). Quesiti da verificare con un docente.</p><ol class="srev">${order.map(j=>item(L.slots[j],j)).join('')}</ol>
  ${disclaimer()}
  <div class="amnav"><button class="btn" data-l="aagain">Rifai la prova</button><button class="btn alt" data-l="quit">Torna alla galassia</button></div></div>`;
 try{$('lq').focus({preventScroll:true});}catch(e){}
}

/* ---------- clic ---------- */
export function ammClick(L,a,b){
 if(a==='aextra'){L.extra=+b.value||0;return;}
 if(a==='ago'){traccia({verbo:'iniziato',attivita:'prova',oggetto:'prova.'+L.prova.id,contesto:{prova:L.prova.id,extra:L.extra}});const sec=L.prova.sec*(1+L.extra/100);L.dur=sec*1000;L.end=Date.now()+L.dur;L.screen='q';L.i=0;L.at=0;}
 else if(L.screen==='end'){
  if(a==='aagain'){if(!startAmm(L.prova.id))return;}
  else if(a==='asat'){const sat=P.satById(b.dataset.id);app.L=null;stopT();senzaLav();return exitTo(sat);}
  else return;
 }
 else if(a==='aopt'){L.ans[L.i]=L.ans[L.i]===b.dataset.id?null:b.dataset.id;} // si sceglie e poi «Avanti»; toccando di nuovo si toglie
 else if(a==='anext'){leaveQ(L);if(L.i<L.slots.length-1)L.i++;else L.screen='check';}
 else if(a==='aprev'){if(R().solo_avanti)return;leaveQ(L);L.i=Math.max(0,L.i-1);}
 else if(a==='aback'){if(R().solo_avanti)return;L.screen='q';}
 else if(a==='adone')return finish(L,false);
 else return;
 ammRender(app.L);
}
export const ammStop=()=>{stopT();senzaLav();};
