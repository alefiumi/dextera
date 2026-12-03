/* Badge e traguardi: calcolati sul dispositivo dopo ogni salvataggio, anche senza account.
   S.badges = {id: data ISO dell'assegnazione}. Con l'account si inviano a badge_assertions (vedi account.js).
   Gli id e i testi devono restare uguali a quelli in supabase/migrations/*_profilo_badge.sql (badge_classes); gli 8 della fase 5
   (f5: true) in supabase/migrations/20261124090000_dextera_badge.sql: finché quel file non è applicato restano sul telefono.
   title: il badge dà anche un titolo da scegliere nel profilo (vedi titoli() in progress.js). */
import {S,levelOf} from './state.js';
import * as P from './percorso.js';
import {regoleCfg,regoleStamp} from './regole.js';
import {BADGE_DATI,TIPI_NOMI} from './badge-dati.js';
import {fleetBadge} from './flotta.js';

const mastered=()=>Object.values(S.mastery).filter(v=>v>=3).length;
const st=()=>S.stats||{};
const n3d=()=>Object.keys(st().modes||{}).filter(k=>k.startsWith('3d:')).length;
const sats=()=>P.tuttiSat(); // ospiti compresi (UCBM: l'anatomia dentro Biologia)
const pls=()=>P.corsi().flatMap(c=>P.pianeti(c));
const ready=()=>P.ready();
/* Tipi di traguardo (fase 3, rilascio 3): ogni badge è «tipo ≥ soglia». Il gestionale sceglie il tipo da questo elenco (gli stessi nomi in
   private.badge_tipi() del file 20261203090000_dextera_regole.sql) e la soglia; un tipo nuovo si aggiunge qui e nel file SQL.
   I tipi del percorso contano nel percorso aperto. */
export const TIPI={
 partite:{f:()=>st().games||0},
 perfetti:{f:()=>st().perfect||0},
 serie:{f:()=>S.streak||0},
 xp:{f:()=>S.xp||0},
 livello:{f:()=>levelOf(S.xp||0)},
 giuste:{f:()=>S.ok||0},
 maestria:{f:mastered},
 sfide3d:{f:n3d},
 casi:{f:()=>(st().modes||{})['case']||0},
 moduli:{f:()=>{const m=st().mods||{};return (m.corpo?1:0)+(m['3d']?1:0)+((m.cervello||(m.lat&&m.sag))?1:0);}},
 satelliti:{f:()=>ready()?sats().filter(P.lit).length:0},
 pianeti:{f:()=>ready()?pls().filter(P.examPassed).length:0},
 corsi:{f:()=>ready()?P.corsi().filter(c=>{const L=P.pianeti(c);return L.length&&L.every(P.examPassed);}).length:0},
 sistemi:{f:()=>ready()?pls().filter(p=>{const L=P.satelliti(p);return L.length&&L.every(s=>P.look(s)==='brillante');}).length:0},
 ripassi:{f:()=>st().ripgiorni||0},
 prove:{f:()=>st().prove||0},
 stagioni:{f:()=>Object.keys(S.fleet?.vinte||{}).length},
 equipaggio:{f:()=>Object.keys(S.fleet?.premi||{}).length}
};
for(const [k,n] of Object.entries(TIPI_NOMI))if(TIPI[k])TIPI[k].n=n;
const mk=([id,icon,name,desc,tipo,soglia,title,pp,f5])=>({id,icon,name,desc,tipo,soglia,title:title||undefined,pp:!!pp,f5:!!f5,test(){return TIPI[this.tipo].f()>=this.soglia;}});
const BASE=BADGE_DATI.filter(x=>!x[8]).map(mk),BASE5=BADGE_DATI.filter(x=>x[8]).map(mk);
/* Elenco in uso: i badge del codice con le modifiche pubblicate dal gestionale (nome, descrizione, icona, soglia, titolo, attivo) più i
   badge nuovi («dx-…», tipo e soglia scelti nel gestionale). Un badge spento non si assegna più (chi l'ha preso lo tiene e lo vede).
   Chi ha già un badge lo tiene anche se la soglia sale. Si ricostruisce quando cambia la versione pubblicata (regoleStamp). */
export const BADGES=[],BADGES5=[];
export const NEW_BADGES=new Set();
let built=null;
function build(){
 const k=regoleStamp();if(built===k)return;built=k;
 const cfg=regoleCfg().badge||{};
 const fix=(b,o)=>{if(!o||typeof o!=='object')return b;const c={...b};
  for(const f of ['name','desc','icon','title'])if(typeof o[f]==='string'&&o[f].trim())c[f]=o[f].trim();
  if(Number.isInteger(o.soglia)&&o.soglia>0)c.soglia=o.soglia;if(o.attivo===false)c.off=true;return c;};
 const base=BASE.map(b=>fix(b,cfg[b.id])),b5=BASE5.map(b=>fix(b,cfg[b.id]));
 // badge nuovi del gestionale: partono a parte (come quelli della fase 5), con la loro riga in badge_classes scritta da «Pubblica»
 const dx=Object.entries(cfg).filter(([id,o])=>/^dx-[a-z0-9-]{1,37}$/.test(id)&&o&&TIPI[o.tipo]&&Number.isInteger(o.soglia)&&o.soglia>0&&o.name&&o.icon)
  .map(([id,o])=>({...mk([id,String(o.icon).trim(),String(o.name).trim(),String(o.desc||'').trim(),o.tipo,o.soglia,o.title&&String(o.title).trim()]),dx:true,off:o.attivo===false}));
 BADGES.length=0;BADGES5.length=0;BADGES.push(...base,...b5,...dx);BADGES5.push(...b5);
 NEW_BADGES.clear();[...b5,...dx].forEach(b=>NEW_BADGES.add(b.id));
}
build();
// il conto di un tipo (per la scheda del badge e il gestionale)
export function progress(b){try{return Math.min(b.soglia,TIPI[b.tipo]?.f()||0);}catch(e){return 0;}}

/* Più percorsi (v0.92.0): i badge di contenuto (pp: primo satellite, primo pianeta, primo corso, sistema completo) si guadagnano una
   volta in ogni percorso. Nel percorso completo l'id resta quello di sempre; negli altri è '<id>-<percorso>' (es. 'sat1-ucbm'), con la
   sua riga in badge_classes (file 20261126090000_dextera_percorsi.sql: un percorso nuovo vuole le sue righe). I badge di abitudine
   (serie, partite, ripassi, XP…) restano unici per persona. */
const PSEP='-';
export const ppBadgeId=(id,pid)=>pid&&pid!=='base'?id+PSEP+pid:id;
export const isPpVariant=id=>{build();return BADGES5.some(b=>b.pp&&id.startsWith(b.id+PSEP));};
const pName=pid=>(P.percorsiCat().find(x=>x.id===pid)?.nome)||pid;
function variant(b,pid){return {...b,id:ppBadgeId(b.id,pid),name:b.name+' · '+pName(pid),desc:b.desc+' nella galassia '+pName(pid),pid};}
// un badge dal suo id (anche le varianti per percorso), per profilo, vetrina e titoli
export function badgeById(id){
 build();
 const b=BADGES.find(x=>x.id===id);if(b)return b;
 const base=BADGES5.find(x=>x.pp&&id.startsWith(x.id+PSEP));return base?variant(base,id.slice(base.id.length+1)):null;
}
// badge da mostrare: tutti quelli unici e del percorso completo, più le varianti dei percorsi aperti o già giocati
export function badgeList(){
 build();
 const pids=new Set();const cur=P.percorsoId();if(cur!=='base')pids.add(cur);
 for(const [k,v] of Object.entries(S.xpBy||{}))if(k!=='base'&&v>0)pids.add(k);
 for(const id of Object.keys(S.badges||{})){const b=badgeById(id);if(b?.pid)pids.add(b.pid);}
 const out=BADGES.filter(b=>!b.off||S.badges?.[b.id]);
 for(const pid of pids)if(/^[a-z0-9-]{1,40}$/.test(pid))for(const b of BADGES5)if(b.pp&&(!b.off||S.badges?.[ppBadgeId(b.id,pid)]))out.push(variant(b,pid));
 return out;
}

// assegna i badge nuovi; restituisce quelli appena guadagnati
export function checkBadges(){
 build();
 const got=S.badges||(S.badges={}),now=new Date().toISOString(),fresh=[];
 // i badge di contenuto valgono per il percorso aperto (si controllano lì)
 const pid=P.percorsoId();
 for(const b0 of BADGES){if(b0.off)continue;const b=b0.pp?(pid==='base'?b0:variant(b0,pid)):b0;if(!got[b.id]){let ok=false;try{ok=b.test();}catch(e){}if(ok){got[b.id]=now;fresh.push(b);fleetBadge(b.id);}}}
 return fresh;
}
