/* Battute di DEX pubblicate dal gestionale (v0.172.0, chiesto dall'autore il 15/12/2026; spiegazione in docs/dex/gestionale.md).
   Il server (dextera_dex(), anche senza account) dà l'ultima versione: {versione, battute: {"<momento>": {posa, righe: [{t, p, f, ok}]}}}.
   momento = chiave di DIALOGHI o CONSIGLI (js/dex-dialoghi.js) o «tour.<passo>» (TOUR). Copia sul telefono in localStorage
   (dextera-dex-battute), così vale anche offline. Le battute pubblicate sostituiscono quelle del codice momento per momento; ogni battuta
   si ricontrolla qui (stessi controlli del gestionale e del server): solo i segnaposto che quel momento conosce già, niente HTML, pose
   esistenti. Un momento senza battute valide, o assente, resta come nel codice. Le regole su quando DEX parla restano nel codice (dex-voce.js). */
import {SUPABASE_URL,SUPABASE_KEY} from './config.js';
import {DIALOGHI,TOUR,CONSIGLI,ASSET} from './dex-dialoghi.js';
import {preparaImmagini} from './dex-immagini.js';
import {impostaAnim,animPubblicate,fileDi} from './dex-anim.js';

const KEY='dextera-dex-battute';
export const POSE=Object.keys(ASSET).filter(p=>p!=='icona'&&!p.startsWith('forma-'));
export const segnaposti=t=>[...String(t).matchAll(/\{([a-z]+)\}/g)].map(m=>m[1]);
// parole come le conta chi legge: le emoji e la punteggiatura da sole non contano
export const parole=t=>String(t).trim().split(/\s+/).filter(w=>/[\p{L}\p{N}]/u.test(w)).length;

// copia delle battute del codice, presa prima di ogni modifica (serve anche al gestionale: «come nel codice»)
const ORIG={};
for(const [k,d] of Object.entries({...DIALOGHI,...CONSIGLI}))
 ORIG[k]=d.passi?{tipo:'dialogo',posa:d.posa,righe:d.passi.map(x=>({t:x.testo,p:x.posa,...(x.forme?{f:true}:{})}))}
  :{tipo:'frasi',posa:d.posa,righe:d.frasi.map(t=>({t}))};
for(const [k,a] of Object.entries(TOUR))ORIG['tour.'+k]={tipo:'dialogo',tour:true,righe:a.map(x=>({t:x.testo,p:x.posa}))};
for(const o of Object.values(ORIG))o.vars=[...new Set(o.righe.flatMap(r=>segnaposti(r.t)))];
export const codice=()=>JSON.parse(JSON.stringify(ORIG));

// perché una battuta non va (testo per chi scrive), '' se va bene; `misura` controlla anche le 4–16 parole (solo il gestionale)
export function erroreRiga(k,r,misura=false){
 const o=ORIG[k];if(!o)return 'Momento sconosciuto.';
 const t=r&&typeof r.t==='string'?r.t.trim():'';
 if(!t)return 'Battuta vuota.';
 if(t.length>200)return 'Più di 200 caratteri.';
 if(/[<>]/.test(t))return 'Niente < e >.';
 const ign=segnaposti(t).filter(v=>!o.vars.includes(v));
 if(ign.length)return 'Segnaposto sconosciuto: {'+ign[0]+'}. '+(o.vars.length?'Qui valgono '+o.vars.map(v=>'{'+v+'}').join(' '):'Qui non ne valgono')+'.';
 if(/[{}]/.test(t.replace(/\{[a-z]+\}/g,'')))return 'Graffa senza segnaposto: le { } servono solo per i segnaposto.';
 if(o.tipo==='dialogo'&&!POSE.includes(r.p))return 'Scegli la posa.';
 if(misura){const n=parole(t);if(n<4||n>16)return n+(n===1?' parola':' parole')+': la misura è 4–16.';}
 return '';
}
export const rigaValida=(k,r)=>!erroreRiga(k,r);

/* v0.190.0 (chiesto dall'autore il 16/12/2026): varianti per galassia («g:<id>») e per ente («e:<id>»), con solo i momenti cambiati.
   Vince la più specifica, momento per momento: ente, poi galassia, poi le predefinite. Il contesto (galassia aperta, ente attivo) lo dà
   chi chiama setContestoBattute (main.js); aggiornaContestoBattute() riapplica solo se è cambiato. */
let BASE=null,VAR={},CTX=()=>({gal:'',ente:''}),CK='';
export const setContestoBattute=f=>{CTX=f;};
const VK=/^[ge]:[a-z0-9][a-z0-9_-]{0,39}$/;
function varianti(x){const o={};if(x&&typeof x==='object'&&!Array.isArray(x))for(const [k,v] of Object.entries(x))if(VK.test(k)&&v&&typeof v==='object'&&!Array.isArray(v))o[k]=v;return o;}
export function contesto(){let c={};try{c=CTX()||{};}catch(e){}return {gal:String(c.gal||''),ente:String(c.ente||'')};}
// il momento k da usare: variante dell'ente, poi della galassia, poi le predefinite (una variante con righe non valide non conta)
function scegli(k,c){
 for(const s of [c.ente&&'e:'+c.ente,c.gal&&'g:'+c.gal]){if(!s)continue;const v=VAR[s]&&VAR[s][k];
  if(v&&Array.isArray(v.righe)&&v.righe.some(r=>rigaValida(k,r)))return v;}
 return BASE&&typeof BASE==='object'?BASE[k]:null;
}
export function aggiornaContestoBattute(){const c=contesto(),k=c.gal+'|'+c.ente;if(k===CK)return false;applicaBattute(BASE,VAR);return true;}
// mette le battute pubblicate al posto di quelle del codice (B vuoto o null: tutto come nel codice); restituisce i momenti cambiati
export function applicaBattute(B,V){
 BASE=B&&typeof B==='object'?B:null;if(V!==undefined)VAR=varianti(V);
 const c=contesto();CK=c.gal+'|'+c.ente;
 let n=0;
 for(const [k,o] of Object.entries(ORIG)){
  const v=scegli(k,c);
  const rs=v&&Array.isArray(v.righe)?v.righe.filter(r=>rigaValida(k,r)).slice(0,20):[];
  const usa=rs.length?rs:o.righe;if(rs.length)n++;
  if(o.tour){const a=TOUR[k.slice(5)];a.splice(0,a.length,...usa.map(r=>({posa:r.p,testo:r.t.trim()})));continue;}
  const d=DIALOGHI[k]||CONSIGLI[k];
  if(o.tipo==='dialogo')d.passi.splice(0,d.passi.length,...usa.map(r=>({posa:r.p,testo:r.t.trim(),...(r.f?{forme:typeof r.fa==='string'&&/^[sa]:[a-z0-9][a-z0-9-]{0,39}$/.test(r.fa)?r.fa:true}:{})})));
  else d.frasi.splice(0,d.frasi.length,...usa.map(r=>r.t.trim()));
  d.posa=rs.length&&POSE.includes(v.posa)?v.posa:o.posa;
 }
 return n;
}

let ver=0,RAMI=[];
try{const c=JSON.parse(localStorage.getItem(KEY)||'null');if(c&&c.battute){applicaBattute(c.battute,c.varianti||{});ver=c.versione||0;RAMI=Array.isArray(c.rami)?c.rami:[];impostaAnim(c.anim);}}catch(e){}
export const versioneBattute=()=>ver;
// v0.173.0: diramazioni pubblicate insieme alle battute (js/dex-rami.js le controlla e le sceglie)
export const ramiPubblicati=()=>RAMI;
// v0.174.0: immagini e animazioni delle diramazioni, dalla copia sul telefono (subito) e poi dall'archivio
// v0.180.0: anche i file delle animazioni scelte per le galassie (js/dex-anim.js)
// quando arrivano file nuovi l'evento «dex-immagini» fa ridisegnare la schermata (path.js), così si vedono già in questa apertura
let pronte=0;
const prepara=rete=>{const anim=fileDi(animPubblicate());if(!RAMI.length&&!anim.length)return Promise.resolve(0);
 return preparaImmagini(RAMI,{rete,anim}).then(n=>{if(rete&&n>pronte&&typeof dispatchEvent==='function')dispatchEvent(new CustomEvent('dex-immagini'));pronte=Math.max(pronte,n);return n;}).catch(()=>0);};
export const immaginiPronte=prepara(false);

// rilegge l'ultima versione dal server; true se è cambiata
export async function refreshDexBattute(ms=1500){
 if(!SUPABASE_URL||!SUPABASE_KEY)return false;
 const ac=new AbortController(),tm=setTimeout(()=>ac.abort(),ms);
 try{
  const r=await fetch(SUPABASE_URL+'/rest/v1/rpc/dextera_dex',{method:'POST',signal:ac.signal,
   headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+SUPABASE_KEY,'Content-Type':'application/json'},body:'{}'});
  if(!r.ok)return false;   // senza il file SQL (404) resta la copia di prima
  const c=await r.json();
  if(c===null){if(ver){try{localStorage.removeItem(KEY);}catch(e){}applicaBattute(null,{});impostaAnim(null);ver=0;RAMI=[];return true;}return false;}
  if(!c||typeof c!=='object'||!c.battute)return false;
  if((c.versione||0)===ver){prepara(true);return false;}   // file non ancora scaricati (prima volta senza rete)
  const rami=Array.isArray(c.rami)?c.rami:[],anim=c.anim&&typeof c.anim==='object'?c.anim:null,vari=varianti(c.varianti);
  try{localStorage.setItem(KEY,JSON.stringify({versione:c.versione||0,battute:c.battute,rami,anim,varianti:vari,t:Date.now()}));}catch(e){}
  applicaBattute(c.battute,vari);ver=c.versione||0;RAMI=rami;impostaAnim(anim);
  prepara(true);return true;
 }catch(e){return false;}
 finally{clearTimeout(tm);}
}
