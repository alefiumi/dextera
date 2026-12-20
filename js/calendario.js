/* Calendario delle lezioni dal vivo nell'app e sblocco per data (v0.228.0, Corso Standard ABA fase 4; docs/corso-standard-aba/piano-codice.md).
   Dati dal server: dextera_mio_calendario() (file supabase/migrations/20270210090000_dextera_calendario.sql, fase 3) = {ora, classi:[{id, nome,
   percorso, ente, docente, lezioni:[{numero, titolo, inizio, fine, durata, nota, aperto_dal, live, link_live, registrazione, link_registrazione}]}]}.
   Il server nasconde già i link fuori dal momento giusto (link della live da 30 minuti prima alla fine, registrazione dopo la fine).
   Copia sul telefono in «dextera-calendario» per l'offline, legata all'account e SENZA i link (link_live e link_registrazione restano solo in
   memoria finché l'app è aperta: offline «Collegati» dice che serve la connessione).
   Regola dei blocchi (apertura()): un satellite con «lezione» N è chiuso solo per chi è STUDENTE in una classe della galassia aperta che ha la
   lezione N nel calendario. Niente blocchi: senza account, senza il file SQL (funzione mancante: come la 0.227.0), senza una classe della galassia,
   con una classe in cui si è docente, per lo staff di Dextera o di un ente (SB.tutti di sblocchi.js: lo stesso «vede tutto» della fase 2), per
   una lezione non ancora nel calendario della classe. Con più classi della stessa galassia vale l'apertura più presto.
   Non importa niente da percorso.js (percorso.js usa apertura e ora): il ridisegno passa da setCalendarioRedraw.
   Dalla v0.272.0 (Livello 1 senza docente, docs/senza-docente/piano.md) insieme al calendario si leggono le regole dell'offerta o della classe
   (dextera_mie_regole_corso, file 20270303090000_dextera_sblocco_offerta.sql): {<galassia>: {sblocco: 'data'|'avanzamento', frequenza}}.
   Si salvano nella stessa copia (CAL.regole) e valgono offline; senza il file (funzione mancante) nessuna regola: come prima. */
import {account as A,online} from './account.js';
import {SB} from './sblocchi.js';
import {app} from './state.js';

const KEY='dextera-calendario',TZ='Europe/Rome';
/**
 * Tiene solo regole ben fatte (dal server o dalla copia salvata).
 * @param {*} r oggetto {<galassia>: {sblocco, frequenza}}
 * @returns {Object<string,{sblocco:'data'|'avanzamento',frequenza:boolean}>}
 */
function pulisciRegole(r){
 const o={};if(!r||typeof r!=='object')return o;
 for(const [g,v] of Object.entries(r))if(/^[a-z0-9-]{1,40}$/.test(g)&&v&&typeof v==='object')o[g]={sblocco:v.sblocco==='avanzamento'?'avanzamento':'data',frequenza:v.frequenza!==false};
 return o;
}
const missing=e=>e&&(e.code==='PGRST202'||e.code==='42883'||/could not find the function/i.test(e.message||''));
// uid: di chi sono i dati; t: quando sono arrivati (0 = mai); skew: ora del server − ora del telefono (solo se oltre 2 minuti)
export const CAL={uid:null,classi:[],t:0,missing:false,skew:0,loading:false,regole:{},rmissing:false};
const LINK={}; // `${classe}:${numero}` → {live, reg}: solo in memoria
const senzaLink=c=>({id:c.id,nome:c.nome,percorso:c.percorso,ente:c.ente??null,docente:!!c.docente,
 lezioni:(Array.isArray(c.lezioni)?c.lezioni:[]).map(l=>({numero:+l.numero,titolo:l.titolo||'',inizio:l.inizio||null,fine:l.fine||null,durata:+l.durata||0,
  nota:l.nota||'',aperto_dal:l.aperto_dal||null,live:!!l.live,registrazione:!!l.registrazione})).filter(l=>l.numero>0)});
try{const o=JSON.parse(localStorage.getItem(KEY)||'null');if(o&&typeof o==='object'){
 CAL.uid=o.uid||null;CAL.classi=Array.isArray(o.classi)?o.classi.map(senzaLink):[];CAL.t=+o.t||0;CAL.missing=!!o.missing;CAL.skew=+o.skew||0;CAL.regole=pulisciRegole(o.regole);CAL.rmissing=!!o.rmissing;}}catch(e){}
const store=()=>{try{localStorage.setItem(KEY,JSON.stringify({uid:CAL.uid,classi:CAL.classi,t:CAL.t,missing:CAL.missing,skew:CAL.skew,regole:CAL.regole,rmissing:CAL.rmissing}));}catch(e){}};
let redraw=()=>{};
export const setCalendarioRedraw=f=>{redraw=f;};
const mio=()=>!!A.user&&CAL.uid===A.user.id;
export const ora=()=>Date.now()+(CAL.skew||0);
const ms=iso=>{const t=iso?Date.parse(iso):NaN;return Number.isFinite(t)?t:null;};
const giorni=()=>{const g=+app.REGOLE?.calendario?.passo1_giorni;return Number.isFinite(g)&&g>=0?g:2;};
const linkMin=()=>{const m=+app.REGOLE?.calendario?.link_minuti_prima;return Number.isFinite(m)&&m>=0?m:30;};

// classi (con i dati di questo account) della galassia pid
export const classiDi=pid=>mio()&&!CAL.missing?CAL.classi.filter(c=>c.percorso===pid):[];
const staff=()=>!!A.user&&SB.uid===A.user.id&&SB.tutti;
/**
 * Regola di sblocco e frequenza della galassia pid per chi usa l'app (v0.272.0, offline con la copia salvata).
 * null = nessuna regola, si fa come prima: senza account, dati di un altro account, senza il file SQL, staff (SB.tutti), docente di una
 * classe della galassia, nessuna offerta o classe della galassia.
 * @param {string} pid id della galassia
 * @returns {{sblocco:'data'|'avanzamento',frequenza:boolean}|null}
 */
export function regolaCorso(pid){
 if(!A.user||!mio()||CAL.rmissing||staff())return null;
 if(classiDi(pid).some(c=>c.docente))return null;
 return CAL.regole[pid]||null;
}
const avanza=pid=>regolaCorso(pid)?.sblocco==='avanzamento';
/* apertura della lezione N per la galassia pid, null = nessun blocco. p1 = passo 1 (e «Leggi e guarda»), p23 = passi 2 e 3, in millisecondi
   (Infinity = lezione nel calendario senza data); aperto_dal (Apri in anticipo dello staff) apre tutto prima. */
export function apertura(pid,n){
 if(!n||!A.user||CAL.missing||!mio()||staff()||avanza(pid))return null; // v0.272.0: con lo sblocco per avanzamento il calendario non chiude
 const C=classiDi(pid);if(!C.length||C.some(c=>c.docente))return null;
 let best=null;
 for(const c of C)for(const l of c.lezioni){if(l.numero!==+n)continue;
  const i=ms(l.inizio),ad=ms(l.aperto_dal);let p1=i===null?Infinity:i-giorni()*864e5,p23=i===null?Infinity:i;
  if(ad!==null){p1=Math.min(p1,ad);p23=Math.min(p23,ad);}
  if(!best||p23<best.p23||p23===best.p23&&p1<best.p1)best={p1,p23,inizio:l.inizio,lez:l,classe:c.id};}
 return best;
}
/* v0.236.0 (fase 11): una prova della galassia (simulazione, prova finale) si apre alla fine della lezione dal vivo N. null = nessun blocco
   (stesse regole di apertura: senza account, senza calendario, staff, docente, nessuna classe della galassia, lezione non nel calendario);
   altrimenti quando si apre in ms (Infinity = lezione senza data). «Apri in anticipo» della lezione apre anche la prova. Più classi: la prima. */
export function aperturaProva(pid,n){
 const a=apertura(pid,n);if(!a)return null;
 let best=Infinity;
 for(const c of classiDi(pid))for(const l of c.lezioni){if(l.numero!==+n)continue;
  const i=ms(l.inizio),f=ms(l.fine)??(i!==null?i+(l.durata||120)*6e4:null),ad=ms(l.aperto_dal);
  best=Math.min(best,f??Infinity,ad??Infinity);}
 return best;
}
// lezioni della galassia pid (classi in cui si è studenti o docenti), in ordine di inizio, con i link in memoria
export function lezioniDi(pid){
 const out=[];
 for(const c of classiDi(pid))for(const l of c.lezioni){const k=c.id+':'+l.numero,L=LINK[k]||{};out.push({...l,classe:c.id,nomeClasse:c.nome,docente:c.docente,link_live:L.live||null,link_registrazione:L.reg||null});}
 return out.sort((a,b)=>(ms(a.inizio)??Infinity)-(ms(b.inizio)??Infinity)||a.numero-b.numero);
}
// momento della lezione: prima, link (da linkMin minuti prima alla fine), finita
export function fase(l,t=ora()){const i=ms(l.inizio),f=ms(l.fine)??(i!==null?i+(l.durata||120)*6e4:null);if(i===null)return 'senza';if(t>=f)return 'finita';if(t>=i-linkMin()*6e4)return 'live';return 'prima';}

export async function loadCalendario(force){
 if(!A.user||!A.sb||!online()||CAL.loading)return;
 if(!force&&mio()&&CAL.t&&Date.now()-CAL.t<120000)return;
 CAL.loading=true;const prima=JSON.stringify([CAL.uid,CAL.classi,CAL.missing,LINK,CAL.regole,CAL.rmissing]);
 try{const [{data,error},rg]=await Promise.all([A.sb.rpc('dextera_mio_calendario'),A.sb.rpc('dextera_mie_regole_corso').then(r=>r,e=>({error:e}))]);
  if(CAL.uid!==A.user.id){CAL.regole={};CAL.rmissing=false;} // regole di un altro account: via
  if(error){if(missing(error)){CAL.missing=true;CAL.uid=A.user.id;CAL.t=Date.now();CAL.classi=[];}else return;}
  else{CAL.missing=false;CAL.uid=A.user.id;CAL.t=Date.now();
   const sk=ms(data?.ora)!==null?ms(data.ora)-Date.now():0;CAL.skew=Math.abs(sk)>12e4?sk:0;
   const cl=Array.isArray(data?.classi)?data.classi.filter(c=>c&&typeof c.percorso==='string'):[];
   for(const k of Object.keys(LINK))delete LINK[k];
   const https=u=>typeof u==='string'&&/^https:\/\/\S+$/i.test(u)&&u.length<=500?u:null;
   for(const c of cl)for(const l of (c.lezioni||[])){const live=https(l.link_live),reg=https(l.link_registrazione);if(live||reg)LINK[c.id+':'+l.numero]={live,reg};}
   CAL.classi=cl.map(senzaLink);}
  // regole dell'offerta o della classe (dopo il calendario: CAL.uid è già di questo account); un errore diverso da «funzione mancante»
  // lascia la copia di prima
  if(rg&&rg.error){if(missing(rg.error)){CAL.rmissing=true;CAL.regole={};}}else if(rg){CAL.rmissing=false;CAL.regole=pulisciRegole(rg.data?.regole);}
  store();if(JSON.stringify([CAL.uid,CAL.classi,CAL.missing,LINK,CAL.regole,CAL.rmissing])!==prima)redraw();
 }catch(e){}finally{CAL.loading=false;}
}
/* Satelliti che si aprono da soli: ogni 30 secondi si conta quante soglie (aperture, inizio del link, fine) sono passate. Quando il conto
   cambia si ridisegna, e se una lezione entra nel momento del link (o finisce: arriva la registrazione) si rilegge il server. */
let soglie=-1;
const conta=()=>{if(!mio()||CAL.missing)return 0;const t=ora();let n=0;
 for(const c of CAL.classi)for(const l of c.lezioni){const i=ms(l.inizio),f=ms(l.fine),ad=ms(l.aperto_dal);
  for(const x of [i!==null?i-giorni()*864e5:null,i!==null?i-linkMin()*6e4:null,i,f,ad])if(x!==null&&t>=x)n++;}
 return n;};
export function avviaOrologio(){
 soglie=conta();
 setInterval(()=>{if(document.hidden)return;const n=conta();if(n===soglie)return;soglie=n;loadCalendario(true);redraw();},30000);
}

/* ---------- date in italiano e file .ics ---------- */
const parti=t=>Object.fromEntries(new Intl.DateTimeFormat('it-IT',{timeZone:TZ,weekday:'long',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(t)).map(x=>[x.type,x.value]));
// «12/03 alle 15:30»
export const apreTxt=t=>{if(!Number.isFinite(t))return 'quando sarà fissata la data della lezione';const p=parti(t);return `il ${p.day}/${p.month} alle ${p.hour}:${p.minute}`;};
// «mercoledì 13/01/2027, 15:30–17:30»
export const quandoTxt=l=>{const i=ms(l.inizio);if(i===null)return 'data da fissare';const p=parti(i),f=ms(l.fine);const q=f!==null?parti(f):null;
 return `${p.weekday} ${p.day}/${p.month}/${p.year}, ${p.hour}:${p.minute}${q?'–'+q.hour+':'+q.minute:''}`;};
const icsT=t=>new Date(t).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
const icsEsc=s=>String(s||'').replace(/\\/g,'\\\\').replace(/\n/g,'\\n').replace(/([,;])/g,'\\$1');
// piega le righe lunghe a 74 caratteri (RFC 5545)
const fold=r=>{const o=[];let s=r;while(s.length>74){o.push(s.slice(0,74));s=' '+s.slice(74);}o.push(s);return o.join('\r\n');};
export function icsDi(L,nomeGal){
 const app0=location.origin+location.pathname.replace(/[^/]*$/,'');
 const ev=L.filter(l=>ms(l.inizio)!==null).map(l=>{const i=ms(l.inizio),f=ms(l.fine)??i+(l.durata||120)*6e4;
  return ['BEGIN:VEVENT',`UID:dextera-${l.classe}-${l.numero}@dextera`,`DTSTAMP:${icsT(Date.now())}`,`DTSTART:${icsT(i)}`,`DTEND:${icsT(f)}`,
   `SUMMARY:${icsEsc(`Lezione ${l.numero}${l.titolo?': '+l.titolo:''} · ${nomeGal}`)}`,
   `DESCRIPTION:${icsEsc(`Lezione dal vivo. Il link per collegarti compare nell'app Dextera ${linkMin()} minuti prima dell'inizio.`)}`,
   `URL:${app0}`,'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Tra poco la lezione','TRIGGER:-PT30M','END:VALARM','END:VEVENT'];});
 return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Dextera//Calendario delle lezioni//IT','CALSCALE:GREGORIAN','METHOD:PUBLISH',...ev.flat(),'END:VCALENDAR'].map(fold).join('\r\n')+'\r\n';
}
export function scaricaIcs(L,nomeGal,file){
 const b=new Blob([icsDi(L,nomeGal)],{type:'text/calendar;charset=utf-8'}),u=URL.createObjectURL(b),a=document.createElement('a');
 a.href=u;a.download=file||'lezione.ics';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);
}
