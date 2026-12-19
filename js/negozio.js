/* Negozio (v0.270.0, docs/pannello-negozio/piano.md).
   Fase 1: impostazioni del negozio dove ci si trova (vetrina nascosta per l'ente o per una classe dello studente) e la pagina del negozio,
   che per ora mostra la vetrina intera delle galassie a pagamento o su iscrizione. Nella fase 2 diventa il negozio con le sezioni.
   Il negozio dove ci si trova: quello dell'ente sul suo dominio, altrimenti quello dell'ente della galassia aperta, altrimenti Dextera.
   Impostazioni dal server (dextera_negozio_conf, file 20270228090000_dextera_pannello.sql), anche senza account; copia in «dextera-negozio»
   per l'uso offline. Senza il file SQL la vetrina si vede sempre, come prima. */
import {account as A,online} from './account.js';
import {EN,enteAttivo} from './enti.js';
import {SUPABASE_URL,SUPABASE_KEY} from './config.js';
import {vetrinaHtml,vetrinaAzione} from './vetrina.js';
import {dexImg} from './dex.js';
import {esc} from './studia-testo.js';
import {$} from './util.js';

const KEY='dextera-negozio';
// c: {<negozio>: {vetrina_nascosta, sezioni_nascoste, uid}}; t: quando si è letto per ogni negozio
const NG={c:{},t:{},loading:null};
try{const o=JSON.parse(localStorage.getItem(KEY)||'null');if(o&&typeof o==='object'&&o.c&&typeof o.c==='object')NG.c=o.c;}catch(e){}
const store=()=>{try{localStorage.setItem(KEY,JSON.stringify({c:NG.c}));}catch(e){}};

/**
 * Ente del negozio dove ci si trova.
 * @returns {string|null} id dell'ente, null = negozio di Dextera
 */
export function negozioEnte(){return EN.dom?.id||enteAttivo()||null;}
const chiave=()=>(negozioEnte()||'dextera')+'|'+(A.user?.id||'');

/**
 * La vetrina del pannello è nascosta nel negozio dove ci si trova (per l'ente o per una classe dello studente)?
 * @returns {boolean}
 */
export function vetrinaNascosta(){return !!NG.c[chiave()]?.vetrina_nascosta;}

/**
 * Legge dal server le impostazioni del negozio dove ci si trova (al massimo ogni 2 minuti, solo con la rete).
 * @param {boolean} [force] rilegge anche se la copia è recente
 * @returns {Promise<boolean>} true se qualcosa è cambiato
 */
export async function loadNegozioConf(force){
 const k=chiave();
 if(!online()||(!force&&NG.t[k]&&Date.now()-NG.t[k]<120000))return false;
 if(NG.loading)return NG.loading;
 NG.loading=(async()=>{try{
  const ente=negozioEnte();let d;
  if(A.sb){const {data,error}=await A.sb.rpc('dextera_negozio_conf',{p_ente:ente});if(error)throw error;d=data;}
  else{if(!SUPABASE_URL||!SUPABASE_KEY)return false;const r=await fetch(SUPABASE_URL+'/rest/v1/rpc/dextera_negozio_conf',{method:'POST',headers:{apikey:SUPABASE_KEY,'Content-Type':'application/json'},body:JSON.stringify({p_ente:ente})});if(!r.ok)throw new Error(String(r.status));d=await r.json();}
  NG.t[k]=Date.now();
  const nuovo={vetrina_nascosta:!!d?.vetrina_nascosta,sezioni_nascoste:Array.isArray(d?.sezioni_nascoste)?d.sezioni_nascoste:[]};
  const prima=JSON.stringify(NG.c[k]||null);NG.c[k]=nuovo;store();return JSON.stringify(nuovo)!==prima;
 }catch(e){NG.t[k]=Date.now();return false;}finally{NG.loading=null;}})(); // senza il file SQL: niente impostazioni, vetrina visibile
 return NG.loading;
}

/* ---------- pagina del negozio (scheda nascosta «shop», a tutto schermo come le Impostazioni) ---------- */
let H={setTab:()=>{}};
/** @param {{setTab:Function}} h funzioni di ui.js (niente import circolari) */
export const setNegozioHooks=h=>{H={...H,...h};};

/** Disegna la pagina del negozio in #panel. */
export function renderShop(){
 const nome=window.dexMarchioAttivo?.()?.nome||'Dextera',v=vetrinaHtml();
 $('panel').innerHTML=`<div class="path pv-studio shop"><div class="card info studio"><div class="dxhd">${dexImg('curioso',48)}<div><div class="kick">${esc(nome)}</div><h2 id="shoph" tabindex="-1">🛍 Negozio</h2></div></div>
  <p class="mut">Che cosa puoi avere: corsi a pagamento o su iscrizione. Gli acquisti e le richieste d'iscrizione restano in ⚙️ Impostazioni → Iscrizioni e pagamenti.</p>
  ${v||'<p class="mut shopvuoto">Per ora qui non c\'è niente da acquistare.</p>'}
  <button class="btn alt" data-p="shopx">‹ Torna alla galassia</button></div></div>`;
 try{$('shoph').focus({preventScroll:true});}catch(e){}
 loadNegozioConf().catch(()=>{});
}
/** Clic nella pagina del negozio. @param {MouseEvent} e */
export function shopClick(e){
 const b=e.target.closest('[data-p]');if(!b||b.tagName==='INPUT')return;
 if(b.dataset.p==='shopx'){e.preventDefault();H.setTab('path');return;}
 if(vetrinaAzione(b))e.preventDefault();
}
