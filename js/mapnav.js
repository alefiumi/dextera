/* Navigazione della mappa del Percorso (v0.105.0): spostamento, zoom e pizzico, come la figura 2D.
   - Telefono: pizzico a due dita (eventi touch: su iPhone gli eventi pointer a due dita li annulla il sistema), un dito sposta la mappa
     quando c'è qualcosa fuori dallo schermo, doppio tocco su uno spazio vuoto ingrandisce (molto ingrandita torna all'inizio).
   - Computer: trascinamento con il mouse, rotella, doppio clic su uno spazio vuoto.
   - Pulsanti + − ⟲ sopra la mappa (anche da tastiera); passando con Tab su un corpo celeste fuori vista, la mappa lo raggiunge.
   Un tocco senza movimento resta un tocco (apre il pianeta o il satellite); dopo un trascinamento il clic si scarta.
   La vista si calcola in unità del disegno (viewBox) con le proporzioni del riquadro sullo schermo, così non ci sono bande vuote.
   La vista di ogni mappa (universo, sistema di un corso, pianeta) resta in memoria finché l'app è aperta. */
const VIEWS=new Map();   // chiave della mappa → {s, cx, cy}
const MAXZ=3;            // zoom massimo rispetto alla vista iniziale (leggibile)
let cur=null;            // mappa disegnata adesso

// scala di partenza: tutto il disegno se si legge (almeno circa 1 px per unità); se è troppo alto (tanti corsi) si parte più vicini
// e si sposta o si rimpicciolisce per vedere il resto
function baseOf(m){
 const r=m.svg.getBoundingClientRect(),fit=Math.min(r.width/m.W,r.height/m.H)||1,want=Math.min(r.width/m.W,1);
 return {r,fit,s0:Math.max(1,want/fit)};
}
function apply(m){
 const {r,fit}=baseOf(m);if(!r.width||!r.height)return;
 const v=m.v,k=fit*v.s,vw=r.width/k,vh=r.height/k;
 // centro dentro il disegno: se la vista è più grande del disegno resta al centro
 v.cx=vw>=m.W?m.W/2:Math.min(m.W-vw/2,Math.max(vw/2,v.cx));
 v.cy=vh>=m.H?m.H/2:Math.min(m.H-vh/2,Math.max(vh/2,v.cy));
 m.svg.setAttribute('viewBox',`${(v.cx-vw/2).toFixed(2)} ${(v.cy-vh/2).toFixed(2)} ${vw.toFixed(2)} ${vh.toFixed(2)}`);
 m.k=k;m.pan=vw<m.W-1||vh<m.H-1;
 // con qualcosa da spostare un dito sposta la mappa; altrimenti scorre la pagina (il pizzico funziona sempre)
 m.svg.style.touchAction=m.pan?'none':'pan-y';
 const z=v.s/m.s0;m.svg.classList.toggle('z2',z>=1.6);
 const w=m.svg.parentElement;
 if(w){const b=w.querySelector('[data-mz="out"]'),i=w.querySelector('[data-mz="in"]'),h=w.querySelector('[data-mz="home"]');
  if(b)b.disabled=v.s<=1.001;if(i)i.disabled=v.s>=m.max-.001;if(h)h.disabled=Math.abs(v.s-m.s0)<.01&&Math.abs(v.cx-m.home[0])<1&&Math.abs(v.cy-m.home[1])<1;}
 VIEWS.set(m.key,{s:v.s,cx:v.cx,cy:v.cy});
}
const pt=(m,x,y)=>{const r=m.svg.getBoundingClientRect(),vb=m.svg.viewBox.baseVal;return {x:vb.x+(x-r.left)/m.k,y:vb.y+(y-r.top)/m.k};};
function zoomAt(m,f,p){
 const v=m.v,s=Math.min(m.max,Math.max(1,v.s*f));if(s===v.s)return;
 v.cx=p.x-(p.x-v.cx)*v.s/s;v.cy=p.y-(p.y-v.cy)*v.s/s;v.s=s;apply(m);
}
function panBy(m,dx,dy){m.v.cx-=dx/m.k;m.v.cy-=dy/m.k;apply(m);}
// zoom animato (pulsanti, doppio tocco); senza animazione con «riduci movimento»
function animTo(m,s,cx,cy){
 const a={...m.v},b={s,cx,cy},still=matchMedia('(prefers-reduced-motion:reduce)').matches;
 if(still){Object.assign(m.v,b);apply(m);return;}
 const t0=performance.now(),D=220;
 const step=t=>{if(cur!==m)return;const q=Math.min(1,(t-t0)/D),e=1-(1-q)**3;
  m.v.s=a.s+(b.s-a.s)*e;m.v.cx=a.cx+(b.cx-a.cx)*e;m.v.cy=a.cy+(b.cy-a.cy)*e;apply(m);if(q<1)requestAnimationFrame(step);};
 requestAnimationFrame(step);
}
const home=m=>animTo(m,m.s0,m.home[0],m.home[1]);
function dbl(m,x,y){
 const p=pt(m,x,y),v=m.v;
 if(v.s>=Math.min(m.max,m.s0*2.4)-.01){home(m);return;}
 const s=Math.min(m.max,v.s*2);animTo(m,s,p.x-(p.x-v.cx)*v.s/s,p.y-(p.y-v.cy)*v.s/s);
}

/* svg = <svg class="map"> appena disegnato; key = quale mappa; focus = [x, y] da tenere al centro all'inizio (dove si è) */
export function wireMap(svg,key,focus){
 if(!svg)return;
 const vb=svg.viewBox.baseVal,m={svg,key,W:vb.width,H:vb.height,k:1};
 const b=baseOf(m);m.s0=b.s0;m.max=Math.max(MAXZ,m.s0*3);
 m.home=focus||[m.W/2,m.H/2];
 const old=VIEWS.get(key);
 m.v=old?{...old}:{s:m.s0,cx:m.home[0],cy:m.home[1]};
 cur=m;apply(m);
 let moved=0,drag=null,tp=null,tap=null;
 const killClick=()=>{moved=performance.now();};
 // un dito o il mouse: spostamento
 svg.addEventListener('pointerdown',e=>{
  if(e.button>0||tp)return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,go:false,t:e.pointerType};
 });
 svg.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id||tp)return;
  if(!drag.go){if(Math.hypot(e.clientX-drag.x0,e.clientY-drag.y0)<8)return;if(!m.pan&&drag.t==='touch'){drag=null;return;}drag.go=true;try{svg.setPointerCapture(e.pointerId);}catch(x){}svg.classList.add('grab');}
  panBy(m,e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY;
 });
 const up=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const was=drag;drag=null;svg.classList.remove('grab');
  if(was.go){killClick();return;}
  // doppio tocco su uno spazio vuoto (sul computer c'è dblclick)
  if(e.type==='pointerup'&&was.t==='touch'&&!e.target.closest('a')){
   const now=performance.now();
   if(tap&&now-tap.t<320&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<40){tap=null;dbl(m,e.clientX,e.clientY);}
   else tap={t:now,x:e.clientX,y:e.clientY};
  }
 };
 svg.addEventListener('pointerup',up);svg.addEventListener('pointercancel',up);
 svg.addEventListener('dblclick',e=>{if(e.target.closest('a'))return;e.preventDefault();dbl(m,e.clientX,e.clientY);});
 // due dita: pizzico e spostamento insieme (eventi touch)
 const two=t=>({x:(t[0].clientX+t[1].clientX)/2,y:(t[0].clientY+t[1].clientY)/2,d:Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY)});
 svg.addEventListener('touchstart',e=>{if(e.touches.length!==2)return;e.preventDefault();tp=two(e.touches);drag=null;},{passive:false});
 svg.addEventListener('touchmove',e=>{
  if(tp&&e.touches.length>=2){e.preventDefault();const n=two(e.touches);
   if(tp.d>0&&n.d>0)zoomAt(m,n.d/tp.d,pt(m,n.x,n.y));panBy(m,n.x-tp.x,n.y-tp.y);tp=n;killClick();return;}
  if(m.pan&&drag?.go)e.preventDefault();
 },{passive:false});
 const tend=e=>{if(e.touches.length<2&&tp){tp=null;killClick();}};
 svg.addEventListener('touchend',tend);svg.addEventListener('touchcancel',tend);
 for(const g of ['gesturestart','gesturechange'])svg.addEventListener(g,e=>e.preventDefault());
 svg.addEventListener('wheel',e=>{e.preventDefault();
  // rotella e pizzico del trackpad (arriva come rotella con ctrl): zoom; scorrimento di lato del trackpad: spostamento
  if(!e.ctrlKey&&Math.abs(e.deltaX)>Math.abs(e.deltaY)){panBy(m,-e.deltaX,0);return;}
  const d=e.deltaMode===1?e.deltaY*33:e.deltaY;zoomAt(m,Math.exp(-Math.max(-300,Math.min(300,d))*(e.ctrlKey?.01:.0022)),pt(m,e.clientX,e.clientY));},{passive:false});
 // dopo un trascinamento il clic non apre niente
 svg.addEventListener('click',e=>{if(performance.now()-moved<350){e.stopPropagation();e.preventDefault();}},true);
 // Tab su un corpo celeste fuori vista (o troppo piccolo): la mappa lo porta al centro
 svg.addEventListener('focusin',e=>{
  const a=e.target.closest('a');if(!a)return;
  const r=a.getBoundingClientRect(),R=svg.getBoundingClientRect();
  const out=r.left<R.left||r.right>R.right||r.top<R.top||r.bottom>R.bottom;
  const small=a.dataset.z&&m.v.s/m.s0<1.6;
  if(!out&&!small)return;
  const c=pt(m,r.left+r.width/2,r.top+r.height/2);
  animTo(m,small?Math.min(m.max,m.s0*2):m.v.s,c.x,c.y);
 });
 // pulsanti + − ⟲
 const w=svg.parentElement;
 w?.querySelector('.mapz')?.addEventListener('click',e=>{
  const x=e.target.closest('[data-mz]');if(!x)return;e.stopPropagation();
  const c={x:m.v.cx,y:m.v.cy},z=x.dataset.mz;
  if(z==='home')home(m);else{const s=Math.min(m.max,Math.max(1,m.v.s*(z==='in'?1.6:1/1.6)));animTo(m,s,c.x,c.y);}
 });
 // il riquadro cambia misura (rotazione, finestra): stessa vista, nuove proporzioni
 if(window.ResizeObserver){const ro=new ResizeObserver(()=>{if(!svg.isConnected){ro.disconnect();return;}const nb=baseOf(m);
  if(Math.abs(nb.s0-m.s0)>.01){const z=m.v.s/m.s0;m.s0=nb.s0;m.max=Math.max(MAXZ,m.s0*3);m.v.s=Math.min(m.max,Math.max(1,z*m.s0));}apply(m);});ro.observe(svg);}
}
// pulsanti dello zoom (dentro il riquadro della mappa)
export const zoomBar=()=>`<div class="mapz" role="group" aria-label="Zoom della mappa"><button type="button" data-mz="in" aria-label="Ingrandisci">+</button><button type="button" data-mz="out" aria-label="Rimpicciolisci">−</button><button type="button" data-mz="home" aria-label="Torna alla vista iniziale">⟲</button></div>`;
// dimentica le viste (per le prove)
export function resetViews(){VIEWS.clear();}
export const forgetMap=k=>{VIEWS.delete(k);};
