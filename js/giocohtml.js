/* Giochi HTML dei pacchetti (motore «html», v0.163.0; docs/pacchetti.md, «Giochi HTML»).
   Il gioco si apre a tutto schermo in una finestra (<dialog class="ghdlg">) con gioco/index.html in un iframe: quella pagina fa girare il
   codice del pacchetto in un iframe interno con sandbox (origine opaca, CSP senza rete) e ci passa solo i messaggi permessi, già
   controllati. Qui si accettano solo messaggi di quell'iframe (stessa origine) e si contano con le regole delle altre partite:
   - risposta {id, giusta}: +10 XP se giusta, maestria pk.<pacchetto>.<id> (+1 / −1), al massimo 100 risposte a partita;
   - fine {punti, totale}: una volta, +20 XP, partita in coda (module «pacchetto», mode = id del pacchetto) come gli altri pacchetti.
   I file arrivano dalla copia offline del pacchetto (pkDati: scaricati la prima volta con la rete). */
import {ding,toast} from './util.js';
import {S,save,head,touchStreak,bump,queue} from './state.js';
import {pkDati} from './pacchetti.js';
import {esc} from './studia-testo.js';

const MAXR=100;
let dlg=null,cur=null,opener=null;
const keyOf=(m,id)=>('pk.'+m.id+'.'+id).slice(0,120);

function onMsg(e){
 if(!cur||!cur.frame||e.source!==cur.frame.contentWindow||e.origin!==location.origin)return;
 const d=e.data;if(!d||d.dx1!==1)return;
 if(d.dx==='pronto'){if(cur.files)cur.frame.contentWindow.postMessage({dx1:1,dx:'avvia',entry:cur.a.file,files:cur.files,dati:cur.a.dati??null,titolo:cur.a.titolo},location.origin);return;}
 if(cur.finito)return;
 if(d.dx==='risposta'&&typeof d.id==='string'&&/^[a-z0-9][a-z0-9-]{0,39}$/.test(d.id)){
  if(cur.n>=MAXR)return;cur.n++;touchStreak();ding(d.giusta===true);
  if(d.giusta===true){S.xp+=10;S.ok++;cur.ok++;cur.gain+=10;bump(keyOf(cur.m,d.id),1);}else{S.ko++;bump(keyOf(cur.m,d.id),-1);}
  save();head();stato();return;}
 if(d.dx==='fine'&&Number.isInteger(d.punti)&&Number.isInteger(d.totale)&&d.totale>0&&d.totale<=100&&d.punti>=0&&d.punti<=d.totale){
  cur.finito=true;S.xp+=20;cur.gain+=20;
  queue.add({module:'pacchetto',mode:String(cur.m.id).slice(0,30),score:d.punti,total:d.totale,xp:cur.gain});save();head();
  fine(d.punti,d.totale);return;}
 if(d.dx==='errore'){toast('Il gioco si è fermato: '+String(d.testo||'errore').slice(0,120));chiudi();}
}
const stato=()=>{const s=dlg&&dlg.querySelector('.ghst');if(s)s.textContent=cur.n?`✅ ${cur.ok} su ${cur.n} · +${cur.gain} XP`:'';};
function fine(p,t){
 const b=dlg.querySelector('.ghfine');if(!b)return;
 b.hidden=false;b.innerHTML=`<p class="ghris"><b>${p} su ${t}</b> · +${cur.gain} XP</p><div class="row"><button class="btn acc" data-gh="ancora">Rigioca</button><button class="btn" data-gh="esci">Chiudi</button></div>`;
 b.querySelector('[data-gh=ancora]').focus();
}
function chiudi(){if(dlg&&dlg.open)dlg.close();}
function monta(){
 const f=document.createElement('iframe');f.src='gioco/index.html';f.title=cur.a.titolo;f.className='ghfr';
 f.setAttribute('referrerpolicy','no-referrer');
 const box=dlg.querySelector('.ghbox');box.replaceChildren(f);cur.frame=f;
}
// apre il gioco a (attività «html») del pacchetto m
export async function openHtmlGame(m,a){
 if(!dlg){dlg=document.createElement('dialog');dlg.className='ghdlg';dlg.setAttribute('aria-labelledby','gh-t');document.body.appendChild(dlg);
  addEventListener('message',onMsg);
  dlg.addEventListener('close',()=>{if(cur&&cur.frame)cur.frame.remove();cur=null;try{opener&&opener.focus();}catch(e){}});
  dlg.addEventListener('click',e=>{const b=e.target.closest('[data-gh]');if(!b)return;
   if(b.dataset.gh==='esci')chiudi();else if(b.dataset.gh==='ancora'&&cur){Object.assign(cur,{n:0,ok:0,gain:0,finito:false});dlg.querySelector('.ghfine').hidden=true;stato();monta();}});}
 opener=document.activeElement;
 dlg.innerHTML=`<div class="ghtop"><h2 id="gh-t" tabindex="-1">${esc(a.icona||'🕹️')} ${esc(a.titolo)}</h2><span class="ghst small mut" aria-live="polite"></span><button class="btn" data-gh="esci">Esci</button></div>
  <div class="ghbox"><p class="mut">Preparo il gioco…</p></div><div class="ghfine" hidden></div>
  <p class="ghnota small mut">Gioco del pacchetto «${esc(m.titolo)}»: gira isolato, senza rete e senza accesso ai tuoi dati.${(a.stato==='verificato'||a.stato==='corretto')?'':' Contenuti da verificare.'}</p>`;
 dlg.showModal();dlg.querySelector('#gh-t').focus?.();
 cur={m,a,files:null,frame:null,n:0,ok:0,gain:0,finito:false};const mio=cur;
 const files=await pkDati(m.id);
 if(cur!==mio)return;
 if(!files||!files[a.file]){dlg.querySelector('.ghbox').innerHTML='<p class="stoff">📶 Per la prima partita serve la connessione: poi il gioco resta sul telefono.</p>';return;}
 cur.files=files;monta();
}
