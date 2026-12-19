/* Badge e traguardi: calcolati sul dispositivo dopo ogni salvataggio, anche senza account.
   S.badges = {id: data ISO dell'assegnazione}. Con l'account si inviano a badge_assertions (vedi account.js).
   Gli id e i testi devono restare uguali a quelli in supabase/migrations/*_profilo_badge.sql (badge_classes); gli 8 della fase 5
   (f5: true) in supabase/migrations/20261124090000_dextera_badge.sql: finché quel file non è applicato restano sul telefono.
   title: il badge dà anche un titolo da scegliere nel profilo (vedi titoli() in progress.js). */
import {frequenza} from './frequenza.js';
import * as AT from './attivita.js';
import {S,levelOf,setXpMondo} from './state.js';
import * as P from './percorso.js';
import {regoleCfg,regoleStamp} from './regole.js';
import {BADGE_DATI,TIPI_NOMI,AMBITO_ANATOMIA} from './badge-dati.js';
import {fleetBadge} from './flotta.js';
import {EN,enteAttivo} from './enti.js';
import {account as A,online} from './account.js';

const mastered=()=>Object.values(S.mastery).filter(v=>v>=3).length;
const st=()=>S.stats||{};
const n3d=()=>Object.keys(st().modes||{}).filter(k=>k.startsWith('3d:')).length;
const sats=()=>P.tuttiSat(); // ospiti compresi (UCBM: l'anatomia dentro Biologia)
const pls=()=>P.corsi().flatMap(c=>P.pianeti(c));
const ready=()=>P.ready();
/* Tipi di traguardo (fase 3, rilascio 3): ogni badge è «tipo ≥ soglia». Il gestionale sceglie il tipo da questo elenco (gli stessi nomi in
   private.badge_tipi() del file 20261203090000_dextera_regole.sql) e la soglia; un tipo nuovo si aggiunge qui e nel file SQL.
   I tipi del percorso contano nel percorso aperto. */
/**
 * Tipi di traguardo: per ogni tipo f(par?) restituisce il conto attuale (numero); par:1 = il tipo vuole un parametro (id di prova,
 * sistema o livello); n = nome leggibile da TIPI_NOMI. Le funzioni leggono S, percorso.js e attivita.js, senza effetti collaterali.
 * @type {Object<string,{f:Function, par?:number, n?:string}>}
 */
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
 equipaggio:{f:()=>Object.keys(S.fleet?.premi||{}).length},
 // v0.239.0 (fase G3): dall'attività registrata sul telefono (attivita.js)
 // v0.240.0 (fase G4): tipi con un parametro (par), per i badge dei corsi; contano nella galassia del badge
 prova_finita:{f:par=>AT.provaFinita(par),par:1},punti_prova:{f:par=>AT.puntiProva(par),par:1},
 sistema:{f:par=>sistemaFatto(par),par:1},livello_accesi:{f:par=>livelloFatto(par),par:1},frequenza:{f:()=>freqPct()},
 minuti:{f:AT.minuti},minuti_fila:{f:AT.minutiFila},accessi:{f:AT.giorni},letti:{f:AT.letti},video:{f:AT.videoRisposti},live:{f:AT.lezioniLive},prove_intere:{f:AT.proveIntere}
};
for(const [k,n] of Object.entries(TIPI_NOMI))if(TIPI[k])TIPI[k].n=n;
// v0.240.0: sistema completato (tutti i satelliti accesi), tutti i satelliti dei sistemi di un livello accesi, frequenza della galassia aperta
const tuttiAccesi=cs=>{const L=cs.flatMap(c=>P.pianeti(c).flatMap(p=>P.satelliti(p,c)));return L.length&&L.every(P.lit)?1:0;};
/**
 * @param {string} id id del sistema (corso) nella galassia aperta.
 * @returns {number} 1 se tutti i suoi satelliti sono accesi, altrimenti 0 (anche se i contenuti non sono pronti).
 */
function sistemaFatto(id){if(!ready()||!id)return 0;const c=P.corsi().find(x=>x.id===id);return c?tuttiAccesi([c]):0;}
/**
 * @param {string|number} n numero del livello (campo livello dei corsi).
 * @returns {number} 1 se tutti i satelliti dei sistemi di quel livello sono accesi, altrimenti 0.
 */
function livelloFatto(n){if(!ready()||!n)return 0;const cs=P.corsi().filter(c=>String(c.livello??'')===String(n));return cs.length?tuttiAccesi(cs):0;}
/**
 * Frequenza di «Leggi e guarda» nella galassia aperta (come il Profilo): satelliti con schede, non in sistemi chiusi, aperti per data.
 * @returns {number} percentuale (f.pct di frequenza.js) o 0.
 */
function freqPct(){if(!ready())return 0;const L=P.tuttiSat().filter(s=>(s.leggi?.sezioni||[]).length&&!P.corsoChiuso(P.corsoOf(s)));if(!L.length)return 0;
 const f=frequenza(L.map(s=>({id:s.id,apre:P.satCal(s)||0})),new Set(Object.keys(S.visti||{})),Date.now());return f.pct||0;}
/* v0.200.0 (rilascio C2): ambito di ogni badge, per mostrarlo solo nel «mondo» giusto (Dextera o l'ente, docs/universo.md sezione 6):
   'generale' (di serie), 'anatomia' (solo dove una galassia ha corsi di anatomia: maestria, 3D, casi clinici, Giramondo), 'galassia:<id>',
   'corso:<id>'. Il gestionale lo cambia (campo «ambito» delle regole). Le varianti per percorso valgono nella loro galassia. */
const AMB_ANATOMIA=new Set(AMBITO_ANATOMIA);
const AMB_RE=/^(generale|anatomia|galassia:[a-z0-9-]{1,40}|corso:[a-z0-9-]{1,40})$/;
/**
 * Crea un badge da una riga di BADGE_DATI [id, icon, name, desc, tipo, soglia, title, pp, f5]; test() dice se il conto del tipo
 * raggiunge la soglia. Ambito 'anatomia' per gli id in AMBITO_ANATOMIA, altrimenti 'generale'.
 * @returns {Object} badge.
 */
const mk=([id,icon,name,desc,tipo,soglia,title,pp,f5])=>({id,icon,name,desc,tipo,soglia,title:title||undefined,pp:!!pp,f5:!!f5,ambito:AMB_ANATOMIA.has(id)?'anatomia':'generale',test(){return TIPI[this.tipo].f()>=this.soglia;}});
const BASE=BADGE_DATI.filter(x=>!x[8]).map(mk),BASE5=BADGE_DATI.filter(x=>x[8]).map(mk);
/* Elenco in uso: i badge del codice con le modifiche pubblicate dal gestionale (nome, descrizione, icona, soglia, titolo, attivo) più i
   badge nuovi («dx-…», tipo e soglia scelti nel gestionale). Un badge spento non si assegna più (chi l'ha preso lo tiene e lo vede).
   Chi ha già un badge lo tiene anche se la soglia sale. Si ricostruisce quando cambia la versione pubblicata (regoleStamp). */
export const BADGES=[],BADGES5=[];
export const NEW_BADGES=new Set();
let built=null;
/**
 * Ricostruisce BADGES, BADGES5 e NEW_BADGES quando cambia la versione delle regole pubblicate (regoleStamp): applica le modifiche del
 * gestionale (nome, desc, icon, title, soglia, attivo → off, ambito) e aggiunge i badge «dx-…» validi.
 * @returns {void}
 */
function build(){
 const k=regoleStamp();if(built===k)return;built=k;
 const cfg=regoleCfg().badge||{};
 const fix=(b,o)=>{if(!o||typeof o!=='object')return b;const c={...b};
  for(const f of ['name','desc','icon','title'])if(typeof o[f]==='string'&&o[f].trim())c[f]=o[f].trim();
  if(Number.isInteger(o.soglia)&&o.soglia>0)c.soglia=o.soglia;if(o.attivo===false)c.off=true;if(AMB_RE.test(o.ambito||''))c.ambito=o.ambito;return c;};
 const base=BASE.map(b=>fix(b,cfg[b.id])),b5=BASE5.map(b=>fix(b,cfg[b.id]));
 // badge nuovi del gestionale: partono a parte (come quelli della fase 5), con la loro riga in badge_classes scritta da «Pubblica»
 const dx=Object.entries(cfg).filter(([id,o])=>/^dx-[a-z0-9-]{1,37}$/.test(id)&&o&&TIPI[o.tipo]&&Number.isInteger(o.soglia)&&o.soglia>0&&o.name&&o.icon)
  .map(([id,o])=>({...mk([id,String(o.icon).trim(),String(o.name).trim(),String(o.desc||'').trim(),o.tipo,o.soglia,o.title&&String(o.title).trim()]),dx:true,off:o.attivo===false,ambito:AMB_RE.test(o.ambito||'')?o.ambito:'generale'}));
 BADGES.length=0;BADGES5.length=0;BADGES.push(...base,...b5,...dx);BADGES5.push(...b5);
 NEW_BADGES.clear();[...b5,...dx].forEach(b=>NEW_BADGES.add(b.id));
}
build();
// il conto di un tipo (per la scheda del badge e il gestionale)
/**
 * @param {Object} b badge (di Dextera o dell'ente).
 * @returns {number} conto attuale limitato alla soglia; 0 se il conto lancia un errore.
 */
export function progress(b){try{return Math.min(b.soglia,b.ente?enteConto(b):TIPI[b.tipo]?.f()||0);}catch(e){return 0;}}

/* Più percorsi (v0.92.0): i badge di contenuto (pp: primo satellite, primo pianeta, primo corso, sistema completo) si guadagnano una
   volta in ogni percorso. Nel percorso completo l'id resta quello di sempre; negli altri è '<id>-<percorso>' (es. 'sat1-ucbm'), con la
   sua riga in badge_classes (file 20261126090000_dextera_percorsi.sql: un percorso nuovo vuole le sue righe). I badge di abitudine
   (serie, partite, ripassi, XP…) restano unici per persona. */
const PSEP='-';
/**
 * @param {string} id id del badge di contenuto.
 * @param {string} [pid] id della galassia.
 * @returns {string} id della variante: '<id>-<pid>' fuori dal percorso completo, altrimenti id.
 */
export const ppBadgeId=(id,pid)=>pid&&pid!=='base'?id+PSEP+pid:id;
/**
 * @param {string} id id di un badge.
 * @returns {boolean} true se è la variante per galassia di un badge di contenuto (pp).
 */
export const isPpVariant=id=>{build();return BADGES5.some(b=>b.pp&&id.startsWith(b.id+PSEP));};
const pName=pid=>P.nomeGalassia(pid);
/**
 * @param {Object} b badge di contenuto (pp).
 * @param {string} pid id della galassia.
 * @returns {Object} copia con id, nome, descrizione e ambito della galassia.
 */
function variant(b,pid){return {...b,id:ppBadgeId(b.id,pid),name:b.name+' · '+pName(pid),desc:b.desc+' nella galassia '+pName(pid),pid,ambito:'galassia:'+pid};}

/* ---------- v0.200.0: mondo, ambito e badge dell'ente ---------- */
// galassie del mondo in cui si è (quelle offerte: dell'ente sul suo dominio o per i suoi membri, altrimenti il catalogo di Dextera)
/**
 * @returns {Set<string>} id delle galassie offerte nel catalogo attuale più quella aperta (errori ignorati).
 */
function galassieMondo(){const s=new Set();try{for(const x of P.percorsiCat())s.add(x.id);s.add(P.percorsoId());}catch(e){}return s;}
const haAnatomia=pid=>{try{const cs=P.corsiDi(pid);return cs.length?cs.some(c=>!P.senzaCorpo(c)):pid==='base';}catch(e){return pid==='base';}};
/**
 * Dice se un badge si mostra nel «mondo» attuale: badge dell'ente solo nel suo ente; ambito generale sempre; anatomia, galassia:<id>
 * e corso:<id> solo se una galassia del mondo li contiene.
 * @param {Object} b badge.
 * @returns {boolean}
 */
export function nelMondo(b){
 if(b.ente)return b.ente===enteAttivo();
 const a=b.ambito||'generale';if(a==='generale')return true;
 const G=galassieMondo();
 if(a==='anatomia')return [...G].some(haAnatomia);
 if(a.startsWith('galassia:'))return G.has(a.slice(9));
 if(a.startsWith('corso:')){const c=a.slice(6);return [...G].some(pid=>{try{return P.corsiDi(pid).some(x=>x.id===c);}catch(e){return false;}});}
 return true;
}
// badge dell'ente aperto (dal server, copia in dextera-enti): {id, icon, name, desc, tipo|null (a mano), soglia, pid, title, ente, off}
/**
 * @returns {Object[]} badge dell'ente attivo da EN.badge (solo se i dati sono dell'utente collegato), normalizzati nel formato dei badge
 * di Dextera più ente, enteNome, par, pid, off, mano (senza tipo = assegnato a mano dal referente).
 */
function enteBadges(){
 const e=enteAttivo();if(!e||EN.uid!==(A.user?.id||null))return [];
 const r=(EN.badge||[]).find(x=>x&&x.ente===e);if(!r)return [];
 return (r.badge||[]).filter(b=>b&&/^en-[a-z0-9-]{3,70}$/.test(b.id)).map(b=>({id:b.id,icon:String(b.icona||'🏅'),name:String(b.nome||''),desc:String(b.desc||''),tipo:b.tipo||null,
  soglia:+b.soglia||0,pid:b.percorso||null,par:b.parametro||null,title:b.titolo||undefined,ente:e,enteNome:r.nome,off:b.attivo===false,mano:!b.tipo}));
}
// badge dell'ente presi: quelli del server più quelli presi qui e non ancora inviati (S.ebadges)
const ebGot=()=>{const g={...(S.ebadges||{})};for(const r of EN.badge||[])for(const [k,v] of Object.entries(r?.miei||{}))if(!g[k]||g[k]>v)g[k]=v;return g;};
/**
 * @param {Object} b badge.
 * @returns {boolean} preso (S.badges, o per i badge dell'ente server più S.ebadges).
 */
export const hasBadge=b=>b.ente?!!ebGot()[b.id]:!!S.badges?.[b.id];
/**
 * @param {Object} b badge.
 * @returns {string|null} data ISO dell'assegnazione o null.
 */
export const badgeDate=b=>b.ente?ebGot()[b.id]||null:S.badges?.[b.id]||null;
// conto di un badge dell'ente: XP delle sole galassie dell'ente (o della sua galassia); gli altri tipi come per i badge di Dextera
/**
 * @param {Object} b badge dell'ente.
 * @returns {number} conto: XP e livello sulle sole galassie dell'ente (o della galassia del badge); i tipi del percorso valgono 0 fuori
 * dalla galassia del badge; un tipo con parametro senza parametro vale 0.
 */
function enteConto(b){
 if(b.tipo==='xp'||b.tipo==='livello'){const xp=b.pid?P.xpOf(b.pid):xpEnte();return b.tipo==='xp'?xp:levelOf(xp);}
 if(b.pid&&['satelliti','pianeti','corsi','sistemi','sistema','livello_accesi','frequenza'].includes(b.tipo)&&P.percorsoId()!==b.pid)return 0;
 if(TIPI[b.tipo]?.par&&!b.par)return 0;
 return TIPI[b.tipo]?.f(b.par)||0;
}
// invio dei badge dell'ente presi qui (si riprova al prossimo controllo se non riesce)
let inviando=false;
/**
 * Invia al server i badge dell'ente presi qui e non ancora sul server (RPC dextera_ente_badge_prendi per ognuno); se riesce li segna
 * in EN.badge[..].miei. Un invio alla volta; errori ignorati (si riprova al prossimo controllo).
 * @returns {Promise<void>}
 */
async function inviaEnte(){
 if(inviando||!A.sb||!A.user||!online())return;inviando=true;
 try{const srv=new Set((EN.badge||[]).flatMap(r=>Object.keys(r?.miei||{})));
  for(const id of Object.keys(S.ebadges||{}))if(!srv.has(id)){const {error}=await A.sb.rpc('dextera_ente_badge_prendi',{p_id:id});
   if(!error){for(const r of EN.badge||[])if((r.badge||[]).some(x=>x.id===id))(r.miei||(r.miei={}))[id]=S.ebadges[id];}}
 }catch(e){}finally{inviando=false;}
}
// arrivati i badge degli enti (enti.js manda l'evento: niente chiamate tra i moduli mentre si caricano, che si importano a vicenda)
/**
 * Evento window «dextera-ebadge» (da enti.js): ricontrolla i badge e invia quelli dell'ente.
 */
addEventListener('dextera-ebadge',()=>{try{checkBadges();inviaEnte();}catch(e){}});
// XP del mondo: nell'ente la somma delle sue galassie, su Dextera il totale
/**
 * @returns {number} somma degli XP (S.xpBy tramite P.xpOf) delle galassie del mondo attuale.
 */
export const xpEnte=()=>[...galassieMondo()].reduce((a,p)=>a+(P.xpOf(p)||0),0);
queueMicrotask(()=>setXpMondo(()=>enteAttivo()&&P.ready()?xpEnte():S.xp));
// un badge dal suo id (anche le varianti per percorso), per profilo, vetrina e titoli
/**
 * @param {string} id id del badge (anche variante '<id>-<galassia>' o badge dell'ente 'en-…').
 * @returns {Object|null} badge o null se sconosciuto.
 */
export function badgeById(id){
 build();
 const b=BADGES.find(x=>x.id===id);if(b)return b;
 if(id.startsWith('en-'))return enteBadges().find(x=>x.id===id)||null;
 const base=BADGES5.find(x=>x.pp&&id.startsWith(x.id+PSEP));return base?variant(base,id.slice(base.id.length+1)):null;
}
// badge da mostrare: tutti quelli unici e del percorso completo, più le varianti dei percorsi aperti o già giocati
/**
 * @returns {Object[]} badge da mostrare: quelli del mondo attuale (spenti solo se presi), le varianti delle galassie aperte o giocate
 * e i badge dell'ente attivo.
 */
export function badgeList(){
 build();
 const pids=new Set();const cur=P.percorsoId();if(cur!=='base')pids.add(cur);
 for(const [k,v] of Object.entries(S.xpBy||{}))if(k!=='base'&&v>0)pids.add(k);
 for(const id of Object.keys(S.badges||{})){const b=badgeById(id);if(b?.pid)pids.add(b.pid);}
 const out=BADGES.filter(b=>!b.off||S.badges?.[b.id]);
 for(const pid of pids)if(/^[a-z0-9-]{1,40}$/.test(pid))for(const b of BADGES5)if(b.pp&&(!b.off||S.badges?.[ppBadgeId(b.id,pid)]))out.push(variant(b,pid));
 // v0.200.0: solo i badge del mondo in cui si è, più quelli dell'ente aperto (spenti: solo se presi)
 return [...out.filter(nelMondo),...enteBadges().filter(b=>!b.off||hasBadge(b))];
}

// assegna i badge nuovi; restituisce quelli appena guadagnati
/**
 * Assegna i badge raggiunti (da chiamare dopo ogni salvataggio). Scrive S.badges[id] = data ISO e, per i badge dell'ente con tipo,
 * S.ebadges[id]; chiama fleetBadge(id) (punti della Flotta) per i badge di Dextera e pianifica inviaEnte(). Non salva: lo fa il chiamante.
 * @returns {Object[]} badge appena presi da annunciare (solo quelli del mondo attuale o dell'ente).
 */
export function checkBadges(){
 build();
 const got=S.badges||(S.badges={}),now=new Date().toISOString(),fresh=[];
 // i badge di contenuto valgono per il percorso aperto (si controllano lì)
 const pid=P.percorsoId();
 for(const b0 of BADGES){if(b0.off)continue;const b=b0.pp?(pid==='base'?b0:variant(b0,pid)):b0;if(!got[b.id]){let ok=false;try{ok=b.test();}catch(e){}if(ok){got[b.id]=now;fresh.push(b);fleetBadge(b.id);}}}
 // v0.200.0: badge dell'ente aperto con tipo e soglia (quelli a mano li dà il referente); si inviano al server
 const eg=ebGot();let nuoviEnte=false;
 for(const b of enteBadges())if(!b.off&&!b.mano&&TIPI[b.tipo]&&!eg[b.id]){let ok=false;try{ok=enteConto(b)>=b.soglia;}catch(e){}
  if(ok){(S.ebadges||(S.ebadges={}))[b.id]=now;fresh.push(b);nuoviEnte=true;}}
 if(nuoviEnte)setTimeout(inviaEnte,0);
 // l'avviso «Nuovo badge» solo per quelli che si vedono qui (gli altri si prendono lo stesso: lo studio è in comune)
 return fresh.filter(b=>b.ente||nelMondo(b));
}
