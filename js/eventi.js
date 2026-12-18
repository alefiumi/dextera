/* Registro delle risposte e delle azioni (v0.237.0, fase G1 di docs/corso-standard-aba/piano-gamification-tracciamento.md).
   traccia({verbo, attivita, oggetto, satellite, passo, risultato, contesto}) mette un evento nella coda del telefono (dextera-eventi, legata
   all'account: senza account gli eventi restano qui e passano al primo account che accede, come i progressi da ospite); syncEventi() in
   account.js li invia a dextera_eventi a blocchi (upsert che ignora i doppioni). Ente, galassia e corso li aggiunge da sé (setEventiCtx,
   registrato da main.js: niente import da percorso.js ed enti.js, che importano a loro volta altri moduli). Sessione di studio: un id nuovo
   dopo 30 minuti senza eventi. Coda al massimo 2000 eventi (i più vecchi si buttano), eventi più vecchi di 29 giorni non si inviano
   (il server li rifiuta dopo 30). Verbi: risposto, visto, iniziato, finito, saltato, aperto, scritto. */
const KEY='dextera-eventi',MAX=2000,PAUSA=30*6e4,VECCHI=29*864e5;
let ctxFn=()=>({}),appV='',hook=null;
export const setEventiHook=f=>{hook=f;}; // v0.239.0: conti dell'attività (attivita.js)
export const setEventiCtx=f=>{ctxFn=f;};
export const setEventiApp=v=>{appV=String(v||'').slice(0,20);};
const uuid=()=>crypto.randomUUID?crypto.randomUUID():'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16));
function leggi(){try{const d=JSON.parse(localStorage.getItem(KEY)||'null');if(d&&Array.isArray(d.q))return d;}catch(e){}return {uid:null,q:[],ses:null,last:0};}
function scrivi(d){try{localStorage.setItem(KEY,JSON.stringify(d));}catch(e){try{d.q=d.q.slice(-Math.floor(d.q.length/2));localStorage.setItem(KEY,JSON.stringify(d));}catch(e2){}}}
const corto=(s,n)=>s==null?null:String(s).slice(0,n);
// pulisce il risultato: niente funzioni né valori enormi (il server accetta fino a 8000 caratteri)
function pulito(o){try{const s=JSON.stringify(o||{});return s.length<=7800?JSON.parse(s):{troppo:true,giusta:o?.giusta??null};}catch(e){return {};}}
export function traccia(ev){
 try{
  if(!ev||!ev.verbo||!ev.attivita)return;
  const d=leggi(),t=Date.now();
  if(!d.ses||t-d.last>PAUSA)d.ses=uuid();
  d.last=t;
  let c={};try{c=ctxFn(ev)||{};}catch(e){}
  d.q.push({id:uuid(),quando:new Date(t).toISOString(),sessione:d.ses,verbo:ev.verbo,attivita:String(ev.attivita).slice(0,30),
   oggetto:corto(ev.oggetto,160),ente:ev.ente??c.ente??null,galassia:ev.galassia??c.galassia??null,corso:ev.corso??c.corso??null,
   satellite:corto(ev.satellite,60),passo:corto(ev.passo,80),risultato:pulito(ev.risultato),contesto:pulito(ev.contesto),app:appV||null});
  if(d.q.length>MAX)d.q=d.q.slice(-MAX);
  scrivi(d);
  if(hook)try{hook(d.q[d.q.length-1],t);}catch(e){}
 }catch(e){}
}
export const inCoda=()=>leggi().q.length;
export const sessione=()=>leggi().ses;
// invio (da account.js): uid dell'account, client supabase. Restituisce {inviati, missing}
let busy=false,missingAt=0;
export async function inviaEventi(sb,uid){
 if(busy||!sb||!uid)return {inviati:0};
 if(missingAt&&Date.now()-missingAt<10*6e4)return {inviati:0,missing:true};
 busy=true;let n=0;
 try{
  let d=leggi();
  if(d.uid&&d.uid!==uid){d={uid,q:[],ses:null,last:0};scrivi(d);return {inviati:0};} // coda di un altro account: si butta
  if(!d.uid){d.uid=uid;scrivi(d);}
  const lim=Date.now()-VECCHI;
  d.q=d.q.filter(e=>Date.parse(e.quando)>lim);scrivi(d);
  while(d.q.length){
   const b=d.q.slice(0,200).map(e=>({...e,user_id:uid}));
   const {error}=await sb.from('dextera_eventi').upsert(b,{onConflict:'id',ignoreDuplicates:true});
   if(error){if(/dextera_eventi|PGRST205|does not exist|404/i.test(String(error.message||error.code||''))||error.code==='PGRST205'||error.code==='42P01')missingAt=Date.now();break;}
   const ids=new Set(b.map(e=>e.id));d=leggi();d.q=d.q.filter(e=>!ids.has(e.id));scrivi(d);n+=b.length;
  }
 }catch(e){}finally{busy=false;}
 return {inviati:n,missing:!!missingAt};
}
// uscendo dall'account: la coda resta legata a quell'account finché non si invia (se accede un altro, si butta)
export function dimenticaEventi(){try{localStorage.removeItem(KEY);}catch(e){}}
