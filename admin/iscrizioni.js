/* Iscrizioni e pagamenti (file supabase/migrations/20261215090000_dextera_iscrizioni.sql), per amministratori e segreteria.
   Sezione «🎓 Iscrizioni» del menu con quattro viste: Iscrizioni (elenco con filtri e CSV, scheda con stato, rate, pagamenti e ricevute),
   Offerte (corso o percorso con anno, prezzo e piano delle rate, classe e prodotto facoltativi, aperta alle richieste dall'app),
   Insoluti (rate scadute, con CSV) e Ricevute (intestazione della scuola o dell'ente sulle ricevute). Nella scheda di una persona (Utenti)
   il riquadro «Iscrizioni» con «Iscrivi a…»; nella vista Iscrizioni «+ Iscrivi uno studente» (cerca la persona, sceglie l'offerta) e in
   Utenti, con le persone selezionate, «🎓 Iscrivi a un'offerta…» (una chiamata di dextera_admin_iscrivi per persona, con il riepilogo). Pagamento registrato a mano (bonifico, contanti, POS, carta, altro) oppure online con Stripe:
   vista «Online» (file 20261217090000_dextera_stripe.sql) con l'interruttore spento / prova / vero (vero solo per il super amministratore) e
   l'elenco dei pagamenti online (doppi e da controllare in evidenza, link alla dashboard di Stripe per i rimborsi).
   Importi in centesimi sul server, in euro nella pagina. Tutto il testo passa da esc(). */
import {ricevutaPdf,scaricaRicevuta,euro,METODI} from '../js/ricevuta.js';
import {inCestino} from './archivio.js'; // v0.204.0
import {sbHtml} from './sblocco.js'; // v0.272.0: come si aprono i satelliti (Livello 1 senza docente)
import {prezziHtml,prezziInput,prezziLeggi,prezziRighe,prezzoNuovo,prezziRiassunto,HINT_PREZZI} from './prezzi.js'; // v0.217.0
import {ruoliEnte,mettiNellEnte} from './account.js'; // v0.209.0: iscrivendo, la persona entra anche in un ente con un ruolo
export const SQL_ISCR='supabase/migrations/20261215090000_dextera_iscrizioni.sql';
export const SQL_STRIPE='supabase/migrations/20261217090000_dextera_stripe.sql';
let H=null; // {V, $, esc, day, dt, status, say, errText, render, loadUser}
export const initIscr=h=>{H=h;};
const missing=e=>/PGRST202|Could not find the function|schema cache/i.test(((e&&e.message)||'')+' '+((e&&e.code)||''));
const HINT={dextera_rate_somma:'La somma delle rate deve essere uguale al prezzo.',dextera_rata:'Una rata non è valida: serve un importo maggiore di zero e la data di scadenza.',
 dextera_rate_troppe:'Al massimo 24 rate.',dextera_offerta_nome:'Scrivi il nome dell\'offerta.',dextera_prezzo:'Prezzo non valido.',dextera_offerta:'Dati non validi.',
 dextera_iscritto:'Questa persona ha già un\'iscrizione aperta a questa offerta.',dextera_stato:'Questo cambio di stato non è ammesso.',
 dextera_pagata:'La rata è già pagata.',dextera_immediato:'L\'acquisto immediato vuole un prodotto e un prezzo.',dextera_prodotto_ente:'Questo prodotto è di un ente: si usa solo nelle offerte collegate a quell\'ente.',dextera_non_pagata:'La rata non risulta pagata.',dextera_metodo:'Scegli il metodo di pagamento.',
 dextera_data:'Data del pagamento non valida (non può essere nel futuro).',dextera_motivo:'Scrivi il motivo.',dextera_filtro:'Filtro non valido.',dextera_trovata:'Non esiste più.',dextera_online_modo:'Modalità non valida.',
 dextera_admin:'Solo il super amministratore può accendere o spegnere i pagamenti veri.'};
Object.assign(HINT,HINT_PREZZI); // v0.217.0
const err=e=>e&&HINT[e.hint]?HINT[e.hint]:missing(e)?'Sul server manca il file '+SQL_ISCR+': l\'autore deve applicarlo dallo SQL Editor di Supabase (dopo aver pubblicato l\'app).':H.errText(e);
const e_=s=>H.esc(s);
export const STATI={richiesta:'Richiesta',attiva:'Attiva',sospesa:'Sospesa',ritirata:'Ritirata',conclusa:'Conclusa',rifiutata:'Rifiutata'};
const STATO_IC={richiesta:'📨',attiva:'✅',sospesa:'⏸️',ritirata:'🚪',conclusa:'🏁',rifiutata:'✖️'};
const oggi=()=>new Date().toLocaleDateString('sv',{timeZone:'Europe/Rome'});
// «1.234,56», «1234.56», «300» → centesimi (NaN se non è un importo)
export function parseEuro(s){
 let t=String(s??'').replace(/[€\s]/g,'');if(!t)return NaN;
 if(/,/.test(t))t=t.replace(/\./g,'').replace(',','.');else if(/^\d{1,3}(\.\d{3})+$/.test(t))t=t.replace(/\./g,'');
 if(!/^\d+(\.\d{1,2})?$/.test(t))return NaN;
 return Math.round(Number(t)*100);
}
const eur=c=>(Number(c||0)/100).toLocaleString('it-IT',{minimumFractionDigits:2,maximumFractionDigits:2});
const addMonths=(iso,n)=>{const d=new Date(iso+'T12:00:00');const g=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+n);d.setDate(Math.min(g,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));return d.toISOString().slice(0,10);};
const I=()=>H.V.isc||(H.V.isc={vista:'iscr',off:null,list:null,filt:{offerta:'',stato:'aperte',q:''},det:null,sel:null,edit:null,rate:null,paga:null,ins:null,err:'',prodotti:null,classi:null,onl:null,onlFilt:'',nuovo:null});
const nomeP=x=>[x.nome,x.cognome].filter(Boolean).join(' ')||x.persona||x.email||'(senza nome)';
const offNome=x=>x.offerta+(x.anno?' '+x.anno:'');

/* ---------- dati ---------- */
export async function loadIscr(){
 const V=H.V,s=I();
 const [o,l]=await Promise.all([V.sb.rpc('dextera_admin_offerte'),V.sb.rpc('dextera_admin_iscrizioni',{p:listP()})]);
 if(o.error){s.err=err(o.error);s.missing=missing(o.error);s.off={offerte:[],richieste:0,insolute:0,conf:{}};s.list=[];H.render();return;}
 s.err='';s.missing=false;s.off=o.data;s.list=l.error?[]:l.data||[];if(l.error)s.err=err(l.error);
 if(s.vista==='ins'&&!s.ins)loadIns();
 loadOnline(true);
 H.render();
}
// pagamenti online (Stripe); quiet = senza messaggi (per il numero nel menu delle viste)
async function loadOnline(quiet){
 const s=I();const {data,error}=await H.V.sb.rpc('dextera_admin_pagamenti_online',{p:{stato:s.onlFilt||null}});
 if(error){s.onl={missing:missing(error),err:missing(error)?'':err(error),pagamenti:[]};}else s.onl=data;
 H.render();if(!quiet&&!error)H.say(data.pagamenti.length+(data.pagamenti.length===1?' pagamento online.':' pagamenti online.'));
}
const listP=()=>{const f=I().filt;return {offerta:f.offerta||null,stato:f.stato||null,q:f.q||null};};
async function loadList(){
 const s=I();const {data,error}=await H.V.sb.rpc('dextera_admin_iscrizioni',{p:listP()});
 s.list=error?[]:data||[];s.err=error?err(error):'';H.render();
 H.say(error?s.err:s.list.length+(s.list.length===1?' iscrizione.':' iscrizioni.'));
}
async function loadOff(){const s=I();const {data,error}=await H.V.sb.rpc('dextera_admin_offerte');if(!error)s.off=data;else s.err=err(error);H.render();}
async function loadIns(){const s=I();const {data,error}=await H.V.sb.rpc('dextera_admin_insoluti');s.ins=error?[]:data||[];if(error)s.err=err(error);H.render();}
async function openDet(id,focus=true){
 const s=I();s.sel=id;s.nuovo=null;s.det=null;s.rate=null;s.paga=null;H.render();
 const {data,error}=await H.V.sb.rpc('dextera_admin_iscrizione',{p_id:id});
 if(s.sel!==id)return;
 s.det=error?{err:err(error)}:data;H.render();
 if(focus){const t=H.$('isd-t');if(t){t.tabIndex=-1;t.focus();}}
}
async function loadExtra(){
 const s=I(),V=H.V;
 if(!s.prodotti){const {data}=await V.sb.rpc('dextera_admin_prodotti');s.prodotti=data||[];}
 if(!s.classi){const {data}=await V.sb.rpc('dextera_admin_classi');s.classi=(data||[]).filter(c=>!c.archiviata);}
 H.render();
}

/* ---------- disegno ---------- */
const VISTE=[['iscr','Iscrizioni'],['off','Offerte'],['ins','Insoluti'],['onl','💳 Online'],['conf','Ricevute']];
export function iscrHtml(){
 const s=I(),o=s.off;
 if(!o)return '<div class="box"><h2>Iscrizioni e pagamenti</h2><p class="mut">Carico…</p></div>';
 if(s.missing)return `<div class="box"><h2>Iscrizioni e pagamenti</h2><p class="msg err">${e_(s.err)}</p></div>`;
 const cnt={iscr:o.richieste,ins:o.insolute,onl:s.onl&&s.onl.da_controllare};
 return `<div class="box"><h2>Iscrizioni e pagamenti</h2>
  <p class="small mut">Lo studente paga fuori dall'app (bonifico, contanti, POS…) e qui registri il pagamento, oppure paga online con Stripe se lo accendi (vista «Online»): la ricevuta (non fiscale) la scaricate tu e lo studente. Le offerte aperte si possono chiedere dall'app, in ⚙️ Impostazioni.</p>
  <div class="seg tabs" role="group" aria-label="Vista">${VISTE.map(([k,t])=>`<button type="button" data-a="isvista" data-v="${k}" aria-pressed="${s.vista===k}">${t}${cnt[k]?` <span class="pill" aria-label="${cnt[k]} ${k==='iscr'?'richieste da confermare':k==='onl'?'pagamenti online da controllare':'rate scadute'}">${cnt[k]}</span>`:''}</button>`).join('')}</div>
  ${s.err?`<p class="msg err" role="alert">${e_(s.err)}</p>`:''}</div>
  ${s.vista==='off'?offHtml():s.vista==='ins'?insHtml():s.vista==='onl'?onlHtml():s.vista==='conf'?confHtml():listHtml()}`;
}

function listHtml(){
 const s=I(),f=s.filt,l=s.list;
 return `<div class="cols"><div class="box">
  <form id="isfilt" class="ufilt" role="search" aria-label="Filtra le iscrizioni">
   <label class="f">Cerca (nome, cognome, email)<input type="search" name="q" maxlength="100" value="${e_(f.q)}" autocomplete="off"></label>
   <label class="f">Offerta<select name="offerta"><option value="">Tutte</option>${s.off.offerte.map(x=>`<option value="${e_(x.id)}"${f.offerta===x.id?' selected':''}>${e_(x.nome+(x.anno?' '+x.anno:''))}${x.archiviata?' (archiviata)':''}</option>`).join('')}</select></label>
   <label class="f">Stato<select name="stato">${[['aperte','Aperte (richieste, attive, sospese)'],['richiesta','Richieste da confermare'],['attiva','Attive'],['sospesa','Sospese'],['insolute','Con rate scadute'],['conclusa','Concluse'],['ritirata','Ritirate'],['rifiutata','Rifiutate'],['','Tutte']].map(([k,t])=>`<option value="${k}"${f.stato===k?' selected':''}>${t}</option>`).join('')}</select></label>
   <div class="row"><button class="btn acc">Filtra</button><button type="button" class="btn" data-a="iscsv"${l&&l.length?'':' disabled'}>⬇️ Esporta CSV</button></div>
  </form>
  <div class="row"><button type="button" class="btn acc" data-a="isnuovo" aria-expanded="${!!s.nuovo}">➕ Iscrivi uno studente</button></div>
  ${l==null?'<p class="mut">Carico…</p>':l.length?`<p class="small mut" role="status">${l.length} ${l.length===1?'iscrizione':'iscrizioni'}</p><ul class="list">${l.map(x=>`<li><button data-a="isopen" data-id="${e_(x.id)}" aria-current="${s.sel===x.id}"><span><b>${e_(nomeP(x))}</b> · ${e_(offNome(x))}<br>
    <span class="small mut">${STATO_IC[x.stato]||''} ${e_(STATI[x.stato]||x.stato)} · pagato ${euro(x.pagato_cent)} di ${euro(x.prezzo_cent)}${x.scadute?` · <b>⚠️ ${x.scadute} ${x.scadute===1?'rata scaduta':'rate scadute'}</b>`:x.prossima?' · prossima '+H.day(x.prossima):''}</span></span></button></li>`).join('')}</ul>`
   :'<p class="mut">Nessuna iscrizione con questi filtri.</p>'}
 </div><div id="isdet">${s.nuovo?nuovoHtml():s.sel?detHtml():''}</div></div>`;
}
const offAperte=()=>(I().off?.offerte||[]).filter(x=>!x.archiviata);
const offOpts=()=>offAperte().map(x=>`<option value="${e_(x.id)}">${e_(x.nome+(x.anno?' '+x.anno:''))} · ${euro(x.prezzo_cent)}${x.rate&&x.rate.length>1?' in '+x.rate.length+' rate':''}</option>`).join('');
// v0.209.0 (chiesto dall'autore il 16/12/2026): «Metti anche nell'ente», con il ruolo nell'ente (studente o staff, anche i ruoli nuovi)
function entiLista(){
 const s=I();
 if(s.enti===undefined){s.enti=null;H.V.sb.rpc('dextera_admin_enti').then(r=>{s.enti=r.error?[]:((r.data&&r.data.enti)||[]).filter(x=>!x.archiviato);H.render();});}
 return s.enti||[];
}
function enteCampi(){
 const L=entiLista();if(!L.length)return '';
 return `<fieldset class="f"><legend class="small">Metti anche nell'ente (facoltativo)</legend>
  <label class="f">Ente<select name="ente"><option value="">Nessuno</option>${L.map(x=>`<option value="${e_(x.id)}">${e_(x.nome)}</option>`).join('')}</select></label>
  <label class="f">Ruolo nell'ente<select name="eruolo">${ruoliEnte().map(([k,t])=>`<option value="${e_(k)}">${e_(t)}</option>`).join('')}</select></label>
  <p class="small mut">Lo studente dell'ente occupa un posto del contratto; con un ruolo dello staff vede il gestionale dell'ente.</p></fieldset>`;
}
// iscrivi uno studente dalla vista Iscrizioni: cerca la persona, poi sceglie l'offerta
function nuovoHtml(){
 const n=I().nuovo;
 if(!offAperte().length)return `<div class="box"><h2 id="isn-t">Iscrivi uno studente</h2><p class="mut">Non ci sono offerte: creane una nella vista <button type="button" class="lnk" data-a="isvista" data-v="off">Offerte</button>.</p>
  <div class="row"><button type="button" class="btn" data-a="isnuovo">Chiudi</button></div></div>`;
 return `<div class="box"><h2 id="isn-t">Iscrivi uno studente</h2>
  <form id="isncerca" role="search" aria-label="Cerca lo studente"><label class="f">Studente (nome utente, email, nome e cognome, codice fiscale, telefono)<input type="search" name="q" minlength="2" maxlength="100" value="${e_(n.q)}" autocomplete="off"></label>
   <div class="row"><button class="btn">Cerca</button></div></form>
  ${n.res==null?'':n.res.length?`<ul class="mlist" aria-label="Persone trovate">${n.res.map(p=>`<li class="row sp"><span><b>${e_(p.nome||'(senza nome)')}</b> <span class="small mut">${e_(p.email||'')}</span></span>
    <button type="button" class="btn mini${n.p&&n.p.id===p.id?' acc':''}" data-a="isnpick" data-id="${e_(p.id)}" aria-pressed="${!!(n.p&&n.p.id===p.id)}">${n.p&&n.p.id===p.id?'✓ Scelto':'Scegli'}</button></li>`).join('')}</ul>`:'<p class="mut">Nessuno trovato.</p>'}
  ${n.p?`<form id="isnform" aria-labelledby="isnf-t"><h3 id="isnf-t">Iscrivere ${e_(n.p.nome||n.p.email||'')}</h3>
   <label class="f">Offerta<select name="offerta">${offOpts()}</select></label>
   <label class="f">Nota della segreteria (facoltativa, non la vede lo studente)<input type="text" name="nota" maxlength="500" autocomplete="off"></label>
   ${enteCampi()}
   <p class="small mut">L'iscrizione è subito attiva con le rate del piano dell'offerta (poi le puoi cambiare). Se l'offerta ha una classe, lo studente ci entra; riceve una notifica.</p>
   <div class="row"><button class="btn acc">🎓 Iscrivi</button><button type="button" class="btn" data-a="isnuovo">Annulla</button></div></form>`
   :`<div class="row"><button type="button" class="btn" data-a="isnuovo">Annulla</button></div>`}</div>`;
}
// iscrive più persone (selezione di Utenti) alla stessa offerta, una alla volta, con il riepilogo
export async function iscriviTanti(ids){
 const s=I(),V=H.V;
 if(!s.off){const {data,error}=await V.sb.rpc('dextera_admin_offerte');if(error){H.status(err(error),true);return;}s.off=data;}
 if(!offAperte().length){H.status('Non ci sono offerte: creane una in Iscrizioni → Offerte.',true);return;}
 if(s.enti===undefined||s.enti===null){const r=await V.sb.rpc('dextera_admin_enti');s.enti=r.error?[]:((r.data&&r.data.enti)||[]).filter(x=>!x.archiviato);}
 const dlg=H.$('conferma');
 dlg.innerHTML=`<form method="dialog" id="isbulkf"><h2 id="conf-t">Iscrivere ${ids.length} ${ids.length===1?'persona':'persone'} a un'offerta?</h2>
  <label class="f">Offerta<select name="offerta">${offOpts()}</select></label>
  ${enteCampi()}
  <p class="small mut">Le iscrizioni sono subito attive, con le rate del piano dell'offerta; chi è già iscritto a quell'offerta si salta. Ognuno riceve una notifica.</p>
  <div class="row"><button class="btn" value="no" formnovalidate>Annulla</button><button class="btn acc" value="si">🎓 Iscrivi</button></div></form>`;
 const f=H.$('isbulkf');
 dlg.onclose=async()=>{if(dlg.returnValue!=='si')return;
  const off=f.offerta.value,o=offAperte().find(x=>x.id===off),en=f.ente?f.ente.value:'',er=f.eruolo?f.eruolo.value:'';let fatti=0,gia=0,nell=0;const errori=[];
  H.say('Iscrivo '+ids.length+(ids.length===1?' persona…':' persone…'));
  for(const id of ids){
   const {error}=await V.sb.rpc('dextera_admin_iscrivi',{p_user:id,p_offerta:off});
   if(!error)fatti++;else if(error.hint==='dextera_iscritto')gia++;else errori.push(err(error));
   if(en&&(!error||error.hint==='dextera_iscritto')){const n=await mettiNellEnte(V.sb,id,en,er);if(/^nell/.test(n))nell++;else errori.push(n);}
  }
  const msg=`«${o?o.nome+(o.anno?' '+o.anno:''):''}»: ${fatti} ${fatti===1?'iscritta':'iscritte'}`+(gia?`, ${gia} già ${gia===1?'iscritta':'iscritte'}`:'')+(en?`, ${nell} nell'ente`:'')+(errori.length?`, ${errori.length} non ${errori.length===1?'riuscita':'riuscite'} (${errori[0]})`:'')+'.';
  if(errori.length)H.status(msg,true);else H.say(msg);
  s.list=null;loadOff();
 };
 dlg.returnValue='';dlg.showModal();f.offerta.focus();
}

const AZ={richiesta:[['attiva','✅ Conferma l\'iscrizione','acc'],['rifiutata','Rifiuta…','bad']],attiva:[['sospesa','⏸️ Sospendi…',''],['conclusa','🏁 Concludi',''],['ritirata','Ritira…','bad']],
 sospesa:[['attiva','▶️ Riattiva','acc'],['ritirata','Ritira…','bad']],conclusa:[['attiva','▶️ Riattiva','']]};
function detHtml(){
 const s=I(),d=s.det;
 if(!d)return '<div class="box"><p class="mut">Carico…</p></div>';
 if(d.err)return `<div class="box"><p class="msg err">${e_(d.err)}</p></div>`;
 const o=d.offerta_dati||{},rate=d.rate||[],res=d.prezzo_cent-d.pagato_cent;
 return `<div class="box"><h2 id="isd-t">${e_(nomeP(d))}</h2>
  <dl class="kv"><dt>Offerta</dt><dd>${e_(offNome(d))}</dd><dt>Stato</dt><dd>${STATO_IC[d.stato]||''} ${e_(STATI[d.stato]||d.stato)}</dd>
   <dt>Email</dt><dd>${e_(d.email||'—')}</dd>${d.telefono?`<dt>Telefono</dt><dd>${e_(d.telefono)}</dd>`:''}
   <dt>Richiesta</dt><dd>${H.dt(d.richiesta_il)}</dd>${d.attivata_il?`<dt>Attivata</dt><dd>${H.dt(d.attivata_il)}${d.attivata_da?' da '+e_(d.attivata_da):''}</dd>`:''}
   <dt>Totale</dt><dd class="num">${euro(d.prezzo_cent)} · pagato ${euro(d.pagato_cent)}${res>0?' · da pagare '+euro(res):''}</dd>
   ${o.prodotto?`<dt>Contenuti</dt><dd>${d.accesso?'🔓 Accesso a «'+e_(o.prodotto_nome||o.prodotto)+'»'+(o.accesso_fino?' fino al '+H.day(o.accesso_fino):''):'🔒 Nessun accesso (serve una rata pagata con l\'iscrizione attiva)'}</dd>`:''}
   ${o.classe?`<dt>Classe</dt><dd>${e_(o.classe)}</dd>`:''}
   ${d.nota_studente?`<dt>Nota dello studente</dt><dd>${e_(d.nota_studente)}</dd>`:''}${d.nota?`<dt>Nota della segreteria</dt><dd>${e_(d.nota)}</dd>`:''}</dl>
  <div class="row">${(AZ[d.stato]||[]).map(([st,t,c])=>`<button class="btn ${c}" data-a="isstato" data-v="${st}">${t}</button>`).join('')}
   <button class="btn" data-a="isuser" data-id="${e_(d.user_id)}">👤 Scheda della persona</button></div>
  ${d.stato==='richiesta'?'<p class="small mut">Confermando, le rate si copiano dal piano dell\'offerta (poi le puoi cambiare) e lo studente riceve una notifica.</p>':''}
 </div>
 ${d.stato==='richiesta'?'':`<div class="box"><h3>Rate</h3>
  ${s.rate?rateEditor(s.rate,'isd'):rate.length?`<div class="tw"><table><thead><tr><th scope="col">N.</th><th scope="col">Scadenza</th><th scope="col" class="n">Importo</th><th scope="col">Stato e azioni</th></tr></thead><tbody>
   ${rate.map(r=>`<tr><th scope="row">${r.n}</th><td>${H.day(r.scadenza)}</td><td class="n">${euro(r.importo_cent)}</td>
    <td>${r.pagata_il?`✅ Pagata il ${H.day(r.pagata_il)} · ${e_(METODI[r.metodo]||r.metodo)}${r.riferimento?' · '+e_(r.riferimento):''}<br><span class="small">Ricevuta n. ${e_(r.ricevuta)}</span>`:r.scaduta?'⚠️ <b>Scaduta</b>':'⏳ Da pagare'}
    <div class="rowb">${r.pagata_il?`<button class="btn mini" data-a="isric" data-v="${e_(r.ricevuta)}">📄 Ricevuta</button> <button class="btn mini" data-a="isannulla" data-id="${e_(r.id)}">Annulla…</button>`
      :['attiva','sospesa','conclusa'].includes(d.stato)?`<button class="btn mini acc" data-a="ispaga" data-id="${e_(r.id)}" aria-expanded="${s.paga===r.id}">💶 Registra pagamento</button>`:''}</div></td></tr>
    ${s.paga===r.id?`<tr><td colspan="4">${pagaForm(r)}</td></tr>`:''}`).join('')}</tbody></table></div>`:'<p class="mut">Nessuna rata (iscrizione gratuita).</p>'}
  ${s.rate||!['attiva','sospesa','conclusa'].includes(d.stato)?'':'<div class="row"><button class="btn" data-a="israte">✏️ Cambia le rate da pagare</button></div>'}
 </div>`}
 ${(d.ricevute||[]).length?`<div class="box"><h3>Ricevute</h3><ul class="mlist">${d.ricevute.map(q=>`<li class="row sp"><span>n. <b>${e_(q.numero)}</b> · ${H.day(q.data)} · ${euro(q.importo_cent)}${q.annullata_il?` · <b>annullata</b> il ${H.day(q.annullata_il)}${q.motivo?' ('+e_(q.motivo)+')':''}`:''}</span>
   <button class="btn mini" data-a="isric" data-v="${e_(q.numero)}">📄 PDF</button></li>`).join('')}</ul></div>`:''}`;
}
function pagaForm(r){
 return `<form id="ispagaf" class="inset" data-id="${e_(r.id)}" aria-label="Pagamento della rata ${r.n}"><p class="small">Rata ${r.n}: <b>${euro(r.importo_cent)}</b></p>
  <div class="fgrid"><label class="f">Data del pagamento<input type="date" name="data" required max="${oggi()}" value="${oggi()}"></label>
  <label class="f">Metodo<select name="metodo" required>${['bonifico','contanti','pos','carta','altro'].map(k=>`<option value="${k}">${METODI[k]}</option>`).join('')}</select></label>
  <label class="f">Riferimento (facoltativo)<input type="text" name="rif" maxlength="100" placeholder="CRO, numero dello scontrino…" autocomplete="off"></label></div>
  <div class="row"><button class="btn acc">Registra e fai la ricevuta</button><button type="button" class="btn" data-a="ispaga" data-id="">Annulla</button></div></form>`;
}
// editor delle rate: righe {imp:'300,00', sc:'AAAA-MM-GG'}; pre = prefisso degli id (offerta o iscrizione)
function rateEditor(rows,pre){
 const tot=rows.reduce((a,r)=>a+(parseEuro(r.imp)||0),0);
 return `<div class="inset" id="${pre}-rate" role="group" aria-labelledby="${pre}-rate-t"><p id="${pre}-rate-t" class="small"><b>Rate${pre==='isd'?' da pagare':''}</b> · totale ${euro(tot)}</p>
  ${rows.length?`<div class="tw"><table><thead><tr><th scope="col">N.</th><th scope="col">Importo (€)</th><th scope="col">Scadenza</th><th scope="col"><span class="sr">Togli</span></th></tr></thead><tbody>
  ${rows.map((r,i)=>`<tr><th scope="row">${i+1}</th><td><input type="text" inputmode="decimal" data-ri="${i}" data-rk="imp" data-rp="${pre}" value="${e_(r.imp)}" aria-label="Importo della rata ${i+1}" size="8" ${Number.isNaN(parseEuro(r.imp))?'aria-invalid="true"':''}></td>
   <td><input type="date" data-ri="${i}" data-rk="sc" data-rp="${pre}" value="${e_(r.sc)}" aria-label="Scadenza della rata ${i+1}"></td>
   <td><button type="button" class="btn mini" data-a="isrdel" data-v="${i}" data-rp="${pre}" aria-label="Togli la rata ${i+1}">✕</button></td></tr>`).join('')}</tbody></table></div>`:'<p class="small mut">Nessuna rata.</p>'}
  <div class="row"><button type="button" class="btn" data-a="isradd" data-rp="${pre}">＋ Rata</button>
   ${pre==='isd'?'<button type="button" class="btn acc" data-a="isrsave">Salva le rate</button><button type="button" class="btn" data-a="isrcancel">Annulla</button>':''}</div></div>`;
}

function offHtml(){
 const s=I(),o=s.off;
 return `<div class="cols"><div class="box"><h3>Offerte</h3>
  <p class="small mut">Un'offerta è un corso o un percorso con anno e prezzo (per esempio «MCB 2026/27»). Con una classe l'iscritto ci entra da solo; con un prodotto, dalla prima rata pagata vede i contenuti a pagamento.</p>
  <div class="row"><button class="btn acc" data-a="isnew">＋ Nuova offerta</button></div>
  ${o.offerte.length?`<ul class="list">${o.offerte.filter(x=>!inCestino('offerta',x.id)).map(x=>`<li><button data-a="isoedit" data-id="${e_(x.id)}" aria-current="${s.edit&&s.edit.id===x.id}"><span><b>${e_(x.nome)}${x.anno?' '+e_(x.anno):''}</b>${x.archiviata?' · archiviata':x.aperta?' · 📨 aperta alle richieste':''}${x.immediato?' · 🛒 acquisto immediato':''}<br>
   <span class="small mut">${euro(x.prezzo_cent)}${x.rate.length>1?' in '+x.rate.length+' rate':''}${prezziRiassunto(x,e_)} · ${x.attive} ${x.attive===1?'iscritto':'iscritti'}${x.richieste?' · '+x.richieste+' da confermare':''} · incassato ${euro(x.incassato_cent)}${x.da_incassare_cent?' · da incassare '+euro(x.da_incassare_cent):''}</span></span></button></li>`).join('')}</ul>`:'<p class="mut">Nessuna offerta.</p>'}
 </div><div>${s.edit?offForm(s.edit):''}</div></div>`;
}
function offForm(x){
 const s=I(),V=H.V;
 const sel=(name,list,cur,none)=>`<select name="${name}"><option value="">${none}</option>${list.map(([k,t])=>`<option value="${e_(k)}"${k===(cur||'')?' selected':''}>${e_(t)}</option>`).join('')}</select>`;
 return `<form class="box" id="isoform" aria-labelledby="isof-t"><h3 id="isof-t">${x.id?'Modifica l\'offerta':'Nuova offerta'}</h3>
  <div class="fgrid"><label class="f">Nome<input type="text" name="nome" maxlength="100" required value="${e_(x.nome||'')}" placeholder="Per esempio: Massaggiatore e Capo Bagnino"></label>
  <label class="f">Anno (facoltativo)<input type="text" name="anno" maxlength="20" value="${e_(x.anno||'')}" placeholder="2026/27"></label>
  <label class="f">Percorso (facoltativo)${sel('percorso',Object.entries(V.percorsi||{}),x.percorso,'—')}</label>
  <label class="f">Classe in cui entra l'iscritto${s.classi?sel('classe_id',s.classi.map(c=>[c.id,c.nome]),x.classe_id,'Nessuna'):'<select name="classe_id" disabled><option>Carico…</option></select>'}</label>
  <label class="f">Contenuti a pagamento sbloccati${s.prodotti?sel('prodotto',s.prodotti.map(p=>[p.id,p.nome+(p.ente?' · '+(p.ente_nome||p.ente):'')]),x.prodotto,'Nessuno'):'<select name="prodotto" disabled><option>Carico…</option></select>'}</label>
  <label class="f">Accesso ai contenuti fino al (facoltativo)<input type="date" name="accesso_fino" value="${e_(x.accesso_fino||'')}"></label></div>
  <label class="f">Descrizione per lo studente (facoltativa)<textarea name="descrizione" maxlength="1000" rows="2">${e_(x.descrizione||'')}</textarea></label>
  <label class="f">Come pagare (IBAN, causale, orari della segreteria…)<textarea name="istruzioni" maxlength="2000" rows="3">${e_(x.istruzioni||'')}</textarea></label>
  <div class="fgrid"><label class="f">Prezzo totale (€)<input type="text" name="prezzo" inputmode="decimal" required value="${e_(x.prezzo)}" placeholder="900,00"></label>
  <label class="f">Numero di rate<select name="nrate">${[1,2,3,4,5,6,8,10,12].map(n=>`<option${n===(x.nrate||1)?' selected':''}>${n}</option>`).join('')}</select></label>
  <label class="f">Prima scadenza<input type="date" name="prima" value="${e_(x.prima||oggi())}"></label></div>
  <div class="row"><button type="button" class="btn" data-a="isrcalc">🧮 Calcola le rate (una al mese)</button></div>
  ${rateEditor(x.rate||[],'iso')}
  ${prezziHtml(x.pz||[],'iso',e_)}
  <label class="ck"><input type="checkbox" name="aperta"${x.aperta?' checked':''}> Aperta: gli studenti la vedono nell'app e possono chiedere l'iscrizione</label>
  <label class="ck"><input type="checkbox" name="immediato"${x.immediato?' checked':''}> 🛒 Acquisto immediato: nella Palestra i pacchetti con questo prodotto mostrano «Acquista»; si paga subito con Stripe, senza la conferma della segreteria (serve un prodotto; una sola rata, quella dell'acquisto)</label>
  ${x.id?`<label class="ck"><input type="checkbox" name="archiviata"${x.archiviata?' checked':''}> Archiviata (non si vede più nell'app né nei filtri)</label>${sbHtml('offerta',x.id)}`:''}
  <div class="row"><button class="btn acc">Salva l'offerta</button><button type="button" class="btn" data-a="isocancel">Annulla</button></div></form>`;
}

function insHtml(){
 const s=I(),l=s.ins;
 return `<div class="box"><h3>Insoluti</h3><p class="small mut">Rate scadute e non pagate delle iscrizioni attive o sospese. Lo studente riceve un promemoria 3 giorni prima della scadenza e uno quando la rata è scaduta.</p>
  <div class="row"><button class="btn" data-a="isinscsv"${l&&l.length?'':' disabled'}>⬇️ Esporta CSV</button></div>
  ${l==null?'<p class="mut">Carico…</p>':l.length?`<div class="tw"><table><thead><tr><th scope="col">Persona</th><th scope="col">Contatti</th><th scope="col">Offerta</th><th scope="col">Rata</th><th scope="col" class="n">Importo</th><th scope="col">Scadenza</th><th scope="col" class="n">Giorni</th></tr></thead><tbody>
   ${l.map(x=>`<tr><th scope="row"><button class="lnk" data-a="isopen" data-id="${e_(x.iscrizione)}">${e_(nomeP(x))}</button></th><td class="small">${e_(x.email||'')}${x.telefono?'<br>'+e_(x.telefono):''}</td><td>${e_(offNome(x))}${x.stato==='sospesa'?' (sospesa)':''}</td>
    <td>${x.n}</td><td class="n">${euro(x.importo_cent)}</td><td>${H.day(x.scadenza)}</td><td class="n">${x.giorni}</td></tr>`).join('')}</tbody></table></div>
   <p class="small"><b>Totale:</b> ${euro(l.reduce((a,x)=>a+x.importo_cent,0))}</p>`:'<p class="mut">Nessuna rata scaduta. 🎉</p>'}</div>`;
}
const ONL={aperto:'⏳ Aperto (lo studente è su Stripe)',pagato:'✅ Pagato',scaduto:'⌛ Scaduto senza pagare',doppio:'⚠️ Doppio: da rimborsare',
 da_controllare:'⚠️ Da controllare',rimborsato:'↩️ Rimborsato'};
const MODI=[['spento','Spento','Gli studenti pagano solo come dici nelle istruzioni dell\'offerta.'],
 ['prova','Prova','«Paga online» nell\'app con la chiave di prova di Stripe: nessun addebito vero (carta 4242 4242 4242 4242).'],
 ['vero','Pagamenti veri','Gli studenti pagano davvero con carta. Serve la chiave «live» di Stripe; lo accende solo il super amministratore.']];
// v0.219.0, v0.220.0: i pagamenti PayPal e Satispay degli enti (id «paypal_…», «satispay_…») stanno sul conto dell'ente: niente link a Stripe
const stripeLink=x=>x.payment_intent&&!/^(paypal|satispay)_/.test(x.payment_intent)&&!/^(paypal|satispay)_/.test(x.id||'')?`https://dashboard.stripe.com/${x.live?'':'test/'}payments/${encodeURIComponent(x.payment_intent)}`:'';
function onlHtml(){
 const s=I(),g=s.onl;
 if(!g)return '<div class="box"><p class="mut">Carico…</p></div>';
 if(g.missing)return `<div class="box"><h3>Pagamento online con Stripe</h3><p class="msg err">Sul server manca il file ${e_(SQL_STRIPE)}: l'autore deve applicarlo dallo SQL Editor di Supabase (dopo aver pubblicato l'app).</p></div>`;
 if(g.err)return `<div class="box"><p class="msg err">${e_(g.err)}</p></div>`;
 const l=g.pagamenti||[];
 return `<form class="box" id="isonl" aria-labelledby="isonl-t"><h3 id="isonl-t">Pagamento online con Stripe</h3>
  <p class="small mut">Con il pagamento acceso, accanto a ogni rata da pagare lo studente trova «💳 Paga online» e paga sulla pagina di Stripe (la carta non passa da Dextera). La rata risulta pagata da sola, con la ricevuta, appena Stripe conferma. I rimborsi si fanno dalla dashboard di Stripe: un rimborso completo annulla da solo il pagamento della rata.</p>
  <fieldset><legend class="small">Modalità</legend>${MODI.map(([k,t,d])=>`<label class="ck"><input type="radio" name="modo" value="${k}"${g.modo===k?' checked':''}${(k==='vero'||g.modo==='vero')&&!H.V.super&&g.modo!==k?' disabled':''}> <span><b>${t}</b><br><span class="small mut">${d}</span></span></label>`).join('')}</fieldset>
  ${g.modo==='vero'?'<p class="small"><b>🔴 Pagamenti veri accesi.</b></p>':g.modo==='prova'?'<p class="small">🧪 Prova accesa: nessun addebito vero.</p>':''}
  <div class="row"><button class="btn acc">Salva la modalità</button></div></form>
 <div class="box"><div class="row sp"><h3>Pagamenti online</h3>
  <label class="f">Mostra <select id="isonlf"><option value=""${!s.onlFilt?' selected':''}>Tutti tranne gli scaduti</option><option value="tutti"${s.onlFilt==='tutti'?' selected':''}>Tutti</option>
   ${['doppio','da_controllare','pagato','rimborsato','aperto','scaduto'].map(k=>`<option value="${k}"${s.onlFilt===k?' selected':''}>${e_(ONL[k].replace(/^\S+\s/,''))}</option>`).join('')}</select></label></div>
  ${g.da_controllare?`<p class="msg err">⚠️ ${g.da_controllare} ${g.da_controllare===1?'pagamento da controllare':'pagamenti da controllare'}: rata già pagata in un altro modo (rimborsa da Stripe) o importo diverso.</p>`:''}
  ${l.length?`<div class="tw"><table><thead><tr><th scope="col">Quando</th><th scope="col">Persona</th><th scope="col">Rata e importo</th><th scope="col">Stato</th></tr></thead><tbody>
   ${l.map(x=>`<tr><td class="small">${H.dt(x.pagato_il||x.creato_il)}${x.live?'':'<br><span class="mut">prova</span>'}</td>
    <th scope="row">${x.iscrizione?`<button class="lnk" data-a="isopen" data-id="${e_(x.iscrizione)}">${e_(nomeP(x))}</button>`:e_(nomeP(x))}<br><span class="small mut">${e_(x.email||'')}</span></th>
    <td>${x.offerta?e_(offNome(x)):'—'}${x.n?' · rata '+x.n:''}<br><b class="num">${euro(x.importo_cent)}</b></td>
    <td>${e_(ONL[x.stato]||x.stato)}${x.ricevuta?`<br><span class="small">Ricevuta n. ${e_(x.ricevuta)}</span>`:''}${x.nota?`<br><span class="small">${e_(x.nota)}</span>`:''}
     ${stripeLink(x)?`<div class="rowb"><a class="btn mini" href="${e_(stripeLink(x))}" target="_blank" rel="noopener noreferrer">Apri su Stripe ↗</a></div>`:''}</td></tr>`).join('')}</tbody></table></div>`
   :'<p class="mut">Nessun pagamento online.</p>'}</div>`;
}
function confHtml(){
 const c=I().off.conf||{};
 return `<form class="box" id="isconf" aria-labelledby="isc-t"><h3 id="isc-t">Intestazione delle ricevute</h3>
  <p class="small mut">Compare in alto su ogni ricevuta nuova (quelle già fatte tengono l'intestazione di quando sono state emesse). Ricevute non fiscali: la fattura resta al programma di contabilità.</p>
  <div class="fgrid"><label class="f">Scuola o ente<input type="text" name="intestazione" maxlength="120" value="${e_(c.intestazione||'')}"></label>
  <label class="f">Indirizzo<input type="text" name="indirizzo" maxlength="200" value="${e_(c.indirizzo||'')}"></label>
  <label class="f">Codice fiscale o partita IVA<input type="text" name="codice" maxlength="40" value="${e_(c.codice||'')}"></label>
  <label class="f">Email<input type="email" name="email" maxlength="120" value="${e_(c.email||'')}"></label>
  <label class="f">Telefono<input type="tel" name="telefono" maxlength="40" value="${e_(c.telefono||'')}"></label></div>
  <label class="f">Nota in fondo alla ricevuta<input type="text" name="nota" maxlength="300" value="${e_(c.nota||'')}" placeholder="Ricevuta non fiscale."></label>
  <div class="row"><button class="btn acc">Salva l'intestazione</button><button type="button" class="btn" data-a="isprova">📄 Ricevuta di prova</button></div></form>`;
}

/* ---------- riquadro nella scheda della persona (Utenti) ---------- */
export async function loadUserIscr(id){
 const V=H.V;V.iscU={id,list:null};
 const [l,o]=await Promise.all([V.sb.rpc('dextera_admin_iscrizioni',{p:{utente:id,stato:null}}),I().off?{data:I().off}:V.sb.rpc('dextera_admin_offerte')]);
 if(V.sel!==id)return;
 if(l.error){V.iscU={id,missing:missing(l.error),err:err(l.error)};}else{V.iscU={id,list:l.data||[]};if(!o.error&&o.data)I().off=o.data;}
 if(V.tab==='utenti'&&V.det)H.render();
}
export function userIscrHtml(){
 const V=H.V,u=V.iscU;
 if(!u||u.id!==V.sel||u.missing)return '';
 if(u.err)return `<h3>Iscrizioni</h3><p class="msg err">${e_(u.err)}</p>`;
 if(!u.list)return '<h3>Iscrizioni</h3><p class="mut">Carico…</p>';
 const offs=(I().off?.offerte||[]).filter(x=>!x.archiviata&&!u.list.some(i=>i.offerta_id===x.id&&['richiesta','attiva','sospesa'].includes(i.stato)));
 return `<h3>Iscrizioni</h3>
  ${u.list.length?`<ul class="mlist">${u.list.map(x=>`<li class="row sp"><span><b>${e_(offNome(x))}</b> · ${STATO_IC[x.stato]||''} ${e_(STATI[x.stato])} · pagato ${euro(x.pagato_cent)} di ${euro(x.prezzo_cent)}${x.scadute?' · ⚠️ '+x.scadute+' scadute':''}</span>
   <button class="btn mini" data-a="isgo" data-id="${e_(x.id)}">Apri</button></li>`).join('')}</ul>`:'<p class="small mut">Nessuna iscrizione.</p>'}
  ${offs.length?`<div class="row"><label class="f">Iscrivi a<select id="isuoff">${offs.map(x=>`<option value="${e_(x.id)}">${e_(x.nome+(x.anno?' '+x.anno:''))} · ${euro(x.prezzo_cent)}</option>`).join('')}</select></label>
   <button class="btn" data-a="isiscrivi">🎓 Iscrivi</button></div>`:''}`;
}

/* ---------- CSV ---------- */
const cell=v=>{const s=v==null?'':String(v);return /[;"\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
function download(name,rows){
 const blob=new Blob(['﻿'+rows.map(r=>r.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'});
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);
}

/* ---------- eventi ---------- */
function readRows(pre){return pre==='iso'?I().edit.rate:I().rate;}
export function iscrInput(t){
 if(t.dataset&&t.dataset.pzp==='iso')return prezziInput(t,I().edit&&I().edit.pz); // v0.217.0: prezzi speciali
 if(t&&t.id==='isonlf'){I().onlFilt=t.value;loadOnline();return true;}
 if(!t.dataset||!t.dataset.rp||t.dataset.ri==null)return false;
 const rows=readRows(t.dataset.rp);if(!rows)return true;
 const r=rows[+t.dataset.ri];if(r)r[t.dataset.rk]=t.value;
 if(t.dataset.rk==='imp')t.setAttribute('aria-invalid',Number.isNaN(parseEuro(t.value))?'true':'false');
 return true;
}
// tiene nel modulo dell'offerta quello che si è scritto (la pagina si ridisegna)
function keepForm(){
 const f=H.$('isoform'),x=I().edit;if(!f||!x)return;
 for(const k of ['nome','anno','percorso','classe_id','prodotto','accesso_fino','descrizione','istruzioni','prima'])if(f.elements[k])x[k]=f.elements[k].value;
 x.prezzo=f.elements.prezzo.value;x.nrate=+f.elements.nrate.value;x.aperta=f.elements.aperta.checked;if(f.elements.immediato)x.immediato=f.elements.immediato.checked;if(f.elements.archiviata)x.archiviata=f.elements.archiviata.checked;
}
const focusEl=sel=>{const e=document.querySelector(sel);if(e)e.focus();};

export async function iscrClick(a,b){
 const s=I(),V=H.V;
 if(a==='isvista'){s.vista=b.dataset.v;H.render();focusEl(`[data-a=isvista][data-v=${s.vista}]`);if(s.vista==='ins')loadIns();if(s.vista==='off')loadExtra();if(s.vista==='onl')loadOnline();return;}
 if(a==='isopen'||a==='isgo'){if(a==='isgo'||V.tab!=='isc'){V.tab='isc';s.vista='iscr';}else s.vista='iscr';H.render();await openDet(b.dataset.id);return;}
 if(a==='isuser'){V.tab='utenti';H.render();H.loadUser(b.dataset.id);return;}
 if(a==='isnuovo'){s.nuovo=s.nuovo?null:{q:'',res:null,p:null};H.render();if(s.nuovo)focusEl('#isncerca input');else focusEl('[data-a=isnuovo]');return;}
 if(a==='isnpick'){const p=(s.nuovo.res||[]).find(x=>x.id===b.dataset.id);s.nuovo.p=p||null;H.render();focusEl('#isnform select');return;}
 if(a==='isbulk'){await iscriviTanti([...(V.ul&&V.ul.sel||[])]);return;}
 if(a==='iscsv'){download('dextera-iscrizioni-'+oggi()+'.csv',[['persona','nome','cognome','email','telefono','offerta','anno','stato','totale','pagato','da pagare','rate scadute','prossima scadenza','richiesta il'],
  ...s.list.map(x=>[x.persona,x.nome,x.cognome,x.email,x.telefono,x.offerta,x.anno,STATI[x.stato],eur(x.prezzo_cent),eur(x.pagato_cent),eur(x.prezzo_cent-x.pagato_cent),x.scadute,x.prossima||'',(x.richiesta_il||'').slice(0,10)])]);H.say('CSV esportato.');return;}
 if(a==='isinscsv'){download('dextera-insoluti-'+oggi()+'.csv',[['persona','nome','cognome','email','telefono','offerta','anno','rata','importo','scadenza','giorni di ritardo','stato'],
  ...s.ins.map(x=>[x.persona,x.nome,x.cognome,x.email,x.telefono,x.offerta,x.anno,x.n,eur(x.importo_cent),x.scadenza,x.giorni,STATI[x.stato]])]);H.say('CSV esportato.');return;}
 if(a==='isstato'){
  const st=b.dataset.v,d=s.det;let nota=null;
  if(['rifiutata','sospesa','ritirata'].includes(st)){nota=prompt(st==='rifiutata'?'Perché non accetti la richiesta? (lo studente lo legge nella notifica; facoltativo)':st==='sospesa'?'Perché sospendi l\'iscrizione? (lo legge lo studente; facoltativo)':'Ritiri l\'iscrizione: la persona esce dalla classe e perde l\'accesso ai contenuti. Motivo (facoltativo):','');if(nota===null)return;}
  else if(st==='conclusa'&&!confirm('Concludere l\'iscrizione? I contenuti a pagamento non si sbloccano più da questa iscrizione.'))return;
  const {data,error}=await V.sb.rpc('dextera_admin_iscrizione_stato',{p_id:d.id,p_stato:st,p_nota:nota||null});
  if(error){H.status(err(error),true);return;}
  s.det=data;H.say('Iscrizione: '+STATI[st].toLowerCase()+'.');H.render();loadList();loadOff();focusEl('#isd-t');return;}
 if(a==='ispaga'){s.paga=b.dataset.id||null;H.render();if(s.paga)focusEl('#ispagaf input[name=data]');else focusEl('#isd-t');return;}
 if(a==='isannulla'){
  const rr=(s.det&&s.det.rate||[]).find(x=>x.id===b.dataset.id);
  const m=prompt((rr&&rr.metodo==='online'?'Pagamento online con Stripe: annullarlo qui NON restituisce i soldi; il rimborso si fa dalla dashboard di Stripe (e un rimborso completo annulla da solo il pagamento). ':'')+'Annullare questo pagamento? La ricevuta resta, segnata come annullata, e la rata torna da pagare. Scrivi il motivo:','');
  if(m===null)return;if(!m.trim()){H.status(HINT.dextera_motivo,true);return;}
  const {data,error}=await V.sb.rpc('dextera_admin_rata_annulla',{p_rata:b.dataset.id,p_motivo:m.trim()});
  if(error){H.status(err(error),true);return;}
  s.det=data;H.say('Pagamento annullato.');H.render();loadList();return;}
 if(a==='isric'){const q=(s.det&&s.det.ricevute||[]).find(x=>x.numero===b.dataset.v);if(q){scaricaRicevuta(q);H.say('Ricevuta '+q.numero+' scaricata.');}return;}
 if(a==='israte'){s.rate=(s.det.rate||[]).filter(r=>!r.pagata_il).map(r=>({imp:eur(r.importo_cent),sc:r.scadenza}));H.render();focusEl('#isd-rate input');return;}
 if(a==='isrcancel'){s.rate=null;H.render();focusEl('[data-a=israte]');return;}
 if(a==='isradd'){const pre=b.dataset.rp;if(pre==='iso')keepForm();const rows=readRows(pre);const last=rows.at(-1);rows.push({imp:'',sc:last&&last.sc?addMonths(last.sc,1):oggi()});H.render();
  const ins=document.querySelectorAll(`#${pre}-rate input[data-rk=imp]`);ins[ins.length-1]?.focus();return;}
 if(a==='isrdel'){const pre=b.dataset.rp;if(pre==='iso')keepForm();readRows(pre).splice(+b.dataset.v,1);H.render();focusEl(`#${pre}-rate [data-a=isradd]`);return;}
 if(a==='isrsave'){
  const rate=s.rate.map(r=>({importo_cent:parseEuro(r.imp),scadenza:r.sc}));
  if(rate.some(r=>Number.isNaN(r.importo_cent)||r.importo_cent<1||!r.scadenza)){H.status(HINT.dextera_rata,true);return;}
  const {data,error}=await V.sb.rpc('dextera_admin_rate_salva',{p_id:s.det.id,p_rate:rate});
  if(error){H.status(err(error),true);return;}
  s.det=data;s.rate=null;H.say('Rate salvate: totale '+euro(data.prezzo_cent)+'.');H.render();loadList();focusEl('[data-a=israte]');return;}
 if(a==='isnew'){s.edit={prezzo:'',nrate:1,prima:oggi(),rate:[],aperta:false,pz:[]};H.render();loadExtra();focusEl('#isoform input[name=nome]');return;}
 if(a==='isoedit'){const x=s.off.offerte.find(o=>o.id===b.dataset.id);if(!x)return;
  s.edit={...x,prezzo:eur(x.prezzo_cent),nrate:x.rate.length||1,prima:x.rate[0]?.scadenza||oggi(),rate:x.rate.map(r=>({imp:eur(r.importo_cent),sc:r.scadenza})),pz:prezziRighe(x.prezzi)};H.render();loadExtra();focusEl('#isof-t');return;}
 if(a==='ispzadd'&&s.edit){keepForm();(s.edit.pz||(s.edit.pz=[])).push(prezzoNuovo());H.render();const ins=document.querySelectorAll('#iso-pz input[data-pzk=nome]');ins[ins.length-1]?.focus();return;}
 if(a==='ispzdel'&&s.edit){keepForm();(s.edit.pz||[]).splice(+b.dataset.v,1);H.render();focusEl('#iso-pz [data-a=ispzadd]');return;}
 if(a==='isocancel'){s.edit=null;H.render();focusEl('[data-a=isnew]');return;}
 if(a==='isrcalc'){keepForm();const x=s.edit,tot=parseEuro(x.prezzo);
  if(Number.isNaN(tot)){H.status(HINT.dextera_prezzo+' Scrivi il prezzo, per esempio 900,00.',true);focusEl('#isoform input[name=prezzo]');return;}
  const n=tot===0?0:x.nrate,base=n?Math.floor(tot/n):0;x.rate=[];
  for(let i=0;i<n;i++)x.rate.push({imp:eur(i===n-1?tot-base*(n-1):base),sc:addMonths(x.prima||oggi(),i)});
  H.render();H.say(n?n+(n===1?' rata calcolata.':' rate calcolate.'):'Prezzo zero: nessuna rata.');focusEl('#iso-rate input');return;}
 if(a==='isiscrivi'){const sel=H.$('isuoff');if(!sel)return;const o=(s.off.offerte||[]).find(x=>x.id===sel.value);
  if(!confirm('Iscrivere questa persona a «'+(o?o.nome+(o.anno?' '+o.anno:''):'')+'»? L\'iscrizione è subito attiva, con le rate del piano dell\'offerta.'))return;
  const {data,error}=await V.sb.rpc('dextera_admin_iscrivi',{p_user:V.sel,p_offerta:sel.value});
  if(error){H.status(err(error),true);return;}
  H.say('Iscrizione fatta.');s.list=null;loadUserIscr(V.sel);loadOff();return;}
 if(a==='isprova'){const c=formConf(H.$('isconf'));scaricaRicevuta({numero:new Date().getFullYear()+'-0000',data:oggi(),importo_cent:30000,metodo:'bonifico',riferimento:'PROVA',
  intestatario:'Mario Rossi',codice_fiscale:'RSSMRA80A01H501U',descrizione:'Ricevuta di prova (non valida)',emittente:c});return;}
}
const formConf=f=>Object.fromEntries(['intestazione','indirizzo','codice','email','telefono','nota'].map(k=>[k,f.elements[k].value.trim()||null]));

export function iscrSubmit(f){
 const id=f.getAttribute('id');
 if(!['isfilt','ispagaf','isoform','isconf','isonl','isncerca','isnform'].includes(id))return false;
 const s=I(),V=H.V;
 (async()=>{
  if(id==='isfilt'){s.filt={q:f.q.value.trim(),offerta:f.offerta.value,stato:f.stato.value};s.sel=null;s.det=null;await loadList();focusEl('#isfilt input');return;}
  if(id==='ispagaf'){
   const {data,error}=await V.sb.rpc('dextera_admin_rata_paga',{p_rata:f.dataset.id,p_data:f.data.value,p_metodo:f.metodo.value,p_riferimento:f.rif.value.trim()||null});
   if(error){H.status(err(error),true);return;}
   const r=data.rate.find(x=>x.id===f.dataset.id);
   s.det=data;s.paga=null;H.render();H.say('Pagamento registrato'+(r?': ricevuta n. '+r.ricevuta:'')+'.');loadList();loadOff();
   focusEl(`[data-a=isric][data-v="${r?r.ricevuta:''}"]`);return;}
  if(id==='isoform'){
   keepForm();const x=s.edit,tot=parseEuro(x.prezzo);
   if(Number.isNaN(tot)){H.status(HINT.dextera_prezzo+' Scrivi il prezzo, per esempio 900,00.',true);focusEl('#isoform input[name=prezzo]');return;}
   if(x.immediato&&!x.prodotto){H.status('Acquisto immediato: scegli il prodotto in «Contenuti a pagamento sbloccati».',true);focusEl('#isoform select[name=prodotto]');return;}
   if(x.immediato&&!(tot>0)){H.status('Acquisto immediato: scrivi un prezzo maggiore di zero in «Prezzo totale».',true);focusEl('#isoform input[name=prezzo]');return;}
   if(x.immediato)x.rate=[{imp:eur(tot),sc:oggi()}]; // la rata dell'acquisto la fa il server
   if(tot>0&&!x.rate.length){x.nrate=x.nrate||1;await iscrClick('isrcalc',{dataset:{}});}
   const rate=x.rate.map(r=>({importo_cent:parseEuro(r.imp),scadenza:r.sc}));
   if(rate.some(r=>Number.isNaN(r.importo_cent)||r.importo_cent<1||!r.scadenza)){H.status(HINT.dextera_rata,true);return;}
   const somma=rate.reduce((a,r)=>a+r.importo_cent,0);
   if(somma!==tot){H.status('La somma delle rate ('+euro(somma)+') non è il prezzo ('+euro(tot)+'): correggi una rata o premi «Calcola le rate».',true);return;}
   const pr=prezziLeggi(x.pz,tot);
   if(pr.err){H.status(pr.err,true);focusEl(`#iso-pz input[data-pzi="${pr.i}"][data-pzk="${pr.k}"]`);return;}
   const p={id:x.id||null,nome:x.nome,anno:x.anno,percorso:x.percorso||null,classe_id:x.classe_id||null,prodotto:x.prodotto||null,accesso_fino:x.accesso_fino||null,
    descrizione:x.descrizione,istruzioni:x.istruzioni,prezzo_cent:tot,rate,aperta:!!x.aperta,archiviata:!!x.archiviata,immediato:!!x.immediato,prezzi:pr.list};
   const {data,error}=await V.sb.rpc('dextera_admin_offerta_salva',{p});
   if(error){H.status(err(error),true);return;}
   s.edit=null;H.say('Offerta «'+data.nome+'» salvata.');await loadOff();focusEl(`[data-a=isoedit][data-id="${data.id}"]`);return;}
  if(id==='isncerca'){
   const q=f.q.value.trim();if(q.length<2){H.status('Scrivi almeno 2 caratteri.',true);return;}
   s.nuovo={q,res:null,p:null};H.render();
   const {data,error}=await V.sb.rpc('dextera_admin_cerca',{p_q:q});
   if(error){H.status(err(error),true);return;}
   s.nuovo.res=data||[];H.render();H.say(s.nuovo.res.length?s.nuovo.res.length+(s.nuovo.res.length===1?' persona trovata.':' persone trovate.'):'Nessuno trovato.');
   focusEl(s.nuovo.res.length?'[data-a=isnpick]':'#isncerca input');return;}
  if(id==='isnform'){
   const n=s.nuovo,o=offAperte().find(x=>x.id===f.offerta.value),en=f.ente?f.ente.value:'',er=f.eruolo?f.eruolo.value:'';
   const {data,error}=await V.sb.rpc('dextera_admin_iscrivi',{p_user:n.p.id,p_offerta:f.offerta.value,p_nota:f.nota.value.trim()||null});
   if(error){H.status(err(error),true);return;}
   const ne=en?await mettiNellEnte(V.sb,n.p.id,en,er):'';
   s.nuovo=null;loadOff();await loadList();await openDet(data.id);
   const msg='Iscrizione fatta: '+(n.p.nome||n.p.email||'studente')+' a «'+(o?o.nome+(o.anno?' '+o.anno:''):'')+'»'+(ne?'; '+ne:'')+'.';
   if(ne&&!/^nell/.test(ne))H.status(msg,true);else H.say(msg);return;}
  if(id==='isonl'){
   const modo=(f.querySelector('input[name=modo]:checked')||{}).value;if(!modo)return;
   if(modo==='vero'&&s.onl.modo!=='vero'&&!confirm('Accendere i pagamenti VERI? Gli studenti pagheranno davvero con carta. Sulle Edge Functions deve esserci la chiave «live» di Stripe (sk_live_…), altrimenti il pagamento viene rifiutato.'))return;
   const {data,error}=await V.sb.rpc('dextera_admin_online_salva',{p_modo:modo});
   if(error){H.status(err(error),true);return;}
   s.onl.modo=data.modo;H.say('Pagamento online: '+(MODI.find(x=>x[0]===data.modo)||[])[1]+'.');H.render();focusEl('#isonl-t');return;}
  if(id==='isconf'){
   const {data,error}=await V.sb.rpc('dextera_admin_segreteria_conf_salva',{p:formConf(f)});
   if(error){H.status(err(error),true);return;}
   s.off.conf=data;H.say('Intestazione salvata.');H.render();return;}
 })();
 return true;
}
export {ricevutaPdf};
