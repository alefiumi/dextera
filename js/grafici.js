/* Grafici disegnati in SVG, senza librerie (docs/pacchetti.md, «Grafici»).
   - Quesiti LUISS: la tabella dei valori ({titolo, colonne, righe}) di un quesito che parla di un grafico («grafico a torta: …»,
     «istogramma …», «grafico lineare: …») diventa il grafico vero; la tabella resta sotto, chiusa, per il lettore di schermo.
   - Pacchetti (motore «grafico»): funzioni scritte come testo («a*x^2 + b»), lette da un piccolo lettore di espressioni (mai eval: la CSP
     non lo permette e i pacchetti sono solo dati), con parametri, punti e aree.
   Tutto in unità del disegno 640 × 380 (viewBox), il colore del testo segue il tema (currentColor). */

let NID=0;
const W=640,H=380,FONT='font-size="13" fill="currentColor"';
// colori distinguibili in chiaro e in scuro (anche per chi confonde rosso e verde: blu, arancione, verde acqua, viola, giallo, grigio)
export const COLORI=['#2563eb','#ea580c','#0d9488','#9333ea','#ca8a04','#64748b','#db2777','#65a30d'];
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const f2=v=>Math.round(v*100)/100;

// numero scritto all'italiana: «1.200» = 1200, «1,20» = 1.2, «35%» = 35, «−3» = -3; null se non è un numero
export function numIt(s){
 if(typeof s==='number')return Number.isFinite(s)?s:null;
 let t=String(s??'').trim().replace(/[\s€%°]|m²|cm|kg/g,'').replace('−','-');
 if(!t)return null;
 if(/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t))t=t.replace(/\./g,'');
 t=t.replace(',','.');
 return /^-?\d+(\.\d+)?$/.test(t)?parseFloat(t):null;
}
// che grafico è una tabella LUISS: dal campo «g» se c'è, altrimenti dall'inizio del titolo; null = è una tabella e resta tabella
export function tipoTab(tb){
 if(!tb)return null;
 if(['torta','barre','linee'].includes(tb.g))return tb.g;
 const t=String(tb.titolo||'').toLowerCase();
 if(/^(grafico a )?torta|^aerogramma/.test(t))return 'torta';
 if(/^istogramma|^grafico a barre|^barre/.test(t))return 'barre';
 if(/^grafico (lineare|a linee|a linea)|^andamento/.test(t))return 'linee';
 return null;
}
// tabella LUISS → descrizione del grafico; null se i numeri non tornano (allora si mostra la tabella)
export function daTabella(tb){
 const tipo=tipoTab(tb);if(!tipo||!Array.isArray(tb.colonne)||!Array.isArray(tb.righe)||!tb.righe.length)return null;
 const titolo=String(tb.titolo||'').replace(/^[^:]*:\s*/,'');
 if(tipo==='torta'){
  const fette=tb.righe.map(r=>({n:String(r[0]),v:numIt(r[1]),t:String(r[1])}));
  return fette.every(f=>f.v!=null&&f.v>=0)?{tipo,titolo,fette}:null;
 }
 const cat=tb.colonne.slice(1).map(String),serie=tb.righe.map(r=>({n:String(r[0]),v:r.slice(1).map(numIt),t:r.slice(1).map(String)}));
 if(!cat.length||serie.some(s=>s.v.length!==cat.length||s.v.some(v=>v==null)))return null;
 return {tipo,titolo,cat,serie,asse:tb.colonne[0]?String(tb.colonne[0]):''};
}

/* ---------- scala dell'asse: valori «tondi» ---------- */
function scala(lo,hi,n=5){
 if(!(hi>lo)){hi=lo+1;}
 const raw=(hi-lo)/n,p=Math.pow(10,Math.floor(Math.log10(raw))),m=raw/p,step=(m<=1?1:m<=2?2:m<=2.5?2.5:m<=5?5:10)*p;
 const a=Math.floor(lo/step+1e-9)*step,b=Math.ceil(hi/step-1e-9)*step,ticks=[];
 for(let v=a;v<=b+step*1e-6;v+=step)ticks.push(+v.toFixed(10));
 return {a,b,step,ticks};
}
const numTxt=v=>{const s=Math.abs(v)>=1e4?Math.round(v).toLocaleString('it-IT'):(+v.toFixed(4)).toLocaleString('it-IT',{maximumFractionDigits:4});return s.replace('-','−');};

/* ---------- disegno ---------- */
function legenda(voci,y0){
 // voci [{n, c}] su più righe se serve
 let x=56,y=y0,out='';
 for(const v of voci){const w=22+Math.min(28,v.n.length)*7.2+18;if(x+w>W-10){x=56;y+=20;}
  out+=`<rect x="${x}" y="${y-10}" width="14" height="14" rx="3" fill="${v.c}"/><text x="${x+20}" y="${y+1}" ${FONT}>${esc(v.n)}</text>`;x+=w;}
 return {svg:out,h:y-y0+20};
}
function torta(g){
 const tot=g.fette.reduce((s,f)=>s+f.v,0)||1,cx=200,cy=190,r=150;let a=-Math.PI/2,out='';
 g.fette.forEach((f,i)=>{
  const da=f.v/tot*Math.PI*2,c=COLORI[i%COLORI.length],a1=a+da,large=da>Math.PI?1:0;
  const p=(t,rr=r)=>[f2(cx+rr*Math.cos(t)),f2(cy+rr*Math.sin(t))];
  if(g.fette.length===1)out+=`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${c}"/>`;
  else out+=`<path d="M${cx},${cy}L${p(a)}A${r},${r} 0 ${large} 1 ${p(a1)}Z" fill="${c}" stroke="var(--card,#fff)" stroke-width="2"/>`;
  // etichetta dentro la fetta se è abbastanza grande (bianco su colore), altrimenti solo in legenda
  if(da>0.32){const [x,y]=p(a+da/2,r*0.64);out+=`<text x="${x}" y="${y+5}" text-anchor="middle" font-size="15" font-weight="700" fill="#fff">${esc(f.t)}</text>`;}
  a=a1;});
 // legenda a destra: colore, voce e valore
 const leg=g.fette.map((f,i)=>`<rect x="390" y="${58+i*30}" width="16" height="16" rx="3" fill="${COLORI[i%COLORI.length]}"/><text x="414" y="${71+i*30}" ${FONT} font-size="15">${esc(f.n)} <tspan font-weight="700">${esc(f.t)}</tspan></text>`).join('');
 return {svg:out+leg,h:H};
}
function assi(cat,sc,y0,y1,x0,x1,unita){
 let out='';
 for(const t of sc.ticks){const y=f2(y1-(t-sc.a)/(sc.b-sc.a)*(y1-y0));
  out+=`<line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" stroke="currentColor" stroke-opacity="${t===0?.55:.14}"/><text x="${x0-8}" y="${y+4}" text-anchor="end" ${FONT} fill-opacity=".8">${numTxt(t)}</text>`;}
 out+=`<line x1="${x0}" y1="${y0}" x2="${x0}" y2="${y1}" stroke="currentColor" stroke-opacity=".55"/>`;
 if(unita)out+=`<text x="${x0-8}" y="${y0-14}" text-anchor="end" ${FONT} fill-opacity=".8">${esc(unita)}</text>`;
 return out;
}
function barre(g){
 const vs=g.serie.flatMap(s=>s.v),sc=scala(Math.min(0,...vs),Math.max(0,...vs)),x0=64,x1=W-16,y0=34,y1=290;
 const nC=g.cat.length,nS=g.serie.length,gw=(x1-x0)/nC,bw=Math.min(46,gw*0.8/nS),Y=v=>y1-(v-sc.a)/(sc.b-sc.a)*(y1-y0);
 let out=assi(g.cat,sc,y0,y1,x0,x1,g.unita);
 g.cat.forEach((c,ci)=>{
  const gx=x0+gw*ci+(gw-bw*nS)/2;
  g.serie.forEach((s,si)=>{const v=s.v[ci],x=f2(gx+bw*si),y=Y(Math.max(0,v)),h=Math.abs(Y(v)-Y(0));
   out+=`<rect x="${x}" y="${f2(y)}" width="${f2(bw-3)}" height="${f2(Math.max(h,1))}" rx="2" fill="${COLORI[si%COLORI.length]}"/>`;
   out+=`<text x="${f2(x+(bw-3)/2)}" y="${f2(v>=0?y-5:y+h+14)}" text-anchor="middle" font-size="${nS*nC>18?10:12}" fill="currentColor">${esc(s.t?s.t[ci]:numTxt(v))}</text>`;});
  out+=`<text x="${f2(x0+gw*ci+gw/2)}" y="${y1+20}" text-anchor="middle" ${FONT}>${esc(c)}</text>`;
 });
 let h=y1+30;
 if(nS>1){const l=legenda(g.serie.map((s,i)=>({n:s.n,c:COLORI[i%COLORI.length]})),h+12);out+=l.svg;h+=l.h+8;}
 else if(g.serie[0]&&g.serie[0].n)out+=`<text x="${x0}" y="${h+14}" ${FONT} fill-opacity=".8">${esc(g.serie[0].n)}</text>`,h+=22;
 return {svg:out,h};
}
function linee(g){
 const vs=g.serie.flatMap(s=>s.v),lo=Math.min(...vs),hi=Math.max(...vs),pad=(hi-lo)*0.15||Math.abs(hi)*0.1||1;
 // l'asse parte da zero se i dati sono vicini a zero, altrimenti stringe sui dati (come nei grafici dei test): la griglia lo rende leggibile
 const sc=scala(lo>=0&&lo<(hi-lo)*0.6?0:lo-pad,hi+pad*0.5),x0=64,x1=W-24,y0=34,y1=290;
 const n=g.cat.length,X=i=>x0+20+(x1-x0-40)*(n>1?i/(n-1):.5),Y=v=>y1-(v-sc.a)/(sc.b-sc.a)*(y1-y0);
 let out=assi(g.cat,sc,y0,y1,x0,x1,g.unita);
 g.cat.forEach((c,i)=>{out+=`<line x1="${f2(X(i))}" y1="${y0}" x2="${f2(X(i))}" y2="${y1}" stroke="currentColor" stroke-opacity=".07"/><text x="${f2(X(i))}" y="${y1+20}" text-anchor="middle" ${FONT}>${esc(c)}</text>`;});
 g.serie.forEach((s,si)=>{const c=COLORI[si%COLORI.length];
  out+=`<polyline fill="none" stroke="${c}" stroke-width="3" stroke-linejoin="round" points="${s.v.map((v,i)=>f2(X(i))+','+f2(Y(v))).join(' ')}"/>`;
  s.v.forEach((v,i)=>{out+=`<circle cx="${f2(X(i))}" cy="${f2(Y(v))}" r="4.5" fill="${c}" stroke="var(--card,#fff)" stroke-width="1.5"/><text x="${f2(X(i))}" y="${f2(Y(v)-10)}" text-anchor="middle" font-size="12" fill="currentColor">${esc(s.t?s.t[i]:numTxt(v))}</text>`;});});
 let h=y1+30;
 if(g.serie.length>1){const l=legenda(g.serie.map((s,i)=>({n:s.n,c:COLORI[i%COLORI.length]})),h+12);out+=l.svg;h+=l.h+8;}
 else if(g.serie[0]&&g.serie[0].n)out+=`<text x="${x0}" y="${h+14}" ${FONT} fill-opacity=".8">${esc(g.serie[0].n)}</text>`,h+=22;
 return {svg:out,h};
}

/* ---------- funzioni (pacchetti, motore «grafico») ---------- */
// lettore di espressioni: numeri, x e parametri, + − * / ^, parentesi, moltiplicazione sottintesa (2x, 3(x+1)), funzioni e costanti.
// Restituisce una funzione (env) => numero. Errore con il punto in cui si ferma.
const FUN={sin:Math.sin,cos:Math.cos,tan:Math.tan,sqrt:Math.sqrt,radice:Math.sqrt,abs:Math.abs,exp:Math.exp,ln:Math.log,log:Math.log10,arcsin:Math.asin,arccos:Math.acos,arctan:Math.atan,floor:Math.floor,ceil:Math.ceil};
const COST={pi:Math.PI,π:Math.PI,e:Math.E};
export function espressione(src,nomi=['x']){
 const s=String(src??'').replace(/\s+/g,'').replace(/[−–]/g,'-').replace(/[·×]/g,'*').replace(/,/g,'.');
 if(!s||s.length>300)throw new Error('espressione vuota o troppo lunga');
 let i=0;
 const err=m=>{throw new Error(`${m} (alla posizione ${i+1} di «${src}»)`);};
 const peek=()=>s[i];
 const num=()=>{const m=/^\d+(\.\d+)?/.exec(s.slice(i));if(!m)err('numero atteso');i+=m[0].length;const v=parseFloat(m[0]);return ()=>v;};
 const ident=()=>{const m=/^[a-zA-Zπ][a-zA-Z0-9_]*/.exec(s.slice(i));if(!m)err('nome atteso');i+=m[0].length;return m[0];};
 function atom(){
  const c=peek();
  if(c==='('){i++;const e=expr();if(peek()!==')')err('manca «)»');i++;return e;}
  if(/[\d.]/.test(c||''))return num();
  if(/[a-zA-Zπ]/.test(c||'')){const id=ident();
   if(FUN[id]){if(peek()!=='(')err(`«${id}» vuole le parentesi`);i++;const a=expr();if(peek()!==')')err('manca «)»');i++;const f=FUN[id];return env=>f(a(env));}
   if(nomi.includes(id))return env=>env[id];
   if(id in COST){const v=COST[id];return ()=>v;}
   err(`«${id}» sconosciuto`);}
  err(c?`«${c}» inatteso`:'espressione incompleta');
 }
 function power(){const b=atom();if(peek()==='^'){i++;const e=unary();return env=>Math.pow(b(env),e(env));}return b;}
 function unary(){if(peek()==='-'){i++;const a=unary();return env=>-a(env);}if(peek()==='+'){i++;return unary();}return power();}
 function term(){let a=unary();
  for(;;){const c=peek();
   if(c==='*'||c==='/'){i++;const b=unary(),l=a;a=c==='*'?env=>l(env)*b(env):env=>l(env)/b(env);}
   else if(c&&/[a-zA-Zπ(\d]/.test(c)){const b=power(),l=a;a=env=>l(env)*b(env);} // moltiplicazione sottintesa: 2x, 3(x+1), x(x-1)
   else return a;}}
 function expr(){let a=term();for(;;){const c=peek();if(c!=='+'&&c!=='-')return a;i++;const b=term(),l=a;a=c==='+'?env=>l(env)+b(env):env=>l(env)-b(env);}}
 const f=expr();if(i<s.length)err(`«${s[i]}» inatteso`);
 return f;
}
// valori dei parametri: {a:{v,min,max,passo,n}} → {a: valore}
export const paramVal=(P,vals={})=>Object.fromEntries(Object.entries(P||{}).map(([k,p])=>[k,vals[k]??p.v]));
function funzione(g,vals){
 const P=paramVal(g.param,vals),nomi=['x',...Object.keys(P)],x0=64,x1=W-20,y0=24,y1=310;
 const [xa,xb]=g.x||[-5,5],curve=(g.curve||[]).map(c=>({...c,fn:espressione(c.f,nomi)}));
 // asse y: dato, altrimenti dai valori delle curve (con margine)
 let ya,yb;
 if(g.y){[ya,yb]=g.y;}else{const vs=[];curve.forEach(c=>{for(let k=0;k<=60;k++){const x=xa+(xb-xa)*k/60,v=c.fn({...P,x});if(Number.isFinite(v))vs.push(v);}});
  ya=Math.min(0,...vs);yb=Math.max(0,...vs);const pd=(yb-ya)*0.1||1;ya-=pd;yb+=pd;}
 // intervallo dato: esattamente quello, con le tacche tonde che ci cadono dentro; y calcolata: intervallo tondo
 const fit=(lo,hi,n)=>{const t=scala(lo,hi,n);return {a:lo,b:hi,ticks:t.ticks.filter(v=>v>=lo-1e-9&&v<=hi+1e-9)};};
 const sx=fit(xa,xb,8),sy=g.y?fit(ya,yb,6):scala(ya,yb,6),X=x=>x0+(x-sx.a)/(sx.b-sx.a)*(x1-x0),Y=y=>y1-(y-sy.a)/(sy.b-sy.a)*(y1-y0);
 const cid='gclip'+(++NID);
 let out=`<clipPath id="${cid}"><rect x="${x0}" y="${y0}" width="${x1-x0}" height="${y1-y0}"/></clipPath>`;
 for(const t of sy.ticks){const y=f2(Y(t));out+=`<line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" stroke="currentColor" stroke-opacity="${t===0?.6:.12}"/><text x="${x0-6}" y="${y+4}" text-anchor="end" ${FONT} fill-opacity=".8">${numTxt(t)}</text>`;}
 for(const t of sx.ticks){const x=f2(X(t));out+=`<line x1="${x}" y1="${y0}" x2="${x}" y2="${y1}" stroke="currentColor" stroke-opacity="${t===0?.6:.12}"/><text x="${x}" y="${y1+18}" text-anchor="middle" ${FONT} fill-opacity=".8">${numTxt(t)}</text>`;}
 if(g.assi&&g.assi.x)out+=`<text x="${x1}" y="${y1+36}" text-anchor="end" ${FONT} font-weight="600">${esc(g.assi.x)}</text>`;
 if(g.assi&&g.assi.y)out+=`<text x="${x0}" y="${y0-8}" ${FONT} font-weight="600">${esc(g.assi.y)}</text>`;
 let body='';
 curve.forEach((c,ci)=>{const col=c.colore||COLORI[ci%COLORI.length],N=400;let d='',prev=null;
  for(let k=0;k<=N;k++){const x=sx.a+(sx.b-sx.a)*k/N,v=c.fn({...P,x}),ok=Number.isFinite(v)&&Math.abs(v)<1e6;
   if(c.da!=null&&x<c.da||c.a!=null&&x>c.a){prev=null;continue;}
   if(!ok){prev=null;continue;}
   const py=Y(v);
   // salto (asintoto): si stacca la linea invece di unire i due rami
   d+=(prev==null||Math.abs(py-prev)>(y1-y0)*1.5?'M':'L')+f2(X(x))+','+f2(Math.max(-2000,Math.min(2000,py)));prev=py;}
  body+=`<path d="${d}" fill="none" stroke="${col}" stroke-width="3"${c.tratteggio?' stroke-dasharray="8 6"':''}/>`;});
 for(const p of g.punti||[]){
  let px=p.x,py=p.y;
  // punto calcolato: x data e y dalla curva n (es. equilibrio), oppure x e y come espressioni dei parametri
  if(typeof px==='string')px=espressione(px,nomi.filter(n=>n!=='x'))(P);
  if(typeof py==='string')py=espressione(py,nomi)({...P,x:px});
  if(!Number.isFinite(px)||!Number.isFinite(py))continue;
  const X1=f2(X(px)),Y1=f2(Y(py));
  if(p.guide)body+=`<path d="M${X1},${Y1}V${y1}M${X1},${Y1}H${x0}" stroke="currentColor" stroke-opacity=".5" stroke-dasharray="4 4" fill="none"/>`;
  body+=`<circle cx="${X1}" cy="${Y1}" r="5.5" fill="${p.colore||'currentColor'}" stroke="var(--card,#fff)" stroke-width="2"/>${p.n?`<text x="${X1+9}" y="${Y1-9}" ${FONT} font-weight="700">${esc(p.n)}</text>`:''}`;}
 out+=`<g clip-path="url(#${cid})">${body}</g>`;
 let h=y1+40;
 const named=curve.filter(c=>c.n);
 if(named.length){const l=legenda(curve.map((c,i)=>({n:c.n||'',c:c.colore||COLORI[i%COLORI.length]})).filter(v=>v.n),h+8);out+=l.svg;h+=l.h+4;}
 return {svg:out,h};
}

// grafico intero: <figure> con l'svg (role img e testo alternativo) e, se c'è, la tabella dei dati chiusa sotto
export function graficoSvg(g,{vals,alt,tabella}={}){
 let r;
 try{r=g.tipo==='torta'?torta(g):g.tipo==='barre'?barre(g):g.tipo==='linee'?linee(g):g.tipo==='funzione'?funzione(g,vals):null;}
 catch(e){return `<p class="msg err">Grafico non disegnabile: ${esc(e.message)}</p>`;}
 if(!r)return '';
 const lab=alt||(g.titolo?'Grafico: '+g.titolo:'Grafico');
 return `<figure class="gfx">${g.titolo?`<figcaption>${esc(g.titolo)}</figcaption>`:''}<svg viewBox="0 0 ${W} ${Math.ceil(r.h)}" role="img" aria-label="${esc(lab)}" xmlns="http://www.w3.org/2000/svg">${r.svg}</svg>${tabella?`<details class="gfxd"><summary>Dati del grafico in tabella</summary>${tabella}</details>`:''}</figure>`;
}

/* ---------- controllo di un grafico dei pacchetti (validatore in pacchetto.js) ----------
   {tipo:'funzione', titolo, x:[min,max], y?:[min,max], assi?:{x,y}, curve:[{f, n?, colore?, tratteggio?, da?, a?}], param?:{nome:{v,min,max,passo?,n?}},
    punti?:[{x, y, n?, guide?, colore?}]} · {tipo:'barre'|'linee', titolo, cat:[…], serie:[{n, v:[numeri]}], unita?} · {tipo:'torta', titolo, fette:[{n, v}]} */
export const TIPI_GRAFICO=['funzione','barre','linee','torta'];
const COLRE=/^#[0-9a-f]{6}$/i,NOMEP=/^[a-wyzA-Z][a-zA-Z0-9_]{0,11}$/,fin=v=>typeof v==='number'&&Number.isFinite(v),sOk=(v,a,b)=>typeof v==='string'&&v.trim().length>=a&&v.length<=b;
export function validaGrafico(g,dove,E){
 if(!g||typeof g!=='object'||Array.isArray(g)){E(dove+': «grafico» non è un oggetto.');return;}
 if(!TIPI_GRAFICO.includes(g.tipo)){E(`${dove}: «grafico.tipo» è ${TIPI_GRAFICO.map(x=>'«'+x+'»').join(', ')}.`);return;}
 if(g.titolo!=null&&!sOk(g.titolo,0,120))E(dove+': «grafico.titolo» al massimo 120 caratteri.');
 if(g.tipo==='torta'){
  if(!Array.isArray(g.fette)||g.fette.length<2||g.fette.length>8||g.fette.some(f=>!f||!sOk(f.n,1,40)||!fin(f.v)||f.v<0))E(dove+': «grafico.fette» da 2 a 8, {n: nome, v: numero ≥ 0}.');
  return;}
 if(g.tipo==='barre'||g.tipo==='linee'){
  const C=g.cat;
  if(!Array.isArray(C)||!C.length||C.length>24||C.some(c=>!sOk(String(c),1,24))){E(dove+': «grafico.cat» (categorie sull\'asse orizzontale) da 1 a 24, testi brevi.');return;}
  if(!Array.isArray(g.serie)||!g.serie.length||g.serie.length>6)E(dove+': «grafico.serie» da 1 a 6.');
  else g.serie.forEach((s,i)=>{if(!s||!sOk(s.n,0,40)||!Array.isArray(s.v)||s.v.length!==C.length||s.v.some(v=>!fin(v)))E(`${dove}: serie ${i+1}: {n: nome, v: ${C.length} numeri, uno per categoria}.`);});
  if(g.unita!=null&&!sOk(g.unita,0,20))E(dove+': «grafico.unita» al massimo 20 caratteri.');
  return;}
 // funzione
 if(!Array.isArray(g.x)||g.x.length!==2||!g.x.every(fin)||!(g.x[1]>g.x[0]))E(dove+': «grafico.x» è [minimo, massimo] dell\'asse orizzontale.');
 if(g.y!=null&&(!Array.isArray(g.y)||g.y.length!==2||!g.y.every(fin)||!(g.y[1]>g.y[0])))E(dove+': «grafico.y» è [minimo, massimo] dell\'asse verticale (facoltativo).');
 if(g.assi!=null&&(typeof g.assi!=='object'||(g.assi.x!=null&&!sOk(g.assi.x,0,30))||(g.assi.y!=null&&!sOk(g.assi.y,0,30))))E(dove+': «grafico.assi» {x, y}: nomi degli assi, al massimo 30 caratteri.');
 const P=g.param||{},np=Object.keys(P);
 if(typeof P!=='object'||Array.isArray(P)||np.length>4)E(dove+': «grafico.param» al massimo 4 parametri {nome: {v, min, max, passo, n}}.');
 else for(const k of np){const p=P[k];if(!NOMEP.test(k)||k in FUN||k in COST)E(`${dove}: parametro «${k}»: nome di lettere e cifre, non «x», né una funzione o una costante.`);
  else if(!p||!fin(p.v)||!fin(p.min)||!fin(p.max)||!(p.max>p.min)||p.v<p.min||p.v>p.max||(p.passo!=null&&!(fin(p.passo)&&p.passo>0))||(p.n!=null&&!sOk(p.n,0,40)))E(`${dove}: parametro «${k}»: {v: valore iniziale, min, max, passo, n: nome}, con min ≤ v ≤ max.`);}
 const nomi=['x',...np];
 if(!Array.isArray(g.curve)||!g.curve.length||g.curve.length>6)E(dove+': «grafico.curve» da 1 a 6 curve {f: "2x + 1", n: nome}.');
 else g.curve.forEach((c,i)=>{const dc=`${dove}: curva ${i+1}`;
  if(!c||!sOk(c.f,1,300)){E(dc+': «f» (la funzione, es. «a*x^2 + 1») obbligatoria.');return;}
  try{espressione(c.f,nomi);}catch(e){E(`${dc}: ${e.message}.`);}
  if(c.n!=null&&!sOk(c.n,0,40))E(dc+': «n» al massimo 40 caratteri.');
  if(c.colore!=null&&!COLRE.test(c.colore))E(dc+': «colore» come «#2563eb».');
  if((c.da!=null&&!fin(c.da))||(c.a!=null&&!fin(c.a)))E(dc+': «da» e «a» (tratto della curva) sono numeri.');});
 if(g.punti!=null){if(!Array.isArray(g.punti)||g.punti.length>12)E(dove+': «grafico.punti» al massimo 12.');
  else g.punti.forEach((p,i)=>{const dp=`${dove}: punto ${i+1}`;
   if(!p){E(dp+': vuoto.');return;}
   for(const [k,names] of [['x',np],['y',nomi]]){const v=p[k];if(fin(v))continue;
    if(typeof v!=='string'){E(`${dp}: «${k}» è un numero o un'espressione.`);continue;}try{espressione(v,names);}catch(e){E(`${dp}, «${k}»: ${e.message}.`);}}
   if(p.n!=null&&!sOk(p.n,0,20))E(dp+': «n» al massimo 20 caratteri.');
   if(p.colore!=null&&!COLRE.test(p.colore))E(dp+': «colore» come «#2563eb».');});}
}
