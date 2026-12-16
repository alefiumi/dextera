/* Come il gestionale porta lo schermo su una sezione (v0.197.0, richiesta dell'autore del 16/12/2026: «lo schermo si trovi esattamente sopra
   la sezione che devo modificare o vedere, le transizioni non devono essere brusche»). Un solo modo per tutti i collegamenti e i pulsanti:
   - porta(el): mette in cima allo schermo (margine MARGINE) il riquadro della sezione (il modulo, la scheda o il riquadro che contiene el, se
     sta nello schermo; altrimenti el). Se la strada è breve (fino a uno schermo e mezzo) scorre dolcemente; se è lunga, o con «riduci
     movimento» nel sistema, va subito al posto giusto e la pagina compare in dissolvenza (niente scorrimenti lunghi e veloci);
   - arriva(el): cambio di sezione: subito al posto giusto, con la dissolvenza;
   - focus(): tutto il gestionale sposta il fuoco senza il salto del browser (preventScroll); un titolo (h1–h3) porta in cima la sua sezione,
     ogni altro elemento solo se non si vede per intero. */
const MARGINE=16,RM=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):{matches:false};
const sezione=el=>{const c=el.closest('form,li.ugal,li.item,.box,details,section');if(!c)return el;
 const h=c.getBoundingClientRect().height;return h<=innerHeight-2*MARGINE?c:el;};
const cima=el=>Math.max(0,Math.round(scrollY+el.getBoundingClientRect().top-MARGINE));
export function dissolvi(){const p=document.getElementById('vista')||document.querySelector('main');
 if(p&&p.animate&&!RM.matches)p.animate([{opacity:.15},{opacity:1}],{duration:260,easing:'ease-out'});
 else if(p&&p.animate)p.animate([{opacity:.6},{opacity:1}],{duration:160,easing:'linear'});}
export function porta(el,{lontano=1.5}={}){
 if(!el)return;const t=sezione(el),y=cima(t),d=Math.abs(y-scrollY);
 if(d<4)return;
 if(RM.matches||d>innerHeight*lontano){scrollTo({top:y,behavior:'auto'});dissolvi();}
 else scrollTo({top:y,behavior:'smooth'});
}
export function arriva(el){
 const y=el?cima(sezione(el)):0;
 if(Math.abs(y-scrollY)>=4)scrollTo({top:y,behavior:'auto'});
 dissolvi();
}
const visibile=el=>{const r=el.getBoundingClientRect();return r.top>=MARGINE/2&&r.bottom<=innerHeight-MARGINE/2;};
let attivo=false;
export function installa(){
 if(attivo)return;attivo=true;
 const f0=HTMLElement.prototype.focus;
 HTMLElement.prototype.focus=function(o){
  const nosc=o&&o.preventScroll;f0.call(this,{...(o||{}),preventScroll:true});
  if(nosc||!this.isConnected||this.closest('dialog,#nav,.side'))return;
  if(/^H[1-3]$/.test(this.tagName))porta(this);else if(!visibile(this))porta(this);
 };
}
