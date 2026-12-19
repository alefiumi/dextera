/* Impostazioni del negozio nel gestionale (v0.270.0, docs/pannello-negozio/piano.md; file 20270228090000_dextera_pannello.sql).
   Fase 1: «Nascondi la vetrina nel pannello» per Dextera (Universo, amministratori), per un ente («Cosa si vede», chi cambia l'offerta)
   e per una classe (modulo della classe, chi gestisce le classi). Il riquadro si disegna con ngHtml(ambito) e si riempie da solo quando
   arrivano i dati; la casella salva subito (dextera_admin_negozio_conf_salva). Il server controlla i permessi. */
let H=null; // {V, esc, errText}
export const initNegozio=h=>{H=h;};
const D={}; // ambito → {vetrina_nascosta, sezioni_nascoste} | {err, missing} | 'carico'
const missing=e=>/PGRST202|Could not find the function|schema cache/i.test(((e&&e.message)||'')+' '+((e&&e.code)||''));
const SQL='supabase/migrations/20270228090000_dextera_pannello.sql';
const TESTI={dextera:'Nell\'app di Dextera il pannello delle galassie non mostra la vetrina corta (resta l\'icona del negozio).',
 e:'Sul dominio dell\'ente e nelle sue galassie il pannello delle galassie non mostra la vetrina corta (resta l\'icona del negozio).',
 c:'Gli studenti di questa classe non vedono la vetrina corta nel pannello delle galassie, in nessuna app.'};

function box(a){
 const esc=H.esc,d=D[a],id='ng-'+a.replace(/[^a-z0-9-]/gi,'');
 if(!d||d==='carico')return '<p class="small mut">Carico le impostazioni del negozio…</p>';
 if(d.err)return `<p class="small ${d.missing?'mut':'msg err'}">${esc(d.err)}</p>`;
 return `<label class="ck"><input type="checkbox" data-ngv="${esc(a)}"${d.vetrina_nascosta?' checked':''} aria-describedby="${id}-d"> Nascondi la vetrina nel pannello delle galassie</label>
  <p class="small mut" id="${id}-d">${TESTI[a==='dextera'?'dextera':a[0]]}</p>`;
}
const riempi=a=>{document.querySelectorAll('[data-ngbox]').forEach(n=>{if(n.dataset.ngbox===a)n.innerHTML=box(a);});};
async function carica(a){
 D[a]='carico';
 try{const {data,error}=await H.V.sb.rpc('dextera_admin_negozio_conf',{p_ambito:a});if(error)throw error;D[a]=data||{};}
 catch(e){D[a]=missing(e)?{err:'Sul server manca il file '+SQL+': la vetrina resta sempre visibile.',missing:true}:{err:H.errText(e)};}
 riempi(a);
}
/**
 * Riquadro dell'interruttore della vetrina per un ambito.
 * @param {string} a 'dextera', 'e:<ente>' o 'c:<classe>'
 * @returns {string} HTML (si riempie quando arrivano i dati)
 */
export function ngHtml(a){
 if(!H||!a)return '';
 if(!D[a])setTimeout(()=>carica(a),0);
 return `<div class="ngbox" data-ngbox="${H.esc(a)}">${box(a)}</div>`;
}
document.addEventListener('change',async e=>{
 const c=e.target.closest?.('input[data-ngv]');if(!c||!H)return;
 const a=c.dataset.ngv,v=c.checked;c.disabled=true;
 try{const {data,error}=await H.V.sb.rpc('dextera_admin_negozio_conf_salva',{p_ambito:a,p:{vetrina_nascosta:v}});if(error)throw error;D[a]=data;H.say?.(v?'Vetrina nascosta.':'Vetrina visibile.');}
 catch(err){c.checked=!v;H.say?.(H.errText(err));}
 riempi(a);
});

/* ---------- fase 2 (v0.271.0, file 20270301090000_dextera_negozio.sql): sezioni e prodotti del negozio ----------
   Riquadro «🛍 Negozio» in 🏷 Prodotti (Dextera: i campi dei prodotti li cambia il super amministratore) e nella scheda dell'ente → Prodotti
   (chi ha i pagamenti): sezioni da nascondere, vetrina del pannello e, per ogni prodotto, tipo (sezione), «in evidenza» e descrizione. */
const SQL2='supabase/migrations/20270301090000_dextera_negozio.sql';
const SEZ=[['corsi','Corsi'],['pacchetti','Pacchetti di giochi'],['materiali','Materiali'],['altro','Altro']];
const PR={}; // ente|'dx' → {list}|{err,missing}|'carico'
const kp=e=>e||'dx',amb=e=>e?'e:'+e:'dextera';
async function caricaProd(e){
 PR[kp(e)]='carico';
 try{const {data,error}=await H.V.sb.rpc('dextera_admin_negozio_prodotti',{p_ente:e||null});if(error)throw error;PR[kp(e)]={list:data||[]};}
 catch(x){PR[kp(e)]=missing(x)?{err:'Sul server manca il file '+SQL2+': tipo, «in evidenza» e descrizione arrivano dopo averlo applicato.',missing:true}:{err:H.errText(x)};}
 riempiN(e);
}
const riempiN=e=>{document.querySelectorAll('[data-ngnbox]').forEach(n=>{if(n.dataset.ngnbox===kp(e))n.innerHTML=corpoN(e);});};
function corpoN(e){
 const esc=H.esc,a=amb(e),c=D[a],x=PR[kp(e)];
 const sz=c&&!c.err&&c!=='carico'?`<fieldset class="ngsez"><legend>Sezioni del negozio da nascondere</legend><p class="small mut">Una sezione senza prodotti è già nascosta da sola.</p>
   ${SEZ.map(([id,n])=>`<label class="ck"><input type="checkbox" data-ngs="${esc(a)}" value="${id}"${(c.sezioni_nascoste||[]).includes(id)?' checked':''}> ${esc(n)}</label>`).join('')}</fieldset>`:'';
 let pr;
 if(!x||x==='carico')pr='<p class="small mut">Carico i prodotti…</p>';
 else if(x.err)pr=`<p class="small ${x.missing?'mut':'msg err'}">${esc(x.err)}</p>`;
 else if(!x.list.length)pr='<p class="small mut">Ancora nessun prodotto.</p>';
 else pr=`<ul class="list ngpl">${x.list.map(p=>`<li class="item"><form class="ngp" data-id="${esc(p.id)}" data-ente="${esc(e||'')}" novalidate>
   <p><b>${esc(p.nome)}</b> <code class="small">${esc(p.id)}</code><br><span class="small mut">${p.offerte?`Nel negozio: ${p.offerte} ${p.offerte===1?'offerta aperta':'offerte aperte'}`:'Non si vede nel negozio: nessuna offerta aperta'}</span></p>
   <div class="row"><label class="f">Sezione<select name="tipo"><option value="">Automatica (${esc((SEZ.find(s=>s[0]===p.tipo_auto)||[,'Altro'])[1])})</option>${SEZ.map(([id,n])=>`<option value="${id}"${p.tipo===id?' selected':''}>${esc(n)}</option>`).join('')}</select></label>
   <label class="f">In evidenza<select name="evidenza"><option value="">No</option>${[1,2,3,4,5,6,7,8,9].map(i=>`<option value="${i}"${p.evidenza===i?' selected':''}>${i}° in vetrina</option>`).join('')}</select></label></div>
   <label class="f">Descrizione nel negozio (facoltativa)<textarea name="descrizione" maxlength="600" rows="2">${esc(p.descrizione||'')}</textarea></label>
   <div class="row"><button class="btn">Salva</button></div></form></li>`).join('')}</ul>`;
 return `${sz}${ngHtml(a)}<h4>Prodotti nel negozio</h4><p class="small mut">La vetrina del pannello delle galassie mostra i primi 3 «in evidenza»; finché non ce n'è nessuno, mostra le galassie in vetrina.</p>${pr}`;
}
/**
 * Riquadro «🛍 Negozio» di Dextera (null) o di un ente.
 * @param {string|null} ente
 * @returns {string} HTML (si riempie quando arrivano i dati)
 */
export function negozioBox(ente){
 if(!H)return '';
 const a=amb(ente);if(!D[a])setTimeout(()=>carica(a).then(()=>riempiN(ente)),0);
 if(!PR[kp(ente)])setTimeout(()=>caricaProd(ente),0);
 return `<div class="box" aria-labelledby="ngn-${H.esc(kp(ente))}"><h3 id="ngn-${H.esc(kp(ente))}">🛍 Negozio</h3>
  <p class="small mut">Che cosa si vede nel negozio ${ente?'dell\'ente (sul suo dominio e nelle sue galassie)':'dell\'app di Dextera'}: Corsi, Pacchetti di giochi, Materiali, Altro. Acquisti e richieste usano le offerte di sempre.</p>
  <div data-ngnbox="${H.esc(kp(ente))}">${corpoN(ente)}</div></div>`;
}
document.addEventListener('change',async e=>{
 const c=e.target.closest?.('input[data-ngs]');if(!c||!H)return;
 const a=c.dataset.ngs,box=c.closest('fieldset'),v=[...box.querySelectorAll('input[data-ngs]:checked')].map(x=>x.value);
 try{const {data,error}=await H.V.sb.rpc('dextera_admin_negozio_conf_salva',{p_ambito:a,p:{sezioni_nascoste:v}});if(error)throw error;D[a]=data;H.say?.('Sezioni del negozio salvate.');}
 catch(err){c.checked=!c.checked;H.say?.(H.errText(err));}
});
document.addEventListener('submit',async e=>{
 const f=e.target.closest?.('form.ngp');if(!f||!H)return;e.preventDefault();e.stopPropagation();
 const ente=f.dataset.ente||null,b=f.querySelector('button');b.disabled=true;
 const p={tipo:f.tipo.value||null,evidenza:f.evidenza.value?+f.evidenza.value:null,descrizione:f.descrizione.value.trim()||null};
 try{const {data,error}=await H.V.sb.rpc('dextera_admin_prodotto_negozio',{p_id:f.dataset.id,p});if(error)throw error;PR[kp(ente)]={list:data||[]};H.say?.('Prodotto salvato.');riempiN(ente);}
 catch(err){b.disabled=false;H.say?.(H.errText(err));}
},true);
