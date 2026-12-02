/* Documenti e attestati nell'app (file supabase/migrations/20261216090000_dextera_documenti.sql): sezione delle Impostazioni con
   l'account. Lo studente vede i documenti che gli chiedono le sue iscrizioni (con lo stato: manca, da controllare, approvato,
   rifiutato, in scadenza, scaduto), quelli consegnati (senza i file: li ha la segreteria) e i suoi attestati in PDF con il link della
   pagina di verifica. I documenti li carica la segreteria: qui c'è «Mandalo per email» con l'indirizzo della segreteria.
   Solo con la rete: niente copia sul telefono. Senza il file SQL, o senza niente da mostrare, la sezione non compare. */
import {account as A,online} from './account.js';
import {scaricaAttestato,verificaUrl} from './attestato.js';

const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const DC={data:null,uid:null,missing:false,loading:false,t:0};
let redraw=()=>{};
export const setDocRedraw=f=>{redraw=f;};
const missing=e=>e&&(e.code==='PGRST202'||/could not find the function|schema cache/i.test(e.message||''));
const day=s=>{if(!s)return '';const d=new Date(String(s).length===10?s+'T12:00:00':s);return isNaN(d)?esc(s):d.toLocaleDateString('it-IT',{day:'numeric',month:'short',year:'numeric'});};
const RICH={mancante:['❌','Da consegnare'],ricevuto:['📥','Consegnato, da controllare'],approvato:['✅','Approvato'],rifiutato:['✖️','Da rifare'],scaduto:['⌛','Scaduto: serve quello nuovo'],in_scadenza:['⏳','In scadenza']};
const STATO={ricevuto:'📥 Da controllare',approvato:'✅ Approvato',rifiutato:'✖️ Rifiutato'};
const DAFARE=new Set(['mancante','rifiutato','scaduto','in_scadenza']);

export async function loadDoc(force){
 if(!A.user||!A.sb||!online()||DC.loading)return;
 if(DC.uid!==A.user.id){DC.data=null;DC.uid=A.user.id;DC.missing=false;}
 if(DC.data&&!force&&Date.now()-DC.t<120000)return;
 DC.loading=true;
 let data=null,error=null;
 try{({data,error}=await A.sb.rpc('dextera_miei_documenti'));}catch(e){error=e||{};}
 DC.loading=false;DC.t=Date.now();
 if(error){DC.missing=missing(error);DC.data=DC.missing?{richiesti:[],documenti:[],attestati:[]}:false;}
 else DC.data={richiesti:(data&&data.richiesti)||[],documenti:(data&&data.documenti)||[],attestati:(data&&data.attestati)||[],email:data&&data.email,intestazione:data&&data.intestazione};
 redraw();
}
export function docVisible(){
 if(!A.user||DC.missing)return false;
 const d=DC.data;return !(d&&d!==false&&!d.richiesti.length&&!d.documenti.length&&!d.attestati.length);
}
function mail(d,r){
 const sub='Documento per la segreteria: '+r.nome,body='Buongiorno,\nallego il documento «'+r.nome+'».\n\nAccount Dextera: '+(A.user&&A.user.email||'')+'\n';
 return 'mailto:'+encodeURIComponent(d.email)+'?subject='+encodeURIComponent(sub)+'&body='+encodeURIComponent(body);
}
export function docHtml(){
 const d=DC.data;
 if(d===false)return '<p class="mut">⚠️ Non riesco a leggere documenti e attestati.</p><button type="button" class="chip" data-set="dc-retry">Riprova</button>';
 if(d===null){loadDoc();return `<p class="mut">${online()?'Carico documenti e attestati…':'Serve la connessione per vedere documenti e attestati.'}</p>`;}
 if(Date.now()-DC.t>120000)setTimeout(()=>loadDoc(),0);
 const fare=d.richiesti.filter(r=>DAFARE.has(r.stato));
 return `${d.richiesti.length?`<h3 class="ish">Documenti da consegnare</h3>
  ${fare.length?`<p class="mut">${d.email?`Mandali alla segreteria${d.intestazione?' di '+esc(d.intestazione):''} per email, con il file in allegato (PDF o foto ben leggibile), oppure consegnali di persona.`:'Consegnali alla segreteria.'}</p>`:'<p class="mut">Hai consegnato tutto quello che serve. 👍</p>'}
  <ul class="israte">${d.richiesti.map(r=>{const [ic,t]=RICH[r.stato]||['',r.stato];return `<li><span><b>${esc(r.nome)}</b><br><small>${ic} ${t}${r.valido_fino&&(r.stato==='approvato'||r.stato==='in_scadenza'||r.stato==='scaduto')?' · valido fino al '+day(r.valido_fino):''}${r.nota?' · '+esc(r.nota):''}</small>${r.descrizione?`<br><small class="mut">${esc(r.descrizione)}</small>`:''}</span>
   ${DAFARE.has(r.stato)&&d.email?`<a class="chip" href="${esc(mail(d,r))}" aria-label="Manda per email: ${esc(r.nome)}">✉️ Mandalo per email</a>`:''}</li>`;}).join('')}</ul>`:''}
  ${d.documenti.length?`<details class="ispay"><summary>Documenti consegnati (${d.documenti.length})</summary><ul class="israte">${d.documenti.map(x=>`<li><span>${esc(x.titolo)}${x.tipo&&x.tipo!==x.titolo?' ('+esc(x.tipo)+')':''}<br><small>${STATO[x.stato]||esc(x.stato)} · consegnato il ${day(x.caricato_il)}${x.valido_fino?' · valido fino al '+day(x.valido_fino):''}${x.nota?' · '+esc(x.nota):''}</small></span></li>`).join('')}</ul>
   <p class="note">I file li tiene la segreteria: qui vedi solo lo stato.</p></details>`:''}
  ${d.attestati.length?`<h3 class="ish">Attestati</h3>${d.attestati.map(a=>`<article class="isci"><h3>🏅 ${esc(a.titolo)}</h3>
   <p class="istato${a.revocato_il?' st-sospesa':' st-attiva'}">${a.revocato_il?'⛔ Revocato il '+day(a.revocato_il):'Valido'} · ${day(a.data)}${a.ore?' · '+esc(String(a.ore).replace('.',','))+' ore':''}</p>
   ${a.revocato_il&&a.motivo?`<p class="mut">Motivo: ${esc(a.motivo)}</p>`:''}
   <p><small>Codice di verifica <b>${esc(a.codice)}</b></small></p>
   <div class="anbtn"><button type="button" class="chip" data-set="dc-pdf" data-v="${esc(a.codice)}">📄 Scarica il PDF</button><a class="chip" href="${esc(verificaUrl(a.codice))}" target="_blank" rel="noopener">🔎 Pagina di verifica</a></div></article>`).join('')}
   <p class="note">Chi riceve l'attestato (un datore di lavoro, un'altra scuola) lo può verificare con il QR o con il codice, senza account.</p>`:''}`;
}
export function docPdf(codice){
 const a=(DC.data&&DC.data.attestati||[]).find(x=>x.codice===codice);
 if(a)scaricaAttestato(a);
}
