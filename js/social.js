/* Scheda Flotta (fase 4, sezione 6 della specifica). Quattro viste:
   - Amici: classifica della settimana per XP di progresso (vista dextera_classifica_settimana, si azzera il lunedì), richieste
     di amicizia e ricerca per nome utente. Se sul server manca il file della Flotta: la classifica tra amici per XP totali.
   - Casate: le 4 casate (Osteon, Myon, Neuron, Cor), la propria (assegnata dal server, si cambia una volta per stagione),
     i punti della stagione (mese), il pianeta scelto (punti doppi) e l'albo delle stagioni chiuse.
     Dalla v0.93.0, con il file 20261127090000_dextera_casate.sql, due livelli: la casata grande (Nova, Pulsar, Quasar, Nebula: la
     stagione la vince una di queste) e la casata del percorso aperto (Osteon… nel percorso completo, Bios, Alchemia, Physis in UCBM),
     ciascuna con la sua classifica e il suo cambio. Senza il file la vista resta quella della 0.92.
   - Equipaggi: da 2 a 10 amici con un codice d'invito, l'obiettivo della settimana su un pianeta e le sfide di 5 strutture.
   - Tutti: la classifica generale per XP (come in BodyMania).
   Fase 5: negli amici «Profilo» apre la scheda dell'amico (copertina, badge in vetrina e titolo, tabella dextera_profili).
   Serve l'account e, per vedere i dati degli altri, la rete; l'ultima copia resta sul dispositivo (dextera-social).
   I conti (punti, contributi, risposte) si fanno sul telefono in flotta.js e partono con la sincronizzazione (account.js). */
import {$,toast,notify} from './util.js';
import {app,S,save,head} from './state.js';
import {account as A,configured,esc,online} from './account.js';
import * as P from './percorso.js';
import * as FL from './flotta.js';
import {startChallenge,structName} from './lezione.js';
import {badgeById} from './badges.js';
import * as G from './gruppi.js';
import {tabelloneHtml} from './tabellone.js';

const KEY='dextera-social';
/**
 * Stato della scheda Flotta, ripreso all'avvio da localStorage «dextera-social» (copia offline: classifiche, amici, richieste, Flotta,
 * sfide fatte, schede degli amici). Campi solo in memoria: cimg (copertine caricate), loading, err, ferr, found, q, chg, pick, pk, sel, card.
 * @type {Object}
 */
const SO={allW:null,cimg:{},tab:'friends',all:[],rank:null,friends:[],rel:{fr:[],inc:[],out:[]},cards:{},card:null,at:0,fleet:null,done:{},loading:false,err:'',ferr:'',found:null,q:'',chg:false,pick:null,pk:null,sel:[]};
try{Object.assign(SO,JSON.parse(localStorage.getItem(KEY)||'{}'),{cimg:{},loading:false,err:'',ferr:'',found:null,q:'',chg:false,pick:null,pk:null,sel:[],card:null});}catch(e){}
if(!['friends','houses','crews','all'].includes(SO.tab))SO.tab='friends';
/**
 * Salva in localStorage «dextera-social» la parte persistente di SO (errori ignorati).
 */
const keep=()=>{try{const {tab,all,allW,rank,friends,rel,at,uid,fleet,done,cards}=SO;localStorage.setItem(KEY,JSON.stringify({tab,all,allW,rank,friends,rel,at,uid,fleet,done,cards}));}catch(e){}};
let isOpen=()=>false,NAV={};
/**
 * @param {Function} f restituisce true quando la scheda Flotta è aperta (per decidere se ridisegnare).
 */
export const setSocialOpen=f=>{isOpen=f;};
export const setSocialNav=o=>{NAV=o;}; // {useMod, setTab} da ui.js: per giocare una sfida nella scheda Palestra
/**
 * Ridisegna la scheda se è aperta e aggiorna il pallino della barra in basso.
 */
const redraw=()=>{if(isOpen())renderSocial();navDot();};

// pallino sulla scheda quando ci sono richieste di amicizia in attesa
function navDot(){const b=document.querySelector('body>nav button[data-t="soc"]');if(b)b.classList.toggle('dot',!!(A.user&&SO.uid===A.user.id&&SO.rel.inc.length));}

// la propria riga usa i dati del dispositivo (il server li riceve qualche secondo dopo)
/**
 * @param {{id:string, xp:number}[]} rows righe di classifica.
 * @param {number} [xp] XP del dispositivo da usare per la propria riga (vince il più alto).
 * @returns {Object[]} righe ordinate per XP decrescente, con serie del dispositivo nella propria riga. Richiede A.user.
 */
function mine(rows,xp=S.xp){
 const uid=A.user.id;rows=rows.map(r=>r.id===uid?{...r,xp:Math.max(r.xp||0,xp),streak:S.streak}:r);
 return rows.sort((a,b)=>b.xp-a.xp);
}
/**
 * Scarica classifiche e amicizie dal server: viste leaderboard e leaderboard_friends, tabella friendships, RPC dextera_classifica_mondo
 * (classifica del mondo della galassia aperta), public_profiles (nomi e foto delle richieste), dextera_profili (copertine, vetrine e
 * titoli degli amici); poi la Flotta (loadFleet). Una sola lettura alla volta, solo con account e rete.
 * Effetti: SO, «dextera-social», SO.err/ferr con i messaggi, redraw() prima e dopo.
 * @returns {Promise<void>}
 */
export async function loadSocial(){
 if(!A.user||!A.sb||!online()||SO.loading)return;
 SO.loading=true;SO.err='';redraw();
 const sb=A.sb,uid=A.user.id;
 try{
  const cols='id,username,xp,streak,avatar';
  const [all,fr,rel]=await Promise.all([
   sb.from('leaderboard').select(cols).order('xp',{ascending:false}).limit(100),
   sb.from('leaderboard_friends').select(cols).order('xp',{ascending:false}).limit(200),
   sb.from('friendships').select('user_id,friend_id,status,created_at')]);
  for(const r of [all,fr,rel])if(r.error)throw r.error;
  // posizione propria se non è tra i primi 100
  let rank=null;
  if(A.profile&&A.profile.username&&!all.data.some(r=>r.id===uid)){
   const {count,error}=await sb.from('leaderboard').select('id',{count:'exact',head:true}).gt('xp',S.xp);if(!error)rank=(count||0)+1;
  }
  // v0.199.0: classifica del mondo della galassia aperta (ente: chi studia la stessa galassia; Dextera: XP delle galassie di Dextera)
  SO.allW=null;
  {const w=await sb.rpc('dextera_classifica_mondo',{p_percorso:FL.pid()});
   if(!w.error&&w.data){SO.allW={mondo:w.data.mondo,pid:FL.pid(),xp:+w.data.io?.xp||0};all.data=(w.data.righe||[]).map(r=>({id:r.id,username:r.username,avatar:r.avatar,xp:+r.xp||0,streak:0}));
    rank=w.data.io&&!all.data.some(r=>r.id===uid)?w.data.io.pos:null;}}
  // nomi e foto di chi compare nelle richieste
  const other=f=>f.user_id===uid?f.friend_id:f.user_id;
  const ids=[...new Set(rel.data.map(other))];
  let ps=[];if(ids.length){const r=await sb.from('public_profiles').select('id,username,avatar').in('id',ids);if(r.error)throw r.error;ps=r.data;}
  const who=Object.fromEntries(ps.map(p=>[p.id,p]));
  const person=f=>({id:other(f),username:who[other(f)]?.username||'(senza nome)',avatar:who[other(f)]?.avatar||''});
  rel.data=rel.data.filter(f=>who[other(f)]); // v0.199.0: chi è in un altro mondo (ente o Dextera) non si vede: l'amicizia resta nascosta
  const myW=SO.allW?(/^ente-/.test(SO.allW.mondo)?Math.max(SO.allW.xp,P.xpOf(SO.allW.pid)||0):SO.allW.xp):S.xp;
  Object.assign(SO,{uid,all:mine(all.data,myW),rank,friends:mine(fr.data),at:Date.now(),
   rel:{fr:rel.data.filter(f=>f.status==='accepted').map(person),inc:rel.data.filter(f=>f.status==='pending'&&f.friend_id===uid).map(person),
    out:rel.data.filter(f=>f.status==='pending'&&f.user_id===uid).map(person)}});
  // copertine, vetrine e titoli degli amici (fase 5): se sul server manca la tabella resta tutto com'era
  const fids=SO.rel.fr.map(p=>p.id);
  if(fids.length){const r=await sb.from('dextera_profili').select('user_id,copertina,vetrina,titolo').in('user_id',fids);SO.cards=r.error?{}:Object.fromEntries((r.data||[]).map(x=>[x.user_id,x]));}else SO.cards={};
  keep();
 }catch(e){SO.err=/relation|does not exist|schema cache/i.test(e.message||'')?'Sul server mancano le classifiche: va applicato il file supabase/migrations/20261118090000_amici_classifiche.sql.':'Non riesco a leggere la classifica: riprova tra poco.';}
 // Flotta: se sul server manca il suo file SQL il resto della scheda funziona lo stesso
 try{await loadFleet(sb,uid);SO.ferr='';}catch(e){SO.ferr=FL.missing(e)?'missing':'err';}
 SO.loading=false;redraw();
}

/* ---------- dati della Flotta ---------- */
/**
 * Scarica i dati della Flotta: mondo (RPC dextera_mio_mondo), configurazione, casata, stagione, file dei percorsi e delle casate
 * (flotta.js), gruppi (gruppi.js), tabelle constellations, season_scores, seasons, dextera_classifica_settimana, crews, public_profiles,
 * crew_challenges, crew_challenge_answers e traguardi (RPC dextera_crew_traguardo).
 * Effetti: SO.fleet, pianeti degli equipaggi in flotta.js (save() se cambiano), premi d'equipaggio (rewards), badge e notifica della
 * stagione vinta (FL.checkWins, toast, notify), «dextera-social».
 * @param {Object} sb client Supabase.
 * @param {string} uid id dell'utente.
 * @returns {Promise<void>}
 * @throws {Error} se una lettura delle tabelle fallisce (loadSocial lo trasforma in SO.ferr).
 */
async function loadFleet(sb,uid){
 // v0.199.0 (rilascio C1): mondo della galassia aperta. Nel mondo di un ente casate dell'ente (solo totali), niente casate di Dextera.
 let mondo=null;
 {const r=await sb.rpc('dextera_mio_mondo',{p_percorso:FL.pid()});if(!r.error&&r.data)mondo={...r.data,pid:FL.pid()};}
 const ente=!!(mondo&&/^ente-/.test(mondo.mondo||''));
 await FL.loadConf(sb).catch(()=>{}); // v0.206.0: casate delle galassie accese o spente
 if(!ente)await FL.ensureCasata(sb,uid);
 const sg=!!(await FL.loadSeason(sb).catch(()=>FL.STG.d)); // v0.118.0: stagione con le date decise (senza il file: il mese)
 const px=await FL.probePx(sb).catch(()=>false); // con il file dei percorsi: punti delle casate ed equipaggi per percorso
 const cx=ente?true:!!(await FL.ensureCasate(sb,uid).catch(()=>null)); // con il file delle casate su due livelli
 if(cx)await G.loadGruppi(sb,uid).catch(()=>{}); // v0.94.0: capi, voto, annunci e banner (con il file dei gruppi)
 const [k,sc,ss,wk,cr]=await Promise.all([
  sb.from('constellations').select('id,nome,simbolo,colore,ordine,membri'+(cx?',ambito':'')).order('ordine'),
  sb.from('season_scores').select(px?'constellation_id,punti,membri_attivi,percorso':'constellation_id,punti,membri_attivi').eq('stagione',FL.season()),
  sb.from('seasons').select('stagione,vincitore,classifica'+(cx?',percorsi':'')+(sg?',nome,inizio,fine':'')).order('stagione',{ascending:false}).limit(6),
  sb.from('dextera_classifica_settimana').select('id,username,avatar,xp').order('xp',{ascending:false}).limit(200),
  sb.from('crews').select('id,nome,codice,capo,vice,pianeta,membri_ids,settimana,contributi,creato_il'+(px?',percorso':'')+(FL.crewsApp()?',obiettivo,meta_tipo,meta_id,meta_nome,meta_percorso,meta_sat':'')).order('creato_il')]);
 for(const r of [k,sc,ss,wk,cr])if(r.error)throw r.error;
 const crews=cr.data||[],ids=[...new Set(crews.flatMap(c=>c.membri_ids||[]))];
 const since=new Date(Date.now()-FL.FR().sfida.giorni*864e5).toISOString();
 const [pp,ch]=await Promise.all([
  ids.length?sb.from('public_profiles').select('id,username,avatar').in('id',ids):{data:[]},
  crews.length?sb.from('crew_challenges').select('id,crew_id,autore,pianeta,strutture,creata_il').in('crew_id',crews.map(c=>c.id)).gte('creata_il',since).order('creata_il',{ascending:false}).limit(60):{data:[]}]);
 for(const r of [pp,ch])if(r.error)throw r.error;
 const chs=ch.data||[];
 // v0.206.0: traguardi degli equipaggi (quanti satelliti del traguardo ha acceso ogni membro)
 const trg={};await Promise.all(crews.filter(c=>c.obiettivo==='traguardo').map(async c=>{const r=await sb.rpc('dextera_crew_traguardo',{p_crew:c.id});if(!r.error&&r.data)trg[c.id]=r.data;}));
 const an=chs.length?await sb.from('crew_challenge_answers').select('challenge_id,user_id,giuste').in('challenge_id',chs.map(c=>c.id)):{data:[]};
 if(an.error)throw an.error;
 SO.fleet={uid,cx,mondo,k:k.data||[],sc:sc.data||[],ss:ss.data||[],week:wk.data||[],crews,trg,prof:Object.fromEntries((pp.data||[]).map(p=>[p.id,p])),ch:chs,ans:an.data||[],at:Date.now()};
 for(const a of SO.fleet.ans)if(a.user_id===uid)delete SO.done[a.challenge_id]; // già sul server
 // pianeti degli equipaggi: i contributi della settimana si mandano per ogni equipaggio; se ne cambia uno si rimandano
 const f=FL.F(),pl=Object.fromEntries(crews.map(c=>[c.id,c.obiettivo==='libero'?'tutti':c.obiettivo==='traguardo'?null:c.pianeta||null]));
 if(JSON.stringify(pl)!==JSON.stringify(f.crewPl)){f.crewPl=pl;if(Object.keys(f.wk.pl||{}).length)f.wk.u=1;save();}
 rewards(crews);
 // badge «Vincitore di stagione»: stagioni chiuse in cui si sono portati punti alla casata vincitrice
 try{const w=await FL.checkWins(sb,uid,SO.fleet.ss);if(w){toast('🏆 La tua casata ha vinto la stagione!');notify({tipo:'stagione',gruppo:'gruppi',titolo:'La tua casata ha vinto la stagione!',testo:'Il badge «Vincitore di stagione» è tuo.',link:{tab:'soc',fleet:'casate'},chiave:'stagione:'+(S.fleet?.vinte||0)});}if(w!==null)save();}catch(e){}
 keep();
}
// obiettivo dell'equipaggio raggiunto nella settimana: +50 XP a testa (una volta per equipaggio e settimana)
/**
 * Dà +XP (regole flotta.equipaggio.xp) una volta per equipaggio e settimana quando l'obiettivo è raggiunto (non per i traguardi).
 * Effetti: S.xp, FL.F().premi (tenuti gli ultimi 40), toast, save() e head() se c'è almeno un premio.
 * @param {Object[]} crews equipaggi letti dal server.
 * @returns {void}
 */
function rewards(crews){
 const w=FL.monday(),f=FL.F(),E=FL.FR().equipaggio;let got=0;
 for(const c of crews){
  const n=(c.membri_ids||[]).length,goal=n*E.per_membro,k=c.id+':'+w;
  if(n>=E.min&&(c.pianeta||c.obiettivo==='libero')&&c.obiettivo!=='traguardo'&&c.settimana===w&&c.contributi>=goal&&!f.premi[k]){f.premi[k]=1;S.xp+=E.xp;got++;toast(`🏅 ${c.nome}: obiettivo della settimana raggiunto! +${E.xp} XP`);notify({tipo:'premio',gruppo:'gruppi',titolo:`${c.nome}: obiettivo della settimana raggiunto`,testo:`+${E.xp} XP per ogni membro.`,link:{tab:'soc',fleet:'equipaggi'},chiave:'premio:'+String(k).replace(/[^A-Za-z0-9:._-]/g,'-').slice(0,100)});}
 }
 const ks=Object.keys(f.premi);if(ks.length>40)for(const k of ks.slice(0,ks.length-40))delete f.premi[k];
 if(got){save();head();}
}

/* ---------- disegno ---------- */
const av=(src,name)=>src?`<img class="sav" src="${esc(src)}" alt="">`:`<span class="sav" aria-hidden="true">${esc((name||'?').charAt(0).toUpperCase())}</span>`;
const MED=['🥇','🥈','🥉'];
const fmt=n=>Number(n||0).toLocaleString('it');
// Una riga della classifica: toccando il nome di un altro giocatore si apre sotto la riga la richiesta di amicizia.
let TOP=1; // XP del primo della classifica mostrata: la barra di ogni riga è in proporzione
/**
 * @param {{id:string, username:string, xp:number, streak?:number, avatar?:string}} r riga di classifica.
 * @param {number} i posizione (0 = primo).
 * @returns {string} HTML della riga (barra in proporzione a TOP); toccando un altro giocatore si apre il pulsante dell'amicizia.
 */
function row(r,i){
 const me=A.user&&r.id===A.user.id,open=!me&&SO.pick===r.id;
 return `<div class="lb${me?' me':''}${open?' open':''}"${me?'':` data-so="pick" data-id="${esc(r.id)}" role="button" tabindex="0" aria-expanded="${open}"`}><span class="pos">${i<3?MED[i]:i+1}</span>${av(r.avatar,r.username)}<span class="nm">${esc(r.username)}${me?' <small>(tu)</small>':''}</span>`+
  `<span class="sk">${r.streak?'🔥 '+r.streak:''}</span><b>⭐ ${fmt(r.xp)}</b><i class="lbbar" style="width:calc((100% - 44px) * ${Math.max(.02,(r.xp||0)/TOP).toFixed(3)})" aria-hidden="true"></i></div>`+(open?`<div class="lbx">${relBtn(r.id)}</div>`:'');
}
// stato dell'amicizia con un giocatore e il pulsante per l'azione possibile
/**
 * @param {string} id id del giocatore.
 * @returns {string} HTML dello stato dell'amicizia o del pulsante «Accetta» / «Chiedi l'amicizia».
 */
function relBtn(id){
 const R=SO.rel,has=l=>l.some(p=>p.id===id);
 return has(R.fr)?'<span class="mut">✅ Siete già amici</span>':has(R.out)?'<span class="mut">Richiesta inviata, in attesa</span>'
  :has(R.inc)?`<span class="mut">Ti ha chiesto l'amicizia</span><button class="chip on" data-so="acc" data-id="${esc(id)}">Accetta</button>`
  :`<button class="chip on" data-so="ask" data-id="${esc(id)}">👋 Chiedi l'amicizia</button>`;
}
/**
 * @param {{username:string, avatar?:string}} p persona.
 * @param {string} btns HTML dei pulsanti.
 * @returns {string} HTML della riga.
 */
function person(p,btns){return `<div class="lb">${av(p.avatar,p.username)}<span class="nm">${esc(p.username)}</span><span class="pb">${btns}</span></div>`;}
const hm=t=>new Date(t).toLocaleString('it',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const card=(k,t,inner,cls='')=>`<div class="card${cls?' '+cls:''}"><div class="kick">${k}</div>${t?`<h3>${t}</h3>`:''}${inner}</div>`;
const monthName=(s=FL.season())=>{const [y,m]=s.split('-').map(Number);const t=new Date(y,m-1,1).toLocaleDateString('it',{month:'long',year:'numeric'});return t.charAt(0).toUpperCase()+t.slice(1);};
// v0.118.0: stagioni con le date decise dall'amministratore (nome, oppure il mese, oppure «dal … al …»)
const dayTxt=ds=>new Date(ds+'T12:00:00').toLocaleDateString('it',{day:'numeric',month:'long'});
const nextDay=ds=>{const d=new Date(ds+'T12:00:00');d.setDate(d.getDate()+1);return FL.iso(d);};
/**
 * @param {string} [id] id della stagione (AAAA-MM o AAAA-MM-GG).
 * @param {Object} [x] riga della stagione con nome, inizio e fine (se manca: FL.seasonById).
 * @returns {string} nome scelto, il mese, oppure «dal … al …».
 */
function seasonName(id=FL.season(),x){
 const s=x&&x.inizio?x:FL.seasonById(id);
 if(s.nome||x?.nome)return s.nome||x.nome;
 if(id.length===7&&s.inizio===id+'-01'&&s.fine.slice(0,7)===id)return monthName(id);
 return 'dal '+dayTxt(s.inizio)+' al '+dayTxt(s.fine);
}
const seasonTitle=()=>{const n=seasonName();return /^dal /.test(n)?'Stagione '+n:FL.seasonNow().nome?'Stagione «'+n+'»':'Stagione di '+n;};
const lockTxt=amb=>{const b=FL.blockedUntil(amb);return b?`<p class="mut">La casata l'ha decisa l'amministratore: potrai cambiarla dal ${esc(dayTxt(nextDay(b)))}.</p>`:'';};

// testata della scheda e anteprima delle casate (senza account o finché sul server manca il file della Flotta)
const HEAD=`<div class="card ghead fhero"><div class="kick">Flotta</div><h2>Amici, casate ed equipaggi</h2><p class="mut">Sfida gli amici ogni settimana, porta punti alla tua casata e raggiungi l'obiettivo con il tuo equipaggio.</p></div>`;
const CASATE=[['Nova','#f59e0b','🌟'],['Pulsar','#22d3ee','💫'],['Quasar','#8b5cf6','🌀'],['Nebula','#ec4899','🌌']];
const preview=t=>`<div class="card soon"><div class="kick">${t}</div><h3>Casate ed equipaggi</h3><p class="mut">Quattro casate in gara ogni mese, e in ogni galassia le sue: ogni XP di progresso vale un punto per le tue. E piccoli equipaggi di amici con il loro obiettivo della settimana e le sfide.</p>
 <ul class="casate">${CASATE.map(([n,c,i])=>`<li style="--c:${c}"><span aria-hidden="true">${i}</span>${n}</li>`).join('')}</ul></div>`;
const MISSING=`<p class="note">⚠️ Sul server manca il file ${FL.SQL_FILE}: casate, equipaggi e la classifica della settimana arrivano quando viene applicato. Intanto i tuoi punti si contano su questo telefono.</p>`;

/**
 * Disegna la scheda Flotta in #panel: senza server o senza account l'anteprima, altrimenti le quattro viste (Amici, Casate, Equipaggi,
 * Tutti) con lo stato della rete e gli avvisi sul file SQL mancante. Usa solo i dati in SO, senza rete.
 * @returns {void}
 */
export function renderSocial(){
 const P0=$('panel');
 if(!configured){P0.innerHTML=`<div class="fleet">${HEAD}<div class="card"><p class="mut">Il server non è configurato: questa copia dell'app funziona solo in locale.</p></div></div>`;return;}
 if(!A.user){
  P0.innerHTML=`<div class="fleet">${HEAD}<div class="card cta"><div class="sky" aria-hidden="true">🚀</div><h3>Entra nella Flotta</h3><p class="mut">Per entrare in classifica, in una casata e in un equipaggio serve un account (gratuito). Senza account continui a giocare come sempre e i progressi restano su questo dispositivo.</p>
   <button class="btn wide" data-acc="login">Accedi o registrati</button></div>${preview('Con l\'account')}</div>`;return;
 }
 const fresh=SO.uid===A.user.id,name=A.profile&&A.profile.username,fl=SO.fleet&&SO.fleet.uid===A.user.id?SO.fleet:null;
 const T=[['friends','👥','Amici',fresh&&SO.rel.inc.length],['houses','✨','Casate'],['crews','🚀','Equipaggi'],['all','🌍','Tutti']];
 const tabs=`<div class="seg3 s4" role="group" aria-label="Sezioni della Flotta">${T.map(([v,i,t,n])=>`<button data-so="tab" data-v="${v}" aria-pressed="${SO.tab===v}"><span aria-hidden="true">${i}</span>${t}${n?' <span class="cnt">'+n+'</span>':''}</button>`).join('')}</div>`;
 const state=SO.loading?'<p class="mut" role="status">⏳ Aggiorno…</p>':SO.err?`<p class="err">${esc(SO.err)}</p>`:!online()?`<p class="mut">📴 Senza connessione${fresh&&SO.at?': dati del '+hm(SO.at):''}. Le modifiche si fanno con la rete.</p>`:'';
 const noName=name?'':'<p class="note">⚠️ Non hai ancora un nome utente: sceglilo nel Profilo (tocca la tua foto in alto) per comparire in classifica e farti trovare dagli amici.</p>';
 const miss=SO.ferr==='missing'||A.fleetMissing?MISSING:SO.ferr==='err'?'<p class="err">Non riesco a leggere casate ed equipaggi: riprova tra poco.</p>':'';
 let body='';
 if(SO.tab==='friends')body=friendsHtml(fresh,fl);
 else if(SO.tab==='houses')body=fl?housesHtml(fl):(SO.loading?'':miss?preview('In arrivo'):card('Casate','','<p class="mut">Casate non ancora scaricate: serve la connessione.</p>'));
 else if(SO.tab==='crews')body=fl?crewsHtml(fl):(SO.loading?'':miss?preview('In arrivo'):card('Equipaggi','','<p class="mut">Equipaggi non ancora scaricati: serve la connessione.</p>'));
 else if(!fresh)body=SO.loading?'':card('Classifica','','<p class="mut">Classifica non ancora scaricata: serve la connessione.</p>');
 else{
  TOP=Math.max(1,...SO.all.map(r=>r.xp||0),SO.allW?0:S.xp);
  let list=SO.all.length?SO.all.map(row).join(''):'<p class="mut">Nessuno in classifica per ora.</p>';
  if(SO.rank&&name&&SO.rank>SO.all.length)list+=`<div class="gap">…</div>`+row({id:A.user.id,username:name,xp:SO.allW?SO.allW.xp:S.xp,streak:S.streak,avatar:S.prof.avatar},SO.rank-1);
  const W=SO.allW,ente=W&&/^ente-/.test(W.mondo);
  body=ente?card('Classifica · '+esc(pname(W.pid)),'',`<p class="mut">Chi studia questa galassia nel tuo ente: XP della galassia. Tocca un nome per chiedere l'amicizia.</p>${list}`)
   :W?card('Classifica di Dextera · XP','',`<p class="mut">Gli XP delle galassie di Dextera, da sempre. Tocca un nome per chiedere l'amicizia.</p>${list}`)
   :card('Classifica generale · XP totali','',`<p class="mut">Tutti gli XP, da sempre. Tocca un nome per chiedere l'amicizia.</p>${list}`);
 }
 P0.innerHTML=`<div class="fleet">${HEAD}${tabs}${state}${noName}${SO.tab==='all'?'':miss}${body}`+
  `<p class="note">Punteggi calcolati sui dispositivi di chi gioca: valgono come sfida tra amici. I tuoi amici vedono i tuoi XP di progresso di ogni giorno.</p></div>`;
}

/* ---------- Amici: classifica della settimana ---------- */
/**
 * @param {boolean} fresh i dati di SO sono dell'utente collegato.
 * @param {Object|null} fl dati della Flotta (classifica della settimana) o null.
 * @returns {string} HTML della vista Amici: classifica, richieste, ricerca, amici con la loro scheda.
 */
function friendsHtml(fresh,fl){
 if(!fresh)return SO.loading?'':card('Classifica tra amici','','<p class="mut">Classifica non ancora scaricata: serve la connessione.</p>');
 const R=SO.rel;let rank;
 if(fl){
  const rows=mine(fl.week,FL.weekXp()).map(r=>({...r,streak:0}));TOP=Math.max(1,...rows.map(r=>r.xp||0));
  rank=card('Classifica della settimana · XP di progresso','',`<p class="mut">Contano solo gli XP di progresso: passi fatti, satelliti accesi, strutture che salgono di livello, ripassi in tempo, esami. Rifare in Palestra ciò che sai già non fa salire. Si azzera lunedì alle 00:00.</p>`+
   (rows.length>1?rows.map(row).join(''):(rows.map(row).join('')+'<p class="mut">Ancora nessun amico: cercalo qui sotto per nome utente e mandagli una richiesta.</p>')));
 }else{
  TOP=Math.max(1,...SO.friends.map(r=>r.xp||0));
  rank=card('Classifica tra amici · XP totali','',SO.friends.length>1?SO.friends.map(row).join(''):'<p class="mut">Ancora nessun amico: cercalo qui sotto per nome utente e mandagli una richiesta.</p>');
 }
 return (R.inc.length?card('Richieste ricevute','',R.inc.map(p=>person(p,`<button class="chip on" data-so="acc" data-id="${esc(p.id)}">Accetta</button><button class="chip" data-so="del" data-id="${esc(p.id)}">Rifiuta</button>`)).join('')):'')+rank+
  card('Aggiungi un amico','',`<input id="soq" class="soq" placeholder="Nome utente…" autocomplete="off" autocapitalize="none" aria-label="Cerca per nome utente" value="${esc(SO.q)}"${online()?'':' disabled'}><div id="sres" aria-live="polite">${resHtml()}</div>`)+
  (R.out.length?card('Richieste inviate','',R.out.map(p=>person(p,`<span class="mut">in attesa</span><button class="chip" data-so="del" data-id="${esc(p.id)}">Annulla</button>`)).join('')):'')+
  (R.fr.length?card(`I tuoi amici (${R.fr.length})`,'',R.fr.map(p=>person(p,`<button class="chip" data-so="card" data-id="${esc(p.id)}" aria-expanded="${SO.card===p.id}">Profilo</button><button class="chip" data-so="rm" data-id="${esc(p.id)}" data-n="${esc(p.username)}">Togli</button>`)+(SO.card===p.id?friendCard(p):'')).join('')):'');
}
// scheda di un amico: copertina, foto, nome, titolo e badge in vetrina (quelli che ha scelto di mostrare)
// v0.94.0: la copertina caricata (pesante) si scarica solo quando si apre la scheda dell'amico, e si può segnalare
/**
 * @param {{id:string, username:string, avatar?:string}} p amico.
 * @returns {string} HTML della scheda: copertina (caricata solo se in SO.cimg), badge in vetrina, titolo, «Segnala la copertina».
 */
function friendCard(p){
 const c=SO.cards[p.id]||{},b=G.banId(c.copertina),show=(c.vetrina||[]).map(badgeById).filter(Boolean),img=G.safeImg(SO.cimg[p.id]);
 return `<div class="fcard"><div class="pfban ban-${b}">${img?`<img src="${esc(img)}" alt="Copertina di ${esc(p.username)}">`:''}${show.length?`<ul class="vetrina" aria-label="Badge in vetrina">${show.map(x=>`<li title="${esc(x.name)}"><span aria-hidden="true">${x.icon}</span><span class="sr">${esc(x.name)}</span></li>`).join('')}</ul>`:''}</div>
  <div class="fci">${av(p.avatar,p.username)}<div><b>${esc(p.username)}</b><div class="mut">${c.titolo?'🎖️ '+esc(c.titolo):'Nessun titolo scelto'}</div></div></div>
  ${show.length?`<p class="mut">In vetrina: ${show.map(x=>esc(x.name)).join(', ')}</p>`:SO.cards[p.id]?'':'<p class="mut">Non ha ancora scelto copertina e badge da mostrare.</p>'}
  ${img?`<button class="linkb fcrep" data-so="crep" data-id="${esc(p.id)}">Segnala la copertina</button>`:''}</div>`;
}
/**
 * @returns {string} HTML dei risultati della ricerca per nome utente ('' senza ricerca).
 */
function resHtml(){
 if(!SO.found)return '';
 if(!SO.found.length)return '<p class="mut">Nessun utente con questo nome.</p>';
 return SO.found.map(p=>person(p,relBtn(p.id))).join('');
}

/* ---------- percorsi (v0.92.0) ----------
   Con il file 20261126090000_dextera_percorsi.sql season_scores ha una riga per casata e percorso: le casate di oggi sommano tutti i
   percorsi (scTot), il campionato del percorso aperto usa le sue righe (scOf). Gli equipaggi giocano in un percorso: si vedono quelli
   del percorso aperto (myCrews); il limite di 3 equipaggi a testa vale per tutti i percorsi insieme. */
const pname=id=>P.nomeGalassia(id);
/**
 * @param {Object} fl dati della Flotta.
 * @returns {Object[]} punti e membri attivi di ogni casata sommati su tutti i percorsi.
 */
function scTot(fl){const m={};for(const r of fl.sc){const x=m[r.constellation_id]||(m[r.constellation_id]={constellation_id:r.constellation_id,punti:0,membri_attivi:0});x.punti+=+r.punti||0;x.membri_attivi=Math.max(x.membri_attivi,r.membri_attivi||0);}return Object.values(m);}
const scOf=(fl,p)=>fl.sc.filter(r=>(r.percorso||'base')===p);
const inEnte=fl=>!!(fl.mondo&&/^ente-/.test(fl.mondo.mondo||''));
const myCrews=fl=>fl.crews.filter(c=>(c.percorso||'base')===FL.pid()||(c.percorso==='app'&&!inEnte(fl)));

/* ---------- Casate ---------- */
const allPlanets=()=>P.ready()?P.corsi().flatMap(c=>P.pianeti(c).map(p=>({p,c}))):[];
// v0.206.0: un equipaggio di tutta Dextera può avere il pianeta in un'altra galassia: lo si cerca anche nella mappa intera
const planetById=id=>id?(allPlanets().find(x=>x.p.id===id)?.p||(app.MAPPA?.corsi||[]).flatMap(c=>c.pianeti||[]).find(p=>p.id===id)||null):null;
/**
 * @param {string} [sel] id del pianeta scelto.
 * @param {string} none testo dell'opzione vuota.
 * @returns {string} HTML delle <option> dei pianeti raggruppati per corso ('' se i contenuti non sono pronti).
 */
function planetOptions(sel,none){
 const L=allPlanets();if(!L.length)return '';
 const by=new Map();for(const {p,c} of L){if(!by.has(c))by.set(c,[]);by.get(c).push(p);}
 return `<option value="">${esc(none)}</option>`+[...by].map(([c,ps])=>`<optgroup label="${esc(c.nome)}">${ps.map(p=>`<option value="${esc(p.id)}"${p.id===sel?' selected':''}>${esc(p.nome)}</option>`).join('')}</optgroup>`).join('');
}
// v0.206.0: traguardi di un equipaggio nella galassia aperta (tutta la galassia, un sistema o un pianeta) e i loro satelliti
/**
 * @returns {{v:string, tipo:'galassia'|'sistema'|'pianeta', id:string, nome:string, sat:string[], c?:string}[]} traguardi possibili
 * di un equipaggio nella galassia aperta, con i loro satelliti (al massimo 3000).
 */
function goalTargets(){
 if(!P.ready())return [];const pid=FL.pid(),out=[],cs=P.corsi();
 const sats=(c,p)=>P.satelliti(p,c).map(x=>x.id);
 const all=cs.flatMap(c=>sats(c,null));if(all.length)out.push({v:'g:'+pid,tipo:'galassia',id:pid,nome:pname(pid),sat:all});
 for(const c of cs){const a=sats(c,null);if(a.length)out.push({v:'s:'+c.id,tipo:'sistema',id:c.id,nome:c.nome,sat:a});
  for(const pl of P.pianeti(c)){const b=sats(c,pl);if(b.length)out.push({v:'p:'+pl.id,tipo:'pianeta',id:pl.id,nome:pl.nome,sat:b,c:c.nome});}}
 return out.filter(x=>/^[a-z0-9-]{1,40}$/.test(x.id)&&x.sat.length<=3000);
}
/**
 * @returns {string} HTML delle <option> dei traguardi raggruppati per tipo ('' se nessuno).
 */
function targetOptions(){
 const L=goalTargets();if(!L.length)return '';
 const g=L.filter(x=>x.tipo==='galassia'),sy=L.filter(x=>x.tipo==='sistema'),pl=L.filter(x=>x.tipo==='pianeta');
 const o=x=>`<option value="${esc(x.v)}">${esc(x.nome)} (${x.sat.length} satelliti)</option>`;
 return `<option value="">Scegli il traguardo</option>${g.length?`<optgroup label="Galassia">${g.map(o).join('')}</optgroup>`:''}${sy.length?`<optgroup label="Sistemi">${sy.map(o).join('')}</optgroup>`:''}${pl.length?`<optgroup label="Pianeti">${pl.map(o).join('')}</optgroup>`:''}`;
}
const OBI={settimana:'Studiare insieme un pianeta',traguardo:'Superare insieme un traguardo',libero:'Studiare, ognuno quello che vuole'};
// casate di un ambito ('base' = percorso completo, 'app' = casate grandi, altrimenti l'id del percorso)
const ofAmb=(fl,a)=>fl.k.filter(k=>(k.ambito||'base')===a);
/**
 * @param {Object} fl dati della Flotta.
 * @returns {string} HTML della vista Casate: nel mondo di un ente housesEnteHtml, con le casate su due livelli houses2Html, altrimenti
 * la vista della 0.92 (casata, pianeta, cambio, stagione, campionato della galassia, albo).
 */
function housesHtml(fl){
 if(fl.mondo&&/^ente-/.test(fl.mondo.mondo||''))return housesEnteHtml(fl);
 if(fl.cx)return houses2Html(fl);
 const f=FL.F(),K=ofAmb(fl,'base'),my=K.find(k=>k.id===f.casata),Rf=FL.FR();
 if(!my)return card('La tua casata','','<p class="mut">Casata non ancora assegnata: serve la connessione.</p>');
 const sn=FL.seasonNow(),nextTxt=dayTxt(nextDay(sn.fine)),lastTxt=dayTxt(sn.fine);
 const pl=S.set&&S.set.pianeta,opts=planetOptions(pl,'Nessuno');
 const change=FL.canChange()?(SO.chg?`<div class="sub">Passa a un'altra casata</div><p class="mut">Si può cambiare una volta per stagione; i punti già fatti restano a ${esc(my.nome)}.</p><div class="chips">${K.filter(k=>k.id!==my.id).map(k=>`<button class="chip hchip" style="--c:${esc(k.colore)}" data-so="house" data-h="${esc(k.id)}"><span aria-hidden="true">${esc(k.simbolo)}</span> ${esc(k.nome)}</button>`).join('')}<button class="chip" data-so="chg">Annulla</button></div>`
  :`<button class="chip" data-so="chg">Cambia casata</button>`):lockTxt('base')||`<p class="mut">Hai già cambiato casata in questa stagione: potrai cambiarla di nuovo dal ${esc(nextTxt)}.</p>`;
 const mine=`<div class="card house" style="--c:${esc(my.colore)}"><div class="hhead"><span class="hsym" aria-hidden="true">${esc(my.simbolo)}</span><div><div class="kick">La tua casata</div><h3>${esc(my.nome)}</h3><p class="mut">${fmt(my.membri)} ${my.membri===1?'membro':'membri'}</p></div></div>
  <div class="hnums"><div><b>${FL.todayPoints()}</b><small>punti oggi (al massimo ${Rf.tetto_giorno} per percorso)</small></div><div><b>${fmt(FL.seasonPoints())}</b><small>tuoi punti in questa stagione</small></div></div>
  ${opts?`<label class="fl" for="sopl">Pianeta che stai studiando</label><select id="sopl" class="soq" data-so="pl">${opts}</select><p class="mut">Lì i tuoi punti valgono doppio; il tetto di ${Rf.tetto_giorno} al giorno resta.</p>`:''}
  ${change}</div>`;
 const ranking=list=>{const sc=Object.fromEntries(list.map(r=>[r.constellation_id,r]));return K.map(k=>({k,p:+(sc[k.id]?.punti||0),a:sc[k.id]?.membri_attivi||0})).sort((a,b)=>b.p-a.p||a.k.ordine-b.k.ordine);};
 const rows=ranking(scTot(fl)),top=Math.max(1,...rows.map(r=>r.p));
 const hrow=(r,i,tp)=>`<div class="lb hrow${r.k.id===my.id?' me':''}" style="--c:${esc(r.k.colore)}"><span class="pos">${r.p?(i<3?MED[i]:i+1):'–'}</span><span class="hsym s" aria-hidden="true">${esc(r.k.simbolo)}</span><span class="nm">${esc(r.k.nome)}${r.k.id===my.id?' <small>(la tua)</small>':''}<small class="hm">${r.a} ${r.a===1?'membro attivo':'membri attivi'}</small></span><b>${fmt(r.p)} punti</b><i class="lbbar" style="width:calc((100% - 44px) * ${Math.max(.02,r.p/tp).toFixed(3)})" aria-hidden="true"></i></div>`;
 // campionato del percorso aperto (solo fuori dal percorso completo, con il file SQL dei percorsi)
 const pid=FL.pid(),prow=pid!=='base'&&FL.PX.ok?ranking(scOf(fl,pid)):null,ptop=prow?Math.max(1,...prow.map(r=>r.p)):1;
 const camp=prow?card('Campionato · '+esc(pname(pid)),'',`<p class="mut">Solo i punti fatti nella galassia ${esc(pname(pid))}, al massimo ${Rf.tetto_giorno} al giorno a testa. Tuoi punti qui: ${FL.todayPoints(pid)} oggi, ${fmt(FL.seasonPoints(pid))} in questa stagione.</p>`+prow.map((r,i)=>hrow(r,i,ptop)).join('')):'';
 const season=card(esc(seasonTitle()),'',`<p class="mut">Finisce il ${esc(lastTxt)}: vince la casata con più punti. Ogni XP di progresso di un membro vale un punto, al massimo ${Rf.tetto_giorno} al giorno a testa.</p>`+
  rows.map((r,i)=>hrow(r,i,top)).join('')+'<p class="note">Le casate sommano i punti di tutte le galassie.</p>');
 const kn=id=>K.find(k=>k.id===id);
 const albo=fl.ss.length?card('Albo delle stagioni','',`<ul class="albo">${fl.ss.map(s=>{const w=kn(s.vincitore),pts=(s.classifica||[]).find(x=>x.casata===s.vincitore)?.punti;
  return `<li><span>${esc(seasonName(s.stagione,s))}</span><b>${w?`🏆 <span aria-hidden="true">${esc(w.simbolo)}</span> ${esc(w.nome)}${pts!=null?` · ${fmt(pts)} punti`:''}`:'nessun punto'}</b></li>`;}).join('')}</ul>`):'';
 return mine+season+camp+albo;
}
// v0.93.0: casata grande (con la stagione e l'albo) e casata del percorso aperto, ognuna con la sua classifica e il suo cambio
/**
 * @param {string} my id della propria casata.
 * @param {string[]} [MEDs] medaglie dei primi tre.
 * @returns {Function} (r, i, top) → HTML della riga di classifica della casata.
 */
const hrowOf=(my,MEDs=MED)=>(r,i,tp)=>`<div class="lb hrow${r.k.id===my?' me':''}" style="--c:${esc(r.k.colore)}"><span class="pos">${r.p?(i<3?MEDs[i]:i+1):'–'}</span><span class="hsym s" aria-hidden="true">${esc(r.k.simbolo)}</span><span class="nm">${esc(r.k.nome)}${r.k.id===my?' <small>(la tua)</small>':''}<small class="hm">${r.a} ${r.a===1?'membro attivo':'membri attivi'}</small></span><b>${fmt(r.p)} punti</b><i class="lbbar" style="width:calc((100% - 44px) * ${Math.max(.02,r.p/tp).toFixed(3)})" aria-hidden="true"></i></div>`;
/**
 * @param {Object[]} K casate.
 * @param {Object[]} list righe di season_scores.
 * @returns {{k:Object, p:number, a:number}[]} casate con punti e membri attivi, ordinate per punti.
 */
const rankOf=(K,list)=>{const sc=Object.fromEntries(list.map(r=>[r.constellation_id,r]));return K.map(k=>({k,p:+(sc[k.id]?.punti||0),a:sc[k.id]?.membri_attivi||0})).sort((a,b)=>b.p-a.p||a.k.ordine-b.k.ordine);};
/**
 * @param {Object[]} K casate dell'ambito.
 * @param {Object} my propria casata.
 * @param {string} amb ambito ('app', 'base' o id della galassia).
 * @param {string} nextTxt data da cui si potrà cambiare di nuovo.
 * @returns {string} HTML del cambio di casata (bloccato, pulsante, o scelta delle altre casate).
 */
function changeHtml(K,my,amb,nextTxt){
 if(!FL.canChange(amb))return lockTxt(amb)||`<p class="mut">Hai già cambiato questa casata nella stagione: potrai cambiarla di nuovo dal ${esc(nextTxt)}.</p>`;
 if(SO.chg!==amb)return `<button class="chip" data-so="chg" data-a="${esc(amb)}">Cambia casata</button>`;
 return `<div class="sub">Passa a un'altra casata</div><p class="mut">Si può cambiare una volta per stagione; i punti già fatti restano a ${esc(my.nome)}.</p><div class="chips">${K.filter(k=>k.id!==my.id).map(k=>`<button class="chip hchip" style="--c:${esc(k.colore)}" data-so="house" data-a="${esc(amb)}" data-h="${esc(k.id)}"><span aria-hidden="true">${esc(k.simbolo)}</span> ${esc(k.nome)}</button>`).join('')}<button class="chip" data-so="chg" data-a="${esc(amb)}">Annulla</button></div>`;
}
// v0.199.0: casate dell'ente (le gestiscono referente e amministratori): solo totali, nessun nome
/**
 * @param {Object} fl dati della Flotta con mondo dell'ente.
 * @returns {string} HTML delle casate dell'ente (solo totali) e della stagione.
 */
function housesEnteHtml(fl){
 const W=fl.mondo,pid=FL.pid(),Rf=FL.FR();
 if(W.pid!==pid)return card('Casate','','<p class="mut">⏳ Aggiorno le casate della galassia aperta…</p>');
 const K=(W.casate||[]).map((k,i)=>({...k,ordine:i})),my=K.find(k=>k.id===W.casata),nome=esc(W.nome||'il tuo ente');
 if(!K.length)return card('Casate di '+nome,'',`<p class="mut">${nome} non ha ancora casate. Quando il referente le crea entri in una casata da solo, e da quel giorno i tuoi punti vanno a lei.</p>`);
 const sn=FL.seasonNow(),rows=rankOf(K,K.map(k=>({constellation_id:k.id,punti:k.punti,membri_attivi:k.attivi}))),top=Math.max(1,...rows.map(r=>r.p)),hr=hrowOf(my?.id);
 const mine=my?`<div class="card house" style="--c:${esc(my.colore)}"><div class="hhead"><span class="hsym" aria-hidden="true">${esc(my.simbolo)}</span><div><div class="kick">La tua casata · ${nome}</div><h3>${esc(my.nome)}</h3><p class="mut">${fmt(my.membri)} ${my.membri===1?'membro':'membri'}</p></div></div>
  <div class="hnums"><div><b>${FL.todayPoints(pid)}</b><small>punti oggi in questa galassia (al massimo ${Rf.tetto_giorno})</small></div><div><b>${fmt(FL.seasonPoints(pid))}</b><small>tuoi punti in questa stagione</small></div></div>
  <p class="mut">La casata la decidono il referente e gli amministratori dell'ente.</p></div>`:card('La tua casata','','<p class="mut">Casata non ancora assegnata: serve la connessione.</p>');
 const season=card(esc(seasonTitle()),'',`<p class="mut">Finisce il ${esc(dayTxt(sn.fine))}: vince la casata di ${nome} con più punti. Contano i punti di tutte le galassie dell'ente.</p>`+rows.map((r,i)=>hr(r,i,top)).join(''));
 return mine+season;
}
/**
 * @param {Object} fl dati della Flotta (con il file delle casate su due livelli).
 * @returns {string} HTML di casata grande, stagione, casata della galassia aperta con il suo campionato e albo delle stagioni.
 */
function houses2Html(fl){
 const f=FL.F(),Rf=FL.FR(),pid=FL.pid(),M=ofAmb(fl,'app'),my=M.find(k=>k.id===FL.myCasata('app'));
 if(!my)return card('La tua casata','','<p class="mut">Casata non ancora assegnata: serve la connessione.</p>');
 const sn=FL.seasonNow(),nextTxt=dayTxt(nextDay(sn.fine)),lastTxt=dayTxt(sn.fine);
 const pl=S.set&&S.set.pianeta,opts=planetOptions(pl,'Nessuno'),mon='questa stagione';
 const mine=`<div class="card house" style="--c:${esc(my.colore)}"><div class="hhead"><span class="hsym" aria-hidden="true">${esc(my.simbolo)}</span><div><div class="kick">La tua casata grande</div><h3>${esc(my.nome)}</h3><p class="mut">${fmt(my.membri)} ${my.membri===1?'membro':'membri'} · raccoglie i punti di tutte le galassie</p></div></div>${G.houseTop(my)}${tabelloneHtml(my.id)}
  <div class="hnums"><div><b>${FL.todayPoints()}</b><small>punti oggi (al massimo ${Rf.tetto_giorno} per percorso)</small></div><div><b>${fmt(FL.seasonPoints())}</b><small>tuoi punti in ${mon}</small></div></div>
  ${opts?`<label class="fl" for="sopl">Pianeta che stai studiando</label><select id="sopl" class="soq" data-so="pl">${opts}</select><p class="mut">Lì i tuoi punti valgono doppio; il tetto di ${Rf.tetto_giorno} al giorno resta.</p>`:''}
  ${changeHtml(M,my,'app',nextTxt)}</div>`;
 const rows=rankOf(M,scOf(fl,'app')),top=Math.max(1,...rows.map(r=>r.p)),hr=hrowOf(my.id);
 const season=card(esc(seasonTitle()),'',`<p class="mut">Finisce il ${esc(lastTxt)}: vince la casata grande con più punti. Ogni XP di progresso di un membro vale un punto, al massimo ${Rf.tetto_giorno} al giorno a testa in ogni galassia.</p>`+
  rows.map((r,i)=>hr(r,i,top)).join('')+(FL.galOff()?'<p class="note">Per ora ci sono solo le casate grandi: ogni punto, in qualunque galassia, va alla tua casata grande.</p>':'<p class="note">Ogni punto vale due volte: per la tua casata grande e per la casata della galassia in cui lo fai.</p>'));
 // casata del percorso aperto
 const PK=ofAmb(fl,pid),pm=PK.find(k=>k.id===FL.myCasata(pid));let camp='';
 if(FL.galOff())camp=''; // v0.206.0: per ora solo le casate grandi
 else if(!PK.length)camp=card('Casata della galassia','',`<p class="mut">La galassia ${esc(pname(pid))} non ha ancora casate sue: i punti che fai qui vanno alla tua casata grande.</p>`);
 else if(!pm)camp=card('Casata della galassia','',`<p class="mut">Casata della galassia ${esc(pname(pid))} non ancora assegnata: serve la connessione.</p>`);
 else{const pr=rankOf(PK,scOf(fl,pid)),pt=Math.max(1,...pr.map(r=>r.p)),hp=hrowOf(pm.id);
  camp=`<div class="card house" style="--c:${esc(pm.colore)}"><div class="hhead"><span class="hsym" aria-hidden="true">${esc(pm.simbolo)}</span><div><div class="kick">Casata della galassia · ${esc(pname(pid))}</div><h3>${esc(pm.nome)}</h3><p class="mut">${fmt(pm.membri)} ${pm.membri===1?'membro':'membri'}</p></div></div>${G.houseTop(pm)}${tabelloneHtml(pm.id)}
   <div class="hnums"><div><b>${FL.todayPoints(pid)}</b><small>punti oggi in questa galassia</small></div><div><b>${fmt(FL.seasonPoints(pid))}</b><small>tuoi punti in ${mon}</small></div></div>
   <div class="sub">Campionato della galassia</div>${pr.map((r,i)=>hp(r,i,pt)).join('')}
   ${changeHtml(PK,pm,pid,nextTxt)}</div>`;}
 const kn=id=>fl.k.find(k=>k.id===id);
 const albo=fl.ss.length?card('Albo delle stagioni','',`<ul class="albo">${fl.ss.map(s=>{const w=kn(s.vincitore),pts=(s.classifica||[]).find(x=>x.casata===s.vincitore)?.punti,pw=kn(s.percorsi?.[pid]?.vincitore);
  return `<li><span>${esc(seasonName(s.stagione,s))}</span><b>${w?`🏆 <span aria-hidden="true">${esc(w.simbolo)}</span> ${esc(w.nome)}${pts!=null?` · ${fmt(pts)} punti`:''}`:'nessun punto'}</b>${pw?`<small class="mut">${esc(pname(pid))}: <span aria-hidden="true">${esc(pw.simbolo)}</span> ${esc(pw.nome)}</small>`:''}</li>`;}).join('')}</ul>`):'';
 return G.missingNote()+mine+season+camp+albo;
}

/* ---------- riquadro Flotta nel Profilo (sezione 7 della specifica: costellazione ed equipaggio) ----------
   Dall'ultima copia della scheda Flotta (SO.fleet, in dextera-social: si vede anche offline) e dai conti del telefono (flotta.js). */
/**
 * Riquadro «Flotta» del Profilo, dall'ultima copia in SO (vale offline) e dai conti di flotta.js: casata e posizione, punti, casata
 * della galassia, equipaggi con l'obiettivo; pulsanti data-pf="flotta" per aprire la scheda.
 * @returns {string} HTML ('' senza server configurato).
 */
export function fleetCard(){
 const kick='<div class="kick">Flotta</div>';
 if(!configured)return '';
 if(!A.user)return `<div class="card pfl">${kick}<h2>Casata ed equipaggi</h2><p class="mut">Con un account entri in una casata grande, in quella della tua galassia, e puoi unirti a un equipaggio di amici.</p></div>`;
 const fl=SO.fleet&&SO.fleet.uid===A.user.id?SO.fleet:null,f=FL.F(),my=fl?.k.find(k=>k.id===(fl.cx?FL.myCasata('app'):f.casata));
 const open=(v,t)=>`<button class="chip" data-pf="flotta" data-v="${v}">${t}</button>`;
 // v0.199.0: nel mondo di un ente la casata dell'ente
 const W=fl?.mondo;
 if(W&&/^ente-/.test(W.mondo||'')){const K=[...(W.casate||[])].sort((x,y)=>(+y.punti||0)-(+x.punti||0)),me=K.find(k=>k.id===W.casata),i=K.indexOf(me);
  return `<div class="card pfl">${kick}<h2>Casata · ${esc(W.nome||'ente')}</h2>${me?`<p class="pfpcas" style="--c:${esc(me.colore)}"><span aria-hidden="true">${esc(me.simbolo)}</span> <b>${esc(me.nome)}</b>${+me.punti?` · ${i+1}ª con ${fmt(me.punti)} punti`:''}</p>`:'<p class="mut">L\'ente non ha ancora casate.</p>'}<div class="chips">${open('houses','Casate')}${open('crews','Equipaggi')}</div></div>`;}
 if(!fl||!my)return `<div class="card pfl">${kick}<h2>Casata ed equipaggi</h2><p class="mut">${A.fleetMissing?'Casate ed equipaggi arrivano quando sul server c\'è il file della Flotta. Intanto i tuoi punti si contano su questo telefono.':'Apri la scheda Flotta con la connessione per vedere la tua casata.'}</p><div class="chips">${open('houses','🚀 Apri la Flotta')}</div></div>`;
 const sc=(fl.cx?scOf(fl,'app'):scTot(fl)).map(r=>({id:r.constellation_id,p:+r.punti||0})).sort((a,b)=>b.p-a.p),pos=sc.findIndex(r=>r.id===my.id),mp=sc.find(r=>r.id===my.id)?.p||0;
 // casata del percorso aperto (v0.93.0) e la sua posizione nel campionato del percorso
 const pid=FL.pid(),pm=fl.cx&&!FL.galOff()?fl.k.find(k=>k.id===FL.myCasata(pid)&&k.ambito===pid):null;
 const ps=pm?scOf(fl,pid).filter(r=>ofAmb(fl,pid).some(k=>k.id===r.constellation_id)).map(r=>({id:r.constellation_id,p:+r.punti||0})).sort((a,b)=>b.p-a.p):[],ppos=pm?ps.findIndex(r=>r.id===pm.id):-1;
 const pline=pm?`<p class="pfpcas" style="--c:${esc(pm.colore)}"><span aria-hidden="true">${esc(pm.simbolo)}</span> Casata della galassia ${esc(pname(pid))}: <b>${esc(pm.nome)}</b>${ppos>=0&&ps[ppos].p?` · ${ppos+1}ª`:''}</p>`:'';
 const E=FL.FR().equipaggio,w=FL.monday();
 const crews=myCrews(fl).map(c=>{const n=(c.membri_ids||[]).length,goal=n*E.per_membro,tot=c.settimana===w?c.contributi:0,pl=planetById(c.pianeta),role=c.capo===A.user.id?' · 👑 capo':c.vice===A.user.id?' · ⭐ vice':'';
  const ob=c.obiettivo||'settimana',T=SO.fleet?.trg?.[c.id],mine=T?.membri?.find(m=>m.user_id===A.user.id);
  if(ob==='traguardo')return `<li><b>${esc(c.nome)}</b> <small class="mut">${n} ${n===1?'membro':'membri'}${role}</small><small class="mut">Traguardo ${esc(c.meta_nome||'')}${mine?`: ${mine.accesi}/${T.tot} satelliti accesi`:''}</small></li>`;
  if(ob==='libero')return `<li><b>${esc(c.nome)}</b> <small class="mut">${n} ${n===1?'membro':'membri'}${role}</small><small class="mut">${n>=E.min?`${tot}/${goal} contributi su tutto · il tuo: ${FL.myContrib('tutti')}`:'Serve almeno un altro membro'}</small></li>`;
  const g=pl&&n>=E.min?`<div class="gbar" role="progressbar" aria-label="Obiettivo di ${esc(c.nome)}" aria-valuemin="0" aria-valuemax="${goal}" aria-valuenow="${Math.min(tot,goal)}"><i style="width:${(Math.min(1,tot/goal)*100).toFixed(1)}%"></i></div><small class="mut">${tot}/${goal} contributi su ${esc(pl.nome)}${tot>=goal?' · 🏅 obiettivo raggiunto':''} · il tuo: ${FL.myContrib(c.pianeta)}</small>`
   :`<small class="mut">${pl?'Serve almeno un altro membro':'Pianeta dell\'obiettivo da scegliere'}</small>`;
  return `<li><b>${esc(c.nome)}</b> <small class="mut">${n} ${n===1?'membro':'membri'}${role}</small>${g}</li>`;}).join('');
 return `<div class="card pfl">${kick}<div class="house pfhouse" style="--c:${esc(my.colore)}"><div class="hhead"><span class="hsym" aria-hidden="true">${esc(my.simbolo)}</span><div><div class="mut">${fl.cx?'La tua casata grande':'La tua casata'}</div><h2>${esc(my.nome)}</h2>
  <p class="mut">${mp?`${pos+1}ª nella stagione · ${fmt(mp)} punti`:'Stagione appena cominciata'}</p></div></div>
  <div class="hnums"><div><b>${FL.todayPoints()}</b><small>tuoi punti oggi</small></div><div><b>${fmt(FL.seasonPoints())}</b><small>tuoi punti in questa stagione</small></div></div>${pline}${fl.cx?G.profileLine(my.id):''}</div>
  <div class="sub">Equipaggi</div>${crews?`<ul class="pcrews">${crews}</ul>`:'<p class="mut">Non sei ancora in un equipaggio.</p>'}
  <div class="chips">${open('houses','🚀 Casate')}${open('crews','👥 Equipaggi')}</div>${SO.at?`<p class="note">Aggiornato ${esc(hm(fl.at||SO.at))}</p>`:''}</div>`;
}
// dal Profilo: con la rete rilegge la Flotta (al massimo ogni 10 minuti, anche se il tentativo non riesce), poi ridisegna
let ptry=0;
/**
 * @param {Function} [cb] chiamata dopo la rilettura (di solito il ridisegno del Profilo).
 * @returns {void} rilegge con loadSocial al massimo ogni 10 minuti (anche se il tentativo non riesce), solo con account e rete.
 */
export function refreshFleet(cb){if(!A.user||!online()||SO.loading||Date.now()-ptry<6e5||Date.now()-(SO.fleet?.at||0)<6e5)return;ptry=Date.now();loadSocial().then(cb,()=>{});}
// dal Profilo: apre la Flotta sulla vista scelta
/**
 * @param {string} v vista: friends, houses, crews o all (altro = houses). Effetti: SO, «dextera-social», apre la scheda Flotta.
 * @returns {void}
 */
export function openFleet(v){SO.tab=['friends','houses','crews','all'].includes(v)?v:'houses';SO.pick=null;SO.chg=false;SO.pk=null;keep();document.querySelector('body>nav button[data-t="soc"]')?.click();}

/* ---------- Equipaggi ---------- */
const who=(fl,id)=>fl.prof[id]?.username||'(senza nome)';
const KINDS=['ossa','reperi','muscoli','strutture'];
// strutture che si possono mettere in una sfida: quelle dei passi ossa, reperi, muscoli (corpo) e strutture (neurologia) del pianeta
/**
 * @param {Object} pl pianeta dell'equipaggio.
 * @returns {{k:string, n:string, sat:Object}[]} chiavi del percorso (con nome e satellite) usabili in una sfida: passi ossa, reperi,
 * muscoli e strutture.
 */
function chKeys(pl){
 const out=[],seen=new Set();if(!P.ready())return out;
 for(const sat of P.satelliti(pl,P.corsoOf(pl)))for(const k of P.satKeys(sat)){
  const e=P.revEntry(k);if(!e||seen.has(k)||!KINDS.includes(e.ps.tipo))continue;seen.add(k);
  let n;try{n=structName(e.sid);}catch(x){continue;}out.push({k,n,sat});
 }
 return out;
}
/**
 * @param {Object} fl dati della Flotta.
 * @returns {string} HTML della vista Equipaggi: equipaggi della galassia aperta, moduli «Crea» ed «Entra con il codice».
 */
function crewsHtml(fl){
 const E=FL.FR().equipaggio,full=fl.crews.length>=E.max_per_persona,off=online()?'':' disabled';
 const mc=myCrews(fl),oth=fl.crews.length-mc.length;
 const list=mc.map(c=>crewHtml(fl,c)).join(''),onote=oth?`<p class="note">Altri ${oth===1?'1 equipaggio':oth+' equipaggi'} in altre galassie: li vedi aprendo quella galassia.</p>`:FL.crewsApp()&&!inEnte(fl)?'<p class="note">Gli equipaggi sono di tutta Dextera: ci entra chiunque abbia il codice, in qualunque galassia studi.</p>':'';
 const mk=full?'':card('Nuovo equipaggio','Crea un equipaggio',`<form data-so="mk" class="sofm"><label class="fl" for="sonm">Nome</label><input id="sonm" name="nome" class="soq" minlength="3" maxlength="30" required autocomplete="off" placeholder="Per esempio: Ossa rotte">
  ${FL.crewsApp()?`<label class="fl" for="soob">Obiettivo</label><select id="soob" name="obiettivo" class="soq">${Object.entries(OBI).map(([k,v])=>`<option value="${k}">${esc(v)}</option>`).join('')}</select>
  <label class="fl" for="sotg">Traguardo (solo per «superare insieme un traguardo»)</label><select id="sotg" name="traguardo" class="soq">${targetOptions()}</select>
  <p class="mut">Il traguardo si sceglie nella galassia aperta: per un traguardo di un'altra galassia apri prima quella.</p>`:''}
  <label class="fl" for="sompl">${FL.crewsApp()?'Pianeta (obiettivo della settimana e sfide)':'Pianeta dell\'obiettivo'}</label><select id="sompl" name="pianeta" class="soq">${planetOptions('','Lo scegliete dopo')}</select>
  <button class="btn"${off}>Crea</button></form><p class="mut">Da ${E.min} a ${E.max} persone: dopo averlo creato condividi il codice d'invito.</p>`);
 const join=full?`<p class="note">Sei già in ${E.max_per_persona} equipaggi: è il massimo. Per entrare in un altro esci da uno.</p>`:card('Hai un codice?','Entra in un equipaggio',`<form data-so="join" class="sofm"><label class="fl" for="socd">Codice d'invito (6 caratteri)</label><input id="socd" name="codice" class="soq code" maxlength="6" minlength="6" required autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC234"><button class="btn"${off}>Entra</button></form>`);
 return (list||card('Equipaggi','',`<p class="mut">Non sei ancora in un equipaggio. ${FL.crewsApp()?'Un equipaggio è un piccolo gruppo di amici con un obiettivo: studiare insieme un pianeta ogni settimana, superare insieme un pianeta, un sistema o una galassia, oppure studiare ognuno quello che vuole contando tutto.':'Un equipaggio è un piccolo gruppo di amici con un obiettivo della settimana su un pianeta: ognuno contribuisce con le strutture che porta a maestria 2 o che ripassa in tempo.'}</p>`))+onote+mk+join;
}
/**
 * @param {Object} fl dati della Flotta.
 * @param {Object} c equipaggio.
 * @returns {string} HTML del riquadro dell'equipaggio: tabellone, obiettivo o traguardo, pianeta, codice d'invito, sfide, membri
 * (azioni del capo), uscita.
 */
function crewHtml(fl,c){
 const me=A.user.id,capo=c.capo===me,vice=c.vice===me,ids=c.membri_ids||[],n=ids.length,E=FL.FR().equipaggio,goal=n*E.per_membro,w=FL.monday();
 const tot=c.settimana===w?c.contributi:0,pl=planetById(c.pianeta),mineN=c.pianeta?FL.myContrib(c.pianeta):0;
 const ord=[c.capo,c.vice,...ids.filter(x=>x!==c.capo&&x!==c.vice)].filter(x=>x&&ids.includes(x));
 const members=ord.map(id=>{const p=fl.prof[id]||{},tag=id===c.capo?'<span class="tag">👑 Capo</span>':id===c.vice?'<span class="tag">⭐ Vice</span>':'';
  const acts=capo&&id!==me?(n>=3?`<button class="chip" data-so="vice" data-id="${esc(c.id)}" data-u="${esc(id===c.vice?'':id)}">${id===c.vice?'Togli vice':'Fai vice'}</button>`:'')+`<button class="chip" data-so="kick" data-id="${esc(c.id)}" data-u="${esc(id)}" data-n="${esc(p.username||'')}">Togli</button>`:'';
  return `<div class="lb">${av(p.avatar,p.username)}<span class="nm">${esc(p.username||'(senza nome)')}${id===me?' <small>(tu)</small>':''}</span>${tag}<span class="pb">${acts}</span></div>`;}).join('');
 const canPl=capo||vice,plSel=canPl?`<label class="fl" for="cpl-${esc(c.id)}">Pianeta dell'obiettivo</label><select id="cpl-${esc(c.id)}" class="soq" data-so="cpl" data-id="${esc(c.id)}">${planetOptions(c.pianeta||'',c.pianeta?'Nessuno':'Scegli un pianeta')}</select>`:'';
 const obSel=canPl&&FL.crewsApp()&&(c.obiettivo||'settimana')!=='traguardo'?`<label class="fl" for="cob-${esc(c.id)}">Obiettivo</label><select id="cob-${esc(c.id)}" class="soq" data-so="cob" data-id="${esc(c.id)}">${['settimana','libero'].map(k=>`<option value="${k}"${(c.obiettivo||'settimana')===k?' selected':''}>${esc(OBI[k])}</option>`).join('')}</select>`:'';
 let goalH;const ob=c.obiettivo||'settimana',T=fl.trg?.[c.id];
 if(ob==='traguardo'){const tot2=T?.tot||(c.meta_sat||[]).length,M=T?.membri||[],all=M.length&&tot2&&M.every(m=>m.accesi>=tot2);
  goalH=`<div class="goal"><p>Traguardo: superare insieme ${c.meta_tipo==='galassia'?'la galassia':c.meta_tipo==='sistema'?'il sistema':'il pianeta'} <b>${esc(c.meta_nome||c.meta_id||'')}</b>${c.meta_percorso&&c.meta_percorso!==FL.pid()?` <small class="mut">(galassia ${esc(pname(c.meta_percorso))})</small>`:''}</p>
   ${M.map(m=>`<div class="lb"><span class="nm">${esc(who(fl,m.user_id))}${m.user_id===me?' <small>(tu)</small>':''}</span><span class="pb"><small>${m.accesi}/${tot2} satelliti accesi</small></span></div><div class="gbar" role="progressbar" aria-label="Traguardo di ${esc(who(fl,m.user_id))}" aria-valuemin="0" aria-valuemax="${tot2}" aria-valuenow="${m.accesi}"><i style="width:${(tot2?Math.min(1,m.accesi/tot2)*100:0).toFixed(1)}%"></i></div>`).join('')||'<p class="mut">Avanzamento non disponibile senza connessione.</p>'}
   ${all?'<p class="party">🏁 Traguardo superato da tutto l\'equipaggio!</p>':'<p class="mut">Un satellite conta quando lo accendi (tutti i suoi passi fatti). Il traguardo è superato quando ognuno ha acceso tutti i satelliti.</p>'}</div>`;}
 else if(ob==='libero'){const pct=goal?Math.min(1,tot/goal):0;
  goalH=n<E.min?`<p class="mut">Serve almeno un altro membro: condividi il codice d'invito. Obiettivo su tutto ciò che studiate.</p>`:`<div class="goal"><p><b>${tot}/${goal}</b> contributi questa settimana, su tutto ciò che studiate</p><div class="gbar" role="progressbar" aria-label="Obiettivo dell'equipaggio" aria-valuemin="0" aria-valuemax="${goal}" aria-valuenow="${Math.min(tot,goal)}"><i style="width:${(pct*100).toFixed(1)}%"></i></div>
   ${tot>=goal?`<p class="party">🏅 Obiettivo raggiunto: +${E.xp} XP a testa.</p>`:''}<p class="mut">${E.per_membro} contributi per membro. Il tuo contributo: <b>${FL.myContrib('tutti')}</b> (lo vedi solo tu). Un contributo è una struttura, di qualunque galassia, che porti a maestria 2 o che ripassi in tempo. Si azzera lunedì.</p></div>`;}
 else if(!pl)goalH=`<p class="mut">${canPl?'Scegli il pianeta dell\'obiettivo della settimana.':'Il capo o il vice scelgono il pianeta dell\'obiettivo.'}</p>`;
 else if(n<E.min)goalH=`<p class="mut">Serve almeno un altro membro: condividi il codice d'invito. Obiettivo su <b>${esc(pl.nome)}</b>.</p>`;
 else{const pct=Math.min(1,tot/goal),done=tot>=goal;
  goalH=`<div class="goal"><p><b>${tot}/${goal}</b> contributi su <b>${esc(pl.nome)}</b> questa settimana</p><div class="gbar" role="progressbar" aria-label="Obiettivo dell'equipaggio" aria-valuemin="0" aria-valuemax="${goal}" aria-valuenow="${Math.min(tot,goal)}"><i style="width:${(pct*100).toFixed(1)}%"></i></div>
   ${done?`<p class="party">🏅 Obiettivo raggiunto: +${E.xp} XP a testa.</p>`:''}<p class="mut">${E.per_membro} contributi per membro. Il tuo contributo: <b>${mineN}</b> (lo vedi solo tu). Un contributo è una struttura di ${esc(pl.nome)} che porti a maestria 2 o che ripassi in tempo. Si azzera lunedì.</p></div>`;}
 const share=typeof navigator!=='undefined'&&navigator.share?`<button class="chip" data-so="share" data-c="${esc(c.codice)}" data-n="${esc(c.nome)}">Condividi</button>`:'';
 const code=`<div class="ccode"><span class="mut">Codice d'invito</span><b class="code" aria-label="Codice d'invito: ${esc(c.codice.split('').join(' '))}">${esc(c.codice)}</b><button class="chip" data-so="copy" data-c="${esc(c.codice)}">Copia</button>${share}</div>`;
 return `<div class="card crew"><div class="kick">Equipaggio · ${n} ${n===1?'membro':'membri'}</div><h3>${esc(c.nome)}</h3>${G.crewTop(c)}${tabelloneHtml(null,c.id)}${code}
  <div class="sub sgoal">${ob==='traguardo'?'Traguardo':'Obiettivo della settimana'}</div>${goalH}${ob==='settimana'?plSel:''}${obSel}${ob!=='settimana'?plSel.replace('Pianeta dell\'obiettivo','Pianeta delle sfide'):''}
  <div class="sub ssfi">Sfide</div>${SO.pk===c.id?pickerHtml(c,pl):challengesHtml(fl,c,pl,n)}
  <div class="sub smem">Membri</div>${members}
  <div class="chips cfoot"><button class="chip" data-so="leave" data-id="${esc(c.id)}" data-n="${esc(c.nome)}">Esci dall'equipaggio</button></div></div>`;
}
/**
 * @param {Object} fl dati della Flotta.
 * @param {Object} c equipaggio.
 * @param {Object|null} pl pianeta dell'equipaggio.
 * @param {number} n numero dei membri.
 * @returns {string} HTML delle sfide delle ultime due settimane (nomi delle strutture solo dopo aver risposto) e «Nuova sfida».
 */
function challengesHtml(fl,c,pl,n){
 const me=A.user.id,chs=fl.ch.filter(x=>x.crew_id===c.id);
 const list=chs.map(ch=>{
  const ans=fl.ans.filter(a=>a.challenge_id===ch.id),my=ans.find(a=>a.user_id===me)?.giuste??SO.done[ch.id],mine=ch.autore===me,seen=mine||my!=null;
  const res=ans.filter(a=>a.user_id!==me).map(a=>`${esc(who(fl,a.user_id))} ${a.giuste}/5`).join(' · ');
  const names=seen?ch.strutture.map(k=>{const e=P.revEntry(k);try{return e?structName(e.sid):k;}catch(x){return k;}}).map(esc).join(', '):'';
  const when=new Date(ch.creata_il).toLocaleDateString('it',{day:'numeric',month:'short'}),chpl=planetById(ch.pianeta);
  return `<div class="chl"><p><b>${mine?'La tua sfida':'Sfida di '+esc(who(fl,ch.autore))}</b> <small class="mut">${esc(when)}${chpl?' · '+esc(chpl.nome):''}</small></p>`+
   (seen?`<p class="mut">${names}</p>`:'')+
   (mine?`<p class="mut">${res?'Risultati: '+res:'Nessuna risposta per ora.'}</p>`:my!=null?`<p>Hai fatto <b>${my}/5</b>${res?` · <span class="mut">${res}</span>`:''}</p>`:`<button class="chip on" data-so="play" data-id="${esc(ch.id)}">🎯 Rispondi alla sfida</button>`)+'</div>';}).join('');
 const can=pl&&n>=2;
 return (list||'<p class="mut">Nessuna sfida nelle ultime due settimane.</p>')+(can?`<button class="chip" data-so="pk" data-id="${esc(c.id)}"${online()?'':' disabled'}>🎯 Lancia una sfida</button><p class="mut">Scegli 5 strutture di ${esc(pl.nome)}: gli altri membri rispondono una volta sola.</p>`:'');
}
/**
 * @param {Object} c equipaggio.
 * @param {Object} pl pianeta.
 * @returns {string} HTML della scelta delle strutture della sfida (SO.sel, al massimo regole flotta.sfida.strutture).
 */
function pickerHtml(c,pl){
 const L=chKeys(pl),by=new Map(),N=FL.FR().sfida.strutture;
 for(const x of L){if(!by.has(x.sat))by.set(x.sat,[]);by.get(x.sat).push(x);}
 const full=SO.sel.length>=N;
 return `<fieldset class="pick5"><legend>Scegli ${N} strutture di ${esc(pl.nome)} · <span id="pkn" aria-live="polite">${SO.sel.length}/${N}</span></legend>`+
  [...by].map(([sat,xs],i)=>`<details${i===0?' open':''}><summary>${esc(sat.nome)}</summary>${xs.map(x=>{const on=SO.sel.includes(x.k);
   return `<label class="pk"><input type="checkbox" data-so="ck" value="${esc(x.k)}"${on?' checked':''}${full&&!on?' disabled':''}> ${esc(x.n)}</label>`;}).join('')}</details>`).join('')+
  `</fieldset><div class="chips"><button class="btn" data-so="launch" data-id="${esc(c.id)}"${SO.sel.length===N?'':' disabled'}>Lancia la sfida</button><button class="btn alt" data-so="pkx">Annulla</button></div>`;
}

/* ---------- azioni ---------- */
let qTimer=null;
/**
 * Cerca giocatori per nome utente (public_profiles, ilike con % e _ protetti, esclusa la persona) e scrive i risultati in #sres.
 * Sotto i 2 caratteri svuota; scarta la risposta se nel frattempo il testo è cambiato.
 * @param {string} q testo cercato.
 * @returns {Promise<void>}
 */
async function search(q){
 SO.q=q;q=q.trim();
 if(q.length<2){SO.found=null;$('sres')&&($('sres').innerHTML='');return;}
 const like='%'+q.replace(/[\\%_]/g,'\\$&')+'%';
 const {data,error}=await A.sb.from('public_profiles').select('id,username,avatar').ilike('username',like).neq('id',A.user.id).order('username').limit(10);
 if(SO.q.trim()!==q)return; // nel frattempo si è scritto altro
 SO.found=error?[]:data.filter(p=>p.username);
 if($('sres'))$('sres').innerHTML=resHtml();
}
// messaggi per gli errori del server (hint dei trigger in 20261123090000_dextera_flotta.sql)
/**
 * Messaggi per gli hint del server della Flotta (trigger del file 20261123090000_dextera_flotta.sql).
 * @type {Object<string,string>}
 */
const HINTS={dextera_codice:'Codice non valido: controllalo e riprova.',dextera_gia:'Sei già in questo equipaggio.',dextera_pieno:'Questo equipaggio è al completo (10 membri).',
 dextera_max_equipaggi:'Sei già in 3 equipaggi: è il massimo.',dextera_cambio:'Hai già cambiato casata in questa stagione.',dextera_bloccata:'La tua casata l\'ha decisa l\'amministratore: per ora non si cambia.',dextera_ambito:'Questa casata è di un\'altra galassia.',dextera_vice:'Il vice deve essere un membro (e servono almeno 3 membri).',
 dextera_capo:'Solo il capo nomina il vice.',dextera_sfide:'Troppe sfide oggi in questo equipaggio: riprova domani.'};
/**
 * Esegue un'azione sul server e la conferma: senza rete toast; errore tradotto con HINTS (o doppione 23505, file mancante); poi
 * rilegge tutto con loadSocial e aggiorna i risultati della ricerca.
 * @param {Function} f restituisce la promessa di supabase-js ({error}).
 * @param {string} [okMsg] toast in caso di successo.
 * @returns {Promise<boolean>} true se riuscita.
 */
async function act(f,okMsg){
 if(!online()){toast('Serve la connessione.');return false;}
 let ok=true;
 try{const {error}=await f();if(error)throw error;if(okMsg)toast(okMsg);}
 catch(e){ok=false;const h=Object.keys(HINTS).find(k=>((e.hint||'')+(e.message||'')).includes(k));
  toast(h?HINTS[h]:e.code==='23505'?'Siete già amici o c\'è già una richiesta tra voi.':FL.missing(e)?'Sul server manca il file della Flotta.':'Non riuscito: riprova tra poco.');}
 await loadSocial();if(SO.found&&$('sres'))$('sres').innerHTML=resHtml();
 return ok;
}
// una sfida si gioca nella scheda Palestra, con la figura del suo corso; alla fine il risultato va in coda (flotta.js) e si torna qui
/**
 * Avvia una sfida d'equipaggio nella scheda Palestra con la figura del suo corso (NAV.useMod, startChallenge). Alla fine il risultato
 * (0–5) va in coda in FL.F().ans e in SO.done, con «dextera-social» e save(); «Indietro» torna alla Flotta.
 * @param {string} id id della sfida.
 * @returns {void}
 */
function play(id){
 const fl=SO.fleet,ch=fl&&fl.ch.find(x=>x.id===id);if(!ch||!P.ready())return;
 const slots=P.slotsOf(ch.strutture);
 if(!slots.length){toast('Le strutture di questa sfida non ci sono in questa versione dell\'app: aggiornala e riprova.');return;}
 const mod=P.isNeuro(slots[0].sid)?'cervello':P.isTor(slots[0].sid)?P.torMod(slots[0].sid):'corpo';
 if(app.MOD.id!==mod&&NAV.useMod)NAV.useMod(mod);
 const ok=startChallenge(slots,{label:'di '+who(fl,ch.autore),back:()=>NAV.setTab&&NAV.setTab('soc'),
  done:(g)=>{g=Math.max(0,Math.min(5,g|0));FL.F().ans.push({challenge_id:id,giuste:g});SO.done[id]=g;keep();save();}});
 if(ok&&NAV.setTab)NAV.setTab('play');
}
// copertina caricata di un amico (solo con il file dei gruppi; resta in memoria finché la scheda è aperta)
/**
 * Scarica la copertina caricata di un amico (dextera_profili.copertina_img) in SO.cimg, solo con il file dei gruppi; ridisegna se la sua
 * scheda è aperta.
 * @param {string} id id dell'amico.
 * @returns {Promise<void>}
 */
async function coverOf(id){
 if(!A.sb||!online()||G.GR.ok!==true||id in SO.cimg)return;
 const {data,error}=await A.sb.from('dextera_profili').select('copertina_img').eq('user_id',id).maybeSingle();
 if(error)return;SO.cimg[id]=data?.copertina_img||'';if(SO.card===id)renderSocial();
}
/**
 * @param {string} t codice da copiare negli appunti (toast con il codice anche se la copia non riesce).
 * @returns {Promise<void>}
 */
async function copy(t){try{await navigator.clipboard.writeText(t);toast('Codice copiato: '+t);}catch(e){toast('Codice: '+t);}}
// gli id finiscono in un filtro di PostgREST: si accettano solo UUID, così un valore manomesso non cambia il filtro
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/**
 * @param {string} a UUID.
 * @param {string} b UUID.
 * @returns {string} filtro .or() di PostgREST per l'amicizia tra a e b (i chiamanti controllano gli UUID).
 */
const pair=(a,b)=>`and(user_id.eq.${a},friend_id.eq.${b}),and(user_id.eq.${b},friend_id.eq.${a})`;
const PLID=/^[a-z0-9-]{1,40}$/;
/**
 * Collega gli eventi della scheda Flotta al pannello (attivi solo con app.tab==='soc' e un account): clic (data-so: viste, amicizie su
 * friendships, casate su constellation_members o dextera_casate, equipaggi su crews e crew_members, sfide su crew_challenges, copia
 * e condivisione del codice, segnalazione della copertina), tastiera sulle righe di classifica, cambi (pianeta in S.set con save(),
 * pianeta e obiettivo dell'equipaggio, strutture della sfida), invii dei moduli (crea equipaggio, entra con il codice) e ricerca con
 * attesa. Gli id dei dataset si accettano solo se sono UUID.
 * @param {HTMLElement} panel #panel.
 * @returns {void}
 */
export function wireSocial(panel){
 panel.addEventListener('click',e=>{
  if(app.tab!=='soc')return;
  const b=e.target.closest('[data-so]');if(!b||!A.user||b.tagName==='SELECT'||b.tagName==='INPUT'||b.tagName==='FORM')return;
  const k=b.dataset.so,id=b.dataset.id,u=b.dataset.u,uid=A.user.id,sb=A.sb;
  if(id!==undefined&&!UUID.test(id))return;
  if(u!==undefined&&u!==''&&!UUID.test(u))return;
  if(k==='tab'){SO.tab=b.dataset.v;SO.pick=null;SO.chg=false;SO.pk=null;keep();renderSocial();loadSocial();}
  else if(k==='pick'){SO.pick=SO.pick===id?null:id;renderSocial();}
  else if(k==='card'){SO.card=SO.card===id?null:id;renderSocial();panel.querySelector(`[data-so=card][data-id="${id}"]`)?.focus();if(SO.card)coverOf(id);}
  else if(k==='crep')G.report('copertina',{u:id}).then(r=>{if(r==='nascosto'){delete SO.cimg[id];renderSocial();}});
  else if(k==='ask')act(()=>sb.from('friendships').insert({user_id:uid,friend_id:id}),'Richiesta inviata.');
  else if(k==='acc')act(()=>sb.from('friendships').update({status:'accepted'}).eq('user_id',id).eq('friend_id',uid),'Ora siete amici.');
  else if(k==='del')act(()=>sb.from('friendships').delete().or(pair(uid,id)));
  else if(k==='rm'&&confirm(`Togliere ${b.dataset.n} dagli amici?`))act(()=>sb.from('friendships').delete().or(pair(uid,id)),'Amicizia tolta.');
  // casate
  else if(k==='chg'){const a=b.dataset.a||'base';SO.chg=SO.chg===a||SO.chg===true?false:(SO.fleet?.cx?a:true);renderSocial();}
  else if(k==='house'){const a=SO.fleet?.cx&&b.dataset.a||'base',h=SO.fleet?.k.find(x=>x.id===b.dataset.h&&(!SO.fleet.cx||(x.ambito||'base')===a));if(!h)return;
   if(confirm(`Passare a ${h.nome}? Si può cambiare una volta per stagione; i punti già fatti restano alla casata di prima.`)){SO.chg=false;
    const q=a==='base'?()=>sb.from('constellation_members').update({constellation_id:h.id}).eq('user_id',uid)
     :()=>sb.from('dextera_casate').update({constellation_id:h.id}).eq('user_id',uid).eq('ambito',a);
    act(q,'Ora sei in '+h.nome+'!').then(()=>A.sb&&(a==='base'?FL.ensureCasata(A.sb,uid):FL.ensureCasate(A.sb,uid)).then(redraw,()=>{}));}}
  // equipaggi
  else if(k==='copy')copy(b.dataset.c);
  else if(k==='share')navigator.share({title:'Dextera',text:`Entra nel mio equipaggio «${b.dataset.n}» su Dextera: apri la scheda Flotta → Equipaggi e scrivi il codice ${b.dataset.c}`}).catch(()=>{});
  else if(k==='leave'&&confirm(`Uscire dall'equipaggio «${b.dataset.n}»?`))act(()=>sb.from('crew_members').delete().eq('crew_id',id).eq('user_id',uid),'Hai lasciato l\'equipaggio.');
  else if(k==='kick'&&u&&confirm(`Togliere ${b.dataset.n||'questo membro'} dall'equipaggio?`))act(()=>sb.from('crew_members').delete().eq('crew_id',id).eq('user_id',u),'Membro tolto.');
  else if(k==='vice')act(()=>sb.from('crews').update({vice:u||null}).eq('id',id),u?'Nuovo vice nominato.':'Vice tolto.');
  else if(k==='pk'){SO.pk=id;SO.sel=[];renderSocial();}
  else if(k==='pkx'){SO.pk=null;SO.sel=[];renderSocial();}
  else if(k==='launch'){const c=SO.fleet?.crews.find(x=>x.id===id),N=FL.FR().sfida.strutture;if(!c||SO.sel.length!==N)return;const st=SO.sel.slice();
   act(()=>sb.from('crew_challenges').insert({crew_id:id,pianeta:c.pianeta,strutture:st}),'Sfida lanciata: ora tocca agli altri.').then(ok=>{if(ok){SO.pk=null;SO.sel=[];redraw();}});}
  else if(k==='play')play(id);
 });
 panel.addEventListener('keydown',e=>{if(app.tab!=='soc'||(e.key!=='Enter'&&e.key!==' '))return;const r=e.target.closest('.lb[data-so="pick"]');if(r&&e.target===r){e.preventDefault();r.click();}});
 panel.addEventListener('change',e=>{
  if(app.tab!=='soc'||!A.user)return;const t=e.target,k=t.dataset&&t.dataset.so;
  if(k==='pl'){const v=PLID.test(t.value)?t.value:null;S.set={...(S.set||{}),pianeta:v,t:Date.now(),u:1};save();toast(v?`Da ora i punti di ${planetById(v)?.nome||v} valgono doppio.`:'Nessun pianeta scelto.');}
  else if(k==='cpl'){const v=PLID.test(t.value)?t.value:null;if(!UUID.test(t.dataset.id||''))return;act(()=>A.sb.from('crews').update({pianeta:v}).eq('id',t.dataset.id),'Pianeta dell\'obiettivo cambiato.');}
  else if(k==='cob'){const v=['settimana','libero'].includes(t.value)?t.value:null;if(!v||!UUID.test(t.dataset.id||''))return;act(()=>A.sb.from('crews').update({obiettivo:v}).eq('id',t.dataset.id),'Obiettivo dell\'equipaggio cambiato.');}
  else if(k==='ck'){
   const N=FL.FR().sfida.strutture;SO.sel=SO.sel.filter(x=>x!==t.value);if(t.checked&&SO.sel.length<N)SO.sel.push(t.value);else t.checked=SO.sel.includes(t.value);
   const full=SO.sel.length>=N;panel.querySelectorAll('input[data-so="ck"]').forEach(c=>{c.disabled=full&&!c.checked;});
   const n=$('pkn');if(n)n.textContent=SO.sel.length+'/'+N;const l=panel.querySelector('[data-so="launch"]');if(l)l.disabled=SO.sel.length!==N;
  }
 });
 panel.addEventListener('submit',e=>{
  if(app.tab!=='soc'||!A.user)return;const f=e.target.closest('form[data-so]');if(!f)return;e.preventDefault();
  if(f.dataset.so==='mk'){const nome=f.elements.nome.value.trim(),pl=PLID.test(f.elements.pianeta.value)?f.elements.pianeta.value:null;
   if(nome.length<3||nome.length>30){toast('Il nome va da 3 a 30 caratteri.');return;}
   let extra=FL.PX.ok?{percorso:FL.pid()}:{};
   if(FL.crewsApp()){const ob=Object.keys(OBI).includes(f.elements.obiettivo?.value)?f.elements.obiettivo.value:'settimana';extra={percorso:'app',obiettivo:ob};
    if(ob==='traguardo'){const tg=goalTargets().find(x=>x.v===f.elements.traguardo.value);if(!tg){toast('Scegli il traguardo da superare insieme.');return;}
     extra={...extra,meta_tipo:tg.tipo,meta_id:tg.id,meta_nome:tg.nome.slice(0,100),meta_percorso:FL.pid(),meta_sat:tg.sat};}
    if(ob==='settimana'&&!pl){toast('Scegli il pianeta da studiare insieme.');return;}}
   act(()=>A.sb.from('crews').insert({nome,pianeta:pl,...extra}),'Equipaggio creato: condividi il codice d\'invito.').then(ok=>{if(ok){SO.tab='crews';keep();}});}
  else if(f.dataset.so==='join'){const c=f.elements.codice.value.trim().toUpperCase();
   if(!/^[A-HJ-NP-Z2-9]{6}$/.test(c)){toast('Il codice ha 6 caratteri: lettere e numeri (senza 0, 1, I, O).');return;}
   act(()=>A.sb.from('crew_members').insert({user_id:A.user.id,codice:c}),'Ora fai parte dell\'equipaggio!');}
 });
 panel.addEventListener('input',e=>{if(app.tab!=='soc'||e.target.id!=='soq')return;const v=e.target.value;clearTimeout(qTimer);qTimer=setTimeout(()=>search(v),300);});
}
// dopo l'accesso: si scaricano subito le richieste (per il pallino sulla scheda); uscendo si toglie tutto
let lastUid=null;
/**
 * Da chiamare quando cambia l'account: con un account nuovo rilegge (loadSocial); uscendo svuota SO, «dextera-social» e i gruppi.
 * Ridisegna se la scheda è aperta.
 * @returns {void}
 */
export function socialAccountChanged(){
 const u=A.user&&A.user.id;
 if(u!==lastUid){lastUid=u;if(u&&A.sb)loadSocial();else navDot();}
 if(!u&&SO.uid){SO.all=[];SO.friends=[];SO.rel={fr:[],inc:[],out:[]};SO.uid=null;SO.fleet=null;SO.done={};SO.cimg={};keep();G.clearGruppi();}
 if(isOpen())renderSocial();
}
