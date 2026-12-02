/* Controllo anti-robot (Cloudflare Turnstile) per accesso, registrazione, recupero della password e reinvio delle email.
   Supabase (Authentication → Attack Protection) verifica il gettone con la chiave segreta, che sta solo nel pannello di Supabase.
   Qui c'è solo la chiave del sito (pubblica, TURNSTILE_KEY in config.js). Ogni gettone vale una volta: captcha() ne chiede uno
   nuovo a ogni chiamata. Di solito il controllo è invisibile; se Cloudflare chiede di toccare la casella, compare un riquadro.
   La libreria di Cloudflare si scarica solo la prima volta che serve (accedere richiede comunque la rete).
   In locale (localhost) si usa la chiave di prova di Cloudflare, che passa sempre: con il CAPTCHA acceso su Supabase quel
   gettone viene rifiutato, quindi in locale si prova l'accesso solo con il CAPTCHA spento. */
import {TURNSTILE_KEY} from './config.js';
const LOCAL=/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
const KEY=LOCAL?'1x00000000000000000000AA':TURNSTILE_KEY;
const NOLIB='Non riesco a caricare il controllo anti-robot: controlla la connessione e riprova.';
const FAIL='Controllo anti-robot non riuscito: riprova.';
let lib=null;
function load(){
 if(window.turnstile)return Promise.resolve(window.turnstile);
 if(!lib)lib=new Promise((ok,ko)=>{
  const s=document.createElement('script');
  s.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';s.async=true;
  s.onload=()=>window.turnstile?ok(window.turnstile):(lib=null,ko(new Error(NOLIB)));
  s.onerror=()=>{lib=null;s.remove();ko(new Error(NOLIB));};
  document.head.appendChild(s);
 });
 return lib;
}
// gettone per una chiamata di Supabase Auth (undefined se la chiave non è configurata: Supabase senza CAPTCHA lo ignora)
export async function captcha(){
 if(!KEY)return undefined;
 const ts=await load();
 return new Promise((ok,ko)=>{
  const box=document.createElement('div');
  box.setAttribute('role','dialog');box.setAttribute('aria-label','Controllo anti-robot');
  Object.assign(box.style,{position:'fixed',left:'50%',top:'50%',transform:'translate(-50%,-50%)',zIndex:'2147483000',
   display:'flex',flexDirection:'column',alignItems:'center',gap:'8px',borderRadius:'12px',font:'15px system-ui,sans-serif'});
  const txt=document.createElement('p');txt.textContent='Conferma di non essere un robot';
  Object.assign(txt.style,{margin:'0',display:'none'});
  const slot=document.createElement('div');
  box.append(txt,slot);document.body.appendChild(box);
  let id=null,done=false;
  const end=(f,v)=>{if(done)return;done=true;clearTimeout(t);try{if(id!==null)ts.remove(id);}catch(e){}box.remove();f(v);};
  const t=setTimeout(()=>end(ko,new Error(FAIL)),120000);
  try{
   id=ts.render(slot,{sitekey:KEY,language:'it',appearance:'interaction-only',theme:'auto',
    callback:tok=>end(ok,tok),
    'error-callback':()=>{end(ko,new Error(FAIL));return true;},
    'timeout-callback':()=>end(ko,new Error(FAIL)),
    'before-interactive-callback':()=>{txt.style.display='';
     Object.assign(box.style,{background:'var(--card,#fff)',color:'var(--ink,#1f2a30)',padding:'14px 16px',
      border:'1px solid var(--line,#e3ded2)',boxShadow:'0 10px 30px rgba(0,0,0,.25)'});}});
  }catch(e){end(ko,new Error(FAIL));}
 });
}
