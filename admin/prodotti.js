/* Prodotti e pagamento online degli enti (v0.215.0, file supabase/migrations/20270202090000_dextera_enti_stripe_prodotti.sql; scelte
   dell'autore del 17/12/2026).
   - 🏷 Prodotti, voce a sé nel gruppo Universo (prima stava in fondo a Studia): i prodotti di Dextera (crea e togli il super
     amministratore, come prima) e quelli degli enti, con il filtro «Tutti / Dextera / un ente».
   - 🏷 Prodotti dell'ente (scheda dell'ente, con il permesso dei pagamenti): i suoi prodotti, id con il prefisso dell'ente, corso intero
     facoltativo fra le sue materie; si usano nelle offerte dell'ente.
   - 💳 Pagamento online con Stripe (scheda dell'ente → Incassi): «Collega Stripe» (Stripe Connect, account Standard: l'ente entra nel
     suo account su Stripe e torna qui), stato, «Aggiorna», «Scollega…»; commissione di Dextera scelta dal super amministratore.
   Stato: V.prod {list, enti: id → {ente, ente_nome}, filt, err}; V.enStripe {ente: dati | {err}}; V.enProd {ente: {prodotti, materie} | {err}}. */
import {negozioBox} from './negozio.js'; // v0.271.0: sezioni e prodotti del negozio
let H=null; // {V, esc, render, status, say, errText, goTab}
export const initProdotti=h=>{H=h;};
export const SQL_PROD='supabase/migrations/20270202090000_dextera_enti_stripe_prodotti.sql';
export const SQL_CORSI='supabase/migrations/20270209090000_dextera_corsi_prodotto.sql'; // v0.226.0: «Sblocca i sistemi»
const missing=e=>/PGRST202|Could not find the function|schema cache/i.test(((e&&e.message)||'')+' '+((e&&e.code)||''));
const HINT={dextera_prodotto:'Prodotto non valido: nome da 1 a 80 caratteri.',dextera_prodotto_corso:'Il corso intero deve essere una materia dell\'ente.',
 dextera_prodotto_ente:'Questo prodotto è di un altro ente.',dextera_prodotto_usato:'Il prodotto è usato da un\'offerta: prima togli il prodotto dall\'offerta o archiviala.',
 dextera_stripe_non_incassa:'Prima scegli «Incassa l\'ente» nell\'intestazione dell\'ente.',dextera_online_spento:'Il pagamento online di Dextera è spento: lo accende la segreteria in Iscrizioni → 💳 Online.',
 dextera_stripe_modalita:'L\'account Stripe e il pagamento online di Dextera non sono nella stessa modalità (prova o vero).',dextera_stripe_connect:'Sul server manca STRIPE_CONNECT_CLIENT_ID (Edge Function dextera-stripe-connect): chiedi all\'autore di Dextera.',
 dextera_stripe_chiave:'Sul server manca la chiave di Stripe: chiedi all\'autore di Dextera.',dextera_stripe_stato:'Il collegamento è scaduto o è stato aperto da un altro account: riprova con «Collega Stripe».',
 dextera_stripe_doppio:'Questo account Stripe è già collegato a un altro ente.',dextera_stripe_nessuno:'Nessun account Stripe collegato.',dextera_stripe:'Stripe non ha risposto come previsto: riprova tra poco.',
 dextera_commissione:'Commissione non valida: da 0 a 50 (%).',dextera_superadmin:'Lo può fare solo il super amministratore.',dextera_troppi:'Troppi tentativi: riprova tra un\'ora.',
 dextera_contratto_funzione:'Gli incassi sono spenti nel contratto dell\'ente.',dextera_corsi_pagamento:'Sistemi non validi: al massimo 20.'};
const errP=e=>missing(e)?'Sul server manca il file '+SQL_PROD+': l\'autore deve applicarlo dallo SQL Editor (dopo aver pubblicato l\'app 0.215.0).':HINT[e?.hint]||HINT[e?.errore]||H.errText(e);
const slug=s=>s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const euro=n=>(Number(n)||0).toLocaleString('it-IT',{maximumFractionDigits:2});

/* ---------- 🏷 Prodotti (Dextera) ---------- */
export async function loadProdotti(loadStudia){
 const V=H.V;if(!V.prod)V.prod={list:null,enti:{},filt:'tutti',err:''};
 V.stEnte=null;
 const [r]=await Promise.all([V.sb.rpc('dextera_admin_prodotti'),loadStudia().catch(()=>{})]);
 if(r.error)V.prod.err=errP(r.error);else{V.prod.err='';V.prod.list=r.data||[];V.prod.enti=Object.fromEntries((r.data||[]).map(p=>[p.id,p]));}
 if(!V.prod.corsi)try{const m=await (await fetch('../content/mappa.json',{cache:'no-cache'})).json();V.prod.corsi=(m.corsi||[]).map(c=>({id:c.id,nome:c.nome,icona:c.icona||''}));}catch(e){V.prod.corsi=[];}
 if(V.tab==='prod')H.render();
}
export function prodottiHtml(prodHtml){
 const V=H.V,esc=H.esc,P=V.prod;
 if(!P||!V.st||V.st.ente)return '<div class="box"><h2>🏷 Prodotti</h2><p class="mut">Carico…</p></div>';
 if(V.st.err)return `<div class="box"><h2>🏷 Prodotti</h2><p class="msg err">${esc(V.st.err)}</p></div>`;
 const E=P.enti||{},conEnte=(V.st.prodotti||[]).filter(p=>E[p.id]?.ente),gruppi={};
 for(const p of conEnte)(gruppi[E[p.id].ente]||(gruppi[E[p.id].ente]={nome:E[p.id].ente_nome||E[p.id].ente,list:[]})).list.push(p);
 const enti=Object.entries(gruppi).sort((a,b)=>a[1].nome.localeCompare(b[1].nome,'it'));
 const f=P.filt==='tutti'||P.filt==='dx'||gruppi[P.filt]?P.filt:'tutti';
 const sel=`<div class="row"><label class="f">🔎 Mostra<select id="prodf"><option value="tutti"${f==='tutti'?' selected':''}>Tutti i prodotti (${(V.st.prodotti||[]).length})</option>
   <option value="dx"${f==='dx'?' selected':''}>Dextera (${(V.st.prodotti||[]).length-conEnte.length})</option>
   ${enti.length?`<optgroup label="Enti">${enti.map(([id,g])=>`<option value="${esc(id)}"${f===id?' selected':''}>${esc(g.nome)} (${g.list.length})</option>`).join('')}</optgroup>`:''}</select></label></div>`;
 const lista=l=>`<ul class="small">${l.map(p=>`<li style="margin:4px 0"><b>${esc(p.nome)}</b> <code>${esc(p.id)}</code>${p.corso?' · corso intero: '+esc(p.corso):''} · ${p.accessi} accessi</li>`).join('')}</ul>`;
 return `<div class="box" aria-labelledby="pr-t"><h2 id="pr-t">🏷 Prodotti</h2>
  <p class="small mut">Un prodotto è ciò che si vende o si regala: sblocca i contenuti a pagamento che lo indicano (testi e video di 📚 Studia, pacchetti), oppure tutti quelli di un corso. Si usa nelle offerte di 🎓 Iscrizioni (con l'iscrizione pagata arriva l'accesso) o si dà a mano nella scheda della persona. Gli enti hanno i loro prodotti, per le loro offerte.</p>
  ${P.err?`<p class="msg err">${esc(P.err)}</p>`:''}${sel}</div>
 ${f==='tutti'||f==='dx'?prodHtml(p=>!E[p.id]?.ente):''}
 ${sbloccaHtml(f)}
 ${(f==='tutti'||f==='dx')&&V.super?negozioBox(null):''}
 ${(f==='tutti'&&enti.length)||(f!=='dx'&&f!=='tutti')?`<div class="box" aria-labelledby="pre-t"><h2 id="pre-t">Prodotti degli enti</h2>
  <p class="small mut">Li crea lo staff dell'ente (con il permesso dei pagamenti) nella sua scheda → 🏷 Prodotti; si usano solo nelle offerte del loro ente.</p>
  ${(f==='tutti'?enti:enti.filter(([id])=>id===f)).map(([id,g])=>`<h3>${esc(g.nome)}</h3>${lista(g.list)}<div class="row"><button class="btn" data-a="prente" data-id="${esc(id)}">🏢 Apri i prodotti dell'ente →</button></div>`).join('')}</div>`:''}`;
}
/* v0.226.0 (Corso Standard ABA, fase 2): «Sblocca i sistemi» di un prodotto (products.corsi). Un sistema scelto in una galassia come «a
   pagamento a parte» (🌌 Universo → «A chi si offre…») si apre a chi ha un accesso valido a un prodotto che lo sblocca (es. il Livello 1 di
   aba-test-docente: offerta «Livello 1» dell'ente con questo prodotto). Li sceglie il super amministratore. */
function sbloccaHtml(f){
 const V=H.V,esc=H.esc,P=V.prod,L=(P.list||[]).filter(p=>f==='tutti'||(f==='dx'?!p.ente:p.ente===f)),C=P.corsi||[],nome=id=>{const c=C.find(x=>x.id===id);return c?(c.icona?c.icona+' ':'')+c.nome:id;};
 if(!P.list)return '';
 if(P.list.length&&!P.list.some(p=>Array.isArray(p.corsi)))return `<div class="box"><h2>🔓 Sblocca i sistemi</h2><p class="small mut">Per scegliere i sistemi che un prodotto sblocca serve il file ${esc(SQL_CORSI)}: l'autore lo applica dallo SQL Editor dopo aver pubblicato l'app 0.226.0.</p></div>`;
 return `<div class="box" aria-labelledby="prc-t"><h2 id="prc-t">🔓 Sblocca i sistemi</h2>
  <p class="small mut">Un sistema di una galassia può essere «a pagamento a parte» (🌌 Universo → «A chi si offre…» della galassia): resta col lucchetto finché la persona non ha un accesso valido a un prodotto che lo sblocca. Qui scegli quali sistemi sblocca ogni prodotto; poi lo usi in un'offerta (🎓 Iscrizioni o 🎓 Offerte dell'ente). Lo staff vede sempre tutto.</p>
  ${L.length?`<ul class="list">${L.map(p=>`<li class="item"><span><b>${esc(p.nome)}</b> <code class="small">${esc(p.id)}</code>${p.ente?' <span class="small mut">· '+esc(p.ente_nome||p.ente)+'</span>':''}<br><span class="small">${(p.corsi||[]).length?'Sblocca: '+p.corsi.map(c=>esc(nome(c))).join(', '):'<span class="mut">Nessun sistema</span>'}</span></span>
   ${V.super?`<div class="row"><button class="btn" data-a="prcorsi" data-id="${esc(p.id)}" aria-expanded="${P.cedit===p.id}">Sblocca i sistemi…</button></div>`:''}</li>
   ${P.cedit===p.id?`<li><form id="prcform" class="inset" data-id="${esc(p.id)}" novalidate><fieldset class="f"><legend>Sistemi che «${esc(p.nome)}» sblocca</legend>
    <div class="prcck">${C.map(c=>`<label class="ck"><input type="checkbox" name="corsi" value="${esc(c.id)}"${(p.corsi||[]).includes(c.id)?' checked':''}> ${esc(nome(c.id))} <code class="small">${esc(c.id)}</code></label>`).join('')}</div></fieldset>
    <div class="row"><button class="btn acc">Salva</button><button type="button" class="btn" data-a="prcclose">Annulla</button></div></form></li>`:''}`).join('')}</ul>`:'<p class="mut">Nessun prodotto.</p>'}
  ${V.super?'':'<p class="small mut">I sistemi di un prodotto li sceglie il super amministratore.</p>'}</div>`;
}
export function prodottiChange(t){
 if(t.id!=='prodf')return false;
 H.V.prod.filt=t.value;H.render();document.getElementById('prodf')?.focus();return true;
}

/* ---------- 🏷 Prodotti dell'ente ---------- */
const EP=()=>H.V.enProd||(H.V.enProd={});
export async function loadEnteProdotti(ente){
 const {data,error}=await H.V.sb.rpc('dextera_ente_prodotti',{p_ente:ente});
 EP()[ente]=error?{err:errP(error),missing:missing(error)}:(data||{prodotti:[],materie:[]});
 H.render();
}
export const enteProdottiHtml=(d,puo)=>prodEnte(d,puo)+(puo?negozioBox(d.id):''); // v0.271.0: riquadro del negozio dell'ente
function prodEnte(d,puo){
 const esc=H.esc,x=EP()[d.id];
 if(!x||x.carico){if(!x){EP()[d.id]={carico:true};loadEnteProdotti(d.id);}return '<div class="box"><h3>🏷 Prodotti</h3><p class="mut">Carico…</p></div>';}
 if(x.err)return `<div class="box"><h3>🏷 Prodotti</h3><p class="msg err">${esc(x.err)}</p></div>`;
 const M=x.materie||[],mn=id=>M.find(m=>m.id===id)?.nome||id;
 return `<div class="box" aria-labelledby="ep-t"><h3 id="ep-t">🏷 Prodotti dell'ente</h3>
  <p class="small mut">Un prodotto è ciò che l'ente vende con le sue offerte (🎓 iscrizioni o acquisto immediato): con l'iscrizione pagata la persona riceve l'accesso. «Corso intero» sblocca i contenuti a pagamento di una materia dell'ente.${d.incassa?'':' Per incassare i pagamenti l\'ente deve avere «Incassa l\'ente» acceso (🧾 Incassi).'}</p>
  ${(x.prodotti||[]).length?`<ul class="list">${x.prodotti.map(p=>`<li class="item"><span><b>${esc(p.nome)}</b> <code class="small">${esc(p.id)}</code><br><span class="small mut">${p.corso?'Corso intero: '+esc(mn(p.corso))+' · ':''}${p.accessi} ${p.accessi===1?'accesso valido':'accessi validi'} · ${p.offerte} ${p.offerte===1?'offerta':'offerte'}</span></span>
   ${puo?`<div class="row"><button class="btn" data-a="epedit" data-id="${esc(p.id)}">Rinomina</button><button class="btn bad" data-a="epdel" data-id="${esc(p.id)}">Togli…</button></div>`:''}</li>`).join('')}</ul>`:'<p class="mut">L\'ente non ha ancora prodotti.</p>'}
  ${puo?`<form id="epform" class="inset" data-ente="${esc(d.id)}" data-id="${esc(x.edit?.id||'')}" novalidate><h4>${x.edit?'Rinomina «'+esc(x.edit.nome)+'»':'Nuovo prodotto'}</h4>
   <label class="f">Nome<input type="text" name="nome" maxlength="80" required autocomplete="off" value="${esc(x.edit?.nome||'')}" placeholder="Per esempio: Corso di logica 2027"></label>
   <label class="f">Corso intero (facoltativo)<select name="corso"><option value="">Nessuno: sblocca solo ciò che lo indica</option>${M.map(m=>`<option value="${esc(m.id)}"${x.edit?.corso===m.id?' selected':''}>${esc(m.nome)}</option>`).join('')}</select></label>
   ${M.length?'':'<p class="small mut">L\'ente non ha ancora materie sue: le crea in 🧭 Struttura.</p>'}
   <div class="row"><button class="btn acc">${x.edit?'Salva':'Aggiungi prodotto'}</button>${x.edit?'<button type="button" class="btn" data-a="epcancel">Annulla</button>':''}</div></form>`:'<p class="small mut">I prodotti li crea chi ha il permesso dei pagamenti.</p>'}</div>`;
}

/* ---------- 💳 Pagamento online con Stripe (scheda dell'ente → Incassi) ---------- */
const ES=()=>H.V.enStripe||(H.V.enStripe={});
export async function loadEnteStripe(ente){
 const {data,error}=await H.V.sb.rpc('dextera_ente_stripe',{p_ente:ente});
 ES()[ente]=error?{err:errP(error),missing:missing(error)}:(data||{err:'Risposta vuota dal server: ricarica la pagina.'}); // mai null: niente ricarichi a ciclo
 H.render();
}
export function stripeHtml(d,puo){
 const esc=H.esc,s=ES()[d.id];
 if(!s||s.carico){if(!s){ES()[d.id]={carico:true};loadEnteStripe(d.id);}return '<div class="box"><h3>💳 Pagamento online con Stripe</h3><p class="mut">Carico…</p></div>';}
 if(s.err)return `<div class="box"><h3>💳 Pagamento online con Stripe</h3><p class="${s.missing?'small mut':'msg err'}">${esc(s.err)}</p></div>`;
 const prova=s.modo==='prova',modo=s.modo==='spento'?'spento':prova?'di prova':'vero';
 const dash=s.account?`https://dashboard.stripe.com/${s.live?'':'test/'}`:'';
 const stato=!s.account?'':s.attivo?'<p>✅ <b>Pagamenti online attivi</b>: le offerte dell\'ente si pagano con la carta e i soldi arrivano sul suo conto Stripe. Le ricevute hanno l\'intestazione e la numerazione dell\'ente.</p>'
  :!s.pronto?'<p>⏳ <b>Account collegato, pagamenti non ancora attivi</b>: l\'ente deve finire la configurazione su Stripe (dati dell\'attività, conto per i bonifici). Poi premi «Aggiorna».</p>'
  :s.live!==(s.modo==='vero')?`<p>⚠️ <b>Modalità diversa</b>: l'account è collegato in modalità ${s.live?'vera':'di prova'}, il pagamento online di Dextera è ${modo}. Finché non coincidono, i pagamenti si registrano a mano.</p>`
  :'<p>⚠️ Pagamenti online non attivi: il pagamento online di Dextera è spento.</p>';
 return `<div class="box" aria-labelledby="es-t"><h3 id="es-t">💳 Pagamento online con Stripe</h3>
  ${!s.incassa?'<p class="small mut">Il pagamento online sul conto dell\'ente vale quando l\'ente incassa da sé («Incassa l\'ente» nell\'intestazione qui sopra). Ora i pagamenti delle offerte dell\'ente vanno a Dextera.</p>'
  :!s.account?`<p>L'ente può incassare online con il suo account Stripe: chi si iscrive paga con la carta nell'app e i soldi arrivano direttamente sul conto dell'ente. Dextera non riceve né salva le chiavi dell'ente: solo il collegamento all'account.</p>
   <p class="small mut">«Collega Stripe» apre la pagina di Stripe: si entra nell'account dell'ente (o se ne crea uno), si accetta il collegamento con Dextera e si torna qui. Il pagamento online di Dextera ora è <b>${modo}</b>${prova?': collega un account in modalità di prova (nessun soldo vero)':''}.</p>
   ${puo?`<div class="row"><button class="btn acc" data-a="esconn" data-id="${esc(d.id)}"${s.modo==='spento'?' disabled':''}>Collega Stripe</button></div>${s.modo==='spento'?'<p class="small mut">Il pagamento online di Dextera è spento: lo accende la segreteria in 🎓 Iscrizioni → 💳 Online.</p>':''}`:'<p class="small mut">Lo collega chi ha il permesso dei pagamenti.</p>'}
   <p class="small mut">Senza Stripe i pagamenti si registrano a mano qui sotto, come ora.</p>`
  :`${stato}<p class="small">Account: <b>${esc(s.nome||'—')}</b> <code>${esc(s.account)}</code> · ${s.live?'modalità vera':'modalità di prova'}${s.collegato_il?' · collegato il '+esc(H.dt(s.collegato_il)):''}</p>
   <div class="row">${puo?`<button class="btn" data-a="esagg" data-id="${esc(d.id)}">Aggiorna</button>`:''}<a class="btn" href="${esc(dash)}" target="_blank" rel="noopener noreferrer">Apri Stripe ↗</a>${puo?`<button class="btn bad" data-a="esscol" data-id="${esc(d.id)}">Scollega…</button>`:''}</div>
   <p class="small mut">Rimborsi e contestazioni si gestiscono sul conto Stripe dell'ente; un rimborso completo annulla da solo la rata e la ricevuta in Dextera.</p>`}
  <p class="small">Commissione di Dextera sui pagamenti online: <b>${euro(s.commissione)}%</b>${Number(s.commissione)>0?' (trattenuta da Stripe a ogni pagamento, oltre alle commissioni di Stripe)':''}.</p>
  ${s.super?`<form id="escomm" class="row" data-ente="${esc(d.id)}" style="align-items:flex-end"><label class="f">Commissione (%)<input type="text" name="pct" inputmode="decimal" value="${esc(String(s.commissione).replace('.',','))}" autocomplete="off" style="max-width:8em"></label><button class="btn">Salva la commissione</button></form>`:''}</div>`;
}
async function invoca(body){
 const {data,error}=await H.V.sb.functions.invoke('dextera-stripe-connect',{body});
 if(error){let b=null;try{b=await error.context?.json?.();}catch(e){}return {err:b?.errore?(HINT[b.errore]||b.errore):H.errText(error)};}
 return {data};
}
// ritorno da Stripe nel gestionale (?code=…&state=… oppure ?error=…): si completa il collegamento e si apre l'ente
export async function stripeRitorno(){
 const q=new URLSearchParams(location.search),code=q.get('code'),state=q.get('state'),errS=q.get('error');
 if(!state||(!code&&!errS))return false;
 history.replaceState(null,'',location.pathname+location.hash);
 if(errS){H.status(errS==='access_denied'?'Collegamento a Stripe annullato.':'Stripe ha rifiutato il collegamento ('+errS+').',true);return true;}
 H.status('Collego l\'account Stripe…');
 const r=await invoca({azione:'completa',code,stato:state});
 if(r.err){H.status(r.err,true);return true;}
 delete ES()[r.data.ente];
 await H.goTab('enti',{ente:r.data.ente,sub:'soldi'});
 H.say(r.data.pronto?'Account Stripe collegato: i pagamenti online sono attivi.':'Account Stripe collegato: l\'ente deve finire la configurazione su Stripe, poi premi «Aggiorna».');
 return true;
}

/* ---------- clic e moduli ---------- */
export async function prodottiClick(a,b){
 const V=H.V,id=b.dataset.id;
 if(a==='prente'){await H.goTab('enti',{ente:id,sub:'prod',link:true});return true;}
 if(a==='prcorsi'){V.prod.cedit=V.prod.cedit===id?null:id;H.render();document.querySelector('#prcform input')?.focus();return true;}
 if(a==='prcclose'){const was=V.prod.cedit;V.prod.cedit=null;H.render();document.querySelector(`[data-a=prcorsi][data-id="${CSS.escape(was||'')}"]`)?.focus();return true;}
 if(a==='esconn'){b.disabled=true;H.status('Apro Stripe…');
  const r=await invoca({azione:'inizia',ente:id,ritorno:location.href});
  if(r.err){b.disabled=false;H.status(r.err,true);return true;}
  location.href=r.data.url;return true;}
 if(a==='esagg'){b.disabled=true;const r=await invoca({azione:'aggiorna',ente:id});b.disabled=false;
  if(r.err){H.status(r.err,true);return true;}
  await loadEnteStripe(id);H.say(r.data.pronto?'Pagamenti online attivi.':'Su Stripe la configurazione non è ancora finita.');document.querySelector('[data-a=esagg]')?.focus();return true;}
 if(a==='esscol'){if(!confirm('Scollegare l\'account Stripe dell\'ente? I pagamenti online delle sue offerte si fermano subito (le iscrizioni restano; i pagamenti si registreranno a mano). Su Stripe l\'account resta dell\'ente, con i suoi soldi.'))return true;
  const r=await invoca({azione:'scollega',ente:id});
  if(r.err){H.status(r.err,true);return true;}
  await loadEnteStripe(id);H.say('Account Stripe scollegato.');document.querySelector('[data-a=esconn]')?.focus();return true;}
 const en=V.en?.open,x=en&&EP()[en];
 if(a==='epedit'&&x){x.edit=(x.prodotti||[]).find(p=>p.id===id)||null;H.render();document.querySelector('#epform [name=nome]')?.focus();return true;}
 if(a==='epcancel'&&x){x.edit=null;H.render();return true;}
 if(a==='epdel'&&x){const p=(x.prodotti||[]).find(p=>p.id===id);if(!p||!confirm('Togliere il prodotto «'+p.nome+'»? Si tolgono anche i suoi accessi.'))return true;
  const {data,error}=await V.sb.rpc('dextera_ente_prodotto_togli',{p_ente:en,p_id:id});
  if(error){H.status(errP(error),true);return true;}
  EP()[en]=data||{prodotti:[],materie:[]};H.render();H.say('Prodotto tolto.');document.querySelector('#epform [name=nome]')?.focus();return true;}
 return false;
}
export async function prodottiSubmit(f){
 const V=H.V;
 if(f.id==='epform'){
  const en=f.dataset.ente,x=EP()[en],nome=f.nome.value.trim();
  if(!nome){H.status('Scrivi il nome del prodotto.',true);f.nome.focus();return true;}
  let id=f.dataset.id;
  if(!id){const base=(en+'-'+(slug(nome)||'prodotto')).slice(0,40).replace(/-$/,''),ids=new Set((x?.prodotti||[]).concat(V.st?.prodotti||[]).map(p=>p.id));id=base;for(let i=2;ids.has(id);i++)id=base.slice(0,37)+'-'+i;}
  const {data,error}=await V.sb.rpc('dextera_ente_prodotto_salva',{p_ente:en,p_id:id,p_nome:nome,p_corso:f.corso.value||null});
  if(error){H.status(errP(error),true);return true;}
  EP()[en]={prodotti:[],materie:[],...data,edit:null};H.render();H.say('Prodotto «'+nome+'» salvato.');document.querySelector('#epform [name=nome]')?.focus();return true;
 }
 if(f.id==='prcform'){
  const id=f.dataset.id,corsi=[...f.querySelectorAll('input[name=corsi]:checked')].map(i=>i.value);
  const {data,error}=await V.sb.rpc('dextera_admin_prodotto_corsi',{p_id:id,p_corsi:corsi});
  if(error){H.status(missing(error)?'Sul server manca il file '+SQL_CORSI+'.':errP(error),true);return true;}
  V.prod.list=data||[];V.prod.enti=Object.fromEntries(V.prod.list.map(p=>[p.id,p]));V.prod.cedit=null;H.render();
  H.say(corsi.length?`Salvato: il prodotto sblocca ${corsi.length} ${corsi.length===1?'sistema':'sistemi'}.`:'Salvato: il prodotto non sblocca sistemi.');document.querySelector(`[data-a=prcorsi][data-id="${CSS.escape(id)}"]`)?.focus();return true;
 }
 if(f.id==='escomm'){
  const en=f.dataset.ente,v=Number(f.pct.value.replace(',','.').replace('%','').trim());
  if(!Number.isFinite(v)||v<0||v>50){H.status(HINT.dextera_commissione,true);f.pct.focus();return true;}
  const {data,error}=await V.sb.rpc('dextera_admin_ente_commissione',{p_ente:en,p_pct:v});
  if(error){H.status(errP(error),true);return true;}
  ES()[en]=data||{err:'Risposta vuota dal server: ricarica la pagina.'};H.render();H.say('Commissione salvata: '+euro(data.commissione)+'%.');return true;
 }
 return false;
}
