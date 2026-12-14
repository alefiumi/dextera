/* Pacchetti di contenuto pubblicati dal gestionale (rilascio 1, v0.154.0; formato e controlli in js/pacchetto.js, spiegazione in docs/pacchetti.md).
   - refreshPacchetti(): l'elenco dei pubblicati da dextera_pacchetti() (anche senza account, al massimo 1,5 s, insieme a regole e struttura
     in loadContent()), copia in localStorage (dextera-pacchetti): vale anche offline. Senza il file SQL (404) resta la copia di prima; se il
     server dice «nessuno» la copia si svuota.
   - applyPacchetti(Q): controlla ogni pacchetto (formato, motori, app_min) e mette le domande dei quiz in app.UCBM con l'id
     q.pk.<pacchetto>.<attività>.<domanda> (maestria e ripasso su questa chiave, uguale tra le versioni).
   - Rilascio 2 (v0.155.0): pacchetti «modello3d» (strato in DexAtlante: l'atlante legge il .glb dalla stessa cache, o lo chiede all'app
     con il messaggio pkneed → pkScarica) e attività «trova3d» (play3dPk in ui.js).
   - File (immagini): si scaricano dall'archivio di Supabase (bucket pubblico dextera-pacchetti), si controlla l'impronta sha256 e si
     tengono in Cache Storage (dextera-pk-<id>-<versione>, una versione per pacchetto); la pagina li mostra come blob. Niente codice nei
     pacchetti: solo dati per i motori dell'app (startPack in lezione.js).
   - A pagamento (v0.162.0, file SQL 20261226090000_dextera_pacchetti_pagamento.sql): l'elenco si chiede con l'accesso della persona; i
     pacchetti non sbloccati arrivano «chiusi» (solo titolo, descrizione, dove e prodotto: pkChiusi, tessera col lucchetto nella Palestra);
     i file di quelli sbloccati si scaricano dall'archivio privato dextera-pacchetti-privati con l'accesso. Quando l'accesso finisce il
     pacchetto torna chiuso e fillPacchetti cancella la sua copia. */
import {SUPABASE_URL,SUPABASE_KEY} from './config.js';
import {valida,qId,percorso,sha256,cmpVer,EST} from './pacchetto.js';
import {appVersion} from './install.js';

const KEY='dextera-pacchetti',CP='dextera-pk-';
let mem=null,APPV='',OK=[],CHIUSI=[];
// accesso della persona (main.js passa la sessione di account.js; prima che l'account parta si legge la sessione salvata se non è scaduta)
let getTok=null;
export const setPkToken=f=>{getTok=f;};
async function tok(){
 try{if(getTok){const t=await getTok();if(t)return t;}}catch(e){}
 try{const s=JSON.parse(localStorage.getItem('dextera-auth')||'null');if(s&&s.access_token&&(s.expires_at||0)*1000>Date.now()+60000)return s.access_token;}catch(e){}
 return null;
}
const firma=l=>JSON.stringify(l.map(p=>p.id+'@'+p.versione+(p.chiuso?'#'+(Array.isArray(p.info?.attivita)?p.info.attivita.length:''):'')));
export function pkCfg(){
 if(mem)return mem;
 try{const c=JSON.parse(localStorage.getItem(KEY)||'null');mem=c&&Array.isArray(c.list)?c:{list:[]};}catch(e){mem={list:[]};}
 return mem;
}
export async function refreshPacchetti(ms=1500){
 try{APPV=await appVersion()||'';}catch(e){}
 if(!SUPABASE_URL||!SUPABASE_KEY)return false;
 const ac=new AbortController(),tm=setTimeout(()=>ac.abort(),ms);
 try{
  const t=await tok();
  const r=await fetch(SUPABASE_URL+'/rest/v1/rpc/dextera_pacchetti',{method:'POST',signal:ac.signal,
   headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+(t||SUPABASE_KEY),'Content-Type':'application/json'},body:'{}'});
  if(!r.ok)return false;
  const l=await r.json();if(!Array.isArray(l))return false;
  const prima=firma(pkCfg().list);
  mem={list:l.filter(p=>p&&(p.chiuso===true?typeof p.id==='string'&&p.info&&typeof p.info.titolo==='string':p.manifesto&&p.id===p.manifesto.id&&p.versione===p.manifesto.versione))};
  try{localStorage.setItem(KEY,JSON.stringify({...mem,t:Date.now()}));}catch(e){}
  return firma(mem.list)!==prima;
 }catch(e){return false;}
 finally{clearTimeout(tm);}
}

// pacchetti validi per questa app; le domande dei quiz entrano in Q (app.UCBM). corsi: Set degli id della mappa
export function applyPacchetti(Q,corsi){
 OK=[];CHIUSI=[];PRIV.clear();
 for(const k of Object.keys(Q))if(Q[k]&&Q[k].pk)delete Q[k]; // si riapplica quando cambia l'account: via le domande dei pacchetti di prima
 for(const p of pkCfg().list){
  if(p.chiuso){const i=p.info;CHIUSI.push({id:p.id,titolo:i.titolo,descrizione:typeof i.descrizione==='string'?i.descrizione:'',tipo:i.tipo,ambito:i.ambito,dove:i.dove&&typeof i.dove==='object'?i.dove:{},chiuso:true,
   // vetrina dei giochi (v0.165.0, file 20261228090000_dextera_pacchetti_vetrina.sql): solo titolo, descrizione, icona e motore
   attivita:(Array.isArray(i.attivita)?i.attivita:[]).filter(a=>a&&typeof a.id==='string'&&typeof a.titolo==='string'&&typeof a.motore==='string').slice(0,100).map(a=>({id:a.id,motore:a.motore,titolo:a.titolo,descrizione:typeof a.descrizione==='string'?a.descrizione:'',icona:typeof a.icona==='string'?a.icona:''})),prodotto:String(p.prodotto&&p.prodotto.nome||''),prodottoId:String(p.prodotto&&p.prodotto.id||'')});continue;}
  const m=p.manifesto,v=valida(m,{corsi});
  if(v.err.length){console.warn('Pacchetto «'+p.id+'» ignorato:',v.err);continue;}
  if(m.app_min&&APPV&&cmpVer(m.app_min,APPV)>0)continue;
  for(const a of m.attivita||[])if(a.motore==='quiz')a.domande.forEach((q,j)=>{
   Q[qId(m.id,a.id,q,j)]={sat:null,p:1,d:q.d,o:q.o.slice(),...(q.x?{x:q.x}:{}),...(q.grafico?{gr:q.grafico}:{}),...(q.s?{s:q.s.slice()}:{}),
    pk:{id:m.id,v:m.versione,img:q.img||null,alt:q.alt||'',stato:q.stato||'da verificare',fonte:q.fonte||''}};
  });
  OK.push(m);if(p.prodotto)PRIV.add(m.id);
 }
 return OK.length;
}
// pacchetti da mostrare nella Palestra con il corso aperto (dove.corsi vuoto = in tutti i corsi)
const perCorso=corso=>m=>!(m.dove&&m.dove.corsi&&m.dove.corsi.length)||(corso&&m.dove.corsi.includes(corso));
export const pkList=corso=>OK.filter(perCorso(corso));
// pacchetti a pagamento non sbloccati: {id, titolo, descrizione, tipo, ambito, dove, prodotto (nome)}
export const pkChiusi=corso=>CHIUSI.filter(perCorso(corso));
export const pkGet=(id,act)=>{const m=OK.find(x=>x.id===id);return m?{m,a:(m.attivita||[]).find(a=>a.id===act)||null}:null;};
// «Verificato» solo se il dato del pacchetto è segnato verificato o corretto (dal suo autore o da un docente)
export const pkVerificato=x=>x&&(x.stato==='verificato'||x.stato==='corretto');

/* ---------- file ---------- */
const local=(m,f)=>new URL('pacchetti/'+percorso(m,f),location.href).href; // chiave nella cache (nessun file vero a quell'indirizzo)
const PRIV=new Set(); // pacchetti a pagamento sbloccati: i file stanno nell'archivio privato
const remote=(m,f)=>SUPABASE_URL+'/storage/v1/object/'+(PRIV.has(m.id)?'authenticated/dextera-pacchetti-privati/':'public/dextera-pacchetti/')+percorso(m,f).split('/').map(encodeURIComponent).join('/');
const cname=m=>CP+m.id+'-'+m.versione;
const blobs=new Map();
async function fetchFile(m,f){
 const want=m.file&&m.file[f];if(!want)throw new Error('file non elencato: '+f);
 let h={};if(PRIV.has(m.id)){const t=await tok();if(!t)throw new Error(f+': serve l\'accesso');h={apikey:SUPABASE_KEY,Authorization:'Bearer '+t};}
 const r=await fetch(remote(m,f),{cache:'no-store',headers:h});
 if(!r.ok)throw new Error(f+': HTTP '+r.status);
 const buf=await r.arrayBuffer();
 if(buf.byteLength!==want.byte||await sha256(buf)!==want.sha256)throw new Error(f+': il file non è quello del manifesto');
 const ext=f.split('.').pop(),type=EST[ext]||'application/octet-stream';
 const res=new Response(buf,{headers:{'Content-Type':type}});
 try{await (await caches.open(cname(m))).put(local(m,f),res.clone());}catch(e){}
 return res;
}
// URL blob di un file (dalla cache, altrimenti dalla rete); null se non c'è
export async function pkFile(id,v,f){
 const k=id+'/'+v+'/'+f;if(blobs.has(k))return blobs.get(k);
 const m=OK.find(x=>x.id===id&&x.versione===v);if(!m)return null;
 let r=null;
 try{r=await (await caches.open(cname(m))).match(local(m,f));}catch(e){}
 if(!r)try{r=await fetchFile(m,f);}catch(e){return null;}
 const u=URL.createObjectURL(await r.blob());blobs.set(k,u);return u;
}
// riempie le immagini <img data-pkimg="id|versione|file"> di un pezzo di pagina; senza il file resta la descrizione
export function fillPkImgs(root){
 if(!root)return;
 for(const im of root.querySelectorAll('img[data-pkimg]')){
  const [id,v,f]=im.dataset.pkimg.split('|');im.removeAttribute('data-pkimg');
  pkFile(id,v,f).then(u=>{if(u){im.src=u;im.hidden=false;}else{const p=document.createElement('p');p.className='pkalt mut';p.textContent='Immagine non disponibile senza connessione: '+im.alt;im.replaceWith(p);}});
 }
}
// scarica in sottofondo i file dei pacchetti «subito» che mancano (uno alla volta) e cancella le versioni che non servono più
let filling=null;
export function fillPacchetti(){
 return filling||=(async()=>{
  try{
   const keep=new Set(OK.map(cname));
   for(const k of await caches.keys())if(k.startsWith(CP)&&!keep.has(k))await caches.delete(k);
   for(const m of OK){if(m.offline==='a richiesta')continue;
    const c=await caches.open(cname(m));
    for(const f of Object.keys(m.file||{}))if(!(await c.match(local(m,f))))await fetchFile(m,f);}
  }catch(e){/* senza rete: si riprova al prossimo avvio */}
  finally{filling=null;}
 })();
}
// file di un pacchetto «a richiesta»: si scaricano quando si apre un suo gioco
export function pkPrepara(id){pkScarica(id).catch(()=>{});}
// tutti i file di un pacchetto nella sua cache (anche il modello .glb, che l'atlante legge da lì): true se ci sono tutti
export async function pkScarica(id){
 const m=OK.find(x=>x.id===id);if(!m)return false;
 try{const c=await caches.open(cname(m));
  for(const f of Object.keys(m.file||{}))if(!(await c.match(local(m,f))))await fetchFile(m,f);
  return true;}catch(e){return false;}
}
// file di un pacchetto come dati (giochi HTML, js/giocohtml.js): {percorso: {type, buf}}, scaricati se mancano; null se non ci sono tutti
export async function pkDati(id){
 const m=OK.find(x=>x.id===id);if(!m)return null;
 if(!(await pkScarica(id)))return null;
 const out={};
 try{const c=await caches.open(cname(m));
  for(const f of Object.keys(m.file||{})){if(f.endsWith('.glb'))continue;const r=await c.match(local(m,f));if(!r)return null;
   out[f]={type:EST[f.split('.').pop()]||'application/octet-stream',buf:await r.arrayBuffer()};}
 }catch(e){return null;}
 return out;
}
