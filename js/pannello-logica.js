/* Logica del pannello delle galassie senza DOM né import (v0.270.0, docs/pannello-negozio/piano.md): la usa js/pannello.js e la provano
   i test in tests/unit/pannello.test.mjs. */

/** Voci della vetrina corta nel pannello. */
export const VETRINA_MAX=3;

/**
 * Che cosa mostra il pannello.
 * @param {{id:string,nome:string,ok:boolean}[]} cat galassie offerte (percorsiCat: ok = i contenuti ci sono sul dispositivo)
 * @param {string} curId galassia aperta
 * @param {boolean} rete c'è la rete
 * @param {number} nVetrina quante galassie ci sono in vetrina
 * @param {boolean} vetrinaNascosta il negozio dove ci si trova nasconde la vetrina del pannello
 * @returns {{cur:object|null,altre:{x:object,attiva:boolean,stato:string}[],vetrina:{mostra:number,tutto:boolean}}}
 */
export function vociPannello(cat,curId,rete,nVetrina,vetrinaNascosta){
 const L=Array.isArray(cat)?cat:[];
 const altre=L.filter(x=>x.id!==curId).map(x=>({x,attiva:!!x.ok,stato:x.ok?'':rete?'in arrivo':'serve la rete'}));
 const n=vetrinaNascosta?0:Math.max(0,nVetrina|0);
 return {cur:L.find(x=>x.id===curId)||null,altre,vetrina:{mostra:Math.min(n,VETRINA_MAX),tutto:n>0}};
}
