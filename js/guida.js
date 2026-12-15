/* Guida a fumetti (tour, v0.119.0): a ogni passo lo sfondo si scurisce, la parte vera dell'interfaccia resta illuminata
   e un fumetto spiega a cosa serve. Passi senza elemento (o con l'elemento non visibile) = scheda al centro.
   La usano l'app (js/tour.js) e il gestionale (admin/admin.js): nessuna dipendenza, lo stile si aggiunge da qui.
   Accessibilità: finestra modale (aria-modal, il resto della pagina è «inert»), fuoco sul titolo a ogni passo e di nuovo
   dove era alla fine, Tab resta nel fumetto, Esc chiude, frecce ← → per Indietro e Avanti; con «riduci movimento» niente
   animazioni. Passo: {ic, t (titolo), x (testo, HTML già sicuro), el (selettore o funzione → elemento), before(), round}.
   v0.168.0: un passo può avere `passi: [{ic, x}]`, battute mostrate una per volta (tour guidato da DEX): Avanti e Indietro
   scorrono prima le battute, poi i passi; `ic` della battuta sostituisce quella del passo (l'espressione di DEX); `on(icona)` si chiama quando la battuta compare
   (es. DEX che cambia forma): riceve l'elemento dell'icona, che sparisce alla battuta successiva. */

const CSS=`
.dxt{position:fixed;inset:0;z-index:2147483000;pointer-events:none}
.dxt-dim{position:fixed;inset:0;pointer-events:auto;background:transparent}
.dxt.nohole .dxt-dim{background:rgba(8,10,30,.66)}
.dxt-hole{position:fixed;border-radius:14px;box-shadow:0 0 0 3px #fbbf24,0 0 0 200vmax rgba(8,10,30,.66);transition:left .25s ease,top .25s ease,width .25s ease,height .25s ease,border-radius .25s ease;pointer-events:none}
.dxt-hole.round{border-radius:999px}
.dxt.nohole .dxt-hole{display:none}
.dxt-tip{position:fixed;pointer-events:auto;box-sizing:border-box;width:min(360px,calc(100vw - 32px));
 background:var(--card,#fff);color:var(--ink,#1f2a30);border:1px solid var(--line,#e3ded2);border-radius:18px;padding:14px 16px 12px;
 box-shadow:0 12px 36px rgba(0,0,0,.35);font:16px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-align:left}
.dxt-tip:before{content:"";position:absolute;left:calc(var(--ax,50%) - 9px);width:18px;height:18px;background:inherit;border:inherit;border-width:0;transform:rotate(45deg)}
.dxt-tip.dn:before{top:-9px;border-top-width:1px;border-left-width:1px;border-style:solid;border-color:var(--line,#e3ded2)}
.dxt-tip.up:before{bottom:-9px;border-bottom-width:1px;border-right-width:1px;border-style:solid;border-color:var(--line,#e3ded2)}
.dxt-tip.mid:before{display:none}
.dxt-n{font-size:.8rem;font-weight:700;letter-spacing:.04em;color:var(--mut,#5d6970);margin:0 0 4px}
.dxt-tip h2{display:flex;gap:8px;align-items:center;margin:0 0 6px;font-size:1.12rem;line-height:1.3;color:var(--ink,#1f2a30);outline:none}
.dxt-tip h2:focus-visible{outline:3px solid var(--acc,#0f766e);outline-offset:3px;border-radius:6px}
.dxt-ic{font-size:1.5rem;line-height:1}
.dxt-ic img{display:block;width:44px;height:44px}
.dxt-tip p.dxt-in{animation:dxtIn .3s ease both}
@keyframes dxtIn{from{opacity:0}to{opacity:1}}
.dxt-tip p{margin:0 0 12px;color:var(--ink,#1f2a30)}
.dxt-tip p b{font-weight:700}
.dxt-dots{display:flex;gap:5px;flex-wrap:wrap;margin:0 0 12px}
.dxt-dots i{width:7px;height:7px;border-radius:50%;background:var(--line,#e3ded2)}
.dxt-dots i.on{background:var(--acc,#0f766e)}
.dxt-b{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.dxt-b .dxt-sp{flex:1}
.dxt-b button{min-height:44px;min-width:44px;padding:8px 14px;border-radius:12px;border:1px solid var(--line,#e3ded2);background:var(--card,#fff);color:var(--ink,#1f2a30);font:600 15px/1.2 system-ui,-apple-system,sans-serif;cursor:pointer}
.dxt-b .dxt-skip{border-color:transparent;background:none;text-decoration:underline;padding:8px 6px}
.dxt-b .dxt-next{background:var(--acc,#0f766e);border-color:var(--acc,#0f766e);color:var(--on-acc,#fff)}
.dxt-b button:focus-visible{outline:3px solid var(--acc,#0f766e);outline-offset:2px}
.dxt-b button[hidden]{display:none}
@media (prefers-reduced-motion:reduce){.dxt-hole{transition:none}.dxt-tip p.dxt-in{animation:none}}
`;

let T=null; // tour aperto: {steps,i,j (battuta),ov,prev,inert,onEnd}
export const tourOpen=()=>!!T;

function inject(){
 if(document.getElementById('dxt-css'))return;
 const s=document.createElement('style');s.id='dxt-css';s.textContent=CSS;document.head.appendChild(s);
}
function target(st){
 let e=null;
 try{e=typeof st.el==='function'?st.el():st.el?document.querySelector(st.el):null;}catch(x){e=null;}
 if(!e||!e.isConnected)return null;
 const r=e.getBoundingClientRect(),cs=getComputedStyle(e);
 return r.width>0&&r.height>0&&cs.visibility!=='hidden'?e:null;
}

export function startTour({steps,onEnd,label='Guida',fallback}){
 if(T)endTour('skip');
 inject();
 const ov=document.createElement('div');ov.className='dxt';
 ov.innerHTML=`<div class="dxt-dim"></div><div class="dxt-hole"></div>
  <div class="dxt-tip" role="dialog" aria-modal="true" aria-roledescription="guida" aria-label="${label}" aria-describedby="dxt-p">
   <p class="dxt-n" id="dxt-n"></p><h2 id="dxt-h" tabindex="-1"></h2><p id="dxt-p" aria-live="polite"></p><div class="dxt-dots" aria-hidden="true"></div>
   <div class="dxt-b"><button type="button" class="dxt-skip" data-x="skip">Salta</button><span class="dxt-sp"></span>
    <button type="button" data-x="prev">‹ Indietro</button><button type="button" class="dxt-next" data-x="next">Avanti ›</button></div></div>`;
 // il resto della pagina non si raggiunge con Tab né con il lettore di schermo finché la guida è aperta
 const inert=[...document.body.children].filter(c=>c!==ov&&!c.inert&&c.tagName!=='SCRIPT');
 inert.forEach(c=>{c.inert=true;});
 document.body.appendChild(ov);
 T={steps,i:0,j:0,ov,prev:document.activeElement,inert,onEnd,fallback};
 ov.addEventListener('click',onClick);
 document.addEventListener('keydown',onKey,true);
 addEventListener('resize',place);addEventListener('scroll',place,true);
 show(0);
}

export function endTour(why='skip'){
 if(!T)return;
 const t=T;T=null;
 document.removeEventListener('keydown',onKey,true);
 removeEventListener('resize',place);removeEventListener('scroll',place,true);
 t.inert.forEach(c=>{c.inert=false;});
 t.ov.remove();
 try{t.onEnd?.(why);}catch(e){console.warn(e);}
 // il fuoco torna dove era; se quell'elemento non c'è più (pagina ridisegnata, tour partito da solo) su `fallback()`
 const vis=e=>e&&e.isConnected&&e!==document.body&&typeof e.focus==='function'&&e.getClientRects().length>0;
 let p=t.prev;
 if(!vis(p)){try{p=t.fallback?.();}catch(e){p=null;}}
 if(vis(p))p.focus({preventScroll:true});
}

const nb=st=>st.passi&&st.passi.length?st.passi.length:1; // battute del passo
function show(i,j=0){
 if(!T)return;
 const st=T.steps[i],n=T.steps.length,stesso=T.i===i&&T.ov.dataset.on==='1',m=nb(st);T.i=i;T.j=j=Math.min(Math.max(j,0),m-1);T.ov.dataset.on='1';
 const ln=st.passi&&st.passi[j]||st;
 const q=s=>T.ov.querySelector(s);
 if(stesso){ // altra battuta dello stesso passo: cambiano icona (espressione) e testo, il fumetto resta dov'è
  q('#dxt-h .dxt-ic')?.remove();if(ln.ic||st.ic)q('#dxt-h').insertAdjacentHTML('afterbegin',`<span class="dxt-ic" aria-hidden="true">${ln.ic||st.ic}</span>`);
  const p=q('#dxt-p');p.innerHTML=ln.x;p.classList.remove('dxt-in');void p.offsetWidth;p.classList.add('dxt-in');
  bottoni(i,j,n,m);place();attiva(ln);return;
 }
 try{st.before?.();}catch(e){console.warn(e);}
 q('#dxt-h').innerHTML=(ln.ic||st.ic?`<span class="dxt-ic" aria-hidden="true">${ln.ic||st.ic}</span>`:'')+`<span>${st.t}</span>`;
 q('#dxt-p').innerHTML=ln.x;q('#dxt-p').classList.remove('dxt-in');
 q('.dxt-dots').innerHTML=T.steps.map((_,k)=>`<i class="${k===i?'on':''}"></i>`).join('');
 bottoni(i,j,n,m);attiva(ln);
 // l'elemento può arrivare dopo un ridisegno (menu del gestionale aperto in before): si misura al fotogramma dopo
 requestAnimationFrame(()=>{
  if(!T||T.i!==i)return;
  const e=target(st);
  if(e){
   const r=e.getBoundingClientRect();
   if(r.top<8||r.bottom>innerHeight-8||r.left<0||r.right>innerWidth)e.scrollIntoView({block:'center',inline:'nearest'});
  }
  place();
  q('#dxt-h').focus({preventScroll:true});
 });
}

function attiva(ln){const ic=T&&T.ov.querySelector('#dxt-h .dxt-ic');if(ln.on&&ic)try{ln.on(ic);}catch(e){console.warn(e);}}
function bottoni(i,j,n,m){
 const q=s=>T.ov.querySelector(s),ultimo=i===n-1&&j===m-1;
 q('#dxt-n').textContent=`Passo ${i+1} di ${n}`+(m>1?` · ${j+1}/${m}`:'');
 q('[data-x=prev]').hidden=i===0&&j===0;
 q('[data-x=next]').textContent=ultimo?'Fine ✓':'Avanti ›';
 q('[data-x=skip]').hidden=ultimo;
 const ae=document.activeElement;if(ae&&ae.hidden&&T.ov.contains(ae))q('[data-x=next]').focus({preventScroll:true}); // il pulsante premuto è sparito
}
function place(){
 if(!T)return;
 const st=T.steps[T.i],e=target(st),ov=T.ov,hole=ov.querySelector('.dxt-hole'),tip=ov.querySelector('.dxt-tip');
 const W=innerWidth,H=innerHeight,G=16,tw=Math.min(360,W-2*G);
 tip.classList.remove('up','dn','mid');
 if(!e){
  ov.classList.add('nohole');tip.classList.add('mid');
  tip.style.left=Math.round((W-tw)/2)+'px';tip.style.top=Math.max(G,Math.round((H-tip.offsetHeight)/2))+'px';
  return;
 }
 ov.classList.remove('nohole');
 const r=e.getBoundingClientRect(),pad=6;
 const L=Math.max(2,r.left-pad),Tp=Math.max(2,r.top-pad),R=Math.min(W-2,r.right+pad),B=Math.min(H-2,r.bottom+pad);
 Object.assign(hole.style,{left:L+'px',top:Tp+'px',width:Math.max(0,R-L)+'px',height:Math.max(0,B-Tp)+'px'});
 hole.classList.toggle('round',!!st.round);
 const th=tip.offsetHeight,cx=(L+R)/2;
 const left=Math.round(Math.min(Math.max(cx-tw/2,G),W-G-tw));
 let top;
 if(H-B-12>=th+G){top=B+12;tip.classList.add('dn');}
 else if(Tp-12>=th+G){top=Tp-12-th;tip.classList.add('up');}
 else{top=Math.max(G,H-th-G);tip.classList.add('mid');} // elemento molto grande: fumetto in basso, sopra l'elemento
 tip.style.left=left+'px';tip.style.top=Math.round(top)+'px';
 tip.style.setProperty('--ax',Math.round(Math.min(Math.max(cx-left,24),tw-24))+'px');
}

function go(d){
 if(!T)return;
 const st=T.steps[T.i],m=nb(st),j=T.j+d;
 if(j>=0&&j<m){show(T.i,j);return;}         // battuta successiva o precedente dello stesso passo
 const i=T.i+d;
 if(i<0)return;
 if(i>=T.steps.length){endTour('done');return;}
 T.ov.dataset.on='';show(i,d<0?nb(T.steps[i])-1:0); // tornando indietro si riparte dall'ultima battuta del passo
}
function onClick(ev){
 const b=ev.target.closest('[data-x]');if(!b)return;
 const x=b.dataset.x;
 if(x==='next')go(1);else if(x==='prev')go(-1);else if(x==='skip')endTour('skip');
}
function onKey(ev){
 if(!T)return;
 if(ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();endTour('skip');return;}
 if(ev.key==='ArrowRight'){ev.preventDefault();ev.stopPropagation();go(1);return;}
 if(ev.key==='ArrowLeft'){ev.preventDefault();ev.stopPropagation();go(-1);return;}
 if(ev.key==='Tab'){
  const f=[...T.ov.querySelectorAll('.dxt-tip h2,.dxt-tip button:not([hidden])')];
  const k=f.indexOf(document.activeElement);
  ev.preventDefault();ev.stopPropagation();
  const n=ev.shiftKey?(k<=0?f.length-1:k-1):(k<0||k>=f.length-1?0:k+1);
  f[n].focus();
 }
}
