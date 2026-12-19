/* Enti (v0.176.0, rilascio 1 della commercializzazione, docs/universo.md). Un ente (Accademia delle Terapie Manuali, ABA2020…) compra una o più
   galassie (percorsi). Si entra nell'ente con il suo codice di 8 caratteri: dalle Impostazioni (sezione «Enti», serve l'account) oppure dal
   link d'ingresso …/dextera/?ente=<codice> (anche come codice QR). Ogni persona occupa un posto; i posti li controlla il server.
   Un percorso «riservato» nel catalogo (dal gestionale) si offre in «Cosa studi?» solo a chi lo vede: membri di un ente che l'ha comprato, studenti
   di una classe o di un'iscrizione attiva di quel percorso, staff (dextera_miei_percorsi). Riservato non vuol dire segreto: i file sono pubblici.
   Entrando da un ente con una sola galassia l'app la apre direttamente, senza passare da «Cosa studi?».
   Copia sul telefono in localStorage «dextera-enti» (per l'offline e per il codice del link in attesa dell'accesso).
   Non importa niente da percorso.js (percorso.js usa vedoRiservato): le azioni sull'app passano da startEnti({cambiato, entrato, percorso}).
   v0.177.0 (rilascio 2): marchio dell'ente (nome, logo, colore; lo disegna js/marchio.js) e dominio proprio dell'ente (es. dextera.atm.it):
   aperta da un indirizzo che non è github.io né locale, l'app chiede al server di quale ente è (dextera_ente_dominio, anche senza account).
   Marchio mostrato: quello del dominio, altrimenti quello dell'ente della galassia che si studia, altrimenti quello del link d'ingresso in
   attesa; se la galassia non è ancora scelta, quello del primo ente. Nelle altre galassie (anche il percorso completo) l'app resta Dextera (v0.177.1, richiesta dell'autore).
   v0.181.0: chi è in un ente vede solo le galassie dell'ente (galassieEnte, regola dell'autore del 15/12/2026; docs/universo.md).
   v0.192.0: galassie gratuite e vetrina dell'ente (vistaEnte, scelte dell'autore del 16/12/2026; docs/universo.md sezione 6).
   v0.200.0 (rilascio C2): informativa privacy dell'ente (scritta dal referente; si mostra a chi è nell'ente finché non la dichiara letta, e di
   nuovo quando cambia) e badge degli enti (dextera_miei_badge_ente, li usa badges.js). Tutto in «dextera-enti» per l'offline. */
import {account as A,online,addAccountListener,configured,lastAccount,hasSession} from './account.js';
import {SUPABASE_URL,SUPABASE_KEY} from './config.js';

const KEY='dextera-enti';
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=c=>String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const missing=e=>e&&(e.code==='PGRST202'||e.code==='42883'||/could not find the function/i.test(e.message||''));
// uid: di chi sono i dati; t: quando sono arrivati dal server (0 = mai); pend: codice del link in attesa dell'accesso; info: {nome, percorsi} del link
/**
 * Stato condiviso degli enti per l'account collegato, letto all'avvio da localStorage «dextera-enti».
 * Campi: uid (proprietario dei dati), perc (galassie riservate visibili), tutti (staff di Dextera), solo (galassie dell'ente dal server
 * o null), vetr (vetrina), enti ([{id, nome, percorsi, valido, marchio, vista}]), t (ms dell'ultima lettura, 0 = mai), pend/info (codice
 * del link d'ingresso in attesa e i suoi dati), dom (ente del dominio), missing (funzioni assenti sul server), err/msg/busy (stato per la UI),
 * badge (badge degli enti), priv ({ente: informativa}).
 * @type {Object}
 */
export const EN={uid:null,perc:[],tutti:false,solo:null,vetr:[],enti:[],t:0,pend:null,info:null,dom:null,missing:false,err:'',msg:'',busy:false,badge:[],priv:{}};
try{const o=JSON.parse(localStorage.getItem(KEY)||'null');if(o&&typeof o==='object'){
 EN.uid=o.uid||null;EN.perc=Array.isArray(o.perc)?o.perc:[];EN.tutti=!!o.tutti;EN.solo=Array.isArray(o.solo)?o.solo:null;EN.vetr=Array.isArray(o.vetr)?o.vetr:[];EN.enti=Array.isArray(o.enti)?o.enti:[];EN.t=+o.t||0;
 EN.pend=/^[A-Z0-9]{8}$/.test(o.pend||'')?o.pend:null;EN.info=o.info&&typeof o.info==='object'?o.info:null;EN.dom=o.dom&&typeof o.dom==='object'?o.dom:null;
 EN.badge=Array.isArray(o.badge)?o.badge:[];EN.priv=o.priv&&typeof o.priv==='object'?o.priv:{};}}catch(e){}
/**
 * Salva in localStorage «dextera-enti» la parte persistente di EN (non err, msg, busy, missing). Errori di quota ignorati.
 * @returns {void}
 */
const store=()=>{try{localStorage.setItem(KEY,JSON.stringify({uid:EN.uid,perc:EN.perc,tutti:EN.tutti,solo:EN.solo,vetr:EN.vetr,enti:EN.enti,t:EN.t,pend:EN.pend,info:EN.info,dom:EN.dom,badge:EN.badge,priv:EN.priv}));}catch(e){}};
// link d'ingresso: ?ente=<codice>. Si legge una volta all'avvio e si toglie dall'indirizzo.
{
 const q=new URLSearchParams(location.search),c=norm(q.get('ente'));
 if(q.has('ente')){
  if(c.length===8){EN.pend=c;EN.info=null;EN.link=true;store();}
  q.delete('ente');try{history.replaceState(null,'',location.pathname+(q.toString()?'?'+q:'')+location.hash);}catch(e){}
 }
}
const uid=()=>A.user?.id||null;
// chi è collegato può vedere il percorso riservato?
/**
 * @param {string} pid id della galassia (percorso).
 * @returns {boolean} true se i dati di EN sono dell'utente collegato e la galassia è visibile (staff o in EN.perc).
 */
export const vedoRiservato=pid=>EN.uid===uid()&&!!uid()&&(EN.tutti||EN.perc.includes(pid));
// il percorso riservato va tolto a chi l'aveva scelto? solo se i dati del server sono di questo account (offline e all'avvio si tiene)
/**
 * @param {string} pid id della galassia riservata scelta.
 * @returns {boolean} true solo con dati del server di questo account (EN.t>0, funzioni presenti, non staff) e galassia non visibile:
 * allora la scelta va tolta. Offline o all'avvio resta false.
 */
export const riservatoNo=pid=>!!uid()&&EN.uid===uid()&&EN.t>0&&!EN.missing&&!EN.tutti&&!EN.perc.includes(pid);
/* v0.181.0: galassie dell'ente (scelte dell'autore del 15/12/2026). null = nessun filtro, altrimenti gli id delle sole galassie da offrire:
   - staff di Dextera (amministratori, segreteria, docenti: «tutti»): sempre tutto;
   - sul dominio proprio di un ente: solo le galassie di quell'ente, per tutti (anche ospiti e chi non è nell'ente; le riservate solo a chi le vede);
   - sull'indirizzo generale, per membri e staff (referenti, collaboratori) di enti validi: l'unione delle galassie dei loro enti. Classi e
     iscrizioni non ne aggiungono. «solo» arriva dal server (dextera_miei_percorsi, 20270112090000_dextera_enti_solo.sql); col server di prima
     si ricava dagli enti di cui si è membri. Si ricorda sul telefono (dextera-enti), quindi vale anche offline. */
/* v0.192.0: vista dell'ente (scelte dell'autore del 16/12/2026). null = nessun ente (catalogo di Dextera), altrimenti
   {aperte: id delle galassie da offrire (le riservate solo a chi le vede), vetrina: id delle galassie da mostrare con il lucchetto}:
   - sul dominio dell'ente: le sue galassie più le gratuite scelte dall'ente; senza account solo se l'ente lo permette (gratis_ospiti,
     vero di serie); la vetrina se è accesa, senza account solo con vetrina_ospiti;
   - sull'indirizzo generale, per membri e staff di enti validi: «solo» e «vetrina» del server (galassie degli enti più le gratuite;
     col server di prima si ricavano dagli enti di cui si è membri). Si ricorda in dextera-enti: vale offline. */
const vistaDi=e=>e&&typeof e.vista==='object'&&e.vista?e.vista:{};
/**
 * Galassie offerte dall'ente (regole nei commenti sopra e dentro).
 * @returns {null|{aperte:string[], come:string[], vetrina:string[], testi:Object<string,Object>}} null = nessun filtro (catalogo di Dextera
 * o staff con «tutti»); altrimenti id delle galassie aperte, di quelle che seguono il catalogo di Dextera, della vetrina e i testi dell'ente
 * (posizione e descrizione per galassia). Nessun effetto collaterale.
 */
export function vistaEnte(){
 const mio=!!uid()&&EN.uid===uid();
 if(mio&&EN.tutti)return null;
/* v0.195.0 (docs/universo.md sezione 8): offerta dell'ente galassia per galassia. «aperte» si aprono di sicuro; «come» si aprono come nel
   catalogo di Dextera (a tutti se non è riservata, altrimenti a chi la vede): sono le comprate su cui l'ente non ha scelto. Sul dominio le
   galassie dell'ente si aprono a chi ne fa parte (EN.solo dal server) o le vede per una classe o un'iscrizione (EN.perc). Col server di prima
   (senza «nascosti») tutte le galassie dell'ente vanno in «come», come nella v0.192.0. */
 if(EN.dom){const v=vistaDi(EN.dom),ospite=!uid(),nuovo=Array.isArray(v.nascosti),niente=ospite&&v.gratis_ospiti===false,dp=EN.dom.percorsi||[];
  const miei=mio?new Set([...(Array.isArray(EN.solo)?EN.solo:[]),...EN.perc]):new Set();
  const aperte=niente?[]:[...new Set([...(v.gratis||[]),...(nuovo?dp.filter(g=>miei.has(g)):[])])];
  const come=niente?[]:nuovo?(v.come_dextera||[]):dp;
  const vetrina=v.vetrina&&(!ospite||v.vetrina_ospiti)?(v.vetrina_percorsi||[]):[];
  return {aperte,come,vetrina,testi:v.testi&&typeof v.testi==='object'?v.testi:{}};}
 if(!mio)return null;
 const val=EN.enti.filter(e=>e.valido!==false);
 const aperte=Array.isArray(EN.solo)?EN.solo:[...new Set(val.flatMap(e=>[...(e.percorsi||[]),...(vistaDi(e).gratis||[])]))];
 const vetrina=EN.vetr.length?EN.vetr:[...new Set(val.flatMap(e=>vistaDi(e).vetrina_percorsi||[]))];
 // v0.195.0: posizione e descrizione decise dall'ente (con più enti vince il primo che ne dà una)
 const testi={};for(const e of val)for(const [g,t] of Object.entries(vistaDi(e).testi||{}))if(!testi[g])testi[g]=t;
 return aperte.length||vetrina.length?{aperte,come:[],vetrina,testi}:null;
}
// galassie da offrire (null = nessun filtro): quelle aperte della vista dell'ente
/**
 * @returns {string[]|null} unione di aperte e come di vistaEnte(); null = nessun filtro.
 */
export const galassieEnte=()=>{const V=vistaEnte();return V?[...V.aperte,...V.come]:null;};

/**
 * Agganci passati da main.js con startEnti/setEntiRedraw: cambiato (galassie offerte cambiate), entrato(dati dell'ente),
 * redraw (ridisegno), percorso() (id della galassia aperta o null).
 */
let H={cambiato:()=>{},entrato:()=>{},redraw:()=>{},percorso:()=>null};
// marchio da mostrare (vedi in testa); lo disegna js/marchio.js
const conM=e=>e&&e.marchio&&e.valido!==false;
/**
 * Marchio da mostrare: dominio dell'ente, poi l'ente della galassia aperta (o il primo ente se non c'è galassia), poi quello del link in attesa.
 * @returns {Object|null} oggetto marchio dell'ente (disegnato da js/marchio.js) o null = Dextera.
 */
export function marchio(){
 if(EN.dom?.marchio)return EN.dom.marchio;
 const p=H.percorso();
 // p null = galassia non ancora scelta: il marchio del primo ente (si è arrivati per l'ente)
 const e=p?EN.enti.find(x=>conM(x)&&(x.percorsi||[]).includes(p)):EN.enti.find(conM);
 if(e)return e.marchio;
 return EN.pend&&EN.info?.marchio||null;
}
/* v0.190.0: l'ente per le battute di DEX (varianti per ente): quello del dominio su cui si apre l'app; sull'indirizzo generale l'ente
   valido dell'iscritto a cui appartiene la galassia aperta (come il marchio). '' = nessuno. */
/**
 * @returns {string} id dell'ente attivo per le varianti di DEX e i badge dell'ente ('' = nessuno).
 */
export function enteAttivo(){
 if(EN.dom?.id)return EN.dom.id;
 const p=H.percorso();if(!p||!uid()||EN.uid!==uid())return '';
 const e=EN.enti.find(x=>x&&x.valido!==false&&(x.percorsi||[]).includes(p));return e?String(e.id||''):'';
}
/**
 * Applica il marchio corrente chiamando window.dexMarchio (definita da js/marchio.js); errori ignorati.
 * @returns {void}
 */
export function aggiornaMarchio(){try{window.dexMarchio?.(marchio());}catch(e){}}
// dominio proprio dell'ente: tutto ciò che non è github.io, locale o un indirizzo IP
const HOST=location.hostname.toLowerCase();
const PROPRIO=/\.[a-z]{2,}$/.test(HOST)&&!/(^|\.)github\.io$|^localhost$|\.localhost$|\.test$/.test(HOST);
/**
 * Chiama una RPC di Supabase con la sola chiave pubblica (senza sessione), via fetch su /rest/v1/rpc/<fn>.
 * @param {string} fn nome della funzione RPC.
 * @param {Object} body argomenti JSON.
 * @returns {Promise<Response>}
 */
const anon=(fn,body)=>fetch(SUPABASE_URL+'/rest/v1/rpc/'+fn,{method:'POST',headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+SUPABASE_KEY,'Content-Type':'application/json'},body:JSON.stringify(body)});
/**
 * Sul dominio proprio di un ente (PROPRIO) chiede al server di quale ente è (RPC anonima dextera_ente_dominio con p_host).
 * Effetti: EN.dom, salvataggio in «dextera-enti», avvisa() (può chiamare H.cambiato), aggiornaMarchio(), H.redraw(). Errori ignorati.
 * @returns {Promise<void>}
 */
async function dominio(){
 if(!PROPRIO||!configured||!online())return;
 try{const r=await anon('dextera_ente_dominio',{p_host:HOST});if(!r.ok)return;const d=await r.json();
  EN.dom=d&&d.id?{id:String(d.id),nome:String(d.nome||''),percorsi:Array.isArray(d.percorsi)?d.percorsi:[],marchio:d.marchio||null,vista:d.vista&&typeof d.vista==='object'?d.vista:null}:null;store();
  avvisa(); // le galassie offerte dipendono dal dominio (galassieEnte)
  aggiornaMarchio();H.redraw();
 }catch(e){}
}
/**
 * @param {Function} f funzione di ridisegno chiamata quando cambiano i dati degli enti.
 */
export const setEntiRedraw=f=>{H.redraw=f;};
const sig=()=>JSON.stringify([EN.uid,EN.perc,EN.tutti]);
// galassie offerte a chi è collegato ora: cambiano anche quando l'accesso arriva dopo i dati salvati (avvio offline) o col dominio
const eff=()=>JSON.stringify([!!uid()&&EN.uid===uid(),EN.tutti,EN.perc,vistaEnte()]);
let ult=null;
/**
 * Chiama H.cambiato() se le galassie offerte (eff()) sono cambiate dall'ultima volta; ricorda lo stato in ult.
 */
const avvisa=()=>{const e=eff();if(ult!==null&&e!==ult)H.cambiato();ult=e;};

/**
 * Legge dal server le galassie e gli enti dell'utente (RPC dextera_miei_percorsi), al massimo ogni 10 minuti salvo force o cambio di account.
 * Senza utente svuota EN solo se non c'è un account in attesa (lastAccount/hasSession). Con errore segna EN.missing (funzione assente).
 * Effetti: EN e «dextera-enti», extra(u) (badge e informative), H.cambiato() se cambiano le galassie, aggiornaMarchio(), H.redraw().
 * @param {boolean} [force] rilegge anche se i dati sono recenti.
 * @returns {Promise<void>}
 */
export async function loadEnti(force){
 if(!configured)return;
 const u=uid(),prima=sig();
 // senza utente si svuota solo se non c'è un account in attesa: all'avvio l'accesso può arrivare dopo (il marchio non deve sparire per un attimo)
 if(!u){if(!lastAccount()&&!hasSession()&&(EN.uid!==null||EN.perc.length||EN.enti.length)){EN.uid=null;EN.perc=[];EN.tutti=false;EN.solo=null;EN.vetr=[];EN.enti=[];EN.t=0;EN.badge=[];EN.priv={};store();}}
 else if(online()&&A.sb&&(force||EN.uid!==u||Date.now()-EN.t>600000)){
  const {data,error}=await A.sb.rpc('dextera_miei_percorsi');
  if(uid()!==u)return;
  if(error){EN.missing=missing(error);if(EN.uid!==u){EN.uid=u;EN.perc=[];EN.tutti=false;EN.solo=null;EN.vetr=[];EN.enti=[];EN.t=0;EN.badge=[];EN.priv={};}}
  else{EN.missing=false;EN.uid=u;EN.perc=Array.isArray(data?.percorsi)?data.percorsi:[];EN.tutti=!!data?.tutti;EN.solo=Array.isArray(data?.solo)?data.solo:null;EN.vetr=Array.isArray(data?.vetrina)?data.vetrina:[];EN.enti=Array.isArray(data?.enti)?data.enti:[];EN.t=Date.now();}
  store();
  extra(u);
 }
 if(sig()!==prima)H.cambiato();else avvisa();ult=eff();
 aggiornaMarchio();
 H.redraw();
}
/* ---------- v0.200.0: badge degli enti e informativa dell'ente ---------- */
// non blocca l'avvio: badge degli enti (per il profilo) e informative da leggere; col server di prima non fa nulla
/**
 * Dopo loadEnti: badge degli enti (RPC dextera_miei_badge_ente → EN.badge, evento window «dextera-ebadge») e informative di ogni ente
 * valido (RPC dextera_ente_privacy → EN.priv); apre da sola la prima informativa da leggere (apriPrivacy con obbligo).
 * Si ferma se nel frattempo cambia l'utente. Effetti: «dextera-enti», H.redraw().
 * @param {string} u id dell'utente per cui si legge.
 * @returns {Promise<void>}
 */
async function extra(u){
 if(!A.sb||!online())return;
 try{const {data,error}=await A.sb.rpc('dextera_miei_badge_ente');
  if(uid()!==u)return;
  if(!error){EN.badge=Array.isArray(data)?data:[];store();H.redraw();try{dispatchEvent(new Event('dextera-ebadge'));}catch(e){}}}catch(e){}
 const val=EN.enti.filter(e=>e&&e.valido!==false),priv={};
 for(const e of val){try{const {data,error}=await A.sb.rpc('dextera_ente_privacy',{p_ente:e.id});if(error){if(missing(error))return;continue;}
  if(data)priv[e.id]={nome:String(data.nome||e.nome||''),testo:data.testo||'',il:data.il||null,letta:data.letta_il||null};}catch(e){}}
 if(uid()!==u)return;
 EN.priv=priv;store();H.redraw();
 const da=val.find(e=>daLeggere(e.id));if(da)apriPrivacy(da.id,true);
}
// l'informativa dell'ente va letta (c'è un testo e non è stata letta dopo l'ultima modifica)?
/**
 * @param {string} id id dell'ente.
 * @returns {boolean} true se c'è un testo dell'informativa mai letto o letto prima dell'ultima modifica.
 */
export const daLeggere=id=>{const p=EN.priv[id];return !!(p&&p.testo&&(!p.letta||(p.il&&p.letta<p.il)));};
let pdlg=null,popener=null;const vista=new Set();
/**
 * Mostra l'informativa privacy dell'ente in un <dialog> modale (creato una volta e riusato; al close il fuoco torna su chi l'ha aperto).
 * «Ho letto l'informativa» chiama la RPC dextera_ente_privacy_letta, aggiorna EN.priv[id].letta, salva «dextera-enti» e ridisegna.
 * @param {string} id id dell'ente (in EN.priv).
 * @param {boolean} [obbligo] apertura automatica: una sola volta per sessione per versione (id|data) del testo.
 * @returns {void}
 */
export function apriPrivacy(id,obbligo){
 const p=EN.priv[id];if(!p||!p.testo)return;
 if(obbligo){const k=id+'|'+p.il;if(vista.has(k))return;vista.add(k);}
 if(!pdlg){pdlg=document.createElement('dialog');pdlg.className='acqdlg';pdlg.setAttribute('aria-labelledby','epv-t');document.body.appendChild(pdlg);
  pdlg.addEventListener('close',()=>{try{popener&&popener.focus();}catch(e){}});
  pdlg.addEventListener('click',async e=>{const b=e.target.closest('[data-epv]');if(!b)return;
   if(b.dataset.epv==='no'){pdlg.close();return;}
   const er=pdlg.querySelector('.acqerr');b.disabled=true;
   try{const {data,error}=await A.sb.rpc('dextera_ente_privacy_letta',{p_ente:b.dataset.id});
    if(error)throw error;const q=EN.priv[b.dataset.id];if(q){q.letta=data||new Date().toISOString();store();}pdlg.close();H.redraw();}
   catch(x){b.disabled=false;er.textContent=online()?'Non riuscito: riprova tra poco.':'Serve la connessione.';er.hidden=false;}});}
 popener=document.activeElement;
 const leggi=daLeggere(id);
 pdlg.innerHTML=`<div class="acqbox"><h2 id="epv-t">🔒 Informativa privacy · ${esc(p.nome)}</h2>
  ${leggi?`<p class="small">${esc(p.nome)} è il titolare dei dati che tratta come tuo ente di formazione. Leggi la sua informativa.</p>`:''}
  <div class="eprivt" tabindex="0">${esc(p.testo)}</div>
  <p class="small mut">${p.il?'Aggiornata il '+new Date(p.il).toLocaleDateString('it',{day:'numeric',month:'long',year:'numeric'})+'. ':''}${p.letta&&!leggi?'L\'hai letta il '+new Date(p.letta).toLocaleDateString('it',{day:'numeric',month:'long',year:'numeric'})+'.':''}</p>
  <p class="acqerr" role="alert" hidden></p>
  <div class="acqrow">${leggi&&A.sb?`<button class="btn acc" data-epv="si" data-id="${esc(id)}">Ho letto l'informativa</button><button class="btn alt" data-epv="no">Più tardi</button>`:'<button class="btn alt" data-epv="no">Chiudi</button>'}</div></div>`;
 pdlg.showModal();
}

// nome dell'ente del link, anche senza account (per dire «accedi per entrare in …»)
/**
 * Senza account, legge nome, galassie e marchio dell'ente del link in attesa (RPC anonima dextera_ente_info con p_codice).
 * Codice non più valido: EN.err e EN.pend tolto. Effetti: «dextera-enti», aggiornaMarchio(), H.redraw().
 * @returns {Promise<void>}
 */
async function infoLink(){
 if(!EN.pend||EN.info||!configured||!online())return;
 try{const r=await anon('dextera_ente_info',{p_codice:EN.pend});
  if(!r.ok)return;const d=await r.json();
  if(d&&d.nome){EN.info={nome:String(d.nome),percorsi:Array.isArray(d.percorsi)?d.percorsi:[],marchio:d.marchio||null};store();aggiornaMarchio();H.redraw();}
  else{EN.err='Il link d\'ingresso non vale più: chiedi all\'ente il codice nuovo.';EN.pend=null;store();H.redraw();}
 }catch(e){}
}
/**
 * Messaggi per gli hint del server di dextera_ente_entra.
 * @type {Object<string,string>}
 */
const ERR={dextera_codice:'Codice non trovato: controlla con il tuo ente.',dextera_ente_scaduto:'Il contratto dell\'ente non è attivo: chiedi all\'ente.',
 dextera_ente_pieno:'I posti dell\'ente sono finiti: chiedi all\'ente di liberarne uno.',dextera_max_enti:'Sei già in 10 enti: esci da uno per entrare in un altro.'};
/**
 * Entra in un ente con il codice (RPC dextera_ente_entra). Senza account il codice resta in attesa (EN.pend) finché si accede.
 * Effetti: EN.err/msg/busy, «dextera-enti», loadEnti(true), H.entrato(dati), H.redraw().
 * @param {string} code codice dell'ente (normalizzato: 8 caratteri A-Z0-9).
 * @returns {Promise<Object|null>} dati dell'ente ({id, nome, percorsi}) o null se non riuscito.
 */
export async function entraEnte(code){
 code=norm(code);EN.err='';EN.msg='';
 if(code.length!==8){EN.err='Il codice ha 8 caratteri (lettere e numeri).';H.redraw();return null;}
 if(!A.user||!A.sb){EN.pend=code;store();EN.err='Accedi con il tuo account per entrare nell\'ente.';H.redraw();return null;}
 if(!online()){EN.err='Serve la connessione.';H.redraw();return null;}
 EN.busy=true;H.redraw();
 const {data,error}=await A.sb.rpc('dextera_ente_entra',{p_codice:code});
 EN.busy=false;
 if(error){EN.err=ERR[error.hint]||(missing(error)?'Gli enti non sono ancora attivi sul server.':'Non riuscito: riprova tra poco.');
  if(error.hint in ERR||missing(error)){EN.pend=null;EN.info=null;store();}H.redraw();return null;}
 EN.pend=null;EN.info=null;EN.msg='Sei nell\'ente «'+(data?.nome||'')+'».';store();
 await loadEnti(true);
 H.entrato(data||{});
 return data;
}
/**
 * Esce da un ente (RPC dextera_ente_esci), poi rilegge con loadEnti(true). Imposta EN.err o EN.msg.
 * @param {string} id id dell'ente.
 * @returns {Promise<void>}
 */
export async function esciEnte(id){
 if(!online()||!A.sb){EN.err='Serve la connessione.';H.redraw();return;}
 const {error}=await A.sb.rpc('dextera_ente_esci',{p_ente:id});
 EN.err=error?'Non riuscito: riprova tra poco.':'';EN.msg=error?'':'Sei uscito dall\'ente.';
 await loadEnti(true);
}
// main.js: cambiato = i percorsi riservati visibili sono cambiati; entrato({id, nome, percorsi}) = appena entrati in un ente
/**
 * Avvio del modulo: registra gli agganci, ascolta i cambi di account (addAccountListener) e l'evento window «online», chiede il dominio,
 * carica gli enti ed entra nell'ente del link in attesa se c'è un utente (altrimenti legge le info del link).
 * @param {{cambiato?:Function, entrato?:Function, redraw?:Function, percorso?:Function}} h agganci di main.js.
 * @returns {boolean} true se l'app è stata aperta con un link d'ingresso ?ente= valido.
 */
export function startEnti(h){
 H={...H,...h};ult=eff();
 let u0=uid();
 addAccountListener(()=>{const u=uid();if(u!==u0){u0=u;loadEnti(true).then(()=>{if(u&&EN.pend)entraEnte(EN.pend);});}});
 addEventListener('online',()=>{loadEnti();infoLink();dominio();if(uid()&&EN.pend)entraEnte(EN.pend);});
 aggiornaMarchio();dominio();
 loadEnti().then(()=>{if(uid()&&EN.pend)entraEnte(EN.pend);else infoLink();});
 return !!EN.link;
}
/**
 * @returns {boolean} la sezione Enti delle Impostazioni si mostra solo con il server configurato.
 */
export const entiVisible=()=>configured;
/**
 * HTML della sezione «Enti» delle Impostazioni: invito ad accedere (con il link in attesa), elenco degli enti con informativa e uscita,
 * modulo del codice e messaggio di stato (aria-live). Testi passati da esc().
 * @returns {string} HTML.
 */
export function entiHtml(){
 if(!A.user){
  const p=EN.pend?`<p>🔗 ${EN.info?.nome?`Hai aperto il link d'ingresso di <b>${esc(EN.info.nome)}</b>.`:'Hai aperto il link d\'ingresso di un ente.'} Accedi o registrati: entri nell'ente da solo.</p>`:'';
  return p+'<p class="mut">Accedi con il tuo account per entrare nell\'ente (scuola, accademia, azienda) che ti ha dato il codice.</p>'+(EN.err?`<p class="mut">⚠️ ${esc(EN.err)}</p>`:'');
 }
 if(EN.missing)return '<p class="mut">Gli enti non sono ancora attivi sul server.</p>';
 const rows=EN.enti.map(e=>`<li class="clrow"><div><b>${esc(e.nome)}</b><small class="mut">${e.valido?'':'Contratto non attivo · '}${(e.percorsi||[]).length} ${(e.percorsi||[]).length===1?'galassia':'galassie'}</small></div>
  <span>${EN.priv[e.id]?.testo?`<button type="button" class="chip" data-set="en-priv" data-id="${esc(e.id)}" aria-label="Informativa privacy di ${esc(e.nome)}">${daLeggere(e.id)?'🔴 ':''}Informativa</button> `:''}<button type="button" class="chip" data-set="en-esci" data-id="${esc(e.id)}" aria-label="Esci dall'ente ${esc(e.nome)}">Esci</button></span></li>`).join('');
 return `<p class="mut">Con il codice del tuo ente trovi in «Cosa studi?» le galassie che ha preparato per te. Sei uno studente dell'ente: il suo referente vede la tua scheda (nome utente, email, dati personali se li hai messi, XP, progressi, partite e badge) e può toglierti dall'ente; gli altri collaboratori dell'ente vedono nome utente, XP e ultima attività. Ogni ente ha la sua informativa privacy.</p>
  ${rows?`<ul class="cllist">${rows}</ul>`:'<p class="mut">Non sei in nessun ente.</p>'}
  <form class="clform" data-set="en-form"><label for="en-cod">Codice dell'ente</label><div class="clin"><input id="en-cod" name="cod" autocomplete="off" autocapitalize="characters" maxlength="10" inputmode="text" placeholder="ES. K7QW3MZP" value="${esc(EN.pend||'')}"><button type="submit" class="btn"${EN.busy?' disabled':''}>Entra</button></div></form>
  <p class="mut" role="status" aria-live="polite">${EN.err?'⚠️ '+esc(EN.err):EN.msg?'✅ '+esc(EN.msg):''}</p>`;
}
