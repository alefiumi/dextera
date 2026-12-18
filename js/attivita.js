/* Conti dell'attività di studio per i tipi di traguardo della fase G3 (v0.239.0, docs/corso-standard-aba/piano-gamification-tracciamento.md).
   Ogni evento del registro (eventi.js → setEventiHook) aggiorna S.att sul telefono:
   - ms: tempo di studio, somma degli intervalli fra due eventi vicini (al massimo 5 minuti: una pausa più lunga non conta);
   - fila / filaMax: tempo di studio senza pause oltre 5 minuti (quella in corso e la più lunga);
   - gg / ultimo: giorni diversi con almeno un evento (data del telefono);
   - vid: video e reel con la domanda risposta (id → 1); live: lezioni dal vivo con «Collegati» aperto (galassia:lezione → 1);
   - intere: prove intere finite (Test di partenza, simulazioni, prova finale); pf: per prova {n: volte, best: punteggio migliore} (v0.240.0).
   I «Leggi e guarda» letti si contano da S.visti. Si salva poco dopo (save() fa partire il controllo dei badge). */
import {S,save} from './state.js';
const PAUSA=5*6e4;
const oggi=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
const A=()=>{const a=S.att&&typeof S.att==='object'?S.att:(S.att={});for(const k of ['ms','fila','filaMax','last','gg','intere'])if(!Number.isFinite(a[k]))a[k]=0;
 if(!a.vid||typeof a.vid!=='object')a.vid={};if(!a.pf||typeof a.pf!=='object')a.pf={};if(!a.live||typeof a.live!=='object')a.live={};return a;};
let timer=0;
export function contaEvento(ev,t=Date.now()){
 try{
  const a=A(),dt=t-a.last;
  if(a.last&&dt>0&&dt<=PAUSA){a.ms+=dt;a.fila+=dt;}else if(!a.last||dt>PAUSA)a.fila=0;
  if(a.fila>a.filaMax)a.filaMax=a.fila;
  a.last=t;
  const g=oggi(t);if(a.ultimo!==g){a.ultimo=g;a.gg++;}
  if(ev.verbo==='risposto'&&(ev.attivita==='video'||ev.attivita==='reel')&&ev.oggetto)a.vid[String(ev.oggetto).slice(0,40)]=1;
  if(ev.verbo==='aperto'&&ev.attivita==='live'&&ev.oggetto)a.live[(ev.galassia||'')+':'+String(ev.oggetto).slice(0,30)]=1;
  if(ev.verbo==='finito'&&ev.attivita==='prova'){a.intere++;
   const id=String(ev.oggetto||'').replace(/^prova\./,'').slice(0,40),pt=+ev.risultato?.punti;
   if(id){const x=a.pf[id]||(a.pf[id]={n:0,best:null});x.n++;if(Number.isFinite(pt)&&(x.best==null||pt>x.best))x.best=pt;}}
  clearTimeout(timer);timer=setTimeout(()=>{try{save();}catch(e){}},1500);
 }catch(e){}
}
export const minuti=()=>Math.floor((S.att?.ms||0)/6e4);
export const minutiFila=()=>Math.floor((S.att?.filaMax||0)/6e4);
export const giorni=()=>S.att?.gg||0;
export const letti=()=>Object.keys(S.visti||{}).length;
export const videoRisposti=()=>Object.keys(S.att?.vid||{}).length;
export const lezioniLive=()=>Object.keys(S.att?.live||{}).length;
export const proveIntere=()=>S.att?.intere||0;
export const provaFinita=id=>S.att?.pf?.[id]?.n||0;
export const puntiProva=id=>{const b=S.att?.pf?.[id]?.best;return Number.isFinite(b)?Math.floor(b):0;};
