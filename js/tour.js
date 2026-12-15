/* Tour dell'app (v0.119.0): fumetti sulle parti vere dell'interfaccia (motore in guida.js).
   Parte una volta sola, alla prima apertura dopo l'accesso o «Continua senza account» (anche per chi usava già l'app):
   solo con la schermata di avvio chiusa, i contenuti caricati, la scheda Percorso aperta, senza una lezione, un allenamento
   o «Cosa studi?» sullo schermo e senza finestre aperte. Si rifà da ⚙️ → Aiuto → «Rivedi il tour».
   Stato in localStorage `dextera-tour` ({v, t, come}): solo comodità, niente sul server.
   Versioni (v0.134.0, DEX fase 1C): i passi nuovi o cambiati hanno `nuovo: <versione>`. Chi apre l'app la prima volta vede il tour
   intero; chi ha già visto una versione più vecchia vede una volta sola i passi più nuovi della sua («Novità»), con `nt`/`nx` al posto
   di titolo e testo dove servono. Così aumentare VER non fa rifare tutto l'onboarding. */
import {app} from './state.js';
import {startTour,tourOpen} from './guida.js';
import {NOMI} from './nomi.js';
import {dexImg,ASSET,animMomento} from './dex.js';
import {visHtml} from './dex-immagini.js';
import {DIALOGHI,TOUR} from './dex-dialoghi.js';
import {parla} from './dex-voce.js';

const KEY='dextera-tour',VER=3; // v0.168.0: 3 = tour guidato da DEX
const $=id=>document.getElementById(id);

export const STEPS=[
 {k:'benvenuto',ic:'👋',t:'Benvenuto in Dextera',nuovo:2,x:`Ti mostro in un minuto dove sta tutto. Ti accompagna <b>${NOMI.dex}</b>, il compagno di esplorazione: lo trovi nella Galassia e in ${NOMI.atlante}. Puoi saltare quando vuoi e rivedere il tour da <b>⚙️ → Aiuto</b>.`,
  nt:`Novità: ${NOMI.dex} e ${NOMI.atlante}`,nx:`Ti accompagna <b>${NOMI.dex}</b>, il compagno di esplorazione: lo trovi nella Galassia e in ${NOMI.atlante}. Rivedi il tour intero quando vuoi da <b>⚙️ → Aiuto</b>.`},
 {k:'profilo',ic:'🧑',t:'Il tuo profilo',el:'#mering',round:true,x:'Tocca la foto per aprire il <b>Profilo</b>: badge, competenze e date degli esami. L\'anello dorato si riempie con l\'esperienza: quando è pieno sali di livello.'},
 {k:'serie',ic:'🔥',t:'Serie ed esperienza',el:'#lv',x:'<b>🔥</b> conta i giorni di fila in cui studi, <b>⭐</b> è l\'esperienza (XP) che hai guadagnato. Per tenere viva la serie basta l\'obiettivo del giorno.'},
 {k:'notifiche',ic:'🔔',t:'Notifiche',el:'#bell',x:'Traguardi, ripasso pronto, messaggi degli amici e dei docenti. Il numero rosso dice quante sono nuove.'},
 {k:'musica',ic:'🎵',t:'Musica e suoni',el:'#mus',x:'Musica da studio o da gioco, volume e suoni delle risposte. Si spegne quando vuoi.'},
 {k:'impostazioni',ic:'⚙️',t:'Impostazioni e aiuto',el:'#set',x:'Account, sfondo chiaro o scuro, uso offline, privacy e domande frequenti. Da qui puoi anche <b>rivedere questo tour</b>.'},
 {k:'universo',ic:'🪐',t:'Galassia',el:'#tab-path',x:'Ogni <b>galassia</b> è un percorso di studio e ogni <b>sistema</b> solare una materia: <b>sistema → pianeta</b> (un\'unità) <b>→ satellite</b> (un argomento). Ogni satellite ha 6 passi: ossa, reperi, muscoli, connessioni, funzione e caso clinico. Finiti i passi il satellite si accende ✨.'},
 {k:'ripasso',ic:'📅',t:'Ripasso del giorno',el:'#panel [data-p="rip"]',x:'Quello che hai imparato torna dopo 1, 3, 7… giorni, così non lo dimentichi. Ogni giorno al massimo 10 domande, in cima alla Galassia: finirlo vale un giorno di serie.'},
 {k:'palestra',ic:'🏋️',t:'Palestra',el:'#tab-play',x:'Giochi liberi in 2D e sul modello 3D. Sul corpo tocca una zona della figura per allenarti proprio lì.'},
 {k:'atlante',ic:dexImg('icona',28),t:NOMI.atlante,el:'#tab-atlas',nuovo:2,x:'Il tuo <b>atlante anatomico</b>: la figura <b>2D</b> o il modello <b>3D</b> da ruotare, a strati. Mostra le strutture del sistema che stai studiando nella Galassia.'},
 {k:'flotta',ic:'🚀',t:'Flotta',el:'#tab-soc',x:'Amici e classifiche, la tua <b>casata</b> (una gara a squadre che dura una stagione) e gli <b>equipaggi</b>, piccoli gruppi con un obiettivo ogni settimana.'},
 {k:'fine',ic:'🎉',t:'Pronto!',el:'#panel [data-p="cont"]',x:'Comincia da <b>Continua</b>: ti porta al prossimo passo da fare. Buono studio!'}
];

/* v0.168.0 (chiesto dall'autore): con DEX che parla il tour lo guida lui. Ogni passo prende le battute di TOUR (dex-dialoghi.js),
   una per volta con la sua espressione; il primo passo è la presentazione di DEX (prima un fumetto a parte nell'Universo).
   Chi aveva già visto il tour (versione 2) vede una volta sola la presentazione, come novità. Con DEX in silenzio restano i testi neutri. */
const escT=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const TITOLI_DEX={benvenuto:NOMI.dex,fine:'Si parte!'}; // titoli neutri rispetto al genere («Benvenuto», «Pronto»); v0.168.1: solo il nome, «Ciao, sono DEX» ripeteva la prima battuta
function conDex(s){
 const L=s.k==='benvenuto'?DIALOGHI.presentazione?.passi:TOUR[s.k];
 if(!L||!L.length)return s;
 // v0.180.0: nella presentazione ogni battuta può avere l'animazione scelta nel gestionale per la galassia (momenti pres.0, pres.1…)
 const pres=s.k==='benvenuto';
 const passi=L.map((b,i)=>{const v=pres&&animMomento('pres.'+i);return {ic:v?visHtml(v,44):dexImg(b.posa,44),x:escT(b.testo),on:b.forme&&!v?el=>giroForme(el,b.posa):null};});
 return {...s,t:TITOLI_DEX[s.k]||s.t,ic:passi[0].ic,x:passi[0].x,passi};
}
/* v0.168.0 (chiesto dall'autore): «Sono un mutaforma…» — mentre DEX lo dice passa per tutte le sue forme (osso, cuore, encefalo,
   neurone, polmoni) e torna alla sua posa. Dissolvenza breve; con «riduci movimento» le forme cambiano senza dissolvenza.
   Si ferma da sola se si passa a un'altra battuta (l'icona non c'è più). */
const FORME=['forma-osso','forma-cuore','forma-encefalo','forma-neurone','forma-polmoni'];
function giroForme(el,posa){
 const img=el.querySelector('img');if(!img||img.classList.contains('dxcus'))return; // v0.180.0: niente giro sopra un'animazione caricata
 const src=f=>'img/dex/'+ASSET[f],fermo=matchMedia('(prefers-reduced-motion: reduce)').matches;
 [...FORME,posa].forEach(f=>{if(ASSET[f]){const i=new Image();i.src=src(f);}}); // già pronte prima di mostrarle
 img.style.transition=fermo?'':'opacity .22s ease';
 const tappe=[...FORME.filter(f=>ASSET[f]),posa];let k=0;
 const passo=()=>{
  if(!img.isConnected||k>=tappe.length)return;
  const f=tappe[k++];
  if(fermo){img.src=src(f);setTimeout(passo,1000);return;}
  img.style.opacity='0';
  setTimeout(()=>{if(!img.isConnected)return;img.src=src(f);img.style.opacity='1';setTimeout(passo,850);},230);
 };
 setTimeout(passo,500);
}
// versione in cui un passo è cambiato: con DEX la presentazione è nuova nella 3, senza DEX il tour è quello della 2
const nuovoIn=(s,dex)=>dex&&s.k==='benvenuto'?3:(s.nuovo||0);
const stored=()=>{try{const v=JSON.parse(localStorage.getItem(KEY)||'null');return v&&+v.v>0?+v.v:0;}catch(e){return 0;}};
function seen(){return stored()>=VER;}
function mark(come){try{localStorage.setItem(KEY,JSON.stringify({v:VER,t:new Date().toISOString(),come}));}catch(e){}}

// si può aprire adesso senza coprire qualcosa che la persona sta facendo?
function free(){
 const g=$('gate');
 if(!g||!g.hidden)return false;                       // schermata di avvio (accesso, nome, conflitto, nuova password)
 if(!app.MODS||app.tab!=='path'||app.L||app.Lp)return false; // contenuti non pronti, altra scheda, lezione o allenamento
 if($('panel')?.querySelector('.pv-studio'))return false;     // «Cosa studi?» alla prima apertura
 if(document.querySelector('dialog[open],#iguide,#npop:not([hidden]),#mpop:not([hidden])'))return false;
 return !tourOpen();
}

export function runTour(come='rivisto'){
 // «primo» con una versione già vista: solo i passi più nuovi (Novità); altrimenti il tour intero
 const dex=parla(),old=come==='primo'?stored():0;
 let steps=old?STEPS.filter(s=>nuovoIn(s,dex)>old).map(s=>dex?s:{...s,t:s.nt||s.t,x:s.nx||s.x}):STEPS;
 if(old&&!steps.length){mark('niente di nuovo');return;} // prima ripartiva il tour intero
 if(old)come='novita';
 if(dex)steps=steps.map(conDex);
 if(dex)try{localStorage.setItem('dextera-dex-presentato','1');}catch(e){} // la presentazione di DEX è nel tour
 startTour({steps,label:come==='novita'?'Novità di Dextera':'Tour di Dextera',fallback:()=>$('panel')?.querySelector('[data-p="cont"]')||$('tab-path'),onEnd:why=>mark(come==='primo'||come==='novita'?(why==='done'?'finito':'saltato')+(come==='novita'?' novità':''):come)});
}

// prima apertura: si controlla ogni 1,5 s finché le condizioni ci sono (poi il controllo si ferma)
let timer=0;
export function autoTour(){
 if(seen()||timer)return;
 let calm=0;
 timer=setInterval(()=>{
  if(seen()){clearInterval(timer);return;}
  // due controlli di fila liberi: la pagina si è sistemata (niente tour a metà di un ridisegno)
  calm=free()?calm+1:0;
  if(calm>=2){clearInterval(timer);runTour('primo');}
 },1500);
}
