/* 📖 Schede (v0.233.0, Corso Standard ABA fase 9; file supabase/migrations/20270214090000_dextera_permessi_corso.sql).
   Per chi ha il permesso «schede» (dato dal super amministratore in «🔐 Ruoli e permessi»): sceglie una galassia fra le sue (quelle del suo
   ente, o della sua classe se è docente; tutte se il permesso vale ovunque), vede i suoi satelliti e ne cambia le schede di «Leggi e guarda»,
   la strategia e i video delle schede con lo stesso editor di Struttura (admin/schede.js). La Struttura lavora in modalità «corso»
   (V.sx.corso: funzioni dextera_corso_*, che toccano solo i campi «leggi» e «strategia» dei satelliti della galassia).
   «Pubblica le schede» crea una versione nuova uguale all'ultima, con schede e strategia di quei satelliti prese dalla bozza: gli altri
   cambiamenti della bozza restano da pubblicare dagli amministratori in Struttura.
   Stato: V.csch {gal}; la Struttura in V.sx (con corso = galassia) e V.sxCorso. */
import {F,S,loadStruttura,rawNodi,SQL_CORSO} from './struttura.js';
import {schedeHtml,lgBtn,schedeDirty} from './schede.js';
let H=null; // {V, esc, render, status, say, errText}
export const initCorsoSchede=h=>{H=h;};
const C=()=>H.V.csch||(H.V.csch={gal:''});
const missing=e=>/PGRST202|Could not find the function|schema cache/i.test(((e&&e.message)||'')+' '+((e&&e.code)||''));

// galassie fra cui scegliere: tutte (permesso ovunque) o quelle date dal server
function galassie(){
 const V=H.V,p=V.cp?.schede,nomi=V.percorsi||{};
 const ids=V.super||p?.tutte?Object.keys(nomi):(p?.galassie||[]);
 return ids.map(id=>[id,nomi[id]||id]).sort((a,b)=>String(a[1]).localeCompare(String(b[1]),'it'));
}
export async function loadCorsoSchede(){
 const c=C(),g=galassie();
 if(!c.gal&&g.length===1)c.gal=g[0][0];
 if(c.gal&&!g.some(x=>x[0]===c.gal))c.gal='';
 await apri(c.gal);
}
async function apri(g){
 const V=H.V,c=C();c.gal=g||'';
 if(!c.gal){if(V.sx?.corso)V.sx=null;V.sxCorso=null;H.render();return;}
 V.sxCorso=c.gal;if(V.sx&&V.sx.corso!==c.gal)V.sx=null;
 H.render();await loadStruttura();
}
// satelliti della galassia, raggruppati per sistema nell'ordine della mappa
function gruppi(){
 const X=S(),c=C();if(!X||!F.mappa)return [];
 let ids=new Set(X.satelliti||[]);
 if(!ids.size&&X.tutte)for(const n of rawNodi(c.gal))if(n.tipo==='satellite')ids.add(n.id); // galassie dei file (luiss, ucbm…)
 const out=[];
 for(const co of F.mappa.corsi||[]){const it=[];for(const p of co.pianeti||[])for(const s of p.satelliti||[])if(ids.has(s.id))it.push({id:s.id,nome:s.nome,pianeta:p.nome,lezione:s.lezione});
  if(it.length)out.push({corso:co.nome,items:it});}
 return out;
}
export function corsoSchedeHtml(){
 const V=H.V,c=C(),esc=H.esc,g=galassie(),X=S()?.corso===c.gal?S():null;
 const head=`<div class="box" aria-labelledby="csch-t"><h2 id="csch-t">📖 Schede di «Leggi e guarda»</h2>
  <p class="small mut">Le schede che lo studente legge prima del passo 1 di ogni satellite, la strategia e i video delle schede. Si salvano nella bozza; poi «Pubblica le schede» le manda nell'app (dalla prossima apertura con la rete). I testi scritti con l'AI restano «da verificare».</p>
  ${g.length?`<label class="f">Galassia<select id="cschg"><option value="">Scegli una galassia…</option>${g.map(([id,n])=>`<option value="${esc(id)}"${id===c.gal?' selected':''}>${esc(n)}</option>`).join('')}</select></label>`
   :'<p class="mut">Nessuna galassia: il permesso «schede» vale per le galassie del tuo ente o della tua classe.</p>'}</div>`;
 if(!c.gal)return head;
 if(!X)return head+'<div class="box"><p class="mut">Carico…</p></div>';
 if(X.err)return head+`<div class="box"><p class="msg err" role="alert">${esc(X.err)}</p></div>`;
 const G=gruppi();
 const lista=G.length?G.map(gr=>`<section class="box" aria-label="${esc(gr.corso)}"><h3>${esc(gr.corso)}</h3><ul class="mlist">${gr.items.map(s=>`<li class="row sp"><span><b>${esc(s.nome)}</b> <span class="small mut">· ${esc(s.pianeta)}${s.lezione?' · lezione '+Number(s.lezione):''}</span></span>${lgBtn(s.id,esc)}</li>`).join('')}</ul></section>`).join('')
  :'<div class="box"><p class="mut">Questa galassia non ha satelliti nei suoi nodi.</p></div>';
 return head+schedeHtml()+lista+`<div class="box"><div class="row"><button type="button" class="btn acc" data-a="cspub">⬆ Pubblica le schede di questa galassia</button></div>
  <p class="small mut">Pubblica solo schede, strategia e video delle schede dei satelliti di questa galassia.</p></div>`;
}
export function corsoSchedeChange(t){
 if(t.id!=='cschg')return false;
 if(schedeDirty()&&!confirm('Le schede aperte hanno modifiche non salvate. Le lascio?')){t.value=C().gal;return true;}
 apri(t.value).then(()=>document.getElementById('cschg')?.focus());return true;
}
export async function corsoSchedeClick(a){
 if(a!=='cspub')return false;
 const c=C();if(!c.gal)return true;
 if(schedeDirty()&&!confirm('Le schede aperte hanno modifiche non salvate: non verranno pubblicate. Continuo?'))return true;
 if(!confirm(`Pubblicare le schede della galassia «${H.V.percorsi?.[c.gal]||c.gal}»? Gli studenti le vedono dalla prossima apertura dell'app con la rete.`))return true;
 H.say('Pubblico…');
 const {data,error}=await H.V.sb.rpc('dextera_corso_struttura_pubblica',{p_galassia:c.gal,p_nota:null});
 if(error){H.status(missing(error)?'Sul server manca il file '+SQL_CORSO+': l\'autore deve applicarlo dallo SQL Editor (dopo aver pubblicato l\'app 0.233.0).':error.hint==='dextera_uguale'?'Niente da pubblicare: le schede sono uguali a quelle già pubblicate.':H.errText(error),true);return true;}
 H.say('Schede pubblicate: versione '+data+'.');
 return true;
}
