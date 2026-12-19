/* Logica del negozio senza DOM né import (v0.271.0, docs/pannello-negozio/piano.md): sezioni e vetrina «in evidenza».
   La usano js/negozio.js e js/vetrina.js; prove in tests/unit/negozio.test.mjs. */

/** Sezioni fisse del negozio, nell'ordine in cui si vedono. */
export const SEZIONI=[
 {id:'corsi',nome:'Corsi',ic:'🎓',sotto:'Galassie e sistemi aggiuntivi'},
 {id:'pacchetti',nome:'Pacchetti di giochi',ic:'🎮',sotto:'Giochi ed esercizi in più'},
 {id:'materiali',nome:'Materiali',ic:'📚',sotto:'Dispense e materiali di studio'},
 {id:'altro',nome:'Altro',ic:'🛍',sotto:''}];
const IDS=SEZIONI.map(s=>s.id);

/**
 * Sezioni da mostrare: quelle con almeno una voce e non nascoste dal gestionale.
 * @param {{tipo:string}[]} prodotti prodotti del negozio (il tipo lo calcola il server)
 * @param {string[]} nascoste sezioni nascoste per questo negozio
 * @param {object[]} [galassie] galassie in vetrina senza un prodotto del negozio: vanno in Corsi
 * @returns {{id:string,nome:string,ic:string,sotto:string,prodotti:object[],galassie:object[]}[]}
 */
export function sezioniNegozio(prodotti,nascoste,galassie){
 const P=Array.isArray(prodotti)?prodotti:[],N=new Set(Array.isArray(nascoste)?nascoste:[]);
 return SEZIONI.filter(s=>!N.has(s.id)).map(s=>({...s,prodotti:P.filter(p=>(IDS.includes(p.tipo)?p.tipo:'altro')===s.id),galassie:s.id==='corsi'?(galassie||[]):[]}))
  .filter(s=>s.prodotti.length||s.galassie.length);
}

/**
 * Prodotti in evidenza (vetrina del pannello), nell'ordine scelto nel gestionale.
 * @param {{evidenza:number|null,tipo:string}[]} prodotti
 * @param {number} n quanti al massimo
 * @param {string[]} [nascoste] sezioni nascoste: i loro prodotti non vanno in vetrina
 * @returns {object[]}
 */
export function inEvidenza(prodotti,n,nascoste){
 const N=new Set(Array.isArray(nascoste)?nascoste:[]);
 return (Array.isArray(prodotti)?prodotti:[]).filter(p=>p.evidenza>=1&&!N.has(IDS.includes(p.tipo)?p.tipo:'altro')).sort((a,b)=>a.evidenza-b.evidenza).slice(0,n);
}

/**
 * Galassie della vetrina che non sono già vendute da un prodotto del negozio (stessa offerta).
 * @param {{id:string}[]} galassie voci di vetrinaCat()
 * @param {{offerte:{id:string,percorso:string|null}[]}[]} prodotti
 * @returns {object[]}
 */
export function galassieSenzaProdotto(galassie,prodotti){
 const pv=new Set((prodotti||[]).flatMap(p=>(p.offerte||[]).map(o=>o.percorso).filter(Boolean)));
 return (galassie||[]).filter(g=>!pv.has(g.id));
}
