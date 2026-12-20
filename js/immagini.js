/* v0.274.0 «Capire prima di memorizzare», fase 3 (docs/capire-memorizzare/piano.md): l'immagine dello studente per un «dato da ricordare».
   Testo personale (al massimo 500 caratteri) legato alla voce (id del quesito o della struttura). Sta sul dispositivo in S.imm
   {voce: {t: testo ('' = cancellata, da togliere anche dal server), at: ISO della modifica, s: 1 se già sul server}}, così funziona offline,
   e va nella tabella dextera_immagini con la sincronizzazione (account.js → syncImmagini). La vede solo lo studente (RLS sul suo user_id);
   non va mai nel registro delle risposte (che lo staff dell'ente può leggere). Nessun XP. Le funzioni di stato non toccano il DOM. */

/** Lunghezza massima di un'immagine (uguale al controllo della tabella). */
export const IMM_MAX=500;
/** File SQL che crea la tabella (per gli avvisi). */
export const IMMAGINI_SQL='supabase/migrations/20270303110000_dextera_immagini.sql';
const VOCE=/^[a-z0-9][A-Za-z0-9:._-]{1,159}$/;

/**
 * @param {Object} S stato dell'app. @param {string} voce id della voce.
 * @returns {string} l'immagine della voce ('' se non c'è).
 */
export const immagine=(S,voce)=>{const x=S&&S.imm&&S.imm[voce];return x&&x.t?x.t:'';};

/**
 * Scrive (o cancella, con testo vuoto) l'immagine di una voce. Effetti: S.imm[voce] = {t, at, s:0} (da salvare con save() e inviare con
 * la sincronizzazione). Invariante: il testo è ripulito e lungo al massimo IMM_MAX.
 * @param {Object} S stato dell'app. @param {string} voce id della voce (q.… o struttura). @param {string} testo testo dello studente.
 * @param {number} [ora] millisecondi (per le prove).
 * @returns {boolean} false se la voce non è valida o non cambia niente.
 */
export function scriviImmagine(S,voce,testo,ora=Date.now()){
 if(!S||!VOCE.test(String(voce||'')))return false;
 const t=String(testo??'').replace(/\r/g,'').trim().slice(0,IMM_MAX),M=S.imm||(S.imm={}),old=M[voce];
 if((old?old.t:'')===t)return false;
 if(!t&&!old)return false;
 M[voce]={t,at:new Date(ora).toISOString(),s:0};return true;
}

/**
 * Unisce le righe del server con la copia del dispositivo: vince la modifica più recente; una voce del dispositivo già inviata e
 * sparita dal server (cancellata su un altro dispositivo) si toglie. Non tocca il DOM.
 * @param {Object} S stato dell'app. @param {Array<{voce:string,testo:string,aggiornata_il:string}>} righe righe di dextera_immagini.
 * @returns {boolean} true se S.imm è cambiato.
 */
export function unisciImmagini(S,righe){
 const M=S.imm||(S.imm={}),srv=new Map((righe||[]).filter(r=>r&&VOCE.test(r.voce||'')).map(r=>[r.voce,r]));let ch=false;
 for(const [v,r] of srv){const l=M[v];
  if(!l||(l.s&&l.t!==r.testo)||(!l.s&&String(r.aggiornata_il)>String(l.at))){M[v]={t:r.testo,at:r.aggiornata_il,s:1};ch=true;}
  else if(!l.s&&l.t===r.testo){l.s=1;ch=true;}}
 for(const v of Object.keys(M))if(M[v].s&&!srv.has(v)){delete M[v];ch=true;}
 return ch;
}

/**
 * Sincronizza S.imm con dextera_immagini. Con full legge prima tutte le proprie righe (unisciImmagini). Poi invia le voci non ancora
 * inviate: testo → upsert, vuoto → delete; le segna inviate (le cancellate spariscono da S.imm). Effetti: chiamate a Supabase sulla tabella
 * dextera_immagini (solo le righe dell'utente, RLS), scrittura di S (il chiamante salva).
 * @param {Object} sb client Supabase. @param {string} uid id dell'utente. @param {Object} S stato. @param {boolean} full lettura completa.
 * @returns {Promise<boolean>} true se S.imm è cambiato.
 * @throws l'errore di Supabase (per esempio la tabella che manca: il chiamante lo ignora e le immagini restano sul dispositivo).
 */
export async function syncImmagini(sb,uid,S,full){
 let ch=false;
 if(full){const {data,error}=await sb.from('dextera_immagini').select('voce,testo,aggiornata_il').eq('user_id',uid).limit(5000);if(error)throw error;ch=unisciImmagini(S,data)||ch;}
 const M=S.imm||{},da=Object.entries(M).filter(([v,x])=>x&&!x.s&&VOCE.test(v));
 const su=da.filter(([,x])=>x.t),giu=da.filter(([,x])=>!x.t);
 for(let i=0;i<su.length;i+=200){const part=su.slice(i,i+200);
  const {error}=await sb.from('dextera_immagini').upsert(part.map(([voce,x])=>({user_id:uid,voce,testo:x.t,aggiornata_il:x.at})),{onConflict:'user_id,voce'});
  if(error)throw error;for(const [,x] of part)x.s=1;ch=true;}
 if(giu.length){const {error}=await sb.from('dextera_immagini').delete().eq('user_id',uid).in('voce',giu.map(([v])=>v));if(error)throw error;
  for(const [v] of giu)delete M[v];ch=true;}
 return ch;
}
