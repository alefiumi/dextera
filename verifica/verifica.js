/* Verifica pubblica di un attestato (file SQL 20261216090000_dextera_documenti.sql): senza account, con la chiave pubblica, chiama
   dextera_attestato_verifica(codice) e dice se l'attestato è valido o revocato, con nome, titolo, data ed ente. Il codice arriva
   dal QR dell'attestato (?c=CODICE) o si scrive a mano. Pagina a sé, non è nella copia offline dell'app. */
import {SUPABASE_URL,SUPABASE_KEY} from '../js/config.js';
const $=id=>document.getElementById(id);
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const day=s=>{if(!s)return '';const d=new Date(String(s).slice(0,10)+'T12:00:00');return isNaN(d)?esc(s):d.toLocaleDateString('it-IT',{day:'numeric',month:'long',year:'numeric'});};
const norm=s=>String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const fmt=s=>{const n=norm(s);return n.length===10?n.slice(0,4)+'-'+n.slice(4,8)+'-'+n.slice(8):n;};
const out=$('out');
function show(html,focus){out.hidden=false;out.innerHTML=html;if(focus){const h=out.querySelector('h2');if(h){h.tabIndex=-1;h.focus();}}}
async function verifica(c,focus){
 const n=norm(c);
 if(!/^[A-HJ-NP-Z2-9]{10}$/.test(n)){show(`<div class="esito no"><span class="ic" aria-hidden="true">⚠️</span><div><h2><b class="big">Codice non valido</b></h2><p>Il codice ha 10 caratteri (lettere e numeri, senza 0, 1, I e O), per esempio 7KQM-2XHD-RA.</p></div></div>`,focus);return;}
 show('<p class="mut">Controllo…</p>');
 let r;
 try{
  const res=await fetch(SUPABASE_URL+'/rest/v1/rpc/dextera_attestato_verifica',{method:'POST',
   headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+SUPABASE_KEY,'Content-Type':'application/json'},body:JSON.stringify({p_codice:n})});
  if(!res.ok)throw new Error(res.status);
  r=await res.json();
 }catch(e){show(`<div class="esito no"><span class="ic" aria-hidden="true">📶</span><div><h2><b class="big">Verifica non riuscita</b></h2><p>Controlla la connessione e riprova.</p></div></div>`,focus);return;}
 if(!r){show(`<div class="esito no"><span class="ic" aria-hidden="true">❌</span><div><h2><b class="big">Attestato non trovato</b></h2><p>Nessun attestato ha il codice ${esc(fmt(n))}. Controlla di averlo scritto bene.</p></div></div>`,focus);return;}
 const ore=r.ore?Number(r.ore).toLocaleString('it-IT',{maximumFractionDigits:1})+' ore':'';
 show(`<div class="esito ${r.valido?'ok':'no'}"><span class="ic" aria-hidden="true">${r.valido?'✅':'⛔'}</span><div>
   <h2><b class="big">${r.valido?'Attestato valido':'Attestato revocato'}</b></h2>
   <p>${r.valido?'L\'attestato è stato emesso da questo ente e non è stato revocato.':'L\'ente lo ha revocato il '+day(r.revocato_il)+': non vale più.'}</p></div></div>
  <dl><dt>Intestato a</dt><dd><b>${esc(r.intestatario)}</b></dd><dt>Attestato</dt><dd>${esc(r.titolo)}</dd>
   ${r.descrizione?`<dt>Descrizione</dt><dd>${esc(r.descrizione)}</dd>`:''}${ore?`<dt>Durata</dt><dd>${esc(ore)}</dd>`:''}
   <dt>Data</dt><dd>${day(r.data)}</dd>${r.ente?`<dt>Ente</dt><dd>${esc(r.ente)}${r.ente_codice?` <span class="mut small">(C.F. / P. IVA ${esc(r.ente_codice)})</span>`:''}</dd>`:''}
   ${r.firmatario?`<dt>Firmato da</dt><dd>${esc(r.firmatario)}${r.firmatario_ruolo?', '+esc(r.firmatario_ruolo):''}</dd>`:''}<dt>Codice</dt><dd>${esc(r.codice)}</dd></dl>`,focus);
}
$('vf').addEventListener('submit',e=>{e.preventDefault();const c=$('vc').value;$('vc').value=fmt(c);
 try{history.replaceState(null,'','?c='+encodeURIComponent(fmt(c)));}catch(x){}verifica(c,true);});
const q=new URLSearchParams(location.search).get('c');
if(q){$('vc').value=fmt(q);verifica(q,false);}
