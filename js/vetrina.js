/* Vetrina delle galassie a pagamento o su iscrizione (v0.192.0, docs/universo.md sezione 6), con i prezzi e l'acquisto (v0.217.0).
   Dalla v0.270.0 (docs/pannello-negozio/piano.md) è un modulo a sé: la usano il pannello delle galassie (vetrina corta, al massimo 3 voci),
   la pagina del negozio e la schermata «Nessun corso aperto per te». Le azioni dei pulsanti (data-p vlogin, viscr, vacq) le fa vetrinaAzione. */
import * as P from './percorso.js';
import {account} from './account.js';
import {VP,vpLoad,vpPer,prezzoHtml,openAcquisto,acqLoad} from './acquisti.js';
import {esc} from './studia-testo.js';
import {prodottiNegozio,sezioniNascoste} from './negozio-dati.js';
import {inEvidenza} from './negozio-logica.js';

/* v0.192.0: vetrina (docs/universo.md sezione 6): galassie a pagamento o su iscrizione, con il lucchetto. Con l'account «Chiedi l'iscrizione»
   apre Impostazioni → Iscrizioni e pagamenti; senza, «Accedi o registrati». */
export function vetrinaHtml(){
 const L=P.vetrinaCat();if(!L.length)return '';const acc=!!account.user;
 vetrinaPrezzi(acc);
 return `<fieldset class="pstudio vetr"><legend class="kick">🔒 In vetrina</legend><p class="mut">Corsi a pagamento o su iscrizione. ${acc?'Tocca un corso per vederlo, acquistarlo o chiedere l\'iscrizione.':'Accedi o registrati per acquistare o chiedere l\'iscrizione.'}</p>
  ${L.map(x=>vcardHtml(x,acc)).join('')}</fieldset>`;
}
// v0.217.0: l'offerta della galassia (la meno cara, con il prezzo speciale del giorno); 🛒 Acquista se è ad acquisto immediato
export function vcardHtml(x,acc){
 const O=vpPer(x.id),o=O[0]||null,buy=acc&&o&&o.immediato;
 // v0.218.0: prezzo con la carta (acquisto) e, sotto, gli altri metodi più convenienti (per esempio il bonifico scontato)
 const st=o&&(o.metodi||[]).find(m=>m.metodo==='stripe'),oc=o&&st?{...o,prezzo_cent:st.cent,promo:st.nome||null,promo_al:st.al||null}:o;
 const altri=o?(o.metodi||[]).filter(m=>m.metodo!=='stripe'&&m.cent<(buy?oc.prezzo_cent:o.prezzo_cent)):[];
 const btn=!acc?`<button class="btn" data-p="vlogin" data-id="${esc(x.id)}">Accedi o registrati</button>`
  :buy?`<button class="btn" data-p="vacq" data-id="${esc(o.id)}" data-t="${esc(x.nome)}">🛒 Acquista · ${esc(oc.prezzo_cent?(oc.prezzo_cent/100).toLocaleString('it-IT',{minimumFractionDigits:2,maximumFractionDigits:2})+' €':'Gratuito')}</button>`
  :`<button class="btn" data-p="viscr" data-id="${esc(x.id)}"${o?` data-off="${esc(o.id)}"`:''}>🎓 Chiedi l'iscrizione</button>`;
 const pr=o?`<p class="vprezzo">${O.length>1?'Da ':''}${prezzoHtml(buy?oc:o)}${o.rate>1&&!o.immediato?` <span class="mut">· in ${o.rate} rate</span>`:''}</p>${altri.map(m=>`<p class="vprezzo vmet">${m.metodo==='bonifico'?'🏦 Con il bonifico':esc(m.metodo)}: ${prezzoHtml({...o,prezzo_cent:m.cent,promo:m.nome,promo_al:m.al})}</p>`).join('')}`:'';
 return `<details class="mat vcard" data-v="${esc(x.id)}"><summary><span>🔒 <b>${esc(x.nome)}</b>${x.bozza?' <small class="tag">bozza</small>':''}</span>${o&&o.promo?'<small class="tag vtag">🏷 '+esc(o.promo)+'</small>':''}</summary>${x.descrizione?`<p class="mut">${esc(x.descrizione)}</p>`:''}${schedaHtml(x.scheda)}${pr}
   <div class="vlink">${btn}${buy&&altri.some(m=>m.metodo==='bonifico')?`<button class="btn" data-p="viscr" data-id="${esc(x.id)}" data-off="${esc(o.id)}">🏦 Iscriviti con il bonifico</button>`:''}${linkHtml(x.link_info,x.link_info_testo,'Scopri di più')}${linkHtml(x.link_iscrizione,x.link_iscrizione_testo,'Iscriviti')}</div></details>`;
}
// i prezzi arrivano dopo il disegno: si ridisegnano le sole schede della vetrina (restano aperte quelle aperte)
export function vetrinaPrezzi(acc){
 if(acc)acqLoad();
 vpLoad().then(cambiati=>{if(!cambiati)return;const L=P.vetrinaCat();
  for(const d of document.querySelectorAll('details.vcard[data-v]')){const x=L.find(y=>y.id===d.dataset.v);if(!x)continue;
   const t=document.createElement('template');t.innerHTML=vcardHtml(x,!!account.user).trim();const n=t.content.firstElementChild;n.open=d.open;d.replaceWith(n);}});
}
/* v0.216.0: scheda della vetrina scritta nel gestionale (testo lungo: a capo dove va a capo, righe con «- » in elenco) e link esterni,
   solo https (stessa regola del gestionale e del server); si aprono in una scheda nuova senza dire da dove si arriva */
export const LINK_RE=/^https:\/\/[A-Za-z0-9.-]+\.[A-Za-z]{2,}(:[0-9]{1,5})?(\/[^\s<>"'\\`]*)?$/;
// v0.216.1: il testo del pulsante si sceglie nel gestionale (al massimo 40 caratteri), altrimenti quello di serie; ↗ = si apre fuori dall'app
export function linkHtml(u,t,serie){u=typeof u==='string'?u.trim():'';if(!u||u.length>300||!LINK_RE.test(u))return '';
 t=typeof t==='string'&&t.trim()?t.trim().slice(0,40):serie;
 return `<a class="btn vbtn" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)} ↗</a>`;}
export function schedaHtml(t){if(typeof t!=='string'||!t.trim())return '';const out=[];let ul=null;
 for(const r of t.slice(0,1500).split(/\r?\n/)){const l=r.trim();
  if(/^[-•*]\s+/.test(l)){(ul||(ul=[])).push(`<li>${esc(l.replace(/^[-•*]\s+/,''))}</li>`);continue;}
  if(ul){out.push(`<ul>${ul.join('')}</ul>`);ul=null;}if(l)out.push(`<p>${esc(l)}</p>`);}
 if(ul)out.push(`<ul>${ul.join('')}</ul>`);
 return `<div class="vscheda">${out.join('')}</div>`;}

/**
 * Scheda di un prodotto del negozio (v0.271.0): nome, descrizione, prezzo dell'offerta meno cara e i pulsanti dei flussi di sempre
 * (🛒 Acquista con l'acquisto immediato, altrimenti 🎓 Chiedi l'iscrizione; «Accedi o registrati» senza account; «Ce l'hai già»).
 * @param {object} p prodotto di dextera_negozio
 * @param {boolean} acc c'è un account
 * @returns {string} HTML
 */
export function prodottoHtml(p,acc){
 const O=p.offerte||[],o=O[0]||null,st=o&&(o.metodi||[]).find(m=>m.metodo==='stripe'),buy=acc&&o&&o.immediato&&st;
 const oc=o&&st?{...o,prezzo_cent:st.cent,promo:st.nome||null,promo_al:st.al||null}:o;
 const altri=o?(o.metodi||[]).filter(m=>m.metodo!=='stripe'&&m.cent<(buy?oc.prezzo_cent:o.prezzo_cent)):[];
 const btn=p.ho?'<p class="vho">✓ Ce l\'hai già</p>'
  :!acc?`<button class="btn" data-p="vlogin">Accedi o registrati</button>`
  :buy?`<button class="btn" data-p="nacq" data-id="${esc(o.id)}" data-pr="${esc(p.id)}">🛒 Acquista · ${esc(oc.prezzo_cent?(oc.prezzo_cent/100).toLocaleString('it-IT',{minimumFractionDigits:2,maximumFractionDigits:2})+' €':'Gratuito')}</button>`
  :o?`<button class="btn" data-p="viscr" data-id="${esc(o.percorso||'')}" data-off="${esc(o.id)}">🎓 Chiedi l'iscrizione</button>`:'';
 const pr=o&&!p.ho?`<p class="vprezzo">${O.length>1?'Da ':''}${prezzoHtml(buy?oc:o)}${o.rate>1&&!buy?` <span class="mut">· in ${o.rate} rate</span>`:''}</p>${altri.map(m=>`<p class="vprezzo vmet">${m.metodo==='bonifico'?'🏦 Con il bonifico':esc(m.metodo)}: ${prezzoHtml({...o,prezzo_cent:m.cent,promo:m.nome,promo_al:m.al})}</p>`).join('')}`:'';
 return `<details class="mat vcard vprod" data-np="${esc(p.id)}"><summary><span>${p.ho?'✓':'🔒'} <b>${esc(p.nome)}</b></span>${o&&o.promo&&!p.ho?'<small class="tag vtag">🏷 '+esc(o.promo)+'</small>':''}</summary>
  ${p.descrizione?`<p class="mut">${esc(p.descrizione)}</p>`:''}${pr}<div class="vlink">${btn}${buy&&altri.some(m=>m.metodo==='bonifico')?`<button class="btn" data-p="viscr" data-id="${esc(o.percorso||'')}" data-off="${esc(o.id)}">🏦 Iscriviti con il bonifico</button>`:''}</div></details>`;
}

/**
 * Vetrina corta del pannello delle galassie: i prodotti «in evidenza» del negozio dove ci si trova (v0.271.0); finché il negozio non ne
 * ha (o senza il file SQL della fase 2) le galassie in vetrina, come nella fase 1.
 * @param {number} n quante voci al massimo
 * @returns {{html:string,tot:number}} le prime n schede e quante sono in tutto
 */
export function vetrinaCorta(n){
 const acc=!!account.user,PN=prodottiNegozio(),E=PN?inEvidenza(PN,9,sezioniNascoste()):[];
 if(E.length)return {html:E.slice(0,n).map(p=>prodottoHtml(p,acc)).join(''),tot:E.length};
 const L=P.vetrinaCat();if(!L.length)return {html:'',tot:0};
 vetrinaPrezzi(acc);
 return {html:L.slice(0,n).map(x=>vcardHtml(x,acc)).join(''),tot:L.length};
}
/**
 * Azioni dei pulsanti della vetrina, ovunque si trovino.
 * @param {HTMLElement} b il pulsante con data-p
 * @returns {boolean} true se l'azione era della vetrina
 */
export function vetrinaAzione(b){
 const a=b.dataset.p;
 if(a==='vlogin'){dispatchEvent(new CustomEvent('dextera-login'));return true;}
 if(a==='viscr'){dispatchEvent(new CustomEvent('dextera-iscrizioni',{detail:{percorso:b.dataset.id||'',offerta:b.dataset.off||''}}));return true;}
 if(a==='nacq'){const p=(prodottiNegozio()||[]).find(x=>x.id===b.dataset.pr),o=p&&(p.offerte||[]).find(x=>x.id===b.dataset.id);if(!o)return true;const st=(o.metodi||[]).find(m=>m.metodo==='stripe');
  openAcquisto(o.id,p.nome,{...o,prodotto:p.id,...(st?{prezzo_cent:st.cent,promo:st.nome||null,promo_al:st.al||null}:{}),vetrina:true});return true;}
 if(a==='vacq'){const o=(VP.list||[]).find(x=>x.id===b.dataset.id);if(!o)return true;const st=(o.metodi||[]).find(m=>m.metodo==='stripe');
  openAcquisto(o.id,b.dataset.t||o.nome,{...o,...(st?{prezzo_cent:st.cent,promo:st.nome||null,promo_al:st.al||null}:{}),vetrina:true});return true;}
 return false;
}
