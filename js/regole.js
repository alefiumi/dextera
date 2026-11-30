/* Regole e badge pubblicati dal gestionale (fase 3, rilascio 3): valgono sopra content/regole.json e sopra i badge del codice.
   Il server (dextera_regole(), anche senza account) dà l'ultima versione: {versione, regole: {"xp.giusta": 12, …}, badge: {id: {…}}}.
   Copia sul telefono in localStorage (dextera-regole), così vale anche offline. Le regole che il server controlla da solo non arrivano
   mai qui (le rifiuta il server); per prudenza l'app applica solo numeri ed elenchi di numeri su chiavi che esistono già nel file. */
import {SUPABASE_URL,SUPABASE_KEY} from './config.js';

const KEY='dextera-regole';
let mem=null,stamp=0;
export function regoleCfg(){
 if(mem)return mem;
 try{const c=JSON.parse(localStorage.getItem(KEY)||'null');mem=c&&typeof c==='object'?c:{};}catch(e){mem={};}
 return mem;
}
// cambia a ogni nuova versione letta (badges.js ricostruisce l'elenco solo quando cambia)
export const regoleStamp=()=>stamp+':'+(regoleCfg().versione||0);
const num=v=>typeof v==='number'&&Number.isFinite(v);

// applica le regole pubblicate all'oggetto letto da content/regole.json; restituisce quante ne ha cambiate
export function applyRegole(R,cfg=regoleCfg()){
 let n=0;
 if(!R||typeof R!=='object'||!cfg.regole||typeof cfg.regole!=='object')return 0;
 for(const [k,v] of Object.entries(cfg.regole)){
  const p=k.split('.');let x=R;
  for(const s of p.slice(0,-1)){x=x?.[s];if(!x||typeof x!=='object'||Array.isArray(x))break;}
  const last=p[p.length-1];
  if(!x||typeof x!=='object'||Array.isArray(x)||!(last in x))continue;
  const old=x[last];
  if(num(old)&&num(v)){x[last]=v;n++;}
  else if(Array.isArray(old)&&old.every(num)&&Array.isArray(v)&&v.length&&v.every(num)){x[last]=v.slice();n++;}
 }
 return n;
}

// rilegge l'ultima versione dal server; true se è cambiata
export async function refreshRegole(ms=1500){
 if(!SUPABASE_URL||!SUPABASE_KEY)return false;
 const ac=new AbortController(),tm=setTimeout(()=>ac.abort(),ms);
 try{
  const r=await fetch(SUPABASE_URL+'/rest/v1/rpc/dextera_regole',{method:'POST',signal:ac.signal,
   headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+SUPABASE_KEY,'Content-Type':'application/json'},body:'{}'});
  if(!r.ok)return false;   // senza il file SQL (404) resta la copia di prima
  const c=await r.json();
  const prima=regoleCfg().versione||0,ora=c&&c.versione||0;
  if(c===null){if(prima){try{localStorage.removeItem(KEY);}catch(e){}mem={};stamp++;return true;}return false;}
  if(!c||typeof c!=='object')return false;
  try{localStorage.setItem(KEY,JSON.stringify({versione:ora,regole:c.regole||{},badge:c.badge||{},t:Date.now()}));}catch(e){}
  mem={versione:ora,regole:c.regole||{},badge:c.badge||{}};
  if(ora!==prima){stamp++;return true;}
  return false;
 }catch(e){return false;}
 finally{clearTimeout(tm);}
}
