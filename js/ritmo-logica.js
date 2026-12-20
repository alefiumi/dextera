/* Giorni e ora di studio, promemoria e ritmo consigliato (Livello 1 senza docente, fase di codice 5; docs/senza-docente/promemoria.md).
   Logica senza DOM né import: la usano js/ritmo.js, js/notifiche.js, js/path.js e le prove (tests/unit/ritmo.test.mjs).
   Giorni della settimana come numeri 1–7 (1 = lunedì, 7 = domenica, come ISO 8601); ore come 'HH:MM' nell'ora locale del dispositivo. */

/** Nomi brevi dei giorni, indice 1–7. */
export const GIORNI=['','lun','mar','mer','gio','ven','sab','dom'];
/** Nomi interi dei giorni, indice 1–7. */
export const GIORNI_N=['','lunedì','martedì','mercoledì','giovedì','venerdì','sabato','domenica'];
const ORA=/^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * @param {Date} d data
 * @returns {number} giorno della settimana 1–7 (lunedì = 1)
 */
export const giornoSett=d=>((d.getDay()+6)%7)+1;
/**
 * @param {Date} d data
 * @returns {string} AAAA-MM-GG nell'ora locale
 */
export const isoGiorno=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');

/**
 * Pulisce una scelta (stessa regola del trigger di 20270304090000_dextera_ritmo.sql): giorni interi 1–7 senza doppioni e in ordine,
 * ora 'HH:MM' valida o null. Invariante: non lancia mai.
 * @param {{giorni?:any, ora?:any}|null} x scelta grezza
 * @returns {{giorni:number[], ora:string|null}}
 */
export function normaScelta(x){
 const g=[...new Set((Array.isArray(x?.giorni)?x.giorni:[]).map(Number).filter(n=>Number.isInteger(n)&&n>=1&&n<=7))].sort((a,b)=>a-b);
 const o=typeof x?.ora==='string'&&ORA.test(x.ora)?x.ora:null;
 return {giorni:g,ora:o};
}

/**
 * @param {{giorni:number[], ora:string|null, salta?:number}|null} s scelta
 * @returns {boolean} true se ci sono giorni e ora e la persona non ha scelto «Non ora»
 */
export const attiva=s=>!!s&&!s.salta&&normaScelta(s).giorni.length>0&&!!normaScelta(s).ora;

/**
 * Prossimo promemoria da adesso in poi (compreso adesso se è proprio l'ora): il primo giorno scelto, all'ora scelta.
 * @param {{giorni:number[], ora:string}} s scelta
 * @param {Date} [ora] adesso
 * @returns {Date|null} null se la scelta non è attiva
 */
export function prossimoPromemoria(s,ora=new Date()){
 if(!attiva(s))return null;
 const {giorni,ora:o}=normaScelta(s),[h,m]=o.split(':').map(Number);
 for(let i=0;i<8;i++){
  const d=new Date(ora.getFullYear(),ora.getMonth(),ora.getDate()+i,h,m,0,0);
  if(giorni.includes(giornoSett(d))&&d>=new Date(ora.getTime()-ora.getSeconds()*1e3-ora.getMilliseconds()))return d;
 }
 return null;
}

/**
 * @param {{giorni:number[], ora:string}} s scelta
 * @param {Date} [ora] adesso
 * @returns {string|null} AAAA-MM-GG di oggi se oggi è un giorno scelto e l'ora è passata; altrimenti null
 */
export function promemoriaDovuto(s,ora=new Date()){
 if(!attiva(s))return null;
 const {giorni,ora:o}=normaScelta(s),[h,m]=o.split(':').map(Number);
 if(!giorni.includes(giornoSett(ora)))return null;
 return ora.getHours()*60+ora.getMinutes()>=h*60+m?isoGiorno(ora):null;
}

/**
 * @param {Date} [d] un giorno
 * @returns {Date} il lunedì della sua settimana a mezzanotte (ora locale)
 */
export function inizioSettimana(d=new Date()){return new Date(d.getFullYear(),d.getMonth(),d.getDate()-(giornoSett(d)-1));}

/**
 * Quante date cadono nella settimana di `ora` (da lunedì alle 0:00, ora locale; mai nel futuro).
 * @param {(string|null|undefined)[]} date date ISO (per esempio fatto_il dei satelliti accesi)
 * @param {Date} [ora] adesso
 * @returns {number}
 */
export function contaSettimana(date,ora=new Date()){
 const a=inizioSettimana(ora).getTime(),b=a+7*864e5;
 return (date||[]).filter(x=>{const t=Date.parse(x||'');return Number.isFinite(t)&&t>=a&&t<b;}).length;
}

/**
 * @param {{giorni:number[], ora:string}} s scelta
 * @returns {string} per esempio «lun, mer e ven alle 18:30» ('' se non attiva)
 */
export function sceltaTesto(s){
 if(!attiva(s))return '';
 const {giorni,ora:o}=normaScelta(s);
 const n=giorni.length===7?'tutti i giorni':giorni.length===1?(giorni[0]===7?'la ':'il ')+GIORNI_N[giorni[0]]:
  giorni.slice(0,-1).map(g=>GIORNI[g]).join(', ')+' e '+GIORNI[giorni.at(-1)];
 return `${n} alle ${o}`;
}
