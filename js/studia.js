/* Contenuti di studio (gestionale, rilascio 4; specifica, sezione 11 e «Contenuti di studio»): testi e video legati a un corso, un
   pianeta, un satellite o un passo. Stanno solo nel database (dextera_studia(), file 20261204090000_dextera_studia.sql): il repository è
   pubblico e i contenuti a pagamento arrivano solo a chi ha un accesso. La scheda «Studia» resta spenta finché l'autore non la accende:
   spenta, la vedono solo amministratori e docenti (anteprima), anche i contenuti non attivi.
   Copia sul telefono in localStorage (dextera-studia): i testi si leggono anche offline; un video senza rete dice «Serve la connessione».
   Dove compaiono: riquadro «Studia» nella pagina del satellite (anche dei suoi passi), del pianeta e del corso; «Rivedi la spiegazione»
   dopo un errore (contenuti brevi), poi la struttura sbagliata torna come domanda di richiamo nella stessa lezione (lezione.js); ogni
   contenuto della scheda si chiude con 3 domande di richiamo (scelte nel gestionale o, se mancano, le più deboli del suo nodo). */
import {SUPABASE_URL,SUPABASE_KEY} from './config.js';
import {account,configured,online,checkNet,addAccountListener} from './account.js';
import * as P from './percorso.js';
import {md,esc,minTxt,dataIt} from './studia-testo.js';

const KEY='dextera-studia';
let C=(()=>{try{const c=JSON.parse(localStorage.getItem(KEY)||'null');return c&&Array.isArray(c.items)?c:null;}catch(e){return null;}})()||{acceso:false,staff:false,items:[],uid:null,t:0};
let busy=null,changed=()=>{};
export const setStudiaChange=f=>{changed=f;};
const store=()=>{try{localStorage.setItem(KEY,JSON.stringify(C));}catch(e){}};
const uid=()=>account.user?.id||null;
// la scheda si vede: accesa per tutti, oppure anteprima per amministratori e docenti
// v0.212.0: i contenuti di un ente (i.ente, i.percorso) valgono anche con la scheda spenta, e solo dentro la loro galassia
export const visible=()=>!!(C.acceso||C.staff||C.items.some(i=>i.ente))&&C.uid===uid();
export const preview=()=>visible()&&!C.acceso&&C.staff;
export const studiaItems=()=>visible()?C.items.filter(i=>!i.percorso||i.percorso===P.percorsoId()):[];
export const itemById=id=>studiaItems().find(i=>String(i.id)===String(id));
export const itemsFor=nodi=>{const s=new Set(nodi);return studiaItems().filter(i=>s.has(i.nodo)).sort((a,b)=>a.ordine-b.ordine||a.id-b.id);};

// rilegge dal server (con l'account se c'è: staff e accessi). Con un altro account la copia di prima non vale.
export async function refreshStudia(force=false){
 if(!configured)return false;
 if(C.uid!==uid()){C={acceso:false,staff:false,items:[],uid:uid(),t:0};store();changed();force=true;}
 if(busy)return busy;
 if(!force&&Date.now()-(C.t||0)<120000)return false;
 busy=(async()=>{
  try{
   let d;
   if(account.user&&account.sb){const r=await account.sb.rpc('dextera_studia');if(r.error)throw r.error;d=r.data;}
   else{const ac=new AbortController(),tm=setTimeout(()=>ac.abort(),4000);
    try{const r=await fetch(SUPABASE_URL+'/rest/v1/rpc/dextera_studia',{method:'POST',signal:ac.signal,
      headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+SUPABASE_KEY,'Content-Type':'application/json'},body:'{}'});
     if(r.status===404){d={acceso:false,staff:false,items:[]};}else{if(!r.ok)return false;d=await r.json();}}
    finally{clearTimeout(tm);}}
   if(!d||typeof d!=='object')return false;
   const prima=JSON.stringify([C.acceso,C.staff,C.items]);
   C={acceso:!!d.acceso,staff:!!d.staff,items:Array.isArray(d.items)?d.items:[],uid:uid(),t:Date.now()};store();
   if(JSON.stringify([C.acceso,C.staff,C.items])!==prima)changed();
   return true;
  }catch(e){
   // senza il file SQL (funzione mancante) la scheda non c'è; senza rete resta la copia di prima
   if(/PGRST202|Could not find the function|schema cache/i.test((e&&e.message||'')+' '+(e&&e.code||''))){C={acceso:false,staff:false,items:[],uid:uid(),t:Date.now()};store();changed();}
   return false;
  }finally{busy=null;}
 })();
 return busy;
}
addAccountListener(()=>{if(C.uid!==uid()||account.user&&Date.now()-(C.t||0)>120000)refreshStudia();});

/* ---------- nodi del percorso ---------- */
function stepById(id){const i=String(id).lastIndexOf('.');if(i<1)return null;const sat=P.satById(id.slice(0,i));const ps=sat&&P.passi(sat).find(p=>p.id===id);return ps?{sat,ps}:null;}
// passi (con il loro satellite) del nodo di un contenuto: un passo, i passi di un satellite, di un pianeta o di un corso
export function nodeSteps(nodo){
 const st=s=>P.passi(s).filter(p=>p.tipo!=='progetto').map(ps=>({sat:s,ps}));
 const sat=P.satById(nodo);if(sat)return st(sat);
 const one=stepById(nodo);if(one)return [one];
 for(const c of [...P.corsi(),...P.corsiOspiti()]){
  if(c.id===nodo)return P.satelliti(null,c).flatMap(st);
  const pl=P.pianeti(c).find(p=>p.id===nodo);if(pl)return P.satelliti(pl,c).flatMap(st);
 }
 return [];
}
export function nodeName(nodo){
 const sat=P.satById(nodo);if(sat)return sat.nome;
 const one=stepById(nodo);if(one)return one.sat.nome+' · '+one.ps.nome;
 for(const c of P.corsi()){if(c.id===nodo)return c.nome;const pl=c.pianeti.find(p=>p.id===nodo);if(pl)return pl.nome;}
 return '';
}
// 3 domande di richiamo: prima quelle scelte nel gestionale ('<passo>|<struttura>'), poi le più deboli del nodo
export function recallSlots(it,n=3){
 const out=[],seen=new Set();
 const add=(sid,ps,sat)=>{const k=P.key(sid,ps.aspetto);if(seen.has(k)||out.length>=n||!P.usable(ps).includes(sid))return;seen.add(k);out.push({sid,ps,sat});};
 for(const d of it.domande||[]){const [pid,sid]=String(d).split('|');const x=stepById(pid);if(x)add(sid,x.ps,x.sat);}
 const cand=nodeSteps(it.nodo).flatMap(({sat,ps})=>P.usable(ps).map(sid=>({sid,ps,sat,k:P.key(sid,ps.aspetto)})));
 cand.sort((a,b)=>P.mastery(a.k)-P.mastery(b.k)||(Math.random()-.5));
 for(const c of cand)add(c.sid,c.ps,c.sat);
 return out;
}
// contenuto breve per «Rivedi la spiegazione» dopo un errore: del passo, poi del satellite; prima quello che chiede proprio quella struttura
export function rivediFor(ps,sat,sid){
 const L=studiaItems().filter(i=>i.breve&&i.sbloccato&&(i.nodo===ps?.id||i.nodo===sat?.id));
 const tag=ps?ps.id+'|'+sid:'';
 return L.sort((a,b)=>((b.domande||[]).includes(tag)-(a.domande||[]).includes(tag))||((b.nodo===ps?.id)-(a.nodo===ps?.id))||a.ordine-b.ordine)[0]||null;
}

/* ---------- riquadro «Studia» ---------- */
function meta(i,sub){
 return [sub,i.tipo==='video'?'Video'+(i.minuti?' · '+minTxt(i.minuti):''):'Testo'+(i.minuti?' · '+minTxt(i.minuti):''),
  i.pagamento&&!i.sbloccato?'🔒 A pagamento':i.pagamento?'Sbloccato':'',i.verificato?'':'Da verificare',i.attivo?'':'Non attivo'].filter(Boolean).join(' · ');
}
// nodi: [[id, etichetta]] (l'etichetta compare sotto il titolo, es. il nome del passo)
export function studiaCard(nodi,titolo='Testi e video'){
 const lab=new Map(nodi),L=itemsFor(nodi.map(x=>x[0]));
 if(!L.length)return '';
 return `<div class="card info stud"><div class="kick">Studia</div><h2>${esc(titolo)}</h2>
  ${preview()&&L.some(i=>!i.ente)?'<p class="stnote">👁 Anteprima per docenti e amministratori: gli studenti non vedono ancora la scheda Studia.</p>':''}
  <ul class="stl">${L.map(i=>`<li><button class="sti" data-p="studia" data-id="${esc(i.id)}"><span class="stic" aria-hidden="true">${i.tipo==='video'?'🎬':'📄'}</span><span class="stx"><b>${esc(i.titolo)}</b><small>${esc(meta(i,lab.get(i.nodo)))}</small></span><span class="cg" aria-hidden="true">›</span></button></li>`).join('')}</ul></div>`;
}

/* ---------- finestra del contenuto ---------- */
// opt.recall(it): «Rispondi a 3 domande di richiamo»; opt.rivedi: aperta da un errore (il pulsante torna alla lezione); opt.close()
let dlg=null,cur=null,opener=null;
function body(it){
 if(!it.sbloccato)return `${it.anteprima?`<p>${esc(it.anteprima)}</p>`:''}<p class="stlock">🔒 Contenuto a pagamento: per vederlo serve un accesso. Chiedilo all'autore dell'app.</p>`;
 // v0.222.0: il lettore di YouTube (un altro titolare, che può salvare dati sul dispositivo) si carica solo dopo il tocco su «Guarda il
 // video», non all'apertura della scheda: così Dextera non ha strumenti di terzi senza un'azione della persona (sezione 6 di privacy.html)
 if(it.tipo==='video')return online()?`<div class="stv"><button type="button" class="stplay" data-s="yt"><span aria-hidden="true">▶</span>Guarda il video</button></div>
  <p class="small mut">Il video si apre con il lettore di YouTube (Google) in modalità privacy avanzata: dopo il tocco YouTube riceve il tuo indirizzo IP e può salvare dati sul dispositivo, come spiega l'<a href="privacy.html" target="_blank" rel="noopener">informativa</a>.</p>${it.anteprima?`<p class="mut">${esc(it.anteprima)}</p>`:''}`
  :`${it.anteprima?`<p>${esc(it.anteprima)}</p>`:''}<p class="stoff">📶 Serve la connessione per guardare il video. I testi si leggono anche senza rete.</p>`;
 return `<div class="stt">${md(it.testo)}</div>`;
}
function draw(){
 const it=cur.it,o=cur.opt,rec=!o.rivedi&&o.recall&&it.sbloccato&&recallSlots(it).length;
 dlg.innerHTML=`<div class="stw"><div class="sth"><div><div class="kick">Studia${nodeName(it.nodo)?' · '+esc(nodeName(it.nodo)):''}</div><h2 id="std-t">${esc(it.titolo)}</h2></div>
  <button class="lx" data-s="x" aria-label="Chiudi">✕</button></div>
  <p class="vtag${it.verificato?' ok':''}">${it.verificato?'✔ Verificato da un docente il '+esc(dataIt(it.visto_il)):'Da verificare: preparato con l\'AI dagli appunti dell\'autore, non ancora controllato da un docente'}</p>
  ${it.attivo?'':'<p class="stnote">Non attivo: gli studenti non lo vedono.</p>'}
  ${body(it)}
  ${C.staff&&!it.verificato&&it.sbloccato?`<button class="btn alt" data-s="visto">✔ Ho ${it.tipo==='video'?'visto il video':'letto il testo'}: segna come visto</button>`:''}
  <p class="stmsg" role="status"></p>
  <div class="stf">${o.rivedi?'<button class="btn" data-s="x">Torna alla domanda</button>':rec?'<button class="btn" data-s="rec">Rispondi a 3 domande di richiamo</button><button class="btn alt" data-s="x">Chiudi</button>':'<button class="btn" data-s="x">Chiudi</button>'}</div></div>`;
}
function finish(){
 const c=cur;if(!c)return;cur=null;dlg.innerHTML='';
 if(c.go)c.opt.recall(c.it);else{try{opener?.focus();}catch(e){}c.opt.close?.();}
}
export function openItem(id,opt={}){
 const it=itemById(id);if(!it)return false;
 if(!dlg){dlg=document.createElement('dialog');dlg.className='stdlg';dlg.setAttribute('aria-labelledby','std-t');document.body.appendChild(dlg);
  dlg.addEventListener('click',onClick);dlg.addEventListener('close',()=>{if(!dlg.open)finish();});}
 // l'evento «close» arriva un attimo dopo la chiusura: se nel frattempo si apre un altro contenuto, prima si chiude bene il precedente
 if(cur&&!dlg.open)finish();
 opener=document.activeElement;cur={it,opt};draw();dlg.showModal();
 const foc=()=>{dlg.querySelector('h2')?.setAttribute('tabindex','-1');dlg.querySelector('h2')?.focus();};foc();
 // il browser dice «senza rete»: online() può fidarsi di una prova vecchia, quindi per il video si riprova adesso
 if(it.tipo==='video'&&it.sbloccato&&!navigator.onLine){const was=online();checkNet().then(n=>{if(cur&&cur.it===it&&n!==was){draw();foc();}});}
 return true;
}
async function onClick(e){
 if(e.target===dlg){dlg.close();return;} // tocco fuori dal riquadro
 const b=e.target.closest('[data-s]');if(!b||!cur)return;
 const a=b.dataset.s;
 if(a==='x')dlg.close();
 else if(a==='rec'){cur.go=true;dlg.close();}
 else if(a==='yt'){const v=b.closest('.stv');if(!v||!online())return;
  v.innerHTML=`<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(cur.it.video)}?rel=0&amp;modestbranding=1&amp;playsinline=1&amp;autoplay=1" title="Video: ${esc(cur.it.titolo)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;}
 else if(a==='visto'){
  const msg=t=>{const m=dlg.querySelector('.stmsg');if(m)m.textContent=t;};
  if(!account.sb||!online()){msg('Serve la connessione per segnarlo.');return;}
  b.disabled=true;msg('Salvo…');
  const {data,error}=await account.sb.rpc('dextera_studia_visto',{p_id:cur.it.id,p_visto:true});
  if(error){b.disabled=false;msg(/dextera_staff_solo/.test(error.hint||'')?'Solo docenti e amministratori possono segnarlo.':'Non riesco a salvare: riprova.');return;}
  const i=C.items.findIndex(x=>x.id===cur.it.id);if(i>=0){C.items[i]={...C.items[i],verificato:true,visto_il:data?.visto_il||new Date().toISOString()};cur.it=C.items[i];store();}
  draw();msg('Segnato come visto: ora l\'amministratore può attivarlo.');changed();
 }
}
