/* Iscrizioni e pagamenti nell'app (file supabase/migrations/20261215090000_dextera_iscrizioni.sql): sezione delle Impostazioni con
   l'account. Lo studente vede le sue iscrizioni (stato, rate pagate e da pagare con le scadenze, istruzioni per pagare scritte dalla
   segreteria, ricevute in PDF) e le offerte aperte, a cui chiede l'iscrizione (la segreteria conferma). Il pagamento avviene fuori
   dall'app e la segreteria lo registra. Solo con la rete: niente copia sul telefono. Senza il file SQL la sezione non compare. */
import {account as A,online} from './account.js';
import {scaricaRicevuta,euro,METODI} from './ricevuta.js';

const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const IS={data:null,uid:null,missing:false,err:'',msg:'',busy:false,loading:false,open:null,t:0};
let redraw=()=>{};
export const setIscrRedraw=f=>{redraw=f;};
const missing=e=>e&&(e.code==='PGRST202'||/could not find the function|schema cache/i.test(e.message||''));
const day=s=>{if(!s)return '';const d=new Date(String(s).length===10?s+'T12:00:00':s);return isNaN(d)?esc(s):d.toLocaleDateString('it-IT',{day:'numeric',month:'short',year:'numeric'});};
const STATI={richiesta:'In attesa di conferma',attiva:'Attiva',sospesa:'Sospesa',ritirata:'Chiusa',conclusa:'Conclusa'};
const ERR={dextera_iscritto:'Hai già un\'iscrizione aperta a questo corso.',dextera_offerta_chiusa:'Le iscrizioni a questo corso sono chiuse.',
 dextera_troppe_richieste:'Hai già 5 richieste in attesa: aspetta che la segreteria risponda.',dextera_trovata:'Richiesta non trovata.'};
const errText=e=>ERR[e&&e.hint]||'Non riuscito: riprova tra poco.';

export async function loadIscr(force){
 if(!A.user||!A.sb||!online()||IS.loading)return;
 if(IS.uid!==A.user.id){IS.data=null;IS.uid=A.user.id;IS.missing=false;IS.err='';IS.msg='';IS.open=null;}
 if(IS.data&&!force&&Date.now()-IS.t<120000)return;
 IS.loading=true;
 let data=null,error=null;
 try{({data,error}=await A.sb.rpc('dextera_mie_iscrizioni'));}catch(e){error=e||{};}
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
const rataTxt=r=>r.pagata_il?`✅ Pagata il ${day(r.pagata_il)}${r.metodo?' · '+esc(METODI[r.metodo]||r.metodo):''}`:r.scaduta?'⚠️ <b>Scaduta</b>':'⏳ Da pagare';
function iscrHtmlOne(i){
 const o=i.offerta||{},rate=i.rate||[],pag=rate.filter(r=>r.pagata_il).reduce((a,r)=>a+r.importo_cent,0),dapagare=rate.some(r=>!r.pagata_il);
 const nome=esc(o.nome)+(o.anno?' '+esc(o.anno):'');
 return `<article class="isci" aria-labelledby="isci-${esc(i.id)}"><h3 id="isci-${esc(i.id)}">${nome}</h3>
  <p class="istato st-${esc(i.stato)}">${esc(STATI[i.stato]||i.stato)}${o.classe?` · classe ${esc(o.classe)}`:''}</p>
  ${i.stato==='richiesta'?`<p class="mut">La segreteria la conferma e ti arriva una notifica 🔔. Poi qui trovi le rate.</p>
   <button type="button" class="chip" data-set="is-ann" data-id="${esc(i.id)}">Annulla la richiesta</button>`
  :`<p><b>${euro(i.prezzo_cent)}</b>${i.prezzo_cent?` · pagato ${euro(pag)}`:' · gratuito'}</p>
   ${rate.length?`<ul class="israte">${rate.map(r=>`<li><span>Rata ${r.n} · entro il ${day(r.scadenza)} · <b>${euro(r.importo_cent)}</b><br><small>${rataTxt(r)}</small></span>
    ${r.ricevuta?`<button type="button" class="chip" data-set="is-ric" data-v="${esc(r.ricevuta)}" aria-label="Scarica la ricevuta ${esc(r.ricevuta)} in PDF">📄 Ricevuta</button>`:''}</li>`).join('')}</ul>`:''}`}
  ${o.istruzioni&&(dapagare||i.stato==='richiesta')&&i.stato!=='ritirata'?`<details class="ispay"${rate.some(r=>r.scaduta)?' open':''}><summary>Come pagare</summary><p class="ispre">${esc(o.istruzioni)}</p>
   <p class="note">Quando la segreteria registra il pagamento ti arriva una notifica e qui trovi la ricevuta.</p></details>`:''}
  ${(i.ricevute||[]).some(q=>q.annullata_il)?`<p class="note">Ricevute annullate: ${i.ricevute.filter(q=>q.annullata_il).map(q=>`<button type="button" class="lnkb" data-set="is-ric" data-v="${esc(q.numero)}">n. ${esc(q.numero)}</button>`).join(', ')}</p>`:''}
 </article>`;
}
function offHtml(o){
 const r=o.rate||[],aperta=IS.open===o.id;
 return `<article class="isci isoff" aria-labelledby="isoff-${esc(o.id)}"><h3 id="isoff-${esc(o.id)}">${esc(o.nome)}${o.anno?' '+esc(o.anno):''}</h3>
  ${o.descrizione?`<p class="ispre">${esc(o.descrizione)}</p>`:''}
  <p><b>${o.prezzo_cent?euro(o.prezzo_cent):'Gratuito'}</b>${r.length>1?` in ${r.length} rate (la prima ${euro(r[0].importo_cent)} entro il ${day(r[0].scadenza)})`:r.length?` entro il ${day(r[0].scadenza)}`:''}${o.classe?` · classe ${esc(o.classe)}`:''}</p>
  ${aperta?`<form class="anform" data-set="is-form" data-id="${esc(o.id)}"><label class="anf" style="grid-column:1/-1"><span>Messaggio per la segreteria (facoltativo)</span><input type="text" name="nota" maxlength="300" autocomplete="off" placeholder="Per esempio: preferisco pagare in contanti"></label>
   <div class="anbtn"><button class="btn"${IS.busy?' disabled':''}>${IS.busy?'Invio…':'Manda la richiesta'}</button><button type="button" class="chip" data-set="is-open" data-id="">Annulla</button></div></form>`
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
export function iscrOpen(id){IS.open=id||null;IS.err='';IS.msg='';redraw();}
export async function iscrRichiedi(f){
 if(!online()){IS.err='Serve la connessione.';redraw();return;}
 IS.busy=true;IS.err='';IS.msg='';redraw();
 const {error}=await A.sb.rpc('dextera_iscrizione_richiedi',{p_offerta:f.dataset.id,p_nota:f.elements.nota.value.trim()||null});
 IS.busy=false;
 if(error){IS.err=errText(error);redraw();return;}
 IS.open=null;IS.msg='Richiesta mandata: la segreteria la conferma e ti arriva una notifica.';
 await loadIscr(true);
}
export async function iscrAnnulla(id){
 if(!online()){IS.err='Serve la connessione.';redraw();return;}
 const {error}=await A.sb.rpc('dextera_iscrizione_annulla',{p_id:id});
 if(error){IS.err=errText(error);redraw();return;}
 IS.msg='Richiesta annullata.';IS.err='';await loadIscr(true);
}
