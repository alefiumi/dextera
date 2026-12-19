/* Dati del negozio dove ci si trova (v0.270.0 impostazioni, v0.271.0 prodotti; docs/pannello-negozio/piano.md).
   Negozio dove ci si trova: quello dell'ente sul suo dominio, altrimenti quello dell'ente della galassia aperta, altrimenti Dextera.
   Dal server, anche senza account: dextera_negozio (fase 2: impostazioni e prodotti con le offerte aperte); se manca (file SQL della fase 2
   non applicato) dextera_negozio_conf (fase 1: solo le impostazioni). Copia in «dextera-negozio» per l'uso offline. Senza nessuno dei due
   file la vetrina si vede sempre e il negozio mostra le galassie in vetrina, come prima. Nessun import di UI: lo usano pannello, vetrina e negozio. */
import {account as A,online} from './account.js';
import {EN,enteAttivo} from './enti.js';
import {SUPABASE_URL,SUPABASE_KEY} from './config.js';

const KEY='dextera-negozio';
// c: {<negozio|uid>: {vetrina_nascosta, sezioni_nascoste, prodotti|null}}; t: quando si è letto; m: dextera_negozio manca sul server
const NG={c:{},t:{},m:false,loading:null};
try{const o=JSON.parse(localStorage.getItem(KEY)||'null');if(o&&typeof o==='object'&&o.c&&typeof o.c==='object')NG.c=o.c;}catch(e){}
const store=()=>{try{localStorage.setItem(KEY,JSON.stringify({c:NG.c}));}catch(e){}};

/** @returns {string|null} ente del negozio dove ci si trova, null = Dextera */
export function negozioEnte(){return EN.dom?.id||enteAttivo()||null;}
const chiave=()=>(negozioEnte()||'dextera')+'|'+(A.user?.id||'');
const cur=()=>NG.c[chiave()]||null;

/** @returns {boolean} la vetrina del pannello è nascosta (per l'ente o per una classe dello studente) */
export const vetrinaNascosta=()=>!!cur()?.vetrina_nascosta;
/** @returns {string[]} sezioni nascoste dal gestionale per questo negozio */
export const sezioniNascoste=()=>Array.isArray(cur()?.sezioni_nascoste)?cur().sezioni_nascoste:[];
/** @returns {object[]|null} prodotti del negozio (null = non ancora letti o file SQL della fase 2 non applicato) */
export const prodottiNegozio=()=>Array.isArray(cur()?.prodotti)?cur().prodotti:null;

async function rpc(nome,args){
 if(A.sb){const {data,error}=await A.sb.rpc(nome,args);if(error)throw error;return data;}
 if(!SUPABASE_URL||!SUPABASE_KEY)throw new Error('senza configurazione');
 const r=await fetch(SUPABASE_URL+'/rest/v1/rpc/'+nome,{method:'POST',headers:{apikey:SUPABASE_KEY,'Content-Type':'application/json'},body:JSON.stringify(args)});
 if(!r.ok){const e=new Error(String(r.status));e.status=r.status;throw e;}return r.json();
}
const manca=e=>e?.status===404||/PGRST202|Could not find the function|schema cache/i.test(((e&&e.message)||'')+' '+((e&&e.code)||''));

/**
 * Legge dal server il negozio dove ci si trova (al massimo ogni 2 minuti, solo con la rete).
 * @param {boolean} [force] rilegge anche se la copia è recente
 * @returns {Promise<boolean>} true se qualcosa è cambiato
 */
export async function loadNegozio(force){
 const k=chiave();
 if(!online()||(!force&&NG.t[k]&&Date.now()-NG.t[k]<120000))return false;
 if(NG.loading)return NG.loading;
 NG.loading=(async()=>{try{
  const ente=negozioEnte();let conf,prodotti=null;
  if(!NG.m){try{const d=await rpc('dextera_negozio',{p_ente:ente});conf=d?.conf||{};prodotti=Array.isArray(d?.prodotti)?d.prodotti:[];}
   catch(e){if(!manca(e))throw e;NG.m=true;}}
  if(NG.m)conf=await rpc('dextera_negozio_conf',{p_ente:ente});
  NG.t[k]=Date.now();
  const nuovo={vetrina_nascosta:!!conf?.vetrina_nascosta,sezioni_nascoste:Array.isArray(conf?.sezioni_nascoste)?conf.sezioni_nascoste:[],prodotti};
  const prima=JSON.stringify(NG.c[k]||null);NG.c[k]=nuovo;store();return JSON.stringify(nuovo)!==prima;
 }catch(e){NG.t[k]=Date.now();return false;}finally{NG.loading=null;}})(); // senza i file SQL: niente impostazioni, vetrina visibile
 return NG.loading;
}
/** Compatibilità con la fase 1. */
export const loadNegozioConf=loadNegozio;
