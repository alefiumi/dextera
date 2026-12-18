/* Frequenza del corso (v0.234.0, Corso Standard ABA fase 10; docs/corso-standard-aba/piano-codice.md). Senza dipendenze: la usano il Profilo
   dell'app (js/progress.js) e le proposte di attestato del gestionale (admin/documenti.js).
   Frequenza = «Leggi e guarda» visti sui satelliti con le schede già aperti per la persona (regola della fase 4: il passo 1 e «Leggi e guarda»
   si aprono passo1_giorni prima della lezione dal vivo della classe; senza classe della galassia, da docente o con la lezione non ancora nel
   calendario sono aperti); un sistema a pagamento non sbloccato non conta. Soglia per l'attestato: regole → frequenza.soglia (0,8). */

// sats: [{id, apre}] con apre = quando si apre «Leggi e guarda» (ms; 0 o null = già aperto); visti: Set degli id visti
export function frequenza(sats,visti,ora=Date.now()){
 const aperti=sats.filter(s=>!(s.apre>ora)),v=aperti.filter(s=>visti.has(s.id)).length;
 return {aperti:aperti.length,visti:v,tutti:sats.length,pct:aperti.length?Math.round(v/aperti.length*100):null,
  prossima:sats.filter(s=>s.apre>ora).reduce((m,s)=>Math.min(m,s.apre),Infinity)};
}
export const soglia=R=>{const s=+R?.frequenza?.soglia;return Number.isFinite(s)&&s>0&&s<=1?s:0.8;};
// articolo davanti a una percentuale: «l'80%», «l'11%», «il 70%»
export const art=n=>{const s=String(n);return /^8/.test(s)||s==='1'||s==='11'?"l'":'il ';};
export const passa=(f,R)=>f.pct!==null&&f.pct>=Math.round(soglia(R)*100);

/* apertura di «Leggi e guarda» della lezione n per uno studente (gestionale): lezioni = [{numero, inizio, aperto_dal}] delle classi della
   galassia in cui è studente; docente = docente in una classe della galassia. 0 = nessun blocco, Infinity = lezione senza data. */
export function apreLezione(n,lezioni,docente,giorni=2){
 if(!n||docente)return 0;
 let best=null;
 for(const l of lezioni||[]){if(+l.numero!==+n)continue;
  const i=l.inizio?Date.parse(l.inizio):NaN,ad=l.aperto_dal?Date.parse(l.aperto_dal):NaN;
  let p=Number.isFinite(i)?i-giorni*864e5:Infinity;if(Number.isFinite(ad))p=Math.min(p,ad);
  best=best===null?p:Math.min(best,p);}
 return best===null?0:best;
}
