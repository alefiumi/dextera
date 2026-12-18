/* v0.232.0 (Corso Standard ABA, fase 8, docs/corso-standard-aba/piano-codice.md): reel verticali. Riutilizzabile in ogni galassia.
   Dati: dextera_reel(galassia) (file supabase/migrations/20270213090000_dextera_reel.sql) = {acceso, staff, chiusi, items:[{id, nodo, corso,
   lezione, titolo, yt, inizio, fine, domanda, ordine, attivo, verificato, visto_il}]}. Lo sblocco lo decide il server (galassia, prodotto della
   fase 2, data della lezione della fase 4): arrivano solo i reel aperti, più il numero di quelli ancora chiusi.
   Copia sul telefono in localStorage (dextera-reel) legata all'account, per galassia, SENZA gli id di YouTube (come video.js e calendario.js):
   offline il pulsante resta e i reel dicono che serve la connessione. Senza il file SQL nessun pulsante.
   Visore (openReel): una finestra a tutto schermo con i video uno sotto l'altro, a scorrimento verticale (scroll-snap). Il lettore di YouTube
   (youtube-nocookie.com, tratto da «inizio» a «fine») si carica solo al tocco su «Guarda il video» (regola dei cookie del 17/12/2026), senza
   avvio automatico, con i sottotitoli; scorrendo via il video si ferma e il lettore si toglie. Dopo un video con la domanda, una scheda con la
   domanda (opt.risposta(reel, giusta) dà gli XP: guardare non dà niente). In fondo il cartello «Hai visto tutti i video sbloccati»: nessuna
   ripetizione infinita, niente avanzamento automatico. Con «riduci movimento» niente scorrimento animato. */
import {tipoD,sondHtml,risultatoS,MAX_APERTA} from './sondaggio.js'; // v0.241.0
import {traccia} from './eventi.js';
import {SUPABASE_URL,SUPABASE_KEY} from './config.js';
import {account,configured,addAccountListener} from './account.js';

const KEY='dextera-reel';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>account.user?.id||null;
let C=(()=>{try{const c=JSON.parse(localStorage.getItem(KEY)||'null');return c&&c.g&&typeof c.g==='object'?c:null;}catch(e){return null;}})()||{uid:null,g:{}};
const YT=new Map(); // id del reel → id di YouTube (solo in memoria, dopo una lettura dal server in questa apertura)
const letto={},busy={};let changed=()=>{};
export const setReelChange=f=>{changed=f;};
const store=()=>{try{localStorage.setItem(KEY,JSON.stringify(C));}catch(e){}};
const ok11=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{11}$/.test(s);
const pulisci=x=>({id:x.id,nodo:x.nodo||'',corso:x.corso||null,lezione:x.lezione??null,titolo:String(x.titolo||''),inizio:+x.inizio||0,fine:+x.fine||0,
 domanda:tipoD(x.domanda)?x.domanda:null,ordine:+x.ordine||0,attivo:x.attivo!==false,verificato:!!x.verificato,visto_il:x.visto_il||null});

// reel della galassia g: {acceso, staff, chiusi, items:[… con yt solo se letti dal server in questa apertura]} oppure null
export function reelInfo(g){
 if(C.uid!==uid())return null;const d=C.g[g];if(!d)return null;
 return {...d,items:d.items.map(x=>({...x,yt:YT.get(String(x.id))||null}))};
}
export const reelFresco=g=>C.uid===uid()&&Date.now()-(letto[g]||0)<120000;

export async function refreshReel(g,force=false){
 if(!configured||!g)return false;
 if(C.uid!==uid()){C={uid:uid(),g:{}};YT.clear();for(const k in letto)delete letto[k];store();force=true;}
 if(busy[g])return busy[g];
 if(!force&&reelFresco(g))return false;
 letto[g]=Date.now(); // anche se non riesce: niente richieste a ogni ridisegno
 busy[g]=(async()=>{
  try{
   let d;
   if(account.user&&account.sb){const r=await account.sb.rpc('dextera_reel',{p_galassia:g});if(r.error)throw r.error;d=r.data;}
   else{const ac=new AbortController(),tm=setTimeout(()=>ac.abort(),4000);
    try{const r=await fetch(SUPABASE_URL+'/rest/v1/rpc/dextera_reel',{method:'POST',signal:ac.signal,
      headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+SUPABASE_KEY,'Content-Type':'application/json'},body:JSON.stringify({p_galassia:g})});
     if(r.status===404)d={acceso:false,items:[]};else{if(!r.ok)return false;d=await r.json();}}
    finally{clearTimeout(tm);}}
   if(!d||typeof d!=='object')return false;
   const items=Array.isArray(d.items)?d.items.filter(x=>x&&x.id!=null):[],prima=JSON.stringify(C.g[g]||null);
   for(const x of items){if(ok11(x.yt))YT.set(String(x.id),x.yt);else YT.delete(String(x.id));}
   C.g[g]={acceso:!!d.acceso,staff:!!d.staff,chiusi:+d.chiusi||0,items:items.map(pulisci)};C.uid=uid();store();
   if(JSON.stringify(C.g[g])!==prima)changed();
   return true;
  }catch(e){
   if(/PGRST202|Could not find the function|schema cache/i.test((e&&e.message||'')+' '+(e&&e.code||''))){C.g[g]={acceso:false,staff:false,chiusi:0,items:[]};C.uid=uid();store();changed();}
   return false;
  }finally{delete busy[g];}
 })();
 return busy[g];
}
addAccountListener(()=>{if(C.uid!==uid()){C={uid:uid(),g:{}};YT.clear();for(const k in letto)delete letto[k];store();changed();}});

/* ---------- visore ---------- */
let dlg=null,cur=null,opener=null,io=null;
const mmss=s=>`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
const durata=r=>{const d=r.fine-r.inizio,m=Math.floor(d/60),s=d%60;return m?`${m} min${s?' '+s+' s':''}`:`${s} s`;};
const ridotto=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const mescola=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};

/* opt: {titolo (nome della galassia), reels:[{id, titolo, yt (null = serve la rete), inizio, fine, domanda, sat (nome del satellite), ripasso
   (bool: argomento da ripassare oggi), attivo, verificato, visto_il}], chiusi (reel non ancora aperti), staff, risposta(reel, giusta) → XP, close()} */
export function openReel(opt){
 if(!opt||!(opt.reels||[]).length)return false;
 if(!dlg){dlg=document.createElement('dialog');dlg.className='reeldlg';dlg.setAttribute('aria-labelledby','reel-t');document.body.appendChild(dlg);
  dlg.addEventListener('click',onClick);dlg.addEventListener('keydown',onKey);dlg.addEventListener('close',()=>{if(!dlg.open)finish();});}
 if(cur&&!dlg.open)finish();
 opener=document.activeElement;
 const sl=[];for(const r of opt.reels){sl.push({k:'reel',r});{const t=tipoD(r.domanda);if(t)sl.push({k:'domanda',r,t,ord:t==='scelta'?mescola(r.domanda.o.map((_,i)=>i)):null,ans:null,xp:0});}}
 sl.push({k:'fine'});
 cur={...opt,sl,i:0};
 frame();dlg.showModal();vai(0,true);
 return true;
}
export const reelAperto=()=>!!(dlg&&dlg.open);
function frame(){
 const n=cur.sl.length;
 dlg.innerHTML=`<div class="reelw" role="region" aria-roledescription="reel" aria-labelledby="reel-t">
  <div class="reelh"><div><div class="kick">🎬 Reel${cur.staff?' · anteprima dello staff':''}</div><h2 id="reel-t">${esc(cur.titolo||'')}</h2></div>
   <span class="reeln" aria-hidden="true"></span><button class="lx" data-r="x" aria-label="Chiudi i reel">✕</button></div>
  <div class="reelv" tabindex="-1">${cur.sl.map((x,i)=>slideHtml(x,i,n)).join('')}</div>
  <div class="reelnav"><button class="reelup" data-r="prev" aria-label="Video precedente">▲</button><button class="reeldn" data-r="next" aria-label="Video successivo">▼</button></div>
  <p class="sr" aria-live="polite" id="reel-live"></p></div>`;
 const v=dlg.querySelector('.reelv');
 io=new IntersectionObserver(es=>{for(const e of es){const i=+e.target.dataset.i;
   if(e.isIntersecting&&e.intersectionRatio>=.6){if(cur&&cur.i!==i){cur.i=i;conta();}}
   else if(e.target.querySelector('iframe'))ferma(e.target);}},{root:v,threshold:[0,.6,1]});
 v.querySelectorAll('.reels').forEach(s=>io.observe(s));
}
function slideHtml(x,i,n){
 const lab=`${i+1} di ${n}`;
 if(x.k==='fine')return `<section class="reels reelend" data-i="${i}" role="group" aria-roledescription="video" aria-label="${lab}"><div class="reelc">
  <h3 tabindex="-1">✅ Hai visto tutti i video sbloccati</h3>
  <p>${cur.reels.length} ${cur.reels.length===1?'video':'video'} in questa galassia.${cur.chiusi?` Altri ${cur.chiusi} si aprono più avanti, con le prossime lezioni o con l'accesso al loro sistema.`:''}</p>
  <p class="mut">Non ci sono altri video: torna a studiare dai satelliti.</p>
  <button class="btn" data-r="top">↑ Torna al primo video</button><button class="btn alt" data-r="x">Chiudi</button></div></section>`;
 const r=x.r;
 if(x.k==='domanda'&&x.t!=='scelta')return `<section class="reels reelq" data-i="${i}" role="group" aria-roledescription="video" aria-label="${lab}"><div class="reelc">
   <h3 tabindex="-1">❓ Domanda sul video</h3><p class="mut small">${esc(r.titolo)}</p><p class="carqd">${esc(r.domanda.d)}</p>${sondHtml(r.domanda,x.ans,'data-r',`data-i="${i}"`)}</div></section>`;
 if(x.k==='domanda'){const d=r.domanda,fatto=x.ans!==null,ok=x.ans===0,L='ABCDE';
  return `<section class="reels reelq" data-i="${i}" role="group" aria-roledescription="video" aria-label="${lab}"><div class="reelc">
   <h3 tabindex="-1">❓ Domanda sul video</h3><p class="mut small">${esc(r.titolo)}</p><p class="carqd">${esc(d.d)}</p>
   <div class="carqo">${x.ord.map((k,m)=>{const cls=fatto?(k===0?' ok':k===x.ans?' ko':''):'';
    return `<button type="button" class="btn alt carqb${cls}" data-r="ans" data-i="${i}" data-k="${k}"${fatto?' disabled':''}><b aria-hidden="true">${L[m]}</b> ${esc(d.o[k])}${fatto&&k===0?'<span class="sr"> (risposta giusta)</span>':''}</button>`;}).join('')}</div>
   <div class="carqf" role="status">${fatto?`<p class="carqe ${ok?'ok':'ko'}"><b>${ok?'✅ Giusto!':'❌ Non è questa.'}</b>${x.xp?` +${x.xp} XP`:''}${ok?'':` La risposta giusta è «${esc(d.o[0])}».`}</p>${d.x?`<p>${esc(d.x)}</p>`:''}`:''}</div></div></section>`;}
 const tag=`<p class="vtag${r.verificato?' ok':''}">${r.verificato?'✔ Verificato da un docente':'Da verificare: non ancora controllato da un docente'}</p>`;
 const corpo=r.yt?`<div class="reelbox" data-yt="${esc(r.yt)}" data-s="${r.inizio}" data-e="${r.fine}"><button type="button" class="stplay" data-r="yt"><span aria-hidden="true">▶</span>Guarda il video</button></div>
   <p class="small mut reelpv">Il video si apre con il lettore di YouTube (Google) in modalità privacy avanzata, con i sottotitoli: dopo il tocco YouTube riceve il tuo indirizzo IP e può salvare dati sul dispositivo (<a href="privacy.html" target="_blank" rel="noopener">informativa</a>). Si avvia con ▶ nel lettore.</p>`
  :`<div class="reelbox reeloff"><p>📶 Serve la connessione per guardare il video.</p></div>`;
 return `<section class="reels" data-i="${i}" role="group" aria-roledescription="video" aria-label="${lab}"><div class="reelc">
  <p class="reelk">${r.ripasso?'<b class="reelrip">★ Da ripassare oggi</b> · ':''}${esc(r.sat||'')}${r.attivo===false?' · <b>non attivo</b>':''}</p>
  <h3 tabindex="-1">🎬 ${esc(r.titolo)}</h3><p class="mut small">${esc(durata(r))} · dal minuto ${mmss(r.inizio)} al ${mmss(r.fine)}${r.domanda?' · poi una domanda':''}</p>${tag}${corpo}</div></section>`;
}
function conta(){
 const n=cur.sl.length;dlg.querySelector('.reeln').textContent=`${cur.i+1} di ${n}`;
 dlg.querySelector('.reelup').disabled=cur.i===0;dlg.querySelector('.reeldn').disabled=cur.i===n-1;
}
function vai(i,first){
 const n=cur.sl.length;i=Math.max(0,Math.min(n-1,i));cur.i=i;
 const s=dlg.querySelector(`.reels[data-i="${i}"]`);if(!s)return;
 s.scrollIntoView({block:'start',behavior:first||ridotto()?'auto':'smooth'});
 s.querySelector('h3')?.focus({preventScroll:true});conta();
 if(!first)dlg.querySelector('#reel-live').textContent=`${i+1} di ${n}`;
}
function onClick(e){
 if(!cur)return;
 if(e.target===dlg){dlg.close();return;}
 const b=e.target.closest('[data-r]');if(!b)return;const a=b.dataset.r;
 if(a==='x')dlg.close();
 else if(a==='next')vai(cur.i+1);
 else if(a==='prev')vai(cur.i-1);
 else if(a==='top')vai(0);
 else if(a==='yt')guarda(b);
 else if(a==='ans')rispondi(+b.dataset.i,+b.dataset.k);
 else if(a==='lk')rispondiS(+b.dataset.i,+b.dataset.k);
 else if(a==='op')rispondiS(+b.dataset.i,b.closest('.reelc')?.querySelector('.carta')?.value);
}
function onKey(e){
 if(!cur||e.altKey||e.ctrlKey||e.metaKey)return;
 if(/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))return; // v0.241.0: si scrive nella risposta aperta
 const k=e.key;
 if(k==='ArrowDown'||k==='PageDown'){e.preventDefault();vai(cur.i+1);}
 else if(k==='ArrowUp'||k==='PageUp'){e.preventDefault();vai(cur.i-1);}
 else if(k==='Home'&&e.target.tagName!=='BUTTON'){e.preventDefault();vai(0);}
 else if(k==='End'&&e.target.tagName!=='BUTTON'){e.preventDefault();vai(cur.sl.length-1);}
}
function guarda(b){
 const box=b.closest('.reelbox');if(!box||!ok11(box.dataset.yt))return;
 {const i=+box.closest('.reels')?.dataset.i,x=cur?.sl?.[i];traccia({verbo:'aperto',attivita:'reel',oggetto:'reel:'+(x?.r?.id??''),satellite:x?.r?.nodo||null,risultato:{inizio:+box.dataset.s|0,fine:+box.dataset.e|0}});} // v0.237.0
 // altri lettori aperti si fermano: uno solo alla volta
 dlg.querySelectorAll('.reels').forEach(s=>{if(!s.contains(box)&&s.querySelector('iframe'))ferma(s);});
 const t=box.closest('.reels')?.querySelector('h3')?.textContent||'Video',s=+box.dataset.s|0,f=+box.dataset.e|0;
 // niente autoplay: si avvia con ▶ nel lettore; solo il tratto da «inizio» a «fine»
 box.innerHTML=`<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(box.dataset.yt)}?start=${s}&amp;end=${f}&amp;rel=0&amp;modestbranding=1&amp;playsinline=1&amp;cc_load_policy=1&amp;cc_lang_pref=it&amp;hl=it&amp;enablejsapi=1" title="${esc(t)}" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
 box.querySelector('iframe')?.focus();
}
// ferma il lettore del reel che si lascia e lo toglie (torna il pulsante «Guarda il video»)
function ferma(s){
 const f=s.querySelector('.reelbox iframe');if(!f)return;const box=f.closest('.reelbox');
 try{f.contentWindow?.postMessage(JSON.stringify({event:'command',func:'pauseVideo',args:[]}),'https://www.youtube-nocookie.com');}catch(e){}
 f.remove();box.innerHTML='<button type="button" class="stplay" data-r="yt"><span aria-hidden="true">▶</span>Guarda il video</button>';
}
// v0.241.0: Likert e aperta nei reel (nel registro, niente XP)
function rispondiS(i,k){
 const x=cur.sl[i];if(!x||x.k!=='domanda'||x.t==='scelta'||x.ans!==null)return;
 if(x.t==='aperta'){k=String(k||'').trim().slice(0,MAX_APERTA);if(!k)return;}
 x.ans=k;traccia({verbo:x.t==='aperta'?'scritto':'risposto',attivita:'reel',oggetto:'reel:'+x.r?.id,satellite:x.r?.nodo||null,corso:x.r?.corso||undefined,risultato:risultatoS(x.r.domanda,k,null)});
 const s=dlg.querySelector(`.reels[data-i="${i}"]`),tmp=document.createElement('div');tmp.innerHTML=slideHtml(x,i,cur.sl.length);
 const nuovo=tmp.firstElementChild;io.unobserve(s);s.replaceWith(nuovo);io.observe(nuovo);
 const f=nuovo.querySelector('.carqf');if(f){f.setAttribute('tabindex','-1');f.focus({preventScroll:true});}
}
function rispondi(i,k){
 const x=cur.sl[i];if(!x||x.k!=='domanda'||x.t!=='scelta'||x.ans!==null)return;
 x.ans=k;{const d=x.r?.domanda||{};traccia({verbo:'risposto',attivita:'reel',oggetto:'reel:'+x.r?.id,satellite:x.r?.nodo||null,corso:x.r?.corso||undefined,
  risultato:{tipo:'scelta',domanda:String(d.d||'').slice(0,300),risposta:k,testo:String((d.o||[])[k]??'').slice(0,200),opzioni:x.ord,giusta:k===0}});} // v0.237.0
 let xp=0;try{xp=+cur.risposta?.(x.r,k===0)||0;}catch(e){}x.xp=xp;
 const s=dlg.querySelector(`.reels[data-i="${i}"]`),tmp=document.createElement('div');tmp.innerHTML=slideHtml(x,i,cur.sl.length);
 const nuovo=tmp.firstElementChild;io.unobserve(s);s.replaceWith(nuovo);io.observe(nuovo);
 const f=nuovo.querySelector('.carqf');if(f){f.setAttribute('tabindex','-1');f.focus({preventScroll:true});}
}
function finish(){
 const c=cur;if(!c)return;
 dlg.querySelectorAll('.reels').forEach(s=>{if(s.querySelector('iframe'))ferma(s);});
 io?.disconnect();io=null;cur=null;dlg.innerHTML='';
 try{opener?.focus();}catch(e){}c.close?.();
}
