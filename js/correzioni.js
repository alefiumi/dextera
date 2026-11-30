/* Correzioni dei docenti accettate dall'amministratore (gestionale, rilascio 2): valgono subito, prima di entrare in testi/.
   Il server (dextera_correzioni(), anche senza account) dà per ognuna i punti dei contenuti da cambiare:
   ops [{f: file ('content/corpo.json', 'atlante/dati.json'…), p: percorso di chiavi e indici, v: valore nuovo, prima?: valore atteso}].
   Copia sul telefono in localStorage (dextera-correzioni), così valgono anche offline. Un punto con «prima» si cambia solo se il
   valore è ancora quello: quando la correzione entra in testi/ e nei contenuti pubblicati, il valore è già nuovo e il punto si salta.
   La usano content.js (app) e atlante.js (atlante 3D, stessa origine). */
import {SUPABASE_URL,SUPABASE_KEY} from './config.js';

const KEY='dextera-correzioni';
export function corrList(){try{const c=JSON.parse(localStorage.getItem(KEY)||'null');return Array.isArray(c?.l)?c.l:[];}catch(e){return [];}}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

// applica a obj (contenuto del file f, letto dalla rete) i punti delle correzioni; restituisce quanti punti ha cambiato
export function applyCorr(f,obj,list=corrList()){
 let n=0;
 if(!obj||typeof obj!=='object')return 0;
 for(const c of list)for(const o of c.ops||[]){
  if(o.f!==f||!Array.isArray(o.p)||!o.p.length)continue;
  let x=obj;
  for(const k of o.p.slice(0,-1)){x=x?.[k];if(x==null||typeof x!=='object')break;}
  if(x==null||typeof x!=='object')continue;
  const k=o.p[o.p.length-1];
  if('prima' in o&&!same(x[k],o.prima))continue;   // il contenuto è cambiato (o la correzione è già dentro): si salta
  if(same(x[k],o.v))continue;
  x[k]=structuredClone(o.v);n++;
 }
 return n;
}

// rilegge l'elenco dal server (senza account: è una funzione pubblica); true se è cambiato
export async function refreshCorr(ms=2500){
 if(!SUPABASE_URL||!SUPABASE_KEY)return false;
 const ac=new AbortController(),tm=setTimeout(()=>ac.abort(),ms);
 try{
  const r=await fetch(SUPABASE_URL+'/rest/v1/rpc/dextera_correzioni',{method:'POST',signal:ac.signal,
   headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+SUPABASE_KEY,'Content-Type':'application/json'},body:'{}'});
  if(!r.ok)return false;   // senza il file SQL (404) resta la copia di prima
  const l=await r.json();if(!Array.isArray(l))return false;
  const prima=corrList();
  try{localStorage.setItem(KEY,JSON.stringify({t:Date.now(),l}));}catch(e){}
  return !same(prima,l);
 }catch(e){return false;}
 finally{clearTimeout(tm);}
}
