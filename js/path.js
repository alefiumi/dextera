/* Scheda Percorso (fase 1, sezioni 4 e 7 della specifica): «Continua» in cima, mappa universo → sistema → pianeta → satellite
   con le briciole di pane e l'interruttore Mappa / Elenco, i 6 passi del satellite, obiettivo del giorno e serie.
   La mappa è un SVG leggero: orbite ferme, movimento solo come animazione d'ingresso, ogni corpo celeste si tocca su almeno 44 pt.
   Le regole stanno in percorso.js, la lezione in lezione.js. Scelte dell'interfaccia in 'dextera-percorso-ui'. */
import {dexImg,NOMI,dexGuida,morphGuida,stopMorph,FORMA_PIANETA,dexBolla,dexPosa,dexDialogo,dexRamo,dexIngresso} from './dex.js';
import {ingressoVisto,segnaIngresso} from './dex-anim.js';
import {trovaRamo,segnaRamo} from './dex-rami.js';
import {ramiPubblicati,aggiornaContestoBattute} from './dex-battute.js';
import {tourOpen} from './guida.js';
import * as V from './dex-voce.js'; // DEX statico (Fase 1): segnaposto finché mancano i disegni
import {$,toast,ding} from './util.js';
import {account,online} from './account.js';
import {app,S,save,head} from './state.js';
import * as P from './percorso.js';
import {startLesson,startReview,startExam,renderLesson,lessonClick,lessonSubmit,setLessonExit,nomeStruttura} from './lezione.js';
import {startSim,simInfo,setSimExit} from './simulazione.js';
import {traccia} from './eventi.js';
import {startAmm,prove,ultima,setAmmExit,LINK_UFFICIALE} from './ammissione.js';
import * as ST from './studia.js';
import {prezzoHtml,openAcquisto} from './acquisti.js'; // v0.217.0: prezzi e acquisto (sistemi a pagamento a parte)
import {vetrinaHtml,vetrinaAzione} from './vetrina.js'; // v0.270.0: vetrina in un modulo a sé (pannello, negozio)
import {apriPannello,pannelloAperto,panSync} from './pannello.js'; // v0.270.0: pannello delle galassie
import {offerteCorso,loadSblocchi} from './sblocchi.js'; // v0.226.0: sistemi a pagamento a parte
import {lezioniDi,fase,apreTxt,quandoTxt,scaricaIcs,loadCalendario,ora} from './calendario.js'; // v0.228.0: lezioni dal vivo e sblocco per data
import {wireMap,zoomBar,forgetMap} from './mapnav.js';
import {usaFonte,sym,symIcon,lines,svgText,planetBody,glowTxt,sun,shortTxt,hash,rnd,onEll,ell,galaxy,moons,WIDEQ,wide,mapFocus,ubox,setUbox,universeSvg,systemSvg,planetSvg,sbox,setSbox,dispMappa} from './mappa-disegno.js'; // v0.242.0: disegno della mappa in comune con il gestionale
import {pkGet} from './pacchetti.js'; // v0.254.0: blocco «🎮 Attività» del satellite
import {openCarosello} from './carosello.js'; // v0.229.0: «Leggi e guarda» a schede
import {interruttori,segnaMente} from './mente.js'; // v0.274.0: «Ricostruisci a mente»
import {scegliRitmo} from './ritmo.js'; // v0.277.0: giorni e ora di studio (senza docente)
import {GIORNI,GIORNI_N,attiva as ritmoAttivo,prossimoPromemoria,contaSettimana,sceltaTesto,giornoSett,isoGiorno} from './ritmo-logica.js';
import {videoInfo,refreshVideo,videoFresco} from './video.js'; // v0.231.0: video delle schede (id di YouTube dal server)
import {reelInfo,refreshReel,reelFresco,openReel,setReelChange} from './reel.js'; // v0.232.0: reel verticali della galassia

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/**
 * Chiave di localStorage delle scelte dell'interfaccia del Percorso: ui = {lvl: universo|sistema|pianeta|satellite, p: pianeta,
 * s: satellite, mode: mappa|elenco, c: corso aperto, arr: corso «in arrivo» aperto, lock: sistema a pagamento mostrato}.
 */
const UK='dextera-percorso-ui';
/**
 * @param {number} n giorni della serie.
 * @returns {string} «1 giorno di fila» / «N giorni di fila».
 */
export const giorni=n=>(n||0)===1?'1 giorno di fila':`${n||0} giorni di fila`;
let ui={lvl:'sistema',p:'',s:'',mode:'mappa',c:''};
try{ui={...ui,...JSON.parse(localStorage.getItem(UK)||'{}')};}catch(e){}
P.setCorso(ui.c); // corso aperto (ui.c, '' = quello del percorso pubblicato)
export {sym};
// fonte del disegno della mappa (mappa-disegno.js): percorso.js con il calendario e le scelte di «Cosa studi?»
usaFonte({__proto__:P,apreTxt:(t,s)=>P.quandoApre(t,s),mieiCorsi:()=>S.studio?.corsi?.length,arr:()=>ui.arr,mappaCorsi:()=>app.MAPPA.corsi});
/**
 * Salva ui in localStorage «dextera-percorso-ui» (errori ignorati).
 */
const keep=()=>{try{localStorage.setItem(UK,JSON.stringify(ui));}catch(e){}};
let hooks={useMod:()=>{},setTab:()=>{},play3d:()=>{}};
// ui.js passa useMod e setTab (niente import circolari)
/**
 * Collega il Percorso a ui.js e imposta le uscite di lezioni, simulazione UCBM e prove LUISS (aprono il satellite indicato e la scheda path).
 * @param {{useMod:Function, setTab:Function, play3d:Function}} h agganci di ui.js. Scrive ui in «dextera-percorso-ui» quando apre un satellite.
 * @returns {void}
 */
export function initPath(h){
 hooks=h;
 setLessonExit((mod,go)=>{
  if(mod){hooks.useMod(mod);return;}
  if(go){ui.lvl='satellite';ui.s=go.sat.id;keep();}
  hooks.setTab('path');
 });
 // dal risultato della simulazione UCBM: «Studia …» apre il satellite
 setSimExit(sat=>{if(sat){ui.lvl='satellite';ui.s=sat.id;ui.c=P.corsoNav(sat).id;P.setCorso(ui.c);keep();}hooks.setTab('path');});
 // dal resoconto di una prova LUISS: «Studia …» apre il satellite
 setAmmExit(sat=>{if(sat){ui.lvl='satellite';ui.s=sat.id;ui.c=P.corsoNav(sat).id;P.setCorso(ui.c);keep();}hooks.setTab('path');});
}

// apre un satellite nella scheda Percorso (dal foglio della zona della Palestra)
/**
 * @param {string} id id del satellite. Effetti: ui e «dextera-percorso-ui», hooks.setTab('path') (ridisegno).
 * @returns {void}
 */
export function openSat(id){ui.lvl='satellite';ui.s=id;keep();hooks.setTab('path');}

const PROB={ossa:'Riconoscerle sulla figura',reperi:'Riconoscerli e trovare il loro osso',muscoli:'Riconoscerli',connessioni:'Da dove partono e dove arrivano',funzione:'Cosa fanno',progetto:'Il caso clinico della regione'};
// passi del corso di neurologia
const PROBN={strutture:'Riconoscerle e sapere che cosa sono',dove:'Dove si trovano',funzione:'Che cosa fanno',lesione:'Che cosa succede se si danneggiano',connessioni:'Con che cosa sono collegate',progetto:'Il caso clinico'};
const neuroC=c=>c.modulo==='cervello';
// passi dei corsi di cuore e vasi e del respiratorio (fase 6)
const PROBT={strutture:'Riconoscerle sulla figura',descrizione:'Riconoscerle da come sono fatte e da cosa fanno',progetto:'Il caso clinico'};
// passi del test d'ingresso UCBM (fase 6)
const PROBQ={concetti:'Le idee chiave: prima una spiegazione, poi le domande',applicazione:'Problemi ed esercizi, anche con i calcoli',test:'Quesiti misti come quelli del test, con il tempo'};
// passi dei corsi a quiz del percorso MCB (Patologia e clinica…)
const PROBM={concetti:'Le idee chiave: prima una spiegazione, poi le domande',applicazione:'Casi pratici del massaggiatore',test:'Quesiti come quelli dell\'esame, con il tempo'};
// passi della galassia «Test di ammissione LUISS»
const PROBL={concetti:'La regola con un esempio svolto, poi le domande',applicazione:'Esercizi con la spiegazione dopo ogni risposta',test:'Quesiti come nel test, con il tempo'};
/**
 * @param {Object} c corso (sistema).
 * @returns {Object<string,string>} descrizioni dei tipi di passo adatte al corso (UCBM, LUISS, quiz MCB, neurologia, cuore/polmoni, corpo).
 */
const probOf=c=>P.isUcbm(c)?PROBQ:P.stileLuiss(c)?PROBL:P.isQuizC(c)?PROBM:c.modulo==='cervello'?PROBN:c.modulo==='cuore'||c.modulo==='polmoni'?PROBT:PROB;
const ICO={corpo:'🦴',cervello:'🧠',cuore:'🫀',polmoni:'🫁'};
/**
 * @param {Object} [c] corso.
 * @returns {string} emoji del modulo del corso (🎓 di ripiego).
 */
export const icoOf=c=>ICO[c?.modulo]||'🎓';
// test UCBM: riquadro della simulazione (sempre aperta) e materie ancora in arrivo, nel sistema del corso
/**
 * @param {Object} C corso aperto.
 * @returns {string} HTML dei riquadri della simulazione UCBM e delle materie in arrivo ('' fuori da UCBM).
 */
function simCard(C){
 if(!P.isUcbm(C))return '';
 const I=simInfo(),arr=P.pianetiArrivo(C),u=S.ucbm?.sim||[],last=u.at(-1);
 const ar=arr.length?`<div class="card info arrivo"><div class="kick">In arrivo</div><p class="mut">${esc(arr.map(p=>p.nome).join(' e '))}: le domande si stanno scrivendo. Il programma:</p>${arr.map(p=>`<details><summary><b>${esc(p.nome)}</b> · ${p.satelliti.length} argomenti</summary><ul>${p.satelliti.map(s=>`<li><b>${esc(s.nome)}</b>${s.programma?`: ${esc(s.programma)}`:''}</li>`).join('')}</ul></details>`).join('')}</div>`:'';
 if(!I||!I.n)return ar;
 const mm=Math.round(I.sec/60);
 return `<div class="card info exam"><div class="kick">Simulazione del test</div><h2>Prova come il giorno del test</h2>
  <p class="mut">${I.n} domande a scelta tra 5, circa ${mm} minuti, +1 / −0,2 / 0.${I.parziale?' Parziale: solo le materie pronte, con il tempo in proporzione.':''} Sempre aperta: non serve aver finito i pianeti.</p>
  ${last?`<p class="pn">Ultima: ${String(last.pt).replace('.',',')} punti su ${last.n} (${esc(P.itDate(last.d))})</p>`:''}
  <button class="btn" data-p="sim">Inizia la simulazione</button></div>`+ar;
}
// galassia LUISS: prove intere (Test di partenza; poi le simulazioni complete) e avviso che Dextera non è di LUISS, nel sistema del corso
/**
 * @param {Object} C corso aperto.
 * @returns {string} HTML dei riquadri delle prove intere (Test di partenza, simulazioni, prova finale con l'apertura per data) e
 * dell'avviso «non prodotta né approvata da LUISS»; '' se il corso non è in stile LUISS.
 */
function ammCard(C){
 if(!P.stileLuiss(C))return '';
 const pr=prove(),Rs={minuti:75,domande:50,...(P.R().luiss?.simulazione||{})};
 // v0.236.0 (fase 11): simulazioni e prova finale del Corso Standard ABA si aprono alla fine della loro lezione dal vivo (p.apre)
 const cards=pr.map(p=>{const l=ultima(p.id),mm=Math.round(p.sec/60),part=p.id==='partenza',chiusa=!!p.apre;
  const kick=part?'Da dove parti':p.id==='finale'?'Prova finale':'Simulazione';
  const quando=p.lezione?(chiusa?(P.avanzamento()?` 🔒 Si apre quando finisci i satelliti fino alla lezione ${p.lezione}.`:` 🔒 Si apre alla fine della lezione dal vivo ${p.lezione}, ${esc(apreTxt(p.apre))}.`):` Sugli argomenti fino alla lezione ${p.lezione}.`):' Sempre aperta.'; // v0.272.0: sblocco per avanzamento
  return `<div class="card info exam${chiusa?' chiusa':''}"><div class="kick">${kick}</div><h2>${chiusa?'<span aria-hidden="true">🔒</span> ':''}${esc(p.nome)}</h2>
   <p class="mut">${p.n} quesiti, ${mm} minuti, ${Rs.solo_avanti===false?'':'solo in avanti, '}+1 / ${String(Rs.sbagliata??-.25).replace('.',',').replace('-','−')} / 0.${part?' Una fotografia per area, non un voto: fallo prima di cominciare i satelliti.':''}${quando}</p>
   ${l?`<p class="pn">Ultima: ${String(l.pt).replace('.',',')} punti su ${l.n} (${esc(P.itDate(l.d))})</p>`:''}
   ${chiusa?`<button class="btn" disabled aria-disabled="true">${esc(p.nome)}: non ancora aperta</button>`:`<button class="btn" data-p="amm" data-id="${esc(p.id)}">${l?'Rifai':'Inizia'} ${part?'il test':'la prova'}</button>`}</div>`;}).join('');
 const solo=pr.every(p=>p.id==='partenza');
 return cards+`<div class="card info"><p class="mut"><small>Preparazione di Dextera, non prodotta né approvata da LUISS.${solo?' Le simulazioni complete «stile LUISS» arriveranno qui.':''}${(()=>{const A=P.pianetiArrivo(C);return A.length?` In arrivo anche ${A.length===1?'il pianeta':'i pianeti'} ${esc(A.map(x=>x.nome).join(', '))}.`:'';})()} Materiali ufficiali: <a href="${LINK_UFFICIALE}" target="_blank" rel="noopener">pagina di preparazione al test</a>.</small></p></div>`;
}
// nome del percorso aperto (catalogo di index.json)
const pName=()=>(P.percorsiCat().find(x=>x.id===P.percorsoId())||{nome:app.PERCORSO?.nome||'Percorso completo'}).nome;

/* ---------- disegno ----------
   Due zone: .pmain (briciole e mappa, o l'elenco) e .pside (Continua, giorno, riquadro del livello o i passi del satellite).
   Telefono: una sotto l'altra, la mappa intera nello schermo. Computer in orizzontale: mappa a sinistra, riquadro a destra. */

// avviso dei passi fatti e dei satelliti accesi: uno o due per nome, di più in un riassunto breve
/**
 * @param {{t:string, sat:Object, ps?:Object, xp:number}[]} rw premi di P.checkProgress().
 * @returns {string} testo dell'avviso.
 */
function rwText(rw){
 if(rw.length<=2)return rw.map(r=>r.t==='satellite'?`🌟 ${r.sat.nome} acceso! +${r.xp} XP`:`🎉 ${r.ps.nome} (${r.sat.nome}) fatto! +${r.xp} XP`).join(' · ');
 const ns=rw.filter(r=>r.t==='satellite').length,np=rw.length-ns,xp=rw.reduce((a,r)=>a+r.xp,0);
 return `🎉 ${[np?`${np} ${np===1?'passo fatto':'passi fatti'}`:'',ns?`${ns} ${ns===1?'satellite acceso':'satelliti accesi'}`:''].filter(Boolean).join(' e ')}! +${xp} XP`;
}
/**
 * Disegna la scheda Percorso in #panel secondo ui.lvl: lezione aperta (renderLesson), schermata vuota, «Cosa studi?», scheda d'acquisto
 * di un sistema chiuso (lockScreen), altrimenti intestazione con briciole, riga di DEX, mappa o elenco e riquadri laterali.
 * Effetti: P.checkProgress() con save(), head() e toast dei premi; può cambiare il corso aperto (P.setCorso) e ui («dextera-percorso-ui»);
 * aggiorna il contesto delle battute di DEX, avvia la metamorfosi di DEX, collega la mappa (wireMap) e ridisegna l'universo con le misure vere.
 * @returns {void}
 */
export function renderPath(){
 panSync(); // v0.270.0: pannello delle galassie fisso di lato (computer da 1200 px) o chiuso
 if(!P.ready()){$('panel').innerHTML=`<div class="path"><div class="h">La tua galassia</div><p class="mut">I contenuti della galassia non sono ancora su questo telefono: apri l'app una volta con la connessione.</p></div>`;return;}
 if(app.L){renderLesson();return;} // renderLesson cambia figura se la domanda è di un altro corso
 if(P.nessunaGalassia())return vuotoScreen(); // v0.192.0: niente da aprire (ente senza galassie gratuite per chi non ha accesso)
 if(!S.studio)return studioScreen(); // «Cosa studi?» alla prima apertura (fase 6)
 const rw=P.checkProgress();if(rw.length){save();head();toast(rwText(rw));}
 // il corso aperto segue il satellite (aperto dalla Palestra, dal ripasso o da un altro corso)
 // v0.226.0: sistema a pagamento a parte non sbloccato (toccato nella galassia, o un suo satellite aperto da altrove): scheda d'acquisto
 const sat0=ui.lvl==='satellite'&&ui.s&&P.satById(ui.s);
 {const lk=ui.lock?P.corsi().find(c=>c.id===ui.lock):sat0&&P.corsoChiuso(P.corsoNav(sat0))?P.corsoNav(sat0):null;
  if(lk&&P.corsoChiuso(lk)){if(ui.lvl==='satellite')ui.lvl='universo';ui.lock=lk.id;return lockScreen(lk);}ui.lock='';}
 if(sat0&&P.corsoNav(sat0)!==P.corso()){ui.c=P.corsoNav(sat0).id;P.setCorso(ui.c);keep();}
 aggiornaContestoBattute(); // v0.190.0: galassia o ente cambiati → le battute della loro variante
 const g=P.guide(),C=P.corso();
 const sat=ui.s&&P.satById(ui.s),pl=ui.p&&P.pianeti().find(p=>p.id===ui.p);
 if(ui.lvl==='satellite'&&!sat)ui.lvl='sistema';if(ui.lvl==='pianeta'&&!pl)ui.lvl='sistema';
 dxHtml=dexTalk(ui.lvl==='pianeta'?pl:null);
 const crumbs=ui.lvl==='universo'?[['universo',galNome()]]:[['universo',galNome()],['sistema',C.nome]];
 const curP=ui.lvl==='satellite'?P.planetOf(sat):pl;
 if(ui.lvl==='pianeta'||ui.lvl==='satellite')crumbs.push(['pianeta',curP.nome,curP.id]);
 const host=ui.lvl==='satellite'&&P.hostOf(sat);if(host)crumbs.push(['satellite',host.nome,host.id]);
 if(ui.lvl==='satellite')crumbs.push(['satellite',sat.nome,sat.id]);
 // v0.270.0 (docs/pannello-negozio/piano.md): il nome della galassia è il pulsante «Nome ▾» che apre il pannello delle galassie. Nella mappa
 // della galassia sta in cima su ogni schermo; più in basso è la prima briciola (computer). Sul telefono, più in basso, resta «‹».
 const gbtn=`<button class="gpanbtn" data-p="gpan" aria-haspopup="dialog" aria-expanded="${pannelloAperto()}" title="Cambia galassia"><b>${esc(galNome())}</b><span class="gpv" aria-hidden="true">▾</span><span class="sr">: cambia galassia</span></button>`;
 const bc=ui.lvl==='universo'?gbtn:`<div class="crumbs" role="navigation" aria-label="Dove sei">${crumbs.map(([l,n,id],i)=>i===0?gbtn+'<span aria-hidden="true"> › </span>':i===crumbs.length-1?`<span aria-current="page">${esc(n)}</span>`:`<button class="lnk" data-p="lvl" data-lvl="${l}"${id?` data-id="${esc(id)}"`:''}>${esc(n)}</button><span aria-hidden="true"> › </span>`).join('')}</div>`;
 const IC={mappa:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><ellipse cx="12" cy="12" rx="10" ry="4.2" fill="none" transform="rotate(-20 12 12)"/></svg>',elenco:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" fill="none"/></svg>'};
 const tog=`<div class="seg2" role="group" aria-label="Vista">${[['mappa','Mappa'],['elenco','Elenco']].map(([v,n])=>`<button data-p="mode" data-v="${v}" aria-pressed="${ui.mode===v}" title="${n}">${IC[v]}<span class="sr">${n}</span></button>`).join('')}</div>`;
 // nel satellite la mappa mostra il suo pianeta con il satellite evidenziato (sul telefono è nascosta: contano i passi)
 const mapBody=ui.mode==='elenco'?`<div class="lcard">${listHtml(g)}</div>`:`<div class="mapw">${ui.lvl==='universo'?universeSvg():ui.lvl==='sistema'?systemSvg(g):planetSvg(curP,g,ui.lvl==='satellite'?sat:null)}<div class="mapbar"><p class="maph" aria-hidden="true">${ui.lvl==='universo'?'Tocca un sistema per aprirlo':(ui.lvl==='sistema'?'Tocca un pianeta':'Tocca un satellite')+' · pizzica o trascina per esplorare'}</p>${zoomBar()}</div></div>`;
 const side=ui.lvl==='satellite'?satHtml(sat,g):infoHtml(g,curP);
 // v0.228.0: «Prossima lezione» nella galassia e nel sistema; dalla vigilia (o durante la live) sopra «Continua»
 const lz=ui.lvl==='universo'||ui.lvl==='sistema'?lezioneCard():{html:'',vicina:false};
 // v0.232.0: «🎬 Reel» nella galassia, se acceso (o per lo staff, in anteprima)
 const rc=ui.lvl==='universo'?reelCard():'';
 // v0.277.0: giorni e ora di studio e ritmo consigliato (galassie «senza docente»), nella galassia e nel sistema
 const rt=ui.lvl==='universo'||ui.lvl==='sistema'?ritmoCard():{html:'',prima:false};
 // pulsante Indietro: sale di un livello (nell'app installata su iPhone non c'è il tasto del browser)
 const up=ui.lvl==='satellite'?(host?['satellite',host.id]:['pianeta',curP.id]):ui.lvl==='pianeta'?['sistema']:ui.lvl==='sistema'?['universo']:null;
 // v0.187.0 (chiesto dall'autore il 16/12/2026): sul telefono le briciole erano illeggibili («U… › Apparato mu… › Arto superi…»). Ora sul
 // telefono si vede solo «‹ <livello sopra>» (un solo indietro) e il luogo in cui sei lo dice la riga di DEX; su computer restano le briciole.
 const upNome=ui.lvl==='satellite'?(host?host.nome:curP.nome):ui.lvl==='pianeta'?C.nome:ui.lvl==='sistema'?galNome():'';
 const back=up?`<button class="pback" data-p="lvl" data-lvl="${up[0]}"${up[1]?` data-id="${esc(up[1])}"`:''} aria-label="Indietro: ${esc(upNome)}" title="Torna a ${esc(upNome)}"><span class="pbk-i" aria-hidden="true">‹</span><span class="pbk-n" aria-hidden="true">${esc(upNome)}</span></button>`:'';
 // v0.188.0 (chiesto dall'autore il 16/12/2026): dal pianeta e dal satellite un tasto 🪐 riporta subito all'inizio, la mappa della galassia
 // (sul telefono; su computer c'è la prima briciola). Dal sistema basta «‹», che porta già lì.
 const home=ui.lvl==='pianeta'||ui.lvl==='satellite'?`<button class="phome" data-p="lvl" data-lvl="universo" aria-label="Torna alla galassia: ${esc(galNome())}" title="Torna alla galassia">🪐</button>`:'';
 // v0.187.0: «DEX ti accompagna in» dice il luogo in cui sei (galassia, sistema, pianeta o satellite), non più sempre il sistema.
 // v0.152.0 (chiesto dall'autore): la riga di DEX torna sopra la mappa su ogni schermo; le nuvolette stanno sopra la mappa, in sovrimpressione
 // (CSS .pmain>.dxtalk): la mappa non si accorcia né scende. Nel satellite tutto resta nei riquadri a destra come prima.
 const dxAsk=V.parla()&&V.modo()==='copilota',dxBlock=dexGuida({...C,nome:ui.lvl==='universo'?galNome():ui.lvl==='pianeta'?curP.nome:ui.lvl==='satellite'?sat.nome:C.nome},dxAsk)+dxHtml,dxSide=ui.lvl==='satellite';
 $('panel').innerHTML=`<div class="path pv-${ui.lvl}"><section class="pmain" aria-label="Mappa della galassia"><div class="phead">${back}${bc}${home}${tog}</div>${dxSide?'':dxBlock}${mapBody}</section>
  <div class="pside">${dxSide?dxBlock:''}${ui.lvl==='satellite'?side+topHtml(g):(rt.prima?rt.html:'')+(lz.vicina?lz.html+topHtml(g)+(rt.prima?'':rt.html)+rc+side:topHtml(g)+(rt.prima?'':rt.html)+lz.html+rc+side)}${glossary()}</div></div>`;
 $('panel').querySelectorAll('.dxtalk').forEach(dexPosa);dxVisto();
 // DEX fase 2: entrando nello studio di un sistema DEX prende per un attimo la sua forma (una volta per sistema finché non se ne apre un altro).
 // v0.137.0: in sistema e pianeta la riga sta sopra la mappa (sotto, sul telefono, restava fuori schermo); nel satellite in cima ai riquadri.
 // v0.140.0: nei pianeti con una forma propria (FORMA_PIANETA, es. neurone) DEX la prende entrando nel pianeta; uscendone torna quella del sistema
 const dxPl=(ui.lvl==='pianeta'||ui.lvl==='satellite')&&curP&&FORMA_PIANETA[curP.id]?curP:null,dxK=ui.lvl==='universo'?'':C.id+(dxPl?'/'+dxPl.id:'');
 if(ui.lvl==='universo'){stopMorph();dexSys='';}else if(dexSys!==dxK){dexSys=dxK;morphGuida($('panel'),C,dxPl);}
 // briciole lunghe sul telefono: si vede la fine (dove sei)
 
 // mappa navigabile: spostamento, zoom, pizzico (mapnav.js); ogni mappa ricorda la sua vista
 // universo: si ridisegna con le misure vere del riquadro (prima di mostrarlo), così la griglia dei corsi lo riempie e sta al centro
 if(ui.mode!=='elenco'&&ui.lvl==='universo')fitUniverse();
 else if(ui.mode!=='elenco'&&dispMappa()==='regolare')fitMappa(()=>ui.lvl==='sistema'?systemSvg(g):planetSvg(curP,g,ui.lvl==='satellite'?sat:null));
 if(ui.mode!=='elenco')wireMap($('panel').querySelector('.map'),ui.lvl==='universo'?'u':ui.lvl==='sistema'?'s:'+C.id:'p:'+curP.id,mapFocus,mapOpt());
}
/* v0.262.0: zoom che attraversa i livelli (mapnav.js). Ingrandendo oltre il massimo si apre il corpo celeste più vicino (come un tocco: la
   nuova mappa parte dalla sua vista iniziale); rimpicciolendo con tutto in vista si sale come con «‹». */
/**
 * @returns {{maxz:number, deeper:Function, up:Function|null}} opzioni di wireMap: deeper simula il clic sul corpo celeste (dimenticando
 * la vista della mappa d'arrivo), up preme «‹».
 */
function mapOpt(){
 return {maxz:ui.lvl==='pianeta'||ui.lvl==='satellite'?4:3,
  // la mappa d'arrivo parte da tutta in vista; quella che si lascia resta ingrandita (tornando su si ritrova lì e si continua a rimpicciolire)
  deeper:a=>{const k=a.dataset.p,id=a.dataset.id,pl=k==='sat'||k==='step'?P.planetOf(P.satById(id)):null;
   forgetMap(k==='corso'?'s:'+id:k==='planet'?'p:'+id:pl&&pl.id!==ui.p?'p:'+pl.id:'');/* dal pianeta al satellite la mappa è la stessa: resta com'è */a.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));},
  up:ui.lvl==='universo'?null:()=>$('panel').querySelector('.pback')?.click()};
}
/**
 * Porta in vista e mette il fuoco sul passo id della scheda del satellite (classe .psflash per 1,6 s; scorrimento dolce salvo
 * «riduci movimento»).
 * @param {string} id id del passo.
 * @returns {void}
 */
function vaiPasso(id){
 const li=$('panel').querySelector(`li.step[data-ps="${CSS.escape(id||'')}"]`);if(!li)return;
 li.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
 li.classList.add('psflash');setTimeout(()=>li.classList.remove('psflash'),1600);
 (li.querySelector('button.btn:not(:disabled)')||li.querySelector('b'))?.focus?.({preventScroll:true});
}
// «Ripasso del giorno» (fase 2): accanto a Continua; con dei ripassi da fare oggi ha lui la stella guida
const ripDue=()=>P.dailyLeft().length;
/**
 * @returns {string} HTML del pulsante «Ripasso del giorno» ('' se non c'è mai stato niente da ripassare).
 */
function ripHtml(){
 const n=ripDue(),more=P.moreAvail(),done=S.day&&S.day.d===P.today()&&S.day.rip;
 if(!n&&!more&&!Object.keys(S.rev||{}).length)return '';
 const sub=n?`${n} ${n===1?'struttura':'strutture'} da richiamare · +${P.R().ripasso.xp_puntuale} XP ciascuna`:done?'Fatto per oggi ✓':more?'Fatto per oggi ✓ · altre in attesa':'Niente da ripassare oggi';
 return `<button class="cont rip${n?'':' quiet'}" data-p="rip"${n||more?'':' disabled'}><span class="ci" aria-hidden="true">${n?'★':'↻'}</span><span class="ct"><span class="cs">Ripasso del giorno</span><b>${n?'Ripassa ora':more?`Altre ${Math.min(P.R().ripasso.altre,more)}`:'Tutto in ordine'}</b><small>${sub}</small></span><span class="cg" aria-hidden="true">›</span></button>`;
}
let dexSys=''; // ultimo sistema in cui DEX ha fatto la metamorfosi nell'Universo
/* DEX fase 3 (v0.141.0): sotto DEX nell'Universo (riquadro «Cosa studi?» o riga «DEX ti accompagna») il saluto del primo accesso del giorno,
   che resta finché non si cambia livello, e in modalità copilota il pulsante «Un consiglio di DEX» (battute generali, nessun dato dello studente). */
let dxSaluto=null,dxHtml='',dxNuovo={id:'',h:''},dxCi=0;
/* v0.167.0: il saluto conta come visto dopo 2 s davvero sullo schermo: schermata di avvio chiusa, niente tour, pagina in primo piano,
   fumetto presente e non chiuso. Chiuderlo con ✕ (o «›» nel dialogo) lo segna subito. */
let dxTimer=0;
/**
 * Segna il saluto di DEX come visto dopo 2 s davvero sullo schermo (controllo ogni 400 ms) o subito all'evento window «dex-letto».
 * Chiama dxSaluto.segna() una volta (salva lo stato in dex-voce.js / dex-anim.js / dex-rami.js).
 * @returns {void}
 */
function dxVisto(){
 if(!dxSaluto||!dxSaluto.segna||dxTimer)return;
 const k=(/data-dxk="(\d+)"/.exec(dxSaluto.h)||[])[1];if(!k)return;
 const fatto=()=>{clearInterval(dxTimer);dxTimer=0;removeEventListener('dex-letto',letto);if(dxSaluto&&dxSaluto.segna){dxSaluto.segna();dxSaluto.segna=null;}};
 const letto=e=>{if(e.detail===k)fatto();};addEventListener('dex-letto',letto);
 let ms=0;dxTimer=setInterval(()=>{
  // v0.180.0: anche se il fumetto è stato sostituito (ingresso in un'altra galassia): il controllo riparte per quello nuovo
  if(!dxSaluto||!dxSaluto.segna||!dxSaluto.h.includes(`data-dxk="${k}"`)){clearInterval(dxTimer);dxTimer=0;removeEventListener('dex-letto',letto);return;}
  const el=document.querySelector(`.dxsay[data-dxk="${k}"]`),g=$('gate');
  if(el&&el.getClientRects().length&&(!g||g.hidden)&&!tourOpen()&&document.visibilityState==='visible'){ms+=400;dxSaluto.vis=true;if(ms>=2000)fatto();}
 },400);
}
// v0.143.0 (chiesto dall'autore): anche nell'Universo la riga «DEX ti accompagna in <galassia>» sopra la mappa, con la nuvoletta sotto
const galNome=()=>P.percorsiCat().find(g=>g.id===P.percorsoId())?.nome||'Galassia';
// v0.145.1: un saluto di notte e uno di giorno (prima uno solo al giorno: dopo il saluto delle 2 quello del mattino non arrivava, e viceversa)
/* v0.170.0 (DEX fase 4): i dati per i consigli, solo quelli che l'app ha già (sistemi scelti in «Cosa studi?»). Niente rete, niente stime. */
/**
 * @returns {{esame:Object|null, ripasso:number, pianeta:Object|null, satellite:Object|null, incerta:Object|null, spegne:Object|null,
 * assenza:number, obiettivo:Object|null}} dati per i consigli di DEX, solo da ciò che è sul dispositivo (niente rete).
 */
function datiConsiglio(){
 const mine=P.corsi().filter(P.isMine),pls=mine.flatMap(c=>P.pianeti(c)),sats=pls.flatMap(p=>P.satelliti(p));
 let esame=null;for(const p of pls){const d=P.exams()[p.id];if(!d||P.examPassed(p))continue;const g=P.daysTo(d);if(g>=1&&g<=7&&(!esame||g<esame.g))esame={g,nome:p.nome,id:p.id};}
 const pr=pls.find(p=>P.examOpen(p)&&!P.examPassed(p));
 const gs=P.guide()?.sat,quasi=s=>P.satState(s)!=='acceso'&&P.passi(s).filter(x=>!P.stepDone(x)).length===1;
 const sq=gs&&quasi(gs)?gs:sats.find(quasi);
 const sp=sats.find(s=>P.look(s)==='ripassare');
 const now=Date.now(),seen=S.seen||{};let inc=null;
 for(const [k,t] of Object.entries(seen)){if(now-t<3*864e5||P.mastery(k)>1)continue;const e=P.revEntry(k);if(!e||P.isQ(e.sid)||!P.isMine(P.corsoNav(e.sat)))continue;
  const n=nomeStruttura(e.sid);if(n&&(!inc||P.mastery(k)<inc.m||P.mastery(k)===inc.m&&t<inc.t))inc={nome:n,m:P.mastery(k),t};}
 const day=S.day&&S.day.d===P.today()?S.day:{xp:0},goal=P.goal(),xp=day.xp||0;
 return {esame,ripasso:P.dailyLeft().length,pianeta:pr?{nome:pr.nome,id:pr.id}:null,satellite:sq?{nome:sq.nome,id:sq.id}:null,incerta:inc,
  spegne:sp?{nome:sp.nome,id:sp.id}:null,assenza:S.last?Math.max(0,-P.daysTo(String(S.last))):0,obiettivo:goal?{mancano:Math.max(0,goal-xp),pct:xp/goal}:null};
}
/**
 * Sceglie che cosa dice DEX sopra la mappa: ingresso nella galassia, diramazione del gestionale, saluto e consiglio del giorno,
 * presentazione di un pianeta nuovo. Aggiorna dxSaluto e dxNuovo (le funzioni segna() si chiamano quando il fumetto è visto);
 * una diramazione del pianeta si segna subito (segnaRamo).
 * @param {Object|null} pl pianeta aperto (solo al livello pianeta).
 * @returns {string} HTML del contenitore .dxtalk ('' se non c'è niente da dire né il copilota).
 */
function dexTalk(pl){
 // v0.167.0: presentazione e saluto si segnano come visti solo quando lo sono davvero (dxVisto), non quando si disegnano
 const slot=P.today()+(V.notte()?'-notte':'');
 // v0.168.0: la presentazione di DEX (v0.151.0) ora è il primo passo del tour (tour.js), non più un fumetto qui
 // v0.170.0 (DEX fase 4): nell'Universo, dopo il saluto, al massimo un consiglio al giorno sui dati veri (esame vicino, ripasso, ritorno);
 // saluto e consiglio insieme sono un dialogo (‹ ›), il pulsante del consiglio all'ultima battuta. Si segnano quando sono stati visti.
 // v0.180.0: la prima volta in una galassia (anche cambiandola), nell'Universo o nel sistema, DEX la presenta con le battute e le animazioni scritte nel gestionale
 // (js/dex-anim.js); prende il posto del saluto del giorno, che non torna lo stesso giorno. Visto: per galassia, sul telefono.
 const gal=P.percorsoId();
 if(V.parla()&&!ingressoVisto(gal)&&!(dxSaluto&&dxSaluto.ingr===gal)){ // come il saluto: dove compare (una galassia con un sistema solo si apre lì)
  const h=dexIngresso(gal,galNome(),{coda:true});
  if(h){if(dxSaluto&&dxSaluto.segna&&dxSaluto.vis)dxSaluto.segna();dxSaluto={lvl:ui.lvl,h,ingr:gal,segna:()=>{segnaIngresso(gal);V.segnaSaluto(slot);}};}
 }
 // v0.173.0: una diramazione «universo» del gestionale prende il posto di saluto e consiglio (vale come saluto del giorno)
 if(!dxSaluto&&V.parla()&&ui.lvl==='universo'){
  const rm=trovaRamo(ramiPubblicati(),'universo',{galassia:P.percorsoId(),sistema:P.corso()?.id});
  if(rm){const h=dexRamo(rm,{},{coda:true});if(h)dxSaluto={lvl:ui.lvl,h,segna:()=>{segnaRamo(rm);V.segnaSaluto(slot);}};}
 }
 if(!dxSaluto&&V.parla()){
  const oggi=P.today(),sal=V.daSalutare(slot),cons=ui.lvl==='universo'&&V.daConsigliare(oggi)?V.consiglioDa(datiConsiglio(),V.CONTESTUALE):null;
  if(sal||cons){const parti=[];if(sal)parti.push([V.momentoSaluto(),{}]);if(cons)parti.push([cons.momento,cons.vars]);
   dxSaluto={lvl:ui.lvl,h:dexDialogo(parti,{coda:true,azione:cons?.azione}),segna:()=>{if(sal)V.segnaSaluto(slot);if(cons)V.segnaConsiglio(oggi);}};}
 }
 if(dxSaluto&&dxSaluto.lvl!==ui.lvl){if(dxSaluto.segna&&dxSaluto.vis)dxSaluto.segna();dxSaluto={lvl:'',h:''};}
 // v0.150.0 (chiesto dall'autore): aprendo un pianeta ancora da iniziare DEX curioso lo presenta (la stessa battuta finché si resta lì)
 // v0.173.0: una diramazione «pianeta» del gestionale vale per qualunque pianeta che si apre (con «nuovo»: solo se da iniziare)
 const nuovo=!!pl&&P.planetGlow(pl).st==='nuovo';
 if(!pl||dxNuovo.id===pl.id&&dxNuovo.h&&!dxNuovo.ramo&&!nuovo)dxNuovo={id:'',h:''};
 if(pl&&dxNuovo.id!==pl.id){
  const rm=V.parla()&&trovaRamo(ramiPubblicati(),'pianeta',{galassia:P.percorsoId(),sistema:P.corsoOf(pl)?.id,pianeta:pl.id,nuovo});
  const hr=rm?dexRamo(rm,{nome:pl.nome},{coda:true}):'';
  if(hr){segnaRamo(rm);dxNuovo={id:pl.id,h:hr,ramo:true};}
  else dxNuovo={id:pl.id,h:nuovo?dexBolla('pianeta_nuovo',{nome:pl.nome},'',true,V.notte()?'assonnato':null):''};
 }
 const ask=V.modo()==='copilota'; // v0.153.0: il pulsante 💬 sta nella riga di DEX (dexGuida); qui resta il posto per la nuvoletta
 const h=(dxSaluto&&dxSaluto.h)||dxNuovo.h||'';
 return h||ask?`<div class="dxtalk">${h}</div>`:'';
}
/**
 * @param {{sat:Object, ps:Object}} g passo guida di P.guide().
 * @returns {string} HTML di «Continua», del Ripasso del giorno e della riga del giorno (anello dell'obiettivo, serie, scelta dell'obiettivo).
 */
function topHtml(g){
 const day=S.day&&S.day.d===P.today()?S.day:{xp:0},goal=P.goal(),pct=Math.min(1,(day.xp||0)/goal);
 const ring=`<div class="ring" role="img" aria-label="Obiettivo del giorno: ${day.xp||0} XP su ${goal}"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15" class="rb"/><circle cx="18" cy="18" r="15" class="rf" stroke-dasharray="${(pct*94.2).toFixed(1)} 94.2"/></svg><span>${day.xp||0}/${goal}</span></div>`;
 const opts=P.R().obiettivo.scelte.map(v=>`<option value="${v}"${v===goal?' selected':''}>${v} XP · ${v===30?'leggero':v===60?'normale':'intenso'}</option>`).join('');
 const rd=ripDue();
 return `<div class="today">${rd?ripHtml():''}<button class="cont${rd?' quiet':''}" data-p="cont"><span class="ci" aria-hidden="true">${ripDue()?'›':'★'}</span><span class="ct"><span class="cs">Continua</span><b>${esc(g.sat.nome)} · passo ${g.ps.n}</b><small>${esc(g.ps.nome)}</small></span><span class="cg" aria-hidden="true">›</span></button>
  ${rd?'':ripHtml()}<div class="dayrow">${ring}<span class="dst"><b>Oggi</b><span>🔥 ${giorni(S.streak)}${S.shields?` · 🛡 ${S.shields}`:''}</span></span>
  <label class="goal"><span>Obiettivo del giorno</span><select data-p="goal">${opts}</select></label></div></div>`;
}
const legend=()=>`<ul class="legend" aria-label="Legenda">${Object.entries(P.STATI).filter(([k])=>k!=='brillante'&&k!=='ripassare'||Object.keys(S.rev||{}).length).map(([k,v])=>`<li>${symIcon(k)}${esc(v)}</li>`).join('')}<li><span class="star" aria-hidden="true">★</span>Consigliato</li></ul>`;
const pbar=(n,t)=>`<div class="pbar" role="img" aria-label="${n} su ${t}"><i style="width:${t?Math.round(100*n/t):0}%"></i></div>`;
/**
 * @param {Object} g passo guida.
 * @param {Object} [pl] pianeta aperto.
 * @returns {string} HTML dei riquadri laterali del livello: pianeta (satelliti, luce, esame, data d'esame), universo («Cosa studi?»)
 * o sistema (prove, Studia, simulazione).
 */
function infoHtml(g,pl){
 const C=P.corso(),all=P.satelliti(),lit=all.filter(s=>P.lit(s)).length;
 if(ui.lvl==='pianeta'){
  const L=P.satelliti(pl),pl_lit=L.filter(s=>P.lit(s)).length;
  return `<div class="card info"><div class="kick">Pianeta</div><h2>${esc(pl.nome)}</h2>
   <p class="mut">${L.length} satelliti. Le linee uniscono quelli che hanno strutture in comune: impararle in uno fa avanzare anche l'altro.</p>
   ${pbar(pl_lit,L.length)}<p class="pn">${pl_lit} accesi su ${L.length}</p>${glowHtml(pl)}
   <ul class="sl">${L.map(s=>srow(s,g)).join('')}</ul>${arrSats(pl)}${legend()}</div>${ST.studiaCard([[pl.id,'']])}${examCard(pl)}<div class="card info">${examHtml(pl)}</div>`;
 }
 if(ui.lvl==='universo')return (ui.arr?arrivoHtml(ui.arr):'')+`<div class="card info"><div class="dxhd">${dexImg('curioso',48)}<div><div class="kick">${esc(window.dexMarchioAttivo?.()?.nome||'Galassia')}</div><h2>Cosa studi?</h2></div></div>
  <p class="mut">Ogni galassia è un percorso di studio (Completo, MCB, Test UCBM…): è lo stesso universo visto con lenti diverse e i progressi valgono in tutte. Ogni sistema solare è una materia: i pianeti sono le sue unità, i satelliti gli argomenti da studiare. I sistemi che segni vengono prima e da loro partono Continua e il Ripasso del giorno. Per cambiare galassia tocca il suo nome in cima alla mappa.</p>
  ${studioForm(P.percorsoId(),S.studio?.corsi||[],false)}
  ${pbar(lit,all.length)}<p class="pn">${esc(C.nome)}: ${lit} satelliti accesi su ${all.length}</p></div>`;
 return `<div class="card info"><div class="kick">Sistema · ${esc(pName())}</div><h2>${esc(C.nome)}</h2>
  <p class="mut">${P.pianeti().length} pianeti e ${all.length} satelliti, tutti aperti: parti ${neuroC(C)||P.isQuizC(C)?'dall\'argomento':'dalla regione'} che stai studiando a lezione. Tocca un pianeta per vedere i suoi satelliti.</p>${P.corsi().length>1?`<button class="lnk" data-p="lvl" data-lvl="universo">Cambia sistema</button>`:''}
  ${pbar(lit,all.length)}<p class="pn">${lit} satelliti accesi su ${all.length}</p>${legend()}</div>${ammCard(C)}${ST.studiaCard([[C.id,'']])}${simCard(C)}`;
}
// satelliti ancora senza domande di un pianeta pronto (galassia LUISS): solo il nome e il programma, fuori dai conti
/**
 * @param {Object} pl pianeta.
 * @returns {string} HTML dell'elenco dei satelliti «in arrivo» ('' se nessuno).
 */
function arrSats(pl){
 const A=P.satellitiArrivo(pl);if(!A.length)return '';
 return `<p class="kick">In arrivo</p><ul class="sl arr">${A.map(s=>`<li><b>${esc(s.nome)}</b>${s.programma?`<br><small class="mut">${esc(s.programma)}</small>`:''}</li>`).join('')}</ul>`;
}
// riquadro «Strategia» di un satellite (galassia LUISS): la procedura per quel tipo di quesito, con il metodo di eliminazione
/* «Leggi e guarda» di un satellite (Corso Standard ABA; fase 1 riquadro semplice, dalla v0.229.0 fase 5 il carosello di js/carosello.js):
   nel satellite solo il pulsante, chiuso con la data finché il calendario non lo apre (P.satCal). Arrivati in fondo al carosello il satellite
   si segna «visto» in S.visti {sat: {g: galassia, t}}; dalla v0.234.0 (fase 10) va al server (dextera_visti, syncVisti in account.js) e conta per
   la frequenza del corso (Profilo, attestato). Nessun XP. */
const lgMin=L=>Math.max(1,Math.round(L.sezioni.reduce((n,z)=>n+(z.tipo==='video'?(+videoInfo(z.video)?.minuti||3)*180:String(z.titolo+' '+(z.testo||'')).split(/\s+/).length),0)/180)); // v0.231.0: un video conta i suoi minuti
/* v0.231.0 (fase 7): stato del video di una scheda per il carosello. L'id di YouTube c'è solo dopo una lettura dal server di questa apertura
   (js/video.js); offline «Serve la connessione». La risposta alla domanda sul video dà gli XP di una risposta giusta (regole → xp.giusta) la
   prima volta (S.vidq {id del video: data}) e conta fra giuste e sbagliate; niente maestria né ripasso: la domanda vive solo nel carosello
   (dietro un video che offline non si guarda), non è una struttura del passo. Guardare il video non dà XP. */
/**
 * @param {{video:number}} z scheda video del carosello.
 * @returns {{stato:'manca'|'chiuso'|'ok'|'rete'}} stato per il carosello, con i dati del video (id di YouTube solo da js/video.js).
 */
function statoVideo(z){
 const v=videoInfo(z.video);if(!v)return {stato:'manca'};
 if(!v.sbloccato)return {stato:'chiuso',minuti:v.minuti};
 return {...v,stato:v.yt&&online()?'ok':'rete'};
}
/**
 * Risposta alla domanda dopo un video delle schede: suono, S.ok/S.ko, XP (regole → xp.giusta, P.gain) solo la prima risposta giusta
 * per video (S.vidq), poi save(). Niente maestria né ripasso.
 * @param {{video:number}} z scheda video.
 * @param {boolean} ok risposta giusta.
 * @returns {number} XP dati.
 */
function rispostaVideo(z,ok){
 ding(ok);if(ok)S.ok=(S.ok||0)+1;else S.ko=(S.ko||0)+1;
 let xp=0;const k=String(z.video);S.vidq=S.vidq||{};
 if(ok&&!S.vidq[k]){xp=P.R().xp.giusta;P.gain(xp,false);S.vidq[k]=new Date().toISOString();}
 save();return xp;
}
/* v0.254.0 (tipi di contenuto, fase T6): attività facoltative dei pacchetti nel satellite (campo «attivita»: «<pacchetto>/<attività>»). Si giocano
   con i motori della Palestra (ui.js, evento «dextera-pk»): XP e maestria come lì; non contano per accendere il satellite. Solo quelle che ci sono
   in questa app (pacchetto pubblicato e non chiuso). */
const ICA={quiz:'❓',trova:'🎯',caso:'🩺',trova3d:'🧊',ricomponi3d:'🧩',ponte3d:'🔗',grafico:'📈',html:'🕹',vfn:'⚖️',leggigrafico:'📊',seallora:'🔀',calcolo:'🧮',ordina:'🔢',errore:'🔍'};
/**
 * @param {Object} sat satellite (campo attivita: ['<pacchetto>/<attività>']).
 * @returns {string} HTML del riquadro «🎮 Attività» con le sole attività presenti (pkGet); '' se nessuna.
 */
const attHtml=sat=>{
 const L=(sat.attivita||[]).map(k=>{const [p,a]=String(k).split('/');const x=pkGet(p,a);return x&&x.a?{p,a:x.a}:null;}).filter(Boolean);
 if(!L.length)return '';
 return `<div class="card info attv"><span class="kick">🎮 Attività</span><p class="mut">Facoltative: danno XP e maestria, non servono per accendere il satellite.</p>
  <div class="tiles">${L.map(({p,a})=>`<button class="mode tile" data-p="pk" data-pk="${esc(p)}" data-act="${esc(a.id)}" data-sat="${esc(sat.id)}"><span class="ti" aria-hidden="true">${esc(a.icona||ICA[a.motore]||'🎮')}</span><b>${esc(a.titolo)}</b>${a.descrizione?`<small>${esc(a.descrizione)}</small>`:''}</button>`).join('')}</div></div>`;
};
/**
 * @param {Object} sat satellite con leggi.sezioni.
 * @returns {string} HTML del riquadro «Leggi e guarda» (chiuso con la data se il calendario non lo apre, «✓ letto» da S.visti).
 */
const leggiHtml=sat=>{const L=sat.leggi;if(!L||!(L.sezioni||[]).length)return '';const n=L.sezioni.length;
 {const sc=P.satCal(sat);if(sc)return `<div class="card info leggi lgchiuso"><span class="kick">📖 Leggi e guarda</span><p class="mut">🔒 Si apre ${esc(P.quandoApre(sc,sat))}${P.avanzamento()?`: ${n} schede da leggere.`:`, due giorni prima della lezione dal vivo: ${n} schede da leggere prima della lezione.`}</p></div>`;} // v0.228.0, v0.272.0
 const v=(S.visti||{})[sat.id];
 return `<div class="card info leggi"><span class="kick">📖 Leggi e guarda</span><p class="mut">${n} schede · circa ${lgMin(L)} min · da verificare${v?` · <b class="lgok">✓ letto${v.t?' il '+esc(new Date(v.t).toLocaleDateString('it',{day:'numeric',month:'numeric'})):''}</b>`:''}</p>
  ${v&&interruttori(P.R()).schede&&L.sezioni.some(z=>!z.tipo||z.tipo==='testo')?`<button class="btn" data-p="leggim">🧠 Ricostruisci a mente</button><p class="small mut">Di ogni scheda vedi prima solo il titolo: prova a ricordarla, poi guardala e di' tu se ci eri riuscito.</p>`:''}
  <button class="btn${v?' alt':''}" data-p="leggi">${v?'📖 Rileggi «Leggi e guarda»':'📖 Leggi e guarda'}</button></div>`;};
/**
 * Apre il carosello «Leggi e guarda» del satellite (openCarosello). Con schede video rilegge prima i video dal server (al massimo 2 s).
 * Arrivati in fondo segna S.visti[sat.id] = {g, t} e salva (va al server con la sincronizzazione); «Inizia il passo 1» apre la lezione.
 * Alla chiusura ridisegna il Percorso e rimette il fuoco sul pulsante.
 * v0.274.0: con mente=true il carosello chiede di ricostruire a mente ogni scheda di testo; l'autovalutazione va in S.mente
 * («<satellite>#<n>», segnaMente di mente.js) e nel registro; niente XP né maestria.
 * @param {Object} sat satellite.
 * @param {{mente?:boolean}} [o] mente: «Ricostruisci a mente».
 * @returns {Promise<void>}
 */
async function apriLeggi(sat,{mente=false}={}){
 const L=sat.leggi;if(!L||!(L.sezioni||[]).length)return;
 // v0.231.0: con schede video si rilegge dal server (al massimo 2 s) per avere gli id di YouTube di questa apertura
 if(L.sezioni.some(z=>z.tipo==='video')&&!videoFresco()&&online())await Promise.race([refreshVideo(),new Promise(r=>setTimeout(r,2000))]);
 if(P.satCal(sat)){toast(`«Leggi e guarda» si apre ${P.quandoApre(P.satCal(sat),sat)}.`);return;}
 // registrazione della lezione del satellite (fase 4): link solo dopo la fine, in memoria
 let reg=null;const lz=+sat.lezione?lezioniDi(P.percorsoId()).filter(l=>l.numero===+sat.lezione):[];
 const fin=lz.find(l=>fase(l)==='finita'&&l.link_registrazione)||lz.find(l=>fase(l)==='finita')||lz[0];
 if(fin){const ok=fase(fin)==='finita';reg={testo:`Registrazione della lezione ${fin.numero}`,url:ok?fin.link_registrazione:null,
  nota:!ok?`Arriva qui dopo la lezione dal vivo (${quandoTxt(fin)}).`:!online()?'📶 Serve la connessione per guardarla.':'Arriva qui appena il docente la inserisce.'};}
 else if(L.registrazione)reg={testo:L.registrazione,url:null,nota:'Arriva dopo la lezione dal vivo.'};
 const ps=P.passi(sat)[0],okP=!!ps&&P.stepOpen(sat,ps)&&!P.passoCal(sat,ps)&&ps.tipo!=='progetto'&&P.usable(ps).length>0;
 const avvio=ps?{ok:okP,testo:`${P.stepDone(ps)?'Ripeti':'Inizia'} il passo 1: ${ps.nome}`,nota:P.passoCal(sat,ps)?`Il passo 1 si apre ${P.quandoApre(P.passoCal(sat,ps),sat)}.`:'Il passo 1 non è ancora disponibile.'}:null;
 // v0.274.0: «Ricostruisci a mente» (solo con il satellite già letto): autovalutazione in S.mente «<satellite>#<n>», niente XP
 openCarosello({titolo:sat.nome,sat:sat.id,schede:L.sezioni,nota:'da verificare',registrazione:reg,avvio,video:statoVideo,risposta:rispostaVideo,
  ...(mente?{mente:true,kick:'🧠 Ricostruisci a mente',autoval:(z,n,k)=>{if(segnaMente(S,sat.id+'#'+n,k))save();}}:{}),
  fine:()=>{S.visti=S.visti||{};if(!S.visti[sat.id]){S.visti[sat.id]={g:P.percorsoId(),t:new Date().toISOString()};save();}},
  onAvvio:()=>{if(ui.s===sat.id&&okP)go(sat,ps,'lezione');else renderPath();},
  close:()=>{renderPath();$('panel').querySelector(`[data-p=${mente?'leggim':'leggi'}]`)?.focus({preventScroll:true});}});
}
/* v0.232.0 (Corso Standard ABA, fase 8, reel.js): reel verticali della galassia. Il server dà solo i reel aperti (galassia, prodotto, data della
   lezione); qui l'ordine: in cima quelli dei satelliti con strutture nel Ripasso del giorno (daily()), poi l'ordine del gestionale.
   La domanda dopo il video dà regole.json → xp.giusta solo alla prima risposta giusta per reel (S.reelq {id: data}) e conta fra giuste e
   sbagliate, come la domanda dei video delle schede; niente maestria né ripasso. Guardare non dà XP. */
setReelChange(()=>{if(app.tab==='path'&&!app.L&&ui.lvl==='universo')renderPath();});
const satRipasso=()=>{const s=new Set();for(const k of P.daily().keys){const e=P.revEntry(k);if(e&&e.sat)s.add(e.sat.id);}return s;};
/**
 * @returns {string} HTML del riquadro «🎬 Reel» della galassia aperta ('' se spenti per lo studente o senza reel); se i dati sono vecchi
 * e c'è rete avvia refreshReel (che ridisegna tramite setReelChange).
 */
function reelCard(){
 const g=P.percorsoId();if(!reelFresco(g)&&online())refreshReel(g);
 const d=reelInfo(g);if(!d||!(d.acceso||d.staff)||!(d.items.length||d.chiusi))return '';
 const n=d.items.length,rip=satRipasso(),nr=d.items.filter(x=>rip.has(x.nodo)).length;
 return `<div class="card info reelcard"><span class="kick">🎬 Reel${!d.acceso?' · spenti per gli studenti (anteprima dello staff)':''}</span>
  <p class="mut">${n?`${n} video brevi da scorrere${nr?` · ${nr} sugli argomenti da ripassare oggi`:''}`:'Nessun video ancora aperto'}${d.chiusi?` · altri ${d.chiusi} si aprono più avanti`:''}.</p>
  ${n?'<button class="btn" data-p="reel">🎬 Guarda i reel</button>':''}</div>`;
}
/**
 * Come rispostaVideo per i reel: suono, S.ok/S.ko, XP alla prima giusta per reel (S.reelq), save().
 * @param {{id:number}} r reel.
 * @param {boolean} ok risposta giusta.
 * @returns {number} XP dati.
 */
function rispostaReel(r,ok){
 ding(ok);if(ok)S.ok=(S.ok||0)+1;else S.ko=(S.ko||0)+1;
 let xp=0;const k=String(r.id);S.reelq=S.reelq||{};
 if(ok&&!S.reelq[k]){xp=P.R().xp.giusta;P.gain(xp,false);S.reelq[k]=new Date().toISOString();}
 save();return xp;
}
/**
 * Apre i reel della galassia (openReel), rileggendoli prima dal server se vecchi (al massimo 2 s): in cima quelli dei satelliti del
 * Ripasso del giorno. Senza reel: toast e ridisegno.
 * @returns {Promise<void>}
 */
async function apriReel(){
 const g=P.percorsoId();
 if(!reelFresco(g)&&online())await Promise.race([refreshReel(g,true),new Promise(r=>setTimeout(r,2000))]);
 const d=reelInfo(g);if(!d||!d.items.length){toast('Nessun reel aperto in questa galassia.');renderPath();return;}
 const rip=satRipasso(),nome=id=>P.satById(id)?.nome||'';
 const L=d.items.map((x,i)=>({...x,sat:nome(x.nodo),ripasso:rip.has(x.nodo),_i:i})).sort((a,b)=>(b.ripasso-a.ripasso)||a._i-b._i);
 openReel({titolo:galNome(),reels:L,chiusi:d.chiusi,staff:!d.acceso&&d.staff,risposta:rispostaReel,
  close:()=>{renderPath();$('panel').querySelector('[data-p=reel]')?.focus({preventScroll:true});}});
}
/* v0.228.0 (Corso Standard ABA, fase 4, calendario.js): riquadro «Prossima lezione» nella galassia (livelli galassia e sistema), solo per chi è in
   una classe della galassia aperta. «Collegati» quando il server dà il link (da 30 minuti prima alla fine), «Guarda la registrazione» dopo,
   «Aggiungi al calendario» con un file .ics fatto nell'app (senza il link della live, che resta nell'app). */
const satsLez=n=>{const o=[];for(const c of P.corsi())for(const p of P.pianeti(c))for(const s of P.satelliti(p,c))if(+s.lezione===n)o.push(s.nome);return o;};
const titLez=l=>l.titolo||satsLez(l.numero).join(' · ');
const extA=(u,t,cls,tr)=>`<a class="btn ${cls||''}" href="${esc(u)}"${tr?` data-tr="${esc(tr)}"`:''} target="_blank" rel="noopener noreferrer">${t} <span aria-hidden="true">↗</span><span class="sr"> (si apre fuori dall'app)</span></a>`;
/* v0.277.0 Livello 1 senza docente, fase 5 (docs/senza-docente/promemoria.md): solo nelle galassie con lo sblocco «avanzamento».
   Senza scelta: «Quando studi?» (giorni e ora dei promemoria, «Non ora»); poi il ritmo consigliato (regole.json → ritmo.satelliti_settimana),
   solo un consiglio: nessun blocco, nessuna penalità, nessun XP. */
/**
 * @returns {{html:string, prima:boolean}} riquadro del ritmo ('' fuori dalle galassie «senza docente» o con il ritmo spento dal
 * gestionale); prima = va in cima (scelta non ancora fatta o in modifica)
 */
function ritmoCard(){
 const rg=P.R().ritmo||{};if(!P.avanzamento()||!+(rg.acceso??1))return {html:'',prima:false};
 const r=S.ritmo;
 if(!r||ui.rtEd){
  const sel=new Set(r&&!r.salta?r.giorni:[]),o=(r&&r.ora)||'18:00';
  return {prima:true,html:`<div class="card info rtcard" aria-labelledby="rth"><div class="kick">Promemoria di studio</div><h2 id="rth">Quando studi?</h2>
  <p class="mut">Scegli i giorni e l'ora: in quei momenti ti ricordiamo il satellite da fare. Puoi cambiarli quando vuoi.</p>
  <fieldset class="rtg"><legend>Giorni</legend>${[1,2,3,4,5,6,7].map(g=>`<label><input type="checkbox" name="rtg" value="${g}"${sel.has(g)?' checked':''}><span aria-hidden="true">${GIORNI[g]}</span><span class="sr">${GIORNI_N[g]}</span></label>`).join('')}</fieldset>
  <label class="rto">Ora <input type="time" id="rtora" value="${esc(o)}" step="300"></label><p class="rterr mut" role="alert"></p>
  <div class="rtb"><button class="btn" data-p="rtok">Salva</button>${r?'<button class="btn alt" data-p="rtx">Annulla</button>':'<button class="btn alt" data-p="rtno">Non ora</button>'}</div></div>`};
 }
 const N=Math.max(1,+rg.satelliti_settimana||2),L=P.tuttiSat(),acc=L.filter(P.lit),k=contaSettimana(acc.map(P.accesoIl));
 const next=L.find(s=>!P.lit(s));
 const pr=prossimoPromemoria(r),oggi=isoGiorno(new Date()),dom=isoGiorno(new Date(Date.now()+864e5));
 const quando=pr?(isoGiorno(pr)===oggi?'oggi':isoGiorno(pr)===dom?'domani':GIORNI_N[giornoSett(pr)]):'';
 return {prima:false,html:`<div class="card info rtcard" aria-labelledby="rth"><div class="kick">Ritmo consigliato</div>
  <h2 id="rth">${N} satelliti a settimana · questa settimana ${k} su ${N}</h2>${pbar(Math.min(k,N),N)}
  <p class="mut">${!next?'Hai acceso tutti i satelliti della galassia: ottimo lavoro!':k>=N?`✓ Ritmo della settimana raggiunto. Se ti va, prosegui con «${esc(next.nome)}».`:`Prossimo: «${esc(next.nome)}». È solo un consiglio: vai al tuo passo.`}</p>
  <p class="rtp">⏰ ${ritmoAttivo(r)?`Promemoria ${esc(sceltaTesto(r))}${quando?` · il prossimo ${quando}`:''}`:'Nessun promemoria.'}</p>
  <button class="btn alt" data-p="rted">${ritmoAttivo(r)?'Cambia giorni e ora':'Scegli giorni e ora dei promemoria'}</button></div>`};
}
/**
 * @returns {{html:string, vicina:boolean}} riquadro «Prossima lezione dal vivo» (link «Collegati» solo quando lo dà il server,
 * registrazioni, «Aggiungi al calendario», elenco delle lezioni); vicina = live in corso o entro 24 ore. Vuoto senza lezioni.
 */
function lezioneCard(){
 const L=lezioniDi(P.percorsoId());if(!L.length)return {html:'',vicina:false};
 const net=online(),lm=+P.R().calendario?.link_minuti_prima||30,doc=L.some(l=>l.docente);
 const next=L.find(l=>{const f=fase(l);return f==='prima'||f==='live';}),past=L.filter(l=>fase(l)==='finita');
 const reg=[...past].reverse().find(l=>l.registrazione||l.link_registrazione);
 let b='';
 if(next){const live=fase(next)==='live',t=titLez(next);
  b+=`<h2 id="lzh">${live?'🔴 ':''}Lezione ${next.numero}${t?`: ${esc(t)}`:''}</h2><p class="lzq">📅 ${esc(quandoTxt(next))}</p>${next.nota?`<p class="mut">${esc(next.nota)}</p>`:''}`;
  if(live)b+=next.link_live?extA(next.link_live,'🎥 Collegati alla lezione','acc','live:'+next.numero):!net?'<p class="mut">📶 Serve la connessione per collegarti.</p>':
   `<p class="mut">${next.live?'Il link della lezione sta arrivando.':'Il docente non ha ancora inserito il link della lezione.'}</p><button class="btn alt" data-p="calr">↻ Aggiorna</button>`;
  else b+=next.docente&&next.link_live?extA(next.link_live,'🎥 Link della lezione (lo vedi perché sei docente)','alt'):`<p class="mut">Il pulsante «Collegati» compare qui ${lm} minuti prima dell'inizio.</p>`;
  b+=`<button class="btn alt" data-p="ics" data-id="${esc(next.classe+':'+next.numero)}">🗓 Aggiungi al calendario</button>`;
 }else b+=`<h2 id="lzh">${past.length?'Le lezioni dal vivo sono finite':'Le date delle lezioni non sono ancora fissate'}</h2>`;
 if(reg){const t=titLez(reg);b+=`<div class="lzreg"><p><b>🎬 Registrazione della lezione ${reg.numero}</b>${t?` · ${esc(t)}`:''}</p>${reg.link_registrazione?extA(reg.link_registrazione,'Guarda la registrazione','','registrazione:'+reg.numero):`<p class="mut">${net?'La registrazione arriva qui dopo la lezione.':'📶 Serve la connessione per guardarla.'}</p>`}</div>`;}
 const fut=L.filter(l=>fase(l)==='prima'||fase(l)==='live').length;
 const row=l=>{const f=fase(l),t=titLez(l);return `<li class="lz-${f}"><b>${l.numero}.</b> ${esc(t||'Lezione')} <small class="mut">· ${esc(quandoTxt(l))}${f==='live'?' · in corso':f==='finita'?' · fatta':''}</small>${f==='finita'&&l.link_registrazione?` ${extA(l.link_registrazione,'Registrazione','alt lzr','registrazione:'+l.numero)}`:''}</li>`;};
 const ni=next&&Date.parse(next.inizio),vicina=!!next&&(fase(next)==='live'||ni-ora()<864e5);
 return {vicina,html:`<div class="card info lezcard" aria-labelledby="lzh"><div class="kick">${next?'Prossima lezione dal vivo':'Lezioni dal vivo'}${doc?' · sei docente: vedi sempre i link':''}</div>${b}
  <details class="lzall"><summary>Tutte le lezioni (${L.length})</summary><ol class="lzl">${L.map(row).join('')}</ol>${fut>1?`<button class="btn alt" data-p="ics">🗓 Aggiungi tutte al calendario (${fut})</button>`:''}</details></div>`};
}
/**
 * @param {Object} sat satellite.
 * @param {{lez:Object}} ca risultato di P.calSat(sat).
 * @returns {string} HTML della riga della lezione dal vivo del satellite e della sua apertura.
 */
function calSatHtml(sat,ca){
 const sc=P.satCal(sat),l=ca.lez;
 return `<p class="calsat">🎓 <b>Lezione dal vivo ${l.numero}</b> · ${esc(quandoTxt(l))}${sc?`<br>🔒 Si apre ${esc(apreTxt(sc))}: due giorni prima della lezione il passo 1 e «Leggi e guarda», all'inizio della lezione i passi 2 e 3.`:''}</p>`;
}
const stratHtml=sat=>sat.strategia?`<details class="card info strat" open><summary><span class="kick">Strategia</span> <small class="mut">da verificare</small></summary>${String(sat.strategia).split(/\n+/).filter(Boolean).map(x=>`<p>${esc(x)}</p>`).join('')}</details>`:'';
// riga sulla luce del pianeta nel suo riquadro: a parole cosa dice il disegno
/**
 * @param {Object} pl pianeta.
 * @returns {string} HTML della riga sullo stato di luce del pianeta.
 */
function glowHtml(pl){
 const g=P.planetGlow(pl);
 const t={nuovo:'Il pianeta è spento: si accende man mano che fai i passi dei suoi satelliti.',
  corso:`Il pianeta si sta accendendo: ${Math.round(g.p*100)}% della strada fatta.`,
  pronto:"Tutti i satelliti sono accesi: supera l'esame per dare al pianeta la luce piena.",
  esperto:g.f>=.99?'Luce piena: hai superato l\'esame e i ripassi sono in ordine.':'Il pianeta si scurisce piano piano quando si avvicina il ripasso: ripassa per tenerlo acceso.',
  ripassare:'Alcune strutture sono da ripassare: il pianeta si è scurito. Ripassa per riaccenderlo.'}[g.st];
 return `<p class="glow"><b>${esc(P.PSTATI[g.st])}.</b> ${esc(t)}</p>`;
}
/* ---------- «Cosa studi?» (fase 6) ----------
   Scelta del percorso (catalogo di index.json: quelli senza file sono «in arrivo») e dei corsi. Alla prima apertura del Percorso a tutto
   schermo (studioScreen), poi nel riquadro dell'universo, dove ogni modifica vale subito. Salvata in S.studio → tabella dextera_studio. */
let draft=null; // scelta in corso nella schermata della prima apertura {percorso, corsi}
/* v0.226.0 (Corso Standard ABA, fase 2): sistema a pagamento a parte (es. il Livello 1) non ancora sbloccato. Che cosa contiene, l'offerta che
   lo vende (🛒 Acquista se è ad acquisto immediato, altrimenti 🎓 Chiedi l'iscrizione), «Accedi o registrati» senza account. */
/**
 * Scrive in #panel la scheda di un sistema a pagamento non sbloccato (contenuto, offerte con «Acquista» o «Chiedi l'iscrizione»,
 * «Accedi o registrati») e mette il fuoco sul titolo #lkh.
 * @param {Object} c corso chiuso.
 * @returns {void}
 */
function lockScreen(c){
 const acc=!!account.user,O=offerteCorso(c.id),pl=P.pianeti(c),ns=pl.reduce((n,p)=>n+P.satelliti(p,c).length,0);
 const chi=c.livello?`Il Livello ${c.livello}`:'Questo sistema';
 const off=o=>{const st=(o.metodi||[]).find(m=>m.metodo==='stripe'),oc=st?{...o,prezzo_cent:st.cent,promo:st.nome||null,promo_al:st.al||null}:o,buy=o.immediato&&st;
  return `<div class="card info lkoff"><div class="kick">Offerta</div><h3>${esc(o.nome)}${o.anno?' '+esc(o.anno):''}</h3>${o.descrizione?`<p class="mut">${esc(o.descrizione)}</p>`:''}
   <p class="vprezzo">${prezzoHtml(buy?oc:o)}${o.rate>1&&!buy?` <span class="mut">· in ${o.rate} rate</span>`:''}</p>
   <div class="vlink">${buy?`<button class="btn acc" data-p="lacq" data-id="${esc(o.id)}" data-c="${esc(c.id)}" data-t="${esc(c.nome)}">🛒 Acquista · ${esc(prezzoTxt(oc.prezzo_cent))}</button>`:''}
   <button class="btn${buy?'':' acc'}" data-p="viscr" data-off="${esc(o.id)}">🎓 ${buy?'Iscriviti in un altro modo':'Chiedi l\'iscrizione'}</button></div></div>`;};
 $('panel').innerHTML=`<div class="path pv-chiuso"><div class="card info studio"><div class="dxhd">${dexImg('curioso',64)}<div><div class="kick">${esc(c.icona||'🪐')} Sistema · 🔒 si acquista a parte</div><h2 id="lkh" tabindex="-1">${esc(c.nome)}</h2></div></div>
  <p><b>${esc(chi)} si acquista a parte</b>: è un'aggiunta di questa galassia. ${acc?'Quando lo hai, si apre qui da solo.':'Accedi con il tuo account: se lo hai già, si apre da solo.'}</p>
  <p class="mut">Contiene ${pl.length} ${pl.length===1?'pianeta':'pianeti'} e ${ns} satelliti:</p>
  <ul class="sl lkpl">${pl.map(p=>`<li>🪐 <b>${esc(p.nome)}</b> <small class="mut">· ${P.satelliti(p,c).length} satelliti</small></li>`).join('')}</ul>
  ${acc?'':'<button class="btn acc" data-p="vlogin">Accedi o registrati</button>'}
  ${acc&&!O.length?'<p class="mut">Per acquistarlo chiedi alla segreteria del tuo ente.</p>':''}</div>
  ${acc?O.map(off).join(''):''}
  <button class="btn alt" data-p="lockx">‹ Torna alla galassia</button></div>`;
 const h=document.getElementById('lkh');if(h)try{h.focus({preventScroll:true});}catch(e){}
}
/**
 * @param {number} c prezzo in centesimi.
 * @returns {string} prezzo in euro all'italiana o «Gratuito».
 */
const prezzoTxt=c=>c?(c/100).toLocaleString('it-IT',{minimumFractionDigits:2,maximumFractionDigits:2})+' €':'Gratuito';
// v0.192.0: l'ente non offre nessuna galassia da aprire (sul suo dominio senza account, se l'ente non mostra nulla senza registrazione)
/**
 * Scrive in #panel la schermata «nessun corso aperto» (con invito ad accedere senza account e la vetrina).
 * @returns {void}
 */
function vuotoScreen(){
 const acc=!!account.user,nome=window.dexMarchioAttivo?.()?.nome||'';
 $('panel').innerHTML=`<div class="path pv-studio"><div class="card info studio"><div class="dxhd">${dexImg('curioso',64)}<div><div class="kick">${esc(nome||'Galassia')}</div><h2 id="sth" tabindex="-1">${acc?'Nessun corso aperto per te':'Accedi per iniziare'}</h2></div></div>
  <p class="mut">${acc?'Qui non ci sono ancora corsi aperti per il tuo account. Se hai un codice dell\'ente, inseriscilo nelle Impostazioni (sezione Enti).':'Per vedere i corsi accedi con il tuo account o registrati.'}</p>
  ${acc?'':'<button class="btn" data-p="vlogin">Accedi o registrati</button>'}${vetrinaHtml()}</div></div>`;
}
/**
 * @param {string} pid galassia scelta.
 * @param {string[]} sel sistemi scelti ([] = tutti).
 * @param {boolean} first prima apertura (schermata intera).
 * @returns {string} HTML del menu delle galassie, delle materie del test e delle caselle dei sistemi.
 */
function studioForm(pid,sel,first){
 const cat=P.percorsiCat(),cs=P.corsiDi(pid),on=c=>!sel.length||sel.includes(c.id);
 // v0.270.0 (docs/pannello-negozio/piano.md, scelta dell'autore del 19/12/2026 «prima apertura com'è»): alla prima apertura resta la scelta
 // della galassia in elenco (radio), saltata quando c'è una sola galassia possibile; dopo, la galassia si cambia dal pannello delle galassie
 // e «Cosa studi?» sceglie solo i sistemi. La vetrina sta nel pannello e nel negozio.
 const cur=cat.find(x=>x.id===pid)||cat[0],pronte=cat.filter(x=>x.ok);
 return `${first&&pronte.length>1?`<details class="pmenu"><summary><span class="kick">Galassia</span><span class="pmcur"><b>${esc(cur?.nome||'')}</b>${cur?.bozza?' <small class="tag">bozza</small>':''}</span><span class="pmarr" aria-hidden="true">▾</span></summary>
  <fieldset class="pstudio"><legend class="sr">Scegli la galassia (il percorso di studio)</legend>${cat.map(x=>`<label class="popt${x.ok?'':' off'}"><input type="radio" name="spercorso" data-p="spercorso" value="${esc(x.id)}"${x.id===pid?' checked':''}${x.ok?'':' disabled'}>
   <span><b>${esc(x.nome)}</b>${x.bozza?' <small class="tag">bozza</small>':''}${x.riservato?' <small class="tag">🔒 riservata</small>':''}${x.ok?'':' <small class="mut">in arrivo</small>'}${x.descrizione?`<br><small class="mut">${esc(x.descrizione)}</small>`:''}</span></label>`).join('')}</fieldset></details>`:''}
  ${materieHtml(pid)}<fieldset class="pstudio"><legend class="kick">I tuoi sistemi (materie)</legend>${testDi(pid).some(c=>c.id==='ucbm')?'<p class="mut">L\'anatomia che il test chiede è dentro Biologia, nell\'argomento «Anatomia e fisiologia»: si studia sulle figure dei sistemi di anatomia.</p>':''}${cs.map(c=>`<label class="popt"><input type="checkbox" data-p="scorso" value="${esc(c.id)}"${on(c)?' checked':''}>
   <span>${icoOf(c)} <b>${esc(c.nome)}</b> <small class="mut">${P.withPercorso(pid,()=>P.pianeti(c).length)||c.pianeti.length} pianeti</small></span></label>`).join('')}
</fieldset>`;
}
// materie del corso del test d'ingresso del percorso (Test UCBM, Test LUISS), in arrivo o già in parte giocabile: un riquadro apribile per materia
// con gli argomenti del programma; le materie pronte (pianeti con i passi) sono segnate «pronta»
const MICO={'ucbm-biologia':'🧬','ucbm-chimica':'⚗️','ucbm-fisica':'🧲','luiss-testo':'📖','luiss-numeri':'🔢','luiss-logica':'🧩'};
const testDi=pid=>[...P.arrivoDi(pid),...P.corsiDi(pid).filter(c=>P.isUcbm(c)||P.isLuiss(c))]; // anche LUISS (v0.131.0): senza domande per materia, nessuna ripartizione ufficiale
// «A», «A e B», «A, B e C»
const elenco=L=>L.length<2?L.join(''):L.slice(0,-1).join(', ')+' e '+L[L.length-1];
/**
 * @param {string} pid galassia.
 * @returns {string} HTML del riquadro «Le materie del test» per i corsi dei test d'ingresso (UCBM, LUISS) della galassia.
 */
function materieHtml(pid){
 return testDi(pid).map(c=>{const ok=c.in_arrivo?[]:c.pianeti.filter(pl=>!pl.in_arrivo),no=c.pianeti.filter(pl=>c.in_arrivo||pl.in_arrivo);
  return `<fieldset class="pstudio materie"><legend class="kick">Le materie del test</legend>
  <p class="mut">${c.pianeti.map(pl=>esc(pl.nome)).join(', ')}${c.pianeti.every(pl=>pl.domande_test)?`: ${c.pianeti.map(pl=>pl.domande_test).join(' + ')} domande`:''}. Tocca una materia per vedere gli argomenti. ${ok.length?`${ok.length>1?'Pronte':'Pronta'}: ${esc(elenco(ok.map(p=>p.nome)))}, ${P.isLuiss(c)?'con il Test di partenza':'con la simulazione del test'}. `:''}${no.length?`Le domande di ${esc(elenco(no.map(p=>p.nome)))} arriveranno.`:''}</p>
  ${c.pianeti.map(pl=>`<details class="mat"><summary><span>${MICO[pl.id]||'🪐'} <b>${esc(pl.nome)}</b> <small class="mut">${ok.includes(pl)?'pronta · ':''}${pl.domande_test?pl.domande_test+' domande · ':''}${pl.satelliti.length} argomenti</small></span></summary>
   <ul class="sl arr">${pl.satelliti.map(s=>`<li><b>${esc(s.nome)}</b>${s.programma?`<br><small class="mut">${esc(s.programma)}</small>`:''}</li>`).join('')}</ul></details>`).join('')}
  ${c.fonte?`<p class="mut"><small>${esc(c.fonte)}</small></p>`:''}</fieldset>`;}).join('');
}
/**
 * Scrive in #panel «Cosa studi?» a tutto schermo (prima apertura) usando la bozza draft, e mette il fuoco sul titolo.
 * @returns {void}
 */
function studioScreen(){
 const d=draft||(draft={percorso:P.galassiaIniziale(),corsi:[]}); // chi è in un ente parte dalla sua galassia (v0.181.0)
 if(!P.percorsiCat().some(x=>x.id===d.percorso&&x.ok))d.percorso=P.galassiaIniziale(); // la lista può cambiare dopo (enti arrivati dal server)
 $('panel').innerHTML=`<div class="path pv-studio"><div class="card info studio"><div class="dxhd">${dexImg('curioso',64)}<div><div class="kick">Benvenuto nell'universo</div><h2 id="sth" tabindex="-1">Cosa studi?</h2></div></div>
  <p class="mut">Scegli la galassia (il tuo percorso di studio) e i sistemi (le materie) che ti interessano: vengono prima sulla mappa e da loro partono Continua, la stella guida e il Ripasso del giorno. Gli altri sistemi restano aperti e i progressi valgono ovunque. Più avanti cambi galassia toccando il suo nome in cima alla mappa.</p>
  ${studioForm(d.percorso,d.corsi,true)}
  <button class="btn" data-p="sgo">Inizia</button><button class="btn alt" data-p="sskip">Decidi dopo</button></div></div>`;
 try{$('sth').focus({preventScroll:true});}catch(e){}
}
// riquadro di un corso «in arrivo» (test UCBM): pianeti e satelliti con il programma, senza domande
/**
 * @param {string} id id di un corso «in arrivo».
 * @returns {string} HTML del suo programma (pianeti e satelliti) o ''.
 */
function arrivoHtml(id){
 const c=P.corsiArrivo().find(x=>x.id===id);if(!c)return '';
 return `<div class="card info arrivo"><div class="kick">In arrivo · ${esc(pName())}</div><h2>${esc(c.nome)}</h2>${c.nota?`<p class="mut">${esc(c.nota)}</p>`:''}
  ${c.pianeti.map(pl=>`<h3 class="lp">🪐 ${esc(pl.nome)}${pl.domande_test?` <span class="mut">· ${pl.domande_test} domande nel test</span>`:''}</h3><ul class="sl arr">${pl.satelliti.map(s=>`<li><b>${esc(s.nome)}</b>${s.programma?`<br><small class="mut">${esc(s.programma)}</small>`:''}</li>`).join('')}</ul>`).join('')}
  <button class="lnk" data-p="arrx">Chiudi</button></div>`;
}
// v0.180.0: arrivano i file delle animazioni di DEX (prima volta con la rete): si ridisegna per mostrarle subito
addEventListener('dex-immagini',()=>{if(app.tab==='path'&&!app.L)renderPath();});
try{matchMedia(WIDEQ).addEventListener('change',()=>{if(app.tab==='path'&&!app.L&&$('panel').querySelector('.map'))renderPath();});}catch(e){}
/**
 * Misura il riquadro della mappa dell'universo; se le misure sono cambiate aggiorna ubox, dimentica la vista ricordata e ridisegna l'SVG.
 * Mette .fit sul contenitore quando tutto è in vista.
 * @returns {boolean} true se ha ridisegnato.
 */
function fitUniverse(){
 const m=$('panel').querySelector('.map');if(!m)return false;
 const r=m.getBoundingClientRect();if(r.width<50||r.height<50)return false;
 const nb=[Math.round(r.width),Math.round(r.height)],ch=Math.abs(nb[0]-ubox[0])>2||Math.abs(nb[1]-ubox[1])>2;setUbox(nb);
 let svg=m;if(ch){forgetMap('u');const t=document.createElement('div');t.innerHTML=universeSvg();svg=t.firstElementChild;m.replaceWith(svg);}
 // tutto in vista: niente pulsanti dello zoom sopra i corsi (pizzico e rotella restano)
 svg.parentElement?.classList.toggle('fit',svg.viewBox.baseVal.height<=ubox[1]+1);
 return ch;
}
/**
 * v0.273.0: come fitUniverse per le mappe di sistema e pianeta in disposizione regolare (dispMappa): misura il riquadro e, se è cambiato,
 * aggiorna sbox e ridisegna l'SVG con disegna() (la vista ricordata resta: con data-fit si parte comunque da tutta in vista).
 * @param {()=>string} disegna restituisce l'SVG della mappa con le misure nuove.
 * @returns {boolean} true se ha ridisegnato. Effetti: setSbox, DOM di #panel.
 */
function fitMappa(disegna){
 const m=$('panel').querySelector('.map');if(!m)return false;
 const r=m.getBoundingClientRect();if(r.width<50||r.height<50)return false;
 const nb=[Math.round(r.width),Math.round(r.height)];if(Math.abs(nb[0]-sbox[0])<=2&&Math.abs(nb[1]-sbox[1])<=2)return false;
 setSbox(nb);const t=document.createElement('div');t.innerHTML=disegna();m.replaceWith(t.firstElementChild);return true;
}
// cambiando le misure della finestra l'universo si ridisegna (la vista ricordata si azzera: il disegno è un altro)
{let rt=0;addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(()=>{
 if(app.tab!=='path'||app.L||ui.mode==='elenco'||(ui.lvl!=='universo'&&dispMappa()!=='regolare'))return;const m=$('panel').querySelector('.map');if(!m)return;
 const b=ui.lvl==='universo'?ubox:sbox,r=m.getBoundingClientRect();if(Math.abs(r.width-b[0])>8||Math.abs(r.height-b[1])>8){if(ui.lvl==='universo')forgetMap('u');renderPath();}},250);});}
/**
 * @param {Object} s satellite.
 * @param {Object} g passo guida.
 * @returns {string} HTML della riga del satellite (stato, consigliato, barra dei passi, chiusura per data).
 */
const srow=(s,g)=>{const st=P.look(s),done=P.passi(s).filter(P.stepDone).length,tot=P.passi(s).length,sc=P.satCal(s);
 return `<li><button class="srow${sc?' calchiuso':''}" data-p="sat" data-id="${esc(s.id)}">${symIcon(st)}<span class="sn">${esc(s.nome)}${s===g.sat?' <span class="star" aria-label="consigliato">★</span>':''}</span><small>${sc?`🔒 Si apre ${esc(P.quandoApre(sc,s))}`:`${P.STATI[st]} · ${done}/${tot} passi`}</small><span class="sbar" aria-hidden="true"><i style="width:${tot?Math.round(done/tot*100):0}%"></i></span></button></li>`;};
/**
 * @param {Object} g passo guida.
 * @returns {string} HTML della vista Elenco: pianeti del corso aperto con i loro satelliti.
 */
function listHtml(g){
 return P.pianeti().map(p=>`<h3 class="lp">🪐 ${esc(p.nome)} <span class="mut">· ${esc(glowTxt(P.planetGlow(p)))}</span>${P.examPassed(p)?` <span class="mut">· 🏅 ${esc(P.expertTitle(p))}</span>`:''}</h3><ul class="sl">`+P.satelliti(p).map(s=>srow(s,g)).join('')+'</ul>').join('');
}
// icona di ogni tipo di passo (v0.112.0), nel cerchio del passo
const STEPI={ossa:'🦴',reperi:'📍',muscoli:'💪',connessioni:'🔗',funzione:'⚙️',progetto:'🩺',strutture:'🧩',dove:'📍',lesione:'⚠️',descrizione:'📝',concetti:'💡',applicazione:'🧪',test:'📝'};
/**
 * @param {Object} sat satellite aperto.
 * @param {Object} g passo guida.
 * @returns {string} HTML della scheda del satellite: passi con i pulsanti (lezione, prova «Lo so già», caso o quiz finale, 3D,
 * chiusura per data), ripasso, Leggi e guarda, Attività, Strategia, Studia e ospiti.
 */
function satHtml(sat,g){
 const st=P.look(sat),L=P.passi(sat),caso=P.casoOf(sat),pl=P.planetOf(sat),PR=probOf(P.corsoOf(sat)),host=P.hostOf(sat);
 const steps=L.map((ps,i)=>{
  const open=P.stepOpen(sat,ps),done=P.stepDone(ps),nd=P.node(ps.id),use=P.usable(ps),stars=nd?.stelle||0,isG=ps===g.ps&&sat===g.sat,pc=P.passoCal(sat,ps);
  const prev=L.slice(0,i).filter(p=>!P.stepDone(p)).pop();
  let state=done?'Fatto':open?'Da fare':pc?(P.avanzamento()?'Chiuso fino al satellite prima':'Chiuso fino alla lezione'):'Bloccato',act='';
  if(pc){act=`<p class="mut calp">🔒 Si apre ${esc(P.quandoApre(pc,sat))}${P.avanzamento()?'':i?' (all\'inizio della lezione dal vivo)':' (due giorni prima della lezione dal vivo)'}.</p>`;} // v0.228.0: calendario della classe; v0.272.0: o dopo il satellite prima
  else if(ps.tipo==='progetto'){
   act=open?`<button class="btn" data-p="go" data-id="${esc(ps.id)}" data-k="${caso?'caso':'quiz'}">${done?'Rifai':'Inizia'} ${caso?'il caso clinico':'il quiz finale'}</button>`:`<p class="mut">Si apre dopo i passi 1–${L.length-1}.</p>`;
  }else if(!use.length){act=`<p class="mut">Nessuna domanda disponibile ora (dati in verifica).</p>`;}
  else{
   const pv=P.provaOggi(ps.id);
   act=(open?`<button class="btn" data-p="go" data-id="${esc(ps.id)}" data-k="lezione">${done?'Ripeti lezione':'Inizia lezione'}</button>`:`<p class="mut">Dopo il passo ${prev?prev.n:ps.n-1} · oppure mettiti alla prova</p>`)+
    (done?'':`<button class="btn alt" data-p="go" data-id="${esc(ps.id)}" data-k="prova"${pv?' disabled':''}>Lo so già: mettimi alla prova</button>${pv?'<small class="mut">Prova già fatta oggi: riprova domani.</small>':''}`);
  }
  // corso del corpo: ossa, reperi e muscoli si toccano anche sul modello 3D (la maestria è la stessa della lezione)
  const n3=open&&P.T3D[ps.tipo]&&P.corsoOf(sat).modulo==='corpo'?P.corpo3d([sat],ps.tipo).length:0;
  if(n3)act+=`<button class="btn alt" data-p="3d" data-id="${esc(ps.id)}">🧊 Tocca sul modello 3D</button>`;
  const pct=ps.tipo==='progetto'?'':` · ${Math.round(P.stepPct(ps)*use.length)}/${use.length} a maestria 2`;
  return `<li data-ps="${esc(ps.id)}" class="step ${i%2?'zr':'zl'}${done?' done':''}${open?' open':' lock'}${isG?' guide':''}"><div class="sc" aria-hidden="true">${done?'✓':`<span class="stpi">${STEPI[ps.tipo]||ps.n}</span>${open?'':'<span class="lk">🔒</span>'}`}</div>
   <div class="sb"><b>${ps.n}. ${esc(ps.nome)}${isG?' <span class="star" aria-label="consigliato">★</span>':''}</b><small>${PR[ps.tipo]||''}</small>
   <small class="mut">${state}${pct}${stars?` · <span aria-label="${stars} stelle su 3">${'⭐'.repeat(stars)}</span>`:''}</small>${act}</div></li>`;
 }).join('');
 const skip=sat.passi.filter(p=>p.salta).map(p=>p.nome).join(', '),nd=L.filter(P.stepDone).length,ca=P.calSat(sat);
 return `<div class="card info sat"><div class="kick">${host?`${esc(host.nome)} · ${esc(P.corsoOf(sat).nome)}`:`${esc(pl.nome)} · satellite`}</div><div class="sath"><h2>${esc(sat.nome)}</h2><span class="badge s-${st}">${symIcon(st)}${P.STATI[st]} · ${nd}/${L.length}</span></div>
  ${pbar(nd,L.length)}${ca?calSatHtml(sat,ca):''}${P.satPrima(sat)?`<p class="calsat">🔒 Si apre quando finisci «${esc(P.satPrima(sat).nome)}»: i satelliti si aprono uno dopo l'altro.</p>`:''}${satRev(sat)}
  ${skip?`<p class="mut">Passi saltati in questo satellite (non ci sono strutture): ${esc(skip)}.</p>`:''}<ol class="steps">${steps}</ol></div>${leggiHtml(sat)}${attHtml(sat)}${stratHtml(sat)}${ST.studiaCard([[sat.id,''],...L.map(ps=>[ps.id,'Passo '+ps.n+' · '+ps.nome])])}${ospitiHtml(sat,g)}`;
}
// satelliti ospiti (Test UCBM: l'anatomia dentro «Anatomia e fisiologia»), divisi per corso d'origine, con i passi scelti dal percorso
/**
 * @param {Object} sat satellite che ospita altri satelliti.
 * @param {Object} g passo guida.
 * @returns {string} HTML di «Anatomia da studiare» diviso per corso d'origine ('' senza ospiti).
 */
function ospitiHtml(sat,g){
 const O=P.ospiti(sat);if(!O.length)return '';
 const by=new Map();for(const s of O){const c=P.corsoOf(s);if(!by.has(c))by.set(c,[]);by.get(c).push(s);}
 const lit=O.filter(s=>P.lit(s)).length;
 return `<div class="card info osp"><div class="kick">Sulla figura</div><h2>Anatomia da studiare</h2>
  <p class="mut">Le strutture da riconoscere sulle figure, dai corsi di anatomia di Dextera: i progressi valgono anche in quei corsi e negli altri percorsi.</p>
  ${pbar(lit,O.length)}<p class="pn">${lit} accesi su ${O.length}</p>
  ${[...by].map(([c,L])=>{const ps=[...new Set(L.flatMap(s=>P.passi(s).map(x=>x.nome)))];
   return `<h3 class="lp">${esc(c.nome)}${ps.length<=2?` <span class="mut">· ${esc(ps.join(', '))}</span>`:''}</h3><ul class="sl">${L.map(s=>srow(s,g)).join('')}</ul>`;}).join('')}</div>`;
}
// luce del satellite e «Ripassa questo satellite» (solo con strutture nel calendario del ripasso)
/**
 * @param {Object} sat satellite.
 * @returns {string} HTML della luce e di «Ripassa questo satellite» ('' senza strutture nel ripasso).
 */
function satRev(sat){
 const ks=P.satReview(sat);if(!ks.length)return '';
 const lt=P.lit(sat)?Math.round(P.light(sat)*100):null,od=ks.filter(k=>P.daysTo(P.rev(k).due)<=0).length;
 return `<div class="srev">${lt!==null?`<p class="pn">Luce ${lt}%${lt<Math.round(P.R().ripasso.luce_min*100)?' · sotto il 70%: ripassa per riaccenderlo':''}</p>`:''}
  <button class="btn alt" data-p="ripsat">↻ Ripassa questo satellite</button><small class="mut">${ks.length} domande sulle strutture più deboli${od?` · ${od} da ripassare oggi`:''}</small></div>`;
}
// esame del pianeta (fase 2): si apre con tutti i satelliti accesi; superato dà il titolo «Esperto di…»
/**
 * @param {Object} pl pianeta.
 * @returns {string} HTML del riquadro dell'esame del pianeta (mancano satelliti, superato o pronto).
 */
function examCard(pl){
 const E=P.R().esame,miss=P.examMissing(pl),pass=P.examPassed(pl),last=P.examLast(pl),T=P.expertTitle(pl);
 const head=`<div class="kick">Esame del pianeta</div>`;
 if(miss)return `<div class="card info exam">${head}<p class="pn">Esame: ${miss===1?'manca 1 satellite':`mancano ${miss} satelliti`}</p>
  <p class="mut">Si apre quando tutti i satelliti di ${esc(pl.nome)} sono accesi. Superato, diventi «${esc(T)}».</p></div>`;
 const tries=last&&last.n?`<p class="mut">Tentativi: ${last.n}${last.best!=null?` · miglior punteggio ${last.best}/${E.domande}`:''}</p>`:'';
 if(pass)return `<div class="card info exam done">${head}<p class="title">🏅 <b>${esc(T)}</b></p><p class="mut">Esame superato${P.examDate(pl)?' il '+esc(P.itDate(P.examDate(pl))):''}. Puoi rifarlo per allenarti: il titolo e gli XP restano quelli.</p>
  ${tries}<button class="btn alt" data-p="esame">Rifai l'esame</button></div>`;
 return `<div class="card info exam">${head}<h2>Pronto per l'esame</h2>
  <p class="mut">${E.domande} domande, ${E.secondi} secondi ciascuna, senza aiuti né cuori, poi un caso clinico senza tempo. Con almeno ${E.soglia} giuste e il caso risolto diventi «${esc(T)}» (+${E.xp} XP).</p>
  ${tries}<button class="btn" data-p="esame">Inizia l'esame</button></div>`;
}
// data d'esame del pianeta (facoltativa): i ripassi delle sue strutture si avvicinano
/**
 * @param {Object} pl pianeta.
 * @returns {string} HTML del campo della data d'esame (da domani in poi) con la spiegazione.
 */
function examHtml(pl){
 const d=P.exams()[pl.id]||'',left=d?P.daysTo(d):null,min=new Date(Date.now()+864e5).toISOString().slice(0,10);
 return `<label class="exd"><span class="kick">Data dell'esame (facoltativa)</span><input type="date" data-p="exam" data-id="${esc(pl.id)}" value="${esc(d)}" min="${min}"></label>
  <p class="mut">${d&&left>0?`Esame tra ${left===1?'1 giorno':left+' giorni'}: i ripassi di questo pianeta si avvicinano, così ogni struttura si ripassa almeno 2 volte prima.`:d?'La data dell\'esame è passata: i ripassi tornano normali.':'Con una data, i ripassi di questo pianeta si accorciano per arrivare pronti all\'esame.'}</p>`;
}
/**
 * @returns {string} HTML del glossario chiuso con le parole dell'app.
 */
function glossary(){
 const G=[['Pianeta','una regione del corpo (arto inferiore, colonna e tronco…) o una grande parte della materia (encefalo, midollo…)'],['Satellite','una zona da studiare in 6 passi, come un piccolo progetto'],
  ['Passo','un problema piccolo: ossa, reperi, muscoli, connessioni, funzione, caso clinico'],['Maestria','quanto conosci una struttura, da 0 a 3, separata per nome, origine e inserzione, funzione'],
  ['Passo fatto','tutte le sue strutture almeno a maestria 2'],['In orbita','satellite con almeno un passo fatto'],['Acceso','satellite con tutti i passi fatti'],
  ['Stella guida ★','il passo che ti consigliamo adesso (prima il ripasso del giorno, se c\'è)'],
  ['Ripasso','una struttura a maestria 2 torna dopo 1, 3, 7, 14, 30 e 60 giorni; se sbagli riparte da 1 giorno'],
  ['Ripasso del giorno','al massimo 10 strutture al giorno, le più in ritardo; finirlo vale un giorno di serie'],
  ['Luce','quota delle strutture di un satellite acceso non in ritardo; sotto il 70% è da ripassare'],
  ['Esame del pianeta',`${P.R().esame.domande} domande a tempo e un caso clinico; si apre con tutti i satelliti del pianeta accesi e superato dà il titolo «Esperto di…»`],
  ['Brillante','satellite acceso con tutte le strutture a un intervallo di 30 giorni o più'],['Lo so già','una prova per saltare un passo che conosci già (una al giorno per passo)'],
  ['Cuori','3 per lezione: ogni errore ne toglie uno'],['Obiettivo del giorno','gli XP da fare oggi; con almeno 30 XP il giorno conta per la serie'],
  ['Scudo 🛡','uno ogni 7 giorni di serie (al massimo 2): salva la serie se salti un giorno'],['Da verificare','testo scritto dall\'AI, non ancora controllato da un docente'],
  [NOMI.dex,'il compagno di esplorazione di Dextera'],[NOMI.atlante,'l\'atlante anatomico 2D e 3D del sistema che studi']];
 return `<details class="gloss"><summary>Glossario: le parole dell'app</summary><dl>${G.map(([a,b])=>`<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl></details>`;
}

/* ---------- clic e scelte ---------- */
/**
 * Gestore dei clic della scheda Percorso (elementi con data-p; link con data-tr tracciati con traccia()). Con una lezione aperta passa
 * a lessonClick. Cambia ui (livello, modo, corso, satellite…), avvia lezioni, ripassi, simulazioni, prove ed esami, apre carosello,
 * reel, acquisti (openAcquisto), file .ics; manda gli eventi window «dextera-login», «dextera-iscrizioni» e «dextera-pk».
 * Effetti: «dextera-percorso-ui», save() dove cambia lo stato (ultimo satellite, ripasso), ridisegno con renderPath().
 * @param {MouseEvent} e
 * @returns {void}
 */
export function pathClick(e){
 {const tr=e.target.closest('a[data-tr]');if(tr){const [k,n]=tr.dataset.tr.split(':');traccia({verbo:'aperto',attivita:k==='live'?'live':'registrazione',oggetto:'lezione:'+n});return;}} // v0.237.0: link della live e della registrazione
 if(app.L){const f=e.target.closest('form');if(!f)lessonClick(e);return;}
 const b=e.target.closest('[data-p]');if(!b||b.tagName==='SELECT'||b.tagName==='INPUT')return;
 e.preventDefault();
 const a=b.dataset.p;
 if(a==='dexc'){const g=b.closest('.dxguida');if(!g)return;let t=g.nextElementSibling;
  // v0.182.0: anche toccando DEX nella riga; senza fumetto aperto (saluto già passato) se ne crea uno sotto la riga
  if(!t?.classList.contains('dxtalk')){g.insertAdjacentHTML('afterend','<div class="dxtalk"></div>');t=g.nextElementSibling;}
  // v0.170.0 (fase 4): 💬 dà i consigli sui dati veri, uno per tocco nell'ordine dell'elenco; finiti quelli, i consigli generali
  const L=V.consigliDa(datiConsiglio()),c=L[dxCi++%(L.length+1)];
  t.querySelector('.dxsay')?.remove();t.insertAdjacentHTML('afterbegin',c?dexBolla(c.momento,c.vars,'',true,null,c.azione):dexBolla('consiglio',{},'',true));dexPosa(t);return;}
 if(a==='dxpl'){const pl=P.corsi().flatMap(c=>P.pianeti(c)).find(p=>p.id===b.dataset.id),c=pl&&P.corsoNav(pl);if(!pl)return;if(c){ui.c=c.id;P.setCorso(ui.c);}ui.lvl='pianeta';ui.p=pl.id;keep();renderPath();$('panel').scrollTop=0;return;}
 if(a==='mode'){ui.mode=b.dataset.v;}
 else if(a==='lvl'){ui.lvl=b.dataset.lvl;if(ui.lvl==='pianeta')ui.p=b.dataset.id;if(ui.lvl==='satellite'&&b.dataset.id)ui.s=b.dataset.id;}
 else if(a==='planet'){ui.lvl='pianeta';ui.p=b.dataset.id;}
 else if(a==='corso'){const c=P.corsi().find(x=>x.id===b.dataset.id);if(c&&P.corsoChiuso(c)){ui.lock=c.id;ui.arr='';loadSblocchi(true);}else{ui.c=b.dataset.id;P.setCorso(ui.c);ui.lvl='sistema';ui.arr='';}}
 else if(a==='lockx'){ui.lock='';ui.lvl='universo';}
 else if(a==='lacq'){const o=offerteCorso(b.dataset.c).find(x=>x.id===b.dataset.id);if(!o)return;const st=(o.metodi||[]).find(m=>m.metodo==='stripe');
  openAcquisto(o.id,b.dataset.t||o.nome,{...o,...(st?{prezzo_cent:st.cent,promo:st.nome||null,promo_al:st.al||null}:{}),vetrina:true,corso:b.dataset.c});return;}
 else if(a==='arrivo'){ui.arr=ui.arr===b.dataset.id?'':b.dataset.id;}
 else if(a==='arrx'){ui.arr='';}
 else if(vetrinaAzione(b))return;
 else if(a==='gpan'){apriPannello(b);return;} // v0.270.0: «Nome galassia ▾»
 else if(a==='sgo'||a==='sskip'){const d=draft||{percorso:P.galassiaIniziale(),corsi:[]};P.setStudio(a==='sgo'?d.percorso:P.galassiaIniziale(),a==='sgo'?d.corsi:[]);draft=null;ui.lvl='universo';ui.c='';P.setCorso('');save();keep();renderPath();return;}
 else if(a==='sat'){ui.lvl='satellite';ui.s=b.dataset.id;P.setLast(ui.s);save();}
 // v0.262.0: passo toccato sulla mappa (o raggiunto con lo zoom): si apre il satellite e la scheda va su quel passo
 else if(a==='step'){ui.lvl='satellite';ui.s=b.dataset.id;P.setLast(ui.s);save();keep();renderPath();vaiPasso(b.dataset.step);return;}
 else if(a==='cont'){const g=P.guide();ui.lvl='satellite';ui.s=g.sat.id;keep();if(P.stepOpen(g.sat,g.ps)&&(g.ps.tipo!=='progetto'||P.passi(g.sat).slice(0,-1).every(P.stepDone)))return go(g.sat,g.ps,g.ps.tipo==='progetto'?(P.casoOf(g.sat)?'caso':'quiz'):'lezione');}
 else if(a==='rip'){let ks=P.dailyLeft();if(!ks.length){ks=P.moreDaily();save();}keep();if(!startReview(P.slotsOf(ks),{daily:true})){toast('Niente da ripassare adesso.');renderPath();return;}return hooks.setTab('path');}
 else if(a==='ripsat'){const sat=P.satById(ui.s);keep();if(!startReview(P.slotsOf(P.satReview(sat)),{sat})){toast('Niente da ripassare in questo satellite.');renderPath();return;}return hooks.setTab('path');}
 else if(a==='sim'){keep();if(!startSim()){toast('La simulazione non è ancora disponibile.');renderPath();return;}return hooks.setTab('path');}
 else if(a==='amm'){keep();if(!startAmm(b.dataset.id)){toast('La prova non è ancora disponibile.');renderPath();return;}return hooks.setTab('path');}
 else if(a==='esame'){const pl=P.pianeti().find(p=>p.id===ui.p);keep();if(!pl||!startExam(pl)){toast('L\'esame non è ancora disponibile.');renderPath();return;}return hooks.setTab('path');}
 else if(a==='3d'){const sat=P.satById(ui.s),ps=P.passi(sat).find(p=>p.id===b.dataset.id);if(sat&&ps){keep();return hooks.play3d(ps.tipo,sat.id);}}
 else if(a==='studia'){keep();ST.openItem(b.dataset.id,{recall:it=>{const sl=ST.recallSlots(it);if(!startReview(sl,{sat:sl[0]?.sat||null,label:it.titolo})){toast('Nessuna domanda disponibile per questo contenuto.');return;}hooks.setTab('path');}});return;}
 else if(a==='go'){const sat=P.satById(ui.s),ps=P.passi(sat).find(p=>p.id===b.dataset.id);keep();if(sat&&ps&&P.passoCal(sat,ps)){toast(`Questo passo si apre ${P.quandoApre(P.passoCal(sat,ps),sat)}.`);renderPath();return;}return go(sat,ps,b.dataset.k);}
 else if(a==='leggi'||a==='leggim'){const sat=P.satById(ui.s);keep();if(sat)apriLeggi(sat,{mente:a==='leggim'});return;}
 else if(a==='pk'){keep();window.dispatchEvent(new CustomEvent('dextera-pk',{detail:{pk:b.dataset.pk,act:b.dataset.act,sat:b.dataset.sat||null}}));return;}
 else if(a==='calr'){loadCalendario(true);return;}
 // v0.277.0: giorni e ora di studio (senza docente); nessun XP
 else if(a==='rtok'){const c=b.closest('.rtcard'),g=[...c.querySelectorAll('input[name=rtg]:checked')].map(x=>+x.value),o=c.querySelector('#rtora')?.value||'';
  if(!g.length||!/^\d{2}:\d{2}$/.test(o)){const er=c.querySelector('.rterr');er.textContent=!g.length?'Scegli almeno un giorno, oppure «Non ora».':'Scegli l\'ora.';return;}
  scegliRitmo(S,{giorni:g,ora:o});ui.rtEd=false;save();toast(`⏰ Promemoria ${sceltaTesto(S.ritmo)}.`);}
 else if(a==='rtno'){scegliRitmo(S,null,true);ui.rtEd=false;save();toast('Va bene: puoi scegliere giorni e ora quando vuoi dal riquadro del ritmo.');}
 else if(a==='rted'){ui.rtEd=true;}
 else if(a==='rtx'){ui.rtEd=false;}
 else if(a==='reel'){apriReel();return;}
 else if(a==='ics'){const L=lezioniDi(P.percorsoId()),one=b.dataset.id?L.filter(l=>l.classe+':'+l.numero===b.dataset.id):L.filter(l=>fase(l)!=='finita'&&fase(l)!=='senza');if(L.length)scaricaIcs(one,galNome(),one.length===1?`lezione-${one[0].numero}.ics`:'lezioni.ics');return;}
 keep();renderPath();
 if(a==='lvl'||a==='planet'||a==='sat')$('panel').scrollTop=0;
 const f=$('panel').querySelector('.crumbs [aria-current]');f?.setAttribute('tabindex','-1');
 if(a==='rted')$('panel').querySelector('.rtg input')?.focus();else if(a.startsWith('rt'))$('panel').querySelector('[data-p=rted]')?.focus(); // v0.277.0: il fuoco resta sul riquadro del ritmo
}
/**
 * @param {Object} sat satellite.
 * @param {Object} ps passo.
 * @param {'lezione'|'prova'|'caso'|'quiz'} kind tipo di lezione.
 * @returns {void} avvia la lezione (startLesson) e passa alla scheda; senza domande toast e ridisegno.
 */
function go(sat,ps,kind){
 if(!startLesson(sat,ps,kind)){toast('Nessuna domanda disponibile per questo passo.');renderPath();return;}
 hooks.setTab('path');
}
/**
 * Gestore dei cambi: «Cosa studi?» (bozza alla prima apertura, altrimenti P.setStudio subito), data d'esame del pianeta (P.setExam),
 * obiettivo del giorno (P.setGoal). Effetti: save(), «dextera-percorso-ui», toast, renderPath().
 * @param {Event} e
 * @returns {void}
 */
export function pathChange(e){
 // «Cosa studi?» (solo i sistemi, v0.270.0): nella prima apertura cambia la bozza, nell'universo vale subito
 const sp=e.target.closest('input[data-p=spercorso]'),sc=e.target.closest('input[data-p=scorso]');
 if(sp&&!S.studio){draft={percorso:sp.value,corsi:[]};studioScreen();$('panel').querySelector('.pmenu summary')?.focus({preventScroll:true});return;}
 if(sc){
  const box=e.target.closest('.card'),ids=[...box.querySelectorAll('input[data-p=scorso]')],pid=S.studio?P.percorsoId():(draft?.percorso||P.galassiaIniziale());
  let sel=ids.filter(x=>x.checked).map(x=>x.value);if(sel.length===ids.length)sel=[];
  if(!ids.some(x=>x.checked)){sc.checked=true;toast('Tieni almeno un sistema.');return;}
  if(!S.studio){draft={percorso:pid,corsi:sel};studioScreen();return;}
  P.setStudio(pid,sel);save();keep();renderPath();toast('Sistemi aggiornati');
  return;
 }
 const x=e.target.closest('input[data-p=exam]');
 if(x){const v=/^\d{4}-\d{2}-\d{2}$/.test(x.value)&&P.daysTo(x.value)>0?x.value:'';P.setExam(x.dataset.id,v);save();renderPath();toast(v?'Data dell\'esame salvata':'Data dell\'esame tolta');return;}
 const s=e.target.closest('select[data-p=goal]');if(!s)return;
 P.setGoal(+s.value);save();renderPath();
}
/**
 * Cambia la galassia (dal pannello delle galassie, v0.270.0). Alla prima apertura cambia solo la scelta in corso di «Cosa studi?»;
 * poi apre la galassia nuova al suo livello più alto, tenendo i sistemi scelti che ci sono anche lì (altrimenti tutti).
 * @param {string} pid id della galassia
 */
export function cambiaGalassia(pid){
 if(!P.percorsiCat().some(x=>x.id===pid&&x.ok))return;
 if(!S.studio){draft={percorso:pid,corsi:[]};studioScreen();return;}
 if(pid===P.percorsoId()){ui.lvl='universo';keep();renderPath();return;}
 const ok=new Set(P.corsiDi(pid).map(c=>c.id)),sel=(S.studio.corsi||[]).filter(x=>ok.has(x));
 P.setStudio(pid,sel);ui.c='';P.setCorso('');ui.lvl='universo';ui.lock='';ui.arr='';save();keep();renderPath();$('panel').scrollTop=0;toast('Galassia: '+pName());
}
/**
 * @param {SubmitEvent} e invio di un modulo: va alla lezione aperta (risposte scritte), altrimenti ignorato.
 */
export function pathSubmit(e){if(app.L)lessonSubmit(e);}
