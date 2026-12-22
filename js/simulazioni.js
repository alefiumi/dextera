/* Dove stanno le simulazioni (v0.280.0, deciso dall'autore il 22/12/2026).
   - Test di partenza: la prima cosa dopo il tour (tour.js apre la sua introduzione una volta) e, finché non è fatto, il primo riquadro a destra
     nella galassia e nei sistemi (partenzaTop).
   - Simulazioni complete (prove intere di ammissione.js: simulazioni e prova finale; la simulazione UCBM di simulazione.js): in un sistema a sé
     nella mappa della galassia, «🏁 Simulazioni» (simSys, riquadro simsHtml), e nella Palestra, sezione «Simulazioni» divisa per tipo (simGym).
   - Simulazione parziale (20 quesiti dei soli argomenti del sistema; nella galassia UCBM una per materia): solo dentro il sistema (parzCard) e
     nella Palestra con quel sistema aperto.
   I pulsanti usano data-p="amm"/"sim" (scheda Galassia, path.js) e data-sim="amm:<id>"/"sim:<materia>" (Palestra, ui.js). */
import * as P from './percorso.js';
import {prove,ultima,provaSistema,PARZ,LINK_UFFICIALE} from './ammissione.js';
import {simInfo,simMaterie} from './simulazione.js';
import {S} from './state.js';
import {esc} from './studia-testo.js';
import {apreTxt} from './calendario.js';

export const SIM_ID='__sim';
const num=v=>String(Math.round(v*100)/100).replace('.',',').replace('-','−');
const R=()=>({minuti:75,domande:50,sbagliata:-.25,...(P.R().luiss?.simulazione||{})});
// galassia con prove intere (ABA, LUISS) o con la simulazione UCBM
const haProve=()=>P.ready()&&P.corsi().some(c=>P.stileLuiss(c)&&c.prove);
const haUcbm=()=>P.ready()&&P.corsi().some(P.isUcbm)&&!!simInfo()?.n;
const ultimaU=m=>(S.ucbm?.sim||[]).filter(s=>(s.m||null)===(m||null)).at(-1)||null;

/** @returns {Array<Object>} prove complete della galassia aperta (senza il Test di partenza) */
const complete=()=>haProve()?prove().filter(p=>p.id!=='partenza'):[];
/** @returns {Object|null} il Test di partenza della galassia aperta (null se non c'è) */
export const partenza=()=>haProve()?prove().find(p=>p.id==='partenza')||null:null;

// riquadro di una prova intera (pulsante per la Galassia o per la Palestra)
function provaCard(p,gym){
 const l=ultima(p.id),mm=Math.round(p.sec/60),part=p.id==='partenza',chiusa=!!p.apre,Rs=R();
 const kick=part?'Da dove parti':p.parziale?'Simulazione parziale':p.id==='finale'?'Prova finale':'Simulazione completa';
 const quando=p.parziale?' Solo gli argomenti di questo sistema.':p.lezione?(chiusa?(P.avanzamento()?` 🔒 Si apre quando finisci i satelliti fino alla lezione ${p.lezione}.`:` 🔒 Si apre alla fine della lezione dal vivo ${p.lezione}, ${esc(apreTxt(p.apre))}.`):` Sugli argomenti fino alla lezione ${p.lezione}.`):' Sempre aperta.';
 const btn=chiusa?`<button class="btn" disabled aria-disabled="true">${esc(p.nome)}: non ancora aperta</button>`
  :`<button class="btn" ${gym?`data-sim="amm:${esc(p.id)}"`:`data-p="amm" data-id="${esc(p.id)}"`}>${l?'Rifai':'Inizia'} ${part?'il test':'la prova'}</button>`;
 return `<div class="card info exam${chiusa?' chiusa':''}"><div class="kick">${kick}</div><h2>${chiusa?'<span aria-hidden="true">🔒</span> ':''}${esc(p.nome)}</h2>
  <p class="mut">${p.n} quesiti, ${mm} minuti, ${Rs.solo_avanti===false?'':'solo in avanti, '}+1 / ${num(Rs.sbagliata)} / 0.${part?' Una fotografia per area, non un voto: fallo prima di cominciare i satelliti.':''}${quando}</p>
  ${l?`<p class="pn">Ultima: ${num(l.pt)} punti su ${l.n} (${esc(P.itDate(l.d))})</p>`:''}${btn}</div>`;
}
// riquadro della simulazione UCBM (intera o di una materia)
function ucbmCard(pl,gym){
 const I=simInfo(pl?.id||null);if(!I||!I.n)return '';
 const l=ultimaU(pl?.id),mm=Math.round(I.sec/60),id=pl?.id||'';
 return `<div class="card info exam"><div class="kick">${pl?'Simulazione parziale':'Simulazione completa'}</div><h2>${pl?esc(pl.nome):'Prova come il giorno del test'}</h2>
  <p class="mut">${I.n} domande a scelta tra 5, circa ${mm} minuti, +1 / −0,2 / 0.${!pl&&I.parziale?' Parziale: solo le materie pronte, con il tempo in proporzione.':''}${pl?' Solo le domande di questa materia.':' Sempre aperta: non serve aver finito i pianeti.'}</p>
  ${l?`<p class="pn">Ultima: ${num(l.pt)} punti su ${l.n} (${esc(P.itDate(l.d))})</p>`:''}
  <button class="btn" ${gym?`data-sim="sim:${esc(id)}"`:`data-p="sim"${id?` data-id="${esc(id)}"`:''}`}>Inizia la simulazione</button></div>`;
}
/** avviso LUISS (Dextera non è di LUISS) con il link ufficiale; '' fuori dalle galassie con prove intere */
export const notaLuiss=()=>haProve()?`<div class="card info"><p class="mut"><small>Preparazione di Dextera, non prodotta né approvata da LUISS. Materiali ufficiali: <a href="${LINK_UFFICIALE}" target="_blank" rel="noopener">pagina di preparazione al test</a>.</small></p></div>`:'';

/** @returns {string} il Test di partenza in cima alla colonna finché non è stato fatto ('' se fatto o assente) */
export function partenzaTop(){
 const p=partenza();if(!p||p.apre||ultima(p.id))return '';
 return `<div class="card info exam sptop"><div class="kick">Prima di tutto</div><h2>Test di partenza</h2>
  <p>Comincia da qui: ${p.n} quesiti, ${Math.round(p.sec/60)} minuti. Non è un voto: alla fine vedi come vai in ogni area e da quale satellite conviene partire.</p>
  <button class="btn" data-p="amm" data-id="partenza">Inizia il test</button></div>`;
}

/** @returns {Object|null} il sistema «Simulazioni» per la mappa della galassia: {id, nome, sim:true, pianeti, wd} (null se non ce ne sono) */
export function simSys(){
 const L=[...(partenza()?[partenza()]:[]),...complete()].map(p=>({id:p.id,nome:p.nome}));
 if(haUcbm())L.push({id:'ucbm',nome:'Simulazione UCBM'});
 if(!L.length)return null;
 return {id:SIM_ID,nome:'Simulazioni',sim:true,pianeti:L,wd:L.length===1?'1 prova':`${L.length} prove`};
}
/** @returns {string} riquadro a destra quando si tocca «Simulazioni» nella mappa della galassia */
export function simsHtml(){
 const p=partenza(),C=complete(),u=haUcbm();
 return `<div class="card info"><div class="kick">Sistema · Simulazioni</div><h2>🏁 Simulazioni</h2>
  <p class="mut">Le prove come il giorno del test, su tutti gli argomenti. Le trovi anche nella Palestra; la simulazione parziale di una sola materia è dentro ogni sistema.</p>
  <button class="lnk" data-p="arrx">Chiudi</button></div>`+(p?provaCard(p,false):'')+C.map(x=>provaCard(x,false)).join('')+(u?ucbmCard(null,false):'')+
  (haProve()&&!C.length?'<div class="card info"><p class="mut">Le simulazioni complete arriveranno qui.</p></div>':'')+notaLuiss();
}
/** @param {Object} C sistema aperto. @returns {string} la simulazione parziale del sistema (o, nella galassia UCBM, una per materia) */
export function parzCard(C,gym=false){
 if(P.isUcbm(C))return simMaterie().map(m=>ucbmCard(m.pl,gym)).join('');
 const p=provaSistema(C);return p?provaCard(p,gym):'';
}
/** @param {Object|null} C sistema aperto. @returns {string} sezione «Simulazioni» della Palestra: complete, poi la parziale del sistema aperto */
export function simGym(C){
 const p=partenza(),comp=(p&&!p.apre?provaCard(p,true):'')+complete().map(x=>provaCard(x,true)).join('')+(haUcbm()?ucbmCard(null,true):'');
 const parz=C&&!P.corsoChiuso(C)?parzCard(C,true):'';
 if(!comp&&!parz)return '';
 const tit=(n,k)=>`<h3 class="gmat"><span class="kick">${esc(k)}</span>${esc(n)}</h3>`;
 return `<h3 class="gsec gc-sim"><span class="tag">Test</span>Simulazioni</h3>`+(comp?tit('Complete','Tutti gli argomenti, come il giorno del test')+`<div class="simg">${comp}</div>`:'')+
  (parz?tit(P.isUcbm(C)?'Per materia':`Solo ${C.nome}`,'Simulazione parziale')+`<div class="simg">${parz}</div>`:'');
}
export {PARZ};
