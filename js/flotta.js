/* Flotta (fase 4, sezione 6 della specifica): conti fatti sul telefono, anche offline.
   - Punti della casata: ogni XP di progresso vale un punto, doppio se viene dal pianeta scelto (S.set.pianeta); al massimo
     300 punti al giorno (regole.json → flotta). S.fleet.days {'AAAA-MM-GG': {xp, raw, u}}: xp = XP di progresso del giorno
     (classifica della settimana tra amici), raw = punti prima del tetto; u = da inviare.
   - Contributi agli equipaggi: una struttura del percorso che arriva a maestria 2 (la prima volta: entra nel calendario del ripasso)
     o che viene ripassata in tempo vale un contributo per ogni pianeta in cui sta. S.fleet.wk {w: lunedì, pl: {pianeta: n}, u};
     la settimana prima resta in S.fleet.wkp finché non è inviata. Il contributo di ciascuno lo vede solo lui.
   - Casata (S.fleet.casata, cambiata = data dell'ultimo cambio), risposte alle sfide in coda (S.fleet.ans), premi d'equipaggio
     già dati (S.fleet.premi {'<equipaggio>:<lunedì>': 1}), pianeti degli equipaggi (S.fleet.crewPl {id: pianeta}).
   Si inviano con syncFlotta() (account.js); finché sul server manca il file SQL restano qui.
   - Stagioni vinte (badge «Vincitore di stagione», fase 5): S.fleet.vinte {'AAAA-MM': casata}, quando la casata vincitrice di una
     stagione chiusa (seasons.vincitore) ha ricevuto dei punti da questa persona in quel mese (fleet_days, casata decisa dal server).
   - Più percorsi (v0.92.0): ogni giorno ha anche p {'<percorso>': {xp, raw}}; il tetto di 300 punti vale per ogni percorso e sul server
     c'è una riga per giorno e percorso (fleet_days.percorso, file 20261126090000_dextera_percorsi.sql). Finché il file manca si invia
     solo il percorso base e gli altri restano da inviare. I giorni di prima (senza p) sono del percorso base.
   - Casate su due livelli (v0.93.0, file 20261127090000_dextera_casate.sql): casata grande dell'app (Nova, Pulsar, Quasar, Nebula,
     ambito 'app') e casata di ogni percorso (percorso completo: Osteon, Myon, Neuron, Cor in constellation_members, S.fleet.casata;
     gli altri percorsi in dextera_casate). Ogni punto vale per la casata del percorso e per la casata grande: le decide il server
     (fleet_days.constellation_id e macro_id). S.fleet.casate {ambito: {id, cambiata}}. Senza il file tutto resta come nella 0.92.
   - Tabellone (v0.103.0, file 20261208090000_dextera_tabellone.sql): i punti hanno un tipo (lezioni = XP di progresso; palestra = XP
     delle partite della Palestra, regole.json → flotta.punti.palestra; badge = flotta.punti.badge per ogni badge nuovo). Per giorno e
     percorso p[pid].t {tipo: punti prima del tetto} e xt (tutta l'esperienza del giorno, per «il migliore per XP»); xp resta solo
     quello di progresso (classifica della settimana tra amici). Ogni partita finita (queue.add) o badge è un'azione in S.fleet.az
     {id, quando, percorso, modo, cosa, xp, punti} con i punti presi da allora (S.fleet.cur); si inviano a dextera_azioni (7 giorni). */
import {app,S,onGame} from './state.js';

export const FR=()=>{const r=app.REGOLE?.flotta||{};return {tetto_giorno:300,pianeta_scelto:2,giorni:40,invio_giorni:34,...r,
 punti:{palestra:1,badge:25,...(r.punti||{})},
 equipaggio:{min:2,max:10,per_membro:6,xp:50,max_per_persona:3,...(r.equipaggio||{})},sfida:{strutture:5,giorni:14,...(r.sfida||{})}};};
export const F=()=>{const f=S.fleet||(S.fleet={});f.days||(f.days={});f.wk||(f.wk={w:'',pl:{}});f.premi||(f.premi={});f.ans||(f.ans=[]);f.crewPl||(f.crewPl={});return f;};

// date locali in formato ISO ('AAAA-MM-GG'), lunedì della settimana, stagione 'AAAA-MM'
const pad=n=>String(n).padStart(2,'0');
export const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
export const isoToday=()=>iso(new Date());
export const monday=(d=new Date())=>{const x=new Date(d.getFullYear(),d.getMonth(),d.getDate());x.setDate(x.getDate()-(x.getDay()+6)%7);return iso(x);};
// Stagioni (v0.118.0, file 20261210090000_dextera_gestionale2.sql): l'amministratore ne decide inizio e fine; i giorni senza una
// stagione decisa seguono il mese come prima. Copia dell'ultima lettura in dextera-stagione (dextera_stagione()): senza il file o
// senza rete vale il mese. id = 'AAAA-MM' se comincia il primo del mese, altrimenti 'AAAA-MM-GG'.
const SK='dextera-stagione';
export const STG={d:(()=>{try{return JSON.parse(localStorage.getItem(SK)||'null');}catch(e){return null;}})()};
const monthOf=ds=>{const [y,m]=ds.split('-').map(Number),a=ds.slice(0,7)+'-01',b=iso(new Date(y,m,0));return {id:ds.slice(0,7),inizio:a,fine:b,voto_apre:a,voto_chiude:ds.slice(0,7)+'-07',creata:false};};
// stagione che contiene il giorno ds ('AAAA-MM-GG'): una di quelle lette dal server, altrimenti il mese
export function seasonAt(ds){
 const d=STG.d;
 if(d)for(const x of [d.attuale,d.prossima,...(d.recenti||[])])if(x&&x.inizio&&x.inizio<=ds&&ds<=x.fine)return x;
 return monthOf(ds);
}
export const season=(d=new Date())=>seasonAt(iso(d)).id;
export const seasonNow=()=>seasonAt(isoToday());
// date di una stagione dal suo id (anche delle stagioni mensili di prima e di quelle chiuse lette dal server)
export function seasonById(id){
 const d=STG.d;
 if(d)for(const x of [d.attuale,d.prossima,...(d.recenti||[])])if(x&&x.id===id&&x.inizio)return x;
 return id&&id.length>7?seasonAt(id):monthOf((id||season())+'-01');
}
export async function loadSeason(sb){
 const {data,error}=await sb.rpc('dextera_stagione');
 if(error){if(/PGRST202|Could not find the function|schema cache|42883/i.test((error.message||'')+(error.code||''))){STG.d=null;try{localStorage.removeItem(SK);}catch(e){}return null;}throw error;}
 STG.d=data;try{localStorage.setItem(SK,JSON.stringify(data));}catch(e){}
 return data;
}
const back=n=>{const d=new Date();d.setDate(d.getDate()-n);return iso(d);};
export const points=x=>Math.min(FR().tetto_giorno,Math.round(x?.raw||0));
export const pid=()=>app.PERCORSO?.id||'base';
// conti di un giorno per percorso: {percorso: {xp, raw}} (giorni di prima: tutto al percorso base)
export const parts=x=>x?.p||{base:{xp:x?.xp||0,raw:x?.raw||0}};
// punti di un giorno: di un percorso, o di tutti (somma con il tetto per percorso)
export const dayPoints=(x,p)=>p?points(parts(x)[p]):Object.values(parts(x)).reduce((a,y)=>a+points(y),0);
// il file SQL dei percorsi c'è? (null = non ancora controllato). Si controlla con la tabella nuova, che arriva insieme alle colonne
export const PX={ok:null,at:0};
export const PX_SQL='supabase/migrations/20261126090000_dextera_percorsi.sql';
export const pxMissing=e=>/dextera_percorsi_xp|percorso|schema cache|does not exist|PGRST205|PGRST204|42P01|42703|42P10/i.test(((e&&e.message)||'')+((e&&e.code)||''));
export async function probePx(sb,force){
 if(PX.ok&&!force)return true;
 if(PX.ok===false&&!force&&Date.now()-PX.at<6e4)return false;
 const {error}=await sb.from('dextera_percorsi_xp').select('percorso').limit(1);
 if(error&&!pxMissing(error))throw error;
 PX.ok=!error;PX.at=Date.now();return PX.ok;
}

// punti guadagnati ora: tipo lezioni (XP di progresso; pls = pianeti da cui vengono, per il raddoppio del pianeta scelto), palestra, badge
export const TIPI_PUNTI=['lezioni','palestra','badge'];
const dayOf=()=>{const f=F(),d=isoToday(),x=f.days[d]||(f.days[d]={xp:0,raw:0});if(!x.p)x.p=parts(x);const y=x.p[pid()]||(x.p[pid()]={xp:0,raw:0});return [x,y];};
export function fleetGain(n,pls,tipo='lezioni'){
 if(!(n>0)||!TIPI_PUNTI.includes(tipo))return;
 const f=F(),[x,y]=dayOf(),pl=S.set&&S.set.pianeta;
 const mult=tipo==='lezioni'&&pl&&pls&&[...pls].includes(pl)?FR().pianeta_scelto:1;
 if(tipo==='lezioni'){x.xp+=n;y.xp+=n;}
 x.raw+=n*mult;y.raw+=n*mult;(y.t||(y.t={}))[tipo]=(y.t[tipo]||0)+n*mult;x.u=1;
 const c=f.cur||(f.cur={});c[tipo]=(c[tipo]||0)+n*mult;
 const old=back(FR().giorni);for(const k of Object.keys(f.days))if(k<old)delete f.days[k];
}
// tutta l'esperienza del giorno (anche quella che non dà punti): «il migliore per XP» del tabellone
export function fleetXp(n){if(!(n>0))return;const [x,y]=dayOf();y.xt=(y.xt||0)+n;x.u=1;}
/* ---------- cronologia delle azioni (tabellone) ---------- */
const AZ_DAYS=7,AZ_MAX=400;
const okId=v=>String(v||'').toLowerCase().replace(/[^a-z0-9._:-]+/g,'-').slice(0,80)||null;
const prune=()=>{const f=F(),lim=Date.now()-AZ_DAYS*864e5+36e5;f.az=(f.az||[]).filter(a=>Date.parse(a.quando)>lim).slice(-AZ_MAX);};
const pts=c=>{const o={};for(const k of TIPI_PUNTI)if(c&&c[k]>0)o[k]=Math.min(20000,Math.round(c[k]));return o;};
export function fleetAction(modo,cosa,xp){
 const f=F(),uid=crypto.randomUUID?crypto.randomUUID():'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(c^Math.random()*16>>c/4).toString(16));
 (f.az||(f.az=[])).push({id:uid,quando:new Date().toISOString(),percorso:pid(),modo:String(modo||'altro').toLowerCase().replace(/[^a-z0-9:-]+/g,'-').slice(0,40)||'altro',cosa:okId(cosa),
  xp:Math.max(0,Math.min(5000,Math.round(xp||0))),punti:pts(f.cur)});
 f.cur={};prune();
}
// partita finita (queue.add): le partite della Palestra danno anche i punti di tipo palestra (meno quelli di progresso già presi)
function onGameEnd(r){
 const f=F(),palestra=r.module!=='percorso'&&r.mode!=='sfida';
 if(palestra){const n=Math.round((r.xp||0)*FR().punti.palestra)-Math.round(f.cur?.lezioni||0);if(n>0)fleetGain(n,null,'palestra');}
 const L=app.L,cosa=r.module==='percorso'||r.mode==='zona'||r.mode==='sfida'?(L?.ps?.id||L?.sat?.id||L?.label||null):r.module;
 fleetAction((r.module==='3d'?'3d-':'')+r.mode,cosa,r.xp);
}
onGame(onGameEnd);
// badge nuovo: punti di tipo badge e un'azione nella cronologia
export function fleetBadge(id){fleetGain(FR().punti.badge,null,'badge');fleetAction('badge',id,0);}
// punti presi fuori da una partita (passi o satelliti segnati al salvataggio): un'azione «percorso» prima dell'invio
export function flushAction(){const c=F().cur;if(c&&Object.values(c).some(v=>v>0))fleetAction('percorso',null,0);}
// il file del tabellone c'è? (colonne tipi e xp_tutto di fleet_days)
export const TB={ok:null,at:0};
export const TB_SQL='supabase/migrations/20261208090000_dextera_tabellone.sql';
export async function probeTb(sb,force){
 if(TB.ok&&!force)return true;
 if(TB.ok===false&&!force&&Date.now()-TB.at<6e4)return false;
 const {error}=await sb.from('dextera_azioni').select('id').limit(1);
 if(error&&!pxMissing(error)&&!/dextera_azioni/i.test(error.message||''))throw error;
 TB.ok=!error;TB.at=Date.now();return TB.ok;
}
// settimana dei contributi: il lunedì riparte da zero (la settimana prima resta da inviare se non è partita)
function week(){
 const f=F(),w=monday();
 if(f.wk.w!==w){const prev=monday(new Date(Date.now()-7*864e5));f.wkp=f.wk.w===prev&&f.wk.u?f.wk:null;f.wk={w,pl:{}};}
 return f.wk;
}
export function fleetContrib(pls){
 if(!pls)return;const wk=week();let any=false;
 for(const p of pls){wk.pl[p]=(wk.pl[p]||0)+1;any=true;}
 if(any)wk.u=1;
}
export const myContrib=pl=>pl==='tutti'?Object.values(week().pl).reduce((a,b)=>a+b,0):week().pl[pl]||0;
// v0.206.0: casate delle galassie spente per ora (interruttore degli amministratori) ed equipaggi di tutta Dextera (file 20270124090000)
export const galOff=()=>F().galOff===true;
export const crewsApp=()=>F().confOk===true;
export async function loadConf(sb){
 const r=await sb.rpc('dextera_flotta_conf');
 const f=F();if(r.error||!r.data){f.confOk=false;f.galOff=false;}else{f.confOk=true;f.galOff=r.data.casate_galassie===false;}
 keep();return f.galOff;
}
// riepiloghi locali: punti di oggi e della stagione, XP di progresso della settimana
// p = percorso (senza: tutti i percorsi, come le casate di oggi)
export const todayPoints=p=>dayPoints(F().days[isoToday()],p);
export const seasonPoints=p=>{const s=seasonNow();return Object.entries(F().days).filter(([d])=>d>=s.inizio&&d<=s.fine).reduce((a,[,x])=>a+dayPoints(x,p),0);};
export const weekXp=()=>{const m=monday();return Object.entries(F().days).filter(([d])=>d>=m).reduce((a,[,x])=>a+(x.xp||0),0);};
// la casata si cambia al massimo una volta per stagione, per ogni ambito ('base' = percorso completo, 'app' = casata grande).
// Dalla v0.118.0 conta solo il cambio fatto dalla persona (scelta); un'assegnazione dell'amministratore può bloccare il cambio
// fino a una data (blocco). Senza le colonne nuove vale l'ultimo cambio (cambiata), come prima.
export const myCasata=(a='base')=>a==='base'?F().casata:F().casate?.[a]?.id||null;
const casInfo=a=>{const f=F();return a==='base'?{c:f.cambiata,s:f.scelta,b:f.blocco}:{c:f.casate?.[a]?.cambiata,s:f.casate?.[a]?.scelta,b:f.casate?.[a]?.blocco};};
export const blockedUntil=(a='base')=>{const b=casInfo(a).b;return b&&b>=isoToday()?b:null;};
export const canChange=(a='base')=>{const i=casInfo(a);if(blockedUntil(a))return false;const c=i.s!==undefined?i.s:i.c;return !c||season(new Date(c))!==season();};
export const pending=()=>{const f=F();return Object.values(f.days).some(x=>x.u)||!!f.wk.u||!!(f.wkp&&f.wkp.u)||f.ans.length>0||(TB.ok!==false&&(f.az||[]).length>0);};

// errori del server che vogliono dire «manca il file SQL della Flotta»
export const missing=e=>/constellation|fleet_days|season|crew|dextera_classifica|schema cache|does not exist|PGRST205|42P01/i.test(((e&&e.message)||'')+((e&&e.code)||''));
export const SQL_FILE='supabase/migrations/20261123090000_dextera_flotta.sql';

const keep=()=>{try{localStorage.setItem('dextera-v1',JSON.stringify(S));}catch(e){}}; // senza save(): non deve ripartire un invio
// la propria casata: se non c'è la assegna il server (alla casata con meno membri)
const colMissing=e=>/42703|column|PGRST204/i.test(((e&&e.message)||'')+((e&&e.code)||''));
let COLS2=true; // colonne scelta_il e bloccata_fino (file del gestionale nuovo)
export async function ensureCasata(sb,uid){
 const cols=()=>'constellation_id,cambiata_il'+(COLS2?',scelta_il,bloccata_fino':'');
 let {data,error}=await sb.from('constellation_members').select(cols()).eq('user_id',uid).maybeSingle();
 if(error&&COLS2&&colMissing(error)){COLS2=false;({data,error}=await sb.from('constellation_members').select(cols()).eq('user_id',uid).maybeSingle());}
 if(error)throw error;
 if(!data){const r=await sb.from('constellation_members').insert({user_id:uid}).select(cols()).single();if(r.error)throw r.error;data=r.data;}
 const f=F();f.casata=data.constellation_id;f.cambiata=data.cambiata_il||null;
 if(COLS2&&'scelta_il' in data){f.scelta=data.scelta_il||null;f.blocco=data.bloccata_fino||null;}else{delete f.scelta;delete f.blocco;}
 keep();
 return data;
}
// il file SQL delle casate su due livelli c'è? (null = non ancora controllato)
export const CX={ok:null,at:0};
export const CX_SQL='supabase/migrations/20261127090000_dextera_casate.sql';
export async function probeCx(sb,force){
 if(CX.ok&&!force)return true;
 if(CX.ok===false&&!force&&Date.now()-CX.at<6e4)return false;
 const {error}=await sb.from('dextera_casate').select('ambito').limit(1);
 if(error&&!/dextera_casate|schema cache|does not exist|PGRST205|42P01/i.test((error.message||'')+(error.code||'')))throw error;
 CX.ok=!error;CX.at=Date.now();return CX.ok;
}
// casata grande e casata del percorso aperto (se non è il percorso completo): se mancano le assegna il server
export async function ensureCasate(sb,uid){
 if(!await probeCx(sb))return null;
 const want=['app',...(pid()!=='base'&&!galOff()?[pid()]:[])]; // casate delle galassie spente: solo la grande
 const get=()=>sb.from('dextera_casate').select('ambito,constellation_id,cambiata_il'+(COLS2?',scelta_il,bloccata_fino':'')).eq('user_id',uid);
 let {data,error}=await get();
 if(error&&COLS2&&colMissing(error)){COLS2=false;({data,error}=await get());}
 if(error)throw error;
 const miss=want.filter(a=>!(data||[]).some(r=>r.ambito===a));
 if(miss.length){
  for(const a of miss){const r=await sb.from('dextera_casate').upsert({user_id:uid,ambito:a},{onConflict:'user_id,ambito',ignoreDuplicates:true});
   if(r.error&&!/dextera_senza_casate/.test((r.error.hint||'')+(r.error.message||'')))throw r.error;} // percorso senza casate: niente
  ({data,error}=await get());if(error)throw error;
 }
 const f=F();f.casate=Object.fromEntries((data||[]).map(r=>[r.ambito,{id:r.constellation_id,cambiata:r.cambiata_il||null,
  ...(COLS2&&'scelta_il' in r?{scelta:r.scelta_il||null,blocco:r.bloccata_fino||null}:{})}]));keep();
 return f.casate;
}
// invio: casata (all'accesso), giorni, contributi della settimana sugli equipaggi, risposte alle sfide
export async function syncFlotta(sb,uid,full){
 const f=F();
 if(full||f.confOk==null)await loadConf(sb).catch(()=>{});
 if(full||!f.casata)await ensureCasata(sb,uid);
 if(full||!f.casate?.app)await ensureCasate(sb,uid).catch(()=>{}); // casate su due livelli: se il file manca non blocca l'invio
 const from=back(FR().invio_giorni),days=Object.entries(f.days).filter(([d,x])=>x.u&&d>=from),px=await probePx(sb);
 flushAction();const tb=px&&await probeTb(sb).catch(()=>false);
 if(days.length){
  const sent=days.map(([d,x])=>[d,x,JSON.stringify(x)]),row=(giorno,p,y)=>({user_id:uid,giorno,xp:Math.min(20000,Math.round(y.xp||0)),punti:points(y),...(px?{percorso:p}:{}),
   ...(tb?{tipi:pts(y.t),xp_tutto:Math.min(100000,Math.round(y.xt||0))}:{})});
  // con il file dei percorsi una riga per giorno e percorso; senza, solo il percorso base (gli altri restano da inviare)
  const rows=sent.flatMap(([giorno,x])=>Object.entries(parts(x)).filter(([p,y])=>(px||p==='base')&&/^[a-z0-9-]{1,40}$/.test(p)&&(y.xp>0||y.raw>0||(tb&&y.xt>0))).map(([p,y])=>row(giorno,p,y)));
  if(rows.length){const {error}=await sb.from('fleet_days').upsert(rows,{onConflict:px?'user_id,giorno,percorso':'user_id,giorno'});if(error)throw error;}
  for(const [,x,snap] of sent)if(JSON.stringify(x)===snap&&(px||Object.keys(parts(x)).every(p=>p==='base'||!(parts(x)[p].xp>0))))delete x.u; // cambiato nel frattempo: resta da inviare
 }
 for(const [d,x] of Object.entries(f.days))if(x.u&&d<from)delete x.u; // troppo vecchi per il server
 week();
 const wks=[f.wk,f.wkp].filter(w=>w&&w.u&&w.w),crews=Object.entries(f.crewPl).filter(([,p])=>p);
 if(wks.length&&crews.length){
  // 'tutti' = equipaggio con l'obiettivo su tutto ciò che si studia (v0.206.0): la somma della settimana
  const nOf=(w,p)=>p==='tutti'?Object.values(w.pl).reduce((a,b)=>a+b,0):w.pl[p]||0;
  const rows=[];for(const w of wks)for(const [crew_id,pianeta] of crews)if(nOf(w,pianeta))rows.push({crew_id,user_id:uid,settimana:w.w,pianeta,contributi:Math.min(1000,nOf(w,pianeta))});
  const snap=wks.map(w=>[w,JSON.stringify(w.pl)]);
  if(rows.length){const {error}=await sb.from('crew_weeks').upsert(rows,{onConflict:'crew_id,user_id,settimana,pianeta'});if(error&&!/dextera_settimana|row-level/i.test(error.message||''))throw error;}
  for(const [w,s] of snap)if(JSON.stringify(w.pl)===s)delete w.u;
  if(f.wkp&&!f.wkp.u)f.wkp=null;
 }else if(wks.length&&!crews.length){for(const w of wks)delete w.u;f.wkp=null;}
 if(f.ans.length){
  // una alla volta: una sfida cancellata nel frattempo (o un equipaggio lasciato) non blocca le altre e si lascia perdere
  for(const a of f.ans.slice()){
   const {error}=await sb.from('crew_challenge_answers').upsert({challenge_id:a.challenge_id,user_id:uid,giuste:a.giuste},{onConflict:'challenge_id,user_id',ignoreDuplicates:true});
   if(error&&!/foreign|row-level|23503|42501/i.test((error.message||'')+(error.code||'')))throw error;
   f.ans=f.ans.filter(x=>x!==a);
  }
 }
 // cronologia: una volta inviata si toglie dal telefono (si legge nel tabellone); un'azione rifiutata dal server si lascia perdere
 prune();
 if(tb&&f.az.length){
  const batch=f.az.slice(0,100);
  const {error}=await sb.from('dextera_azioni').upsert(batch.map(a=>({...a,user_id:uid})),{onConflict:'id',ignoreDuplicates:true});
  const bad=e=>/dextera_azion|check|23514|P0001/i.test((e.message||'')+(e.hint||'')+(e.code||''));
  if(error&&!bad(error))throw error;
  if(error)for(const a of batch){const r=await sb.from('dextera_azioni').upsert({...a,user_id:uid},{onConflict:'id',ignoreDuplicates:true});if(r.error&&!bad(r.error))throw r.error;} // una alla volta: si scartano solo quelle rifiutate
  const sentIds=new Set(batch.map(a=>a.id));f.az=f.az.filter(a=>!sentIds.has(a.id));
 }
 keep();
}

// ritorna null (niente di nuovo), false (guardate, nessuna vinta) o true (vinta almeno una)
// stagioni chiuse vinte: si guarda una volta per stagione (anche persa: S.fleet.viste) nei propri giorni di quel mese
// con il file delle casate su due livelli vince la casata grande (macro_id); le stagioni di prima confrontano constellation_id
export async function checkWins(sb,uid,seasons){
 const f=F(),seen=f.viste||(f.viste={}),todo=(seasons||[]).filter(x=>x.vincitore&&!seen[x.stagione]);
 if(!todo.length)return null; // niente di nuovo da guardare
 const rng=x=>x.inizio&&x.fine?{a:x.inizio,b:x.fine}:(()=>{const s=seasonById(x.stagione);return {a:s.inizio,b:s.fine};})();
 const from=todo.map(x=>rng(x).a).sort()[0];
 const {data,error}=await sb.from('fleet_days').select('giorno,constellation_id,punti'+(CX.ok?',macro_id':'')).eq('user_id',uid).gte('giorno',from);
 if(error)throw error;
 let won=false;
 for(const x of todo){seen[x.stagione]=1;if((data||[]).some(d=>(()=>{const r=rng(x),g=String(d.giorno).slice(0,10);return g>=r.a&&g<=r.b;})()&&(d.constellation_id===x.vincitore||d.macro_id===x.vincitore)&&d.punti>0)){(f.vinte||(f.vinte={}))[x.stagione]=x.vincitore;won=true;}}
 return won;
}
