/* Conteggio anonimo dei dispositivi (v0.118.0, gestionale: cruscotto). Una volta al giorno, con la rete, l'app manda a
   dextera_conta() (funzione pubblica, anche senza account) un numero a caso del dispositivo, se è installata, se c'è un account
   (sì/no, mai quale), la piattaforma (ios, android, desktop) e la versione. Niente nome, email, indirizzo o progressi.
   Serve a sapere quanti usano l'app senza account e quanti l'hanno installata. Si spegne dalle Impostazioni → Privacy e dati.
   Stato in localStorage dextera-uso {id, giorno, no}. Senza il file SQL (404) non succede nulla.
   Le prove non contano (v0.122.0): niente invio da localhost o da un browser automatico (navigator.webdriver), e il server conta
   solo le chiamate dalla pagina pubblicata (file SQL 20261213090000_dextera_conta_vera.sql). */
import {SUPABASE_URL,SUPABASE_KEY} from './config.js';
import {account as A} from './account.js';
import {isStandalone,appVersion} from './install.js';

const KEY='dextera-uso';
const read=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'null')||{};}catch(e){return {};}};
const write=o=>{try{localStorage.setItem(KEY,JSON.stringify(o));}catch(e){}};
const today=()=>new Date().toLocaleDateString('sv',{timeZone:'Europe/Rome'});
const uuid=()=>crypto.randomUUID?crypto.randomUUID():'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16));
export const usoOn=()=>!read().no;
export function setUso(on){const o=read();if(on)delete o.no;else{o.no=1;delete o.giorno;}write(o);if(on)contaUso();}
function piattaforma(){
 const u=navigator.userAgent||'';
 if(/iPhone|iPad|iPod/.test(u)||(/Macintosh/.test(u)&&navigator.maxTouchPoints>1))return 'ios';
 if(/Android/.test(u))return 'android';
 return /Windows|Macintosh|Linux|CrOS/.test(u)?'desktop':'altro';
}
let busy=false;
export async function contaUso(){
 if(busy||!SUPABASE_URL||!SUPABASE_KEY||!navigator.onLine||navigator.webdriver||/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname))return;
 const o=read();if(o.no||o.giorno===today())return;
 busy=true;
 try{
  if(!o.id){o.id=uuid();write(o);}
  const v=String((await appVersion().catch(()=>''))||'').replace(/^v/,'')||null; // appVersion() dà «v0.122.0»
  const r=await fetch(SUPABASE_URL+'/rest/v1/rpc/dextera_conta',{method:'POST',
   headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+SUPABASE_KEY,'Content-Type':'application/json'},
   body:JSON.stringify({p_id:o.id,p_installata:!!isStandalone(),p_account:!!A.user,p_piattaforma:piattaforma(),p_versione:v&&/^[0-9.]{1,20}$/.test(v)?v:null})});
  if(r.ok){const n=read();if(!n.no){n.giorno=today();write(n);}}
 }catch(e){}finally{busy=false;}
}
