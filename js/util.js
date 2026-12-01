export const $=id=>document.getElementById(id);
export const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
export const pick=a=>a[Math.floor(Math.random()*a.length)];
// avviso in basso per qualche secondo
export function toast(msg,ms=6000){
 const t=document.createElement('div');t.id='toast';t.textContent=msg;
 document.getElementById('toast')?.remove();document.body.appendChild(t);setTimeout(()=>t.remove(),ms);
}
// notifica nella campanella (notifiche.js la riceve): {tipo, gruppo, titolo, testo, link, chiave, loc}. Un evento, così qualsiasi modulo
// la manda senza importare notifiche.js (niente import circolari con account.js)
export const notify=o=>{try{window.dispatchEvent(new CustomEvent('dextera-notifica',{detail:o}));}catch(e){}};

// risposta data in un gioco o in una lezione: musica.js fa il suono giusto/sbagliato (evento, così niente import circolari)
export const ding=ok=>{try{dispatchEvent(new CustomEvent('dextera-risposta',{detail:{ok:!!ok}}));}catch(e){}};
