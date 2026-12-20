/* Percorso guidato (fase 1): regole e stato, senza disegno. Tutto si calcola sul telefono, anche offline.
   - Mappa delle competenze in app.MAPPA (content/mappa.json), percorso pubblicato in app.PERCORSO (content/percorsi/base.json),
     numeri in app.REGOLE (content/regole.json), dati delle lezioni in app.LEZ (content/lezioni.json, generato da testi.py).
   - Maestria per aspetto (sezione 2 della specifica): ossa 'o.femur' e reperi 'r.…' (nome e posizione, la stessa chiave della
     Palestra), muscoli 'm.<id>' (nome), 'oi.<id>' (origine e inserzione), 'fn.<id>' (funzione).
   - S.path: nodes {id: {stato, stelle, fatto_il, u}} (u = da inviare a path_progress), last (ultimo satellite usato),
     prova {passo: giorno dell'ultima prova «Lo so già»}, prio {passo: strutture sbagliate nella prova, da cui partono le lezioni}.
   - S.mmax {chiave: livello più alto raggiunto} per il +5 XP della prima volta; S.seen {chiave: ms} per le più vecchie.
   - Giorno, obiettivo e serie: S.day {d, xp, goal, rip}, S.lastXp, S.shields, S.set {obiettivo, date_esame, t, u} (va in dextera_settings).
   - Ripasso (fase 2, sezione 5): S.rev {chiave: {i, due, t, u}} (i = indice dell'intervallo, due = giorno 'AAAA-MM-GG' in cui torna,
     t = ms dell'ultimo ripasso, u = da inviare a review_items); S.revDay {d, keys} = ripassi scelti per oggi (al massimo 10, i più in ritardo). */
import {app,S,onBeforeSave,onBump,ymd} from './state.js';
import {fleetGain,fleetContrib,fleetXp} from './flotta.js';
import {flaggedIds} from './segnala.js';
import {vedoRiservato,riservatoNo,aggiornaMarchio,vistaEnte} from './enti.js';
import {corsoSbloccato} from './sblocchi.js';
import {apertura,aperturaProva,ora,regolaCorso,apreTxt} from './calendario.js';
import {satPrimaDi,provaApertaAv} from './sblocco-logica.js'; // v0.272.0: Livello 1 senza docente

export const R=()=>app.REGOLE;
/**
 * @returns {boolean} true quando mappa, regole, percorso, dati delle lezioni e modulo 2D del corpo sono caricati
 */
export const ready=()=>!!(app.MAPPA&&app.REGOLE&&app.PERCORSO&&app.LEZ&&app.MODS.corpo);
const corpo=()=>app.MODS.corpo;
export const today=()=>ymd(new Date());

/* ---------- percorso e mappa ---------- */
/* Più corsi (rilascio 2 della neurologia): il percorso pubblicato contiene i nodi di tutti i corsi; corso() è quello aperto nella
   scheda Percorso (setCorso), il corso del percorso pubblicato (muscolo-scheletrico) se non se ne è scelto un altro.
   Calendario dei ripassi, passi fatti e stati valgono per tutti i corsi; Palestra per zone solo per il corso del corpo (corpoCorso). */
const pnode=id=>app.PERCORSO.nodi.find(n=>n.id===id);
const byOrd=(a,b)=>(pnode(a.id).ordine??99)-(pnode(b.id).ordine??99);
// corsi giocabili del percorso aperto; i corsi «in arrivo» (fase 6: test UCBM) sono solo la struttura e non entrano nei conti
export const corsi=()=>app.MAPPA.corsi.filter(c=>pnode(c.id)&&!c.in_arrivo).sort(byOrd);
export const corsiArrivo=()=>app.MAPPA.corsi.filter(c=>pnode(c.id)&&c.in_arrivo).sort(byOrd);
/**
 * @returns {object} il corso della mappa con modulo 'corpo' (altrimenti il primo corso)
 */
export const corpoCorso=()=>app.MAPPA.corsi.find(c=>c.modulo==='corpo')||app.MAPPA.corsi[0];
let CUR='';
// evento dextera-corso: il corso aperto può essere cambiato (DexAtlante aperto si aggiorna, ui.js)
const corsoEv=()=>{try{window.dispatchEvent(new Event('dextera-corso'));}catch(e){}};
/**
 * Sceglie il corso aperto; se cambia manda l'evento 'dextera-corso' su window.
 * @param {string} id id del corso ('' = nessuna scelta)
 */
export const setCorso=id=>{const was=CUR;CUR=id||'';if(was!==CUR)corsoEv();};
// corso aperto: quello scelto nella scheda Percorso, altrimenti il primo dei corsi scelti in «Cosa studi?», poi quello del percorso
// v0.226.0: un sistema a pagamento a parte non ancora sbloccato (corsoChiuso) non diventa il corso aperto: si apre la sua scheda d'acquisto (path.js)
export const corso=()=>{const T=corsi(),A=T.filter(c=>!corsoChiuso(c)),L=A.length?A:T;return L.find(c=>c.id===CUR)||L.find(c=>isMine(c)&&S.studio?.corsi?.length)||L.find(c=>c.id===app.PERCORSO.corso)||L[0]||corpoCorso();};

/* ---------- «Cosa studi?» e percorsi (fase 6) ----------
   S.studio {percorso, corsi: [id], t, u} (u = da inviare alla tabella dextera_studio). Il percorso scelto (un file di content/percorsi/,
   elencato in index.json → percorsi) diventa app.PERCORSO; i corsi scelti vengono prima nell'universo e da loro partono Continua,
   stella guida e Ripasso del giorno. corsi vuoto = tutti. I progressi valgono in tutti i percorsi (stessi nodi e chiavi). */
/**
 * @returns {string} id della galassia (percorso) aperta, 'base' se non è caricata
 */
export const percorsoId=()=>app.PERCORSO?.id||'base';
// anche la scelta arrivata dal server (syncStudio) può cambiare il corso aperto: l'evento parte sempre
// v0.176.0: un percorso riservato (enti.js) non si apre più a chi non lo vede (uscito dall'ente, contratto finito): torna il percorso completo
const vietato=id=>!!app.PCAT?.find(x=>x.id===id)?.riservato&&riservatoNo(id);
// v0.181.0: chi è in un ente studia solo le galassie dell'ente (galassieEnte in enti.js): se la galassia scelta è un'altra (anche il percorso
// completo) si apre la prima dell'ente che c'è sul telefono. La scelta salvata (S.studio) non cambia: uscendo dall'ente torna quella.
// v0.195.0: una galassia si apre nella vista dell'ente se è tra le «aperte», o tra le «come» e il catalogo di Dextera la apre
const apre=(V,x)=>V.aperte.includes(x.id)||(V.come||[]).includes(x.id)&&(!x.riservato||vedoRiservato(x.id));
const catDi=id=>(app.PCAT||[]).find(x=>x.id===id)||{id};
const fuoriEnte=id=>{const V=vistaEnte();return !!V&&!apre(V,catDi(id));};
// v0.192.0: nell'app madre (nessun ente) le galassie «solo_enti» non si offrono (salvo a chi le vede: staff, classi, iscrizioni)
// v0.195.0 (docs/universo.md sezione 8): sul dominio di un ente e per chi ne fa parte decide l'offerta dell'ente (stesso menu dell'app
// madre, galassia per galassia): una galassia nascosta o riservata in Dextera si apre se l'ente la apre
// v0.216.0: un modello di Dextera (dati.modello) non si offre mai: è solo un punto di partenza per le galassie degli enti
const offerta=x=>{if(x.modello)return false;const V=vistaEnte();if(V)return apre(V,x);return !x.nascosto&&(!x.riservato||vedoRiservato(x.id))&&(!x.solo_enti&&!x.ente||vedoRiservato(x.id));}; // galassia di un ente: in Dextera solo a chi la vede (o in vetrina)
/**
 * @returns {string} 'base' se il percorso completo si apre nella vista dell'ente (o non c'è un ente), altrimenti la prima galassia
 *   offerta e con i nodi sul telefono, o 'base'
 */
export function galassiaIniziale(){if(!fuoriEnte('base'))return 'base';return (app.PCAT||[]).find(x=>offerta(x)&&pieno(x.id))?.id||'base';}
/**
 * Mette in app.PERCORSO la galassia scelta in S.studio (o la prima dell'ente se quella è fuori; il percorso completo se non ha nodi o
 * è riservata e non si vede), poi manda 'dextera-corso' e aggiorna il marchio dell'ente (aggiornaMarchio). S.studio non cambia.
 */
export function applyStudio(){let id=S.studio?.percorso;if(fuoriEnte(id||'base'))id=galassiaIniziale();app.PERCORSO=(id&&app.PERCORSI?.[id]?.nodi?.length&&!vietato(id)&&app.PERCORSI[id])||app.PBASE||app.PERCORSO;corsoEv();aggiornaMarchio();}
/**
 * Salva la scelta di «Cosa studi?» in S.studio (u = da inviare a dextera_studio) e la applica. Non chiama save().
 * @param {string} percorso id della galassia ('' = 'base')
 * @param {string[]} [ids] corsi scelti (vuoto = tutti); i doppioni si tolgono
 */
export function setStudio(percorso,ids){S.studio={percorso:percorso||'base',corsi:[...new Set(ids||[])],t:Date.now(),u:1};applyStudio();}
/**
 * @param {object} c corso della mappa
 * @returns {boolean} true se è fra i corsi scelti in «Cosa studi?» (o se non se ne è scelto nessuno)
 */
export const isMine=c=>!S.studio?.corsi?.length||S.studio.corsi.includes(c.id);
// percorsi del catalogo: {id, nome, file, bozza, ok (il file c'è sul telefono)}; senza file = «in arrivo»
// v0.175.0: il catalogo si cambia dal gestionale (js/struttura.js, applicaCatalogo): un percorso nascosto non si offre, salvo a chi l'ha già scelto;
// un percorso vuoto (nuovo, o senza file come Fisioterapia) è «in arrivo»
const pieno=id=>!!app.PERCORSI?.[id]?.nodi?.length;
// v0.176.0: un percorso riservato si offre solo a chi lo vede (enti, classi e iscrizioni di quel percorso, staff: vedoRiservato in enti.js)
// v0.181.0: e per chi è in un ente solo le galassie dell'ente (offerta); quella aperta resta se è dell'ente o se non ce n'è nessun'altra
// v0.192.0: con un ente (vistaEnte) la galassia aperta resta solo se si offre: l'ente può non offrire nulla (nessunaGalassia)
// v0.216.2: la descrizione dell'offerta dell'ente vale solo per le galassie comprate; quelle dell'ente usano la loro (Struttura → Modifica)
const conTesti=(L,V)=>{const T=V?.testi||{};if(!Object.keys(T).length)return L;
 return L.map((x,i)=>({x:T[x.id]?.descrizione&&!x.ente?{...x,descrizione:T[x.id].descrizione}:x,o:T[x.id]?.ordine??99,i})).sort((a,b)=>a.o-b.o||a.i-b.i).map(y=>y.x);};
/**
 * Galassie da offrire in «Cosa studi?».
 * @returns {object[]} voci del catalogo offerte (filtro offerta), più quella aperta se serve; ordine e descrizioni dell'ente se ci sono;
 *   ogni voce con ok = true se la galassia ha i nodi sul telefono
 */
export const percorsiCat=()=>{const C=app.PCAT||[{id:'base',nome:'Percorso completo'}],L=C.filter(offerta),cur=percorsoId(),V=vistaEnte();
 return conTesti((L.some(x=>x.id===cur)||V?L:C.filter(x=>L.includes(x)||x.id===cur)),V).map(x=>({...x,ok:pieno(x.id)}));};
/* v0.192.0: vetrina (docs/universo.md sezione 6): galassie da mostrare con il lucchetto a chi non le può aprire. Con un ente quelle della sua
   vetrina, nell'app madre quelle del catalogo con «vetrina» (in vetrina su Dextera). */
export const vetrinaCat=()=>{const C=app.PCAT||[],V=vistaEnte(),ids=V?V.vetrina:C.filter(x=>x.vetrina&&!x.nascosto).map(x=>x.id),L=percorsiCat();
 return conTesti(C.filter(x=>ids.includes(x.id)&&!x.modello&&!L.some(y=>y.id===x.id)),V).map(x=>({...x,ok:pieno(x.id)}));};
// l'ente non offre nessuna galassia da aprire (es. sul suo dominio senza account): l'Universo mostra solo la vetrina e l'invito ad accedere
export const nessunaGalassia=()=>!!vistaEnte()&&!percorsiCat().some(x=>x.ok);
// nome di una galassia anche se non si offre (classifiche, badge)
/* v0.226.0 (Corso Standard ABA, fase 2): sistemi della galassia aperta che si comprano a parte (voce del catalogo «corsi_a_pagamento»,
   es. il Livello 1 di aba-test-docente). Chiusi finché il server non dice che sono sbloccati (sblocchi.js); lo staff vede tutto. */
export const aPagamento=c=>{const L=catDi(percorsoId()).corsi_a_pagamento;return !!c&&Array.isArray(L)&&L.includes(c.id);};
/**
 * @param {object} c corso della mappa
 * @returns {boolean} true se il sistema si compra a parte nella galassia aperta e il server non lo dà sbloccato (sblocchi.js)
 */
export const corsoChiuso=c=>aPagamento(c)&&!corsoSbloccato(c.id);
export const nomeGalassia=id=>app.PCAT?.find(x=>x.id===id)?.nome||(id==='base'?'Percorso completo':id);
// corsi giocabili di un percorso qualsiasi (per la scelta, prima di aprirlo)
export function corsiDi(pid){const P0=app.PERCORSI?.[pid];if(!P0)return [];const ns=new Map(P0.nodi.map(n=>[n.id,n]));
 return app.MAPPA.corsi.filter(c=>ns.has(c.id)&&!c.in_arrivo).sort((a,b)=>(ns.get(a.id).ordine??99)-(ns.get(b.id).ordine??99));}
// corsi «in arrivo» di un percorso (il Test UCBM): si mostrano con il programma, senza domande
export function arrivoDi(pid){const P0=app.PERCORSI?.[pid];if(!P0)return [];const ids=new Set(P0.nodi.map(n=>n.id));return app.MAPPA.corsi.filter(c=>c.in_arrivo&&ids.has(c.id));}
// un satellite è «intero» nel percorso se ne ha tutti i passi. I percorsi parziali (UCBM: gli ospiti con il solo passo Ossa) non
// scrivono come nodo comune il satellite acceso né l'esame del pianeta, che varrebbero anche nel percorso completo: li tengono per
// percorso in S.path.pp {'<percorso>': {nodo: {stato:'acceso', fatto_il, u}}} (u = da inviare a path_progress con la colonna percorso,
// file 20261126090000_dextera_percorsi.sql). Fino alla v0.91 stavano solo sul telefono in S.path.loc {'<percorso>:<nodo>': data}.
const fullSat=sat=>{const inc=pnode(sat.id)?.passi;return !inc||sat.passi.filter(p=>!p.salta).every(p=>inc.includes(p.id));};
const fullPl=pl=>pl.satelliti.every(s=>pnode(s.id)&&fullSat(s));
/**
 * Progressi dei percorsi parziali S.path.pp {percorso: {nodo: {stato, fatto_il, u}}}; la prima volta porta lì i dati di S.path.loc
 * (v0.91) e cancella loc. Crea S.path e S.path.pp se mancano. Non chiama save().
 * @returns {object} S.path.pp
 */
export function ppAll(){
 const p=P();
 if(p.loc){for(const [k,v] of Object.entries(p.loc)){const i=k.indexOf(':');if(i<1)continue;const m=(p.pp||(p.pp={}))[k.slice(0,i)]||(p.pp[k.slice(0,i)]={});
  if(!m[k.slice(i+1)])m[k.slice(i+1)]={stato:'acceso',fatto_il:v,u:1};}delete p.loc;}
 return p.pp||(p.pp={});
}
const ppNode=id=>{const q=ppAll()[percorsoId()];return q?.[id]||(app.ORIG?.get(id)?q?.[app.ORIG.get(id)]:null)||null;};
const ppSet=(id,when)=>{const a=ppAll(),m=a[percorsoId()]||(a[percorsoId()]={});if(!m[id])m[id]={stato:'acceso',fatto_il:when,u:1};};
// calcoli fatti come se fosse aperto un altro percorso (profilo: livello e completamento di ogni percorso)
export function withPercorso(pid,f){const o=app.PERCORSO,x=app.PERCORSI?.[pid];if(!x)return null;app.PERCORSO=x;try{return f();}finally{app.PERCORSO=o;}}
// pianeti e satelliti del percorso, nell'ordine consigliato (ordine del percorso pubblicato)
// i pianeti «in arrivo» di un corso aperto (test UCBM: le materie ancora senza domande) non entrano nei conti: pianetiArrivo()
// un corso che non è nel percorso ma ha dei satelliti ospiti (UCBM: corpo, neurologia, cuore e respiratorio) ha come pianeti quelli
// con almeno un ospite, e come satelliti solo gli ospiti: così Palestra per zone, sagoma, radar e badge li contano
export function pianeti(c=corso()){
 const ord=id=>pnode(id)?.ordine??99,inP=!!pnode(c.id);
 return c.pianeti.filter(p=>(inP?pnode(p.id):p.satelliti.some(s=>pnode(s.id)?.ospite_di))&&!p.in_arrivo).slice().sort((a,b)=>ord(a.id)-ord(b.id));
}
/**
 * @returns {object[]} corsi che non sono nella galassia aperta ma hanno satelliti ospiti dentro i suoi satelliti
 */
export const corsiOspiti=()=>app.MAPPA.corsi.filter(c=>!pnode(c.id)&&!c.in_arrivo&&pianeti(c).length);
export const pianetiArrivo=(c=corso())=>c.pianeti.filter(p=>pnode(p.id)&&p.in_arrivo);
// un satellite «in arrivo» (corso a quiz, satellite ancora senza passi: galassia LUISS) non entra nei conti: satellitiArrivo()
export function satelliti(p,c){
 const ord=id=>pnode(id)?.ordine??99;
 return (p?p.satelliti:pianeti(c).flatMap(x=>x.satelliti)).filter(s=>pnode(s.id)&&!s.in_arrivo).slice().sort((a,b)=>ord(a.id)-ord(b.id));
}
export const satellitiArrivo=p=>p.satelliti.filter(s=>pnode(s.id)&&s.in_arrivo).sort((a,b)=>(pnode(a.id)?.ordine??99)-(pnode(b.id)?.ordine??99));
const allPl=()=>corsi().flatMap(c=>pianeti(c));
// satelliti ospiti: un nodo satellite del percorso con «ospite_di»: <id di un satellite del percorso> porta dentro quel satellite un
// satellite di un altro corso, con i passi scelti in «passi» (Test UCBM: l'anatomia dentro «Anatomia e fisiologia» di Biologia, così
// l'universo del percorso mostra solo il corso del test). Contenuti, chiavi e progressi sono quelli del satellite originale (valgono in
// tutti i percorsi); la figura viene dalle sue strutture. Non entrano nella mappa del pianeta, nell'esame né nella simulazione.
const mapSat=id=>{for(const c of app.MAPPA.corsi)for(const p of c.pianeti)for(const s of p.satelliti)if(s.id===id)return s;return null;};
export const ospiti=sat=>app.PERCORSO.nodi.filter(n=>n.tipo==='satellite'&&n.ospite_di===sat.id).sort((a,b)=>(a.ordine??99)-(b.ordine??99)).map(n=>mapSat(n.id)).filter(Boolean);
const ownSats=()=>allPl().flatMap(p=>satelliti(p));
const allSats=()=>{const o=ownSats();return [...o,...o.flatMap(ospiti)];};
// completamento del percorso aperto: satelliti accesi (ospiti compresi) ed esami superati dei suoi pianeti
export function completamento(){const ss=allSats(),pl=allPl();return {lit:ss.filter(lit).length,n:ss.length,esami:pl.filter(examPassed).length,pianeti:pl.length};}
/**
 * @param {string} id id del satellite
 * @returns {object|undefined} satellite della galassia aperta, ospiti compresi
 */
export const satById=id=>allSats().find(s=>s.id===id);
export const tuttiSat=()=>allSats(); // satelliti del percorso aperto, ospiti compresi
// satellite che ospita (null se il satellite è del suo corso)
export const hostOf=sat=>{const h=sat&&pnode(sat.id)?.ospite_di;return h?ownSats().find(s=>s.id===h)||null:null;};
/**
 * @param {object} sat satellite (per un ospite vale il satellite che lo ospita)
 * @returns {object|undefined} pianeta della galassia aperta che lo contiene
 */
export const planetOf=sat=>{const t=hostOf(sat)||sat;return allPl().find(p=>p.satelliti.includes(t));};
// corso della mappa del percorso in cui si trova un satellite o un pianeta (per un ospite: quello del satellite che lo ospita);
// corsoOf() resta il corso dei contenuti (modulo, casi, nomi dei problemi)
export const corsoNav=x=>{const pl=x&&x.satelliti?x:planetOf(x);return (pl&&corsi().find(c=>c.pianeti.includes(pl)))||corsoOf(x);};
export const corsoOf=x=>app.MAPPA.corsi.find(c=>c.pianeti.includes(x)||c.pianeti.some(p=>p.satelliti.includes(x)))||corpoCorso();
// corso di neurologia: strutture 'n.<voce>' con i testi in app.LEZ.neuro e i casi in app.LEZ.casi_neuro
export const isNeuro=sid=>String(sid).startsWith('n.');
// corsi di cuore e vasi e del respiratorio (fase 6): strutture dei moduli 2D 'c.<slug>' (cuore) e 'p.<slug>' (polmoni), testi in
// testi/torace.json (nome e descrizione, nel modulo: n, l, f)
export const isTor=sid=>/^[cp]\./.test(String(sid));
// test d'ingresso UCBM (fase 6): quesiti senza figura 'q.<materia>.<argomento>.<n>' (testi/ucbm-*.json → content/ucbm.json, app.UCBM):
// {sat, p (passo 1 concetti, 2 applicazione, 3 quesiti del test), c (concetto da presentare), d (domanda), o (5 opzioni, la prima
// giusta), s (risposte scritte accettate; un numero si confronta con la tolleranza), x (spiegazione), u (unità di misura)}.
// Una sola maestria per quesito: la chiave è l'id stesso.
export const isQ=sid=>String(sid).startsWith('q.');
export const qz=sid=>app.UCBM?.[sid]||null;
/** Tipi di «dato da ricordare» (v0.275.0, capire prima di memorizzare): nome, data, sigla, formula, elenco. */
export const DR_TIPI={nome:'un nome',data:'una data',sigla:'una sigla',formula:'una formula',elenco:'un elenco'};
/**
 * Dice se una voce è un «dato da ricordare» (senza una logica da capire): un quesito con il campo dr, oppure una struttura di un passo
 * con «ricordare» (true = tutte le strutture del passo, o l'elenco degli id). Le strutture di un passo con ricordare: true valgono come nomi.
 * @param {string} sid id della voce (q.… o struttura). @param {Object} [ps] passo della domanda (per le strutture).
 * @returns {string|null} il tipo ('nome', 'data', 'sigla', 'formula', 'elenco') o null.
 */
export function datoDaRicordare(sid,ps){
 if(isQ(sid)){const t=qz(sid)?.dr;return DR_TIPI[t]?t:null;}
 const r=ps&&ps.ricordare;if(r===true||(Array.isArray(r)&&r.includes(sid)))return 'nome';
 return null;
}
export const isUcbm=c=>c?.id==='ucbm';
// galassia «Test di ammissione LUISS» (9/12/2026): quesiti q.luiss.<argomento>.<n> con 3 o 4 opzioni, f (ordine fisso delle opzioni),
// tb (tabella o grafico in tabella), t (trappola), ty (tipo); prove intere in c.prove (Test di partenza), giocate da ammissione.js
export const isLuiss=c=>c?.id==='luiss';
// Corso Standard ABA (18/12/2026): i 5 sistemi aba-* della galassia «Test di ammissione LUISS con Docente» (content/aba.json) funzionano come la
// LUISS (nomi dei passi, tempo dei quesiti del test, Test di partenza comune); quesiti q.aba.<argomento>.<n> da 3 a 5 opzioni
export const isAba=c=>/^aba-/.test(String(c?.id||''));
export const stileLuiss=c=>isLuiss(c)||isAba(c);
/* Ambiti del corso (v0.160.0, mappa → corso → ambiti, come quelli dei pacchetti): ['anatomia'] nei corsi del corpo, ['economia',
   'matematica'] nella LUISS; senza = nessun filtro (UCBM). Un corso senza l'anatomia non mostra mai il corpo: Palestra e DexAtlante
   hanno grafici e formule sulla lavagna (lavagna.js, ambiti.js). */
export const ambitiCorso=c=>Array.isArray(c?.ambiti)&&c.ambiti.length?c.ambiti:null;
export const senzaCorpo=c=>{const a=ambitiCorso(c);return !!a&&!a.includes('anatomia');};
export const isLuissQ=sid=>/^q\.(luiss|aba)\./.test(String(sid)); // anche i quesiti del Corso Standard ABA: stesso tempo
// corso a quiz (Test UCBM, corsi del percorso MCB): satelliti con i soli quesiti, senza figura (mappa → corso → quiz)
export const isQuizC=c=>!!c&&(!!c.quiz||isUcbm(c));
export const torMod=sid=>String(sid)[0]==='c'?'cuore':'polmoni';
export const tor=sid=>app.MODS[torMod(sid)]?.byId[sid]||null;
export const neuro=sid=>app.LEZ.neuro?.[sid]||null;
const TC={};
// v0.213.0: i casi di un ente (x.ente) non entrano nelle scelte automatiche: si usano solo dove li si sceglie (caseIn)
const casesAll=c=>c.modulo==='corpo'?corpo().CASES:c.modulo==='cervello'?(app.LEZ.casi_neuro||[]):
 app.MODS[c.modulo]?(TC[c.modulo]||(TC[c.modulo]=(app.MODS[c.modulo].CASES||[]).map(x=>({...x,src:c.modulo})))):[];
const casesOf=c=>casesAll(c).filter(x=>!x.ente);
const caseIn=(c,id)=>casesAll(c).find(x=>x.id===id)||null;
export const caseAns=c=>c?.mid||c?.bid||null;
// strutture del percorso che sono la risposta del caso: il muscolo, oppure le ossa del gruppo (bid: 'rotula' → o.patella, 'carpo' → le 8 ossa)
const caseIds=c=>{if(c?.mid)return [c.mid];if(!c?.bid)return [];const M=app.MODS[c.src&&c.src!=='neuro'?c.src:'corpo'];return M?.byId[c.bid]?.m||[c.bid];};
// strutture del cervello 2D di una voce di neurologia (id b.* o gruppi g:<gruppo>, che valgono per tutti i loro membri)
// voci di neurologia da toccare sul modello 3D (con una parte del modello, ref) dei satelliti dati, o di tutto il corso:
// le manda l'app all'atlante con il gioco 3D «Neurologia» (la maestria torna sulla chiave n.<voce>, come il tocco nel 2D)
export function neuro3d(sats){
 const c=corsi().find(x=>x.modulo==='cervello');if(!c)return [];
 const out=[],seen=new Set();
 for(const sat of sats||satelliti(null,c))for(const ps of passi(sat)){if(ps.tipo!=='strutture')continue;
  for(const sid of usable(ps)){const n=neuro(sid);if(!n?.ref||seen.has(sid))continue;seen.add(sid);out.push({key:sid,n:n.n,ref:n.ref,f:String(n.f||'').split(/(?<=\.)\s/)[0]});}}
 return out;
}
// corso del corpo sul modello 3D: ossa, reperi e muscoli da toccare dei passi dei satelliti dati (solo strutture usabili). L'atlante
// riconosce le parti dal nome inglese della fonte (o.<slug>, r.<slug>, <slug> del muscolo) e rimanda la risposta sulla chiave del corso
export const T3D={ossa:'ossa',reperi:'reperi',muscoli:'muscoli'};
/**
 * @param {object[]} sats satelliti
 * @param {'ossa'|'reperi'|'muscoli'} tipo tipo di passo (altri tipi: elenco vuoto)
 * @returns {{id: string, key: string}[]} strutture usabili dei passi di quel tipo, senza doppioni, con la chiave della maestria
 */
export function corpo3d(sats,tipo){
 const out=[],seen=new Set();
 for(const sat of sats)for(const ps of passi(sat)){if(ps.tipo!==tipo||!T3D[tipo])continue;
  for(const sid of usable(ps)){if(seen.has(sid))continue;seen.add(sid);out.push({id:sid,key:key(sid,ps.aspetto)});}}
 return out;
}
/**
 * @param {string} sid voce di neurologia ('n.<voce>')
 * @returns {string[]} id delle parti del cervello 2D della voce (i gruppi 'g:<gruppo>' diventano i loro membri), solo quelle che esistono
 */
export function nfig(sid){
 const M=app.MODS.cervello;if(!M)return [];
 return [...new Set((neuro(sid)?.fig||[]).flatMap(x=>x.startsWith('g:')?(M.byId[x.slice(2)]?.m||[]):[x]))].filter(id=>M.byId[id]);
}
// passi del satellite inclusi nel percorso (i passi 'salta' della mappa non ci sono)
export const passi=sat=>{const inc=pnode(sat.id)?.passi;return sat.passi.filter(ps=>!ps.salta&&(!inc||inc.includes(ps.id)));};
/**
 * @param {object} sat satellite
 * @returns {object|null} caso clinico scelto per il satellite nel percorso pubblicato (anche di un ente), null se non c'è
 */
export const casoOf=sat=>{const c=pnode(sat.id)?.caso;return c?caseIn(corsoOf(sat),c):null;};
// caso clinico dell'esame del pianeta (fase 2): quello scelto nel percorso pubblicato (esame.caso, dal gestionale), altrimenti
// in automatico i casi la cui risposta è un muscolo (o una struttura del corso di neurologia) del pianeta, contando solo i satelliti
// del percorso (MCB: in Cuore niente casi sulle coronarie)
export function esameCasi(pl){
 const co=corsoOf(pl),c=pnode(pl.id)?.esame?.caso;if(c){const x=caseIn(co,c);if(x)return [x];}
 const ms=new Set(satelliti(pl).flatMap(s=>s.passi.flatMap(ps=>Array.isArray(ps.strutture)?ps.strutture:[])));
 return casesOf(co).filter(k=>caseIds(k).some(id=>ms.has(id)));
}

/* ---------- strutture, chiavi e dati ---------- */
export const bone=id=>corpo().byId[id];
export const muscle=id=>corpo().M.find(m=>m.id===id);
export const rep=id=>app.LEZ.reperi[id];
// chiave della maestria di una struttura nell'aspetto di un passo
// neurologia: 'n.<voce>' (nome e posizione), 'nd.' (dove si trova), 'nf.' (funzione), 'nl.' (lesione), 'nc.' (connessioni e vie)
const NK={dove:'nd.',fn:'nf.',lesione:'nl.',vie:'nc.'};
export function key(sid,asp){
 if(isQ(sid))return sid;
 if(isNeuro(sid))return NK[asp]?NK[asp]+sid.slice(2):sid;
 if(isTor(sid))return asp==='desc'?sid[0]+'d.'+sid.slice(2):sid; // 'c.x' nome e posizione, 'cd.x' riconosciuta dalla descrizione
 if(asp==='oi')return 'oi.'+sid;if(asp==='fn')return 'fn.'+sid;
 return sid.startsWith('o.')||sid.startsWith('r.')?sid:'m.'+sid;
}
export const mastery=k=>S.mastery[k]||0;
// campi di testi/ che una domanda usa, per tipo di passo (etichetta di verifica e «Segnala un errore»)
export const CAMPI={ossa:['nome','latino','descrizione'],reperi:['nome','latino','descrizione'],muscoli:['nome','latino','azione'],
 connessioni:['origine','inserzione'],funzione:['azione','nome']};
export const NCAMPI={strutture:['nome','dove'],dove:['dove','nome'],funzione:['funzione','nome'],lesione:['lesione','nome'],connessioni:['connessioni','nome']};
// campo del testo di neurologia per tipo di passo (n, d, f, le, c in content/lezioni.json)
export const TCAMPI={strutture:['nome','descrizione'],descrizione:['descrizione','nome']};
// quesiti UCBM: concetto (solo passo 1), domanda, opzioni, risposta scritta se c'è, spiegazione
export const QCAMPI=sid=>{const q=qz(sid);return q?[...(q.c?['concetto']:[]),'domanda',...(q.tb?['tabella']:[]),'opzioni',...(q.s?['scritta']:[]),'spiegazione',...(q.t?['trappola']:[])]:[];};
export const NCAMPO={strutture:'n',dove:'d',funzione:'f',lesione:'le',connessioni:'c'};
export const voce=sid=>app.LEZ.voci[sid]||null;
/**
 * @param {string} sid struttura o quesito
 * @param {string} tipo tipo di passo
 * @returns {string[]} id dei dati di testi/ usati dalla domanda ('<voce>.<campo>'), vuoto se la struttura non ha una voce
 */
export const dataIds=(sid,tipo)=>{const v=voce(sid);if(!v)return [];if(isQ(sid))return QCAMPI(sid).map(c=>v+'.'+c);return ((isNeuro(sid)?NCAMPI:isTor(sid)?TCAMPI:CAMPI)[tipo]||[]).map(c=>v+'.'+c);};
const stato=d=>app.LEZ.stati[d]||['da verificare'];
// «Verificato il …» solo se tutti i dati della domanda sono verificati o corretti da un docente; altrimenti «da verificare»
export function verifica(ids){
 if(!ids.length)return {ok:false,txt:'da verificare'};
 const st=ids.map(stato);
 if(st.every(s=>s[0]==='verificato'||s[0]==='corretto')){const q=st.map(s=>s[1]||'').sort().pop();return {ok:true,txt:q?'Verificato il '+itDate(q):'Verificato'};}
 return {ok:false,txt:'da verificare'};
}
/**
 * @param {string} s data 'AAAA-MM-GG…'
 * @returns {string} 'G/M/AAAA' (il testo così com'è se non si legge)
 */
export const itDate=s=>{const [y,m,d]=String(s).slice(0,10).split('-');return d&&m&&y?`${+d}/${+m}/${y}`:s;};
// Struttura fuori dalle lezioni: un suo dato è «segnalato» in testi/ oppure è stato segnalato da due persone dopo l'ultima verifica
export function excluded(sid,tipo){
 const fl=flaggedIds();
 return dataIds(sid,tipo).some(d=>{const s=stato(d);if(s[0]==='segnalato')return true;const f=fl[d];return !!f&&!(s[1]&&s[1]>=String(f).slice(0,10));});
}
// strutture usabili di un passo: esistono nei contenuti 2D (o tra i reperi) e hanno i dati che servono alle domande
export function usable(ps){
 if(!Array.isArray(ps.strutture))return [];
 return ps.strutture.filter(sid=>{
  if(isNeuro(sid)){const n=neuro(sid),f=NCAMPO[ps.tipo];return !!(n&&f&&n[f]);}
  if(isQ(sid)){const q=qz(sid);return !!(q&&q.d&&Array.isArray(q.o)&&q.o.length>=2);}
  if(isTor(sid)){const t=tor(sid);return !!(t&&(ps.tipo!=='descrizione'||t.f));}
  if(ps.tipo==='ossa')return !!bone(sid);
  if(ps.tipo==='reperi')return !!rep(sid);
  const m=muscle(sid);if(!m)return false;
  if(ps.tipo==='connessioni')return !!(m.o&&m.i);
  if(ps.tipo==='funzione')return !!m.a;
  return true;
 }).filter(sid=>!excluded(sid,ps.tipo));
}

/* ---------- stato dei nodi ---------- */
const P=()=>S.path||(S.path={nodes:{},last:'',prova:{},prio:{}});
// v0.244.0: una copia dell'editor delle galassie (app.ORIG: id → origine) vale anche con i progressi dell'originale
export const node=id=>P().nodes[id]||(app.ORIG?.get(id)?P().nodes[app.ORIG.get(id)]:null)||null;
// salva lo stato di un nodo tenendo il valore più avanzato (stato e stelle più alti, prima data di completamento)
export function setNode(id,o){
 const n=P().nodes[id]||{stato:'',stelle:0,fatto_il:null};
 const rank=s=>({'':0,iniziato:1,fatto:2,acceso:3}[s||'']||0);
 const out={stato:rank(o.stato)>rank(n.stato)?o.stato:n.stato,stelle:Math.max(n.stelle||0,o.stelle||0),fatto_il:n.fatto_il||o.fatto_il||null};
 if(out.stato!==n.stato||out.stelle!==n.stelle||out.fatto_il!==n.fatto_il){out.u=1;P().nodes[id]=out;}
 return out;
}
const dones=new Set(['fatto','acceso']);
// Riparazione (v0.89.1, una volta per telefono): l'app 0.88 aperta con i contenuti della 0.89 non riconosceva le strutture di cuore e
// polmoni (c./p.), vedeva i passi senza strutture e li segnava tutti fatti (+30 XP ciascuno). Qui si tolgono i passi di Cuore e vasi e
// Respiratorio segnati fatti senza la maestria che serve e i satelliti rimasti «iniziato» senza passi fatti; sul server si cancellano
// con la coda S.path.del (syncPercorso). Gli XP restano: sul server vince il valore più alto.
export function repairTor(){
 if(!ready()||S.fix89)return 0;
 const Pn=P(),del=new Set(Pn.del||[]);let n=0;
 for(const c of app.MAPPA.corsi.filter(c=>c.modulo==='cuore'||c.modulo==='polmoni'))for(const pl of c.pianeti)for(const sat of pl.satelliti){
  for(const ps of sat.passi||[]){
   if(ps.tipo==='progetto'||!dones.has(Pn.nodes[ps.id]?.stato))continue;
   const L=usable(ps);
   if(!L.length||!L.every(sid=>mastery(key(sid,ps.aspetto))>=R().maestria.passo_fatto)){delete Pn.nodes[ps.id];del.add(ps.id);n++;}
  }
  if(Pn.nodes[sat.id]?.stato==='iniziato'&&!(sat.passi||[]).some(ps=>dones.has(Pn.nodes[ps.id]?.stato))){delete Pn.nodes[sat.id];del.add(sat.id);}
 }
 if(del.size)Pn.del=[...del];
 S.fix89=1;return del.size||n;
}
// Passo fatto: tutte le sue strutture almeno a maestria 2 nell'aspetto del passo (guadagnata ovunque); un passo fatto resta fatto.
export function stepDone(ps){
 if(dones.has(node(ps.id)?.stato))return true;
 if(ps.tipo==='progetto')return false;
 const L=usable(ps);if(!L.length)return false; // un passo senza strutture usabili non si fa da solo
 return L.every(sid=>mastery(key(sid,ps.aspetto))>=R().maestria.passo_fatto);
}
/* v0.228.0 (Corso Standard ABA, fase 4, calendario.js): un satellite con «lezione» N si apre con la lezione dal vivo della classe: passo 1 (e il
   riquadro «Leggi e guarda») regole.json → calendario.passo1_giorni prima dell'inizio, passi 2 e 3 all'inizio; «Apri in anticipo» (aperto_dal)
   apre tutto prima; chi arriva tardi trova aperto il passato. Chi non ha blocchi (staff, docente, nessuna classe della galassia, senza il file SQL):
   vedi calendario.js. calSat = apertura o null; passoCal = 0 se il passo è aperto, altrimenti quando si apre (ms); satCal = quando si apre il
   satellite (il suo passo 1); pianeti e sistemi sono chiusi se tutti i loro satelliti lo sono (pianetaCal, corsoCal: 0 = aperto). */
/* v0.272.0 (Livello 1 senza docente, docs/senza-docente/piano.md): con la regola dell'offerta o della classe «dopo il satellite precedente»
   (regolaCorso(galassia).sblocco = 'avanzamento', calendario.js) il calendario non chiude nulla e un satellite resta chiuso finché il satellite
   prima nello stesso sistema (ordine dei pianeti, poi dei satelliti) non è acceso; il primo di ogni sistema è aperto. Funziona offline: le regole
   sono nella copia del calendario, i progressi sul telefono. Senza regola (o con 'data') tutto come prima. */
/**
 * @returns {boolean} true se nella galassia aperta i satelliti si aprono dopo il satellite precedente
 */
export const avanzamento=()=>regolaCorso(percorsoId())?.sblocco==='avanzamento';
/**
 * @returns {boolean} false se l'offerta o la classe della galassia aperta non chiede la frequenza (true senza regola: come prima)
 */
export const frequenzaRichiesta=()=>regolaCorso(percorsoId())?.frequenza!==false;
/**
 * @param {object} sat satellite
 * @returns {object|null} con lo sblocco per avanzamento, il satellite precedente non ancora acceso che lo tiene chiuso; altrimenti null
 */
export const satPrima=sat=>{if(!sat||!avanzamento())return null;const c=corsoNav(sat);if(!c)return null;
 return satPrimaDi(pianeti(c).flatMap(p=>satelliti(p)),sat.id,lit);};
export const calSat=sat=>{const n=+sat?.lezione;return n?apertura(percorsoId(),n):null;};
export const passoCal=(sat,ps)=>{if(avanzamento())return satPrima(sat)?Infinity:0;const a=calSat(sat);if(!a)return 0;const at=passi(sat).indexOf(ps)<=0?a.p1:a.p23;return ora()>=at?0:at;};
// v0.236.0: prova della galassia (p.lezione): 0 = aperta, altrimenti quando si apre (ms, Infinity = lezione senza data o, con lo sblocco per
// avanzamento, finché non sono accesi i satelliti con lezione fino a quella della prova)
export const provaCal=p=>{const n=+p?.lezione;if(!n)return 0;
 if(avanzamento())return provaApertaAv(corsi().flatMap(c=>pianeti(c).flatMap(x=>satelliti(x))),n,lit)?0:Infinity;
 const t=aperturaProva(percorsoId(),n);return t===null||ora()>=t?0:t;};
export const satCal=sat=>{if(avanzamento())return satPrima(sat)?Infinity:0;const a=calSat(sat);return a&&ora()<a.p1?a.p1:0;};
/**
 * Testo di quando si apre qualcosa di chiuso: la data del calendario, oppure (sblocco per avanzamento) «quando finisci «…»».
 * @param {number} t quando si apre (ms; Infinity = senza data o per avanzamento)
 * @param {object} [sat] satellite, per nominare quello da finire prima
 * @returns {string} per esempio «il 12/03 alle 15:30» o «quando finisci «Ginocchio»»
 */
export function quandoApre(t,sat){
 if(Number.isFinite(t)||!avanzamento())return apreTxt(t);
 const p=sat&&satPrima(sat);return p?`quando finisci «${p.nome}»`:'quando finisci il satellite prima';
}
export const pianetaCal=pl=>{const L=satelliti(pl);if(!L.length)return 0;const t=L.map(satCal);return t.every(x=>x>0)?Math.min(...t):0;};
export const corsoCal=c=>{const L=pianeti(c);if(!L.length)return 0;const t=L.map(pianetaCal);return t.every(x=>x>0)?Math.min(...t):0;};
/**
 * @param {object} sat satellite
 * @param {object} ps passo del satellite
 * @returns {boolean} true se il calendario lo apre e tutti i passi prima sono fatti (il primo passo sempre, se aperto)
 */
export const stepOpen=(sat,ps)=>{if(passoCal(sat,ps))return false;const L=passi(sat),i=L.indexOf(ps);return i<=0||L.slice(0,i).every(stepDone);};
// quota delle strutture del passo già a maestria 2 (per la barra del passo)
export function stepPct(ps){const L=usable(ps);if(!L.length)return 1;return L.filter(sid=>mastery(key(sid,ps.aspetto))>=R().maestria.passo_fatto).length/L.length;}
// stati di un satellite (sezione 4): da iniziare, in orbita, acceso. Brillante e da ripassare arrivano con il ripasso (fase 2).
export function satState(sat){
 if(node(sat.id)?.stato==='acceso'||passi(sat).every(stepDone))return 'acceso';
 return passi(sat).some(stepDone)?'orbita':'nuovo';
}
export const STATI={nuovo:'Da iniziare',orbita:'In orbita',acceso:'Acceso',ripassare:'Da ripassare',brillante:'Brillante'};
export const lit=sat=>satState(sat)==='acceso';
/**
 * v0.277.0 (senza docente, fase 5): quando il satellite si è acceso nella galassia aperta (nodo comune o del percorso parziale).
 * @param {object} sat satellite
 * @returns {string|null} data ISO, null se non è acceso o la data non c'è
 */
export const accesoIl=sat=>(fullSat(sat)?node(sat.id)?.fatto_il:ppNode(sat.id)?.fatto_il||node(sat.id)?.fatto_il)||null;
// aspetto sulla mappa: un satellite acceso può essere «da ripassare» (luce sotto il 70%) o «brillante» (tutto a 30 giorni o più)
export function look(sat){
 const st=satState(sat);if(st!=='acceso')return st;
 const ks=satKeys(sat);if(!ks.length)return st;
 const od=overdue(),n=ks.filter(k=>od.has(k)).length,Rr=R().ripasso;
 if(1-n/ks.length<Rr.luce_min)return 'ripassare';
 if(!n&&ks.every(k=>RV()[k]&&INT()[RV()[k].i]>=Rr.brillante_giorni))return 'brillante';
 return st;
}
/**
 * @param {object} sat satellite
 * @returns {number} luce 0–1: quota delle sue chiavi non scadute nei ripassi di oggi (1 se non ha chiavi)
 */
export const light=sat=>{const ks=satKeys(sat);if(!ks.length)return 1;const od=overdue();return 1-ks.filter(k=>od.has(k)).length/ks.length;};
// Controlla i passi che sono diventati fatti (anche con la Palestra) e dà gli XP di progresso una volta sola. Ritorna i premi.
export function checkProgress(){
 if(!ready())return [];
 const out=[],X=R().xp,now=new Date().toISOString();
 for(const sat of corsi().flatMap(c=>satelliti(null,c)).flatMap(s=>[s,...ospiti(s)])){
  for(const ps of passi(sat)){
   if(ps.tipo==='progetto')continue;
   if(!dones.has(node(ps.id)?.stato)&&stepDone(ps)){setNode(ps.id,{stato:'fatto',fatto_il:now});gain(X.passo_fatto,true,[planetOf(sat)?.id]);out.push({t:'passo',sat,ps,xp:X.passo_fatto});}
  }
  if(!fullSat(sat)){if(!ppNode(sat.id)&&node(sat.id)?.stato!=='acceso'&&passi(sat).every(stepDone)){ppSet(sat.id,now);gain(X.satellite_acceso,true,[planetOf(sat)?.id]);out.push({t:'satellite',sat,xp:X.satellite_acceso});}}
  else if(node(sat.id)?.stato!=='acceso'&&passi(sat).every(stepDone)){setNode(sat.id,{stato:'acceso',fatto_il:now});gain(X.satellite_acceso,true,[planetOf(sat)?.id]);out.push({t:'satellite',sat,xp:X.satellite_acceso});}
  else if(!node(sat.id)&&passi(sat).some(stepDone))setNode(sat.id,{stato:'iniziato'});
 }
 if(out.length)rwHooks.forEach(f=>{try{f(out);}catch(e){}});
 return out;
}
// premi del percorso (satelliti accesi, passi fatti, esami superati la prima volta): per le notifiche (notifiche.js)
const rwHooks=[];export const onRewards=f=>{rwHooks.push(f);};
// XP: quelli di progresso (passo fatto, satellite acceso, livello nuovo, ripasso in tempo, esame) si contano a parte per la Flotta
// (fase 4): classifica della settimana tra amici e punti della casata (pls = pianeti da cui vengono, per il pianeta scelto)
// Ogni XP ricorda il percorso in cui è stato guadagnato (S.xpBy {percorso: XP}, in dayTick: vale anche per i giochi della Palestra);
// la Flotta conta i punti per percorso (fleetGain).
export function gain(n,progress,pls){S.xp+=n;if(progress){S.pxp=(S.pxp||0)+n;fleetGain(n,pls);}}
/**
 * @param {string} k chiave della maestria
 * @returns {string[]} id dei pianeti della galassia aperta in cui la chiave compare
 */
export const plsOf=k=>[...(kidx().k.get(k)?.pls||[])];

/* ---------- stella guida e «Continua» ---------- */
// prossimo passo consigliato: l'ultimo satellite usato se non è acceso, altrimenti il primo non acceso nell'ordine del percorso
// (con dei ripassi da fare oggi la stella guida va prima sul «Ripasso del giorno»: lo decide path.js con dailyLeft())
export function guide(){
 const A=satelliti(),O=A.filter(s=>!satCal(s)),L=O.length?O:A;const last=L.find(s=>s.id===P().last); // v0.228.0: non un satellite chiuso dal calendario
 const sat=(last&&satState(last)!=='acceso')?last:L.find(s=>satState(s)!=='acceso')||L[0];
 const ps=passi(sat).find(p=>!stepDone(p))||passi(sat).at(-1);
 return {sat,ps};
}
export const setLast=id=>{P().last=id;};
export const provaOggi=id=>P().prova[id]===today();
export const setProva=id=>{P().prova[id]=today();};
export const prio=id=>P().prio[id]||[];
export const setPrio=(id,l)=>{if(l&&l.length)P().prio[id]=l;else delete P().prio[id];};

/* ---------- giorno: XP del giorno, obiettivo e serie con gli scudi (sezione 6) ---------- */
/**
 * @returns {number} obiettivo di XP del giorno: quello scelto se è fra regole.obiettivo.scelte, altrimenti il predefinito (60)
 */
export const goal=()=>{const s=S.set||{},sc=R()?.obiettivo;return (s.obiettivo&&sc&&sc.scelte.includes(s.obiettivo))?s.obiettivo:(sc?.predefinito||60);};
/**
 * @param {number} v nuovo obiettivo di XP del giorno; segna S.set da inviare a dextera_settings (u). Non chiama save().
 */
export function setGoal(v){S.set={...(S.set||{}),obiettivo:v,t:Date.now(),u:1};}
// XP al percorso aperto (S.xpU = da inviare a dextera_percorsi_xp)
function xpTo(n){const id=percorsoId();S.xpBy[id]=(S.xpBy[id]||0)+n;S.xpU=1;}
/**
 * @param {string} id id della galassia
 * @returns {number} XP guadagnati in quella galassia (S.xpBy; senza, tutti gli XP valgono per 'base')
 */
export const xpOf=id=>(S.xpBy||{base:S.xp})[id]||0;
const dayNum=s=>{const [y,m,d]=s.split('-').map(Number);return Math.round(Date.UTC(y,m-1,d)/864e5);};
// Prima di ogni salvataggio: gli XP guadagnati da allora vanno al giorno di oggi; con l'obiettivo raggiunto +10 XP una volta;
// con almeno 30 XP nel giorno il giorno vale per la serie (un giorno saltato consuma uno scudo; uno scudo ogni 7 giorni).
function dayTick(){
 const t=today(),Rg=R();
 if(!S.day||S.day.d!==t)S.day={d:t,xp:0,goal:false};
 if(S.lastXp==null)S.lastXp=S.xp;
 if(!S.xpBy)S.xpBy={base:S.lastXp}; // gli XP di prima dei percorsi separati vanno al percorso completo
 const dx=S.xp-S.lastXp;if(dx>0){S.day.xp+=dx;xpTo(dx);fleetXp(dx);}S.lastXp=S.xp;
 if(!Rg)return;
 if(!S.day.goal&&S.day.xp>=goal()){S.day.goal=true;S.xp+=Rg.xp.obiettivo;S.lastXp=S.xp;S.day.xp+=Rg.xp.obiettivo;xpTo(Rg.xp.obiettivo);fleetXp(Rg.xp.obiettivo);}
 if((S.day.xp>=Rg.serie.xp_giorno||S.day.rip)&&S.last!==t){
  const gap=S.last?dayNum(t)-dayNum(S.last)-1:0,sh=S.shields||0;
  if(S.last&&gap===0)S.streak=(S.streak||0)+1;
  else if(S.last&&gap>0&&gap<=sh){S.shields=sh-gap;S.streak=(S.streak||0)+1;S.set={...(S.set||{}),t:Date.now(),u:1};}
  else S.streak=1;
  S.last=t;
  if(S.streak%Rg.serie.scudo_ogni===0&&(S.shields||0)<Rg.serie.scudi_max){S.shields=(S.shields||0)+1;S.set={...(S.set||{}),t:Date.now(),u:1};}
 }
}
onBeforeSave(()=>{if(S.path?.loc)ppAll();ensureRev();dayTick();}); // ppAll: porta subito S.path.loc (v0.91) in S.path.pp

/* ---------- ripasso a intervalli (sezione 5) ----------
   Una struttura entra nel calendario quando arriva a maestria 2 (nell'aspetto del passo: 'o.femur', 'm.…', 'oi.…', 'fn.…').
   Intervalli 1, 3, 7, 14, 30, 60 giorni (poi resta a 60). Una risposta di richiamo giusta (lezione, Palestra, prova, ripasso)
   vale come ripasso se la struttura scade entro 1 giorno: passa all'intervallo successivo. Una risposta sbagliata la riporta a
   1 giorno (la maestria scende di 1 dove si gioca). Con una data d'esame sul pianeta gli intervalli si accorciano: ogni struttura
   ha almeno 2 ripassi prima della data. Numeri in regole.json, «ripasso». */
const RV=()=>S.rev||(S.rev={});
const INT=()=>R()?.ripasso?.intervalli||[1,3,7,14,30,60];
const tdn=()=>dayNum(today());
const isoDay=n=>new Date(n*864e5).toISOString().slice(0,10);
export const dueDay=r=>dayNum(r.due);
let KI=null,KIm=null,KIp=null;
// indice delle chiavi del percorso: chiave → {sid, ps, sat, pls (id dei pianeti)}; satellite → chiavi
function kidx(){
 if(KI&&KIm===app.MAPPA&&KIp===app.PERCORSO)return KI;
 KI={k:new Map(),s:new Map()};KIm=app.MAPPA;KIp=app.PERCORSO;
 for(const p of allPl())for(const sat of satelliti(p).flatMap(s=>[s,...ospiti(s)])){
  const ks=[];
  for(const ps of passi(sat)){if(ps.tipo==='progetto'||!Array.isArray(ps.strutture))continue;
   for(const sid of ps.strutture){const k=key(sid,ps.aspetto);ks.push([k,sid,ps]);
    const e=KI.k.get(k);if(e)e.pls.add(p.id);else KI.k.set(k,{sid,ps,sat,pls:new Set([p.id])});}}
  KI.s.set(sat.id,ks);
 }
 return KI;
}
// Migrazione da BodyMania (v0.104.0, scelta dell'autore del 01/12/2026): la maestria dei giochi liberi (BodyMania e Palestra libera) usa
// chiavi diverse da quelle del Percorso: '3d:<serie>:<nome inglese>', le parti del cervello 2D 'b.<id>' e i gruppi di ossa del 2D ('femore').
// Arrivate dal server, diventano le chiavi del Percorso al massimo a maestria 1 («visto»: vanno confermate in lezione o con «Lo so già»);
// una chiave del Percorso non scende mai. Le ossa singole 'o.<slug>' hanno già la stessa chiave e restano come sono.
const slugOf=t=>String(t).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const L3D={ossa:'o.',ricomponi:'o.',muscoli:'m.',reperi:'r.',oi:'oi.',ponte:'oi.'};
/**
 * Chiavi del Percorso corrispondenti a una chiave dei giochi liberi (vedi il commento sopra).
 * @param {string} k chiave di BodyMania o della Palestra libera ('3d:<serie>:<nome>', 'b.<id>', gruppo del 2D)
 * @returns {string[]} chiavi del Percorso ('o.', 'm.', 'r.', 'oi.', 'n.'), vuoto se non ce ne sono
 */
export function legacyTargets(k){
 const m=/^3d:([a-z]+):(.+)$/.exec(k);
 if(m){const pre=L3D[m[1]];return pre?[pre+slugOf(m[2].split('|')[0])]:[];}
 const nf=f=>Object.entries(app.LEZ?.neuro||{}).filter(([,v])=>[].concat(v.fig||[]).includes(f)).map(([id])=>id);
 if(k.startsWith('b.'))return nf(k);
 if(app.MODS?.cervello?.byId?.[k]?.m)return nf('g:'+k); // gruppo del cervello 2D (lobi e aree)
 const g=app.MODS?.corpo?.byId?.[k];
 return g&&Array.isArray(g.m)&&!k.startsWith('o.')?g.m.filter(x=>x.startsWith('o.')):[];
}
const pathKey=k=>[app.PERCORSO,...Object.values(app.PERCORSI||{})].some(x=>x&&withPercorso(x.id,()=>kidx().k.has(k)));
// keys: chiavi della maestria arrivate dal server; restituisce quante chiavi del Percorso sono diventate «viste»
// Se i contenuti non sono ancora caricati (sincronizzazione dalla schermata di avvio) le chiavi aspettano in S.legacyQ: legacyFlush() le converte dopo.
export function fromLegacy(keys){
 if(!ready()||!app.PERCORSI){if(keys.length){const q=new Set(S.legacyQ||[]);keys.forEach(k=>q.add(k));S.legacyQ=[...q].slice(-5000);}return 0;}
 let n=0;const done=new Set();
 for(const k of keys)if((S.mastery[k]||0)>0)for(const t of legacyTargets(k))
  if(!done.has(t)&&!(S.mastery[t]>0)&&pathKey(t)){S.mastery[t]=1;done.add(t);n++;}
 return n;
}
/**
 * Converte le chiavi di BodyMania rimaste in attesa (S.legacyQ) quando i contenuti sono pronti; aggiunge il numero a S.legacy.
 * Non chiama save().
 * @returns {number} chiavi del Percorso diventate «viste»
 */
export function legacyFlush(){const q=S.legacyQ;if(!q?.length||!ready())return 0;delete S.legacyQ;const n=fromLegacy(q);if(n)S.legacy=(S.legacy||0)+n;return n;}
export const legacyText=n=>`🧭 Dai tuoi progressi di BodyMania: ${n} ${n===1?'struttura segnata come vista':'strutture segnate come viste'} nella Galassia.`;
// chiavi di un satellite con dati usabili (le strutture con un dato segnalato non contano)
export function satKeys(sat){const L=kidx().s.get(sat.id)||[],seen=new Set();
 return L.filter(([k,sid,ps])=>!seen.has(k)&&seen.add(k)&&usable({...ps,strutture:[sid]}).length).map(x=>x[0]);}
/**
 * @param {string} k chiave della maestria
 * @returns {{sid: string, ps: object, sat: object, pls: Set<string>}|null} dove sta la chiave nella galassia aperta
 */
export const revEntry=k=>kidx().k.get(k)||null;
export const rev=k=>RV()[k]||null;
// date d'esame per pianeta {id: 'AAAA-MM-GG'}, giorni che mancano all'esame più vicino dei pianeti della chiave (null = nessuno)
export const exams=()=>(S.set&&S.set.date_esame)||{};
function examLeft(k){
 const e=revEntry(k);if(!e)return null;const t=tdn();let best=null;
 for(const p of e.pls){const d=exams()[p];if(!d)continue;const left=dayNum(d)-t;if(left>0&&(best===null||left<best))best=left;}
 return best;
}
// giorni fino al prossimo ripasso con l'intervallo i, accorciati se c'è un esame: almeno 2 ripassi prima della data
function nextGap(k,i){const n=INT()[Math.min(i,INT().length-1)],left=examLeft(k);return left===null?n:Math.max(1,Math.min(n,Math.floor(left/2)));}
const stamp=r=>{r.t=Date.now();r.u=1;};
// nuove strutture a maestria 2 → nel calendario, tornano domani
function ensureRev(){
 if(!ready())return;const t=tdn(),min=R().ripasso?.da_maestria??2;
 for(const [k,e] of kidx().k)if(!RV()[k]&&mastery(k)>=min){const r={i:0,due:isoDay(t+nextGap(k,0))};stamp(r);RV()[k]=r;fleetContrib(e.pls);} // contributo agli equipaggi
}
// risposta su una struttura: true se vale come ripasso fatto (per i +2 XP del ripasso)
// v0.214.0: risposte sbagliate e giuste per voce (S.ans {chiave: {e, g, u}}), inviate ad answer_counts: il cruscotto dell'ente
// mostra le domande più sbagliate dai membri. Contano tutte le risposte, anche prima che la voce entri nel ripasso.
const ANS_ID=/^[a-z]{1,2}\.[a-z0-9._-]{1,100}$/;
function countAnswer(k,ok){if(!ANS_ID.test(k))return;const A=S.ans||(S.ans={}),a=A[k]||(A[k]={e:0,g:0});if(ok)a.g++;else a.e++;a.u=1;}
/**
 * Registra una risposta per il ripasso: conta giuste e sbagliate (S.ans, per answer_counts); sbagliata = la voce torna domani;
 * giusta di richiamo su una voce che scade entro regole.ripasso.entro_giorni = intervallo successivo e contributo agli equipaggi
 * (fleetContrib). Cambia S.rev (u = da inviare a review_items). Non chiama save().
 * @param {string} k chiave della maestria
 * @param {boolean} ok risposta giusta
 * @param {boolean} [recall=true] false per le risposte a scelta (non valgono come ripasso)
 * @returns {boolean} true se vale come ripasso fatto (per i +2 XP)
 */
export function reviewAnswer(k,ok,recall=true){
 countAnswer(k,ok);
 if(!ready())return false;const r=RV()[k];if(!r)return false;const t=tdn();
 if(!ok){r.i=0;r.due=isoDay(t+1);stamp(r);return false;}
 if(!recall||dueDay(r)>t+(R().ripasso?.entro_giorni??1))return false;
 r.i=Math.min(r.i+1,INT().length-1);r.due=isoDay(t+nextGap(k,r.i));stamp(r);
 fleetContrib(kidx().k.get(k)?.pls); // ripassata in tempo: contributo agli equipaggi
 return true;
}
// giochi della Palestra (Trova, Ricomponi…): ogni risposta conta come richiamo sulla chiave della struttura
onBump((id,d)=>{if(d)reviewAnswer(id,d>0,true);});
// chiavi scadute (oggi o prima) e usabili, le più in ritardo prima, a parità quelle con maestria più bassa
function dueKeys(excl){
 const t=tdn(),out=[];
 for(const [k,r] of Object.entries(RV())){if(excl.has(k)||dueDay(r)>t)continue;const e=revEntry(k);if(!e||!isMine(corsoNav(e.sat))||!usable({...e.ps,strutture:[e.sid]}).length)continue;out.push(k);}
 return out.sort((a,b)=>dueDay(RV()[a])-dueDay(RV()[b])||mastery(a)-mastery(b));
}
// ripassi di oggi: scelti una volta al giorno (al massimo 10); quelli rimandati non contano come scaduti per la luce
export function daily(){
 const t=today();
 if(!S.revDay||S.revDay.d!==t)S.revDay={d:t,keys:dueKeys(new Set()).slice(0,R().ripasso.al_giorno)};
 return S.revDay;
}
const overdue=()=>{const t=tdn();return new Set(daily().keys.filter(k=>RV()[k]&&dueDay(RV()[k])<=t));};
/**
 * @returns {string[]} chiavi dei ripassi di oggi ancora scadute
 */
export const dailyLeft=()=>[...overdue()];
// «Altre 10»: aggiunge ai ripassi di oggi le prossime scadute
export function moreDaily(){const d=daily(),add=dueKeys(new Set(d.keys)).slice(0,R().ripasso.altre);d.keys.push(...add);return add;}
/**
 * @returns {number} quante altre chiavi scadute si potrebbero aggiungere ai ripassi di oggi
 */
export const moreAvail=()=>dueKeys(new Set(daily().keys)).length;
// posti {sid, ps} per una lezione di ripasso
export const slotsOf=ks=>ks.map(k=>revEntry(k)).filter(Boolean).map(e=>({sid:e.sid,ps:e.ps}));
// «Ripassa questo satellite»: le sue strutture già nel calendario, prima le scadute, poi le più deboli, poi quelle che scadono prima
export function satReview(sat){
 const t=tdn(),ks=satKeys(sat).filter(k=>RV()[k]);
 const od=k=>dueDay(RV()[k])<=t?0:1;
 return ks.sort((a,b)=>od(a)-od(b)||mastery(a)-mastery(b)||dueDay(RV()[a])-dueDay(RV()[b])).slice(0,R().ripasso.satellite);
}
// data d'esame di un pianeta ('' = nessuna): le strutture del pianeta che scadono troppo tardi si avvicinano subito
export function setExam(pid,d){
 const de={...exams()};if(d)de[pid]=d;else delete de[pid];
 S.set={...(S.set||{}),date_esame:de,t:Date.now(),u:1};
 if(!d)return;const t=tdn();
 for(const [k,r] of Object.entries(RV())){const left=examLeft(k);if(left===null)continue;const lim=t+Math.max(1,Math.floor(left/2));if(dueDay(r)>lim){r.due=isoDay(lim);stamp(r);}}
}
/**
 * @param {string} d giorno 'AAAA-MM-GG'
 * @returns {number} giorni da oggi (negativo se passato)
 */
export const daysTo=d=>dayNum(d)-tdn();

/* ---------- esame del pianeta (fase 2, sezione 4) ----------
   Si apre con tutti i satelliti del pianeta accesi. 20 domande (almeno 3 per satellite, almeno una per tipo di passo), 60 secondi
   ciascuna, senza aiuti né cuori; poi un caso clinico senza tempo. Superato con almeno 16 giuste e il caso risolto: il nodo del
   pianeta va a 'acceso' in path_progress (titolo «Esperto di…») e +250 XP una volta sola. Numeri in regole.json, «esame».
   S.path.esami {pianeta: {keys, caso, n, best, t}}: domande e caso dell'ultimo tentativo (non si ripetono), tentativi, miglior punteggio. */
const EX=()=>P().esami||(P().esami={});
export const examMissing=pl=>satelliti(pl).filter(s=>!lit(s)).length;
export const examOpen=pl=>satelliti(pl).length>0&&examMissing(pl)===0;
/**
 * @param {object} pl pianeta
 * @returns {boolean} true se l'esame è superato: nodo 'acceso' in path_progress, o in S.path.pp se il pianeta è parziale nella galassia
 */
export const examPassed=pl=>fullPl(pl)?node(pl.id)?.stato==='acceso':!!ppNode(pl.id);
export const examDate=pl=>fullPl(pl)?node(pl.id)?.fatto_il:ppNode(pl.id)?.fatto_il;
export const examLast=pl=>EX()[pl.id]||null;
// «Esperto dell'arto inferiore», «Esperto della testa e collo», «Esperto del …»; un titolo scritto nella mappa (pl.titolo) vince
export function expertTitle(pl){
 if(pl.titolo)return pl.titolo;
 const n=String(pl.nome||''),l=n.charAt(0).toLowerCase()+n.slice(1),w=l.split(' ')[0];
 return 'Esperto '+(/^[aeiouh]/.test(l)?"dell'":/a$/.test(w)?'della ':/i$/.test(w)?'delle ':'del ')+l;
}
const mix=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
// domande dell'esame {sid, ps, sat}: prima quelle che non erano nell'ultimo tentativo (le altre solo se mancano strutture)
export function examSlots(pl){
 const E=R().esame,sats=satelliti(pl),TIPI=[...new Set(sats.flatMap(s=>passi(s).map(p=>p.tipo)))].filter(t=>t!=='progetto'),last=new Set(examLast(pl)?.keys||[]),seen=new Set(),all=[];
 for(const sat of sats)for(const ps of passi(sat)){if(ps.tipo==='progetto')continue;
  for(const sid of usable(ps)){const k=key(sid,ps.aspetto);if(seen.has(k))continue;seen.add(k);all.push({sid,ps,sat,k,rep:last.has(k)?1:0});}}
 const cand=mix(all).sort((a,b)=>a.rep-b.rep),out=[],cnt=new Map(),per=Math.min(E.per_satellite,Math.floor(E.domande/Math.max(1,sats.length)));
 const take=x=>{out.push(x);cand.splice(cand.indexOf(x),1);cnt.set(x.sat.id,(cnt.get(x.sat.id)||0)+1);};
 // almeno una per tipo di passo, nel satellite che ne ha meno
 for(const t of TIPI){const c=cand.filter(x=>x.ps.tipo===t).sort((a,b)=>a.rep-b.rep||(cnt.get(a.sat.id)||0)-(cnt.get(b.sat.id)||0))[0];if(c)take(c);}
 // almeno 3 per satellite
 for(const sat of sats)while((cnt.get(sat.id)||0)<per){const c=cand.find(x=>x.sat===sat);if(!c)break;take(c);}
 while(out.length<E.domande&&cand.length)take(cand[0]);
 return mix(out).map(({sid,ps,sat})=>({sid,ps,sat}));
}
// satellite del pianeta a cui appartiene la risposta del caso (per l'ipotesi «Quale distretto è coinvolto?»)
export function caseSat(pl,c){
 const L=satelliti(pl);
 const ids=caseIds(c);
 return L.find(s=>s.passi.some(ps=>Array.isArray(ps.strutture)&&ids.some(id=>ps.strutture.includes(id))))||L[0];
}
// all'inizio del tentativo: domande e caso di questo tentativo diventano «l'ultimo tentativo»
export function examStart(pl,slots,caso){
 const o=examLast(pl)||{};EX()[pl.id]={...o,keys:slots.map(s=>key(s.sid,s.ps.aspetto)),caso:caso?.id||null,n:(o.n||0)+1,t:Date.now()};
}
/**
 * @param {object} pl pianeta
 * @param {number} ok risposte giuste del tentativo: aggiorna il miglior punteggio in S.path.esami
 */
export function examDone(pl,ok){const o=EX()[pl.id];if(o)o.best=Math.max(o.best||0,ok);}
// superato: titolo e XP solo la prima volta (ritorna true se è la prima)
export function examPass(pl,stelle){
 const first=!examPassed(pl);
 if(fullPl(pl))setNode(pl.id,{stato:'acceso',stelle,fatto_il:new Date().toISOString()});else if(first)ppSet(pl.id,new Date().toISOString());
 if(first){gain(R().esame.xp,true,[pl.id]);rwHooks.forEach(f=>{try{f([{t:'esame',pl}]);}catch(e){}});}
 return first;
}
// i 2 satelliti più deboli: più errori in questo esame, poi luce più bassa, poi maestria media più bassa
export function weakSats(pl,res){
 const avg=s=>{const ks=satKeys(s);return ks.length?ks.reduce((a,k)=>a+mastery(k),0)/ks.length:0;};
 const err=s=>res.filter(r=>r.sat===s&&!r.ok).length;
 return satelliti(pl).slice().sort((a,b)=>err(b)-err(a)||light(a)-light(b)||avg(a)-avg(b)).slice(0,2);
}

/* ---------- Palestra per zone (fase 2, terzo rilascio): una zona della figura è un satellite ----------
   Corso delle zone: quello della figura aperta (corpo → muscolo-scheletrico, cervello → neurologia); negli altri moduli niente zone. */
// nei percorsi in cui il corso non c'è ma ha satelliti ospiti (UCBM) le zone sono gli ospiti (pianeti() e satelliti() li danno)
export const zoneCorso=()=>{const m=app.MOD?.id;const c=m==='corpo'?corpoCorso():m==='cervello'?[...corsi(),...corsiOspiti()].find(c=>c.modulo===m)||null:null; // cuore e polmoni: niente zone
 return c&&pianeti(c).length?c:null;};
// nel corpo le strutture della figura sono gli id del passo; in neurologia le voci del passo «strutture» con le loro parti del cervello 2D
const zoneIds=(ps)=>ps.strutture.flatMap(x=>isNeuro(x)?nfig(x):[x]);
const zstep=c=>c&&c.modulo==='cervello'?'strutture':'ossa';
// satelliti che contengono una struttura toccata sulla figura (un osso condiviso sta in più zone): prima quelli in cui l'osso ha meno
// compagni nel passo delle ossa (il femore porta alla coscia, poi ginocchio e anca), a parità nell'ordine del percorso
export function satsOf(sid,c=corpoCorso()){
 const has=ps=>Array.isArray(ps.strutture)&&zoneIds(ps).includes(sid);
 const nb=sat=>{const ps=passi(sat).find(p=>p.tipo===zstep(c)&&has(p));return ps?zoneIds(ps).length:999;};
 return satelliti(null,c).filter(sat=>passi(sat).some(has)).map((s,i)=>({s,i,n:nb(s)})).sort((a,b)=>a.n-b.n||a.i-b.i).map(x=>x.s);
}
// strutture della figura della zona (per evidenziarla): ossa nel corpo, parti del cervello in neurologia
export const zoneBones=sat=>passi(sat).filter(ps=>ps.tipo==='ossa'||ps.tipo==='strutture').flatMap(ps=>usable(ps).flatMap(x=>isNeuro(x)?nfig(x):[x]));
// maestria media della zona (tutte le chiavi del satellite, 0–3) e quota delle chiavi viste almeno una volta
export function zoneAvg(sat){const ks=satKeys(sat);return ks.length?ks.reduce((a,k)=>a+mastery(k),0)/ks.length:0;}
const zoneSeen=sat=>satKeys(sat).some(k=>mastery(k)>0||(S.seen||{})[k]);
// zone deboli: tra quelle già cominciate le N con la maestria media più bassa; se sono meno di N, le prossime nell'ordine del percorso
export function weakZones(c=corpoCorso()){
 const n=R().palestra.zone_deboli,L=satelliti(null,c).filter(s=>satKeys(s).length),on=L.filter(zoneSeen);
 const out=on.slice().sort((a,b)=>zoneAvg(a)-zoneAvg(b)).filter(s=>zoneAvg(s)<R().maestria.max).slice(0,n);
 for(const s of L)if(out.length<n&&!out.includes(s)&&!zoneSeen(s))out.push(s);
 return out;
}

/* ---------- luce del pianeta (v0.79.0) ----------
   Da iniziare: grigio, senza alone, con un velo scuro. Durante il percorso si accende man mano (avanzamento medio dei passi).
   Dopo l'esame superato: luce piena, che si abbassa piano piano quando si avvicina il ripasso delle sue strutture (ogni struttura
   resta piena nella prima metà del suo intervallo, poi cala fino alla scadenza); non torna mai scuro come all'inizio.
   «Da ripassare» (con l'orologio) quando uno dei suoi satelliti lo è o, dopo l'esame, quando la freschezza scende sotto 1 − luce_min. Numeri in regole.json, «luce_pianeta». */
export const PSTATI={nuovo:'Da iniziare',corso:'In corso',pronto:"Pronto per l'esame",esperto:'Completato',ripassare:'Da ripassare'};
const LG=()=>({min_corso:.25,max_corso:.85,min_esperto:.45,meta_intervallo:.5,...(R()?.luce_pianeta||{})});
// freschezza delle strutture del pianeta nel calendario: 1 appena ripassate, 0 alla scadenza
export function planetFresh(pl){
 const t=tdn(),m=LG().meta_intervallo,ks=new Set(satelliti(pl).flatMap(satKeys));let n=0,sum=0;
 for(const k of ks){const r=RV()[k];if(!r)continue;const I=INT()[Math.min(r.i,INT().length-1)],left=dueDay(r)-t;
  sum+=Math.max(0,Math.min(1,left/(I*(1-m)||1)));n++;}
 return n?sum/n:1;
}
/**
 * Luce del pianeta sulla mappa (vedi il commento della sezione).
 * @param {object} pl pianeta
 * @returns {{st: 'nuovo'|'corso'|'pronto'|'esperto'|'ripassare', v: number, p: number, f?: number, lit: number, n: number}}
 *   stato, intensità della luce 0–1, avanzamento medio dei passi, freschezza (dopo l'esame), satelliti accesi e totali
 */
export function planetGlow(pl){
 const G=LG(),ss=satelliti(pl),ps=ss.flatMap(passi);
 const p=ps.length?ps.reduce((a,x)=>a+(stepDone(x)?1:x.tipo==='progetto'?0:stepPct(x)),0)/ps.length:0;
 const rp=ss.some(s=>look(s)==='ripassare'),lit_=ss.filter(lit).length;
 if(examPassed(pl)){const f=planetFresh(pl);return {st:rp||f<1-(R()?.ripasso?.luce_min??.7)?'ripassare':'esperto',v:G.min_esperto+(1-G.min_esperto)*f,p:1,f,lit:lit_,n:ss.length};}
 if(p<=0&&ss.every(s=>satState(s)==='nuovo'))return {st:'nuovo',v:0,p:0,lit:0,n:ss.length};
 return {st:rp?'ripassare':lit_===ss.length?'pronto':'corso',v:G.min_corso+(G.max_corso-G.min_corso)*p,p,lit:lit_,n:ss.length};
}

/* ---------- corsi nel logo di caricamento (v0.80.0) ----------
   S.logo [{id, st}] in ordine di corso: st '' (mai iniziato), 'iniziato', 'completato' (tutti i pianeti con l'esame superato).
   Calcolato prima di ogni salvataggio, così la schermata di avvio lo disegna subito, prima di caricare i contenuti (gate.js). */
function logoTick(){
 if(!ready())return;
 const on=new Set(corsi()),out=app.MAPPA.corsi.map(c=>{
  let st='';
  if(on.has(c)){const pl=pianeti(c),g=pl.map(planetGlow);if(g.length&&pl.every(examPassed))st='completato';else if(g.some(x=>x.st!=='nuovo'))st='iniziato';}
  else{const ids=new Set();for(const p of c.pianeti||[]){ids.add(p.id);for(const s of p.satelliti||[]){ids.add(s.id);for(const x of s.passi||[])ids.add(x.id);}}
   const ns=P().nodes;if((c.pianeti||[]).length&&c.pianeti.every(p=>ns[p.id]?.stato==='acceso'))st='completato';else if(Object.keys(ns).some(id=>ids.has(id)))st='iniziato';}
  return {id:c.id,st};});
 if(JSON.stringify(out)!==JSON.stringify(S.logo||null))S.logo=out;
}
onBeforeSave(logoTick);
