/* Iscrizioni e pagamenti nell'app (file supabase/migrations/20261215090000_dextera_iscrizioni.sql): sezione delle Impostazioni con
   l'account. Lo studente vede le sue iscrizioni (stato, rate pagate e da pagare con le scadenze, istruzioni per pagare scritte dalla
   segreteria, ricevute in PDF) e le offerte aperte, a cui chiede l'iscrizione (la segreteria conferma). Il pagamento avviene fuori
   dall'app e la segreteria lo registra. Solo con la rete: niente copia sul telefono. Senza il file SQL la sezione non compare.
   Pagamento online con Stripe (file 20261217090000_dextera_stripe.sql): se la segreteria l'ha acceso, accanto a ogni rata da pagare
   «💳 Paga online» chiama la Edge Function dextera-stripe-checkout e apre la pagina di pagamento di Stripe (la carta si scrive lì, mai
   nell'app); al ritorno (?pagamento=ok|annullato&rata=…) l'app apre le Impostazioni e rilegge finché la rata risulta pagata. */
import {account as A,online} from './account.js';
import {scaricaRicevuta,euro,METODI} from './ricevuta.js';

const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const IS={data:null,uid:null,missing:false,err:'',msg:'',busy:false,loading:false,open:null,t:0,modo:'spento',paying:null,ret:null};
let redraw=()=>{};
export const setIscrRedraw=f=>{redraw=f;};
// chiamata quando una rata pagata con Stripe risulta pagata al ritorno (acquisto diretto dei pacchetti, main.js)
let onPagato=()=>{};export const setOnPagato=f=>{onPagato=f;};
const missing=e=>e&&(e.code==='PGRST202'||/could not find the function|schema cache/i.test(e.message||''));
const day=s=>{if(!s)return '';const d=new Date(String(s).length===10?s+'T12:00:00':s);return isNaN(d)?esc(s):d.toLocaleDateString('it-IT',{day:'numeric',month:'short',year:'numeric'});};
const STATI={richiesta:'In attesa di conferma',attiva:'Attiva',sospesa:'Sospesa',ritirata:'Chiusa',conclusa:'Conclusa'};
const ERR={dextera_iscritto:'Hai già un\'iscrizione aperta a questo corso.',dextera_offerta_chiusa:'Le iscrizioni a questo corso sono chiuse.',
 dextera_troppe_richieste:'Hai già 5 richieste in attesa: aspetta che la segreteria risponda.',dextera_trovata:'Richiesta non trovata.',
 dextera_pagata:'Questa rata risulta già pagata.',dextera_metodo:'Questa rata non si paga con questo metodo: guarda «Come pagare» o scrivi alla segreteria.',
 dextera_paypal_rifiutato:'PayPal non ha accettato il pagamento: riprova o scegli un altro conto o carta su PayPal.',dextera_paypal_scollegato:'PayPal dell\'ente non è più collegato: scrivi alla segreteria dell\'ente.',
 dextera_paypal_credenziali:'PayPal dell\'ente non risponde: riprova più tardi o scrivi alla segreteria dell\'ente.',
 dextera_satispay_scollegato:'Satispay dell\'ente non è più collegato: scrivi alla segreteria dell\'ente.',dextera_satispay:'Satispay non risponde: riprova tra poco.',
 dextera_satispay_chiave:'Satispay non è configurato bene: avvisa la segreteria.',dextera_online_spento:'Il pagamento online non è attivo: chiedi alla segreteria come pagare.',
 dextera_online_ente:'Questo corso lo paghi all\'ente che lo organizza: chiedi a lui come pagare. La ricevuta arriva qui quando registra il pagamento.',
 dextera_stato:'L\'iscrizione non è attiva: scrivi alla segreteria.',dextera_troppi_pagamenti:'Troppi tentativi di pagamento oggi: riprova domani o scrivi alla segreteria.',
 dextera_stripe_modalita:'Il pagamento online non è configurato bene: avvisa la segreteria.',dextera_stripe_chiave:'Il pagamento online non è configurato: avvisa la segreteria.',
 dextera_stripe:'Stripe non risponde: riprova tra poco.'};
const errText=e=>ERR[e&&e.hint]||'Non riuscito: riprova tra poco.';

export async function loadIscr(force){
 if(!A.user||!A.sb||!online()||IS.loading)return;
 if(IS.uid!==A.user.id){if(IS.uid)IS.msg='';IS.data=null;IS.uid=A.user.id;IS.missing=false;IS.err='';IS.open=null;} // al primo caricamento resta l'esito del ritorno da Stripe
 if(IS.data&&!force&&Date.now()-IS.t<120000)return;
 IS.loading=true;
 let data=null,error=null;
 let modo=null;
 try{[{data,error},modo]=await Promise.all([A.sb.rpc('dextera_mie_iscrizioni'),
   A.sb.rpc('dextera_pagamenti_modo').then(r=>r.error?null:r.data).catch(()=>null)]);}catch(e){error=e||{};}
 IS.modo=(modo&&modo.modo)||'spento'; // senza il file di Stripe: spento
 IS.loading=false;IS.t=Date.now();
 if(error){IS.missing=missing(error);IS.data=IS.missing?{iscrizioni:[],offerte:[]}:false;}
 else IS.data={iscrizioni:(data&&data.iscrizioni)||[],offerte:(data&&data.offerte)||[]};
 redraw();
}
// la sezione compare con l'account; senza il file SQL, o senza niente da mostrare, no
export function iscrVisible(){
 if(!A.user||IS.missing)return false;
 const d=IS.data;return !(d&&d!==false&&!d.iscrizioni.length&&!d.offerte.length);
}
// v0.177.0: le offerte di un ente che incassa si pagano all'ente (ente_incassa = suo nome), mai online;
// v0.215.0: se l'ente incassa con il suo account Stripe il server manda ente_online invece di ente_incassa e si paga online come per Dextera
// v0.218.0 (20270206090000_dextera_metodi_pagamento.sql): con la carta solo se l'offerta la prevede e non si è scelto un altro metodo (bonifico scontato)
const canPay=(i,r)=>IS.modo!=='spento'&&!r.pagata_il&&(i.stato==='attiva'||i.stato==='sospesa')&&!i.offerta?.ente_incassa
 &&(!i.metodo||i.metodo==='stripe')&&(!i.offerta?.metodi_ok||i.offerta.metodi_ok.includes('stripe'));
// v0.219.0 (20270207090000_dextera_paypal.sql): PayPal sul conto dell'ente, se l'offerta lo prevede e non si è scelto un altro metodo
const canPayPP=(i,r)=>IS.modo!=='spento'&&!r.pagata_il&&(i.stato==='attiva'||i.stato==='sospesa')
 &&(!i.metodo||i.metodo==='paypal')&&(i.offerta?.metodi_ok||[]).includes('paypal');
// v0.220.0 (20270208090000_dextera_satispay.sql): Satispay sul conto dell'ente, alle stesse condizioni
const canPaySP=(i,r)=>IS.modo!=='spento'&&!r.pagata_il&&(i.stato==='attiva'||i.stato==='sospesa')
 &&(!i.metodo||i.metodo==='satispay')&&(i.offerta?.metodi_ok||[]).includes('satispay');
export const MET={stripe:'💳 Carta (online)',paypal:'PayPal',satispay:'Satispay',bonifico:'🏦 Bonifico'};
// dati del bonifico dell'ente: IBAN da copiare, intestatario, banca, causale
function bonificoHtml(b,imp){
 if(!b||!b.iban)return '';
 return `<div class="isbon"><p><b>🏦 Paga con il bonifico</b>${imp?` · ${euro(imp)}`:''}</p>
  <p>IBAN <b class="isiban">${esc(b.iban)}</b> <button type="button" class="chip" data-set="is-copia" data-v="${esc(b.iban)}" aria-label="Copia l'IBAN">📋 Copia</button></p>
  <p class="small">Intestato a ${esc(b.intestatario||'')}${b.banca?' · '+esc(b.banca):''}${b.causale?`<br>Causale: «${esc(b.causale)}»`:''}</p>
  <p class="note">Quando l'ente riceve il bonifico lo registra: ti arriva una notifica e qui trovi la ricevuta.</p></div>`;
}
const rataTxt=r=>r.pagata_il?`✅ Pagata il ${day(r.pagata_il)}${r.metodo?' · '+esc(METODI[r.metodo]||r.metodo):''}`:r.scaduta?'⚠️ <b>Scaduta</b>':'⏳ Da pagare';
function iscrHtmlOne(i){
 const o=i.offerta||{},rate=i.rate||[],pag=rate.filter(r=>r.pagata_il).reduce((a,r)=>a+r.importo_cent,0),dapagare=rate.some(r=>!r.pagata_il);
 const nome=esc(o.nome)+(o.anno?' '+esc(o.anno):'');
 const qui=[rate.some(r=>canPayPP(i,r))&&'PayPal',rate.some(r=>canPaySP(i,r))&&'Satispay'].filter(Boolean);
 return `<article class="isci" aria-labelledby="isci-${esc(i.id)}"><h3 id="isci-${esc(i.id)}">${nome}</h3>
  <p class="istato st-${esc(i.stato)}">${esc(STATI[i.stato]||i.stato)}${o.classe?` · classe ${esc(o.classe)}`:''}${i.metodo?` · ${esc(MET[i.metodo]||i.metodo)}`:''}</p>
  ${dapagare&&i.stato!=='richiesta'&&i.stato!=='ritirata'&&(i.metodo==='bonifico'||!i.metodo&&(o.metodi_ok||[]).includes('bonifico'))?bonificoHtml(o.bonifico,(rate.find(r=>!r.pagata_il)||{}).importo_cent):''}
  ${o.ente_online&&i.stato!=='richiesta'?`<p class="mut">🏢 Organizzato da <b>${esc(o.ente_online)}</b>: paghi online qui, il pagamento va all'ente, che ti manda la ricevuta.</p>`:''}
  ${o.ente_incassa&&i.stato!=='richiesta'&&qui.length?`<p class="mut">🏢 Organizzato da <b>${esc(o.ente_incassa)}</b>: puoi pagare con ${qui.join(' o ')} qui, il pagamento va all'ente, che ti manda la ricevuta.</p>`:''}
  ${o.ente_incassa&&i.stato!=='richiesta'&&!qui.length?`<p class="mut">🏢 Organizzato da <b>${esc(o.ente_incassa)}</b>: i pagamenti si fanno all'ente, che li registra qui e ti manda la ricevuta.</p>`:''}
  ${i.stato==='richiesta'?`<p class="mut">La segreteria (o l'ente che organizza il corso) la conferma e ti arriva una notifica 🔔. Poi qui trovi le rate.</p>
   <button type="button" class="chip" data-set="is-ann" data-id="${esc(i.id)}">Annulla la richiesta</button>`
  :`<p><b>${euro(i.prezzo_cent)}</b>${i.promo?` <span class="vpromo">🏷 ${esc(i.promo)}</span>`:''}${i.prezzo_cent?` · pagato ${euro(pag)}`:' · gratuito'}</p>
   ${rate.length?`<ul class="israte">${rate.map(r=>`<li><span>Rata ${r.n} · entro il ${day(r.scadenza)} · <b>${euro(r.importo_cent)}</b><br><small>${rataTxt(r)}</small></span>
    ${r.ricevuta?`<button type="button" class="chip" data-set="is-ric" data-v="${esc(r.ricevuta)}" aria-label="Scarica la ricevuta ${esc(r.ricevuta)} in PDF">📄 Ricevuta</button>`:''}
    ${canPay(i,r)?`<button type="button" class="btn ispaybtn" data-set="is-pay" data-v="${esc(r.id)}"${IS.paying?' disabled':''} aria-label="Paga online la rata ${r.n}, ${euro(r.importo_cent)}">${IS.paying===r.id?'Apro Stripe…':'💳 Paga online'}</button>`:''}
    ${canPayPP(i,r)?`<button type="button" class="btn ispaybtn" data-set="is-pp" data-v="${esc(r.id)}"${IS.paying?' disabled':''} aria-label="Paga con PayPal la rata ${r.n}, ${euro(r.importo_cent)}">${IS.paying===r.id+':pp'?'Apro PayPal…':'Paga con PayPal'}</button>`:''}
    ${canPaySP(i,r)?`<button type="button" class="btn ispaybtn" data-set="is-sp" data-v="${esc(r.id)}"${IS.paying?' disabled':''} aria-label="Paga con Satispay la rata ${r.n}, ${euro(r.importo_cent)}">${IS.paying===r.id+':sp'?'Apro Satispay…':'Paga con Satispay'}</button>`:''}</li>`).join('')}</ul>
   ${IS.modo==='prova'&&rate.some(r=>canPay(i,r))?`<p class="note isprova">🧪 <b>Pagamento online di prova</b>: nessun addebito vero. Sulla pagina di Stripe usa la carta 4242 4242 4242 4242, una data futura e un CVC qualsiasi.</p>`:''}
   ${IS.modo==='prova'&&rate.some(r=>canPayPP(i,r))?`<p class="note isprova">🧪 <b>PayPal di prova (Sandbox)</b>: nessun addebito vero. Entra con un conto personale di prova creato su developer.paypal.com.</p>`:''}
   ${IS.modo==='prova'&&rate.some(r=>canPaySP(i,r))?`<p class="note isprova">🧪 <b>Satispay di prova (Sandbox)</b>: nessun addebito vero. Si paga con l'app Satispay di prova data da Satispay all'ente.</p>`:''}`:''}`}
  ${o.istruzioni&&(dapagare||i.stato==='richiesta')&&i.stato!=='ritirata'?`<details class="ispay"${rate.some(r=>r.scaduta)?' open':''}><summary>Come pagare</summary><p class="ispre">${esc(o.istruzioni)}</p>
   <p class="note">Quando la segreteria registra il pagamento ti arriva una notifica e qui trovi la ricevuta.</p></details>`:''}
  ${(i.ricevute||[]).some(q=>q.annullata_il)?`<p class="note">Ricevute annullate: ${i.ricevute.filter(q=>q.annullata_il).map(q=>`<button type="button" class="lnkb" data-set="is-ric" data-v="${esc(q.numero)}">n. ${esc(q.numero)}</button>`).join(', ')}</p>`:''}
 </article>`;
}
// v0.220.0: un'offerta ad acquisto immediato si compra subito con la carta (come «Acquista» nella vetrina), senza richiesta;
// la richiesta resta per gli altri metodi (bonifico…), che la segreteria conferma
export const acqOk=o=>o&&o.immediato&&o.percorso&&(o.metodi?o.metodi.find(m=>m.metodo==='stripe'):{metodo:'stripe',cent:o.prezzo_cent})||null;
function offHtml(o){
 const r=o.rate||[],aperta=IS.open===o.id;
 return `<article class="isci isoff" aria-labelledby="isoff-${esc(o.id)}"><h3 id="isoff-${esc(o.id)}">${esc(o.nome)}${o.anno?' '+esc(o.anno):''}</h3>
  ${o.descrizione?`<p class="ispre">${esc(o.descrizione)}</p>`:''}
  <p>${o.promo&&o.prezzo_pieno>o.prezzo_cent?`<s class="mut">${euro(o.prezzo_pieno)}</s> `:''}<b>${o.prezzo_cent?euro(o.prezzo_cent):'Gratuito'}</b>${o.promo?` <span class="vpromo">🏷 ${esc(o.promo)}${o.promo_al?' fino al '+day(o.promo_al):''}</span>`:''}${r.length>1?` in ${r.length} rate (la prima ${euro(r[0].importo_cent)} entro il ${day(r[0].scadenza)})`:r.length?` entro il ${day(r[0].scadenza)}`:''}${o.classe?` · classe ${esc(o.classe)}`:''}</p>
  ${(()=>{const M=(o.metodi||[]).filter(m=>m.cent<o.prezzo_cent);return M.length?`<p class="small">${M.map(m=>`${esc(MET[m.metodo]||m.metodo)}: <b>${euro(m.cent)}</b>${m.nome?' <span class="vpromo">🏷 '+esc(m.nome)+(m.al?' fino al '+day(m.al):'')+'</span>':''}`).join('<br>')}</p>`:'';})()}
  ${aperta?`<form class="anform" data-set="is-form" data-id="${esc(o.id)}">${(o.metodi||[]).length>1?`<fieldset class="anf ismet" style="grid-column:1/-1"><legend>Come paghi?</legend>${o.metodi.map((m,k)=>`<label class="ismo"><input type="radio" name="metodo" value="${esc(m.metodo)}" required${k===0?' checked':''}><span class="ismn">${esc(MET[m.metodo]||m.metodo)}${m.nome?' <small>'+esc(m.nome)+'</small>':''}</span><b class="ismp">${euro(m.cent)}</b></label>`).join('')}</fieldset>`:(o.metodi||[]).length===1?`<input type="hidden" name="metodo" value="${esc(o.metodi[0].metodo)}">`:''}<label class="anf" style="grid-column:1/-1"><span>Messaggio per la segreteria (facoltativo)</span><input type="text" name="nota" maxlength="300" autocomplete="off" placeholder="Per esempio: preferisco pagare in contanti"></label>
   <div class="anbtn"><button class="btn"${IS.busy?' disabled':''}>${IS.busy?'Invio…':'Manda la richiesta'}</button><button type="button" class="chip" data-set="is-open" data-id="">Annulla</button></div></form>`
   :acqOk(o)?`<div class="anbtn"><button type="button" class="btn" data-set="is-acq" data-id="${esc(o.id)}">🛒 Acquista · ${euro(acqOk(o).cent)}</button>${(o.metodi||[]).length>1?`<button type="button" class="chip" data-set="is-open" data-id="${esc(o.id)}" aria-expanded="false">Pago in un altro modo</button>`:''}</div>
    <p class="small mut">Paghi con la carta e il corso si apre subito.${(o.metodi||[]).length>1?' Con un altro metodo (per esempio il bonifico) mandi una richiesta e la segreteria la conferma quando riceve il pagamento.':''}</p>`
   :`<button type="button" class="btn" data-set="is-open" data-id="${esc(o.id)}" aria-expanded="false">Chiedi l'iscrizione</button>`}
 </article>`;
}
export function iscrHtml(){
 const d=IS.data;
 if(d===false)return '<p class="mut">⚠️ Non riesco a leggere le tue iscrizioni.</p><button type="button" class="chip" data-set="is-retry">Riprova</button>';
 if(d===null){loadIscr();return `<p class="mut">${online()?'Carico le tue iscrizioni…':'Serve la connessione per vedere iscrizioni e pagamenti.'}</p>`;}
 if(Date.now()-IS.t>120000)setTimeout(()=>loadIscr(),0); // riletta al massimo ogni 2 minuti
 const mie=d.iscrizioni||[],off=d.offerte||[];
 return `${mie.length?mie.map(iscrHtmlOne).join(''):''}
  ${off.length?`<h3 class="ish">Corsi a cui puoi iscriverti</h3>${off.map(offHtml).join('')}`:''}
  <p class="mut" role="status" aria-live="polite">${IS.err?'⚠️ '+esc(IS.err):IS.msg?'✅ '+esc(IS.msg):''}</p>`;
}
export function iscrRicevuta(num){
 const q=(IS.data&&IS.data.iscrizioni||[]).flatMap(i=>i.ricevute||[]).find(x=>x.numero===num);
 if(q)scaricaRicevuta(q);
}
// pagamento online: apre la pagina di Stripe Checkout
// via: true = PayPal (v0.219.0, Edge Function dextera-paypal-checkout), 'satispay' = Satispay (v0.220.0, dextera-satispay-checkout), altrimenti Stripe
async function invoca(fn,body){
 let data=null,error=null,hint='';
 try{({data,error}=await A.sb.functions.invoke(fn,{body}));}catch(e){error=e||{};}
 if(error){try{const b=error.context&&typeof error.context.json==='function'?await error.context.json():null;hint=b&&b.errore||'';}catch(e){}}
 return {data,error,hint};
}
const VIA={stripe:['dextera-stripe-checkout',/^https:\/\/checkout\.stripe\.com\//,''],paypal:['dextera-paypal-checkout',/^https:\/\/www\.(sandbox\.)?paypal\.com\//,':pp'],
 satispay:['dextera-satispay-checkout',/^https:\/\/([a-z0-9-]+\.)?online\.satispay\.com\//,':sp']};
export async function iscrPaga(id,via=false){
 if(!online()){IS.err='Serve la connessione.';redraw();return;}
 if(IS.paying)return;
 const [fn,ok,suf]=VIA[via===true?'paypal':via==='satispay'?'satispay':'stripe'];
 IS.paying=id+suf;IS.err='';IS.msg='';redraw();
 const {data,error,hint}=await invoca(fn,{rata:id,ritorno:location.origin+location.pathname});
 if(!error&&data&&ok.test(data.url||'')){location.assign(data.url);return;}
 IS.paying=null;IS.err=ERR[hint]||'Non riesco ad aprire il pagamento: riprova tra poco.';redraw();
}
// ritorno da Stripe: ?pagamento=ok|annullato&rata=<id>. Si legge una volta all'avvio e si toglie dall'indirizzo.
{
 const q=new URLSearchParams(location.search),e=q.get('pagamento');
 if(e==='ok'||e==='annullato'||e==='paypal'||e==='satispay'){ // v0.220.0: Satispay torna con ?pagamento=satispay&rata=…
  // PayPal torna con ?pagamento=paypal&rata=…&token=<ordine>&PayerID=…: l'ordine approvato si cattura (dextera-paypal-checkout)
  const t=q.get('token')||'';
  IS.ret={esito:e,rata:/^[0-9a-f-]{36}$/i.test(q.get('rata')||'')?q.get('rata'):null,n:0,ordine:e==='paypal'&&/^[A-Z0-9]{8,40}$/.test(t)?t:null};
  q.delete('pagamento');q.delete('rata');if(e!=='ok'){q.delete('token');q.delete('PayerID');}
  try{history.replaceState(null,'',location.pathname+(q.toString()?'?'+q:'')+location.hash);}catch(err){}
 }
}
// la chiama main.js all'avvio: true = c'è un ritorno da Stripe (si aprono le Impostazioni)
export function pagamentoRitorno(){
 const r=IS.ret;if(!r)return false;
 if(r.esito==='annullato'){IS.msg='Pagamento annullato: non ti è stato addebitato niente.';IS.ret=null;return true;}
 const pp=r.esito==='paypal',ss=r.esito==='satispay',chi=pp?'PayPal':ss?'Satispay':'Stripe';
 IS.msg=pp?'Confermo il pagamento con PayPal…':ss?'Controllo il pagamento con Satispay…':'Pagamento fatto su Stripe: aspetto la conferma…';
 const check=async()=>{
  if(!A.user||!A.sb){if(++r.n<20)setTimeout(check,1500);return;}
  if(pp&&r.ordine&&r.rata&&!r.cattura){ // una volta: cattura dell'ordine approvato (se non l'ha già fatta l'avviso di PayPal)
   r.cattura=true;const {data,hint}=await invoca('dextera-paypal-checkout',{rata:r.rata,ordine:r.ordine});
   if(hint==='dextera_paypal_rifiutato'){IS.err=ERR[hint];IS.msg='';IS.ret=null;await loadIscr(true);redraw();return;}
   if(data&&data.stato==='in_attesa')IS.msg='PayPal sta controllando il pagamento: la conferma arriva da sola.';
  }
  if(ss&&r.rata&&(r.n===0||r.n%3===2)){ // Satispay non dice l'esito nell'indirizzo: si chiede (anche l'avviso di Satispay lo registra da solo)
   const {data}=await invoca('dextera-satispay-checkout',{rata:r.rata,verifica:true});
   if(data&&data.stato==='annullato'||data&&data.stato==='nessuno'&&r.n>=5){IS.msg='Pagamento Satispay non fatto o annullato: non ti è stato addebitato niente.';IS.ret=null;await loadIscr(true);redraw();return;}
   if(data&&data.stato==='in_attesa')IS.msg='Aspetto la conferma del pagamento in Satispay…';
  }
  await loadIscr(true);
  const rata=(IS.data&&IS.data.iscrizioni||[]).flatMap(i=>i.rate||[]).find(x=>x.id===r.rata);
  if(rata&&rata.pagata_il){IS.msg=`Pagamento ricevuto: ${euro(rata.importo_cent)}${rata.ricevuta?', ricevuta n. '+rata.ricevuta:''}.`;IS.ret=null;redraw();try{onPagato(rata.id);}catch(e){}return;}
  if(++r.n<12)setTimeout(check,2500);
  else{IS.msg=`Il pagamento è fatto: la conferma di ${chi} arriva tra poco. Se la rata non risulta pagata entro un'ora, scrivi alla segreteria.`;IS.ret=null;redraw();}
 };
 setTimeout(check,1000);
 return true;
}
export function iscrOpen(id){IS.open=id||null;IS.err='';IS.msg='';redraw();}
export async function iscrRichiedi(f){
 if(!online()){IS.err='Serve la connessione.';redraw();return;}
 IS.busy=true;IS.err='';IS.msg='';redraw();
 const met=f.querySelector('[name=metodo]:checked,input[type=hidden][name=metodo]')?.value||null; // v0.218.0: solo se l'offerta ha i metodi (server nuovo)
 const {error}=await A.sb.rpc('dextera_iscrizione_richiedi',{p_offerta:f.dataset.id,p_nota:f.elements.nota.value.trim()||null,...(met?{p_metodo:met}:{})});
 IS.busy=false;
 if(error){IS.err=errText(error);redraw();return;}
 IS.open=null;IS.msg='Richiesta mandata: la segreteria (o l\'ente che organizza il corso) la conferma e ti arriva una notifica.';
 await loadIscr(true);
}
export async function iscrAnnulla(id){
 if(!online()){IS.err='Serve la connessione.';redraw();return;}
 const {error}=await A.sb.rpc('dextera_iscrizione_annulla',{p_id:id});
 if(error){IS.err=errText(error);redraw();return;}
 IS.msg='Richiesta annullata.';IS.err='';await loadIscr(true);
}
