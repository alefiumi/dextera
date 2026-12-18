/* 🪄 Editor delle galassie (v0.242.0, fase E1 del piano approvato dall'autore il 18/12/2026; piano nelle note della sessione).
   La galassia come la vede lo studente, con la bozza della Struttura già applicata e tutto aperto: galassia → sistema → pianeta →
   satellite, con lo stesso disegno dell'app (js/mappa-disegno.js) e la stessa navigazione (js/mapnav.js), più la vista «Elenco»
   ad albero (alternativa accessibile alla mappa). Toccando un elemento si apre il pannello a destra con i suoi dati (E1: sola lettura;
   la modifica arriva con E2).
   Dati: quelli della Struttura (V.sx, loadStruttura in admin/struttura.js: file del repository + righe della bozza) e vistaSx().
   Stato: V.ed {gal, lvl: 'galassia'|'sistema'|'pianeta'|'satellite', c, p, s, mode: 'mappa'|'elenco', sel: id dell'elemento scelto}. */
import {F,S,loadStruttura,rowsOf,isQuiz,clone} from './struttura.js';
import {quizFiles} from './domande.js';
import {applica,indice} from '../js/struttura.js';
import {usaFonte,universeSvg,systemSvg,planetSvg,setUbox,mapFocus} from '../js/mappa-disegno.js';
import {wireMap,zoomBar,forgetMap} from '../js/mapnav.js';
let H=null; // {V, esc, render, status, say}
export const initEditor=h=>{H=h;};
const E=()=>H.V.ed||(H.V.ed={gal:'',lvl:'galassia',c:'',p:'',s:'',mode:'mappa',sel:''});

/* ---------- fonte del disegno: la galassia scelta, dalla bozza, tutto aperto ----------
   Stesse funzioni di js/percorso.js che usa mappa-disegno.js. Gli «stati» dicono lo stato nella bozza invece dei progressi:
   satellite «acceso» = come nei file o nell'ultima versione, «orbita» = cambiato nella bozza, «brillante» = nuovo nella bozza. */
const STATI={nuovo:'Come nei file',orbita:'Cambiato nella bozza',acceso:'Pronto',ripassare:'Tolto nella bozza',brillante:'Nuovo nella bozza'};
const PSTATI={nuovo:'Come nei file',corso:'In corso',pronto:'Cambiato nella bozza',esperto:'Pronto',ripassare:'Tolto nella bozza'};
let W=null; // vista della bozza per la galassia aperta
// come la vedrà l'app: file della mappa, poi passi, strategie e schede dei corsi a quiz (dai loro file, come mergeQuiz in js/content.js),
// poi le righe della bozza (come vistaSx di admin/struttura.js, che non unisce i file dei quesiti)
function vistaEd(){
 const m=clone(F.mappa),p=clone(F.perc),cat=clone(F.catAll);
 for(const c of m.corsi)if(isQuiz(c)){const u=F.quiz?.[c.quiz||'ucbm.json'];if(!u)continue;
  for(const pl of c.pianeti)for(const s of pl.satelliti){const ps=u.passi?.[s.id];if(ps&&ps.length)s.passi=ps;if(u.strategie?.[s.id])s.strategia=u.strategie[s.id];if(u.leggi?.[s.id])s.leggi=u.leggi[s.id];}}
 const err=applica(m,p,rowsOf().map(r=>({ambito:r.ambito,id:r.id,tipo:r.tipo,dati:r.dati,nuovo:r.nuovo,tolto:r.tolto})),{cat});
 return {m,p,cat,err,I:indice(m)};
}
function statoBozza(id){const pid=E().gal;const r=rowsOf().find(x=>(x.ambito==='mappa'||x.ambito===pid)&&x.id===id&&!x.tolto);return r?(r.nuovo?'nuovo':'cambiato'):'';}
export function fonte(pid){
 const nodi=W.p[pid]?.nodi||[],pn=id=>nodi.find(n=>n.id===id),ord=id=>pn(id)?.ordine??99,by=(a,b)=>ord(a.id)-ord(b.id);
 const corsi=()=>W.m.corsi.filter(c=>pn(c.id)).sort(by);
 const pianeti=(c=corso())=>(c?.pianeti||[]).filter(p=>pn(p.id)).slice().sort(by);
 const satelliti=(p,c)=>(p?p.satelliti:pianeti(c).flatMap(x=>x.satelliti)).filter(s=>pn(s.id)&&!pn(s.id).ospite_di).slice().sort(by);
 const corso=()=>{const L=corsi();return L.find(c=>c.id===E().c)||L[0]||null;};
 const passi=sat=>{const inc=pn(sat.id)?.passi;return (sat.passi||[]).filter(ps=>!ps.salta&&(!inc||inc.includes(ps.id)));};
 const corsoOf=x=>W.m.corsi.find(c=>c.pianeti.includes(x)||c.pianeti.some(p=>p.satelliti.includes(x)))||W.m.corsi[0];
 const planetOf=sat=>{for(const c of corsi())for(const p of c.pianeti)if(p.satelliti.includes(sat))return p;return null;};
 const look=s=>{const b=statoBozza(s.id);return b==='nuovo'?'brillante':b==='cambiato'?'orbita':'acceso';};
 const planetGlow=p=>{const b=statoBozza(p.id);return {st:b?'pronto':'esperto',v:1,f:1,p:1};};
 return {corsi,corsiArrivo:()=>[],pianeti,satelliti,corso,passi,corsoOf,planetOf,look,planetGlow,STATI,PSTATI,
  satState:()=>'acceso',lit:()=>false,senzaAccesi:true,stepDone:()=>true,isMine:()=>false,corsoChiuso:()=>false,corsoCal:()=>0,pianetaCal:()=>0,satCal:()=>0,
  percorsoId:()=>pid,apreTxt:()=>'',mieiCorsi:()=>0,arr:()=>null,mappaCorsi:()=>W.m.corsi,pn};
}
let D=null;

/* ---------- caricamento ---------- */
const galassie=()=>{const w=W||vistaEd();return w.cat.filter(c=>w.p[c.id]).map(c=>[c.id,c.nome+(c.ente?' · di '+c.ente:'')]);};
export async function loadEditor(){
 const V=H.V;
 if(!V.sx||V.sx.corso||V.sx.ente)V.sx=null; // l'editor lavora sulla bozza di Dextera (E4: ente e corso)
 H.render();await loadStruttura();
 if(S()&&!S().err){await quizFiles().catch(()=>{});W=null;
  const e=E(),g=galassie();if(!e.gal||!g.some(x=>x[0]===e.gal))e.gal=g.find(x=>x[0]==='base')?.[0]||g[0]?.[0]||'';}
 H.render();
}

/* ---------- disegno ---------- */
const pronta=()=>S()&&!S().err&&F.mappa;
function prepara(){
 W=vistaEd();const e=E();D=fonte(e.gal);usaFonte(D);
 // livello aperto ancora valido? (una riga tolta, un'altra galassia)
 const C=D.corso();if(!C){e.lvl='galassia';return;}
 e.c=C.id;
 const pl=e.p&&D.pianeti(C).find(p=>p.id===e.p);if(!pl&&(e.lvl==='pianeta'||e.lvl==='satellite'))e.lvl='sistema';
 const sat=pl&&e.s&&D.satelliti(pl).find(s=>s.id===e.s);if(!sat&&e.lvl==='satellite')e.lvl='pianeta';
}
const trovaNodo=id=>{const I=W?.I?.get(id);return I?I.n:null;};
const tipoNodo=id=>{const I=W?.I?.get(id);return I?I.tipo||(I.n.pianeti?'corso':I.n.satelliti?'pianeta':I.n.passi?'satellite':'passo'):'';};
const NOMI_T={galassia:'Galassia',corso:'Sistema',pianeta:'Pianeta',satellite:'Satellite',passo:'Passo'};
const SEMPLICE={galassia:'percorso',corso:'materia',pianeta:'unità',satellite:'argomento',passo:'attività'};

function briciole(){
 const e=E(),esc=H.esc,C=D.corso(),pl=C&&e.p&&D.pianeti(C).find(p=>p.id===e.p),sat=pl&&e.s&&D.satelliti(pl).find(s=>s.id===e.s);
 const g=W.cat.find(c=>c.id===e.gal);
 const it=[['galassia','',g?.nome||e.gal]];
 if(e.lvl!=='galassia'&&C)it.push(['sistema',C.id,C.nome]);
 if((e.lvl==='pianeta'||e.lvl==='satellite')&&pl)it.push(['pianeta',pl.id,pl.nome]);
 if(e.lvl==='satellite'&&sat)it.push(['satellite',sat.id,sat.nome]);
 return `<nav class="edcr" aria-label="Dove sei nella galassia"><ol>${it.map(([l,id,n],i)=>`<li>${i===it.length-1?`<span aria-current="page">${esc(n)}</span>`:`<button type="button" class="lnk" data-a="gxlvl" data-v="${l}" data-id="${esc(id)}">${esc(n)}</button>`}</li>`).join('')}</ol></nav>`;
}
function mappa(){
 const e=E(),C=D.corso();
 if(!C)return '<p class="mut">Questa galassia non ha ancora sistemi.</p>';
 const pl=D.pianeti(C).find(p=>p.id===e.p),sat=pl&&D.satelliti(pl).find(s=>s.id===e.s);
 const svg=e.lvl==='galassia'?universeSvg():e.lvl==='sistema'?systemSvg({}):planetSvg(pl,{},e.lvl==='satellite'?sat:null);
 const hint=e.lvl==='galassia'?'Tocca un sistema per aprirlo; il pannello mostra i suoi dati.':e.lvl==='sistema'?'Tocca un pianeta per aprirlo, una luna per un satellite.':'Tocca un satellite per vedere i suoi passi.';
 return `<div class="mapw edmap">${svg}<div class="mapbar"><p class="maph" aria-hidden="true">${hint}</p>${zoomBar()}</div></div>`;
}
// vista «Elenco»: tutto l'albero della galassia, ogni elemento è un pulsante che apre il pannello
function elenco(){
 const esc=H.esc,e=E(),b=id=>{const s=statoBozza(id);return s?` <span class="tag ${s==='nuovo'?'risolta':'aperta'}">${s==='nuovo'?'Nuovo':'Cambiato'}</span>`:'';};
 const btn=(id,n,t)=>`<button type="button" class="lnk edit-i${e.sel===id?' on':''}" data-a="gxsel" data-id="${esc(id)}"${e.sel===id?' aria-current="true"':''}>${esc(n)}</button><span class="sr"> (${NOMI_T[t]})</span>${b(id)}`;
 const C=D.corsi();if(!C.length)return '<p class="mut">Questa galassia non ha ancora sistemi.</p>';
 return `<ul class="edtree" aria-label="Elementi della galassia">${C.map(c=>`<li><span aria-hidden="true">☀️ </span>${btn(c.id,c.nome,'corso')}
  <ul>${D.pianeti(c).map(p=>`<li><span aria-hidden="true">🪐 </span>${btn(p.id,p.nome,'pianeta')}
   <ul>${D.satelliti(p).map(s=>`<li><span aria-hidden="true">🌙 </span>${btn(s.id,s.nome,'satellite')}
    <ul>${passiDi(s).map(ps=>`<li><span aria-hidden="true">👣 </span>${btn(ps.id,ps.n+'. '+ps.nome,'passo')}</li>`).join('')}</ul></li>`).join('')}</ul></li>`).join('')}</ul></li>`).join('')}</ul>`;
}
// passi di un satellite (per i corsi a quiz vengono dai file dei quesiti, uniti in vistaEd)
const passiDi=s=>D.passi(s);

/* ---------- pannello del dettaglio (E1: sola lettura) ---------- */
function pannello(){
 const esc=H.esc,e=E();
 if(!e.sel)return `<div class="box edpan" aria-labelledby="edp-t"><h3 id="edp-t">Dettaglio</h3><p class="mut">Tocca un elemento della mappa o dell'elenco: qui vedi il suo contenuto. La modifica arriva con la prossima versione dell'editor.</p></div>`;
 const t=e.sel==='@gal'?'galassia':tipoNodo(e.sel),n=e.sel==='@gal'?W.cat.find(c=>c.id===e.gal):trovaNodo(e.sel);
 if(!n)return `<div class="box edpan"><p class="mut">Elemento non trovato nella bozza.</p></div>`;
 const pn=D.pn(e.sel)||{},usi=e.sel==='@gal'?[]:usatoIn(e.sel),st=statoBozza(e.sel);
 const riga=(k,v)=>v===undefined||v===null||v===''||(Array.isArray(v)&&!v.length)?'':`<dt>${esc(k)}</dt><dd>${v}</dd>`;
 const leggi=n.leggi?.sezioni||(Array.isArray(n.leggi)?n.leggi:null);
 const fig=[];
 if(t==='satellite'){const P=passiDi(n);fig.push(['Passi',P.length?`<ol>${P.map(ps=>`<li>${esc(ps.nome)}${ps.tipo?` <span class="small mut">· ${esc(ps.tipo)}</span>`:''}</li>`).join('')}</ol>`:'—']);}
 if(t==='corso'||t==='pianeta'){const k=t==='corso'?D.pianeti(n):D.satelliti(n);fig.push([t==='corso'?'Pianeti':'Satelliti',k.length?`<ul>${k.map(x=>`<li>${esc(x.nome)}</li>`).join('')}</ul>`:'—']);}
 if(t==='passo'){const q=(n.strutture||[]).length;fig.push(['Domande e strutture',q?String(q):'dai file dei quesiti']);}
 return `<div class="box edpan" aria-labelledby="edp-t"><p class="edk">${NOMI_T[t]} <span class="small mut">(${SEMPLICE[t]})</span></p><h3 id="edp-t" tabindex="-1">${esc(n.nome||e.sel)}</h3>
  ${st?`<p><span class="tag ${st==='nuovo'?'risolta':'aperta'}">${st==='nuovo'?'Nuovo nella bozza':'Cambiato nella bozza'}</span></p>`:''}
  <dl class="eddl">${riga('Id',`<code>${esc(e.sel==='@gal'?e.gal:e.sel)}</code>`)}${riga('Descrizione',n.descrizione?esc(n.descrizione):'')}${riga('Programma',n.programma?esc(n.programma):'')}
   ${riga('Modulo',n.modulo?esc(n.modulo):'')}${riga('A quiz',t==='corso'&&isQuiz(n)?'sì':'')}${riga('Lezione dal vivo',n.lezione?String(Number(n.lezione)):'')}
   ${riga('Ordine nella galassia',pn.ordine!=null?String(pn.ordine):'')}${riga('Titolo dell\'esame',n.titolo?esc(n.titolo):'')}
   ${riga('Leggi e guarda',leggi?`${leggi.length} schede`:'')}${riga('Strategia',n.strategia?'sì':'')}
   ${fig.map(([k,v])=>riga(k,v)).join('')}
   ${riga('Usato anche in',usi.length?`<ul>${usi.map(g=>`<li>${esc(g)}</li>`).join('')}</ul>`:'')}</dl>
  ${t!=='passo'&&t!=='galassia'?`<button type="button" class="btn" data-a="gxopen" data-id="${esc(e.sel)}">Apri sulla mappa</button>`:''}</div>`;
}
// galassie (oltre a quella aperta) che includono lo stesso elemento della mappa: serve per la regola delle copie (E2b)
export function usatoIn(id){const pid=E().gal;return W.cat.filter(c=>c.id!==pid&&(W.p[c.id]?.nodi||[]).some(n=>n.id===id)).map(c=>c.nome);}

export function editorHtml(){
 const V=H.V,esc=H.esc,e=E();
 const head=`<div class="box" aria-labelledby="ed-t"><h2 id="ed-t">🪄 Editor delle galassie</h2>
  <p class="small mut">La galassia come la vede lo studente, con le modifiche della bozza e tutto aperto. Sotto ogni livello c'è il successivo: galassia → sistema → pianeta → satellite → passi. Le modifiche vanno nella stessa bozza della Struttura e si pubblicano con «Pubblica».</p>`;
 if(!pronta())return head+(S()?.err?`<p class="msg err" role="alert">${esc(S().err)}</p>`:'<p class="mut">Carico…</p>')+'</div>';
 prepara();
 const g=galassie();
 return head+`<div class="row"><label class="f">Galassia<select id="gxgal">${g.map(([id,n])=>`<option value="${esc(id)}"${id===e.gal?' selected':''}>${esc(n)}</option>`).join('')}</select></label>
   <div class="seg" role="group" aria-label="Come vedere la galassia"><button type="button" data-a="gxmode" data-v="mappa" aria-pressed="${e.mode==='mappa'}">🗺 Mappa</button><button type="button" data-a="gxmode" data-v="elenco" aria-pressed="${e.mode==='elenco'}">☰ Elenco</button></div></div></div>
  <div class="edcols"><section class="box edmain" aria-label="Galassia">${e.mode==='mappa'?briciole()+mappa():elenco()}</section>${pannello()}</div>`;
}
// dopo il disegno: navigazione della mappa (pizzico, rotella, pulsanti dello zoom)
export function editorDopo(){
 const e=E();if(H.V.tab!=='ed'||e.mode!=='mappa'||!pronta())return;
 const m=document.querySelector('.edmap .map');if(!m)return;
 if(e.lvl==='galassia'){const r=m.getBoundingClientRect(),nb=[Math.round(r.width),Math.round(r.height)];
  if(nb[0]>50&&nb[1]>50&&(m.dataset.w!==String(nb[0]))){setUbox(nb);const t=document.createElement('div');t.innerHTML=universeSvg();const s=t.firstElementChild;s.dataset.w=String(nb[0]);m.replaceWith(s);forgetMap('ed:u');return wire(s);}}
 wire(m);
}
function wire(m){const e=E();m.dataset.w=m.dataset.w||String(Math.round(m.getBoundingClientRect().width));
 wireMap(m,'ed:'+e.gal+':'+e.lvl+':'+(e.lvl==='galassia'?'':e.lvl==='sistema'?e.c:e.p),mapFocus);
 m.closest('.mapw')?.classList.toggle('fit',m.viewBox.baseVal.height<=m.getBoundingClientRect().height+1);}

/* ---------- clic ---------- */
const focusPan=()=>setTimeout(()=>document.getElementById('edp-t')?.focus({preventScroll:false}),0);
export function editorMapClick(ev){
 const a=ev.target.closest('.edmap a[data-p]');if(!a)return false;ev.preventDefault();
 const e=E(),id=a.dataset.id,k=a.dataset.p;
 if(k==='corso'){e.c=id;e.lvl='sistema';e.p='';e.s='';e.sel=id;}
 else if(k==='planet'){e.p=id;e.lvl='pianeta';e.s='';e.sel=id;}
 else if(k==='sat'){const pl=D.planetOf(trovaNodo(id));if(pl)e.p=pl.id;e.s=id;e.lvl='satellite';e.sel=id;}
 H.render();H.say(`${NOMI_T[tipoNodo(id)]||'Elemento'}: ${trovaNodo(id)?.nome||id}.`);return true;
}
export async function editorClick(a,b){
 const e=E();
 if(a==='gxmode'){e.mode=b.dataset.v;H.render();document.querySelector(`[data-a=gxmode][data-v=${e.mode}]`)?.focus();}
 else if(a==='gxlvl'){const l=b.dataset.v;e.lvl=l;if(l==='galassia'){e.sel='@gal';}else{e.sel=b.dataset.id;}if(l==='sistema')e.p='';if(l!=='satellite')e.s='';H.render();document.querySelector('.edcr [aria-current]')?.closest('nav')?.querySelector('button,span')?.focus?.();}
 else if(a==='gxsel'){e.sel=b.dataset.id;H.render();focusPan();}
 else if(a==='gxopen'){const id=b.dataset.id,t=tipoNodo(id),n=trovaNodo(id);
  if(t==='corso'){e.c=id;e.lvl='sistema';}else if(t==='pianeta'){e.c=D.corsoOf(n).id;e.p=id;e.lvl='pianeta';}else if(t==='satellite'){const pl=D.planetOf(n);e.c=D.corsoOf(n).id;e.p=pl?.id||'';e.s=id;e.lvl='satellite';}
  e.mode='mappa';H.render();}
}
export function editorChange(t){
 if(t.id!=='gxgal')return false;
 const e=E();e.gal=t.value;e.lvl='galassia';e.c='';e.p='';e.s='';e.sel='';H.render();document.getElementById('gxgal')?.focus();return true;
}
