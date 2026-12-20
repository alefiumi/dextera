/* v0.277.0 Livello 1 senza docente, fase di codice 5 (docs/senza-docente/promemoria.md): giorni e ora di studio scelti dallo studente.
   Sta sul dispositivo in S.ritmo {giorni: [1..7], ora: 'HH:MM'|null, salta: 0|1, at: ISO della modifica, s: 1 se già sul server}, così
   funziona offline, e va nella tabella dextera_ritmo con la sincronizzazione (account.js → syncRitmo; vince la modifica più recente).
   Senza il file SQL la scelta resta sul dispositivo, senza avvisi. Lo vede solo lo studente (RLS). Nessun XP. Le funzioni non toccano il DOM. */
import {normaScelta} from './ritmo-logica.js';

/** File SQL che crea la tabella. */
export const RITMO_SQL='supabase/migrations/20270304090000_dextera_ritmo.sql';

/**
 * Salva giorni e ora scelti (o «Non ora» con salta). Effetti: S.ritmo = {giorni, ora, salta, at, s:0} (il chiamante salva con save()).
 * @param {Object} S stato dell'app. @param {{giorni:number[], ora:string|null}} x scelta. @param {boolean} [salta] «Non ora».
 * @param {number} [ora] millisecondi (per le prove).
 * @returns {Object} la scelta salvata
 */
export function scegliRitmo(S,x,salta=false,ora=Date.now()){
 const n=normaScelta(x||{});
 S.ritmo={giorni:salta?[]:n.giorni,ora:salta?null:n.ora,salta:salta?1:0,at:new Date(ora).toISOString(),s:0};
 return S.ritmo;
}

/**
 * Unisce la riga del server con la copia del dispositivo: vince la modifica più recente. Non tocca il DOM.
 * @param {Object} S stato dell'app. @param {{giorni:number[], ora:string|null, saltato:boolean, aggiornato_il:string}|null} r riga.
 * @returns {boolean} true se S.ritmo è cambiato
 */
export function unisciRitmo(S,r){
 if(!r)return false;
 const l=S.ritmo;
 if(l&&!l.s&&String(l.at)>=String(r.aggiornato_il))return false;
 if(l&&l.s&&String(l.at)===String(r.aggiornato_il))return false;
 const n=normaScelta(r);S.ritmo={giorni:n.giorni,ora:n.ora,salta:r.saltato?1:0,at:r.aggiornato_il,s:1};return true;
}

/**
 * Sincronizza S.ritmo con dextera_ritmo. Con full legge prima la propria riga (unisciRitmo); poi, se la copia non è ancora inviata, la
 * scrive (upsert). Effetti: chiamate a Supabase sulla tabella dextera_ritmo (solo la riga dell'utente, RLS), scrittura di S.
 * @param {Object} sb client Supabase. @param {string} uid id dell'utente. @param {Object} S stato. @param {boolean} full lettura completa.
 * @returns {Promise<boolean>} true se S.ritmo è cambiato
 * @throws l'errore di Supabase (per esempio la tabella che manca: il chiamante lo ignora)
 */
export async function syncRitmo(sb,uid,S,full){
 let ch=false;
 if(full){const {data,error}=await sb.from('dextera_ritmo').select('giorni,ora,saltato,aggiornato_il').eq('user_id',uid).maybeSingle();if(error)throw error;ch=unisciRitmo(S,data)||ch;}
 const l=S.ritmo;
 if(l&&!l.s){
  const {error}=await sb.from('dextera_ritmo').upsert({user_id:uid,giorni:l.giorni||[],ora:l.ora||null,saltato:!!l.salta,aggiornato_il:l.at},{onConflict:'user_id'});
  if(error)throw error;l.s=1;ch=true;
 }
 return ch;
}
