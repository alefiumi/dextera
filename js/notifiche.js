/* Notifiche (v0.106.0, file SQL 20261209090000_dextera_notifiche.sql): la campanella in alto (#bell) con il numero delle non lette
   apre e chiude la tendina delle notifiche (#npop, dalla v0.107.0; prima era una pagina a tutto schermo).
   Da dove arrivano:
   - dall'app (notify() di util.js, un evento): badge, livello, satellite acceso, esame superato, stagione vinta, obiettivo d'equipaggio,
     migrazione da BodyMania, ripasso del giorno pronto, serie a rischio, data d'esame vicina, promemoria di studio (senza docente), voto di capo e vice aperto, segnalazioni
     inviate, errori di sincronizzazione, app e contenuti aggiornati;
   - dal server (trigger nel file SQL): richieste e amicizie accettate, sfide, annunci, capi eletti, contenuti nascosti o rimossi,
     esito delle segnalazioni, proposte dei docenti, azzeramenti, ruoli, accessi ai contenuti, messaggi dell'amministratore.
   Copia sul telefono in localStorage (dextera-notifiche, al massimo 200, 60 giorni): si leggono anche offline. Con l'account quelle
   dell'app vanno anche sul server (chiave unica per persona: lo stesso badge da due telefoni è una notifica sola) e si leggono quelle
   del server; lette e cancellate valgono su tutti i dispositivi. Le notifiche «loc» (errori di sincronizzazione, aggiornamenti
   dell'app) restano solo su questo telefono. Senza il file SQL tutto resta sul telefono.
   Cambiando account la copia si svuota (le notifiche da ospite passano al primo account). Testi sempre con esc(). */
import {$,toast} from './util.js';
import {app,S,onSave,levelOf,TITLES} from './state.js';
import {account as A,esc,online,addAccountListener} from './account.js';
import * as P from './percorso.js';
import {GR,loadGruppi} from './gruppi.js';
import {appVersion} from './install.js';
import {CAL,regolaCorso} from './calendario.js';
import {promemoriaDovuto} from './ritmo-logica.js'; // v0.277.0: promemoria di studio (senza docente)

const KEY='dextera-notifiche',MAX=200,DAYS=60,FETCH=120e3;
const CLIENT=new Set(['traguardi','studio','gruppi','errori','sistema']); // gruppi che l'app può scrivere sul server (regola RLS)
export const GRUPPI={traguardi:'Traguardi',studio:'Studio',gruppi:'Gruppi',amici:'Amici',errori:'Errori e segnalazioni',admin:'Amministratore',sistema:'App'};
const ICONE={badge:'🏅',livello:'⬆️',satellite:'🌟',esame:'🎓',stagione:'🏆',premio:'🎯',migrazione:'🧭',ripasso:'🔁',serie:'🔥',
 'data-esame':'📅',voto:'🗳️','amico-richiesta':'👋','amico-accettato':'🤝',sfida:'⚔️',annuncio:'📣','eletto-capo':'👑','eletto-vice':'⭐',
 capi:'👑',moderazione:'🛡️','errore-esito':'📝',segnalazione:'📝',revisione:'📝',azzeramento:'♻️',ruolo:'🎓',accesso:'🔓',messaggio:'📢',
 studio:'⏰',aggiornamento:'✨',contenuti:'📚',sync:'⚠️'};
const GICO={traguardi:'🏅',studio:'📚',gruppi:'🚀',amici:'👋',errori:'⚠️',admin:'📢',sistema:'✨'};
const KRE=/^[A-Za-z0-9:._-]{1,120}$/;

const empty=()=>({uid:null,items:[],del:[],lv:null,app:'',warn:'',t:0,miss:0});
let C=(()=>{try{const c=JSON.parse(localStorage.getItem(KEY)||'null');return c&&Array.isArray(c.items)?{...empty(),...c}:null;}catch(e){return null;}})()||empty();
const store=()=>{try{localStorage.setItem(KEY,JSON.stringify(C));}catch(e){}};
let HOOK={setTab:()=>{},openSat:()=>{},openFleet:()=>{}};
export const setNotifHooks=o=>{HOOK={...HOOK,...o};};
const UI={g:'',fresh:new Set()};  // filtro del gruppo; non lette quando si è aperta la pagina (restano evidenziate finché si resta)
const iso=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const uid=()=>A.user?.id||null;
const missing=e=>/dextera_notifiche|schema cache|does not exist|PGRST205|42P01/i.test((e?.message||'')+' '+(e?.code||''));
const gone=()=>C.miss&&Date.now()-C.miss<10*60e3;
export const unread=()=>C.items.filter(i=>!i.r).length;

/* ---------- copia sul telefono ---------- */
function prune(){
 const lim=Date.now()-DAYS*864e5;
 C.items=C.items.filter(i=>i.at>=lim).sort((a,b)=>b.at-a.at).slice(0,MAX);
}
function who(){
 const u=uid();if(C.uid===u)return;
 // ospite → primo account: le sue notifiche passano all'account; altro account o uscita: la copia si svuota
 if(C.uid===null&&u){C.uid=u;C.t=0;C.miss=0;store();return;}
 C={...empty(),lv:C.lv,app:C.app,uid:u};store();bell();
}
function add(o){
 if(!o||!o.titolo||!o.chiave||!KRE.test(o.chiave))return false;
 who();
 if(C.items.some(i=>i.k===o.chiave)||C.del.includes(o.chiave))return false;
 const g=GRUPPI[o.gruppo]?o.gruppo:'sistema';
 C.items.unshift({k:o.chiave,tipo:String(o.tipo||'').slice(0,40),g,t:String(o.titolo).slice(0,140),x:o.testo?String(o.testo).slice(0,600):'',
  l:o.link&&typeof o.link==='object'?o.link:null,at:Date.now(),r:0,s:0,loc:o.loc||!CLIENT.has(g)?1:0});
 prune();store();bell();
 render();
 soon();
 return true;
}
window.addEventListener('dextera-notifica',e=>add(e.detail));

/* ---------- campanella ---------- */
export function bell(){
 const b=$('bell');if(!b)return;
 const n=unread(),s=b.querySelector('.ncount');
 if(s){s.textContent=n>99?'99+':String(n);s.hidden=!n;}
 const l=n?`Notifiche, ${n} ${n===1?'non letta':'non lette'}`:'Notifiche';
 b.setAttribute('aria-label',l);b.title=l;
}

/* ---------- server ---------- */
let busy=null,timer=0;
const soon=(ms=4000)=>{if(!A.user)return;clearTimeout(timer);timer=setTimeout(()=>syncNotifiche(false),ms);};
export async function syncNotifiche(force){
 who();
 if(busy||!A.user||!A.sb||!online()||gone())return busy;
 const sb=A.sb,u=uid();
 busy=(async()=>{
  try{
   // cancellate qui
   if(C.del.length){const ks=C.del.slice(0,100);const {error}=await sb.from('dextera_notifiche').delete().in('chiave',ks);if(error)throw error;
    C.del=C.del.filter(k=>!ks.includes(k));}
   // nuove dell'app (al massimo 50 per volta: il server ne accetta 200 al giorno)
   const up=C.items.filter(i=>!i.s&&!i.loc).slice(0,50);
   if(up.length){
    const rows=up.map(i=>({tipo:i.tipo||'avviso',gruppo:i.g,titolo:i.t,testo:i.x||null,link:i.l&&JSON.stringify(i.l).length<=400?i.l:null,chiave:i.k}));
    const {error}=await sb.from('dextera_notifiche').upsert(rows,{onConflict:'user_id,chiave',ignoreDuplicates:true});
    if(error&&/dextera_troppe/.test((error.hint||'')+(error.message||'')))up.forEach(i=>{i.loc=1;});else if(error)throw error;else up.forEach(i=>{i.s=1;});
   }
   // lette qui
   const rd=C.items.filter(i=>i.r&&i.ru).slice(0,100);
   if(rd.length){const {error}=await sb.from('dextera_notifiche').update({letta_il:new Date().toISOString()}).is('letta_il',null).in('chiave',rd.map(i=>i.k));if(error)throw error;rd.forEach(i=>{delete i.ru;});}
   // dal server (al massimo ogni 2 minuti, salvo quando si apre la pagina)
   if(force||Date.now()-C.t>FETCH){
    const {data,error}=await sb.from('dextera_notifiche').select('id,tipo,gruppo,titolo,testo,link,chiave,creata_il,letta_il').order('creata_il',{ascending:false}).limit(MAX);
    if(error)throw error;
    if(uid()!==u)return;
    const rows=Array.isArray(data)?data:[],by=new Map(C.items.map(i=>[i.k,i])),seen=new Set();
    for(const r of rows){
     if(!r.chiave||C.del.includes(r.chiave))continue;seen.add(r.chiave);
     const o=by.get(r.chiave),at=Date.parse(r.creata_il)||Date.now();
     const it={k:r.chiave,tipo:r.tipo||'',g:GRUPPI[r.gruppo]?r.gruppo:'sistema',t:String(r.titolo||''),x:String(r.testo||''),
      l:r.link&&typeof r.link==='object'?r.link:null,at:o?Math.min(o.at,at):at,r:r.letta_il||o?.r?1:0,s:1,loc:0};
     if(o?.r&&!r.letta_il)it.ru=1; // letta qui, non ancora sul server
     by.set(r.chiave,it);
    }
    // inviate e sparite dal server: cancellate da un altro dispositivo (o tolte dopo 90 giorni)
    const full=rows.length>=MAX,oldest=rows.length?Date.parse(rows[rows.length-1].creata_il):0;
    for(const [k,i] of by)if(i.s&&!i.loc&&!seen.has(k)&&(!full||i.at>oldest))by.delete(k);
    C.items=[...by.values()];prune();C.t=Date.now();
   }
   C.miss=0;
  }catch(e){if(missing(e))C.miss=Date.now();}
  finally{store();bell();busy=null;render();}
 })();
 return busy;
}

/* ---------- notifiche calcolate sul telefono ---------- */
const pNome=()=>{const id=P.percorsoId();return id==='base'?'':(app.PCAT||[]).find(p=>p.id===id)?.nome||id;};
P.onRewards(rw=>{
 const pid=P.percorsoId(),pn=pNome();
 for(const r of rw){
  if(r.t==='satellite')add({tipo:'satellite',gruppo:'traguardi',titolo:`Satellite acceso: ${r.sat.nome}`,testo:`+${r.xp} XP${pn?' · '+pn:''}`,link:{tab:'path',sat:r.sat.id},chiave:`sat:${pid}:${r.sat.id}`});
  else if(r.t==='esame')add({tipo:'esame',gruppo:'traguardi',titolo:`Esame superato: ${r.pl.nome}`,testo:`Ora sei «${P.expertTitle(r.pl)}».${pn?' · '+pn:''}`,link:{tab:'path'},chiave:`esame:${pid}:${r.pl.id}`});
 }
});
// livello nuovo (all'avvio si segna solo il livello di adesso)
if(C.lv==null){C.lv=levelOf(S.xp||0);store();}
onSave(()=>{
 const L=levelOf(S.xp||0);
 if(C.lv==null){C.lv=L;store();return;}
 if(L>C.lv){C.lv=L;store();add({tipo:'livello',gruppo:'traguardi',titolo:`Livello ${L} raggiunto`,testo:`Titolo: ${TITLES[Math.min(TITLES.length-1,L-1)]}.`,link:{tab:'prog'},chiave:'liv:'+L});}
 else if(L<C.lv){C.lv=L;store();}
 tickSoon();
});
// errori della sincronizzazione (solo su questo telefono, uno al giorno per messaggio)
const hash=s=>{let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))|0;return (h>>>0).toString(36);};
addAccountListener(()=>{
 who();
 const w=A.warn||'';
 if(w&&w!==C.warn)add({tipo:'sync',gruppo:'errori',titolo:'Sincronizzazione non completa',testo:w,link:{tab:'set'},chiave:`sync:${hash(w)}:${iso()}`,loc:1});
 if(w!==C.warn){C.warn=w;store();}
 if(A.user&&!A.syncing)soon(1500);
});
// controlli del giorno: ripasso pronto, serie a rischio, date d'esame vicine, voto aperto (al massimo una volta al minuto)
let tickAt=0,tt=0;
const tickSoon=()=>{clearTimeout(tt);tt=setTimeout(tick,800);};
export function tick(force){
 if(!force&&Date.now()-tickAt<60e3)return;tickAt=Date.now();
 const t=iso();
 try{
  if(P.ready()&&S.studio){
   const n=P.dailyLeft().length;
   if(n)add({tipo:'ripasso',gruppo:'studio',titolo:'Ripasso del giorno pronto',testo:`${n} ${n===1?'struttura da ripassare':'strutture da ripassare'}: bastano pochi minuti.`,link:{tab:'path'},chiave:'rip:'+t});
   const pls=new Map();for(const c of [...P.corsi(),...P.corsiOspiti()])for(const pl of P.pianeti(c))pls.set(pl.id,pl.nome);
   for(const [pid,d] of Object.entries(S.set?.date_esame||{})){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(d))continue;const g=P.daysTo(d),nm=pls.get(pid);if(!nm||g<0)continue;
    const dd=new Date(d+'T12:00:00').toLocaleDateString('it',{day:'numeric',month:'long'});
    if(g<=1)add({tipo:'data-esame',gruppo:'studio',titolo:g?`Domani l'esame: ${nm}`:`Oggi l'esame: ${nm}`,testo:'In bocca al lupo! Un ultimo ripasso?',link:{tab:'path'},chiave:`esd1:${pid}:${d}`});
    else if(g<=7)add({tipo:'data-esame',gruppo:'studio',titolo:`Esame tra ${g} giorni: ${nm}`,testo:`Il ${dd}. Il ripasso del giorno dà la precedenza alle sue strutture.`,link:{tab:'path'},chiave:`esd7:${pid}:${d}`});
   }
  }
  // serie a rischio: dalle 19, giorno di ieri fatto e oggi non ancora
  const y=new Date();y.setDate(y.getDate()-1);
  const last=S.last?String(S.last):'',ys=[iso(y),y.getFullYear()+'-'+(y.getMonth()+1)+'-'+y.getDate()];
  if(new Date().getHours()>=19&&(S.streak||0)>=2&&ys.includes(last))
   add({tipo:'serie',gruppo:'studio',titolo:`Serie di ${S.streak} giorni a rischio`,testo:'Una lezione o il ripasso del giorno bastano per tenerla.',link:{tab:'path'},chiave:'serie:'+t});
  studio(t);
  voto();
 }catch(e){console.warn('notifiche',e);}
}
/**
 * v0.277.0 (Livello 1 senza docente, fase 5; docs/senza-docente/promemoria.md): promemoria di studio nei giorni e all'ora scelti
 * (S.ritmo). Solo se fra le regole del calendario c'è una galassia con lo sblocco «avanzamento», con il ritmo acceso (regole.json → ritmo)
 * e se oggi non si è ancora studiato (XP del giorno a 0). Effetti: una notifica dell'app (gruppo studio, chiave studio:<data>, una al giorno).
 * @param {string} t oggi, AAAA-MM-GG
 */
function studio(t){
 if(!P.ready()||!+(P.R().ritmo?.acceso??1))return;
 const g=promemoriaDovuto(S.ritmo);if(!g||g!==t)return;
 if(!Object.keys(CAL.regole||{}).some(pid=>regolaCorso(pid)?.sblocco==='avanzamento'))return;
 if(S.day?.d===t&&(S.day.xp||0)>0)return;
 const sat=P.avanzamento()?P.guide().sat:null,fatto=sat&&P.lit(sat);
 add({tipo:'studio',gruppo:'studio',titolo:"È l'ora di studiare",testo:sat&&!fatto?`Oggi tocca a «${sat.nome}»: pochi minuti bastano per andare avanti.`:'Il tuo prossimo satellite ti aspetta: pochi minuti bastano per andare avanti.',
  link:sat&&!fatto?{tab:'path',sat:sat.id}:{tab:'path'},chiave:'studio:'+t});
}
// voto di capo e vice aperto e non ancora dato (dalla copia dei gruppi; si rilegge se ha più di 30 minuti)
function voto(){
 const d=A.user&&GR.uid===A.user.id?GR.d:null;
 for(const g of d?.casate||[]){
  const v=g.voto||{};if(!v.aperto||v.mio||!(v.candidati||[]).length)continue;
  const fin=v.chiude?new Date(v.chiude+(String(v.chiude).length===10?'T12:00:00':'')).toLocaleDateString('it',{day:'numeric',month:'long'}):'';
  add({tipo:'voto',gruppo:'gruppi',titolo:`Vota capo e vice${g.nome?' di '+g.nome:''}`,testo:fin?`Il voto è aperto fino al ${fin}.`:'Il voto è aperto.',link:{tab:'soc',fleet:'casate'},chiave:`voto:${g.casata}:${String(v.chiude||iso()).slice(0,10)}`});
 }
 if(A.user&&A.sb&&online()&&GR.ok!==false&&Date.now()-(GR.at||0)>30*60e3){GR.at=Date.now();loadGruppi(A.sb,A.user.id).then(()=>{tickAt=0;voto();}).catch(()=>{});}
}
// app aggiornata (solo su questo telefono)
export async function checkApp(){
 const v=await appVersion();if(!v)return;
 if(C.app&&C.app!==v)add({tipo:'aggiornamento',gruppo:'sistema',titolo:`Dextera aggiornata alla ${v}`,testo:'Le novità sono già attive.',chiave:'app:'+v.replace(/[^0-9a-z.]/gi,''),loc:1});
 if(C.app!==v){C.app=v;store();}
}
addEventListener('online',()=>soon(1000));
setInterval(()=>{if(document.visibilityState==='visible')tick();},5*60e3); // v0.277.0: il promemoria di studio scatta anche ad app aperta
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){tickAt=0;tick();soon(1000);}});

/* ---------- tendina (v0.107.0) ----------
   La campanella apre e chiude un pannello a tendina sotto l'intestazione (#npop): sopra la scheda in cui si è, che resta com'è.
   Si chiude con la campanella, con ✕, con Esc o toccando fuori; il fuoco torna sulla campanella. Telefono: a tutta larghezza;
   computer: 400 px a destra. Aprendolo le non lette diventano lette (restano evidenziate finché è aperto). */
const quando=at=>{
 const s=Math.max(0,(Date.now()-at)/1000);
 if(s<60)return 'adesso';if(s<3600)return `${Math.floor(s/60)} min fa`;if(s<86400)return `${Math.floor(s/3600)} h fa`;
 const d=new Date(at),o=new Date();o.setHours(0,0,0,0);const n=Math.ceil((o-d)/864e5);
 return n===1?'ieri':d.toLocaleDateString('it',{day:'numeric',month:'long'});
};
const giorno=at=>{const o=new Date();o.setHours(0,0,0,0);const t=o.getTime();return at>=t?'Oggi':at>=t-864e5?'Ieri':at>=t-6*864e5?'Questa settimana':'Prima';};
const ico=i=>ICONE[i.tipo]||GICO[i.g]||'🔔';
function itemHtml(i){
 const nw=UI.fresh.has(i.k);
 return `<li class="ntf g-${esc(i.g)}${nw?' new':''}"><span class="nic" aria-hidden="true">${ico(i)}</span><div class="ntx">
  <div class="nt">${nw?'<span class="sr">Nuova: </span>':''}${esc(i.t)}</div>${i.x?`<p>${esc(i.x)}</p>`:''}
  <div class="nmeta"><small>${esc(quando(i.at))} · ${esc(GRUPPI[i.g]||'')}</small>${i.l?`<button class="nopen" data-nf="open" data-k="${esc(i.k)}">Apri ›</button>`:''}</div></div>
  <button class="nx" data-nf="del" data-k="${esc(i.k)}" aria-label="Elimina la notifica: ${esc(i.t)}" title="Elimina">✕</button></li>`;
}
const pop=()=>$('npop');
const isOpen=()=>{const p=pop();return !!p&&!p.hidden;};
export function renderNotif(){
 const p=pop();if(!p)return;who();
 const all=C.items.slice().sort((a,b)=>b.at-a.at),gs=[...new Set(all.map(i=>i.g))];
 if(UI.g&&!gs.includes(UI.g))UI.g='';
 const list=UI.g?all.filter(i=>i.g===UI.g):all;
 const chips=gs.length>1?`<div class="nfil" role="group" aria-label="Filtra per tipo"><button class="nchip${UI.g?'':' on'}" data-nf="g" data-g="" aria-pressed="${!UI.g}">Tutte</button>${
  Object.keys(GRUPPI).filter(g=>gs.includes(g)).map(g=>`<button class="nchip${UI.g===g?' on':''}" data-nf="g" data-g="${g}" aria-pressed="${UI.g===g}"><span aria-hidden="true">${GICO[g]}</span> ${GRUPPI[g]}</button>`).join('')}</div>`:'';
 const note=!A.user?'<p class="nnote">Senza account le notifiche restano su questo telefono. Con l\'account arrivano anche quelle di amici, gruppi e amministratore.</p>'
  :C.miss?'<p class="nnote">Le notifiche di amici, gruppi e amministratore arrivano quando sul server c\'è il file supabase/migrations/20261209090000_dextera_notifiche.sql.</p>'
  :!online()?'<p class="nnote">📶 Senza connessione: vedi le notifiche già arrivate su questo telefono.</p>':'';
 // elenco diviso per giorno (Oggi, Ieri, Questa settimana, Prima)
 let body='',cur='';
 if(list.length){for(const i of list){const g=giorno(i.at);if(g!==cur){body+=`${cur?'</ul>':''}<h3 class="nday">${g}</h3><ul class="nlist">`;cur=g;}body+=itemHtml(i);}body+='</ul>';}
 else body=`<div class="nempty"><span aria-hidden="true">🔔</span><p>${all.length?'Nessuna notifica di questo tipo.':'Tutto tranquillo. Qui arrivano badge, traguardi, promemoria di studio, novità di amici e gruppi, esito delle segnalazioni e messaggi dell\'amministratore.'}</p></div>`;
 const n=UI.fresh.size;
 const sc=p.querySelector('.nbody')?.scrollTop||0;
 p.innerHTML=`<div class="nhead"><div><h2 id="npop-h">Notifiche</h2><small>${all.length?`${all.length} ${all.length===1?'notifica':'notifiche'}${n?` · ${n} ${n===1?'nuova':'nuove'}`:''}`:'Nessuna notifica'}</small></div>
  ${all.length?`<button class="nclear" data-nf="clear">Elimina ${UI.g?'queste':'tutte'}</button>`:''}<button class="nclose" data-nf="close" aria-label="Chiudi le notifiche" title="Chiudi">✕</button></div>
  ${chips}<div class="nbody">${note}${body}<p class="nfoot">Le notifiche restano ${A.user?'90':DAYS} giorni.</p></div>`;
 const b=p.querySelector('.nbody');if(b)b.scrollTop=sc;
}
function place(){
 const p=pop(),h=document.querySelector('header');if(!p||!h)return;
 p.style.top=Math.round(h.getBoundingClientRect().bottom)+'px';
}
// apre la tendina: le non lette diventano lette (restano evidenziate finché è aperta)
export function openNotif(){
 const p=pop();if(!p)return;
 UI.fresh=new Set(C.items.filter(i=>!i.r).map(i=>i.k));
 for(const i of C.items)if(!i.r){i.r=1;if(i.s)i.ru=1;}
 store();bell();place();p.hidden=false;renderNotif();
 const b=$('bell');b?.classList.add('on');b?.setAttribute('aria-expanded','true');
 p.querySelector('.nclose')?.focus();
 syncNotifiche(true);
}
export function closeNotif(focus){
 const p=pop();if(!p||p.hidden)return;
 p.hidden=true;UI.fresh=new Set();
 const b=$('bell');b?.classList.remove('on');b?.setAttribute('aria-expanded','false');
 if(focus)b?.focus();
}
export const toggleNotif=()=>isOpen()?closeNotif(true):openNotif();
const render=()=>{if(isOpen())renderNotif();};
export function wireNotif(){
 const b=$('bell'),p=pop();if(!b||!p)return;
 b.setAttribute('aria-expanded','false');b.setAttribute('aria-controls','npop');
 b.addEventListener('click',e=>{e.stopPropagation();toggleNotif();});
 // fuori dalla tendina: si chiude (il tocco vale anche per quello che c'è sotto)
 document.addEventListener('pointerdown',e=>{if(isOpen()&&!p.contains(e.target)&&!b.contains(e.target))closeNotif(false);},true);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&isOpen()){e.preventDefault();closeNotif(true);}});
 addEventListener('resize',()=>{if(isOpen())place();});
 p.addEventListener('click',e=>{
  const t=e.target.closest('[data-nf]');if(!t)return;
  const a=t.dataset.nf,k=t.dataset.k;
  if(a==='close'){closeNotif(true);return;}
  if(a==='g'){UI.g=GRUPPI[t.dataset.g]?t.dataset.g:'';p.querySelector('.nbody')&&(p.querySelector('.nbody').scrollTop=0);renderNotif();p.querySelector(`[data-nf="g"][data-g="${UI.g}"]`)?.focus();return;}
  if(a==='del'){
   const vis=[...p.querySelectorAll('[data-nf="del"]')],vi=vis.indexOf(t);
   const ix=C.items.findIndex(i=>i.k===k);if(ix<0)return;const [i]=C.items.splice(ix,1);
   if(!i.loc)C.del.push(i.k); // anche le non inviate: un altro telefono potrebbe averla già mandata
   store();bell();renderNotif();
   const nx=p.querySelectorAll('[data-nf="del"]');(nx[vi]||nx[vi-1]||p.querySelector('.nclose'))?.focus();
   toast('Notifica eliminata.',2500);soon(1500);return;
  }
  if(a==='clear'){
   if(!confirm('Eliminare tutte le notifiche'+(UI.g?' di questo tipo':'')+'?'))return;
   const out=C.items.filter(i=>!UI.g||i.g===UI.g);C.items=C.items.filter(i=>!out.includes(i));
   for(const i of out)if(!i.loc)C.del.push(i.k);
   C.del=[...new Set(C.del)].slice(-500);store();bell();renderNotif();p.querySelector('.nclose')?.focus();soon(1000);return;
  }
  if(a==='open'){
   const i=C.items.find(x=>x.k===k),l=i?.l;if(!l)return;
   closeNotif(false);
   if(l.sat&&P.ready()&&P.satById(l.sat)){HOOK.openSat(l.sat);return;}
   if(l.tab==='soc'){HOOK.openFleet({amici:'friends',casate:'houses',equipaggi:'crews'}[l.fleet]||'houses');return;}
   HOOK.setTab(['path','play','atlas','soc','prog','set'].includes(l.tab)?l.tab:'path');
  }
 });
}
// dimentica tutto (prove)
export function resetNotif(){C=empty();store();bell();}
// riprova subito il server (dopo che mancava il file SQL; anche per le prove)
export function retryNotif(){C.miss=0;C.t=0;store();}
