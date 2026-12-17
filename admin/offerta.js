/* Offerta dell'ente, galassia per galassia (v0.195.0, file supabase/migrations/20270119090000_dextera_enti_offerta.sql; scelte dell'autore
   del 16/12/2026, docs/universo.md sezione 8). Lo stesso menu dell'app madre («A chi si offre…»): nascosta, riservata ai membri o aperta a
   tutti, vetrina, posizione e descrizione in «Cosa studi?». Le galassie dell'ente sono le comprate o proprie (scheda dell'ente → Modifica, o
   «Copia per un ente» in Struttura) più quelle aggiunte dal catalogo. Si vede in due posti: nella scheda dell'ente («🌐 Cosa si vede») e
   nell'Universo (riquadro dell'ente). Cambiano amministratori, segreteria e referente dell'ente; il collaboratore vede soltanto.
   Valgono subito (non c'è bozza). Stato in V.eof {ente: dati | {err}} e V.eofEdit {ente, gal} (modulo aperto). */
import {sxPronta,galassiaCard,galassie} from './struttura.js';
let H=null; // {V, esc, render, status, say, errText}
export const initOfferta=h=>{H=h;};
export const SQL_OFFERTA='supabase/migrations/20270119090000_dextera_enti_offerta.sql';
const missing=e=>/PGRST202|Could not find the function|schema cache/i.test(((e&&e.message)||'')+' '+((e&&e.code)||''));
const HINT={dextera_ente_vista:'Dati non validi: posizione da 1 a 99, descrizione fino a 300 caratteri.',dextera_ente_comprata:'Questa galassia è comprata o propria dell\'ente: si toglie dalla scheda dell\'ente (Modifica).',
 dextera_ente_id:'Ente non trovato: ricarica.'};
const errO=e=>missing(e)?'Sul server manca il file '+SQL_OFFERTA+': l\'autore deve applicarlo dallo SQL Editor (dopo aver pubblicato l\'app 0.195.0).':HINT[e?.hint]||H.errText(e);
const C=()=>H.V.eof||(H.V.eof={});
export const offertaDi=ente=>C()[ente];
export const offertaManca=ente=>!!C()[ente]?.missing;

export async function loadOfferta(ente){
 const {data,error}=await H.V.sb.rpc('dextera_ente_offerta',{p_ente:ente});
 C()[ente]=error?{err:errO(error),missing:missing(error)}:(data||{});
 return C()[ente];
}
const gnome=id=>(sxPronta()&&galassie().find(x=>x.id===id)?.nome)||H.V.percorsi?.[id]||id;
const gcat=id=>sxPronta()?galassie().find(x=>x.id===id):null;

// o: {puo: può cambiare, dove: 'uni'|'ente'}
export function offertaHtml(ente,o){
 const esc=H.esc,d=C()[ente];
 if(!d)return '<p class="mut">Carico…</p>';
 if(d.err)return `<p class="msg${d.missing?'':' err'}">${esc(d.err)}</p>`;
 const OF=d.offerta||{},ids=Object.keys(OF).sort((a,b)=>(OF[a].ordine??99)-(OF[b].ordine??99)||(OF[b].comprata-OF[a].comprata)||gnome(a).localeCompare(gnome(b)));
 const tag=(t,c='')=>`<span class="tag ${c}">${t}</span>`,ED=H.V.eofEdit;
 const card=g=>{const x=OF[g],c=gcat(g),mia=c?.ente===ente;
  const tags=[mia?tag('🏠 Dell\'ente','risolta'):x.comprata?tag('🏢 Comprata','aperta'):tag('➕ Dal catalogo','risolta'),
   x.nascosto?tag('🙈 Nascosta','scartata'):tag('👁 Visibile','risolta'),!x.nascosto?(ris(x,c)?tag('🔒 Riservata','aperta'):tag('🌍 Aperta a tutti','risolta')):'',
   x.vetrina&&ris(x,c)&&!x.nascosto?tag('🛍 In vetrina','risolta'):'',x.ordine?tag(x.ordine+'° in «Cosa studi?»'):'',
   mia&&c?.vetrina?tag('🛍 In vetrina su Dextera','risolta'):''];
  const R=ris(x,c);
  const chi=x.nascosto?'Non si offre a nessuno (neanche ai membri)':R?(x.comprata?'Ai membri dell\'ente, a referenti e collaboratori':'A nessuno: non è comprata, quindi non ci sono membri che la aprono')
   :'A tutti sul dominio dell\'ente'+(d.gratis_ospiti===false?' (con l\'account)':', anche senza account')+' e a chi è nell\'ente';
  const vet=x.vetrina&&R&&!x.nascosto?'A chi non la apre, con il lucchetto'+(d.vetrina_ospiti?' (anche senza account)':' (solo con account)'):'No';
  const righe=[['Si apre',esc(chi)],['Vetrina',esc(vet)],...(mia?[['Descrizione','in 🧭 Struttura → Galassie → Modifica, con la scheda della vetrina']]:x.descrizione?[['Descrizione',esc(x.descrizione)]]:[])];
  const bt=`${o.puo?`<button class="btn" data-a="eoedit" data-e="${esc(ente)}" data-g="${esc(g)}">A chi si offre…</button>`:''}
   ${o.puo&&!x.comprata?`<button class="btn bad" data-a="eotogli" data-e="${esc(ente)}" data-g="${esc(g)}">Togli dall'ente</button>`:''}
   ${o.str?(mia?`<button class="btn" data-a="estr" data-v="${esc(g)}">🧭 Contenuti in Struttura →</button><button class="btn" data-a="estr" data-v="uni">🌀 Galassia in Struttura →</button>`
     :x.comprata&&sxPronta()?`<button class="btn" data-a="estr" data-v="uni">📄 Fai una copia in Struttura →</button>`:''):''}
   ${o.dove==='uni'?`<button class="btn" data-a="ugbadge" data-id="${esc(ente)}" data-v="${esc(g)}">🏅 Badge dell'ente →</button><button class="btn" data-a="ugstr" data-id="${esc(g)}">🧭 Contenuti in Struttura →</button>${mia?`<button class="btn" data-a="uggal" data-id="${esc(g)}">🌀 Galassia in Struttura →</button>`:''}${mia&&!H.V.segr?`<button class="btn" data-a="sxcedit" data-dove="uni" data-id="${esc(g)}">In Dextera…</button>`:''}`:''}`;
  const form=ED&&ED.ente===ente&&ED.gal===g?formHtml(ente,g,x):'';
  const html=sxPronta()?galassiaCard(g,tags,righe,bt):`<li class="ugal" data-egal="${esc(g)}"><div class="uhead"><span class="ulv"><span class="uic" aria-hidden="true">🌀</span><span class="unm"><b>${esc(gnome(g))}</b><span class="small mut">${esc(g)}</span></span></span> ${tags.join(' ')}</div>
   <dl class="kv small">${righe.map(([t,v])=>`<dt>${esc(t)}</dt><dd>${v}</dd>`).join('')}</dl><div class="row">${bt}</div></li>`;
  return form?html.replace(/<\/li>$/,form+'</li>'):html;};
 const fuori=Object.entries(H.V.percorsi||{}).filter(([k])=>k!=='tutto'&&!OF[k]);
 return `<p class="small mut">Senza account: ${d.gratis_ospiti===false?'non si vede nessuna galassia':'si vedono le galassie aperte a tutti'}; vetrina ${d.vetrina_ospiti?'anche senza account':'solo con l\'account'}.${o.puo?' Si cambia in «A chi si offre…».':''}</p>
  ${ids.length?`<ul class="ugals">${ids.map(card).join('')}</ul>`:'<p class="mut">Nessuna galassia.</p>'}
  ${o.puo&&fuori.length?`<form class="row eoadd" data-e="${esc(ente)}" id="eoadd-${esc(ente)}"><label class="f">Aggiungi una galassia del catalogo (aperta a tutti sul dominio dell'ente)<select name="g">${fuori.map(([k,t])=>`<option value="${esc(k)}">${esc(t)}</option>`).join('')}</select></label><button class="btn">Aggiungi</button></form>`:''}`;
}
const ris=(x,c)=>x.riservato===null||x.riservato===undefined?!!c?.riservato:!!x.riservato;
function formHtml(ente,g,x){
 const esc=H.esc,d=C()[ente],c=gcat(g),mia=c?.ente===ente,ck=(n,l,on)=>`<label class="ck"><input type="checkbox" name="${n}"${on?' checked':''}> ${esc(l)}</label>`;
 return `<form class="box inset eoform" id="eoform" data-e="${esc(ente)}" data-g="${esc(g)}" aria-labelledby="eof-t"><h3 id="eof-t" tabindex="-1">Offerta di «${esc(gnome(g))}» nell'ente</h3>
  ${mia?'<p class="small mut">È una galassia dell\'ente: descrizione e scheda della vetrina (testo e pulsanti) si scrivono in 🧭 Struttura → Galassie → Modifica.</p>'
   :`<label class="f">Descrizione (facoltativa, si legge in «Cosa studi?» e nella vetrina; vuota = quella di Dextera)<textarea name="descrizione" maxlength="300">${esc(x.descrizione||'')}</textarea></label>`}
  <fieldset class="f"><legend>A chi si offre nell'app dell'ente (sul suo dominio e a chi ne fa parte)</legend>
   ${ck('nascosto','Nascosta (non si offre a nessuno in «Cosa studi?», neanche ai membri; chi l\'ha già scelta la tiene)',x.nascosto)}
   ${ck('riservato','Riservata 🔒 (si offre solo a chi fa parte dell\'ente: membri, referenti e collaboratori; spenta = aperta a tutti sul dominio dell\'ente)'+(x.comprata?'':' — non comprata: riservata non si offre a nessuno'),ris(x,c))}
   ${ck('vetrina','In vetrina 🔒 (a chi non la può aprire si mostra con il lucchetto e «Chiedi l\'iscrizione»)',x.vetrina)}</fieldset>
  <fieldset class="f"><legend>Senza account (valgono per tutte le galassie dell'ente)</legend>
   ${ck('gratis_ospiti','Le galassie aperte a tutti si vedono anche senza account',d?.gratis_ospiti!==false)}
   ${ck('vetrina_ospiti','Vetrina anche senza account (spenta = solo a chi ha l\'account)',!!d?.vetrina_ospiti)}</fieldset>
  <label class="f">Posizione in «Cosa studi?» (facoltativa)<input type="number" name="ordine" min="1" max="99" step="1" value="${x.ordine??''}" inputmode="numeric"></label>
  <div class="row"><button class="btn acc">Salva</button><button type="button" class="btn" data-a="eocancel">Annulla</button></div></form>`;
}
async function salva(ente,g,p,msg){
 H.say('Salvo…');
 const {data,error}=await H.V.sb.rpc('dextera_ente_offerta_salva',{p_ente:ente,p_gal:g,p});
 if(error){H.status(errO(error),true);return false;}
 C()[ente]=data||{};H.V.eofEdit=null;H.render();H.say(msg||'Salvato: vale subito (nell\'app alla prossima apertura con la rete).');return true;
}
export async function offertaClick(a,b){
 const V=H.V,ente=b.dataset.e,g=b.dataset.g;
 if(a==='eoedit'){V.eofEdit={ente,gal:g};H.render();document.getElementById('eof-t')?.focus();return true;}
 if(a==='eocancel'){const e=V.eofEdit;V.eofEdit=null;H.render();if(e)document.querySelector(`[data-a=eoedit][data-e="${CSS.escape(e.ente)}"][data-g="${CSS.escape(e.gal)}"]`)?.focus();return true;}
 if(a==='eotogli'){if(!confirm(`Togliere «${gnome(g)}» dalle galassie dell'ente?`))return true;await salva(ente,g,null,'Tolta dall\'ente.');return true;}
 return false;
}
export function offertaSubmit(f){
 if(f.id==='eoform'){const F=f.elements,ord=F.ordine.value;
  if(ord!==''&&!(Number.isInteger(+ord)&&+ord>=1&&+ord<=99)){H.status('La posizione è un numero da 1 a 99.',true);F.ordine.focus();return true;}
  const e=f.dataset.e,d=C()[e]||{},osp={gratis_ospiti:F.gratis_ospiti.checked,vetrina_ospiti:F.vetrina_ospiti.checked};
  (async()=>{if(osp.gratis_ospiti!==(d.gratis_ospiti!==false)||osp.vetrina_ospiti!==!!d.vetrina_ospiti){
    const {data,error}=await H.V.sb.rpc('dextera_ente_offerta_salva',{p_ente:e,p_gal:null,p:osp});if(error){H.status(errO(error),true);return;}C()[e]=data||{};}
   salva(e,f.dataset.g,{nascosto:F.nascosto.checked,riservato:F.riservato.checked,vetrina:F.vetrina.checked,ordine:ord===''?null:+ord,descrizione:F.descrizione?F.descrizione.value.trim()||null:null});})();return true;}
 if(f.classList.contains('eoosp')){salva(f.dataset.e,null,{gratis_ospiti:f.elements.gratis_ospiti.checked,vetrina_ospiti:f.elements.vetrina_ospiti.checked});return true;}
 if(f.classList.contains('eoadd')){const g=f.elements.g.value;if(g)salva(f.dataset.e,g,{riservato:false},'Aggiunta: aperta a tutti sul dominio dell\'ente.');return true;}
 return false;
}
