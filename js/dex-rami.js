/* Diramazioni di DEX (rilascio 2 della sezione DEX del gestionale, v0.173.0; spiegazione in docs/dex/gestionale.md).
   Una diramazione: quando (evento scelto da un elenco fisso + condizioni) → cosa dice DEX (una battuta o un dialogo, ognuna con la sua
   posa, ed eventualmente un pulsante) → quante volte (una sola, una al giorno, sempre). Si scrivono nel gestionale (solo il super
   amministratore), si pubblicano con le battute e arrivano qui con js/dex-battute.js. Niente codice: gli eventi e le condizioni sono
   quelli elencati qui sotto, e chi li usa (path.js, lezione.js) passa il contesto. Le regole del silenzio restano quelle di dex-voce.js:
   le diramazioni non parlano dove DEX tace (esami e prove in corso, DEX in silenzio).
   Questo modulo non tocca il DOM: si prova con node --test (docs/dex/voce.test.mjs). */
import {POSE} from './dex-battute.js';
import {IMG_RE} from './dex-immagini.js';

// evento → nome per il gestionale, segnaposto che l'app sa riempire, condizioni che hanno senso, pulsante ammesso
export const EVENTI=Object.freeze({
 universo:{nome:'Apertura della Galassia (al posto del saluto del giorno)',vars:[],cond:['galassia','sistema'],azione:true},
 pianeta:{nome:'Si apre un pianeta',vars:['nome'],cond:['galassia','sistema','pianeta','nuovo'],azione:true},
 giusta:{nome:'Risposta giusta in una lezione',vars:['nome'],cond:['galassia','sistema','pianeta','satellite','struttura']},
 sbagliata:{nome:'Risposta sbagliata in una lezione',vars:['nome'],cond:['galassia','sistema','pianeta','satellite','struttura']},
 maestria3:{nome:'Una struttura arriva a maestria 3',vars:['nome'],cond:['galassia','sistema','pianeta','satellite','struttura']},
 fine_lezione:{nome:'Fine di una lezione',vars:['nome'],cond:['galassia','sistema','pianeta','satellite']},
 satellite_acceso:{nome:'Si accende un satellite (fine lezione)',vars:['nome'],cond:['galassia','sistema','pianeta','satellite']},
 esame_ok:{nome:'Esame del pianeta superato',vars:['nome'],cond:['galassia','sistema','pianeta']},
 esame_ko:{nome:'Esame del pianeta non superato',vars:['nome'],cond:['galassia','sistema','pianeta']},
 serie:{nome:'Serie di giorni raggiunta (fine lezione)',vars:['n'],cond:['galassia','giorni']}
});
// cosa vuol dire {nome} in ogni evento (per il gestionale)
export const NOME_DI=Object.freeze({pianeta:'il pianeta',giusta:'la struttura della domanda',sbagliata:'la struttura della domanda',maestria3:'la struttura',
 fine_lezione:'il satellite',satellite_acceso:'il satellite',esame_ok:'il pianeta',esame_ko:'il pianeta'});
export const CONDIZIONI=Object.freeze({galassia:'Galassia (percorso)',sistema:'Sistema',pianeta:'Pianeta',satellite:'Satellite',struttura:'Struttura (chiave, es. o.femur)',
 nuovo:'Solo se il pianeta è ancora da iniziare',giorni:'Giorni di serie (esattamente)'});
export const FREQ=Object.freeze({una:'Una volta sola',giorno:'Al massimo una volta al giorno',sempre:'Ogni volta'});
export const AZIONI=Object.freeze({cont:'Continua (prossimo passo)',rip:'Ripasso del giorno',dxpl:'Apri un pianeta'});

const ID=/^[a-z0-9][a-z0-9-]{0,39}$/,TXT=/^[^<>]*$/;
const segn=t=>[...String(t).matchAll(/\{([a-z]+)\}/g)].map(m=>m[1]);
const parole=t=>String(t).trim().split(/\s+/).filter(w=>/[\p{L}\p{N}]/u.test(w)).length;
const mmdd=/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

// perché una diramazione non va (testo per chi scrive), '' se va bene; `misura` controlla anche le 4–16 parole (solo il gestionale)
export function erroreRamo(r,misura=false){
 if(!r||typeof r!=='object')return 'Diramazione non valida.';
 if(!ID.test(r.id||''))return 'Codice non valido.';
 const E=EVENTI[r.evento];if(!E)return 'Scegli quando scatta.';
 if(typeof r.nome!=='string'||!r.nome.trim()||r.nome.length>80||!TXT.test(r.nome))return 'Scrivi un nome (fino a 80 caratteri, niente < >).';
 if(!FREQ[r.freq])return 'Scegli quante volte.';
 const c=r.cond||{};
 for(const [k,v] of Object.entries(c)){
  if(k==='ore'){if(!v||!Number.isInteger(v.da)||!Number.isInteger(v.a)||v.da<0||v.da>23||v.a<1||v.a>24||v.da===v.a)return 'Fascia oraria non valida.';continue;}
  if(k==='date'){if(!v||!mmdd.test(v.da||'')||!mmdd.test(v.a||''))return 'Periodo non valido (giorno e mese).';continue;}
  if(!E.cond.includes(k))return 'La condizione «'+(CONDIZIONI[k]||k)+'» non vale per questo evento.';
  if(k==='nuovo'){if(v!==true)return 'Condizione «nuovo» non valida.';continue;}
  if(k==='giorni'){if(!Number.isInteger(v)||v<1||v>3650)return 'Giorni di serie: un numero da 1 in su.';continue;}
  if(typeof v!=='string'||!v||v.length>120||!/^[A-Za-z0-9._-]+$/.test(v))return 'Condizione «'+(CONDIZIONI[k]||k)+'» non valida.';
 }
 if(!Array.isArray(r.righe)||!r.righe.length||r.righe.length>10)return 'Da 1 a 10 battute.';
 for(const [i,x] of r.righe.entries()){const e=erroreRigaRamo(r.evento,x,misura);if(e)return 'Battuta '+(i+1)+': '+e;}
 if(r.azione!=null){
  const a=r.azione;
  if(!E.azione)return 'Il pulsante vale solo all\'apertura della Galassia o di un pianeta.';
  if(!a||!AZIONI[a.p])return 'Pulsante non valido.';
  if(typeof a.label!=='string'||!a.label.trim()||a.label.length>40||!TXT.test(a.label))return 'Scrivi il testo del pulsante (fino a 40 caratteri).';
  if(a.p==='dxpl'&&(typeof a.id!=='string'||!/^[A-Za-z0-9._-]{1,120}$/.test(a.id)))return 'Scegli il pianeta del pulsante.';
 }
 return '';
}

// una battuta di una diramazione ('' se va bene)
export function erroreRigaRamo(evento,x,misura=false){
 const E=EVENTI[evento],t=x&&typeof x.t==='string'?x.t.trim():'';
 if(!t)return 'vuota.';
 if(t.length>200)return 'più di 200 caratteri.';
 if(!TXT.test(t))return 'niente < e >.';
 const ign=segn(t).filter(v=>!(E?E.vars:[]).includes(v));
 if(ign.length)return 'segnaposto sconosciuto {'+ign[0]+'}. '+(E&&E.vars.length?'Qui vale '+E.vars.map(v=>'{'+v+'}').join(' '):'Qui non ne valgono')+'.';
 if(/[{}]/.test(t.replace(/\{[a-z]+\}/g,'')))return 'le { } servono solo per i segnaposto.';
 if(!POSE.includes(x.p))return 'scegli la posa.';
 if(x.img!=null){const g=x.img;   // v0.174.0: immagine o animazione caricata (la posa resta come riserva)
  if(typeof g!=='object'||!Array.isArray(g.f)||!g.f.length||g.f.length>12||!g.f.every(f=>typeof f==='string'&&IMG_RE.test(f)))return 'immagine non valida (da 1 a 12 file).';
  if(!Number.isInteger(g.ms)||g.ms<60||g.ms>2000)return 'durata di ogni immagine tra 60 e 2000 ms.';
  if(!Number.isInteger(g.giri)||g.giri<0||g.giri>20)return 'ripetizioni tra 0 (sempre) e 20.';}
 if(misura){const n=parole(t);if(n<4||n>16)return n+(n===1?' parola':' parole')+', la misura è 4–16.';}
 return '';
}

// le condizioni di una diramazione valgono in questo contesto? ctx: {galassia, sistema, pianeta, satellite, struttura, nuovo, giorni}
const mdd=d=>String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
export function vale(r,ctx={},now=new Date()){
 for(const [k,v] of Object.entries(r.cond||{})){
  if(k==='ore'){const h=now.getHours();if(v.da<v.a?!(h>=v.da&&h<v.a):!(h>=v.da||h<v.a))return false;continue;}
  if(k==='date'){const d=mdd(now);if(v.da<=v.a?!(d>=v.da&&d<=v.a):!(d>=v.da||d<=v.a))return false;continue;}
  if(k==='nuovo'){if(!ctx.nuovo)return false;continue;}
  if(ctx[k]!==v)return false;
 }
 return true;
}

/* ---------- quante volte: ricordato sul telefono (dextera-dex-rami-visti: {id: giorno}) ---------- */
const KEY='dextera-dex-rami-visti';
const leggi=()=>{try{const v=JSON.parse(localStorage.getItem(KEY)||'{}');return v&&typeof v==='object'?v:{};}catch(e){return {};}};
const oggiDi=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
export function puoDire(r,now=new Date(),visti=leggi()){
 const v=visti[r.id];if(!v)return true;
 return r.freq==='sempre'||r.freq==='giorno'&&v!==oggiDi(now);
}
export function segnaRamo(r,now=new Date()){try{const v=leggi();v[r.id]=oggiDi(now);localStorage.setItem(KEY,JSON.stringify(v));}catch(e){}}

// la prima diramazione attiva e valida per l'evento, in ordine di elenco; null se nessuna
export function trovaRamo(rami,evento,ctx={},now=new Date(),visti=leggi()){
 if(!Array.isArray(rami))return null;
 for(const r of rami)if(r&&r.attivo!==false&&r.evento===evento&&!erroreRamo(r)&&vale(r,ctx,now)&&puoDire(r,now,visti))return r;
 return null;
}
// battute con i segnaposto riempiti, pronte per il fumetto
export const passiDi=(r,vars={})=>r.righe.map(x=>({posa:x.p,...(x.img?{img:x.img}:{}),testo:x.t.trim().replace(/\{(\w+)\}/g,(_,k)=>vars[k]!=null?String(vars[k]):'')}));
