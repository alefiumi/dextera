/* «Come si aprono i satelliti» nel gestionale (v0.272.0, Livello 1 senza docente; docs/senza-docente/piano.md; file
   supabase/migrations/20270303090000_dextera_sblocco_offerta.sql). Due scelte per un'offerta (🎓 Iscrizioni → Offerte, 🎓 Offerte dell'ente)
   e per una classe (Classi, classi dell'ente): tipo di sblocco (dopo la lezione dal vivo / dopo il satellite precedente) e regola della
   frequenza (sì / no); nella classe anche «Come l'offerta». Stesso schema del riquadro del negozio (negozio.js): il riquadro si disegna con
   sbHtml(tipo, id), si riempie quando arrivano i dati (dextera_regole_sblocco) e ogni scelta salva subito (dextera_regole_sblocco_salva).
   I permessi li controlla il server (offerta di Dextera: segreteria e amministratori; dell'ente: «pagamenti»; classe dell'ente: «classi»). */
let H=null; // {V, esc, say, errText}
/**
 * @param {{V:Object, esc:Function, say:Function, errText:Function}} h aiuti del gestionale
 */
export const initSblocco=h=>{H=h;};
const D={}; // `${tipo}:${id}` → {sblocco, frequenza, offerta?} | {err, missing} | 'carico'
const missing=e=>/PGRST202|Could not find the function|schema cache/i.test(((e&&e.message)||'')+' '+((e&&e.code)||''));
const SQL='supabase/migrations/20270303090000_dextera_sblocco_offerta.sql';
const SB={data:'Dopo la lezione dal vivo',avanzamento:'Dopo il satellite precedente'};
const FR={si:'Sì, 80% per l\'attestato',no:'No'};

function box(k){
 const esc=H.esc,d=D[k],[tipo]=k.split(':'),id='sb-'+k.replace(/[^a-z0-9]/gi,'').slice(0,40);
 if(!d||d==='carico')return '<p class="small mut">Carico come si aprono i satelliti…</p>';
 if(d.err)return `<p class="small ${d.missing?'mut':'msg err'}">${esc(d.err)}</p>`;
 const cl=tipo==='classe',o=d.offerta,eredita=cl?`<option value=""${d.sblocco==null?' selected':''}>Come l'offerta${o?` («${esc(o.nome)}»: ${o.sblocco==='avanzamento'?'dopo il satellite precedente':'dopo la lezione dal vivo'})`:' (nessuna offerta: dopo la lezione dal vivo)'}</option>`:'';
 const fr=d.frequenza==null?'':d.frequenza?'si':'no';
 const erF=cl?`<option value=""${fr===''?' selected':''}>Come l'offerta${o?` (${o.frequenza===false?'no':'sì'})`:' (sì)'}</option>`:'';
 return `<fieldset class="sbset" aria-describedby="${id}-d"><legend>Come si aprono i satelliti</legend>
  <div class="fgrid"><label class="f">Tipo di sblocco<select data-sbk="${esc(k)}" data-sbc="sblocco">${eredita}${Object.entries(SB).map(([v,t])=>`<option value="${v}"${d.sblocco===v?' selected':''}>${esc(t)}</option>`).join('')}</select></label>
  <label class="f">Regola della frequenza<select data-sbk="${esc(k)}" data-sbc="frequenza">${erF}${Object.entries(FR).map(([v,t])=>`<option value="${v}"${fr===v?' selected':''}>${esc(t)}</option>`).join('')}</select></label></div>
  <p class="small mut" id="${id}-d">${cl?'Vale per gli studenti di questa classe, sopra le scelte dell\'offerta.':'Vale per chi è iscritto a questa offerta (e per la sua classe, se non ha scelte sue).'} «Dopo la lezione dal vivo»: con il calendario della classe, come nel corso con docente. «Dopo il satellite precedente»: ogni satellite si apre quando lo studente finisce quello prima, senza calendario (corso senza docente). Frequenza: «Leggi e guarda» letti all'80% per l'attestato. Se una persona ha anche un'offerta «dopo la lezione dal vivo» nella stessa galassia, vale quella. Le scelte valgono subito.</p></fieldset>`;
}
const riempi=k=>{document.querySelectorAll('[data-sbbox]').forEach(n=>{if(n.dataset.sbbox===k)n.innerHTML=box(k);});};
async function carica(k){
 D[k]='carico';const [tipo,id]=k.split(':');
 try{const {data,error}=await H.V.sb.rpc('dextera_regole_sblocco',{p_tipo:tipo,p_id:id});if(error)throw error;D[k]=data||{};}
 catch(e){D[k]=missing(e)?{err:'Sul server manca il file '+SQL+': i satelliti si aprono come oggi (dopo la lezione dal vivo, con la frequenza).',missing:true}:{err:H.errText(e)};}
 riempi(k);
}
/**
 * Riquadro «Come si aprono i satelliti» di un'offerta o di una classe già salvata.
 * @param {'offerta'|'classe'} tipo
 * @param {string} id uuid dell'offerta o della classe (vuoto = '' : un oggetto nuovo non ha ancora il riquadro)
 * @returns {string} HTML (si riempie da solo quando arrivano i dati; chiama dextera_regole_sblocco)
 */
export function sbHtml(tipo,id){
 if(!H||!id)return '';
 const k=tipo+':'+id;
 if(!D[k])setTimeout(()=>carica(k),0);
 return `<div class="sbbox" data-sbbox="${H.esc(k)}">${box(k)}</div>`;
}
// una scelta cambiata salva subito (dextera_regole_sblocco_salva); in caso di errore si torna al valore di prima
document.addEventListener('change',async e=>{
 const c=e.target.closest?.('select[data-sbk]');if(!c||!H)return;
 e.stopPropagation();
 const k=c.dataset.sbk,[tipo,id]=k.split(':'),campo=c.dataset.sbc,v=c.value;
 const val=campo==='sblocco'?(v||null):(v===''?null:v==='si');
 c.disabled=true;
 try{const {data,error}=await H.V.sb.rpc('dextera_regole_sblocco_salva',{p_tipo:tipo,p_id:id,p:{[campo]:val}});if(error)throw error;D[k]=data;
  H.say?.(campo==='sblocco'?`Tipo di sblocco salvato: ${v?SB[v].toLowerCase():'come l\'offerta'}.`:`Regola della frequenza salvata: ${v===''?'come l\'offerta':v==='si'?'sì':'no'}.`);}
 catch(err){H.say?.(H.errText(err));}
 riempi(k);
 document.querySelector(`select[data-sbk="${CSS.escape(k)}"][data-sbc="${campo}"]`)?.focus();
},true);
