/* Classi (v0.118.0, gestionale): l'amministratore crea una classe con un codice di 6 caratteri e le dà uno o più docenti.
   Lo studente entra con il codice dalle Impostazioni (sezione «Classi», serve l'account) ed esce quando vuole; i docenti della classe
   vedono nome utente, XP, serie, ultima attività e satelliti accesi (mai l'email) nel gestionale. Funzioni del server:
   dextera_classe_entra, dextera_classi_mie, dextera_classe_esci. Senza il file SQL la sezione lo dice. Nessuna copia sul telefono. */
import {account as A,online} from './account.js';

const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const CL={list:null,missing:false,err:'',msg:'',uid:null,busy:false};
let redraw=()=>{};
export const setClassiRedraw=f=>{redraw=f;};
const missing=e=>e&&(e.code==='PGRST202'||e.code==='42883'||/could not find the function/i.test(e.message||''));

export async function loadClassi(force){
 if(!A.user||!A.sb||!online())return;
 if(CL.uid!==A.user.id){CL.list=null;CL.uid=A.user.id;CL.missing=false;}
 if(CL.list&&!force)return;
 const {data,error}=await A.sb.rpc('dextera_classi_mie');
 if(error){CL.missing=missing(error);CL.list=[];}else{CL.missing=false;CL.list=Array.isArray(data)?data:[];}
 redraw();
}
export async function joinClasse(code){
 code=String(code||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
 CL.err='';CL.msg='';
 if(code.length!==6){CL.err='Il codice ha 6 caratteri (lettere e numeri).';redraw();return;}
 if(!online()){CL.err='Serve la connessione.';redraw();return;}
 CL.busy=true;redraw();
 const {data,error}=await A.sb.rpc('dextera_classe_entra',{p_codice:code});
 CL.busy=false;
 if(error)CL.err=error.hint==='dextera_codice'?'Codice non trovato: controlla con il tuo docente.':error.hint==='dextera_max_classi'?'Sei già in 10 classi: esci da una per entrare in un\'altra.':missing(error)?'Le classi non sono ancora attive sul server.':'Non riuscito: riprova tra poco.';
 else CL.msg='Sei nella classe «'+(data?.nome||'')+'».';
 await loadClassi(true);
}
export async function esciClasse(id){
 if(!online()){CL.err='Serve la connessione.';redraw();return;}
 const {error}=await A.sb.rpc('dextera_classe_esci',{p_id:id});
 CL.err=error?'Non riuscito: riprova tra poco.':'';CL.msg=error?'':'Sei uscito dalla classe.';
 await loadClassi(true);
}
export function classiHtml(){
 if(!A.user)return '<p class="mut">Accedi con il tuo account per entrare nella classe del tuo corso con il codice che ti dà il docente.</p>';
 if(CL.list===null){loadClassi();return `<p class="mut">${online()?'Carico le tue classi…':'Serve la connessione per vedere le tue classi.'}</p>`;}
 if(CL.missing)return '<p class="mut">Le classi non sono ancora attive sul server.</p>';
 const rows=CL.list.map(c=>`<li class="clrow"><div><b>${esc(c.nome)}</b><small class="mut">${c.docenti?.length?'Docenti: '+c.docenti.map(esc).join(', '):'Nessun docente per ora'}</small></div>
  <button type="button" class="chip" data-set="cl-esci" data-id="${esc(c.id)}" aria-label="Esci dalla classe ${esc(c.nome)}">Esci</button></li>`).join('');
 return `<p class="mut">Nella classe i tuoi docenti vedono il tuo nome utente, XP, serie, ultima attività e i satelliti accesi della galassia. Non vedono la tua email.</p>
  ${rows?`<ul class="cllist">${rows}</ul>`:'<p class="mut">Non sei in nessuna classe.</p>'}
  <form class="clform" data-set="cl-form"><label for="cl-cod">Codice della classe</label><div class="clin"><input id="cl-cod" name="cod" autocomplete="off" autocapitalize="characters" maxlength="8" inputmode="text" placeholder="ES. K7QW3M"><button type="submit" class="btn"${CL.busy?' disabled':''}>Entra</button></div></form>
  <p class="mut" role="status" aria-live="polite">${CL.err?'⚠️ '+esc(CL.err):CL.msg?'✅ '+esc(CL.msg):''}</p>`;
}
