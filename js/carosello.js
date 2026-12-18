/* v0.229.0 (Corso Standard ABA, fase 5): carosello «Leggi e guarda». Riutilizzabile in ogni galassia: riceve le schede di un satellite
   ({titolo, testo, lunga}) e le mostra una alla volta in una finestra a tutto schermo sul telefono. Una idea per scheda; barra di
   avanzamento e «4 di 9»; tocco sulla metà destra o sinistra, swipe, frecce e tasti (← → Inizio Fine), indice per saltare. Una scheda
   «lunga» scorre dentro senza spezzarsi. L'ultima scheda è la chiusura: registrazione della lezione (se c'è) e «Inizia il passo 1».
   Arrivati in fondo chiama fine() (chi apre il carosello segna «visto»). Nessun XP. Senza dipendenze dall'app: tutto passa dalle opzioni.
   Accessibilità: testo in rem (o con il carattere di sistema di iPhone, che segue le dimensioni scelte nelle Impostazioni), niente
   animazioni con «riduci movimento», aria-roledescription «carosello» e «scheda», «4 di 9» come nome della scheda, fuoco sul titolo a
   ogni cambio. */
import {esc,md} from './studia-testo.js';

let dlg=null,cur=null,opener=null;
const nTot=()=>cur.schede.length+1; // le schede più la chiusura
const MIS={piccolo:1,grande:1};

/* opt: {titolo (nome del satellite), kick, schede:[{titolo,testo,lunga,misura}] (misura: 'piccolo' | 'medio' | 'grande', v0.230.0), nota (es. «da verificare»), registrazione:{testo, url, nota},
   avvio:{testo, ok, nota} (pulsante finale), onAvvio(), fine() (arrivati in fondo, una volta), close() } */
export function openCarosello(opt){
 if(!opt||!(opt.schede||[]).length)return false;
 if(!dlg){dlg=document.createElement('dialog');dlg.className='cardlg';dlg.setAttribute('aria-labelledby','car-t');document.body.appendChild(dlg);
  dlg.addEventListener('click',onClick);dlg.addEventListener('keydown',onKey);dlg.addEventListener('close',()=>{if(!dlg.open)finish();});
  dlg.addEventListener('pointerdown',onDown);dlg.addEventListener('pointermove',onMove);dlg.addEventListener('pointerup',onUp);dlg.addEventListener('pointercancel',()=>{drag=null;});}
 if(cur&&!dlg.open)finish();
 opener=document.activeElement;cur={...opt,i:Math.max(0,Math.min(opt.inizio|0,opt.schede.length)),idx:false,fatto:false,go:false};
 frame();dlg.showModal();show(cur.i,0,true);
 return true;
}
export const caroselloAperto=()=>!!(dlg&&dlg.open);

function frame(){
 dlg.innerHTML=`<div class="carw" role="region" aria-roledescription="carosello" aria-labelledby="car-t">
  <div class="carh"><div class="carht"><div class="kick">${esc(cur.kick||'📖 Leggi e guarda')}</div><h2 id="car-t">${esc(cur.titolo||'')}</h2></div>
   <button class="lx" data-c="x" aria-label="Chiudi «Leggi e guarda»">✕</button></div>
  <div class="carbar" aria-hidden="true"><i></i></div>
  <div class="carnav"><span class="carn" aria-hidden="true"></span><button class="btn alt carib" data-c="idx" aria-expanded="false" aria-controls="car-idx">☰ Indice</button></div>
  <ol class="caridx" id="car-idx" hidden>${cur.schede.map((z,i)=>`<li><button data-c="vai" data-i="${i}">${i+1}. ${esc(z.titolo)}</button></li>`).join('')}<li><button data-c="vai" data-i="${cur.schede.length}">${nTot()}. Fine e lezione</button></li></ol>
  <div class="carv"></div>
  <div class="carf"><button class="btn alt carp" data-c="prev">‹ Indietro</button><button class="btn carx" data-c="next">Avanti ›</button></div>
  <p class="sr" aria-live="polite" id="car-live"></p></div>`;
}
function slideHtml(i){
 const n=nTot(),lab=`${i+1} di ${n}`;
 if(i<cur.schede.length){const z=cur.schede[i];
  const ms=MIS[z.misura]?' m-'+z.misura:''; // v0.230.0: misura del carattere scelta nell'editor delle schede (medio = come prima)
  return `<section class="cars${z.lunga?' lunga':''}${ms}" role="group" aria-roledescription="scheda" aria-label="${lab}">
   <h3 tabindex="-1">${esc(z.titolo)}</h3><div class="carb">${md(z.testo)}</div>${z.lunga?'<p class="mut carlg" aria-hidden="true">↕ Scheda lunga: scorri per leggerla tutta</p>':''}</section>`;}
 const r=cur.registrazione,a=cur.avvio;
 return `<section class="cars carend" role="group" aria-roledescription="scheda" aria-label="${lab}">
  <h3 tabindex="-1">✅ Hai letto tutte le schede</h3>
  <p>${cur.schede.length} schede lette${cur.nota?` · <span class="mut">${esc(cur.nota)}</span>`:''}.</p>
  ${r?`<div class="carreg"><p><b>🎬 ${esc(r.testo||'Registrazione della lezione')}</b></p>${r.url?`<a class="btn alt" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">Guarda la registrazione <span aria-hidden="true">↗</span><span class="sr"> (si apre fuori dall'app)</span></a>`:`<p class="mut">${esc(r.nota||'Arriva qui dopo la lezione dal vivo.')}</p>`}</div>`:''}
  ${a?(a.ok?`<button class="btn acc" data-c="avvio">${esc(a.testo||'Inizia il passo 1')}</button>`:`<p class="mut">${esc(a.nota||'')}</p>`):''}
  <button class="btn alt" data-c="x">Chiudi</button></section>`;
}
const ridotto=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
function show(i,dir,first){
 const n=nTot();i=Math.max(0,Math.min(n-1,i));cur.i=i;
 const v=dlg.querySelector('.carv');v.innerHTML=slideHtml(i);
 const s=v.firstElementChild;if(dir&&!ridotto()){s.classList.add(dir>0?'in-r':'in-l');}
 dlg.querySelector('.carbar i').style.width=((i+1)/n*100).toFixed(1)+'%';
 dlg.querySelector('.carn').textContent=`${i+1} di ${n}`;
 const p=dlg.querySelector('.carp'),x=dlg.querySelector('.carx');p.disabled=i===0;x.hidden=i===n-1;
 dlg.querySelectorAll('.caridx button').forEach((b,k)=>{if(k===i)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');});
 v.scrollTop=0;s.scrollTop=0;
 s.querySelector('h3')?.focus({preventScroll:true});
 if(i===n-1&&!cur.fatto){cur.fatto=true;try{cur.fine?.();}catch(e){}}
 if(first)dlg.querySelector('#car-live').textContent='';
}
const idx=on=>{cur.idx=on;const o=dlg.querySelector('.caridx'),b=dlg.querySelector('.carib');o.hidden=!on;b.setAttribute('aria-expanded',on?'true':'false');
 if(on)(o.querySelector('[aria-current]')||o.querySelector('button'))?.focus();};
function finish(){
 const c=cur;if(!c)return;cur=null;drag=null;dlg.innerHTML='';
 if(c.go){try{c.onAvvio?.();}catch(e){}}else{try{opener?.focus();}catch(e){}c.close?.();}
}
function onClick(e){
 if(!cur)return;
 if(e.target===dlg){dlg.close();return;}
 if(skipClick){skipClick=false;return;}
 const b=e.target.closest('[data-c]');
 if(b){const a=b.dataset.c;
  if(a==='x')dlg.close();
  else if(a==='next')show(cur.i+1,1);
  else if(a==='prev')show(cur.i-1,-1);
  else if(a==='idx')idx(!cur.idx);
  else if(a==='vai'){const k=+b.dataset.i;idx(false);show(k,k>cur.i?1:-1);}
  else if(a==='avvio'){cur.go=true;dlg.close();}
  return;}
 // tocco sulla scheda (non su un link o un pulsante): metà destra avanti, metà sinistra indietro
 const s=e.target.closest('.cars');if(!s||e.target.closest('a,button,input,summary'))return;
 if(getSelection&&String(getSelection()).length)return;
 const r=s.getBoundingClientRect();if(e.clientX>=r.left+r.width/2)show(cur.i+1,1);else show(cur.i-1,-1);
}
function onKey(e){
 if(!cur||e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.target.closest('.caridx')&&e.key==='Escape'){e.preventDefault();idx(false);dlg.querySelector('.carib').focus();return;}
 if(/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))return;
 const k=e.key;
 if(k==='PageDown'||k==='PageUp'){e.preventDefault();const d=k==='PageDown'?1:-1;if(!lungaScorre(d))show(cur.i+d,d);}
 else if(k==='ArrowRight'){e.preventDefault();show(cur.i+1,1);}
 else if(k==='ArrowLeft'){e.preventDefault();show(cur.i-1,-1);}
 else if(k==='Home'&&e.target.tagName!=='BUTTON'){e.preventDefault();show(0,-1);}
 else if(k==='End'&&e.target.tagName!=='BUTTON'){e.preventDefault();show(nTot()-1,1);}
}
// PageDown/PageUp in una scheda lunga: prima scorre la scheda, poi cambia scheda
function lungaScorre(d){const s=dlg.querySelector('.cars.lunga');if(!s)return false;const max=s.scrollHeight-s.clientHeight;if(max<=2)return false;
 if(d>0&&s.scrollTop<max-2||d<0&&s.scrollTop>2){s.scrollBy({top:d*s.clientHeight*.85,behavior:ridotto()?'auto':'smooth'});return true;}return false;}
/* swipe: solo in orizzontale (la scheda ha touch-action pan-y, così lo scorrimento in verticale di una scheda lunga resta del browser) */
let drag=null,skipClick=false;
function onDown(e){if(!cur||e.button>0||!e.target.closest('.carv')||e.target.closest('a,button'))return;drag={x:e.clientX,y:e.clientY,id:e.pointerId,mv:false};}
function onMove(e){if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)>10&&Math.abs(dx)>Math.abs(dy))drag.mv=true;}
function onUp(e){
 if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y,d=drag;drag=null;
 if(Math.abs(dx)>=50&&Math.abs(dx)>Math.abs(dy)*1.3){skipClick=true;setTimeout(()=>{skipClick=false;},400);show(cur.i+(dx<0?1:-1),dx<0?1:-1);}
 else if(d.mv||Math.abs(dy)>10){skipClick=true;setTimeout(()=>{skipClick=false;},400);}
}
