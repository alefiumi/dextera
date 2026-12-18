/* Domande senza risposta giusta (v0.241.0, fase G5 di docs/corso-standard-aba/piano-gamification-tracciamento.md): scala Likert 1–5 con le
   etichette agli estremi ({k:'likert', d, min, max}) e risposta aperta ({k:'aperta', d}, al massimo 300 caratteri). Le usano il carosello
   di «Leggi e guarda» (dopo un video o come scheda a sé) e i reel; la scelta multipla resta {d, o, x} (la prima opzione è la giusta).
   Ogni risposta va nel registro (chi apre la scheda chiama traccia()); niente XP: non c'è una risposta giusta. */
import {esc} from './studia-testo.js';
export const MAX_APERTA=300;
export const tipoD=d=>!d||typeof d!=='object'?null:(d.k==='likert'||d.k==='aperta')&&typeof d.d==='string'&&d.d.trim()?d.k:Array.isArray(d.o)&&d.o.length>1?'scelta':null;
// markup della domanda; att = attributi in più sui comandi (es. 'data-i="3"' nei reel); pre = attributo dei comandi ('data-c' o 'data-r')
export function sondHtml(d,ans,pre,att=''){
 const fatto=ans!==null&&ans!==undefined;
 if(d.k==='likert'){
  return `<fieldset class="carlk"><legend class="sr">${esc(d.d)}: da 1 (${esc(d.min||'per niente')}) a 5 (${esc(d.max||'moltissimo')})</legend>
   <div class="carlkr">${[1,2,3,4,5].map(n=>`<button type="button" class="btn alt carlkb${ans===n?' sel':''}" ${pre}="lk" data-k="${n}" ${att} aria-pressed="${ans===n}"${fatto?' disabled':''}>${n}</button>`).join('')}</div>
   <div class="carlke" aria-hidden="true"><span>${esc(d.min||'per niente')}</span><span>${esc(d.max||'moltissimo')}</span></div></fieldset>
   <div class="carqf" role="status">${fatto?'<p class="carqe ok"><b>Grazie:</b> risposta salvata.</p>':''}</div>`;}
 if(d.k==='aperta'){
  const id='op'+Math.random().toString(36).slice(2,8);
  return fatto?`<blockquote class="carop">${esc(ans)}</blockquote><div class="carqf" role="status"><p class="carqe ok"><b>Grazie:</b> risposta salvata.</p></div>`
   :`<label class="sr" for="${id}">${esc(d.d)}</label><textarea id="${id}" class="carta" rows="4" maxlength="${MAX_APERTA}" placeholder="Scrivi qui (al massimo ${MAX_APERTA} caratteri)"></textarea>
    <div class="row"><button type="button" class="btn" ${pre}="op" ${att}>Invia la risposta</button></div><div class="carqf" role="status"></div>`;}
 return '';
}
// risultato per il registro
export function risultatoS(d,ans,ms){
 if(d.k==='likert')return {tipo:'likert',domanda:String(d.d).slice(0,300),likert:ans,risposta:String(ans),min:d.min||null,max:d.max||null,ms};
 return {tipo:'aperta',domanda:String(d.d).slice(0,300),testo:String(ans).slice(0,MAX_APERTA),ms};
}
