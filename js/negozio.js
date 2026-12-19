/* Pagina del negozio (scheda nascosta «shop», a tutto schermo come le Impostazioni; v0.270.0 fase 1, v0.271.0 fase 2;
   docs/pannello-negozio/piano.md). Negozio = che cosa posso avere.
   Fase 2: sezioni fisse Corsi, Pacchetti di giochi, Materiali, Altro (js/negozio-logica.js), con i prodotti del negozio dove ci si trova
   (js/negozio-dati.js); una sezione vuota non si vede, una sezione nascosta dal gestionale neppure. Le galassie in vetrina senza un prodotto
   del negozio stanno in Corsi. Acquisti e richieste d'iscrizione con i flussi di sempre (js/vetrina.js → js/acquisti.js, Impostazioni →
   Iscrizioni e pagamenti con Stripe, PayPal, Satispay, bonifico). Senza il file SQL della fase 2: la vetrina intera delle galassie (fase 1). */
import {account} from './account.js';
import * as P from './percorso.js';
import {vetrinaHtml,vetrinaAzione,vcardHtml,prodottoHtml,vetrinaPrezzi} from './vetrina.js';
import {prodottiNegozio,sezioniNascoste,loadNegozio} from './negozio-dati.js';
import {sezioniNegozio,galassieSenzaProdotto} from './negozio-logica.js';
import {dexImg} from './dex.js';
import {esc} from './studia-testo.js';
import {$} from './util.js';
export {negozioEnte,vetrinaNascosta,loadNegozio,loadNegozioConf} from './negozio-dati.js';

let H={setTab:()=>{}};
/** @param {{setTab:Function}} h funzioni di ui.js (niente import circolari) */
export const setNegozioHooks=h=>{H={...H,...h};};

function corpo(){
 const PN=prodottiNegozio(),acc=!!account.user;
 if(!PN){const v=vetrinaHtml();return v||'<p class="mut shopvuoto">Per ora qui non c\'è niente da acquistare.</p>';} // fase 1 (senza il file SQL della fase 2)
 const G=galassieSenzaProdotto(P.vetrinaCat(),PN),S=sezioniNegozio(PN,sezioniNascoste(),G);
 if(!S.length)return '<p class="mut shopvuoto">Per ora qui non c\'è niente da acquistare.</p>';
 if(G.length)vetrinaPrezzi(acc);
 return S.map(s=>`<section class="shsez" aria-labelledby="shs-${s.id}"><h3 id="shs-${s.id}"><span aria-hidden="true">${s.ic}</span> ${esc(s.nome)}</h3>${s.sotto?`<p class="mut shsotto">${esc(s.sotto)}</p>`:''}
  ${s.prodotti.map(p=>prodottoHtml(p,acc)).join('')}${s.galassie.map(g=>vcardHtml(g,acc)).join('')}</section>`).join('');
}

/** Disegna la pagina del negozio in #panel. */
export function renderShop(){
 const nome=window.dexMarchioAttivo?.()?.nome||'Dextera';
 $('panel').innerHTML=`<div class="path pv-studio shop"><div class="card info studio"><div class="dxhd">${dexImg('curioso',48)}<div><div class="kick">${esc(nome)}</div><h2 id="shoph" tabindex="-1">🛍 Negozio</h2></div></div>
  <p class="mut">Che cosa puoi avere: corsi, giochi e materiali. Gli acquisti e le richieste d'iscrizione li ritrovi in ⚙️ Impostazioni → Iscrizioni e pagamenti.</p>
  <div class="shcorpo">${corpo()}</div>
  <button class="btn alt" data-p="shopx">‹ Torna alla galassia</button></div></div>`;
 try{$('shoph').focus({preventScroll:true});}catch(e){}
 loadNegozio().then(c=>{const b=document.querySelector('#panel .shop .shcorpo');if(c&&b)b.innerHTML=corpo();}).catch(()=>{});
}
/** Clic nella pagina del negozio. @param {MouseEvent} e */
export function shopClick(e){
 const b=e.target.closest('[data-p]');if(!b||b.tagName==='INPUT')return;
 if(b.dataset.p==='shopx'){e.preventDefault();H.setTab('path');return;}
 if(vetrinaAzione(b))e.preventDefault();
}
