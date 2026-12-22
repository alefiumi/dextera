/* Pannello delle galassie (v0.270.0, docs/pannello-negozio/piano.md; specifica, sezione 7, deciso il 19/12/2026).
   Pannello = dove sono e dove vado: la galassia attuale evidenziata, le altre galassie sbloccate, la vetrina corta (al massimo 3 voci e
   «Vedi tutto nel negozio») e l'icona del negozio in basso a destra.
   Si apre con il pulsante «Nome galassia ▾» in cima alla galassia o con un secondo tocco su «🪐 Galassia» della barra (ui.js).
   Telefono e schermi sotto i 1200 px: finestra da sinistra (role=dialog, aria-modal), alta dall'intestazione alla barra in basso, che resta
   visibile; si chiude con un tocco fuori, uno swipe verso sinistra, Esc, ✕, il pulsante Indietro (history) o cambiando scheda.
   Da 1200 px, nella scheda Galassia fuori dalle lezioni: resta aperto di lato (role=navigation, classe gpin su body). */
import {app,S} from './state.js';
import * as P from './percorso.js';
import {online} from './account.js';
import {vetrinaCorta,vetrinaAzione} from './vetrina.js';
import {vetrinaNascosta,loadNegozioConf} from './negozio-dati.js';
import {tourOpen} from './guida.js';
import {esc} from './studia-testo.js';
import {vociPannello,VETRINA_MAX} from './pannello-logica.js';

const PIN='(min-width:1200px)';
const FUORI=['header','#asw','#fig','#lav','#pw','#atlas','#npop','#mpop']; // inert mentre il pannello è aperto (la barra no)
let trascinato=false,aperto=false,fisso=false,opener=null,storia=false,el=null,velo=null;
let H={setTab:()=>{},cambia:()=>{}};
// una ricarica con il pannello aperto lascia nella cronologia la voce del pannello: si toglie, così Indietro non resta «a vuoto»
try{if(history.state?.gpan)history.replaceState(null,'');}catch(e){}
/** @param {{setTab:Function,cambia:Function}} h funzioni di ui.js e path.js (niente import circolari) */
export const setPanHooks=h=>{H={...H,...h};};
/** @returns {boolean} il pannello è aperto come finestra (non fisso di lato) */
export const pannelloAperto=()=>aperto;

function nodi(){
 if(el)return;
 velo=document.createElement('div');velo.id='gpanv';velo.hidden=true;
 el=document.createElement('div');el.id='gpan';el.hidden=true;el.tabIndex=-1;
 const nav=document.querySelector('body>nav');document.body.insertBefore(velo,nav);document.body.insertBefore(el,nav);
 velo.addEventListener('click',()=>chiudi(true));
 el.addEventListener('click',e=>{if(trascinato){trascinato=false;e.preventDefault();return;}clic(e);});
 // swipe verso sinistra per chiudere (touch-action: pan-y lascia scorrere il pannello in verticale)
 let x0=null,y0=0;
 el.addEventListener('pointerdown',e=>{trascinato=false;if(!aperto)return;x0=e.clientX;y0=e.clientY;});
 el.addEventListener('pointerup',e=>{if(x0===null)return;const dx=e.clientX-x0,dy=e.clientY-y0;x0=null;if(dx<-60&&Math.abs(dy)<Math.abs(dx)*.6){trascinato=true;setTimeout(()=>{trascinato=false;},400);chiudi(true);}});
 el.addEventListener('pointercancel',()=>{x0=null;});
 el.addEventListener('keydown',e=>{
  if(!aperto||e.key!=='Tab')return; // il fuoco resta nel pannello
  const f=[...el.querySelectorAll('button:not([disabled]),a[href],summary,[tabindex="0"]')].filter(x=>x.offsetParent);if(!f.length)return;
  if(e.shiftKey&&document.activeElement===f[0]){e.preventDefault();f[f.length-1].focus();}
  else if(!e.shiftKey&&document.activeElement===f[f.length-1]){e.preventDefault();f[0].focus();}
 });
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&aperto&&!document.querySelector('dialog[open]')){e.preventDefault();chiudi(true);}});
 addEventListener('popstate',()=>{if(aperto){storia=false;chiudi(true);}});
 try{matchMedia(PIN).addEventListener('change',()=>panSync());}catch(e){}
 addEventListener('resize',()=>{if(aperto||fisso)misura();});
 // v0.279.0: la barra in basso o l'intestazione cambiano altezza (finestra, avvio, lezioni): il pannello fisso non deve coprire la barra
 try{const ro=new ResizeObserver(()=>{if(aperto||fisso)misura();});['header','body>nav'].forEach(q=>{const n=document.querySelector(q);if(n)ro.observe(n,{box:'border-box'});});}catch(e){}
}
// spazio fra l'intestazione e la barra in basso
function misura(){
 // v0.279.0: con la barra nascosta (avvio, cambio di scheda) la misura dava 0 e il pannello fisso scendeva sopra la barra, con l'icona
 // del negozio sopra «Galassia»: si misura solo ciò che si vede, e si rimisura quando intestazione o barra cambiano (ResizeObserver in nodi)
 const hr=document.querySelector('header')?.getBoundingClientRect(),nr=document.querySelector('body>nav')?.getBoundingClientRect();
 if(hr&&hr.height>0)document.body.style.setProperty('--gpt',Math.round(hr.bottom)+'px');
 if(nr&&nr.height>0)document.body.style.setProperty('--gpb',Math.round(innerHeight-nr.top)+'px');
}

function html(){
 const V=vetrinaNascosta()?{html:'',tot:0}:vetrinaCorta(VETRINA_MAX);
 const {cur,altre,vetrina}=vociPannello(P.percorsiCat(),P.percorsoId(),online(),V.tot,vetrinaNascosta());
 const desc=({x,stato})=>stato||(x.descrizione?esc(x.descrizione):'');
 return `<div class="gph"><h2 id="gpan-h" tabindex="-1">Galassie</h2>${fisso?'':'<button class="gpx" data-g="x" aria-label="Chiudi il pannello delle galassie">✕</button>'}</div>
  <div class="gpcorpo">
  ${cur?`<button class="gcur" data-g="vai" data-id="${esc(cur.id)}" aria-current="true"><span class="kick">Stai studiando</span><b>${esc(cur.nome)}</b>${cur.bozza?' <small class="tag">bozza</small>':''}<small>Apri la mappa della galassia</small></button>`:''}
  ${altre.length?`<h3 class="gpk">Le tue altre galassie</h3><ul class="gpl">${altre.map(v=>`<li><button data-g="vai" data-id="${esc(v.x.id)}"${v.attiva?'':' disabled aria-disabled="true"'}><b>${esc(v.x.nome)}</b>${v.x.bozza?' <small class="tag">bozza</small>':''}${v.x.riservato?' <small class="tag">🔒 riservata</small>':''}${desc(v)?`<small>${desc(v)}</small>`:''}</button></li>`).join('')}</ul>`:'<p class="mut gpnone">Per ora non hai altre galassie.</p>'}
  ${vetrina.tutto?`<section class="gpvetr" aria-labelledby="gpv-h"><h3 class="gpk" id="gpv-h">In vetrina</h3>${V.html}<button class="lnk gpall" data-g="shop">Vedi tutto nel negozio ›</button></section>`:''}
  </div>
  <button class="gshop" data-g="shop" aria-label="Apri il negozio" title="Negozio"><span aria-hidden="true">🛍</span></button>`;
}
function disegna(){if(!el)return;const s=el.querySelector('.gpcorpo')?.scrollTop||0;el.innerHTML=html();const c=el.querySelector('.gpcorpo');if(c)c.scrollTop=s;}
function clic(e){
 const g=e.target.closest('[data-g]');
 if(g){e.preventDefault();const a=g.dataset.g;
  if(a==='x')return chiudi(true);
  if(a==='shop'){chiudi(false);H.setTab('shop');return;}
  if(a==='vai'){if(g.disabled)return;const id=g.dataset.id;chiudi(false);H.cambia(id);
   if(fisso)requestAnimationFrame(()=>el?.querySelector(`[data-g=vai][data-id="${CSS.escape(id)}"]`)?.focus({preventScroll:true}));return;}
 }
 const b=e.target.closest('[data-p]');if(b&&vetrinaAzione(b)){e.preventDefault();if(!fisso)chiudi(false);}
}
function inerte(on){for(const s of FUORI){const n=document.querySelector(s);if(n){if(on)n.setAttribute('inert','');else n.removeAttribute('inert');}}}
function espandi(v){document.querySelectorAll('[data-p=gpan]').forEach(b=>b.setAttribute('aria-expanded',String(v)));}

/**
 * Si può aprire il pannello con il secondo tocco su 🪐? (scheda Galassia fuori dalle lezioni, nessuna finestra aperta)
 * @returns {boolean}
 */
export function puoiAprire(){
 return app.tab==='path'&&!app.L&&P.ready()&&!P.nessunaGalassia()&&document.getElementById('npop')?.hidden!==false&&document.getElementById('mpop')?.hidden!==false
  &&!document.querySelector('dialog[open]')&&!tourOpen()&&document.getElementById('gate')?.hidden!==false;
}
/**
 * Apre il pannello (o, fisso di lato, gli porta il fuoco).
 * @param {HTMLElement} [btn] chi lo apre: il fuoco ci torna alla chiusura
 */
export function apriPannello(btn){
 nodi();opener=btn||document.activeElement;
 if(fisso){el.querySelector('#gpan-h')?.focus({preventScroll:true});return;}
 if(aperto)return;
 aperto=true;misura();el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-labelledby','gpan-h');el.removeAttribute('aria-label');
 disegna();velo.hidden=false;el.hidden=false;el.classList.remove('fisso');inerte(true);espandi(true);
 requestAnimationFrame(()=>{el.classList.add('on');velo.classList.add('on');});
 try{history.pushState({gpan:1},'');storia=true;}catch(e){}
 el.querySelector('#gpan-h')?.focus({preventScroll:true});
 loadNegozioConf().then(c=>{if(c&&(aperto||fisso))disegna();}).catch(()=>{});
}
/**
 * Chiude il pannello aperto come finestra.
 * @param {boolean} focus rimette il fuoco su chi l'aveva aperto
 */
export function chiudi(focus){
 if(!aperto)return;aperto=false;
 el.classList.remove('on');velo.classList.remove('on');velo.hidden=true;el.hidden=true;inerte(false);espandi(false);
 if(storia){storia=false;try{if(history.state?.gpan)history.back();}catch(e){}}
 if(focus&&opener?.isConnected)try{opener.focus({preventScroll:true});}catch(e){}
 opener=null;panSync();
}
/** Apre o chiude (secondo tocco su 🪐). @param {HTMLElement} [btn] */
export function togglePannello(btn){if(aperto)chiudi(true);else apriPannello(btn);}

/** Segno ▾ sul pulsante 🪐 della barra quando un secondo tocco apre il pannello. */
function segno(){
 const b=document.getElementById('tab-path');if(!b)return;
 const on=app.tab==='path'&&!app.L;b.classList.toggle('gsec2',on); // v0.279.0: era «gsec», lo stesso nome dei titoli della Palestra (scritta più grande)
 if(!b.querySelector('.gdn'))b.insertAdjacentHTML('beforeend','<span class="gdn" aria-hidden="true">▾</span><span class="sr gdns"></span>');
 b.querySelector('.gdns').textContent=on&&!fisso?' (tocca di nuovo per cambiare galassia)':'';
}
/**
 * Allinea il pannello alla scheda: fisso di lato da 1200 px nella scheda Galassia fuori dalle lezioni, altrimenti nascosto (se non è
 * aperto come finestra). La chiama renderPath e setTab.
 */
export function panSync(){
 nodi();
 const vuoi=matchMedia(PIN).matches&&app.tab==='path'&&!app.L&&P.ready()&&!!S.studio&&!P.nessunaGalassia();
 if(vuoi&&aperto){aperto=false;velo.hidden=true;velo.classList.remove('on');inerte(false);if(storia){storia=false;try{if(history.state?.gpan)history.back();}catch(e){}}}
 if(app.tab!=='path'&&aperto)chiudi(false);
 fisso=vuoi;document.body.classList.toggle('gpin',fisso);
 if(fisso){misura();el.removeAttribute('aria-modal');el.removeAttribute('aria-labelledby');el.setAttribute('role','navigation');el.setAttribute('aria-label','Galassie');
  el.classList.add('fisso','on');el.hidden=false;disegna();loadNegozioConf().then(c=>{if(c&&fisso)disegna();}).catch(()=>{});}
 else if(!aperto){el.hidden=true;el.classList.remove('fisso','on');}
 segno();
}
