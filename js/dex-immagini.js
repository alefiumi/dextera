/* Immagini e animazioni di DEX caricate dal gestionale (rilascio 3 della sezione DEX, v0.174.0; spiegazione in docs/dex/gestionale.md).
   Una battuta di una diramazione può avere `img`: {f: ["img/<sha256>.webp", …], ms: durata di ogni immagine, giri: quante volte (0 = sempre)}.
   Una sola immagine = immagine ferma; da 2 a 12 = animazione. I file stanno nell'archivio pubblico `dextera-dex` di Supabase (scrive solo il
   super amministratore). L'app li scarica una volta, controlla che il contenuto corrisponda al nome (sha256), li tiene in Cache Storage
   (`dextera-dex-img`, così valgono offline) e li mostra come blob: (la CSP non permette immagini da altri indirizzi). Un'immagine che manca
   (senza rete la prima volta) non blocca niente: DEX usa la posa della battuta.
   Con «riduci movimento» un'animazione mostra solo l'ultima immagine. */
import {SUPABASE_URL} from './config.js';

const CACHE='dextera-dex-img',BUCKET='dextera-dex';
export const IMG_RE=/^img\/[0-9a-f]{64}\.(webp|png|jpg)$/;
export const urlPubblico=p=>SUPABASE_URL+'/storage/v1/object/public/'+BUCKET+'/'+p;
const BLOB=new Map();               // percorso → blob: pronto da mostrare
export const blobDi=p=>BLOB.get(p)||null;

const hex=buf=>[...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('');
export const sha256=async buf=>hex(await crypto.subtle.digest('SHA-256',buf));

// percorsi usati dalle diramazioni pubblicate
export const percorsiDi=rami=>[...new Set((Array.isArray(rami)?rami:[]).flatMap(r=>(r&&Array.isArray(r.righe)?r.righe:[]).flatMap(x=>x&&x.img&&Array.isArray(x.img.f)?x.img.f:[])).filter(p=>typeof p==='string'&&IMG_RE.test(p)))];

// prepara le immagini: dalla copia sul telefono o (con la rete) dall'archivio; toglie dalla copia quelle non più usate
export async function preparaImmagini(rami,{rete=true}={}){
 if(typeof caches==='undefined')return 0;
 const ps=percorsiDi(rami),c=await caches.open(CACHE);let n=0;
 for(const k of await c.keys()){const p=new URL(k.url).pathname.replace(/^\/dextera-dex-img\//,'');if(!ps.includes(p)){await c.delete(k);const u=BLOB.get(p);if(u){URL.revokeObjectURL(u);BLOB.delete(p);}}}
 for(const p of ps){
  if(BLOB.has(p)){n++;continue;}
  const chiave=new URL('/dextera-dex-img/'+p,location.origin).href;
  let r=await c.match(chiave);
  if(!r&&rete&&SUPABASE_URL){
   try{const x=await fetch(urlPubblico(p),{cache:'no-cache'});
    if(x.ok){const b=await x.arrayBuffer();
     if(b.byteLength<=524288&&await sha256(b)===p.slice(4,68)){const tipo=p.endsWith('.png')?'image/png':p.endsWith('.jpg')?'image/jpeg':'image/webp';
      r=new Response(b,{headers:{'Content-Type':tipo}});await c.put(chiave,r.clone());}}}catch(e){}
  }
  if(r){BLOB.set(p,URL.createObjectURL(await r.blob()));n++;}
 }
 return n;
}

// l'immagine di una battuta, pronta da mostrare (null se manca un file: si usa la posa)
export function visDi(img){
 if(!img||!Array.isArray(img.f)||!img.f.length)return null;
 const f=img.f.map(blobDi);if(f.some(x=>!x))return null;
 return {f,ms:Math.min(2000,Math.max(60,img.ms|0||150)),giri:Math.max(0,img.giri|0)};
}
const fermo=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
// <img> di DEX con un'immagine caricata: ferma, o animata (data-fr, la anima animaDex)
export function visHtml(v,px=40,cls='dex'){
 const anim=v.f.length>1&&!fermo(),src=anim?v.f[0]:v.f[v.f.length-1];
 const da=anim?` data-fr="${v.f.join(' ')}" data-ms="${v.ms}" data-giri="${v.giri}"`:'';
 if(anim)animaDex();
 return `<img class="${cls} dxcus" src="${src}"${da} style="--dx:${px}px" width="${px}" height="${px}" alt="" aria-hidden="true" decoding="async">`;
}
/* un solo orologio per tutte le animazioni sulla pagina; si ferma da solo quando non ce ne sono più */
let tick=null,vuoto=0;
export function animaDex(){
 if(tick||typeof document==='undefined')return;
 vuoto=0;tick=setInterval(()=>{
  const els=document.querySelectorAll('img[data-fr]');
  if(!els.length){if(++vuoto>100){clearInterval(tick);tick=null;}return;}vuoto=0;
  const now=performance.now();
  for(const el of els){
   if(!el.isConnected)continue;
   const f=el.dataset.fr.split(' '),ms=+el.dataset.ms||150,giri=+el.dataset.giri||0;
   if(!el.dataset.t0)el.dataset.t0=String(now);
   const i=Math.floor((now-+el.dataset.t0)/ms);
   if(giri&&i>=f.length*giri){el.src=f[f.length-1];delete el.dataset.fr;continue;}
   const s=f[i%f.length];if(el.getAttribute('src')!==s)el.src=s;
  }
 },40);
}
