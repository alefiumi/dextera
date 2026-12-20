/* Gestionale di Dextera (fase 3): utenti e segnalazioni (rilascio 1), revisioni dei docenti e ruoli (rilascio 2),
   accesso degli account (riquadro «Accesso» nella scheda di una persona), regole e badge (rilascio 3), contenuti di studio,
   prodotti e accessi (rilascio 4, admin/studia.js), struttura dei corsi e dei percorsi (rilascio 5, admin/struttura.js),
   solo per gli amministratori.
   Pagina a sé come revisione/, non è nella copia offline. Usa la stessa sessione dell'app (dextera-auth, stessa origine).
   La protezione vera è sul server: ogni funzione dextera_admin_* controlla private.e_admin() e un utente normale riceve
   un errore e nessun dato (file supabase/migrations/20261130090000_dextera_gestionale.sql). */
import {SUPABASE_URL,SUPABASE_KEY} from '../js/config.js';
import {captcha} from '../js/captcha.js';
import {normalizza,registra,testoBreve,installaConfine} from '../js/errori.js'; // v0.269.0
import {toastErrore,installaUI} from '../js/errori-ui.js';
import {qr} from '../js/qr.js';
import {NOMI} from '../js/nomi.js';
import {startTour,tourOpen} from '../js/guida.js';
import {BADGE_DATI,TIPI_NOMI,AMBITO_ANATOMIA,TIPI_PARAM} from '../js/badge-dati.js';
import {initStudia,STUDIA_HINT,loadStudia,studiaHtml,sblHtml,loadSbl,studiaChange,studiaInput,studiaSubmit,studiaClick,prodHtml} from './studia.js';
import {initAccount,loadAccount,accountHtml,accountSubmit,accountInput,accountChange,accountClick} from './account.js';
import {initMessaggi,loadMessaggi,messaggiHtml,messaggiInput,messaggiSubmit,messaggiClick,messaggioA} from './messaggi.js';
import {initLms,LMS_HINT,probeG2,dashHtml,loadDash,utentiListHtml,utentiSubmit,loadUtenti,casateHtml,loadCasate,stagioniHtml,loadStagioni,classiHtml,loadClassi,registroHtml,loadRegistro,lmsSubmit,lmsChange,lmsClick} from './lms.js';
import {initSegr,SEGR_HINT,loadAnag,anagHtml,anagSubmit,impHtml,segrChange,segrClick} from './segreteria.js';
import {initDoc,loadDoc,loadAtt,docHtml,attHtml,docClick,docSubmit,docInput,loadUserDoc,userDocHtml} from './documenti.js';
import {setRuoliPersonali} from './enti-ruoli.js'; // v0.209.0
import {initEnti,loadEnti,openEnte,entiHtml,entiClick,entiSubmit,entiStaffMiei,entiChange,enteMenu} from './enti.js';
import {initUniverso,loadUniverso,universoHtml,universoClick,universoSubmit,universoDopo} from './universo.js';
import {initOfferta} from './offerta.js';
import {initSblocco} from './sblocco.js'; // v0.272.0: Livello 1 senza docente
import {initNegozio} from './negozio.js'; // v0.270.0: vetrina nascosta nel pannello delle galassie
import {initCalendario,loadCalendario,calendarioHtml,calendarioChange,calendarioClick,calendarioSubmit,isCalForm} from './calendario.js'; // v0.227.0
import {initReel,loadReel,reelHtml,reelChange,reelClick,reelSubmit,isReelForm} from './reel.js'; // v0.232.0
import {initEditor,loadEditor,editorHtml,editorDopo,editorClick,editorChange,editorMapClick,editorDrag} from './editor.js'; // v0.242.0: editor delle galassie
import {initCorsoSchede,loadCorsoSchede,corsoSchedeHtml,corsoSchedeChange,corsoSchedeClick} from './corso-schede.js'; // v0.233.0
import {initProdotti,loadProdotti,prodottiHtml,prodottiChange,prodottiClick,prodottiSubmit,stripeRitorno} from './prodotti.js';
import {initScambio} from './scambio.js';
import {initCasate,casateClick,casateSubmit,casateChange,setReloadDextera} from './casate.js';
import {initStudenti,studClick,studSubmit,studChange} from './studenti.js';
import {initEventi,evHtml,eventiClick} from './eventi.js'; // v0.238.0: risposte e attività (registro delle risposte, fase G2)
import {initPermessi,permessiHtml,permessiClick,permessiSubmit,nascosteDi} from './permessi.js'; // v0.208.0
import {initArchivio,archivioHtml,loadArchivio,loadCestino,archivioClick,archivioChange,archivioInput,archivioSubmit} from './archivio.js';
import {installa as installaVai,arriva,dissolvi} from './vai.js';
installaVai(); // v0.197.0: spostamenti dolci, lo schermo sulla sezione (admin/vai.js)
import {initIscr,loadIscr,iscrHtml,iscrClick,iscrSubmit,iscrInput,loadUserIscr,userIscrHtml} from './iscrizioni.js';
import {initVendite,venditeClick,venditeSubmit,venditeInput} from './vendite.js'; // v0.217.0: 🎓 Offerte dell'ente
import {initPacchetti,PK_HINT,loadPacchetti,pacchettiHtml,pacchettiChange,pacchettiSubmit,pacchettiClick,pacchettiInput} from './pacchetti.js';
import {initDex,DEX_HINT,loadDex,dexHtml,dexInput,dexChange,dexToggle,dexSubmit,dexClick,dexDirty} from './dex.js';
import {applicaCatalogo} from '../js/struttura.js';
import {initStruttura,STRUTTURA_HINT,loadStruttura,strutturaHtml,strutturaChange,strutturaInput,strutturaSubmit,strutturaClick,strutturaToggle,strutturaDirty} from './struttura.js';

const SQL='supabase/migrations/20261130090000_dextera_gestionale.sql',SQL2='supabase/migrations/20261201090000_dextera_revisioni.sql',SQL3='supabase/migrations/20261202090000_dextera_accesso.sql',SQL4='supabase/migrations/20261203090000_dextera_regole.sql';
const $=id=>document.getElementById(id);
/**
 * Rende un valore sicuro da mettere in HTML (sostituisce & < > " ').
 * @param {*} t Valore qualsiasi; null e undefined diventano ''.
 * @returns {string} Testo con le entità HTML.
 */
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/**
 * Data e ora in italiano (es. «3 dic 2026, 14:05»), già sicura per l'HTML.
 * @param {string|null|undefined} s Data ISO.
 * @returns {string} '—' se manca; il testo stesso (con esc) se non è una data valida.
 */
const dt=s=>{if(!s)return '—';const d=new Date(s);return isNaN(d)?esc(s):d.toLocaleString('it',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});};
/**
 * Solo la data in italiano (es. «3 dic 2026»); una data 'AAAA-MM-GG' si legge a mezzogiorno per non cambiare giorno col fuso.
 * @param {string|null|undefined} s Data ISO o 'AAAA-MM-GG'.
 * @returns {string} '—' se manca; il testo stesso (con esc) se non è una data valida.
 */
const day=s=>{if(!s)return '—';const d=new Date(s.length===10?s+'T12:00:00':s);return isNaN(d)?esc(s):d.toLocaleDateString('it',{day:'numeric',month:'short',year:'numeric'});};
const N=n=>Number(n||0).toLocaleString('it');

// scelte comode di chi usa la pagina (scheda e filtro): solo in questo browser
const PK='dextera-admin';
const pref=(()=>{try{return JSON.parse(localStorage.getItem(PK)||'{}');}catch(e){return {};}})();
/**
 * Ricorda in localStorage «dextera-admin» la sezione aperta (V.tab) e i filtri di segnalazioni (V.filt) e revisioni (V.rf).
 * Solo comodità di questo browser: gli errori di localStorage si ignorano.
 * @returns {void}
 */
const savePref=()=>{try{localStorage.setItem(PK,JSON.stringify({tab:V.tab,filt:V.filt,rf:V.rf}));}catch(e){}};

const TABS=['perm','dash','uni','cal','reel','sch','ed','utenti','nacc','classi','enti','isc','doc','att','cas','stag','segn','rev','str','studia','pk','prod','dex','reg','msg','log','arc'];
const V={sb:null,user:null,tab:TABS.includes(pref.tab)?pref.tab:'dash',chosen:TABS.includes(pref.tab),g2:null,teacher:false,menu:false,filt:['aperta','risolta','scartata','tutte'].includes(pref.filt)?pref.filt:'aperta',
 q:'',res:null,sel:null,det:null,seg:null,conta:null,percorsi:{},busy:false,
 rf:['proposta','accettata','entrata','respinta','annullata','tutte'].includes(pref.rf)?pref.rf:'proposta',rq:'',rev:null,rconta:null,staff:null,cver:null,acc:null,rg:null,st:null,sbl:null};
const STATI={aperta:'Aperta',risolta:'Risolta',scartata:'Scartata'};
const FILT={aperta:'Aperte',risolta:'Risolte',scartata:'Scartate',tutte:'Tutte'};
const TIPI_G={annuncio:'Annuncio',banner:'Banner',copertina:'Copertina del profilo'};

const HINT={dextera_admin:'Solo gli amministratori possono farlo.',dextera_superadmin:'Solo il super amministratore può farlo.',dextera_mfa:'Serve la verifica in due passaggi: ricarica la pagina e scrivi il codice dell\'app di autenticazione.',dextera_ricerca:'Scrivi almeno 2 caratteri (al massimo 100).',
 dextera_conferma:'Per confermare scrivi AZZERA.',dextera_ambito:'Scegli che cosa azzerare.',dextera_utente:'Questo utente non esiste più.',
 dextera_stato:'Stato non valido.',dextera_deciso:'Questa segnalazione è già stata decisa: la decisione non si cambia.',
 dextera_segnalazione:'Questa segnalazione non esiste più.',dextera_tipo:'Tipo di segnalazione non valido.',
 dextera_se_stesso:'Sul tuo account non puoi farlo: lo fa un altro amministratore.',dextera_area:'Area non valida.',dextera_ruolo:'Ruolo non valido.',
 dextera_trovata:'Non esiste più.',dextera_ops:'Punti dei contenuti non validi.',dextera_valore:'Scrivi il valore da pubblicare.',
 dextera_esito:'Esito non valido.',dextera_versione:'Scrivi la versione dei contenuti.',
 dextera_non_cancellato:'Questo account non è in cancellazione.',dextera_azione:'Azione non valida.',
 dextera_regole:'Regole non valide.',dextera_regola:'Nome di regola non valido.',dextera_regola_fissa:'Questa regola la controlla il server: non si cambia qui.',
 dextera_valore_regola:'Valore non valido: scrivi un numero (o un elenco di numeri separati da virgole).',dextera_badge:'Badge non valido.',
 dextera_badge_tipo:'Tipo di badge non valido (quello dei badge del codice non si cambia).',dextera_badge_nuovo:'Badge nuovo incompleto: servono nome, descrizione, icona, tipo e soglia.',
 dextera_soglia:'La soglia è un numero intero da 1 in su.',dextera_badge_testo:'Testo troppo lungo o vuoto (nome fino a 60 caratteri, descrizione fino a 200, icona fino a 16).',
 ...LMS_HINT,...SEGR_HINT,...STUDIA_HINT,...STRUTTURA_HINT,...PK_HINT,...DEX_HINT,dextera_bozza:'Non c\'è una bozza da pubblicare.',dextera_uguale:'Niente da pubblicare: la bozza è uguale all\'ultima versione pubblicata.',dextera_versione_regole:'Questa versione non esiste.'};
// v0.269.0: un solo punto di traduzione (js/errori.js). errText resta per i moduli che lo usano: dà la spiegazione dell'esito
// normalizzato (hint del database con i testi di HINT, Supabase Auth, rete, file SQL mancante, bug), e lo scrive nel registro.
/**
 * Normalizza un errore con js/errori.js usando i testi di HINT (e il caso particolare del prodotto usato da un pacchetto a pagamento).
 * @param {*} e Errore di Supabase (con hint dextera_*), di rete, Error o altro.
 * @param {object} [ctx] Contesto per l'esito (modulo, operazione…).
 * @returns {object} Esito normalizzato (vedi docs/errori.md).
 */
function errEsito(e,ctx){
 const m=(e&&e.message)||'';
 if(/dextera_pacchetti_prodotto/.test(m))return normalizza({hint:'dextera_pacchetti_prodotto'},ctx,{hints:{dextera_pacchetti_prodotto:'Questo prodotto è usato da un pacchetto a pagamento: prima rendi gratuito il pacchetto o scegli un altro prodotto (Contenuti → Pacchetti).'}});
 return normalizza(e,ctx,{hints:HINT,sql:SQL});
}
/**
 * Testo breve dell'errore da mostrare nel gestionale; lo scrive anche nel registro locale degli errori (sessionStorage «dextera-errori»), in console se è tecnico.
 * Usata da tutti i moduli del gestionale (passata in initX come errText).
 * @param {*} e Errore qualsiasi.
 * @param {object} [ctx] Contesto in più (modulo e operazione predefiniti: «Gestionale» e V.tab).
 * @returns {string} Spiegazione in italiano.
 */
function errText(e,ctx){const x=errEsito(e,{modulo:'Gestionale',operazione:V.tab||undefined,...(ctx||{})});registra(x,{console:x.definizione.cat==='tecnico'});return testoBreve(x);}
/**
 * Scrive il messaggio nella riga di stato #stato (role=status), rosso se è un errore.
 * @param {string} [t] Testo; vuoto pulisce.
 * @param {boolean} [err] true = errore.
 * @returns {void}
 */
const status=(t,err)=>{const s=$('stato');s.textContent=t||'';s.className=err?'msg err':t?'mut':'mut';};
const say=t=>status(t,false); // annuncio per chi usa il lettore di schermo (role=status)

/* ---------- avvio e accesso ---------- */
/**
 * Avvio della pagina: crea il client Supabase (V.sb) con la stessa sessione dell'app (storageKey «dextera-auth», PKCE), poi accesso o gate().
 * Senza configurazione o senza la libreria scrive l'errore nello stato e si ferma.
 * @returns {Promise<void>}
 * Effetti: imposta V.sb e V.user; disegna il modulo di accesso se non c'è una sessione.
 */
async function start(){
 if(!SUPABASE_URL||!SUPABASE_KEY){status('Il progetto Supabase non è configurato (js/config.js).',true);return;}
 if(!window.supabase){status('Libreria di Supabase non caricata: ricarica la pagina.',true);return;}
 V.sb=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{storageKey:'dextera-auth',persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,flowType:'pkce'}});
 let session=null;
 try{session=(await V.sb.auth.getSession()).data.session;}catch(e){}
 if(!session){showLogin();return;}
 V.user=session.user;
 await gate();
}
/**
 * Disegna in #vista il modulo di accesso con email e password (inviato all'handler «submit» con id «login»).
 * @param {string} [err] Errore da mostrare sopra i campi.
 * @returns {void}
 */
function showLogin(err){
 say('');
 $('vista').innerHTML=`<form class="box" id="login" aria-labelledby="login-t">
  <h2 id="login-t">Accedi</h2>
  <p>Questa pagina è solo per gli amministratori di Dextera. Usa lo stesso account dell'app.</p>
  ${err?`<p class="msg err" role="alert">${esc(err)}</p>`:''}
  <label class="f">Email<input type="email" name="email" autocomplete="username" required></label>
  <label class="f">Password<input type="password" name="pw" autocomplete="current-password" required></label>
  <div class="row"><button class="btn acc">Accedi</button></div>
  <p class="small mut">Entri con Google? Accedi dall'app in questo browser (<a href="../">apri l'app</a>) e poi torna qui.</p></form>`;
}
/* Verifica in due passaggi (file SQL 20261212090000_dextera_mfa.sql): un amministratore ha i poteri solo se la sessione ha fatto il
   secondo passaggio (aal2, codice di 6 cifre di un'app di autenticazione: TOTP di Supabase Auth). La sessione è la stessa dell'app
   (dextera-auth): dopo il codice qui, anche l'app e la revisione in questo browser hanno i poteri, dalla prossima apertura.
   Senza il file SQL dextera_mfa_stato non c'è: si va avanti come prima. */
/**
 * Chiama la RPC dextera_mfa_stato: un amministratore o una persona della segreteria senza sessione aal2 passa da showMfa(); altrimenti checkStaff().
 * Se la RPC manca (file SQL non applicato) si va avanti come prima.
 * @returns {Promise<void>}
 * Effetti: imposta V.mfaChi.
 */
async function gate(){
 const {data,error}=await V.sb.rpc('dextera_mfa_stato');
 if(!error&&data&&(data.admin||data.segreteria)&&data.aal!=='aal2'){V.mfaChi=data.admin?'amministratore':'nella segreteria';await showMfa();return;}
 await checkStaff();
}
const MFA_APPS='un\'app di autenticazione sul telefono (Google Authenticator, Microsoft Authenticator, Authy o le Password di iPhone)';
// QR in SVG (moduli neri su fondo bianco, margine di 4 moduli)
/**
 * @param {string} text Indirizzo otpauth:// della verifica in due passaggi.
 * @returns {string} SVG del QR (200×200), '' se il testo non è un otpauth://.
 * @throws {Error} Se js/qr.js non riesce a codificare il testo (il chiamante lo intercetta).
 */
function qrSvgOf(text){
 if(!/^otpauth:\/\//.test(text))return '';
 const m=qr(text),n=m.length,q=4,w=n+2*q;let d='';
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(m[y][x])d+=`M${x+q} ${y+q}h1v1h-1z`;
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${w}" width="200" height="200" shape-rendering="crispEdges" aria-hidden="true"><rect width="${w}" height="${w}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
/**
 * Schermata della verifica in due passaggi (TOTP di Supabase Auth): con un fattore verificato chiede solo il codice; altrimenti toglie
 * le attivazioni lasciate a metà (mfa.unenroll), ne crea una nuova (mfa.enroll) e mostra QR, link otpauth:// e chiave.
 * @param {string} [err] Errore da mostrare.
 * @returns {Promise<void>}
 * Effetti: imposta V.mfa = {id, nuovo}; ridisegna #vista; in caso di errore chiama showNo().
 */
async function showMfa(err){
 say('Controllo la verifica in due passaggi…');
 const {data:f,error}=await V.sb.auth.mfa.listFactors();
 if(error){showNo('Non riesco a leggere la verifica in due passaggi: '+error.message);return;}
 const ok=(f.totp||[]).filter(x=>x.status==='verified');
 let body;
 if(ok.length){
  V.mfa={id:ok[0].id,nuovo:false};
  body=`<p>Sei ${esc(V.mfaChi||'amministratore')}: per entrare scrivi il codice di 6 cifre che vedi ora nell'app di autenticazione (voce «Dextera»).</p>`;
 }else{
  // un'attivazione lasciata a metà (codice mai confermato) si toglie e si ricomincia
  for(const x of (f.all||[]))if(x.status!=='verified')await V.sb.auth.mfa.unenroll({factorId:x.id}).catch(()=>{});
  const {data:en,error:e2}=await V.sb.auth.mfa.enroll({factorType:'totp',friendlyName:'Dextera',issuer:'Dextera'});
  if(e2){showNo('Non riesco ad attivare la verifica in due passaggi: '+e2.message+'. Controlla su Supabase che TOTP sia attivo (Authentication → Multi-Factor).');return;}
  V.mfa={id:en.id,nuovo:true};
  const key=(en.totp.secret||'').replace(/(.{4})/g,'$1 ').trim();
  // supabase-js dà l'SVG del QR con davanti «data:image/svg+xml;utf-8,» senza codificarlo: lo si codifica qui (un # o un % lo romperebbero)
  // QR disegnato da noi dall'indirizzo otpauth:// (js/qr.js, lo stesso degli attestati); quello di supabase-js solo se il nostro non riesce
  let qrSvg='';try{qrSvg=qrSvgOf(en.totp.uri||'');}catch(e){qrSvg='';}
  const svg=String(en.totp.qr_code||'').replace(/^data:image\/svg\+xml;[^,]*,/,'').replace(/^<\?xml[^>]*>\s*/,''),qr=!qrSvg&&/^<svg[\s>]/.test(svg)?'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg):'';
  body=`<p>Sei ${esc(V.mfaChi||'amministratore')}: per proteggere il gestionale serve la <b>verifica in due passaggi</b>. Si fa una volta sola, poi a ogni accesso chiede un codice.</p>
  <ol><li>Installa ${MFA_APPS}.</li>
   <li>Nell'app aggiungi un account e inquadra questo codice QR${qrSvg||qr?'':' (non disponibile: usa la chiave)'}. Puoi inquadrarlo anche con un secondo dispositivo o salvarlo nel gestore di password, come copia di riserva: dopo la conferma non si vede più.</li>
   <li>Scrivi qui sotto il codice di 6 cifre che compare nell'app.</li></ol>
  ${qrSvg?`<div class="mfaqr" role="img" aria-label="Codice QR per l'app di autenticazione">${qrSvg}</div>`:qr?`<img class="mfaqr" src="${esc(qr)}" alt="Codice QR per l'app di autenticazione" width="200" height="200">`:''}
  <p class="small">Sei sul telefono? <a href="${esc(en.totp.uri||'')}">Apri nell'app di autenticazione</a>, oppure scrivi a mano la chiave:<br><code class="mfakey">${esc(key)}</code></p>
  <p class="small mut">Se perdi il telefono, il super amministratore toglie la verifica dallo SQL Editor di Supabase (admin.azzera_mfa) e la riattivi qui.</p>`;
 }
 say('');
 $('vista').innerHTML=`<form class="box" id="mfa" aria-labelledby="mfa-t">
  <h2 id="mfa-t">Verifica in due passaggi</h2>${body}
  ${err?`<p class="msg err" role="alert">${esc(err)}</p>`:''}
  <label class="f">Codice di 6 cifre<input type="text" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></label>
  <div class="row"><button class="btn acc">${V.mfa.nuovo?'Attiva e entra':'Entra'}</button><button type="button" class="btn" data-a="out">Esci</button></div>
  <p class="small mut">Account: ${esc(V.user&&V.user.email||'')}</p></form>`;
 $('vista').querySelector('input[name=code]').focus();
}
/**
 * Controlla il codice di 6 cifre con mfa.challengeAndVerify; se va bene la sessione diventa aal2 e si passa a checkStaff().
 * @param {HTMLFormElement} f Modulo #mfa (campo code).
 * @returns {Promise<void>}
 * Effetti: aggiorna V.user, azzera V.mfa; un codice sbagliato si mostra con showMfaErr() senza rifare l'attivazione.
 */
async function mfaSubmit(f){
 const code=f.code.value.replace(/\D/g,''),b=f.querySelector('button');
 if(code.length!==6){showMfaErr('Il codice ha 6 cifre.');return;}
 b.disabled=true;say('Controllo il codice…');
 const {error}=await V.sb.auth.mfa.challengeAndVerify({factorId:V.mfa.id,code});
 if(error){b.disabled=false;say('');showMfaErr(/invalid|expired/i.test(error.message||'')?'Codice sbagliato o scaduto: scrivi quello che vedi adesso nell\'app.':'Verifica non riuscita: '+error.message);return;}
 try{const {data}=await V.sb.auth.getUser();if(data&&data.user)V.user=data.user;}catch(e){}
 V.mfa=null;await checkStaff();
}
// l'errore va sotto il modulo senza rifare l'attivazione (un QR nuovo cambierebbe la chiave appena inquadrata)
function showMfaErr(t){const f=$('mfa');if(!f)return;let m=f.querySelector('.msg.err');if(!m){m=document.createElement('p');m.className='msg err';m.setAttribute('role','alert');f.querySelector('label.f').before(m);}m.textContent=t;const i=f.querySelector('input[name=code]');i.select();i.focus();}
// versione dell'app sotto «Esci»: dal service worker (APP_VERSION in sw.js), la stessa che l'app mostra nel Profilo
fetch('../sw.js',{cache:'no-cache'}).then(r=>r.text()).then(t=>{const m=/APP_VERSION\s*=\s*'([^']+)'/.exec(t);if(m){V.aver=m[1];const p=document.querySelector('#nav .nver');if(p)p.textContent='Dextera alpha v'+m[1];}}).catch(()=>{});
/**
 * Decide che cosa vede chi è entrato. Legge con le RPC dextera_staff (ruolo, super, profilo), dextera_gestionale_conf (voci nascoste e
 * ruoli nuovi) e dextera_corso_permessi (calendario, schede, reel, editor). Amministratori e segreteria: menu completo per ruolo e caricamento
 * della sezione aperta. Altrimenti, con dextera_classi_docente e dextera_enti_staff_miei: docente («Le mie classi»), staff dell'ente («Il mio ente»)
 * o permessi del corso; nessuno di questi = «Accesso non consentito» (revisore: rimando alla pagina di revisione).
 * @returns {Promise<void>}
 * Effetti: imposta V.segr, V.super, V.segrOrAdmin, V.gconf, V.profilo, V.cp, V.teacher, V.enteStaff, V.cls, V.tab, V.cver; chiama i load* della
 * sezione aperta, render(), autoGuida() e stripeRitorno(). La protezione vera resta sul server.
 */
async function checkStaff(){
 say('Controllo il ruolo…');
 const {data,error}=await V.sb.rpc('dextera_staff');
 if(error){showNo(errText(error));return;}
 V.segr=!!data&&data.ruolo==='segreteria';V.super=!!data&&data.ruolo==='admin'&&data.super===true;V.segrOrAdmin=!!data&&['admin','segreteria'].includes(data.ruolo);
 {const g=await V.sb.rpc('dextera_gestionale_conf');V.gconf=g.error||!g.data?null:g.data;setRuoliPersonali(V.gconf?.ruoli);} // v0.208.0: voci del menu per ruolo; v0.209.0: ruoli nuovi
 V.profilo=data&&data.profilo||null;
 {const c=await V.sb.rpc('dextera_corso_permessi');V.cp=c.error?null:c.data||null;} // v0.233.0: calendario, schede e reel per ruolo e per ente
 if(V.segrOrAdmin&&!vede(V.tab))V.tab='dash';
 if(!data||!['admin','segreteria'].includes(data.ruolo)){
  // un docente di una classe (anche senza ruolo nel gestionale) vede solo «Le mie classi»
  // v0.176.0: anche una persona dello staff di un ente (referente o collaboratore) vede solo «Il mio ente» (admin/enti.js)
  const [dc,es0]=await Promise.all([V.sb.rpc('dextera_classi_docente'),entiStaffMiei(V.sb)]);
  // v0.205.0 (rilascio D): il docente di un ente vede solo «Le mie classi» (anche vuota), non la scheda dell'ente
  const es=es0.filter(x=>x.ruolo!=='docente'),docEnte=es0.some(x=>x.ruolo==='docente');
  const doc=!dc.error&&Array.isArray(dc.data)&&(dc.data.length||docEnte);
  const corso=Object.keys(CORSO_TABS).filter(haCorso);
  if(doc||es.length||corso.length){const t0=V.tab;V.teacher=!!doc;V.enteStaff=es.length?es:null;V.tab=doc&&V.tab!=='enti'||!es.length?'classi':'enti';if(!doc)V.tab='enti';
   if(corso.includes(t0)||!doc&&!es.length)V.tab=corso.includes(t0)?t0:corso[0];
   if(doc)V.cls={list:dc.data,open:null,det:null,edit:null,find:null,err:''};say('');
   nomiPercorsi().then(()=>render()).catch(()=>{});
   if(V.tab==='enti')loadEnti();if(V.tab==='cal')loadCalendario();if(V.tab==='reel')loadReel();if(V.tab==='sch')loadCorsoSchede();if(V.tab==='ed')loadEditor();
   render();autoGuida();stripeRitorno().catch(()=>{});return;}
  showNo(data&&data.ruolo==='revisore'?'Sei un docente revisore: lavori dalla pagina di revisione, dove le tue segnature arrivano all\'autore. Il gestionale è solo per gli amministratori e la segreteria.'
   :'Questa pagina è solo per gli amministratori di Dextera. Con il tuo account non puoi vedere nulla qui.');return;}
 say('');
 nomiPercorsi().then(d=>{V.cver=d.version;render();}).catch(()=>{});
 render();autoGuida();stripeRitorno().catch(()=>{}); // v0.215.0: ritorno da Stripe (collegamento dell'ente)
 // file nuovo del gestionale (cruscotto, utenti con filtri, casate, stagioni, classi, registro): senza, si torna alla scheda Utenti
 probeG2().then(ok=>{if(!ok&&!V.chosen&&V.tab==='dash')V.tab='utenti';if(V.tab==='utenti'&&ok)openUtenti();if(V.tab==='cas')loadCasate();if(V.tab==='stag')loadStagioni();if(V.tab==='classi')loadClassi();if(V.tab==='enti')loadEnti();if(V.tab==='log')loadRegistro();if(V.tab==='isc')loadIscr();if(V.tab==='doc')loadDoc();if(V.tab==='att')loadAtt();if(V.tab==='nacc')loadAccount();render();});
 if(V.tab==='msg')loadMessaggi();
 if(V.segr){if(V.tab==='cal')loadCalendario();if(V.tab==='reel')loadReel();if(V.tab==='sch')loadCorsoSchede();if(V.tab==='ed')loadEditor();return;} // la segreteria non vede segnalazioni, revisioni, ruoli, regole, Studia, struttura
 if(V.tab==='arc')loadArchivio();else loadCestino(); // v0.204.0: le voci nel cestino spariscono dagli elenchi
 if(V.tab==='segn')loadSeg();else loadConta();
 if(V.tab==='rev')loadRev();else loadRconta();
 if(V.tab==='utenti')loadStaff();
 if(V.tab==='reg')loadReg();
 if(V.tab==='studia'){V.stEnte=null;loadStudia();}
 if(V.tab==='str')loadStruttura();
 if(V.tab==='uni')loadUniverso();
 if(V.tab==='pk')loadPacchetti();
 if(V.tab==='prod')loadProdotti(loadStudia);
 if(V.tab==='cal')loadCalendario();
 if(V.tab==='reel')loadReel();
 if(V.tab==='sch')loadCorsoSchede();
 if(V.tab==='ed')loadEditor();
 if(V.tab==='dex')loadDex();
}
/**
 * Disegna «Accesso non consentito» con il motivo, il link alla pagina di revisione ed «Esci».
 * @param {string} t Motivo.
 * @returns {void}
 */
function showNo(t){
 say('');
 $('vista').innerHTML=`<div class="box"><h2>Accesso non consentito</h2><p>${esc(t)}</p>
  <p class="small mut">Account: ${esc(V.user&&V.user.email||'')}</p>
  <div class="row"><a class="btn" href="../revisione/">Pagina di revisione</a><button class="btn" data-a="out">Esci da questo account (anche dall'app in questo browser)</button></div></div>`;
}

/* ---------- disegno ---------- */
// nomi dei percorsi (classi, offerte, utenti): quelli dei file più il catalogo pubblicato dal gestionale (v0.175.0: percorsi nuovi e rinominati;
// quelli eliminati restano con il loro nome per i dati di prima)
/**
 * @returns {Promise<object>} content/index.json (il chiamante ne usa version).
 * @throws {Error} Se content/index.json non si scarica o non è JSON.
 * Effetti: riempie V.percorsi {id: nome} con il catalogo dei file e, se la RPC dextera_struttura risponde, con il catalogo pubblicato (applicaCatalogo).
 */
async function nomiPercorsi(){
 const d=await (await fetch('../content/index.json',{cache:'no-cache'})).json(),cat=(d.percorsi||[]).filter(x=>x&&x.id);
 for(const p of cat)V.percorsi[p.id]=p.nome;
 try{const r=await V.sb.rpc('dextera_struttura');if(!r.error&&Array.isArray(r.data?.struttura)){applicaCatalogo(cat,null,r.data.struttura);for(const p of cat)V.percorsi[p.id]=p.nome;}}catch(e){}
 return d;
}
const pName=id=>id==='tutto'?'Tutto':V.percorsi[id]||id;
/* v0.261.0 (chiesto dall'autore: «troppe emoji accanto al nome delle cose»): nel gestionale le emoji restano solo dove fanno da icona
   voluta (menu laterale, tipi di blocco e figli nell'editor, mappe, esiti ✅ ❌ ⚠️): via dall'inizio di titoli, pulsanti, linguette e
   riassunti. Un'emoji in un elemento a sé (<span aria-hidden>) è un'icona e resta; un pulsante fatto solo di un'emoji (✏️, ✕) resta. */
const EMO=/^\s*(?:(?:\p{Extended_Pictographic}|\p{Regional_Indicator})\uFE0F?(?:\u200D\p{Extended_Pictographic}\uFE0F?)*\s*)+/u;
const SENZA_EMOJI='#pan :is(h1,h2,h3,h4,h5,summary,button,.btn,legend,.kick,.edgl,label,.tag,th),.mbar button';
/**
 * Toglie l'emoji iniziale dal primo nodo di testo di titoli, pulsanti, etichette, summary, .tag e th del pannello (SENZA_EMOJI).
 * Restano: menu laterale, mappe, tavolozza dell'editor, esiti ✅ ❌ ⚠️ e i pulsanti fatti della sola icona.
 * @param {ParentNode} [root=document] Dove cercare.
 * @returns {void}
 * Effetti: cambia il DOM (solo testo).
 */
export function senzaEmoji(root=document){
 for(const el of root.querySelectorAll(SENZA_EMOJI)){
  if(el.closest('.edmap,.uvmap,.side,.edtav,.dxt,.lgprev,.qrbox'))continue;
  const t=el.firstChild;if(!t||t.nodeType!==3)continue;
  const m=t.data.match(EMO);if(!m||/^\s*(✅|❌|⚠️?)/u.test(m[0]))continue; // esiti e avvisi restano: dicono com'è andata
  const resto=t.data.slice(m[0].length)+[...el.childNodes].slice(1).map(n=>n.textContent).join('');
  if(!/[\p{L}\p{N}]/u.test(resto))continue; // pulsante fatto solo dell'icona
  t.data=(m[0].match(/^\s*/)[0])+t.data.slice(m[0].length);
 }
}
let senzaEmojiOn=false;
/**
 * Installa una volta un MutationObserver su #vista che richiama senzaEmoji() (al massimo una volta per fotogramma) quando i moduli
 * ridisegnano parti della pagina senza passare da render().
 * @returns {void}
 */
function osservaEmoji(){
 if(senzaEmojiOn)return;senzaEmojiOn=true;let k=0;
 new MutationObserver(()=>{if(k)return;k=requestAnimationFrame(()=>{k=0;senzaEmoji();});}).observe(document.getElementById('vista')||document.body,{childList:true,subtree:true});
}
/**
 * Ridisegna la pagina (draw), toglie le emoji, poi gli agganci dell'editor (editorDopo) e dell'Universo (universoDopo).
 * Invariante: il fuoco torna sull'elemento con lo stesso id (o sul titolo h2 del pannello) se il ridisegno lo ha perso.
 * @returns {void}
 */
function render(){
 // i riquadri che arrivano dopo (accesso, accessi ai contenuti…) ridisegnano la pagina: il fuoco torna dove era
 const ae=document.activeElement,fid=ae&&ae!==document.body&&$('vista').contains(ae)?ae.id:'',h2=!fid&&ae&&ae.tagName==='H2'&&$('pan')?.querySelector('h2')===ae;
 draw();senzaEmoji();osservaEmoji();if(V.tab==='ed')editorDopo();if(V.tab==='uni')universoDopo(); // v0.242.0: navigazione della mappa dell'editor
 if(h2){const h=$('pan')?.querySelector('h2');if(h){h.tabIndex=-1;h.focus({preventScroll:true});}return;}
 if(fid&&(!document.activeElement||document.activeElement===document.body)){const e=$(fid);if(e){if(!e.hasAttribute('tabindex')&&e.tabIndex<0)e.tabIndex=-1;e.focus({preventScroll:true});}}
}
// v0.193.0 (scelta dell'autore del 16/12/2026): «Universo» = che cosa si offre e a chi (catalogo di Dextera ed enti, iscrizioni, pacchetti);
// «Contenuti» = come sono fatti (Struttura resta il laboratorio dove si creano galassie, sistemi, pianeti…)
const NAV=[['Panoramica',[['dash','📊','Cruscotto']]],['Universo',[['uni','🌌','Universo'],['enti','🏢','Enti'],['isc','🎓','Iscrizioni'],['pk','📦','Pacchetti'],['prod','🏷','Prodotti'],['cal','📅','Calendario'],['reel','🎬','Reel']]],
 ['Contenuti',[['ed','🪄','Editor delle galassie'],['str','🧭','Struttura'],['sch','📖','Schede'],['studia','📚','Studia'],['rev','✍️','Revisioni'],['segn','🚩','Segnalazioni'],['dex','🪐','DEX'],['reg','⚙️','Regole e badge']]],
 ['Persone',[['utenti','👥','Utenti'],['nacc','➕','Nuovi account'],['classi','🏫','Classi'],['doc','📄','Documenti'],['att','🏅','Attestati'],['cas','🏠','Casate'],['stag','📅','Stagioni']]],
 ['Comunicazione',[['msg','✉️','Messaggi'],['log','📜','Registro']]],
 ['Archivio',[['arc','🗄','Archivio e cestino']]],
 ['Impostazioni',[['perm','🔐','Ruoli e permessi']]]]; // v0.204.0; v0.208.0: Ruoli e permessi
// segreteria: persone, classi, messaggi e registro (il server le nega il resto)
const SEGR_TABS=['dash','utenti','nacc','classi','enti','isc','doc','att','msg','log'];
// v0.172.1 (scelta dell'autore): le battute di DEX solo per il super amministratore (anche sul server: private.solo_superadmin)
// v0.207.0 (scelta dell'autore del 16/12/2026): Struttura, Universo e Pacchetti fuori dal menu dell'amministratore; dalla v0.208.0 lo decide
// il super amministratore in «🔐 Ruoli e permessi» (dextera_gestionale_conf: voci nascoste per ruolo; senza il file valgono quelle della v0.207.0)
const SUPER_TABS=['dex','perm']; // v0.227.0–v0.232.0 anche 📅 Calendario e 🎬 Reel; dalla v0.233.0 (fase 9 del Corso Standard ABA) li vede chi ha il permesso
// v0.233.0: 📅 Calendario, 📖 Schede e 🎬 Reel compaiono a chi ha il permesso (dextera_corso_permessi, dato dal super in «Ruoli e permessi»)
const CORSO_TABS={cal:'calendario',sch:'schede',reel:'reel',ed:'editor'};
// v0.246.0: senza il file SQL dell'editor (V.cp senza «editor») l'editor resta degli amministratori di Dextera, come nella 0.245.0
/**
 * Se chi è entrato vede una sezione del corso (calendario, schede, reel, editor) per i permessi di V.cp; il super sempre.
 * @param {'cal'|'sch'|'reel'|'ed'} k Sezione.
 * @returns {boolean}
 */
const haCorso=k=>V.super||(k==='ed'&&!V.cp?.editor?V.segrOrAdmin&&!V.segr:!!V.cp?.[CORSO_TABS[k]]?.ha);
const ruoloDx=()=>V.super?null:V.profilo||(V.segr?'segreteria':V.segrOrAdmin?'admin':null); // v0.209.0: ruolo di Dextera nuovo (staff_role.profilo)
/**
 * Se la sezione k compare nel menu di amministratori e segreteria: super sempre; sezioni del corso con haCorso(); niente SUPER_TABS; la segreteria
 * solo SEGR_TABS; tolte le voci nascoste per il ruolo da «Ruoli e permessi» (il cruscotto non si toglie). Solo il menu: i permessi veri sono sul server.
 * @param {string} k Chiave della sezione (vedi TABS).
 * @returns {boolean}
 */
const vede=k=>V.super||(CORSO_TABS[k]?haCorso(k):!SUPER_TABS.includes(k)&&(!V.segr||SEGR_TABS.includes(k))&&(k==='dash'||!nascosteDi(V,ruoloDx()).includes(k)));
/**
 * @returns {boolean} true per chi non è amministratore né segreteria ma docente o staff di un ente: menu ridotto.
 */
const ridotto=()=>(V.teacher||!!V.enteStaff)&&!V.segrOrAdmin;
// v0.207.0: chi lavora nell'ente ha nel menu i suoi enti (se più d'uno) e le sezioni di quello aperto ('eo:<id>', 'es:<sezione>')
/**
 * @returns {Array} Gruppi del menu ridotto per lo staff dell'ente: [titolo, [[chiave, icona, testo]…]] (chiavi 'eo:<ente>' ed 'es:<sezione>').
 */
function enteNav(){
 const M=enteMenu();if(!M)return [['Ente',[['enti','🏢',V.enteStaff.length===1?'Il mio ente':'I miei enti']]]];
 return [...(M.list.length>1?[['I miei enti',M.list.map(x=>['eo:'+x.id,'🏢',x.nome])]]:[]),...(M.open&&M.items.length?[[M.nome||'Ente',M.items.map(([k,ic,t])=>['es:'+k,ic,t])]]:[])];
}
const corsoNav=()=>{const it=[['cal','📅','Calendario'],['sch','📖','Schede'],['reel','🎬','Reel'],['ed','🪄','Editor delle galassie']].filter(x=>haCorso(x[0]));return it.length?[['Corso',it]]:[];};
/**
 * @returns {Array} Gruppi del menu laterale per chi è entrato: menu ridotto (docente, ente, corso) oppure NAV filtrato con vede().
 */
const navList=()=>ridotto()?[...(V.teacher?[['Docente',[['classi','🏫','Le mie classi']]]]:[]),...(V.enteStaff?enteNav():[]),...corsoNav()]:NAV.map(([g,it])=>[g,it.filter(x=>vede(x[0]))]).filter(g=>g[1].length);
const TNAME=Object.fromEntries(NAV.flatMap(g=>g[1].map(([k,ic,t])=>[k,ic+' '+t])));
/**
 * Contatore accanto a una voce del menu (richieste di iscrizione, documenti da controllare, segnalazioni aperte, revisioni in attesa) o «•» per
 * modifiche non salvate (regole, DEX, struttura).
 * @param {string} k Chiave della sezione.
 * @returns {string} HTML ('' se non c'è niente da segnalare).
 */
function navExtra(k){
 const c=V.conta||{},n=(c.errori||0)+(c.gruppi||0);
 if(k==='isc'&&V.isc&&V.isc.off&&V.isc.off.richieste)return ` <span class="pill" aria-label="${V.isc.off.richieste} richieste da confermare">${V.isc.off.richieste}</span>`;
 if(k==='doc'&&V.doc&&V.doc.home&&V.doc.home.da_controllare.length)return ` <span class="pill" aria-label="${V.doc.home.da_controllare.length} documenti da controllare">${V.doc.home.da_controllare.length}</span>`;
 if(k==='segn'&&V.conta)return ` <span class="pill" aria-label="${n} aperte">${n}</span>`;
 if(k==='rev'&&V.rconta)return ` <span class="pill" aria-label="${V.rconta.proposta} in attesa">${V.rconta.proposta}</span>`;
 if(k==='reg'&&V.rg&&V.rg.dirty)return ' <span class="pill" aria-label="modifiche non salvate">•</span>';
 if(k==='dex'&&V.dx&&V.dx.dirty)return ' <span class="pill" aria-label="modifiche non salvate">•</span>';
 if(k==='str'&&V.sx&&V.sx.edit)return ' <span class="pill" aria-label="modulo aperto">•</span>';
 return '';
}
/* ---------- guida a fumetti (v0.119.0, motore in ../js/guida.js) ----------
   Alla prima apertura (amministratore o docente) i fumetti indicano le sezioni del menu; si rifà con «❓ Guida» nel menu.
   Sul telefono il menu è chiuso: la guida lo apre e alla fine lo rimette com'era. Stato in `dextera-guida-admin` /
   `dextera-guida-docente` (solo comodità). */
const GUIDA_V=2; // 2: menu con il gruppo Universo (v0.193.0)
const navSel=k=>`#nav button[data-v="${k}"]`;
const GUIDA=[
 {ic:'🛠️',t:'Benvenuto nel gestionale',x:'Ti mostro in poco tempo le sezioni del menu e cosa si fa in ognuna. Puoi saltare quando vuoi e rivedere tutto con <b>❓ Guida</b> in fondo al menu.'},
 {ic:'📊',t:'Cruscotto',k:'dash',x:'I numeri di oggi: iscritti, persone attive, dispositivi (anche senza account), grafici degli ultimi 30 giorni e le cose da fare (segnalazioni, revisioni).'},
 {ic:'🌌',t:'Universo',k:'uni',x:'Che cosa si offre e a chi, in un posto solo: le galassie dell\'app di Dextera (visibili, nascoste, riservate, solo per gli enti, in vetrina) e quelle di ogni ente (comprate, gratuite, vetrina sul suo dominio). Da qui apri la scheda dell\'ente e i contenuti in Struttura.'},
 {ic:'🏢',t:'Enti',k:'enti',x:'I clienti (scuole, accademie, aziende) che comprano una o più galassie: codice e link d\'ingresso con il QR, posti, periodo del contratto, membri, referenti e collaboratori. La scheda è divisa in parti: ente e contratto, persone e classi, cosa si vede, marchio e app, incassi.'},
 {ic:'🎓',t:'Iscrizioni e pagamenti',k:'isc',x:'Offerte con prezzo e rate, iscrizioni (anche quelle chieste dall\'app), pagamenti registrati a mano con la ricevuta in PDF e insoluti, con il CSV.'},
 {ic:'📦',t:'Pacchetti',k:'pk',x:'Giochi ed esercizi nuovi per la Palestra: <b>✏️ Scrivi un\'attività</b> (quiz anche con i grafici, trova sulla figura, caso clinico, giochi sul modello 3D, grafico da esplorare) oppure un pacchetto caricato (un manifesto e i suoi file). La pagina li controlla, poi bozza e «Pubblica». Niente nuova versione dell\'app.'},
 {ic:'📅',t:'Calendario',k:'cal',x:'Le lezioni dal vivo di ogni classe (edizione di un corso): data e ora, link della live, registrazione, «Apri in anticipo» e «Copia da un\'altra classe». Gli studenti ricevono un promemoria il giorno prima e un\'ora prima.'},
 {ic:'🎬',t:'Reel',k:'reel',x:'Video brevi verticali di una galassia (un tratto di 1–3 minuti di un video di YouTube), collegati ai satelliti, con una domanda facoltativa. Si accendono per galassia; ognuno si attiva dopo il segno «visto».'},
 {ic:'🏷',t:'Prodotti',k:'prod',x:'Che cosa si vende o si regala e che cosa sblocca (contenuti a pagamento di Studia, pacchetti, corsi interi): i prodotti di Dextera e, con il filtro, quelli di ogni ente. Si usano nelle offerte di Iscrizioni.'},
 {ic:'🪄',t:'Editor delle galassie',k:'ed',x:'La galassia come la vede lo studente, da cambiare toccando i suoi elementi: dati, ordine, «＋» per aggiungere, blocchi di contenuto (schede, video, domande). Stessa bozza della Struttura, poi «Pubblica». Dentro c\'è la sua guida: <b>❓ Come funziona</b>.'},
 {ic:'🧭',t:'Struttura, domande e casi',k:'str',x:'Il laboratorio: si apre sulle <b>Galassie</b> (crea, elimina, che cosa contiene ognuna). Poi corsi, pianeti, satelliti, passi; dentro c\'è anche <b>Domande e casi</b>. Lavori su una bozza, poi «Pubblica»: arriva nell\'app alla prossima apertura con la rete.'},
 {ic:'📚',t:'Studia',k:'studia',x:'Testi e video collegati ai passi, gratuiti o a pagamento. La scheda resta spenta per gli studenti finché non la accendi; docenti e amministratori vedono l\'anteprima.'},
 {ic:'✍️',t:'Revisioni',k:'rev',x:'Le proposte dei docenti revisori. Se accetti, la correzione vale subito nell\'app; poi esporti il CSV per fissarla nei file.'},
 {ic:'🚩',t:'Segnalazioni',k:'segn',x:'Errori nei contenuti segnalati dagli studenti e annunci o copertine segnalati nella Flotta: risolvi, scarta, rimuovi o approva. Il numero dice quante sono aperte.'},
 {ic:'🪐',t:'DEX',k:'dex',x:'Le battute di DEX: le leggi, le correggi, ne aggiungi e le segni «verificata». Bozza, poi «Pubblica»: arrivano nell\'app senza una nuova versione.'},
 {ic:'⚙️',t:'Regole e badge',k:'reg',x:'I numeri del gioco (XP, ripasso, esami…) e i badge, anche nuovi. Bozza, poi «Pubblica»; puoi sempre tornare a una versione di prima.'},
 {ic:'👥',t:'Utenti',k:'utenti',x:'Cerca e filtra le persone ed esporta il CSV. Nella scheda di una persona: progressi, accesso (conferma dell\'email, nuova password), ruolo nel gestionale e messaggio. Azzerare, scollegare dai dispositivi e ripristinare un account li fa solo il super amministratore.'},
 {ic:'➕',t:'Nuovi account',k:'nacc',x:'Crea gli account di studenti, docenti delle classi, docenti revisori, segreteria e amministratori, uno alla volta o da un elenco CSV, con una password temporanea da consegnare (o con l\'invito per email). Puoi metterli subito in una classe e iscriverli a un\'offerta.'},
 {ic:'🏫',t:'Classi',k:'classi',x:'Crea una classe con il suo codice, aggiungi docenti e studenti e segui l\'avanzamento. Gli studenti entrano con il codice da ⚙️ nell\'app.'},
 {ic:'📄',t:'Documenti',k:'doc',x:'Documenti degli studenti (certificato medico, documento d\'identità…): li carichi in Dextera o metti il link a Google Drive, li approvi o li rifiuti; vedi chi deve ancora consegnarli.'},
 {ic:'🏅',t:'Attestati',k:'att',x:'Chi ha finito il percorso della sua offerta: controlli ed emetti l\'attestato in PDF, con un codice e un QR per la verifica pubblica.'},
 {ic:'🏠',t:'Casate',k:'cas',x:'Membri e punti di ogni casata. Puoi assegnare una o più persone a una casata scelta o a caso, e bloccare il cambio fino alla fine della stagione.'},
 {ic:'📅',t:'Stagioni',k:'stag',x:'Decidi inizio, fine e giorni del voto di capo e vice. Nei giorni senza una stagione decisa vale il mese.'},
 {ic:'✉️',t:'Messaggi',k:'msg',x:'Un messaggio a tutti gli iscritti o a una persona: arriva nella campanella 🔔 dell\'app.'},
 {ic:'📜',t:'Registro',k:'log',x:'Chi ha fatto cosa e quando: casate, stagioni, classi, azzeramenti, regole, struttura, messaggi, revisioni.'},
 {ic:'🗄',t:'Archivio e cestino',k:'arc',x:'Ciò che è archiviato (enti, classi, corsi, tipi di documento, casate) si rimette in uso o va nel cestino. Nel cestino finisce anche ciò che elimini in Struttura e i badge degli enti: si ripristina finché non si cancella da solo.'},
 {ic:'✅',t:'Fatto!',el:'#nav [data-a=guida]',x:'Questa è la guida: toccala quando vuoi rivedere i passi. Buon lavoro!'}
];
const SEGR_UTENTI='Cerca e filtra le persone (anche per nome, cognome, telefono o matricola), esporta il CSV con email e anagrafica e importa l\'anagrafica da un CSV. Nella scheda di una persona: anagrafica, accesso (conferma dell\'email, nuova password, scollega), accessi ai contenuti e messaggio.';
const GUIDA_DOC=[
 {ic:'🏫',t:'Le tue classi',k:'classi',x:'Qui trovi le classi in cui sei docente: apri una classe per vedere l\'avanzamento degli studenti (satelliti accesi, XP, ultima attività) e scaricare il CSV.'},
 {ic:'🏢',t:'Il tuo ente',k:'enti',el:'#nav [data-a=esub],#nav [data-a=eopen],#nav button[data-v="enti"]',x:'Nel menu trovi le sezioni del tuo ente, solo quelle del tuo ruolo: per esempio Studenti, Classi, Casate, Badge, Incassi. Se lavori in più enti, prima scegli l\'ente. Gli studenti li vedi con nome utente e nome e cognome; l\'email solo il referente e l\'amministrazione dell\'ente.'},
 {ic:'✅',t:'Fatto!',el:'#nav [data-a=guida]',x:'Per rivedere questa spiegazione tocca <b>❓ Guida</b>.'}
];
const guidaKey=()=>ridotto()?'dextera-guida-docente':V.segr?'dextera-guida-segreteria':'dextera-guida-admin';
/**
 * @returns {boolean} true se in questo browser la guida a fumetti del ruolo (chiave di guidaKey()) è già stata vista alla versione GUIDA_V.
 */
function guidaVista(){try{const v=JSON.parse(localStorage.getItem(guidaKey())||'null');return !!v&&v.v>=GUIDA_V;}catch(e){return false;}}
/**
 * Avvia la guida a fumetti del gestionale (js/guida.js) con i passi del ruolo (GUIDA, versione per la segreteria, GUIDA_DOC).
 * Sul telefono apre il menu e alla fine lo rimette com'era.
 * @param {'prima'|'rivista'} come Prima apertura automatica o «❓ Guida».
 * @returns {void}
 * Effetti: alla fine scrive in localStorage (dextera-guida-admin / -segreteria / -docente) {v, t, come}.
 */
function runGuida(come){
 if(tourOpen()||!V.user)return;
 const menu0=V.menu,openMenu=()=>{if(innerWidth<900&&!V.menu){V.menu=true;render();}};
 const steps=(ridotto()?GUIDA_DOC.filter(s=>!s.k||(s.k==='enti'?!!V.enteStaff:s.k==='classi'&&!!V.teacher)):V.segr?GUIDA.filter(s=>!s.k||vede(s.k)).map(s=>s.k==='utenti'?{...s,x:SEGR_UTENTI}:s.k==='nacc'?{...s,x:'Crea gli account di studenti e docenti delle classi, uno alla volta o da un elenco CSV, con una password temporanea da consegnare. Puoi metterli subito in una classe e iscriverli a un\'offerta.'}:s):GUIDA.filter(s=>!s.k||vede(s.k))).map(s=>({...s,el:s.el||(s.k?navSel(s.k):null),before:s.k||s.el?openMenu:null}));
 startTour({steps,label:'Guida del gestionale',fallback:()=>[...document.querySelectorAll('#nav [data-a=guida],[data-a=menu]')].find(e=>e.getClientRects().length),onEnd:why=>{
  try{localStorage.setItem(guidaKey(),JSON.stringify({v:GUIDA_V,t:new Date().toISOString(),come:come==='prima'?why:come}));}catch(e){}
  if(V.menu!==menu0){V.menu=menu0;render();}
 }});
}
// prima apertura: dopo il primo disegno, senza finestre aperte
/* ---------- glossario (v0.126.3): nomi a tema dell'app e nomi semplici, deciso dall'autore il 03/12/2026 (CLAUDE.md, «Nomi a tema») ---------- */
const GLOSS=[['Struttura dello studio',[
 ['Universo','Catalogo dei percorsi','tutti i percorsi tra cui scegliere in «Cosa studi?»'],
 ['Galassia','Percorso','il programma di studio: Completo, MCB, Test UCBM'],
 ['Sistema','Materia','Neurologia, Patologia e clinica… (nel gestionale e nei file si chiama ancora «corso»)'],
 ['Pianeta','Unità','Arto inferiore, Ortopedia e traumatologia'],
 ['Satellite','Argomento','Ginocchio, Fratture'],
 ['Passo','Attività','Ossa, Reperi, Caso clinico'],
 ['Esame del pianeta','Verifica dell\'unità','20 domande più un caso clinico'],
 ['Satellite acceso','Argomento completato','tutti i passi fatti']]],
 ['Gioco e gruppi',[
 ['Flotta','Comunità','classifiche, casate, equipaggi'],
 ['Casata grande','Squadra dell\'app','Nova, Pulsar, Quasar, Nebula'],
 ['Casata del percorso','Squadra del percorso','Osteon, Myon, Neuron, Cor; Bios, Alchemia, Physis'],
 ['Equipaggio','Gruppo di studio','fino a 10 persone con un codice'],
 ['Stagione','Periodo di gara','di solito un mese'],
 ['Capo e vice','Rappresentanti eletti','votati nella casata'],
 ['XP e livello','Punti e livello',''],
 ['Serie 🔥','Giorni di fila',''],
 ['Maestria','Padronanza','da 0 a 3 per ogni struttura'],
 [NOMI.atlante,'Atlante anatomico','figura 2D e modello 3D del sistema che si studia'],
 [NOMI.dex,'Mascotte','il compagno di esplorazione dello studente']]],
 ['Ruoli del gestionale',[
 ['Super amministratore','Super amministratore','come l\'amministratore, e in più: crea amministratori e cambia il loro ruolo, azzera i progressi, pagamenti veri, Studia per tutti e prodotti, messaggio a tutti, ripristina e scollega gli account. Si nomina solo dallo SQL Editor'],
 ['Amministratore','Amministratore','vede tutto e fa il lavoro di ogni giorno; crea account di studenti, docenti, revisori e segreteria'],
 ['Segreteria','Amministrazione','utenti, classi, iscrizioni, documenti, attestati, messaggi a una persona'],
 ['Docente revisore','Docente revisore','segna i dati della sua area nella pagina di revisione'],
 ['Docente di classe','Docente di classe','vede solo «Le mie classi»']],['Ruolo','Nome semplice','Cosa può fare']]];
/**
 * Apre nella finestra #conferma il glossario dei nomi a tema e dei ruoli (GLOSS); alla chiusura il fuoco torna sul pulsante.
 * @param {HTMLElement} [b] Pulsante che l'ha aperto.
 * @returns {void}
 */
function glossario(b){
 const dlg=$('conferma');
 dlg.innerHTML=`<form method="dialog" class="gloss"><h2 id="conf-t">📖 Glossario</h2>
  <p class="small mut">Nell'app lo studente vede i nomi a tema; qui, nelle iscrizioni, nelle ricevute e negli attestati si usano i nomi semplici.</p>
  ${GLOSS.map(([g,r,h=['Nell\'app','Nome semplice','Esempi']])=>`<h3>${esc(g)}</h3><div class="tscroll"><table><thead><tr>${h.map(x=>`<th scope="col">${esc(x)}</th>`).join('')}</tr></thead>
   <tbody>${r.map(([a,n,x])=>`<tr><th scope="row">${esc(a)}</th><td>${esc(n)}</td><td class="small">${esc(x)}</td></tr>`).join('')}</tbody></table></div>`).join('')}
  <div class="row"><button class="btn acc" value="ok">Chiudi</button></div></form>`;
 dlg.onclose=()=>{dlg.onclose=null;b&&b.isConnected&&b.focus();};
 dlg.returnValue='';dlg.showModal();dlg.querySelector('h2').tabIndex=-1;dlg.querySelector('h2').focus();
}
/**
 * Alla prima apertura (guida non vista) avvia runGuida('prima') dopo 700 ms, se c'è ancora un utente e nessuna finestra aperta.
 * @returns {void}
 */
function autoGuida(){
 if(guidaVista())return;
 setTimeout(()=>{if(!guidaVista()&&V.user&&$('nav')&&!document.querySelector('dialog[open]'))runGuida('prima');},700);
}

/**
 * @returns {string} HTML del pulsante «← Torna a …» se l'ultima voce di V.back è un'altra sezione, altrimenti ''.
 */
const backBar=()=>{const b=(V.back||[]).at(-1);return b&&b.tab!==V.tab?`<div class="row backbar"><button type="button" class="btn" data-a="back">← Torna a ${esc((TNAME[b.tab]||b.tab).replace(/^\S+ /,''))}</button></div>`:'';};
/**
 * Scrive in #vista menu laterale (navList, con contatori di navExtra) e il corpo della sezione aperta (V.tab), scelto tra gli *Html() dei moduli.
 * @returns {void}
 * Effetti: sostituisce tutto l'HTML di #vista.
 */
function draw(){
 const nav=navList();
 const em=ridotto()&&V.tab==='enti'?enteMenu():null,es=em?.open?em.items.find(x=>x[0]===em.sub):null;
 const cur=ridotto()&&CORSO_TABS[V.tab]?TNAME[V.tab]:ridotto()?(V.tab==='enti'?(es?es[1]+' '+(em.nome?em.nome+' · ':'')+es[2]:'🏢 '+(V.enteStaff?.length===1?'Il mio ente':'I miei enti')):'🏫 Le mie classi'):TNAME[V.tab]||'';
 const body=ridotto()&&CORSO_TABS[V.tab]&&haCorso(V.tab)?(V.tab==='cal'?calendarioHtml():V.tab==='reel'?reelHtml():V.tab==='ed'?editorHtml():corsoSchedeHtml()):ridotto()?(V.tab==='enti'?entiHtml():classiHtml()):V.tab==='enti'?entiHtml():V.tab==='uni'?universoHtml():V.tab==='dash'?dashHtml():V.tab==='utenti'?usersHtml():V.tab==='nacc'?accountHtml():V.tab==='classi'?classiHtml():V.tab==='isc'?iscrHtml():V.tab==='doc'?docHtml():V.tab==='att'?attHtml():V.tab==='cas'?casateHtml():V.tab==='stag'?stagioniHtml():V.tab==='log'?registroHtml()
  :V.tab==='rev'?revHtml():V.tab==='reg'?regHtml():V.tab==='studia'?studiaHtml():V.tab==='str'?strutturaHtml():V.tab==='pk'?pacchettiHtml():V.tab==='prod'?prodottiHtml(prodHtml):V.tab==='cal'?calendarioHtml():V.tab==='reel'?reelHtml():V.tab==='sch'?corsoSchedeHtml():V.tab==='ed'?editorHtml():V.tab==='dex'?dexHtml():V.tab==='msg'?messaggiHtml():V.tab==='arc'?archivioHtml():V.tab==='perm'?permessiHtml(TNAME):segHtml();
 $('vista').innerHTML=`<div class="adm"><div class="mbar"><button type="button" class="btn" data-a="menu" aria-expanded="${V.menu}" aria-controls="nav">☰ Menu<span class="sr">: sezione aperta</span> · <span>${esc(cur)}</span></button></div>
  <nav id="nav" class="side${V.menu?' open':''}" aria-label="Sezioni del gestionale">${nav.map(([g,items])=>`<p class="ng" aria-hidden="true">${esc(g)}</p><ul role="list">${items.map(([k,ic,t])=>{const M=k.slice(0,3),x=k.slice(3),on=M==='es:'?V.tab==='enti'&&V.en?.sub===x:M==='eo:'?V.tab==='enti'&&V.en?.open===x:V.tab===k;
   return `<li><button ${M==='es:'?`data-a="esub" data-v="${esc(x)}"`:M==='eo:'?`data-a="eopen" data-id="${esc(x)}"`:`data-a="tab" data-v="${k}"`} aria-pressed="${on}"${on?' aria-current="page"':''}><span class="nic" aria-hidden="true">${ic}</span><span class="nt">${esc(t)}</span>${navExtra(k)}</button></li>`;}).join('')}</ul>`).join('')}
   <button type="button" class="btn nguide" data-a="guida">❓ Guida</button><button type="button" class="btn nguide" data-a="glossario">📖 Glossario</button>
   <p class="nacc small mut">${esc(V.user&&V.user.email||'')}${V.super?'<br>⭐ Super amministratore':V.segr?'<br>Segreteria':ridotto()?'':'<br>Amministratore'}</p><button class="btn nout" data-a="out">Esci (anche dall'app in questo browser)</button>
   <p class="nver small mut">${V.aver?'Dextera alpha v'+esc(V.aver):''}</p></nav>
  <div id="pan">${backBar()}${body}</div></div>`;
}
/**
 * Apertura della sezione Utenti con il file del gestionale nuovo (V.g2): carica elenco, casate (non per la segreteria) e classi se mancano.
 * @returns {void}
 */
function openUtenti(){
 if(!V.g2)return;
 if(!V.ul||V.ul.res==null)loadUtenti();
 if(!V.cas&&!V.segr)loadCasate(true);
 if(!V.cls||V.cls.list==null)loadClassi();
}

/* Utenti */
/**
 * @returns {string} HTML della sezione Utenti: con V.g2 elenco con filtri, importazione dell'anagrafica e staff; senza, la ricerca della v0.96 (V.res).
 * Accanto la scheda della persona (#det) se ce n'è una scelta.
 */
function usersHtml(){
 const res=V.res;
 if(V.g2)return `<div class="cols"><div class="ucol">${impHtml()}${utentiListHtml()}${V.segr?'':staffHtml()}</div>
  <div id="det" tabindex="-1">${V.det?detHtml(V.det):V.sel?'<div class="box"><p class="mut">Carico…</p></div>':'<div class="box"><p class="mut">Scegli una persona dall\'elenco per vedere la sua scheda.</p></div>'}</div></div>`;
 return `<div class="cols"><div class="box">
   <h2>Utenti</h2>
   <form id="cerca" class="row" role="search">
    <label class="f">Cerca per nome utente o email<input type="search" name="q" value="${esc(V.q)}" minlength="2" maxlength="100" required autocomplete="off"></label>
    <button class="btn acc">Cerca</button></form>
   ${res==null?'<p class="mut small">Scrivi almeno 2 caratteri.</p>':!res.length?'<p class="mut">Nessun utente trovato.</p>':
    `<p class="small mut">${res.length===30?'Primi 30 risultati: scrivi di più per restringere.':res.length+(res.length===1?' utente':' utenti')}</p>
    <ul class="list">${res.map(u=>`<li><button data-a="user" data-id="${esc(u.id)}" aria-current="${V.sel===u.id}">
     <span><b>${esc(u.nome||'(senza nome)')}</b>${u.admin?' · admin':''}${u.cancellato_il?' · in cancellazione':''}<br><span class="small mut">${esc(u.email||'')}</span></span>
     <span class="small mut num">${N(u.xp)} XP</span></button></li>`).join('')}</ul>`}
  </div>
  ${staffHtml()}
  <div id="det" tabindex="-1">${V.det?detHtml(V.det):V.sel?'<div class="box"><p class="mut">Carico…</p></div>':''}</div></div>`;
}
/**
 * Scheda di una persona: profilo, anagrafica, iscrizioni, documenti, accesso, accessi ai contenuti, risposte, progressi per percorso e in comune,
 * azzeramenti fatti, ruolo (non per la segreteria) e «Azzera i progressi» (solo il super amministratore).
 * @param {object} d Risposta di dextera_admin_utente {profilo, comuni, percorsi, azzeramenti}.
 * @returns {string} HTML.
 */
function detHtml(d){
 const p=d.profilo||{},c=d.comuni||{},pc=d.percorsi||[];
 const opts=[...new Set([...Object.keys(V.percorsi).filter(id=>!['fisioterapia','medicina'].includes(id)||pc.some(x=>x.percorso===id)),...pc.map(x=>x.percorso)])];
 return `<div class="box">
  <h2 id="det-t">${esc(p.nome||p.email||'Utente')}</h2>
  <dl class="kv"><dt>Email</dt><dd>${esc(p.email||'—')}</dd><dt>XP totali</dt><dd class="num">${N(p.xp)}</dd>
   <dt>Risposte</dt><dd class="num">${N(p.giuste)} giuste, ${N(p.sbagliate)} sbagliate</dd><dt>Serie</dt><dd class="num">${N(p.serie)} giorni (ultimo: ${day(p.ultimo_giorno)})</dd>
   <dt>Iscritto il</dt><dd>${day(p.iscritto_il)}</dd>${p.cancellato_il?`<dt>Account</dt><dd>In cancellazione dal ${day(p.cancellato_il)}</dd>`:''}${p.admin?'<dt>Ruolo</dt><dd>Amministratore</dd>':''}</dl>
  ${p.cancellato_il?'':`<div class="row"><button class="btn" data-a="msgto" data-id="${esc(V.sel||'')}" data-n="${esc(p.nome||p.email||'')}">✉️ Manda un messaggio</button></div>`}
  ${anagHtml()}
  ${userIscrHtml()}
  ${userDocHtml()}
  ${accHtml()}
  ${sblHtml()}
  ${V.sel?evHtml(V.sel,null):''}
  <h3>Progressi per percorso</h3>
  ${pc.length?`<div class="tw"><table><thead><tr><th scope="col">Percorso</th><th scope="col" class="n">XP</th><th scope="col" class="n">Passi fatti</th><th scope="col" class="n">Satelliti accesi ed esami</th><th scope="col">Ultimo progresso</th></tr></thead>
   <tbody>${pc.map(x=>`<tr><th scope="row">${esc(pName(x.percorso))}</th><td class="n">${x.xp==null?'—':N(x.xp)}</td><td class="n">${N(x.passi_fatti)}</td><td class="n">${N(x.nodi_accesi)}</td><td>${day(x.ultimo)}</td></tr>`).join('')}</tbody></table></div>`
   :'<p class="mut">Nessun progresso del percorso salvato online.</p>'}
  <h3>In comune tra i percorsi</h3>
  <dl class="kv"><dt>Maestria</dt><dd class="num">${N(c.maestria)} strutture (${N(c.maestria_piena)} al massimo)</dd><dt>Ripasso</dt><dd class="num">${N(c.ripasso)} nel calendario</dd>
   <dt>Partite</dt><dd class="num">${N(c.partite)} (ultima: ${day(c.ultima_partita)})</dd><dt>Badge</dt><dd class="num">${N(c.badge)}</dd>
   <dt>Punti Flotta</dt><dd class="num">${N(c.punti_flotta)}</dd><dt>Segnalazioni inviate</dt><dd class="num">${N(c.segnalazioni)}</dd></dl>
  ${(d.azzeramenti||[]).length?`<h3>Azzeramenti fatti</h3><ul>${d.azzeramenti.map(z=>`<li>${esc(pName(z.ambito))} · ${dt(z.il)}${z.da?' · da '+esc(z.da):''}</li>`).join('')}</ul>`:''}
  ${V.segr?'':ruoloHtml(p)}
  ${!V.segr&&!V.super?'<p class="small mut">Azzerare i progressi lo può fare solo il super amministratore.</p>':''}
  ${!V.super?'':`<div class="warnbox"><h3>Azzera i progressi</h3>
   <p class="small">Solo su richiesta della persona. Vale anche sui suoi telefoni: alla prossima sincronizzazione l'app cancella la stessa parte.</p>
   <div class="row"><label class="f">Che cosa azzerare<select id="amb">${opts.map(id=>`<option value="${esc(id)}">${esc(pName(id))}</option>`).join('')}<option value="tutto">Tutto (tutti i percorsi e i dati in comune)</option></select></label>
   <button class="btn bad" data-a="reset">Azzera…</button></div></div>`}
 </div>`;
}
/**
 * Finestra di conferma dell'azzeramento (bisogna scrivere AZZERA); confermata chiama la RPC dextera_admin_azzera e ricarica la scheda.
 * Il pulsante compare solo al super amministratore; il server lo ricontrolla.
 * @param {string} amb Id del percorso oppure 'tutto'.
 * @returns {void}
 * Effetti: scrittura sul server (progressi cancellati, anche di BodyMania con 'tutto'); ricarica con loadUser().
 */
function resetDialog(amb){
 const p=V.det.profilo||{},who=p.nome||p.email||'questo utente',tutto=amb==='tutto';
 const dlg=$('conferma');
 dlg.innerHTML=`<form method="dialog" id="conf-f">
  <h2 id="conf-t">Azzerare ${tutto?'tutti i progressi':'il percorso «'+esc(pName(amb))+'»'} di ${esc(who)}?</h2>
  <p>Si cancellano:</p>
  <ul>${tutto?'<li>XP, risposte giuste e sbagliate, serie di giorni</li><li>maestria e calendario del ripasso</li><li>passi, satelliti ed esami di tutti i percorsi</li><li>punti della Flotta, partite giocate e badge</li>'
   :`<li>satelliti accesi ed esami del percorso${amb==='base'?' e i passi fatti':''}</li><li>gli XP del percorso (tolti anche dal totale)</li>`}</ul>
  ${tutto?'':'<p class="small mut">Maestria e ripasso sono in comune tra i percorsi e restano: i passi già completati possono tornare fatti da soli.</p>'}
  <p>Restano account, nome, foto, amici, casate, equipaggi e impostazioni.${tutto?' Attenzione: XP, maestria, partite e badge sono in comune con BodyMania (stesso account) e si azzerano anche lì.':''}</p>
  <p><b>Non si può annullare.</b></p>
  <label class="f">Per confermare scrivi AZZERA<input type="text" id="conf-in" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>
  <div class="row"><button class="btn" value="no" formnovalidate>Annulla</button><button class="btn bad" id="conf-ok" value="si" disabled>Azzera</button></div></form>`;
 const inp=$('conf-in'),okb=$('conf-ok');
 inp.addEventListener('input',()=>{okb.disabled=inp.value.trim()!=='AZZERA';});
 dlg.onclose=async()=>{if(dlg.returnValue!=='si'||inp.value.trim()!=='AZZERA'){$('det')?.querySelector('[data-a=reset]')?.focus();return;}
  say('Azzero…');
  const {data,error}=await V.sb.rpc('dextera_admin_azzera',{p_id:p.id,p_ambito:amb,p_conferma:'AZZERA'});
  if(error){status(errText(error),true);return;}
  await loadUser(p.id,true);
  say('Fatto: '+(tutto?'tutti i progressi':'il percorso «'+pName(amb)+'»')+' di '+who+' azzerati'+(data&&data.xp?' ('+N(data.xp)+' XP tolti)':'')+'.');
 };
 dlg.returnValue='';dlg.showModal();inp.focus();
}

/* Segnalazioni */
/**
 * @returns {string} HTML della sezione Segnalazioni: filtro per stato (V.filt) ed elenchi di V.seg.errori e V.seg.gruppi.
 */
function segHtml(){
 const s=V.seg;
 return `<div class="box"><h2>Segnalazioni</h2>
  <div class="seg" role="group" aria-label="Filtra per stato">${Object.entries(FILT).map(([k,t])=>`<button data-a="filt" data-v="${k}" aria-pressed="${V.filt===k}">${t}</button>`).join('')}</div></div>
  ${s==null?'<p class="mut">Carico…</p>':`
  <section class="box" aria-labelledby="se-t"><h2 id="se-t">Errori nei contenuti <span class="pill">${s.errori.length}</span></h2>
   <p class="small mut">«Segnala un errore» nelle lezioni. Un dato segnalato da 2 persone esce dalle lezioni finché le segnalazioni restano aperte.</p>
   ${s.errori.length?s.errori.map(errHtml).join(''):'<p class="mut">Nessuna.</p>'}</section>
  <section class="box" aria-labelledby="sg-t"><h2 id="sg-t">Gruppi: annunci, banner e copertine <span class="pill">${s.gruppi.length}</span></h2>
   <p class="small mut">Con 2 segnalazioni il contenuto si nasconde. Risolta = rimosso per sempre; scartata = approvato, torna visibile e non si può più nascondere con le segnalazioni.</p>
   ${s.gruppi.length?s.gruppi.map(grHtml).join(''):'<p class="mut">Nessuna.</p>'}</section>`}`;
}
const noteHtml=x=>`<label class="f">Nota (la vedono solo gli amministratori)<textarea name="nota" maxlength="1000">${esc(x.nota_admin||'')}</textarea></label>
 ${x.nota_admin?`<p class="small mut">Nota di ${esc(x.nota_da||'?')} · ${dt(x.nota_il)}</p>`:''}`;
/**
 * @param {object} e Segnalazione di un errore nei contenuti (da dextera_admin_segnalazioni).
 * @returns {string} Modulo (data-f="errore") con stato, «anche le altre aperte sullo stesso dato» e nota.
 */
function errHtml(e){
 return `<form class="item" data-f="errore" data-id="${esc(e.id)}" aria-labelledby="e-${esc(e.id)}">
  <header><code id="e-${esc(e.id)}">${esc(e.dato)}</code><span class="tag ${esc(e.stato)}">${esc(STATI[e.stato]||e.stato)}</span></header>
  <p class="small mut">Da ${esc(e.autore||'utente senza nome')} · ${dt(e.creato_il)}${e.persone>1?` · ${N(e.persone)} persone segnalano questo dato`:''}</p>
  ${e.nota?`<p class="quote">${esc(e.nota)}</p>`:'<p class="small mut">Senza commento.</p>'}
  ${e.valore?`<details><summary class="small">Testo mostrato allo studente</summary><p class="quote">${esc(e.valore)}</p></details>`:''}
  <label class="f">Stato<select name="stato">${Object.entries(STATI).map(([k,t])=>`<option value="${k}"${k===e.stato?' selected':''}>${t}</option>`).join('')}</select></label>
  ${e.aperte_stesso_dato>0?`<label class="ck"><input type="checkbox" name="tutte" checked> Cambia anche ${e.aperte_stesso_dato==1?'l\'altra segnalazione aperta':'le altre '+N(e.aperte_stesso_dato)+' segnalazioni aperte'} su questo dato</label>`:''}
  ${noteHtml(e)}
  <div class="row"><button class="btn acc">Salva</button></div></form>`;
}
const isImg=s=>/^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(s||'');
/**
 * @param {object} g Segnalazione di un annuncio, banner o copertina della Flotta.
 * @returns {string} Modulo (data-f="gruppi") con il contenuto (testo o immagine data:), «Risolta»/«Scartata» se aperta, e nota.
 */
function grHtml(g){
 const open=g.stato==='aperta',mot=(g.motivi||[]).filter(Boolean);
 return `<form class="item" data-f="gruppi" data-id="${esc(g.id)}" aria-labelledby="g-${esc(g.id)}">
  <header><h3 id="g-${esc(g.id)}">${esc(TIPI_G[g.tipo]||g.tipo)} · ${esc(g.gruppo||'')}</h3><span class="tag ${esc(g.stato)}">${esc(STATI[g.stato]||g.stato)}</span></header>
  <p class="small mut">Messo da ${esc(g.autore||'?')} · segnalato il ${dt(g.creato_il)}${g.deciso_il?' · deciso il '+dt(g.deciso_il):''}${open?` · ${N(g.segnalazioni)} ${g.segnalazioni==1?'segnalazione':'segnalazioni'}`:''}${g.nascosto?' · <b>nascosto</b> finché non decidi':''}</p>
  ${mot.length?`<p class="small">Motivi: ${mot.map(esc).join(' · ')}</p>`:''}
  ${g.contenuto?(isImg(g.contenuto)?`<div class="quote"><img src="${g.contenuto}" alt="Immagine segnalata (${esc(TIPI_G[g.tipo]||g.tipo)})"></div>`:`<p class="quote">${esc(g.contenuto)}</p>`)
   :open?'<p class="small mut">Il contenuto non c\'è più (è stato cambiato o tolto).</p>':''}
  ${open?`<div class="row"><button class="btn bad" type="button" data-a="dec" data-v="risolta">Risolta: rimuovi per sempre</button>
   <button class="btn" type="button" data-a="dec" data-v="scartata">Scartata: approva e rimetti</button></div>`:''}
  ${noteHtml(g)}
  <div class="row"><button class="btn acc">Salva la nota</button></div></form>`;
}

/* ---------- dati ---------- */
/**
 * Ricerca della v0.96 (senza il gestionale nuovo) con la RPC dextera_admin_cerca.
 * @param {string} q Testo cercato (almeno 2 caratteri, controllato dal chiamante).
 * @returns {Promise<void>}
 * Effetti: V.q, V.res, V.busy; render() e annuncio a voce.
 */
async function search(q){
 V.q=q;V.busy=true;say('Cerco…');
 const {data,error}=await V.sb.rpc('dextera_admin_cerca',{p_q:q});
 V.busy=false;
 if(error){status(errText(error),true);return;}
 V.res=data||[];render();say(V.res.length?V.res.length+(V.res.length===1?' utente trovato.':' utenti trovati.'):'Nessun utente trovato.');
 document.querySelector('#cerca input')?.focus();
}
/**
 * Apre la scheda di una persona: avvia i caricamenti dei riquadri (accesso, accessi ai contenuti, anagrafica, iscrizioni, documenti) e legge
 * il dettaglio con la RPC dextera_admin_utente.
 * @param {string} id Uuid della persona.
 * @param {boolean} [keep] true = tiene i riquadri già letti e non sposta il fuoco (ricarica dopo un'azione).
 * @returns {Promise<void>}
 * Effetti: V.sel, V.det (e azzera V.acc, V.sbl, V.anag se !keep); render().
 */
async function loadUser(id,keep){
 V.sel=id;if(!keep){V.det=null;V.acc=null;V.sbl=null;V.anag=null;}render();
 loadAcc(id);loadSbl(id);loadAnag(id);loadUserIscr(id);loadUserDoc(id);
 const {data,error}=await V.sb.rpc('dextera_admin_utente',{p_id:id});
 if(error){status(errText(error),true);return;}
 V.det=data;render();
 if(!keep){const t=$('det-t');if(t){t.tabIndex=-1;t.focus();}}
}
/**
 * Legge con dextera_admin_segnalazioni('aperta') solo il conteggio per il menu.
 * @returns {Promise<void>}
 * Effetti: V.conta; render(). Errori ignorati.
 */
async function loadConta(){
 const {data,error}=await V.sb.rpc('dextera_admin_segnalazioni',{p_stato:'aperta'});
 if(!error&&data){V.conta=data.conta;render();}
}
/**
 * Legge le segnalazioni del filtro V.filt con la RPC dextera_admin_segnalazioni.
 * @returns {Promise<void>}
 * Effetti: V.seg {errori, gruppi}, V.conta; render(). In errore V.seg resta vuoto e lo stato mostra l'errore.
 */
async function loadSeg(){
 V.seg=null;render();
 const {data,error}=await V.sb.rpc('dextera_admin_segnalazioni',{p_stato:V.filt});
 if(error){status(errText(error),true);V.seg={errori:[],gruppi:[]};render();return;}
 V.seg={errori:data.errori||[],gruppi:data.gruppi||[]};V.conta=data.conta;render();
}
/**
 * Salva stato e/o nota di una segnalazione con la RPC dextera_admin_segnalazione (manda solo ciò che è cambiato), poi ricarica.
 * @param {HTMLFormElement} form Modulo con data-f ('errore'|'gruppi') e data-id.
 * @param {string} [stato] Stato deciso dai pulsanti dei gruppi ('risolta'|'scartata'); senza, quello del campo stato.
 * @returns {Promise<void>}
 */
async function saveReport(form,stato){
 const tipo=form.dataset.f,id=form.dataset.id,item=(V.seg[tipo==='errore'?'errori':'gruppi']||[]).find(x=>x.id===id)||{};
 const nota=form.elements.nota.value,st=stato||(form.elements.stato?form.elements.stato.value:null);
 const args={p_tipo:tipo,p_id:id,p_stato:st&&st!==item.stato?st:null,p_nota:nota.trim()===(item.nota_admin||'').trim()?null:nota,p_stesso_dato:!!(form.elements.tutte&&form.elements.tutte.checked)};
 if(args.p_stato==null&&args.p_nota==null){say('Niente da salvare.');return;}
 say('Salvo…');
 const {error}=await V.sb.rpc('dextera_admin_segnalazione',args);
 if(error){status(errText(error),true);return;}
 await loadSeg();
 say('Salvato'+(args.p_stato?': segnalazione '+STATI[args.p_stato].toLowerCase():'')+'.');
}
/**
 * Conferma una decisione definitiva su un contenuto dei gruppi (rimuovi o approva), poi saveReport().
 * @param {HTMLFormElement} form Modulo della segnalazione.
 * @param {'risolta'|'scartata'} stato Decisione.
 * @returns {void}
 */
function decideDialog(form,stato){
 const dlg=$('conferma'),rim=stato==='risolta';
 dlg.innerHTML=`<form method="dialog"><h2 id="conf-t">${rim?'Rimuovere per sempre questo contenuto?':'Approvare questo contenuto?'}</h2>
  <p>${rim?'Il contenuto si toglie e non si potrà rimettere uguale.':'Il contenuto torna visibile e non si potrà più nascondere con le segnalazioni.'} La decisione non si cambia.</p>
  <div class="row"><button class="btn" value="no">Annulla</button><button class="btn ${rim?'bad':'acc'}" value="si">${rim?'Rimuovi':'Approva'}</button></div></form>`;
 dlg.onclose=()=>{if(dlg.returnValue==='si')saveReport(form,stato);else form.querySelector(`[data-a=dec][data-v=${stato}]`)?.focus();};
 dlg.returnValue='';dlg.showModal();dlg.querySelector('button[value=no]').focus();
}

/* ---------- ruoli dello staff (rilascio 2) ---------- */
const NOMI_T={ossa:'Ossa',reperi:'Reperi',muscoli:'Muscoli',encefalo:'Encefalo',
 'nervi-cranici':'Nervi cranici',torace:'Cuore, vasi e polmoni',gruppi:'Gruppi',casi:'Casi clinici',neuro:'Neurologia',correzioni:'Correzioni alla fonte',
 'ucbm-biologia':'UCBM Biologia','ucbm-chimica':'UCBM Chimica','ucbm-fisica':'UCBM Fisica','mcb-patologia':'MCB Patologia',
 'mcb-terapie':'MCB Terapie','mcb-scienze':'MCB Scienze','mcb-igiene':'MCB Igiene','mcb-apparati':'MCB Altri apparati',domande:'Domande del gestionale'};
const RUOLI={admin:'Amministratore',revisore:'Docente revisore',segreteria:'Segreteria'};
/**
 * @returns {string} HTML del riquadro «Docenti e amministratori» da V.staff ('' finché non c'è).
 */
function staffHtml(){
 const st=V.staff;
 if(st==null)return '';
 if(st.err)return `<div class="box"><h2>Docenti e amministratori</h2><p class="msg err">${esc(st.err)}</p></div>`;
 return `<div class="box"><h2>Docenti e amministratori</h2>
  <p class="small mut">Per dare un ruolo cerca la persona qui sopra, aprila e scegli il ruolo in fondo alla scheda.</p>
  <ul class="list">${st.map(x=>`<li><button data-a="user" data-id="${esc(x.id)}" aria-current="${V.sel===x.id}">
   <span><b>${esc(x.nome||x.username||x.email)}</b> · ${esc(ruoliDxNuovi().find(r=>r.id===x.profilo)?.nome||RUOLI[x.ruolo]||x.ruolo)}<br><span class="small mut">${x.ruolo==='admin'?'Tutti i dati':x.ruolo==='segreteria'?'Persone, classi, anagrafica e messaggi':(x.aree||[]).length?x.aree.map(t=>esc(NOMI_T[t]||t)).join(', '):'Nessuna area'}</span></span>
   <span class="small mut num">${x.aperte?N(x.aperte)+' in attesa':''}</span></button></li>`).join('')}</ul></div>`;
}
const ruoliDxNuovi=()=>(V.gconf?.ruoli||[]).filter(r=>r.tipo==='dextera');
/**
 * Modulo «Ruolo nel gestionale» della persona. Bloccato sul proprio account e, per chi non è super, sugli amministratori; il ruolo
 * Amministratore lo offre solo al super. Aree che il docente revisore può segnare (NOMI_T).
 * @param {object} p Profilo della persona (id).
 * @returns {string} HTML ('' se lo staff non si è letto).
 */
function ruoloHtml(p){
 if(V.staff&&V.staff.err)return '';
 const cur=(V.staff||[]).find(x=>x.id===p.id)||{},lock=cur.ruolo==='admin'&&!V.super,me=V.user&&p.id===V.user.id||lock;
 return `<form class="box" id="ruolo" data-id="${esc(p.id)}" aria-labelledby="ru-t" style="padding:12px;background:var(--bg)">
  <h3 id="ru-t">Ruolo nel gestionale</h3>
  ${lock?'<p class="small mut">È un amministratore: il suo ruolo lo cambia solo il super amministratore.</p>':me?'<p class="small mut">È il tuo account: il ruolo lo può cambiare solo un altro amministratore.</p>':''}
  <label class="f">Ruolo<select name="ruolo"${me?' disabled':''}><option value="">Nessuno (utente normale)</option>${Object.entries(RUOLI).filter(([k])=>k!=='admin'||V.super||cur.ruolo==='admin').map(([k,t])=>`<option value="${k}"${cur.ruolo===k&&!cur.profilo?' selected':''}>${t}</option>`).join('')}${ruoliDxNuovi().filter(r=>V.super||cur.profilo===r.id).map(r=>`<option value="p:${esc(r.id)}"${cur.profilo===r.id?' selected':''}>${esc(r.nome)} (come ${r.base==='admin'?'amministratore':'segreteria'})</option>`).join('')}</select></label>
  <label class="f">Nome che vedono gli altri amministratori (es. Prof.ssa Rossi)<input type="text" name="nome" maxlength="80" value="${esc(cur.nome||'')}"${me?' disabled':''}></label>
  <label class="f">Descrizione dell'area (facoltativa)<input type="text" name="area" maxlength="200" value="${esc(cur.area||'')}"${me?' disabled':''}></label>
  <fieldset style="border:1px solid var(--line);border-radius:10px;padding:8px 12px"${me?' disabled':''}><legend class="small">Aree che può segnare (solo per il docente revisore; l'amministratore le ha tutte, la segreteria nessuna)</legend>
   <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(11rem,1fr));gap:0 12px">${Object.entries(NOMI_T).map(([k,t])=>`<label class="ck"><input type="checkbox" name="aree" value="${k}"${(cur.aree||[]).includes(k)?' checked':''}> ${esc(t)}</label>`).join('')}</div></fieldset>
  <div class="row"><button class="btn acc"${me?' disabled':''}>Salva il ruolo</button></div></form>`;
}
/**
 * Legge docenti e amministratori con la RPC dextera_admin_staff.
 * @returns {Promise<void>}
 * Effetti: V.staff (elenco, o {err} con il file SQL mancante); render() se la sezione è Utenti.
 */
async function loadStaff(){
 const {data,error}=await V.sb.rpc('dextera_admin_staff');
 V.staff=error?{err:/PGRST202|Could not find the function|schema cache/i.test((error.message||'')+' '+(error.code||''))?'Sul server manca il file '+SQL2+': l\'autore deve applicarlo dallo SQL Editor di Supabase.':errText(error)}:data||[];
 if(V.tab==='utenti')render();
}
/**
 * Salva il ruolo con la RPC dextera_admin_ruolo (chiede conferma per revisore senza aree, segreteria, amministratore); per il super anche
 * il ruolo nuovo di Dextera con dextera_admin_profilo.
 * @param {HTMLFormElement} f Modulo #ruolo (data-id, ruolo, nome, area, aree).
 * @returns {Promise<void>}
 * Effetti: scrittura sul server; ricarica staff e scheda.
 */
async function saveRuolo(f){
 const pv=f.ruolo.value||'',pr=pv.startsWith('p:')?ruoliDxNuovi().find(r=>r.id===pv.slice(2)):null; // v0.209.0
 const ruolo=pr?pr.base:pv||null,aree=[...f.querySelectorAll('[name=aree]:checked')].map(x=>x.value);
 if(ruolo==='revisore'&&!aree.length&&!confirm('Nessuna area scelta: il docente potrà solo leggere. Salvare lo stesso?'))return;
 if(ruolo==='segreteria'&&!confirm('La segreteria vede tutti gli utenti con email e anagrafica, gestisce classi, accessi e messaggi; non cambia corsi, regole né ruoli. Al primo accesso al gestionale attiva la verifica in due passaggi. Confermi?'))return;
 if(ruolo==='admin'&&!confirm('Un amministratore vede tutti gli utenti, può azzerare i progressi e accettare le correzioni. Confermi?'))return;
 say('Salvo il ruolo…');
 const {error}=await V.sb.rpc('dextera_admin_ruolo',{p_user:f.dataset.id,p_ruolo:ruolo,p_nome:f.nome.value,p_area:f.area.value,p_aree:aree});
 if(error){status(errText(error),true);return;}
 if(V.super&&(ruolo==='admin'||ruolo==='segreteria')){const r=await V.sb.rpc('dextera_admin_profilo',{p_user:f.dataset.id,p_profilo:pr?pr.id:null});
  if(r.error&&(pr||!/PGRST202|Could not find|schema cache/i.test(r.error.message||''))){status(errText(r.error),true);await loadStaff();return;}}
 await loadStaff();await loadUser(f.dataset.id,true);
 say(pr?'Ruolo salvato: '+pr.nome+'.':ruolo?'Ruolo salvato: '+RUOLI[ruolo].toLowerCase()+'.':'Ruolo tolto.');
}


/* ---------- accesso: per aiutare chi non riesce a entrare (file 20261202090000_dextera_accesso.sql) ---------- */
// Lo stato viene dal server (dextera_admin_accesso). Le email (nuova password, conferma) partono da qui con le funzioni normali di
// Supabase Auth, con un client a parte in modalità «implicit»: con il flusso PKCE il codice segreto resterebbe in questo browser e il
// link non funzionerebbe sul telefono della persona. Il link porta all'app (../), che riconosce l'accesso nell'indirizzo.
const AZIONI={conferma_email:'Email confermata a mano',email_password:'Mandata l\'email per la password',email_conferma:'Rimandata l\'email di conferma',
 scollega:'Scollegata da tutti i dispositivi',ripristina:'Account ripristinato'};
/**
 * @param {string} ua User agent di una sessione.
 * @returns {string} Nome leggibile del dispositivo (es. «iPhone · Safari»).
 */
function devName(ua){
 ua=String(ua||'');if(!ua)return 'Dispositivo sconosciuto';
 const os=/iPhone/.test(ua)?'iPhone':/iPad/.test(ua)?'iPad':/Android/.test(ua)?'Android':/Macintosh|Mac OS X/.test(ua)?'Mac':/Windows/.test(ua)?'Windows':/Linux/.test(ua)?'Linux':'';
 const br=/EdgiOS|Edg\//.test(ua)?'Edge':/SamsungBrowser/.test(ua)?'Samsung Internet':/CriOS|Chrome\//.test(ua)?'Chrome':/FxiOS|Firefox\//.test(ua)?'Firefox':/Safari\//.test(ua)?'Safari':'';
 return [os,br].filter(Boolean).join(' · ')||ua.slice(0,60);
}
/**
 * Riquadro «Accesso» della scheda: email confermata, come entra, password, ultimo accesso, cancellazione o blocco, dispositivi, registro e
 * azioni. Ripristina e «Scollega da tutti i dispositivi» solo per il super amministratore.
 * @returns {string} HTML da V.acc.
 */
function accHtml(){
 const a=V.acc;
 if(a==null)return '<h3>Accesso</h3><p class="mut small">Carico…</p>';
 if(a.err)return `<h3>Accesso</h3><p class="msg err">${esc(a.err)}</p>`;
 const m=a.metodi||[],google=m.includes('google'),email=a.password||m.includes('email');
 const come=email&&google?'Email e password, e Google':google?'Solo Google':email?'Email e password':'—';
 const ses=a.sessioni||[],fine=a.cancellato_il?new Date(new Date(a.cancellato_il).getTime()+30*864e5).toISOString():null;
 const btn=(act,t,cls='')=>`<button type="button" class="btn ${cls}" data-a="${act}">${t}</button>`;
 return `<section aria-labelledby="acc-t"><h3 id="acc-t">Accesso</h3>
  <dl class="kv">
   <dt>Email confermata</dt><dd>${a.email_confermata_il?'Sì, il '+day(a.email_confermata_il):'<b>No</b>: non può entrare con email e password finché non la conferma'}</dd>
   <dt>Come entra</dt><dd>${esc(come)}</dd>
   <dt>Password</dt><dd>${a.password?'Sì':'No'+(google?' (entra con Google: può aggiungerla nel Profilo o con l\'email qui sotto)':'')}</dd>
   <dt>Ultimo accesso</dt><dd>${dt(a.ultimo_accesso)}</dd>
   ${a.cancellato_il?`<dt>Account</dt><dd><b>In cancellazione</b> dal ${day(a.cancellato_il)}: sparisce per sempre il ${day(fine)}</dd>`:a.bloccato_fino?`<dt>Account</dt><dd><b>Bloccato</b></dd>`:''}
   <dt>Dispositivi collegati</dt><dd>${ses.length?ses.length:'Nessuno'}</dd></dl>
  ${ses.length?`<ul class="small">${ses.map(x=>`<li>${esc(devName(x.dispositivo))} · usato ${dt(x.usata)}</li>`).join('')}</ul>`:''}
  ${a.io?'<p class="small mut">È il tuo account.</p>':''}
  <div class="row" style="flex-wrap:wrap">
   ${a.email_confermata_il?'':btn('aconf','Conferma l\'email','acc')+btn('aresend','Rimanda l\'email di conferma')}
   ${a.cancellato_il?(V.super?btn('arip','Ripristina l\'account','acc'):''):btn('apw',a.password?'Manda l\'email per una nuova password':'Manda l\'email per scegliere una password')}
   ${ses.length&&!a.io&&V.super?btn('aout','Scollega da tutti i dispositivi','bad'):''}
  </div>
  ${!V.super&&(a.cancellato_il||ses.length&&!a.io)?'<p class="small mut">Ripristinare un account in cancellazione e scollegare dai dispositivi lo può fare solo il super amministratore.</p>':''}
  <p class="small mut">Le email arrivano da Supabase: se non le trova, controlli nello spam. Con il piano gratuito se ne possono mandare poche all'ora.</p>
  ${(a.registro||[]).length?`<h4 style="margin:.6em 0 .2em">Azioni sull'account</h4><ul class="small">${a.registro.map(r=>`<li>${esc(AZIONI[r.azione]||r.azione)}${r.esito?' ('+esc(r.esito)+')':''} · ${dt(r.il)}${r.da?' · '+esc(r.da):''}</li>`).join('')}</ul>`:''}
 </section>`;
}
/**
 * Legge lo stato d'accesso con la RPC dextera_admin_accesso; ignora la risposta se nel frattempo è stata aperta un'altra persona.
 * @param {string} id Uuid della persona.
 * @returns {Promise<void>}
 * Effetti: V.acc; render().
 */
async function loadAcc(id){
 const {data,error}=await V.sb.rpc('dextera_admin_accesso',{p_id:id});
 if(V.sel!==id)return;
 V.acc=error?{err:/PGRST202|Could not find the function|schema cache/i.test((error.message||'')+' '+(error.code||''))?'Sul server manca il file '+SQL3+': l\'autore deve applicarlo dallo SQL Editor di Supabase.':errText(error)}:data;
 if(V.tab==='utenti'&&V.det)render();
}
let mailer=null;
/**
 * Client Supabase a parte per le email (flowType 'implicit', senza sessione salvata, storageKey «dextera-invio»): con PKCE il link non
 * funzionerebbe su un altro dispositivo.
 * @returns {object} Client creato alla prima chiamata e poi riusato.
 */
const mail=()=>mailer||(mailer=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,flowType:'implicit',storageKey:'dextera-invio'}}));
const appUrl=()=>new URL('../',location.href).href;
/**
 * @param {*} e Errore dell'invio di un'email.
 * @returns {string} Testo: troppe email (limite del piano gratuito) oppure errText().
 */
function mailErr(e){const m=(e&&(e.code||'')+' '+(e.message||''))||'';
 return /rate|429|too many/i.test(m+' '+(e&&e.status))?'Troppe email in poco tempo: Supabase ne manda poche all\'ora con il piano gratuito. Riprova più tardi.':errText(e);}
/**
 * Azioni del riquadro Accesso, ognuna con conferma: 'aconf' (RPC dextera_admin_conferma_email), 'aout' (dextera_admin_scollega),
 * 'arip' (dextera_admin_ripristina), 'apw' e 'aresend' (email con mail().auth.resetPasswordForEmail / resend con il controllo anti-robot, poi
 * dextera_admin_registra). Il server controlla chi può farle.
 * @param {'aconf'|'aout'|'arip'|'apw'|'aresend'} act Azione.
 * @returns {Promise<void>}
 * Effetti: scritture su Supabase Auth e sul registro; ricarica il riquadro (o la scheda dopo il ripristino).
 */
async function accAction(act){
 const a=V.acc,id=V.sel,p=(V.det&&V.det.profilo)||{},who=p.nome||a.email;
 const focus=()=>{const e=document.querySelector(`[data-a=${act}]`)||document.getElementById('acc-t');if(e){if(e.id==='acc-t')e.tabIndex=-1;e.focus();}};
 const done=async t=>{await loadAcc(id);say(t);focus();};
 if(act==='aconf'){if(!confirm('Confermare a mano l\'email di '+who+'? Fallo solo se sei sicuro che l\'indirizzo sia suo.'))return;
  say('Confermo…');const {data,error}=await V.sb.rpc('dextera_admin_conferma_email',{p_id:id});if(error){status(errText(error),true);return;}
  await done(data==='gia'?'L\'email era già confermata.':'Email confermata: ora può entrare con email e password.');}
 else if(act==='aout'){if(!confirm('Scollegare '+who+' da tutti i dispositivi? Vale anche per BodyMania (stesso account). Per rientrare dovrà fare di nuovo l\'accesso (entro un\'ora al massimo).'))return;
  say('Scollego…');const {data,error}=await V.sb.rpc('dextera_admin_scollega',{p_id:id});if(error){status(errText(error),true);return;}
  await done('Scollegato da '+N(data)+(data===1?' dispositivo.':' dispositivi.'));}
 else if(act==='arip'){if(!confirm('Ripristinare l\'account di '+who+'? Potrà entrare di nuovo; le amicizie cancellate non tornano.'))return;
  say('Ripristino…');const {data,error}=await V.sb.rpc('dextera_admin_ripristina',{p_id:id});if(error){status(errText(error),true);return;}
  await loadUser(id,true);say(String(data||'Account ripristinato.'));focus();}
 else if(act==='apw'||act==='aresend'){
  if(!a.email){status('Questo account non ha un\'email.',true);return;}
  if(!confirm((act==='apw'?'Mandare a '+a.email+' l\'email per scegliere una nuova password?':'Rimandare a '+a.email+' l\'email di conferma?')))return;
  say('Mando l\'email…');
  let error;
  try{({error}=act==='apw'?await mail().auth.resetPasswordForEmail(a.email,{redirectTo:appUrl(),captchaToken:await captcha()})
    :await mail().auth.resend({type:'signup',email:a.email,options:{emailRedirectTo:appUrl(),captchaToken:await captcha()}}));}catch(e){error=e;}
  if(error){status(mailErr(error),true);return;}
  await V.sb.rpc('dextera_admin_registra',{p_id:id,p_azione:act==='apw'?'email_password':'email_conferma'});
  await done(act==='apw'?'Email mandata a '+a.email+': il link apre l\'app e chiede la nuova password.':'Email di conferma rimandata a '+a.email+'.');}
}

/* ---------- revisioni dei docenti (rilascio 2) ---------- */
// Le proposte arrivano dalla pagina revisione/. Accettando, la pagina calcola i punti dei contenuti da cambiare con content/fonti.json
// (generato da testi.py: dove finisce ogni dato) e li salva con la decisione: da lì l'app li applica (js/correzioni.js).
const RFILT={proposta:'In attesa',accettata:'Accettate',entrata:'Entrate in testi/',respinta:'Respinte',annullata:'Annullate',tutte:'Tutte'};
const AZ={verificato:'Dice che è giusto',correzione:'Propone una correzione',sbagliato:'Dice che è sbagliato'};
const ESITI={verificato:'Verificato',corretto:'Corretto',segnalato:'Segnalato (tolto dalle lezioni)'};
const SEP=' | ',testo=v=>Array.isArray(v)?v.join(SEP):v==null?'':String(v);
const TESTI={},FONTI={d:null};
// voce e campo di un dato: l'ultimo pezzo dell'id è il campo (le correzioni alla fonte non hanno campi)
/**
 * @param {string} tipo Nome del file di testi/ (es. 'muscoli').
 * @returns {Promise<object|null>} Il file letto una volta e tenuto in TESTI; null se non si legge.
 */
async function testi(tipo){
 TESTI[tipo]??=fetch('../testi/'+tipo+'.json',{cache:'no-cache'}).then(r=>r.json()).catch(()=>null);
 return TESTI[tipo];
}
/**
 * @param {object} r Revisione (tipo, dato).
 * @returns {Promise<{voce?:string,campo?:string,c?:string,d?:object}>} Voce, campo e dato attuale in testi/ ({} se non c'è più).
 */
async function datoInfo(r){
 const F=await testi(r.tipo);if(!F)return {};
 const i=r.dato.lastIndexOf('.'),vid=r.dato.slice(0,i),c=r.dato.slice(i+1);
 const v=F.voci.find(x=>x.id===vid),w=v?null:F.voci.find(x=>x.id===r.dato);
 if(v&&v.dati&&v.dati[c])return {voce:v.dati.nome?.valore||v.ref||v.id,campo:(F.campi||{})[c]||c,c,d:v.dati[c]};
 if(w)return {voce:w.id,campo:'Motivo',c:'motivo',d:{valore:w.motivo,fonte:w.fonte,stato:w.stato}};
 return {};
}
/**
 * @returns {Promise<object|null>} content/fonti.json (dove finisce ogni dato nei file), letto una volta; null se non si legge.
 */
async function fonti(){
 FONTI.d??=fetch('../content/fonti.json',{cache:'no-cache'}).then(r=>r.json()).catch(()=>null);
 return FONTI.d;
}
/**
 * @returns {string} HTML della sezione Revisioni: filtro per stato (V.rf), ricerca, esportazione delle accettate e le proposte (V.rev).
 */
function revHtml(){
 const L=V.rev;
 return `<div class="box"><h2>Revisioni dei docenti</h2>
  <p class="small mut">I docenti segnano i dati dalla <a href="../revisione/">pagina di revisione</a>. Quello che accetti vale subito nell'app (alla prossima apertura con la rete) e resta nello storico.</p>
  <div class="seg" role="group" aria-label="Filtra per stato" style="flex-wrap:wrap">${Object.entries(RFILT).map(([k,t])=>`<button data-a="rfilt" data-v="${k}" aria-pressed="${V.rf===k}">${t}${V.rconta&&V.rconta[k]!=null?` <span class="pill">${V.rconta[k]}</span>`:''}</button>`).join('')}</div>
  <form id="rcerca" class="row" role="search"><label class="f">Cerca per id del dato o tipo (es. soleus, muscoli)<input type="search" name="q" value="${esc(V.rq)}" maxlength="100" autocomplete="off"></label><button class="btn">Filtra</button></form>
  ${V.rf==='accettata'&&L&&L.length?`<div class="row"><button class="btn" data-a="rcsv">Esporta per testi/ (CSV)</button><button class="btn" data-a="rentrate">Segna tutte come entrate…</button></div>
   <p class="small mut">Quando vuoi fissarle nei file del repository: esporta il CSV e passalo all'autore (o a Claude) per <code>importa_revisione.py</code>; dopo la pubblicazione dei contenuti nuovi segnale «entrate» con quella versione.</p>`:''}</div>
  ${L==null?'<p class="mut">Carico…</p>':L.err?`<p class="msg err">${esc(L.err)}</p>`:!L.length?'<p class="mut">Nessuna revisione.</p>':L.map(revItem).join('')}`;
}
/**
 * @param {object} r Revisione con r.info (da datoInfo).
 * @returns {string} HTML della proposta con valore attuale, avviso se è cambiato, decisione e pulsanti (Accetta, Respingi, Annulla, Segna entrata).
 */
function revItem(r){
 const I=r.info||{},cur=I.d?testo(I.d.valore):'',cambiato=I.d&&r.prima!=null&&JSON.stringify(r.prima)!==JSON.stringify(I.d.valore);
 const st=r.stato==='accettata'&&r.versione?'entrata':r.stato,TAG={proposta:'aperta',accettata:'risolta',entrata:'risolta',respinta:'scartata',annullata:'scartata'};
 return `<article class="item" aria-labelledby="r-${esc(r.id)}">
  <header><h3 id="r-${esc(r.id)}">${esc(I.voce||r.dato)}${I.campo?' · '+esc(I.campo):''}</h3><span class="tag ${TAG[st]}">${esc(RFILT[st]||st)}</span></header>
  <p class="small"><code>${esc(r.dato)}</code> · ${esc(NOMI_T[r.tipo]||r.tipo)}</p>
  <p class="small mut">${esc(r.docente_nome||'Docente')} · ${dt(r.aggiornato_il)} · <b>${esc(AZ[r.azione]||r.azione)}</b></p>
  ${I.d?`<p class="small">Valore attuale in testi/ (fonte ${esc(I.d.fonte||'?')}, ${esc(I.d.stato||'?')}):</p><p class="quote">${esc(cur)||'<i>(vuoto)</i>'}</p>`:'<p class="small mut">Il dato non c\'è più in testi/.</p>'}
  ${cambiato?`<p class="msg err small">Il valore è cambiato da quando il docente l'ha visto. Lui vedeva: «${esc(testo(r.prima))}»</p>`:''}
  ${r.azione==='correzione'?`<p class="small">Proposto:</p><p class="quote"><b>${esc(testo(r.valore))}</b></p>`:''}
  ${r.nota?`<p class="small">Nota del docente:</p><p class="quote">${esc(r.nota)}</p>`:''}
  ${r.stato!=='proposta'?`<p class="small mut">Deciso il ${dt(r.deciso_il)}${r.deciso_da_nome?' da '+esc(r.deciso_da_nome):''}${r.esito?' · '+esc(ESITI[r.esito]):''}${r.versione?' · entrata nei contenuti '+N(r.versione):''}${r.stato==='accettata'&&!r.versione?' · '+N(r.ops_n)+' punti dei contenuti':''}</p>
   ${r.finale!=null?`<p class="small">Pubblicato:</p><p class="quote"><b>${esc(testo(r.finale))}</b></p>`:''}${r.nota_admin?`<p class="small">Nota: ${esc(r.nota_admin)}</p>`:''}`:''}
  <div class="row">${r.stato==='proposta'?`<button class="btn acc" data-a="racc" data-id="${esc(r.id)}">Accetta…</button><button class="btn" data-a="rresp" data-id="${esc(r.id)}">Respingi…</button>`
   :r.stato==='accettata'&&!r.versione?`<button class="btn" data-a="rann" data-id="${esc(r.id)}">Annulla…</button><button class="btn" data-a="rent" data-id="${esc(r.id)}">Segna entrata…</button>`:''}</div></article>`;
}
/**
 * Legge con la RPC dextera_admin_revisioni il solo conteggio per il menu.
 * @returns {Promise<void>}
 * Effetti: V.rconta; render(). Errori ignorati.
 */
async function loadRconta(){
 const {data,error}=await V.sb.rpc('dextera_admin_revisioni',{p_stato:'proposta',p_q:null});
 if(!error&&data){V.rconta=data.conta;render();}
}
/**
 * Legge le revisioni del filtro V.rf e della ricerca V.rq con la RPC dextera_admin_revisioni e aggiunge a ognuna il dato attuale (datoInfo).
 * @returns {Promise<void>}
 * Effetti: V.rev (o {err}), V.rconta; render().
 */
async function loadRev(){
 V.rev=null;render();
 const {data,error}=await V.sb.rpc('dextera_admin_revisioni',{p_stato:V.rf,p_q:V.rq||null});
 if(error){V.rev={err:/PGRST202|Could not find the function|schema cache/i.test((error.message||'')+' '+(error.code||''))?'Sul server manca il file '+SQL2+': l\'autore deve applicarlo dallo SQL Editor di Supabase.':errText(error)};render();return;}
 const L=data.revisioni||[];V.rconta=data.conta;
 await Promise.all(L.map(async r=>{r.info=await datoInfo(r);}));
 V.rev=L;render();
}
// valore scritto nella finestra: gli elenchi a «|», nelle risposte scritte dei quesiti i numeri restano numeri
/**
 * @param {object} I Info del dato (da datoInfo).
 * @param {string} t Testo scritto nella finestra.
 * @returns {string|Array} Il testo, o l'elenco separato da «|» se il dato è un elenco.
 */
function valoreDi(I,t){
 if(!Array.isArray(I.d?.valore))return t.trim();
 let l=t.split('|').map(x=>x.trim()).filter(Boolean);
 if(I.c==='scritta')l=l.map(x=>/^[-+]?\d+([.,]\d+)?$/.test(x)?Number(x.replace(',','.')):x);
 return l;
}
const oggi=()=>new Date().toISOString().slice(0,10);
/**
 * Calcola i punti dei contenuti da cambiare quando si accetta: lo stato in content/lezioni.json e, se corretto, ogni posto di
 * content/fonti.json con il valore di prima e quello nuovo.
 * @param {object} r Revisione.
 * @param {'verificato'|'corretto'|'segnalato'} esito
 * @param {*} finale Valore da pubblicare (solo con 'corretto').
 * @returns {Promise<{ops:Array,fuori:boolean}>} fuori = il dato non compare in nessun file dell'app.
 * @throws {Error} Se content/fonti.json non si legge.
 */
async function opsDi(r,esito,finale){
 const ops=[{f:'content/lezioni.json',p:['stati',r.dato],v:esito==='segnalato'?['segnalato']:[esito,oggi()]}];
 let fuori=false;
 if(esito==='corretto'){
  const F=await fonti();if(!F)throw new Error('Non riesco a leggere content/fonti.json: riprova con la connessione.');
  const L=F.d[r.dato]||[];fuori=!L.length;
  for(const [fi,...p] of L)ops.push({f:F.files[fi],p,prima:r.info?.d?.valore??null,v:finale});
 }
 return {ops,fuori};
}
/**
 * Finestra della decisione su una proposta; inviata chiama la RPC dextera_admin_revisione (accetta con esito, valore finale e ops; respingi;
 * annulla; entrata con la versione dei contenuti) e ricarica.
 * @param {object} r Revisione.
 * @param {'racc'|'rresp'|'rann'|'rent'} az Azione.
 * @returns {void}
 * Effetti: scrittura sul server; una correzione accettata vale nell'app dalla prossima apertura con la rete.
 */
function revDialog(r,az){
 const dlg=$('conferma'),I=r.info||{},lista=Array.isArray(I.d?.valore);
 const acc=az==='racc',def=r.azione==='verificato'?'verificato':r.azione==='correzione'?'corretto':'';
 dlg.innerHTML=`<form method="dialog" id="rd"><h2 id="conf-t">${acc?'Accettare':az==='rresp'?'Respingere':az==='rann'?'Annullare':'Segnare come entrata'} · ${esc(I.voce||r.dato)}${I.campo?' · '+esc(I.campo):''}</h2>
  ${acc?`<fieldset style="border:0;padding:0;margin:0"><legend class="small">Che cosa pubblicare</legend>
    <label class="ck"><input type="radio" name="esito" value="verificato"${def==='verificato'?' checked':''}> Il dato è giusto: segnalo verificato</label>
    <label class="ck"><input type="radio" name="esito" value="corretto"${def==='corretto'?' checked':''}> Correggo il dato con il valore qui sotto</label>
    <label class="ck"><input type="radio" name="esito" value="segnalato"${def===''?' checked':''}> Lo segnalo: esce dalle lezioni finché non è corretto</label></fieldset>
   <label class="f">Valore da pubblicare${lista?' (elementi separati da |)':''}<textarea name="finale" rows="4">${esc(testo(r.azione==='correzione'?r.valore:I.d?.valore))}</textarea></label>
   <p class="small mut">Vale subito nell'app per tutti, alla prossima apertura con la rete.</p>`
   :az==='rent'?`<p>La correzione è già nei file di testi/ e nei contenuti pubblicati? L'app smette di applicarla da sola.</p>
   <label class="f">Versione dei contenuti in cui è entrata<input type="number" name="ver" min="1" value="${esc(V.cver||'')}" required></label>`
   :az==='rann'?'<p>L\'app smette di applicarla: torna il valore di testi/.</p>':'<p>Il docente vede che la proposta non è stata accettata, con la nota.</p>'}
  ${az!=='rent'?`<label class="f">Nota (la vede il docente)<textarea name="nota" maxlength="1000"></textarea></label>`:''}
  <p class="msg err" id="rd-err" hidden></p>
  <div class="row"><button class="btn" value="no" formnovalidate>Chiudi</button><button class="btn ${az==='rann'||az==='rresp'?'bad':'acc'}" value="si">${acc?'Accetta e pubblica':az==='rresp'?'Respingi':az==='rann'?'Annulla la correzione':'Segna entrata'}</button></div></form>`;
 const f=$('rd'),sync=()=>{if(acc){const t=f.finale;t.closest('label').hidden=f.esito.value!=='corretto';}};
 if(acc){f.addEventListener('change',sync);sync();}
 f.addEventListener('submit',async e=>{
  if(e.submitter?.value!=='si')return;
  e.preventDefault();
  const err=$('rd-err');err.hidden=true;
  const args={p_id:r.id,p_azione:{racc:'accetta',rresp:'respingi',rann:'annulla',rent:'entrata'}[az],p_nota:f.nota?f.nota.value:null};
  try{
   if(acc){
    const es=f.esito.value;if(!es)throw new Error('Scegli che cosa pubblicare.');
    const fin=es==='corretto'?valoreDi(I,f.finale.value):null;
    if(es==='corretto'&&(!fin||!fin.length))throw new Error('Scrivi il valore da pubblicare.');
    const {ops,fuori}=await opsDi(r,es,fin);
    if(fuori&&!confirm('Questo dato non compare nei file dell\'app: nell\'app cambia solo lo stato, il valore nuovo arriva quando entra in testi/. Accettare lo stesso?'))return;
    Object.assign(args,{p_esito:es,p_finale:fin,p_ops:ops});
   }
   if(az==='rent'){const n=+f.ver.value;if(!(n>0))throw new Error('Scrivi la versione dei contenuti.');args.p_versione=n;}
   say('Salvo…');
   const {error}=await V.sb.rpc('dextera_admin_revisione',args);
   if(error)throw error;
   dlg.close('ok');await loadRev();
   say({racc:'Accettata: vale nell\'app dalla prossima apertura.',rresp:'Respinta.',rann:'Annullata: l\'app non la applica più.',rent:'Segnata come entrata.'}[az]);
  }catch(x){err.textContent=x.hint?errText(x):x.message||String(x);err.hidden=false;}
 });
 dlg.returnValue='';dlg.showModal();(f.querySelector('input:checked')||f.querySelector('textarea,input'))?.focus();
}
/**
 * Scarica il CSV delle revisioni accettate (V.rev) nel formato di importa_revisione.py (punto e virgola, BOM).
 * @returns {void}
 */
function csvAccettate(){
 const q=s=>{s=String(s??'');return /[;"\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
 const L=['id;tipo;voce;campo;valore;fonte;stato;esito;correzione;nota;revisore;data'];
 for(const r of V.rev){const I=r.info||{};if(!I.d)continue;
  L.push([r.dato,r.tipo,I.voce,I.campo,testo(I.d.valore),I.d.fonte,I.d.stato,r.esito==='verificato'?'giusto':'sbagliato',r.esito==='corretto'?testo(r.finale):'',
   [r.nota,r.nota_admin].filter(Boolean).join(' — '),r.docente_nome||'',(r.deciso_il||'').slice(0,10)].map(q).join(';'));}
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['﻿'+L.join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'}));
 a.download='dextera-revisioni-accettate-'+oggi()+'.csv';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);
 say('Esportate '+(L.length-1)+' revisioni.');
}
/**
 * Chiede la versione dei contenuti e segna «entrata» tutte le revisioni di V.rev con la RPC dextera_admin_revisione (si ferma al primo errore).
 * @returns {Promise<void>}
 */
async function entrateTutte(){
 const n=prompt('Versione dei contenuti in cui sono entrate tutte le '+V.rev.length+' revisioni accettate:',V.cver||'');
 if(n==null)return;const v=+n;if(!(v>0)){status('Versione non valida.',true);return;}
 say('Salvo…');
 for(const r of V.rev){const {error}=await V.sb.rpc('dextera_admin_revisione',{p_id:r.id,p_azione:'entrata',p_versione:v});if(error){status(errText(error),true);break;}}
 await loadRev();say('Segnate come entrate nella versione '+v+'.');
}


/* ---------- regole e badge (rilascio 3, file 20261203090000_dextera_regole.sql) ---------- */
// Bozza (una sola, sul server) → «Pubblica» → versione numerata che l'app legge con dextera_regole() a ogni apertura con la rete e
// applica sopra content/regole.json e sui badge del codice (js/regole.js, js/badges.js). «Torna a questa versione» ne crea una uguale.
// Le regole che il server controlla da solo non compaiono (stesso elenco di private.regola_fissa()).
const FISSA=k=>['version','calendario.link_minuti_prima','maestria.max','flotta.tetto_giorno','flotta.giorni','flotta.invio_giorni','flotta.equipaggio.min','flotta.equipaggio.max',
 'flotta.equipaggio.max_per_persona','flotta.equipaggio.per_membro','flotta.sfida.strutture','flotta.sfida.giorni','badge.ripassi_del_giorno'].includes(k)
 ||/^nota|\.nota$|^profilo\.viste/.test(k)||(k.startsWith('ucbm.simulazione.')&&k!=='ucbm.simulazione.xp_giusta');
const isNum=v=>typeof v==='number'&&Number.isFinite(v);
const SEZ={lezione:'Lezione',stelle:'Stelle',maestria:'Maestria',xp:'XP',prova:'Prova «Lo so già»',progetto:'Caso clinico e quiz finale',obiettivo:'Obiettivo del giorno',
 serie:'Serie di giorni',ripasso:'Ripasso',luce_pianeta:'Luce dei pianeti',esame:'Esame del pianeta',palestra:'Palestra per zone',profilo:'Profilo',flotta:'Flotta',ucbm:'Test UCBM'};
const BDEF=Object.fromEntries(BADGE_DATI.map(([id,icon,name,desc,tipo,soglia,title])=>[id,{id,icon,name,desc,tipo,soglia,title:title||''}]));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
/**
 * Appiattisce content/regole.json nelle regole modificabili: numeri ed elenchi di numeri, esclusi quelli fissi (FISSA).
 * @param {object} o Oggetto delle regole.
 * @param {string} [p] Prefisso della chiave.
 * @param {Array} [out] Accumulatore.
 * @returns {Array<{k:string,v:number|number[]}>}
 */
function flatRules(o,p='',out=[]){
 for(const [k,v] of Object.entries(o||{})){const key=p?p+'.'+k:k;
  if(v&&typeof v==='object'&&!Array.isArray(v))flatRules(v,key,out);
  else if(!FISSA(key)&&(isNum(v)||(Array.isArray(v)&&v.length&&v.every(isNum))))out.push({k:key,v});}
 return out;
}
const fmt=v=>Array.isArray(v)?v.join(', '):String(v).replace('.',',');
/**
 * Legge il valore scritto per una regola con i vincoli del valore del file: intero se era intero, non negativo se era positivo, da 0 a 1 se
 * era una quota, tra -1000 e 1000000; elenco di al massimo 20 numeri.
 * @param {number|number[]} def Valore del file.
 * @param {string} txt Testo scritto (virgola decimale ammessa).
 * @returns {number|number[]|null} null se non valido.
 */
function parseRule(def,txt){
 const d0=Array.isArray(def)?def[0]:def;
 const one=t=>{t=String(t).trim().replace(',','.');if(!/^-?\d+(\.\d+)?$/.test(t))return null;const n=Number(t);
  if(Number.isInteger(d0)&&!Number.isInteger(n))return null;   // intero nel file → intero
  if(d0>=0&&n<0)return null;                                   // positivo nel file → non negativo
  if(d0>0&&d0<1&&n>1)return null;                              // quota (0,8 = 80%) → da 0 a 1
  return n>=-1000&&n<=1000000?n:null;};
 if(!Array.isArray(def))return one(txt);
 // elenco: numeri separati da «, » o da «;» (la virgola attaccata a una cifra è un decimale)
 const parts=String(txt).split(/;|,\s+|\s+/).map(x=>x.trim()).filter(Boolean);
 if(!parts.length||parts.length>20)return null;
 const vals=parts.map(one);return vals.some(v=>v==null)?null:vals;
}
/**
 * @returns {string} HTML della sezione Regole e badge da V.rg: regole per sezione con ricerca, badge del codice e nuovi, bozza, Pubblica, versioni.
 */
function regHtml(){
 const R=V.rg;
 if(R==null)return '<div class="box"><h2>Regole e badge</h2><p class="mut">Carico…</p></div>';
 if(R.err)return `<div class="box"><h2>Regole e badge</h2><p class="msg err">${esc(R.err)}</p></div>`;
 const pub=R.versioni[0]||null,pr=pub?.regole||{},pb=pub?.badge||{},q=R.q.trim().toLowerCase();
 const nR=Object.keys(R.regole).length,nB=Object.keys(R.badge).length;
 const groups={};for(const e of R.flat){const g=e.k.split('.')[0];(groups[g]=groups[g]||[]).push(e);}
 const rule=e=>{const cur=e.k in R.regole?R.regole[e.k]:e.v,mod=e.k in R.regole,pv=e.k in pr?pr[e.k]:e.v,id='rk-'+e.k.replace(/\./g,'-');
  return `<div class="rrow${mod?' mod':''}"><label class="f" for="${id}"><span><code>${esc(e.k)}</code>${mod?' <span class="tag aperta">modificata</span>':''}</span>
   <input type="text" id="${id}" data-rk="${esc(e.k)}" value="${esc(fmt(cur))}" inputmode="${Array.isArray(e.v)?'text':'decimal'}" autocomplete="off" aria-describedby="${id}-d"></label>
   <span class="small mut" id="${id}-d">Nel file: ${esc(fmt(e.v))}${!same(pv,e.v)?' · pubblicata: '+esc(fmt(pv)):''}${Array.isArray(e.v)?' · elenco separato da «, »':''}</span></div>`;};
 const gHtml=Object.entries(groups).map(([g,L])=>{const vis=q?L.filter(e=>e.k.includes(q)):L;if(!vis.length)return '';
  const nm=vis.filter(e=>e.k in R.regole).length;
  return `<details class="item"${q||nm?' open':''}><summary><b>${esc(SEZ[g]||g)}</b> <span class="small mut">${vis.length} ${vis.length===1?'numero':'numeri'}${nm?' · '+nm+' modificat'+(nm===1?'o':'i'):''}</span></summary>${vis.map(rule).join('')}</details>`;}).join('');
 const allB=[...Object.values(BDEF).map(b=>b.id),...Object.keys(R.badge).filter(id=>id.startsWith('dx-'))];
 const bHtml=allB.map(id=>badgeItem(id,pb)).join('');
 const vHtml=R.versioni.length?`<ul class="list">${R.versioni.map((v,i)=>`<li class="item"><header><b>Versione ${v.versione}${i===0?' · in uso':''}</b><span class="small mut">${dt(v.il)}${v.da?' · '+esc(v.da):''}</span></header>
   <p class="small">${Object.keys(v.regole||{}).length} regole e ${Object.keys(v.badge||{}).length} badge cambiati${v.da_versione?' · copia della versione '+v.da_versione:''}${v.nota?' · '+esc(v.nota):''}</p>
   ${i>0?`<div class="row"><button class="btn" data-a="rgrip" data-v="${v.versione}">Torna a questa versione…</button></div>`:''}</li>`).join('')}</ul>`:'<p class="mut small">Nessuna versione pubblicata: l\'app usa i numeri del file e i badge del codice.</p>';
 return `<div class="box"><h2>Regole e badge</h2>
   <p class="small mut">Prepari le modifiche in una bozza; con «Pubblica» diventano una versione numerata che l'app scarica alla prossima apertura con la rete e tiene anche offline. Puoi sempre tornare a una versione di prima.</p>
   <dl class="kv"><dt>In uso nell'app</dt><dd>${pub?'Versione '+pub.versione+' del '+day(pub.il):'Numeri del file e badge del codice'}</dd>
    <dt>Bozza</dt><dd>${R.dirty?'<b>Modifiche non salvate</b>':R.bil?'Salvata il '+dt(R.bil)+(R.bda?' da '+esc(R.bda):''):'Vuota'} · ${nR} regole e ${nB} badge cambiati${R.dirty||!pub||!same(R.regole,pr)||!same(R.badge,pb)?'':' (uguale alla versione in uso)'}</dd></dl>
   <div class="row"><button class="btn" data-a="rgsave"${R.dirty?'':' disabled'}>Salva la bozza</button><button class="btn acc" data-a="rgpub">Pubblica…</button></div></div>
  <section class="box" aria-labelledby="rg-r"><h2 id="rg-r">Regole</h2>
   <p class="small mut">I numeri del gioco (oggi in <code>content/regole.json</code>). Lascia il valore del file per non cambiarlo. Non compaiono quelli che controlla il server (tetto dei punti della Flotta, equipaggi, maestria massima, simulazione UCBM).</p>
   <form id="rgcerca" class="row" role="search"><label class="f">Cerca una regola (es. xp, cuori, ripasso)<input type="search" name="q" value="${esc(R.q)}" maxlength="60" autocomplete="off"></label><button class="btn">Cerca</button></form>
   ${gHtml||'<p class="mut">Nessuna regola trovata.</p>'}</section>
  <section class="box" aria-labelledby="rg-b"><h2 id="rg-b">Badge</h2>
   <p class="small mut">Ogni badge si guadagna quando un conto arriva alla soglia. Chi ha già un badge lo tiene anche se alzi la soglia o lo spegni. Le modifiche valgono solo in Dextera (anche per i badge in comune con BodyMania).</p>
   ${bHtml}
   <details class="item" id="rgnew"><summary><b>➕ Nuovo badge</b></summary>
    <form id="rgnuovo" class="col" style="display:flex;flex-direction:column;gap:8px">
     <label class="f">Nome<input type="text" name="name" maxlength="60" required></label>
     <label class="f">Icona (un'emoji)<input type="text" name="icon" maxlength="16" required placeholder="🏅"></label>
     <label class="f">Che cosa conta<select name="tipo">${Object.entries(TIPI_NOMI).filter(([k])=>!TIPI_PARAM.includes(k)).map(([k,t])=>`<option value="${k}">${esc(t)}</option>`).join('')}</select></label>
     <label class="f">Soglia (numero intero)<input type="text" name="soglia" inputmode="numeric" required></label>
     <label class="f">Descrizione (quello che si deve fare)<input type="text" name="desc" maxlength="200" required></label>
     <label class="f">Titolo per il profilo (facoltativo)<input type="text" name="title" maxlength="60"></label>
     <div class="row"><button class="btn acc">Aggiungi alla bozza</button></div></form></details></section>
  <section class="box" aria-labelledby="rg-v"><h2 id="rg-v">Versioni pubblicate</h2>${vHtml}</section>`;
}
// v0.200.0: dove si vede il badge (Dextera o un ente, secondo le galassie di quel mondo)
/**
 * @param {string} [v] Ambito scelto ('generale', 'anatomia', 'galassia:<id>' o altro).
 * @returns {string} HTML della scelta «Dove si vede» di un badge.
 */
function ambSel(v){
 const G=Object.entries(V.percorsi||{}),o=[['generale','Ovunque (generale)'],['anatomia','Solo dove ci sono corsi di anatomia'],...G.map(([id,n])=>['galassia:'+id,'Solo nella galassia '+n])];
 if(v&&!o.some(x=>x[0]===v))o.push([v,v]);
 return `<label class="f">Dove si vede<select name="ambito">${o.map(([k,t])=>`<option value="${esc(k)}"${k===v?' selected':''}>${esc(t)}</option>`).join('')}</select></label>
   <p class="small mut">Nell'app di Dextera e in ogni ente si vedono solo i badge delle galassie di quel mondo (nei profili e negli avvisi).</p>`;
}
/**
 * @param {string} id Id del badge (del codice in BADGE_DATI o nuovo 'dx-…').
 * @param {object} pb Badge dell'ultima versione pubblicata.
 * @returns {string} HTML del badge apribile con il suo modulo (.bform).
 */
function badgeItem(id,pb){
 const R=V.rg,d=BDEF[id],o=R.badge[id]||{},dx=!d,b={...(d||{}),...o},pubHas=id in pb,mod=dx?!same(o,pb[id]||null):Object.keys(o).length>0;
 const off=b.attivo===false,f=(n,label,extra='')=>`<label class="f">${label}<input type="text" name="${n}" value="${esc(b[n]??'')}" ${extra}></label>`;
 return `<details class="item"${R.openB===id?' open':''}><summary>${esc(b.icon||'?')} <b>${esc(b.name||id)}</b> <span class="small mut">${esc(TIPI_NOMI[b.tipo]||b.tipo)} ≥ ${N(b.soglia)}</span>
   ${dx?'<span class="tag">nuovo</span>':''}${mod?' <span class="tag aperta">modificato</span>':''}${off?' <span class="tag scartata">spento</span>':''}</summary>
  <form class="bform" data-bid="${esc(id)}" style="display:flex;flex-direction:column;gap:8px">
   <p class="small mut"><code>${esc(id)}</code>${d?' · nel codice: '+esc(d.icon)+' «'+esc(d.name)+'», '+esc(TIPI_NOMI[d.tipo])+' ≥ '+N(d.soglia):''}</p>
   ${f('icon','Icona','maxlength="16"')}${f('name','Nome','maxlength="60"')}${f('desc','Descrizione','maxlength="200"')}
   ${dx?`<label class="f">Che cosa conta<select name="tipo">${Object.entries(TIPI_NOMI).filter(([k])=>!TIPI_PARAM.includes(k)||b.tipo===k).map(([k,t])=>`<option value="${k}"${b.tipo===k?' selected':''}>${esc(t)}</option>`).join('')}</select></label>`:''}
   ${f('soglia','Soglia','inputmode="numeric"')}${f('title','Titolo per il profilo (facoltativo)','maxlength="60"')}
   ${ambSel(b.ambito||(d&&AMBITO_ANATOMIA.includes(id)?'anatomia':'generale'))}
   <label class="ck"><input type="checkbox" name="attivo"${off?'':' checked'}> Attivo (si può ancora guadagnare)</label>
   <div class="row">${d&&Object.keys(o).length?'<button type="button" class="btn" data-a="rgbdef">Rimetti come nel codice</button>':''}${dx&&!pubHas?'<button type="button" class="btn bad" data-a="rgbdel">Togli dalla bozza</button>':''}</div>
   ${dx&&pubHas?'<p class="small mut">È già pubblicato: per non darlo più spegnilo (chi l\'ha preso lo tiene).</p>':''}</form></details>`;
}
/**
 * Legge bozza e versioni con la RPC dextera_admin_regole e content/regole.json.
 * @returns {Promise<void>}
 * Effetti: V.rg {flat, regole, badge, bil, bda, versioni, dirty, q, openB} o {err}; render() se la sezione è aperta.
 */
async function loadReg(){
 const [r,f]=await Promise.all([V.sb.rpc('dextera_admin_regole'),fetch('../content/regole.json',{cache:'no-cache'}).then(x=>x.json()).catch(()=>null)]);
 if(r.error){V.rg={err:/PGRST202|Could not find the function|schema cache/i.test((r.error.message||'')+' '+(r.error.code||''))?'Sul server manca il file '+SQL4+': l\'autore deve applicarlo dallo SQL Editor di Supabase.':errText(r.error)};}
 else if(!f)V.rg={err:'Non riesco a leggere content/regole.json: ricarica la pagina.'};
 else{const d=r.data||{},b=d.bozza||{};V.rg={flat:flatRules(f),regole:b.regole||{},badge:b.badge||{},bil:b.il,bda:b.da,versioni:d.versioni||[],dirty:false,q:'',openB:null};}
 if(V.tab==='reg')render();
}
const dirty=()=>{V.rg.dirty=true;};
/**
 * Applica alla bozza (V.rg.regole) il valore di un campo regola; uguale al file = tolto dalla bozza. Valore non valido: aria-invalid ed errore.
 * @param {HTMLInputElement} inp Campo con data-rk.
 * @returns {void}
 * Effetti: V.rg.dirty; render() con il fuoco di nuovo sul campo.
 */
function ruleInput(inp){
 const R=V.rg,k=inp.dataset.rk,e=R.flat.find(x=>x.k===k);if(!e)return;
 const v=parseRule(e.v,inp.value);
 if(v==null){inp.setAttribute('aria-invalid','true');status('«'+k+'»: valore non valido. '+(Array.isArray(e.v)?'Scrivi numeri separati da «, » (es. 1, 3, 7).':Number.isInteger(e.v)?'Scrivi un numero intero.':'Scrivi un numero'+(e.v>0&&e.v<1?' da 0 a 1':'')+' (con la virgola).'),true);return;}
 inp.removeAttribute('aria-invalid');
 if(same(v,e.v))delete R.regole[k];else R.regole[k]=v;
 dirty();const pos=inp.id;render();const el=document.getElementById(pos);el?.focus();say('«'+k+'» '+(k in R.regole?'cambiata in '+fmt(v):'come nel file')+': ricordati di salvare la bozza.');
}
/**
 * Aggiorna nella bozza (V.rg.badge) il badge del modulo: per i badge del codice solo le differenze, per i nuovi tutto. Se cambia la soglia e la
 * descrizione conteneva quella di prima, aggiorna anche il numero nel testo.
 * @param {HTMLFormElement} form Modulo .bform (data-bid).
 * @param {string} changed Nome del campo cambiato.
 * @returns {void}
 * Effetti: V.rg.dirty, V.rg.openB; render().
 */
function badgeForm(form,changed){
 const R=V.rg,id=form.dataset.bid,d=BDEF[id],prev={...(d||{}),...(R.badge[id]||{})};
 const val=n=>form[n]?form[n].value.trim():undefined,soglia=Number(val('soglia'));
 if(!Number.isInteger(soglia)||soglia<1){form.soglia.setAttribute('aria-invalid','true');status('La soglia è un numero intero da 1 in su.',true);return;}
 form.soglia.removeAttribute('aria-invalid');
 let desc=val('desc');
 // soglia cambiata e descrizione con il numero di prima: si aggiorna anche il numero nel testo
 if(changed==='soglia'&&prev.soglia!==soglia&&desc===prev.desc&&new RegExp('\\b'+prev.soglia+'\\b').test(desc))desc=desc.replace(new RegExp('\\b'+prev.soglia+'\\b'),String(soglia));
 const cur={icon:val('icon'),name:val('name'),desc,soglia,title:val('title')||'',attivo:form.attivo.checked,ambito:val('ambito')||'generale'};
 const amb0=d&&AMBITO_ANATOMIA.includes(id)?'anatomia':'generale';
 if(!cur.icon||!cur.name||!cur.desc){status('Icona, nome e descrizione non possono restare vuoti.',true);return;}
 if(d){const o={};for(const k of ['icon','name','desc','soglia','title'])if(cur[k]!==(d[k]??''))o[k]=cur[k];if(!cur.attivo)o.attivo=false;if(cur.ambito!==amb0)o.ambito=cur.ambito;
  if(Object.keys(o).length)R.badge[id]=o;else delete R.badge[id];}
 else{const o={tipo:form.tipo.value,soglia,name:cur.name,desc:cur.desc,icon:cur.icon};if(cur.title)o.title=cur.title;if(!cur.attivo)o.attivo=false;if(cur.ambito!=='generale')o.ambito=cur.ambito;R.badge[id]=o;}
 R.openB=id;dirty();const fo=document.activeElement?.name;render();
 const nf=document.querySelector(`.bform[data-bid="${CSS.escape(id)}"]`);nf?.[fo]?.focus();
 say('Badge «'+cur.name+'» cambiato'+(desc!==val('desc')?' (descrizione aggiornata con la nuova soglia)':'')+': ricordati di salvare la bozza.');
}
/**
 * Aggiunge alla bozza un badge nuovo con id 'dx-<nome>' unico.
 * @param {HTMLFormElement} f Modulo #rgnuovo (name, icon, desc, tipo, soglia ≥ 1, title).
 * @returns {void}
 */
function newBadge(f){
 const R=V.rg,name=f.name.value.trim(),soglia=Number(f.soglia.value.trim());
 if(!name||!f.icon.value.trim()||!f.desc.value.trim()){status('Servono nome, icona e descrizione.',true);return;}
 if(!Number.isInteger(soglia)||soglia<1){status('La soglia è un numero intero da 1 in su.',true);return;}
 const slug=name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,30)||'badge';
 let id='dx-'+slug,i=2;while(R.badge[id]||BDEF[id])id='dx-'+slug.slice(0,27)+'-'+(i++);
 const o={tipo:f.tipo.value,soglia,name,desc:f.desc.value.trim(),icon:f.icon.value.trim()};if(f.title.value.trim())o.title=f.title.value.trim();
 R.badge[id]=o;R.openB=id;dirty();render();document.querySelector(`.bform[data-bid="${CSS.escape(id)}"]`)?.closest('details')?.querySelector('summary')?.focus();
 say('Badge «'+name+'» aggiunto alla bozza: ricordati di salvare.');
}
/**
 * Salva la bozza con la RPC dextera_admin_regole_salva.
 * @param {boolean} [quiet] true = nessun messaggio di riuscita.
 * @returns {Promise<boolean>} true se salvata.
 */
async function saveReg(quiet){
 const R=V.rg;say('Salvo la bozza…');
 const {data,error}=await V.sb.rpc('dextera_admin_regole_salva',{p_regole:R.regole,p_badge:R.badge});
 if(error){status(errText(error),true);return false;}
 R.dirty=false;R.bil=data?.il||new Date().toISOString();R.bda=null;render();if(!quiet)say('Bozza salvata. Per farla arrivare nell\'app premi «Pubblica».');return true;
}
/**
 * @returns {string[]} Differenze tra la bozza e l'ultima versione pubblicata (regole e badge), in testo leggibile.
 */
function diffList(){
 const R=V.rg,pub=R.versioni[0]||{},pr=pub.regole||{},pb=pub.badge||{},out=[];
 const keys=new Set([...Object.keys(R.regole),...Object.keys(pr)]);
 for(const k of keys)if(!same(R.regole[k],pr[k])){const e=R.flat.find(x=>x.k===k),file=e?e.v:undefined;
  out.push('Regola '+k+': '+fmt(k in pr?pr[k]:file)+' → '+fmt(k in R.regole?R.regole[k]:file));}
 const ids=new Set([...Object.keys(R.badge),...Object.keys(pb)]);
 for(const id of ids)if(!same(R.badge[id],pb[id])){const n=(R.badge[id]||pb[id]||{}).name||BDEF[id]?.name||id;
  out.push((BDEF[id]?'Badge':id in pb?'Badge nuovo':'Badge nuovo (prima volta)')+' «'+n+'»'+(!(id in R.badge)?(BDEF[id]?': di nuovo come nel codice':': tolto'):''));}
 return out;
}
/**
 * Finestra «Pubblicare la bozza?» con le differenze e una nota; confermata salva la bozza se serve e chiama la RPC dextera_admin_regole_pubblica.
 * @returns {void}
 * Effetti: versione nuova sul server, che l'app usa dalla prossima apertura con la rete; ricarica con loadReg().
 */
function pubDialog(){
 const L=diffList(),dlg=$('conferma');
 dlg.innerHTML=`<form method="dialog"><h2>Pubblicare la bozza?</h2>
  ${L.length?`<p>Cambia rispetto alla versione in uso:</p><ul>${L.slice(0,40).map(x=>`<li>${esc(x)}</li>`).join('')}${L.length>40?`<li>… e altre ${L.length-40}</li>`:''}</ul>`:'<p>La bozza è uguale alla versione in uso: non c\'è niente da pubblicare.</p>'}
  <p class="small mut">L'app la usa dalla prossima apertura con la rete. Chi ha già un badge lo tiene.</p>
  <label class="f">Nota (facoltativa, es. «più XP per il ripasso»)<input type="text" id="pub-nota" maxlength="300" autocomplete="off"></label>
  <div class="row"><button class="btn" value="no" formnovalidate>Annulla</button><button class="btn acc" value="si"${L.length?'':' disabled'}>Pubblica</button></div></form>`;
 dlg.onclose=async()=>{if(dlg.returnValue!=='si'){document.querySelector('[data-a=rgpub]')?.focus();return;}
  const nota=$('pub-nota').value;
  if(V.rg.dirty&&!await saveReg(true))return;
  say('Pubblico…');const {data,error}=await V.sb.rpc('dextera_admin_regole_pubblica',{p_nota:nota});
  if(error){status(errText(error),true);return;}
  await loadReg();say('Pubblicata la versione '+data+': l\'app la usa dalla prossima apertura con la rete.');document.querySelector('[data-a=rgpub]')?.focus();};
 dlg.returnValue='';dlg.showModal();
}
/**
 * Torna a una versione delle regole (crea una versione nuova uguale) con la RPC dextera_admin_regole_ripristina, dopo le conferme.
 * @param {string|number} v Numero della versione.
 * @returns {Promise<void>}
 */
async function ripristina(v){
 if(V.rg.dirty&&!confirm('Hai modifiche non salvate nella bozza: tornando alla versione '+v+' si perdono. Continuare?'))return;
 if(!confirm('Tornare alla versione '+v+'? Si crea una versione nuova uguale alla '+v+' (anche la bozza diventa così) e l\'app la usa dalla prossima apertura con la rete.'))return;
 say('Torno alla versione '+v+'…');
 const {data,error}=await V.sb.rpc('dextera_admin_regole_ripristina',{p_versione:Number(v),p_nota:null});
 if(error){status(errText(error),true);return;}
 await loadReg();say('Fatto: la versione '+data+' è uguale alla '+v+' ed è quella in uso.');
}
/**
 * Ascoltatori globali delegati (la pagina si ridisegna spesso, quindi niente ascoltatori sugli elementi):
 * - beforeunload: avvisa se regole, struttura o DEX hanno modifiche non salvate;
 * - change, toggle, input: girati ai moduli della sezione aperta (V.tab), il primo che risponde true ferma il giro;
 * - submit: accesso (signInWithPassword con il controllo anti-robot, poi gate()), codice della verifica e moduli delle sezioni;
 * - click: azioni data-a, per prefisso al modulo giusto (ks casate, cz archivio, pm permessi, gx editor, e… enti, pk pacchetti, dx DEX…);
 *   'out' esce (auth.signOut locale, quindi anche dall'app in questo browser) e svuota lo stato.
 */
addEventListener('beforeunload',e=>{if(V.rg&&V.rg.dirty||strutturaDirty()||dexDirty()){e.preventDefault();e.returnValue='';}});
document.addEventListener('change',e=>{
 const t=e.target;if(!V.rg||V.tab!=='reg')return;
 if(t.dataset&&t.dataset.rk){ruleInput(t);return;}
 const f=t.closest&&t.closest('.bform');if(f)badgeForm(f,t.name);
});

document.addEventListener('change',e=>{if(archivioChange(e.target))return;if(V.tab==='ed'){if(e.target.form?.classList.contains('pked')){pacchettiChange(e.target);return;}if(e.target.closest?.('#stform')){studiaChange(e.target);return;}if(e.target.form?.id==='reelform'){reelChange(e.target);return;}if(!editorChange(e.target))strutturaChange(e.target);return;} // v0.242.0–v0.243.0: moduli della Struttura nel pannello dell'editor
if(V.tab==='sch'){if(!corsoSchedeChange(e.target))strutturaChange(e.target);return;} // v0.233.0
 if(V.tab==='cal'&&calendarioChange(e.target))return;if(V.tab==='reel'&&reelChange(e.target))return;if(V.tab==='prod'&&prodottiChange(e.target))return;if(studChange(e.target))return;if(e.target.id==='ksq'||e.target.classList?.contains('ksmove')||e.target.form?.getAttribute('id')==='ksform'){casateChange(e.target);return;}if(accountChange(e.target))return;if(V.tab==='enti'&&entiChange(e.target))return;if(e.target.id==='impfile'){segrChange(e.target);return;}if(lmsChange(e.target))return;if((V.tab==='pk'||V.tab==='ed')&&pacchettiChange(e.target))return;if(V.tab==='dex'&&dexChange(e.target))return;if(V.tab==='studia'||V.tab==='enti'&&V.st?.ente)studiaChange(e.target);if(V.tab==='str'||V.tab==='enti'&&V.sx?.ente)strutturaChange(e.target);});
document.addEventListener('toggle',e=>{if(V.tab==='dex'&&e.target.matches){dexToggle(e.target);return;}if((V.tab==='str'||V.tab==='enti'&&V.sx?.ente)&&e.target.matches&&e.target.matches('details.sxc'))strutturaToggle(e.target);},true);
document.addEventListener('input',e=>{if(archivioInput(e.target))return;if((V.tab==='pk'||V.tab==='ed')&&pacchettiInput(e.target))return;if(V.tab==='ed'&&e.target.closest?.('#stform')){studiaInput(e.target);return;}if(V.tab==='sch'||V.tab==='ed'){strutturaInput(e.target);return;}
 if(accountInput(e.target))return;if(iscrInput(e.target))return;if(venditeInput(e.target))return;if(docInput(e.target))return;if(V.tab==='dex'&&dexInput(e.target))return;if(V.tab==='msg')messaggiInput(e.target);if(V.tab==='studia'||V.tab==='enti'&&V.st?.ente)studiaInput(e.target);if(V.tab==='str'||V.tab==='enti'&&V.sx?.ente)strutturaInput(e.target);});

/* ---------- eventi (delegati: la pagina si ridisegna spesso) ---------- */
document.addEventListener('submit',async e=>{
 const f=e.target;
 if(f.id==='mfa'){e.preventDefault();mfaSubmit(f);return;}
 if(f.id==='login'){e.preventDefault();const b=f.querySelector('button');b.disabled=true;say('Accedo…');
  let data,error;
  try{({data,error}=await V.sb.auth.signInWithPassword({email:f.email.value.trim(),password:f.pw.value,options:{captchaToken:await captcha()}}));}catch(e){error=e;}
  if(error){showLogin(errText(error));say('');return;}
  V.user=data.user;await gate();return;}
 if(f.getAttribute('id')==='ksform'){e.preventDefault();casateSubmit(f);return;}
 if(f.getAttribute('id')==='czgiorni'){e.preventDefault();archivioSubmit(f);return;}
 if(['pmform','pmrform','pmcform'].includes(f.getAttribute('id'))){e.preventDefault();permessiSubmit(f);return;} // v0.233.0: pmcform
 if(/^sd(bform|pform|addf)$/.test(f.getAttribute('id')||'')){e.preventDefault();studSubmit(f);return;}
 if(lmsSubmit(f)){e.preventDefault();return;}
 if(iscrSubmit(f)){e.preventDefault();return;}
 if(f.id==='vdform'||f.id==='vdpagf'||f.id==='vdppf'||f.id==='vdspf'){e.preventDefault();await venditeSubmit(f);return;} // v0.217.0, v0.218.0, v0.219.0, v0.220.0
 if(V.tab==='cal'&&isCalForm(f.id)){e.preventDefault();await calendarioSubmit(f);return;} // v0.227.0
 if((V.tab==='reel'||V.tab==='ed')&&isReelForm(f.id)){e.preventDefault();await reelSubmit(f);return;} // v0.232.0
 if(['epform','escomm','prcform'].includes(f.id)){e.preventDefault();await prodottiSubmit(f);return;} // v0.215.0
 if(entiSubmit(f)){e.preventDefault();return;}
 if(docSubmit(f)){e.preventDefault();return;}
 if(f.id==='cerca'&&V.g2){e.preventDefault();const q=f.q.value.trim();if(q.length===1){status(HINT.dextera_ricerca,true);return;}utentiSubmit(f);return;}
 if(f.id==='cerca'){e.preventDefault();const q=f.q.value.trim();if(q.length<2){status(HINT.dextera_ricerca,true);return;}search(q);return;}
 if(f.id==='ruolo'){e.preventDefault();saveRuolo(f);return;}
 if(f.getAttribute('id')==='anag'){e.preventDefault();anagSubmit(f);return;}
 if(f.id==='rcerca'){e.preventDefault();V.rq=f.q.value.trim();loadRev();return;}
 if(f.id==='rgcerca'){e.preventDefault();V.rg.q=f.q.value;render();document.querySelector('#rgcerca input')?.focus();return;}
 if(f.id==='rgnuovo'){e.preventDefault();newBadge(f);return;}
 if(f.classList.contains('bform')){e.preventDefault();return;}
 if(['stform','stprod','sblform'].includes(f.id)){e.preventDefault();studiaSubmit(f);return;}
 if(f.getAttribute('id')==='msgform'){e.preventDefault();messaggiSubmit(f);return;}
 if(f.getAttribute('id')==='naform'){e.preventDefault();accountSubmit(f);return;}
 if(['sxform','sxexpf','sximpf'].includes(f.getAttribute('id'))){e.preventDefault();strutturaSubmit(f);return;}
 if(f.getAttribute('id')==='ugdaif'){e.preventDefault();universoSubmit(f);return;}
 if((V.tab==='pk'||V.tab==='ed'&&f.classList.contains('pked'))&&pacchettiSubmit(f)){e.preventDefault();return;}
 if(V.tab==='dex'&&dexSubmit(f)){e.preventDefault();return;}
 if(f.dataset.f){e.preventDefault();saveReport(f);}
});
document.addEventListener('click',async e=>{
 if(V.tab==='ed'&&editorMapClick(e))return; // v0.242.0: tocco sulla mappa dell'editor
 const b=e.target.closest('[data-a]');if(!b||b.closest('dialog'))return;
 const a=b.dataset.a;
 if(a==='guida'){runGuida('rivista');return;}
 if(a==='glossario'){glossario(b);return;}
 if(a==='back'){e.preventDefault();await indietro();return;}
 if(a==='menu'){V.menu=!V.menu;render();document.querySelector('[data-a=menu]')?.focus();if(V.menu)document.querySelector('#nav [aria-pressed=true]')?.focus();return;}
 if(a.startsWith('ks')){e.preventDefault();await casateClick(a,b);return;}
 if(a.startsWith('cz')){e.preventDefault();await archivioClick(a,b);return;}
 if(a.startsWith('pm')){e.preventDefault();await permessiClick(a,b);return;}
 if(a.startsWith('evx')){e.preventDefault();await eventiClick(a,b);return;}
 if(a.startsWith('sd')){e.preventDefault();await studClick(a,b);return;}
 if(a.startsWith('gx')&&V.tab==='ed'){e.preventDefault();await editorClick(a,b);return;} // v0.242.0
 if(a.startsWith('g2')){e.preventDefault();await lmsClick(a,b);return;}
 if(a.startsWith('na')){e.preventDefault();await accountClick(a,b);return;}
 if(a.startsWith('is')){e.preventDefault();await iscrClick(a,b);return;}
 if(a.startsWith('vd')){e.preventDefault();await venditeClick(a,b);return;} // v0.217.0
 if((a==='esub'||a==='eopen')&&b.closest('#nav')){V.menu=false;if(V.tab!=='enti'){V.tab='enti';V.back=[];savePref();if(a==='esub')render();}} // v0.207.0: sezioni dell'ente nel menu
 if(V.tab==='cal'&&a.startsWith('cal')){e.preventDefault();await calendarioClick(a,b);return;} // v0.227.0
 if((V.tab==='reel'||V.tab==='ed')&&a.startsWith('reel')){e.preventDefault();await reelClick(a,b);return;} // v0.232.0
 if(['esconn','esagg','esscol','epedit','epdel','epcancel','prente','prcorsi','prcclose'].includes(a)){e.preventDefault();await prodottiClick(a,b);return;} // v0.215.0
 if(/^e[a-z]/.test(a)&&await entiClick(a,b)){e.preventDefault();return;}
 if(a.startsWith('dc')){e.preventDefault();await docClick(a,b);return;}
 if(a.startsWith('sg')){e.preventDefault();if(await segrClick(a)===true&&V.g2)loadUtenti();return;}
 if(a==='tab'){const fromNav=!!b.closest('#nav');goTab(b.dataset.v);
  const nb=document.querySelector(`#nav [data-a=tab][data-v=${V.tab}]`);if(fromNav&&nb&&nb.offsetParent)nb.focus();else{const h=$('pan')?.querySelector('h2');if(h){h.tabIndex=-1;h.focus();}}}
 else if(a==='rfilt'){V.rf=b.dataset.v;savePref();await loadRev();document.querySelector(`[data-a=rfilt][data-v=${V.rf}]`)?.focus();say(RFILT[V.rf]+': '+(V.rev?.length||0)+'.');}
 else if(['racc','rresp','rann','rent'].includes(a))revDialog(V.rev.find(r=>r.id===b.dataset.id),a);
 else if(a==='rcsv')csvAccettate();
 else if(a==='rentrate')entrateTutte();
 else if(a==='filt'){V.filt=b.dataset.v;savePref();await loadSeg();document.querySelector(`[data-a=filt][data-v=${V.filt}]`)?.focus();say(FILT[V.filt]+': '+V.seg.errori.length+' errori, '+V.seg.gruppi.length+' dei gruppi.');}
 else if(a==='user')loadUser(b.dataset.id);
 else if(a==='reset')resetDialog($('amb').value);
 else if(['aconf','aresend','apw','aout','arip'].includes(a))accAction(a);
 else if(a==='rgsave')saveReg();
 else if(a==='rgpub')pubDialog();
 else if(a==='rgrip')ripristina(b.dataset.v);
 else if(a==='rgbdef'||a==='rgbdel'){const id=b.closest('.bform').dataset.bid;const n=(V.rg.badge[id]||BDEF[id]||{}).name||id;delete V.rg.badge[id];V.rg.openB=a==='rgbdef'?id:null;dirty();render();say(a==='rgbdef'?'«'+n+'» di nuovo come nel codice: ricordati di salvare.':'«'+n+'» tolto dalla bozza: ricordati di salvare.');}
 else if(a==='dec')decideDialog(b.closest('form'),b.dataset.v);
 else if(a==='stsave'||a==='sxsave'){/* il modulo si invia da solo (evento submit) */}
 else if(a==='msgall')messaggiClick(a);
 else if(a==='msgto')messaggioA(b.dataset.id,b.dataset.n);
 else if(a.startsWith('ug')){e.preventDefault();await universoClick(a,b);}
 else if(a.startsWith('cs')&&V.tab==='sch'){e.preventDefault();await corsoSchedeClick(a,b);} // v0.233.0
 else if(a.startsWith('sx')){e.preventDefault();strutturaClick(a,b);}
 else if(a.startsWith('pk')){e.preventDefault();await pacchettiClick(a,b);}
 else if(a.startsWith('dx')){e.preventDefault();await dexClick(a,b);}
 else if(a.startsWith('st')||a==='sbldel'){e.preventDefault();studiaClick(a,b);}
 else if(a==='out'){await V.sb.auth.signOut({scope:'local'}).catch(()=>{});V.user=null;V.res=V.det=V.seg=V.rev=V.staff=V.acc=V.rg=V.st=V.sbl=V.sx=V.pk=V.dx=V.msg=V.dash=V.ul=V.cas=V.casM=V.stg=V.stgE=V.cls=V.log=V.anag=V.imp=V.isc=V.iscU=V.doc=V.att=V.docU=V.nacc=V.uv=V.eof=V.eofEdit=null;V.g2=null;V.teacher=V.segr=V.super=V.segrOrAdmin=false;V.enteStaff=V.en=null;showLogin();}
});

// cambio di sezione (menu, e dall'Universo verso enti, struttura e DEX con o: {ente, sub, nuovo, scope})
// v0.194.0: chi passa da una sezione all'altra con un link (non dal menu) trova «← Torna a …» (V.back: sezione, scorrimento, pulsante da cui era partito)
/**
 * Cambia sezione: controlla che sia permessa (haCorso/vede), aggiorna la pila «← Torna» e carica i dati che servono.
 * @param {string} t Chiave della sezione (vedi TABS).
 * @param {object} [o] Opzioni: link (arrivo da un link: aggiunge a V.back), from (selettore del pulsante di partenza), indietro (dal pulsante
 *  «← Torna»), ente e sub (apre la scheda di un ente), nuovo (modulo del nuovo ente), scope (ambito delle battute di DEX), dove (selettore su cui
 *  portare lo schermo, aspettato fino a 5 s).
 * @returns {Promise<void>}
 * Effetti: V.tab, V.chosen, V.menu, V.back; savePref() (localStorage «dextera-admin»); render() e caricamenti della sezione.
 */
async function goTab(t,o={}){
 if(ridotto()&&CORSO_TABS[t]&&!haCorso(t)){status('Per questa sezione serve un permesso che dà il super amministratore in «Ruoli e permessi».',true);return;}
 if(V.segrOrAdmin&&!vede(t)){status(SUPER_TABS.includes(t)?'Questa sezione la vede solo il super amministratore.':'Questa sezione non è tra quelle del tuo ruolo: la sceglie il super amministratore in «Ruoli e permessi».',true);return;} // v0.207.0, v0.208.0
 if(o.link){const fe=o.from&&document.querySelector(o.from);(V.back||(V.back=[])).push({tab:V.tab,y:scrollY,from:o.from||null,ft:fe?Math.round(fe.getBoundingClientRect().top):null});if(V.back.length>10)V.back.shift();}
 else if(!o.indietro)V.back=[];
 V.tab=t;V.chosen=true;V.menu=false;savePref();
 if(t!=='sch'&&t!=='ed'&&V.sx?.corso)V.sx=null; // v0.233.0: la Struttura in modalità «corso» vale solo in 📖 Schede
 if(t==='dex'&&o.scope){if(V.dx)V.dx.scope=o.scope;else V.dxScope0=o.scope;}
 if(t==='enti'&&o.nuovo){if(!V.en)V.en={list:null,classi:[],offerte:[],open:null,det:null,edit:null,find:null,err:'',missing:false,sub:'gen'};V.en.edit={};}
 render();
  if(V.tab==='dash')loadDash();if(V.tab==='utenti')openUtenti();if(V.tab==='nacc')loadAccount();if(V.tab==='cas')loadCasate();if(V.tab==='stag')loadStagioni();if(V.tab==='classi'&&(!V.cls||V.cls.list==null))loadClassi();if(V.tab==='enti'&&(!V.en||V.en.list==null))loadEnti();if(V.tab==='log')loadRegistro();if(V.tab==='isc')loadIscr();if(V.tab==='doc')loadDoc();if(V.tab==='att')loadAtt();
  if(V.tab==='segn'&&!V.seg)loadSeg();if(V.tab==='rev'&&!V.rev)loadRev();if(V.tab==='utenti'&&!V.staff&&!V.segr)loadStaff();if(V.tab==='reg'&&!V.rg)loadReg();if(V.tab==='studia'&&(!V.st||V.st.ente)){V.stEnte=null;loadStudia();}if(V.tab==='str'&&!V.sx)loadStruttura();if(V.tab==='pk'&&!V.pk)loadPacchetti();if(V.tab==='prod')loadProdotti(loadStudia);if(V.tab==='cal')loadCalendario();if(V.tab==='reel')loadReel();if(V.tab==='sch')loadCorsoSchede();if(V.tab==='ed')loadEditor();if(V.tab==='dex'&&!V.dx)loadDex();if(V.tab==='msg'&&!V.msg?.list)loadMessaggi();
 if(t==='uni'){if(V.uv)V.uv.enti=null;await loadUniverso();}
 if(t==='arc')loadArchivio();
 if(t==='enti'&&o.ente)await openEnte(o.ente,o.sub);
 // v0.197.0: lo schermo va sulla sezione (o sul punto indicato da o.dove, anche se arriva dopo il caricamento), senza scorrimenti bruschi
 if(!o.indietro){
  let tgt=t==='enti'&&o.ente?$('en-t'):t==='enti'&&o.nuovo?$('eform'):null;
  arriva(tgt||$('pan'));
  if(o.dove){for(let i=0;i<50&&!(tgt=document.querySelector(o.dove));i++)await new Promise(r=>setTimeout(r,100));if(tgt&&V.tab===t)arriva(tgt);}
 }
 if(t==='enti'&&o.nuovo)$('eform')?.nome?.focus();
}
/**
 * «← Torna»: toglie l'ultima voce di V.back, riapre quella sezione e rimette il pulsante di partenza nello stesso punto dello schermo
 * (o lo scorrimento di prima), con il fuoco su di lui.
 * @returns {Promise<void>}
 */
async function indietro(){
 const b=(V.back||[]).pop();if(!b)return;
 await goTab(b.tab,{indietro:true});
 // v0.197.0: si torna con il pulsante di partenza nello stesso punto dello schermo (le sezioni si riempiono anche dopo il caricamento)
 let el=null;for(let i=0;i<40&&b.from&&!(el=document.querySelector(b.from));i++)await new Promise(r=>setTimeout(r,100));
 if(el&&b.ft!=null){for(let i=0;i<30&&document.documentElement.scrollHeight<scrollY+el.getBoundingClientRect().top-b.ft+innerHeight;i++)await new Promise(r=>setTimeout(r,100));
  scrollTo({top:Math.max(0,scrollY+el.getBoundingClientRect().top-b.ft),behavior:'auto'});}
 else scrollTo({top:b.y||0,behavior:'auto'});
 dissolvi();if(el)el.focus();else document.getElementById('pan')?.querySelector('h2')?.focus({preventScroll:true});
 say('Di nuovo in '+(TNAME[b.tab]||b.tab).replace(/^\S+ /,'')+'.');
}
initUniverso({V,esc,render:()=>render(),status,say,errText,go:goTab,N:x=>Number(x||0).toLocaleString('it-IT')});
initOfferta({V,esc,render:()=>render(),status,say,errText});
initNegozio({V,esc,say,errText});
initSblocco({V,esc,say,errText});
initCalendario({V,esc,render:()=>render(),status,say,errText}); // v0.227.0
initReel({V,esc,render:()=>render(),status,say,errText}); // v0.232.0
initCorsoSchede({V,esc,render:()=>render(),status,say,errText}); // v0.233.0
initEditor({V,esc,render:()=>render(),status,say,goTab:(t,o)=>goTab(t,o)});
for(const ev of ['dragstart','dragover','drop','dragend'])document.addEventListener(ev,e=>{if(V.tab==='ed')editorDrag(e);}); // v0.245.0: blocchi trascinabili // v0.242.0
initProdotti({V,esc,render:()=>render(),status,say,errText,dt:(x)=>dt(x),goTab:(t,o)=>goTab(t,o)});
initStudia({V,$,esc,day,status,say,errText,render:()=>render()});
initLms({V,$,esc,day,dt,N,status,say,errText,render:()=>render(),loadUser:id=>loadUser(id)});
initStruttura({V,$,esc,day,status,say,errText,render:()=>render()});
initScambio({V,$,esc,day,status,say,errText,render:()=>render()});
initCasate({V,$,esc,day,status,say,errText,render:()=>render(),N:x=>Number(x||0).toLocaleString('it-IT')});setReloadDextera(()=>loadCasate(true));
initStudenti({V,$,esc,day,status,say,errText,render:()=>render(),openEnte:(id)=>openEnte(id),N:x=>Number(x||0).toLocaleString('it-IT')});
initEventi({V,esc,errText,render:()=>render(),N:x=>Number(x||0).toLocaleString('it-IT')});
initArchivio({V,$,esc,day,status,say,errText,render:()=>render(),N:x=>Number(x||0).toLocaleString('it-IT')});
initPermessi({V,esc,status,say,errText,render:()=>render()});
initPacchetti({V,$,esc,day,status,say,errText,render:()=>render()});
initDex({V,$,esc,day,status,say,errText,render:()=>render()});
initSegr({V,$,esc,day,dt,status,say,errText,render:()=>render()});
initIscr({V,$,esc,day,dt,status,say,errText,render:()=>render(),loadUser:id=>loadUser(id)});
initVendite({V,esc,day,status,say,errText,render:()=>render()});
initEnti({V,$,esc,day,dt,status,say,errText,render:()=>render(),loadUser:id=>loadUser(id),N:x=>Number(x||0).toLocaleString('it-IT')});
initDoc({V,$,esc,day,dt,status,say,errText,render:()=>render(),loadUser:id=>loadUser(id)});
initMessaggi({V,$,esc,day,status,say,errText,render:()=>render()});
initAccount({V,$,esc,status,say,errText,render:()=>render(),loadUser:id=>loadUser(id),NOMI_T});
installaUI();installaConfine({mostra:toastErrore,contesto:{modulo:'Gestionale'}}); // v0.269.0: errori non gestiti → avviso con i dettagli
start().catch(e=>status(errText(e),true));
