/* Sblocco dei satelliti «dopo il satellite precedente» (Livello 1 senza docente, fase di codice 1; docs/senza-docente/piano.md).
   Logica senza DOM né import: la usano js/percorso.js e le prove (tests/unit/sblocco.test.mjs). */

/**
 * Satellite che tiene chiuso `id` con lo sblocco per avanzamento: il satellite subito prima nell'ordine del sistema, se non è acceso.
 * Invariante: il primo satellite di un sistema è sempre aperto; un satellite che non è nell'elenco (ospite) non è mai chiuso.
 * @param {object[]} ordine satelliti del sistema in ordine (pianeti, poi satelliti), ognuno con `id`
 * @param {string} id satellite da controllare
 * @param {(s:object)=>boolean} acceso true se il satellite è acceso (tutti i passi fatti)
 * @returns {object|null} il satellite precedente non acceso, oppure null (aperto)
 */
export function satPrimaDi(ordine,id,acceso){
 const i=(ordine||[]).findIndex(s=>s&&s.id===id);
 if(i<=0)return null;
 const p=ordine[i-1];
 return acceso(p)?null:p;
}

/**
 * Prova della galassia con «lezione» N per lo sblocco per avanzamento: si apre quando sono accesi tutti i satelliti con lezione ≤ N.
 * @param {object[]} sats satelliti della galassia con `lezione` (numero o assente)
 * @param {number} n numero della lezione della prova
 * @param {(s:object)=>boolean} acceso
 * @returns {boolean} true se la prova è aperta (sempre, se n non è un numero positivo)
 */
export function provaApertaAv(sats,n,acceso){
 if(!(+n>0))return true;
 return (sats||[]).filter(s=>+s?.lezione>0&&+s.lezione<=+n).every(acceso);
}

/**
 * Regola effettiva per una galassia a partire da più fonti (stessa regola di private.regole_corso nel file SQL
 * 20270303090000_dextera_sblocco_offerta.sql): 'data' se almeno una fonte dice 'data', frequenza se almeno una la chiede.
 * @param {{sblocco:'data'|'avanzamento', frequenza:boolean}[]} fonti
 * @returns {{sblocco:'data'|'avanzamento', frequenza:boolean}|null} null senza fonti
 */
export function combina(fonti){
 const L=(fonti||[]).filter(Boolean);if(!L.length)return null;
 return {sblocco:L.some(f=>f.sblocco!=='avanzamento')?'data':'avanzamento',frequenza:L.some(f=>f.frequenza!==false)};
}
