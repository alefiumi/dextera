/* 🎓 Offerte dell'ente (v0.217.0, file supabase/migrations/20270205090000_dextera_enti_offerte_prezzi.sql; chiesto dall'autore il
   17/12/2026). Nella scheda dell'ente, per chi ha il permesso dei pagamenti: l'ente vende da sé le sue galassie (sue o comprate) con i suoi
   prodotti, come le offerte di Dextera in 🎓 Iscrizioni: prezzo, rate (una al mese), accesso ai contenuti, aperta alle richieste o acquisto
   immediato con la carta (Stripe dell'ente), prezzi speciali con le date (early bird, Black Friday, Natale…). Qui conferma o rifiuta le
   richieste d'iscrizione alle sue offerte (notifica allo studente, rate al prezzo del giorno della richiesta).
   Stato: V.enVend {ente: {data, edit, err, missing}}; data = {offerte, galassie, prodotti, richieste, incassa, online}. */
/* v0.272.0 */ import {sbHtml} from './sblocco.js'; // v0.272.0: come si aprono i satelliti (Livello 1 senza docente)
import {prezziHtml,prezziInput,prezziLeggi,prezziRighe,prezzoNuovo,prezziRiassunto,HINT_PREZZI,METODI_PAG} from './prezzi.js';
const SQL_M='supabase/migrations/20270206090000_dextera_metodi_pagamento.sql';
let H=null; // {V, esc, render, status, say, errText, day}
export const initVendite=h=>{H=h;};
const SQL='supabase/migrations/20270205090000_dextera_enti_offerte_prezzi.sql';
const missing=e=>/PGRST202|Could not find the function|schema cache/i.test(((e&&e.message)||'')+' '+((e&&e.code)||''));
const HINT={...HINT_PREZZI,dextera_offerta_galassia:'Questa galassia non è dell\'ente: scegli una sua galassia o una comprata.',
 dextera_offerta_ente:'Questa offerta non è dell\'ente.',dextera_prodotto_ente:'Questo prodotto non è dell\'ente.',dextera_offerta_nome:'Scrivi il nome dell\'offerta.',
 dextera_prezzo:'Prezzo non valido.',dextera_offerta:'Dati non validi.',dextera_rate_somma:'La somma delle rate deve essere uguale al prezzo.',dextera_rata:'Una rata non è valida.',
 dextera_rate_troppe:'Al massimo 24 rate.',dextera_immediato:'L\'acquisto immediato vuole un prodotto e un prezzo.',dextera_trovata:'Non esiste più: ricarica.',
 dextera_stato:'Questo cambio di stato non è ammesso.',dextera_iban:'IBAN non valido (per il bonifico serve l\'IBAN, per esempio IT60X0542811101000000123456).',
 dextera_metodo_ente:'Un metodo scelto per l\'offerta è spento nei metodi di pagamento dell\'ente.',dextera_paypal_dati:'Client ID o Secret non validi: copiali da developer.paypal.com → Apps & Credentials (solo lettere, numeri, - e _).',
 dextera_paypal_credenziali:'PayPal non accetta queste credenziali: controlla Client ID, Secret e la modalità (Sandbox o Live).',
 dextera_paypal_webhook:'PayPal non ha creato l\'avviso dei pagamenti: riprova fra poco.',dextera_paypal_troppi_webhook:'L\'app PayPal ha già 10 avvisi (webhook): togline uno da developer.paypal.com e riprova.',
 dextera_paypal_chiave:'Sul server manca il segreto PAYPAL_CHIAVE delle Edge Functions: chiedi a Dextera.',dextera_paypal_non_incassa:'L\'ente non incassa da sé: chiedi a Dextera di attivare gli incassi.',
 dextera_paypal_scollegato:'PayPal non è collegato.',dextera_satispay_codice:'Codice di attivazione non valido: sono 6 lettere e numeri (per esempio 6N3ECU).',
 dextera_satispay_codice_rifiutato:'Satispay non accetta il codice: ogni codice vale una volta sola e solo nella sua modalità (Sandbox o Live). Generane uno nuovo e riprova.',
 dextera_satispay:'Satispay non risponde: riprova fra poco.',dextera_satispay_chiave:'Sul server manca il segreto PAYPAL_CHIAVE delle Edge Functions: chiedi a Dextera.',
 dextera_satispay_non_incassa:'L\'ente non incassa da sé: chiedi a Dextera di attivare gli incassi.',dextera_satispay_scollegato:'Satispay non è collegato.',dextera_permesso:'Non hai il permesso dei pagamenti di questo ente.',
 dextera_immediato_carta:'L\'acquisto immediato si paga con la carta: lascia acceso «Carta e online (Stripe)».',dextera_contratto_funzione:'Gli incassi sono spenti nel contratto dell\'ente.'};
const err=e=>HINT[e?.hint]||(missing(e)?'Sul server manca il file '+SQL+': l\'autore deve applicarlo dallo SQL Editor (dopo aver pubblicato l\'app 0.217.0).':H.errText(e));
const eur=c=>(Number(c||0)/100).toLocaleString('it-IT',{minimumFractionDigits:2,maximumFractionDigits:2});
const euro=c=>eur(c)+' €';
const oggi=()=>new Date().toLocaleDateString('sv',{timeZone:'Europe/Rome'});
const addMonths=(iso,n)=>{const d=new Date(iso+'T12:00:00');const g=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+n);d.setDate(Math.min(g,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));return d.toISOString().slice(0,10);};
function parseEuro(s){
 let t=String(s??'').replace(/[€\s]/g,'');if(!t)return NaN;
 if(/,/.test(t))t=t.replace(/\./g,'').replace(',','.');else if(/^\d{1,3}(\.\d{3})+$/.test(t))t=t.replace(/\./g,'');
 if(!/^\d+(\.\d{1,2})?$/.test(t))return NaN;
 return Math.round(Number(t)*100);
}
// rate uguali, una al mese dalla prima scadenza (il resto sull'ultima)
function rateDi(tot,n,prima){
 if(!(tot>0))return [];n=Math.max(1,Math.min(24,n|0||1));const b=Math.floor(tot/n),r=[];
 for(let i=0;i<n;i++)r.push({importo_cent:i===n-1?tot-b*(n-1):b,scadenza:addMonths(prima||oggi(),i)});
 return r;
}
const VD=()=>H.V.enVend||(H.V.enVend={});
const focusEl=sel=>{const e=document.querySelector(sel);if(e)e.focus();};
export async function loadVendite(ente){
 const [{data,error},pg]=await Promise.all([H.V.sb.rpc('dextera_ente_vendite',{p_ente:ente}),H.V.sb.rpc('dextera_ente_pagamenti',{p_ente:ente})]);
 const x=VD()[ente]||{};
 VD()[ente]=error?{err:err(error),missing:missing(error)}:{data,edit:x.edit||null,pag:pg.error?null:pg.data,pagMissing:!!pg.error&&missing(pg.error),pagEdit:false};
 H.render();
}
export function venditeHtml(d,puo){
 const esc=H.esc,x=VD()[d.id];
 if(!x||x.carico){if(!x){VD()[d.id]={carico:true};loadVendite(d.id);}return '<div class="box"><h3>🎓 Offerte</h3><p class="mut">Carico…</p></div>';}
 if(x.err)return `<div class="box"><h3>🎓 Offerte</h3><p class="${x.missing?'small mut':'msg err'}">${esc(x.err)}</p></div>`;
 const D=x.data,gn=id=>(D.galassie.find(g=>g.id===id)||{}).nome||id,pn=id=>(D.prodotti.find(p=>p.id===id)||{}).nome||id;
 const pag=D.online?'💳 Si paga online con la carta sul conto Stripe dell\'ente.':D.incassa?'💶 L\'ente incassa da sé: i pagamenti si registrano a mano in 🧾 Incassi (o collega Stripe per il pagamento online).':'I pagamenti di queste offerte vanno a Dextera.';
 const ric=D.richieste||[];
 return `${metodiHtml(d.id,x,puo)}<div class="box" aria-labelledby="vd-r-t"><h3 id="vd-r-t">📨 Richieste d'iscrizione${ric.length?' ('+ric.length+')':''}</h3>
  ${ric.length?`<ul class="list">${ric.map(r=>`<li class="item"><span><b>${esc(r.nome)}</b> · ${esc(r.offerta)}<br><span class="small mut">${H.day(String(r.il||'').slice(0,10))} · ${euro(r.prezzo_cent)}${r.promo?' ('+esc(r.promo)+')':''}${r.nota?' · «'+esc(r.nota)+'»':''}</span></span>
   ${puo?`<div class="row"><button class="btn acc" data-a="vdok" data-id="${esc(r.id)}">Conferma</button><button class="btn bad" data-a="vdno" data-id="${esc(r.id)}">Rifiuta…</button></div>`:''}</li>`).join('')}</ul>
   <p class="small mut">Confermando, la persona è iscritta: si apre la galassia dell'offerta, riceve una notifica e trova le rate in ⚙️ Impostazioni → Iscrizioni e pagamenti, al prezzo del giorno della richiesta.</p>`
   :'<p class="mut">Nessuna richiesta in attesa.</p>'}</div>
 <div class="cols${x.edit&&puo?'':' uno'}"><div class="box" aria-labelledby="vd-t"><h3 id="vd-t">🎓 Offerte dell'ente</h3>
  <p class="small mut">Un'offerta è ciò che lo studente compra: una galassia dell'ente (sua o comprata) da aprire, un prodotto da sbloccare, un prezzo con le rate e, se vuoi, prezzi speciali con le date. Con «Aperta» si vede nell'app e nella vetrina della galassia. ${esc(pag)}</p>
  ${puo?'<div class="row"><button class="btn acc" data-a="vdnew">＋ Nuova offerta</button></div>':''}
  ${D.offerte.length?`<ul class="list">${D.offerte.map(o=>`<li class="item"><span><b>${esc(o.nome)}${o.anno?' '+esc(o.anno):''}</b>${o.archiviata?' · archiviata':o.aperta?' · 📨 aperta':' · chiusa'}${o.immediato?' · 🛒 acquisto immediato':''}<br>
   <span class="small mut">${euro(o.prezzo_cent)}${o.rate.length>1?' in '+o.rate.length+' rate':''}${prezziRiassunto(o,esc)}${o.percorso?' · 🌀 '+esc(gn(o.percorso)):''}${o.prodotto?' · 🏷 '+esc(o.prodotto_nome||pn(o.prodotto)):''} · ${o.attive} ${o.attive===1?'iscritto':'iscritti'}${o.richieste?' · '+o.richieste+' da confermare':''} · incassato ${euro(o.incassato_cent)}</span></span>
   ${puo?`<div class="row"><button class="btn" data-a="vdedit" data-id="${esc(o.id)}" aria-current="${x.edit&&x.edit.id===o.id}">Modifica</button></div>`:''}</li>`).join('')}</ul>`:'<p class="mut">L\'ente non ha ancora offerte.</p>'}
 </div><div class="vdcol">${x.edit&&puo?formHtml(d.id,x.edit,D,x.pag):''}</div></div>`;
}
// v0.218.0: metodi di pagamento dell'ente (permesso dei pagamenti): quali si usano e i dati del bonifico
const PRONTO={stripe:p=>p.pronti?.stripe?'collegato':'da collegare in 🧾 Incassi',paypal:p=>p.paypal?.collegato?(p.pronti?.paypal?'collegato':'collegato, ma in un\'altra modalità: non si usa'):'da collegare qui sotto',satispay:p=>p.satispay?.collegato?(p.pronti?.satispay?'collegato':'collegato, ma in un\'altra modalità: non si usa'):(p.satispay?'da collegare qui sotto':'in arrivo'),bonifico:()=>'lo studente vede IBAN e causale; il pagamento lo registri tu in 🧾 Incassi'};
// v0.219.0 (20270207090000_dextera_paypal.sql, Edge Function dextera-paypal-connect): conto PayPal Business dell'ente
const MODO_PP={prova:'«prova»',vero:'«vero»',spento:'spento'};
function paypalHtml(ente,x,puo){
 const esc=H.esc,p=x.pag,pp=p.paypal;
 if(!pp||!p.metodi?.paypal&&!pp.collegato)return '';
 if(pp.collegato)return `<div class="ppbox"><h4>PayPal</h4><p>✅ Collegato · <b>${pp.live?'Live (pagamenti veri)':'Sandbox (prova)'}</b> · Client ID <code>${esc(pp.client)}</code>${pp.collegato_il?' · dal '+esc(H.day(String(pp.collegato_il).slice(0,10))):''}</p>
  ${pp.modo_ok?'':`<p class="small bad">Non si usa: il pagamento online di Dextera è ${esc(MODO_PP[pp.modo]||pp.modo)}, servono credenziali ${pp.modo==='vero'?'Live':'Sandbox'} (oppure chiedi a Dextera di cambiare modalità).</p>`}
  ${p.metodi?.paypal?'':'<p class="small mut">PayPal è spento nei metodi: gli studenti non lo vedono.</p>'}
  <p class="small mut">I pagamenti vanno sul conto PayPal dell'ente; rimborsi e contestazioni si fanno da PayPal: un rimborso completo annulla da solo la rata e la ricevuta in Dextera.</p>
  ${puo?`<div class="row"><button class="btn bad" data-a="vdppno" data-id="${esc(ente)}">Scollega PayPal</button></div>`:''}</div>`;
 if(!puo)return '<div class="ppbox"><h4>PayPal</h4><p class="small mut">Non ancora collegato.</p></div>';
 if(!x.ppEdit)return `<div class="ppbox"><h4>PayPal</h4><p class="small">Per incassare con PayPal collega il conto PayPal Business dell'ente.</p><div class="row"><button class="btn" data-a="vdpp">Collega PayPal</button></div></div>`;
 const live=pp.modo==='vero';
 return `<form class="ppbox" id="vdppf" data-ente="${esc(ente)}" aria-labelledby="vdpp-t" novalidate><h4 id="vdpp-t" tabindex="-1">Collega PayPal</h4>
  <ol class="small"><li>Entra su <a href="https://developer.paypal.com/dashboard/applications" target="_blank" rel="noopener noreferrer">developer.paypal.com ↗</a> con il conto PayPal Business dell'ente.</li>
   <li>In «Apps &amp; Credentials» scegli <b>Sandbox</b> per le prove o <b>Live</b> per i pagamenti veri e crea un'app (tipo «Merchant»).</li>
   <li>Copia qui Client ID e Secret dell'app.</li></ol>
  <fieldset><legend>Modalità</legend><label class="ck"><input type="radio" name="live" value="0"${live?'':' checked'}> Sandbox (prova)</label><label class="ck"><input type="radio" name="live" value="1"${live?' checked':''}> Live (pagamenti veri)</label></fieldset>
  <div class="fgrid"><label class="f">Client ID<input type="text" name="client_id" maxlength="128" autocomplete="off" spellcheck="false" required></label>
   <label class="f">Secret<input type="password" name="secret" maxlength="128" autocomplete="new-password" spellcheck="false" required></label></div>
  <p class="small mut">Dextera controlla le credenziali con PayPal e crea sul conto l'avviso dei pagamenti. Il Secret si salva cifrato e non si mostra più.</p>
  <div class="row"><button class="btn acc">Collega</button><button type="button" class="btn" data-a="vdppann">Annulla</button></div></form>`;
}
// v0.220.0 (20270208090000_dextera_satispay.sql, Edge Function dextera-satispay-connect): conto Satispay Business dell'ente
function satispayHtml(ente,x,puo){
 const esc=H.esc,p=x.pag,sp=p.satispay;
 if(!sp||!p.metodi?.satispay&&!sp.collegato)return '';
 if(sp.collegato)return `<div class="ppbox"><h4>Satispay</h4><p>✅ Collegato · <b>${sp.live?'Live (pagamenti veri)':'Sandbox (prova)'}</b> · chiave <code>${esc(sp.chiave)}</code>${sp.collegato_il?' · dal '+esc(H.day(String(sp.collegato_il).slice(0,10))):''}</p>
  ${sp.modo_ok?'':`<p class="small bad">Non si usa: il pagamento online di Dextera è ${esc(MODO_PP[sp.modo]||sp.modo)}, serve un collegamento ${sp.modo==='vero'?'Live':'Sandbox'} (oppure chiedi a Dextera di cambiare modalità).</p>`}
  ${p.metodi?.satispay?'':'<p class="small mut">Satispay è spento nei metodi: gli studenti non lo vedono.</p>'}
  <p class="small mut">I pagamenti vanno sul conto Satispay dell'ente. I rimborsi si fanno da Satispay Business e non arrivano a Dextera: dopo un rimborso annulla la rata in 🧾 Incassi.</p>
  ${puo?`<div class="row"><button class="btn bad" data-a="vdspno" data-id="${esc(ente)}">Scollega Satispay</button></div>`:''}</div>`;
 if(!puo)return '<div class="ppbox"><h4>Satispay</h4><p class="small mut">Non ancora collegato.</p></div>';
 if(!x.spEdit)return `<div class="ppbox"><h4>Satispay</h4><p class="small">Per incassare con Satispay collega il conto Satispay Business dell'ente.</p><div class="row"><button class="btn" data-a="vdsp">Collega Satispay</button></div></div>`;
 const live=sp.modo==='vero';
 return `<form class="ppbox" id="vdspf" data-ente="${esc(ente)}" aria-labelledby="vdsp-t" novalidate><h4 id="vdsp-t" tabindex="-1">Collega Satispay</h4>
  <ol class="small"><li><b>Live</b>: entra su <a href="https://business.satispay.com/" target="_blank" rel="noopener noreferrer">business.satispay.com ↗</a> con il conto dell'ente, crea un negozio online di tipo «Sito e-commerce» e genera il <b>codice di attivazione</b> (6 caratteri).</li>
   <li><b>Sandbox</b> (prova): il codice lo manda Satispay dopo la richiesta dell'account di prova (<a href="https://satispay-sandbox.paperform.co/" target="_blank" rel="noopener noreferrer">modulo di Satispay ↗</a>).</li>
   <li>Scrivi qui il codice: vale una volta sola.</li></ol>
  <fieldset><legend>Modalità</legend><label class="ck"><input type="radio" name="live" value="0"${live?'':' checked'}> Sandbox (prova)</label><label class="ck"><input type="radio" name="live" value="1"${live?' checked':''}> Live (pagamenti veri)</label></fieldset>
  <div class="fgrid"><label class="f">Codice di attivazione<input type="text" name="codice" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" required></label></div>
  <p class="small mut">Dextera crea le chiavi del collegamento e le registra su Satispay con il codice. La chiave privata si salva cifrata e non si mostra mai.</p>
  <div class="row"><button class="btn acc">Collega</button><button type="button" class="btn" data-a="vdspann">Annulla</button></div></form>`;
}
async function spInvoca(body){return ppInvoca(body,'dextera-satispay-connect');}
async function ppInvoca(body,fn='dextera-paypal-connect'){
 const {data,error}=await H.V.sb.functions.invoke(fn,{body});
 if(error){let b=null;try{b=await error.context?.json?.();}catch(e){}return {err:b?.errore?(HINT[b.errore]||b.errore):H.errText(error)};}
 return {data};
}
function metodiHtml(ente,x,puo){
 const esc=H.esc,p=x.pag;
 if(!p)return x.pagMissing?`<div class="box"><h3>💳 Metodi di pagamento</h3><p class="small mut">Sul server manca il file ${esc(SQL_M)}: l'autore deve applicarlo dallo SQL Editor (dopo aver pubblicato l'app 0.218.0).</p></div>`:'';
 const on=Object.keys(METODI_PAG).filter(k=>p.metodi?.[k]),b=p.bonifico||{};
 if(!p.incassa)return `<div class="box"><h3>💳 Metodi di pagamento</h3><p class="small mut">Le offerte dell'ente le incassa Dextera (carta online e bonifico): per incassare da sé, con i suoi metodi, chiedi a Dextera di attivare gli incassi dell'ente.</p></div>`;
 if(!x.pagEdit||!puo)return `<div class="box" aria-labelledby="vdm-t"><h3 id="vdm-t">💳 Metodi di pagamento</h3>
  <p>${on.length?on.map(k=>`<b>${esc(METODI_PAG[k])}</b> <span class="small mut">(${esc(PRONTO[k](p))})</span>`).join(' · '):'Nessun metodo acceso: nessuno può pagare le offerte dell\'ente.'}</p>
  ${p.metodi?.bonifico&&b.iban?`<p class="small mut">Bonifico a ${esc(b.intestatario||'')} · IBAN ${esc(b.iban)}${b.banca?' · '+esc(b.banca):''}${b.causale?' · causale «'+esc(b.causale)+'»':''}</p>`:''}
  <p class="small mut">Valgono per tutte le offerte dell'ente; in ogni offerta scegli quali usare e, nei prezzi speciali, uno sconto per un metodo (per esempio bonifico −10%).</p>
  ${puo?'<div class="row"><button class="btn" data-a="vdpag">Modifica i metodi</button></div>':''}${paypalHtml(ente,x,puo)}${satispayHtml(ente,x,puo)}</div>`;
 return `<form class="box" id="vdpagf" data-ente="${esc(ente)}" aria-labelledby="vdm-t" novalidate><h3 id="vdm-t" tabindex="-1">💳 Metodi di pagamento dell'ente</h3>
  <fieldset><legend>Metodi accesi</legend>${Object.keys(METODI_PAG).map(k=>`<label class="ck"><input type="checkbox" name="m_${k}"${p.metodi?.[k]?' checked':''}> ${esc(METODI_PAG[k])} <span class="small mut">· ${esc(PRONTO[k](p))}</span></label>`).join('')}</fieldset>
  <fieldset><legend>🏦 Dati per il bonifico</legend><div class="fgrid">
   <label class="f">IBAN<input type="text" name="iban" maxlength="42" autocomplete="off" spellcheck="false" value="${esc(b.iban||'')}" placeholder="IT60X0542811101000000123456"></label>
   <label class="f">Intestatario<input type="text" name="intestatario" maxlength="120" value="${esc(b.intestatario||'')}"></label>
   <label class="f">Banca (facoltativa)<input type="text" name="banca" maxlength="120" value="${esc(b.banca||'')}"></label>
   <label class="f">Causale (facoltativa)<input type="text" name="causale" maxlength="200" value="${esc(b.causale||'')}" placeholder="Iscrizione, nome e cognome, corso"></label></div></fieldset>
  <div class="row"><button class="btn acc">Salva i metodi</button><button type="button" class="btn" data-a="vdpagno">Annulla</button></div></form>`;
}
function formHtml(ente,f,D,pag){
 const esc=H.esc,sel=(name,list,cur,none)=>`<select name="${name}"><option value="">${none}</option>${list.map(([k,t])=>`<option value="${esc(k)}"${k===(cur||'')?' selected':''}>${esc(t)}</option>`).join('')}</select>`;
 const tot=parseEuro(f.prezzo),rate=Number.isNaN(tot)?[]:rateDi(tot,f.immediato?1:f.nrate,f.immediato?oggi():f.prima);
 return `<form class="box" id="vdform" data-ente="${esc(ente)}" aria-labelledby="vdf-t" novalidate><h3 id="vdf-t" tabindex="-1">${f.id?'Modifica l\'offerta':'Nuova offerta'}</h3>
  <div class="fgrid"><label class="f">Nome<input type="text" name="nome" maxlength="100" required value="${esc(f.nome||'')}" placeholder="Per esempio: Test LUISS con docente"></label>
  <label class="f">Anno (facoltativo)<input type="text" name="anno" maxlength="20" value="${esc(f.anno||'')}" placeholder="2027"></label>
  <label class="f">Galassia che si apre${sel('percorso',D.galassie.map(g=>[g.id,g.nome]),f.percorso,'Nessuna')}</label>
  <label class="f">Prodotto (contenuti a pagamento sbloccati)${sel('prodotto',D.prodotti.map(p=>[p.id,p.nome]),f.prodotto,'Nessuno')}</label>
  <label class="f">Accesso fino al (facoltativo)<input type="date" name="accesso_fino" value="${esc(f.accesso_fino||'')}"></label></div>
  ${D.prodotti.length?'':'<p class="small mut">L\'ente non ha ancora prodotti: li crei in 🏷 Prodotti.</p>'}
  <label class="f">Descrizione per lo studente (facoltativa)<textarea name="descrizione" maxlength="1000" rows="2">${esc(f.descrizione||'')}</textarea></label>
  <label class="f">Come pagare (IBAN, causale, contatti; per chi non paga online)<textarea name="istruzioni" maxlength="2000" rows="3">${esc(f.istruzioni||'')}</textarea></label>
  <div class="fgrid"><label class="f">Prezzo totale (€)<input type="text" name="prezzo" inputmode="decimal" required value="${esc(f.prezzo||'')}" placeholder="400,00"></label>
  <label class="f">Numero di rate<select name="nrate"${f.immediato?' disabled':''}>${[1,2,3,4,5,6,8,10,12].map(n=>`<option${n===(+f.nrate||1)?' selected':''}>${n}</option>`).join('')}</select></label>
  <label class="f">Prima scadenza<input type="date" name="prima" value="${esc(f.prima||oggi())}"${f.immediato?' disabled':''}></label></div>
  <p class="small mut" id="vd-rate" aria-live="polite">${Number.isNaN(tot)?'Scrivi il prezzo, per esempio 400,00.':!rate.length?'Gratuita: nessuna rata.':rate.length===1?'Una rata da '+euro(rate[0].importo_cent)+(f.immediato?', pagata con la carta al momento dell\'acquisto.':' entro il '+H.day(rate[0].scadenza)+'.'):rate.length+' rate, una al mese: '+rate.map(r=>euro(r.importo_cent)+' entro il '+H.day(r.scadenza)).join(', ')+'.'}</p>
  ${(()=>{const on=pag&&pag.incassa?Object.keys(METODI_PAG).filter(k=>pag.metodi?.[k]):null;if(!on||!on.length)return '';
   return `<fieldset id="vd-met"><legend>Metodi di pagamento di questa offerta</legend>${on.map(k=>`<label class="ck"><input type="checkbox" name="met" value="${k}"${!f.metodi||f.metodi.includes(k)?' checked':''}> ${esc(METODI_PAG[k])}</label>`).join('')}</fieldset>`;})()}
  ${prezziHtml(f.pz||[],'vd',esc,pag&&pag.incassa?Object.keys(METODI_PAG).filter(k=>pag.metodi?.[k]):['stripe','bonifico'])}
  <label class="ck"><input type="checkbox" name="aperta"${f.aperta?' checked':''}> Aperta: si vede nell'app (⚙️ Impostazioni → Iscrizioni e nella vetrina della galassia) e si può chiedere l'iscrizione o comprare</label>
  <label class="ck"><input type="checkbox" name="immediato"${f.immediato?' checked':''}> 🛒 Acquisto immediato: si paga subito con la carta, senza la tua conferma, e la galassia si apre a pagamento fatto (servono un prodotto, un prezzo e il pagamento online con Stripe; una sola rata)</label>
  ${f.id?`<label class="ck"><input type="checkbox" name="archiviata"${f.archiviata?' checked':''}> Archiviata (non si vede più nell'app)</label>${sbHtml('offerta',f.id)}`:''}
  <div class="row"><button class="btn acc">Salva l'offerta</button><button type="button" class="btn" data-a="vdcancel">Annulla</button></div></form>`;
}
// tiene nel modulo quello che si è scritto (la pagina si ridisegna)
function keep(){
 const f=document.getElementById('vdform'),x=VD()[f?.dataset.ente];if(!f||!x||!x.edit)return null;const e=x.edit;
 for(const k of ['nome','anno','percorso','prodotto','accesso_fino','descrizione','istruzioni','prezzo','prima'])if(f.elements[k])e[k]=f.elements[k].value;
 if(!f.elements.nrate.disabled)e.nrate=+f.elements.nrate.value;if(f.querySelector('[name=met]'))e.metodi=[...f.querySelectorAll('[name=met]:checked')].map(c=>c.value);e.aperta=f.elements.aperta.checked;e.immediato=f.elements.immediato.checked;if(f.elements.archiviata)e.archiviata=f.elements.archiviata.checked;
 return x;
}
export function venditeInput(t){
 if(t.dataset&&t.dataset.pzp==='vd'){const x=VD()[H.V.en?.open];return prezziInput(t,x&&x.edit&&x.edit.pz);}
 if(t.form&&t.form.id==='vdform'&&['prezzo','nrate','prima','immediato'].includes(t.name)){const x=keep();if(x){const sel=t.name;H.render();const el=document.querySelector(`#vdform [name=${sel}]`);if(el&&document.activeElement!==el){el.focus();if(el.setSelectionRange&&el.type==='text'){const n=el.value.length;el.setSelectionRange(n,n);}}}return true;}
 return false;
}
export async function venditeClick(a,b){
 const en=H.V.en?.open,x=en&&VD()[en];if(!x||!x.data)return false;
 if(a==='vdnew'){x.edit={prezzo:'',nrate:1,prima:oggi(),aperta:false,immediato:false,pz:[]};H.render();focusEl('#vdform [name=nome]');return true;}
 if(a==='vdedit'){const o=x.data.offerte.find(o=>o.id===b.dataset.id);if(!o)return true;
  x.edit={id:o.id,nome:o.nome,anno:o.anno,percorso:o.percorso,prodotto:o.prodotto,accesso_fino:o.accesso_fino,descrizione:o.descrizione,istruzioni:o.istruzioni,
   metodi:o.metodi||null,prezzo:eur(o.prezzo_cent),nrate:o.rate.length||1,prima:o.rate[0]?.scadenza||oggi(),aperta:o.aperta,immediato:o.immediato,archiviata:o.archiviata,pz:prezziRighe(o.prezzi)};
  H.render();focusEl('#vdf-t');return true;}
 if(a==='vdpp'||a==='vdppann'){x.ppEdit=a==='vdpp';H.render();focusEl(a==='vdpp'?'#vdpp-t':'[data-a=vdpp]');return true;}
 if(a==='vdppno'){if(!confirm('Scollegare il conto PayPal dell\'ente? Gli studenti non potranno più pagare con PayPal.'))return true;
  H.status('Scollego PayPal…');const r=await ppInvoca({ente:b.dataset.id,scollega:true});if(r.err){H.status(r.err,true);return true;}
  x.pag=r.data;H.render();H.say('PayPal scollegato.');focusEl('[data-a=vdpag]');return true;}
 if(a==='vdsp'||a==='vdspann'){x.spEdit=a==='vdsp';H.render();focusEl(a==='vdsp'?'#vdsp-t':'[data-a=vdsp]');return true;}
 if(a==='vdspno'){if(!confirm('Scollegare il conto Satispay dell\'ente? Gli studenti non potranno più pagare con Satispay.'))return true;
  H.status('Scollego Satispay…');const r=await spInvoca({ente:b.dataset.id,scollega:true});if(r.err){H.status(r.err,true);return true;}
  x.pag=r.data;H.render();H.say('Satispay scollegato. Su Satispay Business puoi anche disattivare il negozio online.');focusEl('[data-a=vdpag]');return true;}
 if(a==='vdpag'||a==='vdpagno'){x.pagEdit=a==='vdpag';H.render();focusEl(a==='vdpag'?'#vdm-t':'[data-a=vdpag]');return true;}
 if(a==='vdcancel'){x.edit=null;H.render();focusEl('[data-a=vdnew]');return true;}
 if(a==='vdpzadd'&&x.edit){keep();x.edit.pz.push(prezzoNuovo());H.render();const ins=document.querySelectorAll('#vd-pz input[data-pzk=nome]');ins[ins.length-1]?.focus();return true;}
 if(a==='vdpzdel'&&x.edit){keep();x.edit.pz.splice(+b.dataset.v,1);H.render();focusEl('#vd-pz [data-a=vdpzadd]');return true;}
 if(a==='vdok'||a==='vdno'){
  const r=x.data.richieste.find(r=>r.id===b.dataset.id);if(!r)return true;let nota=null;
  if(a==='vdok'&&!confirm('Confermare l\'iscrizione di '+r.nome+' a «'+r.offerta+'»? Riceve le rate da '+euro(r.prezzo_cent)+' e la galassia dell\'offerta si apre.'))return true;
  if(a==='vdno'){nota=prompt('Perché non accetti la richiesta di '+r.nome+'? (lo legge nella notifica; facoltativo)','');if(nota===null)return true;}
  b.disabled=true;
  const {data,error}=await H.V.sb.rpc('dextera_ente_iscrizione_stato',{p_ente:en,p_id:r.id,p_stato:a==='vdok'?'attiva':'rifiutata',p_nota:nota&&nota.trim()||null});
  if(error){b.disabled=false;H.status(err(error),true);return true;}
  x.data=data;H.render();H.say(a==='vdok'?'Iscrizione confermata: '+r.nome+'.':'Richiesta rifiutata.');focusEl('#vd-r-t');return true;}
 return false;
}
export async function venditeSubmit(f){
 if(f.id==='vdppf'){
  const en=f.dataset.ente,x=VD()[en];if(!x)return true;
  const id=f.elements.client_id.value.trim(),sec=f.elements.secret.value.trim();
  if(!/^[A-Za-z0-9_-]{20,128}$/.test(id)){H.status(HINT.dextera_paypal_dati,true);f.elements.client_id.focus();return true;}
  if(!/^[A-Za-z0-9_-]{20,128}$/.test(sec)){H.status(HINT.dextera_paypal_dati,true);f.elements.secret.focus();return true;}
  H.status('Controllo le credenziali con PayPal…');
  const r=await ppInvoca({ente:en,client_id:id,secret:sec,live:f.querySelector('[name=live]:checked')?.value==='1'});
  if(r.err){H.status(r.err,true);f.elements.secret.value='';f.elements.secret.focus();return true;}
  x.pag=r.data;x.ppEdit=false;H.render();H.say('PayPal collegato.');focusEl('[data-a=vdppno]');return true;}
 if(f.id==='vdspf'){
  const en=f.dataset.ente,x=VD()[en];if(!x)return true;
  const codice=f.elements.codice.value.replace(/\s/g,'').toUpperCase();
  if(!/^[A-Z0-9]{6,12}$/.test(codice)){H.status(HINT.dextera_satispay_codice,true);f.elements.codice.focus();return true;}
  H.status('Collego Satispay…');
  const r=await spInvoca({ente:en,codice,live:f.querySelector('[name=live]:checked')?.value==='1'});
  if(r.err){H.status(r.err,true);f.elements.codice.focus();return true;}
  x.pag=r.data;x.spEdit=false;H.render();H.say('Satispay collegato.');focusEl('[data-a=vdspno]');return true;}
 if(f.id==='vdpagf'){
  const en=f.dataset.ente,x=VD()[en];if(!x)return true;
  const metodi=Object.fromEntries(Object.keys(METODI_PAG).map(k=>[k,f.elements['m_'+k].checked]));
  const iban=f.elements.iban.value.replace(/\s/g,'').toUpperCase();
  if(metodi.bonifico&&!/^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$/.test(iban)){H.status(HINT.dextera_iban,true);f.elements.iban.focus();return true;}
  const {data,error}=await H.V.sb.rpc('dextera_ente_pagamenti_salva',{p_ente:en,p:{metodi,bonifico:{iban,intestatario:f.elements.intestatario.value,banca:f.elements.banca.value,causale:f.elements.causale.value}}});
  if(error){H.status(err(error),true);return true;}
  x.pag=data;x.pagEdit=false;H.render();H.say('Metodi di pagamento salvati.');focusEl('[data-a=vdpag]');return true;}
 if(f.id!=='vdform')return false;
 const en=f.dataset.ente,x=keep();if(!x)return true;const e=x.edit;
 const tot=parseEuro(e.prezzo);
 if(!String(e.nome||'').trim()){H.status(HINT.dextera_offerta_nome,true);f.elements.nome.focus();return true;}
 if(Number.isNaN(tot)||tot>10000000){H.status('Scrivi il prezzo, per esempio 400,00 (0 per un\'offerta gratuita).',true);f.elements.prezzo.focus();return true;}
 if(e.immediato&&(!e.prodotto||!(tot>0))){H.status('Acquisto immediato: servono un prodotto e un prezzo maggiore di zero.',true);(e.prodotto?f.elements.prezzo:f.elements.prodotto).focus();return true;}
 const pr=prezziLeggi(e.pz,tot);
 if(pr.err){H.status(pr.err,true);focusEl(`#vd-pz input[data-pzi="${pr.i}"][data-pzk="${pr.k}"]`);return true;}
 const p={id:e.id||null,nome:e.nome.trim(),anno:e.anno,percorso:e.percorso||null,prodotto:e.prodotto||null,accesso_fino:e.accesso_fino||null,
  descrizione:e.descrizione,istruzioni:e.istruzioni,prezzo_cent:tot,rate:rateDi(tot,e.immediato?1:e.nrate,e.immediato?oggi():e.prima),
  aperta:!!e.aperta,archiviata:!!e.archiviata,immediato:!!e.immediato,prezzi:pr.list};
 // metodi: tutti quelli dell'ente = null (segue l'ente); nessuno non si può
 const on=x.pag&&x.pag.incassa?Object.keys(METODI_PAG).filter(k=>x.pag.metodi?.[k]):null;
 if(on&&e.metodi){if(!e.metodi.length){H.status('Scegli almeno un metodo di pagamento per l\'offerta.',true);f.querySelector('[name=met]')?.focus();return true;}
  if(e.immediato&&!e.metodi.includes('stripe')){H.status(HINT.dextera_immediato_carta,true);return true;}
  if(!on.every(k=>e.metodi.includes(k)))p.metodi=e.metodi;}
 const btn=f.querySelector('button.acc');if(btn)btn.disabled=true;
 const {data,error}=await H.V.sb.rpc('dextera_ente_vendita_salva',{p_ente:en,p});
 if(btn)btn.disabled=false;
 if(error){H.status(err(error),true);return true;}
 x.data=data;x.edit=null;H.render();H.say('Offerta «'+p.nome+'» salvata.');focusEl('[data-a=vdnew]');return true;
}
