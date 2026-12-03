/* Dati personali (anagrafica, file supabase/migrations/20261214090000_dextera_segreteria.sql): sezione delle Impostazioni con l'account.
   Tutti i campi sono facoltativi (scelta dell'autore: nessuno si deve bloccare; l'email basta). La persona legge e scrive la sua riga
   di dextera_anagrafica (regole per riga); la segreteria la vede e la può cambiare dal gestionale, e allora qui si dice «aggiornati
   dalla segreteria». Solo con la rete: niente copia sul telefono (sono dati personali). Senza il file SQL la sezione non compare. */
import {account as A,online} from './account.js';

const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const AN={row:null,uid:null,missing:false,err:'',msg:'',busy:false,loading:false,draft:{}}; // draft: quello che si sta scrivendo (la pagina si ridisegna spesso)
let redraw=()=>{};
export const setAnagRedraw=f=>{redraw=f;};
const missing=e=>e&&(e.code==='42P01'||e.code==='PGRST205'||e.code==='PGRST202'||/does not exist|could not find the table|schema cache/i.test(e.message||''));
export const TEL_PATTERN='\\+?[0-9][0-9 .\\/\\(\\)\\-]{4,23}[0-9]'; // come il vincolo anag_telefono del server
export const CAMPI=[['nome','Nome','text','given-name',80],['cognome','Cognome','text','family-name',80],['telefono','Telefono','tel','tel',25],
 ['data_nascita','Data di nascita','date','bday',10],['luogo_nascita','Luogo di nascita','text','off',100],['codice_fiscale','Codice fiscale','text','off',20],
 ['indirizzo','Indirizzo','text','street-address',200],['cap','CAP','text','postal-code',10],['comune','Comune','text','address-level2',100],
 ['provincia','Provincia','text','address-level1',40],['scuola','Scuola o ente','text','organization',120],['matricola','Matricola','text','off',40]];
const VINC={anag_telefono:'Telefono non valido: solo cifre, spazi e + iniziale (es. +39 333 1234567).',anag_cf:'Codice fiscale non valido: 16 lettere e cifre.',
 anag_cap:'CAP non valido.'};
const errText=e=>{const m=(e&&e.message)||'';const k=Object.keys(VINC).find(k=>m.includes(k));if(k)return VINC[k];
 if(e&&e.hint==='dextera_anag_data')return 'Data di nascita non valida.';if(/anag_/.test(m))return 'Un campo è troppo lungo.';return 'Non riuscito: riprova tra poco.';};

export async function loadAnag(force){
 if(!A.user||!A.sb||!online()||AN.loading)return;
 if(AN.uid!==A.user.id){AN.row=null;AN.uid=A.user.id;AN.missing=false;AN.err='';AN.msg='';AN.draft={};}
 if(AN.row&&!force)return;
 AN.loading=true;
 let data=null,error=null;
 try{({data,error}=await A.sb.from('dextera_anagrafica').select('*').eq('user_id',A.user.id).maybeSingle());}catch(e){error=e||{};}
 AN.loading=false;
 if(error){AN.missing=missing(error);AN.row=AN.missing?{}:false;} // false = lettura non riuscita: niente modulo (non si sovrascrive ciò che non si è letto)
 else AN.row=data||{};
 redraw();
}
export async function saveAnag(f){
 if(!online()){AN.err='Serve la connessione.';AN.msg='';redraw();return;}
 const row={user_id:A.user.id};for(const [k] of CAMPI)row[k]=f.elements[k].value.trim()||null;
 AN.busy=true;AN.err='';AN.msg='';redraw();
 // niente upsert: sul server user_id non si aggiorna (permesso per colonna) e l'upsert lo riscriverebbe, quindi verrebbe rifiutato
 const q=A.sb.from('dextera_anagrafica'),{user_id,...campi}=row;
 let {data,error}=AN.row&&AN.row.user_id?await q.update(campi).eq('user_id',user_id).select('*').maybeSingle():await q.insert(row).select('*').single();
 if(!error&&!data)({data,error}=await A.sb.from('dextera_anagrafica').insert(row).select('*').single()); // la riga era stata cancellata altrove
 AN.busy=false;
 if(error){AN.err=errText(error);}else{AN.row=data;AN.draft={};AN.msg='Dati salvati.';}
 redraw();
}
export async function delAnag(){
 if(!online()){AN.err='Serve la connessione.';redraw();return;}
 const {error}=await A.sb.from('dextera_anagrafica').delete().eq('user_id',A.user.id);
 if(error)AN.err=errText(error);else{AN.row={};AN.draft={};AN.msg='Dati personali cancellati.';AN.err='';}
 redraw();
}
export function anagVisible(){return !!A.user&&!AN.missing;}
export function anagHtml(){
 if(AN.row===false)return '<p class="mut">⚠️ Non riesco a leggere i tuoi dati personali.</p><button type="button" class="chip" data-set="an-retry">Riprova</button>';
 if(AN.row===null){loadAnag();return `<p class="mut">${online()?'Carico i tuoi dati…':'Serve la connessione per vedere e cambiare i tuoi dati personali.'}</p>`;}
 const d=AN.row||{},seg=d.user_id&&d.aggiornato_da&&d.aggiornato_da!==d.user_id;
 const g=A.user&&A.user.user_metadata||{},hint=!d.nome&&!d.cognome&&(g.given_name||g.family_name);
 const max=new Date().toISOString().slice(0,10);
 return `<p class="mut">Tutti i campi sono facoltativi. Li vede solo la segreteria della scuola o dell'ente (per iscrizioni, attestati e contatti), mai gli altri studenti né i docenti delle classi.${seg?' <b>Alcuni dati sono stati aggiornati dalla segreteria.</b>':''}</p>
  <form class="anform" data-set="an-form">
   ${CAMPI.map(([k,t,ty,ac,mx])=>`<label class="anf"><span>${esc(t)}</span><input type="${ty}" name="${k}" value="${esc(AN.draft[k]!=null?AN.draft[k]:d[k]||(hint&&k==='nome'?g.given_name||'':hint&&k==='cognome'?g.family_name||'':''))}" autocomplete="${ac}" maxlength="${mx}"${ty==='tel'?` inputmode="tel" pattern="${TEL_PATTERN}"`:''}${ty==='date'?` min="1900-01-01" max="${max}"`:''}${k==='codice_fiscale'?' autocapitalize="characters" spellcheck="false"':''}></label>`).join('')}
   <div class="anbtn"><button class="btn"${AN.busy?' disabled':''}>${AN.busy?'Salvo…':'Salva i dati personali'}</button>${d.user_id?'<button type="button" class="chip" data-set="an-del">Cancella i miei dati personali</button>':''}</div>
  </form>
  ${hint?'<p class="note">Nome e cognome vengono dal tuo account Google: salva per tenerli.</p>':''}
  <p class="mut" role="status" aria-live="polite">${AN.err?'⚠️ '+esc(AN.err):AN.msg?'✅ '+esc(AN.msg):''}</p>`;
}
export function anagInput(t){if(t.form&&t.form.dataset.set==='an-form'&&t.name)AN.draft[t.name]=t.value;}
