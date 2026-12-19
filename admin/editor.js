/* 🪄 Editor delle galassie (v0.242.0, fase E1 del piano approvato dall'autore il 18/12/2026; piano nelle note della sessione).
   La galassia come la vede lo studente, con la bozza della Struttura già applicata e tutto aperto: galassia → sistema → pianeta →
   satellite, con lo stesso disegno dell'app (js/mappa-disegno.js) e la stessa navigazione (js/mapnav.js), più la vista «Elenco»
   ad albero (alternativa accessibile alla mappa). Toccando un elemento si apre il pannello a destra con i suoi dati (E1: sola lettura;
   la modifica arriva con E2).
   Dati: quelli della Struttura (V.sx, loadStruttura in admin/struttura.js: file del repository + righe della bozza) e vistaSx().
   Stato: V.ed {gal, lvl: 'galassia'|'sistema'|'pianeta'|'satellite', c, p, s, mode: 'mappa'|'elenco', sel: id dell'elemento scelto}. */
import {F,S,loadStruttura,rowsOf,rowOf,isQuiz,quizOpt,clone,canon,rawNodi,rawI,vistaSx,rpcN,errS,formHtml,openEdit,openNew,tutteNomi,DOM_N,GIO_N} from './struttura.js';
import {quizFiles,casiFiles,vistaDQ,CMODS,setPrimaDQ,dqClick} from './domande.js';
import {apriSchede,schedeHtml,schedeClick} from './schede.js';
import {applica,indice,copiaOrigine} from '../js/struttura.js';
import {usaFonte,universeSvg,systemSvg,planetSvg,setUbox,mapFocus} from '../js/mappa-disegno.js';
import {wireMap,zoomBar,forgetMap} from '../js/mapnav.js';
import {startTour,tourOpen} from '../js/guida.js';
import {loadStudia,studiaForm,studiaNuovo,studiaDi} from './studia.js';
import {reelPer,reelDi,reelStato,reelForm,reelClick} from './reel.js';
import {GRUPPI,TIPI,TIPI_K,tipo} from './tipi.js';
import {puo} from './enti-ruoli.js';
import {loadPacchetti,edApri as pkEdApri,pkEditorHtml,pkEditorAperto,editabile as pkEditabile,MOT_ED} from './pacchetti.js';
let H=null; // {V, esc, render, status, say}
export const initEditor=h=>{H=h;setPrimaDQ(row=>primaQC(row));};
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
 const Q=clone({...(F.Q||{}),...(F.QD||{})}); // v0.249.0: anche le domande della bozza nei passi (pannello del passo, copie)
 const err=applica(m,p,rowsOf().map(r=>({ambito:r.ambito,id:r.id,tipo:r.tipo,dati:r.dati,nuovo:r.nuovo,tolto:r.tolto})),{cat,Q});
 copiaOrigine(m); // copie fatte dall'editor (E2b): passi, schede e strategia dell'originale
 return {m,p,cat,err,Q,I:indice(m)};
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
const galassie=()=>{const w=W||vistaEd(),L=corsoModo()?galCorso():null;return w.cat.filter(c=>w.p[c.id]&&(!L||L.includes(c.id))&&(!enteModo()||c.ente===E().ente)).map(c=>[c.id,c.nome+(c.ente?' · di '+c.ente:'')]);};
/* E4 (v0.246.0): due modi. «dx» = amministratori di Dextera e super: tutto l'editor sulla bozza di Dextera (funzioni degli amministratori).
   «corso» = chi ha il permesso «editor» senza essere amministratore (staff dell'ente, segreteria, docente): solo i contenuti (blocchi) dei
   satelliti delle galassie del permesso, con la Struttura in modalità corso (V.sxCorso, funzioni dextera_corso_* che accettano «editor»),
   e «Pubblica i contenuti di questa galassia». */
const dxModo=()=>{const V=H.V;return V.super||(V.segrOrAdmin&&!V.segr);};
const corsoModo=()=>E().modo==='corso';
/* v0.251.0 (T3): modo «ente» per lo staff di un ente con il permesso dei contenuti (referente, LDM, ruoli nuovi con «contenuti»):
   le galassie del suo ente, con la Struttura dell'ente (funzioni dextera_ente_*: il server controlla che galassia e materia siano sue).
   Cambia la struttura delle sue galassie e le sue materie; i contenuti di Dextera si copiano nella sua materia («Copia nella mia materia»). */
const enteModo=()=>E().modo==='ente';
const entiCont=()=>(H.V.enteStaff||[]).filter(x=>puo({mio_ruolo:x.ruolo},'contenuti'));
const radice=id=>{let I=W?.I?.get(id);while(I&&I.par)I=W.I.get(I.par.id);return I?.n||null;};
// l'elemento della mappa si può cambiare? (in modo ente solo nelle materie dell'ente)
const mio=id=>!enteModo()||id==='@gal'||radice(id)?.ente===E().ente;
const galCorso=()=>{const p=H.V.cp?.editor;return p?.tutte?null:(p?.galassie||[]);};
export async function loadEditor(){
 const V=H.V,e=E();
 e.modo=dxModo()?'dx':entiCont().length?'ente':'corso';
 if(e.modo==='ente'){const L=entiCont();if(!L.some(x=>x.id===e.ente))e.ente=L[0].id;V.sxCorso=null;if(V.sxEnte!==e.ente||!V.sx?.ente){V.sxEnte=e.ente;V.sx=null;}H.render();await loadStruttura();}
 else if(e.modo==='dx'){if(!V.sx||V.sx.corso||V.sx.ente)V.sx=null;V.sxEnte=null;V.sxCorso=null;H.render();await loadStruttura();}
 else{const L=galCorso();if(L&&!L.length){V.sx={err:'Non hai galassie in cui usare l\'editor: il permesso «Editor delle galassie» vale solo nelle galassie del tuo ente o delle tue classi.'};H.render();return;}
  if(!e.gal||(L&&!L.includes(e.gal)))e.gal=L?L[0]:'base';
  V.sxEnte=null;if(V.sxCorso!==e.gal||!V.sx?.corso){V.sxCorso=e.gal;V.sx=null;}H.render();await loadStruttura();}
 {const {data,error}=await V.sb.rpc('dextera_editor_conf');CF.ok=!error;CF.c=!error&&data?.conf?data.conf:null;CF.d=null;}
 if(S()&&!S().err){await quizFiles().catch(()=>{});if(e.modo!=='corso')await casiFiles().catch(()=>{});W=null;
  const g=galassie();if(e.modo!=='corso'&&(!e.gal||!g.some(x=>x[0]===e.gal)))e.gal=g.find(x=>x[0]==='base')?.[0]||g[0]?.[0]||'';}
 H.render();
 extra();
}
// v0.250.0: reel della galassia e contenuti di Studia per il pannello del satellite (si caricano dopo, senza fermare l'editor)
async function extra(){
 const V=H.V,e=E();
 if(e.modo==='dx'&&!V.st)await loadStudia().catch(()=>{});
 if(e.modo==='dx'&&!V.pk?.list)await loadPacchetti().catch(()=>{}); // v0.254.0: attività dei pacchetti nei satelliti
 if(e.gal&&(e.modo==='dx'||V.cp?.reel?.ha))await reelPer(e.gal).catch(()=>{});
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
 const uni=E().modo==='dx'?`<li><button type="button" class="lnk" data-a="ugmapda" data-id="${esc(e.gal)}">🌌 Universo</button></li>`:'';
 return `<nav class="edcr" aria-label="Dove sei nella galassia"><ol>${uni}${it.map(([l,id,n],i)=>`<li>${i===it.length-1?`<span aria-current="page">${esc(n)}</span>`:`<button type="button" class="lnk" data-a="gxlvl" data-v="${l}" data-id="${esc(id)}">${esc(n)}</button>`}</li>`).join('')}</ol></nav>`;
}
function mappa(){
 const e=E(),C=D.corso();
 if(!C)return '<p class="mut">Questa galassia non ha ancora sistemi.</p>';
 const pl=D.pianeti(C).find(p=>p.id===e.p),sat=pl&&D.satelliti(pl).find(s=>s.id===e.s);
 const svg=e.lvl==='galassia'?universeSvg():e.lvl==='sistema'?systemSvg({}):planetSvg(pl,{},e.lvl==='satellite'?sat:null);
 const hint=e.lvl==='galassia'?'Tocca un sistema per aprirlo; il pannello mostra i suoi dati.':e.lvl==='sistema'?'Tocca un pianeta per aprirlo, una luna per un satellite.':e.lvl==='satellite'?'Tocca un altro satellite, o un passo qui sotto.':'Tocca un satellite per vedere i suoi passi.';
 return `<div class="mapw edmap">${svg}<div class="mapbar"><p class="maph" aria-hidden="true">${hint}</p>${zoomBar()}</div></div>${passiStrip()}`;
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
function azioni(t,id,parte='su'){
 const esc=H.esc,q=t==='galassia'?false:quizDi(id),b=(a,txt,extra='',cl='btn')=>`<button type="button" class="${cl}" data-a="${a}" data-id="${esc(id)}"${extra}>${txt}</button>`;
 if(t==='galassia')return `<div class="edplus" role="group" aria-label="Aggiungi">${b('gxadd',enteModo()?'＋ Materia nuova dell\'ente':'＋ Sistema nuovo',' data-m="dentro"')}</div>`;
 const pos=sib(id),i=pos.idx,n=pos.L.length,nt=NUOVO_T[t],ft=FIGLIO[t],par=W.I.get(id)?.par?.id,mioP=t==='corso'||mio(par),mioN=mio(id);
 const plus=[];
 if(t!=='passo'&&mioP){plus.push(b('gxadd',`＋ ${cap(nt)} prima`,' data-m="prima"'),b('gxadd',`＋ ${cap(nt)} dopo`,' data-m="dopo"'));}
 if(ft&&!(ft==='passo'&&q)&&mioN)plus.push(b('gxadd',`＋ ${cap(NUOVO_T[ft])} dentro`,' data-m="dentro"'));
 if(t==='satellite'&&mioN)plus.push(b('gxadd','＋ Pianeta sopra (lo contiene)',' data-m="sopra"'));
 if(t==='satellite'&&!mioN)plus.push(b('gxcopen','📄 Copia nella mia materia…'));
 // U2 (v0.259.0): azioni in gruppi con il titolo; «su» = modifica e ordine sotto i dati, «giu» = aggiungi e togli in fondo
 const grp=(k,tit,body)=>body?`<div class="edgrp" role="group" aria-labelledby="edg-${k}"><p class="edgl" id="edg-${k}">${tit}</p>${body}</div>`:'';
 if(parte==='giu')return grp('add','Aggiungi',plus.length?`<div class="edplus edgb">${plus.join('')}</div>`:'')
  +(t==='passo'?'':grp('del','Togli',`<div class="row">${b('gxtogli','Togli dalla galassia…','','btn bad')}</div><p class="small mut">Resta nella mappa e nelle altre galassie.</p>`));
 const mod=[mioN?b('gxedit',t==='passo'&&!q?'✏️ Cambia strutture, domande e giochi':'✏️ Modifica'):'',t==='passo'?'':b('gxperc','🌀 Nella galassia')].join('');
 const mosse=t==='passo'?'':`${b('gxmove','↑ Prima',` data-d="-1"${i<=0?' disabled':''}`)}${b('gxmove','↓ Dopo',` data-d="1"${i<0||i>=n-1?' disabled':''}`)}`;
 return `${mioN||!enteModo()?'':'<p class="small mut">Questo elemento è di Dextera: qui cambi solo il suo posto nella tua galassia. Per cambiarne il contenuto copialo nella tua materia.</p>'}
  ${grp('mod','Modifica',mod?`<div class="edgb">${mod}</div>`:'')}${grp('ord','Ordine nella galassia',mosse?`<div class="edgb">${mosse}</div>`:'')}
  ${t==='passo'&&q?'<p class="small mut">I passi dei corsi a quiz vengono dai file dei quesiti: le domande si cambiano in «❓ Domande e casi».</p>':''}`;
}
const cap=t=>t.charAt(0).toUpperCase()+t.slice(1);
/* ---------- U1 (v0.258.0): arrivare a ogni contenuto ----------
   Nel pannello i figli (sistemi, pianeti, satelliti, passi) sono righe da toccare con un riassunto; il tocco apre il loro pannello
   (gxgoto: anche la mappa va al livello giusto). Sotto la mappa, a livello satellite, la fila dei passi. Il pannello del passo mostra
   tutto quello che contiene (strutture con i nomi, tipi di domanda, giochi, casi, quesiti scritti) e «✏️ Modifica» apre il modulo. */
const TIT_F={galassia:'Sistemi',corso:'Pianeti',pianeta:'Satelliti',satellite:'Passi'};
const ICO_T={corso:'☀️',pianeta:'🪐',satellite:'🌙',passo:'👣'};
function riassunto(x,ft){
 if(ft==='passo'){const st=Array.isArray(x.strutture)?x.strutture:[],q=st.filter(k=>/^q\./.test(k)).length,a=st.length-q;
  return [x.tipo&&x.tipo!==x.nome?x.tipo:'',x.strutture==='tutte'?'tutte le strutture':a?a+(a===1?' struttura':' strutture'):'',q?q+(q===1?' quesito':' quesiti'):'',(x.giochi||[]).length?x.giochi.length+((x.giochi.length===1)?' gioco':' giochi'):'',(x.casi||[]).length?(x.casi.length===1?'1 caso':x.casi.length+' casi'):'',x.salta?'saltato':''].filter(Boolean).join(' · ');}
 if(ft==='satellite'){const P=passiDi(x),L=x.leggi?.sezioni||[];return [P.length+(P.length===1?' passo':' passi'),L.length?L.length+' schede':'',(x.attivita||[]).length?x.attivita.length+' attività':'',x.lezione?'lezione '+Number(x.lezione):''].filter(Boolean).join(' · ');}
 if(ft==='pianeta'){const k=D.satelliti(x).length;return k+(k===1?' satellite':' satelliti');}
 if(ft==='corso'){const k=D.pianeti(x).length;return k+(k===1?' pianeta':' pianeti')+(isQuiz(x)?' · a quiz':'');}
 return '';
}
function figliHtml(t,L){
 const ft=FIGLIO[t];if(!ft||!L.length)return '';const esc=H.esc;
 return `<section class="edbl" aria-labelledby="edf-t"><h4 id="edf-t">${TIT_F[t]} (${L.length})</h4><ul class="edfigli">${L.map(x=>{const st=statoBozza(x.id);
  return `<li><button type="button" class="edfig" data-a="gxgoto" data-id="${esc(x.id)}"><span class="edbi" aria-hidden="true">${ICO_T[ft]}</span><span class="edbt"><b>${ft==='passo'?esc(x.n+'. '):''}${esc(x.nome||x.id)}</b><span class="small mut">${esc(riassunto(x,ft))}</span></span>${st?`<span class="tag ${st==='nuovo'?'risolta':'aperta'}">${st==='nuovo'?'Nuovo':'Cambiato'}</span>`:''}<span class="edgo" aria-hidden="true">›</span></button></li>`;}).join('')}</ul></section>`;
}
function modDi(id){const c=radice(id);return c?(isQuiz(c)?'quiz':c.modulo):null;}
function contenutoPasso(n){
 const esc=H.esc,mod=modDi(n.id),N=mod&&mod!=='quiz'?tutteNomi(mod):{},st=Array.isArray(n.strutture)?n.strutture.filter(k=>!/^q\./.test(k)):[];
 const chips=(L,f)=>L.length?`<ul class="edchips">${L.map(x=>`<li>${esc(f(x))}</li>`).join('')}</ul>`:'<p class="small mut">Nessuno.</p>';
 const parti=[];
 if(n.strutture==='tutte')parti.push(`<p class="small">Usa tutte le strutture del satellite.</p>`);
 else if(st.length)parti.push(`<h5>Strutture (${st.length})</h5>${chips(st.slice(0,60),k=>N[k]||k)}${st.length>60?`<p class="small mut">E altre ${st.length-60}.</p>`:''}`);
 if((n.domande||[]).length)parti.push(`<h5>Tipi di domanda</h5>${chips(n.domande,d=>DOM_N[d]||d)}`);
 if((n.giochi||[]).length)parti.push(`<h5>Giochi della Palestra</h5>${chips(n.giochi,g=>GIO_N[g]||g)}`);
 if((n.casi||[]).length)parti.push(`<h5>Casi clinici</h5>${chips(n.casi,c=>c)}`);
 if(!parti.length&&mod==='quiz')parti.push('<p class="small mut">Le domande di questo passo sono i quesiti qui sotto.</p>');
 const pu=mio(n.id)&&!corsoModo()&&!quizDi(n.id)&&n.strutture!=='tutte';
 return `<section class="edbl" aria-labelledby="edc-t"><h4 id="edc-t">Contenuto del passo</h4>${parti.join('')}
  ${pu?'<p class="small mut">Si cambiano con «✏️ Cambia strutture, domande e giochi» qui sotto.</p>':''}</section>`;
}
function vaiA(id){
 const e=E(),t=tipoNodo(id),n=trovaNodo(id);if(!n)return;
 if(t==='corso'){e.c=id;e.lvl='sistema';e.p='';e.s='';}
 else if(t==='pianeta'){e.c=D.corsoOf(n).id;e.p=id;e.lvl='pianeta';e.s='';}
 else if(t==='satellite'){const pl=D.planetOf(n);e.c=D.corsoOf(n).id;e.p=pl?.id||'';e.s=id;e.lvl='satellite';}
 else if(t==='passo'){const sid=W.I.get(id)?.par?.id,sn=sid&&trovaNodo(sid);if(sn){const pl=D.planetOf(sn);e.c=D.corsoOf(sn).id;e.p=pl?.id||'';e.s=sid;e.lvl='satellite';}}
 e.sel=id;H.render();focusPan();
}
function passiStrip(){
 const e=E();if(e.lvl!=='satellite'||!e.s)return '';const s=trovaNodo(e.s);if(!s)return '';const P=passiDi(s),esc=H.esc;if(!P.length)return '';
 return `<div class="edpassi" role="group" aria-label="Passi di ${esc(s.nome)}"><span class="small mut">Passi:</span>${P.map(ps=>`<button type="button" class="btn${e.sel===ps.id?' on':''}" data-a="gxgoto" data-id="${esc(ps.id)}"${e.sel===ps.id?' aria-current="true"':''}>${esc(ps.n+'. '+ps.nome)}</button>`).join('')}</div>`;
}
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
 const figli=t==='galassia'?D.corsi():t==='corso'?D.pianeti(n):t==='pianeta'?D.satelliti(n):t==='satellite'?passiDi(n):[];
 return `<div class="box edpan" aria-labelledby="edp-t"><p class="edk">${NOMI_T[t]} <span class="small mut">(${SEMPLICE[t]})</span></p><h3 id="edp-t" tabindex="-1">${esc(n.nome||e.sel)}</h3>
  ${st?`<p><span class="tag ${st==='nuovo'?'risolta':'aperta'}">${st==='nuovo'?'Nuovo nella bozza':'Cambiato nella bozza'}</span></p>`:''}
  <dl class="eddl">${riga('Id',`<code>${esc(e.sel==='@gal'?e.gal:e.sel)}</code>`)}${riga('Descrizione',n.descrizione?esc(n.descrizione):'')}${riga('Programma',n.programma?esc(n.programma):'')}
   ${riga('Modulo',n.modulo?esc(n.modulo):'')}${riga('A quiz',t==='corso'&&isQuiz(n)?'sì':'')}${riga('Lezione dal vivo',n.lezione?String(Number(n.lezione)):'')}
   ${riga('Ordine nella galassia',pn.ordine!=null?String(pn.ordine):'')}${riga('Titolo dell\'esame',n.titolo?esc(n.titolo):'')}
   ${riga('Leggi e guarda',leggi?`${leggi.length} schede`:'')}${riga('Strategia',n.strategia?'sì':'')}
   ${fig.map(([k,v])=>riga(k,v)).join('')}
   ${riga('Usato anche in',usi.length?`<ul>${usi.map(g=>`<li>${esc(g)}</li>`).join('')}</ul>`:'')}</dl>
  ${corsoModo()||t==='galassia'?'':azioni(t,e.sel)}
  ${figliHtml(t,figli)}${t==='passo'?contenutoPasso(n):''}
  ${t==='satellite'?(puoSat(n.id)&&mio(n.id)?blocchiSat(n):`<p class="small mut">${enteModo()?'I contenuti di questo satellite sono di Dextera: per cambiarli usa «📄 Copia nella mia materia…» qui sotto.':'Questo satellite non è fra quelli che puoi cambiare.'}</p>`):t==='passo'&&!corsoModo()?blocchiPasso(n):''}
  ${corsoModo()?'':t==='galassia'?azioni(t,e.sel):azioni(t,e.sel,'giu')}
  ${t!=='passo'&&t!=='galassia'?`<button type="button" class="lnk" data-a="gxopen" data-id="${esc(e.sel)}">Apri sulla mappa</button>`:''}</div>`;
}
// galassie (oltre a quella aperta) che includono lo stesso elemento della mappa: serve per la regola delle copie (E2b)
export function usatoIn(id){return galCon(id).map(c=>c.nome);}
const galCon=id=>{const pid=E().gal;return W.cat.filter(c=>c.id!==pid&&(W.p[c.id]?.nodi||[]).some(n=>n.id===id));};

export function editorHtml(){
 const V=H.V,esc=H.esc,e=E();
 const head=`<div class="box" aria-labelledby="ed-t"><h2 id="ed-t">🪄 Editor delle galassie</h2>
  <p class="small mut">La galassia come la vede lo studente, con le modifiche della bozza e tutto aperto. Sotto ogni livello c'è il successivo: galassia → sistema → pianeta → satellite → passi. Le modifiche vanno nella stessa bozza della Struttura e si pubblicano con «Pubblica».</p>
  <div class="row"><button type="button" class="btn" data-a="gxguida">❓ Come funziona</button><button type="button" class="btn" data-a="gxtipi" aria-pressed="${e.vista==='tipi'}">🧩 Tipi di contenuto</button></div>
  ${enteModo()?`<p class="small">Qui cambi le galassie di ${H.esc(S()?.en?.nome||E().ente)}: struttura e contenuti delle materie dell'ente. Gli elementi di Dextera si spostano o si tolgono dalla galassia; per cambiarne il contenuto si copiano nella tua materia.</p>${entiCont().length>1?`<label class="f">Ente<select id="gxente">${entiCont().map(x=>`<option value="${H.esc(x.id)}"${x.id===E().ente?' selected':''}>${H.esc(x.nome)}</option>`).join('')}</select></label>`:''}`:''}
  ${corsoModo()?'<p class="small">Con il tuo permesso cambi i contenuti dei satelliti (schede di «Leggi e guarda», strategia, video delle schede) delle galassie del tuo ente o delle tue classi; la struttura la cambia l\'amministratore.</p>':''}
  ${pronta()&&corsoModo()?`<div class="row"><button type="button" class="btn acc" data-a="gxpubc">Pubblica i contenuti di questa galassia…</button></div>`:''}
  ${pronta()&&!corsoModo()?`<div class="row"><span class="small mut" id="gxbz">${rowsOf().length?`Nella bozza: ${rowsOf().length} ${rowsOf().length===1?'modifica':'modifiche'} da pubblicare.`:'La bozza è uguale alla versione in uso.'}</span><button type="button" class="btn acc" data-a="sxpub"${rowsOf().length?'':' disabled'}>Pubblica…</button></div>`:''}`;
 if(!pronta())return head+(S()?.err?`<p class="msg err" role="alert">${esc(S().err)}</p>`:'<p class="mut">Carico…</p>')+'</div>';
 prepara();
 const g=galassie();
 return head+`<div class="row"><label class="f">Galassia<select id="gxgal">${g.map(([id,n])=>`<option value="${esc(id)}"${id===e.gal?' selected':''}>${esc(n)}</option>`).join('')}</select></label>
   <div class="seg" role="group" aria-label="Come vedere la galassia"><button type="button" data-a="gxmode" data-v="mappa" aria-pressed="${e.mode==='mappa'}">🗺 Mappa</button><button type="button" data-a="gxmode" data-v="elenco" aria-pressed="${e.mode==='elenco'}">☰ Elenco</button></div></div></div>
  ${confHtml()}
  ${pkEditorAperto()?`<div class="row"><button type="button" class="btn" data-a="pkedchiudi">‹ Torna all'editor</button></div>`+pkEditorHtml():H.V.st?.edit?`<div class="row"><button type="button" class="btn" data-a="stcancel">‹ Torna all'editor</button></div>`+studiaForm():S().lg?schedeHtml():e.vista==='tipi'?catalogoHtml():`<div class="edcols"><section class="box edmain" aria-label="Galassia">${e.mode==='mappa'?briciole()+mappa():elenco()}</section>${pannello()}</div>`}`;
}
// dopo il disegno: navigazione della mappa (pizzico, rotella, pulsanti dello zoom)
/* ---------- guida a fumetti dell'editor (E6, v0.248.0, motore in ../js/guida.js) ----------
   Parte da sola la prima volta che si apre l'editor (dextera-guida-editor {v, t, come}); «❓ Come funziona» la rifà. Passi diversi per il
   modo «solo contenuti» e per il super (impostazioni). Un elemento che non si vede diventa una scheda al centro. */
const GUIDA_ED_V=2,GKEY='dextera-guida-editor'; // v0.257.0: 2 = catalogo completo e blocco «🎮 Attività» (chi ha visto la 1 vede solo le novità)
function guidaEd(come){
 if(tourOpen())return;const c=corsoModo(),sup=H.V.super&&!c;
 const steps=[
  {ic:'🪄',t:'L\'editor delle galassie',el:'#ed-t',x:c?'Qui cambi i contenuti dei satelliti delle galassie del tuo ente o delle tue classi: schede di «Leggi e guarda», video, domande e strategia.':'Qui vedi e cambi una galassia come la vede lo studente: sistemi, pianeti, satelliti, passi e i loro contenuti. Tutto va nella stessa bozza della Struttura.'},
  {ic:'🌌',t:'La galassia',el:'#gxgal',x:'Scegli la galassia da cambiare.'},
  {ic:'🗺',t:'Mappa o elenco',el:'[data-a=gxmode][data-v=mappa]',x:'Sulla <b>mappa</b> tocchi i corpi celesti come nell\'app (pizzico e rotella per lo zoom); l\'<b>elenco</b> mostra tutto ad albero ed è comodo con la tastiera.'},
  {ic:'🧩',t:'Tipi di contenuto',el:'[data-a=gxtipi]',n2:1,x:'Il catalogo di tutto quello che puoi creare: quesiti (anche con tabella e trappola, vero o falso), casi clinici, schede, video, reel, Studia, giochi sulla figura e sul modello 3D, grafici. Scegli il tipo, dimmi dove va e si apre il suo editor con l\'anteprima.'},
  {ic:'📋',t:'Il pannello',el:'.edpan',x:c?'Toccando un satellite qui compaiono i suoi blocchi: <b>＋</b> fra un blocco e l\'altro aggiunge testo, video o domande, ✏️ modifica, trascinando cambi l\'ordine.':'Toccando un elemento qui compaiono i suoi dati: <b>✏️ Modifica</b>, <b>🌀 Nella galassia</b>, <b>＋</b> per aggiungere prima, dopo, dentro o sopra, ↑ ↓ per l\'ordine. Nel satellite i blocchi di contenuto; se l\'elemento è anche in altre galassie, salvando ti chiedo se fare una copia.'},
  {ic:'🚀',t:'Pubblica',el:c?'[data-a=gxpubc]':'[data-a=sxpub]',x:c?'Le modifiche restano in bozza finché non pubblichi i contenuti della galassia: poi gli studenti le vedono alla prossima apertura dell\'app.':'Le modifiche restano in bozza finché non premi «Pubblica…»: poi gli studenti le vedono alla prossima apertura dell\'app.'},
  ...(!c?[{ic:'🎮',t:'Attività del satellite',el:'#eda-t',n2:1,x:'Nel pannello di un satellite, il blocco <b>🎮 Attività</b>: giochi facoltativi (quiz, trova sulla figura, caso clinico, giochi 3D, grafici) che lo studente gioca dal satellite e dalla Palestra, con XP e maestria. Si scrivono qui e si pubblicano in un colpo.'}]:[]),
  ...(sup?[{ic:'⚙️',t:'Impostazioni dell\'editor',el:'details.edconf summary',x:'Solo tu: quali blocchi compaiono e per chi, i testi d\'aiuto e i modelli pronti.'}]:[]),
  {ic:'✅',t:'Fatto!',el:'[data-a=gxguida]',n2:1,x:'Per rivedere questa guida tocca <b>❓ Come funziona</b>.'}];
 // chi aveva visto la guida 1 vede solo le novità della 2 (partenza da sola)
 const vista=(()=>{try{return JSON.parse(localStorage.getItem(GKEY)||'null')?.v||0;}catch(e){return 0;}})();
 if(come==='prima'&&vista===1)steps.splice(0,steps.length,...steps.filter(s=>s.n2).map((s,i,a)=>i===0?{...s,t:'Novità · '+s.t}:s));
 startTour({steps,label:'Guida dell\'editor delle galassie',fallback:()=>document.querySelector('[data-a=gxguida]'),onEnd:why=>{
  try{localStorage.setItem(GKEY,JSON.stringify({v:GUIDA_ED_V,t:new Date().toISOString(),come:come==='prima'?why:come}));}catch(e){}}});
}
const guidaEdVista=()=>{try{return (JSON.parse(localStorage.getItem(GKEY)||'null')?.v||0)>=GUIDA_ED_V;}catch(e){return true;}};
let guidaAtt=false;
export function editorDopo(){
 const e=E();
 if(pronta()&&!guidaAtt&&!guidaEdVista()){guidaAtt=true;setTimeout(()=>{if(H.V.tab==='ed'&&!guidaEdVista()&&!document.querySelector('dialog[open]')&&!S()?.edit&&!S()?.lg)guidaEd('prima');},800);}document.querySelector('[data-gxconf]')?.addEventListener('toggle',ev=>{e.confAperto=ev.target.open;});if(H.V.tab!=='ed'||e.mode!=='mappa'||!pronta())return;
 const m=document.querySelector('.edmap .map');if(!m)return;
 if(e.lvl==='galassia'){const r=m.getBoundingClientRect(),nb=[Math.round(r.width),Math.round(r.height)];
  if(nb[0]>50&&nb[1]>50&&(m.dataset.w!==String(nb[0]))){setUbox(nb);const t=document.createElement('div');t.innerHTML=universeSvg();const s=t.firstElementChild;s.dataset.w=String(nb[0]);m.replaceWith(s);forgetMap('ed:u');return wire(s);}}
 wire(m);
}
function wire(m){const e=E();m.dataset.w=m.dataset.w||String(Math.round(m.getBoundingClientRect().width));
 // v0.262.0: zoom che attraversa i livelli fino al passo; rimpicciolendo si sale (dalla galassia all'Universo, per chi lo vede)
 wireMap(m,'ed:'+e.gal+':'+e.lvl+':'+(e.lvl==='galassia'?'':e.lvl==='sistema'?e.c:e.p),mapFocus,{maxz:e.lvl==='pianeta'||e.lvl==='satellite'?4:3,
  deeper:a=>{const k=a.dataset.p,id=a.dataset.id,pl=k==='sat'||k==='step'?D.planetOf(trovaNodo(id)):null;
   forgetMap('ed:'+e.gal+':'+(k==='corso'?'sistema:'+id:k==='planet'?'pianeta:'+id:'satellite:'+(pl?.id||'')));a.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));},
  up:()=>[...document.querySelectorAll('.edcr button')].at(-1)?.click()});
 m.closest('.mapw')?.classList.toggle('fit',m.viewBox.baseVal.height<=m.getBoundingClientRect().height+1);}

/* ---------- clic ---------- */
const focusPan=()=>setTimeout(()=>document.getElementById('edp-t')?.focus({preventScroll:false}),0);
export function editorMapClick(ev){
 const a=ev.target.closest('.edmap a[data-p]');if(!a)return false;ev.preventDefault();if(S()?.edit)S().edit=null;
 const e=E(),id=a.dataset.id,k=a.dataset.p;
 if(k==='corso'){e.c=id;e.lvl='sistema';e.p='';e.s='';e.sel=id;}
 else if(k==='planet'){e.p=id;e.lvl='pianeta';e.s='';e.sel=id;}
 else if(k==='sat'){const pl=D.planetOf(trovaNodo(id));if(pl)e.p=pl.id;e.s=id;e.lvl='satellite';e.sel=id;}
 else if(k==='step'){vaiA(a.dataset.step);return true;} // v0.262.0: passo sulla mappa
 H.render();H.say(`${NOMI_T[tipoNodo(id)]||'Elemento'}: ${trovaNodo(id)?.nome||id}.`);return true;
}
export async function editorClick(a,b){
 const e=E();
 if(a==='gxmode'){e.mode=b.dataset.v;H.render();document.querySelector(`[data-a=gxmode][data-v=${e.mode}]`)?.focus();}
 else if(a==='gxlvl'){if(S()?.edit)S().edit=null;const l=b.dataset.v;e.lvl=l;if(l==='galassia'){e.sel='@gal';}else{e.sel=b.dataset.id;}if(l==='sistema')e.p='';if(l!=='satellite')e.s='';H.render();document.querySelector('.edcr [aria-current]')?.closest('nav')?.querySelector('button,span')?.focus?.();}
 else if(a==='gxgoto'){if(S()?.edit)S().edit=null;vaiA(b.dataset.id);}
 else if(a==='gxsel'){if(S()?.edit)S().edit=null;e.sel=b.dataset.id;H.render();focusPan();}
 else if(a==='gxopen'){const id=b.dataset.id,t=tipoNodo(id),n=trovaNodo(id);
  if(t==='corso'){e.c=id;e.lvl='sistema';}else if(t==='pianeta'){e.c=D.corsoOf(n).id;e.p=id;e.lvl='pianeta';}else if(t==='satellite'){const pl=D.planetOf(n);e.c=D.corsoOf(n).id;e.p=pl?.id||'';e.s=id;e.lvl='satellite';}
  e.mode='mappa';H.render();}
 else if(a==='gxedit'){const id=b.dataset.id;openEdit('mappa',id);if(E().modo==='dx'&&galCon(id).length)S().edit.prima=row=>condivisi(id,row);}
 else if(a==='gxcopen'){await copiaMateria(b.dataset.id);}
 else if(a==='gxperc'){openEdit(e.gal,b.dataset.id);}
 else if(a==='gxadd'){aggiungi(b.dataset.m,b.dataset.id);}
 else if(a==='gxmove'){await muovi(b.dataset.id,Number(b.dataset.d));}
 else if(a==='gxtogli'){await togli(b.dataset.id);}
 else if(a==='gxbins'){const i=+b.dataset.i;e.ins=e.ins===i?null:i;H.render();document.querySelector(e.ins===i?`[data-a=gxbadd][data-i="${i}"]`:`[data-a=gxbins][data-i="${i}"]`)?.focus();}
 else if(a==='gxbadd'){await aggiungiBlocco(e.sel,b.dataset.k,+b.dataset.i);}
 else if(a==='gxbmod'){await aggiungiModello(e.sel,b.dataset.m,+b.dataset.i);}
 else if(a==='gxmadd'){leggiConf();CF.d.modelli.push({id:'',nome:'',sezioni:[{k:'testo'}]});e.confAperto=true;H.render();document.getElementById('gxm-nome-'+(CF.d.modelli.length-1))?.focus();}
 else if(a==='gxmdel'){leggiConf();CF.d.modelli.splice(+b.dataset.j,1);e.confAperto=true;H.render();document.querySelector('[data-a=gxmadd]')?.focus();}
 else if(a==='gxcsave'){await salvaConf();}
 else if(a==='gxcdef'){if(!confirm('Rimettere le impostazioni di serie? Si salvano subito.'))return;CF.d=JSON.parse(JSON.stringify(CONF0));e.confAperto=true;H.render();await salvaConf();}
 else if(a==='gxbed'){const L=await apriBlocchi(e.sel);if(!L)return;L.i=L.pv=+b.dataset.i;H.render();document.getElementById('lgtit')?.focus();}
 else if(a==='gxbstr'){const L=await apriBlocchi(e.sel);if(!L)return;H.render();document.getElementById('lgstr')?.focus();}
 else if(a==='gxguida'){guidaEd('rivista');}
 else if(a.startsWith('gxatt')){await attClick(a,b);return;}
 else if(a==='gxtipi'){e.vista=e.vista==='tipi'?'':'tipi';H.render();document.querySelector('[data-a=gxtipi]')?.focus();}
 else if(a==='gxtnew'){await creaTipo(b.dataset.k);}
 else if(a==='gxstnew'){const x=W.I.get(b.dataset.id);if(!x)return;const c=corsoDiSat(x.n);await studiaNuovo({corso:c?.id||'',pl:x.par?.id||'',sat:x.n.id});}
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
/* ---------- impostazioni dell'editor (E5, v0.247.0, file 20270223090000_dextera_editor_conf.sql) ----------
   Solo il super le cambia: blocchi accesi o spenti, per quali ruoli (nessuno scelto = tutti), testo d'aiuto della tavolozza, modelli pronti
   (più blocchi aggiunti insieme). Senza il file SQL o senza scelte valgono quelle di serie (CONF0). Il super vede sempre tutti i blocchi. */
const RUOLI_ED=[['admin','Amministratore'],['segreteria','Segreteria'],['referente','Referente'],['amministrazione','Amministrazione'],['ldm','LDM'],['collaboratore','Collaboratore'],['docente','Docente']];
const CONF0={blocchi:{testo:{on:true,aiuto:'Una idea per scheda, al massimo 60 parole.'},video:{on:true,aiuto:'Video di YouTube con i sottotitoli; dopo il video si può fare una domanda.'},
 scelta:{on:true,aiuto:'La prima risposta è la giusta; dà XP solo dopo un video.'},likert:{on:true,aiuto:'Come si sente lo studente: da 1 a 5, nessuna risposta giusta.'},
 aperta:{on:true,aiuto:'Una risposta breve scritta dallo studente: va nel registro delle risposte.'}},
 modelli:[{id:'spiega-verifica',nome:'Spiegazione e verifica',sezioni:[{k:'testo',titolo:'Che cos\'è'},{k:'scelta',titolo:'Verifica'}]},
  {id:'ripasso',nome:'Ripasso con autovalutazione',sezioni:[{k:'testo',titolo:'In breve'},{k:'likert',titolo:'Quanto ti è chiaro?'}]}]};
const CF={ok:false,c:null,d:null};
// v0.252.0 (T4): le impostazioni valgono per tutti i tipi del catalogo (admin/tipi.js); di serie accesi, senza testo d'aiuto in più
const conf=()=>{const c=CF.c||{};return {blocchi:Object.fromEntries(TIPI_K.map(k=>[k,{on:true,...(CONF0.blocchi[k]||{}),...(c.blocchi?.[k]||{})}])),modelli:c.modelli||CONF0.modelli};};
function ruoliMiei(){const V=H.V;if(V.super)return null;const r=new Set();if(V.segrOrAdmin&&!V.segr)r.add('admin');if(V.segr)r.add('segreteria');if(V.profilo)r.add(V.profilo);
 if(V.teacher)r.add('docente');for(const x of V.enteStaff||[])r.add(x.ruolo);return r;}
const blocOk=k=>{const b=conf().blocchi[k],m=ruoliMiei();if(!m)return true;if(!b?.on)return false;return !b.ruoli?.length||b.ruoli.some(r=>m.has(r));};
function tavolozza(i){
 const esc=H.esc,C=conf(),T=TAV.filter(([k])=>blocOk(k)),M=C.modelli.filter(m=>m.sezioni.every(z=>blocOk(z.k)));
 if(!T.length)return '<p class="small mut">Nessun blocco disponibile per il tuo ruolo.</p>';
 return `<div class="edtav" role="group" aria-label="Che blocco aggiungere">${T.map(([k,ic,t])=>`<button type="button" class="btn edtb" data-a="gxbadd" data-k="${k}" data-i="${i}" aria-describedby="edta-${k}-${i}"><span aria-hidden="true">${ic}</span> ${t}<span class="small mut edta" id="edta-${k}-${i}">${esc(C.blocchi[k].aiuto||'')}</span></button>`).join('')}
  ${M.length?`<p class="small mut edtm">Modelli pronti</p>${M.map(m=>`<button type="button" class="btn edtb" data-a="gxbmod" data-m="${esc(m.id)}" data-i="${i}"><span aria-hidden="true">📦</span> ${esc(m.nome)}<span class="small mut edta">${m.sezioni.map(z=>esc(TAV.find(t=>t[0]===z.k)?.[2]||z.k)).join(' + ')}</span></button>`).join('')}`:''}</div>`;
}
async function aggiungiModello(sid,mid,i){
 const m=conf().modelli.find(x=>x.id===mid);if(!m)return;
 const L=await apriBlocchi(sid);if(!L)return;
 const nuovi=[];
 for(const z of m.sezioni){const az=z.k==='testo'?'sxlgadd':z.k==='video'?'sxlgaddv':'sxlgaddd',prima=L.sezioni.length;await schedeClick(az,{dataset:{}});
  if(L.sezioni.length===prima){H.status('Il modello non si può aggiungere: troppe schede o video non disponibili.',true);return;}
  const y=L.sezioni.pop();if(z.k!=='testo'&&z.k!=='video')y.domanda={k:z.k==='scelta'?'':z.k,d:'',o:z.k==='scelta'?['','','']:[],x:'',min:'',max:''};if(z.titolo)y.titolo=z.titolo;nuovi.push(y);}
 L.sezioni.splice(i,0,...nuovi);L.i=L.pv=i;L.dirty=true;E().ins=null;H.render();document.getElementById('lgtit')?.focus();
 H.say(`Modello «${m.nome}» aggiunto: ${nuovi.length} blocchi dal posto ${i+1}. Completa e salva nella bozza.`);
}
// riquadro del super amministratore
function confHtml(){
 const esc=H.esc;if(!H.V.super||corsoModo())return '';
 const d=CF.d||(CF.d=JSON.parse(JSON.stringify(conf())));
 return `<details class="box edconf" ${E().confAperto?'open':''} data-gxconf="1"><summary><b>⚙️ Impostazioni dell'editor</b> <span class="small mut">(solo il super amministratore)</span></summary>
  ${CF.ok?'':`<p class="msg err">Sul server manca il file supabase/migrations/20270223090000_dextera_editor_conf.sql: l'autore deve applicarlo dallo SQL Editor (dopo aver pubblicato l'app 0.247.0). Intanto valgono le scelte di serie.</p>`}
  <p class="small mut">Quali tipi di contenuto compaiono (nella tavolozza «＋» e nel catalogo «🧩 Tipi di contenuto»), per chi (nessun ruolo scelto = tutti) e con quale testo d'aiuto; più i modelli pronti. Tu vedi sempre tutti i tipi.</p>
  <div class="tw"><table><thead><tr><th scope="col">Tipo di contenuto</th><th scope="col">Acceso</th><th scope="col">Per chi</th><th scope="col">Testo d'aiuto</th></tr></thead><tbody>
  ${TIPI.map(({k,ic,nome:t})=>{const b=d.blocchi[k];return `<tr><th scope="row">${ic} ${t}</th><td><input type="checkbox" id="gxc-on-${k}" aria-label="${t}: acceso"${b.on?' checked':''}></td>
   <td><fieldset class="edrl"><legend class="sr">${t}: per chi</legend>${RUOLI_ED.map(([r,rn])=>`<label class="ck"><input type="checkbox" data-gxr="${k}" value="${r}"${(b.ruoli||[]).includes(r)?' checked':''}> ${rn}</label>`).join('')}</fieldset></td>
   <td><input type="text" id="gxc-aiuto-${k}" maxlength="200" aria-label="${t}: testo d'aiuto" value="${esc(b.aiuto||'')}"></td></tr>`;}).join('')}
  </tbody></table></div>
  <h4>Modelli pronti</h4>
  ${d.modelli.map((m,j)=>`<fieldset class="edmod"><legend>Modello ${j+1}</legend><label class="f">Nome<input type="text" id="gxm-nome-${j}" maxlength="60" value="${esc(m.nome)}"></label>
   <div class="row">${[0,1,2,3].map(n=>`<label class="f">Blocco ${n+1}<select id="gxm-k-${j}-${n}"><option value="">—</option>${TAV.map(([k,,t])=>`<option value="${k}"${m.sezioni[n]?.k===k?' selected':''}>${t}</option>`).join('')}</select></label>`).join('')}</div>
   <button type="button" class="btn" data-a="gxmdel" data-j="${j}">Togli il modello</button></fieldset>`).join('')}
  <div class="row"><button type="button" class="btn" data-a="gxmadd"${d.modelli.length>=20?' disabled':''}>＋ Modello</button><button type="button" class="btn acc" data-a="gxcsave"${CF.ok?'':' disabled'}>Salva le impostazioni</button><button type="button" class="btn" data-a="gxcdef">Come di serie</button></div></details>`;
}
// legge il riquadro in CF.d
function leggiConf(){
 const d=CF.d;if(!d)return;const g=id=>document.getElementById(id);
 for(const k of TIPI_K){const b=d.blocchi[k];if(g('gxc-on-'+k))b.on=g('gxc-on-'+k).checked;if(g('gxc-aiuto-'+k))b.aiuto=g('gxc-aiuto-'+k).value.trim();
  b.ruoli=[...document.querySelectorAll(`[data-gxr="${k}"]:checked`)].map(x=>x.value);}
 d.modelli.forEach((m,j)=>{if(g('gxm-nome-'+j))m.nome=g('gxm-nome-'+j).value;const ks=[0,1,2,3].map(n=>g(`gxm-k-${j}-${n}`)?.value).filter(Boolean);
  m.sezioni=ks.map((k,n)=>({k,...(m.sezioni[n]?.k===k&&m.sezioni[n].titolo?{titolo:m.sezioni[n].titolo}:{})}));});
}
async function salvaConf(){
 leggiConf();const d=CF.d,esc=H.esc;
 const bad=d.modelli.find(m=>!m.nome.trim()||!m.sezioni.length);if(bad){H.status('Ogni modello ha un nome e almeno un blocco.',true);return;}
 const c={blocchi:Object.fromEntries(TIPI_K.map(k=>{const b=d.blocchi[k],o={on:!!b.on};if(b.ruoli?.length)o.ruoli=b.ruoli;if(b.aiuto)o.aiuto=b.aiuto;return [k,o];})),
  modelli:d.modelli.map((m,j)=>({id:(m.id&&/^[a-z0-9-]{1,30}$/.test(m.id)?m.id:'m'+(j+1)),nome:m.nome.trim(),sezioni:m.sezioni}))};
 const ids=new Set();c.modelli.forEach((m,j)=>{while(ids.has(m.id))m.id=('m'+(j+1)+'-'+ids.size).slice(0,30);ids.add(m.id);});
 H.say('Salvo le impostazioni…');const {data,error}=await H.V.sb.rpc('dextera_admin_editor_conf_salva',{p_conf:c});
 if(error){H.status(error.hint==='dextera_editor_conf'?'Impostazioni non valide (niente HTML, testi corti). Se sul server manca il file supabase/migrations/20270224090000_dextera_editor_tipi.sql (v0.252.0), il server accetta solo i 5 blocchi delle schede: chiedi di applicarlo.':errS(error),true);return;}
 CF.c=data?.conf||c;CF.d=null;E().confAperto=true;H.render();document.querySelector('[data-a=gxcsave]')?.focus();H.say('Impostazioni dell\'editor salvate.');
}
// v0.250.0: reel del satellite (stesso modulo della sezione 🎬 Reel) e contenuti di Studia del satellite e dei suoi passi
function reelSez(n){
 const esc=H.esc,st=reelStato(),L=reelDi(n.id),ed=st.edit;
 if(!st.ok)return st.err?`<section class="edbl"><h4>🎬 Reel</h4><p class="small mut">${esc(st.err)}</p></section>`:'';
 const formQui=ed==='nuovo'||L.some(x=>x.id===ed);
 return `<section class="edbl" aria-labelledby="edr-t"><h4 id="edr-t">🎬 Reel di questo satellite</h4>
  ${st.acceso?'':'<p class="small mut">I reel di questa galassia sono spenti: gli studenti non li vedono finché non li accendi nella sezione 🎬 Reel.</p>'}
  ${L.length?`<ul class="edrl2">${L.map(x=>`<li class="edb"><span class="edbi" aria-hidden="true">🎬</span><span class="edbt"><b>${esc(x.titolo)}</b><span class="small mut"> · ${x.attivo?'attivo':'spento'}${x.verificato?'':' · da vedere'}${x.domanda?' · con domanda':''}</span></span>
   <button type="button" class="btn" data-a="reelmod" data-id="${x.id}" aria-expanded="${ed===x.id}" aria-label="Modifica il reel ${esc(x.titolo)}">✏️</button>
   ${x.verificato?`<button type="button" class="btn" data-a="reelatt" data-id="${x.id}" data-v="${x.attivo?0:1}">${x.attivo?'Spegni':'Attiva'}</button>`:`<button type="button" class="btn" data-a="reelvisto" data-id="${x.id}" data-v="1">✔ Ho visto il video</button>`}
   <button type="button" class="btn" data-a="reeltogli" data-id="${x.id}" aria-label="Togli il reel ${esc(x.titolo)}">Togli</button></li>`).join('')}</ul>`:'<p class="small mut">Nessun reel.</p>'}
  <button type="button" class="btn edplusb2" data-a="reelmod" data-id="nuovo" aria-expanded="${ed==='nuovo'}">＋ Reel</button>
  ${formQui?reelForm(ed==='nuovo'?null:L.find(x=>x.id===ed),n.id):''}</section>`;
}
function studiaSez(n){
 const esc=H.esc,ids=[n.id,...(n.passi||[]).map(p=>p.id)],L=studiaDi(ids),pn=id=>(n.passi||[]).find(p=>p.id===id);
 if(!H.V.st)return '';
 return `<section class="edbl" aria-labelledby="eds-t"><h4 id="eds-t">📚 Studia</h4>
  ${H.V.st.err?`<p class="small mut">${esc(H.V.st.err)}</p>`:L.length?`<ul class="edrl2">${L.map(i=>`<li class="edb"><span class="edbi" aria-hidden="true">${i.tipo==='video'?'🎬':'📄'}</span><span class="edbt"><b>${esc(i.titolo)}</b><span class="small mut"> · ${i.nodo===n.id?'satellite':'passo '+(pn(i.nodo)?.n??'')}${i.attivo?' · attivo':' · spento'}${i.pagamento?' · a pagamento':''}</span></span>
   <button type="button" class="btn" data-a="stedit" data-id="${i.id}" aria-label="Modifica ${esc(i.titolo)}">✏️</button></li>`).join('')}</ul>`:'<p class="small mut">Nessun testo o video di Studia.</p>'}
  ${H.V.st.err?'':`<button type="button" class="btn edplusb2" data-a="gxstnew" data-id="${esc(n.id)}">＋ Testo o video di Studia</button>`}</section>`;
}
/* v0.254.0 (tipi di contenuto, fase T6): blocco facoltativo «🎮 Attività» del satellite. Attività dei pacchetti pubblicati («<pacchetto>/<attività>»)
   che lo studente gioca dal satellite: danno XP e maestria, non servono per accenderlo. Nuove: l'editor delle attività dei pacchetti (quiz, trova
   sulla figura, caso clinico) al posto della mappa, «Salva e pubblica», poi l'attività entra qui. Campo «attivita» del satellite nella bozza
   (file 20270226090000_dextera_satellite_attivita.sql). */
const ICM={quiz:'❓',trova:'🎯',caso:'🩺',trova3d:'🧊',ricomponi3d:'🧩',ponte3d:'🔗',grafico:'📈',html:'🕹',vfn:'⚖️',leggigrafico:'📊',seallora:'🔀',calcolo:'🧮',ordina:'🔢',errore:'🔍'};
function pkPubblicate(){
 const out=[];for(const r of H.V.pk?.list||[])if(r.stato==='pubblicato')for(const a of r.manifesto?.attivita||[])out.push({k:r.id+'/'+a.id,t:a.titolo,pt:r.titolo,mo:a.motore,r});
 return out;
}
function attSez(n){
 const esc=H.esc,P=H.V.pk;if(!P)return '';
 const tutte=pkPubblicate(),by=new Map(tutte.map(x=>[x.k,x])),L=n.attivita||[];
 const lib=tutte.filter(x=>!L.includes(x.k));
 return `<section class="edbl" aria-labelledby="eda-t"><h4 id="eda-t">🎮 Attività</h4>
  <p class="small mut">Facoltative: lo studente le gioca dal satellite (e dalla Palestra), con XP e maestria; non servono per accendere il satellite.</p>
  ${P.err?`<p class="small mut">${esc(P.err)}</p>`:''}
  ${L.length?`<ul class="edrl2">${L.map((k,i)=>{const x=by.get(k);return `<li class="edb"><span class="edbi" aria-hidden="true">${x?ICM[x.mo]||'🎮':'⚠️'}</span><span class="edbt"><b>${esc(x?x.t:k)}</b><span class="small mut"> · ${x?esc((MOT_ED[x.mo]||[])[1]||x.mo)+' · pacchetto «'+esc(x.pt)+'»':'pacchetto non pubblicato: lo studente non la vede'}</span></span>
   ${x&&pkEditabile(x.r.manifesto)?`<button type="button" class="btn" data-a="gxattmod" data-k="${esc(k)}" aria-label="Modifica l'attività ${esc(x.t)}">✏️</button>`:''}
   ${i?`<button type="button" class="btn" data-a="gxattsu" data-i="${i}" aria-label="Sposta su ${esc(x?x.t:k)}">↑</button>`:''}
   <button type="button" class="btn" data-a="gxattdel" data-i="${i}" aria-label="Togli dal satellite ${esc(x?x.t:k)}">Togli</button></li>`;}).join('')}</ul>`:'<p class="small mut">Nessuna attività.</p>'}
  ${lib.length?`<div class="edsel"><label class="f">Attività già pubblicate<select id="gxattsel">${lib.map(x=>`<option value="${esc(x.k)}">${esc(x.t)} · ${esc(x.pt)}</option>`).join('')}</select></label><button type="button" class="btn" data-a="gxattadd">＋ Aggiungi</button></div>`:''}
  <p class="small mut" style="margin:10px 0 0">Scrivine una nuova:</p><div class="edatt" role="group" aria-label="Scrivi un'attività nuova">${Object.entries(MOT_ED).map(([k,[ic,nm]])=>`<button type="button" class="btn edplusb2" data-a="gxattnew" data-m="${k}"><span aria-hidden="true">${ic}</span> ＋ ${esc(nm)}</button>`).join('')}</div></section>`;
}
async function salvaAtt(sid,L){
 const row=rowOf('mappa',sid),d=row?clone(row.dati||{}):{},fil=rawI().get(sid)?.n?.attivita||[];
 if(canon(L)===canon(fil))delete d.attivita;else d.attivita=L.length?L:null;
 if(E().modo==='dx'&&galCon(sid).length&&Object.keys(d).length){let go;try{go=await condivisi(sid,{p_ambito:'mappa',p_id:sid,p_tipo:'satellite',p_dati:d,p_nuovo:!!row?.nuovo,p_tolto:false});}catch(e){H.status(errS(e),true);return false;}
  if(go===null)return false;if(go===false){await loadStruttura();H.render();H.say('Attività salvate nella bozza: ricordati di pubblicare.');return true;}}
 let error;
 if(row&&!row.nuovo&&!Object.keys(d).length)({error}=await rpcN('dextera_admin_nodo_togli',{p_ambito:'mappa',p_id:sid}));
 else if(row||Object.keys(d).length)({error}=await rpcN('dextera_admin_nodo_salva',{p_ambito:'mappa',p_id:sid,p_tipo:'satellite',p_dati:d,p_nuovo:!!row?.nuovo,p_tolto:false}));
 if(error){H.status(error.hint==='dextera_nodo_campo'?'Sul server manca il file supabase/migrations/20270226090000_dextera_satellite_attivita.sql (v0.254.0): chiedi di applicarlo.':errS(error),true);return false;}
 await loadStruttura();H.render();document.getElementById('eda-t')?.scrollIntoView?.({block:'nearest'});H.say('Attività del satellite salvate nella bozza: ricordati di pubblicare.');return true;
}
async function attClick(a,b){
 const sid=E().sel,n=W.I.get(sid)?.n;if(!n)return;const L=[...(n.attivita||[])];
 if(a==='gxattadd'){const v=document.getElementById('gxattsel')?.value;if(v&&!L.includes(v)){L.push(v);await salvaAtt(sid,L);}return;}
 if(a==='gxattdel'){L.splice(+b.dataset.i,1);await salvaAtt(sid,L);return;}
 if(a==='gxattsu'){const i=+b.dataset.i;[L[i-1],L[i]]=[L[i],L[i-1]];await salvaAtt(sid,L);return;}
 const torna=()=>{H.render();setTimeout(()=>document.getElementById('eda-t')?.scrollIntoView?.({block:'nearest'}),0);};
 const dopo=Object.assign(async(pid,act)=>{const k=pid+'/'+act,M=[...(W.I.get(sid)?.n?.attivita||[])];if(!M.includes(k))M.push(k);
  if(await salvaAtt(sid,M))H.say(`Attività pubblicata e aggiunta a «${n.nome}»: ricordati di pubblicare la bozza della galassia.`);},{annulla:torna});
 if(a==='gxattmod'){const x=pkPubblicate().find(y=>y.k===b.dataset.k);if(x)await pkEdApri(x.r,{dopo});return;}
 if(a==='gxattnew'){const m=b.dataset.m,ids=new Set((H.V.pk?.list||[]).map(r=>r.id));let base=(sid+'-'+m.replace(/3d$/,'-3d')).replace(/[^a-z0-9-]/g,'-').slice(0,27).replace(/-+$/,''),id=base,i=2;
  while(ids.has(id))id=base+'-'+i++;
  await pkEdApri(null,{motore:m,id,titolo:(n.nome+': '+MOT_ED[m][1]).slice(0,80),dopo});}
}
const ICB=z=>z?.tipo==='video'?['🎬','Video']:z?.tipo==='domanda'?(z.domanda?.k==='likert'?['📊','Scala da 1 a 5']:z.domanda?.k==='aperta'?['✍️','Risposta aperta']:['❓','Domanda a scelta']):['📄','Testo'];
function blocchiSat(n){
 const ok=t=>E().modo==='dx'||H.V.super||!!H.V.cp?.[t==='cal'?'calendario':t]?.ha;
 const esc=H.esc,e=E(),L=n.leggi?.sezioni||[],sid=n.id,pn=D.pn(sid)||{},vai=(t,txt)=>`<button type="button" class="lnk" data-a="gxgo" data-t="${t}">${txt}</button>`;
 const ins=i=>`<li class="edins"><button type="button" class="edplusb" data-a="gxbins" data-i="${i}" aria-expanded="${e.ins===i}" aria-label="Aggiungi un blocco al posto ${i+1}">＋</button>
  ${e.ins===i?tavolozza(i):''}</li>`;
 const caso=pn.caso,mod=(CMODS.find(m=>m[2]===corsoDiSat(n)?.modulo)||[])[0];
 return `<section class="edbl" aria-labelledby="edb-t"><h4 id="edb-t">Contenuti del satellite</h4>
  <p class="small mut">Leggi e guarda: ${L.length} ${L.length===1?'scheda':'schede'}. Trascina un blocco per cambiare l'ordine, oppure aprilo e usa ↑ ↓.</p>
  <ol class="edblist">${ins(0)}${L.map((z,i)=>{const [ic,ty]=ICB(z);return `<li class="edb" draggable="true" data-bi="${i}"><span class="edbi" aria-hidden="true">${ic}</span>
   <span class="edbt"><b>${esc(z.titolo||'(senza titolo)')}</b><span class="small mut"> · ${ty}${z.tipo==='video'&&z.domanda?' e domanda':''}</span></span>
   <button type="button" class="btn" data-a="gxbed" data-i="${i}" aria-label="Modifica il blocco ${i+1}: ${esc(z.titolo||ty)}">✏️</button></li>${ins(i+1)}`;}).join('')}
   <li class="edb"><span class="edbi" aria-hidden="true">🧭</span><span class="edbt"><b>Strategia</b><span class="small mut"> · ${n.strategia?'c\'è':'nessuna'}</span></span><button type="button" class="btn" data-a="gxbstr" aria-label="Modifica la strategia">✏️</button></li></ol>
  ${E().modo==='dx'?attSez(n):''}${ok('reel')?reelSez(n):''}${E().modo==='dx'?studiaSez(n):''}
  <ul class="edlink">
   <li>🎓 ${n.lezione?`Lezione dal vivo ${Number(n.lezione)} · `:'Nessuna lezione dal vivo · '}${ok('cal')?vai('cal','📅 Calendario'):''}</li>
   ${ok('reel')?`<li>🎬 ${vai('reel','Tutti i reel della galassia')}</li>`:''}
   ${E().modo==='dx'?`<li>📚 ${vai('studia','Tutti i contenuti di Studia')}</li>`:''}
   ${caso&&mod&&(E().modo==='dx'||enteModo()&&String(caso).startsWith(E().ente+'-'))?`<li>🩺 Caso clinico ${esc(caso)} · <button type="button" class="lnk" data-a="sxdcedit" data-id="${esc(mod+'.'+caso)}">Modifica il caso</button></li>`:''}
  </ul></section>`;
}
const corsoDiSat=x=>{let I=W.I.get(x.id);while(I&&I.par)I=W.I.get(I.par.id);return I?.n||null;};
function blocchiPasso(n){
 const esc=H.esc,Q=(()=>{try{return vistaDQ().Q;}catch(e){return {};}})(),qs=(n.strutture||[]).filter(x=>/^q\./.test(x)),altri=(n.strutture||[]).length-qs.length;
 return `<section class="edbl" aria-labelledby="edq-t"><h4 id="edq-t">Quesiti del passo</h4>
  ${qs.length?`<ol class="edblist">${qs.map((q,i)=>`<li class="edb"><span class="edbi" aria-hidden="true">❓</span><span class="edbt">${esc(String(Q[q]?.d||q).slice(0,140))}</span>
   ${!enteModo()||new RegExp('^q\\.(dx\\.)?'+E().ente+'-').test(q)?`<button type="button" class="btn" data-a="sxdqedit" data-id="${esc(q)}" aria-label="Modifica il quesito ${i+1}">✏️</button>`:''}</li>`).join('')}</ol>`:'<p class="small mut">Nessun quesito scritto.</p>'}
  ${altri?`<p class="small mut">E ${altri} strutture: sono nel «Contenuto del passo» qui sopra.</p>`:''}
  ${Array.isArray(n.strutture)&&mio(n.id)?`<button type="button" class="btn edplusb2" data-a="sxdqnew" data-v="${esc(n.id)}">＋ Quesito</button>`:''}</section>`;
}
async function apriBlocchi(sid){
 await apriSchede(sid);const L=S().lg;if(!L)return null;
 if(E().modo==='dx'&&galCon(sid).length)L.prima=row=>condivisi(sid,row);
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
 satellite:['nome','ordine','programma','leggi','strategia','lezione','ossa','attivita'],passo:['nome','n','tipo','aspetto','domande','giochi','strutture','salta','senza_figura','casi','non_3d','solo_2d','solo_3d']};
const KIDS={corso:'pianeti',pianeta:'satelliti',satellite:'passi'};
// finestra con le due domande; risolve {modo:'copia'} | {modo:'tutte', sel:[galassie]} | null
function chiedi(id,o={}){
 const esc=H.esc,n=trovaNodo(id),t=tipoNodo(id),G=o.G||galCon(id),cur=W.cat.find(c=>c.id===E().gal);
 return new Promise(res=>{
  const d=document.createElement('dialog');d.className='edlg';d.setAttribute('aria-labelledby','gxd-t');
  const passo1=()=>`<h3 id="gxd-t" tabindex="-1">${esc(o.titolo||`«${n?.nome||id}» è anche in altre galassie`)}</h3>
   <p>${esc(o.frase||`Questo ${NOMI_T[t].toLowerCase()} si trova anche in:`)}</p><ul>${G.map(g=>`<li>${esc(g.nome)}</li>`).join('')}</ul>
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
// opts (v0.249.0, copie per un quesito): passi = i passi del satellite copiati dalla vista completa (anche quelli dei corsi a quiz, che
// vengono dai file), sost = {id del quesito: id nuovo | null} da cambiare nell'elenco delle strutture dei passi copiati
export async function copia(id,dati,gals,opts={}){
 const B=vistaSx(),X=B.I.get(id);if(!X)throw new Error('Elemento non trovato nella mappa');
 const usati=new Set([...B.I.keys(),...rawI().keys(),...W.I.keys(),...rowsOf().filter(r=>r.ambito==='mappa').map(r=>r.id)]);
 const suf=(gals.length===1?gals[0]:'gruppo').slice(0,24),map=new Map(),out=[];
 const giro=(n,tipo,par,radice)=>{
  const nid=tipo==='passo'?map.get(par)+'.'+n.n:idLibero(n.id,suf,usati);map.set(n.id,nid);
  const d={};for(const k of CAMPI[tipo])if(n[k]!==undefined&&n[k]!==null)d[k]=clone(n[k]);
  if(radice&&dati)for(const [k,v] of Object.entries(dati)){if(k==='genitore')continue;if(v===null)delete d[k];else d[k]=clone(v);}
  if(tipo!=='corso')d.genitore=radice?(dati?.genitore||X.par.id):map.get(par);
  d.origine=n.origine||n.id;
  if(tipo==='passo'&&opts.sost&&Array.isArray(d.strutture))d.strutture=d.strutture.map(k=>k in opts.sost?opts.sost[k]:k).filter(Boolean);
  out.push({id:nid,tipo,d});
  const figli=tipo==='satellite'&&opts.passi?(W.I.get(n.id)?.n.passi||n.passi||[]):KIDS[tipo]?(n[KIDS[tipo]]||[]):[];
  for(const k of figli)giro(k,tipo==='corso'?'pianeta':tipo==='pianeta'?'satellite':'passo',n.id,false);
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
/* ---------- catalogo «🧩 Tipi di contenuto» (T4, v0.252.0) ----------
   Una scheda per tipo (admin/tipi.js): che cos'è, dove si usa e «Crea». «Crea» chiede dove va (satellite, passo o modulo del caso) nella
   galassia aperta e apre l'editor del tipo con l'anteprima: l'editor delle schede, il modulo del quesito o del caso, del reel, di Studia.
   I tipi che arrivano con le fasi dopo hanno la fase; il gioco HTML rimanda ai pacchetti. */
const modoOk=t=>t.modi.includes(E().modo)&&(!t.perm||E().modo==='dx'||H.V.super||!!H.V.cp?.[t.perm]?.ha);
function catalogoHtml(){
 const esc=H.esc,dx=E().modo==='dx';
 const card=t=>{const on=t.pronto&&modoOk(t)&&blocOk(t.k),aiuto=conf().blocchi[t.k]?.aiuto;
  const stato=t.zip?(dx?`<button type="button" class="btn" data-a="gxgo" data-t="pk">📦 Vai ai Pacchetti</button>`:'<span class="small mut">Lo caricano gli amministratori.</span>')
   :!t.pronto?`<span class="tag">In arrivo · fase ${esc(t.fase)}</span>`:!modoOk(t)||!blocOk(t.k)?'<span class="small mut">Non disponibile con il tuo ruolo.</span>'
   :`<button type="button" class="btn acc" data-a="gxtnew" data-k="${t.k}" aria-describedby="gxt-${t.k}">Crea</button>`;
  return `<li class="edtc${on?'':' off'}"><h4><span aria-hidden="true">${t.ic}</span> ${esc(t.nome)}</h4><p id="gxt-${t.k}" class="small">${esc(t.desc)}</p>
   <p class="small mut"><b>Dove si usa:</b> ${esc(t.uso)}</p>${aiuto&&!(CONF0.blocchi[t.k]?.aiuto===aiuto)?`<p class="small">${esc(aiuto)}</p>`:''}<div class="row">${stato}</div></li>`;};
 return `<section class="box edtipi" aria-labelledby="edt-t"><h3 id="edt-t">🧩 Tipi di contenuto</h3>
  <p class="small mut">Scegli che cosa creare: ti chiedo dove metterlo in «${esc(W.cat.find(c=>c.id===E().gal)?.nome||E().gal)}» e si apre il suo editor, con l'anteprima come la vede lo studente.</p>
  ${GRUPPI.map(([g,ic,nome])=>{const L=TIPI.filter(t=>t.g===g&&(H.V.super||conf().blocchi[t.k]?.on!==false||!t.pronto));return L.length?`<h4 class="edtg"><span aria-hidden="true">${ic}</span> ${esc(nome)}</h4><ul class="edtl">${L.map(card).join('')}</ul>`:'';}).join('')}</section>`;
}
// satelliti e passi della galassia aperta che si possono cambiare
function posti(){
 const out=[];for(const c of D.corsi())for(const p of D.pianeti(c))for(const s of D.satelliti(p)){if(!puoSat(s.id))continue;
  out.push({c,p,s,mio:mio(s.id),passi:passiDi(s).filter(ps=>Array.isArray(ps.strutture)&&mio(ps.id))});}
 return out;
}
function dove(t){
 const esc=H.esc,qk=t.dove==='passo',test=c=>{if(!isQuiz(c))return false;const o=quizOpt(c);return !(o.length===1&&o[0]===5);};
 const P=posti().map(x=>t.test?{...x,passi:test(x.c)?x.passi:[]}:x).filter(x=>qk?x.passi.length:t.dove==='satellite'?(x.mio||['reel'].includes(t.k)):true);
 if(t.dove!=='modulo'&&!P.length){H.status(t.test?'In questa galassia non ci sono passi di corsi come i test d\'ammissione (LUISS, ABA) che puoi cambiare.':qk?'In questa galassia non ci sono passi in cui scrivere quesiti che puoi cambiare.':'In questa galassia non ci sono satelliti che puoi cambiare.',true);return Promise.resolve(null);}
 const opz=t.dove==='modulo'?CMODS.map(([k,n])=>`<option value="${k}">${esc(n)}</option>`).join('')
  :qk?P.map(x=>`<optgroup label="${esc(x.c.nome+' › '+x.p.nome+' › '+x.s.nome)}">${x.passi.map(ps=>`<option value="${esc(ps.id)}">Passo ${ps.n} · ${esc(ps.nome)}</option>`).join('')}</optgroup>`).join('')
  :P.map(x=>`<option value="${esc(x.s.id)}"${x.s.id===E().s?' selected':''}>${esc(x.c.nome+' › '+x.p.nome+' › '+x.s.nome)}</option>`).join('');
 return new Promise(res=>{
  const d=document.createElement('dialog');d.className='edlg';d.setAttribute('aria-labelledby','gxw-t');
  d.innerHTML=`<h3 id="gxw-t" tabindex="-1">${esc(t.ic+' '+t.nome)}: dove lo metti?</h3>
   <label class="f">${t.dove==='modulo'?'Modulo del caso clinico':qk?'Passo':'Satellite'}<select id="gxw-s">${opz}</select></label>
   <div class="edlgb"><button type="button" class="btn acc" data-d="ok">Continua</button><button type="button" class="btn" data-d="no">Annulla</button></div>`;
  let fatto=false;const fine=v=>{if(fatto)return;fatto=true;d.close();d.remove();res(v);};
  d.addEventListener('click',e=>{const b=e.target.closest('[data-d]');if(!b)return;fine(b.dataset.d==='ok'?d.querySelector('#gxw-s').value:null);});
  d.addEventListener('cancel',e=>{e.preventDefault();fine(null);});
  document.body.appendChild(d);d.showModal();d.querySelector('#gxw-t').focus();
 });
}
async function creaTipo(k){
 const t=tipo(k);if(!t||!t.pronto||!modoOk(t)||!blocOk(k))return;
 const v=await dove(t);if(!v){document.querySelector(`[data-a=gxtnew][data-k="${k}"]`)?.focus();return;}
 const e=E();e.vista='';
 if(t.dove==='modulo'){const X=S();X.dq=X.dq||{cm:v,open:{}};X.dq.cm=v;await dqClick('sxdcnew',{dataset:{}});return;}
 const qk=t.dove==='passo',sid=qk?v.replace(/\.\d+$/,''):v,x=W.I.get(sid);if(!x)return;
 e.c=radice(sid)?.id||e.c;e.p=x.par?.id||e.p;e.s=sid;e.lvl='satellite';e.sel=qk?v:sid;
 if(qk){H.render();await dqClick('sxdqnew',{dataset:{v,vf:k==='vf'?'1':'',tab:k==='quesito-tabella'?'1':''}});return;}
 if(TAV.some(([q])=>q===k)){await aggiungiBlocco(sid,k,(x.n.leggi?.sezioni||[]).length);return;}
 if(k==='presentazione'||k==='strategia'){const L=await apriBlocchi(sid);if(!L)return;H.render();document.getElementById(k==='strategia'?'lgstr':'lgtit')?.focus();return;}
 if(k==='reel'){H.render();if(reelStato().edit!=='nuovo')await reelClick('reelmod',{dataset:{id:'nuovo'}});document.querySelector('#reelform input')?.focus();return;}
 if(k==='studia'){await studiaNuovo({corso:radice(sid)?.id||'',pl:x.par?.id||'',sat:sid});return;}
 if(k==='trova2d'){H.render();await attClick('gxattnew',{dataset:{m:'trova'}});return;} // v0.254.0: nel blocco «🎮 Attività»
 const g3={trova3d:'trova3d',ricomponi3d:'ricomponi3d',collega3d:'ponte3d',grafico:'grafico'}[k]||(k.startsWith('g-')?k.slice(2):null);if(g3){H.render();await attClick('gxattnew',{dataset:{m:g3}});return;} // v0.255.0 (T7)
}
/* ---------- «Copia nella mia materia» (v0.251.0, T3, modo ente) ----------
   Un satellite di Dextera in una galassia dell'ente diventa un satellite della materia dell'ente (id «<ente>-…», con «origine»: i progressi
   già fatti restano validi), con schede, strategia e passi (anche quelli dei corsi a quiz); i quesiti dei passi diventano quesiti dell'ente
   («q.dx.<satellite nuovo>.NN», modificabili). Nella galassia la copia prende il posto dell'originale, sotto il pianeta scelto (che entra
   nella galassia, con la sua materia, se non c'era). */
function scegliPianeta(sid){
 const esc=H.esc,ente=E().ente,P=W.m.corsi.filter(c=>c.ente===ente).flatMap(c=>(c.pianeti||[]).map(p=>({c,p})));
 if(!P.length){H.status('Prima crea una materia dell\'ente con almeno un pianeta (in questa galassia: «＋ Materia nuova dell\'ente», poi «＋ Pianeta dentro»).',true);return Promise.resolve(null);}
 return new Promise(res=>{
  const d=document.createElement('dialog');d.className='edlg';d.setAttribute('aria-labelledby','gxm-t');
  d.innerHTML=`<h3 id="gxm-t" tabindex="-1">Copia «${esc(trovaNodo(sid)?.nome||sid)}» nella tua materia</h3>
   <p>La copia è dell'ente: la cambi come vuoi, l'originale di Dextera resta com'è. Nella galassia la copia prende il posto dell'originale.</p>
   <label class="f">Sotto quale pianeta<select id="gxm-p">${P.map(({c,p})=>`<option value="${esc(p.id)}">${esc(c.nome+' › '+p.nome)}</option>`).join('')}</select></label>
   <div class="edlgb"><button type="button" class="btn acc" data-d="ok">Copia</button><button type="button" class="btn" data-d="no">Annulla</button></div>`;
  let fatto=false;const fine=v=>{if(fatto)return;fatto=true;d.close();d.remove();res(v);};
  d.addEventListener('click',e=>{const b=e.target.closest('[data-d]');if(!b)return;fine(b.dataset.d==='ok'?d.querySelector('#gxm-p').value:null);});
  d.addEventListener('cancel',e=>{e.preventDefault();fine(null);});
  document.body.appendChild(d);d.showModal();d.querySelector('#gxm-t').focus();
 });
}
async function copiaMateria(sid){
 const pl=await scegliPianeta(sid);if(!pl){document.querySelector('[data-a=gxcopen]')?.focus();return;}
 const ente=E().ente,gal=E().gal,X=W.I.get(sid);if(!X)return;const n=X.n,Q=W.Q||{};
 const usati=new Set([...W.I.keys(),...rowsOf().map(r=>r.id)]);
 let nid=(ente+'-'+sid).slice(0,40).replace(/-+$/,''),k=2;while(usati.has(nid))nid=(ente+'-'+sid).slice(0,37).replace(/-+$/,'')+'-'+(k++);
 const salva=async(amb,id,tipo,d)=>{const {error}=await rpcN('dextera_admin_nodo_salva',{p_ambito:amb,p_id:id,p_tipo:tipo,p_dati:d,p_nuovo:true,p_tolto:false});if(error)throw error;};
 let q=1;const dom=[],passi=[];
 H.say('Copio nella tua materia…');
 try{
  const ds={};for(const f of CAMPI.satellite)if(n[f]!=null)ds[f]=clone(n[f]);ds.genitore=pl;ds.origine=n.origine||n.id;
  await salva('mappa',nid,'satellite',ds);
  for(const p of n.passi||[]){const pid=nid+'.'+p.n,dp={};for(const f of CAMPI.passo)if(p[f]!=null)dp[f]=clone(p[f]);dp.genitore=nid;dp.origine=p.origine||p.id;
   if(Array.isArray(dp.strutture))dp.strutture=dp.strutture.map(x=>{const v=Q[x];if(!/^q\./.test(x)||!v||!v.d||!Array.isArray(v.o))return x;
    const id='q.dx.'+nid+'.'+String(q++).padStart(2,'0'),dq={passo:pid,d:v.d,o:clone(v.o),x:v.x||'—'};for(const f of ['c','s','u','tb','t','ty','f'])if(v[f]!=null)dq[f]=clone(v[f]);dom.push([id,dq]);return id;});
   await salva('mappa',pid,'passo',dp);passi.push(pid);}
  for(const [id,dq] of dom)await salva('domande',id,'domanda',dq);
  // nella galassia: materia e pianeta se mancano, poi la copia al posto dell'originale
  const nodi=W.p[gal]?.nodi||[],c=radice(pl),ord=t=>Math.max(0,...nodi.filter(x=>x.tipo===t).map(x=>Number(x.ordine)||0))+1;
  if(!nodi.some(x=>x.id===c.id))await salvaP(c.id,'corso',{genitore:null,ordine:ord('corso')});
  if(!nodi.some(x=>x.id===pl))await salvaP(pl,'pianeta',{...nodoNuovo('pianeta',c.id,isQuiz(c)),ordine:ord('pianeta')});
  const old=nodi.find(x=>x.id===sid),o=old?nodoP(old):nodoNuovo('satellite',pl,isQuiz(c));o.genitore=pl;o.passi=Array.isArray(o.passi)?o.passi.map(x=>nid+'.'+String(x).split('.').pop()).filter(x=>passi.includes(x)):passi; // gli stessi passi scelti dalla galassia
  await salvaP(nid,'satellite',o);
  const raw=rawNodi(gal).find(x=>x.id===sid);
  if(raw){const {error}=await rpcN('dextera_admin_nodo_salva',{p_ambito:gal,p_id:sid,p_tipo:'satellite',p_dati:{},p_nuovo:false,p_tolto:true});if(error)throw error;}
  else if(rowOf(gal,sid)){const {error}=await rpcN('dextera_admin_nodo_togli',{p_ambito:gal,p_id:sid});if(error)throw error;}
 }catch(err){H.status(errS(err),true);await loadStruttura();return;}
 const e=E();e.sel=nid;if(e.s===sid)e.s=nid;e.p=pl;
 await loadStruttura();H.say(`Copiato nella tua materia${dom.length?' con '+dom.length+' quesiti':''}: ricordati di pubblicare.`);
}
/* ---------- quesiti e casi clinici usati in più galassie (v0.249.0) ----------
   Un quesito sta in un passo di un satellite: se il satellite è anche in altre galassie, salvando si sceglie come in E2b. Il gruppo che
   riceve la copia ha una copia del satellite con i passi scritti per intero e, al posto del quesito, un quesito nuovo (id con il suffisso
   della galassia o «gruppo») con la versione che gli spetta. Un caso clinico è scelto nei nodi della galassia (caso del satellite, caso
   dell'esame del pianeta): il gruppo che riceve la copia ha un caso nuovo nello stesso modulo e i suoi nodi puntano a quello. */
const sufDi=C=>(C.length===1?C[0]:'gruppo').slice(0,24);
function idNuovo(base,suf,max,usati){const taglia=(b,x)=>b.slice(0,max-x.length-1).replace(/-+$/,'')+'-'+x;let id=taglia(base,suf),k=2;while(usati.has(id))id=taglia(base,suf+(k++));return id;}
async function gruppi(G,ch){
 const cur=E().gal;if(ch.modo==='copia')return {C:[cur],nuovo:true};
 const Sg=[cur,...ch.sel],U=G.map(g=>g.id).filter(g=>!ch.sel.includes(g));if(!U.length)return null;
 let n={};{const {data,error}=await rpcN('dextera_admin_galassie_studenti',{p_galassie:[...Sg,...U]});if(!error&&data)n=data;}
 const somma=L=>L.reduce((a,g)=>a+(+n[g]||0),0);
 return somma(U)>somma(Sg)?{C:Sg,nuovo:true}:{C:U,nuovo:false}; // l'originale resta a chi ha più studenti
}
async function primaQC(row){
 if(H.V.tab!=='ed'||E().modo!=='dx'||!W)return true;
 const cur=E().gal,ritorna=()=>setTimeout(()=>document.querySelector('#sxform button[type=submit]')?.focus(),0),esc=x=>x;
 if(row.p_ambito==='domande'){
  const vecchio=row.prima,pv=String(vecchio.passo||''),sat=pv.replace(/\.\d+$/,'');
  if(!(W.p[cur]?.nodi||[]).some(n=>n.id===sat))return true;
  const G=galCon(sat);if(!G.length)return true;
  const ch=await chiedi(sat,{G,titolo:'Il quesito è in un satellite usato anche in altre galassie',frase:`Il satellite «${trovaNodo(sat)?.nome||sat}» di questo quesito si trova anche in:`});
  if(!ch){ritorna();return null;}
  const g=await gruppi(G,ch);if(!g)return true;
  const usati=new Set([...Object.keys(vistaDQ().Q||{}),...rowsOf().filter(r=>r.ambito==='domande').map(r=>r.id)]);
  const segs=row.p_id.split('.'),last=segs.pop(),qn=segs.concat(idNuovo(last,sufDi(g.C),40,new Set([...usati].map(k=>k.split('.').pop())))).join('.');
  const dc=g.nuovo?row.p_dati:vecchio,nv=pv.split('.').pop(),nd=String(dc.passo).split('.').pop();
  H.say('Creo la copia…');
  const map=await copia(sat,null,g.C,{passi:true,sost:{[row.p_id]:nd===nv?qn:null}});
  const {passo,...resto}=dc;
  {const {error}=await rpcN('dextera_admin_nodo_salva',{p_ambito:'domande',p_id:qn,p_tipo:'domanda',p_dati:{passo:map.get(sat)+'.'+nd,...clone(resto)},p_nuovo:true,p_tolto:false});if(error)throw error;}
  return !g.nuovo; // con la copia nuova il quesito di prima resta com'è
 }
 if(row.p_ambito==='casi'){
  const [mod,cid]=row.p_id.split('.'),usa=n=>n.caso===cid||n.esame?.caso===cid;
  if(!(W.p[cur]?.nodi||[]).some(usa))return true;
  const G=W.cat.filter(c=>c.id!==cur&&(W.p[c.id]?.nodi||[]).some(usa));if(!G.length)return true;
  const ch=await chiedi(row.p_id,{G,titolo:'Il caso clinico è usato anche in altre galassie',frase:'Questo caso clinico si trova anche in:'});
  if(!ch){ritorna();return null;}
  const g=await gruppi(G,ch);if(!g)return true;
  const usati=new Set([...vistaDQ().casi?.[mod]?.map?.(c=>c.id)||[],...rowsOf().filter(r=>r.ambito==='casi'&&r.id.startsWith(mod+'.')).map(r=>r.id.split('.')[1])]);
  const nid=idNuovo(cid,sufDi(g.C),20,usati);
  H.say('Creo la copia…');
  {const {error}=await rpcN('dextera_admin_nodo_salva',{p_ambito:'casi',p_id:mod+'.'+nid,p_tipo:'caso',p_dati:clone(g.nuovo?row.p_dati:row.prima),p_nuovo:true,p_tolto:false});if(error)throw error;}
  for(const gal of g.C)for(const n of (W.p[gal]?.nodi||[]).filter(usa)){
   const o=nodoP(n);if(o.caso===cid)o.caso=nid;if(o.esame?.caso===cid)o.esame={...o.esame,caso:nid};
   const {error}=await rpcN('dextera_admin_nodo_salva',{p_ambito:gal,p_id:n.id,p_tipo:n.tipo,p_dati:o,p_nuovo:false,p_tolto:false});if(error)throw error;}
  return !g.nuovo;
 }
 return true;
}
export function editorChange(t){
 if(t.id==='gxente'){E().ente=t.value;E().gal='';if(S())S().edit=null;loadEditor().then(()=>document.getElementById('gxente')?.focus());return true;}
 if(t.id!=='gxgal')return false;
 if(S()?.edit)S().edit=null;if(S()?.lg)S().lg=null;const e=E();e.gal=t.value;e.lvl='galassia';e.c='';e.p='';e.s='';e.sel='';
 if(corsoModo()){loadEditor().then(()=>document.getElementById('gxgal')?.focus());return true;}
 H.render();document.getElementById('gxgal')?.focus();extra();return true;
}
