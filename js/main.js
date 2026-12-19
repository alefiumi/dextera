/* Avvio: prepara l'uso offline, carica i contenuti, poi mostra il primo modulo. */
import {$,toast,notify} from './util.js';
import {app,S,head,save,onSave} from './state.js';
import {loadContent} from './content.js';
import {useMod,setTab} from './ui.js';
import {pagamentoRitorno,setOnPagato,loadIscr,iscrVisible,iscrOpen,IS} from './iscrizioni.js';
import {setAcqRedraw,SEGNO as ACQ_SEGNO} from './acquisti.js';
import {isStandalone,offlineReady,offlineState,refreshOfflineBadge} from './install.js';
import {addAccountListener,wireAccount,account} from './account.js';
import {refreshProg,wireProfile} from './progress.js';
import {boot,wireGate,openLogin} from './gate.js';
import {wireSet,refreshSet,setSetHooks} from './impostazioni.js';
import {checkBadges} from './badges.js';
import {applyStudio,setStudio,repairTor,legacyFlush,legacyText,percorsoId,corso as corsoAperto,ready as pReady,satById,corsoNav} from './percorso.js';
import {startEnti,enteAttivo,loadEnti} from './enti.js';
import {loadSblocchi,setSblocchiRedraw} from './sblocchi.js';
import {loadCalendario,setCalendarioRedraw,avviaOrologio} from './calendario.js';
import {setContestoBattute} from './dex-battute.js';
import {setEventiCtx,setEventiApp,setEventiHook} from './eventi.js';
import {contaEvento} from './attivita.js'; // v0.239.0: tipi di traguardo dall'attività // v0.237.0: registro delle risposte e delle azioni
import {wireSocial,socialAccountChanged,renderSocial} from './social.js';
import {wireGruppi,setGruppiHooks} from './gruppi.js';
import {wireTabellone,setTabelloneHooks} from './tabellone.js';
import {refreshStudia,setStudiaChange} from './studia.js';
import {refreshVideo} from './video.js'; // v0.231.0: video delle schede di «Leggi e guarda»
import {renderPath} from './path.js';
import {tick,checkApp,syncNotifiche} from './notifiche.js';
import {contaUso} from './uso.js';
import {autoTour} from './tour.js';
import {startFormule} from './formule.js';
startFormule(); // formule $…$ dei pacchetti (solo dentro .tex)
import {NOMI} from './nomi.js';
import {installaConfine} from './errori.js'; // v0.269.0: errori non gestiti → registro e avviso
import {toastErrore,installaUI} from './errori-ui.js';
installaUI();installaConfine({mostra:toastErrore,contesto:{modulo:'App'},ogni:60000});
import {fillPacchetti,setPkToken,refreshPacchetti,applyPacchetti} from './pacchetti.js';

/* ---------- sfondo chiaro o scuro: nelle Impostazioni (impostazioni.js); tema.js lo applica prima di disegnare ---------- */
const root=document.documentElement;

/* ---------- altezza della pagina su iPhone ---------- */
// Nell'app installata sulla schermata Home, dopo la tastiera (accesso con email e password) o il ritorno da Google, Safari
// può lasciare la pagina più bassa dello schermo o spostata in su (barra in basso a metà, fascia nera sotto). Si misura
// l'altezza vera a ogni cambio e si riporta la pagina in cima.
const fitH=()=>{root.style.setProperty('--app-h',innerHeight+'px');if(scrollX||scrollY)scrollTo(0,0);};
const fitSoon=()=>{setTimeout(fitH,60);setTimeout(fitH,400);};
for(const ev of ['resize','orientationchange','pageshow','focusout'])addEventListener(ev,fitSoon);
window.visualViewport?.addEventListener('resize',fitSoon);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)fitSoon();});
fitH();

/* ---------- uso offline (PWA) ---------- */
// Il service worker si registra subito, così la copia locale si prepara il prima possibile.
if('serviceWorker' in navigator&&location.protocol!=='file:'){
 const hadController=!!navigator.serviceWorker.controller;
 navigator.serviceWorker.addEventListener('message',e=>{
  if(e.data&&e.data.type==='content-updated'){if($('gate').hidden)toast('Contenuti aggiornati: li vedrai alla prossima apertura dell\'app.');
   notify({tipo:'contenuti',gruppo:'sistema',titolo:'Contenuti aggiornati',testo:'Domande, testi e sistemi nuovi arrivano alla prossima apertura dell\'app.',chiave:'cont:'+(Number(e.data.version)||0),loc:1});}
  if(e.data&&e.data.type==='models-ready'){toast(`✅ Modelli 3D di ${NOMI.atlante} salvati: encefalo, muscoli e tutti gli strati funzionano anche senza connessione.`);refreshOfflineBadge();}
 });
 // Prima presa di controllo = app e contenuti sono stati copiati sul dispositivo.
 navigator.serviceWorker.addEventListener('controllerchange',()=>{
  if(!hadController)toast('✅ Pronta: da ora l\'app funziona anche senza connessione. Sto salvando anche i modelli 3D di '+NOMI.atlante+'.');
  refreshOfflineBadge();
 });
 refreshOfflineBadge();
 // toccando la spunta si vede lo stato, senza lasciare la schermata in cui si è
 $('off').addEventListener('click',async()=>{const o=await offlineState();toast(o.app&&o.models
  ?'✅ Disponibile offline: puoi giocare anche senza connessione. I progressi restano salvati sul dispositivo.'
  :o.app?'⏳ L\'app funziona già offline; sto salvando i modelli 3D di '+NOMI.atlante+' (circa 7 MB): tieni l\'app aperta con la connessione.'
  :'⏳ Copia offline in preparazione: tieni l\'app aperta con la connessione qualche secondo.');});
 navigator.serviceWorker.register('sw.js').catch(e=>console.warn('Service worker non registrato',e));
 // Nell'app installata chiede al sistema di non cancellare la copia locale per liberare spazio.
 if(isStandalone())navigator.storage?.persist?.().catch(()=>{});
}

/* ---------- badge ---------- */
// dopo ogni salvataggio si controllano i traguardi; quelli guadagnati prima di questa versione si assegnano in silenzio
checkBadges();try{localStorage.setItem('dextera-v1',JSON.stringify(S));}catch(e){}
onSave(()=>{head();const f=checkBadges();if(f.length){save();toast('🏅 Nuovo badge: '+f.map(b=>b.icon+' '+b.name).join(', '));
 f.forEach(b=>notify({tipo:'badge',gruppo:'traguardi',titolo:'Nuovo badge: '+b.icon+' '+b.name,testo:b.desc,link:{tab:'prog'},chiave:'badge:'+b.id}));if(app.tab==='prog')refreshProg();}});

/* ---------- schermata di avvio, account e profilo ---------- */
// l'app si prepara sotto la schermata di avvio, che intanto controlla aggiornamenti, sincronizzazione e accesso
wireGate();wireAccount($('panel'),()=>openLogin('',true));wireProfile($('panel'));addAccountListener(refreshProg);addAccountListener(head);
wireSet($('panel'));setSetHooks({openLogin:()=>openLogin('',true)});addAccountListener(refreshSet);
// v0.192.0: vetrina dell'Universo (path.js): accesso e richiesta d'iscrizione (Impostazioni → Iscrizioni e pagamenti)
addEventListener('dextera-login',()=>openLogin('',true));
addEventListener('dextera-iscrizioni',async e=>{
 setTab('set');await loadIscr(true);
 for(let i=0;i<40&&IS.loading;i++)await new Promise(r=>setTimeout(r,100)); // aprendo le Impostazioni può essere già partito un caricamento
 // v0.217.0: dalla vetrina si apre la richiesta dell'offerta della galassia
 const off=e.detail&&e.detail.offerta;setTab('set');if(off&&(IS.data?.offerte||[]).some(o=>o.id===off))iscrOpen(off);
 const el=off&&document.getElementById('isoff-'+off)?.closest('article');if(el&&iscrVisible()){el.scrollIntoView({block:'start'});el.querySelector('input[name=nota],button')?.focus();return;}
 const sec=document.querySelector('.set-iscr');
 if(sec&&iscrVisible())sec.scrollIntoView({block:'start'});else toast('🎓 Per iscriverti a questo corso chiedi alla segreteria dell\'ente.',8000);
});
wireSocial($('panel'));addAccountListener(socialAccountChanged);
// voto, annunci, banner e controllo dei contenuti (gruppi.js): si ridisegna la scheda aperta (Flotta o Profilo)
wireGruppi($('panel'));setGruppiHooks({redraw:()=>{if(app.tab==='soc')renderSocial();else if(app.tab==='prog')refreshProg();else if(app.tab==='set')refreshSet();}});
// tabellone e migliori di casate ed equipaggi (tabellone.js): solo nella Flotta
wireTabellone($('panel'));setTabelloneHooks({redraw:()=>{if(app.tab==='soc')renderSocial();}});
boot();
// conteggio anonimo dei dispositivi (uso.js): una volta al giorno, dopo che l'accesso si è sistemato
setTimeout(contaUso,5000);addEventListener('online',()=>setTimeout(contaUso,3000));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(contaUso,3000);});
try{
 const c=await loadContent();
 app.MODS=c.MODS;app.GRAF=c.GRAF;app.UCBM=c.UCBM;app.NC=c.NC;app.MAPPA=c.MAPPA;app.ORIG=c.ORIG;app.LEZ=c.LEZ;app.REGOLE=c.REGOLE;app.PERCORSO=c.PERCORSO;
 app.PBASE=c.PERCORSO;app.PERCORSI=c.PERCORSI;app.PCAT=c.PCAT;applyStudio();if(repairTor())save(); // percorso scelto in «Cosa studi?» (fase 6)
 {const n=legacyFlush();if(n){save();toast(legacyText(n));notify({tipo:'migrazione',gruppo:'traguardi',titolo:'Progressi da BodyMania',testo:legacyText(n),link:{tab:'path'},chiave:'legacy:'+Date.now()});}} // migrazione da BodyMania arrivata prima dei contenuti
 useMod('corpo');head();
 // contenuti di studio (scheda «Studia», spenta finché l'autore non la accende): dal server, poi ogni volta che cambiano si ridisegna il percorso
 setStudiaChange(()=>{if(app.tab==='path'&&!app.L)renderPath();});refreshStudia(true);addEventListener('online',()=>refreshStudia(true));
 refreshVideo(true);addEventListener('online',()=>refreshVideo(true));
 setTimeout(fillPacchetti,4000);addEventListener('online',()=>setTimeout(fillPacchetti,3000)); // immagini dei pacchetti per l'offline
 // pacchetti a pagamento (v0.162.0): l'elenco dipende dall'account; quando cambia si richiede e si riapplica (si aprono o si chiudono)
 setPkToken(async()=>{if(!account.sb||!account.user)return null;const {data}=await account.sb.auth.getSession();return data?.session?.access_token||null;});
 {let uid=account.user?.id||null;addAccountListener(async()=>{const u=account.user?.id||null;if(u===uid)return;uid=u;
  if(await refreshPacchetti(4000)&&app.MAPPA){applyPacchetti(app.UCBM,new Set(app.MAPPA.corsi.map(x=>x.id)));if(app.tab==='play'&&!app.G&&app.L?.tab!=='play')setTab('play');fillPacchetti();}});}
 tick();checkApp();syncNotifiche(true); // notifiche: controlli del giorno, app aggiornata, server
 // acquisto diretto (v0.166.0, acquisti.js): le offerte arrivano dopo la Palestra, che si ridisegna; pagata la rata dell'acquisto, il pacchetto
 // si apre: si rileggono i pacchetti e si torna nella Palestra
 setAcqRedraw(()=>{if(app.tab==='play'&&!app.G&&app.L?.tab!=='play')setTab('play');});
 setOnPagato(async rata=>{let s=null;try{s=JSON.parse(localStorage.getItem(ACQ_SEGNO)||'null');}catch(e){}if(!s||s.rata!==rata)return;
  try{localStorage.removeItem(ACQ_SEGNO);}catch(e){}
  if(await refreshPacchetti(6000)&&app.MAPPA){applyPacchetti(app.UCBM,new Set(app.MAPPA.corsi.map(x=>x.id)));fillPacchetti();}
  if(s.corso){await loadSblocchi(true);setTab('path');toast(`🔓 «${String(s.t||'').slice(0,80)}» è tuo: il sistema si è aperto nella galassia.`,8000);return;} // v0.226.0: sistema a pagamento a parte
  if(s.perc){await loadEnti(true);setTab('path');toast(`🔓 «${String(s.t||'').slice(0,80)}» è tuo: il corso si è aperto nell'Universo.`,8000);return;} // v0.217.0: galassia comprata dalla vetrina
  setTab('play');toast(`🔓 «${String(s.t||'').slice(0,80)}» è tuo: lo trovi qui nella Palestra.`,8000);});
 // v0.226.0 (sblocchi.js): sistemi a pagamento a parte (Livello 1 del Corso Standard ABA); si rileggono con l'account, la rete e il ritorno in primo piano
 setSblocchiRedraw(()=>{if(app.tab==='path'&&!app.L)renderPath();});loadSblocchi(true);
 {let uid=account.user?.id||null;addAccountListener(()=>{const u=account.user?.id||null;if(u===uid)return;uid=u;loadSblocchi(true);if(app.tab==='path'&&!app.L)renderPath();});}
 addEventListener('online',()=>loadSblocchi());document.addEventListener('visibilitychange',()=>{if(!document.hidden)loadSblocchi();});
 // v0.228.0 (calendario.js, Corso Standard ABA fase 4): lezioni dal vivo e satelliti che si aprono alla data; stesse occasioni per rileggere
 setCalendarioRedraw(()=>{if(app.tab==='path'&&!app.L)renderPath();});loadCalendario(true);avviaOrologio();
 {let uid=account.user?.id||null;addAccountListener(()=>{const u=account.user?.id||null;if(u===uid)return;uid=u;loadCalendario(true);if(app.tab==='path'&&!app.L)renderPath();});}
 addEventListener('online',()=>loadCalendario());document.addEventListener('visibilitychange',()=>{if(!document.hidden)loadCalendario();});
 // enti (v0.176.0, enti.js): percorsi riservati visibili e link d'ingresso ?ente=<codice>. Entrando in un ente con una sola galassia la si apre
 // v0.190.0: battute di DEX per galassia ed ente (le varianti valgono dopo che enti e galassia sono noti)
 setContestoBattute(()=>({gal:S.studio?.percorso?percorsoId():'',ente:enteAttivo()}));
 // corso: quello del satellite dell'evento (una lezione aperta da Continua o dal Ripasso può essere di un altro sistema), altrimenti quello aperto
 setEventiCtx(ev=>{let c=null;try{const s=pReady()&&ev?.satellite&&satById(ev.satellite);c=s?corsoNav(s)?.id:pReady()&&corsoAperto()?.id;}catch(e){}return {ente:enteAttivo()||null,galassia:percorsoId(),corso:c||null};});
 import('./install.js').then(m=>m.appVersion()).then(setEventiApp).catch(()=>{});
 setEventiHook(contaEvento);
 const link=startEnti({percorso:()=>S.studio?.percorso?percorsoId():null,cambiato:()=>{applyStudio();if(app.tab==='path'&&!app.L)renderPath();},
  entrato:d=>{const ps=(d.percorsi||[]).filter(p=>app.PERCORSI?.[p]?.nodi?.length),nome=String(d.nome||'').slice(0,80);
   if(ps.length===1){setStudio(ps[0],[]);save();head();const g=app.PCAT?.find(x=>x.id===ps[0])?.nome||ps[0];toast(`🏢 Sei in «${nome}»: ti apro la galassia «${g}».`,8000);setTab('path');}
   else toast(`🏢 Sei in «${nome}»: le sue galassie sono in «Cosa studi?».`,8000);
   if(app.tab==='path'&&!app.L)renderPath();}});
 if(link&&!account.user)toast('🏢 Link d\'ingresso dell\'ente: accedi o registrati e ci entri da solo.',8000);
 if(pagamentoRitorno())setTab('set'); // ritorno dalla pagina di pagamento di Stripe (iscrizioni.js)
 autoTour(); // tour dell'app (tour.js): una volta, quando la schermata di avvio è chiusa e non c'è una lezione aperta
}catch(e){
 console.error(e);
 $('panel').innerHTML='<div class="h">Contenuti non disponibili</div><p class="mut">Non riesco a caricare i file in content/. Se hai aperto index.html con doppio clic, avvia un server locale (per esempio <code>python3 -m http.server</code>) e apri l\'indirizzo che ti indica. Al primo avvio serve la connessione.</p>';
}
