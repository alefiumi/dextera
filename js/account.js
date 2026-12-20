/* Account facoltativo (Supabase): senza account si gioca come sempre e tutto resta sul dispositivo.
   Con l'account i progressi locali si uniscono a quelli del server (si tiene il valore più alto) e le partite finite
   partono dalla coda locale (state.queue) quando c'è rete. La libreria si carica solo se serve.
   L'accesso si fa nella schermata di avvio (gate.js); qui ci sono le funzioni e il riquadro Account del profilo. */
import {syncImmagini} from './immagini.js'; // v0.276.0: immagini per i dati da ricordare
import {syncRitmo} from './ritmo.js'; // v0.277.0: giorni e ora di studio (senza docente)
import {inviaEventi} from './eventi.js';
import {S,save,head,onSave,queue,resetLocal} from './state.js';
import {toast,notify} from './util.js';
import {reports,setFlagged,flaggedAge} from './segnala.js';
import {syncFlotta,missing as fleetMissing,SQL_FILE as FLEET_SQL,probePx,PX,PX_SQL} from './flotta.js';
import {NEW_BADGES,isPpVariant} from './badges.js';
import {applyStudio,ppAll,fromLegacy,legacyText} from './percorso.js';
import {SUPABASE_URL,SUPABASE_KEY} from './config.js';
import {captcha} from './captcha.js';

export const configured=!!(SUPABASE_URL&&SUPABASE_KEY);
const A={sb:null,user:null,profile:null,busy:false,msg:'',err:'',warn:'',view:'',lastSync:null,syncing:false};
const listeners=[];
const onChange=()=>listeners.forEach(f=>f());
/**
 * Stato dell'account condiviso con gate.js, impostazioni e gli altri moduli: sb (client Supabase), user, profile, busy, msg, err,
 * warn, view, lastSync, syncing, più i segni aggiunti strada facendo (recovery, first, conflict, choice, recMfa, unconfirmed,
 * *Missing per i file SQL mancanti, azzMsg…). Si legge; i cambiamenti passano dalle funzioni di questo file.
 * @type {object}
 */
export const account=A;
/**
 * @param {function(): void} f chiamata a ogni cambiamento dello stato dell'account (onChange)
 */
export const addAccountListener=f=>{listeners.push(f);};

// la sessione salvata da supabase-js: se c'è (o si torna dal login con Google) si carica subito la libreria.
// Chiave propria (AUTH_KEY): BodyMania sta sulla stessa origine e usa la chiave predefinita sb-<progetto>-auth-token;
// con una chiave diversa le due app non si leggono né si cancellano la sessione a vicenda (uscire da una non esce dall'altra).
const AUTH_KEY='dextera-auth';
export const hasSession=()=>{try{return !!localStorage.getItem(AUTH_KEY);}catch(e){return false;}};
/**
 * @returns {boolean} true se l'indirizzo contiene il ritorno di un accesso (code, access_token o error_description)
 */
export const backFromOAuth=()=>/[?&#](code|access_token|error_description)=/.test(location.search+location.hash);

/* Ultimo account usato su questo dispositivo: {uid, email, dirty}. dirty = progressi salvati qui e non ancora inviati
   (per esempio giocando offline). Resta anche se la sessione scade: all'avvio con rete si chiede di accedere di nuovo. */
const AKEY='dextera-acct';
export const lastAccount=()=>{try{return JSON.parse(localStorage.getItem(AKEY)||'null');}catch(e){return null;}};
const setLast=v=>{try{v?localStorage.setItem(AKEY,JSON.stringify(v)):localStorage.removeItem(AKEY);}catch(e){}};
const markDirty=d=>{const a=lastAccount();if(a&&a.dirty!==d){a.dirty=d;setLast(a);}};

/**
 * Carica una volta vendor/supabase.js con un tag script (niente se window.supabase c'è già).
 * @returns {Promise<void>} rifiutata con Error('libreria non caricata') se lo script non si carica
 */
function loadLib(){
 if(window.supabase)return Promise.resolve();
 return new Promise((ok,ko)=>{const s=document.createElement('script');s.src='vendor/supabase.js';s.onload=ok;s.onerror=()=>ko(new Error('libreria non caricata'));document.head.appendChild(s);});
}
/**
 * Client Supabase unico (A.sb), creato al primo uso: sessione in localStorage 'dextera-auth' (mai la chiave di BodyMania), flusso PKCE.
 * Registra onAuthStateChange (recupero password, primo accesso con password temporanea, cambio di utente: aggiorna 'dextera-acct'
 * e programma sync(true)). Con un link «implicit» (#access_token…) apre la sessione con setSession e poi pulisce l'indirizzo.
 * @returns {Promise<object>} il client supabase-js
 * @throws {Error} se la libreria non si carica
 */
async function client(){
 if(A.sb)return A.sb;
 await loadLib();
 // Link delle email mandate dal gestionale (nuova password, conferma): arrivano con l'accesso nell'indirizzo (#access_token=…, flusso
 // «implicit», perché il codice PKCE resterebbe nel browser dell'amministratore). Il client PKCE li rifiuta: li togliamo dall'indirizzo
 // prima di crearlo e apriamo la sessione con setSession. type=recovery → schermata «Scegli una nuova password», come il link dell'app.
 const h=new URLSearchParams(location.hash.slice(1)),imp=h.get('access_token')&&h.get('refresh_token')?{access_token:h.get('access_token'),refresh_token:h.get('refresh_token'),type:h.get('type')}:null;
 // L'indirizzo si pulisce solo dopo setSession: alla prima apertura il service worker può ricaricare la pagina (contenuti nuovi) e il
 // link andrebbe perso. Intanto il client non guarda l'indirizzo (detectSessionInUrl spento), così non rifiuta il link.
 A.sb=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{storageKey:AUTH_KEY,persistSession:true,autoRefreshToken:true,detectSessionInUrl:!imp,flowType:'pkce'}});
 A.sb.auth.onAuthStateChange((ev,session)=>{
  // link "Password dimenticata": schermata a tutto schermo per la nuova password (gate.js), non il profilo
  if(ev==='PASSWORD_RECOVERY'){A.recovery=true;A.view='';A.msg='';}
  // account creato dal gestionale (password temporanea o invito): al primo accesso si sceglie la password e si accettano i termini
  if(session&&session.user&&session.user.user_metadata&&session.user.user_metadata.dx_cambia_pw&&A.firstDone!==session.user.id){A.recovery=true;A.first=true;A.view='';A.msg='';}
  const u=session?session.user:null,changed=(u&&u.id)!==(A.user&&A.user.id);A.user=u;if(changed)A.profile=null;
  if(!u){A.profile=null;onChange();return;}
  // "dirty" vale per l'account a cui si riferisce: entrando con un altro account non si porta dietro
  if(changed){const l=lastAccount(),same=l&&l.uid===u.id;A.prevDirty=!!(l&&!same&&l.dirty);setLast({uid:u.id,email:u.email||'',dirty:!!(same&&l.dirty)});setTimeout(()=>sync(true),0);} // fuori dalla callback, come chiede supabase-js
 });
 if(imp){
  if(imp.type==='recovery'||imp.type==='invite'){A.recovery=true;A.first=imp.type==='invite';A.view='';A.msg='';}
  const {error}=await A.sb.auth.setSession({access_token:imp.access_token,refresh_token:imp.refresh_token}).catch(e=>({error:e}));
  history.replaceState(null,'',location.pathname+location.search);
  if(error){A.recovery=false;A.msg='Il link non vale più: chiedine uno nuovo con «Password dimenticata».';}
 }
 return A.sb;
}

let started=false;
/* Avvio (chiamato dalla schermata di avvio). Restituisce:
   'ok' sessione valida e progressi sincronizzati · 'offline' sessione salvata ma niente rete (si gioca in locale)
   'expired' c'era un account ma la sessione non vale più · 'none' nessun account su questo dispositivo */
/* Rete. online() a volte dice "senza rete" anche quando c'è (Mac con VPN o schede di rete virtuali, alcuni Chrome):
   quando lo dice si prova davvero a raggiungere Supabase, e se risponde si considera la rete presente. */
let netOk=false;
export const online=()=>navigator.onLine||netOk;
/**
 * Controllo vero della rete quando navigator.onLine dice «senza rete»: richiesta no-cors a SUPABASE_URL/auth/v1/health (4 s al massimo).
 * Aggiorna netOk, letto da online().
 * @returns {Promise<boolean>} true se la rete c'è
 */
export async function checkNet(){
 if(navigator.onLine){netOk=false;return true;}
 if(!configured)return false;
 try{const c=new AbortController(),t=setTimeout(()=>c.abort(),4000);await fetch(SUPABASE_URL+'/auth/v1/health',{mode:'no-cors',cache:'no-store',signal:c.signal});clearTimeout(t);netOk=true;}
 catch(e){netOk=false;}
 return netOk;
}
addEventListener('offline',()=>checkNet().then(()=>onChange()));
addEventListener('online',()=>{netOk=false;onChange();});
/**
 * Avvio dell'account (vedi il commento sopra per gli esiti). La prima volta aggancia onSave (segna 'dextera-acct' dirty e programma
 * l'invio) e l'evento 'online'. Con una sessione valida e la rete chiama auth.getUser() e sync(true); una sessione revocata si
 * chiude solo in locale.
 * @returns {Promise<'ok'|'offline'|'expired'|'none'>}
 */
export async function startAccount(){
 if(!configured)return 'none';
 if(!started){started=true;onSave(()=>{if(lastAccount())markDirty(true);syncSoon();});addEventListener('online',()=>syncSoon(0));}
 if(!hasSession()&&!backFromOAuth())return lastAccount()?'expired':'none';
 try{const sb=await client();const {data}=await sb.auth.getSession();A.user=data.session?data.session.user:null;}
 catch(e){return online()?'expired':'offline';}
 if(backFromOAuth())history.replaceState(null,'',location.pathname); // toglie dall'indirizzo il codice del ritorno da Google
 if(!A.user)return lastAccount()?'expired':'none';
 if(!online()){onChange();return 'offline';}
 // la sessione salvata può essere stata revocata (password cambiata, utente tolto): lo dice solo il server
 const {data:gu,error}=await A.sb.auth.getUser();
 if(!error&&gu&&gu.user)A.user=gu.user; // metadati aggiornati (informativa accettata su un altro dispositivo)
 if(error&&(error.status===401||error.status===403||/session|jwt|not found/i.test(error.message||''))){
  try{await A.sb.auth.signOut({scope:'local'});}catch(e){}A.user=null;A.profile=null;return 'expired';
 }
 if(error){onChange();return 'offline';} // server non raggiungibile: si gioca in locale e si riprova dopo
 await sync(true);return 'ok';
}

/* ---------- accesso ---------- */
export const CONTATTO='alessandro.fiumicelli@gmail.com';
const ERR={'Invalid login credentials':'Email o password sbagliate.','User is banned':'Questo account è in cancellazione. Entro 30 giorni dalla richiesta puoi chiederne il ripristino scrivendo a '+CONTATTO+'.','Email not confirmed':'Conferma prima l\'email: ti abbiamo mandato un link.',
 'User already registered':'Questa email è già registrata: accedi.','Password should be at least 6 characters.':'La password deve avere almeno 6 caratteri.'};
/**
 * @param {*} e errore di Supabase Auth o di rete
 * @returns {string} messaggio in italiano per la persona
 */
const it=e=>ERR[e&&e.message]||(/captcha/i.test(e&&(e.code||e.message)||'')&&!/anti-robot/.test(e.message)?'Controllo anti-robot non riuscito: riprova.':'')||(!online()?'Serve la connessione.':/fetch|network|load failed/i.test(e&&e.message||'')?'Server non raggiungibile: riprova tra poco.':(e&&e.message)||'Errore');
/**
 * Esegue un'azione dell'account con A.busy acceso; un errore diventa A.err (tradotto con it). Avvisa i listener prima e dopo.
 * @param {function(): Promise<void>} f azione
 * @returns {Promise<void>} non viene mai rifiutata
 */
async function run(f){A.busy=true;A.err='';A.msg='';onChange();try{await f();}catch(e){A.err=it(e);}A.busy=false;onChange();}
// A.unconfirmed: email registrata ma non ancora confermata; nella vista Accedi compare "Rimanda l'email di conferma"
export const signIn=(email,pw)=>run(async()=>{const {error}=await (await client()).auth.signInWithPassword({email,password:pw,options:{captchaToken:await captcha()}});
 if(error){if(error.code==='email_not_confirmed'||error.message==='Email not confirmed')A.unconfirmed=email;throw error;}A.unconfirmed='';A.view='';});
// nuova email di conferma per chi l'ha persa o cancellata (Supabase accetta una richiesta al minuto per indirizzo)
export const resendConfirm=email=>run(async()=>{
 if(!email)throw new Error('Scrivi la tua email.');
 const {error}=await (await client()).auth.resend({type:'signup',email,options:{emailRedirectTo:location.origin+location.pathname,captchaToken:await captcha()}});
 if(error)throw /after \d+ seconds|rate limit/i.test(error.message||'')?new Error('Hai già chiesto un\'email da poco: riprova tra un minuto.'):error;
 A.unconfirmed=email;A.msg='Ti abbiamo rimandato l\'email di conferma a '+email+': tocca il link, poi accedi qui. Se non la trovi, guarda nello spam.';A.view='login';
});
// versione dell'informativa sulla privacy accettata alla registrazione (resta nei metadati dell'utente su Supabase)
// Chiavi con il prefisso dx_ (v0.221.0): privacy_v e terms_v nei metadati sono anche di BodyMania (stesso account), che ha la sua informativa.
// Quando cambia privacy.html o termini.html si aggiorna qui la data: chi ha accettato una versione diversa la riaccetta all'accesso (needTerms).
export const PRIVACY_V='2026-12-20',TERMS_V='2026-12-03'; // versioni in vigore: le date stampate nelle due pagine (.2 = seconda revisione dello stesso giorno)
/**
 * @returns {{dx_privacy_v: string, dx_terms_v: string, dx_privacy_at: string}} metadati dell'accettazione delle versioni in vigore
 */
const consenso=()=>({dx_privacy_v:PRIVACY_V,dx_terms_v:TERMS_V,dx_privacy_at:new Date().toISOString()});
// informativa e termini in vigore non ancora accettati con questo account: accesso con Google, account nati in BodyMania, versioni nuove
export const needTerms=()=>{const m=A.user&&A.user.user_metadata||{};return !!A.user&&(m.dx_privacy_v!==PRIVACY_V||m.dx_terms_v!==TERMS_V);};
// v0.223.0: rilegge l'utente dal server (metadati aggiornati, per esempio informativa accettata altrove o versione nuova) e avvisa
export async function refreshUser(){if(!A.sb||!A.user||!online())return;try{const {data}=await A.sb.auth.getUser();if(data&&data.user){A.user=data.user;onChange();}}catch(e){}}
/**
 * Salva nei metadati dell'utente (auth.updateUser) l'accettazione di informativa e termini in vigore; errori in A.err (run).
 * @returns {Promise<void>}
 */
export const acceptTerms=()=>run(async()=>{const {data,error}=await A.sb.auth.updateUser({data:consenso()});if(error)throw error;if(data&&data.user)A.user=data.user;});
// an: nome, cognome e telefono facoltativi (anagrafica): restano nei metadati dell'account finché non c'è la sessione, poi
// anagDaIscrizione() li porta in dextera_anagrafica e li toglie dai metadati
export const signUp=(email,pw,an)=>run(async()=>{
 const dx=an&&(an.nome||an.cognome||an.telefono)?{nome:an.nome||null,cognome:an.cognome||null,telefono:an.telefono||null}:null;
 const {data,error}=await (await client()).auth.signUp({email,password:pw,options:{emailRedirectTo:location.origin+location.pathname,captchaToken:await captcha(),
  data:{...consenso(),...(dx?{dx_anag:dx}:{})}}});if(error)throw error;
 if(!data.session){A.msg='Ti abbiamo mandato un\'email: tocca il link per confermare, poi accedi qui.';A.unconfirmed=email;}A.view=data.session?'':'login';
});
// prompt=select_account: Google mostra sempre l'elenco degli account invece di rientrare da solo nell'ultimo usato
export const google=()=>run(async()=>{const {error}=await (await client()).auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname,queryParams:{prompt:'select_account'}}});if(error)throw error;});
/**
 * Manda l'email per una nuova password (resetPasswordForEmail con il gettone anti-robot); ritorno all'app. Esito in A.msg o A.err.
 * @param {string} email
 * @returns {Promise<void>}
 */
export const resetPw=email=>run(async()=>{const {error}=await (await client()).auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname,captchaToken:await captcha()});if(error)throw error;A.msg='Se l\'email è registrata, ti arriva un link per scegliere una nuova password.';A.view='login';});
// uscendo i progressi restano sul dispositivo; si dimentica l'account, così all'avvio non si chiede più di accedere
export const signOut=()=>run(async()=>{
 // prima di uscire si inviano i progressi, ma solo se sono di questo account (con la domanda "altri progressi" aperta no)
 const mine=!A.conflict&&!(S.owner&&A.user&&S.owner.uid!==A.user.id);
 if(mine&&lastAccount()?.dirty&&online())await sync(false);
 await (await client()).auth.signOut({scope:'local'});setLast(null);A.user=null;A.profile=null;A.view='';A.conflict=null;A.choice=null;A.msg='Sei uscito: i progressi restano su questo dispositivo.';
});
// Password: nuova dal link di recupero (recover), cambio dal profilo (serve quella attuale, verificata con un client a parte che
// non tocca la sessione) o aggiunta per chi è entrato con Google. Dopo il cambio si chiudono le sessioni sugli altri dispositivi.
const PWERR={'New password should be different from the old password.':'La nuova password deve essere diversa da quella di prima.'};
/**
 * Chiude le sessioni dell'account sugli altri dispositivi (signOut scope 'others'); errori ignorati.
 * @returns {Promise<void>}
 */
async function closeOthers(){try{await A.sb.auth.signOut({scope:'others'});}catch(e){}}
// Account con la verifica in due passaggi (referenti e amministratori): Supabase cambia la password solo in una sessione aal2, quindi la
// schermata chiede il codice dell'app di autenticazione (A.recMfa) e lo verifica prima di salvare (v0.216.4).
const MFA_CODE='Scrivi il codice di 6 cifre dell\'app di autenticazione (verifica in due passaggi).';
/**
 * Decide se la schermata della nuova password deve chiedere il codice della verifica in due passaggi (sessione aal1 con un fattore
 * aal2): imposta A.recMfa una volta per sessione e avvisa i listener se cambia. Errori ignorati.
 * @returns {Promise<void>}
 */
export async function recMfa(){
 const u=A.user;if(!A.sb||!u||A.recMfaU===u)return;A.recMfaU=u; // di nuovo a ogni sessione nuova (A.user cambia oggetto)
 let need=false;try{const {data}=await A.sb.auth.mfa.getAuthenticatorAssuranceLevel();need=!!(data&&data.nextLevel==='aal2'&&data.currentLevel!=='aal2');}catch(e){}
 if(A.recMfaU!==u)return; // nel frattempo è arrivata un'altra sessione: vale la sua risposta
 A.recMfa=need;
 const was=A.recMfaShown;A.recMfaShown=A.recMfa;if(was!==A.recMfa)onChange();
}
/**
 * Verifica il codice TOTP sul primo fattore verificato (challengeAndVerify): la sessione passa ad aal2.
 * @param {string} code 6 cifre
 * @returns {Promise<void>}
 * @throws {Error} codice mal scritto, nessun fattore, codice sbagliato o scaduto (messaggi in italiano)
 */
async function mfaVerify(code){
 if(!/^[0-9]{6}$/.test(code||''))throw new Error(MFA_CODE);
 const {data:fs,error:ef}=await A.sb.auth.mfa.listFactors();if(ef)throw ef;
 const f=((fs&&fs.totp)||[]).find(x=>x.status==='verified');if(!f)throw new Error('Verifica in due passaggi non trovata: chiedi all\'amministratore di azzerarla.');
 const {error}=await A.sb.auth.mfa.challengeAndVerify({factorId:f.id,code});
 if(error)throw new Error(/invalid|expired|code/i.test(error.message||'')?'Il codice non è giusto o è scaduto: scrivi quello che vedi adesso nell\'app.':error.message);
 A.recMfa=false;
}
/**
 * Salva la password scelta dal link di recupero o al primo accesso (con il codice MFA se serve). Al primo accesso toglie dx_cambia_pw
 * e dx_invito dai metadati e salva l'accettazione dei termini. Poi chiude le altre sessioni e programma sync(true). Esito in A.msg o A.err.
 * @param {string} pw nuova password
 * @param {string} [code] codice della verifica in due passaggi, se A.recMfa
 * @returns {Promise<void>}
 */
export const recoverPassword=(pw,code)=>run(async()=>{
 if(A.recMfa)await mfaVerify(code);
 // primo accesso di un account creato dal gestionale: con la password si tolgono i segni e si salvano informativa e termini accettati
 const first=A.first,attrs=first?{password:pw,data:{dx_cambia_pw:null,dx_invito:null,...consenso()}}:{password:pw};
 const {data,error}=await A.sb.auth.updateUser(attrs);
 if(error&&(error.code==='insufficient_aal'||/AAL2/i.test(error.message||''))){A.recMfa=true;throw new Error(MFA_CODE);}
 if(error)throw new Error(PWERR[error.message]||error.message);
 if(data&&data.user)A.user=data.user;await closeOthers();A.recovery=false;setTimeout(()=>sync(true),0);
 if(first){A.first=false;A.firstDone=A.user&&A.user.id;A.msg='Password salvata: da ora entri con la tua email e questa password.';}
 else A.msg='Password cambiata. Le sessioni aperte su altri dispositivi sono state chiuse.';
});
/**
 * Cambia (verificando prima quella attuale con un client a parte, storageKey 'dextera-verifica', senza sessione salvata) o aggiunge
 * la password dell'account in uso; dopo un cambio chiude le sessioni sugli altri dispositivi. Esito in A.msg o A.err.
 * @param {string} pw nuova password
 * @param {string} [cur] password attuale (obbligatoria se l'account ne ha già una)
 * @returns {Promise<void>}
 */
export const setNewPassword=(pw,cur)=>run(async()=>{const had=hasPassword();
 if(had){
  if(!cur)throw new Error('Scrivi la password attuale.');
  const tmp=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:'dextera-verifica'}});
  const {error:e1}=await tmp.auth.signInWithPassword({email:A.user.email,password:cur,options:{captchaToken:await captcha()}});
  if(e1)throw new Error(/invalid/i.test(e1.message||'')?'La password attuale non è giusta.':e1.message);
  try{await tmp.auth.signOut({scope:'local'});}catch(e){}
 }
 const {data,error}=await A.sb.auth.updateUser({password:pw});if(error)throw new Error(PWERR[error.message]||error.message);if(data&&data.user)A.user=data.user;
 if(had)await closeOthers();
 A.msg=had?'Password cambiata. Le sessioni aperte su altri dispositivi sono state chiuse.':'Password aggiunta: ora puoi entrare anche con '+(A.user.email||'la tua email')+' e questa password.';A.view='';});
/**
 * @param {string} v vista del riquadro o della schermata di accesso ('', 'login', 'pw'…): azzera messaggi ed errori e avvisa i listener
 */
export const setView=v=>{A.view=v;A.err='';A.msg='';onChange();};
// scelta per i progressi di un altro account sul dispositivo (vedi sync)
export function resolveOwner(choice){A.choice=choice;A.conflict=null;sync(true);}
// l'account in uso ha già l'accesso con email e password?
export const hasPassword=()=>!!(A.user&&(A.user.identities||[]).some(i=>i.provider==='email'));
// Importa nell'account in uso i progressi del telefono (di un altro account). pw: password da aggiungere, così si entra sia con
// Google sia con email e password. oldPw: se c'è, elimina anche il vecchio account (in cancellazione per 30 giorni): si entra
// in quell'account con un client a parte, senza toccare la sessione in uso, e lo si cancella come farebbe lui dal profilo.
export async function importDevice({pw,oldEmail,oldPw}){
 const c=A.conflict;A.busy=true;A.err='';onChange();
 try{
  if(pw&&!hasPassword()){const {data,error}=await A.sb.auth.updateUser({password:pw});if(error)throw error;if(data&&data.user)A.user=data.user;}
  if(oldPw){
   const tmp=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:'dextera-vecchio'}});
   const {error:e1}=await tmp.auth.signInWithPassword({email:oldEmail,password:oldPw,options:{captchaToken:await captcha()}});
   if(e1)throw new Error(/invalid/i.test(e1.message||'')?'La password del vecchio account non è giusta.':e1.message);
   const {error:e2}=await tmp.rpc('delete_my_account');if(e2)throw e2;
   try{await tmp.auth.signOut({scope:'local'});}catch(e){}
  }
  try{const {data}=await A.sb.auth.getUser();if(data&&data.user)A.user=data.user;}catch(e){}
  A.busy=false;resolveOwner('merge');
 }catch(e){A.busy=false;A.err=it(e);A.conflict=c;onChange();}
}
// collega Google all'account in uso: poi si entra con Google nello stesso account (serve "manual linking" su Supabase)
export const hasGoogle=()=>!!(A.user&&(A.user.identities||[]).some(i=>i.provider==='google'));
/**
 * Collega Google all'account in uso (auth.linkIdentity, rimanda a Google); errori tradotti in A.err.
 * @returns {Promise<void>}
 */
export const linkGoogle=()=>run(async()=>{
 const {error}=await A.sb.auth.linkIdentity({provider:'google',options:{redirectTo:location.origin+location.pathname}});
 if(error)throw new Error(/manual linking/i.test(error.message||'')?'Su Supabase va attivato il collegamento manuale degli accessi (Authentication → Sign In / Providers → "Allow manual linking").'
  :/already/i.test(error.message||'')?'Questo account Google è già usato da un altro account Dextera: va prima cancellato quello.':error.message);
});

/* ---------- privacy: copia dei propri dati e cancellazione (GDPR, articoli 15, 17 e 20) ---------- */
// Tutti i dati che l'app ha su questa persona: quelli del dispositivo e, con l'account, quelli del server
// (le regole del database fanno leggere solo i propri).
export async function myData(){
 const out={app:'Dextera',creato_il:new Date().toISOString(),dispositivo:{progressi:S,immagini_per_ricordare:S.imm||{},giorni_e_ora_di_studio:S.ritmo||null,statistiche_anonime:(()=>{try{return JSON.parse(localStorage.getItem('dextera-uso')||'null');}catch(e){return null;}})(),notifiche:(()=>{try{return JSON.parse(localStorage.getItem('dextera-notifiche')||'null')?.items||[];}catch(e){return [];}})(),partite_da_inviare:queue.all(),eventi_da_inviare:(()=>{try{return JSON.parse(localStorage.getItem('dextera-eventi')||'null')?.q||[];}catch(e){return [];}})(),segnalazioni_da_inviare:reports.all()}};
 if(A.user&&A.sb&&online()){
  const sb=A.sb,uid=A.user.id;
  const [p,g,m,b,f,pp,ds,er,rv,cm,fd,cw,ca,dp]=await Promise.all([ownProfile(sb,uid),sb.from('game_results').select('*').eq('user_id',uid).order('played_at'),
   sb.from('mastery').select('item_id,level,updated_at'),sb.from('badge_assertions').select('badge_id,issued_at').eq('user_id',uid),
   sb.from('friendships').select('user_id,friend_id,status,created_at'),
   sb.from('path_progress').select('*').eq('user_id',uid),
   sb.from('dextera_settings').select('*').eq('user_id',uid),sb.from('error_reports').select('id,data_id,nota,valore,stato,creato_il').eq('user_id',uid),
   sb.from('review_items').select('item_id,intervallo,scadenza,ripassato_il,aggiornato_il').eq('user_id',uid).limit(10000),
   sb.from('constellation_members').select('constellation_id,precedente,cambiata_il,entrata_il').eq('user_id',uid),
   sb.from('fleet_days').select('*').eq('user_id',uid).order('giorno'),
   sb.from('crew_weeks').select('crew_id,settimana,pianeta,contributi').eq('user_id',uid),
   sb.from('crew_challenge_answers').select('challenge_id,giuste,risposto_il').eq('user_id',uid),
   sb.from('dextera_profili').select('copertina,vetrina,titolo,aggiornato_il').eq('user_id',uid)]);
  const st=await sb.from('dextera_studio').select('percorso,corsi,aggiornato_il').eq('user_id',uid); // fase 6 (senza il file SQL: errore, campo vuoto)
  const xp=await sb.from('dextera_percorsi_xp').select('percorso,xp,aggiornato_il').eq('user_id',uid); // più percorsi (stessa regola)
  const dc=await sb.from('dextera_casate').select('ambito,constellation_id,precedente,cambiata_il,entrata_il').eq('user_id',uid); // casate su due livelli
  const gr=await sb.rpc('dextera_miei_gruppi'); // v0.94.0: voti, eletti, annunci, banner caricati, segnalazioni fatte (senza il file: errore, campo vuoto)
  const ci=await sb.from('dextera_profili').select('copertina_img').eq('user_id',uid).maybeSingle();
  const az=await sb.from('dextera_azzeramenti').select('ambito,creato_il').eq('user_id',uid); // gestionale: azzeramenti fatti dall'amministratore
  const ta=await sb.from('dextera_azioni').select('quando,percorso,modo,cosa,xp,punti').eq('user_id',uid).order('quando'); // tabellone: azioni degli ultimi 7 giorni
  const nt=await sb.from('dextera_notifiche').select('tipo,gruppo,titolo,testo,link,creata_il,letta_il').order('creata_il'); // notifiche (senza il file: errore, campo vuoto)
  const cl=await sb.rpc('dextera_classi_mie'); // v0.118.0: classi in cui si è entrati (senza il file: errore, campo vuoto)
  const en=await sb.from('entitlements').select('prodotto,dal,al,creato_il').eq('user_id',uid); // contenuti di studio: accessi dati a mano
  const an=await sb.from('dextera_anagrafica').select('*').eq('user_id',uid).maybeSingle(); // dati personali (anagrafica, facoltativi)
  const isc=await sb.rpc('dextera_mie_iscrizioni'); // iscrizioni, rate e ricevute (senza il file: errore, campo vuoto)
  const ac=await sb.from('answer_counts').select('item_id,errori,giuste,aggiornato_il').eq('user_id',uid).limit(20000); // v0.214.0: risposte per voce (senza il file: errore, campo vuoto)
  const vi=await sb.from('dextera_visti').select('galassia,satellite,quando').eq('user_id',uid).order('quando'); // v0.234.0: «Leggi e guarda» visti (senza il file: errore, campo vuoto)
  const rt=await sb.from('dextera_ritmo').select('giorni,ora,saltato,aggiornato_il').eq('user_id',uid).maybeSingle(); // v0.277.0: giorni e ora di studio (senza il file: errore, campo vuoto)
  const im=await sb.from('dextera_immagini').select('voce,testo,aggiornata_il').eq('user_id',uid).order('voce'); // v0.276.0: immagini per i dati da ricordare (senza il file: errore, campo vuoto)
  // v0.237.0: registro delle risposte e delle azioni (a pagine da 1000; senza il file: errore, campo vuoto)
  const ev=await (async()=>{const out=[];for(let a=0;a<100000;a+=1000){const r=await sb.from('dextera_eventi').select('id,quando,sessione,verbo,attivita,oggetto,ente,galassia,corso,satellite,passo,risultato,contesto,app').eq('user_id',uid).order('quando').range(a,a+999);
   if(r.error)return out.length?{data:out}:{error:r.error};out.push(...(r.data||[]));if(!r.data||r.data.length<1000)break;}return {data:out};})();
  const cal=await sb.rpc('dextera_mio_calendario'); // v0.235.0: lezioni dal vivo delle mie classi, senza i link (senza il file: errore, campo vuoto)
  const doc=await sb.rpc('dextera_miei_documenti'); // documenti richiesti e consegnati, attestati (senza il file: errore, campo vuoto)
  out.account={email:A.user.email,dati_personali:an.error?null:an.data||null,iscrizioni_e_pagamenti:isc.error?null:isc.data&&isc.data.iscrizioni||null,documenti_e_attestati:doc.error?null:doc.data?{richiesti:doc.data.richiesti,documenti:doc.data.documenti,attestati:doc.data.attestati}:null,registrato_il:A.user.created_at,ultimo_accesso:A.user.last_sign_in_at,consenso_privacy:A.user.user_metadata||{},
   profilo:p.data,partite:g.data,maestria:m.data,badge:b.data,amicizie:f.data,percorso:pp.data,impostazioni:ds.data,segnalazioni:er.data,ripasso:rv.data,risposte_per_voce:ac.error?null:ac.data,leggi_e_guarda_visti:vi.error?null:vi.data,immagini_per_ricordare:im.error?null:im.data,giorni_e_ora_di_studio:rt.error?null:rt.data,risposte_e_azioni:ev.error?null:ev.data,calendario_delle_lezioni:cal.error||!cal.data?null:(cal.data.classi||[]).map(c=>({classe:c.nome,docente:!!c.docente,lezioni:(c.lezioni||[]).map(({link_live,link_registrazione,...l})=>l)})),
   flotta:{casata:cm.data,casata_grande_e_altri_percorsi:dc.data,giorni:fd.data,contributi_equipaggi:cw.data,risposte_sfide:ca.data,azioni_del_tabellone:ta.error?null:ta.data},copertina_e_titolo:dp.data,foto_di_copertina:ci.error?null:ci.data?.copertina_img||null,gruppi:gr.error?null:gr.data,cosa_studi:st.data,xp_per_percorso:xp.data,azzeramenti:az.error?null:az.data,accessi_ai_contenuti:en.error?null:en.data,notifiche:nt.error?null:nt.data,classi:cl.error?null:cl.data};
 }else if(A.user)out.account={email:A.user.email,nota:'Senza connessione: qui ci sono solo i dati del dispositivo.'};
 return out;
}
// cancella l'account sul server: subito bloccato e tolto da classifiche e amicizie, cancellato per sempre dopo 30 giorni
// (entro allora l'amministratore può ripristinarlo su richiesta), poi esce
export const deleteAccount=()=>run(async()=>{
 if(!online())throw new Error('Per cancellare l\'account serve la connessione.');
 const {error}=await A.sb.rpc('delete_my_account');
 if(error)throw new Error(/function|schema cache|does not exist/i.test(error.message||'')?'Sul server manca la funzione di cancellazione: va applicato il file supabase/migrations/20261119100000_privacy_sicurezza.sql.':error.message);
 try{await A.sb.auth.signOut({scope:'local'});}catch(e){}
 setLast(null);A.user=null;A.profile=null;A.deleted=true;
});

/* ---------- profilo (nome, ruolo, presentazione, foto) ---------- */
export const NAME_RE=/^[A-Za-z0-9_.]{3,20}$/;
export const NAME_RULE='Da 3 a 20 caratteri: lettere, numeri, punto e trattino basso (niente spazi).';
// salva sul dispositivo e, con l'account, sul server; il nome deve essere libero (unico tra gli iscritti)
export const saveProfile=f=>run(async()=>{
 if(A.user&&!NAME_RE.test(f.name||''))throw new Error(NAME_RULE);
 if(A.user&&f.name!==(A.profile&&A.profile.username)){
  if(!online())throw new Error('Per cambiare il nome serve la connessione (deve essere libero).');
  const {error}=await A.sb.from('profiles').update({username:f.name}).eq('id',A.user.id);
  if(error)throw new Error(error.code==='23505'?'Questo nome è già preso.':error.message);
  A.profile.username=f.name;
 }
 Object.assign(S.prof,f,{t:Date.now()});save();
 if(A.user)await pushProfile();
 A.msg='Profilo salvato.';
});
/**
 * Invia a profiles ruolo, presentazione, foto e profile_at di S.prof (solo con account e rete); se la colonna manca sul server
 * lascia un avviso in A.warn.
 * @returns {Promise<void>}
 */
async function pushProfile(){
 if(!A.user||!online())return;
 const p=S.prof,row={role:p.role||null,bio:p.bio||null,avatar:p.avatar||null,profile_at:new Date(p.t||Date.now()).toISOString()};
 const {error}=await A.sb.from('profiles').update(row).eq('id',A.user.id);
 if(error){A.warn='Foto, ruolo e presentazione restano solo su questo dispositivo: sul server manca l\'aggiornamento del database (file supabase/migrations/20261117120000_profilo_badge.sql).';return;}
 Object.assign(A.profile,row);
}

/* ---------- sincronizzazione ---------- */
// Il proprio profilo completo: con la funzione my_profile() (degli altri profili si leggono solo alcune colonne, file
// 20261120090000_viste_senza_definer.sql); se sul server non c'è ancora, come prima dalla tabella.
async function ownProfile(sb,uid){
 const r=await sb.rpc('my_profile').maybeSingle();
 if(r.error&&/my_profile|function|schema cache/i.test(r.error.message||''))return sb.from('profiles').select('*').eq('id',uid).single();
 return r;
}
let timer=null;
/**
 * Programma una sync(false) dopo ms millisecondi, annullando quella già programmata (solo con un utente).
 * @param {number} [ms=3000]
 */
export function syncSoon(ms=3000){if(!A.user)return;clearTimeout(timer);timer=setTimeout(()=>sync(false),ms);}
/**
 * @param {string} s giorno 'AAAA-M-G' (state.js) o 'AAAA-MM-GG'
 * @returns {string|null} 'AAAA-MM-GG' per il server, null se vuoto
 */
const ymdIso=s=>{if(!s)return null;const [y,m,d]=s.split('-').map(Number);return `${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;};
const ymdApp=s=>{if(!s)return '';const [y,m,d]=s.split('-').map(Number);return `${y}-${m}-${d}`;}; // formato di state.js
const sentBadges=new Set();
// full: all'accesso legge anche il server e unisce; poi basta inviare
// Nome, cognome e telefono scritti alla registrazione (facoltativi, metadati dx_anag): al primo accesso vanno in dextera_anagrafica
// (se la persona non ha già una riga) e si tolgono dai metadati. Senza il file SQL restano nei metadati fino alla volta dopo.
async function anagDaIscrizione(sb){
 const m=A.user&&A.user.user_metadata&&A.user.user_metadata.dx_anag;if(!m||typeof m!=='object')return;
 const {data:ex,error:e0}=await sb.from('dextera_anagrafica').select('user_id').eq('user_id',A.user.id).maybeSingle();
 if(e0)return;
 if(!ex){
  const row={user_id:A.user.id};for(const k of ['nome','cognome','telefono'])if(m[k])row[k]=String(m[k]).slice(0,80);
  let {error}=await sb.from('dextera_anagrafica').insert(row);
  if(error&&/anag_telefono/.test(error.message||'')){delete row.telefono;({error}=await sb.from('dextera_anagrafica').insert(row));}
  if(error&&!/anag_|duplicate/.test(error.message||''))return;
 }
 await sb.auth.updateUser({data:{dx_anag:null}}).catch(()=>{});
}
/**
 * Sincronizzazione con Supabase (una alla volta, mai durante «Scegli la password»). Con full (o senza profilo letto): controlla i
 * progressi di un altro account (A.conflict, si ferma e chiede), unisce dal server profilo, maestria, badge e XP per galassia
 * tenendo il valore più alto e converte le chiavi di BodyMania (toast e notifica). Poi invia profiles, dextera_percorsi_xp,
 * mastery, game_results (svuota 'dextera-queue'), badge_assertions e chiama syncCard, syncStudio, syncPercorso, syncRipasso,
 * syncRisposte, syncVisti, inviaEventi e syncFlotta: un file SQL mancante lascia un avviso e non blocca il resto.
 * Effetti: scrive S in localStorage 'dextera-v1' senza save(), aggiorna 'dextera-acct' (dirty), A.lastSync, A.err, A.warn, head().
 * @param {boolean} full true all'accesso (legge e unisce), false per il solo invio
 * @returns {Promise<void>} non viene mai rifiutata: un errore va in A.err
 */
export async function sync(full){
 if(!A.user||A.syncing||A.recovery)return; // v0.216.4: durante «Scegli la password» no (sessione del link non ancora pronta)
 if(!navigator.onLine&&!await checkNet()){onChange();return;}
 A.syncing=true;onChange();
 try{
  const sb=A.sb,uid=A.user.id,fullRun=full||!A.profile;
  // progressi azzerati dall'amministratore (gestionale): prima di inviare qualcosa si cancella la stessa parte da qui
  if(!fullRun)await checkResets(sb,uid);
  if(fullRun){
   // Progressi di un altro account su questo dispositivo: non si uniscono da soli, si chiede (schermata in gate.js).
   // fresh = questo account parte dai suoi dati sul server; merge = si uniscono i progressi del dispositivo.
   const own=S.owner;
   if(own&&own.uid&&own.uid!==uid){
    if(A.choice!=='merge'&&A.choice!=='fresh'){const l=lastAccount();A.conflict={email:own.email||'un altro account',me:A.user.email||'',dirty:!!(A.prevDirty||(l&&l.uid===own.uid&&l.dirty)||queue.all().length)};A.syncing=false;onChange();return;}
    if(A.choice==='fresh')resetLocal();
   }
   A.choice=null;A.conflict=null;A.prevDirty=false;
   await checkResets(sb,uid);
   const px=await probePx(sb,true).catch(()=>false);
   const [{data:p,error:e1},{data:ms,error:e2},{data:bs},xr]=await Promise.all([ownProfile(sb,uid),
    sb.from('mastery').select('item_id,level'),sb.from('badge_assertions').select('badge_id,issued_at').eq('user_id',uid),
    px?sb.from('dextera_percorsi_xp').select('percorso,xp').eq('user_id',uid):{data:[]}]);
   if(e1)throw e1;if(e2)throw e2;
   A.profile=p;
   anagDaIscrizione(sb).catch(()=>{});
   // unione: si tiene il valore più alto (o il giorno più recente per la serie)
   S.xp=Math.max(S.xp,p.xp);S.ok=Math.max(S.ok,p.ok);S.ko=Math.max(S.ko,p.ko);
   // XP per percorso: per ognuno il più alto tra qui e il server; il totale è almeno la loro somma, e gli XP del totale che non
   // hanno un percorso (di prima, o di un altro telefono senza il file SQL) vanno al percorso base
   const by=S.xpBy||(S.xpBy={base:S.lastXp??S.xp});
   for(const r of xr.data||[])if(/^[a-z0-9-]{1,40}$/.test(r.percorso)){if((by[r.percorso]||0)<r.xp)by[r.percorso]=r.xp;else if((by[r.percorso]||0)>r.xp)S.xpU=1;}
   if(px&&!(xr.data||[]).length&&Object.keys(by).length)S.xpU=1;
   const sum=Object.values(by).reduce((a,x)=>a+x,0);
   if(sum>S.xp)S.xp=sum;else if(S.xp>sum){by.base=(by.base||0)+S.xp-sum;S.xpU=1;}
   S.lastXp=S.xp; // gli XP del server non contano per l'obiettivo di oggi
   const srv=ymdIso(p.last_day),loc=ymdIso(S.last);
   if(srv&&(!loc||srv>loc)){S.last=ymdApp(p.last_day);S.streak=p.streak;}else if(srv===loc)S.streak=Math.max(S.streak,p.streak);
   const fresh=[];
   for(const m of ms||[]){if(m.level>(S.mastery[m.item_id]||0))fresh.push(m.item_id);S.mastery[m.item_id]=Math.max(S.mastery[m.item_id]||0,m.level);}
   // migrazione da BodyMania: maestria dei giochi liberi arrivata dal server → strutture «viste» nel Percorso (le chiavi nuove partono con il prossimo invio)
   const legacy=fromLegacy(fresh);
   if(legacy>0){S.legacy=(S.legacy||0)+legacy;toast(legacyText(legacy));notify({tipo:'migrazione',gruppo:'traguardi',titolo:'Progressi da BodyMania',testo:legacyText(legacy),link:{tab:'path'},chiave:'legacy:'+Date.now()});}
   for(const b of bs||[]){sentBadges.add(b.badge_id);if(!S.badges[b.badge_id]||S.badges[b.badge_id]>b.issued_at)S.badges[b.badge_id]=b.issued_at;}
   // profilo: vince la modifica più recente; il nome del server ha la precedenza (è quello unico)
   const pt=p.profile_at?Date.parse(p.profile_at):0;
   if(pt>(S.prof.t||0))Object.assign(S.prof,{role:p.role||'',bio:p.bio||'',avatar:p.avatar||'',t:pt});
   if(p.username)S.prof.name=p.username;
   else if(NAME_RE.test(S.prof.name||'')){
    const {error}=await sb.from('profiles').update({username:S.prof.name}).eq('id',uid);
    if(!error)p.username=S.prof.name;
   }
   S.owner={uid,email:A.user.email||''};
   try{localStorage.setItem('dextera-v1',JSON.stringify(S));}catch(e){} // senza save(): non deve ripartire un invio
   head();
   if((S.prof.t||0)>pt)await pushProfile();
  }
  const prof={xp:S.xp,streak:S.streak,last_day:ymdIso(S.last),ok:S.ok,ko:S.ko,updated_at:new Date().toISOString()};
  const {error:e3}=await sb.from('profiles').update(prof).eq('id',uid);if(e3)throw e3;Object.assign(A.profile,prof);
  // XP per percorso (profilo): senza il file SQL dei percorsi restano qui (avviso nel riquadro Account)
  try{if(await probePx(sb)){A.pxMissing='';if(S.xpU&&S.xpBy){const snap=JSON.stringify(S.xpBy);
    const rows=Object.entries(S.xpBy).filter(([k,v])=>/^[a-z0-9-]{1,40}$/.test(k)&&v>0).map(([percorso,xp])=>({user_id:uid,percorso,xp:Math.min(1e8,Math.round(xp))}));
    if(rows.length){const {error}=await sb.from('dextera_percorsi_xp').upsert(rows,{onConflict:'user_id,percorso'});if(error)throw error;}
    if(JSON.stringify(S.xpBy)===snap)delete S.xpU;}}
   else A.pxMissing=PX_WARN;}catch(e){A.warn='Punti delle galassie non sincronizzati: riprovo più tardi.';}
  const rows=Object.entries(S.mastery).map(([item_id,level])=>({user_id:uid,item_id,level,updated_at:new Date().toISOString()}));
  if(rows.length){const {error:e4}=await sb.from('mastery').upsert(rows,{onConflict:'user_id,item_id'});if(e4)throw e4;}
  const q=queue.all();
  if(q.length){
   const {error:e5}=await sb.from('game_results').upsert(q.map(r=>({id:r.id,user_id:uid,module:r.module,mode:r.mode,score:r.score,total:r.total,xp:r.xp,played_at:r.played_at})),{onConflict:'id',ignoreDuplicates:true});
   if(e5)throw e5;
   const sent=new Set(q.map(r=>r.id));queue.set(queue.all().filter(r=>!sent.has(r.id)));
  }
  // badge: se sul server manca l'elenco (secondo file SQL non ancora applicato) restano solo qui, senza bloccare il resto.
  // Quelli della fase 5 partono a parte: finché manca il loro file SQL (righe di badge_classes) non bloccano gli altri.
  const nb=Object.entries(S.badges).filter(([id])=>!sentBadges.has(id));
  // le varianti per percorso dei badge di contenuto (sat1-ucbm…) partono a parte: le loro righe arrivano con il file dei percorsi
  const pv=nb.filter(([id])=>isPpVariant(id)),nb2=nb.filter(([id])=>!isPpVariant(id));
  if(pv.length&&PX.ok){const {error}=await sb.from('badge_assertions').upsert(pv.map(([badge_id,issued_at])=>({user_id:uid,badge_id,issued_at})),{onConflict:'user_id,badge_id',ignoreDuplicates:true});if(!error)pv.forEach(([id])=>sentBadges.add(id));}
  for(const part of [nb2.filter(([id])=>!NEW_BADGES.has(id)),nb2.filter(([id])=>NEW_BADGES.has(id))]){
   if(!part.length)continue;const f5=NEW_BADGES.has(part[0][0]);
   const {error:e6}=await sb.from('badge_assertions').upsert(part.map(([badge_id,issued_at])=>({user_id:uid,badge_id,issued_at})),{onConflict:'user_id,badge_id',ignoreDuplicates:true});
   if(e6){A.warn=f5?BADGE_WARN:'I badge restano solo su questo dispositivo: sul server manca l\'elenco (file supabase/migrations/20261117120000_profilo_badge.sql).';if(f5)A.badgeMissing=BADGE_WARN;}
   else{part.forEach(([id])=>sentBadges.add(id));if(f5){A.badgeMissing='';if(A.warn===BADGE_WARN)A.warn='';}}
  }
  // copertina, vetrina e titolo (fase 5): tabella dextera_profili, li vedono gli amici; stessa regola, con il file dei badge
  try{await syncCard(sb,uid,full);A.cardMissing=false;if(/^Copertina/.test(A.warn||''))A.warn='';}catch(e){A.cardMissing=/dextera_profili|schema cache|does not exist|PGRST205|42P01/i.test((e.message||'')+(e.code||''));
   A.warn=A.cardMissing?'Copertina, badge in vetrina e titolo restano su questo telefono (gli amici non li vedono) finché sul server non c\'è il file '+BADGE_SQL+'.':'Copertina e titolo non sincronizzati: riprovo più tardi.';}
  // «Cosa studi?» (fase 6): tabella dextera_studio; senza il file SQL la scelta resta su questo telefono
  try{await syncStudio(sb,uid,full);A.studioMissing='';}catch(e){const m=/dextera_studio|schema cache|does not exist|PGRST205|42P01/i.test((e.message||'')+(e.code||''));
   A.studioMissing=m?'La scelta di «Cosa studi?» resta su questo telefono finché sul server non c\'è il file '+STUDIO_SQL+'.':'';if(!m)A.warn='Scelta dei sistemi non sincronizzata: riprovo più tardi.';}
  // percorso, impostazioni e segnalazioni (fase 1): se sul server mancano le tabelle restano in coda qui, senza bloccare il resto
  try{await syncPercorso(sb,uid,full);}catch(e){A.warn=/path_progress|dextera_settings|error_report|schema cache|does not exist|PGRST205|42P01/i.test((e.message||'')+(e.code||''))
   ?'Progressi della galassia e segnalazioni restano su questo telefono finché sul server non c\'è il file supabase/migrations/20261121090000_dextera_percorso.sql.':'Progressi della galassia non sincronizzati: riprovo più tardi.';}
  // calendario del ripasso (fase 2): stessa regola, con il suo file SQL
  try{await syncRipasso(sb,uid,full);}catch(e){A.warn=/review_items|schema cache|does not exist|PGRST205|42P01/i.test((e.message||'')+(e.code||''))
   ?'Il calendario del ripasso resta su questo telefono finché sul server non c\'è il file supabase/migrations/20261122090000_dextera_ripasso.sql.':'Ripasso non sincronizzato: riprovo più tardi.';}
  // risposte sbagliate e giuste per voce (v0.214.0): senza il file SQL restano qui, senza avvisi (servono solo al cruscotto degli enti)
  try{await syncRisposte(sb,uid,full);}catch(e){}
  // v0.234.0 (Corso Standard ABA fase 10): «Leggi e guarda» visti (S.visti) ↔ dextera_visti; senza il file SQL restano qui, senza avvisi
  try{await syncVisti(sb,uid,full);}catch(e){}
  // v0.276.0 (capire prima di memorizzare, fase 3): immagini per i dati da ricordare (S.imm) ↔ dextera_immagini; senza il file SQL
  // restano su questo dispositivo, senza avvisi. Solo dell'utente (RLS): non vanno nel registro delle risposte.
  try{if(await syncImmagini(sb,uid,S,full))try{localStorage.setItem('dextera-v1',JSON.stringify(S));}catch(e){}}catch(e){}
  // v0.277.0 (senza docente, fase 5): giorni e ora di studio (S.ritmo) ↔ dextera_ritmo; senza il file SQL restano qui, senza avvisi
  try{if(await syncRitmo(sb,uid,S,full))try{localStorage.setItem('dextera-v1',JSON.stringify(S));}catch(e){}}catch(e){}
  // v0.237.0: registro delle risposte e delle azioni (eventi.js) → dextera_eventi; senza il file SQL la coda resta qui (fino a 2000)
  try{await inviaEventi(sb,uid);}catch(e){}
  // Flotta (fase 4): casata, punti del giorno, contributi agli equipaggi e risposte alle sfide; stessa regola, con il suo file SQL
  try{await syncFlotta(sb,uid,full);A.fleetMissing=false;}catch(e){A.fleetMissing=fleetMissing(e);A.warn=A.fleetMissing
   ?'I punti della Flotta (casata ed equipaggi) restano su questo telefono finché sul server non c\'è il file '+FLEET_SQL+'.':'Flotta non sincronizzata: riprovo più tardi.';}
  A.lastSync=new Date();A.err='';markDirty(false);
 }catch(e){A.err='Sincronizzazione non riuscita: riprovo più tardi. ('+(e.message||e)+')';}
 A.syncing=false;onChange();
}

// Azzeramenti dei progressi fatti dall'amministratore nella pagina admin/ (fase 3): il server cancella i suoi dati e scrive un segno in
// dextera_azzeramenti {id, ambito: 'tutto' o id del percorso, creato_il}. Qui, a ogni sincronizzazione e prima di inviare, si leggono i
// segni più recenti dell'ultimo visto (S.azz {uid, t}) e si cancella la stessa parte dal telefono; altrimenti l'unione (vince il valore
// più alto) rimanderebbe tutto al server. Progressi da ospite o di un altro account (S.owner diverso) non si toccano: si segna solo la data.
// Senza il file SQL del gestionale la tabella non c'è e non succede niente.
export const ADMIN_SQL='supabase/migrations/20261130090000_dextera_gestionale.sql';
/**
 * @param {object} sb client Supabase
 * @param {string} uid id dell'utente
 * @returns {Promise<void>} legge dextera_azzeramenti; con progressi di questo account chiama clearPart() e scrive A.azzMsg; aggiorna
 *   S.azz e localStorage 'dextera-v1'. Un errore del server (tabella mancante) si ignora.
 */
async function checkResets(sb,uid){
 const z=S.azz&&S.azz.uid===uid?S.azz:null;
 let q=sb.from('dextera_azzeramenti').select('id,ambito,creato_il').eq('user_id',uid);
 if(z&&z.t)q=q.gt('creato_il',z.t);
 const {data,error}=await q.order('creato_il',{ascending:true}).limit(50);
 if(error)return;
 const rows=(data||[]).filter(r=>r&&(r.ambito==='tutto'||/^[a-z0-9-]{1,40}$/.test(r.ambito||''))&&r.creato_il);
 const mine=!!(S.owner&&S.owner.uid===uid);
 if(mine)for(const r of rows)clearPart(r.ambito);
 const t=rows.length?rows[rows.length-1].creato_il:(z&&z.t)||'';
 if(!z||z.t!==t||mine&&rows.length){
  S.azz={uid,t};
  if(mine&&rows.length){A.azzMsg=rows.some(r=>r.ambito==='tutto')?'Su richiesta, l\'amministratore ha azzerato i tuoi progressi: ripartono da zero anche su questo telefono.'
   :'Su richiesta, l\'amministratore ha azzerato i progressi di una galassia: sono stati tolti anche da questo telefono.';head();}
  try{localStorage.setItem('dextera-v1',JSON.stringify(S));}catch(e){}
 }
}
// cancella da qui la parte azzerata: 'tutto' (restano profilo, account, impostazioni, «Cosa studi?», scudi, casate ed equipaggi)
// oppure un percorso (satelliti accesi ed esami del percorso, XP del percorso tolti anche dal totale; nel percorso base anche i passi)
export function clearPart(a){
 if(a==='tutto'){
  const keep={prof:S.prof||{},owner:S.owner,set:S.set,studio:S.studio,shields:S.shields,fix89:S.fix89,azz:S.azz},f=S.fleet;
  for(const k of Object.keys(S))delete S[k];
  Object.assign(S,{xp:0,streak:0,last:'',mastery:{},ok:0,ko:0,stats:{games:0,perfect:0,modes:{},mods:{}},badges:{},lastXp:0,xpBy:{}});
  for(const [k,v] of Object.entries(keep))if(v!==undefined)S[k]=v;
  if(f){const {days,wk,wkp,vinte,...rest}=f;S.fleet={...rest,days:{}};}
  queue.set([]);sentBadges.clear();
  return;
 }
 const by=S.xpBy||(S.xpBy={base:S.lastXp??S.xp}),x=by[a]||0;
 delete by[a];S.xp=Math.max(0,S.xp-x);S.lastXp=S.xp;
 const P=S.path;
 if(P){if(P.pp)delete P.pp[a];if(a==='base')P.nodes={};}
}

// Copertina, badge in vetrina e titolo scelto (fase 5) in dextera_profili: si leggono da sé e dagli amici accettati.
// All'accesso vince la modifica più recente (S.prof.ct contro aggiornato_il); poi si invia quando cambia (S.prof.cu).
export const BADGE_SQL='supabase/migrations/20261124090000_dextera_badge.sql';
const BADGE_WARN='I badge nuovi della galassia e della Flotta restano su questo telefono finché sul server non c\'è il file '+BADGE_SQL+'.';
// v0.94.0: con il file dei gruppi anche la foto di copertina caricata (copertina_img; S.prof.bimg). Senza la colonna si manda il resto
// e la foto resta qui (S.prof.bu = da mandare quando arriva il file). Una foto nascosta da un amministratore torna vuota dal server.
let CIMG=null; // la colonna copertina_img c'è? (null = non ancora provato)
const noCol=e=>/copertina_img|42703|PGRST204/i.test((e.message||'')+' '+(e.code||''));
/**
 * Copertina, vetrina e titolo ↔ dextera_profili (vedi il commento sopra).
 * @param {object} sb client Supabase
 * @param {string} uid id dell'utente
 * @param {boolean} full true = legge anche il server
 * @returns {Promise<void>} scrive S.prof e localStorage 'dextera-v1'
 * @throws errore di Supabase (sync lo trasforma in avviso)
 */
async function syncCard(sb,uid,full){
 const p=S.prof;
 if(full){
  CIMG=null; // a ogni sincronizzazione completa si riprova (il file può essere arrivato nel frattempo)
  let r=CIMG===false?{error:{message:'copertina_img'}}:await sb.from('dextera_profili').select('copertina,copertina_img,vetrina,titolo,titolo_id,aggiornato_il').eq('user_id',uid).maybeSingle();
  if(r.error&&noCol(r.error)){CIMG=false;r=await sb.from('dextera_profili').select('copertina,vetrina,titolo,titolo_id,aggiornato_il').eq('user_id',uid).maybeSingle();}
  else if(!r.error)CIMG=true;
  const {data,error}=r;
  if(error)throw error;
  if(data&&Date.parse(data.aggiornato_il)>(p.ct||0)){
   Object.assign(p,{banner:data.copertina||'notte',show:data.vetrina||[],titolo:data.titolo?{id:data.titolo_id||'',t:data.titolo}:null,ct:Date.parse(data.aggiornato_il)});delete p.cu;
   if(CIMG){p.bimg=data.copertina_img||'';delete p.bu;}
   try{localStorage.setItem('dextera-v1',JSON.stringify(S));}catch(e){}head();return;
  }
  if(!data&&(p.banner||(p.show||[]).length||p.titolo||p.bimg))p.cu=1; // fatti prima della fase 5: si mandano la prima volta
 }
 if(!p.cu&&!(p.bu&&CIMG!==false))return;
 const ct=p.ct||Date.now(),row={user_id:uid,copertina:p.banner||'notte',vetrina:(p.show||[]).slice(0,3),titolo:p.titolo?.t||null,titolo_id:p.titolo?.id||null,aggiornato_il:new Date(ct).toISOString()};
 let error=null;
 if(CIMG!==false){({error}=await sb.from('dextera_profili').upsert({...row,copertina_img:p.bimg||null},{onConflict:'user_id'}));if(error&&noCol(error))CIMG=false;else if(!error)CIMG=true;}
 if(CIMG===false)({error}=await sb.from('dextera_profili').upsert(row,{onConflict:'user_id'}));
 if(error)throw error;
 if(CIMG===false&&p.bimg)p.bu=1;else delete p.bu;
 if((p.ct||0)===ct||!p.ct){delete p.cu;p.ct=ct;try{localStorage.setItem('dextera-v1',JSON.stringify(S));}catch(e){}}
}

// «Cosa studi?» (fase 6): percorso e corsi scelti in dextera_studio, così valgono su tutti i dispositivi. All'accesso vince la scelta
// più recente (S.studio.t contro aggiornato_il); poi si invia quando cambia (S.studio.u).
export const PX_WARN='Punti, satelliti accesi ed esami delle galassie diverse da quella completa, ed equipaggi per galassia, restano su questo telefono finché sul server non c\'è il file '+PX_SQL+'.';
export const STUDIO_SQL='supabase/migrations/20261125090000_dextera_studio.sql';
const PID=/^[a-z0-9-]{1,40}$/;
/**
 * «Cosa studi?» ↔ dextera_studio (vedi il commento sopra); una scelta più recente dal server chiama applyStudio().
 * @param {object} sb client Supabase
 * @param {string} uid id dell'utente
 * @param {boolean} full true = legge anche il server
 * @returns {Promise<void>} scrive S.studio e localStorage 'dextera-v1'
 * @throws errore di Supabase (sync lo trasforma in avviso)
 */
async function syncStudio(sb,uid,full){
 const st=S.studio;
 if(full){
  const {data,error}=await sb.from('dextera_studio').select('percorso,corsi,aggiornato_il').eq('user_id',uid).maybeSingle();
  if(error)throw error;
  if(data&&PID.test(data.percorso||'')&&Date.parse(data.aggiornato_il)>(st?.t||0)){
   S.studio={percorso:data.percorso,corsi:(data.corsi||[]).filter(x=>PID.test(x)),t:Date.parse(data.aggiornato_il)};applyStudio();
   try{localStorage.setItem('dextera-v1',JSON.stringify(S));}catch(e){}return;
  }
 }
 if(!st||!st.u)return;
 const t=st.t||Date.now(),row={user_id:uid,percorso:PID.test(st.percorso||'')?st.percorso:'base',corsi:(st.corsi||[]).filter(x=>PID.test(x)).slice(0,20),aggiornato_il:new Date(t).toISOString()};
 const {error}=await sb.from('dextera_studio').upsert(row,{onConflict:'user_id'});
 if(error)throw error;
 if(S.studio===st){delete st.u;try{localStorage.setItem('dextera-v1',JSON.stringify(S));}catch(e){}}
}

// Percorso (fase 1): stato dei nodi in path_progress, obiettivo e scudi in dextera_settings, segnalazioni in error_reports,
// dati segnalati da almeno due persone da error_report_flags (al massimo una volta all'ora). All'accesso vale il valore più avanzato.
const RANK={'':0,iniziato:1,fatto:2,acceso:3};
/**
 * Nodi del percorso ↔ path_progress (prima cancella i nodi in S.path.del; percorsi parziali con la colonna percorso), impostazioni
 * ↔ dextera_settings, segnalazioni della coda → error_reports, dati segnalati ← error_report_flags (setFlagged).
 * @param {object} sb client Supabase
 * @param {string} uid id dell'utente
 * @param {boolean} full true = legge anche il server
 * @returns {Promise<void>} scrive S.path, S.set, S.shields e localStorage 'dextera-v1'
 * @throws errore di Supabase (sync lo trasforma in avviso)
 */
async function syncPercorso(sb,uid,full){
 const P=S.path||(S.path={nodes:{},last:'',prova:{},prio:{}});
 // passi tolti dalla riparazione di v0.89.1 (repairTor in percorso.js): si cancellano prima di leggere il server, che terrebbe lo stato più alto
 if(P.del?.length){const ids=P.del.filter(x=>/^[a-z0-9.-]{1,80}$/.test(x));
  if(ids.length){const {error}=await sb.from('path_progress').delete().eq('user_id',uid).in('node_id',ids);if(error)throw error;}
  delete P.del;try{localStorage.setItem('dextera-v1',JSON.stringify(S));}catch(e){}}
 if(full){
  const px=await probePx(sb);
  const [{data:pp,error:a},{data:ds,error:b}]=await Promise.all([sb.from('path_progress').select(px?'node_id,stato,stelle,fatto_il,percorso':'node_id,stato,stelle,fatto_il').eq('user_id',uid),
   sb.from('dextera_settings').select('obiettivo,scudi,date_esame,pianeta,aggiornato_il').eq('user_id',uid).maybeSingle()]);
  if(a)throw a;if(b)throw b;
  const PPa=ppAll();
  for(const r of pp||[]){
   // satellite acceso ed esame di un percorso parziale (colonna percorso): in S.path.pp
   if(r.percorso&&r.percorso!=='base'){if(!/^[a-z0-9-]{1,40}$/.test(r.percorso))continue;const m=PPa[r.percorso]||(PPa[r.percorso]={}),l=m[r.node_id];
    if(!l)m[r.node_id]={stato:r.stato,fatto_il:r.fatto_il};else if(r.fatto_il&&l.fatto_il&&r.fatto_il<l.fatto_il)l.fatto_il=r.fatto_il;continue;}
   const n=P.nodes[r.node_id]||{stato:'',stelle:0,fatto_il:null};
   const out={stato:RANK[r.stato]>RANK[n.stato||'']?r.stato:n.stato,stelle:Math.max(n.stelle||0,r.stelle||0),fatto_il:[n.fatto_il,r.fatto_il].filter(Boolean).sort()[0]||null};
   // da reinviare solo se qui c'è qualcosa di più avanzato del server
   if(RANK[out.stato]>RANK[r.stato]||out.stelle>r.stelle||(out.fatto_il&&out.fatto_il!==r.fatto_il))out.u=1;
   P.nodes[r.node_id]=out;
  }
  const st=ds?Date.parse(ds.aggiornato_il):0;
  if(ds&&st>((S.set&&S.set.t)||0)){S.set={obiettivo:ds.obiettivo,date_esame:okDates(ds.date_esame),pianeta:okPl(ds.pianeta),t:st};S.shields=ds.scudi;}
  else if(S.set&&S.set.t)S.set.u=1;
  try{localStorage.setItem('dextera-v1',JSON.stringify(S));}catch(e){}
 }
 const sent=Object.entries(P.nodes).filter(([,n])=>n.u),px=await probePx(sb);
 if(sent.length){
  const {error}=await sb.from('path_progress').upsert(sent.map(([node_id,n])=>({user_id:uid,node_id,stato:n.stato||'iniziato',stelle:n.stelle||0,fatto_il:n.fatto_il||null,...(px?{percorso:'base'}:{})})),{onConflict:px?'user_id,percorso,node_id':'user_id,node_id'});
  if(error)throw error;
  for(const [id,n] of sent)if(P.nodes[id]===n)delete n.u; // cambiato nel frattempo: resta da inviare
 }
 // percorsi parziali (S.path.pp): solo con il file SQL dei percorsi; prima restano qui
 const ppu=Object.entries(ppAll()).flatMap(([pid,m])=>/^[a-z0-9-]{1,40}$/.test(pid)?Object.entries(m).filter(([id,n])=>n.u&&/^[a-z0-9-]{1,40}(\.[0-9]{1,2})?$/.test(id)).map(([id,n])=>[pid,id,n]):[]);
 if(ppu.length&&px){
  const {error}=await sb.from('path_progress').upsert(ppu.map(([percorso,node_id,n])=>({user_id:uid,percorso,node_id,stato:n.stato||'acceso',stelle:0,fatto_il:n.fatto_il||null})),{onConflict:'user_id,percorso,node_id'});
  if(error)throw error;
  for(const [,,n] of ppu)delete n.u;
  try{localStorage.setItem('dextera-v1',JSON.stringify(S));}catch(e){}
 }
 const set=S.set;
 if(set&&set.u){
  const {error}=await sb.from('dextera_settings').upsert({user_id:uid,obiettivo:set.obiettivo||60,scudi:S.shields||0,date_esame:okDates(set.date_esame),pianeta:okPl(set.pianeta),aggiornato_il:new Date(set.t||Date.now()).toISOString()},{onConflict:'user_id'});
  if(error)throw error;
  if(S.set===set)delete set.u;
 }
 if(sent.length||(set&&!set.u))try{localStorage.setItem('dextera-v1',JSON.stringify(S));}catch(e){}
 // id del dato nel formato di testi/ (lo stesso controllo del database): una voce sbagliata non blocca le altre
 const rq=reports.all().filter(r=>/^[a-z]+(\.[a-z0-9_-]+){2,4}$/.test(r.data_id||'')&&r.data_id.length<=120);
 if(rq.length){
  const {error}=await sb.from('error_reports').upsert(rq.map(r=>({id:r.id,user_id:uid,data_id:r.data_id,nota:r.nota||'',valore:r.valore||''})),{onConflict:'id',ignoreDuplicates:true});
  if(error)throw error;
  const ids=new Set(rq.map(r=>r.id));reports.set(reports.all().filter(r=>!ids.has(r.id)&&/^[a-z]+(\.[a-z0-9_-]+){2,4}$/.test(r.data_id||'')));
 }
 if(full||flaggedAge()>36e5){
  const {data,error}=await sb.from('error_report_flags').select('data_id,ultima').gte('persone',2).limit(5000);
  if(error)throw error;
  setFlagged(Object.fromEntries((data||[]).map(r=>[r.data_id,r.ultima])));
 }
}

// pianeta scelto (Flotta: lì i punti valgono doppio), stessa regola della colonna dextera_settings.pianeta
const okPl=p=>typeof p==='string'&&/^[a-z0-9-]{1,40}$/.test(p)?p:null;
// date d'esame {pianeta: 'AAAA-MM-GG'}: solo voci ben formate (arrivano anche dal server)
const okDates=o=>Object.fromEntries(Object.entries(o&&typeof o==='object'?o:{}).filter(([k,v])=>/^[a-z0-9-]{1,40}$/.test(k)&&/^\d{4}-\d{2}-\d{2}$/.test(v)).slice(0,30));

// Ripasso (fase 2): S.rev {chiave: {i, due, t, u}} ↔ review_items. Vale il ripasso più recente (t ↔ ripassato_il), anche sul server.
const RV_ID=/^[a-z]{1,2}\.[a-z0-9._-]{1,100}$/;
/**
 * Calendario del ripasso S.rev ↔ review_items (invio a blocchi di 500; una voce ripassata di nuovo nel frattempo resta da inviare).
 * @param {object} sb client Supabase
 * @param {string} uid id dell'utente
 * @param {boolean} full true = legge anche il server
 * @returns {Promise<void>} scrive S.rev e localStorage 'dextera-v1'
 * @throws errore di Supabase (sync lo trasforma in avviso)
 */
async function syncRipasso(sb,uid,full){
 const R=S.rev||(S.rev={});
 if(full){
  const {data,error}=await sb.from('review_items').select('item_id,intervallo,scadenza,ripassato_il').eq('user_id',uid).limit(10000);
  if(error)throw error;
  for(const r of data||[]){
   const t=Date.parse(r.ripassato_il)||0,l=R[r.item_id];
   if(!l||t>(l.t||0))R[r.item_id]={i:r.intervallo,due:r.scadenza,t};
   else if((l.t||0)>t)l.u=1;
  }
  try{localStorage.setItem('dextera-v1',JSON.stringify(S));}catch(e){}
 }
 const sent=Object.entries(R).filter(([k,r])=>r.u&&RV_ID.test(k)&&/^\d{4}-\d{2}-\d{2}$/.test(r.due||''));
 for(let i=0;i<sent.length;i+=500){
  const part=sent.slice(i,i+500).map(([k,r])=>[k,r,r.t]);
  const {error}=await sb.from('review_items').upsert(part.map(([item_id,r,t])=>({user_id:uid,item_id,intervallo:r.i||0,scadenza:r.due,ripassato_il:new Date(t||Date.now()).toISOString()})),{onConflict:'user_id,item_id'});
  if(error)throw error;
  for(const [k,r,t] of part)if(R[k]===r&&r.t===t)delete r.u; // ripassato di nuovo nel frattempo: resta da inviare
 }
 if(sent.length)try{localStorage.setItem('dextera-v1',JSON.stringify(S));}catch(e){}
}

// Risposte (v0.214.0): S.ans {chiave: {e, g, u}} ↔ answer_counts; tra dispositivi vale il numero più alto (anche sul server)
async function syncRisposte(sb,uid,full){
 const A=S.ans||(S.ans={});
 if(full){
  const {data,error}=await sb.from('answer_counts').select('item_id,errori,giuste').eq('user_id',uid).limit(20000);
  if(error)throw error;
  for(const r of data||[]){
   const l=A[r.item_id];
   if(!l){A[r.item_id]={e:r.errori,g:r.giuste};continue;}
   if(l.e<r.errori||l.g<r.giuste){if(l.e>r.errori||l.g>r.giuste)l.u=1;l.e=Math.max(l.e,r.errori);l.g=Math.max(l.g,r.giuste);}
   else if(l.e>r.errori||l.g>r.giuste)l.u=1;
  }
  try{localStorage.setItem('dextera-v1',JSON.stringify(S));}catch(e){}
 }
 const sent=Object.entries(A).filter(([k,a])=>a.u&&RV_ID.test(k));
 for(let i=0;i<sent.length;i+=500){
  const part=sent.slice(i,i+500).map(([k,a])=>[k,a,a.e,a.g]);
  const {error}=await sb.from('answer_counts').upsert(part.map(([item_id,,e,g])=>({user_id:uid,item_id,errori:Math.min(e,1e6),giuste:Math.min(g,1e6)})),{onConflict:'user_id,item_id'});
  if(error)throw error;
  for(const [k,a,e,g] of part)if(A[k]===a&&a.e===e&&a.g===g)delete a.u;
 }
 if(sent.length)try{localStorage.setItem('dextera-v1',JSON.stringify(S));}catch(e){}
}

// «Leggi e guarda» visti (v0.234.0, fase 10): S.visti {satellite: {g: galassia, t: quando, s: 1 se già sul server}} ↔ dextera_visti
// (righe per persona, galassia e satellite; vale il primo «visto»: sul server non si modificano). Servono alla frequenza per l'attestato.
const VS_ID=/^[a-z0-9-]{1,40}$/;
export const VISTI_SQL='supabase/migrations/20270215090000_dextera_visti.sql';
/**
 * @param {object} sb client Supabase
 * @param {string} uid id dell'utente
 * @param {boolean} full true = copia anche le righe del server che mancano qui
 * @returns {Promise<void>} invia a dextera_visti i «visti» senza s (ignora i doppioni) e li segna s:1; scrive localStorage 'dextera-v1'
 * @throws errore di Supabase (sync lo ignora)
 */
async function syncVisti(sb,uid,full){
 const V=S.visti||(S.visti={});let ch=false;
 if(full){
  const {data,error}=await sb.from('dextera_visti').select('galassia,satellite,quando').eq('user_id',uid).limit(5000);
  if(error)throw error;
  for(const r of data||[]){const l=V[r.satellite];
   if(!l){V[r.satellite]={g:r.galassia,t:r.quando,s:1};ch=true;}
   else if(l.g===r.galassia&&!l.s){l.s=1;ch=true;}}
 }
 const sent=Object.entries(V).filter(([k,v])=>v&&!v.s&&VS_ID.test(k)&&VS_ID.test(v.g||''));
 for(let i=0;i<sent.length;i+=500){
  const part=sent.slice(i,i+500);
  const {error}=await sb.from('dextera_visti').upsert(part.map(([satellite,v])=>({user_id:uid,galassia:v.g,satellite,quando:v.t||new Date().toISOString()})),
   {onConflict:'user_id,galassia,satellite',ignoreDuplicates:true});
  if(error)throw error;
  for(const [,v] of part)v.s=1;ch=true;
 }
 if(ch)try{localStorage.setItem('dextera-v1',JSON.stringify(S));}catch(e){}
}

/* ---------- riquadro Account nel profilo ---------- */
/**
 * @param {*} t testo qualsiasi (null e undefined = '')
 * @returns {string} testo con & < > " ' sostituiti dalle entità HTML
 */
export const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hm=d=>d.toLocaleTimeString('it',{hour:'2-digit',minute:'2-digit'});
/**
 * HTML del riquadro Account delle Impostazioni: stato della sincronizzazione, messaggi e avvisi (testo sempre passato da esc), modulo
 * della password e pulsanti (data-acc), oppure l'invito ad accedere. Nessun effetto.
 * @returns {string} HTML ('' se Supabase non è configurato)
 */
export function accountHtml(){
 if(!configured)return '';
 const note=(A.err?`<p class="err">${esc(A.err)}</p>`:'')+(A.msg?`<p class="okm">${esc(A.msg)}</p>`:'')+(A.azzMsg?`<p class="note">${esc(A.azzMsg)}</p>`:'')+(A.warn?`<p class="note">${esc(A.warn)}</p>`:'')+(A.studioMissing&&A.studioMissing!==A.warn?`<p class="note">${esc(A.studioMissing)}</p>`:'')+(A.pxMissing&&A.pxMissing!==A.warn?`<p class="note">${esc(A.pxMissing)}</p>`:'');
 const last=lastAccount();
 if(A.user){
  const pend=queue.all().length,dirty=last&&last.dirty;
  const state=A.syncing?'⏳ Sincronizzo…':!online()?'📴 Senza connessione: i progressi si salvano qui e partono appena torna la rete.'
   :dirty||pend?'⚠️ Ci sono progressi non ancora salvati online.':A.lastSync?'✅ Tutto salvato online alle '+hm(A.lastSync)+'.':'';
  // l'email collegata e il titolo «Account» li scrive già l'intestazione della sezione nelle Impostazioni
  return `<div class="acc"><p class="mut">${state}${pend?' Partite in attesa: '+pend+'.':''}</p>${note}
   ${A.view==='pw'?`<form data-acc="newpw">${hasPassword()?'<input name="cur" type="password" placeholder="Password attuale" autocomplete="current-password" required>':`<p class="mut">Con una password entri anche con ${esc(A.user.email||'la tua email')}, oltre che con Google.</p>`}
    <input name="p" type="password" placeholder="Nuova password (almeno 8 caratteri)" autocomplete="new-password" minlength="8" required>
    <input name="p2" type="password" placeholder="Ripeti la nuova password" autocomplete="new-password" minlength="8" required>
    <button class="btn"${A.busy?' disabled':''}>${hasPassword()?'Cambia password':'Aggiungi password'}</button></form>`:''}
   <div class="chips"><button class="chip on" data-acc="sync"${A.syncing?' disabled':''}>🔄 Sincronizza ora</button><button class="chip" data-acc="pw">${hasPassword()?'Cambia password':'Aggiungi password'}</button>${hasGoogle()?'<span class="chip done">✅ Google collegato</span>':'<button class="chip" data-acc="google">Collega Google</button>'}<button class="chip" data-acc="out">Esci</button></div></div>`;
 }
 if(last)return `<div class="acc"><p><b>${esc(last.email)}</b></p>
  <p class="mut">${last.dirty?'⚠️ Hai progressi salvati solo su questo dispositivo. ':''}${online()?'Accedi di nuovo per sincronizzarli.':'Senza connessione: si salva tutto qui, sincronizzi quando torna la rete.'}</p>${note}
  <div class="chips"><button class="chip on" data-acc="login"${online()?'':' disabled'}>🔄 Accedi e sincronizza</button></div></div>`;
 return `<div class="acc">
  <p class="mut">Stai giocando senza account: i progressi restano su questo dispositivo. Con un account li ritrovi su altri dispositivi e potrai entrare nelle classifiche con gli amici.</p>${note}
  <div class="chips"><button class="chip on" data-acc="login">Accedi o registrati</button></div></div>`;
}
// clic e invio dei moduli nel pannello (delegati: il pannello si ridisegna spesso). login apre la schermata di accesso.
export function wireAccount(panel,openLogin){
 panel.addEventListener('click',e=>{
  const b=e.target.closest('button[data-acc]');if(!b||b.closest('form'))return;const k=b.dataset.acc;
  A.err='';A.msg='';
  if(k==='login')openLogin();
  else if(k==='out')signOut();
  else if(k==='google')linkGoogle();
  else if(k==='sync')sync(true);
  else{A.view=A.view==='pw'&&k==='pw'?'':k;onChange();}
 });
 panel.addEventListener('submit',e=>{
  const f=e.target.closest('form[data-acc]');if(!f)return;e.preventDefault();
  if(f.dataset.acc==='newpw'){if(f.elements.p.value!==f.elements.p2.value){A.err='Le due password nuove non coincidono.';onChange();return;}setNewPassword(f.elements.p.value,f.elements.cur?f.elements.cur.value:'');}
 });
}
