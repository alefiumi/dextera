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
