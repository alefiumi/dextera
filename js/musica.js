/* Musica e suoni (v0.115.0). Due raccolte di brani: «da studio» (Percorso, Atlante, Profilo) e «da gioco» (Palestra e Flotta);
   per ognuna si sceglie il brano (o nessuna musica) e l'ordine: in sequenza, ripeti il brano, casuale. Volume della musica e dei
   suoni a parte; suoni brevi per la risposta giusta e sbagliata (evento `dextera-risposta`, mandato da `ding()` di util.js).
   Pulsante 🎵 nell'intestazione con la tendina delle scelte (#mpop, come quella delle notifiche).
   - Le scelte restano su questo dispositivo (`dextera-musica`, solo comodità).
   - I brani (circa 3 MB l'uno) si scaricano la prima volta che servono e si salvano nella cache `dextera-audio-1` (letta e scritta
     solo da qui; il service worker non la tocca): poi si ascoltano anche offline. «Salva tutti per offline» li scarica tutti.
     I due suoni delle risposte sono nella copia dell'app (APP_FILES).
   - Il volume passa da Web Audio (GainNode): su iPhone `audio.volume` non si può cambiare. Il browser lascia partire l'audio solo
     dopo un tocco: al primo tocco si crea l'AudioContext e si «sblocca» ogni lettore con un attimo di silenzio; se un brano non
     parte (non era ancora scaricato) si riprova al tocco successivo.
   - In secondo piano la musica si ferma e riprende al ritorno. */
import {$,toast} from './util.js';
import {NOMI} from './nomi.js';

const KEY='dextera-musica',CACHE='dextera-audio-1';
export const BRANI={
 studio:[{id:'pioggia',n:'Steady Rain',f:'audio/studio-pioggia.m4a'},{id:'deep',n:'Deep Focus Pad',f:'audio/studio-deep-focus.m4a'},
  {id:'vinile',n:'Vinyl Warmth',f:'audio/studio-vinile.m4a'},{id:'gentle',n:'Gentle Focus',f:'audio/studio-gentle-focus.m4a'}],
 gioco:[{id:'timer',n:'Focus Timer',f:'audio/gioco-focus-timer.m4a'},{id:'clicks',n:'Curious Clicks',f:'audio/gioco-curious-clicks.m4a'},
  {id:'groove',n:'Friendly Groove',f:'audio/gioco-friendly-groove.m4a'}]
};
const SUONI={ok:'audio/suono-giusta.m4a',ko:'audio/suono-errore.m4a'};
const MODI={studio:{t:'Musica da studio',ic:'📚',dove:`Universo, ${NOMI.atlante} e Profilo`},gioco:{t:'Musica da gioco',ic:'🎮',dove:'Palestra e Flotta'}};
const ORDINI=[['seq','In sequenza'],['loop','Ripeti il brano'],['rnd','Casuale']];
const DEF={studio:{b:'pioggia',o:'seq'},gioco:{b:'timer',o:'seq'},vol:40,suoni:true,vs:70};

let C=load();
function load(){
 let v={};try{v=JSON.parse(localStorage.getItem(KEY)||'{}')||{};}catch(e){}
 const m=k=>{const o=Object.assign({},DEF[k],v[k]||{});if(o.b!=='no'&&!BRANI[k].some(x=>x.id===o.b))o.b=DEF[k].b;if(!ORDINI.some(x=>x[0]===o.o))o.o='seq';return o;};
 const n=(x,d)=>Number.isFinite(+x)?Math.max(0,Math.min(100,Math.round(+x))):d;
 return {studio:m('studio'),gioco:m('gioco'),vol:n(v.vol,DEF.vol),suoni:v.suoni!==false,vs:n(v.vs,DEF.vs)};
}
function store(){try{localStorage.setItem(KEY,JSON.stringify(C));}catch(e){}try{dispatchEvent(new Event('dextera-musica'));}catch(e){}} // le Impostazioni ridisegnano il riassunto

/* ---------- audio ---------- */
let ctx=null,mg=null,sg=null,mode='studio',paused=false,hidden=false,unlocked=false;
// Volume del lettore: sul computer e su Android si cambia direttamente (la musica non passa da Web Audio, che costa CPU);
// su iPhone è fisso, quindi lì la musica passa da Web Audio per poterne cambiare il volume.
const VOLRO=(()=>{try{const a=new Audio();a.volume=.5;return Math.abs(a.volume-.5)>.01;}catch(e){return true;}})();
let zt=0; // attesa prima di sospendere Web Audio quando non suona niente
const P={}; // per modo: {el, g (gain), i (indice del brano), url, busy}
const buf={}; // suoni decodificati
const blobs={}; // file → blob url già pronto
function player(m){
 if(P[m])return P[m];
 const el=new Audio();el.preload='auto';el.setAttribute('playsinline','');
 const p=P[m]={el,g:null,i:-1,url:'',busy:false};
 el.addEventListener('ended',()=>{if(C[m].o!=='loop')next(m,true);});
 if(ctx&&VOLRO&&ctx.createMediaElementSource){try{const s=ctx.createMediaElementSource(el);p.g=ctx.createGain();p.g.gain.value=0;s.connect(p.g).connect(mg);}catch(e){}}
 return p;
}
// un attimo di silenzio (wav di 0,05 s fatto qui): con un tocco «sblocca» il lettore, così dopo può partire anche senza tocco
let SIL='';
function silence(){
 if(SIL)return SIL;const n=2205,b=new ArrayBuffer(44+n*2),d=new DataView(b),w=(o,s)=>[...s].forEach((c,i)=>d.setUint8(o+i,c.charCodeAt(0)));
 w(0,'RIFF');d.setUint32(4,36+n*2,true);w(8,'WAVE');w(12,'fmt ');d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);
 d.setUint32(24,44100,true);d.setUint32(28,88200,true);d.setUint16(32,2,true);d.setUint16(34,16,true);w(36,'data');d.setUint32(40,n*2,true);
 return SIL=URL.createObjectURL(new Blob([b],{type:'audio/wav'}));
}
async function getFile(f,save=true){
 let r=null;
 try{const c=await caches.open(CACHE);r=await c.match(f);if(!r){const n=await fetch(f);if(!n.ok)throw new Error(n.status);if(save)await c.put(f,n.clone());r=n;}}
 catch(e){try{const n=await fetch(f);if(n.ok)r=n;}catch(x){}}
 return r;
}
async function blobUrl(f){
 if(blobs[f])return blobs[f];
 const r=await getFile(f);if(!r)return '';
 return blobs[f]=URL.createObjectURL(await r.blob());
}
function vol(){if(mg)mg.gain.value=(C.vol/100)**1.6;if(sg)sg.gain.value=(C.vs/100)**1.6;for(const m in P)if(!P[m].g)P[m].el.volume=Math.min(1,(C.vol/100)**1.6);}
function fade(p,to,s=.5){if(!p.g){p.el.volume=Math.min(1,(C.vol/100)**1.6)*(to>0?1:0);return;}const g=p.g.gain,t=ctx.currentTime;g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(to,t+s);}
const idx=(m,id)=>Math.max(0,BRANI[m].findIndex(x=>x.id===id));
const on=m=>C[m].b!=='no';
// sceglie il brano successivo (fine del brano o ⏭)
function next(m,auto){
 const L=BRANI[m],p=player(m),o=C[m].o;
 if(o==='rnd'&&L.length>1){let j;do j=Math.floor(Math.random()*L.length);while(j===p.i);p.i=j;}
 else p.i=(p.i+1)%L.length;
 load1(m,true);if(!auto)renderMus();
}
// carica il brano p.i del modo e, se è il modo in corso, lo fa partire
async function load1(m,go){
 const p=player(m),b=BRANI[m][p.i];if(!b)return;
 p.busy=true;const u=await blobUrl(b.f);p.busy=false;
 if(BRANI[m][p.i]!==b)return; // nel frattempo è cambiato
 if(!u){if(m===mode)renderMus();return;}
 if(p.url!==u){p.url=u;p.el.src=u;p.el.loop=C[m].o==='loop';}
 if(go)play();
}
// fa suonare il modo in corso e ferma l'altro
function play(){
 for(const m in P)if(m!==mode&&!P[m].el.paused){const p=P[m];fade(p,0,.6);setTimeout(()=>{if(m!==mode)p.el.pause();},p.g?650:0);}
 if(!ctx||paused||hidden||!on(mode)){const p=P[mode];if(p&&!p.el.paused){fade(p,0,.4);setTimeout(()=>{if(paused||hidden||!on(mode)||!ctx)p.el.pause();},p.g?450:0);}btn();idle();return;}
 const p=player(mode);
 if(p.i<0){p.i=idx(mode,C[mode].b);}
 if(!p.url||p.url===SIL){if(!p.busy)load1(mode,true);btn();return;}
 p.el.loop=C[mode].o==='loop';
 const r=p.el.play();
 if(r&&r.then)r.then(()=>{fade(p,1,.8);btn();idle();}).catch(()=>btn());else fade(p,1,.8); // rifiutato: riparte al prossimo tocco (gesture)
 if(ctx.state!=='running'&&ctx.resume)ctx.resume().catch(()=>{}); // su iPhone anche «interrupted»
 btn();
}
// Web Audio sospeso quando non serve (musica ferma o fuori da Web Audio, nessun suono in corso): niente lavoro di fondo
const graphOn=()=>Object.values(P).some(p=>p.g&&!p.el.paused);
function idle(ms=1500){
 clearTimeout(zt);zt=setTimeout(()=>{if(ctx&&ctx.suspend&&ctx.state==='running'&&!graphOn())ctx.suspend().catch(()=>{});},ms);
}
// Tocco (touchend, click, pointerup, tasto: su iPhone solo questi valgono come gesto; pointerdown e touchstart no).
// Il primo crea Web Audio, carica i suoni e «sblocca» i lettori; ogni tocco riavvia il contesto se è fermo e fa
// partire la musica se dovrebbe suonare e non suona (un play() rifiutato fuori da un gesto si riprova qui).
function gesture(){
 try{const s=navigator.audioSession;if(s&&s.type!=='playback')s.type='playback';}catch(e){} // suona anche con l'iPhone in silenzioso
 if(!ctx){
  const AC=window.AudioContext||window.webkitAudioContext;
  try{if(AC){ctx=new AC({latencyHint:'playback'});mg=ctx.createGain();sg=ctx.createGain();mg.connect(ctx.destination);sg.connect(ctx.destination);}}catch(e){ctx=null;}
  if(!ctx)ctx={currentTime:0,state:'running',resume:()=>Promise.resolve()}; // senza Web Audio: volume sul lettore, niente suoni
  for(const m of Object.keys(BRANI)){const p=player(m);if(!p.url){p.el.src=silence();p.url=SIL;const r=p.el.play();if(r&&r.then)r.then(()=>{if(p.url===SIL)p.el.pause();}).catch(()=>{});}}
  vol();loadSfx();unlocked=true;
 }
 if(ctx.state!=='running'&&ctx.resume)ctx.resume().catch(()=>{});
 if(paused||hidden||!on(mode))return;
 const p=player(mode);if(p.el.paused||p.url===SIL)play();
}
async function loadSfx(){
 if(!ctx||!ctx.decodeAudioData)return;
 for(const k in SUONI){if(buf[k])continue;try{const r=await fetch(SUONI[k]);if(!r.ok)continue;const ab=await r.arrayBuffer();
  buf[k]=await new Promise((ok,ko)=>{const x=ctx.decodeAudioData(ab,ok,ko);if(x&&x.then)x.then(ok,ko);}).catch(()=>null);}catch(e){}}
}
export function sfx(ok){
 if(!C.suoni||!ctx||!ctx.createBufferSource)return;
 const b=buf[ok?'ok':'ko'];if(!b)return;
 if(ctx.state!=='running'&&ctx.resume)ctx.resume().catch(()=>{});
 try{const s=ctx.createBufferSource();s.buffer=b;s.connect(sg);s.start();idle(b.duration*1000+1500);
  // la musica si abbassa un attimo sotto il suono
  const q=P[mode];if(q&&!q.g&&!q.el.paused){const v=Math.min(1,(C.vol/100)**1.6);q.el.volume=v*.45;setTimeout(()=>{if(!q.g)q.el.volume=Math.min(1,(C.vol/100)**1.6);},b.duration*1000+200);}
  if(mg){const g=mg.gain,t=ctx.currentTime,v=(C.vol/100)**1.6;g.cancelScheduledValues(t);g.setValueAtTime(v*.45,t);g.linearRampToValueAtTime(v*.45,t+b.duration*.8);g.linearRampToValueAtTime(v,t+b.duration+.3);}
 }catch(e){}
}
// scheda aperta → modo della musica
export function setMusicTab(t){
 const m=t==='play'||t==='soc'?'gioco':'studio';if(m===mode)return;
 mode=m;if(unlocked)play();renderMus();
}

/* ---------- pulsante e tendina ---------- */
const pop=()=>$('mpop');
const isOpen=()=>!!pop()&&!pop().hidden;
function btn(){
 const b=$('mus');if(!b)return;
 const p=P[mode],sounding=p&&!p.el.paused&&on(mode)&&!paused;
 const off=!on(mode)||paused;
 b.querySelector('span').textContent=off?(C.suoni?'🎵':'🔇'):'🎵';
 b.classList.toggle('off',off);b.classList.toggle('play',!!sounding);
 b.setAttribute('aria-label','Musica e suoni'+(off?', musica spenta':sounding?', in ascolto: '+(BRANI[mode][p.i]?.n||''):''));
}
let saved=null; // file dei brani salvati per offline
async function countSaved(){try{const c=await caches.open(CACHE);saved=new Set((await c.keys()).map(r=>new URL(r.url).pathname.split('/').slice(-2).join('/')));}catch(e){saved=new Set();}renderMus();}
const isSaved=f=>!!saved&&saved.has(f);
let saving=false;
function modeHtml(m){
 const M=MODI[m],c=C[m],p=P[m],cur=m===mode;
 const now=p&&p.i>=0&&on(m)?BRANI[m][p.i]:null;
 const radio=(id,label,extra='')=>`<label class="mopt${c.b===id?' on':''}"><input type="radio" name="mb-${m}" value="${id}" data-mu="b" data-m="${m}"${c.b===id?' checked':''}><span class="mtx">${label}</span>${extra}</label>`;
 return `<section class="mmode m-${m}${cur?' cur':''}" aria-labelledby="mh-${m}">
  <div class="mmh"><span class="mic" aria-hidden="true">${M.ic}</span><div><h3 id="mh-${m}">${M.t}</h3><small>${M.dove}${cur?' · <b>ora</b>':''}</small></div></div>
  <fieldset class="mlist"><legend class="sr">Brano della ${M.t.toLowerCase()}</legend>
   ${BRANI[m].map(b=>radio(b.id,b.n,`${now===b&&cur&&!paused&&p&&!p.el.paused?'<span class="meq" aria-label="in ascolto"><i></i><i></i><i></i></span>':now===b?'<span class="mnow">in coda</span>':''}${isSaved(b.f)?'<span class="msv" title="Salvato per offline" aria-label="salvato per offline">✓</span>':''}`)).join('')}
   ${radio('no','Nessuna musica')}
  </fieldset>
  <div class="seg3 mord" role="group" aria-label="Ordine dei brani della ${M.t.toLowerCase()}">${ORDINI.map(([k,t])=>`<button type="button" data-mu="o" data-m="${m}" data-v="${k}" aria-pressed="${c.o===k}"${on(m)?'':' disabled'}>${t}</button>`).join('')}</div>
 </section>`;
}
export function renderMus(){
 const el=pop();btn();if(!el||el.hidden)return;
 const p=P[mode],b=p&&p.i>=0?BRANI[mode][p.i]:null,playing=p&&!p.el.paused&&!paused&&on(mode);
 const status=!on(mode)?'Musica spenta qui':paused?'In pausa':!unlocked?'Parte al primo tocco':playing?'In ascolto: '+b.n:p&&p.busy?'Carico il brano…':b?'Pronto: '+b.n:'';
 const sc=el.querySelector('.mbody')?.scrollTop||0,ae=document.activeElement;
 // il fuoco resta sullo stesso controllo dopo il ridisegno
 const fk=ae&&el.contains(ae)?(ae.classList.contains('nclose')?'.nclose':ae.dataset.mu?`[data-mu="${ae.dataset.mu}"]`+(ae.dataset.m?`[data-m="${ae.dataset.m}"]`:'')+(ae.dataset.v?`[data-v="${ae.dataset.v}"]`:'')+(ae.type==='radio'?`[value="${ae.value}"]`:''):''):'';
 const nSaved=saved?Object.values(BRANI).flat().filter(x=>isSaved(x.f)).length:0,nAll=Object.values(BRANI).flat().length;
 el.innerHTML=`<div class="nhead"><div><h2 id="mpop-h">Musica e suoni</h2><small role="status">${status}</small></div><button class="nclose" data-mu="close" aria-label="Chiudi la tendina della musica">✕</button></div>
  <div class="mctl"><button type="button" class="btn alt" data-mu="pause"${on(mode)?'':' disabled'}>${paused?'▶ Riprendi':'⏸ Pausa'}</button><button type="button" class="btn alt" data-mu="next"${on(mode)&&C[mode].o!=='loop'?'':' disabled'}>⏭ Successivo</button></div>
  <div class="mbody">
   ${modeHtml('studio')}${modeHtml('gioco')}
   <section class="mmode mvol"><div class="mmh"><span class="mic" aria-hidden="true">🔊</span><div><h3>Volume</h3></div></div>
    <label class="mrng"><span>Musica <b>${C.vol}%</b></span><input type="range" min="0" max="100" step="5" value="${C.vol}" data-mu="vol" aria-valuetext="${C.vol} per cento"></label>
    <label class="msw"><input type="checkbox" data-mu="suoni"${C.suoni?' checked':''}><span>Suoni delle risposte (giusta e sbagliata)</span></label>
    <label class="mrng"><span>Suoni <b>${C.vs}%</b></span><input type="range" min="0" max="100" step="5" value="${C.vs}" data-mu="vs" aria-valuetext="${C.vs} per cento"${C.suoni?'':' disabled'}></label>
    <div class="mtry"><button type="button" class="btn alt" data-mu="try" data-v="1"${C.suoni?'':' disabled'}>✅ Prova giusta</button><button type="button" class="btn alt" data-mu="try" data-v="0"${C.suoni?'':' disabled'}>❌ Prova sbagliata</button></div>
   </section>
   <section class="mmode moff"><div class="mmh"><span class="mic" aria-hidden="true">📶</span><div><h3>Offline</h3><small>Brani salvati su questo dispositivo: ${nSaved} di ${nAll}</small></div></div>
    ${nSaved<nAll?`<button type="button" class="btn alt wide" data-mu="save"${saving?' disabled':''}>${saving?'Salvo i brani…':'Salva tutti per offline (circa 21 MB)'}</button>`:'<p class="small mut">Tutti i brani si ascoltano anche senza connessione.</p>'}
    <p class="small mut">Ogni brano si salva anche la prima volta che lo ascolti. Le scelte restano su questo dispositivo.</p>
   </section>
  </div>`;
 const bd=el.querySelector('.mbody');if(bd)bd.scrollTop=sc;
 if(fk)el.querySelector(fk)?.focus({preventScroll:true});
}
function place(){const p=pop(),h=document.querySelector('header');if(p&&h)p.style.top=Math.round(h.getBoundingClientRect().bottom)+'px';}
export function openMus(){
 const p=pop();if(!p)return;place();p.hidden=false;renderMus();countSaved();
 const b=$('mus');b?.classList.add('on');b?.setAttribute('aria-expanded','true');p.querySelector('.nclose')?.focus();
}
export function closeMus(focus){
 const p=pop();if(!p||p.hidden)return;p.hidden=true;
 const b=$('mus');b?.classList.remove('on');b?.setAttribute('aria-expanded','false');if(focus)b?.focus();
}
const keepFocus=sel=>{const f=pop()?.querySelector(sel);f?.focus();};
async function saveAll(){
 if(saving)return;saving=true;renderMus();let ko=0;
 for(const b of Object.values(BRANI).flat()){if(isSaved(b.f))continue;const r=await getFile(b.f);if(!r)ko++;await countSaved();}
 saving=false;await countSaved();
 toast(ko?'Alcuni brani non si sono scaricati: riprova con la connessione.':'🎵 Tutti i brani sono salvati: si ascoltano anche offline.');
 keepFocus('.moff .small, .moff button');
}
export function wireMusic(){
 const b=$('mus'),p=pop();
 ['touchend','click','pointerup','keydown'].forEach(t=>document.addEventListener(t,gesture,{capture:true,passive:true}));
 addEventListener('dextera-risposta',e=>sfx(!!e.detail?.ok));
 document.addEventListener('visibilitychange',()=>{hidden=document.hidden;if(unlocked)play();});
 if(!b||!p)return;
 b.setAttribute('aria-expanded','false');b.setAttribute('aria-controls','mpop');
 b.addEventListener('click',e=>{e.stopPropagation();isOpen()?closeMus(true):openMus();});
 document.addEventListener('pointerdown',e=>{if(isOpen()&&!p.contains(e.target)&&!b.contains(e.target))closeMus(false);},true);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&isOpen()){e.preventDefault();closeMus(true);}});
 addEventListener('resize',()=>{if(isOpen())place();});
 p.addEventListener('click',e=>{
  const t=e.target.closest('button[data-mu]');if(!t)return;const a=t.dataset.mu,m=t.dataset.m;
  if(a==='close')return closeMus(true);
  if(a==='pause'){paused=!paused;play();renderMus();return keepFocus('[data-mu=pause]');}
  if(a==='next'){paused=false;if(on(mode))next(mode);renderMus();return keepFocus('[data-mu=next]');}
  if(a==='o'){C[m].o=t.dataset.v;store();if(P[m])P[m].el.loop=C[m].o==='loop';renderMus();return keepFocus(`[data-mu=o][data-m=${m}][data-v=${t.dataset.v}]`);}
  if(a==='try'){gesture();return sfx(t.dataset.v==='1');}
  if(a==='save')return saveAll();
 });
 p.addEventListener('change',e=>{
  const t=e.target,a=t.dataset.mu;if(!a)return;
  if(a==='b'){const m=t.dataset.m;C[m].b=t.value;store();
   if(t.value!=='no'){const q=player(m);q.i=idx(m,t.value);q.url='';if(m===mode)paused=false;load1(m,m===mode&&unlocked);}
   else if(m===mode)play();
   renderMus();return keepFocus(`input[name=mb-${m}][value=${t.value}]`);}
  if(a==='suoni'){C.suoni=t.checked;store();renderMus();return keepFocus('[data-mu=suoni]');}
 });
 p.addEventListener('input',e=>{
  const t=e.target,a=t.dataset.mu;if(a!=='vol'&&a!=='vs')return;
  C[a]=+t.value;store();vol();const s=t.closest('label')?.querySelector('b');if(s)s.textContent=C[a]+'%';t.setAttribute('aria-valuetext',C[a]+' per cento');
 });
 btn();
}
// per le prove
export const musState=()=>({mode,paused,unlocked,C:JSON.parse(JSON.stringify(C)),cur:P[mode]?{i:P[mode].i,paused:P[mode].el.paused,src:!!P[mode].url&&P[mode].url!==SIL,loop:P[mode].el.loop}:null,sfx:Object.keys(buf).filter(k=>buf[k])});
