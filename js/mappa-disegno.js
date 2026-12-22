/* v0.242.0 (editor delle galassie, fase E1): disegno della mappa (galassia, sistema, pianeta), tolto da path.js e riusato dal
   gestionale (admin/editor.js). Non legge lo stato del giocatore: tutto arriva dalla «fonte» D, che ha le stesse funzioni di
   percorso.js (corso, corsi, pianeti, satelliti, look, planetGlow…) più apreTxt, mieiCorsi, arr e mappaCorsi. L'app usa come
   fonte percorso.js con il calendario (path.js), il gestionale una fonte fatta dalla bozza con tutto aperto. Stile: css/mappa.css. */
let D=null; // D.senzaAccesi (gestionale): niente «accesi» nelle scritte, contano i progressi dello studente
export const usaFonte=f=>{D=f;};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// simboli degli stati (oltre al colore e alla parola): cerchio vuoto, anello, pieno; pieno con l'orologio (da ripassare),
// pieno con i raggi (brillante)
const RAYS=(cx,cy,r)=>[0,45,90,135,180,225,270,315].map(a=>{const c=Math.cos(a*Math.PI/180),s=Math.sin(a*Math.PI/180);return `<line x1="${(cx+c*(r+2)).toFixed(1)}" y1="${(cy+s*(r+2)).toFixed(1)}" x2="${(cx+c*(r+5)).toFixed(1)}" y2="${(cy+s*(r+5)).toFixed(1)}"/>`;}).join('');
const CLOCK=(cx,cy,r)=>`<path class="clk" d="M${cx} ${cy-r*.6}V${cy}l${r*.45} ${r*.3}" fill="none"/>`;
export function sym(st,r=9,cx=0,cy=0){
 if(st==='brillante')return `<g class="rays">${RAYS(cx,cy,r-3)}</g><circle class="sy acc" cx="${cx}" cy="${cy}" r="${r-3}"/>`;
 if(st==='ripassare')return `<circle class="sy rip" cx="${cx}" cy="${cy}" r="${r}"/>${CLOCK(cx,cy,r)}`;
 if(st==='acceso')return `<circle class="sy acc" cx="${cx}" cy="${cy}" r="${r}"/>`;
 if(st==='orbita')return `<circle class="sy orb" cx="${cx}" cy="${cy}" r="${r-2}" stroke-width="4"/>`;
 return `<circle class="sy nuovo" cx="${cx}" cy="${cy}" r="${r-1}" stroke-width="2"/>`;
}
export const symIcon=st=>`<svg class="si" viewBox="-11 -11 22 22" width="22" height="22" aria-hidden="true">${sym(st)}</svg>`;
// testo su più righe nell'SVG (al massimo ~16 caratteri per riga)
export function lines(t,max=16){const w=String(t).split(' '),out=[''];for(const x of w){if((out.at(-1)+' '+x).trim().length>max&&out.at(-1))out.push(x);else out[out.length-1]=(out.at(-1)+' '+x).trim();}return out;}
export const svgText=(x,y,t,cls,max,lh=14)=>lines(t,max).map((l,i)=>`<text x="${x}" y="${y+i*lh}" text-anchor="middle" class="${cls}">${esc(l)}</text>`).join('');
// stelle del fondo: sempre le stesse (generatore pseudo-casuale con seme fisso), niente movimento; anche fuori dal viewBox,
// così sul computer (riquadro più largo del disegno) il cielo riempie tutto il riquadro
export function stars(w,h,n,seed=7){let x=seed,o='';const r=()=>(x=(x*16807)%2147483647)/2147483647;
 for(let i=0;i<n;i++)o+=`<circle cx="${(r()*w*3-w).toFixed(1)}" cy="${(r()*h*1.6-h*.3).toFixed(1)}" r="${(r()*1.1+.3).toFixed(2)}" opacity="${(r()*.6+.25).toFixed(2)}"/>`;
 return `<g class="stars" aria-hidden="true">${o}</g>`;}
// sfumature dei corpi celesti (luce dall'alto a sinistra) e alone
// colori dei pianeti: una famiglia per ogni sole (stesso ordine di SUNS), un tono diverso per ogni pianeta del corso; sempre colorati,
// anche «da iniziare» (solo più scuri). Corpo (sole giallo): toni caldi senza l'oro dei satelliti accesi; neurologia (sole lilla): viola
const PCS=[
 [['#fdba74','#ea580c'],['#fda4af','#e11d48'],['#f0b48a','#9a3412'],['#fcd34d','#b45309'],['#f9a8d4','#be185d']],
 [['#ddd6fe','#7c3aed'],['#f5d0fe','#a21caf'],['#c7d2fe','#4338ca'],['#f0c6e8','#9d2b7a'],['#e9d5ff','#6b21a8']],
 [['#fecaca','#dc2626'],['#fda4af','#be123c'],['#fdba74','#c2410c'],['#f9a8d4','#9d174d'],['#fca5a5','#7f1d1d']],
 [['#bfdbfe','#2563eb'],['#a5f3fc','#0891b2'],['#c7d2fe','#4f46e5'],['#99f6e4','#0f766e'],['#93c5fd','#1e3a8a']],
 [['#bbf7d0','#16a34a'],['#d9f99d','#65a30d'],['#99f6e4','#0d9488'],['#a7f3d0','#047857'],['#fef08a','#a16207']],
 [['#fbcfe8','#db2777'],['#f5d0fe','#c026d3'],['#fecdd3','#e11d48'],['#f9a8d4','#9d174d'],['#fde2f3','#be185d']],
 [['#a5f3fc','#0891b2'],['#bae6fd','#0284c7'],['#99f6e4','#0f766e'],['#cffafe','#155e75'],['#c7d2fe','#4338ca']],
 [['#fed7aa','#ea580c'],['#fdba74','#c2410c'],['#fecaca','#b91c1c'],['#fde68a','#b45309'],['#ffedd5','#9a3412']],
 [['#d9f99d','#65a30d'],['#bbf7d0','#16a34a'],['#fef08a','#a16207'],['#a7f3d0','#047857'],['#ecfccb','#3f6212']],
 [['#e2e8f0','#475569'],['#e0e7ff','#4f46e5'],['#f1f5f9','#334155'],['#dbeafe','#1e40af'],['#f5f5f4','#57534e']],
 [['#c7d2fe','#4f46e5'],['#bfdbfe','#1d4ed8'],['#ddd6fe','#6d28d9'],['#a5b4fc','#3730a3'],['#e0e7ff','#4338ca']],
 [['#f5d0fe','#c026d3'],['#fbcfe8','#db2777'],['#e9d5ff','#9333ea'],['#f0abfc','#a21caf'],['#fae8ff','#86198f']],
 [['#99f6e4','#0d9488'],['#a7f3d0','#059669'],['#a5f3fc','#0e7490'],['#ccfbf1','#115e59'],['#bbf7d0','#15803d']],
 [['#fecdd3','#e11d48'],['#fed7aa','#ea580c'],['#fda4af','#be123c'],['#fbcfe8','#be185d'],['#ffe4e6','#9f1239']],
 [['#bae6fd','#0284c7'],['#bfdbfe','#2563eb'],['#a5f3fc','#0891b2'],['#c7d2fe','#4f46e5'],['#e0f2fe','#075985']],
 [['#fef08a','#ca8a04'],['#fde68a','#b45309'],['#fed7aa','#c2410c'],['#d9f99d','#65a30d'],['#fef9c3','#854d0e']]];
// sole di ogni corso nel colore del suo satellite nel logo di avvio (COLORI in logo.js, stessa posizione in mappa.json): corpo giallo,
// neurologia viola, poi rosso, azzurro, verde, rosa, ciano, arancio, lime, argento, indaco, poi i 5 sistemi del Corso Standard ABA (fucsia, verde acqua, rosa, celeste, oro): 16 colori diversi, uno per corso di mappa.json, così dentro
// un percorso non ci sono due corsi dello stesso colore (testi.py controlla che i corsi non siano più di 16: oltre, aggiungi colori qui, in PCS e in COLORI)
const SUNS=[['#fff3c4','#f6b93b','#e07b12'],['#ede9fe','#a78bfa','#6d28d9'],['#fee2e2','#f87171','#b91c1c'],['#dbeafe','#60a5fa','#1d4ed8'],['#d1fae5','#34d399','#047857'],
 ['#fce7f3','#f472b6','#be185d'],['#cffafe','#22d3ee','#0e7490'],['#ffedd5','#fb923c','#c2410c'],['#ecfccb','#a3e635','#4d7c0f'],['#f8fafc','#cbd5e1','#64748b'],['#e0e7ff','#818cf8','#4338ca'],
 ['#fae8ff','#e879f9','#a21caf'],['#ccfbf1','#2dd4bf','#0f766e'],['#ffe4e6','#fb7185','#be123c'],['#e0f2fe','#38bdf8','#0369a1'],['#fef9c3','#facc15','#a16207']];
const sunIdx=c=>Math.max(0,D.mappaCorsi().indexOf(c))%SUNS.length;
const DEFS=`<defs>${SUNS.map(([a,b,c],i)=>`<radialGradient id="gsun${i}" cx=".38" cy=".35" r=".7"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient><radialGradient id="ghs${i}"><stop offset=".55" stop-color="${b}" stop-opacity=".35"/><stop offset="1" stop-color="${b}" stop-opacity="0"/></radialGradient>`).join('')}
 <radialGradient id="gcore"><stop offset="0" stop-color="#fff4d6" stop-opacity=".55"/><stop offset=".35" stop-color="#c4b5fd" stop-opacity=".22"/><stop offset="1" stop-color="#6366f1" stop-opacity="0"/></radialGradient>
 ${['#8b5cf6','#3b82f6','#ec4899'].map((c,k)=>`<radialGradient id="gneb${k}"><stop offset="0" stop-color="${c}" stop-opacity=".16"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')}
 <radialGradient id="ghalo"><stop offset=".55" stop-color="#f6b93b" stop-opacity=".35"/><stop offset="1" stop-color="#f6b93b" stop-opacity="0"/></radialGradient>
 <radialGradient id="glit" cx=".38" cy=".35" r=".7"><stop offset="0" stop-color="#fff3c4"/><stop offset="1" stop-color="#f0b429"/></radialGradient>
 <radialGradient id="goff" cx=".38" cy=".35" r=".7"><stop offset="0" stop-color="#6b7499"/><stop offset="1" stop-color="#363d5e"/></radialGradient>
 ${PCS.flatMap((F,f)=>F.map(([a,b],k)=>`<radialGradient id="gp${f}-${k}" cx=".38" cy=".35" r=".7"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient><radialGradient id="gh${f}-${k}"><stop offset=".45" stop-color="${a}" stop-opacity=".55"/><stop offset="1" stop-color="${b}" stop-opacity="0"/></radialGradient>`)).join('')}</defs>`;
const svgOpen=(h,label,w=360)=>`<svg class="map" viewBox="0 0 ${w} ${h}" role="group" aria-label="${esc(label)}">${DEFS}${stars(w,h,Math.round(w*h/500))}`;
// colore del pianeta: famiglia del sole del suo corso, tono dalla posizione nel corso
const pcol=pl=>{const c=D.corsoOf(pl),F=PCS[sunIdx(c)];return sunIdx(c)+'-'+Math.max(0,D.pianeti(c).indexOf(pl))%F.length;};
// pianeta con la sua luce (planetGlow in percorso.js): da iniziare colorato ma scuro (velo) e senza alone; poi l'alone cresce e
// il velo si toglie man mano che si avanza; dopo l'esame cala piano piano quando si avvicina il ripasso; orologio se da ripassare
export function planetBody(pl,x,y,r){
 const g=D.planetGlow(pl),v=g.v,f=n=>n.toFixed(2),i=pcol(pl);
 const halo=v>0?`<circle cx="${x}" cy="${y}" r="${f(r*(1.35+.75*v))}" fill="url(#gh${i})" opacity="${f(.25+.75*v)}"/>`:'';
 const body=`<circle cx="${x}" cy="${y}" r="${r}" fill="url(#gp${i})"/>`;
 const veil=g.st==='nuovo'?.18:.28*(1-v),vl=veil>.01?`<circle cx="${x}" cy="${y}" r="${r}" fill="#05071a" opacity="${f(veil)}"/>`:'';
 const ring=g.st==='esperto'&&v>.9?`<circle cx="${x}" cy="${y}" r="${f(r+3)}" fill="none" stroke="#fde68a" stroke-opacity=".7" stroke-width="1.2"/>`:'';
 const cr=Math.max(5,r*.32),cx=f(x+r*.72),cy=f(y-r*.72);
 const clk=g.st==='ripassare'&&r>=10?`<circle cx="${cx}" cy="${cy}" r="${f(cr)}" class="sy rip"/>${CLOCK(+cx,+cy,cr-1)}`:'';
 return halo+body+vl+ring+clk;
}
// testo della luce di un pianeta per le etichette e il lettore di schermo
export const glowTxt=g=>g.st==='corso'?`${D.PSTATI.corso} · ${Math.round(g.p*100)}%`:D.PSTATI[g.st];
export const sun=(x,y,r,c)=>{const i=sunIdx(c);return `<circle cx="${x}" cy="${y}" r="${r*1.9}" fill="url(#ghs${i})"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#gsun${i})"/>`;};
// v0.242.0: giorno di apertura in breve (calendario)
export const shortTxt=t=>Number.isFinite(t)?D.apreTxt(t).replace(/ alle .*/,''):D.avanzamento?.()?'dopo il satellite prima':'quando sarà fissata la data'; // v0.272.0
// lune intorno a un pianeta nel sistema: una per satellite, nel colore del suo stato, con il nome (si vede ingrandendo) e toccabili
// quando la mappa è ingrandita (class mo, data-z: con Tab la mappa ingrandisce su di loro)
export function moons(x,y,ss,rr,a0,g){
 return ss.map((s,k)=>{const a=(a0+k*360/ss.length)*Math.PI/180,mx=+(x+rr*Math.cos(a)).toFixed(1),my=+(y+rr*Math.sin(a)).toFixed(1),st=D.look(s);
  const dot=st==='ripassare'?`<circle cx="${mx}" cy="${my}" r="6.5" class="sy rip"/>`:st==='acceso'||st==='brillante'?`<circle cx="${mx}" cy="${my}" r="6.5" fill="url(#glit)"/>`:st==='orbita'?`<circle cx="${mx}" cy="${my}" r="5.2" class="sy orb" stroke-width="2.6"/>`:`<circle cx="${mx}" cy="${my}" r="6" class="moon"/>`;
  const below=Math.sin(a)>-.2,ly=below?my+15:my-11-9*(lines(s.nome,14).length-1);
  return `<a href="#" class="mo" data-p="sat" data-id="${esc(s.id)}" data-z="1" data-deep="0" role="button" aria-label="${esc(s.nome)}: ${D.STATI[st]}${s===g.sat?', consigliato':''}"><circle cx="${mx}" cy="${my}" r="11" class="hit"/>${dot}
   <g class="zl">${lines(s.nome,14).map((l,i)=>`<text x="${mx}" y="${ly+i*9}" text-anchor="middle" class="lab sm">${esc(l)}</text>`).join('')}</g></a>`;}).join('');
}
/* Galassia: i corpi celesti non stanno in fila. Posizioni sempre uguali per lo stesso corso o pianeta (hash dell'id), su orbite ellittiche
   inclinate; il fondo ha un nucleo luminoso e due bracci a spirale di stelle. La mappa si sposta e si ingrandisce (mapnav.js). */
export const hash=t=>{let h=2166136261;for(const c of String(t))h=Math.imul(h^c.charCodeAt(0),16777619);return ((h>>>0)%100000)/100000;};
export const rnd=seed=>{let x=Math.floor(seed*2147483646)+1;return ()=>(x=(x*16807)%2147483647)/2147483647;};
// punto su un'ellisse (semiassi rx, ry) inclinata di t gradi, all'angolo a (gradi)
export const onEll=(cx,cy,rx,ry,t,a)=>{const A=a*Math.PI/180,T=t*Math.PI/180,ex=rx*Math.cos(A),ey=ry*Math.sin(A);return [+(cx+ex*Math.cos(T)-ey*Math.sin(T)).toFixed(1),+(cy+ex*Math.sin(T)+ey*Math.cos(T)).toFixed(1)];};
export const ell=(cx,cy,rx,ry,t,cls='orbit')=>`<ellipse cx="${cx}" cy="${cy}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" transform="rotate(${t.toFixed(1)} ${cx} ${cy})" class="${cls}"/>`;
// fondo della galassia: nucleo, due bracci a spirale di stelle e qualche nebulosa
export function galaxy(W,H,seed,cx=W/2,cy=H/2,faint=false){
 const r=rnd(seed),sc=Math.max(W,H)*.5,rot=r()*Math.PI*2;let o='';
 for(let arm=0;arm<2;arm++)for(let i=0;i<170;i++){const t=i/170,th=rot+arm*Math.PI+t*Math.PI*2.4,rr=sc*(.08+.95*t),j=(r()-.5)*sc*.16*(.4+t);
  const x=cx+(rr+j)*Math.cos(th)*.72,y=cy+(rr+j)*Math.sin(th);o+=`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r()*1.3+.4).toFixed(2)}" opacity="${(.15+.5*(1-t)*r()+.1).toFixed(2)}"/>`;}
 const neb=[0,1,2].map(k=>{const a=rot+k*2.1,d=sc*(.35+.25*k);return `<ellipse cx="${(cx+d*Math.cos(a)*.72).toFixed(1)}" cy="${(cy+d*Math.sin(a)).toFixed(1)}" rx="${(sc*.42).toFixed(1)}" ry="${(sc*.26).toFixed(1)}" transform="rotate(${(a*57.3).toFixed(0)} ${(cx+d*Math.cos(a)*.72).toFixed(1)} ${(cy+d*Math.sin(a)).toFixed(1)})" fill="url(#gneb${k})"/>`;}).join('');
 return `<g class="galaxy" aria-hidden="true"${faint?' opacity=".55"':''}>${neb}<ellipse cx="${cx}" cy="${cy}" rx="${(sc*.5).toFixed(1)}" ry="${(sc*.36).toFixed(1)}" fill="url(#gcore)"/><g class="arms">${o}</g></g>`;
}
// computer e tablet in orizzontale (come la griglia in fondo a style.css): galassie più larghe che alte
export const WIDEQ='(min-width:900px) and (min-aspect-ratio:5/4)';export const wide=()=>matchMedia(WIDEQ).matches;
export let mapFocus=null; // punto da tenere al centro all'inizio (corso aperto, satellite scelto)
// universo (v0.107.0–0.108.0): sistemi in 2D come nella prima versione (sole e pianeti su orbite circolari), sparsi come in una galassia
// che riempie il riquadro (bw × bh, in pixel): un corso solo sta al centro, grande; con tanti corsi su uno schermo piccolo i sistemi non
// scendono sotto UKMIN: il disegno diventa più alto e si scorre (mapnav.js)
const UKMIN=.3,UKMAX=1.8,UTOP=40; // UTOP: spazio in alto per la scritta «Tocca un corso»
export let ubox=[360,480];export const setUbox=b=>{ubox=b;}; // misure dell'ultimo riquadro della mappa (renderPath le aggiorna dopo averlo disegnato)
// larghezza vera di una scritta della mappa (v0.110.0: prima si stimava per eccesso e sul telefono stavano meno colonne, sistemi piccoli)
let TWC=null;
const tw=(t,fs,w)=>{try{TWC=TWC||document.createElement('canvas').getContext('2d');TWC.font=`${w} ${fs}px system-ui,sans-serif`;return TWC.measureText(t).width+3;}catch{return t.length*fs*.6;}};
export function universeSvg(bw=ubox[0],bh=ubox[1]){
 // v0.280.0: in fondo il sistema «🏁 Simulazioni» (simulazioni.js: c.sim, i «pianeti» sono le prove), si tocca come quelli in arrivo
 const C=D.corso(),CS=D.corsi(),mine=CS.filter(D.isMine),rest=CS.filter(c=>!D.isMine(c)),AR=D.corsiArrivo(),SM=D.simSys?.()||null;
 const L=[...mine,...rest,...AR,...(SM?[SM]:[])],n=Math.max(1,L.length);
 const pls=c=>c.in_arrivo||c.sim?c.pianeti:D.pianeti(c),R=i=>36+i*12,Rout=c=>R(Math.max(0,pls(c).length-1));
 // ingombro di un sistema alla scala k: orbite (scalate) e sotto il nome con i numeri, a grandezza fissa (fs px, si legge sempre).
 // v0.109.0: il disegno sta sempre tutto nel riquadro (chiesto dall'autore: aprendo il percorso si vedono tutti i corsi); i sistemi
 // si rimpiccioliscono ma i nomi no
 const RM=Math.max(...L.map(Rout),48)+9;
 const wdOf=c=>{if(c.sim)return c.wd;if(c.in_arrivo)return 'in arrivo';const pl=D.pianeti(c).length,ss=D.satelliti(null,c),lit=ss.filter(x=>D.lit(x)).length;return `${pl} pianeti · ${ss.length} satelliti${lit?` · ${lit} accesi`:''}`;};
 const NL=L.map(c=>lines(c.nome,14)),WD=L.map(wdOf),fsOf=k=>Math.min(15,Math.max(12.5,9+4*k)),fwOf=fs=>Math.max(11,fs*.82); // v0.273.0: minimi 12,5 e 11 px (prima 10,5 e 8,6: sul telefono con 9 sistemi non si leggevano)
 // ogni corso ha il suo ingombro (nome corto = meno largo): [w, h] per corso
 const foot=k=>{const fs=fsOf(k);return {fs,b:L.map((c,i)=>[Math.max(2*RM*k,...NL[i].map(l=>tw(l,fs,700)),tw(WD[i],fwOf(fs),400))+6,2*RM*k+6+NL[i].length*fs*1.15+fwOf(fs)*1.4])};};
 const W=Math.round(bw),seed=rnd(hash(D.percorsoId()||'base'));
 // punti normalizzati in [0, 1] (il più a sinistra a 0, il più a destra a 1, lo stesso in verticale)
 const norm=Q=>{if(n===1)return [[.5,.5]];const xs=Q.map(q=>q[0]),ys=Q.map(q=>q[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
  return Q.map(([x,y])=>[x1>x0?(x-x0)/(x1-x0):.5,y1>y0?(y-y0)/(y1-y0):.5]);};
 // girasole: angolo aureo da più punti di partenza (come i bracci di una galassia); e file sfalsate con piccoli scarti, per avere sempre una soluzione
 const cands=[];
 // v0.273.0: con la disposizione regolare (dispMappa) solo righe dritte e centrate, senza girasole né scarti
 if(dispMappa()==='regolare')for(let cols=1;cols<=n;cols++){const rows=Math.ceil(n/cols);cands.push({g:0,b:L.map((c,i)=>{const r=Math.floor(i/cols),inRow=r===rows-1?n-r*cols:cols;return [((cols-inRow)/2+i%cols+.5)/cols,n===1?.5:(r+.5)/rows];})});}
 else for(let v=0;v<8;v++){const th0=seed()*360;cands.push({g:1,b:norm(L.map((c,i)=>{const rr=Math.sqrt((i+.5)/n),a=(th0+i*137.508)*Math.PI/180;return [rr*Math.cos(a),rr*Math.sin(a)];}))});}
 if(dispMappa()!=='regolare')for(let cols=1;cols<=n;cols++)for(const [sg,jt] of [[.22,1],[.12,.5],[.06,.3]]){const rows=Math.ceil(n/cols);cands.push({g:0,b:norm(L.map((c,i)=>{const r=Math.floor(i/cols),inRow=r===rows-1?n-r*cols:cols,cc=i%cols;
  return [(cols-inRow)/2+cc+.5+(cols>1&&inRow>1?(r%2?sg:-sg):0)+(seed()-.5)*.18*jt,r+.5+(seed()-.5)*.22*jt];}))});}
 const place=(base,k,H)=>{
  const B=foot(k).b;if(B.some(([w,h])=>w>W+.5||h>H-UTOP+.5))return null;
  const cl=(v,a,b)=>Math.min(b,Math.max(a,v)),lim=i=>[B[i][0]/2,W-B[i][0]/2,UTOP+B[i][1]/2,H-B[i][1]/2];
  const Q=base.map(([x,y],i)=>{const [x0,x1,y0,y1]=lim(i);return [x0+x*(x1-x0),y0+y*(y1-y0)];});
  for(let it=0;it<300;it++){let any=false;
   for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const w=(B[i][0]+B[j][0])/2,h=(B[i][1]+B[j][1])/2,dx=Q[j][0]-Q[i][0],dy=Q[j][1]-Q[i][1],ox=w-Math.abs(dx),oy=h-Math.abs(dy);
    if(ox>.5&&oy>.5){any=true;if(ox/w<oy/h){const m=(ox/2+.5)*(dx<0?-1:1);Q[i][0]-=m;Q[j][0]+=m;}else{const m=(oy/2+.5)*(dy<0?-1:1);Q[i][1]-=m;Q[j][1]+=m;}}}
   Q.forEach((q,i)=>{const [x0,x1,y0,y1]=lim(i);q[0]=cl(q[0],x0,x1);q[1]=cl(q[1],y0,y1);});
   if(!any)return Q;}
  return null;};
 const best=(base,H)=>{let lo=.12,hi=UKMAX;if(!place(base,lo,H))return 0;for(let t=0;t<16;t++){const m=(lo+hi)/2;if(place(base,m,H))lo=m;else hi=m;}return lo;};
 let H=Math.round(bh),k=0,Q=null;
 for(let t=0;t<14;t++){
  const sc=cands.map(c=>({c,k:best(c.b,H)})),top=Math.max(...sc.map(x=>x.k));
  // si preferisce la galassia (girasole) se i sistemi vengono grandi quasi come nelle file sfalsate
  const pick=sc.filter(x=>x.c.g&&x.k>=top*.97).sort((a,b)=>b.k-a.k)[0]||sc.sort((a,b)=>b.k-a.k)[0];
  if(pick&&pick.k>=UKMIN){k=pick.k;Q=place(pick.c.b,k,H);break;}
  H=Math.round(H*1.15);}
 if(!Q){k=UKMIN;Q=cands.map(c=>place(c.b,k,H)).find(Boolean)||cands[cands.length-1].b.map(([x,y])=>[x*W,UTOP+y*(H-UTOP)]);}
 const F=foot(k),fs=F.fs;
 // centro del sole: in alto nel suo riquadro, sotto ci sono il nome e i numeri
 const pos=i=>[+Q[i][0].toFixed(1),+(Q[i][1]-F.b[i][1]/2+RM*k).toFixed(1)];
 const disc=(c,lit)=>pls(c).map((p,i)=>{const r=R(i),a=(-110+i*95+hash(c.id)*30)*Math.PI/180,x=+(r*Math.cos(a)).toFixed(1),y=+(r*Math.sin(a)).toFixed(1);
  return `<circle cx="0" cy="0" r="${r}" class="orbit" vector-effect="non-scaling-stroke"/>${lit?planetBody(p,x,y,7.5):`<circle cx="${x}" cy="${y}" r="6" fill="#7d86ad" opacity=".75"/>`}`;}).join('');
 // nome e numeri fuori dalla scala del sistema: grandezza fissa
 const lab=(c,[X,Y],cls,wd)=>{const ty=+(Y+RM*k+fs).toFixed(1),lh=+(fs*1.15).toFixed(1),nl=lines(c.nome,14);
  return `${nl.map((l,i)=>`<text x="${X}" y="${(ty+i*lh).toFixed(1)}" text-anchor="middle" class="${cls}" style="font-size:${fs.toFixed(1)}px">${esc(l)}</text>`).join('')}<text x="${X}" y="${(ty+nl.length*lh+fs*.05).toFixed(1)}" text-anchor="middle" class="wd" style="font-size:${fwOf(fs).toFixed(1)}px">${wd}</text>`;};
 // ogni sistema riempie il suo cerchio (v0.110.0): quelli con meno pianeti si ingrandiscono fino al raggio del più grande (al massimo 1,6 volte)
 const g=([X,Y],inner,c)=>`<g transform="translate(${X} ${Y}) scale(${(k*Math.min(1.6,RM/(Rout(c)+9))).toFixed(3)})">${inner}</g>`;
 // segni (v0.117.0, al posto del cerchio intorno al corso aperto): 🚀 sul corso che stai studiando ora, un segnalibro sui corsi
 // scelti in «Cosa studi?»; grandezza fissa, in alto a destra del sole
 const mark=(c,[X,Y])=>{const lk=D.corsoChiuso(c),cal=!lk&&D.corsoCal(c),cur=c===C&&!lk&&!cal,my=!lk&&!cal&&D.isMine(c)&&D.mieiCorsi();if(!cur&&!my&&!lk&&!cal)return ''; // v0.228.0: 📅 = si apre con il calendario
  const d=+(RM*k*.62).toFixed(1),r=+(Math.max(11,fs*1.05)).toFixed(1),x=+(X+d).toFixed(1),y=+(Y-d).toFixed(1);
  return `<g class="umark${cur?' ucur':''}" aria-hidden="true"><circle cx="${x}" cy="${y}" r="${r}"/><text x="${x}" y="${(y+r*.36).toFixed(1)}" text-anchor="middle" style="font-size:${(r*1.05).toFixed(1)}px">${lk?'🔒':cal?'📅':cur?'🚀':'🔖'}</text></g>`;};
 const sys=(c,p)=>{const pl=D.pianeti(c),ss=D.satelliti(null,c),lit=ss.filter(s=>D.lit(s)).length;
  return `<a href="#" data-p="corso" data-id="${esc(c.id)}" data-deep="40" role="button" aria-label="Sistema ${esc(c.nome)}${D.corsoChiuso(c)?' (si acquista a parte)':D.corsoCal(c)?` (si apre ${esc(D.apreTxt(D.corsoCal(c)))})`:''}: ${pl.length} pianeti, ${ss.length} satelliti${D.senzaAccesi?'':`, ${lit} accesi`}${c===C?', aperto':''}${D.isMine(c)&&D.mieiCorsi()?', tra i tuoi sistemi':''}"${c===C?' aria-current="true"':''}>
  ${g(p,`<circle cx="0" cy="0" r="${Rout(c)+9}" class="hit"/>${disc(c,true)}${sun(0,0,21,c)}`,c)}${mark(c,p)}${lab(c,p,D.isMine(c)?'lab big':'lab big dim',`${pl.length} pianeti · ${ss.length} satelliti${lit?` · ${lit} accesi`:''}`)}</a>`;};
 // corso in arrivo: pianeti spenti (senza luce: non ha passi), si tocca per vedere il programma
 const arr=(c,p)=>`<a href="#" data-p="arrivo" data-id="${esc(c.id)}" role="button" aria-label="${esc(c.nome)}: in arrivo, ${c.pianeti.length} pianeti. Tocca per vedere il programma"${D.arr()===c.id?' aria-current="true"':''}>
  ${g(p,`<circle cx="0" cy="0" r="${Rout(c)+9}" class="hit"/>${disc(c,false)}${sun(0,0,18,c)}<circle cx="0" cy="0" r="18" fill="#05071a" opacity=".35"/>`,c)}${lab(c,p,'lab big dim','in arrivo')}</a>`;
 // sistema «Simulazioni»: pianeti accesi (le prove), 🏁 nel segno in alto a destra; il tocco apre il riquadro a destra (come «in arrivo»)
 const simS=(c,p)=>{const [X,Y]=p,d=+(RM*k*.62).toFixed(1),r=+(Math.max(11,fs*1.05)).toFixed(1);
  return `<a href="#" data-p="arrivo" data-id="${esc(c.id)}" class="usim" role="button" aria-label="Simulazioni: ${esc(c.wd)}. Tocca per vederle"${D.arr()===c.id?' aria-current="true"':''}>
  ${g(p,`<circle cx="0" cy="0" r="${Rout(c)+9}" class="hit"/>${disc(c,false)}${sun(0,0,21,c)}`,c)}<g class="umark" aria-hidden="true"><circle cx="${+(X+d).toFixed(1)}" cy="${+(Y-d).toFixed(1)}" r="${r}"/><text x="${+(X+d).toFixed(1)}" y="${(Y-d+r*.36).toFixed(1)}" text-anchor="middle" style="font-size:${(r*1.05).toFixed(1)}px">🏁</text></g>${lab(c,p,'lab big',c.wd)}</a>`;};
 const P0=L.map((c,i)=>pos(i));const ci=L.indexOf(C);mapFocus=H>bh+1?(ci>=0?P0[ci]:[W/2,bh/2]):null;
 return `${svgOpen(H,'Galassia dei sistemi',W)}${galaxy(W,H,hash(D.percorsoId()||'base'),W/2,UTOP+(H-UTOP)/2,true)}<g class="enter">${L.map((c,i)=>c.sim?simS(c,P0[i]):c.in_arrivo?arr(c,P0[i]):sys(c,P0[i])).join('')}</g></svg>`;
}
/* v0.273.0 (controllo UX del 19/12/2026, proposta all'autore): disposizione delle mappe di sistema e pianeta.
   'regolare' (di serie): corpi celesti a punti fissi, alla stessa distanza fra loro su un'orbita intorno al centro, come i satelliti; il
   disegno ha le misure del riquadro (1 unità = 1 px) e si vede tutto subito, con i nomi a grandezza vera (14–15 px).
   'galassia': orbite inclinate e posizioni sparse (fino alla v0.271.0); sul telefono si partiva ingranditi e si leggeva un nome solo.
   Si sceglie in Impostazioni → Aspetto (chiave dextera-mappa-disp). Per togliere la proposta: DISP0 = 'galassia'. */
export const DISP_KEY='dextera-mappa-disp',DISP0='regolare';
/**
 * Disposizione delle mappe di sistema e pianeta scelta su questo dispositivo.
 * @returns {'regolare'|'galassia'} la scelta salvata in localStorage «dextera-mappa-disp», altrimenti DISP0. Nessun effetto collaterale.
 */
export const dispMappa=()=>{let v='';try{v=localStorage.getItem(DISP_KEY)||'';}catch{}return v==='regolare'||v==='galassia'?v:DISP0;};
// misure (px) dell'ultimo riquadro della mappa di sistema o pianeta: le aggiorna path.js dopo averlo misurato (fitMappa)
export let sbox=[360,400];
/** @param {[number,number]} b larghezza e altezza in px del riquadro della mappa (sistema o pianeta). Effetto: aggiorna sbox. */
export const setSbox=b=>{sbox=b;};
// la mappa con data-fit parte da tutta in vista (mapnav.js): il disegno ha già le misure del riquadro
const svgFit=(h,label,w)=>svgOpen(h,label,w).replace('<svg class="map"',h<=sbox[1]+1?'<svg class="map reg" data-fit="1"':'<svg class="map reg"');
/* Disposizione regolare: n corpi a punti fissi intorno a un centro (sole o pianeta), con nome e numeri a grandezza vera.
   - anello: su un'ellisse, il primo in alto e poi in senso orario alla stessa distanza; nome sotto il corpo (sopra nella metà alta);
   - griglia: righe centrate sotto il centro, per quando l'anello non sta nel riquadro (da 7 corpi, o da 3 con nomi lunghi su un telefono stretto).
   Vince quella che sta nel riquadro (sbox); se nessuna ci sta, la meno alta: il disegno si allunga e si scorre, i nomi non rimpiccioliscono.
   rm = ingombro del corpo con le lune; centro = diametro del corpo centrale.
   Restituisce {W, H, cx, cy, rx, ry, P:[[x, y, su, lx]], fs, fw, lh, nl, wl, LH, grid}: nl e wl = righe del nome e dei numeri di ogni corpo. */
function anello(nomi,wds,rm,{fs,fw,maxc,centro}){
 const W=Math.max(300,Math.round(sbox[0])),H0=Math.max(300,Math.round(sbox[1])),n=Math.max(1,nomi.length),lh=+(fs*1.18).toFixed(1),lhw=+(fw*1.18).toFixed(1);
 const ov=(a,b)=>a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3];
 const etich=(mc,spezza)=>{const nl=nomi.map(t=>lines(t,mc)),wl=wds.map(t=>spezza?String(t).split(' · '):[String(t)]);
  const lw=nl.map((l,i)=>Math.max(...l.map(x=>tw(x,fs,700)),...wl[i].map(x=>tw(x,fw,400)))),hh=nl.map((l,i)=>l.length*lh+wl[i].length*lhw+fw*.4);
  return {nl,wl,lw,hh,LH:Math.max(...hh)};};
 // riquadri di ogni corpo (con le lune) e del suo nome: due di corpi diversi non si devono toccare, né un nome il centro
 const tocca=(A,E)=>{const B=A.P.map(([x,y,su,lx],i)=>{const t=su?y-rm-E.hh[i]:y+rm-2;return [[x-rm,y-rm,x+rm,y+rm],[lx-E.lw[i]/2,t,lx+E.lw[i]/2,t+E.hh[i]]];});
  const c=[A.cx-centro/2,A.cy-centro/2,A.cx+centro/2,A.cy+centro/2];
  for(let i=0;i<B.length;i++){if(ov(B[i][1],c))return true;for(let j=i+1;j<B.length;j++)for(const p of B[i])for(const q of B[j])if(ov(p,q))return true;}return false;};
 const fine=(A,E)=>Object.assign(A,{W,fs,fw,lh,lhw,nl:E.nl,wl:E.wl,LH:E.LH,hh:E.hh});
 const ring=()=>{let E=etich(maxc,false);if(Math.max(...E.lw)>W/2-12)E=etich(maxc,true);const ryMin=n<=2?rm+centro*.5+8:Math.max(rm*1.15+centro*.5,rm*(n>4?1.9:1.45));
  const prova=ry=>{const H=Math.max(H0,Math.round(2*(ry+rm+E.LH+12))),rx=Math.min(W/2-rm-8,Math.max(ry*1.75,rm*2.4)),cx=W/2,cy=H/2;
   const P=nomi.map((t,i)=>{const a=(-90+i*360/n)*Math.PI/180,x=+(cx+(n===1?0:rx*Math.cos(a))).toFixed(1),y=+(cy+(n===1?ry:ry*Math.sin(a))).toFixed(1);
    return [x,y,y<cy-1,+Math.min(W-E.lw[i]/2-6,Math.max(E.lw[i]/2+6,x)).toFixed(1)];});
   return {H,cx,cy,rx,ry,P};};
  let ry=Math.max(ryMin,H0/2-rm-E.LH-12),A=prova(ry);for(let k=0;k<60&&tocca(A,E);k++)A=prova(ry+=6);A.tocca=tocca(A,E);return fine(A,E);};
 const grid=()=>{let E=etich(13,true);const rg=rm,cols=Math.max(2,Math.min(4,Math.floor((W-8)/(Math.max(...E.lw,rm*2)+10)),Math.ceil(n/2))),rows=Math.ceil(n/cols);
  // con poche colonne i nomi possono stare su righe più lunghe (meno righe, disegno più basso)
  for(const E2 of [etich(maxc,true),etich(maxc,false)])if(Math.max(...E2.lw)+10<=(W-8)/cols)E=E2;const cw=Math.max(...E.lw,rm*2)+10;
  const rowH=rg+rm+E.LH+8,top=centro+12,H=Math.max(H0,Math.round(top+rows*rowH+4)),y0=top+rg,cx=W/2,colW=Math.min(cw+16,(W-8)/cols);
  const P=nomi.map((t,i)=>{const r=Math.floor(i/cols),inR=r===rows-1?n-r*cols:cols,c=i%cols,x=+(cx+(c-(inR-1)/2)*colW).toFixed(1),y=+(y0+r*rowH).toFixed(1);
   return [x,y,false,+Math.min(W-E.lw[i]/2-6,Math.max(E.lw[i]/2+6,x)).toFixed(1)];});
  return fine({H,cx,cy:centro/2+8,rx:0,ry:0,P,grid:true},E);};
 const R=n>=7?null:ring();if(R&&!R.tocca&&(R.H<=H0+1||n<3))return R;
 const G=grid();return !R||R.tocca||G.H<R.H?G:R;
}
/** Solo per le prove (tests/unit/mappa-regolare.test.mjs): la disposizione regolare senza disegnarla. */
export const _anello=anello;
/**
 * Nome e numeri di un corpo della disposizione regolare: sotto il corpo, o sopra se su.
 * @returns {string} i <text> dell'etichetta (classe lab + cls per il nome, wd per i numeri).
 */
function nomeAnello(A,i,rm,cls){
 const [,y,su,lx]=A.P[i],nl=A.nl[i],t0=su?y-rm-A.hh[i]+A.fs*.9:y+rm+A.fs*.9;
 return nl.map((l,k)=>`<text x="${lx}" y="${(t0+k*A.lh).toFixed(1)}" text-anchor="middle" class="lab ${cls}" style="font-size:${A.fs}px">${esc(l)}</text>`).join('')
  +A.wl[i].map((l,k)=>`<text x="${lx}" y="${(t0+nl.length*A.lh+A.fw*.15+k*A.lhw).toFixed(1)}" text-anchor="middle" class="wd" style="font-size:${A.fw}px">${esc(l)}</text>`).join('');
}
function systemReg(g){
 const C=D.corso(),L=D.pianeti(),gp=D.planetOf(g.sat),m=Math.min(sbox[0],sbox[1]);
 const rp=Math.round(Math.min(26,Math.max(17,m*(L.length>4?.05:.06)))),rr=rp+12,rm=rr+8,fs=m<400?14:15,fw=+(fs*.86).toFixed(1);
 const info=L.map(p=>{const ss=D.satelliti(p),lit=ss.filter(s=>D.lit(s)).length,orb=ss.filter(s=>D.satState(s)!=='nuovo').length,rp2=ss.filter(s=>D.look(s)==='ripassare').length,gl=D.planetGlow(p),pc=D.pianetaCal(p);
  return {p,ss,lit,orb,gl,pc,wd:pc?`🔒 si apre ${shortTxt(pc)}`:`${glowTxt(gl)} · ${D.senzaAccesi?ss.length+' satelliti':`${lit}/${ss.length} accesi`}${rp2?` · ${rp2} da ripassare`:''}`};});
 const sr=Math.round(rp*1.05),A=anello(L.map(p=>p.nome),info.map(x=>x.wd),rm,{fs,fw,maxc:18,centro:sr*1.9});
 const bodies=info.map(({p,ss,lit,orb,gl,wd},i)=>{const [x,y]=A.P[i];
  return `<a href="#" data-p="planet" data-id="${esc(p.id)}" data-deep="30" role="button" aria-label="${esc(p.nome)}${D.pianetaCal(p)?` (si apre ${esc(D.apreTxt(D.pianetaCal(p)))})`:''}: ${glowTxt(gl)}, ${ss.length} satelliti${D.senzaAccesi?'':`, ${lit} accesi`}${orb>lit&&!D.senzaAccesi?`, ${orb-lit} in orbita`:''}${p===gp?', consigliato':''}">
   <circle cx="${x}" cy="${y}" r="${rm}" class="hit"/>${planetBody(p,x,y,rp)}${p===gp?`<text x="${(x+rp*.55).toFixed(1)}" y="${(y-rp*.45).toFixed(1)}" class="star" aria-hidden="true">★</text>`:''}
   ${nomeAnello(A,i,rm,'big')}</a>${moons(x,y,ss,rr,-90,g)}`;}).join('');
 mapFocus=null;
 return `${svgFit(A.H,'Sistema: '+C.nome,A.W)}${galaxy(A.W,A.H,hash(C.id),A.cx,A.cy,true)}<g class="enter">${A.P.length>1&&!A.grid?ell(A.cx,A.cy,A.rx,A.ry,0):''}${sun(A.cx,A.cy,sr,C)}${bodies}</g></svg>`;
}
function planetReg(pl,g,selSat){
 const L=D.satelliti(pl),m=Math.min(sbox[0],sbox[1]),r=Math.round(Math.min(20,Math.max(15,m*.048))),rm=r+12,fs=m<400?13.5:14.5,fw=+(fs*.86).toFixed(1);
 const info=L.map(s=>{const st=D.look(s),done=D.passi(s).filter(D.stepDone).length,tot=D.passi(s).length,sc=D.satCal(s);
  return {s,st,done,tot,sc,wd:sc?`Si apre ${shortTxt(sc)}`:`${D.STATI[st]} · ${D.senzaAccesi?`${tot} passi`:`${done}/${tot}`}`};});
 const pr=Math.round(Math.min(40,Math.max(26,m*.085))),A=anello(L.map(s=>s.nome),info.map(x=>x.wd),rm,{fs,fw,maxc:16,centro:pr*2});
 const links=[];if(!A.grid)for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++)if(shared(L[i],L[j]))links.push(`<line x1="${A.P[i][0]}" y1="${A.P[i][1]}" x2="${A.P[j][0]}" y2="${A.P[j][1]}" class="link"/>`);
 const bodies=info.map(({s,st,done,tot,sc,wd},i)=>{const [x,y]=A.P[i];
  return `<a href="#" data-p="sat" data-id="${esc(s.id)}" data-deep="20" role="button"${s===selSat?' aria-current="true"':''} aria-label="${esc(s.nome)}: ${sc?`chiuso, si apre ${esc(D.apreTxt(sc))}`:`${D.STATI[st]}, ${D.senzaAccesi?`${tot} passi`:`${done} passi fatti su ${tot}`}`}${s===g.sat?', consigliato':''}">
   <circle cx="${x}" cy="${y}" r="${rm}" class="hit"/>${satBody(st,x,y,r,s===selSat)}${s===g.sat?`<text x="${(x+r*.8).toFixed(1)}" y="${(y-r*.75).toFixed(1)}" class="star" aria-hidden="true">★</text>`:''}
   ${sc?`<text x="${x}" y="${y+6}" text-anchor="middle" class="calk" aria-hidden="true">🔒</text>`:''}${nomeAnello(A,i,rm,'')}</a>${passiOrb(s,x,y)}`;}).join('');
 const si=L.indexOf(selSat);mapFocus=si>=0?A.P[si].slice(0,2):A.H>sbox[1]+1?[A.W/2,sbox[1]/2]:null;
 const pn=lines(pl.nome,11),pfs=pn.length>2?11:12.5;
 return `${svgFit(A.H,'Pianeta '+pl.nome,A.W)}${galaxy(A.W,A.H,hash(pl.id),A.cx,A.cy,true)}<g class="enter">${L.length>1&&!A.grid?ell(A.cx,A.cy,A.rx,A.ry,0):''}${links.join('')}
  ${planetBody(pl,A.cx,A.cy,pr)}${pn.map((l,k)=>`<text x="${A.cx}" y="${(A.cy+pfs*.4-(pn.length-1)*pfs*.6+k*pfs*1.2).toFixed(1)}" text-anchor="middle" class="lab in" style="font-size:${pfs}px">${esc(l)}</text>`).join('')}${bodies}</g></svg>`;
}
/**
 * Mappa del sistema aperto (D.corso()): pianeti con le lune dei loro satelliti.
 * @param {{sat?:Object}} g passo guida (il pianeta del satellite consigliato ha la stella).
 * @returns {string} SVG; con dispMappa() 'regolare' a punti fissi e con le misure di sbox (data-fit), altrimenti a galassia.
 * Effetto: azzera mapFocus.
 */
export function systemSvg(g){
 if(dispMappa()==='regolare')return systemReg(g);
 // pianeti su orbite ellittiche inclinate, ad angoli diversi (angolo aureo da un punto che dipende dal corso); intorno a ogni pianeta
 // le lune dei suoi satelliti con il nome, che si legge ingrandendo. Etichette sopra i pianeti della metà alta, sotto gli altri
 const C=D.corso(),L=D.pianeti(),n=L.length,WD=wide(),W=WD?640:380,EX=WD?1.05:.6,EY=WD?.8:1,gp=D.planetOf(g.sat);
 const t=(WD?-8:-16)+hash(C.id+'t')*(WD?16:32),a0=hash(C.id+'a')*360,R0=88,R1=n>4?262:232,R=i=>n>1?R0+(R1-R0)*i/(n-1):R0+50;
 // altezza dal contenuto: pianeti con lune ed etichette (sopra nella metà alta, sotto nell'altra) dentro il disegno
 const ys=L.map((p,i)=>onEll(0,0,R(i)*EX,R(i)*EY,t,a0+i*137.5)[1]),lh=p=>16*lines(p.nome,16).length+20;
 const top=Math.min(-R1*EY*.75,...ys.map((y,i)=>y<0?y-78-lh(L[i]):y-62)),bot=Math.max(R1*EY*.75,...ys.map((y,i)=>y<0?y+62:y+82+lh(L[i])));
 const cx=W/2,cy=Math.round(16-top),H=Math.round(bot-top+32);
 const orbits=L.map((p,i)=>ell(cx,cy,R(i)*EX,R(i)*EY,t)).join('');
 const bodies=L.map((p,i)=>{const [x,y]=onEll(cx,cy,R(i)*EX,R(i)*EY,t,a0+i*137.5),up=y<cy;
  const ss=D.satelliti(p),lit=ss.filter(s=>D.lit(s)).length,orb=ss.filter(s=>D.satState(s)!=='nuovo').length,rp=ss.filter(s=>D.look(s)==='ripassare').length,nl=lines(p.nome,16).length;
  const gl=D.planetGlow(p),pc=D.pianetaCal(p),wd=pc?`🔒 si apre ${shortTxt(pc)}`:`${glowTxt(gl)} · ${D.senzaAccesi?ss.length+' satelliti':`${lit}/${ss.length} accesi`}${rp?` · ${rp} da ripassare`:''}`;
  const lx=Math.min(W-62,Math.max(62,x)),ty=up?y-76-16*nl:y+80,wy=up?y-72:y+80+16*nl;
  return `<a href="#" data-p="planet" data-id="${esc(p.id)}" data-deep="30" role="button" aria-label="${esc(p.nome)}${D.pianetaCal(p)?` (si apre ${esc(D.apreTxt(D.pianetaCal(p)))})`:''}: ${glowTxt(gl)}, ${ss.length} satelliti${D.senzaAccesi?'':`, ${lit} accesi`}${orb>lit&&!D.senzaAccesi?`, ${orb-lit} in orbita`:''}${p===gp?', consigliato':''}">
   <circle cx="${x}" cy="${y}" r="44" class="hit"/>${planetBody(p,x,y,27)}${p===gp?`<text x="${x+14}" y="${y-12}" class="star" aria-hidden="true">★</text>`:''}
   ${svgText(lx,ty,p.nome,'lab big',16,16)}<text x="${lx}" y="${wy}" text-anchor="middle" class="wd">${wd}</text></a>${moons(x,y,ss,40,hash(p.id)*360,g)}`;}).join('');
 mapFocus=null;
 return `${svgOpen(H,'Sistema: '+C.nome,W)}${galaxy(W,H,hash(C.id),cx,cy)}<g class="enter">${orbits}${sun(cx,cy,28,C)}${bodies}</g></svg>`;
}
// satelliti dello stesso pianeta che condividono strutture (linee sulla mappa)
function shared(a,b){const set=x=>new Set(D.passi(x).flatMap(ps=>Array.isArray(ps.strutture)?ps.strutture:[]));const A=set(a);for(const id of set(b))if(A.has(id))return true;return false;}
// satellite: acceso = pieno dorato, in orbita = anello verde acqua, da iniziare = pieno grigio con bordo (forma diversa oltre al colore)
function satBody(st,x,y,r,sel){
 const ring=sel?`<circle cx="${x}" cy="${y}" r="${r+7}" class="selr"/>`:'';
 if(st==='brillante')return `${ring}<circle cx="${x}" cy="${y}" r="${r+10}" fill="url(#ghalo)"/><g class="rays big">${RAYS(x,y,r+1)}</g><circle cx="${x}" cy="${y}" r="${r}" fill="url(#glit)"/>`;
 if(st==='ripassare')return `${ring}<circle cx="${x}" cy="${y}" r="${r}" class="sy rip"/>${CLOCK(x,y,r-3)}`;
 if(st==='acceso')return `${ring}<circle cx="${x}" cy="${y}" r="${r+8}" fill="url(#ghalo)"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#glit)"/>`;
 if(st==='orbita')return `${ring}<circle cx="${x}" cy="${y}" r="${r}" fill="#121833"/><circle cx="${x}" cy="${y}" r="${r-2}" class="sy orb" stroke-width="4"/>`;
 return `${ring}<circle cx="${x}" cy="${y}" r="${r-2}" fill="url(#goff)" stroke="#9aa5cf" stroke-width="1.5"/>`;
}
/* v0.262.0: passi intorno al satellite, ad arco sopra di lui (il nome sta sotto), con il numero; si vedono e si toccano ingrandendo (z3),
   con il nome scritto a raggiera. Toccandone uno (o continuando a ingrandire) si apre il satellite su quel passo (data-p="step"). */
function passiOrb(s,x,y){
 const L=D.passi(s);if(!L.length)return '';
 const n=L.length,span=Math.min(200,30*(n-1)),R=34;
 return `<g class="zp">${L.map((ps,i)=>{const a=(-90-span/2+(n>1?span*i/(n-1):0))*Math.PI/180,px=+(x+R*Math.cos(a)).toFixed(1),py=+(y+R*Math.sin(a)).toFixed(1),dg=a*180/Math.PI,
  fl=dg<-90,tx=+(x+(R+8)*Math.cos(a)).toFixed(1),ty=+(y+(R+8)*Math.sin(a)).toFixed(1),done=!D.senzaAccesi&&D.stepDone(ps),num=ps.n||i+1;
  return `<a href="#" class="ps" data-p="step" data-id="${esc(s.id)}" data-step="${esc(ps.id)}" data-deep="0" role="button" aria-label="Passo ${num}: ${esc(ps.nome||'')}${done?', fatto':''} (${esc(s.nome)})">
   <circle cx="${px}" cy="${py}" r="6.5" class="hit"/><circle cx="${px}" cy="${py}" r="4.6" class="psd${done?' fatto':''}"/><text x="${px}" y="${py+1.9}" text-anchor="middle" class="psn">${done?'✓':num}</text>
   <text x="${tx}" y="${ty}" transform="rotate(${(fl?dg+180:dg).toFixed(1)} ${tx} ${ty})" text-anchor="${fl?'end':'start'}" dominant-baseline="middle" class="psl">${esc(ps.nome||'')}</text></a>`;}).join('')}</g>`;
}
/**
 * Mappa di un pianeta: satelliti intorno al pianeta, con i passi che si vedono ingrandendo.
 * @param {Object} pl pianeta. @param {{sat?:Object}} g passo guida. @param {Object|null} selSat satellite aperto (anello bianco, mapFocus).
 * @returns {string} SVG; con dispMappa() 'regolare' satelliti a punti fissi su un'orbita e misure di sbox (data-fit). Effetto: mapFocus.
 */
export function planetSvg(pl,g,selSat){
 if(dispMappa()==='regolare')return planetReg(pl,g,selSat);
 // satelliti su una o due orbite ellittiche inclinate (due da 7 satelliti in su), non in fila: angolo di partenza e piccoli scarti dal pianeta
 const L=D.satelliti(pl),n=L.length,two=n>6,WD=wide(),W=WD?560:380,EX=WD?1.2:.82,EY=WD?.85:1,t=-12+hash(pl.id+'t')*24,a0=hash(pl.id)*360,jit=rnd(hash(pl.id+'j'));
 const rings=two?[[116,1.3],[192,1.2]]:[[136,1.25]];
 const ring=i=>two?i%2:0,inR=i=>two?(ring(i)?Math.floor(n/2):Math.ceil(n/2)):n,idx=i=>two?Math.floor(i/2):i;
 const p0=L.map((s,i)=>{const [R,k]=rings[ring(i)],a=a0+ring(i)*180/inR(i)+idx(i)*360/inR(i)+(jit()-.5)*12;return onEll(0,0,R*EX,R*k*EY,t,a);});
 // altezza dal contenuto: satelliti con le etichette sotto
 const top=Math.min(-60,...p0.map(([,y])=>y-40)),bot=Math.max(60,...p0.map(([,y],i)=>y+58+15*lines(L[i].nome,15).length));
 const cx=W/2,cy=Math.round(16-top),H=Math.round(bot-top+32),pos=p0.map(([x,y])=>[+(x+cx).toFixed(1),+(y+cy).toFixed(1)]);
 const links=[];for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)if(shared(L[i],L[j]))links.push(`<line x1="${pos[i][0]}" y1="${pos[i][1]}" x2="${pos[j][0]}" y2="${pos[j][1]}" class="link"/>`);
 const bodies=L.map((s,i)=>{const [x,y]=pos[i],st=D.look(s),done=D.passi(s).filter(D.stepDone).length,tot=D.passi(s).length,lx=Math.min(W-58,Math.max(58,x)),nl=lines(s.nome,15).length,sc=D.satCal(s);
  return `<a href="#" data-p="sat" data-id="${esc(s.id)}" data-deep="20" role="button"${s===selSat?' aria-current="true"':''} aria-label="${esc(s.nome)}: ${sc?`chiuso, si apre ${esc(D.apreTxt(sc,s))}`:`${D.STATI[st]}, ${D.senzaAccesi?`${tot} passi`:`${done} passi fatti su ${tot}`}`}${s===g.sat?', consigliato':''}">
   <circle cx="${x}" cy="${y}" r="30" class="hit"/>${satBody(st,x,y,19,s===selSat)}${s===g.sat?`<text x="${x+16}" y="${y-15}" class="star" aria-hidden="true">★</text>`:''}
   ${sc?`<text x="${x}" y="${y+6}" text-anchor="middle" class="calk" aria-hidden="true">🔒</text>`:''}${svgText(lx,y+38,s.nome,'lab',15,15)}<text x="${lx}" y="${y+38+15*nl}" text-anchor="middle" class="wd">${sc?`Si apre ${shortTxt(sc)}`:`${D.STATI[st]} · ${D.senzaAccesi?`${tot} passi`:`${done}/${tot}`}`}</text></a>${passiOrb(s,x,y)}`;}).join('');
 const si=L.indexOf(selSat);mapFocus=si>=0?pos[si]:null;
 return `${svgOpen(H,'Pianeta '+pl.nome,W)}${galaxy(W,H,hash(pl.id),cx,cy)}<g class="enter">${rings.map(([R,k])=>ell(cx,cy,R*EX,R*k*EY,t)).join('')}${links.join('')}
  ${planetBody(pl,cx,cy,44)}${svgText(cx,cy+5-8*(lines(pl.nome,12).length-1),pl.nome,'lab in',12,16)}${bodies}</g></svg>`;
}

/* ---------- U3 (v0.260.0): l'universo ad ammassi di galassie ----------
   Per il gestionale (🌌 Universo → Mappa), pensato anche per l'app un giorno: ogni ammasso è un gruppo di galassie (Dextera, un ente…), ogni
   galassia un piccolo disegno a spirale con il nome. Non legge lo stato del giocatore: riceve tutto da chi lo chiama.
   ammassi: [{id, nome, ic, galassie:[{id, nome, nascosta, segni:'🔒🛍', tratteggio, etichetta}]}]; sel = 'a:<ammasso>' o 'g:<ammasso>:<galassia>' */
export function ammassiSvg(ammassi,{sel='',asp=1}={}){
 // raggio dell'ammasso dal numero di galassie; colonne scelte perché il disegno abbia le proporzioni del riquadro (asp = largo/alto)
 const L=ammassi.map(a=>{const n=Math.max(1,a.galassie.length);return {...a,R:Math.round(92+64*Math.sqrt(n))};}),gap=40;
 const disponi=col=>{const righe=[];for(let i=0;i<L.length;i+=col)righe.push(L.slice(i,i+col));let y=gap,maxW=0;const pos=[];
  for(const r of righe){const h=Math.max(...r.map(a=>a.R))*2+60;let x=gap;const rw=r.reduce((t,a)=>t+a.R*2+gap,gap);
   for(const a of r){pos.push({a,cx:x+a.R,cy:y+60+(h-60)/2});x+=a.R*2+gap;}maxW=Math.max(maxW,rw);y+=h+gap;}
  return {pos,W:Math.max(maxW,320),H:Math.max(y,320)};};
 let best=null;for(let c=1;c<=Math.max(1,L.length);c++){const d=disponi(c),sc=Math.min(asp/(d.W/d.H),(d.W/d.H)/asp);if(!best||sc>best.sc)best={...d,sc};}
 // righe più corte centrate
 const {pos,W,H}=best;const byY={};for(const p of pos)(byY[p.cy]||(byY[p.cy]=[])).push(p);
 for(const r of Object.values(byY)){const w=r.reduce((t,p)=>t+p.a.R*2+gap,gap),dx=(W-w)/2;for(const p of r)p.cx+=dx;}
 const pal=['#f7c948','#a78bfa','#f87171','#60a5fa','#34d399','#f472b6','#22d3ee','#fb923c','#a3e635','#cbd5e1'];
 const spirale=(x,y,r,c,id)=>{const k=hash(id)*360;return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${k.toFixed(0)})" aria-hidden="true"><ellipse rx="${(r*1.25).toFixed(1)}" ry="${(r*.72).toFixed(1)}" fill="${c}" opacity=".16"/><path d="M0 0 C ${r*.6} ${-r*.5}, ${r*1.2} ${-r*.1}, ${r*1.15} ${r*.45} M0 0 C ${-r*.6} ${r*.5}, ${-r*1.2} ${r*.1}, ${-r*1.15} ${-r*.45}" stroke="${c}" stroke-width="${(r*.22).toFixed(1)}" fill="none" stroke-linecap="round" opacity=".85"/><circle r="${(r*.32).toFixed(1)}" fill="#fff8e1"/><circle r="${(r*.5).toFixed(1)}" fill="${c}" opacity=".35"/></g>`;};
 const corpo=pos.map(({a,cx,cy})=>{const n=a.galassie.length,sa=sel==='a:'+a.id;
  const gs=a.galassie.map((g,i)=>{const t=i*137.508*Math.PI/180,rr=n===1?0:a.R*.68*Math.sqrt((i+.6)/n),x=cx+rr*Math.cos(t),y=cy+rr*Math.sin(t)*.82,c=pal[Math.floor(hash(g.id)*pal.length)];
   const on=sel===`g:${a.id}:${g.id}`;
   return `<a href="#" class="uvg${g.nascosta?' off':''}${on?' on':''}" data-deep="10" data-a="ugmsel" data-id="g:${esc(a.id)}:${esc(g.id)}" role="button" aria-label="Galassia ${esc(g.nome)}, ${esc(a.nome)}${g.etichetta?': '+esc(g.etichetta):''}"${on?' aria-current="true"':''}>
    <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="36" class="uvhit"/>${g.tratteggio?`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="31" class="uvcomp"/>`:''}${on?`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="34" class="uvsel"/>`:''}
    ${spirale(x,y,21,c,g.id)}${svgText(x,y+44,g.nome,'uvgl',16,15)}${g.segni?`<text x="${(x+24).toFixed(1)}" y="${(y-18).toFixed(1)}" class="uvseg" aria-hidden="true">${esc(g.segni)}</text>`:''}</a>`;}).join('');
  return `<g class="uva" data-am="${esc(a.id)}"><circle cx="${cx}" cy="${cy}" r="${a.R}" fill="url(#uvneb${Math.floor(hash(a.id)*3)})" class="uvneb"/><circle cx="${cx}" cy="${cy}" r="${a.R}" class="uvring${sa?' on':''}"/>
   <a href="#" data-a="ugmsel" data-id="a:${esc(a.id)}" role="button" aria-label="Ammasso ${esc(a.nome)}: ${n} ${n===1?'galassia':'galassie'}"${sa?' aria-current="true"':''}><text x="${cx}" y="${cy-a.R-26}" text-anchor="middle" class="uval">${esc((a.ic||'')+' '+a.nome)}</text><text x="${cx}" y="${cy-a.R-9}" text-anchor="middle" class="uvan">${n} ${n===1?'galassia':'galassie'}</text></a>
   ${n?gs:`<text x="${cx}" y="${cy}" text-anchor="middle" class="uvan">Nessuna galassia</text>`}</g>`;}).join('');
 const defs=`<defs>${['#6d5dfc','#2dd4bf','#f472b6'].map((c,i)=>`<radialGradient id="uvneb${i}"><stop offset="0" stop-color="${c}" stop-opacity=".30"/><stop offset=".7" stop-color="${c}" stop-opacity=".10"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')}</defs>`;
 return `<svg class="map uvmap" viewBox="0 0 ${W} ${H}" role="group" aria-label="Universo: ${L.length} ammassi di galassie">${defs}${stars(W,H,Math.round(W*H/2600),11)}${corpo}</svg>`;
}
