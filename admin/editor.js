/* 🪄 Editor delle galassie (v0.242.0, fase E1 del piano approvato dall'autore il 18/12/2026; piano nelle note della sessione).
   La galassia come la vede lo studente, con la bozza della Struttura già applicata e tutto aperto: galassia → sistema → pianeta →
   satellite, con lo stesso disegno dell'app (js/mappa-disegno.js) e la stessa navigazione (js/mapnav.js), più la vista «Elenco»
   ad albero (alternativa accessibile alla mappa). Toccando un elemento si apre il pannello a destra con i suoi dati (E1: sola lettura;
   la modifica arriva con E2).
   Dati: quelli della Struttura (V.sx, loadStruttura in admin/struttura.js: file del repository + righe della bozza) e vistaSx().
   Stato: V.ed {gal, lvl: 'galassia'|'sistema'|'pianeta'|'satellite', c, p, s, mode: 'mappa'|'elenco', sel: id dell'elemento scelto}. */
import {F,S,loadStruttura,rowsOf,rowOf,isQuiz,clone,canon,rawNodi,rawI,vistaSx,rpcN,errS,formHtml,openEdit,openNew} from './struttura.js';
import {quizFiles,casiFiles,vistaDQ,CMODS} from './domande.js';
import {apriSchede,schedeHtml,schedeClick} from './schede.js';
import {applica,indice,copiaOrigine} from '../js/struttura.js';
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
 copiaOrigine(m); // copie fatte dall'editor (E2b): passi, schede e strategia dell'originale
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
const galassie=()=>{const w=W||vistaEd(),L=corsoModo()?galCorso():null;return w.cat.filter(c=>w.p[c.id]&&(!L||L.includes(c.id))).map(c=>[c.id,c.nome+(c.ente?' · di '+c.ente:'')]);};
/* E4 (v0.246.0): due modi. «dx» = amministratori di Dextera e super: tutto l'editor sulla bozza di Dextera (funzioni degli amministratori).
   «corso» = chi ha il permesso «editor» senza essere amministratore (staff dell'ente, segreteria, docente): solo i contenuti (blocchi) dei
   satelliti delle galassie del permesso, con la Struttura in modalità corso (V.sxCorso, funzioni dextera_corso_* che accettano «editor»),
   e «Pubblica i contenuti di questa galassia». */
const dxModo=()=>{const V=H.V;return V.super||(V.segrOrAdmin&&!V.segr);};
const corsoModo=()=>E().modo==='corso';
const galCorso=()=>{const p=H.V.cp?.editor;return p?.tutte?null:(p?.galassie||[]);};
export async function loadEditor(){
 const V=H.V,e=E();
 e.modo=dxModo()?'dx':'corso';
 if(e.modo==='dx'){if(!V.sx||V.sx.corso||V.sx.ente)V.sx=null;V.sxEnte=null;V.sxCorso=null;H.render();await loadStruttura();}
 else{const L=galCorso();if(L&&!L.length){V.sx={err:'Non hai galassie in cui usare l\'editor: il permesso «Editor delle galassie» vale solo nelle galassie del tuo ente o delle tue classi.'};H.render();return;}
  if(!e.gal||(L&&!L.includes(e.gal)))e.gal=L?L[0]:'base';
  V.sxEnte=null;if(V.sxCorso!==e.gal||!V.sx?.corso){V.sxCorso=e.gal;V.sx=null;}H.render();await loadStruttura();}
 if(S()&&!S().err){await quizFiles().catch(()=>{});if(e.modo==='dx')await casiFiles().catch(()=>{});W=null;
  const g=galassie();if(e.modo==='dx'&&(!e.gal||!g.some(x=>x[0]===e.gal)))e.gal=g.find(x=>x[0]==='base')?.[0]||g[0]?.[0]||'';}
 H.render();
}
// il satellite si può cambiare in modo «corso»? (satelliti della galassia nel database, o tutti con il permesso ovunque)
const puoSat=id=>!corsoModo()||S().tutte||(S().satelliti||[]).includes(id);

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

/* ---------- pannello del dettaglio e modifica (E2, v0.243.0) ----------
   Il pannello mostra i dati dell'elemento scelto; «✏️ Modifica» e «🌀 Nella galassia» aprono lì i moduli della Struttura (formHtml di
   admin/struttura.js: stessa bozza, stessi controlli, «Come nei file», «Togli dalla mappa»). I pulsanti «＋» aggiungono un elemento prima o
   dopo (stesso livello), dentro (livello sotto) o sopra (un pianeta nuovo che contiene il satellite); l'elemento nuovo entra da solo nella
   galassia aperta, al posto scelto (E.dopo, chiamato da strutturaSubmit dopo il salvataggio). ↑ ↓ cambiano l'ordine nella galassia. */
const FIGLIO={galassia:'corso',corso:'pianeta',pianeta:'satellite',satellite:'passo'};
const NUOVO_T={corso:'sistema',pianeta:'pianeta',satellite:'satellite',passo:'passo'};
const quizDi=id=>{const I=W.I.get(id);let x=I;while(x&&x.par)x=W.I.get(x.par.id);return x&&isQuiz(x.n);};
function azioni(t,id){
 const esc=H.esc,q=t==='galassia'?false:quizDi(id),b=(a,txt,extra='',cl='btn')=>`<button type="button" class="${cl}" data-a="${a}" data-id="${esc(id)}"${extra}>${txt}</button>`;
 if(t==='galassia')return `<div class="edplus" role="group" aria-label="Aggiungi">${b('gxadd','＋ Sistema nuovo',' data-m="dentro"')}</div>`;
 const pos=sib(id),i=pos.idx,n=pos.L.length,nt=NUOVO_T[t],ft=FIGLIO[t];
 const plus=[];
 if(t!=='passo'){plus.push(b('gxadd',`＋ ${cap(nt)} prima`,' data-m="prima"'),b('gxadd',`＋ ${cap(nt)} dopo`,' data-m="dopo"'));}
 if(ft&&!(ft==='passo'&&q))plus.push(b('gxadd',`＋ ${cap(NUOVO_T[ft])} dentro`,' data-m="dentro"'));
 if(t==='satellite')plus.push(b('gxadd','＋ Pianeta sopra (lo contiene)',' data-m="sopra"'));
 const mosse=t==='passo'?'':`<div class="row" role="group" aria-label="Ordine nella galassia">${b('gxmove','↑ Prima',` data-d="-1"${i<=0?' disabled':''}`)}${b('gxmove','↓ Dopo',` data-d="1"${i<0||i>=n-1?' disabled':''}`)}</div>`;
 return `<div class="row" role="group" aria-label="Modifica">${b('gxedit','✏️ Modifica')}${t==='passo'?'':b('gxperc','🌀 Nella galassia')}</div>${mosse}
  <div class="edplus" role="group" aria-label="Aggiungi">${plus.join('')}</div>
  ${t==='passo'&&q?'<p class="small mut">I passi dei corsi a quiz vengono dai file dei quesiti: le domande si cambiano in «❓ Domande e casi».</p>':''}
  ${t==='passo'?'':`<div class="row">${b('gxtogli','Togli dalla galassia…','','btn bad')}</div>`}`;
}
const cap=t=>t.charAt(0).toUpperCase()+t.slice(1);
function pannello(){
 const esc=H.esc,e=E(),X=S();
 // un modulo della Struttura aperto (modifica, nella galassia, elemento nuovo) prende il posto dei dati
 if(X.edit){const usi=X.edit.id&&X.edit.amb==='mappa'&&!X.edit.nuovo?usatoIn(X.edit.id):[];
  return `<div class="edpan">${usi.length?`<p class="msg warn" role="note">Questo elemento è anche in: ${esc(usi.join(', '))}. Salvando ti chiedo se fare una copia per questa galassia o cambiarlo anche lì.</p>`:''}${formHtml(X.edit)}</div>`;}
 if(!e.sel)return `<div class="box edpan" aria-labelledby="edp-t"><h3 id="edp-t">Dettaglio</h3><p class="mut">Tocca un elemento della mappa o dell'elenco: qui vedi il suo contenuto e lo modifichi.</p>${corsoModo()?'':azioni('galassia','@gal')}</div>`;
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
  ${t==='satellite'?(puoSat(n.id)?blocchiSat(n):'<p class="small mut">Questo satellite non è fra quelli che puoi cambiare.</p>'):t==='passo'&&!corsoModo()?blocchiPasso(n):''}
  ${corsoModo()?'':azioni(t,e.sel)}
  ${t!=='passo'&&t!=='galassia'?`<button type="button" class="lnk" data-a="gxopen" data-id="${esc(e.sel)}">Apri sulla mappa</button>`:''}</div>`;
}
// galassie (oltre a quella aperta) che includono lo stesso elemento della mappa: serve per la regola delle copie (E2b)
export function usatoIn(id){return galCon(id).map(c=>c.nome);}
const galCon=id=>{const pid=E().gal;return W.cat.filter(c=>c.id!==pid&&(W.p[c.id]?.nodi||[]).some(n=>n.id===id));};

export function editorHtml(){
 const V=H.V,esc=H.esc,e=E();
 const head=`<div class="box" aria-labelledby="ed-t"><h2 id="ed-t">🪄 Editor delle galassie</h2>
  <p class="small mut">La galassia come la vede lo studente, con le modifiche della bozza e tutto aperto. Sotto ogni livello c'è il successivo: galassia → sistema → pianeta → satellite → passi. Le modifiche vanno nella stessa bozza della Struttura e si pubblicano con «Pubblica».</p>
  ${corsoModo()?'<p class="small">Con il tuo permesso cambi i contenuti dei satelliti (schede di «Leggi e guarda», strategia, video delle schede) delle galassie del tuo ente o delle tue classi; la struttura la cambia l\'amministratore.</p>':''}
  ${pronta()&&corsoModo()?`<div class="row"><button type="button" class="btn acc" data-a="gxpubc">Pubblica i contenuti di questa galassia…</button></div>`:''}
  ${pronta()&&!corsoModo()?`<div class="row"><span class="small mut" id="gxbz">${rowsOf().length?`Nella bozza: ${rowsOf().length} ${rowsOf().length===1?'modifica':'modifiche'} da pubblicare.`:'La bozza è uguale alla versione in uso.'}</span><button type="button" class="btn acc" data-a="sxpub"${rowsOf().length?'':' disabled'}>Pubblica…</button></div>`:''}`;
 if(!pronta())return head+(S()?.err?`<p class="msg err" role="alert">${esc(S().err)}</p>`:'<p class="mut">Carico…</p>')+'</div>';
 prepara();
 const g=galassie();
 return head+`<div class="row"><label class="f">Galassia<select id="gxgal">${g.map(([id,n])=>`<option value="${esc(id)}"${id===e.gal?' selected':''}>${esc(n)}</option>`).join('')}</select></label>
   <div class="seg" role="group" aria-label="Come vedere la galassia"><button type="button" data-a="gxmode" data-v="mappa" aria-pressed="${e.mode==='mappa'}">🗺 Mappa</button><button type="button" data-a="gxmode" data-v="elenco" aria-pressed="${e.mode==='elenco'}">☰ Elenco</button></div></div></div>
  ${S().lg?schedeHtml():`<div class="edcols"><section class="box edmain" aria-label="Galassia">${e.mode==='mappa'?briciole()+mappa():elenco()}</section>${pannello()}</div>`}`;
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
 const a=ev.target.closest('.edmap a[data-p]');if(!a)return false;ev.preventDefault();if(S()?.edit)S().edit=null;
 const e=E(),id=a.dataset.id,k=a.dataset.p;
 if(k==='corso'){e.c=id;e.lvl='sistema';e.p='';e.s='';e.sel=id;}
 else if(k==='planet'){e.p=id;e.lvl='pianeta';e.s='';e.sel=id;}
 else if(k==='sat'){const pl=D.planetOf(trovaNodo(id));if(pl)e.p=pl.id;e.s=id;e.lvl='satellite';e.sel=id;}
 H.render();H.say(`${NOMI_T[tipoNodo(id)]||'Elemento'}: ${trovaNodo(id)?.nome||id}.`);return true;
}
export async function editorClick(a,b){
 const e=E();
 if(a==='gxmode'){e.mode=b.dataset.v;H.render();document.querySelector(`[data-a=gxmode][data-v=${e.mode}]`)?.focus();}
 else if(a==='gxlvl'){if(S()?.edit)S().edit=null;const l=b.dataset.v;e.lvl=l;if(l==='galassia'){e.sel='@gal';}else{e.sel=b.dataset.id;}if(l==='sistema')e.p='';if(l!=='satellite')e.s='';H.render();document.querySelector('.edcr [aria-current]')?.closest('nav')?.querySelector('button,span')?.focus?.();}
 else if(a==='gxsel'){if(S()?.edit)S().edit=null;e.sel=b.dataset.id;H.render();focusPan();}
 else if(a==='gxopen'){const id=b.dataset.id,t=tipoNodo(id),n=trovaNodo(id);
  if(t==='corso'){e.c=id;e.lvl='sistema';}else if(t==='pianeta'){e.c=D.corsoOf(n).id;e.p=id;e.lvl='pianeta';}else if(t==='satellite'){const pl=D.planetOf(n);e.c=D.corsoOf(n).id;e.p=pl?.id||'';e.s=id;e.lvl='satellite';}
  e.mode='mappa';H.render();}
 else if(a==='gxedit'){const id=b.dataset.id;openEdit('mappa',id);if(galCon(id).length)S().edit.prima=row=>condivisi(id,row);}
 else if(a==='gxperc'){openEdit(e.gal,b.dataset.id);}
 else if(a==='gxadd'){aggiungi(b.dataset.m,b.dataset.id);}
 else if(a==='gxmove'){await muovi(b.dataset.id,Number(b.dataset.d));}
 else if(a==='gxtogli'){await togli(b.dataset.id);}
 else if(a==='gxbins'){const i=+b.dataset.i;e.ins=e.ins===i?null:i;H.render();document.querySelector(e.ins===i?`[data-a=gxbadd][data-i="${i}"]`:`[data-a=gxbins][data-i="${i}"]`)?.focus();}
 else if(a==='gxbadd'){await aggiungiBlocco(e.sel,b.dataset.k,+b.dataset.i);}
 else if(a==='gxbed'){const L=await apriBlocchi(e.sel);if(!L)return;L.i=L.pv=+b.dataset.i;H.render();document.getElementById('lgtit')?.focus();}
 else if(a==='gxbstr'){const L=await apriBlocchi(e.sel);if(!L)return;H.render();document.getElementById('lgstr')?.focus();}
 else if(a==='gxgo'){H.goTab?.(b.dataset.t,{link:true});}
 else if(a==='gxpubc'){if(!confirm('Pubblicare i contenuti dei satelliti di questa galassia? Gli studenti li vedono alla prossima apertura dell\'app con la rete.'))return;
  H.say('Pubblico…');const {data,error}=await rpcN('dextera_admin_struttura_pubblica',{p_nota:null});
  if(error){H.status(error.hint==='dextera_uguale'?'Niente da pubblicare: i contenuti sono uguali alla versione in uso.':errS(error),true);return;}
  await loadStruttura();H.say(`Pubblicata la versione ${data}.`);}
}
/* ---------- blocchi di contenuto (E3, v0.245.0) ----------
   Nel pannello del satellite i blocchi che lo studente vede, nell'ordine: schede di «Leggi e guarda» (testo, video, domanda a scelta,
   Likert, aperta), strategia; poi i rimandi a lezione dal vivo (📅 Calendario), reel (🎬 Reel), contenuti di 📚 Studia e il caso clinico
   della galassia. Fra un blocco e l'altro «＋» apre la tavolozza; un blocco nuovo o toccato apre l'editor delle schede di sempre
   (admin/schede.js: stessi controlli, anteprima come sul telefono, «Salva nella bozza») sulla scheda giusta. L'ordine si cambia
   trascinando un blocco o con ↑ ↓ nell'editor delle schede. Nel pannello del passo i quesiti, con «＋ Quesito» (modulo di «Domande e casi»). */
const TAV=[['testo','📄','Testo'],['video','🎬','Video'],['scelta','❓','Domanda a scelta'],['likert','📊','Scala da 1 a 5'],['aperta','✍️','Risposta aperta']];
const ICB=z=>z?.tipo==='video'?['🎬','Video']:z?.tipo==='domanda'?(z.domanda?.k==='likert'?['📊','Scala da 1 a 5']:z.domanda?.k==='aperta'?['✍️','Risposta aperta']:['❓','Domanda a scelta']):['📄','Testo'];
function blocchiSat(n){
 const ok=t=>!corsoModo()||H.V.super||!!H.V.cp?.[t==='cal'?'calendario':t]?.ha;
 const esc=H.esc,e=E(),L=n.leggi?.sezioni||[],sid=n.id,pn=D.pn(sid)||{},vai=(t,txt)=>`<button type="button" class="lnk" data-a="gxgo" data-t="${t}">${txt}</button>`;
 const ins=i=>`<li class="edins"><button type="button" class="edplusb" data-a="gxbins" data-i="${i}" aria-expanded="${e.ins===i}" aria-label="Aggiungi un blocco al posto ${i+1}">＋</button>
  ${e.ins===i?`<div class="edtav" role="group" aria-label="Che blocco aggiungere">${TAV.map(([k,ic,t])=>`<button type="button" class="btn" data-a="gxbadd" data-k="${k}" data-i="${i}"><span aria-hidden="true">${ic}</span> ${t}</button>`).join('')}</div>`:''}</li>`;
 const caso=pn.caso,mod=(CMODS.find(m=>m[2]===corsoDiSat(n)?.modulo)||[])[0];
 return `<section class="edbl" aria-labelledby="edb-t"><h4 id="edb-t">Contenuti del satellite</h4>
  <p class="small mut">Leggi e guarda: ${L.length} ${L.length===1?'scheda':'schede'}. Trascina un blocco per cambiare l'ordine, oppure aprilo e usa ↑ ↓.</p>
  <ol class="edblist">${ins(0)}${L.map((z,i)=>{const [ic,ty]=ICB(z);return `<li class="edb" draggable="true" data-bi="${i}"><span class="edbi" aria-hidden="true">${ic}</span>
   <span class="edbt"><b>${esc(z.titolo||'(senza titolo)')}</b><span class="small mut"> · ${ty}${z.tipo==='video'&&z.domanda?' e domanda':''}</span></span>
   <button type="button" class="btn" data-a="gxbed" data-i="${i}" aria-label="Modifica il blocco ${i+1}: ${esc(z.titolo||ty)}">✏️</button></li>${ins(i+1)}`;}).join('')}
   <li class="edb"><span class="edbi" aria-hidden="true">🧭</span><span class="edbt"><b>Strategia</b><span class="small mut"> · ${n.strategia?'c\'è':'nessuna'}</span></span><button type="button" class="btn" data-a="gxbstr" aria-label="Modifica la strategia">✏️</button></li></ol>
  <ul class="edlink">
   <li>🎓 ${n.lezione?`Lezione dal vivo ${Number(n.lezione)} · `:'Nessuna lezione dal vivo · '}${ok('cal')?vai('cal','📅 Calendario'):''}</li>
   ${ok('reel')?`<li>🎬 ${vai('reel','Reel della galassia')}</li>`:''}
   ${corsoModo()?'':`<li>📚 ${vai('studia','Testi e video di Studia')}</li>`}
   ${caso&&mod&&!corsoModo()?`<li>🩺 Caso clinico ${esc(caso)} · <button type="button" class="lnk" data-a="sxdcedit" data-id="${esc(mod+'.'+caso)}">Modifica il caso</button></li>`:''}
  </ul></section>`;
}
const corsoDiSat=x=>{let I=W.I.get(x.id);while(I&&I.par)I=W.I.get(I.par.id);return I?.n||null;};
function blocchiPasso(n){
 const esc=H.esc,Q=(()=>{try{return vistaDQ().Q;}catch(e){return {};}})(),qs=(n.strutture||[]).filter(x=>/^q\./.test(x)),altri=(n.strutture||[]).length-qs.length;
 return `<section class="edbl" aria-labelledby="edq-t"><h4 id="edq-t">Quesiti del passo</h4>
  ${qs.length?`<ol class="edblist">${qs.map((q,i)=>`<li class="edb"><span class="edbi" aria-hidden="true">❓</span><span class="edbt">${esc(String(Q[q]?.d||q).slice(0,140))}</span>
   <button type="button" class="btn" data-a="sxdqedit" data-id="${esc(q)}" aria-label="Modifica il quesito ${i+1}">✏️</button></li>`).join('')}</ol>`:'<p class="small mut">Nessun quesito scritto.</p>'}
  ${altri?`<p class="small mut">E ${altri} strutture (domande fatte dall'app: si cambiano con «✏️ Modifica»).</p>`:''}
  ${Array.isArray(n.strutture)?`<button type="button" class="btn edplusb2" data-a="sxdqnew" data-v="${esc(n.id)}">＋ Quesito</button>`:''}</section>`;
}
async function apriBlocchi(sid){
 await apriSchede(sid);const L=S().lg;if(!L)return null;
 if(!corsoModo()&&galCon(sid).length)L.prima=row=>condivisi(sid,row);
 return L;
}
async function aggiungiBlocco(sid,k,i){
 const L=await apriBlocchi(sid);if(!L)return;
 const az=k==='testo'?'sxlgadd':k==='video'?'sxlgaddv':'sxlgaddd',prima=L.sezioni.length;
 await schedeClick(az,{dataset:{}});
 if(L.sezioni.length===prima){H.status(k==='video'?'Il video non si può aggiungere ora (contenuti di Studia non letti).':'Massimo 20 schede.',true);return;}
 const z=L.sezioni.pop();if(k!=='testo'&&k!=='video')z.domanda={k:k==='scelta'?'':k,d:'',o:k==='scelta'?['','','']:[],x:'',min:'',max:''};
 L.sezioni.splice(i,0,z);L.i=L.pv=i;L.dirty=true;E().ins=null;H.render();document.getElementById('lgtit')?.focus();
 H.say(`Blocco aggiunto al posto ${i+1}: scrivi il contenuto e salva nella bozza.`);
}
async function spostaBlocco(sid,da,a){
 const L=await apriBlocchi(sid);if(!L||da===a)return;
 const [z]=L.sezioni.splice(da,1);L.sezioni.splice(a,0,z);L.i=L.pv=a;L.dirty=true;H.render();
 document.querySelector(`[data-a=sxlgsel][data-v="${a}"]`)?.focus();H.say(`Blocco spostato al posto ${a+1}: salva nella bozza per tenerlo.`);
}
// trascinamento dei blocchi (con il mouse; da tastiera: ↑ ↓ nell'editor delle schede)
let drag=null;
export function editorDrag(ev){
 const li=ev.target.closest?.('.edb[data-bi]');
 if(ev.type==='dragstart'){if(!li)return;drag=+li.dataset.bi;ev.dataTransfer.effectAllowed='move';ev.dataTransfer.setData('text/plain',String(drag));}
 else if(ev.type==='dragover'){if(drag!==null&&(li||ev.target.closest?.('.edins'))){ev.preventDefault();}}
 else if(ev.type==='drop'){if(drag===null)return;ev.preventDefault();const ins=ev.target.closest?.('.edins');let a=li?+li.dataset.bi:ins?+ins.querySelector('[data-i]').dataset.i:null;
  if(a===null)return;if(ins&&a>drag)a--;const da=drag;drag=null;spostaBlocco(E().sel,da,a);}
 else if(ev.type==='dragend')drag=null;
}

/* ---------- modifiche (E2) ---------- */
// fratelli nella galassia (stesso tipo e stesso genitore), nell'ordine della galassia, e posto dell'elemento
function sib(id){
 const pid=E().gal,I=W.I.get(id),tipo=I?.tipo,par=I?.par?.id||null;
 const L=(W.p[pid]?.nodi||[]).filter(n=>n.tipo===tipo&&(n.genitore||null)===par&&!n.ospite_di).sort((a,b)=>(a.ordine??99)-(b.ordine??99));
 return {L,idx:L.findIndex(n=>n.id===id),tipo,par};
}
// salva un nodo della galassia: niente nella bozza se è uguale ai file
async function salvaP(id,tipo,node){
 const pid=E().gal,raw=rawNodi(pid).find(n=>n.id===id),r=rowOf(pid,id);
 if(raw&&canon(Object.fromEntries(Object.entries(raw).filter(([k])=>k!=='id'&&k!=='tipo')))===canon(node)){
  if(r){const {error}=await rpcN('dextera_admin_nodo_togli',{p_ambito:pid,p_id:id});if(error)throw error;}return;}
 const {error}=await rpcN('dextera_admin_nodo_salva',{p_ambito:pid,p_id:id,p_tipo:tipo,p_dati:node,p_nuovo:false,p_tolto:false});if(error)throw error;
}
const nodoP=n=>{const o=clone(n);delete o.id;delete o.tipo;return o;};
// rinumera i fratelli (ordine 1, 2, 3…) mettendo «nuovo» (un id, o null) al posto «at»
async function rinumera(L,tipo,ins){
 const out=L.map(n=>n.id);if(ins)out.splice(Math.max(0,Math.min(ins.at,out.length)),0,ins.id);
 for(let i=0;i<out.length;i++){const id=out[i];if(ins&&id===ins.id){await salvaP(id,tipo,{...ins.node,ordine:i+1});continue;}
  const n=L.find(x=>x.id===id);if((n.ordine??null)!==i+1)await salvaP(id,tipo,{...nodoP(n),ordine:i+1});}
}
// nodo della galassia per un elemento nuovo (come «Nella galassia» della Struttura)
function nodoNuovo(tipo,par,quiz){const n={genitore:par||null};if(tipo==='pianeta'&&!quiz)n.esame={caso:null};if(tipo==='satellite'&&!quiz)n.caso=null;return n;}
function aggiungi(m,id){
 const e=E(),pid=e.gal;
 if(m==='dentro'){
  const t=id==='@gal'?'galassia':tipoNodo(id),ft=FIGLIO[t];
  if(ft==='passo'){openNew('passo',id);S().edit.dopo=async pidPasso=>{const sp=D.pn(id);if(sp&&Array.isArray(sp.passi)){await salvaP(id,'satellite',{...nodoP(sp),passi:[...sp.passi,pidPasso]});}};return;}
  const par=id==='@gal'?null:id;
  openNew(ft,par||undefined);
  S().edit.dopo=async nid=>{const L=(W.p[pid]?.nodi||[]).filter(n=>n.tipo===ft&&(n.genitore||null)===par&&!n.ospite_di).sort((a,b)=>(a.ordine??99)-(b.ordine??99));
   await rinumera(L,ft,{id:nid,at:L.length,node:nodoNuovo(ft,par,par?quizDi(par):false)});e.sel=nid;};
  return;}
 const {L,idx,tipo,par}=sib(id);
 if(m==='prima'||m==='dopo'){
  openNew(tipo,par||undefined);
  S().edit.dopo=async nid=>{await rinumera(L,tipo,{id:nid,at:idx+(m==='dopo'?1:0),node:nodoNuovo(tipo,par,par?quizDi(par):false)});e.sel=nid;};
  return;}
 if(m==='sopra'&&tipo==='satellite'){
  const pl=W.I.get(par),c=pl?.par?.id;if(!c)return;
  openNew('pianeta',c);
  S().edit.dopo=async nid=>{const P=sib(par);
   await rinumera(P.L,'pianeta',{id:nid,at:P.idx+1,node:nodoNuovo('pianeta',c,quizDi(c))});
   // il satellite passa nel pianeta nuovo: nella mappa (genitore) e nella galassia
   const r=rowOf('mappa',id);
   {const {error}=await rpcN('dextera_admin_nodo_salva',{p_ambito:'mappa',p_id:id,p_tipo:'satellite',p_dati:{...(r?.dati||{}),genitore:nid},p_nuovo:!!r?.nuovo,p_tolto:false});if(error)throw error;}
   const sp=D.pn(id);await salvaP(id,'satellite',{...nodoP(sp),genitore:nid,ordine:1});
   e.p=nid;e.sel=nid;};
 }
}
async function muovi(id,d){
 const {L,idx,tipo}=sib(id),j=idx+d;if(idx<0||j<0||j>=L.length)return;
 const M=L.slice();[M[idx],M[j]]=[M[j],M[idx]];
 H.say('Salvo…');
 try{await rinumera(M,tipo,null);}catch(err){H.status(errS(err),true);return;}
 await loadStruttura();H.say(`Spostato ${d<0?'prima':'dopo'}: ricordati di pubblicare.`);
 document.querySelector(`[data-a=gxmove][data-d="${d}"]:not([disabled])`)?.focus();
}
async function togli(id){
 const pid=E().gal,n=trovaNodo(id),t=tipoNodo(id),raw=rawNodi(pid).find(x=>x.id===id),r=rowOf(pid,id);
 if(!confirm(`Togliere «${n?.nome||id}» da questa galassia? Resta nella mappa (e nelle altre galassie che lo usano); qui spariscono anche i suoi ${t==='corso'?'pianeti e satelliti':t==='pianeta'?'satelliti':'passi'}.`))return;
 let error;
 if(raw)({error}=await rpcN('dextera_admin_nodo_salva',{p_ambito:pid,p_id:id,p_tipo:t,p_dati:{},p_nuovo:false,p_tolto:true}));
 else if(r)({error}=await rpcN('dextera_admin_nodo_togli',{p_ambito:pid,p_id:id}));
 if(error){H.status(errS(error),true);return;}
 const e=E();e.sel='';if(e.s===id)e.s='';if(e.p===id){e.p='';e.s='';}if(e.c===id){e.c='';e.lvl='galassia';}
 if(e.lvl==='satellite'&&!e.s)e.lvl='pianeta';if(e.lvl==='pianeta'&&!e.p)e.lvl='sistema';
 await loadStruttura();H.say('Tolto dalla galassia nella bozza: ricordati di pubblicare.');
}
/* ---------- elementi usati in più galassie (E2b, v0.244.0, decisione dell'autore del 18/12/2026) ----------
   Salvando un elemento della mappa usato anche in altre galassie si sceglie:
   - «Crea una copia per questa galassia»: la galassia aperta riceve una copia con la modifica; l'originale e le altre galassie restano;
   - «Modifica anche nelle altre galassie»: le galassie spuntate ricevono la modifica, le altre tengono la versione di prima (una copia in
     comune fra loro). Quale gruppo tiene l'id originale lo decide il numero di studenti (dextera_admin_galassie_studenti): per chi usa
     l'editor il risultato è lo stesso.
   Una copia = nodi nuovi della mappa (l'elemento e tutto ciò che contiene) con «origine» = id copiato, e nelle galassie del gruppo i nodi
   rifatti con gli id nuovi (i vecchi tolti). L'app conta anche i progressi dell'originale (node() in js/percorso.js, copiaOrigine in
   js/struttura.js per i passi dei corsi a quiz). */
const CAMPI={corso:['nome','modulo','quiz','in_arrivo','nota','fonte','ente','opzioni','livello','icona','ambiti','bozza'],pianeta:['nome','titolo','domande_test'],
 satellite:['nome','ordine','programma','leggi','strategia','lezione','ossa'],passo:['nome','n','tipo','aspetto','domande','giochi','strutture','salta','senza_figura','casi','non_3d','solo_2d','solo_3d']};
const KIDS={corso:'pianeti',pianeta:'satelliti',satellite:'passi'};
// finestra con le due domande; risolve {modo:'copia'} | {modo:'tutte', sel:[galassie]} | null
function chiedi(id){
 const esc=H.esc,n=trovaNodo(id),t=tipoNodo(id),G=galCon(id),cur=W.cat.find(c=>c.id===E().gal);
 return new Promise(res=>{
  const d=document.createElement('dialog');d.className='edlg';d.setAttribute('aria-labelledby','gxd-t');
  const passo1=()=>`<h3 id="gxd-t" tabindex="-1">«${esc(n?.nome||id)}» è anche in altre galassie</h3>
   <p>Questo ${esc(NOMI_T[t].toLowerCase())} si trova anche in:</p><ul>${G.map(g=>`<li>${esc(g.nome)}</li>`).join('')}</ul>
   <div class="edlgb"><button type="button" class="btn acc" data-d="copia">Crea una copia per questa galassia</button>
    <button type="button" class="btn" data-d="tutte">Modifica anche nelle altre galassie…</button>
    <button type="button" class="btn" data-d="no">Annulla</button></div>
   <p class="small mut">Con la copia, «${esc(cur?.nome||'')}» riceve la sua versione e le altre galassie restano come sono. I progressi già fatti dagli studenti restano validi.</p>`;
  const passo2=()=>`<h3 id="gxd-t" tabindex="-1">In quali galassie cambiarlo?</h3>
   <p>Le galassie spuntate ricevono la modifica, insieme a «${esc(cur?.nome||'')}». Quelle non spuntate tengono la versione di prima (se sono più di una, una copia in comune fra loro).</p>
   <fieldset class="edlgf"><legend class="sr">Galassie</legend>${G.map(g=>`<label><input type="checkbox" value="${esc(g.id)}" checked> ${esc(g.nome)}</label>`).join('')}</fieldset>
   <div class="edlgb"><button type="button" class="btn acc" data-d="salva">Salva</button><button type="button" class="btn" data-d="indietro">‹ Indietro</button></div>`;
  const show=h=>{d.innerHTML=h;d.querySelector('#gxd-t').focus();};
  let fatto=false;const fine=v=>{if(fatto)return;fatto=true;d.close();d.remove();res(v);};
  d.addEventListener('click',e=>{const b=e.target.closest('[data-d]');if(!b)return;const k=b.dataset.d;
   if(k==='copia')fine({modo:'copia'});else if(k==='no')fine(null);else if(k==='tutte')show(passo2());else if(k==='indietro')show(passo1());
   else if(k==='salva')fine({modo:'tutte',sel:[...d.querySelectorAll('input:checked')].map(i=>i.value)});});
  d.addEventListener('cancel',e=>{e.preventDefault();fine(null);});
  document.body.appendChild(d);d.showModal();show(passo1());
 });
}
async function condivisi(id,row){
 const ch=await chiedi(id);
 const ritorna=()=>setTimeout(()=>(document.querySelector('#sxform button[type=submit]')||document.querySelector('[data-a=sxlgsave]'))?.focus(),0);
 if(!ch){ritorna();return null;}
 const cur=E().gal,altri=galCon(id).map(g=>g.id);
 if(ch.modo==='copia'){H.say('Creo la copia…');await copia(id,row.p_dati,[cur]);return false;}
 const Sg=[cur,...ch.sel],U=altri.filter(g=>!ch.sel.includes(g));
 if(!U.length)return true;
 let n={};{const {data,error}=await rpcN('dextera_admin_galassie_studenti',{p_galassie:[...Sg,...U]});if(!error&&data)n=data;}
 const somma=L=>L.reduce((a,g)=>a+(+n[g]||0),0);
 H.say('Creo la copia…');
 if(somma(U)>somma(Sg)){await copia(id,row.p_dati,Sg);return false;} // l'originale resta a chi ha più studenti, con la versione di prima
 await copia(id,null,U);return true; // le galassie non spuntate ricevono la versione di prima, l'originale cambia
}
// id nuovo libero (lettere, numeri e trattini, al massimo 40)
function idLibero(base,suf,usati){
 const taglia=(b,x)=>b.slice(0,40-x.length-1).replace(/-+$/,'')+'-'+x;
 let id=taglia(base,suf),k=2;while(usati.has(id))id=taglia(base,suf+'-'+(k++));usati.add(id);return id;
}
// copia l'elemento (con tutto ciò che contiene) per le galassie «gals»; dati: le modifiche della riga (o null = versione di oggi)
export async function copia(id,dati,gals){
 const B=vistaSx(),X=B.I.get(id);if(!X)throw new Error('Elemento non trovato nella mappa');
 const usati=new Set([...B.I.keys(),...rawI().keys(),...W.I.keys(),...rowsOf().filter(r=>r.ambito==='mappa').map(r=>r.id)]);
 const suf=(gals.length===1?gals[0]:'gruppo').slice(0,24),map=new Map(),out=[];
 const giro=(n,tipo,par,radice)=>{
  const nid=tipo==='passo'?map.get(par)+'.'+n.n:idLibero(n.id,suf,usati);map.set(n.id,nid);
  const d={};for(const k of CAMPI[tipo])if(n[k]!==undefined&&n[k]!==null)d[k]=clone(n[k]);
  if(radice&&dati)for(const [k,v] of Object.entries(dati)){if(k==='genitore')continue;if(v===null)delete d[k];else d[k]=clone(v);}
  if(tipo!=='corso')d.genitore=radice?(dati?.genitore||X.par.id):map.get(par);
  d.origine=n.origine||n.id;
  out.push({id:nid,tipo,d});
  for(const k of KIDS[tipo]?(n[KIDS[tipo]]||[]):[])giro(k,tipo==='corso'?'pianeta':tipo==='pianeta'?'satellite':'passo',n.id,false);
 };
 giro(X.n,X.tipo,X.par?.id,true);
 for(const r of out){const {error}=await rpcN('dextera_admin_nodo_salva',{p_ambito:'mappa',p_id:r.id,p_tipo:r.tipo,p_dati:r.d,p_nuovo:true,p_tolto:false});
  if(error)throw /origine|campo non ammesso|dextera_nodo_campo/.test(error.message+' '+(error.hint||''))?new Error('Manca il file SQL dell\'editor delle galassie (supabase/migrations/20270221090000_dextera_editor_copie.sql): chiedi di applicarlo.'):error;}
 // nelle galassie del gruppo: nodi rifatti con gli id nuovi, i vecchi tolti
 for(const g of gals){
  const nodi=W.p[g]?.nodi||[],raw=rawNodi(g);
  for(const n of nodi){
   const tocca=map.has(n.id),osp=n.ospite_di&&map.has(n.ospite_di);if(!tocca&&!osp)continue;
   const o=nodoP(n);
   if(o.genitore&&map.has(o.genitore))o.genitore=map.get(o.genitore);
   if(osp)o.ospite_di=map.get(n.ospite_di);
   if(Array.isArray(o.passi))o.passi=o.passi.map(p=>map.get(p)||(map.has(n.id)?map.get(n.id)+'.'+p.split('.').pop():p));
   const nid=map.get(n.id)||n.id;
   {const {error}=await rpcN('dextera_admin_nodo_salva',{p_ambito:g,p_id:nid,p_tipo:n.tipo,p_dati:o,p_nuovo:false,p_tolto:false});if(error)throw error;}
   if(tocca){let error;
    if(raw.some(x=>x.id===n.id))({error}=await rpcN('dextera_admin_nodo_salva',{p_ambito:g,p_id:n.id,p_tipo:n.tipo,p_dati:{},p_nuovo:false,p_tolto:true}));
    else if(rowOf(g,n.id))({error}=await rpcN('dextera_admin_nodo_togli',{p_ambito:g,p_id:n.id}));
    if(error)throw error;}
  }
 }
 // se la galassia aperta ha la copia, il pannello segue la copia
 const e=E();if(gals.includes(e.gal)){for(const k of ['sel','c','p','s'])if(map.has(e[k]))e[k]=map.get(e[k]);}
 return map;
}
export function editorChange(t){
 if(t.id!=='gxgal')return false;
 if(S()?.edit)S().edit=null;if(S()?.lg)S().lg=null;const e=E();e.gal=t.value;e.lvl='galassia';e.c='';e.p='';e.s='';e.sel='';
 if(corsoModo()){loadEditor().then(()=>document.getElementById('gxgal')?.focus());return true;}
 H.render();document.getElementById('gxgal')?.focus();return true;
}
