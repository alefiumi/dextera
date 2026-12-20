/* v0.274.0 «Capire prima di memorizzare», fase 1 (docs/capire-memorizzare/piano.md): «Prova a ricostruirlo a mente».
   Prima di mostrare le risposte di un quesito o il testo di una scheda l'app chiede di provare a ricordare; dopo la soluzione lo studente
   dice da sé se ci era riuscito (Sì · In parte · No). La conferma non dà XP, non cambia la maestria né il ripasso: resta solo l'ultima
   autovalutazione per voce sul dispositivo (S.mente) e ogni conferma va nel registro (eventi.js). Senza dipendenze dal DOM né dall'app,
   così le regole si provano in Node (tests/unit/mente.test.mjs). */

/** Le tre risposte dell'autovalutazione, nell'ordine dei pulsanti. */
export const ESITI=[{k:'si',t:'Sì'},{k:'parte',t:'In parte'},{k:'no',t:'No'}];
/** Voci ricordate in S.mente: oltre, si tolgono le più vecchie. */
export const MENTE_MAX=3000;
const ON={ripasso:1,lezioni:1,schede:1};
// tipi di lezione dove «dove ha senso» vale il passo a mente (mai prove intere, esame, sfide, «Lo so già»)
const LEZ=new Set(['lezione','quiz','palestra']);

/**
 * Interruttori della funzione da regole.json → ricostruisci (1 acceso, 0 spento; modificabili da «Regole e badge»).
 * @param {Object} [R] regole applicate (P.R()); senza la sezione tutto acceso.
 * @returns {{ripasso:boolean, lezioni:boolean, schede:boolean}}
 */
export function interruttori(R){const r={...ON,...((R&&R.ricostruisci)||{})};return {ripasso:!!+r.ripasso,lezioni:!!+r.lezioni,schede:!!+r.schede};}

/**
 * Dice se prima di questa domanda va chiesto di ricostruire la risposta a mente. Invariante: solo quesiti mostrati a scelta (le
 * strutture con tocco o nome sono già un richiamo attivo), mai con il cronometro, mai nei pacchetti né in «Leggi il grafico».
 * @param {Object} c
 * @param {string} c.kind tipo della lezione (ripasso, lezione, quiz, palestra, esame, prova, sfida…).
 * @param {string} c.tipo tipo della domanda (scelta, nome, tocco, pres).
 * @param {boolean} c.quesito true se la voce è un quesito (P.isQ).
 * @param {number} [c.maestria] maestria attuale della voce (0–3): nelle lezioni si chiede solo da 1 (voce già vista).
 * @param {boolean} [c.tempo] true se la domanda è a tempo.
 * @param {boolean} [c.pacchetto] true nei quiz dei pacchetti e in «Leggi il grafico».
 * @param {Object} [c.R] regole (per gli interruttori).
 * @returns {boolean}
 */
export function chiediMente(c){
 if(!c||c.tipo!=='scelta'||!c.quesito||c.tempo||c.pacchetto)return false;
 const on=interruttori(c.R);
 if(c.kind==='ripasso')return on.ripasso;
 if(LEZ.has(c.kind))return on.lezioni&&(c.maestria|0)>=1;
 return false;
}

/**
 * Salva l'ultima autovalutazione di una voce. Effetti: scrive in stato.mente (da salvare con save()); oltre MENTE_MAX voci toglie le più
 * vecchie. Non tocca XP, maestria né ripasso.
 * @param {Object} stato lo stato dell'app (S).
 * @param {string} chiave chiave della voce (chiave della maestria, o «<satellite>#<n>» per una scheda), al massimo 160 caratteri.
 * @param {'si'|'parte'|'no'} esito
 * @param {number} [ora] millisecondi (per le prove).
 * @returns {boolean} false se la chiave o l'esito non sono validi.
 */
export function segnaMente(stato,chiave,esito,ora=Date.now()){
 if(!stato||typeof chiave!=='string'||!chiave||chiave.length>160||!ESITI.some(e=>e.k===esito))return false;
 const M=stato.mente||(stato.mente={});M[chiave]={e:esito,t:new Date(ora).toISOString()};
 const ks=Object.keys(M);if(ks.length>MENTE_MAX)ks.sort((a,b)=>String(M[a].t).localeCompare(String(M[b].t))).slice(0,ks.length-MENTE_MAX).forEach(k=>delete M[k]);
 return true;
}

/**
 * HTML dei tre pulsanti «A mente ci eri arrivato?».
 * @param {string} attr attributo dei pulsanti (data-l nelle lezioni, data-c nel carosello); valore «mau», scelta in data-k.
 * @param {string|null} scelto esito già scelto (pulsante premuto) o null.
 * @param {string} [domanda] testo della domanda.
 * @returns {string}
 */
export function autoHtml(attr,scelto,domanda='A mente ci eri arrivato?'){
 return `<fieldset class="mau"><legend>🧠 ${domanda}</legend><div class="maub">${ESITI.map(e=>`<button type="button" class="btn alt${scelto===e.k?' on':''}" ${attr}="mau" data-k="${e.k}" aria-pressed="${scelto===e.k}">${e.t}</button>`).join('')}</div>
  ${scelto?`<p class="small mut" role="status">${scelto==='si'?'Bene: il richiamo a mente è quello che fissa il ricordo.':scelto==='parte'?'Va bene così: la prossima volta prova a ricostruire anche il resto prima di guardare.':'Nessun problema: rileggi la soluzione e riprova a dirla a mente, a libro chiuso.'} Non dà XP.</p>`:'<p class="small mut">Rispondi tu, onestamente: non dà XP.</p>'}</fieldset>`;
}
