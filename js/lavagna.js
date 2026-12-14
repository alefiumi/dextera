/* Lavagna (v0.160.0, chiesta dall'autore il 14/12/2026): nei corsi che non sono di anatomia (economia, matematica…) il posto della figura
   del corpo mostra il grafico o le formule di ciò che si sta facendo: il grafico della domanda della Palestra, il grafico da esplorare
   con i cursori, la voce aperta dell'atlante dei grafici. Classe «lv» sul body: #fig nascosta, #lav al suo posto (stessa area della griglia).
   lavagna(html) la mostra, lavagna(null) la toglie; lavagnaNodo(n) ci sposta un elemento già disegnato (resta vivo: i cursori lo ridisegnano). */
import {$} from './util.js';
export function lavagna(html){
 const v=$('lav');if(!v)return;
 if(html==null){v.hidden=true;v.replaceChildren();document.body.classList.remove('lv');return;}
 v.innerHTML=`<div class="lavi tex">${html}</div>`;v.hidden=false;document.body.classList.add('lv');document.body.classList.remove('pg');v.scrollTop=0;
}
export function lavagnaNodo(n){lavagna('');$('lav').firstElementChild.append(n);}
export const lavagnaOn=()=>document.body.classList.contains('lv');
