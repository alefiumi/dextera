/* Impostazioni (v0.116.0): pulsante ⚙️ in alto a destra, pagina a tutto schermo (scheda nascosta 'set', come il Profilo).
   Raccoglie: account (con l'account collegato, o l'invito ad accedere), aspetto (sfondo), musica e suoni, app e uso offline,
   privacy e dati, e la sezione Aiuto, che c'è sempre, anche senza account: domande frequenti, problemi di accesso,
   segnalazioni, installazione, contatto dell'assistenza, aggiornamento dell'app. Prima account e privacy stavano nel
   Profilo e lo sfondo aveva un pulsante 🌙 nell'intestazione. */
import {$,toast} from './util.js';
import {account as A,accountHtml,configured,myData,deleteAccount,CONTATTO,online} from './account.js';
import {adminCard,isAdmin} from './gruppi.js';
import {offlineState,isStandalone,showInstall,fillVersion,appVersion,spazioUsato,misura} from './install.js';
import {openMus,musState} from './musica.js';
import {reports} from './segnala.js';
import {app} from './state.js';
import {classiHtml,joinClasse,esciClasse,setClassiRedraw,CL} from './classi.js';
import {entiHtml,entraEnte,esciEnte,setEntiRedraw,entiVisible,apriPrivacy} from './enti.js';
import {usoOn,setUso} from './uso.js';
import {runTour} from './tour.js';
import {anagHtml,anagVisible,saveAnag,delAnag,loadAnag,setAnagRedraw,anagInput} from './anagrafica.js';
import {docHtml,docVisible,loadDoc as loadDocs,setDocRedraw,docPdf} from './documenti.js';
import {iscrHtml,iscrVisible,loadIscr,setIscrRedraw,iscrRicevuta,iscrOpen,iscrRichiedi,iscrAnnulla,iscrPaga,acqOk,IS} from './iscrizioni.js';
import {openAcquisto} from './acquisti.js';
import {NOMI} from './nomi.js';
import {MODI,modo as dexModo,setModo as setDexModo} from './dex-voce.js';
import {dexImg} from './dex.js';
import {DISP_KEY,dispMappa} from './mappa-disegno.js'; // v0.272.0: disposizione delle mappe di sistema e pianeta

let HOOK={openLogin:()=>{}};
export const setSetHooks=o=>{HOOK={...HOOK,...o};};
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const isSet=()=>app.tab==='set';

/* ---------- sfondo: come il sistema, chiaro o scuro (dextera-theme; vuoto = come il sistema) ---------- */
const THEME_KEY='dextera-theme',root=document.documentElement,sysDark=matchMedia('(prefers-color-scheme: dark)');
const themeNow=()=>root.dataset.theme==='dark'||root.dataset.theme==='light'?root.dataset.theme:'auto';
function setTheme(t){
 if(t==='dark'||t==='light')root.dataset.theme=t;else delete root.dataset.theme;
 try{if(t==='dark'||t==='light')localStorage.setItem(THEME_KEY,t);else localStorage.removeItem(THEME_KEY);}catch(e){}
 // l'atlante nell'iframe riceve l'evento storage; il messaggio serve se localStorage non è disponibile
 document.querySelector('#atlas iframe')?.contentWindow?.postMessage({bm:1,type:'theme',theme:t==='auto'?'':t},location.origin);
}

/* ---------- sezioni ---------- */
const sec=(id,ic,t,body,sub='')=>`<section class="card setc set-${id}" aria-labelledby="sh-${id}"><div class="seth"><span class="sic" aria-hidden="true">${ic}</span><div><h2 id="sh-${id}">${t}</h2>${sub?`<small>${sub}</small>`:''}</div></div>${body}</section>`;
const BR={pioggia:'Steady Rain',deep:'Deep Focus',vinile:'Vinyl Warmth',gentle:'Gentle Focus',timer:'Focus Timer',clicks:'Curious Clicks',groove:'Friendly Groove',no:'Nessuna musica'};

/* Amministratore senza la verifica in due passaggi (file SQL dextera_mfa): per il server è un utente normale, quindi niente
   «Controllo dei contenuti». Il link al gestionale resta: il codice si scrive lì, e la sessione è la stessa dell'app. */
let mfaAdm=null,mfaUid='';
function checkMfaAdm(){
 if(!A.user||!A.sb||isAdmin()||!online()){mfaAdm=null;return;}
 if(mfaUid===A.user.id&&mfaAdm!==null)return;
 mfaUid=A.user.id;mfaAdm=false;
 A.sb.rpc('dextera_mfa_stato').then(({data,error})=>{mfaAdm=!error&&!!(data&&data.admin&&data.aal!=='aal2');if(mfaAdm)refreshSet();}).catch(()=>{});
}
function adminLink(){
 if(isAdmin())return '<p class="setl"><a href="admin/" target="_blank" rel="noopener">🛠️ Apri il gestionale</a></p>';
 checkMfaAdm();
 return mfaAdm?'<p class="setl"><a href="admin/" target="_blank" rel="noopener">🛠️ Apri il gestionale</a></p><p class="note">Sei amministratore: il gestionale chiede il codice della verifica in due passaggi. Dopo il codice, riapri l\'app per vedere anche il «Controllo dei contenuti».</p>':'';
}
function accountSec(){
 const who=A.user?esc(A.user.email||''):'';
 const body=configured?accountHtml()+adminCard()+adminLink()
  :'<p class="mut">Questa copia dell\'app funziona solo su questo dispositivo, senza account.</p>';
 return sec('acc','👤','Account',body,A.user?'Collegato: '+who:'Senza account');
}
/**
 * Riquadro «Aspetto»: sfondo (dextera-theme) e, dalla v0.272.0, disposizione delle mappe di sistema e pianeta (dextera-mappa-disp).
 * @returns {string} HTML del riquadro.
 */
function lookSec(){
 const t=themeNow(),o=[['auto','Come il sistema'],['light','☀️ Chiaro'],['dark','🌙 Scuro']];
 const d=dispMappa(),od=[['regolare','Regolare: corpi a punti fissi, nomi sempre leggibili'],['galassia','A galassia: orbite inclinate, come prima']];
 return sec('look','🎨','Aspetto',`<fieldset class="setopt"><legend>Sfondo</legend>${o.map(([k,n])=>`<label class="mopt${t===k?' on':''}"><input type="radio" name="set-theme" value="${k}" data-set="theme"${t===k?' checked':''}><span>${n}</span></label>`).join('')}</fieldset>
  <fieldset class="setopt"><legend>Mappa di sistemi e pianeti</legend>${od.map(([k,n])=>`<label class="mopt${d===k?' on':''}"><input type="radio" name="set-disp" value="${k}" data-set="disp"${d===k?' checked':''}><span>${n}</span></label>`).join('')}</fieldset>`);
}
/* DEX fase 3 (v0.141.0): quanto parla DEX, preferenza del dispositivo in localStorage `dextera-dex-mode` (dex-voce.js) */
const DEXM={silenzioso:['🤫 Silenzioso','DEX resta nell\'app ma non parla.'],contestuale:['💬 Contestuale','Due parole dopo alcune risposte, sul risultato e nel primo accesso del giorno.'],
 copilota:['🧭 Copilota','Come contestuale, e nella Galassia un pulsante per chiedere un consiglio a DEX.']};
function dexSec(){
 const m=dexModo();
 return sec('dex',dexImg('icona',28),NOMI.dex,`<fieldset class="setopt"><legend>Quanto parla</legend>${MODI.map(k=>`<label class="mopt${m===k?' on':''}"><input type="radio" name="set-dex" value="${k}" data-set="dexmode"${m===k?' checked':''}><span>${DEXM[k][0]}<small>${DEXM[k][1]}</small></span></label>`).join('')}</fieldset>
  <p class="note">Le battute di ${NOMI.dex} sono scritte in anticipo e stanno sul telefono: niente intelligenza artificiale, funziona anche offline. Durante esami, simulazioni, prove e «Lo so già» ${NOMI.dex} tace sempre.</p>`,DEXM[m][0].slice(3));
}
function musicSec(){
 const m=musState(),C=m.C;
 return sec('mus','🎵','Musica e suoni',`<ul class="setkv">
   <li><span>📚 Da studio</span><b>${esc(BR[C.studio.b]||'')}</b></li><li><span>🎮 Da gioco</span><b>${esc(BR[C.gioco.b]||'')}</b></li>
   <li><span>🔊 Volume della musica</span><b>${C.vol}%</b></li><li><span>✅ Suoni delle risposte</span><b>${C.suoni?C.vs+'%':'spenti'}</b></li></ul>
  <button type="button" class="btn alt wide" data-set="mus">🎵 Scegli brani, ordine e volumi</button>
  <p class="note">Lo stesso pannello si apre con 🎵 in alto. Su iPhone la musica parte al primo tocco sullo schermo.</p>`);
}
function appSec(){
 return sec('app','📲','App e uso offline',`<p class="mut" id="set-off">Controllo la copia offline…</p>
  <div class="chips"><button type="button" class="chip" data-set="install">${isStandalone()?'📶 Uso offline':'📲 Installa l\'app'}</button><button type="button" class="chip" data-set="update"${online()?'':' disabled'}>🔄 Cerca aggiornamenti</button></div>
  <div id="set-spazio" class="spazio"><p class="mut">💾 Calcolo lo spazio occupato su questo dispositivo…</p></div>
  <p class="note" data-appv>Dextera alpha</p>`);
}
function privacySec(){
 return sec('priv','🔒','Privacy e dati',`<p class="mut">Cosa raccogliamo, perché e i tuoi diritti: <a href="privacy.html" target="_blank" rel="noopener">informativa sulla privacy</a>. Regole d'uso: <a href="termini.html" target="_blank" rel="noopener">termini di servizio</a>.
  Gli altri iscritti vedono solo nome utente, foto, XP e serie; gli amici anche copertina, badge in vetrina e titolo; email, presentazione e ruolo restano privati.</p>
  <div class="chips"><button type="button" class="chip" data-set="export">⬇️ Scarica i miei dati</button><button type="button" class="chip" data-set="wipe">🧹 Cancella i dati da questo dispositivo</button>`+
  (A.user?`<button type="button" class="chip bad" data-set="delacc"${online()?'':' disabled'}>🗑️ Elimina l'account</button>`:'')+'</div>'+
  `<label class="setsw"><input type="checkbox" data-set="uso"${usoOn()?' checked':''}> <span><b>Conta questo dispositivo nelle statistiche anonime</b><small class="mut">Una volta al giorno: un numero a caso del dispositivo, se l'app è installata, se c'è un account (non quale), il tipo di dispositivo e la versione. Serve a sapere quante persone usano Dextera.</small></span></label>`);
}
function docSec(){
 return configured&&docVisible()?sec('docu','📄','Documenti e attestati',docHtml(),'Cosa consegnare, attestati in PDF'):'';
}
function iscrSec(){
 return configured&&iscrVisible()?sec('iscr','🎓','Iscrizioni e pagamenti',iscrHtml(),'Corsi, rate, ricevute'):'';
}
function anagSec(){
 return configured&&anagVisible()?sec('anag','🪪','Dati personali',anagHtml(),'Facoltativi: nome, telefono, nascita, indirizzo, scuola'):'';
}
function entiSec(){
 return entiVisible()?sec('enti','🏢','Enti',entiHtml(),'Entra con il codice della tua scuola o accademia'):'';
}
function classiSec(){
 return configured?sec('classi','🏫','Classi',classiHtml(),'Entra con il codice del tuo docente'):'';
}
// domande frequenti: risposte brevi su come funziona l'app (niente dati anatomici)
const FAQ=[
 ['Come funziona la Galassia?','Ogni galassia è un percorso di studio (Completo, MCB, Test UCBM) e ogni sistema solare una materia: i pianeti sono le unità, i satelliti gli argomenti. Ogni satellite ha dei passi (per esempio ossa, reperi, muscoli, caso clinico): ogni passo è una lezione breve. Finiti i passi il satellite si accende; con tutti i satelliti accesi si apre l\'esame del pianeta.'],
 ['Cos\'è il ripasso del giorno?','Le strutture che conosci tornano a intervalli sempre più lunghi (1, 3, 7, 14, 30 e 60 giorni). Il ripasso del giorno ne propone al massimo 10 e vale come giorno di serie. Se metti la data dell\'esame di un pianeta, i ripassi si avvicinano.'],
 ['Funziona senza connessione?','Sì. Apri l\'app una volta con la rete e aspetta il messaggio «Pronta»: da lì lezioni, Palestra e '+NOMI.atlante+' funzionano anche in modalità aereo. Classifiche, Flotta e notifiche dagli amici vogliono la rete; i progressi fatti offline partono appena torna.'],
 ['Mi serve un account?','No: senza account si gioca tutto e i progressi restano su questo dispositivo. Con un account (gratuito) li ritrovi su altri dispositivi, entri nelle classifiche e nella Flotta con gli amici.'],
 ['Ho cambiato telefono: come ritrovo i progressi?','Accedi con lo stesso account (email e password o Google): i progressi tornano da soli. Senza account i progressi restano sul vecchio dispositivo.'],
 ['La musica non parte o si sente piano','Tocca un punto qualsiasi dello schermo: i telefoni fanno partire l\'audio solo dopo un tocco. Su iPhone, con l\'interruttore del silenzio attivo la musica suona da iOS 17 in poi. Brani e volumi si cambiano da 🎵 in alto o qui in Musica e suoni.'],
 ['I contenuti sono affidabili?','Testi, descrizioni e casi clinici sono stati preparati con l\'aiuto dell\'intelligenza artificiale e sono in verifica da parte di docenti: non sono una fonte medica validata. Quando un dato è stato controllato l\'app lo dice. Se trovi un errore, segnalalo.']
];
function helpSec(){
 const q=reports.all().length;
 const faq=FAQ.map(([d,r])=>`<details class="setfaq"><summary>${d}</summary><p>${r}</p></details>`).join('');
 const mail=`mailto:${CONTATTO}?subject=${encodeURIComponent('Dextera: richiesta di assistenza')}&body=${encodeURIComponent('Scrivi qui il problema:\n\n\n---\nVersione dell\'app: '+(VER||'?')+'\nDispositivo: '+navigator.userAgent)}`;
 return sec('help','🛟','Aiuto',`<h3 class="sub">Come si usa l'app</h3>
  <p class="mut">Un giro veloce tra le parti dell'app, con i fumetti sui pulsanti veri.</p>
  <button type="button" class="btn alt wide" data-set="tour">🧭 Rivedi il tour</button>
  <h3 class="sub">Domande frequenti</h3>${faq}
  <h3 class="sub">Non riesci ad accedere?</h3>
  <ul class="sethelp">
   <li><b>Password dimenticata</b>: ti mandiamo un link per sceglierne una nuova. <button type="button" class="lnk" data-set="reset"${configured?'':' disabled'}>Recupera la password</button></li>
   <li><b>Email di conferma non arrivata</b>: guarda anche nello spam; dalla schermata di accesso puoi farla rimandare dopo aver provato ad accedere.</li>
   <li><b>Entri con Google</b>: usa «Accedi con Google» con lo stesso indirizzo. Per entrare anche con email e password aggiungi una password nel riquadro Account.</li>
   <li><b>Account in cancellazione</b>: entro 30 giorni dalla richiesta puoi chiederne il ripristino scrivendo all'assistenza.</li>
  </ul>
  <h3 class="sub">Errori nei contenuti</h3>
  <p class="mut">Durante una lezione, dopo la risposta, tocca <b>«Segnala un errore»</b>: la segnalazione arriva ai docenti con il dato preciso. Senza account resta su questo dispositivo e parte quando accedi.${q?` Segnalazioni in attesa di invio: <b>${q}</b>.`:''}</p>
  <h3 class="sub">Scrivi all'assistenza</h3>
  <p class="mut">Per un problema con l'app, l'account o la privacy scrivi a <a href="${esc(mail)}">${esc(CONTATTO)}</a>: si apre la tua app di posta con la versione dell'app già scritta.</p>
  <p class="mut">Sei un docente? Controlla e correggi i testi dalla <a href="revisione/" target="_blank" rel="noopener">pagina di revisione</a>.</p>`,'Sempre disponibile, anche senza account');
}
let VER='';appVersion().then(v=>{VER=v;}).catch(()=>{});

/* ---------- pagina ---------- */
export function renderSet(){
 const sc=$('pw')?.scrollTop||0,ae=document.activeElement,fk=ae&&ae.dataset&&ae.dataset.set?`[data-set="${ae.dataset.set}"]`+(ae.value&&ae.type==='radio'?`[value="${ae.value}"]`:''):'';
 $('panel').innerHTML=`<div class="setp"><div class="ghead seth0"><div class="kick">Impostazioni</div><h2>Impostazioni e aiuto</h2></div>
  <div class="setg"><div class="setcol">${accountSec()}${iscrSec()}${docSec()}${anagSec()}${classiSec()}${entiSec()}${lookSec()}${dexSec()}${musicSec()}</div><div class="setcol">${helpSec()}${appSec()}${privacySec()}</div></div></div>`;
 fillVersion($('panel'));
 // v0.171.0 (chiesto dall'autore): quanto occupa Dextera su questo dispositivo, con le parti
 spazioUsato().then(({tot,parti})=>{const e=$('set-spazio');if(!e)return;
  e.innerHTML=`<p><b>💾 Su questo dispositivo: ${misura(tot)}</b></p><ul class="spl">${parti.map(x=>`<li><span>${x.nome}</span><b>${misura(x.b)}</b></li>`).join('')}</ul>
   <p class="note">Il telefono può indicare un po' di più per l'app installata (memoria del browser). Quasi tutto è la copia che serve per usare l'app senza connessione.</p>`;
 }).catch(()=>{const e=$('set-spazio');if(e)e.innerHTML='<p class="mut">💾 Spazio occupato non disponibile in questo browser.</p>';});
 offlineState().then(o=>{const e=$('set-off');if(!e)return;e.textContent=o.app&&o.models?`✅ Pronta anche senza connessione, compresi i modelli 3D di ${NOMI.atlante}.`:o.app?`⏳ App pronta offline; i modelli 3D di ${NOMI.atlante} si stanno salvando (tieni l'app aperta con la connessione).`:'⏳ Non ancora pronta offline: tieni l\'app aperta con la connessione per qualche secondo.';}).catch(()=>{});
 if($('pw'))$('pw').scrollTop=sc;
 if(fk)$('panel').querySelector(fk)?.focus({preventScroll:true});
}
export function refreshSet(){if(isSet())renderSet();}

function wipeDevice(){
 // solo le chiavi dextera- (sessione compresa, in dextera-auth): BodyMania sta sulla stessa origine e i suoi dati non si toccano
 try{for(const s of [localStorage,sessionStorage])for(const k of Object.keys(s))if(k.startsWith('dextera-'))s.removeItem(k);}catch(e){}
 location.reload();
}
async function exportData(){
 try{
  const data=await myData(),blob=new Blob([JSON.stringify(data,null,1)],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='dextera-i-miei-dati.json';document.body.appendChild(a);a.click();
  setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);toast('File dei tuoi dati pronto.');
 }catch(e){toast('Non riuscito: riprova tra poco.');}
}
async function checkUpdate(){
 if(!('serviceWorker' in navigator)){location.reload();return;}
 toast('Controllo gli aggiornamenti…',3000);
 try{const r=await navigator.serviceWorker.getRegistration();if(!r){location.reload();return;}await r.update();
  if(r.installing||r.waiting){toast('Aggiornamento trovato: riapro l\'app.',3000);setTimeout(()=>location.reload(),1500);}
  else toast('Hai già l\'ultima versione.');
 }catch(e){toast('Non riuscito: riprova con la connessione.');}
}

export function wireSet(panel){
 panel.addEventListener('click',e=>{
  if(!isSet())return;
  const b=e.target.closest('button[data-set]');if(!b)return;const k=b.dataset.set;
  if(k==='mus'){e.stopPropagation();openMus();}
  else if(k==='install')showInstall();
  else if(k==='update')checkUpdate();
  else if(k==='export')exportData();
  else if(k==='wipe'){if(confirm(A.user?'Cancellare da questo dispositivo progressi, profilo e accesso? Il tuo account e i dati sul server restano: li ritrovi accedendo di nuovo.':'Cancellare da questo dispositivo tutti i progressi e il profilo? Senza account non si possono recuperare.'))wipeDevice();}
  else if(k==='delacc'){
   if(prompt('Eliminare l\'account? Viene bloccato subito, sparisce da classifiche e amicizie e dopo 30 giorni è cancellato per sempre con profilo, progressi e badge. Entro i 30 giorni puoi chiederne il ripristino scrivendo a '+CONTATTO+'.\nScrivi ELIMINA per confermare.')!=='ELIMINA')return;
   deleteAccount().then(()=>{if(A.deleted){alert('Account eliminato: sarà cancellato per sempre tra 30 giorni. Ora tolgo anche i dati da questo dispositivo.');wipeDevice();}else refreshSet();});
  }
  else if(k==='reset'){A.view='reset';HOOK.openLogin();}
  else if(k==='tour'){$('tab-path').click();setTimeout(()=>runTour('rivisto'),150);} // il tour parte dalla scheda Percorso
  else if(k==='an-del'){if(confirm('Cancellare i tuoi dati personali (nome, telefono, nascita, indirizzo, scuola…)? L\'account e i progressi restano.'))delAnag();}
  else if(k==='an-retry')loadAnag(true);
  else if(k==='is-retry')loadIscr(true);
  else if(k==='is-pay')iscrPaga(b.dataset.v);
  else if(k==='is-pp')iscrPaga(b.dataset.v,true); // v0.219.0: PayPal
  else if(k==='is-sp')iscrPaga(b.dataset.v,'satispay'); // v0.220.0: Satispay
  else if(k==='is-acq'){const o=(IS.data&&IS.data.offerte||[]).find(x=>x.id===b.dataset.id),st=acqOk(o);if(o&&st)openAcquisto(o.id,o.nome,{...o,prezzo_cent:st.cent,promo:st.nome||o.promo||null,promo_al:st.al||o.promo_al||null,vetrina:true});} // v0.220.0
  else if(k==='dc-retry')loadDocs(true);
  else if(k==='dc-pdf')docPdf(b.dataset.v);
  else if(k==='is-ric')iscrRicevuta(b.dataset.v);
  else if(k==='is-copia'){const v=b.dataset.v||'';(navigator.clipboard?navigator.clipboard.writeText(v):Promise.reject()).then(()=>{b.textContent='✅ Copiato';b.setAttribute('aria-label','IBAN copiato');},()=>{b.textContent=v;});} // v0.218.0: IBAN del bonifico
  else if(k==='is-open'){iscrOpen(b.dataset.id);if(b.dataset.id)setTimeout(()=>document.querySelector('form[data-set="is-form"] input')?.focus(),0);}
  else if(k==='is-ann'){if(confirm('Annullare la richiesta di iscrizione?'))iscrAnnulla(b.dataset.id);}
  else if(k==='en-priv')apriPrivacy(b.dataset.id,false);
  else if(k==='en-esci'){if(confirm('Uscire dall\'ente? Liberi il tuo posto e le sue galassie riservate non si vedono più. Per tornare serve di nuovo il codice.'))esciEnte(b.dataset.id);}
  else if(k==='cl-esci'){if(confirm('Uscire dalla classe? I docenti non vedranno più i tuoi progressi. Per tornare serve di nuovo il codice.'))esciClasse(b.dataset.id);}
 });
 panel.addEventListener('change',e=>{
  if(!isSet())return;const t=e.target;
  if(t.dataset.set==='theme'){setTheme(t.value);renderSet();}
  else if(t.dataset.set==='disp'){try{localStorage.setItem(DISP_KEY,t.value);}catch(x){}renderSet();}
  else if(t.dataset.set==='dexmode'){setDexModo(t.value);renderSet();}
  else if(t.dataset.set==='uso'){setUso(t.checked);toast(t.checked?'Grazie: questo dispositivo conta nelle statistiche anonime.':'Questo dispositivo non conta più nelle statistiche.');}
 });
 panel.addEventListener('submit',e=>{
  if(!isSet())return;
  const af=e.target.closest('form[data-set="an-form"]');if(af){e.preventDefault();saveAnag(af);return;}
  const isf=e.target.closest('form[data-set="is-form"]');if(isf){e.preventDefault();if(confirm('Mandare alla segreteria la richiesta di iscrizione?'))iscrRichiedi(isf);return;}
  const ef=e.target.closest('form[data-set="en-form"]');if(ef){e.preventDefault();entraEnte(ef.elements.cod.value);return;}
  const f=e.target.closest('form[data-set="cl-form"]');if(!f)return;
  e.preventDefault();joinClasse(f.elements.cod.value);
 });
 setClassiRedraw(()=>{if(isSet()){renderSet();}});
 setEntiRedraw(()=>{if(isSet()){renderSet();}});
 setAnagRedraw(()=>{if(isSet()){renderSet();}});
 setIscrRedraw(()=>{if(isSet()){renderSet();}});
 setDocRedraw(()=>{if(isSet()){renderSet();}});
 panel.addEventListener('input',e=>{if(isSet())anagInput(e.target);});
 addEventListener('dextera-musica',refreshSet);
}
