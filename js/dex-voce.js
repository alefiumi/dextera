/* DEX fase 3 (v0.141.0): quando e che cosa dice DEX. Regole fisse, battute già scritte in dex-dialoghi.js, tutto sul dispositivo e offline.
   Niente AI, niente modelli linguistici, niente rete. Modulo senza DOM (solo localStorage, protetto): si prova con node --test
   (docs/dex/voce.test.mjs, node --test docs/dex/voce.test.mjs). Il fumetto si disegna con dexBolla() in dex.js.
   Regole decise con l'autore il 14/12/2026 (docs/dex/roadmap.md, «DEX fase 3»):
   - modalità in localStorage `dextera-dex-mode`: silenzioso (DEX non parla), contestuale (scelta iniziale), copilota (in più consigli toccando DEX);
   - nelle domande DEX tace; parla dopo la risposta, al massimo una volta ogni 3 risposte, e sulla schermata del risultato;
   - mai in prove valutate: esame del pianeta, simulazione UCBM (`sim`), prove LUISS (`amm`), «Lo so già» (`prova`), sfide della Flotta.
     Il controllo «fallisce chiuso»: parla solo nei tipi elencati qui sotto, qualunque tipo nuovo o sconosciuto lo fa tacere;
   - dell'esame si commenta solo il risultato, a prova finita;
   - mai pressione sulle serie (nessun avviso di serie a rischio o persa), mai colpa per gli errori, mai la stessa battuta due volte di seguito. */
import {DIALOGHI as D0,CONSIGLI} from './dex-dialoghi.js';
const DIALOGHI={...D0,...CONSIGLI};

export const MODI=Object.freeze(['silenzioso','contestuale','copilota']);
const KEY='dextera-dex-mode',KEY_G='dextera-dex-giorno';
const ls={get(k){try{return localStorage.getItem(k);}catch(e){return null;}},set(k,v){try{localStorage.setItem(k,v);}catch(e){}}};
export const modo=()=>{const m=ls.get(KEY);return MODI.includes(m)?m:'contestuale';};
export function setModo(m){if(MODI.includes(m))ls.set(KEY,m);}
export const parla=()=>modo()!=='silenzioso';

/* tipi di lezione (app.L.kind) in cui DEX parla dopo una risposta; alla fine vale anche l'esame (solo il risultato) */
export const PARLA_RISPOSTA=Object.freeze(new Set(['lezione','quiz','palestra','ripasso','caso']));
export const PARLA_FINE=Object.freeze(new Set([...PARLA_RISPOSTA,'esame']));
export const puoParlare=(kind,fase='risposta')=>typeof kind==='string'&&(fase==='fine'?PARLA_FINE:PARLA_RISPOSTA).has(kind)&&parla();

/* battuta: {posa, testo} con i segnaposto sostituiti; mai uguale all'ultima dello stesso momento. rnd per i test. */
const ULT=new Map();
export function battuta(momento,vars={},rnd=Math.random){
 const D=DIALOGHI[momento];if(!D)return null;
 // v0.151.0: dialogo (più battute in fila, una per volta): sempre lo stesso, dalla prima battuta
 if(D.passi){const passi=D.passi.map(p=>({posa:p.posa,testo:p.testo.replace(/\{(\w+)\}/g,(_,k)=>vars[k]!=null?String(vars[k]):'')}));return passi.length?{posa:passi[0].posa,poi:null,testo:passi[0].testo,passi}:null;}
 if(!D.frasi.length)return null;
 const ult=ULT.get(momento),scelte=D.frasi.length>1?D.frasi.map((_,i)=>i).filter(i=>i!==ult):[0];
 const i=scelte[Math.min(scelte.length-1,Math.floor(rnd()*scelte.length))];ULT.set(momento,i);
 const testo=D.frasi[i].replace(/\{(\w+)\}/g,(_,k)=>vars[k]!=null?String(vars[k]):'');
 const passi=D.passi?D.passi.map(p=>({posa:p.posa,testo:p.testo.replace(/\{(\w+)\}/g,(_,k)=>vars[k]!=null?String(vars[k]):'')})):null;
 return {posa:D.posa,poi:D.poi||null,testo,passi};
}

/* ---------- lezioni: una risposta ----------
   st: stato di DEX nella lezione ({gap, run, ko}, sta in app.L.dx); r: {ok, timeout, maestria3}. Restituisce il momento o null.
   Il primo momento utile può arrivare già alla prima risposta; dopo una battuta, almeno 3 risposte prima della successiva. */
export const GAP=3;
export const nuovoStato=()=>({gap:GAP-1,run:0,ko:false,koRun:0});
export function suRisposta(st,{ok,timeout=false,maestria3=false}){
 const prevKo=st.ko;
 st.run=ok?st.run+1:0;st.ko=!ok;st.gap++;st.koRun=ok?0:(st.koRun||0)+1;
 let m=null;
 // v0.148.0 (chiesto dall'autore): al terzo errore di fila DEX determinato incoraggia, anche se ha parlato da poco
 if(!ok&&st.koRun===3){st.gap=0;return 'errore_fila';}
 if(!ok)m=timeout?'tempo':'errore';
 else if(prevKo){st.gap=0;return maestria3?'maestria':'giusta_ripresa';} // v0.149.0 (chiesto dall'autore): la giusta dopo un errore parla sempre
 else if(maestria3)m='maestria';
 else if(st.run===3||st.run===6||st.run===10)m='giusta_fila';
 if(!m||st.gap<GAP)return null;
 st.gap=0;return m;
}

/* ---------- schermata del risultato ----------
   f: {kind, passed (esame), satellite (acceso in questa lezione), cuori0, stelle, passo (fatto), giornoNuovo (il giorno ha appena iniziato
   a contare per la serie), serie}. Una sola battuta, la più importante. */
export const TRAGUARDI=Object.freeze([7,14,30,50,100,150,200,365]);
export function momentoFine(f){
 if(f.kind==='esame')return f.passed?(f.galassia?'fine_galassia':f.sistema?'fine_sistema':'esame_ok'):'esame_ko'; // v0.146.0: l'ultimo esame completa il sistema
 if(f.satellite)return 'fine_satellite';
 if(f.cuori0)return 'fine_cuori0';
 if(f.giornoNuovo&&TRAGUARDI.includes(f.serie))return 'traguardo';
 if(f.giornoNuovo)return 'giorno';
 if(f.stelle===3)return 'fine_stelle3';
 if(f.passo)return 'fine_passo';
 return f.difficile?'fine_difficile':'fine'; // v0.170.0 (fase 4): una struttura sbagliata due volte nella lezione, già nel calendario del ripasso
}

/* ---------- Universo: saluto, una volta al giorno sul dispositivo ---------- */
// v0.144.0 (chiesto dall'autore): di notte (0–6) DEX è assonnato anche nelle lezioni (fumetti, risultato, intestazione)
export const notte=(ora=new Date().getHours())=>ora<6; // v0.144.1: da mezzanotte alle 6 (prima alle 5), deciso dall'autore
// v0.142.0: di notte niente «sera» (prima era «sera» e alle 2 DEX proponeva un ripasso)
export const momentoSaluto=(ora=new Date().getHours())=>notte(ora)?'saluto_notte':ora<12?'saluto_mattina':ora<18?'saluto_pomeriggio':'saluto_sera';
// v0.151.0: la presentazione di DEX (dialogo) compare una volta sola sul dispositivo
export function primaVolta(){try{if(localStorage.getItem('dextera-dex-presentato'))return false;localStorage.setItem('dextera-dex-presentato','1');return true;}catch(e){return false;}}
export function primoDelGiorno(oggi){if(ls.get(KEY_G)===oggi)return false;ls.set(KEY_G,oggi);return true;}
/* v0.167.0: controllo e segno separati. Prima il saluto (e la presentazione) si segnava già disegnandolo, anche sotto la schermata di avvio
   o sotto il tour; se poi la pagina si ricaricava (versione nuova dell'app) il saluto era «già fatto» e non si vedeva più.
   Ora path.js lo segna solo dopo che è rimasto davvero visibile per un paio di secondi (o quando lo si chiude o si cambia livello). */
export const daPresentare=()=>!ls.get('dextera-dex-presentato');
export function segnaPresentato(){ls.set('dextera-dex-presentato','1');}
export const daSalutare=oggi=>ls.get(KEY_G)!==oggi;
export function segnaSaluto(oggi){ls.set(KEY_G,oggi);}

/* ---------- DEX fase 4 (v0.170.0, elenco approvato dall'autore il 15/12/2026): consigli sui dati veri, regole fisse ----------
   d: dati già calcolati dall'app (path.js, datiConsiglio), mai inventati:
   {esame:{g,nome,id}|null, ripasso:n, pianeta:{nome,id}|null, satellite:{nome,id}|null, incerta:{nome}|null, spegne:{nome,id}|null,
    assenza:giorni senza studio, obiettivo:{mancano,pct}|null}.
   Un consiglio alla volta, il primo che vale nell'ordine dell'elenco. solo: momenti ammessi (contestuale: esame, ripasso, ritorno).
   Ritorna {momento, vars, azione} o null. azione: {p:'rip'|'dxpl'|'sat'|'cont', id?, label}. */
const pl=(n,uno,molti)=>n===1?'1 '+uno:n+' '+molti;
export const CONTESTUALE=Object.freeze(['consiglio_esame','consiglio_ripasso','consiglio_ritorno']);
export function consigliDa(d,solo=null){ // tutti quelli che valgono, nell'ordine dell'elenco
 const ok=m=>!solo||solo.includes(m),rip=d.ripasso>0?{p:'rip',label:'Ripassa ora'}:null;
 const L=[
  ['consiglio_esame',d.esame&&d.esame.g>=1&&d.esame.g<=7,()=>({manca:d.esame.g===1?'Manca':'Mancano',g:pl(d.esame.g,'giorno','giorni'),nome:d.esame.nome}),()=>rip||{p:'dxpl',id:d.esame.id,label:'Vai al pianeta'}],
  // il ritorno dice «ripartiamo dal ripasso»: vale solo se c'è un ripasso, e allora sta prima del consiglio n. 2 (v0.170.0)
  ['consiglio_ritorno',d.assenza>=3&&d.ripasso>0,()=>({}),()=>rip],
  ['consiglio_ripasso',d.ripasso>0,()=>({torna:d.ripasso===1?'torna':'tornano',n:pl(d.ripasso,'struttura','strutture')}),()=>rip],
  ['consiglio_pianeta',!!d.pianeta,()=>({nome:d.pianeta.nome}),()=>({p:'dxpl',id:d.pianeta.id,label:"Vai all'esame"})],
  ['consiglio_satellite',!!d.satellite,()=>({nome:d.satellite.nome}),()=>({p:'sat',id:d.satellite.id,label:'Apri il satellite'})],
  ['consiglio_incerta',!!d.incerta,()=>({nome:d.incerta.nome}),()=>rip],
  ['consiglio_spegne',!!d.spegne,()=>({nome:d.spegne.nome}),()=>({p:'sat',id:d.spegne.id,label:'Apri il satellite'})],
  ['consiglio_obiettivo',!!d.obiettivo&&d.obiettivo.pct>=.7&&d.obiettivo.pct<1&&d.obiettivo.mancano>0,()=>({manca:d.obiettivo.mancano===1?'Manca':'Mancano',xp:d.obiettivo.mancano}),()=>({p:'cont',label:'Continua'})]
 ];
 return L.filter(([m,vale])=>vale&&ok(m)).map(([m,,vars,az])=>({momento:m,vars:vars(),azione:az()}));
}
export const consiglioDa=(d,solo=null)=>consigliDa(d,solo)[0]||null;
// contestuale: al massimo un consiglio al giorno sul dispositivo (si segna quando è stato visto, come il saluto)
const KEY_C='dextera-dex-consiglio';
export const daConsigliare=oggi=>ls.get(KEY_C)!==oggi;
export function segnaConsiglio(oggi){ls.set(KEY_C,oggi);}
