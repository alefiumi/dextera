/* Lezione del percorso (sezione 3 della specifica), prova «Lo so già» (sezione 4) e progetto del passo 6 (caso clinico con
   ipotesi o quiz finale). Si gioca sulla figura 2D del modulo corpo, o del cervello per il corso di neurologia (strutture 'n.<voce>':
   la figura cambia da sola a ogni domanda, anche nel Ripasso del giorno che mescola i corsi); numeri da content/regole.json.
   Una lezione è una fila di posti {sid, ps} (struttura e passo); il tipo di domanda si sceglie al momento dalla maestria attuale:
   0 → presentazione e poi scelta tra 4; 1 → richiamo con il tocco (o il nome se la struttura non si tocca nel 2D); 2–3 → nome.
   Almeno 3 domande su 8 non sono a scelta: se mancano, le ultime diventano richiami (tocchi sulle strutture appena presentate
   solo dopo almeno 4 domande). Una risposta giusta a scelta porta al massimo a 1, il tocco a 2, il nome a 3; un errore toglie 1. */
import {traccia} from './eventi.js';
import {$,shuffle,pick,ding} from './util.js';
import {app,S,save,head,queue,bonesName} from './state.js';
import {clearMarks,mark,refreshMastery,resetZoom,showMuscle,muscleHtml,focusItem,focusPts,itemBox,setView,hasView,visibleIn,baseView,showRepere,inZone} from './figure.js';
import * as P from './percorso.js';
import {openReport} from './segnala.js';
import {account} from './account.js';
import {simRender,simClick} from './simulazione.js';
import {ammRender,ammClick,qBody} from './ammissione.js';
import {rivediFor,openItem} from './studia.js';
import {dexImg,dexMorph,formaDi,dexBolla,dexPoi,dexRamo} from './dex.js';
import {trovaRamo,segnaRamo} from './dex-rami.js';
import {ramiPubblicati} from './dex-battute.js';
import * as V from './dex-voce.js';
import {pkGet,pkVerificato,fillPkImgs,pkPrepara} from './pacchetti.js';
import {qId} from './pacchetto.js';
import {graficoSvg,paramVal} from './grafici.js';
import {lavagna,lavagnaNodo} from './lavagna.js';
import {largo,suCambio} from './stimolo.js';
import {chiediMente,segnaMente,autoHtml} from './mente.js';
import {immagine,scriviImmagine,IMM_MAX} from './immagini.js'; // v0.276.0

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let onExit=()=>{};export const setLessonExit=f=>{onExit=f;};
const live=t=>{const l=$('live');if(l){l.textContent='';setTimeout(()=>{l.textContent=t;},50);}};
const first=s=>{const t=String(s||'');const i=t.search(/[.;](\s|$)/);return i>0?t.slice(0,i+1):t;};
// nome mostrato di un repere: senza le parentesi della fonte (strutture incostanti)
const clean=s=>String(s||'').replace(/^\((.*)\)$/,'$1');

/* ---------- corso di neurologia: testi in app.LEZ.neuro {n, d, f, le, c, fig}, figura del cervello 2D ---------- */
const NL={strutture:'Che cos\'è',dove:'Dove si trova',funzione:'Che cosa fa',lesione:'Se si danneggia',connessioni:'Connessioni e vie'};
const nx=sid=>P.neuro(sid)||{};
// testo del passo: per le strutture la funzione (la prima frase), per gli altri passi il loro campo
const ntext=(sid,tipo)=>tipo==='strutture'?first(nx(sid).f):nx(sid)[P.NCAMPO[tipo]]||'';
const nfig=P.nfig;
// mostra la struttura sulla figura: nella vista in cui se ne vede di più, evidenziata (hl) o no (tocco)
function showNeuro(sid,hl){
 const ids=nfig(sid);if(!ids.length||app.MOD.id!=='cervello')return;
 const n=v=>ids.filter(id=>visibleIn(id,v)).length,v=n(app.view)?app.view:app.MOD.views.slice().sort((a,b)=>n(b)-n(a))[0];
 if(v&&v!==app.view)setView(v,true);
 if(!hl)return resetZoom();
 ids.forEach(id=>mark(id,'sel'));
 setTimeout(()=>{const pts=ids.flatMap(id=>itemBox(id));if(pts.length)focusPts(pts,24);},30);
}
// toglie dal testo il nome della struttura (intero, senza parentesi e quello tra parentesi)
function nmask(t,name){
 const ns=[name,String(name).replace(/\s*\([^)]*\)/g,''),...(String(name).match(/\(([^)]+)\)/g)||[]).map(x=>x.slice(1,-1))];
 t=String(t||'');for(const n of ns.filter(x=>x&&x.length>3))t=t.replace(new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi'),'___');
 return t;
}
/* ---------- cuore e vasi, respiratorio (fase 6): strutture dei moduli 2D cuore ('c.') e polmoni ('p.') ----------
   Passi: «Le strutture» (presentazione, scelta sulla struttura evidenziata, tocco, nome) e «Riconosci dalla descrizione» (il testo di
   testi/torace.json senza il nome), poi il caso clinico del loro modulo. */
const tx=sid=>P.tor(sid)||{};
// vista in cui la struttura si vede di più (resta quella aperta se va bene)
function torView(sid){const b=tx(sid),vis=b.vis||{},ok=v=>b.s&&b.s[v]&&(vis[v]??1)>=.25;
 if(ok(app.view))return app.view;return app.MOD.views.filter(v=>b.s&&b.s[v]).sort((a,c)=>(vis[c]??1)-(vis[a]??1))[0]||app.view;}
function showTor(sid,hl){
 if(app.MOD.id!==P.torMod(sid))return;
 const v=torView(sid);if(v!==app.view)setView(v,true);
 if(!hl)return resetZoom();
 mark(sid,'sel');setTimeout(()=>focusItem(sid,24),30);
}
const torTap=sid=>app.MOD.id===P.torMod(sid)&&app.MOD.views.some(v=>visibleIn(sid,v));
const conn=slot=>slot.ps.tipo==='connessioni'&&!P.isNeuro(slot.sid);
// figura che serve alla domanda in corso (il corso di neurologia usa il cervello)
const modOf=sid=>sid&&P.isQ(sid)?null:sid&&P.isNeuro(sid)?'cervello':sid&&P.isTor(sid)?P.torMod(sid):'corpo';
const casoMod=c=>c?.src==='pk'?null:c?.src==='neuro'?'cervello':c?.src==='cuore'||c?.src==='polmoni'?c.src:'corpo';
export const lessonMod=L=>needMod(L)||modOf(L.slots[0]?.sid);
function needMod(L){
 if(L.screen==='end')return null;
 if(L.screen==='caso')return casoMod(L.caso);
 const sl=L.slots[Math.min(L.si,L.slots.length-1)];return sl?modOf(sl.sid):null;
}

/* ---------- strutture: nomi, testi, figura ---------- */
const info=sid=>{
 if(P.isQ(sid)){const q=P.qz(sid)||{};return {n:qShort(q.d),l:'',d:q.x||''};}
 if(P.isNeuro(sid)){const n=nx(sid);return {n:n.n||sid,l:'',d:n.f||''};}
 if(P.isTor(sid)){const t=tx(sid);return {n:clean(t.n||sid),l:clean(t.l||''),d:t.f||''};}
 if(sid.startsWith('o.')){const b=P.bone(sid);return {n:b.n,l:b.l,d:b.f||''};}
 if(sid.startsWith('r.')){const r=P.rep(sid);return {n:clean(r.n),l:clean(r.l),d:r.d};}
 const m=P.muscle(sid);return {n:m.n,l:m.l,d:m.a};
};
export const nomeStruttura=sid=>{try{return info(sid).n||'';}catch(e){return '';}}; // v0.170.0: per i consigli di DEX (path.js)
const canTap=(ps,sid)=>P.isTor(sid)?ps.tipo==='strutture'&&torTap(sid):P.isNeuro(sid)?ps.tipo==='strutture'&&nfig(sid).length>0:ps.tipo==='ossa'||ps.tipo==='connessioni'||(ps.tipo==='reperi'&&!!P.rep(sid).o);
// vista in cui un osso si vede: la vista di zona del suo gruppo (mano, piede, cranio) o una vista del corpo in cui è visibile
function boneView(id){
 const b=P.bone(id),g=b&&app.MOD.byId[b.g];
 if(g?.zv&&hasView(g.zv)&&visibleIn(id,g.zv))return g.zv;
 if(visibleIn(id,app.view))return app.view;
 return app.MOD.views.find(v=>visibleIn(id,v))||app.view;
}
function showBone(id,hl){
 const v=boneView(id);if(v!==app.view)setView(v,true);
 if(hl){mark(id,'sel');setTimeout(()=>focusItem(id,24),30);return;}
 // tocco: niente evidenza; se l'osso è piccolo la figura si ingrandisce sulla zona del suo gruppo
 // prima la vista intera: altrimenti restava lo zoom della domanda prima (un angolo della figura o uno spazio vuoto)
 resetZoom(false);if(inZone())return;
 const b=P.bone(id),p=itemBox(id);
 if(b&&p.length){const xs=p.map(q=>q[0]),ys=p.map(q=>q[1]);if(Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys))<app.MOD.W*0.06)setTimeout(()=>focusItem(b.g,14,true),30);}
}
// muscolo: linea dall'origine all'inserzione nella prima vista in cui si può disegnare
function drawMuscle(m){
 if(showMuscle(m))return true;
 for(const v of app.MOD.views){if(v===app.view)continue;setView(v,true);if(showMuscle(m))return true;}
 baseView();return false;
}

/* figura in 3D (v0.111.0): nelle schede di spiegazione e dopo ogni risposta l'interruttore 2D | 3D mostra la struttura sul modello
   (ui.js, evento dextera-3d). Nelle domande la figura torna 2D (il 3D con la struttura evidenziata darebbe la risposta). */
function id3d(slot){
 const {sid,ps}=slot;if(P.isQ(sid))return null;if(P.isTor(sid))return {id:sid};
 if(P.isNeuro(sid)){const r=P.neuro(sid)?.ref;return r?{ref:r}:null;}
 if(ps.tipo==='ossa')return sid==='o.teeth'?null:{id:sid};
 if(ps.tipo==='reperi')return {id:sid};
 return mu(sid)?{id:sid}:null;
}
let W3=null; // struttura da mostrare in 3D in questa schermata (null = figura 2D)
function sw3(L,slot){
 const d=id3d(slot);if(!d)return '';
 if(L.v3d)W3=d;
 return `<div class="l23" role="group" aria-label="Figura"><button data-l="v2d" aria-pressed="${!L.v3d}">2D</button><button data-l="v3d" aria-pressed="${!!L.v3d}">🧊 3D</button></div>${L.v3d?'<small class="mut">Ruota il modello con un dito, avvicina con due.</small>':''}`;
}
// repere: il punto sull'osso (v0.111.0); se non si vede in nessuna vista del 2D, l'osso evidenziato come prima
function showRep(sid,named=true){const r=P.rep(sid);if(showRepere(sid,named?r.n:'',r.o))return true;if(r.o)showBone(r.o,true);return false;}

/* ---------- test UCBM: quesiti senza figura (q.<id>, testi/ucbm-*.json) ----------
   Passo 1 «Concetti»: presentazione del concetto, poi scelta tra 5 e, dove il quesito ha una risposta scritta, il richiamo scritto.
   Passo 2 «Applicazione»: problemi ed esercizi (scelta o risposta scritta, anche numerica). Passo 3 «Quesiti del test»: solo
   scelta tra 5, con il tempo (regole.json → ucbm.secondi). Un quesito senza risposta scritta arriva a maestria 2 con la scelta. */
const qShort=d=>{const t=String(d||'').replace(/\s+/g,' ').trim();return t.length>70?t.slice(0,68).replace(/\s\S*$/,'')+'…':t;};
const paras=t=>String(t||'').split(/\n+/).filter(Boolean).map(x=>`<p>${esc(x)}</p>`).join('');
const UC=()=>P.R().ucbm||{secondi:100,scelta_max:2,tolleranza:.02};
// secondi per quesito nel passo dei quesiti del test e nell'esame del pianeta: galassia LUISS 90 (regole.json → luiss.secondi)
const qSec=sid=>P.isLuissQ(sid)?(P.R().luiss?.secondi||90):UC().secondi;
function qType(L,slot,m){
 const q=P.qz(slot.sid),k=slot.sid,Rl=P.R().lezione,w=!!(q.s&&q.s.length);
 if(L.kind==='esame'||slot.ps.tipo==='test')return 'scelta'; // formato del test
 if(L.kind==='prova'||L.kind==='ripasso')return w?'nome':'scelta';
 if(m===0&&q.c&&!L.pres.has(k))return 'pres';
 const justPres=L.pres.has(k)&&L.qn-L.presAt[k]<Rl.dopo_presentazione_min;
 let t=m===0||!w||justPres?'scelta':'nome';
 const left=L.slots.length-L.si,need=Rl.non_scelta_min-L.nonChoice;
 if(t==='scelta'&&w&&m>0&&need>=left)t='nome';
 return t;
}
// una scelta vale come richiamo (per il ripasso e i 3 non a scelta) quando il quesito non ha la risposta scritta
const qRecall=sid=>P.isQ(sid)&&!(P.qz(sid)?.s||[]).length;
// numero scritto: virgola o punto, frazione (1/4), percentuale (25% = 0,25), notazione scientifica (6,02e23, 6,02·10^23)
export function qNum(v){
 const t=String(v||'').replace(/\s+/g,' ').replace(/(\d),(\d)/g,'$1.$2');
 const m=t.match(/^\s*([-+−]?\d*\.?\d+(?:e[-+]?\d+)?)(?:\s*[x×·*]\s*10\s*\^?\s*([-+−]?\d+))?\s*(?:\/\s*(\d*\.?\d+))?\s*(%)?/i);
 if(!m)return null;
 let x=parseFloat(m[1].replace('−','-'));if(m[2])x*=Math.pow(10,parseInt(m[2].replace('−','-')));if(m[3])x/=parseFloat(m[3]);if(m[4])x/=100;
 return Number.isFinite(x)?x:null;
}
export function qOk(sid,v){
 const q=P.qz(sid),L=q.s||[],tol=UC().tolleranza??.02,nums=L.map(x=>typeof x==='number'?x:/^\s*[-+]?\d+([.,]\d+)?\s*$/.test(x)?parseFloat(String(x).replace(',','.')):null).filter(x=>x!==null);
 // v0.132.0: si accettano anche «x = 5», «25%» quando l'unità è % e i punti delle migliaia all'italiana («1.000»)
 const w=String(v||'').replace(/^\s*[a-z]\s*=\s*/i,''),cand=[w];if(/^\s*[-+−]?\d{1,3}(\.\d{3})+(?!\d)/.test(w)&&!/,/.test(w))cand.push(w.replace(/\./g,''));
 if(nums.length)for(const c of cand){let x=qNum(c);if(x===null)continue;const xs=[x];if(q.u==='%'&&/%/.test(c))xs.push(x*100);if(xs.some(y=>nums.some(n=>Math.abs(y-n)<=Math.abs(n)*tol+1e-12)))return true;}
 const S=L.filter(x=>typeof x==='string').flatMap(alts);return S.includes(norm(v))||S.includes(norm(w));
}
// la lezione si gioca senza figura (scheda a tutto schermo) quando la domanda in corso è un quesito UCBM
function noFig(L){
 if(L.kind==='sim'||L.kind==='amm'||L.screen==='grafico')return true;
 if(L.screen==='caso')return false;
 if(L.screen==='q'){const sl=L.cur&&(L.cur.done||L.cur.slotI===L.si)?L.cur.slot:L.slots[Math.min(L.si,L.slots.length-1)];return !!sl&&P.isQ(sl.sid);}
 return L.slots.length>0&&L.slots.every(x=>P.isQ(x.sid));
}
// percorso, e nella Palestra i pacchetti: senza figura quando non serve (quiz, grafici, ambiti diversi dall'anatomia)
const figMode=L=>{const t=L.tab||'path';if((t==='path'&&app.tab==='path')||(t==='play'&&app.tab==='play'&&(L.pk||L.leggi)))document.body.classList.toggle('pg',noFig(L));};
/* ---------- risposte scritte: accenti, maiuscole, articoli e punteggiatura non contano ---------- */
const ART=/^(il|lo|la|i|gli|le|l|un|uno|una|muscolo|muscoli|m|osso|ossa|os|musculus)\s+/;
export function norm(s){
 let t=String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim(),p;
 do{p=t;t=t.replace(ART,'');}while(t!==p);
 return t;
}
// forme accettate di un nome: intero, senza la parte tra parentesi
const alts=n=>{const a=[n,String(n||'').replace(/\([^)]*\)/g,'')];return a.map(norm).filter(Boolean);};

/* ---------- avvio ---------- */
// kind: 'lezione' | 'prova' | 'quiz' | 'caso'; pool: strutture da usare (lezione sulle sbagliate della prova)
// v0.173.0: dove si trova la lezione, per le condizioni delle diramazioni di DEX (js/dex-rami.js)
function dxCtx(L,sat){
 const so=typeof sat==='string'?P.satById(sat):sat,pl=L.pl||(so&&P.planetOf(so)),c=so?P.corsoOf(so):pl?P.corsoOf(pl):null;
 return {galassia:P.percorsoId(),sistema:c?.id,pianeta:pl?.id,satellite:so?.id};
}
export function startLesson(sat,ps,kind='lezione',pool){
 const Rl=P.R().lezione;
 const L={kind,sat,ps,slots:[],si:0,qn:0,hearts:kind==='prova'?0:(kind==='quiz'||kind==='caso'?P.R().progetto.cuori:Rl.cuori),
  ok:0,n:0,nonChoice:0,pres:new Set(),presAt:{},up:[],wrong:[],xp0:S.xp,screen:'q',cur:null};
 const kk=(sid,p)=>P.key(sid,p.aspetto);
 const weak=(L2)=>L2.slice().sort((a,b)=>P.mastery(kk(a.sid,a.ps))-P.mastery(kk(b.sid,b.ps))||((S.seen||{})[kk(a.sid,a.ps)]||0)-((S.seen||{})[kk(b.sid,b.ps)]||0));
 if(kind==='prova'){
  const L2=shuffle(P.usable(ps)).slice(0,P.R().prova.max_domande);L.slots=L2.map(sid=>({sid,ps}));L.screen='intro';
 }else if(kind==='quiz'){
  const steps=P.passi(sat).filter(p=>p.tipo!=='progetto'&&P.usable(p).length),per=Math.ceil(P.R().progetto.quiz_domande/Math.max(1,steps.length));
  L.slots=shuffle(steps.flatMap(p=>weak(P.usable(p).map(sid=>({sid,ps:p}))).slice(0,per))).slice(0,P.R().progetto.quiz_domande);L.screen='intro';
 }else if(kind==='caso'){
  L.caso=P.casoOf(sat);if(!L.caso)return false;L.stage='h1';L.clues=0;L.hyp=[];L.screen='caso';
 }else{
  const base=pool||P.usable(ps),pr=P.prio(ps.id).filter(x=>base.includes(x));
  const main=[...pr.map(sid=>({sid,ps})),...weak(base.filter(x=>!pr.includes(x)).map(sid=>({sid,ps})))];
  const prev=ps.n>=3&&!pool?P.passi(sat).filter(p=>p.n<ps.n&&p.tipo!=='progetto'&&P.stepDone(p)&&P.usable(p).length):[];
  const nMix=prev.length?Rl.ripasso_passi_fatti:0,nMain=Rl.domande-nMix;
  for(let i=0;main.length&&L.slots.length<nMain;i++)L.slots.push(main[i%main.length]);
  // dal passo 3: 2 domande sui passi già fatti dello stesso satellite, a un terzo e a due terzi della lezione
  const mix=weak(prev.flatMap(p=>P.usable(p).map(sid=>({sid,ps:p})))).slice(0,nMix);
  mix.forEach((m,j)=>L.slots.splice(Math.round((j+1)*L.slots.length/(nMix+1)),0,m));
 }
 P.setLast(sat.id);app.L=L;
 if(!L.slots.length&&kind!=='caso'){app.L=null;return false;}
 renderLesson();return true; // se serve un'altra figura renderLesson la cambia (useMod ridisegna e torna qui)
}
// Ripasso (fase 2, sezione 5): domande di richiamo (tocco o nome, mai a scelta), senza cuori. daily = «Ripasso del giorno»
// (finirlo vale un giorno di serie), altrimenti «Ripassa questo satellite» (sat). +2 XP per ogni ripasso fatto in tempo.
export function startReview(slots,{daily=false,sat=null,label=''}={}){
 const L={kind:'ripasso',daily,sat,label,ps:null,slots:shuffle(slots),si:0,qn:0,hearts:0,ok:0,n:0,nonChoice:0,pres:new Set(),presAt:{},up:[],wrong:[],xp0:S.xp,screen:'q',cur:null,rv:0};
 if(!L.slots.length)return false;
 app.L=L;if(sat)P.setLast(sat.id);
 renderLesson();return true;
}
// Esame del pianeta (fase 2, sezione 4): 20 domande con 60 secondi ciascuna, senza aiuti né cuori (le strutture a maestria 2 o più
// mai a scelta), poi il caso clinico senza tempo. Domande e caso dell'ultimo tentativo non si ripetono (P.examSlots).
export function startExam(pl){
 if(!P.examOpen(pl))return false;
 const slots=P.examSlots(pl);if(!slots.length)return false;
 const cs=P.esameCasi(pl),lastC=P.examLast(pl)?.caso,cs2=cs.length>1?cs.filter(c=>c.id!==lastC):cs;
 const L={kind:'esame',pl,sat:null,ps:null,slots,si:0,qn:0,hearts:0,ok:0,n:0,nonChoice:0,pres:new Set(),presAt:{},up:[],wrong:[],xp0:S.xp,
  screen:'intro',cur:null,caso:cs2.length?pick(cs2):null,res:[]};
 app.L=L;
 renderLesson();return true;
}
// Palestra per zone (fase 2, terzo rilascio): allenamento sulle strutture di uno o più satelliti (zone), tutte o di un solo tipo di
// passo, con le regole della lezione (presentazione, scelta, tocco, nome, cuori) e le stesse chiavi di maestria e di ripasso.
// Si gioca nella scheda Palestra (L.tab='play'); una lezione del percorso aperta resta da parte (app.Lp) e torna all'uscita.
let onPlayExit=()=>{};export const setPlayExit=f=>{onPlayExit=f;};
export function zoneSlots(sats,tipo){
 const Rz=P.R().palestra,lists=sats.map(sat=>{const seen=new Set(),out=[];
  for(const ps of P.passi(sat)){if(ps.tipo==='progetto'||(tipo&&ps.tipo!==tipo))continue;
   for(const sid of P.usable(ps)){const k=P.key(sid,ps.aspetto);if(!seen.has(k)){seen.add(k);out.push({sid,ps,sat,k});}}}
  // prima le più deboli (maestria più bassa, poi le viste meno di recente), a parità in ordine casuale
  return shuffle(out).sort((a,b)=>P.mastery(a.k)-P.mastery(b.k)||((S.seen||{})[a.k]||0)-((S.seen||{})[b.k]||0));});
 const all=[],n=Rz.domande;
 for(let i=0;all.length<n&&lists.some(l=>l.length>i);i++)for(const l of lists)if(l[i]&&all.length<n)all.push(l[i]);
 // poche strutture: si ripetono, come nella lezione
 for(let i=0,b=all.length;b&&all.length<n;i++)all.push(all[i%b]);
 return all.map(({sid,ps,sat})=>({sid,ps,sat}));
}
export function startZone(sats,{tipo=null,label=''}={}){
 const slots=zoneSlots(sats,tipo);if(!slots.length)return false;
 if(app.L&&app.L.tab!=='play')app.Lp=app.L;
 app.L={kind:'palestra',tab:'play',zone:{sats,tipo,label},sat:sats.length===1?sats[0]:null,ps:null,slots,si:0,qn:0,hearts:P.R().palestra.cuori,
  ok:0,n:0,nonChoice:0,pres:new Set(),presAt:{},up:[],wrong:[],xp0:S.xp,screen:'q',cur:null};
 renderLesson();return true;
}
// Sfida d'equipaggio (Flotta, fase 4): le 5 strutture scelte da un membro, una domanda ciascuna (tocco o nome; a scelta sotto
// maestria 2), senza cuori; si gioca nella scheda Palestra come un allenamento. done(giuste, domande) alla fine, back() per tornare
// alla Flotta. Non avvia il disegno: chi la chiama porta la figura giusta e apre la scheda Palestra (social.js).
export function startChallenge(slots,{label='',done=()=>{},back=null}={}){
 if(!slots.length)return false;
 if(app.L&&app.L.tab!=='play')app.Lp=app.L;
 app.L={kind:'sfida',tab:'play',zone:{sats:[],label},sfida:{done,back},sat:null,ps:null,slots,si:0,qn:0,hearts:0,
  ok:0,n:0,nonChoice:0,pres:new Set(),presAt:{},up:[],wrong:[],xp0:S.xp,screen:'q',cur:null};
 return true;
}
/* Pacchetti di contenuto (v0.154.0, js/pacchetti.js): un'attività si gioca nella Palestra come un allenamento (kind 'palestra', L.pk),
   con il motore della lezione: «quiz» (domande q.pk.…: scelta, poi risposta scritta se c'è), «trova» (strutture che esistono già, con le
   loro chiavi di maestria: presentazione, scelta, tocco, nome come nel percorso), «caso» (indizi progressivi, poi la risposta). */
const PK_TIPO=sid=>P.isNeuro(sid)||P.isTor(sid)?'strutture':sid.startsWith('o.')?'ossa':sid.startsWith('r.')?'reperi':'muscoli';
const pkPs=(m,a,tipo)=>({id:'pk.'+m.id+'.'+a.id,n:1,tipo,aspetto:'nome',nome:a.titolo});
// slot di un'attività quiz o trova (le più deboli prima, come la Palestra per zone); [] se non c'è niente da giocare
export function packSlots(m,a){
 let all;
 if(a.motore==='quiz'){const ps=pkPs(m,a,'pacchetto');all=a.domande.map((q,j)=>({sid:qId(m.id,a.id,q,j),ps})).filter(x=>P.qz(x.sid));}
 else if(a.motore==='trova')all=a.strutture.map(sid=>({sid,ps:pkPs(m,a,PK_TIPO(sid))})).filter(x=>P.usable({...x.ps,strutture:[x.sid]}).length);
 else return [];
 const n=P.R().palestra.domande,k=x=>P.key(x.sid,x.ps.aspetto);
 const w=shuffle(all).sort((x,y)=>P.mastery(k(x))-P.mastery(k(y))||((S.seen||{})[k(x)]||0)-((S.seen||{})[k(y)]||0)).slice(0,n);
 for(let i=0,b=w.length;b&&w.length<n;i++)w.push(w[i%b]);
 return w;
}
// figura che serve all'attività (null: nessuna, quiz e caso)
export const packMod=(id,act)=>{const x=pkGet(id,act);if(!x||!x.a||x.a.motore!=='trova')return null;const s=packSlots(x.m,x.a)[0];return s?modOf(s.sid):null;};
export function startPack(id,act){
 const x=pkGet(id,act);if(!x||!x.a)return false;
 const {m,a}=x,L={kind:'palestra',tab:'play',zone:{sats:[],label:a.titolo},pk:{id:m.id,act:a.id},sat:null,ps:null,slots:[],si:0,qn:0,
  hearts:P.R().palestra.cuori,ok:0,n:0,nonChoice:0,pres:new Set(),presAt:{},up:[],wrong:[],xp0:S.xp,screen:'q',cur:null};
 if(a.motore==='grafico'){L.screen='grafico';L.gr={a,m,vals:{}};L.hearts0=0;pkPrepara(m.id);if(app.L&&app.L.tab!=='play')app.Lp=app.L;app.L=L;renderLesson();return true;}
 if(a.motore==='caso'){L.caso={id:a.id,src:'pk',clues:a.indizi,opts:a.opzioni,a:a.risposta,r:a.spiegazione,pk:{id:m.id,v:m.versione,img:a.img||null,alt:a.alt||'',stato:a.stato||'da verificare'}};
  L.screen='caso';L.stage='ans';L.clues=1;L.hyp=[];}
 else{L.slots=packSlots(m,a);if(!L.slots.length)return false;}
 pkPrepara(m.id);
 if(app.L&&app.L.tab!=='play')app.Lp=app.L;
 app.L=L;renderLesson();return true;
}
const pkImg=pk=>pk&&pk.img?`<figure class="pkfig"><img data-pkimg="${esc(pk.id+'|'+pk.v+'|'+pk.img)}" alt="${esc(pk.alt)}" hidden></figure>`:'';
const pkFoot=pk=>{const ok=pkVerificato(pk);return `<div class="lfoot"><span class="vtag${ok?' ok':''}">${ok?'✔ Verificato':'da verificare'}</span></div>`;};
export const structName=sid=>info(sid).n;
/* «Leggi il grafico» (v0.160.0): Palestra dei corsi senza anatomia, i quesiti del corso che hanno un grafico (o una tabella che è un
   grafico, come nella LUISS), le più deboli prima. Il grafico va sulla lavagna (lavSync), la domanda e le risposte nella scheda. */
export function startLeggi(ids,nome='Leggi il grafico'){
 const ps={id:'gym.grafici',n:1,tipo:'pacchetto',aspetto:'nome',nome},all=ids.filter(sid=>P.qz(sid)).map(sid=>({sid,ps}));if(!all.length)return false;
 const n=P.R().palestra.domande,k=x=>P.key(x.sid,'nome');
 const slots=shuffle(all).sort((x,y)=>P.mastery(k(x))-P.mastery(k(y))||((S.seen||{})[k(x)]||0)-((S.seen||{})[k(y)]||0)).slice(0,n);
 if(app.L&&app.L.tab!=='play')app.Lp=app.L;
 app.L={kind:'palestra',tab:'play',zone:{sats:[],label:nome},leggi:ids,sat:null,ps:null,slots,si:0,qn:0,hearts:P.R().palestra.cuori,
  ok:0,n:0,nonChoice:0,pres:new Set(slots.map(k)),presAt:{},up:[],wrong:[],xp0:S.xp,screen:'q',cur:null}; // niente «concetto nuovo»: si legge il grafico
 renderLesson();return true;
}
/* Lavagna nella Palestra: il grafico della domanda (o quello da esplorare) va al posto della figura; la scheda resta con il testo,
   i cursori e le risposte. Il nodo si sposta e resta vivo (i cursori di graficoScreen lo ridisegnano). */
function lavSync(){
 const L=app.L;if(!L||L.tab!=='play'||app.tab!=='play')return;
 const g=$('panel').querySelector('.gfxbox')||$('panel').querySelector('.qq figure.gfx');
 if(!g)return;
 if(!largo()){document.body.classList.add('pg');return;} // telefono (v0.264.0): il grafico resta nella scheda, sopra la domanda (stimolo.js)
 lavagnaNodo(g);
}
// esce da un allenamento della Palestra: torna la lezione del percorso messa da parte (se c'era)
export const leaveZone=()=>{if(app.L?.tab==='play'){stopTick();app.L=app.Lp||null;app.Lp=null;}};
export const quitLesson=()=>{const pl=app.L?.tab==='play',sf=app.L?.sfida?.back;if(pl){lavagna(null);if(app.L?.pk||app.L?.leggi)document.body.classList.remove('pg');leaveZone();clearMarks();baseView();sf?sf():onPlayExit();return;}app.L=null;stopTick();lavagna(null);suCambio(null);clearMarks();baseView();onExit();}; // v0.279.0: le prove intere usano la lavagna

/* ---------- cronometro dell'esame: scadenza per domanda (q.end); allo scadere la risposta conta come sbagliata ---------- */
let TK=null;
const stopTick=()=>{if(TK){clearInterval(TK);TK=null;}};
// domande con il tempo: l'esame del pianeta e, nelle lezioni, il passo «Quesiti del test» del test UCBM
const timed=(L,q)=>!!q&&(L.kind==='esame'||(L.kind==='lezione'&&P.isQ(q.slot.sid)&&q.slot.ps.tipo==='test'));
const secs=q=>q&&P.isQ(q.slot.sid)?qSec(q.slot.sid):P.R().esame.secondi;
function tick(){
 const L=app.L,q=L&&L.cur,el=$('ltim');
 // fuori dalla schermata della domanda (altra scheda, risposta data) il cronometro si ferma a schermo: la scadenza resta
 if(!L||!timed(L,q)||L.screen!=='q'||q.done||!q.end||!el){stopTick();return;}
 const ms=Math.max(0,q.end-Date.now()),left=Math.ceil(ms/1000);
 el.querySelector('b').textContent=left;el.classList.toggle('warn',left<=10);
 const bar=el.querySelector('i');if(bar)bar.style.width=(ms/(secs(q)*1000)*100).toFixed(1)+'%';
 if(left<=10&&!q.warned){q.warned=1;live('Restano 10 secondi.');}
 if(ms<=0)timeout(L,q);
}
const startTick=()=>{if(!TK)TK=setInterval(tick,250);tick();};
function timeout(L,q){stopTick();if(q.done)return;q.timeout=true;q.picked=null;answer(L,q,false);}
const timerHtml=q=>{const left=Math.max(0,Math.ceil((q.end-Date.now())/1000));
 return `<div class="ltim${left<=10?' warn':''}" id="ltim" role="timer" aria-label="Tempo rimasto per questa domanda, in secondi"><span aria-hidden="true">⏱</span> <b>${left}</b> s<span class="ltb" aria-hidden="true"><i style="width:${(Math.max(0,q.end-Date.now())/(secs(q)*1000)*100).toFixed(1)}%"></i></span></div>`;};

/* ---------- tipo della domanda, scelto al momento ---------- */
function pickType(L,slot){
 const {sid,ps}=slot,k=P.key(sid,ps.aspetto),m=P.mastery(k),tc=canTap(ps,sid),Rl=P.R().lezione;
 if(P.isQ(sid))return qType(L,slot,m);
 // dopo «Rivedi la spiegazione» la struttura sbagliata torna come domanda di richiamo (tocco o nome)
 if(slot.rc)return tc&&Math.random()<.5?'tocco':'nome';
 if(L.kind==='prova'||L.kind==='ripasso')return tc&&Math.random()<.5?'tocco':'nome';
 // esame: niente presentazioni; a maestria 2 o più mai a scelta
 if(L.kind==='esame'||L.kind==='sfida')return tc&&Math.random()<.5?'tocco':m>=P.R().maestria.passo_fatto?'nome':'scelta';
 if(m===0&&!L.pres.has(k))return 'pres';
 let t=m===0?'scelta':m===1?(tc?'tocco':'nome'):'nome';
 const justPres=L.pres.has(k)&&L.qn-L.presAt[k]<Rl.dopo_presentazione_min;
 if(justPres&&t==='nome')t=tc?'tocco':'scelta';
 // se le domande rimaste bastano appena per arrivare a 3 non a scelta, questa diventa un richiamo
 const left=L.slots.length-L.si,need=Rl.non_scelta_min-L.nonChoice;
 if(t==='scelta'&&need>=left)t=tc?'tocco':(justPres?'scelta':'nome');
 return t;
}

/* ---------- domande: testo, opzioni, controllo ---------- */
const mu=sid=>P.muscle(sid);
function satStruct(tipo,sat=app.L.sat){const ps=sat&&P.passi(sat).find(p=>p.tipo===tipo);return ps?P.usable(ps):[];}
function options(slot){
 // galassia LUISS: vero / falso / non ricavabile e valutazioni hanno sempre lo stesso ordine delle risposte (Q.f, indici di o)
 if(P.isQ(slot.sid)){const Q=P.qz(slot.sid),o=Q.o||[];if(Array.isArray(Q.f)&&Q.f.length===o.length)return Q.f.map(i=>({id:String(i),label:o[i]}));return shuffle(o.map((label,i)=>({id:String(i),label})));}
 const {sid,ps}=slot,n=P.R().lezione.opzioni-1,lab=id=>info(id).n,st=t=>satStruct(t,slot.sat||app.L.sat);
 const fill=(right,pools,label)=>{const out=[right],seen=new Set([norm(label(right))]);
  for(const pool of pools)for(const id of shuffle(pool)){if(out.length>n)break;const k=norm(label(id));if(!seen.has(k)){seen.add(k);out.push(id);}}
  return shuffle(out).map(id=>({id,label:label(id)}));};
 if(P.isTor(sid)){const M=app.MODS[P.torMod(sid)],ok=x=>x!==sid&&(ps.tipo!=='descrizione'||M.byId[x]?.f);
  return fill(sid,[st(ps.tipo).filter(ok),M.B.filter(b=>b.g===tx(sid).g).map(b=>b.id).filter(ok),M.B.map(b=>b.id).filter(ok)],lab);}
 if(P.isNeuro(sid)){const f=P.NCAMPO[ps.tipo],ok=x=>x!==sid&&P.neuro(x)?.[f],all=Object.keys(app.LEZ.neuro||{}).filter(ok);
  return fill(sid,[st(ps.tipo).filter(ok),satStruct('strutture',slot.sat||app.L.sat).filter(ok),all],lab);}
 if(ps.tipo==='ossa')return fill(sid,[st('ossa').filter(x=>x!==sid),P.bone(sid)?(app.MOD.byId[P.bone(sid).g]?.m||[]).filter(x=>x!==sid):[],app.MOD.B.map(b=>b.id).filter(x=>x!==sid)],lab);
 if(ps.tipo==='reperi'){const all=st('reperi').filter(x=>x!==sid),o=P.rep(sid).o;return fill(sid,[all.filter(x=>P.rep(x).o===o),all,Object.keys(app.LEZ.reperi).filter(x=>x!==sid)],lab);}
 if(ps.tipo==='muscoli')return fill(sid,[st('muscoli').filter(x=>x!==sid),app.MOD.M.map(m=>m.id).filter(x=>x!==sid)],lab);
 if(ps.tipo==='funzione'){const a=mu(sid).a,ok=x=>x!==sid&&mu(x)?.a&&mu(x).a!==a;return fill(sid,[st('funzione').filter(ok),app.MOD.M.map(m=>m.id).filter(ok)],lab);}
 // connessioni: ossa di origine o inserzione
 const m=mu(sid),good=goodBones(m,slot.role),bad=x=>!good.includes(x);
 const sb=slot.sat||app.L.sat,satBones=sb&&P.passi(sb).find(p=>p.tipo==='ossa');
 return fill(good[0],[(satBones?P.usable(satBones):[]).filter(bad),app.MOD.B.map(b=>b.id).filter(bad)],id=>P.bone(id).n);
}
const goodBones=(m,role)=>[m[role],...(m[role+'a']||[])].filter(Boolean);
const roleName=r=>r==='o'?'origine':'inserzione';
// testo della domanda (e la figura da preparare)
function prompt(q){
 const {sid,ps}=q.slot,I=info(sid),t=q.t;
 if(P.isQ(sid)){const Q=P.qz(sid);return `${t==='nome'?'Scrivi la risposta'+(Q.u?` (in ${esc(Q.u)})`:'')+'.':'Scegli la risposta giusta.'}<div class="qq">${qBody(Q)}</div>${pkImg(Q.pk)}`;}
 if(P.isTor(sid)){
  if(ps.tipo==='descrizione'){showTor(sid,false);return `${t==='scelta'?'Di quale struttura si parla?':'Scrivi il nome della struttura descritta.'}<div class="clue">${esc(nmask(I.d,I.n))}</div>`;}
  if(t==='tocco'){showTor(sid,false);return `Tocca sulla figura:<br><b>${esc(I.n)}</b>`;}
  showTor(sid,true);return t==='scelta'?'Come si chiama la struttura evidenziata sulla figura?':'Scrivi il nome della struttura evidenziata sulla figura.';
 }
 if(P.isNeuro(sid)){
  if(ps.tipo==='strutture'&&t==='tocco'){showNeuro(sid,false);return `Tocca sulla figura:<br><b>${esc(I.n)}</b>`;}
  if(ps.tipo==='strutture'&&nfig(sid).length){showNeuro(sid,true);return t==='scelta'?'Come si chiama la struttura evidenziata sulla figura?':'Scrivi il nome della struttura evidenziata sulla figura.';}
  const clue=ps.tipo==='strutture'?[['Che cosa fa',ntext(sid,'strutture')],['Dove si trova',nx(sid).d]]:[[NL[ps.tipo],ntext(sid,ps.tipo)]];
  return `${t==='scelta'?'Di quale struttura si parla?':'Scrivi il nome della struttura.'}`+clue.filter(c=>c[1]).map(([a,b])=>`<div class="clue"><small>${esc(a)}</small><br>${esc(nmask(b,I.n))}</div>`).join('');
 }
 if(ps.tipo==='ossa'){showBone(sid,t!=='tocco');
  return t==='tocco'?`Tocca sulla figura:<br><b>${esc(I.n)}</b>`:t==='scelta'?'Come si chiama l\'osso evidenziato sulla figura?':'Scrivi il nome dell\'osso evidenziato sulla figura.';}
 if(ps.tipo==='reperi'){const r=P.rep(sid);
  if(t==='tocco'){showBone(r.o,false);return `Su quale osso si trova <b>${esc(I.n)}</b>? Toccalo sulla figura.`;}
  const pt=showRep(sid,false);
  const cl=clueRep(r),what=pt?'segnato in rosso sulla figura':cl?'descritto':'che si trova sull\'osso evidenziato';
  return `${t==='scelta'?`Quale repere è ${what}?`:`Scrivi il nome del repere ${what}.`}${cl}${r.o?`<small class="mut">Sull'osso${pt?'':' evidenziato'}: ${esc(P.bone(r.o).n)}</small>`:''}`;}
 if(ps.tipo==='muscoli'){const m=mu(sid),drawn=drawMuscle(m);
  const ctx=drawn?'Il muscolo va dall\'origine (O) all\'inserzione (I) segnate sulla figura.':`<span class="tg o">ORIGINE</span> ${esc(m.ot)} · <span class="tg i">INSERZIONE</span> ${esc(m.it)}`;
  return `${t==='scelta'?'Quale muscolo è?':'Scrivi il nome del muscolo.'}<div class="clue">${ctx}</div>`;}
 if(ps.tipo==='funzione'){const m=mu(sid);
  return `${t==='scelta'?'Quale muscolo fa questa azione?':'Completa: è il muscolo che fa questa azione.'}<div class="clue">${esc(m.a)}</div>`;}
 const m=mu(sid),r=roleName(q.slot.role);
 if(t==='tocco')return `Tocca sulla figura l'osso di <b>${r}</b> di:<br><b>${esc(m.n)}</b>`;
 if(t==='scelta')return `Qual è l'osso di <b>${r}</b> di <b>${esc(m.n)}</b>?`;
 return `Completa la frase:<br><b>${esc(m.n)}</b> ${q.slot.role==='o'?'ha origine da':'si inserisce su'} ___`;
}
// toglie dalla descrizione il nome della struttura (la parte prima dei due punti e le parole del nome)
// indizio di un repere: la descrizione senza il nome; se senza il nome non resta quasi niente («___.») non si mostra
function clueRep(r){const t=mask(r.d,[r.n,r.l]);return (t.replace(/_+|[\s.,;:()'’-]+/g,' ').trim().split(' ').filter(w=>w.length>2).length<3)?'':`<div class="clue">${esc(t)}</div>`;}
function mask(d,names){
 let t=String(d||'').replace(/^[^:]{2,80}:\s*/,'');
 for(const n of names.map(clean).filter(x=>x&&x.length>3))t=t.replace(new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi'),'___');
 return t.charAt(0).toUpperCase()+t.slice(1);
}
function accepted(q){
 const {sid,ps}=q.slot;
 if(P.isQ(sid))return (P.qz(sid).s||[]).filter(x=>typeof x==='string').flatMap(alts);
 if(P.isNeuro(sid)){const n=info(sid).n;return [...alts(n),...(String(n).match(/\(([^)]+)\)/g)||[]).map(x=>norm(x.slice(1,-1)))].filter(Boolean);}
 if(ps.tipo==='connessioni'){const m=mu(sid);return [...goodBones(m,q.slot.role).flatMap(id=>[...alts(P.bone(id).n),...alts(P.bone(id).l)]),...alts(q.slot.role==='o'?m.ot:m.it)];}
 if(ps.tipo==='funzione'){const a=mu(sid).a;return app.MOD.M.filter(m=>m.a===a).flatMap(m=>[...alts(m.n),...alts(m.l)]);}
 const I=info(sid);return [...alts(I.n),...alts(I.l)];
}
// dati della domanda per l'etichetta di verifica e per «Segnala un errore»
function dataItems(slot){
 const {sid,ps}=slot,v=P.voce(sid),I=info(sid);
 if(P.isQ(sid)){const Q=P.qz(sid)||{},tb=Q.tb,val={concetto:Q.c,domanda:Q.d,opzioni:(Q.o||[]).join(' · '),scritta:(Q.s||[]).join(' · '),spiegazione:Q.x,trappola:Q.t,
   tabella:tb?[tb.titolo,(tb.colonne||[]).join(' | '),...(tb.righe||[]).map(r=>r.join(' | '))].filter(Boolean).join('\n'):''};
  const lab={concetto:'Concetto',domanda:'Domanda',opzioni:'Opzioni (la prima è quella giusta)',scritta:'Risposte scritte accettate',spiegazione:'Spiegazione',tabella:'Tabella o grafico',trappola:'Trappola'};
  return v?P.QCAMPI(sid).map(c=>({id:v+'.'+c,label:lab[c],value:val[c]||''})):[];}
 if(P.isTor(sid)){const val={nome:I.n,descrizione:I.d},lab={nome:'Nome',descrizione:'Descrizione'};return v?(P.TCAMPI[ps.tipo]||[]).map(c=>({id:v+'.'+c,label:lab[c],value:val[c]||''})):[];}
 if(P.isNeuro(sid)){const n=nx(sid),val={nome:n.n,dove:n.d,funzione:n.f,lesione:n.le,connessioni:n.c},lab={nome:'Nome',dove:'Dove si trova',funzione:'Funzione',lesione:'Lesione',connessioni:'Connessioni'};
  return v?(P.NCAMPI[ps.tipo]||[]).map(c=>({id:v+'.'+c,label:lab[c],value:val[c]||''})):[];}
 const m=sid.startsWith('o.')||sid.startsWith('r.')?null:mu(sid);
 const val={nome:I.n,latino:I.l,descrizione:I.d,azione:m?.a,origine:m?.ot,inserzione:m?.it};
 const lab={nome:'Nome',latino:'Nome latino',descrizione:'Descrizione',azione:'Azione',origine:'Origine',inserzione:'Inserzione'};
 return v?(P.CAMPI[ps.tipo]||[]).map(c=>({id:v+'.'+c,label:lab[c],value:val[c]||''})):[];
}
function foot(slot){
 const pk=P.isQ(slot.sid)&&P.qz(slot.sid)?.pk;if(pk)return pkFoot(pk);
 const vf=P.verifica(P.dataIds(slot.sid,slot.ps.tipo));
 return `<div class="lfoot"><span class="vtag${vf.ok?' ok':''}">${vf.ok?'✔ ':''}${esc(vf.txt)}</span><button class="lnk" data-l="report">⚑ Segnala un errore</button></div>`;
}

/* ---------- disegno ---------- */
function headHtml(L){
 const tot=L.slots.length||1,done=Math.min(L.si,tot),h=!L.hearts0?'':`<span aria-label="Cuori: ${L.hearts} su ${L.maxH||L.hearts0}">${'❤️'.repeat(Math.max(0,L.hearts))}${'🖤'.repeat(Math.max(0,(L.hearts0||0)-L.hearts))}</span>`;
 // pulsante Indietro (v0.108.0, al posto della ✕): dice dove si torna
 const dove=L.kind==='sfida'?'alla Flotta':L.tab==='play'?'alla Palestra':L.kind==='esame'?'al pianeta':L.kind==='ripasso'&&!L.sat?'alla galassia':'al satellite';
 return `<div class="lh"><button class="lback" data-l="quit" aria-label="Indietro: torna ${dove}" title="Torna ${dove}"><span aria-hidden="true">‹</span> Indietro</button>
  <span class="dxslot lhdex">${dexImg(V.notte()?'assonnato':'naturale',28)}</span><div class="lbar" role="progressbar" aria-label="Avanzamento" aria-valuemin="0" aria-valuemax="${tot}" aria-valuenow="${done}"><i style="width:${done/tot*100}%"></i></div>${h}</div>`;
}
const title=L=>L.kind==='sfida'?'Sfida · '+esc(L.zone.label):L.kind==='palestra'?'Palestra · '+esc(L.zone.label):L.kind==='esame'?'Esame · '+esc(L.pl.nome):L.kind==='ripasso'?(L.label?'Richiamo · '+esc(L.label):L.daily?'Ripasso del giorno':'Ripasso · '+esc(L.sat?.nome||'')):({lezione:'Lezione',prova:'Lo so già: mettimi alla prova',quiz:'Quiz finale',caso:'Caso clinico'}[L.kind])+' · '+esc(L.ps.nome);
/* DEX nella lezione (DEX fase 2, v0.136.0): piccolo nell'intestazione; al primo schermo di ogni lezione fa la metamorfosi nella forma del
   sistema (P.corso(), che segue il satellite aperto) o del pianeta se ne ha una (FORMA_PIANETA, v0.140.0). Si ferma al primo tocco; niente con «riduci movimento» (dexMorph in dex.js). */
function dexLesson(L){
 if(!L||L.dxm)return;
 const el=$('panel').querySelector('.lhdex'),f=formaDi(P.corso(),L.pl||(L.sat&&P.planetOf(L.sat)));
 if(!el)return; // schermo senza intestazione (figura che cambia modulo): si riprova al prossimo
 L.dxm=1;if(!f)return;
 // dopo il ridisegno: chi apre la lezione può cambiare scheda subito dopo (setTab ferma le metamorfosi)
 setTimeout(()=>{if(app.L!==L)return;const e=$('panel').querySelector('.lhdex');if(e)dexMorph(e,f,{px:28});},60);
}
// DEX fase 3: giorno della serie all'inizio della lezione, per dire a fine lezione se il giorno ha appena iniziato a contare
export function renderLesson(){if(app.L&&!('dxd' in app.L))app.L.dxd=S.last||'';
 if(app.L&&!app.L.tr0&&app.L.kind!=='amm'){const L=app.L;L.tr0=Date.now();traccia({verbo:'iniziato',attivita:L.kind,oggetto:L.ps?.id||L.pl?.id||L.pk?.id||null,satellite:L.sat?.id||null,passo:L.ps?.id||null,contesto:ctxL(L)});} // v0.237.0
W3=null;lavagna(null);renderLesson0();lavSync();
 // testi dei pacchetti: le formule $…$ diventano formule vere (formule.js), solo qui; la classe sparisce con il prossimo disegno del pannello
 if(app.L?.pk)for(const c of $('panel').children)c.classList.add('tex');
fillPkImgs($('panel'));dexLesson(app.L);window.dispatchEvent(new CustomEvent('dextera-3d',{detail:W3?{on:true,...W3}:{on:false}}));}
function renderLesson0(){
 const L=app.L;if(!L)return;
 figMode(L);
 if(L.kind==='sim')return simRender(L);
 if(L.kind==='amm')return ammRender(L);
 const md=needMod(L);if(md&&app.MODS[md]&&app.MOD.id!==md){onExit(md);return;} // useMod ridisegna la figura e torna qui
 if(L.hearts0==null)L.hearts0=L.hearts;
 clearMarks();
 if(L.screen==='intro')return intro(L);
 if(L.screen==='end')return endScreen(L);
 if(L.screen==='caso')return casoScreen(L);
 if(L.screen==='grafico')return graficoScreen(L);
 if(!L.cur||L.cur.slotI!==L.si){
  if(L.hearts0&&L.hearts<=0||L.si>=L.slots.length)return finish();
  const slot=L.slots[L.si];if(conn(slot))slot.role=Math.random()<.5?'o':'i';
  const t=pickType(L,slot);
  if(t==='pres'){const k=P.key(slot.sid,slot.ps.aspetto);L.pres.add(k);L.presAt[k]=L.qn;L.cur={slotI:L.si,slot,t:'pres'};}
  else{L.cur={slotI:L.si,slot,t,t0:Date.now(),opts:t==='scelta'?options(slot):null,right:P.isQ(slot.sid)?'0':conn(slot)?goodBones(mu(slot.sid),slot.role)[0]:slot.sid};
   // v0.274.0 (capire prima di memorizzare, fase 1): prima le risposte nascoste, si prova a ricostruire a mente (mente.js)
   if(chiediMente({kind:L.kind,tipo:t,quesito:P.isQ(slot.sid),maestria:P.mastery(P.key(slot.sid,slot.ps.aspetto)),tempo:timed(L,L.cur),pacchetto:!!(L.pk||L.leggi),R:P.R()}))L.cur.mente=1;}
 }
 const q=L.cur;
 if(q.t==='pres')return presScreen(L,q);
 if(q.done)return feedback(L,q);
 figMode(L);
 if(timed(L,q)){if(!q.end)q.end=Date.now()+secs(q)*1000;else if(Date.now()>=q.end)return timeout(L,q);}
 const body=prompt(q);
 let ans='';
 if(q.mente===1){ // v0.274.0: la domanda senza le risposte, poi «Mostra le risposte»
  $('panel').innerHTML=headHtml(L)+`<div class="q qz" id="lq" tabindex="-1"><small>${title(L)}</small><br>🧠 <b>Prova a ricostruire la risposta a mente</b>, prima di vedere le opzioni.<div class="qq">${qBody(P.qz(q.slot.sid))}</div>${pkImg(P.qz(q.slot.sid).pk)}</div>
   <p class="mut">Dilla a te stesso, o scrivila su un foglio: poi guarda le risposte e scegli.</p><button class="btn" data-l="mshow">Mostra le risposte</button>`+foot(q.slot);
  return focusQ();
 }
 // «✂️ Escludi» (v0.263.0, giochi del percorso LUISS): nei quiz dei pacchetti e in «Leggi il grafico» si scartano le risposte prima di scegliere
 const esx=(L.pk||L.leggi)&&q.t==='scelta',X=q.excl||(q.excl=new Set());
 if(q.t==='scelta')ans=(esx?`<div class="gxescw"><button class="gxesc" data-l="escl" aria-pressed="${!!L.esc}">✂️ Escludi</button><span class="mut small">${L.esc?'Tocca le risposte da scartare, poi spegni «Escludi» e rispondi.':'Scarta le risposte che di sicuro non sono giuste.'}</span></div>`:'')+
  `<div class="gxopts${esx&&L.esc?' escon':''}">`+q.opts.map(o=>{const ex=X.has(o.id);return `<button class="opt${ex?' escl':''}" data-l="opt" data-id="${esc(o.id)}"${esx&&L.esc?` aria-pressed="${ex}"`:ex?' aria-disabled="true"':''}>${esc(o.label)}${ex?'<span class="sr"> (esclusa)</span>':''}</button>`;}).join('')+'</div>';
 else if(q.t==='nome')ans=`<form class="lname" data-l="form"><label for="lin" class="sr">Risposta</label><input id="lin" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" placeholder="Scrivi qui"><button class="btn" type="submit">Controlla</button></form><p class="mut">Accenti, maiuscole e articoli non contano.</p>`;
 else ans=`<p class="mut">Tocca la figura qui sopra. Doppio tocco per ingrandire.</p>`;
 $('panel').innerHTML=headHtml(L)+(timed(L,q)?timerHtml(q):'')+`<div class="q${P.isQ(q.slot.sid)?' qz':''}" id="lq" tabindex="-1"><small>${title(L)}</small><br>${body}</div>${ans}`+foot(q.slot);
 focusQ();
 if(timed(L,q))startTick();
}
const focusQ=()=>{const e=$('lin')||$('lq');try{e?.focus({preventScroll:true});}catch(x){}};
function intro(L){
 const n=L.slots.length,E=P.R().esame;
 const sec=P.isQ(L.slots[0]?.sid)?qSec(L.slots[0].sid):E.secondi,uc=P.isQ(L.slots[0]?.sid);
 const txt=L.kind==='esame'?`${n} domande${uc?(P.isLuissQ(L.slots[0].sid)?(String(L.slots[0].sid).startsWith('q.aba.')?' a scelta tra 3, 4 o 5, come nel test,':' a scelta tra 3 o 4, come nel test,'):' a scelta tra 5, come nel test,'):''} sui satelliti di ${L.pl.nome}, con ${sec} secondi per ognuna: il tempo rimasto si vede in alto e allo scadere la risposta conta come sbagliata. Niente aiuti e niente cuori. ${L.caso?'Poi un caso clinico, senza tempo: risolvilo entro il '+E.caso_indizio_max+'° indizio con al massimo '+(E.caso_errori_max===1?'un errore':E.caso_errori_max+' errori')+'. ':''}Per superarlo servono almeno ${examNeed(n)} risposte giuste${L.caso?' e il caso risolto':''}: diventi «${P.expertTitle(L.pl)}» e guadagni ${E.xp} XP. A ogni tentativo le domande cambiano.`
  :L.kind==='prova'?(uc?`${n} quesiti del passo, senza cuori. Quelli che indovini salgono a maestria 2.`:`Una domanda di richiamo per ogni struttura (${n}), da toccare sulla figura o da scrivere, senza cuori. Le strutture che indovini salgono a maestria 2.`)+` Con almeno il ${Math.round(P.R().prova.soglia*100)}% di risposte giuste il passo è fatto. Un tentativo al giorno.`
  :`${n} domande dagli altri passi del satellite, con ${L.hearts} cuori. Con almeno l'${Math.round(P.R().progetto.quiz_soglia*100)}% di risposte giuste il satellite si accende. Il caso clinico di questo satellite non è ancora stato scritto: per ora il progetto è questo quiz.`;
 $('panel').innerHTML=headHtml(L)+`<div class="q" id="lq" tabindex="-1"><small>${title(L)}</small></div><p>${txt}</p><button class="btn" data-l="go">Inizia</button>`;
 focusQ();
}
function presScreen(L,q){
 const {sid,ps}=q.slot,I=info(sid);
 if(P.isQ(sid)){const Q=P.qz(sid);
  $('panel').innerHTML=headHtml(L)+`<div class="q qz" id="lq" tabindex="-1"><small>Concetto nuovo${L.sat?' · '+esc(L.sat.nome):''}</small></div><div class="qc">${paras(Q.c)}</div><button class="btn" data-l="next">Ho capito</button>`+foot(q.slot);
  return focusQ();}
 if(P.isTor(sid)){showTor(sid,true);
  $('panel').innerHTML=headHtml(L)+`<div class="q" id="lq" tabindex="-1"><small>Nuova struttura</small><br><b>${esc(I.n)}</b>${I.l?` <i>${esc(I.l)}</i>`:''}</div><p>${esc(I.d)}</p><p class="mut">È evidenziata sulla figura.</p><button class="btn" data-l="next">Ho capito</button>`+foot(q.slot);
  return focusQ();}
 if(P.isNeuro(sid)){const n=nx(sid);showNeuro(sid,true);
  const rows=ps.tipo==='strutture'?[['Dove si trova',n.d],['Che cosa fa',n.f]]:[[NL[ps.tipo],ntext(sid,ps.tipo)]];
  $('panel').innerHTML=headHtml(L)+`<div class="q" id="lq" tabindex="-1"><small>Nuova struttura</small><br><b>${esc(I.n)}</b></div>`+sw3(L,q.slot)+rows.filter(r=>r[1]).map(([a,b])=>`<p><b>${esc(a)}</b>: ${esc(b)}</p>`).join('')+(nfig(sid).length?'<p class="mut">È evidenziata sulla figura.</p>':'')+`<button class="btn" data-l="next">Ho capito</button>`+foot(q.slot);
  return focusQ();}
 let pt=false;if(ps.tipo==='ossa')showBone(sid,true);else if(ps.tipo==='reperi')pt=showRep(sid);else drawMuscle(mu(sid));
 const extra=ps.tipo==='reperi'&&P.rep(sid).o?`<br><small class="mut">${L.v3d?'Segnato in giallo sul modello, sull\'osso':pt?'Segnato in rosso sulla figura, sull\'osso':'Sull\'osso evidenziato'}: ${esc(P.bone(P.rep(sid).o).n)}</small>`:'';
 const line=ps.tipo==='funzione'||ps.tipo==='muscoli'?`<b>Azione</b>: ${esc(mu(sid).a)}`:esc(first(I.d));
 $('panel').innerHTML=headHtml(L)+`<div class="q" id="lq" tabindex="-1"><small>Nuova struttura</small><br><b>${esc(I.n)}</b> <i>${esc(I.l)}</i></div>${sw3(L,q.slot)}<p>${line}${extra}</p><button class="btn" data-l="next">Ho capito</button>`+foot(q.slot);
 focusQ();
}

/* ---------- risposta ---------- */
export function lessonTap(sid){
 const L=app.L;if(!L||!L.cur||L.cur.t!=='tocco'||L.cur.done)return;
 const q=L.cur,{ps}=q.slot,s=q.slot.sid;
 let ok;
 if(P.isTor(s))ok=sid===s;else if(P.isNeuro(s))ok=nfig(s).includes(sid);else if(ps.tipo==='ossa')ok=sid===s;else if(ps.tipo==='reperi')ok=sid===P.rep(s).o;else ok=goodBones(mu(s),q.slot.role).includes(sid);
 q.picked=sid;answer(L,q,ok);
}
const examNeed=n=>Math.ceil(n*P.R().esame.soglia/P.R().esame.domande);
function answer(L,q,ok){
 if(timed(L,q)){stopTick();if(!q.timeout&&q.end&&Date.now()>q.end+500){q.timeout=true;q.picked=null;ok=false;}}
 const {sid,ps}=q.slot,k=P.key(sid,ps.aspetto),m=P.mastery(k),M=P.R().maestria,X=P.R().xp;
 const cap={scelta:qRecall(sid)?UC().scelta_max:M.scelta_max,tocco:M.tocco_max,nome:M.nome_max}[q.t];
 let nm=ok?(m<cap?m+1:m):Math.max(0,m+M.errore);
 if(L.kind==='prova'&&ok)nm=Math.max(nm,M.passo_fatto);
 S.mastery[k]=nm;(S.seen||(S.seen={}))[k]=Date.now();
 // ripasso: una risposta di richiamo giusta su una struttura che scade entro 1 giorno la porta all'intervallo successivo
 if(P.reviewAnswer(k,ok,q.t!=='scelta'||qRecall(sid))&&L.kind==='ripasso'){L.rv++;P.gain(P.R().ripasso.xp_puntuale,true,P.plsOf(k));} // di progresso (sezione 6)
 const mmax=S.mmax||(S.mmax={}),reached=mmax[k]??m;
 ding(ok);if(ok){S.ok++;L.ok++;P.gain(m>=M.max?X.giusta_gia_3:X.giusta,false);}else{S.ko++;if(L.hearts0)L.hearts--;L.wrong.push(sid);const e=(L.kos||(L.kos={}))[k]||(L.kos[k]={n:0,sid});e.n++;}
 const m3=nm>reached&&nm>=M.max&&!P.isQ(sid);
 if(nm>reached){mmax[k]=nm;P.gain(X.livello_nuovo,true,P.plsOf(k));}
 if(nm>m)L.up.push({k,sid,nm});
 if(q.t!=='scelta'||qRecall(sid))L.nonChoice++;
 if(L.kind==='esame')L.res.push({sat:q.slot.sat,ok});
 L.n++;L.qn++;L.si++;q.done=true;q.ok=ok;
 trRisposta(L,q,ok,m,nm);
 // DEX fase 3: una battuta dopo la risposta, solo nei tipi ammessi (mai in prove valutate) e al massimo una ogni 3 risposte (dex-voce.js)
 if(V.puoParlare(L.kind)){const dm=V.suRisposta(L.dx||(L.dx=V.nuovoStato()),{ok,timeout:!!q.timeout,maestria3:m3});
  // v0.173.0: una diramazione del gestionale (maestria 3, giusta, sbagliata) prende il posto della battuta, anche fuori dal ritmo di 1 su 3
  const cx={...dxCtx(L,q.slot&&q.slot.sat),struttura:k},rm=m3&&trovaRamo(ramiPubblicati(),'maestria3',cx)||trovaRamo(ramiPubblicati(),ok?'giusta':'sbagliata',cx);
  const hr=rm?dexRamo(rm,{nome:P.isQ(sid)?'':info(sid).n||''}):'';
  if(hr){q.dxh=hr;segnaRamo(rm);L.dx.gap=0;}else if(dm)q.dxh=dexBolla(dm,{n:L.dx.run,nome:m3?info(sid).n:''},'',false,V.notte()?'assonnato':null);}
 save();head();refreshMastery();
 live(ok?'Esatto.':(q.timeout?'Tempo scaduto. ':'Non è giusto. ')+'La risposta è '+rightName(q)+'.');
 feedback(L,q);
}
/* v0.237.0 (eventi.js): ogni risposta va nel registro, con la risposta data, le opzioni nell'ordine mostrato, il tempo, la maestria prima
   e dopo, i cuori rimasti; quesiti: indice dell'opzione (0 = la giusta) e testo; tocco: la struttura toccata; nome: il testo scritto */
const ctxL=L=>({kind:L.kind,pacchetto:L.pk?.id||null,zona:L.zone?.label||null,pianeta:L.pl?.id||null,daily:!!L.daily});
function trRisposta(L,q,ok,m,nm){
 try{const {sid,ps}=q.slot,isQ=P.isQ(sid),Q=isQ?P.qz(sid):null,pk=q.picked;
  const testo=pk==null?null:q.t==='nome'?String(pk):isQ?(Q.o||[])[+pk]??null:(q.opts||[]).find(o=>o.id===pk)?.label??String(pk);
  traccia({verbo:'risposto',attivita:L.kind,oggetto:sid,satellite:q.slot.sat?.id||L.sat?.id||null,passo:ps?.id||null,
   risultato:{tipo:q.t,risposta:pk??null,testo,opzioni:q.opts?q.opts.map(o=>o.id):null,giusta:!!ok,scaduto:!!q.timeout,ms:q.t0?Date.now()-q.t0:null,
    aspetto:ps?.aspetto||null,maestria_prima:m,maestria_dopo:nm,richiamo:!!q.slot.rc,ruolo:q.slot.role||null},
   contesto:{...ctxL(L),n:L.qn,cuori:L.hearts0?L.hearts:null}});
 }catch(e){}
}
function trFine(L,extra){try{traccia({verbo:'finito',attivita:L.kind,oggetto:L.ps?.id||L.pl?.id||L.pk?.id||null,satellite:L.sat?.id||null,passo:L.ps?.id||null,
 risultato:{giuste:L.ok,risposte:L.n,stelle:L.stars||0,xp:Math.max(0,S.xp-L.xp0),ms:L.tr0?Date.now()-L.tr0:null,...(extra||{})},contesto:ctxL(L)});}catch(e){}}
const rightName=q=>{const {sid,ps}=q.slot;if(P.isQ(sid))return P.qz(sid).o[0];if(conn(q.slot))return bonesName(goodBones(mu(sid),q.slot.role));if(ps.tipo==='reperi'&&q.t==='tocco')return P.bone(P.rep(sid).o).n;return info(sid).n;};
function feedback(L,q){
 const {sid,ps}=q.slot,I=info(sid),ok=q.ok,last=(L.hearts0&&L.hearts<=0)||L.si>=L.slots.length,neu=P.isNeuro(sid);
 const said=ok?'':q.timeout?'Tempo scaduto. ':null;
 const picked=P.isQ(sid)?'':q.picked?(q.t==='nome'?`«${esc(q.picked)}»`:esc(neu?(q.t==='tocco'?app.MOD.byId[q.picked]?.n||q.picked:info(q.picked).n):conn(q.slot)||q.t==='tocco'?P.bone(q.picked)?.n||q.picked:info(q.picked).n)):'';
 let why='';
 if(P.isQ(sid)){const Q=P.qz(sid),pk=q.picked==null?'':q.t==='nome'?`«${esc(q.picked)}»`:`«${esc(Q.o[+q.picked])}»`;
  why=`<div class="qq">${qBody(Q)}</div><p>${ok?'':said??`Hai risposto ${pk}. `}Risposta giusta: <b>${esc(Q.o[0])}</b>.</p>${Q.x?`<div class="qx">${paras(Q.x)}</div>`:''}${Q.t?`<p class="qtrap"><b>Trappola:</b> ${esc(Q.t)}</p>`:''}`;}
 else if(P.isTor(sid)){showTor(sid,false);mark(sid,'ok');if(!ok&&q.t==='tocco'&&q.picked&&app.MOD.byId[q.picked])mark(q.picked,'bad');
  const pk=q.picked?(q.t==='nome'?`«${esc(q.picked)}»`:esc(app.MOD.byId[q.picked]?.n?clean(app.MOD.byId[q.picked].n):info(q.picked).n)):'';
  why=`<p>${said??`Hai indicato ${pk}. `}È <b>${esc(I.n)}</b>${I.l?` <i>${esc(I.l)}</i>`:''}.</p><p>${esc(I.d)}</p>`;}
 else if(neu){const n=nx(sid),ids=nfig(sid);
  if(ids.length&&ps.tipo==='strutture'){showNeuro(sid,false);ids.forEach(id=>mark(id,'ok'));if(!ok&&q.t==='tocco'&&q.picked)mark(q.picked,'bad');}
  const rows=ps.tipo==='strutture'?[['Dove si trova',n.d],['Che cosa fa',n.f]]:[[NL[ps.tipo],ntext(sid,ps.tipo)]];
  const alt=!ok&&q.t==='scelta'&&P.neuro(q.picked)?`<p class="mut">${picked} invece: ${esc(first(ntext(q.picked,ps.tipo)||P.neuro(q.picked).f))}</p>`:'';
  why=`<p>${said??`Hai indicato ${picked}. `}È <b>${esc(I.n)}</b>.</p>`+rows.filter(r=>r[1]).map(([a,b])=>`<p><b>${esc(a)}</b>: ${esc(b)}</p>`).join('')+alt;}
 else if(ps.tipo==='ossa'){showBone(sid,false);mark(sid,'ok');if(!ok&&q.picked&&P.bone(q.picked))mark(q.picked,'bad');
  why=`<p>${said??`Hai indicato ${picked}. `}<b>${esc(I.n)}</b> <i>${esc(I.l)}</i> – ${esc(I.d)}</p>`;}
 else if(ps.tipo==='reperi'){const r=P.rep(sid);if(!showRep(sid)&&r.o){showBone(r.o,false);}if(r.o)mark(r.o,'ok');if(!ok&&q.t==='tocco'&&P.bone(q.picked))mark(q.picked,'bad');
  const alt=!ok&&q.t==='scelta'&&P.rep(q.picked)?`<p class="mut">${picked} invece: ${esc(first(P.rep(q.picked).d))}</p>`:'';
  why=`<p>${said??`Hai indicato ${picked}. `}<b>${esc(I.n)}</b>${r.o?` (sull'osso ${esc(P.bone(r.o).n)})`:''}: ${esc(r.d)}</p>${alt}`;}
 else if(ps.tipo==='muscoli'||ps.tipo==='funzione'){const m=mu(sid);drawMuscle(m);
  const alt=!ok&&q.t==='scelta'&&mu(q.picked)?`<p class="mut">${picked} invece: ${esc(mu(q.picked).a)}</p>`:'';
  why=`<p>${said??`Hai indicato ${picked}. `}È <b>${esc(m.n)}</b>.</p>${alt}`+muscleHtml(m);}
 else{const m=mu(sid),good=goodBones(m,q.slot.role),r=roleName(q.slot.role);drawMuscle(m);if(!ok&&q.t==='tocco'&&P.bone(q.picked))mark(q.picked,'bad');
  why=`<p><b>${esc(m.n)}</b>: ${r} su <b>${esc(bonesName(good))}</b> (${esc(q.slot.role==='o'?m.ot:m.it)})${ok?'':q.timeout?' · tempo scaduto':`, non su ${picked}`}.</p>`+muscleHtml(m);}
 $('panel').innerHTML=headHtml(L)+`<div class="h fbh ${ok?'okh':'koh'}" id="lq" tabindex="-1">${ok?'✅ Esatto!':q.timeout?'⏱ Tempo scaduto':'❌ Non è giusto'}</div>${q.dxh||''}${timed(L,q)?'':sw3(L,q.slot)}${why}${drHtml(L,q)}${q.mente?autoHtml('data-l',q.au||null):''}${rivBtn(L,q)}<button class="btn" data-l="next">${last?(L.kind==='esame'&&L.caso?'Al caso clinico':'Vedi risultato'):'Avanti'}</button>`+foot(q.slot);
 focusQ();
}

/**
 * v0.275.0 (capire prima di memorizzare, fase 2): sotto la soluzione di un «dato da ricordare» (P.datoDaRicordare) ricorda che lì serve
 * la memoria e non la logica. v0.276.0 (fase 3): con l'immagine dello studente (immagini.js): «Scrivi la tua immagine», poi la si vede,
 * si modifica o si cancella; nel ripasso, dopo una risposta sbagliata, l'immagine torna davanti con l'invito a renderla più assurda e vivida.
 * Nessun effetto qui (le azioni sono in immClick).
 * @param {Object} L lezione. @param {Object} q domanda risposta (q.imEd: modulo aperto).
 * @returns {string} HTML ('' se non è un dato da ricordare).
 */
function drHtml(L,q){
 const t=P.datoDaRicordare(q.slot.sid,q.slot.ps);if(!t)return '';
 const im=immagine(S,q.slot.sid);if(q.imPrima===undefined)q.imPrima=!!im; // l'invito vale solo per l'immagine che c'era già quando si è risposto
 const rinf=!q.ok&&L.kind==='ripasso'&&q.imPrima&&!!im;
 let corpo;
 if(q.imEd)corpo=`<label class="f" for="limm">${im?'Rendi la tua immagine più assurda e vivida':'La tua immagine per ricordarlo'}</label>
  <textarea id="limm" maxlength="${IMM_MAX}" rows="3" placeholder="Una scena esagerata, che si muove, legata al significato: la vedi a occhi chiusi?">${esc(im)}</textarea>
  <div class="drrow"><button type="button" class="btn" data-l="imsave">Salva l'immagine</button><button type="button" class="btn alt" data-l="imcancel">Annulla</button></div>
  <p class="small mut">La vedi solo tu. Resta su questo dispositivo e, con l'account, nel tuo account.</p>`;
 else if(im)corpo=`${rinf?'<p class="drinv"><b>Questa volta non ti è tornata in mente:</b> rendila più assurda, esagerata e vivida, e legala meglio al significato.</p>':''}
  <blockquote class="drimm" aria-label="La tua immagine">🎨 ${esc(im)}</blockquote>
  <div class="drrow"><button type="button" class="btn${rinf?'':' alt'}" data-l="imed">${rinf?'Rendila più assurda':'Modifica'}</button><button type="button" class="btn alt" data-l="imdel">Cancella</button></div>`;
 else corpo=`<button type="button" class="btn alt" data-l="imed">🎨 Scrivi la tua immagine</button>`;
 return `<div class="drbox${rinf?' rinf':''}"><p><b>🧩 Dato da ricordare</b> · ${esc(P.DR_TIPI[t])}: qui non c'è una logica da capire, serve la memoria. Un'immagine assurda e vivida, legata al significato, aiuta a fissarlo.</p>${corpo}</div>`;
}
/**
 * v0.276.0: azioni sull'immagine dello studente nella soluzione. Effetti: S.imm (scriviImmagine) e save(); un evento del registro
 * senza il testo (attività «immagine»: il testo è personale); ridisegna la soluzione. Nessun XP.
 * @param {Object} L lezione. @param {Object} q domanda risposta. @param {string} a imed | imsave | imcancel | imdel.
 */
function immClick(L,q,a){
 const sid=q.slot.sid,dove={attivita:'immagine',oggetto:sid,satellite:q.slot.sat?.id||L.sat?.id||null,passo:q.slot.ps?.id||null,contesto:ctxL(L)};
 if(a==='imed')q.imEd=true;
 else if(a==='imcancel')q.imEd=false;
 else if(a==='imsave'){const v=$('limm')?.value||'';const prima=!!immagine(S,sid);if(scriviImmagine(S,sid,v)){save();traccia({verbo:'scritto',...dove,risultato:{azione:immagine(S,sid)?(prima?'modificata':'scritta'):'cancellata',dopo_errore:!q.ok}});live('Immagine salvata.');}q.imEd=false;}
 else if(a==='imdel'){if(!confirm('Cancellare la tua immagine?'))return;if(scriviImmagine(S,sid,'')){save();traccia({verbo:'scritto',...dove,risultato:{azione:'cancellata'}});live('Immagine cancellata.');}}
 feedback(L,q);
 const f=a==='imed'?$('limm'):$('panel').querySelector('.drbox [data-l="imed"]')||$('panel').querySelector('.drbox');
 try{f?.focus({preventScroll:false});if(a==='imed'&&f?.setSelectionRange){const n=f.value.length;f.setSelectionRange(n,n);}}catch(e){}
}
// «Rivedi la spiegazione» (contenuti di studio brevi, studia.js): dopo un errore nelle lezioni, negli allenamenti e nei ripassi
const RIV=new Set(['lezione','quiz','palestra','ripasso']);
const rivItem=(L,q)=>!q.ok&&RIV.has(L.kind)?rivediFor(q.slot.ps,q.slot.sat||L.sat,q.slot.sid):null;
function rivBtn(L,q){const it=rivItem(L,q);return it?`<button class="btn alt" data-l="rivedi" data-id="${esc(it.id)}">▶ Rivedi la spiegazione${it.minuti?` <small>(${String(it.minuti).replace('.',',')} min)</small>`:''}</button>`:'';}
// dopo il contenuto la struttura sbagliata torna come domanda di richiamo, dopo un'altra domanda (una volta per lezione)
function rivedi(L,id){
 const q=L.cur;
 openItem(id,{rivedi:true,close:()=>{
  if(app.L!==L||!q)return;
  const k=P.key(q.slot.sid,q.slot.ps.aspetto),R=L.riv||(L.riv=new Set());
  if(!R.has(k)&&!(L.hearts0&&L.hearts<=0)){R.add(k);L.slots.splice(Math.min(L.si+1,L.slots.length),0,{...q.slot,rc:true});live('Tra poco questa struttura torna come domanda.');}
  feedback(L,q);}});
}

/**
 * v0.274.0: autovalutazione dopo un quesito con il passo a mente. Effetti: S.mente (segnaMente) e save(), evento del registro (attività
 * «mente», verbo «risposto»), ridisegna la soluzione con il pulsante premuto. Nessun XP, maestria e ripasso invariati.
 * @param {Object} L lezione aperta. @param {Object} q domanda già risposta con q.mente. @param {string} k 'si' | 'parte' | 'no'.
 */
function autoLezione(L,q,k){
 const {sid,ps}=q.slot,ch=P.key(sid,ps.aspetto);if(!segnaMente(S,ch,k))return;
 const prima=q.au;q.au=k;save();
 if(!prima)traccia({verbo:'risposto',attivita:'mente',oggetto:sid,satellite:q.slot.sat?.id||L.sat?.id||null,passo:ps?.id||null,
  risultato:{autovalutazione:k,giusta:!!q.ok,ms_a_mente:q.tm??null},contesto:ctxL(L)});
 feedback(L,q);$('panel').querySelector(`[data-l="mau"][data-k="${k}"]`)?.focus();
}

/* ---------- fine ---------- */
function finish(){
 if(app.L.kind==='esame')return examNext(app.L);
 const L=app.L,Rg=P.R(),acc=L.n?L.ok/L.n:0,stars=acc>=Rg.stelle.tre?3:acc>=Rg.stelle.due?2:1,now=new Date().toISOString();
 const completed=L.si>=L.slots.length&&!(L.hearts0&&L.hearts<=0);
 L.stars=completed?stars:0;L.msg='';L.next=null;
 if(L.kind==='ripasso'){
  if(L.daily&&completed){
   const st=S.stats||(S.stats={}),first=!(S.day&&S.day.d===P.today()&&S.day.rip); // badge «Ripasso costante»: un Ripasso del giorno al giorno
   if(first)st.ripgiorni=(st.ripgiorni||0)+1;
   if(S.day&&S.day.d===P.today())S.day.rip=true;else S.day={d:P.today(),xp:0,goal:false,rip:true};}
  L.msg=L.rv?`${L.rv} ${L.rv===1?'struttura ripassata':'strutture ripassate'} in tempo: +${L.rv*P.R().ripasso.xp_puntuale} XP.`:'';
  if(L.daily&&completed)L.msg+=(L.msg?' ':'')+'Il ripasso di oggi vale per la serie.';
 }
 else if(L.kind==='palestra'){if(completed)P.gain(Rg.xp.lezione_con_cuori,false);}
 else if(L.kind==='sfida'){L.msg='Risultato inviato al tuo equipaggio.';try{L.sfida.done(L.ok,L.n);}catch(e){}}
 else if(L.kind==='lezione'){if(completed){P.gain(Rg.xp.lezione_con_cuori,false);P.setNode(L.ps.id,{stato:'iniziato',stelle:stars});}}
 else if(L.kind==='prova'){
  P.setProva(L.ps.id);const wrong=[...new Set(L.wrong)];
  if(acc>=Rg.prova.soglia){
   const st=S.stats||(S.stats={});st.prove=(st.prove||0)+1; // badge «Lo sapevo già»
   if(!['fatto','acceso'].includes(P.node(L.ps.id)?.stato)){P.setNode(L.ps.id,{stato:'fatto',stelle:stars,fatto_il:now});P.gain(Rg.xp.passo_fatto,true,[P.planetOf(L.sat)?.id]);L.msg=`🎉 Passo fatto con la prova! +${Rg.xp.passo_fatto} XP`;}
   P.setPrio(L.ps.id,wrong);if(wrong.length)L.next={kind:'lezione',pool:wrong,label:'Lezione sulle sbagliate'};
  }else{P.setPrio(L.ps.id,wrong);L.msg='Le prossime lezioni partono dalle strutture sbagliate.';}
 }else if(L.kind==='quiz'){
  if(completed&&acc>=Rg.progetto.quiz_soglia)P.setNode(L.ps.id,{stato:'fatto',stelle:stars,fatto_il:now});
  else L.msg=`Serve almeno l'${Math.round(Rg.progetto.quiz_soglia*100)}% con i cuori rimasti: riprova quando vuoi.`;
 }
 L.rewards=P.checkProgress();
 queue.add({module:L.pk?'pacchetto':L.leggi?'grafici':L.tab==='play'?modOf(L.slots[0]?.sid):'percorso',mode:L.pk?L.pk.id:L.leggi?'leggi':L.kind==='palestra'?'zona':L.kind,score:L.ok,total:L.n,xp:Math.max(0,S.xp-L.xp0)});
 save();head();refreshMastery();
trFine(L,{completata:completed});
 L.gain=Math.max(0,S.xp-L.xp0);L.screen='end';endScreen(L);
}
function endScreen(L){
 const day=S.day||{xp:0},g=P.goal(),pct=Math.min(1,(day.xp||0)/g),done=!!L.ps&&['fatto','acceso'].includes(P.node(L.ps.id)?.stato);
 const ups=L.up.filter((u,i,a)=>a.findIndex(x=>x.k===u.k)===i).map(u=>{const lv=P.mastery(u.k);return `<li><span class="mdot m${lv}" aria-hidden="true">${lv}</span> ${esc(info(u.sid).n)} <small class="mut">maestria ${lv}</small></li>`;}).join('');
 const rw=(L.rewards||[]).map(r=>`<p class="party">${r.t==='satellite'?`🌟 ${esc(r.sat.nome)} acceso! +${r.xp} XP`:`🎉 ${esc(r.ps.nome)} (${esc(r.sat.nome)}): passo fatto! +${r.xp} XP`}</p>`).join('');
 const nextStep=L.ps&&P.passi(L.sat).find(p=>!P.stepDone(p)),ex=L.kind==='esame';
 const ring=`<div class="ring" role="img" aria-label="Obiettivo del giorno: ${day.xp||0} XP su ${g}"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15" class="rb"/><circle cx="18" cy="18" r="15" class="rf" stroke-dasharray="${(pct*94.2).toFixed(1)} 94.2"/></svg><span>${day.xp||0}/${g}</span></div>`;
 const stars=L.kind==='prova'||L.kind==='ripasso'||L.kind==='sfida'||(ex&&!L.passed)?'':`<div class="big rstars" role="img" aria-label="${L.stars} stelle su 3">${'<span class="st on">★</span>'.repeat(L.stars)}${'<span class="st">★</span>'.repeat(3-L.stars)}</div>`;
 const pz=L.kind==='palestra';
 const btns=L.kind==='sfida'?'<button class="btn" data-l="quit">Torna alla Flotta</button>':pz?`<button class="btn" data-l="again" data-k="palestra">Ancora su ${esc(L.zone.label)}</button>`+(L.sat?`<button class="btn alt" data-l="gosat">Vai al satellite</button>`:'')+'<button class="btn alt" data-l="quit">Torna alla Palestra</button>':(L.next?`<button class="btn" data-l="again" data-k="${L.next.kind}">${esc(L.next.label)}</button>`:'')+
  (done&&nextStep&&nextStep.id!==L.ps.id?`<button class="btn" data-l="step" data-id="${esc(nextStep.id)}">Prossimo passo</button>`:'')+
  (!done&&L.kind==='lezione'?`<button class="btn" data-l="again" data-k="lezione">Ancora una lezione</button>`:'')+
  (L.kind==='quiz'&&!done?`<button class="btn" data-l="again" data-k="quiz">Riprova</button>`:'')+
  (L.kind==='ripasso'&&L.daily&&P.moreAvail()?`<button class="btn" data-l="more">Altre ${Math.min(P.R().ripasso.altre,P.moreAvail())}</button>`:'')+
  (ex&&L.weak?L.weak.map(s=>`<button class="btn" data-l="exrev" data-id="${esc(s.id)}">↻ Ripassa ${esc(s.nome)}</button>`).join(''):'')+
  `<button class="btn alt" data-l="quit">${ex?'Torna al pianeta':L.kind==='ripasso'&&!L.sat?'Torna alla galassia':'Torna al satellite'}</button>`;
 const exh=ex?`<p class="party ${L.passed?'okh':'koh'}">${L.passed?'✅ Esame superato':'❌ Esame non superato'}</p>${L.caso?`<p>Caso clinico: ${L.solved?'risolto':'non risolto'}</p>`:''}`+
  (!L.passed?`<p>${L.ok<L.need?`Servivano almeno ${L.need} risposte giuste. `:''}${L.weak?.length?`I satelliti più deboli: <b>${L.weak.map(s=>esc(s.nome)).join('</b> e <b>')}</b>. Ripassali e poi riprova: le domande saranno diverse.`:''}</p>`:''):'';
 // DEX fase 3: una battuta sul risultato (anche dell'esame, a prova finita); la stessa se la schermata si ridisegna
 // v0.170.0 (DEX fase 4, n. 9): una struttura sbagliata almeno 2 volte, già nel calendario del ripasso (torna davvero domani), non un quesito
 const dif=L.dxEnd===undefined?Object.entries(L.kos||{}).map(([k,e])=>({k,...e})).filter(e=>e.n>=2&&P.rev(e.k)&&!P.isQ(e.sid)&&nomeStruttura(e.sid)).sort((a,b)=>b.n-a.n)[0]:null;
 // v0.173.0: diramazioni del gestionale a fine lezione, in quest'ordine: esame, satellite acceso, serie, fine lezione
 if(L.dxEnd===undefined&&V.puoParlare(L.kind,'fine')){
  const cx=dxCtx(L,L.sat),R=ramiPubblicati(),satN=cx.satellite&&P.satById(cx.satellite)?.nome||'',plN=L.pl?.nome||'';
  const prove=L.kind==='esame'?[[L.passed?'esame_ok':'esame_ko',{nome:plN}]]:[];
  if((L.rewards||[]).some(r=>r.t==='satellite'))prove.push(['satellite_acceso',{nome:satN}]);
  if('dxd' in L&&!!S.last&&S.last!==L.dxd)prove.push(['serie',{n:S.streak|0},{giorni:S.streak|0}]);
  if(L.kind!=='esame')prove.push(['fine_lezione',{nome:satN}]);
  for(const [ev,vars,extra] of prove){const rm=trovaRamo(R,ev,{...cx,...(extra||{})});const hr=rm?dexRamo(rm,vars):'';if(hr){segnaRamo(rm);L.dxEnd=hr;break;}}
 }
 if(L.dxEnd===undefined)L.dxEnd=V.puoParlare(L.kind,'fine')?dexBolla(V.momentoFine({kind:L.kind,passed:!!L.passed,sistema:!!L.sysNew,galassia:!!L.galNew,satellite:(L.rewards||[]).some(r=>r.t==='satellite'),
  cuori0:!!L.hearts0&&L.hearts<=0,stelle:L.stars,passo:done,giornoNuovo:'dxd' in L&&!!S.last&&S.last!==L.dxd,serie:S.streak|0,difficile:!!dif}),{n:S.streak|0,nome:dif?nomeStruttura(dif.sid):''},'',false,V.notte()?'assonnato':null):'';
 $('panel').innerHTML=`<div class="res"><div class="kick">Risultato</div><div class="h" id="lq" tabindex="-1">${title(L)}</div>${exh}${stars}<div class="rtiles"><div><b>${L.ok}/${L.n}</b><small>giuste</small></div><div><b>+${L.gain}</b><small>XP</small></div>${L.hearts0?`<div><b>${L.hearts>0?'❤️ '+L.hearts:'🖤 0'}</b><small>${L.hearts>0?'cuori':'cuori finiti'}</small></div>`:''}</div>
  ${L.dxEnd}${L.msg?`<p>${esc(L.msg)}</p>`:''}${rw}${done&&!rw&&L.kind==='lezione'?'<p class="party">✅ Passo fatto</p>':''}
  ${ups?`<div class="sub">Strutture salite di livello</div><ul class="ups">${ups}</ul>`:''}
  <div class="dayrow">${ring}<span>🔥 ${(S.streak||0)===1?'1 giorno di fila':(S.streak||0)+' giorni di fila'}${S.shields?` · 🛡 ${S.shields} scud${S.shields>1?'i':'o'}`:''}</span></div>${btns}</div>`;
 dexPoi($('panel')); // DEX fase 3: esame, dall'esito a DEX determinato
 focusQ();
}

/* ---------- caso clinico del progetto (ipotesi prima di ogni indizio, si risponde con le opzioni del caso) ---------- */
// grafico da esplorare (motore «grafico» dei pacchetti): testo, grafico e un cursore per parametro; niente punteggio
function graficoScreen(L){
 const {a,m}=L.gr,P0=a.grafico.param||{},vals=paramVal(P0,L.gr.vals);
 const sl=Object.entries(P0).map(([k,p])=>`<label class="gpar"><span>${esc(p.n||k)} = <b data-gv="${esc(k)}">${(+vals[k].toFixed(4)).toLocaleString('it-IT')}</b></span>
   <input type="range" data-gp="${esc(k)}" min="${p.min}" max="${p.max}" step="${p.passo||(p.max-p.min)/100}" value="${vals[k]}" aria-label="${esc(p.n||k)}"></label>`).join('');
 $('panel').innerHTML=headHtml(L)+`<div class="q" id="lq" tabindex="-1"><small>Palestra · ${esc(m.titolo)}</small><h2 class="gtit">${esc(a.icona||'📈')} ${esc(a.titolo)}</h2>
  ${a.testo?`<div class="qq">${paras(a.testo)}</div>`:''}<div class="gfxbox">${graficoSvg(a.grafico,{vals})}</div>${sl?`<div class="gpars">${sl}</div><p class="mut small">Muovi i cursori: il grafico cambia subito.</p>`:''}</div>`+
  pkFoot({stato:a.stato||'da verificare'})+`<button class="btn" data-l="quit">Fine</button>`;
 const box=$('panel').querySelector('.gfxbox');
 $('panel').querySelector('.gpars')?.addEventListener('input',e=>{const k=e.target.dataset.gp;if(!k)return;
  L.gr.vals[k]=+e.target.value;const v=paramVal(P0,L.gr.vals);box.innerHTML=graficoSvg(a.grafico,{vals:v});
  const o=$('panel').querySelector(`[data-gv="${CSS.escape(k)}"]`);if(o)o.textContent=(+v[k].toFixed(4)).toLocaleString('it-IT');});
}
function casoScreen(L){
 const c=L.caso,sat=L.csat||L.sat,cases=c.clues,ex=L.kind==='esame',maxC=ex?Math.min(cases.length,P.R().esame.caso_indizio_max):cases.length;
 const m=c.mid?mu(c.mid):null,nb=c.bid&&P.isNeuro(c.bid)?P.neuro(c.bid):null;
 if(L.stage==='h1'||L.stage==='h2'){
  if(!L.hq||L.hq.stage!==L.stage){
   if(L.stage==='h1'){const h=P.hostOf(sat),pool=h?P.ospiti(h).filter(s=>P.corsoOf(s)===P.corsoOf(sat)):P.satelliti(null,P.corsoOf(sat)),others=shuffle(pool.filter(s=>s.id!==sat.id)).slice(0,3);L.hq={stage:'h1',q:'Quale distretto è coinvolto?',right:sat.nome,opts:shuffle([sat.nome,...others.map(s=>s.nome)])};}
   else if(nb){const a=first(nb.f),pool=shuffle(Object.values(app.LEZ.neuro).map(x=>first(x.f)).filter(x=>x&&x!==a)).filter((x,i,arr)=>arr.indexOf(x)===i).slice(0,3);L.hq={stage:'h2',q:'Quale funzione è compromessa?',right:a,opts:shuffle([a,...pool])};}
   else{const a=m?.a||c.a,pool=shuffle(app.MOD.M.filter(x=>x.a&&x.a!==a).map(x=>x.a)).filter((x,i,arr)=>arr.indexOf(x)===i).slice(0,3);L.hq={stage:'h2',q:'Quale funzione è compromessa?',right:a,opts:shuffle([a,...pool])};}
  }
  const h=L.hq;
  $('panel').innerHTML=headHtml(L)+`<div class="q" id="lq" tabindex="-1"><small>${ex?'Caso clinico dell\'esame · ipotesi (non conta come errore)':'Caso clinico · ipotesi (non costa cuori)'}</small><br>${esc(h.q)}</div>`+cluesHtml(L)+h.opts.map((o,i)=>`<button class="opt" data-l="hyp" data-i="${i}">${esc(o)}</button>`).join('')+casoFoot(L);
  return focusQ();
 }
 if(L.stage==='end'){
  const ok=L.solved,wrongH=L.hyp.filter(x=>!x).length;
  $('panel').innerHTML=headHtml(L)+`<div class="h ${ok?'okh':'koh'}" id="lq" tabindex="-1">${ok?'✅ Caso risolto':'❌ Caso non risolto'}</div>
   <div class="chain"><div><b>Segno</b>: ${esc(cases[0])}</div><div><b>Struttura</b>: ${esc(c.a)}</div><div><b>Perché</b>: ${esc(c.r)}</div></div>${m?muscleHtml(m):''}
   <button class="btn" data-l="casoend">Vedi risultato</button>`+casoFoot(L);
  if(m)drawMuscle(m);
  return focusQ();
 }
 // indizi e risposta
 $('panel').innerHTML=headHtml(L)+`<div class="q" id="lq" tabindex="-1"><small>${ex?'Caso clinico dell\'esame · senza tempo':'Caso clinico'}</small><br>Chi è coinvolto?</div>`+cluesHtml(L)+
  (L.fb?`<p class="koh" role="status">${esc(L.fb)}</p>`:'')+
  shuffleOnce(L).map((o,i)=>`<button class="opt" data-l="cans" data-i="${i}">${esc(o)}</button>`).join('')+
  (L.clues<maxC?`<button class="btn alt" data-l="clue">Altro indizio</button>`:'')+casoFoot(L);
 focusQ();
}
const shuffleOnce=L=>L.copts||(L.copts=shuffle(L.caso.opts));
const cluesHtml=L=>L.caso.clues.slice(0,L.clues).map((x,i)=>`<div class="clue"><b>Indizio ${i+1}.</b> ${esc(x)}</div>`).join('')+(L.caso.src==='pk'?pkImg(L.caso.pk):'');
function casoFoot(L){
 if(L.caso.src==='pk')return pkFoot(L.caso.pk);
 const id='caso.'+(L.caso.src||'corpo')+'.'+L.caso.id,vf=P.verifica(['indizio_1','indizio_2','indizio_3','risposta','spiegazione'].map(c=>id+'.'+c));
 return `<div class="lfoot"><span class="vtag${vf.ok?' ok':''}">${esc(vf.txt)}</span><button class="lnk" data-l="report">⚑ Segnala un errore</button></div>`;
}
// casi di cuore e polmoni: una sola ipotesi (il distretto), poi gli indizi e la risposta
const torCase=c=>c?.src==='cuore'||c?.src==='polmoni';
function casoHyp(i){const L=app.L,h=L.hq;L.hyp.push(h.opts[i]===h.right);traccia({verbo:'risposto',attivita:'caso',oggetto:'caso.'+(L.caso?.src||'corpo')+'.'+L.caso?.id,satellite:L.sat?.id||null,passo:L.ps?.id||null,risultato:{tipo:'ipotesi',fase:h.stage,domanda:h.q,testo:h.opts[i],opzioni:h.opts,giusta:h.opts[i]===h.right,indizi:L.clues},contesto:ctxL(L)});live(h.opts[i]===h.right?'Ipotesi giusta.':'Ipotesi sbagliata: era '+h.right+'.');L.clues++;L.stage=L.stage==='h1'&&!torCase(L.caso)?'h2':'ans';L.hq=null;casoScreen(L);}
function casoAns(i){
 const L=app.L,o=shuffleOnce(L)[i],ok=o===L.caso.a;
 traccia({verbo:'risposto',attivita:'caso',oggetto:'caso.'+(L.caso?.src||'corpo')+'.'+L.caso?.id,satellite:L.sat?.id||null,passo:L.ps?.id||null,risultato:{tipo:'risposta',testo:o,opzioni:shuffleOnce(L),giusta:ok,indizi:L.clues},contesto:ctxL(L)}); // v0.237.0
 ding(ok);
 if(L.kind==='esame'){
  const E=P.R().esame;
  if(ok){L.solved=L.clues<=E.caso_indizio_max;L.stage='end';live('Esatto.');}
  else{L.cerr=(L.cerr||0)+1;live('Non è giusto.');
   if(L.cerr>E.caso_errori_max){L.solved=false;L.stage='end';}else L.fb=`${o}: no. Un altro errore e il caso non è risolto.`;}
  return casoScreen(L);
 }
 if(ok){L.solved=true;L.stage='end';live('Esatto.');}
 else{L.hearts--;L.fb=`${o}: no. ${L.hearts>0?'Riprova o chiedi un altro indizio.':''}`;live('Non è giusto.');if(L.hearts<=0){L.solved=false;L.stage='end';}}
 casoScreen(L);
}
function casoEnd(){
 if(app.L.kind==='esame'){app.L.cdone=true;return examNext(app.L);}
 const L=app.L,wrongH=L.hyp.filter(x=>!x).length,stars=wrongH===0?3:wrongH===1?2:1,now=new Date().toISOString();
 L.n=1;L.ok=L.solved?1:0;L.stars=L.solved?stars:0;L.msg=L.solved?'':'Riprova il caso quando vuoi.';
 if(L.solved&&L.ps)P.setNode(L.ps.id,{stato:'fatto',stelle:stars,fatto_il:now});
 if(L.solved&&L.pk)P.gain(P.R().xp.lezione_con_cuori,false);
 L.rewards=P.checkProgress();
 queue.add({module:L.pk?'pacchetto':'percorso',mode:L.pk?L.pk.id:'caso',score:L.ok,total:1,xp:Math.max(0,S.xp-L.xp0)});
 save();head();L.gain=Math.max(0,S.xp-L.xp0);L.screen='end';
trFine(L,{risolto:!!L.solved,indizi:L.clues,ipotesi_sbagliate:wrongH});
 if(!L.solved)L.next={kind:'caso',label:'Riprova il caso'};
 endScreen(L);
}

/* ---------- clic nel pannello ---------- */
export function lessonClick(e){
 const L=app.L;if(!L)return false;
 const b=e.target.closest('[data-l]');if(!b)return true;
 const a=b.dataset.l;
 if(a==='quit'){quitLesson();return true;}
 if(a==='v3d'||a==='v2d'){L.v3d=a==='v3d';renderLesson();setTimeout(()=>$('panel').querySelector(`[data-l=${a}]`)?.focus(),0);return true;}
 if(L.kind==='sim'&&a!=='report'){simClick(L,a,b);return true;}
 if(L.kind==='amm'&&a!=='report'){ammClick(L,a,b);return true;}
 if(a==='report'){const items=L.screen==='caso'?casoItems(L):L.cur?dataItems(L.cur.slot):[];if(items.length)openReport(items,!!account.user);return true;}
 if(L.screen==='caso'){if(a==='hyp')casoHyp(+b.dataset.i);else if(a==='cans')casoAns(+b.dataset.i);else if(a==='clue'){L.clues++;L.fb='';casoScreen(L);}else if(a==='casoend')casoEnd();return true;}
 if(a==='go'){if(L.kind==='esame'){P.examStart(L.pl,L.slots,L.caso);save();}L.screen='q';renderLesson();}
 else if(a==='exrev'){const sat=P.satById(b.dataset.id);if(!sat||!startReview(P.slotsOf(P.satReview(sat)),{sat}))quitLesson();}
 else if(a==='next'){if(L.cur&&L.cur.t==='pres'){L.cur=null;}renderLesson();}
 else if(a==='rivedi'&&L.cur&&L.cur.done)rivedi(L,b.dataset.id);
 else if(a==='mshow'&&L.cur&&L.cur.mente===1&&!L.cur.done){L.cur.mente=2;L.cur.tm=Date.now()-L.cur.t0;renderLesson();$('panel').querySelector('[data-l="opt"]')?.focus();}
 else if(a==='mau'&&L.cur&&L.cur.done&&L.cur.mente)autoLezione(L,L.cur,b.dataset.k);
 else if(/^im(ed|save|cancel|del)$/.test(a)&&L.cur&&L.cur.done)immClick(L,L.cur,a);
 else if(a==='escl'&&L.cur&&!L.cur.done){L.esc=!L.esc;renderLesson();$('panel').querySelector('[data-l="escl"]')?.focus();}
 else if(a==='opt'&&L.cur&&!L.cur.done){const q=L.cur,id=b.dataset.id,X=q.excl||(q.excl=new Set());
  if(L.esc&&(L.pk||L.leggi)){if(X.has(id))X.delete(id);else if(X.size<q.opts.length-1)X.add(id);renderLesson();$('panel').querySelector(`[data-l="opt"][data-id="${CSS.escape(id)}"]`)?.focus();return;}
  if(X.has(id))return;
  L.esc=false;q.picked=id;answer(L,q,id===q.right);}
 else if(a==='more'){const add=P.moreDaily();save();if(!startReview(P.slotsOf(add),{daily:true}))quitLesson();}
 else if(a==='again'&&L.pk){if(!startPack(L.pk.id,L.pk.act))quitLesson();}
 else if(a==='again'&&L.leggi){if(!startLeggi(L.leggi,L.zone.label))quitLesson();}
 else if(a==='again'&&L.kind==='palestra'){if(!startZone(L.zone.sats,L.zone))quitLesson();}
 else if(a==='gosat'){const sat=L.sat;leaveZone();app.L=null;app.Lp=null;clearMarks();baseView();onExit(null,{sat});}
 else if(a==='again'){const k=b.dataset.k;startLesson(L.sat,L.ps,k,k==='lezione'&&L.next?.pool?L.next.pool:undefined);}
 else if(a==='step'){const ps=P.passi(L.sat).find(p=>p.id===b.dataset.id);app.L=null;onExit(null,{sat:L.sat,ps});}
 return true;
}
/* ---------- fine dell'esame: dopo le 20 domande il caso (se c'è), poi il risultato ---------- */
function examNext(L){
 stopTick();
 if(L.caso&&!L.cdone){
  if(L.screen!=='caso'){L.screen='caso';L.stage='h1';L.clues=0;L.hyp=[];L.cerr=0;L.fb='';L.csat=P.caseSat(L.pl,L.caso);}
  return casoScreen(L);
 }
 const E=P.R().esame,n=L.res.length,ok=L.res.filter(r=>r.ok).length,acc=n?ok/n:0,Rg=P.R();
 L.need=examNeed(n);L.passed=n>0&&ok>=L.need&&(!L.caso||!!L.solved);
 L.stars=L.passed?(acc>=Rg.stelle.tre?3:acc>=Rg.stelle.due?2:1):0;L.msg='';L.next=null;L.weak=null;
 trFine(L,{superato:!!L.passed,soglia:L.need,caso:L.caso?!!L.solved:null}); // v0.237.0
 // DEX: il sistema si completa ora (tutti i pianeti superati, prima no), non a ogni ripetizione dell'esame
 const sysAll=()=>P.pianeti(P.corsoNav(L.pl)).every(P.examPassed),sys0=L.passed&&sysAll();
 // v0.147.0: la galassia (il percorso aperto) si completa quando tutti i suoi sistemi giocabili sono completati
 const galAll=()=>{const cs=P.corsi();return cs.length>0&&cs.every(c=>{const pl=P.pianeti(c);return pl.length>0&&pl.every(P.examPassed);});},gal0=L.passed&&galAll();
 if(L.passed)L.msg=P.examPass(L.pl,L.stars)?`🏅 Ora sei «${P.expertTitle(L.pl)}»! +${E.xp} XP`:`Hai superato di nuovo l'esame: il titolo «${P.expertTitle(L.pl)}» resta tuo.`;
 else L.weak=P.weakSats(L.pl,L.res);
 L.sysNew=L.passed&&!sys0&&sysAll();L.galNew=L.passed&&!gal0&&galAll();
 P.examDone(L.pl,ok);
 L.rewards=P.checkProgress();
 queue.add({module:'percorso',mode:'esame',score:ok+(L.solved?1:0),total:n+(L.caso?1:0),xp:Math.max(0,S.xp-L.xp0)});
 save();head();refreshMastery();
 L.gain=Math.max(0,S.xp-L.xp0);L.screen='end';endScreen(L);
}
function casoItems(L){
 const id='caso.'+(L.caso.src||'corpo')+'.'+L.caso.id,c=L.caso;
 return [...c.clues.map((x,i)=>({id:id+'.indizio_'+(i+1),label:'Indizio '+(i+1),value:x})),{id:id+'.risposta',label:'Risposta giusta',value:c.a},{id:id+'.spiegazione',label:'Spiegazione',value:c.r}];
}
export function lessonSubmit(e){
 const L=app.L;if(!L||!L.cur||L.cur.t!=='nome'||L.cur.done)return;
 e.preventDefault();const v=$('lin').value;if(!norm(v))return;
 const q=L.cur;q.picked=v.slice(0,80);answer(L,q,P.isQ(q.slot.sid)?qOk(q.slot.sid,v):accepted(q).includes(norm(v)));
}
