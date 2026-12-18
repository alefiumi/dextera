/* Sistemi a pagamento a parte dentro una galassia (v0.226.0, Corso Standard ABA fase 2; docs/corso-standard-aba/piano-codice.md;
   file supabase/migrations/20270209090000_dextera_corsi_prodotto.sql).
   La voce del catalogo di una galassia può avere «corsi_a_pagamento» (es. aba-test-docente: ["aba-metodo"], il Livello 1): quei sistemi si
   vedono con il lucchetto finché la persona non ha un accesso valido a un prodotto che li sblocca (products.corsi o products.corso).
   Il server dice quali sistemi sono sbloccati (dextera_miei_corsi_sbloccati: {tutti, corsi, offerte}): «tutti» = staff di Dextera o di un
   ente (vede tutto); «offerte» = le offerte aperte che li vendono (per «Acquista» o «Chiedi l'iscrizione»).
   Senza il file SQL (funzione che manca) nessun sistema è chiuso: l'app si comporta come la 0.225.0. Senza account i sistemi a pagamento
   restano chiusi. Copia sul telefono in «dextera-sblocchi» (per l'offline), legata all'account.
   Non importa niente da percorso.js (percorso.js usa corsoSbloccato): il ridisegno passa da setSblocchiRedraw. */
import {account as A,online} from './account.js';

const KEY='dextera-sblocchi';
const missing=e=>e&&(e.code==='PGRST202'||e.code==='42883'||/could not find the function/i.test(e.message||''));
// uid: di chi sono i dati; t: quando sono arrivati dal server (0 = mai); missing: il server non ha ancora la funzione
export const SB={uid:null,tutti:false,corsi:[],offerte:[],t:0,missing:false,loading:false};
try{const o=JSON.parse(localStorage.getItem(KEY)||'null');if(o&&typeof o==='object'){
 SB.uid=o.uid||null;SB.tutti=!!o.tutti;SB.corsi=Array.isArray(o.corsi)?o.corsi:[];SB.offerte=Array.isArray(o.offerte)?o.offerte:[];SB.t=+o.t||0;SB.missing=!!o.missing;}}catch(e){}
const store=()=>{try{localStorage.setItem(KEY,JSON.stringify({uid:SB.uid,tutti:SB.tutti,corsi:SB.corsi,offerte:SB.offerte,t:SB.t,missing:SB.missing}));}catch(e){}};
let redraw=()=>{};
export const setSblocchiRedraw=f=>{redraw=f;};
const mio=()=>!!A.user&&SB.uid===A.user.id;

// un sistema a pagamento a parte è aperto? (senza il file SQL sì, per tutti: come prima della fase 2)
export function corsoSbloccato(cid){
 if(SB.missing)return true;
 if(!A.user)return false;
 if(!mio())return false; // dati di un altro account o non ancora arrivati: chiuso finché loadSblocchi non risponde
 return SB.tutti||SB.corsi.includes(cid);
}
// offerte che vendono un sistema (la meno cara per prima), solo con i dati di questo account
export const offerteCorso=cid=>mio()?SB.offerte.filter(o=>(o.corsi||[]).includes(cid)):[];

export async function loadSblocchi(force){
 if(!A.user||!A.sb||!online()||SB.loading)return;
 if(!force&&mio()&&SB.t&&Date.now()-SB.t<120000)return;
 SB.loading=true;const prima=JSON.stringify([SB.uid,SB.tutti,SB.corsi,SB.offerte,SB.missing]);
 try{const {data,error}=await A.sb.rpc('dextera_miei_corsi_sbloccati');
  if(error){if(missing(error)){SB.missing=true;SB.uid=A.user.id;SB.t=Date.now();}else return;}
  else{SB.missing=false;SB.uid=A.user.id;SB.t=Date.now();SB.tutti=!!data?.tutti;
   SB.corsi=Array.isArray(data?.corsi)?data.corsi.filter(c=>typeof c==='string'):[];SB.offerte=Array.isArray(data?.offerte)?data.offerte:[];}
  store();if(JSON.stringify([SB.uid,SB.tutti,SB.corsi,SB.offerte,SB.missing])!==prima)redraw();
 }catch(e){}finally{SB.loading=false;}
}
