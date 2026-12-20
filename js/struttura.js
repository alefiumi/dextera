/* Struttura pubblicata dal gestionale (fase 3, rilascio 5): vale sopra content/mappa.json, content/percorsi/*.json, i quesiti e i casi clinici.
   Il server (dextera_struttura(), anche senza account) dà l'ultima versione: {numero, struttura: [righe]}, una riga per nodo cambiato:
   {ambito: 'mappa' | <percorso>, id, tipo, dati, nuovo, tolto}. Nella mappa «dati» ha solo i campi cambiati (null = campo tolto) o tutti
   i campi di un nodo nuovo; in un percorso è il nodo intero. Seconda parte: ambito 'domande' (tipo 'domanda', id del quesito, dati = il
   quesito intero con il passo dove sta: {passo, d, o, x, c?, s?, u?}) e ambito 'casi' (tipo 'caso', id '<modulo>.<caso>', dati = il caso
   intero: {clues, a, opts, r, mid?, bid?}); tolto = esce dal suo passo / non si usa più. Copia sul telefono in localStorage (dextera-struttura), così vale anche
   offline. v0.230.0 (Corso Standard ABA, fase 6): una riga di un satellite della mappa può avere «leggi» ({sezioni: [{titolo, testo, lunga,
   misura}], registrazione}, schede di «Leggi e guarda» scritte nell'editor del gestionale, admin/schede.js) e «strategia» (testo): put()
   li mette sul satellite sopra quelli dei file (content.js applica la struttura dopo mergeQuiz, che li prende da content/aba.json e
   content/luiss.json); null = tolti. applica() non ha dipendenze: la usa anche il gestionale (admin/struttura.js) per l'anteprima e i controlli. Le stesse regole
   sono in atlante/build/importa_struttura.py, che riporta una versione nei file: tenerle uguali. */
import {SUPABASE_URL,SUPABASE_KEY} from './config.js';

const KEY='dextera-struttura';
let mem=null;
export function strutturaCfg(){
 if(mem)return mem;
 try{const c=JSON.parse(localStorage.getItem(KEY)||'null');mem=c&&typeof c==='object'&&Array.isArray(c.struttura)?c:{numero:0,struttura:[]};}
 catch(e){mem={numero:0,struttura:[]};}
 return mem;
}

const LV={corso:0,pianeta:1,satellite:2,passo:3};
const KIDS={corso:'pianeti',pianeta:'satelliti',satellite:'passi'};
const UP=['','corso','pianeta','satellite'];
// indice dei nodi della mappa: id → {n: nodo, tipo, arr: elenco che lo contiene, par: genitore}
export function indice(mappa){
 const I=new Map();
 for(const c of mappa.corsi||[]){I.set(c.id,{n:c,tipo:'corso',arr:mappa.corsi,par:null});
  for(const p of c.pianeti||[]){I.set(p.id,{n:p,tipo:'pianeta',arr:c.pianeti,par:c});
   for(const s of p.satelliti||[]){I.set(s.id,{n:s,tipo:'satellite',arr:p.satelliti,par:p});
    for(const ps of s.passi||[])I.set(ps.id,{n:ps,tipo:'passo',arr:s.passi,par:s});}}}
 return I;
}
const put=(n,d)=>{for(const [k,v] of Object.entries(d||{})){if(k==='genitore')continue;if(v===null)delete n[k];else n[k]=JSON.parse(JSON.stringify(v));}};

/* Catalogo dei percorsi (Universo, v0.175.0, file 20270103090000_dextera_catalogo.sql): righe {ambito: 'catalogo', tipo: 'percorso', id: <percorso>,
   dati: {nome?, descrizione?, nascosto?, bozza?, ordine?}, nuovo, tolto}. Cambiano content/index.json → percorsi: nome e descrizione, nascosto (non
   si offre in «Cosa studi?»: chi l'ha già scelto lo tiene), bozza (etichetta), ordine (posizione nel catalogo, 1 = primo), tolto (sparisce: chi lo
   aveva torna al percorso completo; il percorso completo non si toglie né si nasconde). Un percorso nuovo nasce vuoto ({id, nome, nodi: []}) e i
   suoi nodi sono righe con ambito = id del percorso, come per quelli dei file. Ogni voce del catalogo senza file riceve un percorso vuoto, così
   anche Fisioterapia e Medicina si riempiono dal gestionale. Si applica prima dei nodi dei percorsi. */
export const CAT_CAMPI=['nome','descrizione','nascosto','bozza','ordine','riservato','solo_enti','vetrina']; // riservato: v0.176.0, enti.js; solo_enti e vetrina: v0.192.0 (percorso.js)
export const RISERVATI=new Set(['app','mappa','catalogo','domande','casi','tutto']);
export function applicaCatalogo(cat,PERC,righe){
 const err=[];if(!Array.isArray(cat))return err;
 const pos=new Map(cat.map((x,i)=>[x.id,i+1]));
 for(const r of righe||[]){
  if(!r||r.ambito!=='catalogo'||r.tipo!=='percorso')continue;
  const i=cat.findIndex(x=>x.id===r.id);
  if(r.tolto){if(r.id==='base'){err.push('base: il percorso completo non si toglie');continue;}if(i>=0)cat.splice(i,1);if(PERC)delete PERC[r.id];continue;}
  const d=r.dati||{};
  if(i<0){if(RISERVATI.has(r.id)){err.push(`${r.id}: id riservato`);continue;}const x={id:r.id,gest:true};put(x,d);if(!x.nome)x.nome=r.id;cat.push(x);pos.set(r.id,cat.length);continue;}
  const x=cat[i];put(x,d);if(x.id==='base'){delete x.nascosto;delete x.riservato;delete x.solo_enti;}
 }
 // posizione: «ordine» se c'è, altrimenti quella nel file (i nuovi in fondo); a parità vince chi l'ha scelta
 const k=x=>x.ordine!=null?x.ordine-0.5:pos.get(x.id);
 cat.sort((a,b)=>k(a)-k(b));
 if(PERC)for(const x of cat)if(!PERC[x.id])PERC[x.id]={id:x.id,nome:x.nome,formato:1,nodi:[],vuoto:true};
 return err;
}

// applica le righe alla mappa e ai percorsi ({id: file del percorso}); restituisce l'elenco dei problemi (righe che non si sono potute
// applicare: genitore che non c'è, tipo diverso…), vuoto se è andato tutto bene. quiz: ricalcola «in arrivo» dei corsi a quiz (solo
// nell'app, dove i satelliti hanno già i passi dei file dei quesiti; nei file della mappa non li hanno)
// Q: quesiti {id: quesito} (app.UCBM); casi: {corpo, neuro, cuore, polmoni: elenco dei casi del modulo}; senza, le righe di domande e casi
// si saltano
export function applica(mappa,PERC,righe,{quiz=false,Q=null,casi=null,cat=null}={}){
 const err=[];
 if(cat)err.push(...applicaCatalogo(cat,PERC,righe||[]));
 if(!mappa||!Array.isArray(righe)||!righe.length)return err;
 const M=righe.filter(r=>r&&r.ambito==='mappa'&&LV[r.tipo]!==undefined).sort((a,b)=>LV[a.tipo]-LV[b.tipo]);
 const quizIn=new Set(),touched=new Set();
 for(const r of M){
  const I=indice(mappa),x=I.get(r.id),d=r.dati||{};
  if(r.tolto){if(x){x.arr.splice(x.arr.indexOf(x.n),1);}continue;}
  if(x&&x.tipo!==r.tipo){err.push(`${r.id}: nella mappa è un ${x.tipo}, non un ${r.tipo}`);continue;}
  if(d.genitore!==undefined&&r.tipo!=='corso'){
   const g=I.get(d.genitore);
   if(!g||g.tipo!==UP[LV[r.tipo]]){err.push(`${r.id}: il genitore «${d.genitore}» non c'è nella mappa`);continue;}
   const arr=g.n[KIDS[g.tipo]]||(g.n[KIDS[g.tipo]]=[]);
   if(x&&x.arr!==arr){x.arr.splice(x.arr.indexOf(x.n),1);arr.push(x.n);}
   if(!x){const n={id:r.id};put(n,d);if(KIDS[r.tipo])n[KIDS[r.tipo]]=[];arr.push(n);if(r.tipo==='passo')touched.add(g.n);continue;}
   if(r.tipo==='passo')touched.add(g.n);
  }else if(!x){
   if(r.tipo!=='corso'){err.push(`${r.id}: nodo nuovo senza genitore`);continue;}
   const n={id:r.id};put(n,d);n.pianeti=[];(mappa.corsi||(mappa.corsi=[])).push(n);continue;
  }
  put(x.n,d);
  if(r.tipo==='passo')touched.add(x.par);
  if(r.tipo==='corso'&&'in_arrivo' in d)quizIn.add(r.id);
 }
 for(const s of touched)if(Array.isArray(s.passi))s.passi.sort((a,b)=>(a.n??99)-(b.n??99));
 // domande: il quesito esce dal passo dove stava ed entra in quello di «passo» (sat e numero del passo dal passo)
 const D=Q?righe.filter(r=>r&&r.ambito==='domande'&&r.tipo==='domanda'):[];
 if(D.length){
  const I=indice(mappa),steps=[...I.values()].filter(x=>x.tipo==='passo'&&Array.isArray(x.n.strutture));
  for(const r of D){
   const d=r.dati||{},st=r.tolto?null:I.get(d.passo);
   if(!r.tolto&&(!st||st.tipo!=='passo')){err.push(`${r.id}: il passo «${d.passo}» non c'è`);continue;}
   if(st&&!Array.isArray(st.n.strutture)){err.push(`${r.id}: il passo «${d.passo}» usa tutte le strutture`);continue;}
   // v0.249.0: se il passo di destinazione ha già il quesito resta al suo posto; altrimenti esce dai passi dei satelliti originali (non da
   // quelli delle copie dell'editor, che hanno «origine» e il loro elenco) ed entra in fondo al passo nuovo
   const gia=!!st&&st.n.strutture.includes(r.id);
   if(!gia)for(const x of steps){if(x.par?.origine&&!r.tolto)continue;const i=x.n.strutture.indexOf(r.id);if(i>=0)x.n.strutture.splice(i,1);}
   if(r.tolto){delete Q[r.id];continue;}
   const q={sat:st.par.id,p:st.n.n};for(const k of ['d','o','x','c','s','u'])if(d[k]!=null)q[k]=JSON.parse(JSON.stringify(d[k]));
   // tabella, trappola, tipo e ordine fisso (LUISS, ABA): dalla riga se li ha (v0.253.0, null = tolto), altrimenti quelli del quesito dei file;
   // l'ordine fisso vale solo se le opzioni sono ancora quante erano
   // v0.273.0: anche «dr» (dato da ricordare: nome, data, sigla, formula, elenco; null = tolto)
   const old=Q[r.id]||{};for(const k of ['tb','t','ty','f','dr']){const v=k in d?d[k]:old[k];if(v!=null)q[k]=JSON.parse(JSON.stringify(v));}
   if(q.f&&!(Array.isArray(q.f)&&q.f.length===(q.o||[]).length))delete q.f;
   Q[r.id]=q;if(!gia)st.n.strutture.push(r.id);
  }
 }
 // casi clinici: sostituiti, aggiunti o tolti nell'elenco del loro modulo
 if(casi)for(const r of righe){
  if(!r||r.ambito!=='casi'||r.tipo!=='caso')continue;
  const [mod,id]=String(r.id).split('.'),arr=casi[mod];
  if(!Array.isArray(arr)){err.push(`${r.id}: modulo «${mod}» senza casi`);continue;}
  const i=arr.findIndex(c=>c.id===id);
  if(r.tolto){if(i>=0)arr.splice(i,1);continue;}
  const c={id,...JSON.parse(JSON.stringify(r.dati||{}))};if(mod==='neuro')c.src='neuro';
  if(i>=0)arr[i]=c;else arr.push(c);
 }
 copiaOrigine(mappa);
 // corsi a quiz: un pianeta senza passi resta «in arrivo», il corso si apre appena un pianeta è pronto (come mergeQuiz in content.js)
 if(quiz&&M.length)for(const c of mappa.corsi||[]){
  if(!c.quiz&&c.id!=='ucbm')continue;
  for(const p of c.pianeti||[]){for(const s of p.satelliti||[]){if((s.passi||[]).length)delete s.in_arrivo;else s.in_arrivo=true;}if((p.satelliti||[]).some(s=>(s.passi||[]).length))delete p.in_arrivo;else p.in_arrivo=true;}
  if(!quizIn.has(c.id)){if((c.pianeti||[]).some(p=>!p.in_arrivo))delete c.in_arrivo;else c.in_arrivo=true;}
 }
 for(const [pid,P] of Object.entries(PERC||{})){
  if(!P||!Array.isArray(P.nodi))continue;
  for(const r of righe){
   if(!r||r.ambito!==pid||LV[r.tipo]===undefined)continue;
   const i=P.nodi.findIndex(n=>n.id===r.id);
   if(r.tolto){if(i>=0)P.nodi.splice(i,1);continue;}
   const n={id:r.id,tipo:r.tipo,...JSON.parse(JSON.stringify(r.dati||{}))};
   if(i>=0)P.nodi[i]=n;else P.nodi.push(n);
  }
 }
 return err;
}

// applica la versione salvata sul telefono (dopo refreshStruttura); restituisce il numero della versione applicata (0 = nessuna)
/* v0.244.0 (editor delle galassie, fase E2b): copie di un elemento della mappa, con «origine» = id dell'elemento copiato. Un satellite copiato
   senza passi (corsi a quiz: i passi vengono dai file dei quesiti, uniti per id del satellite) prende quelli dell'originale con l'id nuovo
   (<satellite>.<n>, origine = passo di partenza); se non le ha, anche schede di «Leggi e guarda» e strategia. Idempotente. */
export function copiaOrigine(mappa){
 if(!mappa)return;const I=indice(mappa);
 for(const x of I.values()){if(x.tipo!=='satellite'||!x.n.origine)continue;const o=I.get(x.n.origine)?.n,s=x.n;if(!o)continue;
  if(!(s.passi||[]).length&&(o.passi||[]).length){s.passi=o.passi.map(p=>({...JSON.parse(JSON.stringify(p)),id:s.id+'.'+p.n,origine:p.id}));delete s.in_arrivo;}
  for(const k of ['leggi','strategia'])if(s[k]==null&&o[k]!=null)s[k]=JSON.parse(JSON.stringify(o[k]));}
}
// id → origine di tutte le copie della mappa (l'app conta anche i progressi fatti sull'originale)
export function origini(mappa){const m=new Map();if(mappa)for(const x of indice(mappa).values())if(x.n.origine)m.set(x.n.id,x.n.origine);return m;}
export function applyStruttura(mappa,PERC,extra={},cfg=strutturaCfg()){
 if(!cfg.numero||!cfg.struttura.length)return 0;
 const e=applica(mappa,PERC,cfg.struttura,{quiz:true,...extra});
 if(e.length)console.warn('Struttura del gestionale:',e);
 return cfg.numero;
}

// rilegge l'ultima versione dal server; true se è cambiata
export async function refreshStruttura(ms=1500){
 if(!SUPABASE_URL||!SUPABASE_KEY)return false;
 const ac=new AbortController(),tm=setTimeout(()=>ac.abort(),ms);
 try{
  const r=await fetch(SUPABASE_URL+'/rest/v1/rpc/dextera_struttura',{method:'POST',signal:ac.signal,
   headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+SUPABASE_KEY,'Content-Type':'application/json'},body:'{}'});
  if(!r.ok)return false;   // senza il file SQL (404) resta la copia di prima
  const c=await r.json();
  const prima=strutturaCfg().numero||0;
  if(c===null){if(prima){try{localStorage.removeItem(KEY);}catch(e){}mem={numero:0,struttura:[]};return true;}return false;}
  if(!c||typeof c!=='object'||!Array.isArray(c.struttura))return false;
  mem={numero:c.numero||0,struttura:c.struttura};
  try{localStorage.setItem(KEY,JSON.stringify({...mem,t:Date.now()}));}catch(e){}
  return mem.numero!==prima;
 }catch(e){return false;}
 finally{clearTimeout(tm);}
}
