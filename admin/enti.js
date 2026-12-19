/* Enti (v0.176.0, file supabase/migrations/20270104090000_dextera_enti.sql; scelte dell'autore in docs/universo.md).
   Sezione «🏢 Enti» del menu (Persone) per amministratori e segreteria: elenco degli enti (clienti: Accademia delle Terapie Manuali, ABA2020…),
   «＋ Nuovo ente» (id, nome, galassie comprate, posti, periodo del contratto, nota interna) e la scheda di un ente: codice di 8 caratteri e link
   d'ingresso dell'app (…/dextera/?ente=<codice>, con il QR da stampare), posti usati, persone dell'ente nel gestionale (referente: vede, toglie un
   membro, cambia il codice; collaboratore: solo vede), membri (nome utente, nome e cognome dell'anagrafica, mai l'email), classi e offerte
   collegate, iscrizioni alle offerte dell'ente, CSV dei membri.
   Le persone dello staff di un ente che non sono amministratori entrano nel gestionale con la sola voce «🏢 Il mio ente» (V.enteStaff).
   La galassia si segna «riservata» in 🌌 Universo (prima della v0.193.0 in Struttura): si offre in «Cosa studi?» solo a chi la vede (membri dell'ente, classi, iscrizioni).
   v0.177.0 (rilascio 2, file 20270106090000_dextera_enti_marchio.sql): nella scheda, per amministratori e segreteria, «🎨 Marchio e dominio»
   (nome dell'app, logo, colore, dominio proprio come dextera.atm.it) e «🧾 Intestazione e incassi» (intestazione di ricevute e attestati,
   sigla della numerazione, «incassa l'ente»); se l'ente incassa, «💶 Pagamenti» con le rate delle sue offerte: il referente registra i
   pagamenti e scarica le ricevute. */
import {loadEnteCasate,enteCasateHtml} from './casate.js';
import {loadSub,studentiHtml,badgeHtml,privacyHtml,aggiungiHtml} from './studenti.js';
import {qr} from '../js/qr.js';
import {loadOfferta,offertaHtml,offertaManca,offertaClick,offertaSubmit} from './offerta.js';
import {scaricaRicevuta,euro,METODI} from '../js/ricevuta.js';
import {inCestino,archivioHtml,loadArchivio} from './archivio.js'; // v0.204.0: le voci nel cestino non si elencano
import {initCruscotto,loadCruscotto,cruscottoHtml} from './ente-cruscotto.js'; // v0.210.0
import {loadStruttura,strutturaHtml} from './struttura.js'; // v0.211.0: Struttura delle galassie dell'ente
import {loadStudia,studiaHtml} from './studia.js'; // v0.212.0: Studia delle galassie dell'ente
import {stripeHtml,enteProdottiHtml} from './prodotti.js'; // v0.215.0: Stripe dell'ente e prodotti dell'ente
import {venditeHtml} from './vendite.js'; // v0.217.0: 🎓 Offerte dell'ente
import {ngHtml} from './negozio.js'; // v0.270.0: vetrina nascosta nel pannello delle galassie
import {nascosteDi} from './permessi.js'; // v0.208.0: voci tolte dal super amministratore
import {initRuoli,puo,funz,contrattoHtml,staffHtml,classiHtml,loadClassiEnte,ruoliClick,ruoliChange,ruoliSubmit,RUOLI} from './enti-ruoli.js'; // v0.205.0: rilascio D
export const SQL_MARCHIO='supabase/migrations/20270106090000_dextera_enti_marchio.sql';
export const SQL_ENTI='supabase/migrations/20270104090000_dextera_enti.sql';
export const SQL_APP='supabase/migrations/20270114090000_dextera_enti_app.sql';
export const SQL_AVVIO='supabase/migrations/20270116090000_dextera_enti_avvio.sql';
export const SQL_ACCESSO='supabase/migrations/20270115090000_dextera_enti_accesso.sql';
export const SQL_VETRINA='supabase/migrations/20270118090000_dextera_enti_vetrina.sql';
let H=null; // {V, $, esc, day, dt, status, say, errText, render, N, loadUser}
/**
 * Collega il modulo al gestionale: riceve gli aiuti di admin/admin.js e li passa a enti-ruoli.js e ente-cruscotto.js.
 * @param {object} h {V, $, esc, day, dt, status, say, errText, render, N, loadUser}.
 * @returns {void}
 */
export const initEnti=h=>{H=h;initRuoli(h,{E,pn,errT});initCruscotto(h,{pn});};
/**
 * @param {*} e Errore di una RPC.
 * @returns {boolean} true se la funzione non c'è sul server (file SQL non applicato: PGRST202 o schema cache).
 */
const missing=e=>/PGRST202|Could not find the function|schema cache/i.test(((e&&e.message)||'')+' '+((e&&e.code)||''));
const HINT={dextera_ente_id:'Id non valido: da 2 a 30 caratteri tra lettere minuscole, numeri e trattini (per esempio «atm» o «aba2020»).',
 dextera_ente_doppio:'Esiste già un ente con questo id.',
 dextera_ente_dati:'Dati non validi: controlla colore, logo (PNG, JPEG o WebP), dominio (es. dextera.atm.it, senza https://), sigla (da 2 a 10 lettere maiuscole o cifre). Per «incassa l\'ente» servono intestazione e sigla.',
 dextera_ente_doppio_dato:'Sigla o dominio già usati da un altro ente.',dextera_ente_sigla:'La sigla non si cambia più: ci sono già ricevute con questa numerazione.',
 dextera_metodo:'Scegli come ha pagato.',dextera_data:'Data non valida (non nel futuro).',dextera_pagata:'Questa rata risulta già pagata: ricarica.',
 dextera_stato:'L\'iscrizione non è attiva.',dextera_trovata:'Rata non trovata: ricarica.',dextera_ente:'Dati dell\'ente non validi: controlla nome, posti (da 1 a 100000) e date (la fine non prima dell\'inizio).'};
/**
 * @param {*} e Errore di una RPC del marchio, dell'intestazione o dei pagamenti dell'ente.
 * @returns {string} «Manca il file» del marchio (SQL_MARCHIO) oppure errT(e).
 */
const errM=e=>missing(e)?'Sul server manca il file '+SQL_MARCHIO+': l\'autore deve applicarlo dallo SQL Editor (dopo aver pubblicato l\'app 0.177.0).':errT(e);
/**
 * @param {*} e Errore di una RPC degli enti.
 * @returns {string} Testo di HINT per l'hint dextera_*, «manca il file» SQL_ENTI, oppure H.errText(e).
 */
const errT=e=>HINT[e?.hint]||(missing(e)?'Sul server manca il file '+SQL_ENTI+': l\'autore deve applicarlo dallo SQL Editor di Supabase (dopo aver pubblicato l\'app 0.176.0).':H.errText(e));
const e_=s=>H.esc(s);
/**
 * Stato della sezione Enti in H.V.en, creato vuoto alla prima chiamata.
 * @returns {object} {list, classi, offerte, open, det, edit, find, err, missing, sub, …} (più logo, logoS, mdraft, app, ad, vista, paga della scheda aperta).
 */
const E=()=>H.V.en||(H.V.en={list:null,classi:[],offerte:[],open:null,det:null,edit:null,find:null,err:'',missing:false,sub:'gen'});
const pn=id=>H.V.percorsi?.[id]||id;
// persona dello staff: nome utente, nome e cognome o (solo per amministratori e segreteria) email
const chi=s=>s.nome||s.email||'(senza nome utente)';
// link d'ingresso: la cartella dell'app accanto a /admin/
/**
 * @param {string} c Codice dell'ente.
 * @returns {string} Indirizzo assoluto …/?ente=<codice> dell'app.
 */
export const linkEnte=c=>new URL('../?ente='+encodeURIComponent(c),location.href).href;
/**
 * @param {string} text Testo da codificare (il link d'ingresso).
 * @returns {string} SVG 160×160 del QR con aria-label.
 * @throws {Error} Se js/qr.js non riesce a codificare (il chiamante lo intercetta).
 */
function qrSvg(text){
 const m=qr(text),n=m.length,q=4,w=n+2*q;let d='';
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(m[y][x])d+=`M${x+q} ${y+q}h1v1h-1z`;
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${w}" width="160" height="160" shape-rendering="crispEdges" role="img" aria-label="Codice QR del link d'ingresso"><rect width="${w}" height="${w}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}

/* ---------- dati ---------- */
/**
 * Legge l'elenco degli enti. Per lo staff dell'ente (non amministratore né segreteria) l'elenco è V.enteStaff e, con un solo ente, lo apre.
 * Per amministratori e segreteria la RPC dextera_admin_enti dà enti, classi e offerte.
 * @returns {Promise<void>}
 * Effetti: E().list, classi, offerte, err, missing; H.render().
 */
export async function loadEnti(){
 const en=E(),V=H.V;
 if(V.enteStaff&&!V.segrOrAdmin){en.list=V.enteStaff.map(x=>({id:x.id,nome:x.nome,ruolo:x.ruolo}));if(!en.open&&en.list.length===1)await openEnte(en.list[0].id);H.render();return;}
 const {data,error}=await V.sb.rpc('dextera_admin_enti');
 if(error){en.missing=missing(error);en.err=errT(error);en.list=[];H.render();return;}
 en.err='';en.missing=false;en.list=data?.enti||[];en.classi=data?.classi||[];en.offerte=data?.offerte||[];
 H.render();
}
/**
 * Apre la scheda di un ente: RPC dextera_ente_scheda e offerta (loadOfferta); per amministratori e segreteria anche dextera_admin_ente_app e
 * dextera_admin_ente_vista. Poi carica i dati della parte aperta (casate, studenti, badge, archivio, classi, cruscotto, Struttura, Studia).
 * Una risposta arrivata dopo l'apertura di un altro ente si scarta.
 * @param {string} id Id dell'ente.
 * @param {string} [sub] Parte della scheda da aprire; senza, 'gen' per lo staff dell'ente e 'dati' per gli altri (se cambia ente).
 * @returns {Promise<void>}
 * Effetti: azzera le bozze della scheda in E() (logo, mdraft, ad, paga…) e H.V.eofEdit; aggiorna posti e stato dell'ente nell'elenco; H.render().
 */
export async function openEnte(id,sub){
 const en=E();if(sub||en.open!==id)en.sub=sub||(solo()?'gen':'dati');en.open=id;en.det=null;en.find=null;en.logo=undefined;en.logoS=undefined;en.mdraft=null;en.paga=null;en.app=null;en.ad=null;en.vista=null;H.render();
 H.V.eofEdit=null;
 const [{data,error},,ap,vi]=await Promise.all([H.V.sb.rpc('dextera_ente_scheda',{p_ente:id}),loadOfferta(id),
  H.V.segrOrAdmin?H.V.sb.rpc('dextera_admin_ente_app',{p_ente:id}):Promise.resolve({data:null,error:null}),
  H.V.segrOrAdmin?H.V.sb.rpc('dextera_admin_ente_vista',{p_ente:id}):Promise.resolve({data:null,error:null})]);
 if(en.open!==id)return;
 en.det=error?{err:errT(error)}:data;
 if(en.sub==='cas'&&!error)loadEnteCasate(id);
 if((en.sub==='stud'||en.sub==='badge')&&!error){loadSub(id,en.sub);if(en.sub==='stud')loadEnteCasate(id);}
 if(en.sub==='arc'&&!error)loadArchivio(id); // v0.204.0
 if(en.sub==='cls'&&!error)loadClassiEnte(id); // v0.205.0
 if(en.sub==='gen'&&!error)loadCruscotto(id); // v0.210.0
 if(en.sub==='str'&&!error)loadStrEnte(id); // v0.211.0
 if(en.sub==='stu'&&!error)loadStuEnte(id); // v0.212.0
 if(en.sub==='vista'&&!error&&solo()&&puo(data,'contenuti'))loadStrEnte(id); // v0.211.1: l'Universo sa quali galassie sono dell'ente
 // v0.192.0: galassie gratuite e vetrina
 en.vista=vi.error?{err:missing(vi.error)?'Sul server manca il file '+SQL_VETRINA+': l\'autore deve applicarlo dallo SQL Editor (dopo aver pubblicato l\'app 0.192.0).':errT(vi.error)}:(vi.data||{});
 en.app=ap.error?{err:missing(ap.error)?'Sul server manca il file '+SQL_APP+': l\'autore deve applicarlo dallo SQL Editor (dopo aver pubblicato l\'app 0.184.0).':errT(ap.error)}:(ap.data||{});
 // l'elenco si legge una volta: i posti usati e lo stato li aggiorna la scheda appena letta (qualcuno può essere entrato dall'app)
 const x=!error&&data&&en.list?.find(e=>e.id===id);if(x&&x.usati!=null)Object.assign(x,{usati:data.usati,posti:data.posti,valido:data.valido,archiviato:data.archiviato});
 H.render();
}
// gli enti di cui chi entra è nello staff (dal rilascio D anche amministrazione, LDM, docente): [] se il file SQL non c'è
/**
 * @param {object} sb Client Supabase.
 * @returns {Promise<Array<{id:string,nome:string,ruolo:string}>>} Risposta della RPC dextera_enti_staff_miei, [] in caso di errore.
 */
export async function entiStaffMiei(sb){
 const {data,error}=await sb.rpc('dextera_enti_staff_miei');
 return error||!Array.isArray(data)?[]:data;
}

/* ---------- disegno ---------- */
/**
 * @returns {boolean} true per chi lavora nell'ente senza essere amministratore o segreteria (vista con il menu dell'ente).
 */
const solo=()=>!!H.V.enteStaff&&!H.V.segrOrAdmin;
/* v0.207.0 (scelte dell'autore del 16/12/2026): un solo elenco delle sezioni dell'ente, per ruolo e funzioni del contratto. Per chi lavora
   nell'ente le sezioni sono le voci del menu a sinistra (enteMenu); per amministratori e segreteria le linguette della scheda.
   Referente: tutto tranne il marchio; amministrazione: persone, studenti, privacy, incassi; LDM: classi, casate, badge, archivio, cosa si vede;
   collaboratore: panoramica e studenti in sola lettura. Il server controlla comunque ogni funzione (private.ente_puo). */
// v0.211.1: sel = galassia da aprire in Struttura (dai pulsanti dell'Universo dell'ente)
// v0.212.0: Studia dell'ente (con la Struttura dell'ente per i nomi e le materie delle galassie)
/**
 * Apre Studia per le galassie dell'ente (H.V.stEnte) e, se manca, la Struttura dell'ente per nomi e materie.
 * @param {string} id Id dell'ente.
 * @returns {void}
 */
function loadStuEnte(id){const V=H.V;if(V.stEnte!==id){V.stEnte=id;V.st=null;}loadStudia();if(V.sxEnte!==id||!V.sx)loadStrEnte(id);}
/**
 * Carica la Struttura in modalità ente (H.V.sxEnte), facoltativamente con una galassia scelta (H.V.sxSel).
 * @param {string} id Id dell'ente.
 * @param {string} [sel] Galassia da aprire.
 * @returns {void}
 */
function loadStrEnte(id,sel){const V=H.V;if(V.sxEnte!==id){V.sxEnte=id;V.sx=null;}if(sel){V.sxSel=sel;if(V.sx&&!V.sx.err){V.sx.sel=sel;V.sx.edit=null;}}loadStruttura();}
/* v0.261.0 (chiesto dall'autore: «quella serie di etichette è brutta»): le parti della scheda dell'ente in quattro gruppi con il
   titolo, come piccole linguette senza emoji, invece di 14 pulsanti con l'icona su tre righe irregolari */
const GRUPPI_SUB=[['Ente',['dati','gen','vista','marchio']],['Persone',['pers','stud','cls','cas','badge','priv']],['Vendite',['soldi','prod','vend']],['Contenuti',['str','stu','arc']]];
/**
 * @param {Array<[string,string]>} SUB Parti della scheda permesse [chiave, titolo].
 * @param {string} sub Parte aperta.
 * @returns {string} HTML delle linguette raggruppate (GRUPPI_SUB più «Altro»), con aria-pressed sulla parte aperta.
 */
function gruppiSub(SUB,sub){
 const by=new Map(SUB),usati=new Set(),esc=e_;
 const riga=(t,L)=>{const x=L.filter(k=>by.has(k));x.forEach(k=>usati.add(k));return x.length?`<div class="esg" role="group" aria-label="${esc(t)}"><span class="esgt" aria-hidden="true">${esc(t)}</span><span class="esgb">${x.map(k=>`<button type="button" data-a="esub" data-v="${k}" aria-pressed="${sub===k}">${esc(by.get(k))}</button>`).join('')}</span></div>`:'';};
 const righe=GRUPPI_SUB.map(([t,L])=>riga(t,L)).join('')+riga('Altro',SUB.map(x=>x[0]).filter(k=>!usati.has(k)));
 return `<nav class="esubs" aria-label="Parti della scheda dell'ente">${righe}</nav>`;
}
/**
 * Parti della scheda dell'ente che chi guarda può aprire, per ruolo (mio_ruolo), permessi (puo) e voci nascoste dal super amministratore.
 * @param {object} d Scheda dell'ente (dextera_ente_scheda).
 * @returns {Array<[string,string,string]>} [chiave, icona, titolo].
 */
export function sezioniEnte(d){
 const adm=d?.mio_ruolo==='admin',ref=adm||d?.mio_ruolo==='referente',P=p=>puo(d,p),N=solo()?nascosteDi(H.V,d?.mio_ruolo):[];
  // v0.210.0: «gen» è il cruscotto (Panoramica); i dati dell'ente (codice, link, contratto) sono «dati»
 // v0.211.0: per lo staff dell'ente, subito dopo la Panoramica, 🌌 Universo (a chi si offrono le galassie) e 🧭 Struttura (le galassie dell'ente)
 const S1=solo();
 return [...(S1?[]:[['dati','🏢','Ente e contratto']]),['gen','📊',S1?'Panoramica':'Cruscotto'],...(S1&&(ref||P('offerta'))?[['vista','🌌','Universo']]:[]),...(S1&&P('contenuti')?[['str','🧭','Struttura'],['stu','📚','Studia']]:[]),
  ...(ref||P('studenti')?[['pers','👥','Persone e staff']]:[]),
  ...(P('leggi_studenti')?[['stud','📋','Studenti']]:[]),...(P('classi')?[['cls','🏫','Classi']]:[]),...(P('casate')?[['cas','✨','Casate']]:[]),
  ...(P('badge')?[['badge','🏅','Badge']]:[]),...(ref||P('studenti')?[['priv','🔒','Privacy']]:[]),...(P('contenuti')?[['arc','🗄','Archivio']]:[]),
  ...(!S1&&(ref||P('offerta'))?[['vista','🌐','Cosa si vede']]:[]),...(adm?[['marchio','🎨','Marchio e app']]:[]),...(adm||d?.incassa&&P('pagamenti')?[['soldi','🧾','Incassi']]:[]),...(adm||P('pagamenti')?[['prod','🏷','Prodotti'],['vend','🎓','Offerte']]:[]),...(solo()?[['dati','🏢','Dati dell\'ente']]:[])].filter(x=>x[0]==='gen'||x[0]==='dati'||!N.includes(x[0]));
}
// menu di chi lavora nell'ente: i suoi enti e le sezioni di quello aperto (null finché l'elenco non c'è)
/**
 * @returns {{list:Array,open:string,nome:string,items:Array,sub:string}|null} Enti e sezioni dell'ente aperto per il menu laterale; null senza elenco.
 */
export function enteMenu(){
 const en=H.V.en;if(!en||!en.list)return null;
 const d=en.det&&!en.det.err&&en.det.id===en.open?en.det:null,items=d?sezioniEnte(d):[];
 return {list:en.list,open:en.open,nome:d?.nome||en.list.find(x=>x.id===en.open)?.nome||'',items,sub:items.some(x=>x[0]===en.sub)?en.sub:'gen'};
}
/**
 * @returns {string} HTML della sezione: elenco degli enti con «＋ Nuovo ente» (non per lo staff dell'ente), modulo aperto e scheda dell'ente.
 */
export function entiHtml(){
 const V=H.V,en=E();
 const titolo=solo()?(en.list?.length===1?'Il mio ente':'I miei enti'):'Enti';
 if(en.list==null)return `<div class="box"><h2>${titolo}</h2><p class="mut">Carico…</p></div>`;
 if(en.missing)return `<div class="box"><h2>${titolo}</h2><p class="msg err">${e_(en.err)}</p></div>`;
 const one=solo(); // v0.207.0: chi lavora nell'ente sceglie l'ente e la sezione dal menu
 return `<div class="cols${one?' uno':''}">${one?'':`<div class="box"><h2>${titolo}</h2>
  ${en.err?`<p class="msg err">${e_(en.err)}</p>`:''}
  ${solo()?'<p class="small mut">Gli enti di cui fai parte nel gestionale.</p>':`<p class="small mut">Un ente è un cliente (scuola, accademia, azienda) che compra una o più galassie. Le persone entrano nell'ente con il suo codice dalle impostazioni dell'app (⚙️ → Enti) o dal link d'ingresso; ognuna occupa un posto. Per offrire una galassia solo a loro, segnala «riservata» in 🌌 Universo.</p>
  <div class="row"><button class="btn acc" data-a="enew">＋ Nuovo ente</button></div>`}
  ${en.edit&&!solo()?enteForm(en.edit):''}
  ${en.list.length?`<ul class="list">${en.list.filter(x=>!inCestino('ente',x.id)).map(x=>`<li><button data-a="eopen" data-id="${e_(x.id)}" aria-current="${en.open===x.id}"><span><b>${e_(x.nome)}</b>${x.archiviato?' · archiviato':x.valido===false?' · contratto non attivo':''}<br><span class="small mut">${x.ruolo?e_(x.ruolo==='referente'?'Referente':'Collaboratore'):(x.percorsi||[]).map(p=>e_(pn(p))).join(', ')||'Nessuna galassia'}</span></span>${x.usati!=null?`<span class="small mut num">${H.N(x.usati)}${x.posti?' / '+H.N(x.posti):''} posti</span>`:''}</button></li>`).join('')}</ul>`:`<p class="mut">${solo()?'Non sei nello staff di nessun ente.':'Nessun ente.'}</p>`}
 </div>`}<div id="endet">${en.open?enteDet():solo()?'<div class="box"><h2>I miei enti</h2><p class="mut">Scegli l\'ente nel menu.</p></div>':''}</div></div>`;
}
/**
 * @param {object} x Ente da modificare ({} = nuovo).
 * @returns {string} HTML del modulo #eform: nome, id (solo nuovo), galassie comprate, posti, contratto, nota, archiviato.
 */
function enteForm(x){
 const V=H.V,sel=new Set(x.percorsi||[]);
 const perc=Object.entries(V.percorsi||{}).filter(([k])=>k!=='tutto');
 // galassie dell'ente non ancora nel catalogo pubblicato (es. una copia appena fatta in Struttura): restano scelte
 for(const k of sel)if(!perc.some(([j])=>j===k))perc.push([k,k+' (non ancora pubblicata)']);
 return `<form class="box inset" id="eform" aria-labelledby="ef-t"><h3 id="ef-t">${x.id?'Modifica l\'ente':'Nuovo ente'}</h3>
  <label class="f">Nome<input type="text" name="nome" maxlength="100" required value="${e_(x.nome||'')}" placeholder="Per esempio: Accademia delle Terapie Manuali"></label>
  ${x.id?`<p class="small mut">Id: <code>${e_(x.id)}</code> (non si cambia)</p>`:`<label class="f">Id (lettere minuscole, numeri e trattini; non si cambia)<input type="text" name="id" required minlength="2" maxlength="30" pattern="[a-z0-9-]{2,30}" placeholder="atm" autocomplete="off"></label>`}
  <fieldset class="f" style="border:1px solid var(--line);border-radius:10px;padding:8px 12px"><legend class="small">Galassie comprate</legend>
   ${perc.map(([k,t])=>`<label class="ck"><input type="checkbox" name="perc" value="${e_(k)}"${sel.has(k)?' checked':''}> ${e_(t)}</label>`).join('')}</fieldset>
  <label class="f">Posti (vuoto = senza limite)<input type="number" name="posti" min="1" max="100000" step="1" value="${x.posti??''}"></label>
  <div class="row"><label class="f">Inizio del contratto (facoltativo)<input type="date" name="dal" value="${e_(x.dal||'')}"></label><label class="f">Fine (facoltativa)<input type="date" name="al" value="${e_(x.al||'')}"></label></div>
  <label class="f">Nota interna (facoltativa, solo nel gestionale)<textarea name="nota" maxlength="500" rows="2">${e_(x.nota||'')}</textarea></label>
  ${x.id?`<label class="ck"><input type="checkbox" name="arch"${x.archiviato?' checked':''}> Archiviato (il codice non vale più e le galassie riservate non si vedono più)</label>`:''}
  <div class="row"><button class="btn acc">Salva</button><button type="button" class="btn" data-a="ecancel">Annulla</button></div></form>`;
}
/**
 * @returns {string} HTML della scheda dell'ente aperto (E().det) con la parte scelta (E().sub); ogni parte compare solo con il suo permesso.
 */
function enteDet(){
 const V=H.V,en=E(),d=en.det;
 if(!d)return '<div class="box"><p class="mut">Carico…</p></div>';
 if(d.err)return `<div class="box"><p class="msg err">${e_(d.err)}</p></div>`;
 const ref=d.mio_ruolo==='referente'||d.mio_ruolo==='admin',adm=d.mio_ruolo==='admin',m=d.membri||[],find=en.find;
 // v0.205.0 (rilascio D): ogni parte con il suo permesso (amministrazione, LDM…) e le funzioni del contratto
 const P=p=>puo(d,p);
 const pieni=d.posti&&d.usati>=d.posti;
 const link=d.codice?linkEnte(d.codice):'';
 let qrc='';try{qrc=link?qrSvg(link):'';}catch(e){}
 const sezT=solo()?(sezioniEnte(d).find(x=>x[0]===en.sub)||[])[2]:null; // v0.209.3: nel menu dello staff il titolo dice anche la sezione
 const top=`<div class="box"><h2 id="en-t">${e_(d.nome)}${sezT?` <span class="mut">· ${e_(sezT)}</span>`:''}</h2>
  ${d.archiviato?'<p class="msg err">Archiviato: il codice non vale e le galassie riservate non si vedono.</p>':d.valido===false?'<p class="msg err">Contratto non attivo oggi (fuori dalle date): il codice non vale e le galassie riservate non si vedono.</p>':''}
`;
 const kv=`<dl class="kv"><dt>Galassie</dt><dd>${(d.percorsi||[]).map(p=>e_(pn(p))).join(', ')||'Nessuna'}</dd>
   <dt>Posti</dt><dd>${H.N(d.usati)} usati${d.posti?' su '+H.N(d.posti):' (senza limite)'}${pieni?' · <b>finiti</b>: chi prova a entrare riceve «posti finiti»':''}</dd>
   ${d.dal||d.al?`<dt>Contratto</dt><dd>${d.dal?'dal '+e_(H.day(d.dal)):''}${d.al?' al '+e_(H.day(d.al)):''}</dd>`:''}
   ${adm&&d.nota?`<dt>Nota</dt><dd>${e_(d.nota)}</dd>`:''}
   ${d.codice?`<dt>Codice</dt><dd><code class="ccode">${e_(d.codice)}</code> <button class="btn" data-a="ecopy" data-v="${e_(d.codice)}">Copia</button>${ref?` <button class="btn" data-a="ecode" data-id="${e_(d.id)}">Nuovo codice</button>`:''}</dd>
   <dt>Link d'ingresso</dt><dd><code class="small">${e_(link)}</code> <button class="btn" data-a="ecopy" data-v="${e_(link)}">Copia il link</button></dd>`:''}
   </dl>`;
 const staffH=`${adm?`<dl class="kv"><dt>Persone dell'ente</dt><dd>${(d.staff||[]).length?`<ul class="estaff">${d.staff.map(s=>`<li><span><b>${e_(chi(s))}</b> · ${s.ruolo==='referente'?'referente':'collaboratore'}${s.email&&s.nome?`<br><span class="small mut">${e_(s.email)}</span>`:''}</span>
    <span class="row"><button class="btn mini" data-a="euser" data-id="${e_(s.user_id)}" aria-label="Apri la scheda di ${e_(chi(s))}">👤 Scheda</button><button class="btn mini" data-a="estaff" data-id="${e_(s.user_id)}" data-r="" aria-label="Togli ${e_(chi(s))} dallo staff dell'ente">✕</button></span></li>`).join('')}</ul>`:'Nessuna'}</dd></dl>`:''}`;
 const qrH=`
  ${qrc?`<details><summary>Codice QR del link (da stampare o proiettare)</summary><div class="qrbox">${qrc}</div><p class="small mut">Chi lo inquadra apre l'app; dopo l'accesso entra nell'ente da solo${(d.percorsi||[]).length===1?' e trova la galassia già aperta':''}.</p></details>`:''}
`;
 const modH=adm?`<div class="row"><button class="btn" data-a="eedit" data-id="${e_(d.id)}">Modifica</button></div>`:'';
 const findH=`${adm?`<div class="row"><button class="btn" data-a="efind" aria-expanded="${!!find}">＋ Aggiungi persone</button></div>`:''}
  ${find&&adm?`<div class="inset"><form id="efindf" class="row" role="search"><label class="f">Cerca per nome utente o email<input type="search" name="q" minlength="2" maxlength="100" value="${e_(find.q||'')}" autocomplete="off"></label><button class="btn">Cerca</button></form>
   ${find.res?find.res.length?`<ul class="mlist">${find.res.map(p=>`<li class="row sp"><span><b>${e_(p.nome||'(senza nome)')}</b> <span class="small mut">${e_(p.email||'')}</span></span><span class="row"><button class="btn" data-a="emembro" data-id="${e_(p.id)}">Membro</button><button class="btn" data-a="estaff" data-r="referente" data-id="${e_(p.id)}">Referente</button><button class="btn" data-a="estaff" data-r="collaboratore" data-id="${e_(p.id)}">Collaboratore</button></span></li>`).join('')}</ul>`:'<p class="mut">Nessuno trovato.</p>':''}
   <p class="small mut">Membro: occupa un posto (qui si può superare il numero di posti). Referente e collaboratore: entrano nel gestionale con la sola voce «Il mio ente» (il referente toglie membri e cambia il codice).</p></div>`:''}`;
 // v0.193.0: la scheda è divisa in schede (scelta dell'autore del 16/12/2026: prima era un'unica pagina lunghissima)
 const SUB=sezioniEnte(d).map(([k,ic,t])=>[k,t]);
 const sub=SUB.some(x=>x[0]===en.sub)?en.sub:'gen';
 const pers=personeHtml(d,P('studenti'),adm,m);
 const isc=(d.iscrizioni||[]).length?`<div class="box"><h3>Iscrizioni alle offerte dell'ente</h3><div class="tw"><table><thead><tr><th scope="col">Persona</th><th scope="col">Offerta</th><th scope="col">Stato</th><th scope="col">Aggiornata</th></tr></thead>
  <tbody>${d.iscrizioni.map(i=>`<tr><th scope="row">${e_(i.nome||'—')}</th><td>${e_(i.offerta)}</td><td>${e_(i.stato)}</td><td>${e_(H.dt(i.il))}</td></tr>`).join('')}</tbody></table></div></div>`:'';
 const soldi=`${adm?intestHtml(d):''}${sub==='soldi'&&(adm||P('pagamenti'))?stripeHtml(d,true):''}${d.incassa&&(d.rate||[]).length?rateHtml(d,P('pagamenti')):d.incassa?'<div class="box"><h3>💶 Pagamenti</h3><p class="mut">Nessuna rata: collega un\'offerta all\'ente e conferma le iscrizioni.</p></div>':''}`;
 return `${top}
  ${solo()?'':gruppiSub(SUB,sub)}</div>
 ${sub==='dati'?`<div class="box">${kv}${qrH}${modH}</div>`+contrattoHtml(d):''}
 ${sub==='gen'?cruscottoHtml(d):''}
 ${sub==='str'?strutturaHtml():''}
 ${sub==='stu'?studiaHtml():''}
 ${sub==='pers'?`<div class="box"><h3>Staff dell'ente nel gestionale</h3>${d.contratto||!adm?staffHtml(d):staffH}${findH}</div>`+pers+isc:''}
 ${sub==='cls'?classiHtml(d):''}
 ${sub==='prod'?enteProdottiHtml(d,adm||P('pagamenti')):''}
 ${sub==='vend'?venditeHtml(d,adm||P('pagamenti')):''}
 ${sub==='cas'?enteCasateHtml(d.id,P('casate')):''}
 ${sub==='stud'?studentiHtml(d,P('leggi_studenti')):''}${sub==='badge'?badgeHtml(d,P('badge')):''}${sub==='priv'?privacyHtml(d,ref):''}${sub==='arc'?archivioHtml(d.id):''}
 ${sub==='vista'?(offertaManca(d.id)&&adm?vistaHtml(d):`<div class="box" aria-labelledby="eo-t"><h3 id="eo-t">${solo()?'🌌 Universo':'🌐 Cosa si vede'}</h3><p class="small mut">Le galassie dell'ente e a chi si offrono sul suo dominio e a chi ne fa parte: lo stesso menu dell'app madre. Valgono subito.${solo()&&P('contenuti')?' Per crearle o cambiarne il contenuto: <button class="btn" data-a="estr" data-v="uni">🧭 Apri la Struttura →</button>':''}${P('offerta')?'':funz(d,'offerta')?' Le cambia il referente, l\'LDM o l\'amministrazione di Dextera.':' Spenta nel contratto: la cambia l\'amministrazione di Dextera.'}</p>${offertaHtml(d.id,{puo:P('offerta'),dove:'ente',str:solo()&&P('contenuti')})}${P('offerta')?ngHtml('e:'+d.id):''}</div>`):''}${sub==='marchio'?marchioHtml(d)+appHtml(d):''}${sub==='soldi'?soldi:''}`;
}
/**
 * @param {object} d Scheda dell'ente.
 * @param {boolean} ref Può togliere membri (permesso 'studenti').
 * @param {boolean} adm Amministratore o segreteria (vede le schede e collega classi e offerte).
 * @param {Array} m Membri.
 * @returns {string} HTML di membri, CSV, classi e offerte collegate.
 */
function personeHtml(d,ref,adm,m){
 return `<div class="box"><h3>Membri <span class="pill">${m.length}</span></h3>
  <p class="small mut">Posti: ${H.N(d.usati)} usati${d.posti?' su '+H.N(d.posti):' (senza limite)'}${d.posti&&d.usati>=d.posti?' · <b>finiti</b>':''}.</p>
  ${m.length?`<div class="tw"><table><thead><tr><th scope="col">Nome utente</th><th scope="col">Nome e cognome</th><th scope="col">Entrato</th><th scope="col" class="n">XP</th><th scope="col">Ultima attività</th>${ref?'<th scope="col"><span class="sr">Azioni</span></th>':''}</tr></thead>
  <tbody>${m.map(x=>`<tr><th scope="row">${adm?`<button class="lnk" data-a="euser" data-id="${e_(x.user_id)}">${e_(x.nome||x.email||'(senza nome)')}</button>`:e_(x.nome||'(senza nome)')}${x.email&&x.nome?`<br><span class="small mut">${e_(x.email)}</span>`:''}</th><td>${e_(x.nome_vero||'—')}</td><td>${e_(H.day(String(x.entrato_il||'').slice(0,10)))}${x.via==='gestionale'?' <span class="small mut">(dal gestionale)</span>':''}</td><td class="n">${H.N(x.xp||0)}</td><td>${x.ultimo?e_(H.day(x.ultimo)):'—'}</td>
   ${ref?`<td><button class="btn mini" data-a="etogli" data-id="${e_(x.user_id)}" aria-label="Togli ${e_(x.nome||'')} dall'ente">Togli</button></td>`:''}</tr>`).join('')}</tbody></table></div>
  <button class="btn" data-a="ecsv">⬇️ Esporta CSV dei membri</button>`:'<p class="mut">Nessun membro: dai il codice o il link d\'ingresso.</p>'}
  ${ref&&!adm?aggiungiHtml():''}</div>
 <div class="box"><h3>Classi e offerte dell'ente</h3>
  ${(d.classi||[]).length?`<ul class="mlist">${d.classi.map(c=>`<li class="row sp"><span>🏫 <b>${e_(c.nome)}</b> <span class="small mut">${e_(pn(c.percorso))} · ${H.N(c.studenti)} studenti${c.archiviata?' · archiviata':''}</span></span>${adm?`<button class="btn mini" data-a="ecoll" data-t="classe" data-id="${e_(c.id)}" data-e="" aria-label="Scollega la classe ${e_(c.nome)}">Scollega</button>`:''}</li>`).join('')}</ul>`:''}
  ${(d.offerte||[]).length?`<ul class="mlist">${d.offerte.map(o=>`<li class="row sp"><span>🎓 <b>${e_(o.nome)}${o.anno?' '+e_(o.anno):''}</b> <span class="small mut">${o.percorso?e_(pn(o.percorso))+' · ':''}${H.N(o.iscritti)} iscritti attivi${o.archiviata?' · archiviata':''}</span></span>${adm?`<button class="btn mini" data-a="ecoll" data-t="offerta" data-id="${e_(o.id)}" data-e="" aria-label="Scollega l'offerta ${e_(o.nome)}">Scollega</button>`:''}</li>`).join('')}</ul>`:''}
  ${!(d.classi||[]).length&&!(d.offerte||[]).length?'<p class="mut">Nessuna classe o offerta collegata.</p>':''}
  ${adm?collegaHtml(d):''}</div>`;
}
/* ---------- marchio, dominio, intestazione, pagamenti (v0.177.0) ---------- */
const appNome=d=>d.marchio&&d.marchio.nome!==d.nome?d.marchio.nome:'';
// testo leggibile sopra il colore (bianco o nero, il contrasto più alto): stesso calcolo di js/marchio.js
/**
 * @param {string} h Colore '#rrggbb'.
 * @returns {number} Luminanza relativa (WCAG).
 */
const lum=h=>{const c=[1,3,5].map(i=>parseInt(h.substr(i,2),16)/255).map(v=>v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4));return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2];};
const suAcc=h=>/^#[0-9a-f]{6}$/i.test(h||'')&&(lum(h)+0.05)/0.05>1.05/(lum(h)+0.05)?'#111111':'#ffffff';
/**
 * @param {object} d Scheda dell'ente (marchio, dominio).
 * @returns {string} HTML del modulo #emarchf (nome dell'app, colori chiaro e scuro, loghi con la dimensione, dominio) con l'anteprima; usa la bozza E().mdraft.
 */
function marchioHtml(d){
 const en=E(),m=d.marchio||{},lg=en.logo!==undefined?en.logo:(m.logo||null),ls=en.logoS!==undefined?en.logoS:(m.logo_scuro||null),dr=en.mdraft||{};
 // dr: quanto scritto nel modulo prima di scegliere o togliere il logo (che ridisegna la scheda)
 const v=(k,x)=>dr[k]!==undefined?dr[k]:x,col=v('colore',m.colore||'#0f766e'),nocol=v('nocol',!m.colore),
  cols=v('colore_scuro',m.colore_scuro||col),auto=v('auto',!m.colore_scuro),sc=v('scala',m.logo_scala||100),scs=v('scalas',m.logo_scuro_scala||100);
 const sl=(n,x)=>`<label class="f emsc"><span>Dimensione nel riquadro <output>${x}%</output></span><input type="range" name="${n}" min="40" max="100" step="5" value="${x}"></label>`;
 return `<div class="box" aria-labelledby="em-t"><h3 id="em-t">🎨 Marchio e dominio</h3>
  <p class="small mut">Marchio completo: per i membri dell'ente (e per chi apre il suo link o il suo dominio) l'app prende nome, logo e colore dell'ente nella schermata d'avvio, nell'intestazione, nel titolo e nei pulsanti; Dextera resta come «con Dextera». Senza nome, logo e colore l'app resta Dextera.</p>
  <form id="emarchf" class="emf" aria-describedby="em-t">
   <label class="f">Nome dell'app (vuoto = nome dell'ente)<input name="app_nome" maxlength="40" value="${e_(v('app_nome',appNome(d)))}" placeholder="${e_(d.nome)}"></label>
   <fieldset><legend>Colori</legend>
    <div class="emc"><label class="f">Tema chiaro<input type="color" name="colore" value="${e_(col)}"></label><label class="ck"><input type="checkbox" name="nocol"${nocol?' checked':''}> Quello di Dextera (nessun colore)</label></div>
    <div class="emc"><label class="f">Tema scuro<input type="color" name="colore_scuro" value="${e_(cols)}"></label><label class="ck"><input type="checkbox" name="auto"${auto?' checked':''}> Automatico (il colore schiarito)</label></div>
    <p class="small mut">Il colore va su pulsanti, barre e riquadri: il testo sopra diventa bianco o nero, il più leggibile. I testi dell'app non prendono il colore (niente scritte blu o celesti): restano del colore normale del testo.</p>
   </fieldset>
   <fieldset><legend>Logo</legend>
    <div class="emlc"><b class="small">Tema chiaro</b><span class="emlogo">${lg?`<img src="${e_(lg)}" alt="Logo dell'ente">`:'<span class="small mut">Nessun logo</span>'}</span>
     <div class="row"><button type="button" class="btn" data-a="elogo">🖼 Scegli il logo…</button>${lg?'<button type="button" class="btn" data-a="elogovia">Togli</button>':''}</div>
     <input type="file" id="elogof" accept="image/png,image/jpeg,image/webp" hidden>${lg?sl('scala',sc):''}
     <span class="small mut">PNG, JPEG o WebP; si riduce a 256 px.</span></div>
    <div class="emlc scuro"><b class="small">Tema scuro e schermata d'avvio</b><span class="emlogo scuro">${ls?`<img src="${e_(ls)}" alt="Logo negativo dell'ente">`:'<span class="small">Nessun logo negativo</span>'}</span>
     <div class="row"><button type="button" class="btn" data-a="elogos">🌙 Logo negativo…</button>${ls?'<button type="button" class="btn" data-a="elogosvia">Togli</button>':''}</div>
     <input type="file" id="elogosf" accept="image/png,image/jpeg,image/webp" hidden>${ls?sl('scalas',scs):''}
     <span class="small">Facoltativo: versione chiara del logo su fondo trasparente. Senza, si usa il logo normale su un riquadro bianco.</span></div>
    ${lg||ls?'<p class="small mut">Se il logo esce dal riquadro o tocca gli angoli arrotondati, abbassa «Dimensione nel riquadro»: l\'app lo mostra più piccolo, l\'immagine non cambia.</p>':''}
   </fieldset>
   <label class="f">Dominio proprio (facoltativo)<input name="dominio" maxlength="120" value="${e_(v('dominio',d.dominio||''))}" placeholder="dextera.atm.it oppure lms.atm.it" autocomplete="off" spellcheck="false"></label>
   <details class="small"><summary>Come si attiva un dominio proprio</summary><ol>
    <li>L'ente crea sul suo dominio un sottodominio (es. <code>edu.ente.it</code>) e ci mette una copia di Dextera che si aggiorna da GitHub (su Plesk: «Git», repository alefiumi/dextera, ramo main, poi «Estrai ora» a ogni aggiornamento o un webhook). Su Plesk spunta «Servi file statici direttamente da Nginx», altrimenti la cartella <code>icons/</code> non si apre.</li>
    <li>Su Supabase (Authentication → URL Configuration) aggiungi <code>https://edu.ente.it/**</code> agli indirizzi di ritorno; su Cloudflare Turnstile aggiungi il dominio agli hostname del widget; per l'accesso con Google aggiungi il dominio anche nel client OAuth su Google Cloud.</li>
    <li>Scrivi qui il dominio e salva: l'app aperta da lì mostra subito il marchio dell'ente, anche prima dell'accesso, e si installa con nome e icona di «📱 App installata». Per entrare nell'ente serve comunque il codice.</li>
    <li>Progressi e accesso: l'account è lo stesso (si sincronizza), ma il telefono tiene una copia separata per ogni indirizzo.</li></ol></details>
   <div class="row"><button class="btn acc">Salva marchio e dominio</button></div></form>
  ${d.marchio||lg||ls?`<p class="small mut" style="margin:10px 0 0">Anteprima (tema chiaro e tema scuro${en.logo!==undefined||en.logoS!==undefined?', con i loghi non ancora salvati':''}):</p><div class="row">${['chiaro','scuro'].map(t=>{
    const sc_=t==='scuro'&&ls,lo=t==='scuro'?(ls||lg):(lg||ls),neg=t==='scuro'?!!ls:!lg,k=(t==='scuro'?ls:lg)?(t==='scuro'?'scalas':'scala'):(t==='scuro'?'scala':'scalas'),c=t==='scuro'&&!nocol?(auto?col:cols):(nocol?'#0f766e':col);
    return `<div class="emprev ${t}" style="--c:${e_(c)}" aria-hidden="true">${lo?`<span class="emimg"><img src="${e_(lo)}" alt="" data-k="${k}" style="transform:scale(${(k==='scalas'?scs:sc)/100})"${neg?' class="neg"':''}></span>`:''}<b>${e_(v('app_nome','')||m.nome||appNome(d))}</b><small>${e_(d.nome)}${en.app&&!en.app.err&&(en.ad?.senza??en.app.senza_dextera)?'':' · con Dextera'}</small><span class="embtn" style="color:${suAcc(c)}">Pulsante</span></div>`;}).join('')}</div>`:''}</div>`;
}
/* ---------- app installata e accesso (v0.184.0 e v0.185.0, file 20270114090000_dextera_enti_app.sql e 20270115090000_dextera_enti_accesso.sql,
   Edge Function dextera-manifest) ----------
   Nome breve, icona (il gestionale la prepara: 512×512 su un fondo, versione con margine per Android, favicon 64×64), «Nascondi con Dextera»,
   immagine della schermata d'accesso in positivo e in negativo e quale mostrare. Ogni parte ha accanto l'anteprima di quella salvata (o di
   quella in uso ora, se non c'è) e della bozza. en.ad: bozza {src (canvas dell'immagine scelta), fsrc (favicon), icona, icona_m, favicon, sfondo,
   dim, ffondo, ftrasp, breve, senza, acc, accS, usa} finché non si salva. */
const ICON_DIM=80;
/**
 * @param {object} d Scheda dell'ente.
 * @returns {string} HTML del modulo #eappf: nome breve, icona, favicon, immagini della schermata d'accesso, «Nascondi con Dextera» e del caricamento,
 * con le anteprime di salvato, bozza (E().ad) o in uso ora.
 */
function appHtml(d){
 const en=E(),a=en.app,T='📱 App installata e schermata d\'accesso';
 if(!a)return `<div class="box"><h3>${T}</h3><p class="mut">Carico…</p></div>`;
 if(a.err)return `<div class="box"><h3>${T}</h3><p class="mut">${e_(a.err)}</p></div>`;
 const b=en.ad||{},v=(k,x)=>b[k]!==undefined?b[k]:x,m=d.marchio||{};
 const ic=v('icona',a.icona),im=v('icona_m',a.icona_m),fv=v('favicon',a.favicon),sf=v('sfondo',a.sfondo||'#ffffff'),senza=v('senza',!!a.senza_dextera),
  br=v('breve',a.breve||''),nome=a.nome||d.nome,dim=v('dim',ICON_DIM),ff=v('ffondo',a.colore||'#0f766e'),ft=v('ftrasp',false),
  acc=v('acc',a.accesso||null),accS=v('accS',a.accesso_scuro||null),usa=v('usa',a.accesso_usa||''),neutro=v('neutro',!!a.avvio_neutro);
 const dom=d.dominio,sotto=e_(br||nome.slice(0,15));
 // icona e favicon in uso ora se l'ente non ne ha salvata una: quelle di Dextera
 const icOra=ic||'../icons/icon-512.png',imOra=im||ic||'../icons/icon-512.png',fvOra=fv||ic||'../icons/icon-192.png';
 const stato=(x,bz,y)=>`<small class="eapst">${bz?'Bozza, non ancora salvata':x?'Salvata':y}</small>`;
 const altIc='In uso ora: icona di Dextera';
 // schermata d'accesso: quale immagine si vede (stessa regola di js/marchio.js)
 const scelta=usa==='positivo'?(acc||accS):usa==='negativo'?(accS||acc):(accS||acc),neg=!!scelta&&scelta===accS;
 const lo=scelta||m.logo_scuro||m.logo,loNeg=scelta?neg:!!m.logo_scuro,tag=senza?(m.ente&&m.ente!==nome?m.ente:''):((d.nome&&d.nome!==nome?d.nome+' · ':'')+'con Dextera');
 const bz=k=>en.ad&&en.ad[k]!==undefined;
 return `<div class="box" aria-labelledby="ea-t"><h3 id="ea-t">${T}</h3>
  <p class="small mut">Nome e icona dell'app quando la si installa dal dominio dell'ente${dom?` (<code>${e_(dom)}</code>)`:' (prima scrivi il dominio in «Marchio e dominio»)'}: schermata Home, Dock, barra delle applicazioni, finestra «Installa app», icona della scheda del browser. Valgono subito, senza aggiornare l'app; chi l'ha già installata vede l'icona nuova quando il browser ricontrolla (su iPhone va reinstallata). L'immagine della schermata d'accesso vale per tutti i membri dell'ente e per chi apre il suo link o il suo dominio.</p>
  <form id="eappf" class="emf">
   <div class="row"><label class="f">Nome breve, sotto l'icona (max 15 caratteri)<input name="breve" maxlength="15" value="${e_(br)}" placeholder="${e_(nome.slice(0,15))}"></label></div>
   <label class="ck"><input type="checkbox" name="senza"${senza?' checked':''}> Nascondi «con Dextera» (titolo della pagina, schermata d'avvio, nome dell'app installata)</label>
   <label class="ck"><input type="checkbox" name="neutro"${neutro?' checked':''}> Nascondi Dextera nel caricamento e nell'accesso (logo di Dextera ed elenco «Un universo da esplorare… DexAtlante…»; la versione dell'app resta in fondo)</label>
   <p class="small mut" style="margin:0">Sul dominio dell'ente, alla prima apertura (quando l'app non sa ancora di quale ente è), il caricamento non mostra Dextera in ogni caso.</p>
   <fieldset><legend>Icona dell'app</legend>
    <div class="eapsez"><div class="eapprev" aria-hidden="true">
      <figure><img src="${e_(icOra)}" alt="" class="eapic"><figcaption>${sotto}</figcaption><small>iPhone, computer</small></figure>
      <figure><img src="${e_(imOra)}" alt="" class="eapic tondo"><figcaption>${sotto}</figcaption><small>Android</small></figure></div>
     <div>${stato(ic,bz('icona'),altIc)}
      <div class="row"><button type="button" class="btn" data-a="eicona">🖼 ${ic?'Cambia':'Scegli'} l'immagine…</button>${ic?'<button type="button" class="btn" data-a="eiconavia">Togli l\'icona</button>':''}</div>
      <input type="file" id="eiconaf" accept="image/png,image/jpeg,image/webp" hidden>
      <span class="small mut">Meglio un'immagine quadrata di almeno 512×512 (PNG, JPEG o WebP). Il gestionale la mette al centro di un quadrato con il fondo scelto e prepara anche la versione con il margine per Android (che ritaglia l'icona a cerchio o a goccia).</span>
      ${b.src?`<div class="row"><label class="f emc">Fondo<input type="color" name="sfondo" value="${e_(sf)}"></label>
       <label class="f emsc"><span>Dimensione dell'immagine nell'icona <output>${dim}%</output></span><input type="range" name="dim" min="50" max="100" step="5" value="${dim}"></label></div>`:''}
     </div></div>
   </fieldset>
   <fieldset><legend>Favicon (icona della scheda del browser)</legend>
    <div class="eapsez"><div class="eapprev chiaro" aria-hidden="true"><span class="eaptab"><img src="${e_(fvOra)}" alt="" width="16" height="16"><span>${e_(senza?nome:nome+' – con Dextera')}</span></span><img src="${e_(fvOra)}" alt="" class="eapfav"></div>
     <div>${stato(fv,bz('favicon'),ic?'Uguale all\'icona dell\'app':'In uso ora: favicon di Dextera')}
      <div class="row"><button type="button" class="btn" data-a="efav">🔖 ${fv?'Cambia':'Scegli'} la favicon…</button>${fv?'<button type="button" class="btn" data-a="efavvia">Usa l\'icona dell\'app</button>':''}</div>
      <input type="file" id="efavf" accept="image/png,image/jpeg,image/webp" hidden>
      <span class="small mut">Facoltativa: senza, la scheda mostra l'icona dell'app rimpicciolita. Un logo bianco su fondo trasparente non si vede sulle schede chiare: mettilo su un fondo colorato.</span>
      ${b.fsrc?`<div class="row"><label class="f emc">Fondo<input type="color" name="ffondo" value="${e_(ff)}"></label><label class="ck"><input type="checkbox" name="ftrasp"${ft?' checked':''}> Fondo trasparente</label></div>`:''}
     </div></div>
   </fieldset>
   <fieldset><legend>Immagine della schermata d'accesso</legend>
    <div class="eapsez"><div class="eapgate" aria-hidden="true">${lo?`<span class="eapgl${loNeg?' neg':''}"><img src="${e_(lo)}" alt=""></span>`:neutro?'':'<span class="eapdx">🪐</span>'}<b>${e_(nome)}</b>${tag?`<small>${e_(tag)}</small>`:''}<span class="eapgb">Accedi</span></div>
     <div>${stato(scelta,bz('acc')||bz('accS')||bz('usa'),lo?'In uso ora: il logo del marchio':'In uso ora: il logo di Dextera')}
      <div class="emacc">
       <div class="emlc"><b class="small">Positivo</b><span class="emlogo">${acc?`<img src="${e_(acc)}" alt="Immagine in positivo">`:'<span class="small mut">Nessuna</span>'}</span>
        <div class="row"><button type="button" class="btn" data-a="eacc">🖼 ${acc?'Cambia':'Scegli'}…</button>${acc?'<button type="button" class="btn" data-a="eaccvia">Togli</button>':''}</div>
        <span class="small mut">Colori pieni: si mostra su un riquadro bianco.</span></div>
       <div class="emlc scuro"><b class="small">Negativo</b><span class="emlogo scuro">${accS?`<img src="${e_(accS)}" alt="Immagine in negativo">`:'<span class="small">Nessuna</span>'}</span>
        <div class="row"><button type="button" class="btn" data-a="eaccs">🌙 ${accS?'Cambia':'Scegli'}…</button>${accS?'<button type="button" class="btn" data-a="eaccsvia">Togli</button>':''}</div>
        <span class="small">Chiara su fondo trasparente: si mostra direttamente sul cielo scuro.</span></div>
      </div>
      <input type="file" id="eaccf" accept="image/png,image/jpeg,image/webp" hidden><input type="file" id="eaccsf" accept="image/png,image/jpeg,image/webp" hidden>
      ${acc&&accS?`<fieldset class="emusa"><legend class="small">Quale mostrare</legend><label class="ck"><input type="radio" name="usa" value="negativo"${usa!=='positivo'?' checked':''}> Negativo (sul cielo)</label><label class="ck"><input type="radio" name="usa" value="positivo"${usa==='positivo'?' checked':''}> Positivo (su riquadro bianco)</label></fieldset>`:''}
      <span class="small mut">Anche un logo largo (orizzontale): si vede fino a 260×120 px. Senza immagini dell'accesso resta il logo del marchio.</span>
     </div></div>
   </fieldset>
   <div class="row"><button class="btn acc">Salva app e accesso</button>${en.ad?'<button type="button" class="btn" data-a="eappann">Annulla le modifiche</button>':''}</div>
  </form>
 </div>`;
}
// immagine scelta → icone. Toglie i bordi trasparenti, la mette al centro di un quadrato col fondo
/**
 * @param {CanvasImageSource} img Immagine.
 * @returns {number[]} [x, y, larghezza, altezza] della parte non trasparente (tutta l'immagine se non si leggono i pixel).
 */
function bordi(img){
 const w=img.width,h=img.height,c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.drawImage(img,0,0);
 let d;try{d=x.getImageData(0,0,w,h).data;}catch(e){return [0,0,w,h];}
 let x0=w,y0=h,x1=-1,y1=-1;
 for(let y=0;y<h;y++)for(let i=0;i<w;i++)if(d[(y*w+i)*4+3]>16){if(i<x0)x0=i;if(i>x1)x1=i;if(y<y0)y0=y;if(y>y1)y1=y;}
 return x1<0?[0,0,w,h]:[x0,y0,x1-x0+1,y1-y0+1];
}
/**
 * @param {CanvasImageSource} img Immagine.
 * @param {number} size Lato del quadrato in px.
 * @param {number} frac Quota del lato occupata dall'immagine (0–1).
 * @param {string|null} fondo Colore del fondo; null = trasparente.
 * @param {boolean} [tondo] Fondo con gli angoli arrotondati.
 * @returns {HTMLCanvasElement} Immagine senza bordi trasparenti, centrata.
 */
function quadrato(img,size,frac,fondo,tondo){
 const c=document.createElement('canvas');c.width=c.height=size;const x=c.getContext('2d');x.imageSmoothingQuality='high';
 if(fondo){x.fillStyle=fondo;if(tondo){const r=size*0.22;x.beginPath();x.roundRect(0,0,size,size,r);x.fill();}else x.fillRect(0,0,size,size);}
 const [sx,sy,sw,sh]=bordi(img),k=frac*size/Math.max(sw,sh),dw=sw*k,dh=sh*k;
 x.drawImage(img,sx,sy,sw,sh,(size-dw)/2,(size-dh)/2,dw,dh);
 return c;
}
/**
 * @param {HTMLCanvasElement} c Canvas.
 * @param {number} max Lunghezza massima dell'indirizzo data:.
 * @returns {string} PNG, o JPEG 0,9 / 0,75 se il PNG è troppo lungo.
 * @throws {Error} Se è troppo pesante anche in JPEG 0,75.
 */
const comeDato=(c,max)=>{let u=c.toDataURL('image/png');if(u.length>max)u=c.toDataURL('image/jpeg',0.9);if(u.length>max)u=c.toDataURL('image/jpeg',0.75);
 if(u.length>max)throw new Error('immagine troppo pesante anche ridotta');return u;};
/**
 * Prepara le icone della bozza: icona 512 sul fondo, icona maskable (immagine al massimo al 56%) e favicon 64×64.
 * @param {object} b Bozza E().ad (src, fsrc, sfondo, dim, ffondo, ftrasp).
 * @returns {object} La stessa bozza con icona, icona_m, favicon.
 * @throws {Error} Da comeDato() se un'immagine è troppo pesante.
 */
function iconeDa(b){
 if(b.src){const s=b.sfondo||'#ffffff',f=(b.dim||ICON_DIM)/100;
  b.icona=comeDato(quadrato(b.src,512,f,s),380000);
  // Android ritaglia fino al cerchio dell'80%: l'immagine sta nel 56% del lato
  b.icona_m=comeDato(quadrato(b.src,512,Math.min(f,0.56),s),380000);}
 if(b.fsrc){const c=quadrato(b.fsrc,64,b.ftrasp?1:0.8,b.ftrasp?null:(b.ffondo||'#0f766e'),true);b.favicon=c.toDataURL('image/png');}
 return b;
}
/**
 * Copia nella bozza E().ad i campi del modulo #eappf, prima di ridisegnare la scheda.
 * @returns {void}
 */
const bozzaApp=()=>{const f=H.$('eappf');if(!f)return;const F=f.elements,b=E().ad||(E().ad={});
 b.breve=F.breve.value;b.senza=F.senza.checked;b.neutro=F.neutro.checked;if(F.usa&&F.usa.value)b.usa=F.usa.value;if(F.sfondo&&b.src)b.sfondo=F.sfondo.value;if(F.dim)b.dim=+F.dim.value;
 if(F.ffondo)b.ffondo=F.ffondo.value;if(F.ftrasp)b.ftrasp=F.ftrasp.checked;};
/**
 * Salva app installata e accesso con la RPC dextera_admin_ente_app_salva (solo i campi cambiati della bozza).
 * @param {HTMLFormElement} f Modulo #eappf.
 * @returns {Promise<void>}
 * Effetti: E().app, azzera E().ad; H.render(); avvisa se il server non conosce avvio_neutro (file SQL_AVVIO mancante).
 */
async function salvaApp(f){
 const en=E(),F=f.elements,b=en.ad||{},p={breve:F.breve.value.trim(),senza_dextera:F.senza.checked};
 // spunta del caricamento: si manda solo se cambiata. Senza il file 20270116090000 il server ignora la chiave: lo si dice dopo il salvataggio
 if(F.neutro.checked!==!!en.app?.avvio_neutro)p.avvio_neutro=F.neutro.checked;
 if(b.icona!==undefined){p.icona=b.icona||'';p.icona_m=b.icona_m||'';p.sfondo=b.icona?(b.sfondo||'#ffffff'):'';}
 if(b.favicon!==undefined)p.favicon=b.favicon||'';
 if(b.acc!==undefined)p.accesso=b.acc||'';
 if(b.accS!==undefined)p.accesso_scuro=b.accS||'';
 if(F.usa)p.accesso_usa=F.usa.value||'';else if(b.acc!==undefined||b.accS!==undefined)p.accesso_usa='';
 const {data,error}=await H.V.sb.rpc('dextera_admin_ente_app_salva',{p_ente:en.open,p});
 if(error){H.status(error.hint==='dextera_ente_app'?'Dati non validi: nome breve fino a 15 caratteri, immagini non troppo pesanti (sul server serve anche il file '+SQL_ACCESSO+' per le immagini dell\'accesso).':errT(error),true);return;}
 en.app=data||{};en.ad=null;H.render();
 if(p.avvio_neutro!==undefined&&data&&!('avvio_neutro' in data)){H.status('Salvato, tranne «Nascondi Dextera nel caricamento»: sul server manca il file '+SQL_AVVIO+'.',true);return;}
 H.say('App e accesso salvati: chi apre il dominio dell\'ente vede nome e icona nuovi (chi l\'ha già installata quando il browser ricontrolla).');
}
/* ---------- cosa si vede: galassie gratuite e vetrina (v0.192.0, docs/universo.md sezione 6) ---------- */
/**
 * @param {object} d Scheda dell'ente.
 * @returns {string} HTML del modulo #evistaf «Cosa si vede» (galassie gratuite, vetrina, senza account) dalla vecchia vista E().vista.
 */
function vistaHtml(d){
 const v=E().vista,T='🌐 Cosa si vede';
 if(!v)return `<div class="box"><h3>${T}</h3><p class="mut">Carico…</p></div>`;
 if(v.err)return `<div class="box"><h3>${T}</h3><p class="mut">${e_(v.err)}</p></div>`;
 const tutte=Object.entries(H.V.percorsi||{}).filter(([k])=>k!=='tutto'),mie=d.percorsi||v.percorsi||[],gr=new Set(v.gratis||[]),vt=new Set(v.vetrina_percorsi||[]);
 const ck=(n,val,on,t)=>`<label class="ck"><input type="checkbox" name="${n}" value="${e_(val)}"${on?' checked':''}> ${t}</label>`;
 const fs=(leg,body)=>`<fieldset class="f" style="border:1px solid var(--line);border-radius:10px;padding:8px 12px"><legend class="small">${leg}</legend>${body}</fieldset>`;
 return `<div class="box" aria-labelledby="ev-t"><h3 id="ev-t">${T}</h3>
  <p class="small mut">Cosa vede chi apre l'app sul dominio dell'ente${d.dominio?` (<code>${e_(d.dominio)}</code>)`:''} e chi è nell'ente. Le galassie comprate dall'ente si aprono ai suoi membri; quelle riservate solo a loro.</p>
  <form id="evistaf">
   ${fs('Galassie gratuite dell\'ente (si aprono a tutti, anche non dell\'ente)',tutte.map(([k,t])=>ck('gratis',k,gr.has(k),e_(t))).join(''))}
   ${ck('gratis_ospiti','1',v.gratis_ospiti!==false,'Mostra le galassie gratuite anche senza account (spenta: senza registrazione non si vede nessuna galassia)')}
   ${ck('vetrina','1',!!v.vetrina,'Vetrina accesa: le galassie scelte qui sotto si mostrano con il lucchetto e «Chiedi l\'iscrizione» a chi non le può aprire')}
   ${mie.length?fs('Galassie dell\'ente in vetrina',mie.map(k=>ck('vetr',k,vt.has(k),e_(H.V.percorsi?.[k]||k))).join('')):'<p class="small mut">L\'ente non ha galassie comprate da mettere in vetrina.</p>'}
   ${ck('vetrina_ospiti','1',!!v.vetrina_ospiti,'Vetrina anche senza account')}
   <div class="row"><button class="btn acc">Salva cosa si vede</button></div>
  </form></div>`;
}
/**
 * Salva galassie gratuite e vetrina con la RPC dextera_admin_ente_vista_salva (amministratori e segreteria).
 * @param {HTMLFormElement} f Modulo #evistaf.
 * @returns {Promise<void>}
 * Effetti: E().vista; H.render().
 */
async function salvaVista(f){
 const en=E(),F=f.elements,val=n=>[...f.querySelectorAll(`[name=${n}]:checked`)].map(i=>i.value);
 const p={gratis:val('gratis'),gratis_ospiti:F.gratis_ospiti.checked,vetrina:F.vetrina.checked,vetrina_ospiti:F.vetrina_ospiti.checked,vetrina_percorsi:val('vetr')};
 if(p.vetrina&&!p.vetrina_percorsi.length&&!confirm('Vetrina accesa senza galassie scelte: non si vedrà nulla. Salvare lo stesso?'))return;
 H.say('Salvo…');
 const {data,error}=await H.V.sb.rpc('dextera_admin_ente_vista_salva',{p_ente:en.open,p});
 if(error){H.status(missing(error)?'Sul server manca il file '+SQL_VETRINA+'.':error.hint==='dextera_ente_vista'?'Dati non validi.':errT(error),true);return;}
 en.vista=data||{};H.render();H.say('Salvato: chi apre l\'app la vede così alla prossima apertura con la rete.');
}
/**
 * @param {object} d Scheda dell'ente (intestazione, sigla, incassa).
 * @returns {string} HTML del modulo #eintf «Intestazione e incassi» con «Ricevuta di prova».
 */
function intestHtml(d){
 const i=d.intestazione||{};
 return `<div class="box" aria-labelledby="ei-t"><h3 id="ei-t">🧾 Intestazione e incassi</h3>
  <p class="small mut">L'intestazione va sugli attestati delle offerte dell'ente (con il suo firmatario). Se l'ente incassa, anche sulle ricevute delle sue offerte, con la sua numerazione (SIGLA-anno-numero): i soldi vanno all'ente, online se collega il suo account Stripe (qui sotto, «💳 Pagamento online con Stripe»), altrimenti i pagamenti li registra il referente dell'ente, o tu e la segreteria, in «💶 Pagamenti».</p>
  <form id="eintf"><div class="row"><label class="f">Intestazione (ragione sociale)<input name="intestazione" maxlength="120" value="${e_(i.intestazione||'')}"></label>
   <label class="f">Codice fiscale o P. IVA<input name="codice" maxlength="40" value="${e_(i.codice||'')}"></label></div>
   <label class="f">Indirizzo<input name="indirizzo" maxlength="200" value="${e_(i.indirizzo||'')}"></label>
   <div class="row"><label class="f">Email<input name="email" type="email" maxlength="120" value="${e_(i.email||'')}"></label><label class="f">Telefono<input name="telefono" maxlength="40" value="${e_(i.telefono||'')}"></label></div>
   <div class="row"><label class="f">Firmatario degli attestati<input name="firmatario" maxlength="120" value="${e_(i.firmatario||'')}"></label><label class="f">Ruolo del firmatario<input name="firmatario_ruolo" maxlength="120" value="${e_(i.firmatario_ruolo||'')}"></label></div>
   <div class="row"><label class="f">Sigla della numerazione<input name="sigla" maxlength="10" pattern="[A-Za-z0-9]{2,10}" value="${e_(d.sigla||'')}" placeholder="ATM" style="text-transform:uppercase"></label>
    <label class="ck"><input type="checkbox" name="incassa"${d.incassa?' checked':''}> Incassa l'ente (ricevute sue; online solo con il suo account Stripe)</label></div>
   <div class="row"><button class="btn acc">Salva intestazione</button><button type="button" class="btn" data-a="eprova">📄 Ricevuta di prova</button></div></form></div>`;
}
// ricorda il modulo del marchio prima di ridisegnare la scheda
const bozzaMarchio=()=>{const f=H.$('emarchf');if(!f)return;const F=f.elements;E().mdraft={app_nome:F.app_nome.value,colore:F.colore.value,nocol:F.nocol.checked,
 colore_scuro:F.colore_scuro.value,auto:F.auto.checked,scala:F.scala?+F.scala.value:100,scalas:F.scalas?+F.scalas.value:100,dominio:F.dominio.value};};
const day=x=>x?e_(H.day(String(x).slice(0,10))):'—';
/**
 * @param {object} d Scheda dell'ente con le rate delle sue offerte.
 * @param {boolean} ref Può registrare i pagamenti (permesso 'pagamenti').
 * @returns {string} HTML delle rate da pagare e pagate, con il modulo di pagamento (#epagaf) e le ricevute.
 */
function rateHtml(d,ref){
 const en=E(),r=d.rate||[],da=r.filter(x=>!x.pagata_il),pg=r.filter(x=>x.pagata_il);
 const riga=x=>`<tr><th scope="row">${e_(x.persona)}</th><td>${e_(x.offerta)}${x.tot>1?` <span class="small mut">rata ${x.n} di ${x.tot}</span>`:''}</td><td class="n">${euro(x.importo_cent)}</td>
  <td>${x.pagata_il?`✅ ${day(x.pagata_il)}${x.metodo?' · '+e_(METODI[x.metodo]||x.metodo):''}`:`entro il ${day(x.scadenza)}`}</td>
  <td>${x.ricevuta?`<button class="btn mini" data-a="ericev" data-id="${e_(x.id)}" aria-label="Scarica la ricevuta ${e_(x.ricevuta.numero)}">📄 ${e_(x.ricevuta.numero)}</button>`:ref&&!x.pagata_il&&x.stato!=='conclusa'?`<button class="btn mini" data-a="epaga" data-id="${e_(x.id)}" aria-expanded="${en.paga===x.id}">Registra il pagamento</button>`:''}</td></tr>
  ${en.paga===x.id?`<tr><td colspan="5"><form id="epagaf" class="row" data-id="${e_(x.id)}" style="align-items:flex-end"><label class="f">Data<input type="date" name="data" required value="${new Date().toISOString().slice(0,10)}" max="${new Date().toISOString().slice(0,10)}"></label>
   <label class="f">Metodo<select name="metodo" required>${['bonifico','contanti','pos','carta','altro'].map(k=>`<option value="${k}">${e_(METODI[k])}</option>`).join('')}</select></label>
   <label class="f">Riferimento (CRO, nota)<input name="rif" maxlength="100"></label><button class="btn acc">Registra e fai la ricevuta</button><button type="button" class="btn" data-a="epaga" data-id="">Annulla</button></form></td></tr>`:''}`;
 const tab=(rs,cap)=>`<div class="tw"><table><caption class="small mut" style="text-align:left">${cap}</caption><thead><tr><th scope="col">Persona</th><th scope="col">Offerta</th><th scope="col" class="n">Importo</th><th scope="col">Stato</th><th scope="col"><span class="sr">Ricevuta</span></th></tr></thead><tbody>${rs.map(riga).join('')}</tbody></table></div>`;
 return `<div class="box" aria-labelledby="ep-t"><h3 id="ep-t">💶 Pagamenti <span class="pill">${da.length} da pagare</span></h3>
  <p class="small mut">Rate delle offerte dell'ente. ${ref?'Registra un pagamento quando l\'ente lo riceve: la ricevuta (intestata all\'ente, numero '+e_(d.sigla||'SIGLA')+'-anno-numero) arriva alla persona in ⚙️ Impostazioni → Iscrizioni e pagamenti.':'Solo il referente registra i pagamenti.'} Per annullare un pagamento scrivi alla segreteria di Dextera.</p>
  ${da.length?tab(da,'Da pagare'):''}${pg.length?tab(pg,'Pagate'):''}</div>`;
}
// logo scelto: ridotto a 256 px, PNG (con la trasparenza) o WebP se il PNG è troppo pesante
// immagine per le icone: al massimo 1024 px di lato (basta per 512 e si cercano in fretta i bordi trasparenti)
async function leggiImg(file){
 const img=await createImageBitmap(file),k=Math.min(1,1024/Math.max(img.width,img.height)),c=document.createElement('canvas');
 c.width=Math.max(1,Math.round(img.width*k));c.height=Math.max(1,Math.round(img.height*k));c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c;
}
// immagine della schermata d'accesso: entro 520×240 (si vede fino a 260×120, il doppio per gli schermi nitidi)
async function leggiAccesso(file){
 const img=await createImageBitmap(file),k=Math.min(1,520/img.width,240/img.height),c=document.createElement('canvas');
 c.width=Math.max(1,Math.round(img.width*k));c.height=Math.max(1,Math.round(img.height*k));c.getContext('2d').drawImage(img,0,0,c.width,c.height);
 let u=c.toDataURL('image/png');if(u.length>150000)u=c.toDataURL('image/webp',0.85);if(u.length>150000)u=c.toDataURL('image/jpeg',0.8);
 if(u.length>190000)throw new Error('immagine troppo pesante anche ridotta');return u;
}
/**
 * @param {File} file Immagine scelta.
 * @returns {Promise<string>} Logo ridotto a 256 px come data: PNG (WebP o JPEG se troppo pesante).
 * @throws {Error} Se resta oltre 190000 caratteri.
 */
async function leggiLogo(file){
 const img=await createImageBitmap(file),k=Math.min(1,256/Math.max(img.width,img.height)),w=Math.max(1,Math.round(img.width*k)),h=Math.max(1,Math.round(img.height*k));
 const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(img,0,0,w,h);
 let u=c.toDataURL('image/png');if(u.length>150000)u=c.toDataURL('image/webp',0.85);if(u.length>150000)u=c.toDataURL('image/jpeg',0.8);
 if(u.length>190000)throw new Error('logo troppo pesante anche ridotto');
 return u;
}
/**
 * Cambi nei moduli della scheda: colori e dimensioni del marchio (anteprima dal vivo), fondo e dimensione delle icone, immagini scelte per
 * icona, favicon, accesso e loghi (lette, ridotte e messe nella bozza).
 * @param {HTMLElement} t Elemento cambiato.
 * @returns {boolean} true se l'evento è di questo modulo.
 */
export function entiChange(t){
 if(ruoliChange(t))return true;
 // scegliere un colore toglie «Senza colore» (prima restava spuntata e il colore non si salvava)
 if(t.name==='colore'&&t.form?.id==='emarchf'){t.form.elements.nocol.checked=false;return true;}
 if(t.name==='colore_scuro'&&t.form?.id==='emarchf'){t.form.elements.auto.checked=false;return true;}
 if((t.name==='scala'||t.name==='scalas')&&t.form?.id==='emarchf'){const o=t.closest('label')?.querySelector('output');if(o)o.textContent=t.value+'%';
  for(const i of document.querySelectorAll(`#endet img[data-k=${t.name}]`))i.style.transform=`scale(${t.value/100})`;return true;}
 if(t.form?.id==='eappf'&&['sfondo','dim','ffondo','ftrasp'].includes(t.name)){
  if(t.name==='dim'){const o=t.closest('label')?.querySelector('output');if(o)o.textContent=t.value+'%';}
  bozzaApp();try{iconeDa(E().ad);}catch(e){H.status(e.message,true);}H.render();return true;}
 if(t.form?.id==='eappf'&&t.name==='usa'){bozzaApp();H.render();return true;}
 if(t.id==='eaccf'||t.id==='eaccsf'){const f=t.files&&t.files[0],neg=t.id==='eaccsf';t.value='';if(!f)return true;
  leggiAccesso(f).then(u=>{bozzaApp();E().ad[neg?'accS':'acc']=u;H.render();H.say('Immagine '+(neg?'in negativo':'in positivo')+' pronta: «Salva app e accesso» per tenerla.');})
   .catch(e=>H.status('Immagine non letta: '+(e.message||e)+'.',true));return true;}
 if(t.id==='eiconaf'||t.id==='efavf'){const f=t.files&&t.files[0],fav=t.id==='efavf';t.value='';if(!f)return true;
  leggiImg(f).then(c=>{bozzaApp();const b=E().ad;if(fav)b.fsrc=c;else{b.src=c;if(!b.sfondo)b.sfondo=E().app?.sfondo||'#ffffff';}
   iconeDa(b);H.render();H.say((fav?'Favicon pronta':'Icona pronta')+': guarda l\'anteprima e «Salva app e accesso» per tenerla.');})
   .catch(e=>H.status('Immagine non letta: '+(e.message||e)+'.',true));return true;}
 if(t.id!=='elogof'&&t.id!=='elogosf')return false;
 const f=t.files&&t.files[0],neg=t.id==='elogosf';t.value='';if(!f)return true;
 leggiLogo(f).then(u=>{bozzaMarchio();E()[neg?'logoS':'logo']=u;H.render();H.say((neg?'Logo negativo pronto':'Logo pronto')+': «Salva marchio e dominio» per tenerlo.');}).catch(e=>H.status('Logo non letto: '+(e.message||e)+'.',true));
 return true;
}
/**
 * Salva marchio, dominio o intestazione con la RPC dextera_admin_ente_dati, poi ricarica l'elenco.
 * @param {object} p Campi da salvare.
 * @param {string} ok Messaggio di riuscita.
 * @returns {Promise<void>}
 * Effetti: E().det, azzera loghi e bozza del marchio; H.render().
 */
async function salvaDati(p,ok){
 const en=E();H.say('Salvo…');
 const {data,error}=await H.V.sb.rpc('dextera_admin_ente_dati',{p_ente:en.open,p});
 if(error){H.status(errM(error),true);return;}
 en.det=data;en.logo=undefined;en.logoS=undefined;en.mdraft=null;H.render();H.say(ok);loadEnti();
}
/**
 * @param {object} d Ente aperto.
 * @returns {string} HTML del modulo #ecollf per collegare all'ente una classe o un'offerta ('' se non ce ne sono da collegare).
 */
function collegaHtml(d){
 const en=E(),cl=en.classi.filter(c=>c.ente!==d.id),of=en.offerte.filter(o=>o.ente!==d.id);
 if(!cl.length&&!of.length)return '';
 return `<form id="ecollf" class="row" style="align-items:flex-end"><label class="f">Collega all'ente<select name="x">
  ${cl.length?`<optgroup label="Classi">${cl.map(c=>`<option value="classe:${e_(c.id)}">${e_(c.nome)}${c.ente?' (ora: '+e_(c.ente)+')':''}</option>`).join('')}</optgroup>`:''}
  ${of.length?`<optgroup label="Offerte">${of.map(o=>`<option value="offerta:${e_(o.id)}">${e_(o.nome)}${o.anno?' '+e_(o.anno):''}${o.ente?' (ora: '+e_(o.ente)+')':''}</option>`).join('')}</optgroup>`:''}
 </select></label><button class="btn">Collega</button></form>
 <p class="small mut">Una classe o un'offerta dell'ente compare qui e nella vista del referente; chi vi entra vede anche le galassie riservate del suo percorso.</p>`;
}

/* ---------- azioni ---------- */
/**
 * Crea o modifica un ente con la RPC dextera_admin_ente_salva (conferma se nessuna galassia o se si archivia), poi riapre la scheda.
 * @param {HTMLFormElement} f Modulo #eform.
 * @returns {Promise<void>}
 */
async function salva(f){
 const en=E(),x=en.edit||{},F=f.elements;
 const posti=F.posti.value.trim(),p={id:x.id||F.id.value.trim(),nome:F.nome.value.trim(),posti:posti?Number(posti):null,dal:F.dal.value||null,al:F.al.value||null,
  nota:F.nota.value.trim()||null,archiviato:!!(F.arch&&F.arch.checked),percorsi:[...f.querySelectorAll('[name=perc]:checked')].map(i=>i.value),nuovo:!x.id};
 if(!p.percorsi.length&&!confirm('Nessuna galassia scelta: i membri dell\'ente non vedranno galassie riservate. Salvare lo stesso?'))return;
 if(p.archiviato&&!x.archiviato&&!confirm('Archiviare l\'ente? Il codice smette di valere e i membri non vedono più le sue galassie riservate (i progressi restano).'))return;
 H.say('Salvo…');
 const {data,error}=await H.V.sb.rpc('dextera_admin_ente_salva',{p});
 if(error){H.status(errT(error),true);return;}
 en.edit=null;await loadEnti();await openEnte(data?.id||p.id);H.say(p.nuovo?'Ente creato: il codice è '+(data?.codice||'')+'.':'Ente salvato.');
}
/**
 * Scarica il CSV dei membri dell'ente aperto (punto e virgola, BOM); l'email solo se il server l'ha data.
 * @returns {void}
 */
function csv(){
 const d=E().det;if(!d)return;
 const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
 const em=(d.membri||[]).some(x=>x.email); // l'email arriva ad amministratori, segreteria e referente
 const rows=[['nome utente','nome e cognome',...(em?['email']:[]),'entrato il','via','xp','ultima attività'].map(q).join(';'),...(d.membri||[]).map(x=>[x.nome,x.nome_vero,...(em?[x.email]:[]),String(x.entrato_il||'').slice(0,10),x.via,x.xp,x.ultimo].map(q).join(';'))];
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['﻿'+rows.join('\n')],{type:'text/csv'}));a.download=`ente-${d.id}-membri.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
/**
 * Invio dei moduli della sezione: offerta e ruoli (moduli collegati), ente, ricerca di persone (RPC dextera_admin_cerca), collegamento,
 * marchio, intestazione, pagamento, app e accesso, cosa si vede.
 * @param {HTMLFormElement} f Modulo inviato.
 * @returns {boolean} true se il modulo è di questo modulo (il chiamante fa preventDefault).
 */
export function entiSubmit(f){
 if(offertaSubmit(f))return true;
 if(ruoliSubmit(f))return true;
 const id=f.getAttribute('id');
 if(id==='eform'){salva(f);return true;}
 if(id==='efindf'){const q=f.q.value.trim();if(q.length<2){H.status('Scrivi almeno 2 caratteri.',true);return true;}
  const en=E();H.V.sb.rpc('dextera_admin_cerca',{p_q:q}).then(({data,error})=>{if(error)H.status(errT(error),true);en.find={q,res:data||[]};H.render();H.$('endet')?.querySelector('[data-a=emembro]')?.focus();});return true;}
 if(id==='ecollf'){const [t,x]=String(f.x.value).split(':');coll(t,x,E().open);return true;}
 if(id==='emarchf'){const F=f.elements,en=E(),p={app_nome:F.app_nome.value.trim(),colore:F.nocol.checked?'':F.colore.value,dominio:F.dominio.value.trim().toLowerCase().replace(/^https?:\/\//,'').replace(/\/.*$/,'')};
  p.colore_scuro=F.nocol.checked||F.auto.checked?'':F.colore_scuro.value;
  if(en.logo!==undefined)p.logo=en.logo||'';
  if(en.logoS!==undefined)p.logo_scuro=en.logoS||'';
  // dimensione nel riquadro: si salva come percentuale (logo_scala), l'immagine resta com'è (prima si rimpiccioliva l'immagine e il cursore tornava a 100%)
  p.logo_scala=F.scala?+F.scala.value:100;p.logo_scuro_scala=F.scalas?+F.scalas.value:100;
  salvaDati(p,'Marchio salvato: i membri lo vedono alla prossima apertura dell\'app con la rete.');return true;}
 if(id==='eintf'){const F=f.elements,p={};for(const k of ['intestazione','codice','indirizzo','email','telefono','firmatario','firmatario_ruolo','sigla'])p[k]=F[k].value.trim();
  p.sigla=p.sigla.toUpperCase();p.incassa=F.incassa.checked;
  if(p.incassa&&!E().det?.incassa&&!confirm('L\'ente incassa: le ricevute delle sue offerte avranno la sua intestazione e la sua numerazione, e il pagamento online di quelle offerte andrà sul suo account Stripe, se lo collega (altrimenti si registra a mano). Continuare?'))return true;
  salvaDati(p,'Intestazione salvata.');return true;}
 if(id==='epagaf'){paga(f);return true;}
 if(id==='eappf'){salvaApp(f);return true;}
 if(id==='evistaf'){salvaVista(f);return true;}
 return false;
}
/**
 * Registra il pagamento di una rata di un'offerta dell'ente con la RPC dextera_ente_rata_paga (referente con il permesso dei pagamenti).
 * @param {HTMLFormElement} f Modulo #epagaf (data-id della rata, data, metodo, rif).
 * @returns {Promise<void>}
 * Effetti: E().det dalla risposta, E().paga; H.render(); annuncia il numero della ricevuta.
 */
async function paga(f){
 const en=E(),b=f.querySelector('button.acc');b.disabled=true;H.say('Registro…');
 const {data,error}=await H.V.sb.rpc('dextera_ente_rata_paga',{p_rata:f.dataset.id,p_data:f.data.value,p_metodo:f.metodo.value,p_riferimento:f.rif.value.trim()||null});
 if(error){b.disabled=false;H.status(errM(error),true);return;}
 const x=(data?.rate||[]).find(r=>r.id===f.dataset.id);
 en.det=data;en.paga=null;H.render();H.say('Pagamento registrato'+(x?.ricevuta?': ricevuta '+x.ricevuta.numero+'.':'.'));
}
/**
 * Collega o scollega una classe o un'offerta con la RPC dextera_admin_ente_collega, poi ricarica elenco e scheda.
 * @param {'classe'|'offerta'} t Tipo.
 * @param {string} x Id.
 * @param {string|null} ente Ente; null scollega.
 * @returns {Promise<void>}
 */
async function coll(t,x,ente){
 const {error}=await H.V.sb.rpc('dextera_admin_ente_collega',{p_tipo:t,p_id:x,p_ente:ente||null});
 if(error){H.status(errT(error),true);return;}
 const en=E(),o=E().open;await loadEnti();await openEnte(o);H.say(ente?'Collegata all\'ente.':'Scollegata dall\'ente.');
}
/**
 * Clic con data-a della sezione Enti (prefissi 'ex' ai ruoli, 'eo…' all'offerta): apri, nuovo, modifica, parti della scheda, copia, codice
 * nuovo (RPC dextera_admin_ente_codice), membri (dextera_admin_ente_membro), staff (dextera_admin_ente_staff), scollega, CSV, loghi, icone,
 * immagini dell'accesso, pagamenti, ricevute e ricevuta di prova.
 * @param {string} a Azione.
 * @param {HTMLElement} b Elemento cliccato.
 * @returns {Promise<boolean>} true se l'azione è stata gestita.
 */
export async function entiClick(a,b){
 const en=E(),V=H.V;
 if(/^ex/.test(a))return ruoliClick(a,b);
 if(/^eo(edit|cancel|togli)$/.test(a))return offertaClick(a,b);
 switch(a){
  case 'enew':en.edit={};H.render();H.$('eform')?.nome?.focus();break;
  case 'eedit':en.edit=en.list.find(x=>x.id===b.dataset.id)||{...en.det};H.render();H.$('eform')?.nome?.focus();break;
  case 'ecancel':en.edit=null;H.render();break;
  case 'eopen':await openEnte(b.dataset.id);H.$('en-t')?.focus?.();break;
  case 'ecru':loadCruscotto(en.open,+b.dataset.v);break;
  case 'estr':en.sub='str';loadStrEnte(en.open,b.dataset.v);H.render();scrollTo({top:0,behavior:'auto'});document.querySelector('#sx-t')?.focus();break; // v0.211.1
  case 'esub':en.sub=b.dataset.v;if(en.sub==='gen')loadCruscotto(en.open);if(en.sub==='str')loadStrEnte(en.open);if(en.sub==='stu')loadStuEnte(en.open);if(en.sub==='vista'&&solo()&&puo(en.det,'contenuti'))loadStrEnte(en.open);if(en.sub==='cas')loadEnteCasate(en.open);if(en.sub==='arc')loadArchivio(en.open);if(en.sub==='cls')loadClassiEnte(en.open);if(en.sub==='stud'||en.sub==='badge'){if(H.V.sd)H.V.sd.open=null;loadSub(en.open,en.sub);if(en.sub==='stud')loadEnteCasate(en.open);}H.render();document.querySelector(`[data-a=esub][data-v=${en.sub}]`)?.focus();break;
  case 'ecopy':try{await navigator.clipboard.writeText(b.dataset.v);H.say('Copiato.');}catch(e){H.say(b.dataset.v);}break;
  case 'ecode':if(!confirm('Fare un codice nuovo? Il codice e il link d\'ingresso di adesso smettono di valere; chi è già nell\'ente resta.'))break;
   {const {data,error}=await V.sb.rpc('dextera_admin_ente_codice',{p_ente:b.dataset.id});if(error){H.status(errT(error),true);break;}await openEnte(b.dataset.id);H.say('Codice nuovo: '+data+'.');}break;
  case 'efind':en.find=en.find?null:{q:'',res:null};H.render();if(en.find)H.$('efindf')?.q?.focus();break;
  case 'emembro':{const {error}=await V.sb.rpc('dextera_admin_ente_membro',{p_ente:en.open,p_user:b.dataset.id,p_dentro:true});if(error){H.status(errT(error),true);break;}await openEnte(en.open);if(V.en.list&&!solo())loadEnti();H.say('Aggiunto ai membri.');}break;
  case 'etogli':if(!confirm('Togliere questa persona dall\'ente? Libera il posto e non vede più le galassie riservate dell\'ente. I suoi progressi restano.'))break;
   {const {error}=await V.sb.rpc('dextera_admin_ente_membro',{p_ente:en.open,p_user:b.dataset.id,p_dentro:false});if(error){H.status(errT(error),true);break;}if(H.V.sd){H.V.sd.open=null;H.V.sd.stud=null;}await openEnte(en.open);if(!solo())loadEnti();H.say('Tolto dall\'ente.');}break;
  case 'estaff':{const r=b.dataset.r||null;if(!r&&!confirm('Togliere questa persona dallo staff dell\'ente? Non vedrà più l\'ente nel gestionale.'))break;
   const {error}=await V.sb.rpc('dextera_admin_ente_staff',{p_ente:en.open,p_user:b.dataset.id,p_ruolo:r});if(error){H.status(errT(error),true);break;}await openEnte(en.open);H.say(r?'Ora è '+r+' dell\'ente.':'Tolto dallo staff.');}break;
  case 'ecoll':if(confirm('Scollegare dall\'ente?'))await coll(b.dataset.t,b.dataset.id,null);break;
  case 'ecsv':csv();break;
  case 'euser':V.tab='utenti';V.chosen=true;H.render();await H.loadUser(b.dataset.id);break;
  case 'elogo':H.$('elogof')?.click();break;
  case 'elogos':H.$('elogosf')?.click();break;
  case 'elogosvia':bozzaMarchio();en.logoS=null;H.render();H.say('Logo negativo tolto: «Salva marchio e dominio» per confermare.');break;
  case 'elogovia':bozzaMarchio();en.logo=null;H.render();H.say('Logo tolto: «Salva marchio e dominio» per confermare.');break;
  case 'eicona':H.$('eiconaf')?.click();break;
  case 'efav':H.$('efavf')?.click();break;
  case 'eiconavia':bozzaApp();Object.assign(en.ad,{src:null,icona:null,icona_m:null});H.render();H.say('Icona tolta: «Salva app e accesso» per confermare (si torna all\'icona di Dextera).');break;
  case 'efavvia':bozzaApp();Object.assign(en.ad,{fsrc:null,favicon:null});H.render();H.say('La scheda del browser userà l\'icona dell\'app: «Salva app e accesso» per confermare.');break;
  case 'eacc':H.$('eaccf')?.click();break;
  case 'eaccs':H.$('eaccsf')?.click();break;
  case 'eaccvia':bozzaApp();en.ad.acc=null;H.render();H.say('Immagine in positivo tolta: «Salva app e accesso» per confermare.');break;
  case 'eaccsvia':bozzaApp();en.ad.accS=null;H.render();H.say('Immagine in negativo tolta: «Salva app e accesso» per confermare.');break;
  case 'eappann':en.ad=null;H.render();H.say('Modifiche annullate.');break;
  case 'epaga':en.paga=b.dataset.id||null;H.render();if(en.paga)document.querySelector('#epagaf [name=metodo]')?.focus();break;
  case 'ericev':{const x=(en.det?.rate||[]).find(r=>r.id===b.dataset.id);if(x?.ricevuta){scaricaRicevuta(x.ricevuta);H.say('Ricevuta '+x.ricevuta.numero+' scaricata.');}}break;
  case 'eprova':{const f=H.$('eintf'),F=f&&f.elements,d=en.det||{};if(!F)break;
   scaricaRicevuta({numero:(F.sigla.value.trim().toUpperCase()||'SIGLA')+'-'+new Date().getFullYear()+'-0000',data:new Date().toISOString().slice(0,10),importo_cent:30000,metodo:'bonifico',riferimento:'PROVA',
    intestatario:'Mario Rossi',codice_fiscale:'RSSMRA80A01H501U',descrizione:'Iscrizione «Corso di prova» – rata 1 di 2',
    emittente:{intestazione:F.intestazione.value.trim()||d.nome,indirizzo:F.indirizzo.value.trim(),codice:F.codice.value.trim(),email:F.email.value.trim(),telefono:F.telefono.value.trim()}});
   H.say('Ricevuta di prova scaricata (non è registrata).');}break;
  default:return false;
 }
 return true;
}
