/* Cambio di modulo e di tab, gestione dei clic su figura, pannello e barra in basso. */
import {traccia} from './eventi.js';
import {$,ding,toast} from './util.js';
import {app,S,save,saveGrp,head,touchStreak,bump,queue,itemOf} from './state.js';
import {buildFig,boneAt,slotAt,clearMarks,refreshMastery,resetZoom,zoomAt,showMuscle,muscleHtml,takePan,setView,focusItem,baseView,viewMenu,closeViewMenu,doubleTapZoom,showRepere} from './figure.js';
import {esc as escH} from './studia-testo.js';
import {renderExplore,showNc,selectBone} from './explore.js';
import {renderMenu,pkSecs,zoneTap,zoneClick,clearGhosts,startGame,nextQ,answerFind,answerMusc,answerBridge,answerFunc,answerNc,answerCase,bridgePrompt,casePanel} from './game.js';
import {placeAttempt,freeDrop} from './puzzle.js';
import {renderProg} from './progress.js';
import {renderSet} from './impostazioni.js';
import {renderSocial,loadSocial,setSocialOpen,setSocialNav} from './social.js';
import {renderPath,initPath,pathClick,pathChange,pathSubmit,cambiaGalassia} from './path.js';
import {panSync,puoiAprire,togglePannello,setPanHooks} from './pannello.js'; // v0.270.0: pannello delle galassie
import {renderShop,shopClick,setNegozioHooks} from './negozio.js'; // v0.270.0: negozio (scheda nascosta «shop»)
import {lessonTap,lessonClick,lessonSubmit,leaveZone,startPack,packMod,setPlayExit,startLeggi} from './lezione.js';
import {pkGet,pkScarica} from './pacchetti.js';
import {openHtmlGame} from './giocohtml.js';
import {openAcquisto} from './acquisti.js';
import {ambitoDi,MOTORI3D,MOTORI_GX} from './pacchetto.js';
import {startGioco,chiudiGioco,gxClick,setGxExit} from './giochi.js';
import {gymAmbito,atlasGrafici,lab3dVuoto,haAmbito,voci,quesitiGrafico,modelliAmbito} from './ambiti.js';
import {simGym} from './simulazioni.js';
import {startAmm} from './ammissione.js';
import {startSim} from './simulazione.js';
import {lavagna} from './lavagna.js';
import {showInstall,promptInstall,installNow} from './install.js';
import * as P from './percorso.js';
import {closeNotif,setNotifHooks,wireNotif,bell} from './notifiche.js';
import {openSat} from './path.js';
import {openFleet} from './social.js';
import {setMusicTab,closeMus,wireMusic} from './musica.js';
import {NOMI,dexImg,atlasCtx,corsiConAtlante,dexMorph,stopMorph,giochiOk,giochiAnatomia,dexBolla} from './dex.js';
// DexAtlante e DEX (v0.133.0): nomi dal punto unico (dex.js) e immagini di DEX (segnaposto finché mancano i disegni)
document.querySelectorAll('[data-nome]').forEach(e=>{e.textContent=NOMI[e.dataset.nome];});
document.querySelectorAll('[data-nome-label]').forEach(e=>{const t=NOMI[e.dataset.nomeLabel];e.setAttribute('aria-label',t);e.title=t;});
document.querySelectorAll('.dxslot').forEach(e=>{e.innerHTML=dexImg(e.dataset.dex,+e.dataset.px);});
$('asw').setAttribute('aria-label',NOMI.atlante+': vista 2D o 3D');
// pulsante di repere o muscolo scelto nella scheda dell'Atlante 2D: resta evidenziato (aria-pressed)
const pressChip=t=>{for(const b of document.querySelectorAll('#panel .mc[aria-pressed]'))b.setAttribute('aria-pressed',b===t?'true':'false');};

export function useMod(id){
 const MOD=app.MODS[id];if(!MOD)return;
 app.MOD=MOD;app.B=MOD.B;app.GR=MOD.GR;app.M=MOD.M;app.CASES=(MOD.CASES||[]).filter(x=>!x.ente);app.VB={x:0,y:0,w:MOD.W,h:MOD.H};app.G=null;app.sel=null;
 buildFig();setTab(app.tab);
}
// Scheda Atlante: atlante 2D (figura e scheda, l'ex Esplora) o atlante 3D, scelti con i due pulsanti in alto (#asw).
// L'atlante 3D è una pagina a sé (atlante/index.html) in un iframe: si carica la prima volta che si apre e resta in
// memoria, così passando da una scheda all'altra non si perde la vista. La scelta 2D/3D resta salvata (dextera-atlante).
const AV='dextera-atlante';
try{app.av=localStorage.getItem(AV)==='3d'?'3d':'2d';}catch(e){app.av='2d';}
function showAtlas(on){
 $('fig').hidden=$('pw').hidden=on;$('atlas').hidden=!on;
 if(on&&!$('atlas').firstChild)$('atlas').innerHTML=`<iframe src="atlante/index.html" title="${NOMI.atlante} 3D" allow="fullscreen"></iframe>`;
}
function setAv(v){app.av=v;try{localStorage.setItem(AV,v);}catch(e){}if(app.tab==='atlas')setTab('atlas');}
$('asw').addEventListener('click',e=>{const b=e.target.closest('[data-av]');if(b&&b.dataset.av!==app.av)setAv(b.dataset.av);});
// Giochi 3D: la partita si svolge nell'atlante, che rimanda qui ogni risposta per XP, serie e maestria.
let atlasReady=false,pending3d=null;
const atlasWin=()=>$('atlas').querySelector('iframe')?.contentWindow;
// casi clinici e nervi cranici stanno nei contenuti dell'app: viaggiano con il messaggio
// neurologia: le voci da toccare (tutto il corso o i satelliti di una zona della Palestra) viaggiano con il messaggio
// corso del corpo: con un satellite, ossa, reperi o muscoli dei suoi passi (sel) e il nome del satellite (lab)
const gameMsg=(set,neuro,sel,pk)=>({bm:1,type:'game',set,cases:((app.MODS.corpo&&app.MODS.corpo.CASES)||[]).filter(x=>!x.ente),nc:app.NC,neuro:neuro||[],sel:sel?.items||null,lab:sel?.lab||'',pk:pk||null});
/* gioco «trova3d» di un pacchetto (js/pacchetti.js): con le serie di sempre (ossa, muscoli, reperi) l'atlante gioca solo le strutture del
   pacchetto (sel, chiavi di maestria dei giochi 3D di sempre); con «modello» le parti del modello del pacchetto, che l'atlante legge dalla
   copia dei pacchetti sul telefono. A fine partita la coda dice «pacchetto» (pk). */
// ricomponi3d e ponte3d (v0.161.0): i giochi Ricomponi e Tendine-ponte dell'atlante, sulle ossa e sui muscoli scelti o sulle parti del modello
function play3dPk(m,a){
 const pk={id:m.id,act:a.id},sel=a.serie==='modello'?null:{items:a.strutture.map(id=>({id,key:''})),lab:a.titolo};
 app.av='3d';atlForce=true;setTab('atlas');
 const set=a.motore==='ricomponi3d'?'ricomponi':a.motore==='ponte3d'?'ponte':a.serie;
 const args=[set,null,sel,pk];
 if(atlasReady)atlasWin().postMessage(gameMsg(...args),location.origin);else pending3d=args;
}
// Laboratorio: DexAtlante con il modello a sé di un pacchetto (biologia, elettronica…), senza i pulsanti del corpo
function openLab(m){app.av='3d';atlForce=true;setTab('atlas');toAtlas({type:'lab',ambito:ambitoDi(m),k:'pk:'+m.id});}
function play3d(set,sat){
 const s=sat?P.satById(sat):null;
 const neuro=set==='neuro'?P.neuro3d(s?[s]:null):null;
 const sel=s&&P.T3D[set]?{items:P.corpo3d([s],set),lab:s.nome}:null;
 app.av='3d';atlForce=true;setTab('atlas'); // la partita si gioca anche se il corso aperto non ha l'atlante (stato vuoto)
 if(atlasReady)atlasWin().postMessage(gameMsg(set,neuro,sel),location.origin);else pending3d=[set,neuro,sel];
}
/* Figura in 3D dentro la lezione (v0.111.0): al posto della figura 2D il modello dell'atlante (in modo «mini», senza barra né scheda)
   con la struttura della scheda; la scheda della lezione resta sotto (a destra sul computer). Lo chiede lezione.js con l'evento
   dextera-3d {on, id, ref}; si spegne cambiando scheda. */
let pendingShow=null;
const toAtlas=m=>{if(atlasReady)atlasWin()?.postMessage({bm:1,...m},location.origin);else pendingShow=m;};
function lesson3d(d){
 const on=!!(d&&d.on),was=document.body.classList.contains('l3d');
 if(!on&&!was)return;
 document.body.classList.toggle('l3d',on);$('fig').hidden=on;$('atlas').hidden=!on;
 if(on){if(!$('atlas').firstChild)$('atlas').innerHTML='<iframe src="atlante/index.html" title="Modello 3D della struttura" allow="fullscreen"></iframe>';
  toAtlas({type:'show',id:d.id||'',ref:d.ref||'',mini:true});}
 else toAtlas({type:'mini',on:false});
}
window.addEventListener('dextera-3d',e=>lesson3d(e.detail));
// attività di un pacchetto, dalla Palestra o dal blocco «🎮 Attività» del satellite (v0.254.0: evento «dextera-pk» da path.js, si gioca nella Palestra)
function giocaPk(pk,act,sat=null){
 const g=pkGet(pk,act);if(!g||!g.a){toast('Questa attività non c\'è in questa versione dell\'app.');return;}
 // giochi del percorso LUISS (giochi.js, v0.263.0): dal satellite si torna al satellite
 if(MOTORI_GX.includes(g.a.motore)){if(app.tab!=='play')setTab('play');if(!startGioco(g.m,g.a,{sat}))toast('Questo gioco non ha niente da giocare in questa versione dell\'app.');return;}
 if(g.a.motore==='html'){openHtmlGame(g.m,g.a);return;}
 if(MOTORI3D.includes(g.a.motore)){play3dPk(g.m,g.a);return;}
 if(app.tab!=='play')setTab('play');
 const md=packMod(pk,act);if(md&&app.MODS[md]&&app.MOD.id!==md)useMod(md);
 if(!startPack(pk,act))toast('Questo gioco non ha niente da giocare in questa versione dell\'app.');
}
window.addEventListener('dextera-pk',e=>giocaPk(e.detail.pk,e.detail.act,e.detail.sat||null));
setGxExit(sat=>{if(sat)openSat(sat);else setTab('play');});
// Atlante 2D: «🧊 Vedi sul 3D» di una struttura apre l'atlante 3D intero su di lei
window.addEventListener('dextera-atlante3d',e=>{syn3=atlasCtx()?.c.id||'';app.av='3d';try{localStorage.setItem(AV,'3d');}catch(x){}setTab('atlas');toAtlas({type:'show',id:e.detail.id||'',ref:e.detail.ref||'',mini:false});});
window.addEventListener('message',e=>{
 const d=e.data;if(e.origin!==location.origin||!d||!d.bm||e.source!==atlasWin())return;
 if(d.type==='ready'){atlasReady=true;if(pending3d){atlasWin().postMessage(gameMsg(...pending3d),location.origin);pending3d=null;}if(pendingShow){atlasWin().postMessage({bm:1,...pendingShow},location.origin);pendingShow=null;}}
 else if(d.type==='res'){touchStreak();traccia({verbo:'risposto',attivita:'3d',oggetto:d.key||null,risultato:{giusta:!!d.ok,serie:d.set||null}}); // v0.237.0
  ding(d.ok);if(d.ok){S.xp+=10;S.ok++;bump(d.key,1);}else{S.ko++;bump(d.key,-1);}save();head();}
 else if(d.type==='end'){if(d.done)S.xp+=20;queue.add({module:d.pk?'pacchetto':'3d',mode:d.pk?String(d.pk).slice(0,30):d.set,score:d.score|0,total:d.total|0,xp:d.gain|0});save();head();}
 // l'atlante chiede il modello di un pacchetto che non ha ancora sul telefono: lo scarica l'app (l'atlante non chiama Supabase, CSP)
 else if(d.type==='pkneed')pkScarica(String(d.id||'')).then(ok=>atlasWin()?.postMessage({bm:1,type:'pkready',id:d.id,ok},location.origin));
 else if(d.type==='menu')setTab('play');
});
/* DexAtlante (v0.133.0): i contenuti seguono il corso aperto (P.corso(), il sistema scelto nell'Universo; atlasCtx() in dex.js).
   A ogni apertura la figura 2D passa al modulo del corso se quella aperta non è sua, e i pulsanti dei moduli mostrano solo i suoi;
   l'atlante 3D apre l'apparato del corso (encefalo, cuore e vasi, polmoni; per il corpo la vista iniziale) quando il corso cambia.
   Un corso senza contenuti dell'atlante (corsi a quiz) ha lo stato vuoto. atlForce: richiesta esplicita (partita 3D della Palestra,
   voce della maestria del Profilo), vale finché si resta nella scheda. syn3: corso per cui l'atlante 3D è già stato preparato.
   Palestra (v0.136.0): la regola è per galassia (SENZA_GIOCHI in dex.js: UCBM e LUISS, test d'ammissione): lì la Palestra dice che non ha
   giochi (gymEmpty); nelle altre galassie tutti i giochi, qualunque sistema sia aperto. Allenamenti già aperti (zone, sfide della Flotta) restano.
   Metamorfosi (DEX fase 2): entrando in DexAtlante con un corso nuovo DEX prende per un attimo la forma del sistema (dexMorph in dex.js). */
let atlForce=false,syn3='',morphed='';
function gymEmpty(){
 // corsi senza anatomia con grafici, formule o pacchetti dei loro ambiti (LUISS, v0.160.0): la Palestra di quegli ambiti (ambiti.js)
 {const c=P.ready()?P.corso():null;if(c&&haAmbito(c)){gymAmbito(c);return;}}
 const pk=pkSecs('2D',true)+pkSecs('quiz',true);
 const cat=P.percorsiCat(),gal=cat.find(g=>g.id===P.percorsoId())?.nome||'',ok=cat.filter(g=>g.ok&&giochiAnatomia(g.id)).map(g=>'«'+escH(g.nome)+'»');
 const el=L=>L.length<2?L.join(''):L.slice(0,-1).join(', ')+' e '+L[L.length-1];
 $('panel').innerHTML=`<div class="atl dxvuoto"><div class="ahd">${dexImg('naturale',64)}<div><div class="kick">Palestra</div><h2>Niente giochi in questa galassia</h2></div></div>${dexBolla('vuoto_palestra')}
  <p>Al momento la Palestra non ha giochi per la galassia <b>«${escH(gal)}»</b>: si studia con le domande della Galassia.</p>`+
  (ok.length?`<p class="mut">I giochi della Palestra sono di anatomia: li trovi ${ok.length<2?'nella galassia':'nelle galassie'} ${el(ok)}.</p>`:'')+
  `<button class="btn wide" data-go="path">🪐 Vai alla Galassia</button>`+
  // pacchetti del gestionale scritti per un sistema di questa galassia (dove.corsi): quiz e casi, senza figura (v0.154.0)
  (pk?`<div class="gym pkgym">${pk}</div>`:'')+(()=>{const sg=simGym(P.ready()?P.corso():null);return sg?`<div class="gym">${sg}</div>`:'';})()+'</div>'; // v0.280.0: simulazioni anche qui (UCBM)
}
// fine di un allenamento della Palestra: il menu dei giochi, o la Palestra senza giochi nelle galassie dei test d'ammissione
setPlayExit(()=>{if(giochiOk())renderMenu();else setTab('play');});
function atlasEmpty(x){
 const C=corsiConAtlante(),gal=P.percorsiCat().find(g=>g.id===P.percorsoId())?.nome||'';
 const el=L=>L.length<2?L.join(''):L.slice(0,-1).join(', ')+' e '+L[L.length-1],n=escH(x.c.nome);
 $('panel').innerHTML=`<div class="atl dxvuoto"><div class="ahd">${dexImg('naturale',64)}<div><div class="kick">${escH(NOMI.atlante)} · ${escH(NOMI.atlanteSotto)}</div><h2>Niente da esplorare per ${n}</h2></div></div>${dexBolla('vuoto_atlante')}
  <p>Il sistema che stai studiando, <b>${n}</b>, non ha figure né modelli nell'atlante: si studia con le domande della Galassia.</p>`+
  (C.length?`<p class="mut">In questa galassia l'atlante c'è per ${escH(el(C.map(c=>c.nome)))}. Apri uno di questi sistemi nella Galassia e ${escH(NOMI.atlante)} mostrerà le sue strutture.</p>`
   :`<p class="mut">La galassia «${escH(gal)}» non ha sistemi di anatomia.</p>`)+
  `<button class="btn wide" data-go="path">🪐 Vai alla Galassia</button></div>`;
}
// corso cambiato con DexAtlante aperto, o con la Palestra sul menu (non durante una partita o un allenamento)
window.addEventListener('dextera-corso',()=>{if(app.tab==='atlas')setTab('atlas');else if(app.tab==='play'&&!app.G&&app.L?.tab!=='play')setTab('play');});
/* Schede: Percorso (path), Palestra (play, l'ex Gioca), Atlante (atlas: 2D o 3D, DexAtlante), Flotta (soc, l'ex Amici).
   Il Profilo (prog) non ha una scheda: si apre toccando la foto in alto (#me). */
export function setTab(t){
 if((t==='play'||t==='atlas')&&P.nessunaGalassia())t='path'; // v0.192.0: l'ente non apre nessuna galassia: resta l'invito ad accedere e la vetrina
 stopMorph();lesson3d({on:false});chiudiGioco();lavagna(null); // un gioco (giochi.js) si chiude cambiando scheda o toccando di nuovo la Palestra
 if(t!=='play'&&app.L?.tab==='play')leaveZone(); // allenamento della Palestra lasciato a metà: si chiude (torna la lezione messa da parte)
 if(t!=='atlas')atlForce=false;
 const atl=t==='atlas',ax=atl&&!atlForce?atlasCtx():null;
 const gymNo=t==='play'&&app.L?.tab!=='play'&&!giochiOk(); // la Palestra con un allenamento aperto non cambia
 // corso senza anatomia con l'atlante dei grafici (LUISS, v0.160.0): DexAtlante mostra grafici e formule (2D) o il Laboratorio (3D)
 const gatl=atl&&!!ax&&!ax.mods.length&&P.senzaCorpo(ax.c)&&voci(ax.c).length>0;
 const empty=gymNo||!!ax&&!ax.mods.length&&!gatl;
 // DexAtlante 2D: figura sul modulo del corso (useMod ridisegna e torna qui)
 if(atl&&ax&&!empty&&!gatl&&app.av==='2d'&&!ax.mods.includes(app.MOD?.id)){app.tab=t;useMod(ax.mods[0]);return;}
 $('fig').querySelectorAll('[data-mm]').forEach(b=>{b.hidden=atl&&!!ax&&!empty&&!ax.mods.includes(b.dataset.mm)&&b.dataset.mm!==app.MOD.id;});
 app.tab=t;if(t!=='path')panSync();document.body.classList.toggle('pg',t==='prog'||t==='set'||t==='shop'||t==='soc'||(t==='path'&&!app.L)||empty); // percorso (fuori dalla lezione), profilo, flotta, DexAtlante e Palestra senza contenuti: tutto lo schermo, senza figura
 document.querySelectorAll('body>nav button').forEach(b=>{b.classList.toggle('on',b.dataset.t===t);b.setAttribute('aria-selected',b.dataset.t===t);});
 if(t!=='prog'&&t!=='set'&&t!=='shop')$('pw').setAttribute('aria-labelledby','tab-'+t);
 $('me').classList.toggle('on',t==='prog');$('set').classList.toggle('on',t==='set');$('set').setAttribute('aria-expanded',String(t==='set'));closeNotif(false);closeMus(false);setMusicTab(t);
 $('asw').hidden=t!=='atlas'||empty;$('asw').querySelectorAll('[data-av]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.av===app.av));
 if(empty){showAtlas(false);app.G=null;clearGhosts();clearMarks();if(gymNo)gymEmpty();else atlasEmpty(ax);return;}
 {const sm=$('aswh').querySelector('small');if(sm)sm.textContent=gatl?'grafici e formule':NOMI.atlanteSotto;} // sottotitolo dell'interruttore 2D/3D
 if(gatl){showAtlas(false);app.G=null;clearGhosts();clearMarks();
  if(app.av==='3d'){const M=modelliAmbito(ax.c);if(M.length){showAtlas(true);toAtlas({type:'lab',ambito:ambitoDi(M[0]),k:'pk:'+M[0].id,fisso:true});}else lab3dVuoto(ax.c);}
  else atlasGrafici(ax.c);return;}
 if(atl&&ax&&ax.forma&&morphed!==ax.c.id){morphed=ax.c.id;dexMorph($('aswh').querySelector('.dxslot'),ax.forma,{px:30});}
 const a3=t==='atlas'&&app.av==='3d';showAtlas(a3);
 if(a3&&ax&&syn3!==ax.c.id){syn3=ax.c.id;toAtlas({type:'corso',sys:ax.d3,corso:ax.c.id});} // atlante 3D sull'apparato del corso
 if(a3)return;
 clearGhosts();clearMarks();baseView();resetZoom(false);refreshMastery();({path:renderPath,atlas:renderExplore,play:renderMenu,prog:renderProg,set:renderSet,shop:renderShop,soc:renderSocial})[t]();if(t==='soc')loadSocial();
}
$('me').addEventListener('click',()=>setTab('prog'));
// ⚙️ in alto: Impostazioni e aiuto (impostazioni.js); toccato di nuovo torna al Percorso
$('set').addEventListener('click',()=>setTab(app.tab==='set'?'path':'set'));
// campanella in alto: tendina delle notifiche (notifiche.js), si apre e si chiude con la campanella
setNotifHooks({setTab,openSat,openFleet});wireNotif();bell();wireMusic();
setSocialOpen(()=>app.tab==='soc');
/* Freccia sul bordo della scheda sotto la figura: la abbassa (resta una striscia con l'inizio del testo, la figura si allarga)
   e la rialza. La scelta resta salvata (dextera-fold). */
const FOLD='dextera-fold';
function setFold(f){$('pw').classList.toggle('fold',f);const t=f?'Rialza la scheda':'Abbassa la scheda';$('fold').title=t;$('fold').setAttribute('aria-label',t);try{localStorage.setItem(FOLD,f?'1':'');}catch(e){}}
try{setFold(!!localStorage.getItem(FOLD));}catch(e){setFold(false);}
$('fold').addEventListener('click',()=>setFold(!$('pw').classList.contains('fold')));
document.addEventListener('click',e=>{if(!e.target.closest('#vmenu,[data-mm]'))closeViewMenu();});
// v0.270.0: toccato di nuovo quando si è già nella galassia (e nessuna finestra è aperta), «🪐 Galassia» apre il pannello delle galassie
document.querySelector('body>nav').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(b.dataset.t==='path'&&puoiAprire()){togglePannello(b);return;}
 setTab(b.dataset.t);});
$('fig').addEventListener('click',e=>{
 const zb=e.target.closest('.zc button');
 if(zb){const k=zb.dataset.z,VB=app.VB;if(k==='reset')resetZoom(true);else zoomAt(k==='in'?1.5:1/1.5,VB.x+VB.w/2,VB.y+VB.h/2);return;}
 // menu Corpo / Cervello: si apre con il pulsante del modulo, la voce scelta cambia modulo e vista
 const mmb=e.target.closest('[data-mm]');if(mmb){viewMenu(mmb.dataset.mm,mmb);return;}
 const vm=e.target.closest('[data-vm]');
 if(vm){closeViewMenu();const [id,v]=vm.dataset.vm.split(':');
  if(id!==app.MOD.id){app.bases[id]=v;saveGrp();useMod(id);return;}
  setView(v);if(!(app.tab==='play'&&app.G&&app.G.focus))resetZoom(true);
  if(app.tab==='atlas'&&app.sel)selectBone(app.sel);
  // in gioco, con la figura ingrandita su una zona, la si ritrova anche nell'altra vista (la mano dorsale è speculare)
  else if(app.tab==='play'&&app.G&&app.G.focus)setTimeout(()=>focusItem(app.G.focus,(app.G.mode==='puzzle'||app.G.mode==='build')?10:14,true),30);return;}
 if(e.target.closest('#vmenu'))return;
 closeViewMenu();
 // singole o gruppi: cambia le voci dei giochi, quindi la partita in corso ricomincia dal menu
 if(e.target.closest('[data-fg]')){app.grp=!app.grp;saveGrp();const t=app.tab;buildFig();setTab(t);return;}
 if(e.target.closest('.tbar'))return;
 if(takePan())return;
 // Doppio tocco: ingrandisce il punto (o torna alla vista intera). Il tocco singolo vale dopo DBL ms senza un secondo tocco
 // vicino, così chi vuole ingrandire durante un gioco non risponde per sbaglio.
 const x=e.clientX,y=e.clientY,now=Date.now();
 if(tap&&now-tap.t<DBL&&Math.hypot(x-tap.x,y-tap.y)<40){clearTimeout(tap.timer);tap=null;doubleTapZoom(x,y);return;}
 if(tap)clearTimeout(tap.timer);
 tap={t:now,x,y,timer:setTimeout(()=>{tap=null;tapAt(x,y);},DBL)};
});
const DBL=260;let tap=null;
function tapAt(x,y){
 // sid: struttura singola toccata; con i gruppi la voce è il suo gruppo
 if(app.tab==='play'&&app.G&&app.G.mode==='build'){if(app.G.sel)freeDrop(x,y);return;} // Componi: si mette il pezzo scelto dove si tocca
 const G=app.G,g=app.tab==='play'&&G&&G.mode==='puzzle'&&G.sel?slotAt(x,y,G.sel):boneAt(x,y);if(!g)return;const sid=g.dataset.id;
 // lezione del percorso o allenamento per zone della Palestra (app.L.tab='play'): sempre la struttura singola
 if(app.L&&(app.L.tab||'path')===app.tab)lessonTap(sid);
 else if(app.tab==='atlas')selectBone(itemOf(sid));
 else if(app.tab==='play'&&G){
  if(G.mode==='puzzle')placeAttempt(itemOf(sid));
  else if(G.cur&&G.cur.t==='find')answerFind(sid);
  else if(G.cur&&G.cur.t==='bridge')answerBridge(sid);
 }
 else if(app.tab==='play'&&!G)zoneTap(sid); // fuori dai giochi: il foglio della zona di quell'osso
}
$('panel').addEventListener('click',e=>{
 if(app.tab==='path'){pathClick(e);return;} // scheda Percorso e lezioni: path.js e lezione.js
 if(app.tab==='shop'){shopClick(e);return;} // v0.270.0: negozio
 if(app.tab==='play'&&app.GX){gxClick(e);return;} // giochi del percorso LUISS (giochi.js)
 if(app.tab==='play'&&app.L?.tab==='play'){if(!e.target.closest('form'))lessonClick(e);return;} // allenamento per zone
 const zb=e.target.closest('[data-z]');if(zb&&app.tab==='play'){zoneClick(zb);return;}
 const t=e.target.closest('button,.row');if(!t)return;
 const G=app.G;
 // corsi senza anatomia (ambiti.js): voce dell'atlante dei grafici, «Leggi il grafico», dal 3D vuoto ai grafici
 if(t.dataset.gvoce){atlasGrafici(P.corso(),t.dataset.gvoce);return;}
 // v0.280.0: simulazioni della Palestra (simulazioni.js): si giocano nella scheda Galassia, come dalla mappa
 if(t.dataset.sim){const [k,id]=t.dataset.sim.split(/:(.*)/);if(!(k==='amm'?startAmm(id):startSim(id||null))){toast('La prova non è ancora disponibile.');return;}setTab('path');return;}
 if(t.dataset.mode==='leggi'){if(!startLeggi(quesitiGrafico(P.corso())))toast('Nessun quesito con un grafico in questo corso.');return;}
 if(t.dataset.av3){setAv(t.dataset.av3);return;}
 if(t.dataset.go&&t.classList.contains('mode')){app.av='2d';setTab(t.dataset.go);return;}
 if(t.classList.contains('mc')&&t.dataset.sb){selectBone(t.dataset.sb);focusItem(t.dataset.sb,20);}
 else if(t.classList.contains('v3'))window.dispatchEvent(new CustomEvent('dextera-atlante3d',{detail:{id:t.dataset.id}}));
 else if(t.classList.contains('mc')&&t.dataset.rp){pressChip(t);const r=app.LEZ.reperi[t.dataset.rp];const ok=showRepere(t.dataset.rp,r.n,r.o);$('mdet').innerHTML=`<div class="md"><b>📍 ${escH(r.n)}</b>${r.l?` <i class="mut">${escH(r.l)}</i>`:''}<br>${escH(r.d)}</div><button class="btn alt v3 wide" data-id="${escH(t.dataset.rp)}">🧊 Vedi il repere sul 3D</button>`+(ok?'':'<p class="mut">Questo repere non si vede in nessuna vista del 2D.</p>');$('mdet').scrollIntoView({block:'nearest'});}
 else if(t.classList.contains('mc')){pressChip(t);const m=app.M.find(x=>x.id===t.dataset.m);const ok=showMuscle(m);$('mdet').innerHTML=muscleHtml(m)+(app.MOD.id==='corpo'?`<button class="btn alt v3 wide" data-id="${escH(m.id)}">🧊 Vedi il muscolo sul 3D</button>`:'')+(ok?'':'<p class="mut">Da questa vista i punti di attacco non si vedono: prova l\'altra vista.</p>');}
 else if(t.classList.contains('mode')&&t.dataset.mode==='pklab'){const g=pkGet(t.dataset.pk,'');if(g)openLab(g.m);}
 else if(t.classList.contains('mode')&&t.dataset.mode==='pk')giocaPk(t.dataset.pk,t.dataset.act);
 else if(t.classList.contains('mode')&&t.dataset.mode==='pkchiuso'&&t.dataset.off)openAcquisto(t.dataset.off,t.dataset.pt||'');
 else if(t.classList.contains('mode')&&t.dataset.mode==='pkchiuso')toast(`🔒 Fa parte di «${t.dataset.pr||'un prodotto'}»: per giocarlo serve un accesso. Chiedilo all'autore dell'app.`);
 else if(t.classList.contains('mode')){const m=t.dataset.mode;if(m.startsWith('3d-'))play3d(m.slice(3),t.dataset.sat);else startGame(m);}
 else if(t.classList.contains('opt')&&G&&G.cur.t==='musc')answerMusc(t.dataset.id);
 else if(t.classList.contains('opt')&&G&&G.cur.t==='func')answerFunc(t.dataset.id);
 else if(t.classList.contains('opt')&&G&&G.cur.t==='nc')answerNc(t.dataset.k);
 else if(t.classList.contains('act')){const a=t.dataset.act;if(a==='ncl')showNc();else if(a==='inst')installNow();else if(a==='insthelp')showInstall();else if(a==='prompt')promptInstall();else if(app.tab==='set')renderSet();else renderExplore();}
 else if(t.classList.contains('opt')&&G&&G.cur.t==='case')answerCase(t.dataset.o);
 else if(t.classList.contains('more')&&G&&G.cur.t==='case'){G.cur.clues++;casePanel();}
 else if(t.classList.contains('undo')&&G&&G.cur.t==='bridge'){G.cur.step=0;G.cur.first=null;clearMarks();bridgePrompt();}
 else if(t.classList.contains('next'))nextQ();
 else if(t.classList.contains('again'))startGame(G.mode);
 else if(t.classList.contains('menu'))renderMenu();
 else if(t.classList.contains('row')&&(()=>{const ax=atlasCtx();return ax&&!ax.mods.length;})()){app.av='2d';setTab('atlas');} // v0.169.0 (deciso dall'autore): sistema aperto senza atlante → la schermata «Niente da esplorare» (o grafici e formule)
 else if(t.classList.contains('row')){app.av='2d';atlForce=true;if(t.dataset.mod&&t.dataset.mod!==app.MOD.id){app.tab='atlas';useMod(t.dataset.mod);}setTab('atlas');selectBone(t.dataset.id);}
 else if(t.dataset.go){if(t.dataset.go==='atlas')app.av='2d';setTab(t.dataset.go);}
});
// scheda Percorso: scelta dell'obiettivo del giorno e risposte scritte delle lezioni
$('panel').addEventListener('change',e=>{if(app.tab==='path')pathChange(e);});
// mappa del percorso: i corpi celesti (link SVG con role=button) si aprono anche con Invio e Spazio
$('panel').addEventListener('keydown',e=>{const a=(e.key==='Enter'||e.key===' ')&&e.target.closest?.('svg a[role=button]');if(a){e.preventDefault();a.dispatchEvent(new MouseEvent('click',{bubbles:true}));}});
$('panel').addEventListener('submit',e=>{if(app.tab==='path')pathSubmit(e);else if(app.tab==='play'&&app.L?.tab==='play')lessonSubmit(e);});
initPath({useMod,setTab,play3d});
setPanHooks({setTab,cambia:id=>{if(app.tab!=='path')setTab('path');cambiaGalassia(id);}});setNegozioHooks({setTab});
setSocialNav({useMod,setTab}); // sfide d'equipaggio: si giocano nella Palestra e si torna alla Flotta
