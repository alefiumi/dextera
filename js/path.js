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
import {VP,vpLoad,vpPer,prezzoHtml,openAcquisto,acqLoad} from './acquisti.js'; // v0.217.0: prezzi e acquisto nella vetrina
import {offerteCorso,loadSblocchi} from './sblocchi.js'; // v0.226.0: sistemi a pagamento a parte
import {lezioniDi,fase,apreTxt,quandoTxt,scaricaIcs,loadCalendario,ora} from './calendario.js'; // v0.228.0: lezioni dal vivo e sblocco per data
import {wireMap,zoomBar,forgetMap} from './mapnav.js';
import {openCarosello} from './carosello.js'; // v0.229.0: «Leggi e guarda» a schede
import {videoInfo,refreshVideo,videoFresco} from './video.js'; // v0.231.0: video delle schede (id di YouTube dal server)
import {reelInfo,refreshReel,reelFresco,openReel,setReelChange} from './reel.js'; // v0.232.0: reel verticali della galassia

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const UK='dextera-percorso-ui';
export const giorni=n=>(n||0)===1?'1 giorno di fila':`${n||0} giorni di fila`;
let ui={lvl:'sistema',p:'',s:'',mode:'mappa',c:''};
try{ui={...ui,...JSON.parse(localStorage.getItem(UK)||'{}')};}catch(e){}
P.setCorso(ui.c); // corso aperto (ui.c, '' = quello del percorso pubblicato)
const keep=()=>{try{localStorage.setItem(UK,JSON.stringify(ui));}catch(e){}};
let hooks={useMod:()=>{},setTab:()=>{},play3d:()=>{}};
// ui.js passa useMod e setTab (niente import circolari)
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
const probOf=c=>P.isUcbm(c)?PROBQ:P.stileLuiss(c)?PROBL:P.isQuizC(c)?PROBM:c.modulo==='cervello'?PROBN:c.modulo==='cuore'||c.modulo==='polmoni'?PROBT:PROB;
const ICO={corpo:'🦴',cervello:'🧠',cuore:'🫀',polmoni:'🫁'};
export const icoOf=c=>ICO[c?.modulo]||'🎓';
// test UCBM: riquadro della simulazione (sempre aperta) e materie ancora in arrivo, nel sistema del corso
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
function ammCard(C){
 if(!P.stileLuiss(C))return '';
 const pr=prove(),Rs={minuti:75,domande:50,...(P.R().luiss?.simulazione||{})};
 // v0.236.0 (fase 11): simulazioni e prova finale del Corso Standard ABA si aprono alla fine della loro lezione dal vivo (p.apre)
 const cards=pr.map(p=>{const l=ultima(p.id),mm=Math.round(p.sec/60),part=p.id==='partenza',chiusa=!!p.apre;
  const kick=part?'Da dove parti':p.id==='finale'?'Prova finale':'Simulazione';
  const quando=p.lezione?(chiusa?` 🔒 Si apre alla fine della lezione dal vivo ${p.lezione}, ${esc(apreTxt(p.apre))}.`:` Sugli argomenti fino alla lezione ${p.lezione}.`):' Sempre aperta.';
  return `<div class="card info exam${chiusa?' chiusa':''}"><div class="kick">${kick}</div><h2>${chiusa?'<span aria-hidden="true">🔒</span> ':''}${esc(p.nome)}</h2>
   <p class="mut">${p.n} quesiti, ${mm} minuti, ${Rs.solo_avanti===false?'':'solo in avanti, '}+1 / ${String(Rs.sbagliata??-.25).replace('.',',').replace('-','−')} / 0.${part?' Una fotografia per area, non un voto: fallo prima di cominciare i satelliti.':''}${quando}</p>
   ${l?`<p class="pn">Ultima: ${String(l.pt).replace('.',',')} punti su ${l.n} (${esc(P.itDate(l.d))})</p>`:''}
   ${chiusa?`<button class="btn" disabled aria-disabled="true">${esc(p.nome)}: non ancora aperta</button>`:`<button class="btn" data-p="amm" data-id="${esc(p.id)}">${l?'Rifai':'Inizia'} ${part?'il test':'la prova'}</button>`}</div>`;}).join('');
 const solo=pr.every(p=>p.id==='partenza');
 return cards+`<div class="card info"><p class="mut"><small>Preparazione di Dextera, non prodotta né approvata da LUISS.${solo?' Le simulazioni complete «stile LUISS» arriveranno qui.':''}${(()=>{const A=P.pianetiArrivo(C);return A.length?` In arrivo anche ${A.length===1?'il pianeta':'i pianeti'} ${esc(A.map(x=>x.nome).join(', '))}.`:'';})()} Materiali ufficiali: <a href="${LINK_UFFICIALE}" target="_blank" rel="noopener">pagina di preparazione al test</a>.</small></p></div>`;
}
// nome del percorso aperto (catalogo di index.json)
const pName=()=>(P.percorsiCat().find(x=>x.id===P.percorsoId())||{nome:app.PERCORSO?.nome||'Percorso completo'}).nome;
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
const symIcon=st=>`<svg class="si" viewBox="-11 -11 22 22" width="22" height="22" aria-hidden="true">${sym(st)}</svg>`;
// testo su più righe nell'SVG (al massimo ~16 caratteri per riga)
function lines(t,max=16){const w=String(t).split(' '),out=[''];for(const x of w){if((out.at(-1)+' '+x).trim().length>max&&out.at(-1))out.push(x);else out[out.length-1]=(out.at(-1)+' '+x).trim();}return out;}
const svgText=(x,y,t,cls,max,lh=14)=>lines(t,max).map((l,i)=>`<text x="${x}" y="${y+i*lh}" text-anchor="middle" class="${cls}">${esc(l)}</text>`).join('');

/* ---------- disegno ----------
   Due zone: .pmain (briciole e mappa, o l'elenco) e .pside (Continua, giorno, riquadro del livello o i passi del satellite).
   Telefono: una sotto l'altra, la mappa intera nello schermo. Computer in orizzontale: mappa a sinistra, riquadro a destra. */
// stelle del fondo: sempre le stesse (generatore pseudo-casuale con seme fisso), niente movimento; anche fuori dal viewBox,
// così sul computer (riquadro più largo del disegno) il cielo riempie tutto il riquadro
function stars(w,h,n,seed=7){let x=seed,o='';const r=()=>(x=(x*16807)%2147483647)/2147483647;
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
const sunIdx=c=>Math.max(0,app.MAPPA.corsi.indexOf(c))%SUNS.length;
const DEFS=`<defs>${SUNS.map(([a,b,c],i)=>`<radialGradient id="gsun${i}" cx=".38" cy=".35" r=".7"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient><radialGradient id="ghs${i}"><stop offset=".55" stop-color="${b}" stop-opacity=".35"/><stop offset="1" stop-color="${b}" stop-opacity="0"/></radialGradient>`).join('')}
 <radialGradient id="gcore"><stop offset="0" stop-color="#fff4d6" stop-opacity=".55"/><stop offset=".35" stop-color="#c4b5fd" stop-opacity=".22"/><stop offset="1" stop-color="#6366f1" stop-opacity="0"/></radialGradient>
 ${['#8b5cf6','#3b82f6','#ec4899'].map((c,k)=>`<radialGradient id="gneb${k}"><stop offset="0" stop-color="${c}" stop-opacity=".16"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')}
 <radialGradient id="ghalo"><stop offset=".55" stop-color="#f6b93b" stop-opacity=".35"/><stop offset="1" stop-color="#f6b93b" stop-opacity="0"/></radialGradient>
 <radialGradient id="glit" cx=".38" cy=".35" r=".7"><stop offset="0" stop-color="#fff3c4"/><stop offset="1" stop-color="#f0b429"/></radialGradient>
 <radialGradient id="goff" cx=".38" cy=".35" r=".7"><stop offset="0" stop-color="#6b7499"/><stop offset="1" stop-color="#363d5e"/></radialGradient>
 ${PCS.flatMap((F,f)=>F.map(([a,b],k)=>`<radialGradient id="gp${f}-${k}" cx=".38" cy=".35" r=".7"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient><radialGradient id="gh${f}-${k}"><stop offset=".45" stop-color="${a}" stop-opacity=".55"/><stop offset="1" stop-color="${b}" stop-opacity="0"/></radialGradient>`)).join('')}</defs>`;
const svgOpen=(h,label,w=360)=>`<svg class="map" viewBox="0 0 ${w} ${h}" role="group" aria-label="${esc(label)}">${DEFS}${stars(w,h,Math.round(w*h/500))}`;
// colore del pianeta: famiglia del sole del suo corso, tono dalla posizione nel corso
const pcol=pl=>{const c=P.corsoOf(pl),F=PCS[sunIdx(c)];return sunIdx(c)+'-'+Math.max(0,P.pianeti(c).indexOf(pl))%F.length;};
// pianeta con la sua luce (planetGlow in percorso.js): da iniziare colorato ma scuro (velo) e senza alone; poi l'alone cresce e
// il velo si toglie man mano che si avanza; dopo l'esame cala piano piano quando si avvicina il ripasso; orologio se da ripassare
function planetBody(pl,x,y,r){
 const g=P.planetGlow(pl),v=g.v,f=n=>n.toFixed(2),i=pcol(pl);
 const halo=v>0?`<circle cx="${x}" cy="${y}" r="${f(r*(1.35+.75*v))}" fill="url(#gh${i})" opacity="${f(.25+.75*v)}"/>`:'';
 const body=`<circle cx="${x}" cy="${y}" r="${r}" fill="url(#gp${i})"/>`;
 const veil=g.st==='nuovo'?.32:.4*(1-v),vl=veil>.01?`<circle cx="${x}" cy="${y}" r="${r}" fill="#05071a" opacity="${f(veil)}"/>`:'';
 const ring=g.st==='esperto'&&v>.9?`<circle cx="${x}" cy="${y}" r="${f(r+3)}" fill="none" stroke="#fde68a" stroke-opacity=".7" stroke-width="1.2"/>`:'';
 const cr=Math.max(5,r*.32),cx=f(x+r*.72),cy=f(y-r*.72);
 const clk=g.st==='ripassare'&&r>=10?`<circle cx="${cx}" cy="${cy}" r="${f(cr)}" class="sy rip"/>${CLOCK(+cx,+cy,cr-1)}`:'';
 return halo+body+vl+ring+clk;
}
// testo della luce di un pianeta per le etichette e il lettore di schermo
const glowTxt=g=>g.st==='corso'?`${P.PSTATI.corso} · ${Math.round(g.p*100)}%`:P.PSTATI[g.st];
const sun=(x,y,r,c)=>{const i=sunIdx(c);return `<circle cx="${x}" cy="${y}" r="${r*1.9}" fill="url(#ghs${i})"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#gsun${i})"/>`;};

// avviso dei passi fatti e dei satelliti accesi: uno o due per nome, di più in un riassunto breve
function rwText(rw){
 if(rw.length<=2)return rw.map(r=>r.t==='satellite'?`🌟 ${r.sat.nome} acceso! +${r.xp} XP`:`🎉 ${r.ps.nome} (${r.sat.nome}) fatto! +${r.xp} XP`).join(' · ');
 const ns=rw.filter(r=>r.t==='satellite').length,np=rw.length-ns,xp=rw.reduce((a,r)=>a+r.xp,0);
 return `🎉 ${[np?`${np} ${np===1?'passo fatto':'passi fatti'}`:'',ns?`${ns} ${ns===1?'satellite acceso':'satelliti accesi'}`:''].filter(Boolean).join(' e ')}! +${xp} XP`;
}
export function renderPath(){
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
 const bc=`<div class="crumbs" role="navigation" aria-label="Dove sei">${crumbs.map(([l,n,id],i)=>i===crumbs.length-1?`<span aria-current="page">${esc(n)}</span>`:`<button class="lnk" data-p="lvl" data-lvl="${l}"${id?` data-id="${esc(id)}"`:''}>${esc(n)}</button><span aria-hidden="true"> › </span>`).join('')}</div>`;
 const IC={mappa:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><ellipse cx="12" cy="12" rx="10" ry="4.2" fill="none" transform="rotate(-20 12 12)"/></svg>',elenco:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" fill="none"/></svg>'};
 const tog=`<div class="seg2" role="group" aria-label="Vista">${[['mappa','Mappa'],['elenco','Elenco']].map(([v,n])=>`<button data-p="mode" data-v="${v}" aria-pressed="${ui.mode===v}" title="${n}">${IC[v]}<span class="sr">${n}</span></button>`).join('')}</div>`;
 // nel satellite la mappa mostra il suo pianeta con il satellite evidenziato (sul telefono è nascosta: contano i passi)
 const mapBody=ui.mode==='elenco'?`<div class="lcard">${listHtml(g)}</div>`:`<div class="mapw">${ui.lvl==='universo'?universeSvg():ui.lvl==='sistema'?systemSvg(g):planetSvg(curP,g,ui.lvl==='satellite'?sat:null)}<div class="mapbar"><p class="maph" aria-hidden="true">${ui.lvl==='universo'?'Tocca un sistema per aprirlo':(ui.lvl==='sistema'?'Tocca un pianeta':'Tocca un satellite')+' · pizzica o trascina per esplorare'}</p>${zoomBar()}</div></div>`;
 const side=ui.lvl==='satellite'?satHtml(sat,g):infoHtml(g,curP);
 // v0.228.0: «Prossima lezione» nella galassia e nel sistema; dalla vigilia (o durante la live) sopra «Continua»
 const lz=ui.lvl==='universo'||ui.lvl==='sistema'?lezioneCard():{html:'',vicina:false};
 // v0.232.0: «🎬 Reel» nella galassia, se acceso (o per lo staff, in anteprima)
 const rc=ui.lvl==='universo'?reelCard():'';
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
  <div class="pside">${dxSide?dxBlock:''}${ui.lvl==='satellite'?side+topHtml(g):lz.vicina?lz.html+topHtml(g)+rc+side:topHtml(g)+lz.html+rc+side}${glossary()}</div></div>`;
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
 if(ui.mode!=='elenco')wireMap($('panel').querySelector('.map'),ui.lvl==='universo'?'u':ui.lvl==='sistema'?'s:'+C.id:'p:'+curP.id,mapFocus);
}
// «Ripasso del giorno» (fase 2): accanto a Continua; con dei ripassi da fare oggi ha lui la stella guida
const ripDue=()=>P.dailyLeft().length;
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
  <p class="mut">Ogni galassia è un percorso di studio (Completo, MCB, Test UCBM…): è lo stesso universo visto con lenti diverse e i progressi valgono in tutte. Ogni sistema solare è una materia: i pianeti sono le sue unità, i satelliti gli argomenti da studiare. I sistemi che segni vengono prima e da loro partono Continua e il Ripasso del giorno.</p>
  ${studioForm(P.percorsoId(),S.studio?.corsi||[],false)}
  ${pbar(lit,all.length)}<p class="pn">${esc(C.nome)}: ${lit} satelliti accesi su ${all.length}</p></div>`;
 return `<div class="card info"><div class="kick">Sistema · ${esc(pName())}</div><h2>${esc(C.nome)}</h2>
  <p class="mut">${P.pianeti().length} pianeti e ${all.length} satelliti, tutti aperti: parti ${neuroC(C)||P.isQuizC(C)?'dall\'argomento':'dalla regione'} che stai studiando a lezione. Tocca un pianeta per vedere i suoi satelliti.</p>${P.corsi().length>1?`<button class="lnk" data-p="lvl" data-lvl="universo">Cambia sistema</button>`:''}
  ${pbar(lit,all.length)}<p class="pn">${lit} satelliti accesi su ${all.length}</p>${legend()}</div>${ammCard(C)}${ST.studiaCard([[C.id,'']])}${simCard(C)}`;
}
// satelliti ancora senza domande di un pianeta pronto (galassia LUISS): solo il nome e il programma, fuori dai conti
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
function statoVideo(z){
 const v=videoInfo(z.video);if(!v)return {stato:'manca'};
 if(!v.sbloccato)return {stato:'chiuso',minuti:v.minuti};
 return {...v,stato:v.yt&&online()?'ok':'rete'};
}
function rispostaVideo(z,ok){
 ding(ok);if(ok)S.ok=(S.ok||0)+1;else S.ko=(S.ko||0)+1;
 let xp=0;const k=String(z.video);S.vidq=S.vidq||{};
 if(ok&&!S.vidq[k]){xp=P.R().xp.giusta;P.gain(xp,false);S.vidq[k]=new Date().toISOString();}
 save();return xp;
}
const leggiHtml=sat=>{const L=sat.leggi;if(!L||!(L.sezioni||[]).length)return '';const n=L.sezioni.length;
 {const sc=P.satCal(sat);if(sc)return `<div class="card info leggi lgchiuso"><span class="kick">📖 Leggi e guarda</span><p class="mut">🔒 Si apre ${esc(apreTxt(sc))}, due giorni prima della lezione dal vivo: ${n} schede da leggere prima della lezione.</p></div>`;} // v0.228.0
 const v=(S.visti||{})[sat.id];
 return `<div class="card info leggi"><span class="kick">📖 Leggi e guarda</span><p class="mut">${n} schede · circa ${lgMin(L)} min · da verificare${v?` · <b class="lgok">✓ letto${v.t?' il '+esc(new Date(v.t).toLocaleDateString('it',{day:'numeric',month:'numeric'})):''}</b>`:''}</p>
  <button class="btn${v?' alt':''}" data-p="leggi">${v?'📖 Rileggi «Leggi e guarda»':'📖 Leggi e guarda'}</button></div>`;};
async function apriLeggi(sat){
 const L=sat.leggi;if(!L||!(L.sezioni||[]).length)return;
 // v0.231.0: con schede video si rilegge dal server (al massimo 2 s) per avere gli id di YouTube di questa apertura
 if(L.sezioni.some(z=>z.tipo==='video')&&!videoFresco()&&online())await Promise.race([refreshVideo(),new Promise(r=>setTimeout(r,2000))]);
 if(P.satCal(sat)){toast(`«Leggi e guarda» si apre ${apreTxt(P.satCal(sat))}.`);return;}
 // registrazione della lezione del satellite (fase 4): link solo dopo la fine, in memoria
 let reg=null;const lz=+sat.lezione?lezioniDi(P.percorsoId()).filter(l=>l.numero===+sat.lezione):[];
 const fin=lz.find(l=>fase(l)==='finita'&&l.link_registrazione)||lz.find(l=>fase(l)==='finita')||lz[0];
 if(fin){const ok=fase(fin)==='finita';reg={testo:`Registrazione della lezione ${fin.numero}`,url:ok?fin.link_registrazione:null,
  nota:!ok?`Arriva qui dopo la lezione dal vivo (${quandoTxt(fin)}).`:!online()?'📶 Serve la connessione per guardarla.':'Arriva qui appena il docente la inserisce.'};}
 else if(L.registrazione)reg={testo:L.registrazione,url:null,nota:'Arriva dopo la lezione dal vivo.'};
 const ps=P.passi(sat)[0],okP=!!ps&&P.stepOpen(sat,ps)&&!P.passoCal(sat,ps)&&ps.tipo!=='progetto'&&P.usable(ps).length>0;
 const avvio=ps?{ok:okP,testo:`${P.stepDone(ps)?'Ripeti':'Inizia'} il passo 1: ${ps.nome}`,nota:P.passoCal(sat,ps)?`Il passo 1 si apre ${apreTxt(P.passoCal(sat,ps))}.`:'Il passo 1 non è ancora disponibile.'}:null;
 openCarosello({titolo:sat.nome,sat:sat.id,schede:L.sezioni,nota:'da verificare',registrazione:reg,avvio,video:statoVideo,risposta:rispostaVideo,
  fine:()=>{S.visti=S.visti||{};if(!S.visti[sat.id]){S.visti[sat.id]={g:P.percorsoId(),t:new Date().toISOString()};save();}},
  onAvvio:()=>{if(ui.s===sat.id&&okP)go(sat,ps,'lezione');else renderPath();},
  close:()=>{renderPath();$('panel').querySelector('[data-p=leggi]')?.focus({preventScroll:true});}});
}
/* v0.232.0 (Corso Standard ABA, fase 8, reel.js): reel verticali della galassia. Il server dà solo i reel aperti (galassia, prodotto, data della
   lezione); qui l'ordine: in cima quelli dei satelliti con strutture nel Ripasso del giorno (daily()), poi l'ordine del gestionale.
   La domanda dopo il video dà regole.json → xp.giusta solo alla prima risposta giusta per reel (S.reelq {id: data}) e conta fra giuste e
   sbagliate, come la domanda dei video delle schede; niente maestria né ripasso. Guardare non dà XP. */
setReelChange(()=>{if(app.tab==='path'&&!app.L&&ui.lvl==='universo')renderPath();});
const satRipasso=()=>{const s=new Set();for(const k of P.daily().keys){const e=P.revEntry(k);if(e&&e.sat)s.add(e.sat.id);}return s;};
function reelCard(){
 const g=P.percorsoId();if(!reelFresco(g)&&online())refreshReel(g);
 const d=reelInfo(g);if(!d||!(d.acceso||d.staff)||!(d.items.length||d.chiusi))return '';
 const n=d.items.length,rip=satRipasso(),nr=d.items.filter(x=>rip.has(x.nodo)).length;
 return `<div class="card info reelcard"><span class="kick">🎬 Reel${!d.acceso?' · spenti per gli studenti (anteprima dello staff)':''}</span>
  <p class="mut">${n?`${n} video brevi da scorrere${nr?` · ${nr} sugli argomenti da ripassare oggi`:''}`:'Nessun video ancora aperto'}${d.chiusi?` · altri ${d.chiusi} si aprono più avanti`:''}.</p>
  ${n?'<button class="btn" data-p="reel">🎬 Guarda i reel</button>':''}</div>`;
}
function rispostaReel(r,ok){
 ding(ok);if(ok)S.ok=(S.ok||0)+1;else S.ko=(S.ko||0)+1;
 let xp=0;const k=String(r.id);S.reelq=S.reelq||{};
 if(ok&&!S.reelq[k]){xp=P.R().xp.giusta;P.gain(xp,false);S.reelq[k]=new Date().toISOString();}
 save();return xp;
}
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
const shortTxt=t=>Number.isFinite(t)?apreTxt(t).replace(/ alle .*/,''):'quando sarà fissata la data';
const satsLez=n=>{const o=[];for(const c of P.corsi())for(const p of P.pianeti(c))for(const s of P.satelliti(p,c))if(+s.lezione===n)o.push(s.nome);return o;};
const titLez=l=>l.titolo||satsLez(l.numero).join(' · ');
const extA=(u,t,cls,tr)=>`<a class="btn ${cls||''}" href="${esc(u)}"${tr?` data-tr="${esc(tr)}"`:''} target="_blank" rel="noopener noreferrer">${t} <span aria-hidden="true">↗</span><span class="sr"> (si apre fuori dall'app)</span></a>`;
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
function calSatHtml(sat,ca){
 const sc=P.satCal(sat),l=ca.lez;
 return `<p class="calsat">🎓 <b>Lezione dal vivo ${l.numero}</b> · ${esc(quandoTxt(l))}${sc?`<br>🔒 Si apre ${esc(apreTxt(sc))}: due giorni prima della lezione il passo 1 e «Leggi e guarda», all'inizio della lezione i passi 2 e 3.`:''}</p>`;
}
const stratHtml=sat=>sat.strategia?`<details class="card info strat" open><summary><span class="kick">Strategia</span> <small class="mut">da verificare</small></summary>${String(sat.strategia).split(/\n+/).filter(Boolean).map(x=>`<p>${esc(x)}</p>`).join('')}</details>`:'';
// riga sulla luce del pianeta nel suo riquadro: a parole cosa dice il disegno
function glowHtml(pl){
 const g=P.planetGlow(pl);
 const t={nuovo:'Il pianeta è spento: si accende man mano che fai i passi dei suoi satelliti.',
  corso:`Il pianeta si sta accendendo: ${Math.round(g.p*100)}% della strada fatta.`,
  pronto:"Tutti i satelliti sono accesi: supera l'esame per dare al pianeta la luce piena.",
  esperto:g.f>=.99?'Luce piena: hai superato l\'esame e i ripassi sono in ordine.':'Il pianeta si scurisce piano piano quando si avvicina il ripasso: ripassa per tenerlo acceso.',
  ripassare:'Alcune strutture sono da ripassare: il pianeta si è scurito. Ripassa per riaccenderlo.'}[g.st];
 return `<p class="glow"><b>${esc(P.PSTATI[g.st])}.</b> ${esc(t)}</p>`;
}
// lune intorno a un pianeta nel sistema: una per satellite, nel colore del suo stato, con il nome (si vede ingrandendo) e toccabili
// quando la mappa è ingrandita (class mo, data-z: con Tab la mappa ingrandisce su di loro)
function moons(x,y,ss,rr,a0,g){
 return ss.map((s,k)=>{const a=(a0+k*360/ss.length)*Math.PI/180,mx=+(x+rr*Math.cos(a)).toFixed(1),my=+(y+rr*Math.sin(a)).toFixed(1),st=P.look(s);
  const dot=st==='ripassare'?`<circle cx="${mx}" cy="${my}" r="6.5" class="sy rip"/>`:st==='acceso'||st==='brillante'?`<circle cx="${mx}" cy="${my}" r="6.5" fill="url(#glit)"/>`:st==='orbita'?`<circle cx="${mx}" cy="${my}" r="5.2" class="sy orb" stroke-width="2.6"/>`:`<circle cx="${mx}" cy="${my}" r="6" class="moon"/>`;
  const below=Math.sin(a)>-.2,ly=below?my+15:my-11-9*(lines(s.nome,14).length-1);
  return `<a href="#" class="mo" data-p="sat" data-id="${esc(s.id)}" data-z="1" role="button" aria-label="${esc(s.nome)}: ${P.STATI[st]}${s===g.sat?', consigliato':''}"><circle cx="${mx}" cy="${my}" r="11" class="hit"/>${dot}
   <g class="zl">${lines(s.nome,14).map((l,i)=>`<text x="${mx}" y="${ly+i*9}" text-anchor="middle" class="lab sm">${esc(l)}</text>`).join('')}</g></a>`;}).join('');
}
/* ---------- «Cosa studi?» (fase 6) ----------
   Scelta del percorso (catalogo di index.json: quelli senza file sono «in arrivo») e dei corsi. Alla prima apertura del Percorso a tutto
   schermo (studioScreen), poi nel riquadro dell'universo, dove ogni modifica vale subito. Salvata in S.studio → tabella dextera_studio. */
let draft=null; // scelta in corso nella schermata della prima apertura {percorso, corsi}
/* v0.192.0: vetrina (docs/universo.md sezione 6): galassie a pagamento o su iscrizione, con il lucchetto. Con l'account «Chiedi l'iscrizione»
   apre Impostazioni → Iscrizioni e pagamenti; senza, «Accedi o registrati». */
function vetrinaHtml(){
 const L=P.vetrinaCat();if(!L.length)return '';const acc=!!account.user;
 vetrinaPrezzi(acc);
 return `<fieldset class="pstudio vetr"><legend class="kick">🔒 In vetrina</legend><p class="mut">Corsi a pagamento o su iscrizione. ${acc?'Tocca un corso per vederlo, acquistarlo o chiedere l\'iscrizione.':'Accedi o registrati per acquistare o chiedere l\'iscrizione.'}</p>
  ${L.map(x=>vcardHtml(x,acc)).join('')}</fieldset>`;
}
// v0.217.0: l'offerta della galassia (la meno cara, con il prezzo speciale del giorno); 🛒 Acquista se è ad acquisto immediato
function vcardHtml(x,acc){
 const O=vpPer(x.id),o=O[0]||null,buy=acc&&o&&o.immediato;
 // v0.218.0: prezzo con la carta (acquisto) e, sotto, gli altri metodi più convenienti (per esempio il bonifico scontato)
 const st=o&&(o.metodi||[]).find(m=>m.metodo==='stripe'),oc=o&&st?{...o,prezzo_cent:st.cent,promo:st.nome||null,promo_al:st.al||null}:o;
 const altri=o?(o.metodi||[]).filter(m=>m.metodo!=='stripe'&&m.cent<(buy?oc.prezzo_cent:o.prezzo_cent)):[];
 const btn=!acc?`<button class="btn" data-p="vlogin" data-id="${esc(x.id)}">Accedi o registrati</button>`
  :buy?`<button class="btn" data-p="vacq" data-id="${esc(o.id)}" data-t="${esc(x.nome)}">🛒 Acquista · ${esc(oc.prezzo_cent?(oc.prezzo_cent/100).toLocaleString('it-IT',{minimumFractionDigits:2,maximumFractionDigits:2})+' €':'Gratuito')}</button>`
  :`<button class="btn" data-p="viscr" data-id="${esc(x.id)}"${o?` data-off="${esc(o.id)}"`:''}>🎓 Chiedi l'iscrizione</button>`;
 const pr=o?`<p class="vprezzo">${O.length>1?'Da ':''}${prezzoHtml(buy?oc:o)}${o.rate>1&&!o.immediato?` <span class="mut">· in ${o.rate} rate</span>`:''}</p>${altri.map(m=>`<p class="vprezzo vmet">${m.metodo==='bonifico'?'🏦 Con il bonifico':esc(m.metodo)}: ${prezzoHtml({...o,prezzo_cent:m.cent,promo:m.nome,promo_al:m.al})}</p>`).join('')}`:'';
 return `<details class="mat vcard" data-v="${esc(x.id)}"><summary><span>🔒 <b>${esc(x.nome)}</b>${x.bozza?' <small class="tag">bozza</small>':''}</span>${o&&o.promo?'<small class="tag vtag">🏷 '+esc(o.promo)+'</small>':''}</summary>${x.descrizione?`<p class="mut">${esc(x.descrizione)}</p>`:''}${schedaHtml(x.scheda)}${pr}
   <div class="vlink">${btn}${buy&&altri.some(m=>m.metodo==='bonifico')?`<button class="btn" data-p="viscr" data-id="${esc(x.id)}" data-off="${esc(o.id)}">🏦 Iscriviti con il bonifico</button>`:''}${linkHtml(x.link_info,x.link_info_testo,'Scopri di più')}${linkHtml(x.link_iscrizione,x.link_iscrizione_testo,'Iscriviti')}</div></details>`;
}
// i prezzi arrivano dopo il disegno: si ridisegnano le sole schede della vetrina (restano aperte quelle aperte)
function vetrinaPrezzi(acc){
 if(acc)acqLoad();
 vpLoad().then(cambiati=>{if(!cambiati)return;const L=P.vetrinaCat();
  for(const d of document.querySelectorAll('.vetr details.vcard[data-v]')){const x=L.find(y=>y.id===d.dataset.v);if(!x)continue;
   const t=document.createElement('template');t.innerHTML=vcardHtml(x,!!account.user).trim();const n=t.content.firstElementChild;n.open=d.open;d.replaceWith(n);}});
}
/* v0.216.0: scheda della vetrina scritta nel gestionale (testo lungo: a capo dove va a capo, righe con «- » in elenco) e link esterni,
   solo https (stessa regola del gestionale e del server); si aprono in una scheda nuova senza dire da dove si arriva */
const LINK_RE=/^https:\/\/[A-Za-z0-9.-]+\.[A-Za-z]{2,}(:[0-9]{1,5})?(\/[^\s<>"'\\`]*)?$/;
// v0.216.1: il testo del pulsante si sceglie nel gestionale (al massimo 40 caratteri), altrimenti quello di serie; ↗ = si apre fuori dall'app
function linkHtml(u,t,serie){u=typeof u==='string'?u.trim():'';if(!u||u.length>300||!LINK_RE.test(u))return '';
 t=typeof t==='string'&&t.trim()?t.trim().slice(0,40):serie;
 return `<a class="btn vbtn" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)} ↗</a>`;}
function schedaHtml(t){if(typeof t!=='string'||!t.trim())return '';const out=[];let ul=null;
 for(const r of t.slice(0,1500).split(/\r?\n/)){const l=r.trim();
  if(/^[-•*]\s+/.test(l)){(ul||(ul=[])).push(`<li>${esc(l.replace(/^[-•*]\s+/,''))}</li>`);continue;}
  if(ul){out.push(`<ul>${ul.join('')}</ul>`);ul=null;}if(l)out.push(`<p>${esc(l)}</p>`);}
 if(ul)out.push(`<ul>${ul.join('')}</ul>`);
 return `<div class="vscheda">${out.join('')}</div>`;}
/* v0.226.0 (Corso Standard ABA, fase 2): sistema a pagamento a parte (es. il Livello 1) non ancora sbloccato. Che cosa contiene, l'offerta che
   lo vende (🛒 Acquista se è ad acquisto immediato, altrimenti 🎓 Chiedi l'iscrizione), «Accedi o registrati» senza account. */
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
const prezzoTxt=c=>c?(c/100).toLocaleString('it-IT',{minimumFractionDigits:2,maximumFractionDigits:2})+' €':'Gratuito';
// v0.192.0: l'ente non offre nessuna galassia da aprire (sul suo dominio senza account, se l'ente non mostra nulla senza registrazione)
function vuotoScreen(){
 const acc=!!account.user,nome=window.dexMarchioAttivo?.()?.nome||'';
 $('panel').innerHTML=`<div class="path pv-studio"><div class="card info studio"><div class="dxhd">${dexImg('curioso',64)}<div><div class="kick">${esc(nome||'Galassia')}</div><h2 id="sth" tabindex="-1">${acc?'Nessun corso aperto per te':'Accedi per iniziare'}</h2></div></div>
  <p class="mut">${acc?'Qui non ci sono ancora corsi aperti per il tuo account. Se hai un codice dell\'ente, inseriscilo nelle Impostazioni (sezione Enti).':'Per vedere i corsi accedi con il tuo account o registrati.'}</p>
  ${acc?'':'<button class="btn" data-p="vlogin">Accedi o registrati</button>'}${vetrinaHtml()}</div></div>`;
}
function studioForm(pid,sel,first){
 const cat=P.percorsiCat(),cs=P.corsiDi(pid),on=c=>!sel.length||sel.includes(c.id);
 // percorso: menu a scomparsa (v0.107.0) con il percorso scelto in vista; dentro le scelte (radio). Scegliendo si richiude
 const cur=cat.find(x=>x.id===pid)||cat[0];
 return `<details class="pmenu"><summary><span class="kick">Galassia</span><span class="pmcur"><b>${esc(cur?.nome||'')}</b>${cur?.bozza?' <small class="tag">bozza</small>':''}</span><span class="pmarr" aria-hidden="true">▾</span></summary>
  <fieldset class="pstudio"><legend class="sr">Scegli la galassia (il percorso di studio)</legend>${cat.map(x=>`<label class="popt${x.ok?'':' off'}"><input type="radio" name="spercorso" data-p="spercorso" value="${esc(x.id)}"${x.id===pid?' checked':''}${x.ok?'':' disabled'}>
   <span><b>${esc(x.nome)}</b>${x.bozza?' <small class="tag">bozza</small>':''}${x.riservato?' <small class="tag">🔒 riservata</small>':''}${x.ok?'':' <small class="mut">in arrivo</small>'}${x.descrizione?`<br><small class="mut">${esc(x.descrizione)}</small>`:''}</span></label>`).join('')}</fieldset></details>${vetrinaHtml()}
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
function materieHtml(pid){
 return testDi(pid).map(c=>{const ok=c.in_arrivo?[]:c.pianeti.filter(pl=>!pl.in_arrivo),no=c.pianeti.filter(pl=>c.in_arrivo||pl.in_arrivo);
  return `<fieldset class="pstudio materie"><legend class="kick">Le materie del test</legend>
  <p class="mut">${c.pianeti.map(pl=>esc(pl.nome)).join(', ')}${c.pianeti.every(pl=>pl.domande_test)?`: ${c.pianeti.map(pl=>pl.domande_test).join(' + ')} domande`:''}. Tocca una materia per vedere gli argomenti. ${ok.length?`${ok.length>1?'Pronte':'Pronta'}: ${esc(elenco(ok.map(p=>p.nome)))}, ${P.isLuiss(c)?'con il Test di partenza':'con la simulazione del test'}. `:''}${no.length?`Le domande di ${esc(elenco(no.map(p=>p.nome)))} arriveranno.`:''}</p>
  ${c.pianeti.map(pl=>`<details class="mat"><summary><span>${MICO[pl.id]||'🪐'} <b>${esc(pl.nome)}</b> <small class="mut">${ok.includes(pl)?'pronta · ':''}${pl.domande_test?pl.domande_test+' domande · ':''}${pl.satelliti.length} argomenti</small></span></summary>
   <ul class="sl arr">${pl.satelliti.map(s=>`<li><b>${esc(s.nome)}</b>${s.programma?`<br><small class="mut">${esc(s.programma)}</small>`:''}</li>`).join('')}</ul></details>`).join('')}
  ${c.fonte?`<p class="mut"><small>${esc(c.fonte)}</small></p>`:''}</fieldset>`;}).join('');
}
function studioScreen(){
 const d=draft||(draft={percorso:P.galassiaIniziale(),corsi:[]}); // chi è in un ente parte dalla sua galassia (v0.181.0)
 if(!P.percorsiCat().some(x=>x.id===d.percorso&&x.ok))d.percorso=P.galassiaIniziale(); // la lista può cambiare dopo (enti arrivati dal server)
 $('panel').innerHTML=`<div class="path pv-studio"><div class="card info studio"><div class="dxhd">${dexImg('curioso',64)}<div><div class="kick">Benvenuto nell'universo</div><h2 id="sth" tabindex="-1">Cosa studi?</h2></div></div>
  <p class="mut">Scegli la galassia (il tuo percorso di studio) e i sistemi (le materie) che ti interessano: vengono prima sulla mappa e da loro partono Continua, la stella guida e il Ripasso del giorno. Gli altri sistemi restano aperti e i progressi valgono ovunque. Puoi cambiare quando vuoi dalla scheda Galassia.</p>
  ${studioForm(d.percorso,d.corsi,true)}
  <button class="btn" data-p="sgo">Inizia</button><button class="btn alt" data-p="sskip">Decidi dopo</button></div></div>`;
 try{$('sth').focus({preventScroll:true});}catch(e){}
}
// riquadro di un corso «in arrivo» (test UCBM): pianeti e satelliti con il programma, senza domande
function arrivoHtml(id){
 const c=P.corsiArrivo().find(x=>x.id===id);if(!c)return '';
 return `<div class="card info arrivo"><div class="kick">In arrivo · ${esc(pName())}</div><h2>${esc(c.nome)}</h2>${c.nota?`<p class="mut">${esc(c.nota)}</p>`:''}
  ${c.pianeti.map(pl=>`<h3 class="lp">🪐 ${esc(pl.nome)}${pl.domande_test?` <span class="mut">· ${pl.domande_test} domande nel test</span>`:''}</h3><ul class="sl arr">${pl.satelliti.map(s=>`<li><b>${esc(s.nome)}</b>${s.programma?`<br><small class="mut">${esc(s.programma)}</small>`:''}</li>`).join('')}</ul>`).join('')}
  <button class="lnk" data-p="arrx">Chiudi</button></div>`;
}
/* Galassia: i corpi celesti non stanno in fila. Posizioni sempre uguali per lo stesso corso o pianeta (hash dell'id), su orbite ellittiche
   inclinate; il fondo ha un nucleo luminoso e due bracci a spirale di stelle. La mappa si sposta e si ingrandisce (mapnav.js). */
const hash=t=>{let h=2166136261;for(const c of String(t))h=Math.imul(h^c.charCodeAt(0),16777619);return ((h>>>0)%100000)/100000;};
const rnd=seed=>{let x=Math.floor(seed*2147483646)+1;return ()=>(x=(x*16807)%2147483647)/2147483647;};
// punto su un'ellisse (semiassi rx, ry) inclinata di t gradi, all'angolo a (gradi)
const onEll=(cx,cy,rx,ry,t,a)=>{const A=a*Math.PI/180,T=t*Math.PI/180,ex=rx*Math.cos(A),ey=ry*Math.sin(A);return [+(cx+ex*Math.cos(T)-ey*Math.sin(T)).toFixed(1),+(cy+ex*Math.sin(T)+ey*Math.cos(T)).toFixed(1)];};
const ell=(cx,cy,rx,ry,t,cls='orbit')=>`<ellipse cx="${cx}" cy="${cy}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" transform="rotate(${t.toFixed(1)} ${cx} ${cy})" class="${cls}"/>`;
// fondo della galassia: nucleo, due bracci a spirale di stelle e qualche nebulosa
function galaxy(W,H,seed,cx=W/2,cy=H/2,faint=false){
 const r=rnd(seed),sc=Math.max(W,H)*.5,rot=r()*Math.PI*2;let o='';
 for(let arm=0;arm<2;arm++)for(let i=0;i<170;i++){const t=i/170,th=rot+arm*Math.PI+t*Math.PI*2.4,rr=sc*(.08+.95*t),j=(r()-.5)*sc*.16*(.4+t);
  const x=cx+(rr+j)*Math.cos(th)*.72,y=cy+(rr+j)*Math.sin(th);o+=`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r()*1.3+.4).toFixed(2)}" opacity="${(.15+.5*(1-t)*r()+.1).toFixed(2)}"/>`;}
 const neb=[0,1,2].map(k=>{const a=rot+k*2.1,d=sc*(.35+.25*k);return `<ellipse cx="${(cx+d*Math.cos(a)*.72).toFixed(1)}" cy="${(cy+d*Math.sin(a)).toFixed(1)}" rx="${(sc*.42).toFixed(1)}" ry="${(sc*.26).toFixed(1)}" transform="rotate(${(a*57.3).toFixed(0)} ${(cx+d*Math.cos(a)*.72).toFixed(1)} ${(cy+d*Math.sin(a)).toFixed(1)})" fill="url(#gneb${k})"/>`;}).join('');
 return `<g class="galaxy" aria-hidden="true"${faint?' opacity=".55"':''}>${neb}<ellipse cx="${cx}" cy="${cy}" rx="${(sc*.5).toFixed(1)}" ry="${(sc*.36).toFixed(1)}" fill="url(#gcore)"/><g class="arms">${o}</g></g>`;
}
// computer e tablet in orizzontale (come la griglia in fondo a style.css): galassie più larghe che alte
const WIDEQ='(min-width:900px) and (min-aspect-ratio:5/4)',wide=()=>matchMedia(WIDEQ).matches;
// v0.180.0: arrivano i file delle animazioni di DEX (prima volta con la rete): si ridisegna per mostrarle subito
addEventListener('dex-immagini',()=>{if(app.tab==='path'&&!app.L)renderPath();});
try{matchMedia(WIDEQ).addEventListener('change',()=>{if(app.tab==='path'&&!app.L&&$('panel').querySelector('.map'))renderPath();});}catch(e){}
let mapFocus=null; // punto da tenere al centro all'inizio (corso aperto, satellite scelto)
function fitUniverse(){
 const m=$('panel').querySelector('.map');if(!m)return false;
 const r=m.getBoundingClientRect();if(r.width<50||r.height<50)return false;
 const nb=[Math.round(r.width),Math.round(r.height)],ch=Math.abs(nb[0]-ubox[0])>2||Math.abs(nb[1]-ubox[1])>2;ubox=nb;
 let svg=m;if(ch){forgetMap('u');const t=document.createElement('div');t.innerHTML=universeSvg();svg=t.firstElementChild;m.replaceWith(svg);}
 // tutto in vista: niente pulsanti dello zoom sopra i corsi (pizzico e rotella restano)
 svg.parentElement?.classList.toggle('fit',svg.viewBox.baseVal.height<=ubox[1]+1);
 return ch;
}
// cambiando le misure della finestra l'universo si ridisegna (la vista ricordata si azzera: il disegno è un altro)
{let rt=0;addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(()=>{
 if(app.tab!=='path'||app.L||ui.lvl!=='universo'||ui.mode==='elenco')return;const m=$('panel').querySelector('.map');if(!m)return;
 const r=m.getBoundingClientRect();if(Math.abs(r.width-ubox[0])>8||Math.abs(r.height-ubox[1])>8){forgetMap('u');renderPath();}},250);});}
// universo (v0.107.0–0.108.0): sistemi in 2D come nella prima versione (sole e pianeti su orbite circolari), sparsi come in una galassia
// che riempie il riquadro (bw × bh, in pixel): un corso solo sta al centro, grande; con tanti corsi su uno schermo piccolo i sistemi non
// scendono sotto UKMIN: il disegno diventa più alto e si scorre (mapnav.js)
const UKMIN=.3,UKMAX=1.8,UTOP=40; // UTOP: spazio in alto per la scritta «Tocca un corso»
let ubox=[360,480]; // misure dell'ultimo riquadro della mappa (renderPath le aggiorna dopo averlo disegnato)
// larghezza vera di una scritta della mappa (v0.110.0: prima si stimava per eccesso e sul telefono stavano meno colonne, sistemi piccoli)
let TWC=null;
const tw=(t,fs,w)=>{try{TWC=TWC||document.createElement('canvas').getContext('2d');TWC.font=`${w} ${fs}px system-ui,sans-serif`;return TWC.measureText(t).width+3;}catch{return t.length*fs*.6;}};
function universeSvg(bw=ubox[0],bh=ubox[1]){
 const C=P.corso(),CS=P.corsi(),mine=CS.filter(P.isMine),rest=CS.filter(c=>!P.isMine(c)),AR=P.corsiArrivo();
 const L=[...mine,...rest,...AR],n=Math.max(1,L.length);
 const pls=c=>c.in_arrivo?c.pianeti:P.pianeti(c),R=i=>36+i*12,Rout=c=>R(Math.max(0,pls(c).length-1));
 // ingombro di un sistema alla scala k: orbite (scalate) e sotto il nome con i numeri, a grandezza fissa (fs px, si legge sempre).
 // v0.109.0: il disegno sta sempre tutto nel riquadro (chiesto dall'autore: aprendo il percorso si vedono tutti i corsi); i sistemi
 // si rimpiccioliscono ma i nomi no
 const RM=Math.max(...L.map(Rout),48)+9;
 const wdOf=c=>{if(c.in_arrivo)return 'in arrivo';const pl=P.pianeti(c).length,ss=P.satelliti(null,c),lit=ss.filter(x=>P.lit(x)).length;return `${pl} pianeti · ${ss.length} satelliti${lit?` · ${lit} accesi`:''}`;};
 const NL=L.map(c=>lines(c.nome,14)),WD=L.map(wdOf),fsOf=k=>Math.min(15,Math.max(10.5,9+4*k));
 // ogni corso ha il suo ingombro (nome corto = meno largo): [w, h] per corso
 const foot=k=>{const fs=fsOf(k);return {fs,b:L.map((c,i)=>[Math.max(2*RM*k,...NL[i].map(l=>tw(l,fs,700)),tw(WD[i],fs*.82,400))+6,2*RM*k+6+NL[i].length*fs*1.15+fs*1.15])};};
 const W=Math.round(bw),seed=rnd(hash(P.percorsoId()||'base'));
 // punti normalizzati in [0, 1] (il più a sinistra a 0, il più a destra a 1, lo stesso in verticale)
 const norm=Q=>{if(n===1)return [[.5,.5]];const xs=Q.map(q=>q[0]),ys=Q.map(q=>q[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
  return Q.map(([x,y])=>[x1>x0?(x-x0)/(x1-x0):.5,y1>y0?(y-y0)/(y1-y0):.5]);};
 // girasole: angolo aureo da più punti di partenza (come i bracci di una galassia); e file sfalsate con piccoli scarti, per avere sempre una soluzione
 const cands=[];
 for(let v=0;v<8;v++){const th0=seed()*360;cands.push({g:1,b:norm(L.map((c,i)=>{const rr=Math.sqrt((i+.5)/n),a=(th0+i*137.508)*Math.PI/180;return [rr*Math.cos(a),rr*Math.sin(a)];}))});}
 for(let cols=1;cols<=n;cols++)for(const [sg,jt] of [[.22,1],[.12,.5],[.06,.3]]){const rows=Math.ceil(n/cols);cands.push({g:0,b:norm(L.map((c,i)=>{const r=Math.floor(i/cols),inRow=r===rows-1?n-r*cols:cols,cc=i%cols;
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
  return `${nl.map((l,i)=>`<text x="${X}" y="${(ty+i*lh).toFixed(1)}" text-anchor="middle" class="${cls}" style="font-size:${fs.toFixed(1)}px">${esc(l)}</text>`).join('')}<text x="${X}" y="${(ty+nl.length*lh+fs*.05).toFixed(1)}" text-anchor="middle" class="wd" style="font-size:${(fs*.82).toFixed(1)}px">${wd}</text>`;};
 // ogni sistema riempie il suo cerchio (v0.110.0): quelli con meno pianeti si ingrandiscono fino al raggio del più grande (al massimo 1,6 volte)
 const g=([X,Y],inner,c)=>`<g transform="translate(${X} ${Y}) scale(${(k*Math.min(1.6,RM/(Rout(c)+9))).toFixed(3)})">${inner}</g>`;
 // segni (v0.117.0, al posto del cerchio intorno al corso aperto): 🚀 sul corso che stai studiando ora, un segnalibro sui corsi
 // scelti in «Cosa studi?»; grandezza fissa, in alto a destra del sole
 const mark=(c,[X,Y])=>{const lk=P.corsoChiuso(c),cal=!lk&&P.corsoCal(c),cur=c===C&&!lk&&!cal,my=!lk&&!cal&&P.isMine(c)&&S.studio?.corsi?.length;if(!cur&&!my&&!lk&&!cal)return ''; // v0.228.0: 📅 = si apre con il calendario
  const d=+(RM*k*.62).toFixed(1),r=+(Math.max(11,fs*1.05)).toFixed(1),x=+(X+d).toFixed(1),y=+(Y-d).toFixed(1);
  return `<g class="umark${cur?' ucur':''}" aria-hidden="true"><circle cx="${x}" cy="${y}" r="${r}"/><text x="${x}" y="${(y+r*.36).toFixed(1)}" text-anchor="middle" style="font-size:${(r*1.05).toFixed(1)}px">${lk?'🔒':cal?'📅':cur?'🚀':'🔖'}</text></g>`;};
 const sys=(c,p)=>{const pl=P.pianeti(c),ss=P.satelliti(null,c),lit=ss.filter(s=>P.lit(s)).length;
  return `<a href="#" data-p="corso" data-id="${esc(c.id)}" role="button" aria-label="Sistema ${esc(c.nome)}${P.corsoChiuso(c)?' (si acquista a parte)':P.corsoCal(c)?` (si apre ${esc(apreTxt(P.corsoCal(c)))})`:''}: ${pl.length} pianeti, ${ss.length} satelliti, ${lit} accesi${c===C?', aperto':''}${P.isMine(c)&&S.studio?.corsi?.length?', tra i tuoi sistemi':''}"${c===C?' aria-current="true"':''}>
  ${g(p,`<circle cx="0" cy="0" r="${Rout(c)+9}" class="hit"/>${disc(c,true)}${sun(0,0,21,c)}`,c)}${mark(c,p)}${lab(c,p,P.isMine(c)?'lab big':'lab big dim',`${pl.length} pianeti · ${ss.length} satelliti${lit?` · ${lit} accesi`:''}`)}</a>`;};
 // corso in arrivo: pianeti spenti (senza luce: non ha passi), si tocca per vedere il programma
 const arr=(c,p)=>`<a href="#" data-p="arrivo" data-id="${esc(c.id)}" role="button" aria-label="${esc(c.nome)}: in arrivo, ${c.pianeti.length} pianeti. Tocca per vedere il programma"${ui.arr===c.id?' aria-current="true"':''}>
  ${g(p,`<circle cx="0" cy="0" r="${Rout(c)+9}" class="hit"/>${disc(c,false)}${sun(0,0,18,c)}<circle cx="0" cy="0" r="18" fill="#05071a" opacity=".35"/>`,c)}${lab(c,p,'lab big dim','in arrivo')}</a>`;
 const P0=L.map((c,i)=>pos(i));const ci=L.indexOf(C);mapFocus=H>bh+1?(ci>=0?P0[ci]:[W/2,bh/2]):null;
 return `${svgOpen(H,'Galassia dei sistemi',W)}${galaxy(W,H,hash(P.percorsoId()||'base'),W/2,UTOP+(H-UTOP)/2,true)}<g class="enter">${L.map((c,i)=>c.in_arrivo?arr(c,P0[i]):sys(c,P0[i])).join('')}</g></svg>`;
}
function systemSvg(g){
 // pianeti su orbite ellittiche inclinate, ad angoli diversi (angolo aureo da un punto che dipende dal corso); intorno a ogni pianeta
 // le lune dei suoi satelliti con il nome, che si legge ingrandendo. Etichette sopra i pianeti della metà alta, sotto gli altri
 const C=P.corso(),L=P.pianeti(),n=L.length,WD=wide(),W=WD?640:380,EX=WD?1.05:.6,EY=WD?.8:1,gp=P.planetOf(g.sat);
 const t=(WD?-8:-16)+hash(C.id+'t')*(WD?16:32),a0=hash(C.id+'a')*360,R0=88,R1=n>4?262:232,R=i=>n>1?R0+(R1-R0)*i/(n-1):R0+50;
 // altezza dal contenuto: pianeti con lune ed etichette (sopra nella metà alta, sotto nell'altra) dentro il disegno
 const ys=L.map((p,i)=>onEll(0,0,R(i)*EX,R(i)*EY,t,a0+i*137.5)[1]),lh=p=>16*lines(p.nome,16).length+20;
 const top=Math.min(-R1*EY*.75,...ys.map((y,i)=>y<0?y-78-lh(L[i]):y-62)),bot=Math.max(R1*EY*.75,...ys.map((y,i)=>y<0?y+62:y+82+lh(L[i])));
 const cx=W/2,cy=Math.round(16-top),H=Math.round(bot-top+32);
 const orbits=L.map((p,i)=>ell(cx,cy,R(i)*EX,R(i)*EY,t)).join('');
 const bodies=L.map((p,i)=>{const [x,y]=onEll(cx,cy,R(i)*EX,R(i)*EY,t,a0+i*137.5),up=y<cy;
  const ss=P.satelliti(p),lit=ss.filter(s=>P.lit(s)).length,orb=ss.filter(s=>P.satState(s)!=='nuovo').length,rp=ss.filter(s=>P.look(s)==='ripassare').length,nl=lines(p.nome,16).length;
  const gl=P.planetGlow(p),pc=P.pianetaCal(p),wd=pc?`🔒 si apre ${shortTxt(pc)}`:`${glowTxt(gl)} · ${lit}/${ss.length} accesi${rp?` · ${rp} da ripassare`:''}`;
  const lx=Math.min(W-62,Math.max(62,x)),ty=up?y-76-16*nl:y+80,wy=up?y-72:y+80+16*nl;
  return `<a href="#" data-p="planet" data-id="${esc(p.id)}" role="button" aria-label="${esc(p.nome)}${P.pianetaCal(p)?` (si apre ${esc(apreTxt(P.pianetaCal(p)))})`:''}: ${glowTxt(gl)}, ${ss.length} satelliti, ${lit} accesi${orb>lit?`, ${orb-lit} in orbita`:''}${p===gp?', consigliato':''}">
   <circle cx="${x}" cy="${y}" r="44" class="hit"/>${planetBody(p,x,y,22)}${p===gp?`<text x="${x+14}" y="${y-12}" class="star" aria-hidden="true">★</text>`:''}
   ${svgText(lx,ty,p.nome,'lab big',16,16)}<text x="${lx}" y="${wy}" text-anchor="middle" class="wd">${wd}</text></a>${moons(x,y,ss,40,hash(p.id)*360,g)}`;}).join('');
 mapFocus=null;
 return `${svgOpen(H,'Sistema: '+C.nome,W)}${galaxy(W,H,hash(C.id),cx,cy)}<g class="enter">${orbits}${sun(cx,cy,28,C)}${bodies}</g></svg>`;
}
// satelliti dello stesso pianeta che condividono strutture (linee sulla mappa)
function shared(a,b){const set=x=>new Set(P.passi(x).flatMap(ps=>Array.isArray(ps.strutture)?ps.strutture:[]));const A=set(a);for(const id of set(b))if(A.has(id))return true;return false;}
// satellite: acceso = pieno dorato, in orbita = anello verde acqua, da iniziare = pieno grigio con bordo (forma diversa oltre al colore)
function satBody(st,x,y,r,sel){
 const ring=sel?`<circle cx="${x}" cy="${y}" r="${r+7}" class="selr"/>`:'';
 if(st==='brillante')return `${ring}<circle cx="${x}" cy="${y}" r="${r+10}" fill="url(#ghalo)"/><g class="rays big">${RAYS(x,y,r+1)}</g><circle cx="${x}" cy="${y}" r="${r}" fill="url(#glit)"/>`;
 if(st==='ripassare')return `${ring}<circle cx="${x}" cy="${y}" r="${r}" class="sy rip"/>${CLOCK(x,y,r-3)}`;
 if(st==='acceso')return `${ring}<circle cx="${x}" cy="${y}" r="${r+8}" fill="url(#ghalo)"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#glit)"/>`;
 if(st==='orbita')return `${ring}<circle cx="${x}" cy="${y}" r="${r}" fill="#121833"/><circle cx="${x}" cy="${y}" r="${r-2}" class="sy orb" stroke-width="4"/>`;
 return `${ring}<circle cx="${x}" cy="${y}" r="${r-2}" fill="url(#goff)" stroke="#9aa5cf" stroke-width="1.5"/>`;
}
function planetSvg(pl,g,selSat){
 // satelliti su una o due orbite ellittiche inclinate (due da 7 satelliti in su), non in fila: angolo di partenza e piccoli scarti dal pianeta
 const L=P.satelliti(pl),n=L.length,two=n>6,WD=wide(),W=WD?560:380,EX=WD?1.2:.82,EY=WD?.85:1,t=-12+hash(pl.id+'t')*24,a0=hash(pl.id)*360,jit=rnd(hash(pl.id+'j'));
 const rings=two?[[116,1.3],[192,1.2]]:[[136,1.25]];
 const ring=i=>two?i%2:0,inR=i=>two?(ring(i)?Math.floor(n/2):Math.ceil(n/2)):n,idx=i=>two?Math.floor(i/2):i;
 const p0=L.map((s,i)=>{const [R,k]=rings[ring(i)],a=a0+ring(i)*180/inR(i)+idx(i)*360/inR(i)+(jit()-.5)*12;return onEll(0,0,R*EX,R*k*EY,t,a);});
 // altezza dal contenuto: satelliti con le etichette sotto
 const top=Math.min(-60,...p0.map(([,y])=>y-40)),bot=Math.max(60,...p0.map(([,y],i)=>y+58+15*lines(L[i].nome,15).length));
 const cx=W/2,cy=Math.round(16-top),H=Math.round(bot-top+32),pos=p0.map(([x,y])=>[+(x+cx).toFixed(1),+(y+cy).toFixed(1)]);
 const links=[];for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)if(shared(L[i],L[j]))links.push(`<line x1="${pos[i][0]}" y1="${pos[i][1]}" x2="${pos[j][0]}" y2="${pos[j][1]}" class="link"/>`);
 const bodies=L.map((s,i)=>{const [x,y]=pos[i],st=P.look(s),done=P.passi(s).filter(P.stepDone).length,tot=P.passi(s).length,lx=Math.min(W-58,Math.max(58,x)),nl=lines(s.nome,15).length,sc=P.satCal(s);
  return `<a href="#" data-p="sat" data-id="${esc(s.id)}" role="button"${s===selSat?' aria-current="true"':''} aria-label="${esc(s.nome)}: ${sc?`chiuso, si apre ${esc(apreTxt(sc))}`:`${P.STATI[st]}, ${done} passi fatti su ${tot}`}${s===g.sat?', consigliato':''}">
   <circle cx="${x}" cy="${y}" r="30" class="hit"/>${satBody(st,x,y,19,s===selSat)}${s===g.sat?`<text x="${x+16}" y="${y-15}" class="star" aria-hidden="true">★</text>`:''}
   ${sc?`<text x="${x}" y="${y+6}" text-anchor="middle" class="calk" aria-hidden="true">🔒</text>`:''}${svgText(lx,y+38,s.nome,'lab',15,15)}<text x="${lx}" y="${y+38+15*nl}" text-anchor="middle" class="wd">${sc?`Si apre ${shortTxt(sc)}`:`${P.STATI[st]} · ${done}/${tot}`}</text></a>`;}).join('');
 const si=L.indexOf(selSat);mapFocus=si>=0?pos[si]:null;
 return `${svgOpen(H,'Pianeta '+pl.nome,W)}${galaxy(W,H,hash(pl.id),cx,cy)}<g class="enter">${rings.map(([R,k])=>ell(cx,cy,R*EX,R*k*EY,t)).join('')}${links.join('')}
  ${planetBody(pl,cx,cy,44)}${svgText(cx,cy+5-8*(lines(pl.nome,12).length-1),pl.nome,'lab in',12,16)}${bodies}</g></svg>`;
}
const srow=(s,g)=>{const st=P.look(s),done=P.passi(s).filter(P.stepDone).length,tot=P.passi(s).length,sc=P.satCal(s);
 return `<li><button class="srow${sc?' calchiuso':''}" data-p="sat" data-id="${esc(s.id)}">${symIcon(st)}<span class="sn">${esc(s.nome)}${s===g.sat?' <span class="star" aria-label="consigliato">★</span>':''}</span><small>${sc?`🔒 Si apre ${esc(apreTxt(sc))}`:`${P.STATI[st]} · ${done}/${tot} passi`}</small><span class="sbar" aria-hidden="true"><i style="width:${tot?Math.round(done/tot*100):0}%"></i></span></button></li>`;};
function listHtml(g){
 return P.pianeti().map(p=>`<h3 class="lp">🪐 ${esc(p.nome)} <span class="mut">· ${esc(glowTxt(P.planetGlow(p)))}</span>${P.examPassed(p)?` <span class="mut">· 🏅 ${esc(P.expertTitle(p))}</span>`:''}</h3><ul class="sl">`+P.satelliti(p).map(s=>srow(s,g)).join('')+'</ul>').join('');
}
// icona di ogni tipo di passo (v0.112.0), nel cerchio del passo
const STEPI={ossa:'🦴',reperi:'📍',muscoli:'💪',connessioni:'🔗',funzione:'⚙️',progetto:'🩺',strutture:'🧩',dove:'📍',lesione:'⚠️',descrizione:'📝',concetti:'💡',applicazione:'🧪',test:'📝'};
function satHtml(sat,g){
 const st=P.look(sat),L=P.passi(sat),caso=P.casoOf(sat),pl=P.planetOf(sat),PR=probOf(P.corsoOf(sat)),host=P.hostOf(sat);
 const steps=L.map((ps,i)=>{
  const open=P.stepOpen(sat,ps),done=P.stepDone(ps),nd=P.node(ps.id),use=P.usable(ps),stars=nd?.stelle||0,isG=ps===g.ps&&sat===g.sat,pc=P.passoCal(sat,ps);
  const prev=L.slice(0,i).filter(p=>!P.stepDone(p)).pop();
  let state=done?'Fatto':open?'Da fare':pc?'Chiuso fino alla lezione':'Bloccato',act='';
  if(pc){act=`<p class="mut calp">🔒 Si apre ${esc(apreTxt(pc))}${i?' (all\'inizio della lezione dal vivo)':' (due giorni prima della lezione dal vivo)'}.</p>`;} // v0.228.0: calendario della classe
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
  return `<li class="step ${i%2?'zr':'zl'}${done?' done':''}${open?' open':' lock'}${isG?' guide':''}"><div class="sc" aria-hidden="true">${done?'✓':`<span class="stpi">${STEPI[ps.tipo]||ps.n}</span>${open?'':'<span class="lk">🔒</span>'}`}</div>
   <div class="sb"><b>${ps.n}. ${esc(ps.nome)}${isG?' <span class="star" aria-label="consigliato">★</span>':''}</b><small>${PR[ps.tipo]||''}</small>
   <small class="mut">${state}${pct}${stars?` · <span aria-label="${stars} stelle su 3">${'⭐'.repeat(stars)}</span>`:''}</small>${act}</div></li>`;
 }).join('');
 const skip=sat.passi.filter(p=>p.salta).map(p=>p.nome).join(', '),nd=L.filter(P.stepDone).length,ca=P.calSat(sat);
 return `<div class="card info sat"><div class="kick">${host?`${esc(host.nome)} · ${esc(P.corsoOf(sat).nome)}`:`${esc(pl.nome)} · satellite`}</div><div class="sath"><h2>${esc(sat.nome)}</h2><span class="badge s-${st}">${symIcon(st)}${P.STATI[st]} · ${nd}/${L.length}</span></div>
  ${pbar(nd,L.length)}${ca?calSatHtml(sat,ca):''}${satRev(sat)}
  ${skip?`<p class="mut">Passi saltati in questo satellite (non ci sono strutture): ${esc(skip)}.</p>`:''}<ol class="steps">${steps}</ol></div>${leggiHtml(sat)}${stratHtml(sat)}${ST.studiaCard([[sat.id,''],...L.map(ps=>[ps.id,'Passo '+ps.n+' · '+ps.nome])])}${ospitiHtml(sat,g)}`;
}
// satelliti ospiti (Test UCBM: l'anatomia dentro «Anatomia e fisiologia»), divisi per corso d'origine, con i passi scelti dal percorso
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
function satRev(sat){
 const ks=P.satReview(sat);if(!ks.length)return '';
 const lt=P.lit(sat)?Math.round(P.light(sat)*100):null,od=ks.filter(k=>P.daysTo(P.rev(k).due)<=0).length;
 return `<div class="srev">${lt!==null?`<p class="pn">Luce ${lt}%${lt<Math.round(P.R().ripasso.luce_min*100)?' · sotto il 70%: ripassa per riaccenderlo':''}</p>`:''}
  <button class="btn alt" data-p="ripsat">↻ Ripassa questo satellite</button><small class="mut">${ks.length} domande sulle strutture più deboli${od?` · ${od} da ripassare oggi`:''}</small></div>`;
}
// esame del pianeta (fase 2): si apre con tutti i satelliti accesi; superato dà il titolo «Esperto di…»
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
function examHtml(pl){
 const d=P.exams()[pl.id]||'',left=d?P.daysTo(d):null,min=new Date(Date.now()+864e5).toISOString().slice(0,10);
 return `<label class="exd"><span class="kick">Data dell'esame (facoltativa)</span><input type="date" data-p="exam" data-id="${esc(pl.id)}" value="${esc(d)}" min="${min}"></label>
  <p class="mut">${d&&left>0?`Esame tra ${left===1?'1 giorno':left+' giorni'}: i ripassi di questo pianeta si avvicinano, così ogni struttura si ripassa almeno 2 volte prima.`:d?'La data dell\'esame è passata: i ripassi tornano normali.':'Con una data, i ripassi di questo pianeta si accorciano per arrivare pronti all\'esame.'}</p>`;
}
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
 else if(a==='vlogin'){dispatchEvent(new CustomEvent('dextera-login'));return;}
 else if(a==='viscr'){dispatchEvent(new CustomEvent('dextera-iscrizioni',{detail:{percorso:b.dataset.id||'',offerta:b.dataset.off||''}}));return;}
 else if(a==='vacq'){const o=(VP.list||[]).find(x=>x.id===b.dataset.id);if(!o)return;const st=(o.metodi||[]).find(m=>m.metodo==='stripe');openAcquisto(o.id,b.dataset.t||o.nome,{...o,...(st?{prezzo_cent:st.cent,promo:st.nome||null,promo_al:st.al||null}:{}),vetrina:true});return;}
 else if(a==='sgo'||a==='sskip'){const d=draft||{percorso:P.galassiaIniziale(),corsi:[]};P.setStudio(a==='sgo'?d.percorso:P.galassiaIniziale(),a==='sgo'?d.corsi:[]);draft=null;ui.lvl='universo';ui.c='';P.setCorso('');save();keep();renderPath();return;}
 else if(a==='sat'){ui.lvl='satellite';ui.s=b.dataset.id;P.setLast(ui.s);save();}
 else if(a==='cont'){const g=P.guide();ui.lvl='satellite';ui.s=g.sat.id;keep();if(P.stepOpen(g.sat,g.ps)&&(g.ps.tipo!=='progetto'||P.passi(g.sat).slice(0,-1).every(P.stepDone)))return go(g.sat,g.ps,g.ps.tipo==='progetto'?(P.casoOf(g.sat)?'caso':'quiz'):'lezione');}
 else if(a==='rip'){let ks=P.dailyLeft();if(!ks.length){ks=P.moreDaily();save();}keep();if(!startReview(P.slotsOf(ks),{daily:true})){toast('Niente da ripassare adesso.');renderPath();return;}return hooks.setTab('path');}
 else if(a==='ripsat'){const sat=P.satById(ui.s);keep();if(!startReview(P.slotsOf(P.satReview(sat)),{sat})){toast('Niente da ripassare in questo satellite.');renderPath();return;}return hooks.setTab('path');}
 else if(a==='sim'){keep();if(!startSim()){toast('La simulazione non è ancora disponibile.');renderPath();return;}return hooks.setTab('path');}
 else if(a==='amm'){keep();if(!startAmm(b.dataset.id)){toast('La prova non è ancora disponibile.');renderPath();return;}return hooks.setTab('path');}
 else if(a==='esame'){const pl=P.pianeti().find(p=>p.id===ui.p);keep();if(!pl||!startExam(pl)){toast('L\'esame non è ancora disponibile.');renderPath();return;}return hooks.setTab('path');}
 else if(a==='3d'){const sat=P.satById(ui.s),ps=P.passi(sat).find(p=>p.id===b.dataset.id);if(sat&&ps){keep();return hooks.play3d(ps.tipo,sat.id);}}
 else if(a==='studia'){keep();ST.openItem(b.dataset.id,{recall:it=>{const sl=ST.recallSlots(it);if(!startReview(sl,{sat:sl[0]?.sat||null,label:it.titolo})){toast('Nessuna domanda disponibile per questo contenuto.');return;}hooks.setTab('path');}});return;}
 else if(a==='go'){const sat=P.satById(ui.s),ps=P.passi(sat).find(p=>p.id===b.dataset.id);keep();if(sat&&ps&&P.passoCal(sat,ps)){toast(`Questo passo si apre ${apreTxt(P.passoCal(sat,ps))}.`);renderPath();return;}return go(sat,ps,b.dataset.k);}
 else if(a==='leggi'){const sat=P.satById(ui.s);keep();if(sat)apriLeggi(sat);return;}
 else if(a==='calr'){loadCalendario(true);return;}
 else if(a==='reel'){apriReel();return;}
 else if(a==='ics'){const L=lezioniDi(P.percorsoId()),one=b.dataset.id?L.filter(l=>l.classe+':'+l.numero===b.dataset.id):L.filter(l=>fase(l)!=='finita'&&fase(l)!=='senza');if(L.length)scaricaIcs(one,galNome(),one.length===1?`lezione-${one[0].numero}.ics`:'lezioni.ics');return;}
 keep();renderPath();
 if(a==='lvl'||a==='planet'||a==='sat')$('panel').scrollTop=0;
 const f=$('panel').querySelector('.crumbs [aria-current]');f?.setAttribute('tabindex','-1');
}
function go(sat,ps,kind){
 if(!startLesson(sat,ps,kind)){toast('Nessuna domanda disponibile per questo passo.');renderPath();return;}
 hooks.setTab('path');
}
export function pathChange(e){
 // «Cosa studi?»: nella prima apertura cambia la bozza, nell'universo vale subito
 const sp=e.target.closest('input[data-p=spercorso]'),sc=e.target.closest('input[data-p=scorso]');
 if(sp||sc){
  const box=e.target.closest('.card'),ids=[...box.querySelectorAll('input[data-p=scorso]')],pid=box.querySelector('input[data-p=spercorso]:checked')?.value||P.galassiaIniziale();
  let sel=ids.filter(x=>x.checked).map(x=>x.value);if(sel.length===ids.length)sel=[];
  if(sp){const ok=new Set(P.corsiDi(pid).map(c=>c.id));sel=sel.filter(x=>ok.has(x));}
  if(sc&&!ids.some(x=>x.checked)){sc.checked=true;toast('Tieni almeno un sistema.');return;}
  if(!S.studio){draft={percorso:pid,corsi:sel};studioScreen();if(sp)$('panel').querySelector('.pmenu summary')?.focus({preventScroll:true});return;}
  P.setStudio(pid,sel);if(sp){ui.c='';P.setCorso('');}save();keep();renderPath();toast(sp?'Galassia: '+pName():'Sistemi aggiornati');
  if(sp)$('panel').querySelector('.pmenu summary')?.focus({preventScroll:true});
  return;
 }
 const x=e.target.closest('input[data-p=exam]');
 if(x){const v=/^\d{4}-\d{2}-\d{2}$/.test(x.value)&&P.daysTo(x.value)>0?x.value:'';P.setExam(x.dataset.id,v);save();renderPath();toast(v?'Data dell\'esame salvata':'Data dell\'esame tolta');return;}
 const s=e.target.closest('select[data-p=goal]');if(!s)return;
 P.setGoal(+s.value);save();renderPath();
}
export function pathSubmit(e){if(app.L)lessonSubmit(e);}
