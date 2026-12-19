/* Stato condiviso dell'app e salvataggio locale. */
import {$} from './util.js';

// Modulo e partita correnti. MODS e NC arrivano da content/ all'avvio.
// B: strutture singole; GR: gruppi; view: vista mostrata ('a' anteriore, 'ld' laterale destra… oppure una vista di zona come
// 'mp' mano palmare, che i giochi usano per poco); bases: per ogni modulo la vista scelta nel menu; grp: si gioca per gruppi
export const app={MODS:{},NC:[],MOD:null,B:[],GR:[],M:[],CASES:[],VB:{x:0,y:0,w:300,h:640},tab:'path',av:'2d',sel:null,G:null,view:'a',bases:{},grp:false};
try{const o=JSON.parse(localStorage.getItem('dextera-2d')||'{}');app.grp=!!o.grp;app.bases=o.bases||{};}catch(e){}
/**
 * Salva in localStorage 'dextera-2d' la modalità a gruppi (app.grp) e la vista scelta per ogni modulo (app.bases). Errori ignorati.
 */
export const saveGrp=()=>{try{localStorage.setItem('dextera-2d',JSON.stringify({grp:app.grp,bases:app.bases}));}catch(e){}};
/**
 * @param {string} id id di una struttura del modulo 2D aperto (es. 'o.femur') o di un gruppo
 * @returns {object|undefined|null} la voce del modulo aperto (app.MOD.byId), undefined se non c'è, null se nessun modulo è caricato
 */
export const bone=id=>app.MOD&&app.MOD.byId[id];
// voci dei giochi e dell'elenco: le singole o i gruppi, secondo la modalità scelta
export const items=()=>app.grp?app.GR:app.B;
// membri singoli di una voce (una singola è membro di sé stessa)
export const members=id=>{const b=bone(id);return b?(b.group?b.m:[id]):[];};
// voce corrispondente a una struttura singola toccata: lei stessa, o il suo gruppo principale (lobo, gruppo di ossa)
export const itemOf=sid=>app.grp?(bone(sid)?.g||sid):sid;
// insieme delle voci che vanno bene per un elenco di ossa (origini o inserzioni di un muscolo)
export const itemSet=ids=>new Set(ids.filter(Boolean).map(itemOf));
// nome di un elenco di ossa: se c'è un gruppo intero (es. tutte le coste) si usa il nome del gruppo
export function bonesName(ids){
 ids=ids.filter(Boolean);const out=[],used=new Set();
 for(const g of app.GR)if(!g.area&&g.m.length>1&&g.m.every(x=>ids.includes(x))){out.push(g.n);g.m.forEach(x=>used.add(x));}
 for(const id of ids)if(!used.has(id)&&bone(id))out.push(bone(id).n);
 return out.join(', ');
}

const KEY='dextera-v1';
// stats: partite finite (per i badge); badges: {id: data}; prof: profilo locale (nome, ruolo, bio, foto, t = ultima modifica)
// owner: {uid, email} dell'account a cui appartengono questi progressi (dopo la prima sincronizzazione); senza, sono da ospite
const blank=()=>({xp:0,streak:0,last:'',mastery:{},ok:0,ko:0,stats:{games:0,perfect:0,modes:{},mods:{}},badges:{},prof:{}});
/**
 * Stato del giocatore sul dispositivo (XP, serie, maestria, risposte, statistiche, badge, profilo e i campi aggiunti dagli altri
 * moduli: path, rev, studio, fleet…). Letto all'avvio da localStorage 'dextera-v1'; si scrive con save(). Non va mai riassegnato:
 * gli altri moduli tengono il riferimento.
 * @type {object}
 */
export const S=blank();
try{Object.assign(S,JSON.parse(localStorage.getItem(KEY)||'{}'));}catch(e){}
// riparte da zero sul dispositivo (si entra con un altro account e si sceglie di usare i suoi progressi); niente invio
export function resetLocal(){
 for(const k of Object.keys(S))delete S[k];Object.assign(S,blank());
 try{localStorage.setItem(KEY,JSON.stringify(S));localStorage.removeItem(QKEY);localStorage.removeItem('dextera-segnalazioni');}catch(e){}
}
// dopo ogni salvataggio l'account (se c'è) invia i progressi: account.js registra la funzione, qui niente import circolari
// prima di ogni salvataggio: conti del giorno (XP, obiettivo, serie) in percorso.js
const afterSave=[],beforeSave=[];export const onSave=f=>{afterSave.push(f);};export const onBeforeSave=f=>{beforeSave.push(f);};
/**
 * Salvataggio locale: esegue i ganci onBeforeSave (conti del giorno, ripasso, logo: percorso.js), scrive S in localStorage
 * 'dextera-v1', poi i ganci onSave (account.js: segna i progressi da inviare e programma la sincronizzazione con Supabase).
 * Errori di scrittura (memoria piena, modalità privata) ignorati.
 */
export const save=()=>{beforeSave.forEach(f=>f());try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){}afterSave.forEach(f=>f());};
// partite finite in attesa di invio al server (solo con un account; senza account restano qui e non vanno da nessuna parte)
const QKEY='dextera-queue';
export const queue={
 all(){try{return JSON.parse(localStorage.getItem(QKEY)||'[]');}catch(e){return [];}},
 set(a){try{localStorage.setItem(QKEY,JSON.stringify(a.slice(-500)));}catch(e){}},
 /**
  * Partita finita: aggiorna S.stats (recordGame), chiama i ganci onGame (tabellone della Flotta) e la mette in coda in
  * localStorage 'dextera-queue' (al massimo 500) con id e played_at; la invia a game_results la sincronizzazione (account.js).
  * Non chiama save().
  * @param {{module: string, mode: string, score: number, total: number, xp: number}} r risultato della partita
  */
 add(r){recordGame(r);gameHooks.forEach(f=>{try{f(r);}catch(e){console.warn(e);}});const a=queue.all();a.push({id:crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random(),played_at:new Date().toISOString(),...r});queue.set(a);}
};
// partita finita: la Flotta la segna nella cronologia del tabellone (flotta.js)
const gameHooks=[];export const onGame=f=>{gameHooks.push(f);};
// statistiche delle partite finite, per i badge (js/badges.js)
function recordGame(r){
 const s=S.stats;s.games=(s.games||0)+1;if(r.total>0&&r.score===r.total)s.perfect=(s.perfect||0)+1;
 const k=r.module==='3d'?'3d:'+r.mode:r.mode;(s.modes||(s.modes={}))[k]=(s.modes[k]||0)+1;(s.mods||(s.mods={}))[r.module]=1;
}
/**
 * @param {Date} d data
 * @returns {string} giorno locale 'AAAA-M-G' senza zeri iniziali (formato di S.last e dei giorni di percorso.js)
 */
export const ymd=d=>d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();
// La serie si calcola prima di ogni salvataggio (dayTick in percorso.js): un giorno vale con almeno 30 XP (sezione 6).
// Resta per i giochi che la chiamavano a ogni risposta.
export function touchStreak(){}
export const TITLES=['Matricola','Tirocinante','Studente di fisio','Terapista junior','Terapista esperto','Maestro di anatomia'];
// livello da un numero di XP (anche di un solo percorso: profilo); level() è il livello totale, con gli XP di tutti i percorsi
export const levelOf=xp=>Math.floor(Math.sqrt(Math.max(0,xp)/30))+1;
// v0.200.0: dentro un ente livello e XP sono quelli delle sole galassie dell'ente (scelta dell'autore del 16/12/2026); lo imposta badges.js
let xpM=()=>S.xp;
export const setXpMondo=f=>{xpM=f;};
/**
 * XP del «mondo» aperto: nell'ente la somma delle sue galassie (funzione impostata da badges.js con setXpMondo), altrimenti S.xp.
 * @returns {number} XP non negativi; se la funzione lancia, S.xp
 */
export const xpMondo=()=>{try{return Math.max(0,+xpM()||0);}catch(e){return S.xp;}};
/**
 * @returns {{L: number, title: string}} livello calcolato su xpMondo() e titolo del livello (TITLES, l'ultimo oltre il sesto)
 */
export const level=()=>{const L=levelOf(xpMondo());return {L,title:TITLES[Math.min(TITLES.length-1,L-1)]};};
// foto (o iniziale) in alto a sinistra: apre il Profilo
function meBtn(){const b=$('me'),p=S.prof||{},src=p.avatar||'';if(b.dataset.src===src+'|'+(p.name||''))return;b.dataset.src=src+'|'+(p.name||'');
 b.replaceChildren();if(src){const i=document.createElement('img');i.src=src;i.alt='';b.append(i);}else b.textContent=((p.name||'').trim().charAt(0)||'👤').toUpperCase();}
// titolo nell'intestazione: quello scelto nel profilo (fase 5, S.prof.titolo {id, t}: i titoli non si perdono), altrimenti quello del livello
// v0.117.0: l'esperienza verso il livello successivo è un anello intorno alla foto (#mering, --xp) con il livello in un tondino (#mlv);
// accanto il titolo e sotto, in piccolo, serie (🔥) e XP (⭐)
export function head(){meBtn();const {L}=level(),X=xpMondo(),title=(S.prof&&S.prof.titolo&&S.prof.titolo.t)||level().title,a=30*(L-1)**2,z=30*L**2;
 const pct=Math.max(0,Math.min(100,(X-a)/(z-a)*100)),info=`Livello ${L}: ${X-a} su ${z-a} XP per il livello ${L+1}`;
 const r=$('mering');r.style.setProperty('--xp',pct.toFixed(1)+'%');r.title=info;$('mlv').textContent=L;
 const e=$('lv'),sr=document.createElement('span'),t=document.createElement('b'),st=document.createElement('small');
 sr.className='sr';sr.textContent=info+'. ';t.textContent=title;st.id='st';
 st.innerHTML=`<span aria-hidden="true">🔥</span> ${S.streak|0} <span class="sr">giorni di fila,</span> <span aria-hidden="true">⭐</span> ${X|0} <span class="sr">XP</span>`;
 e.replaceChildren(sr,t,st);e.title=info+' · '+title;}
// dopo ogni risposta dei giochi: il ripasso (percorso.js) la conta come richiamo
const bumpHooks=[];export const onBump=f=>{bumpHooks.push(f);};
/**
 * Cambia la maestria di una chiave (S.mastery, limitata a 0–3) e avvisa i ganci onBump (percorso.js: conta come richiamo del ripasso).
 * Non chiama save().
 * @param {string} id chiave della maestria (es. 'o.femur'); vuota = niente
 * @param {number} d variazione (di solito +1 o −1; 0 non cambia il livello ma i ganci la ricevono)
 */
export const bump=(id,d)=>{if(!id)return;S.mastery[id]=Math.max(0,Math.min(3,(S.mastery[id]||0)+d));bumpHooks.forEach(f=>f(id,d));};
