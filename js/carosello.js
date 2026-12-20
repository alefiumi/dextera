/* v0.229.0 (Corso Standard ABA, fase 5): carosello «Leggi e guarda». Riutilizzabile in ogni galassia: riceve le schede di un satellite
   ({titolo, testo, lunga}) e le mostra una alla volta in una finestra a tutto schermo sul telefono. Una idea per scheda; barra di
   avanzamento e «4 di 9»; tocco sulla metà destra o sinistra, swipe, frecce e tasti (← → Inizio Fine), indice per saltare. Una scheda
   «lunga» scorre dentro senza spezzarsi. L'ultima scheda è la chiusura: registrazione della lezione (se c'è) e «Inizia il passo 1».
   Arrivati in fondo chiama fine() (chi apre il carosello segna «visto»). Nessun XP. Senza dipendenze dall'app: tutto passa dalle opzioni.
   Accessibilità: testo in rem (o con il carattere di sistema di iPhone, che segue le dimensioni scelte nelle Impostazioni), niente
   animazioni con «riduci movimento», aria-roledescription «carosello» e «scheda», «4 di 9» come nome della scheda, fuoco sul titolo a
   ogni cambio.
   v0.231.0 (fase 7): una scheda può essere un video ({tipo:'video', titolo, video, sottotitoli, domanda}): chi apre il carosello dà con
   opt.video(scheda) lo stato del video ({stato:'ok'|'rete'|'chiuso'|'manca', yt, minuti, verificato, visto_il}). Il lettore di YouTube
   (youtube-nocookie.com) si carica solo al tocco su «Guarda il video» (nessuna richiesta a YouTube prima: regola dei cookie del 17/12/2026),
   senza avvio automatico (si avvia con ▶ nel lettore) e con i sottotitoli accesi (cc_load_policy); cambiando scheda o chiudendo il lettore
   si ferma e si toglie. Mai avanzamento automatico. Dopo un video con la domanda, una scheda in più con la domanda: la risposta chiama
   opt.risposta(scheda, giusta) (XP e conteggi li dà chi apre il carosello; guardare il video non dà niente). */
import {traccia} from './eventi.js';
import {esc,md} from './studia-testo.js';
import {tipoD,sondHtml,risultatoS,MAX_APERTA} from './sondaggio.js'; // v0.241.0: Likert e aperte
import {autoHtml} from './mente.js'; // v0.274.0: «Ricostruisci a mente»

let dlg=null,cur=null,opener=null;
const nTot=()=>cur.sl.length+1; // le schede (con video e domande) più la chiusura
const MIS={piccolo:1,grande:1};

/* opt: {titolo (nome del satellite), kick, schede:[{titolo,testo,lunga,misura}] (misura: 'piccolo' | 'medio' | 'grande', v0.230.0), nota (es. «da verificare»), registrazione:{testo, url, nota},
   avvio:{testo, ok, nota} (pulsante finale), onAvvio(), fine() (arrivati in fondo, una volta), close(),
   v0.231.0: video(scheda) → stato del video, risposta(scheda, giusta) → XP dati (numero),
   v0.274.0: mente (true = «Ricostruisci a mente»: di ogni scheda di testo prima solo il titolo, «Mostra la scheda», poi «Ci eri riuscito?»),
   autoval(scheda, n, esito) → chiamata alla prima autovalutazione di ogni scheda (n da 1; esito 'si' | 'parte' | 'no'; niente XP) } */
// le schede da mostrare: dopo ogni video sbloccato con la domanda, la scheda della domanda (opzioni mescolate una volta)
function slides(opt){
 const out=[];
 for(const z of opt.schede){
  if(z&&z.tipo==='video'){const v=(opt.video&&opt.video(z))||{stato:'manca'};out.push({k:'video',z,v});
   const d=z.domanda,t=tipoD(d);if(t&&v.stato!=='chiuso'&&v.stato!=='manca')out.push({k:'domanda',z,t,ord:t==='scelta'?mescola(d.o.map((_,i)=>i)):null,ans:null,xp:0});}
  // v0.241.0: domanda come scheda a sé (scelta, Likert o aperta), senza XP
  else if(z&&z.tipo==='domanda'){const t=tipoD(z.domanda);if(t)out.push({k:'domanda',z,t,solo:true,n:opt.schede.indexOf(z)+1,ord:t==='scelta'?mescola(z.domanda.o.map((_,i)=>i)):null,ans:null,xp:0});}
  else out.push({k:'testo',z});
 }
 return out;
}
const mescola=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const titoloDi=x=>x.k==='video'?'🎬 '+x.z.titolo:x.k==='domanda'?(x.solo?'💬 '+x.z.titolo:'❓ Domanda sul video'):x.z.titolo;
export function openCarosello(opt){
 if(!opt||!(opt.schede||[]).length)return false;
 if(!dlg){dlg=document.createElement('dialog');dlg.className='cardlg';dlg.setAttribute('aria-labelledby','car-t');document.body.appendChild(dlg);
  dlg.addEventListener('click',onClick);dlg.addEventListener('keydown',onKey);dlg.addEventListener('close',()=>{if(!dlg.open)finish();});
  dlg.addEventListener('pointerdown',onDown);dlg.addEventListener('pointermove',onMove);dlg.addEventListener('pointerup',onUp);dlg.addEventListener('pointercancel',()=>{drag=null;});}
 if(cur&&!dlg.open)finish();
 opener=document.activeElement;const sl=slides(opt);cur={...opt,sl,i:Math.max(0,Math.min(opt.inizio|0,sl.length)),idx:false,fatto:false,go:false};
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
  <ol class="caridx" id="car-idx" hidden>${cur.sl.map((x,i)=>`<li><button data-c="vai" data-i="${i}">${i+1}. ${esc(titoloDi(x))}</button></li>`).join('')}<li><button data-c="vai" data-i="${cur.sl.length}">${nTot()}. Fine e lezione</button></li></ol>
  <div class="carv"></div>
  <div class="carf"><button class="btn alt carp" data-c="prev">‹ Indietro</button><button class="btn carx" data-c="next">Avanti ›</button></div>
  <p class="sr" aria-live="polite" id="car-live"></p></div>`;
}
function slideHtml(i){
 const n=nTot(),lab=`${i+1} di ${n}`;
 if(i<cur.sl.length&&cur.sl[i].k==='video')return videoHtml(cur.sl[i],lab);
 if(i<cur.sl.length&&cur.sl[i].k==='domanda')return domandaHtml(cur.sl[i],lab);
 if(i<cur.sl.length){const z=cur.sl[i].z;
  const ms=MIS[z.misura]?' m-'+z.misura:''; // v0.230.0: misura del carattere scelta nell'editor delle schede (medio = come prima)
  const x=cur.sl[i];
  if(cur.mente&&!x.mv)return `<section class="cars carmente" role="group" aria-roledescription="scheda" aria-label="${lab}">
   <h3 tabindex="-1">${esc(z.titolo)}</h3><p class="carmq">🧠 <b>Prova a ricostruirla a mente</b>: che cosa diceva questa scheda? Dilla a te stesso, o scrivila su un foglio, prima di guardare.</p>
   <button type="button" class="btn" data-c="mostra">Mostra la scheda</button></section>`;
  return `<section class="cars${z.lunga?' lunga':''}${ms}" role="group" aria-roledescription="scheda" aria-label="${lab}">
   <h3 tabindex="-1">${esc(z.titolo)}</h3><div class="carb">${md(z.testo)}</div>${cur.mente?autoHtml('data-c',x.au||null,'Ci eri riuscito?'):''}${z.lunga?'<p class="mut carlg" aria-hidden="true">↕ Scheda lunga: scorri per leggerla tutta</p>':''}</section>`;}
 const r=cur.registrazione,a=cur.avvio;
 return `<section class="cars carend" role="group" aria-roledescription="scheda" aria-label="${lab}">
  <h3 tabindex="-1">${cur.mente?'✅ Hai ripassato tutte le schede':'✅ Hai letto tutte le schede'}</h3>
  ${cur.mente?`<p>${(()=>{const t=cur.sl.filter(x=>x.k==='testo'),r=t.filter(x=>x.au==='si').length,p=t.filter(x=>x.au==='parte').length;return `Ricostruite a mente: ${r} su ${t.length}${p?`, ${p} in parte`:''}.`;})()}</p>`:''}
  <p>${cur.sl.length} schede${cur.sl.some(x=>x.k==='video')?' e video':''} lette${cur.nota?` · <span class="mut">${esc(cur.nota)}</span>`:''}.</p>
  ${r?`<div class="carreg"><p><b>🎬 ${esc(r.testo||'Registrazione della lezione')}</b></p>${r.url?`<a class="btn alt" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">Guarda la registrazione <span aria-hidden="true">↗</span><span class="sr"> (si apre fuori dall'app)</span></a>`:`<p class="mut">${esc(r.nota||'Arriva qui dopo la lezione dal vivo.')}</p>`}</div>`:''}
  ${a?(a.ok?`<button class="btn acc" data-c="avvio">${esc(a.testo||'Inizia il passo 1')}</button>`:`<p class="mut">${esc(a.nota||'')}</p>`):''}
  <button class="btn alt" data-c="x">Chiudi</button></section>`;
}
const ridotto=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
// v0.237.0: scheda lasciata → evento «visto» con il tempo (oltre 1 s); oggetto = satellite#numero della scheda
function lasciata(){const c=cur;if(!c||c.ti==null)return;const ms=Date.now()-c.t0,x=c.sl?.[c.ti];c.ti=null;if(ms<1000||!x)return;
 traccia({verbo:'visto',attivita:'scheda',oggetto:(c.sat||c.titolo||'')+'#'+(c.ti0+1),satellite:c.sat||null,risultato:{ms,tipo:x.k,titolo:String(x.z?.titolo||x.k||'').slice(0,120),n:c.ti0+1,di:nTot()}});}
function show(i,dir,first){
 const n=nTot();i=Math.max(0,Math.min(n-1,i));lasciata();cur.ti=i;cur.ti0=i;cur.t0=Date.now();cur.i=i;
 const v=dlg.querySelector('.carv');ferma();v.innerHTML=slideHtml(i);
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
 const c=cur;if(!c)return;ferma();lasciata();
 traccia({verbo:c.fatto?'finito':'saltato',attivita:'scheda',oggetto:c.sat||c.titolo||null,satellite:c.sat||null,risultato:{fino_a:(c.i|0)+1,di:nTot(),in_fondo:!!c.fatto}}); // v0.237.0
 cur=null;drag=null;dlg.innerHTML='';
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
  else if(a==='yt')guarda(b);
  else if(a==='ans')rispondi(+b.dataset.k);
  else if(a==='lk')rispondiS(+b.dataset.k);
  else if(a==='op')rispondiS(dlg.querySelector('.carta')?.value);
  else if(a==='mostra')mostra();
  else if(a==='mau')autoval(b.dataset.k);
  return;}
 // tocco sulla scheda (non su un link o un pulsante): metà destra avanti, metà sinistra indietro
 const s=e.target.closest('.cars');if(!s||e.target.closest('a,button,input,summary,textarea,fieldset'))return;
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
function onDown(e){if(!cur||e.button>0||!e.target.closest('.carv')||e.target.closest('a,button,textarea'))return;drag={x:e.clientX,y:e.clientY,id:e.pointerId,mv:false};}
function onMove(e){if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)>10&&Math.abs(dx)>Math.abs(dy))drag.mv=true;}
function onUp(e){
 if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y,d=drag;drag=null;
 if(Math.abs(dx)>=50&&Math.abs(dx)>Math.abs(dy)*1.3){skipClick=true;setTimeout(()=>{skipClick=false;},400);show(cur.i+(dx<0?1:-1),dx<0?1:-1);}
 else if(d.mv||Math.abs(dy)>10){skipClick=true;setTimeout(()=>{skipClick=false;},400);}
}

/* ---------- v0.274.0: «Ricostruisci a mente» ---------- */
// mostra il testo della scheda dopo il tentativo a mente (il tempo passato a mente va nel registro con l'autovalutazione)
function mostra(){const x=cur.sl[cur.i];if(!x||x.k!=='testo'||x.mv)return;x.mv=true;x.tm=Date.now()-(cur.t0||Date.now());
 const v=dlg.querySelector('.carv');v.innerHTML=slideHtml(cur.i);v.querySelector('.carb')?.setAttribute('tabindex','-1');v.querySelector('.carb')?.focus({preventScroll:true});}
function autoval(k){
 const x=cur.sl[cur.i];if(!x||x.k!=='testo'||!x.mv)return;const prima=x.au;x.au=k;
 if(!prima){const n=cur.schede.indexOf(x.z)+1;traccia({verbo:'risposto',attivita:'mente',oggetto:(cur.sat||cur.titolo||'')+'#'+n,satellite:cur.sat||null,risultato:{autovalutazione:k,ms_a_mente:x.tm??null,titolo:String(x.z.titolo||'').slice(0,120)}});
  try{cur.autoval?.(x.z,n,k);}catch(e){}}
 const v=dlg.querySelector('.carv'),sc=v.firstElementChild?.scrollTop||0;v.innerHTML=slideHtml(cur.i);if(v.firstElementChild)v.firstElementChild.scrollTop=sc;
 v.querySelector(`[data-c="mau"][data-k="${k}"]`)?.focus({preventScroll:true});
}

/* ---------- v0.231.0: video e domanda sul video ---------- */
const MIN=m=>m?` · ${Number(m).toLocaleString('it')} min`:'';
const dataIt=s=>{const d=new Date(s);return isNaN(d)?'':d.toLocaleDateString('it',{day:'numeric',month:'long',year:'numeric'});};
function videoHtml(x,lab){
 const z=x.z,v=x.v||{},st=v.stato;
 const tag=st==='ok'||st==='rete'?`<p class="vtag${v.verificato?' ok':''}">${v.verificato?'✔ Verificato da un docente il '+esc(dataIt(v.visto_il)):'Da verificare: non ancora controllato da un docente'}</p>`:'';
 let corpo;
 if(st==='ok')corpo=`<div class="carvid" data-yt="${esc(v.yt)}" data-cc="${esc(/^[a-z]{2}$/.test(z.sottotitoli||'')?z.sottotitoli:'it')}"><button type="button" class="stplay" data-c="yt"><span aria-hidden="true">▶</span>Guarda il video</button></div>
  <p class="small mut">Il video si apre con il lettore di YouTube (Google) in modalità privacy avanzata, con i sottotitoli: dopo il tocco YouTube riceve il tuo indirizzo IP e può salvare dati sul dispositivo, come spiega l'<a href="privacy.html" target="_blank" rel="noopener">informativa</a>. Si avvia con ▶ nel lettore.</p>`;
 else if(st==='rete')corpo=`<p class="stoff">📶 Serve la connessione per guardare il video.</p>`;
 else if(st==='chiuso')corpo=`<p class="stlock">🔒 Video riservato: si vede con l'accesso a questo sistema.</p>`;
 else corpo=`<p class="mut">Il video non è ancora disponibile.</p>`;
 return `<section class="cars carv-s" role="group" aria-roledescription="scheda" aria-label="${lab}">
  <h3 tabindex="-1">🎬 ${esc(z.titolo)}</h3><p class="mut small">Video${MIN(v.minuti)}${z.domanda&&st!=='chiuso'&&st!=='manca'?' · poi una domanda':''}</p>${tag}${corpo}</section>`;
}
function domandaHtml(x,lab){
 const d=x.z.domanda,fatto=x.ans!==null,ok=x.ans===0;
 const h=x.solo?'💬 '+esc(x.z.titolo):'❓ Domanda sul video';
 if(x.t!=='scelta')return `<section class="cars carq" role="group" aria-roledescription="scheda" aria-label="${lab}">
  <h3 tabindex="-1">${h}</h3><p class="carqd">${esc(d.d)}</p>${sondHtml(d,x.ans,'data-c')}</section>`;
 const L='ABCDE';
 return `<section class="cars carq" role="group" aria-roledescription="scheda" aria-label="${lab}">
  <h3 tabindex="-1">${h}</h3><p class="carqd">${esc(d.d)}</p>
  <div class="carqo">${x.ord.map((k,n)=>{const cls=fatto?(k===0?' ok':k===x.ans?' ko':''):'';
   return `<button type="button" class="btn alt carqb${cls}" data-c="ans" data-k="${k}"${fatto?' disabled':''}><b aria-hidden="true">${L[n]}</b> ${esc(d.o[k])}${fatto&&k===0?'<span class="sr"> (risposta giusta)</span>':''}${fatto&&k===x.ans&&k!==0?'<span class="sr"> (la tua risposta)</span>':''}</button>`;}).join('')}</div>
  <div class="carqf" role="status">${fatto?`<p class="carqe ${ok?'ok':'ko'}"><b>${ok?'✅ Giusto!':'❌ Non è questa.'}</b>${x.xp?` +${x.xp} XP`:''}${ok?'':` La risposta giusta è «${esc(d.o[0])}».`}</p>${d.x?`<p>${esc(d.x)}</p>`:''}`:''}</div></section>`;
}
function guarda(b){
 const box=b.closest('.carvid');if(!box)return;
 const id=box.dataset.yt,cc=box.dataset.cc||'it';if(!/^[A-Za-z0-9_-]{11}$/.test(id||''))return;
 {const x=cur?.sl?.[cur.i];traccia({verbo:'aperto',attivita:'video',oggetto:'video:'+(x?.z?.video??''),satellite:cur?.sat||null});} // v0.237.0
 const t=box.closest('.cars')?.querySelector('h3')?.textContent||'Video';
 // niente autoplay: il lettore si carica al tocco e il video parte con ▶ nel lettore; sottotitoli accesi nella lingua della scheda
 box.innerHTML=`<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?rel=0&amp;modestbranding=1&amp;playsinline=1&amp;cc_load_policy=1&amp;cc_lang_pref=${cc}&amp;hl=it&amp;enablejsapi=1" title="${esc(t)}" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
 box.querySelector('iframe')?.focus();
}
// ferma il video della scheda che si lascia (pausa con l'API del lettore, poi si toglie: così non continua a suonare)
function ferma(){
 const f=dlg&&dlg.querySelector('.carvid iframe');if(!f)return;
 try{f.contentWindow?.postMessage(JSON.stringify({event:'command',func:'pauseVideo',args:[]}),'https://www.youtube-nocookie.com');}catch(e){}
 f.remove();
}
const dove=x=>x.solo?{attivita:'scheda',oggetto:(cur.sat||cur.titolo||'')+'#'+x.n}:{attivita:'video',oggetto:'video:'+x.z?.video};
// v0.241.0: Likert (k = 1–5) e aperta (k = testo): nel registro, niente XP
function rispondiS(k){
 const x=cur.sl[cur.i];if(!x||x.k!=='domanda'||x.t==='scelta'||x.ans!==null)return;
 if(x.t==='aperta'){k=String(k||'').trim().slice(0,MAX_APERTA);if(!k){dlg.querySelector('.carta')?.focus();return;}}
 x.ans=k;traccia({verbo:x.t==='aperta'?'scritto':'risposto',...dove(x),satellite:cur.sat||null,risultato:risultatoS(x.z.domanda,k,Date.now()-(cur.t0||Date.now()))});
 const v=dlg.querySelector('.carv');v.innerHTML=slideHtml(cur.i);
 const f=v.querySelector('.carqf');if(f)f.setAttribute('tabindex','-1'),f.focus({preventScroll:true});
}
function rispondi(k){
 const x=cur.sl[cur.i];if(!x||x.k!=='domanda'||x.t!=='scelta'||x.ans!==null)return;
 x.ans=k;{const d=x.z?.domanda||{};traccia({verbo:'risposto',...dove(x),satellite:cur.sat||null,
  risultato:{tipo:'scelta',domanda:String(d.d||'').slice(0,300),risposta:k,testo:String((d.o||[])[k]??'').slice(0,200),opzioni:x.ord,giusta:k===0,ms:Date.now()-(cur.t0||Date.now())}});}let xp=0;if(!x.solo)try{xp=+cur.risposta?.(x.z,k===0)||0;}catch(e){}x.xp=xp;
 const v=dlg.querySelector('.carv');v.innerHTML=slideHtml(cur.i);
 const f=v.querySelector('.carqf');if(f)f.setAttribute('tabindex','-1'),f.focus({preventScroll:true});
}
