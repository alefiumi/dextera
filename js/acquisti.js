/* Acquisto diretto dei pacchetti a pagamento (v0.166.0; docs/pacchetti.md, «Acquisto diretto»; file 20261229090000_dextera_acquisto_diretto.sql).
   Le offerte di Iscrizioni e pagamenti ad «acquisto immediato» danno un prodotto a un prezzo: la tessera chiusa di un pacchetto con quel prodotto
   mostra «Acquista · prezzo». Si conferma in una finestra, il server crea l'iscrizione già attiva con una rata (dextera_acquista) e si apre la
   pagina di Stripe con il pagamento delle iscrizioni (iscrPaga). Al ritorno, pagata la rata, l'accesso al prodotto c'è già: main.js rilegge
   i pacchetti e apre la Palestra (segno «dextera-acquisto» con la rata, per non confonderlo con altri pagamenti). */
import {account as A,online} from './account.js';
import {iscrPaga,IS} from './iscrizioni.js';
import {euro} from './ricevuta.js';
import {esc} from './studia-testo.js';

const AQ={list:null,uid:null,t:0,loading:false,modo:null};
let redraw=()=>{},dlg=null,opener=null;
export const setAcqRedraw=f=>{redraw=f;};
export const SEGNO='dextera-acquisto';
const ERR={dextera_online_spento:'Il pagamento online è spento: per ora chiedi l\'accesso all\'autore dell\'app.',dextera_offerta_chiusa:'Questa offerta non è più in vendita.',dextera_online_ente:'Questa offerta la vende l\'ente che la organizza: chiedi a lui come acquistarla.',
 dextera_pagata:'L\'hai già acquistato: riapri l\'app e lo trovi nella Palestra.',dextera_iscritto:'Hai già un\'iscrizione a questa offerta: guarda in ⚙️ Impostazioni → Iscrizioni e pagamenti.',
 dextera_troppi_pagamenti:'Troppi tentativi di pagamento oggi: riprova domani.'};

// offerte ad acquisto immediato (con l'account e la rete; al massimo ogni 2 minuti); poi la Palestra si ridisegna
export async function acqLoad(force){
 if(!A.user||!A.sb||!online()||AQ.loading)return;
 if(AQ.uid!==A.user.id){AQ.list=null;AQ.uid=A.user.id;}
 if(!force&&AQ.list&&Date.now()-AQ.t<120000)return;
 AQ.loading=true;
 try{const [a,b]=await Promise.all([A.sb.rpc('dextera_acquisti'),A.sb.rpc('dextera_pagamenti_modo')]);
  const prima=JSON.stringify(AQ.list);AQ.list=a.error?[]:(Array.isArray(a.data)?a.data:[]);AQ.modo=b.error?null:(b.data&&b.data.modo)||null;AQ.t=Date.now();
  if(JSON.stringify(AQ.list)!==prima)redraw();
 }catch(e){}finally{AQ.loading=false;}
}
// l'offerta che vende un prodotto (la meno cara), se c'è
export const offertaPer=prodotto=>A.user&&AQ.uid===A.user.id&&prodotto?(AQ.list||[]).find(o=>o.prodotto===prodotto)||null:null;
export const prezzo=o=>euro(o.prezzo_cent).replace('€ ','')+' €';

export function openAcquisto(offId,titolo){
 const o=(AQ.list||[]).find(x=>x.id===offId);if(!o)return;
 if(!dlg){dlg=document.createElement('dialog');dlg.className='acqdlg';dlg.setAttribute('aria-labelledby','acq-t');document.body.appendChild(dlg);
  dlg.addEventListener('close',()=>{try{opener&&opener.focus();}catch(e){}});
  dlg.addEventListener('click',e=>{const b=e.target.closest('[data-acq]');if(!b)return;if(b.dataset.acq==='no')dlg.close();else compra(o.id===b.dataset.id?o:(AQ.list||[]).find(x=>x.id===b.dataset.id),b);});}
 opener=document.activeElement;
 dlg.innerHTML=`<div class="acqbox"><h2 id="acq-t">🛒 Acquista «${esc(o.nome)}${o.anno?' '+esc(o.anno):''}»</h2>
  <p>Sblocca <b>«${esc(titolo)}»</b>${o.descrizione?'<br><span class="mut">'+esc(o.descrizione)+'</span>':''}</p>
  <p class="acqprezzo">${esc(prezzo(o))}</p>
  <p class="small mut">Paghi con la carta sulla pagina sicura di Stripe; poi torni qui e il pacchetto si apre. La ricevuta la trovi in ⚙️ Impostazioni → Iscrizioni e pagamenti.${AQ.modo==='prova'?' <b>Modalità di prova: non viene addebitato niente.</b>':''}</p>
  <p class="acqerr" role="alert" hidden></p>
  <div class="acqrow"><button class="btn acc" data-acq="si" data-id="${esc(o.id)}">Acquista · ${esc(prezzo(o))}</button><button class="btn alt" data-acq="no">Annulla</button></div></div>`;
 dlg.showModal();
}
async function compra(o,b){
 const er=dlg.querySelector('.acqerr'),say=t=>{er.textContent=t;er.hidden=!t;};
 if(!o)return;if(!online()){say('Serve la connessione.');return;}
 b.disabled=true;say('');b.textContent='Apro il pagamento…';
 const {data,error}=await A.sb.rpc('dextera_acquista',{p_offerta:o.id});
 if(error||!data||!data.rata){b.disabled=false;b.textContent='Acquista · '+prezzo(o);say(ERR[error&&error.hint]||'Non riesco a preparare l\'acquisto: riprova tra poco.');if(error&&error.hint==='dextera_pagata')acqLoad(true);return;}
 try{localStorage.setItem(SEGNO,JSON.stringify({rata:data.rata,t:o.nome,at:Date.now()}));}catch(e){}
 IS.err='';await iscrPaga(data.rata); // va sulla pagina di Stripe; se non ci va, IS.err dice perché
 setTimeout(()=>{if(document.visibilityState==='visible'&&IS.err){b.disabled=false;b.textContent='Acquista · '+prezzo(o);say(IS.err);}},400);
}
