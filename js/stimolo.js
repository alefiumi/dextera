/* Stimolo dei giochi (v0.263.0, giochi del percorso LUISS, fase 1; piano in docs/giochi-luiss/piano.md): quello che si guarda mentre si
   risponde (brano, grafico, tabella, formula, schema). È il componente comune della disposizione delle domande di anatomia:
   - computer e tablet in orizzontale (WIDE, la stessa regola della griglia di css/style.css): a sinistra, sulla lavagna (lavagna.js, #lav
     nell'area della figura); a destra, nella scheda, domanda, opzioni e spiegazione;
   - telefono e finestre strette: dentro la scheda, sopra la domanda, nello stesso scorrimento (l'area fissa della figura è troppo bassa).
   stimolo(html, nome) restituisce l'HTML da mettere in cima alla scheda ('' se è andato sulla lavagna); stimolo(null) lo toglie.
   Il gioco che lo usa si ridisegna quando la finestra cambia forma (suCambio). */
import {$} from './util.js';
import {lavagna} from './lavagna.js';
import {esc} from './studia-testo.js';

export const WIDE='(min-width:900px) and (min-aspect-ratio:5/4)';
const mq=typeof matchMedia==='function'?matchMedia(WIDE):null;
export const largo=()=>!!mq&&mq.matches;
let cambio=null;
mq?.addEventListener?.('change',()=>{try{cambio&&cambio();}catch(e){}});
export const suCambio=f=>{cambio=f;};
const LAV0='Grafici e formule';

export function stimolo(html,nome='Da guardare'){
 const lav=$('lav');
 if(html==null){lavagna(null);lav?.setAttribute('aria-label',LAV0);return '';}
 const box=`<section class="stim" aria-label="${esc(nome)}">${html}</section>`;
 if(largo()&&lav){lavagna(box);lav.setAttribute('aria-label',nome);return '';}
 lavagna(null);lav?.setAttribute('aria-label',LAV0);document.body.classList.add('pg');
 return box;
}
// testo in paragrafi (righe vuote o a capo), sempre come testo
export const paragrafi=t=>String(t||'').split(/\n+/).map(s=>s.trim()).filter(Boolean).map(p=>`<p>${esc(p)}</p>`).join('');
