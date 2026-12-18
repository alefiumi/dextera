/* v0.231.0 (Corso Standard ABA, fase 7, docs/corso-standard-aba/piano-codice.md): video delle schede di «Leggi e guarda».
   Una scheda video ha solo il numero del contenuto di Studia ({tipo:'video', titolo, video:<id di study_items>, sottotitoli?, domanda?}):
   l'id di YouTube lo dà il server (dextera_schede_video(), file 20270212090000_dextera_video_schede.sql) e solo a chi ha l'accesso
   (private.sbloccato: gratuito, prodotto o sistema sbloccato, staff). Copia sul telefono in localStorage (dextera-video) legata all'account
   e SENZA gli id di YouTube (come i link delle live in calendario.js): offline si sa che il video c'è e se è sbloccato, ma per guardarlo serve
   la rete. Senza il file SQL nessun video (la scheda dice «non ancora disponibile»). */
import {SUPABASE_URL,SUPABASE_KEY} from './config.js';
import {account,configured,addAccountListener} from './account.js';

const KEY='dextera-video';
const uid=()=>account.user?.id||null;
let C=(()=>{try{const c=JSON.parse(localStorage.getItem(KEY)||'null');return c&&Array.isArray(c.items)?c:null;}catch(e){return null;}})()||{items:[],uid:null,t:0,staff:false};
const ID=new Map(); // id del contenuto → id di YouTube (solo in memoria)
let busy=null,letto=0,changed=()=>{}; // letto: ultima lettura dal server in questa apertura (gli id di YouTube ci sono solo dopo)
export const setVideoChange=f=>{changed=f;};
const store=()=>{try{localStorage.setItem(KEY,JSON.stringify({...C,items:C.items.map(({video,...x})=>x)}));}catch(e){}};

// info di un video: {id, titolo, minuti, attivo, pagamento, verificato, visto_il, sbloccato, yt (solo se letto dal server in questa apertura)}
export function videoInfo(id){
 if(C.uid!==uid())return null;
 const v=C.items.find(x=>String(x.id)===String(id));if(!v)return null;
 return {...v,yt:ID.get(String(v.id))||null};
}
export const videoFresco=()=>C.uid===uid()&&Date.now()-letto<120000;

export async function refreshVideo(force=false){
 if(!configured)return false;
 if(C.uid!==uid()){C={items:[],uid:uid(),t:0,staff:false};ID.clear();letto=0;store();force=true;}
 if(busy)return busy;
 if(!force&&videoFresco())return false;
 busy=(async()=>{
  try{
   let d;
   if(account.user&&account.sb){const r=await account.sb.rpc('dextera_schede_video');if(r.error)throw r.error;d=r.data;}
   else{const ac=new AbortController(),tm=setTimeout(()=>ac.abort(),4000);
    try{const r=await fetch(SUPABASE_URL+'/rest/v1/rpc/dextera_schede_video',{method:'POST',signal:ac.signal,
      headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+SUPABASE_KEY,'Content-Type':'application/json'},body:'{}'});
     if(r.status===404)d={items:[],staff:false};else{if(!r.ok)return false;d=await r.json();}}
    finally{clearTimeout(tm);}}
   if(!d||typeof d!=='object')return false;
   const items=Array.isArray(d.items)?d.items:[],prima=JSON.stringify(C.items);
   ID.clear();for(const v of items)if(v.sbloccato&&/^[A-Za-z0-9_-]{11}$/.test(v.video||''))ID.set(String(v.id),v.video);
   C={items:items.map(({video,...x})=>x),uid:uid(),t:Date.now(),staff:!!d.staff};letto=Date.now();store();
   if(JSON.stringify(C.items)!==prima)changed();
   return true;
  }catch(e){
   if(/PGRST202|Could not find the function|schema cache/i.test((e&&e.message||'')+' '+(e&&e.code||''))){C={items:[],uid:uid(),t:Date.now(),staff:false};ID.clear();store();changed();}
   return false;
  }finally{busy=null;}
 })();
 return busy;
}
addAccountListener(()=>{if(C.uid!==uid())refreshVideo(true);});
