/* Gestionale: pacchetti di contenuto (sezione «Pacchetti», file 20261221090000_dextera_pacchetti.sql; formato in js/pacchetto.js e docs/pacchetti.md).
   Si carica un pacchetto (.zip, cartella o file scelti insieme: dextera-pack.json più le immagini), la pagina lo controlla tutto (manifesto,
   file presenti e con l'impronta giusta, strutture e corsi esistenti) e mostra un'anteprima dei contenuti; poi «Salva come bozza» (prima la
   riga nel database, che rifiuta una versione già pubblicata, poi i file nell'archivio dextera-pacchetti), «Pubblica» (ricontrolla i file
   nell'archivio), versioni con «Pubblica questa versione» (anche per tornare indietro), «Ritira» ed «Elimina» per le bozze. */
import {valida,sha256,percorso,MANIFESTO,MOTORI,TIPI,STATI,EST,cmpVer,fileUsati,SERIE3D,SERIE_RIC,SERIE_PONTE,MOTORI3D,LIM,AMBITI,ambitoDi,ancoraDi,VFN_R,LG_COME,SA_TIPI,ER_MAX} from '../js/pacchetto.js';
import {VINCOLI as OR_V,vincoloTxt as orTxt,controlla as orControlla,MAX_EL as OR_MAX} from '../js/ordina.js';
import {MODELLI as CA_MOD,domanda as caDomanda,conStima as caStima} from '../js/calcolo.js';
import {MODELLI as LG_MOD,domanda as lgDomanda,possibili as lgPossibili} from '../js/leggigrafico.js';
import {SUPABASE_URL} from '../js/config.js';
import {graficoSvg,validaGrafico,TIPI_GRAFICO} from '../js/grafici.js';
import {startFormule} from '../js/formule.js';
import {errore,normalizza,contratto,registra,esitoDaValidazione} from '../js/errori.js'; // v0.269.0: errori centralizzati
import {erroreHtml} from '../js/errori-ui.js';
startFormule(); // formule $…$ nell'anteprima (dentro .tex)

export const SQL_PK='supabase/migrations/20261221090000_dextera_pacchetti.sql';
const BUCKET='dextera-pacchetti',PRIV='dextera-pacchetti-privati';
const SQL_PAG='supabase/migrations/20261226090000_dextera_pacchetti_pagamento.sql';
/* Pacchetti a pagamento (v0.162.0): il prodotto di Studia si sceglie sul pacchetto (tutte le versioni); i suoi file stanno nell'archivio
   privato (PRIV), quelli dei gratuiti nell'archivio pubblico. Cambiando prodotto i file si copiano nell'altro archivio, poi si cambia il
   prodotto sul server e solo alla fine si tolgono dal primo: se qualcosa va storto i file restano dove erano. */
/**
 * @param {string} id Id del pacchetto.
 * @returns {string|null} Prodotto di Studia che lo rende a pagamento (da H.V.pk.list), null se gratuito.
 */
const prodDi=id=>((H.V.pk&&H.V.pk.list)||[]).find(x=>x.id===id&&x.prodotto)?.prodotto||null;
/* Quesiti privati delle galassie riservate (v0.177.0, enti rilascio 2, file 20270107090000_dextera_quesiti_privati.sql): un pacchetto legato a una
   galassia arriva solo a chi la vede (membri e staff dell'ente, classi, iscrizioni, staff di Dextera); i suoi file stanno nell'archivio privato.
   Si carica come ogni pacchetto oppure si scrive qui con «Scrivi un quiz» (editor: un'attività quiz, senza file). */
const SQL_GAL='supabase/migrations/20270107090000_dextera_quesiti_privati.sql';
/**
 * @param {string} id Id del pacchetto.
 * @returns {string|null} Galassia riservata a cui è legato (H.V.pk.gal), null se per tutti.
 */
const galDi=id=>(H.V.pk&&H.V.pk.gal&&H.V.pk.gal[id])||null;
const privato=id=>!!(prodDi(id)||galDi(id));
/**
 * @param {string} id Id del pacchetto.
 * @returns {string} Archivio di Storage dei suoi file: privato (PRIV) se a pagamento o legato a una galassia, altrimenti pubblico (BUCKET).
 */
const bk=id=>privato(id)?PRIV:BUCKET;
const via=p=>p.split('/').map(encodeURIComponent).join('/');
// un file di un pacchetto caricato, dall'archivio giusto (il privato con l'accesso da amministratore)
/**
 * @param {string} id Id del pacchetto (decide l'archivio con bk()).
 * @param {string} path Percorso nell'archivio.
 * @returns {Promise<ArrayBuffer|null>} Il file (Storage download dal privato, fetch dell'indirizzo pubblico altrimenti); null se non si legge.
 */
async function leggiFile(id,path){
 if(bk(id)===PRIV){const {data,error}=await H.V.sb.storage.from(PRIV).download(path);if(error||!data)return null;return await data.arrayBuffer();}
 const r=await fetch(SUPABASE_URL+'/storage/v1/object/public/'+BUCKET+'/'+via(path),{cache:'no-store'}).catch(()=>null);
 return r&&r.ok?await r.arrayBuffer():null;
}
let H=null; // {V, $, esc, day, status, say, errText, render}
/**
 * Collega il modulo al gestionale.
 * @param {object} h {V, $, esc, day, status, say, errText, render}.
 * @returns {void}
 */
export const initPacchetti=h=>{H=h;};
const missing=e=>/PGRST202|Could not find the function|schema cache/i.test(((e&&e.message)||'')+' '+((e&&e.code)||''));
export const PK_HINT={dextera_pk:'Il manifesto non è valido: controlla id, versione, tipo, titolo e licenza.',dextera_pk_formato:'Formato del pacchetto sconosciuto: deve essere 1.',
 dextera_pk_attivita:'Attività non valide (id, motore).',dextera_pk_file:'File del manifesto non validi (nome, dimensione o impronta).',
 dextera_pk_pubblicato:'Questa versione è già stata pubblicata: non si cambia più. Aumenta la versione nel manifesto (es. 1.0.1).',
 dextera_pk_versione:'La versione deve essere più alta di tutte quelle già caricate di questo pacchetto.',dextera_pk_manca:'Versione non trovata (forse è già cambiata: ricarica).',
 dextera_pk_bozza:'La versione in uso non si elimina da sola: ritirala prima, oppure elimina il pacchetto intero.',
 dextera_pk_prodotto:'Prodotto inesistente: ricarica la pagina.',dextera_pk_galassia:'Galassia non valida (la galassia di base è per tutti).'};
const SQL_EL='supabase/migrations/20261223090000_dextera_pacchetti_elimina.sql';
/**
 * @param {*} e Errore di una RPC dei pacchetti.
 * @param {string} [f=SQL_PK] File SQL da nominare se la funzione manca sul server.
 * @returns {string} Testo dell'errore.
 */
const errP=(e,f=SQL_PK)=>missing(e)?'Sul server manca il file '+f+': l\'autore deve applicarlo dallo SQL Editor di Supabase.':H.errText(e);
const fmtB=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(0)+' KB':(n/1048576).toFixed(1).replace('.',',')+' MB';

/* ---------- strutture e corsi (dai file di content/, per controllare le attività «trova») ---------- */
const J=f=>fetch('../content/'+f,{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error(f);return r.json();});
let CTX=null;
const slug=t=>t.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''); // come SEL_ID dell'atlante
const baseOf=n=>n.replace(/\.(?:[oe]\d*[rl]|[rl]|[a-z])$/,'');
/**
 * Contesto per controllare le attività, letto una volta e tenuto in CTX: strutture dei moduli 2D, reperi e voci di neurologia (content/), corsi
 * della mappa, strutture dell'atlante 3D (atlante/dati.json) con i nomi italiani. Gli errori di lettura lasciano gli elenchi vuoti (ok/atlOk false).
 * @returns {Promise<{lista:Array,atlL:object,modulo:Function,nome:Function,corsi:Set,ok:boolean,atl:object,atlOk:boolean,atlante:Function}>}
 */
async function ctx(){
 if(CTX)return CTX;
 const mod=new Map(),nome=new Map(),atl={ossa:new Set(),muscoli:new Set(),reperi:new Set()};let corsi=new Set();
 // strutture dell'atlante 3D (serie dei giochi 3D di sempre: o.<osso>, <muscolo>, r.<repere>) con il nome italiano
 try{const D=await fetch('../atlante/dati.json',{cache:'no-cache'}).then(r=>r.json()),it=b=>(D.names[b]||[b])[0];
  for(const [n,v] of Object.entries(D.objs))if(v[0]==='ossa'){const b=baseOf(n),id='o.'+slug(b);atl.ossa.add(id);if(!nome.has(id))nome.set(id,it(b));}
  for(const [r,x] of Object.entries(D.mus)){const id=slug(r);atl.muscoli.add(id);if(!nome.has(id))nome.set(id,x.n||r);}
  for(const [b] of D.lm){const id='r.'+slug(b);atl.reperi.add(id);if(!nome.has(id))nome.set(id,it(b));}
 }catch(e){}
 const add=(id,m,n)=>{mod.set(id,m);if(n)nome.set(id,n);};
 try{
  const [idx,mappa,lez]=await Promise.all([J('index.json'),J('mappa.json'),J('lezioni.json').catch(()=>null)]);
  corsi=new Set(mappa.corsi.map(c=>c.id));
  for(const id of idx.modules){const m=await J(id+'.json').catch(()=>null);if(!m)continue;
   for(const x of m.structures||[])add(x.id,id,x.n);
   if(id==='corpo')for(const x of m.muscles||[])add(x.id,'corpo',x.n);}
  if(lez){for(const [id,x] of Object.entries(lez.reperi||{}))add(id,'corpo',x.n);for(const [id,x] of Object.entries(lez.neuro||{}))add(id,'cervello',x.n);}
 }catch(e){}
 const lista=[...mod.entries()].map(([id,m])=>[id,nome.get(id)||id,m]).sort((a,b)=>String(a[1]).localeCompare(String(b[1]),'it'));
 const atlL=Object.fromEntries(Object.entries(atl).map(([k,ids])=>[k,[...ids].map(id=>[id,nome.get(id)||id,'']).sort((a,b)=>String(a[1]).localeCompare(String(b[1]),'it'))]));
 return CTX={lista,atlL,modulo:s=>mod.get(s)||null,nome:s=>nome.get(s)||s,corsi,ok:mod.size>0,atl,atlOk:atl.ossa.size>0,atlante:(serie,id)=>!!atl[serie]&&atl[serie].has(id)};
}

/* ---------- .zip (senza librerie: «stored» e «deflate» con DecompressionStream) ---------- */
/**
 * Estrae uno .zip senza librerie (metodi «stored» e «deflate» con DecompressionStream); salta cartelle, __MACOSX e file nascosti.
 * @param {ArrayBuffer} buf Contenuto dello .zip.
 * @returns {Promise<Object<string,ArrayBuffer>>} {percorso: contenuto}.
 * @throws {object} Errore PACCHETTO_FILE_ILLEGGIBILE (js/errori.js) se non è uno .zip, l'indice è rovinato o la compressione non è supportata.
 */
async function unzip(buf){
 const dv=new DataView(buf),u8=new Uint8Array(buf),out={};
 let e=-1;for(let i=buf.byteLength-22;i>=Math.max(0,buf.byteLength-65557);i--)if(dv.getUint32(i,true)===0x06054b50){e=i;break;}
 if(e<0)throw errore('PACCHETTO_FILE_ILLEGGIBILE',{spiega:'Il file scelto non è uno .zip valido.'});
 const n=dv.getUint16(e+10,true);let p=dv.getUint32(e+16,true);
 for(let k=0;k<n;k++){
  if(dv.getUint32(p,true)!==0x02014b50)throw errore('PACCHETTO_FILE_ILLEGGIBILE',{spiega:'L\'indice dello .zip è rovinato: rifai lo .zip e riprova.'});
  const met=dv.getUint16(p+10,true),cs=dv.getUint32(p+20,true),nl=dv.getUint16(p+28,true),xl=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),off=dv.getUint32(p+42,true);
  const name=new TextDecoder().decode(u8.subarray(p+46,p+46+nl));p+=46+nl+xl+cl;
  if(name.endsWith('/')||name.startsWith('__MACOSX/')||/(^|\/)\.[^/]*$/.test(name))continue;
  const ln=dv.getUint16(off+26,true),lx=dv.getUint16(off+28,true),data=u8.subarray(off+30+ln+lx,off+30+ln+lx+cs);
  if(met===0)out[name]=data.slice().buffer;
  else if(met===8)out[name]=await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
  else throw errore('PACCHETTO_FILE_ILLEGGIBILE',{spiega:'Il file «'+name+'» usa una compressione non supportata.',azione:'Rifai lo .zip con la compressione normale (Comprimi del Finder o di Esplora file) e riprova.',contesto:{file:name}});
 }
 return out;
}
// file scelti → {percorso relativo: ArrayBuffer}; la cartella che contiene dextera-pack.json diventa la radice
/**
 * @param {Iterable<File>} files File scelti (.zip, cartella o file sciolti).
 * @returns {Promise<Object<string,ArrayBuffer>>} File con i percorsi relativi alla cartella del manifesto.
 * @throws {object} PACCHETTO_VALIDAZIONE_MANIFESTO se manca dextera-pack.json; gli errori di unzip().
 */
async function leggi(files){
 let raw={};
 for(const f of files){
  if(/\.zip$/i.test(f.name))Object.assign(raw,await unzip(await f.arrayBuffer()));
  else raw[f.webkitRelativePath||f.name]=await f.arrayBuffer();
 }
 const man=Object.keys(raw).filter(k=>k===MANIFESTO||k.endsWith('/'+MANIFESTO)).sort((a,b)=>a.length-b.length)[0];
 if(!man)throw errore('PACCHETTO_VALIDAZIONE_MANIFESTO',{spiega:'Non trovo '+MANIFESTO+' tra i file scelti.',azione:'Scegli lo .zip del pacchetto o la cartella che contiene '+MANIFESTO+'.'});
 const base=man.slice(0,-MANIFESTO.length),out={};
 for(const [k,v] of Object.entries(raw))if(k.startsWith(base))out[k.slice(base.length)]=v;
 return out;
}

/* ---------- modello .glb: intestazione glTF 2.0, estensioni richieste, triangoli, nomi delle parti ---------- */
/**
 * Legge l'intestazione di un modello .glb (glTF 2.0 binario).
 * @param {ArrayBuffer} buf Contenuto del file.
 * @returns {{nodi:string[],ext:string[],tri:number,multi:number}} Nomi delle parti, estensioni richieste, triangoli, parti con più materiali.
 * @throws {Error} Se non è un .glb, non è glTF 2.0 o l'intestazione JSON è rovinata.
 */
function glbInfo(buf){
 const dv=new DataView(buf);
 if(buf.byteLength<20||dv.getUint32(0,true)!==0x46546C67)throw new Error('non è un modello .glb (glTF binario)');
 if(dv.getUint32(4,true)!==2)throw new Error('serve glTF 2.0');
 const len=dv.getUint32(12,true);if(dv.getUint32(16,true)!==0x4E4F534A||20+len>buf.byteLength)throw new Error('intestazione JSON del .glb rovinata');
 const j=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,len))),A=j.accessors||[];
 let tri=0,multi=0;
 for(const m of j.meshes||[]){const ps=m.primitives||[];if(ps.length>1)multi++;
  for(const p of ps){if((p.mode??4)!==4)continue;const a=A[p.indices!=null?p.indices:(p.attributes||{}).POSITION];tri+=Math.floor(((a&&a.count)||0)/3);}}
 return {nodi:(j.nodes||[]).filter(n=>n.mesh!=null&&n.name).map(n=>n.name),ext:j.extensionsRequired||[],tri,multi};
}

/* ---------- caricamento e controllo ---------- */
/**
 * Legge pacchetti, prodotti, galassie dei pacchetti ed enti con le RPC dextera_admin_pacchetti, dextera_admin_prodotti,
 * dextera_admin_pacchetti_galassie e dextera_admin_enti (le galassie sceglibili sono quelle comprate dagli enti).
 * @returns {Promise<void>}
 * Effetti: H.V.pk (list o err, prodotti, pagOk, gal, galOk, galErr, galassie); H.render() se la sezione è Pacchetti.
 */
export async function loadPacchetti(){
 const V=H.V;
 const [{data,error},pr,gl,en]=await Promise.all([V.sb.rpc('dextera_admin_pacchetti'),V.sb.rpc('dextera_admin_prodotti'),
  V.sb.rpc('dextera_admin_pacchetti_galassie'),V.sb.rpc('dextera_admin_enti')]);
 // galassie che si possono scegliere: quelle comprate dagli enti (sono le riservate), con i nomi degli enti
 const gs={};for(const e of (en.data&&en.data.enti)||[])for(const g of e.percorsi||[])(gs[g]||(gs[g]=[])).push(e.nome);
 V.pk={...(V.pk||{}),...(error?{err:errP(error)}:{err:null,list:data||[]}),prodotti:pr.error?null:pr.data||[],pagOk:!!(data||[]).every(r=>'prodotto' in r),
  gal:gl.error?null:gl.data||{},galOk:!gl.error,galErr:gl.error&&!missing(gl.error)?H.errText(gl.error):'',galassie:gs};
 if(V.tab==='pk')H.render();
}
const nomeScelto=files=>{const f=[...(files||[])];if(!f.length)return undefined;const r=f[0].webkitRelativePath;return r?r.split('/')[0]+'/':f.length===1?f[0].name:f.length+' file';};
/**
 * Legge e controlla un pacchetto caricato: manifesto, impronte dei file, modelli .glb, strutture e corsi (valida di js/pacchetto.js), versione
 * rispetto a quelle già caricate; aggiunge i file al manifesto se non li elencava. Niente va sul server.
 * @param {File[]} files File scelti.
 * @returns {Promise<void>}
 * Effetti: H.V.pk.up {m, F, v, esito, urls (blob: da liberare), glb, nome, pub, sost} oppure {fail}; registra l'esito; H.render() e fuoco su #pk-esito.
 */
async function prepara(files){
 const V=H.V,P=V.pk||(V.pk={});
 P.up={busy:true};H.render();
 try{
  const F=await leggi(files),C=await ctx();
  let m;try{m=JSON.parse(new TextDecoder().decode(F[MANIFESTO]));}catch(e){throw errore('PACCHETTO_VALIDAZIONE_MANIFESTO',{spiega:MANIFESTO+' non è un JSON valido ('+e.message+').',contesto:{file:MANIFESTO},causa:e.message});}
  const info={},glb={},gerr=[];
  for(const [k,v] of Object.entries(F))if(k!==MANIFESTO){info[k]={byte:v.byteLength,sha256:await sha256(v)};
   if(k.endsWith('.glb'))try{glb[k]=glbInfo(v);}catch(e){gerr.push(`Modello «${k}»: ${e.message}.`);}}
  // manifesto senza «file»: la pagina li aggiunge, solo quelli usati da domande e casi
  let auto=false;
  if(m&&typeof m==='object'&&m.file==null){
   const used=fileUsati(m,Object.keys(info));
   const f={};for(const p of used)if(info[p])f[p]=info[p];if(Object.keys(f).length){m.file=f;auto=true;}
  }
  const v=valida(m,{file:info,glb,modulo:C.ok?C.modulo:null,corsi:C.ok?C.corsi:null,atlante:C.atlOk?C.atlante:null,app:V.aver||null});
  v.err.unshift(...gerr);
  for(const [k,g] of Object.entries(glb))if(g.multi)v.avv.push(`Modello «${k}»: ${g.multi} parti hanno più materiali (primitive): nell'atlante si toccano come pezzi senza nome. Meglio un materiale per parte.`);
  if(!C.ok)v.avv.push('Non sono riuscito a leggere i contenuti: le strutture delle attività «trova» non sono state controllate.');
  if(!C.atlOk&&(m.attivita||[]).some(a=>a&&MOTORI3D.includes(a.motore)&&a.serie!=='modello'))v.avv.push('Non sono riuscito a leggere l\'atlante: le strutture delle attività 3D (ossa, muscoli, reperi) non sono state controllate.');
  if(auto)v.avv.unshift('Il manifesto non elencava i file: li ho aggiunti io (con dimensione e impronta).');
  const prev=(P.list||[]).filter(x=>x.id===m.id);
  const pub=prev.find(x=>x.stato==='pubblicato'),same=prev.find(x=>x.versione===m.versione);
  if(same&&same.stato!=='bozza')v.err.push(`La versione ${m.versione} di «${m.id}» è già stata pubblicata: aumenta la versione nel manifesto.`);
  else if(!same&&prev.length&&prev.some(x=>cmpVer(x.versione,m.versione)>=0))v.err.push(`La versione deve essere più alta di quelle già caricate (${prev.map(x=>x.versione).join(', ')}).`);
  const urls={};for(const p of Object.keys(m.file||{}))if(F[p]&&!p.endsWith('.glb')){const ext=p.split('.').pop();urls[p]=URL.createObjectURL(new Blob([F[p]],{type:EST[ext]}));}
  const esito=esitoDaValidazione(v,{codice:'PACCHETTO_VALIDAZIONE_CONTENUTO',codiceAvvisi:'PACCHETTO_VALIDAZIONE_AVVISI',contesto:{modulo:'Pacchetti',operazione:'Controllo del pacchetto',file:nomeScelto(files)},
   classifica:t=>/già stata pubblicata|deve essere più alta/.test(t)?'PACCHETTO_VERSIONE_CONFLITTO':/^Modello «/.test(t)?'PACCHETTO_FILE_ILLEGGIBILE':null});
  if(esito&&v.err.length)registra(normalizza(esito));
  P.up={m,F,v,esito,urls,glb,nome:C.nome,pub:pub?.versione||null,sost:!!same};
 }catch(e){const x=normalizza(e,{modulo:'Pacchetti',operazione:'Lettura del pacchetto',file:nomeScelto(files)});registra(x);P.up={fail:contratto(x)};}
 H.render();document.querySelector('#pk-esito')?.focus();
}
/**
 * «Salva come bozza» del pacchetto controllato (senza errori): RPC dextera_admin_pacchetto_salva (rifiuta una versione già pubblicata), poi
 * caricamento dei file in Storage (archivio di bk()). Dall'editor: galassia scelta (cambiaGalassia) e, nell'editor delle galassie (U.dopo),
 * pubblicazione subito con dextera_admin_pacchetto_pubblica e richiamo di U.dopo(id, attività).
 * @returns {Promise<void>}
 * Effetti: scritture sul database e su Storage; libera gli indirizzi blob:; H.V.pk.up/ed/open; loadPacchetti().
 */
async function salva(){
 const V=H.V,U=V.pk.up;if(!U||!U.m||U.v.err.length)return;
 U.busy=true;H.render();H.say('Salvo la bozza…');
 const {error}=await V.sb.rpc('dextera_admin_pacchetto_salva',{p_manifesto:U.m});
 if(error){U.busy=false;H.render();H.status(errP(error),true);return;}
 for(const p of Object.keys(U.m.file||{})){
  const ext=p.split('.').pop();
  const {error:ue}=await V.sb.storage.from(bk(U.m.id)).upload(percorso(U.m,p),new Blob([U.F[p]],{type:EST[ext]}),{contentType:EST[ext],upsert:true});
  if(ue){U.busy=false;await loadPacchetti();H.status('Bozza salvata, ma il file «'+p+'» non è arrivato nell\'archivio ('+(ue.message||ue)+'). Ricarica il pacchetto per riprovare.',true);return;}
 }
 const id=U.m.id,ver=U.m.versione;
 for(const u of Object.values(U.urls||{}))URL.revokeObjectURL(u);
 // editor: galassia scelta (il quiz scritto qui non ha file: niente da spostare fra gli archivi, salvo versioni vecchie con file)
 let gmsg='';
 if(U.gal!==undefined&&(U.gal||null)!==galDi(id)){const r=await cambiaGalassia(id,U.gal||null);gmsg=r?' '+r:'';}
 // editor delle galassie (v0.254.0): si pubblica subito e l'attività entra nel satellite
 if(U.dopo){const {error:pe}=await V.sb.rpc('dextera_admin_pacchetto_pubblica',{p_id:id,p_versione:ver,p_nota:'dall\'editor delle galassie'});
  if(pe){U.busy=false;await loadPacchetti();H.status('Bozza salvata ma non pubblicata: '+errP(pe),true);return;}
  const dopo=U.dopo;V.pk.up=null;V.pk.ed=null;await loadPacchetti();await dopo(id,U.m.attivita[0].id);return;}
 V.pk.up=null;V.pk.open=id;await loadPacchetti();H.status(`Bozza «${id}» ${ver} salvata. Controlla e poi «Pubblica».`+gmsg,!!gmsg);
}
// prima di pubblicare: ogni file del manifesto è nell'archivio ed è quello giusto
/**
 * @param {object} m Manifesto.
 * @returns {Promise<string>} '' se ogni file è nell'archivio con dimensione e sha256 giusti, altrimenti il problema.
 */
async function fileOk(m){
 for(const [p,f] of Object.entries(m.file||{})){
  const b=await leggiFile(m.id,percorso(m,p));
  if(!b)return `il file «${p}» non è nell'archivio`;if(b.byteLength!==f.byte||await sha256(b)!==f.sha256)return `il file «${p}» nell'archivio è diverso da quello del manifesto`;
 }
 return '';
}
/**
 * Pubblica una versione: ricontrolla i file nell'archivio (fileOk), poi RPC dextera_admin_pacchetto_pubblica con la nota.
 * @param {HTMLFormElement} f Modulo con data-id e data-v (campo nota).
 * @returns {Promise<void>}
 */
async function pubblica(f){
 const V=H.V,id=f.dataset.id,ver=f.dataset.v,row=(V.pk.list||[]).find(x=>x.id===id&&x.versione===ver);if(!row)return;
 const b=f.querySelector('button[type=submit]');b.disabled=true;H.say('Controllo i file nell\'archivio…');
 const bad=await fileOk(row.manifesto);
 if(bad){b.disabled=false;H.say('');H.status('Non pubblico: '+bad+'. Ricarica il pacchetto come bozza.',true);return;}
 const {error}=await V.sb.rpc('dextera_admin_pacchetto_pubblica',{p_id:id,p_versione:ver,p_nota:f.nota.value.trim()||null});
 if(error){b.disabled=false;H.say('');H.status(errP(error),true);return;}
 V.pk.open=id;await loadPacchetti();H.status(`«${row.titolo}» ${ver} pubblicato: arriva nell'app alla prossima apertura con la rete.`);
}

/* ---------- scelta delle strutture sul modello 3D (v0.255.0, T7) ----------
   DexAtlante in una finestra (come «🧊 Guarda in 3D»), in modalità scelta (avviaScelta in atlante.js): ogni tocco aggiunge o toglie
   l'osso, il muscolo o il repere dall'elenco dell'attività; l'elenco qui sotto la finestra si aggiorna subito. */
/**
 * Apre DexAtlante in una finestra in modalità scelta (messaggi postMessage 'scegli'/'scelto' con la stessa origine): ogni tocco aggiunge o
 * toglie una struttura in H.V.pk.ed.str.
 * @param {HTMLElement} b Pulsante che l'ha aperta.
 * @returns {void}
 * Effetti: crea il dialog #pk3s se manca; ascoltatore di «message» tolto alla chiusura; H.render() alla chiusura.
 */
function scegli3d(b){
 const V=H.V,E=V.pk.ed,esc=H.esc;if(!E)return;
 let dlg=document.getElementById('pk3s');if(!dlg){dlg=document.createElement('dialog');dlg.id='pk3s';dlg.className='pk3d';dlg.setAttribute('aria-labelledby','pk3s-t');document.body.appendChild(dlg);}
 const nm=id=>(listaDi(E).find(x=>x[0]===id)||[id,id])[1];
 const elenco=()=>E.str.length?E.str.map(s=>esc(nm(s))).join(', '):'nessuna';
 dlg.innerHTML=`<form method="dialog"><div class="row" style="justify-content:space-between;align-items:center"><h2 id="pk3s-t">🧊 Scegli ${esc(SERIE_N[E.serie].toLowerCase())} sul modello</h2><button class="btn acc" value="ok">Fatto</button></div>
  <p class="small" id="pk3s-st" role="status">Apro DexAtlante…</p>
  <iframe title="DexAtlante: tocca per scegliere" src="../atlante/index.html?anteprima=1"></iframe>
  <p class="small"><b>Scelte (${E.str.length}):</b> <span id="pk3s-el">${elenco()}</span></p>
  <p class="small mut">Tocca ${E.serie==='reperi'?'un repere (i pallini)':E.serie==='muscoli'?'un muscolo':'un osso'} per aggiungerlo, toccalo di nuovo per toglierlo. Ruota il modello trascinando, avvicina con il pizzico o la rotella.</p></form>`;
 const fr=dlg.querySelector('iframe'),st=dlg.querySelector('#pk3s-st');
 const on=e=>{
  if(e.origin!==location.origin||e.source!==fr.contentWindow||!e.data||!e.data.bm)return;
  if(e.data.type==='ready')fr.contentWindow.postMessage({bm:1,type:'scegli',serie:E.serie,sel:[...E.str]},location.origin);
  else if(e.data.type==='scegli'){st.textContent='Tocca per scegliere.';}
  else if(e.data.type==='scelto'){const d=e.data;
   if(!d.id){st.textContent=E.serie==='reperi'?'Lì non c\'è un repere: tocca un pallino.':E.serie==='muscoli'?'Lì non c\'è un muscolo.':'Lì non c\'è un osso.';return;}
   if(d.on&&!E.str.includes(d.id))E.str.push(d.id);else if(!d.on)E.str=E.str.filter(x=>x!==d.id);
   st.textContent=(d.on?'Aggiunto: ':'Tolto: ')+d.nome;
   const el=dlg.querySelector('#pk3s-el');if(el){el.textContent='';el.innerHTML=elenco();el.previousElementSibling.textContent=`Scelte (${E.str.length}):`;}}
 };
 addEventListener('message',on);
 dlg.onclose=()=>{removeEventListener('message',on);dlg.onclose=null;dlg.innerHTML='';H.render();setTimeout(()=>document.querySelector('.pked [data-a=pk3dsel]')?.focus(),0);};
 dlg.returnValue='';dlg.showModal();dlg.querySelector('h2').tabIndex=-1;dlg.querySelector('h2').focus();
}

/* ---------- prova di un gioco HTML ----------
   Lo stesso isolamento dell'app (../gioco/index.html: CSP senza rete, il codice in un iframe interno con sandbox); qui i messaggi del
   gioco non danno XP: si elencano, per vedere che risposte e fine arrivano come devono. */
let GH=null;
/**
 * Prova un gioco HTML del pacchetto caricato o di una versione salvata (file scaricati dall'archivio) nella pagina ../gioco/ isolata, in una
 * finestra; elenca i messaggi del gioco (risposte, fine, errori) senza dare XP.
 * @param {HTMLElement} b Pulsante (data-src 'up' oppure data-id, data-v; data-act = attività).
 * @returns {Promise<void>}
 * Effetti: crea il dialog #pkgh; ascoltatore di «message» in GH.
 */
async function provaGioco(b){
 const V=H.V,esc=H.esc;let m,files={};
 if(b.dataset.src==='up'){const U=V.pk.up;m=U&&U.m;if(m)for(const p of Object.keys(m.file||{}))if(U.F[p]&&!p.endsWith('.glb'))files[p]={type:EST[p.split('.').pop()],buf:U.F[p].slice(0)};}
 else{const r=(V.pk.list||[]).find(x=>x.id===b.dataset.id&&x.versione===b.dataset.v);m=r&&r.manifesto;
  if(m){H.say('Scarico i file del gioco…');
   for(const p of Object.keys(m.file||{})){if(p.endsWith('.glb'))continue;const buf=await leggiFile(m.id,percorso(m,p));if(!buf){H.say('');H.status('Non riesco a scaricare «'+p+'» dall\'archivio.',true);return;}files[p]={type:EST[p.split('.').pop()],buf};}
   H.say('');}}
 const a=m&&(m.attivita||[]).find(x=>x.id===b.dataset.act);
 if(!a||!files[a.file]){H.status('Gioco non trovato.',true);return;}
 let dlg=document.getElementById('pkgh');if(!dlg){dlg=document.createElement('dialog');dlg.id='pkgh';dlg.className='pkgh';dlg.setAttribute('aria-labelledby','pkgh-t');document.body.appendChild(dlg);
  dlg.addEventListener('close',()=>{const f=dlg.querySelector('iframe');if(f)f.remove();GH=null;});}
 dlg.innerHTML=`<form method="dialog"><div class="row" style="justify-content:space-between;align-items:center"><h2 id="pkgh-t">🕹️ «${esc(a.titolo)}» · ${esc(m.id)} ${esc(m.versione)}</h2><button class="btn" value="ok">Chiudi</button></div></form>
  <iframe src="../gioco/index.html" title="${esc(a.titolo)}" referrerpolicy="no-referrer"></iframe>
  <div class="pkghlog"><h3>Messaggi del gioco</h3><ol class="small" id="pkgh-log" aria-live="polite"><li class="mut">Ancora nessuno.</li></ol></div>`;
 const f=dlg.querySelector('iframe'),log=dlg.querySelector('#pkgh-log');let n=0;
 const add=t=>{if(!n)log.innerHTML='';n++;const li=document.createElement('li');li.textContent=t;log.appendChild(li);};
 if(GH)removeEventListener('message',GH);
 GH=e=>{if(e.source!==f.contentWindow||e.origin!==location.origin)return;const d=e.data;if(!d||d.dx1!==1)return;
  if(d.dx==='pronto')f.contentWindow.postMessage({dx1:1,dx:'avvia',entry:a.file,files,dati:a.dati??null,titolo:a.titolo},location.origin);
  else if(d.dx==='risposta')add(`Risposta «${d.id}»: ${d.giusta?'giusta (+10 XP, maestria pk.'+m.id+'.'+d.id+')':'sbagliata'}`);
  else if(d.dx==='fine')add(`Fine: ${d.punti} su ${d.totale} (+20 XP nell'app)`);
  else if(d.dx==='errore')add('Fermato: '+d.testo);};
 addEventListener('message',GH);
 dlg.showModal();
}

/* ---------- anteprima 3D ----------
   DexAtlante in una finestra (atlante/index.html?anteprima, stessa origine): riceve manifesto e .glb con un messaggio, accende lo strato
   sopra lo scheletro e lo inquadra; risponde con parti, parti senza nome, misure e se tocca lo scheletro. Il modello non va sul server. */
/**
 * Anteprima 3D del modello del pacchetto (caricato o scaricato dall'archivio) in DexAtlante (?anteprima): manda manifesto e .glb con
 * postMessage e mostra parti, misure e avvisi (unità, posizione rispetto allo scheletro, pezzi senza nome). Il modello non va sul server.
 * @param {HTMLElement} b Pulsante (data-src 'up' oppure data-id e data-v).
 * @returns {Promise<void>}
 */
async function guarda3d(b){
 const V=H.V,esc=H.esc;let m,buf;
 if(b.dataset.src==='up'){const U=V.pk.up;m=U&&U.m;buf=m&&U.F[m.modello.file];}
 else{const r=(V.pk.list||[]).find(x=>x.id===b.dataset.id&&x.versione===b.dataset.v);m=r&&r.manifesto;
  if(m){H.say('Scarico il modello…');
   buf=await leggiFile(m.id,percorso(m,m.modello.file));
   H.say('');if(!buf){H.status('Non riesco a scaricare il modello dall\'archivio.',true);return;}}}
 if(!m||!buf){H.status('Modello non trovato.',true);return;}
 let dlg=document.getElementById('pk3d');if(!dlg){dlg=document.createElement('dialog');dlg.id='pk3d';dlg.className='pk3d';dlg.setAttribute('aria-labelledby','pk3d-t');document.body.appendChild(dlg);}
 dlg.innerHTML=`<form method="dialog"><div class="row" style="justify-content:space-between;align-items:center"><h2 id="pk3d-t">🧊 «${esc(m.modello.strato)}» · ${esc(m.id)} ${esc(m.versione)}</h2><button class="btn" value="ok">Chiudi</button></div>
  <p class="small" id="pk3d-st" role="status">Apro DexAtlante e carico il modello…</p>
  <iframe title="Anteprima in DexAtlante" src="../atlante/index.html?anteprima=1"></iframe>
  <p class="small mut">Tocca una parte per la sua scheda. ${ancoraDi(m)==='scena'?'Il modello si vede da solo, senza corpo («Torna al corpo» per confrontarlo).':'Strati → «Dai pacchetti» lo spegne e lo riaccende.'} È solo un'anteprima: niente viene salvato.</p></form>`;
 const fr=dlg.querySelector('iframe'),st=dlg.querySelector('#pk3d-st');
 const on=e=>{
  if(e.origin!==location.origin||e.source!==fr.contentWindow||!e.data||!e.data.bm)return;
  if(e.data.type==='ready'){const c=buf.slice(0);fr.contentWindow.postMessage({bm:1,type:'pkanteprima',man:m,glb:c},location.origin,[c]);}
  else if(e.data.type==='pkanteprima'){const d=e.data;
   if(!d.ok){st.className='small msg err';st.textContent='Il modello non si carica: '+(d.err||'errore');return;}
   const mx=Math.max(...d.dim),av=[];
   if(d.scena){if(d.senza)av.push(d.senza+(d.senza===1?' pezzo senza nome':' pezzi senza nome')+' nel manifesto');
    st.className='small'+(av.length?' msg':'');st.textContent=`Modello a sé · ${d.parti} ${d.parti===1?'pezzo':'pezzi'} · nel file ${d.dim.map(v=>v.toLocaleString('it-IT',{maximumSignificantDigits:3})).join(' × ')} (unità qualsiasi: l'atlante lo porta a grandezza di lettura)`+(av.length?' · Da controllare: '+av.join('; ')+'.':'.');return;}
   if(mx>2.5)av.push('è più grande di un corpo intero: forse è in centimetri o millimetri (l\'atlante usa i metri)');
   else if(mx<0.005)av.push('è minuscolo: controlla le unità (l\'atlante usa i metri)');
   if(!d.dentro)av.push('non tocca lo scheletro: controlla posizione e assi (Y in alto, +Z davanti, −X lato destro)');
   if(d.senza)av.push(d.senza+(d.senza===1?' pezzo senza nome':' pezzi senza nome')+' nel manifesto');
   st.className='small'+(av.length?' msg':'');
   st.textContent=`${d.parti} ${d.parti===1?'pezzo':'pezzi'} · ${d.dim.map(v=>v.toLocaleString('it-IT',{maximumFractionDigits:3})).join(' × ')} m`+(av.length?' · Da controllare: '+av.join('; ')+'.':' · Misure e posizione compatibili con lo scheletro.');}
 };
 addEventListener('message',on);
 dlg.onclose=()=>{removeEventListener('message',on);dlg.onclose=null;dlg.innerHTML='';b.isConnected&&b.focus();};
 dlg.returnValue='';dlg.showModal();dlg.querySelector('h2').tabIndex=-1;dlg.querySelector('h2').focus();
}

/* ---------- disegno ---------- */
const STATO={bozza:'Bozza',pubblicato:'✅ Pubblicato',superato:'Superato',ritirato:'Ritirato'};
/**
 * @param {object} m Manifesto.
 * @param {Object<string,string>} urls Indirizzi blob: delle immagini.
 * @param {Function} nome Nome italiano di una struttura dal suo id.
 * @param {object} glb Info dei modelli .glb (glbInfo).
 * @returns {string} HTML dell'anteprima del modello e di ogni attività, secondo il motore.
 */
function anteprima(m,urls,nome,glb){
 const esc=H.esc,img=(p,alt)=>p&&urls[p]?`<img class="pkth" src="${urls[p]}" alt="${esc(alt||'')}">`:'';
 const MO=m.modello,g=MO&&glb&&glb[MO.file],parti=MO?Object.entries(MO.parti||{}):[];
 const mod=MO?`<details class="pka" open><summary>📦 <b>${ancoraDi(m)==='scena'?'Modello a sé':'Strato'} «${esc(MO.strato)}»</b> <span class="tag">${ancoraDi(m)==='scena'?'Modello 3D senza corpo':'Modello 3D sopra lo scheletro'}</span></summary>
  <p class="small">${esc(MO.file)}${g?` · ${g.tri.toLocaleString('it-IT')} triangoli (al massimo ${LIM.triangoli.toLocaleString('it-IT')}) · ${g.nodi.length} parti nel file`:''}${MO.colore?` · colore <span class="pkcol" style="background:${esc(MO.colore)}"></span> ${esc(MO.colore)}`:''}</p>
  <ul class="pkparti">${parti.map(([b,x])=>`<li><b>${esc(x.n)}</b>${x.la?` <i>${esc(x.la)}</i>`:''}${x.g?` · ${esc(x.g)}`:''} <span class="small mut">(${esc(b)})</span>${x.desc?`<br><span class="small">${esc(x.desc)}</span>`:''}</li>`).join('')}</ul>
  ${g?`<div class="row"><button class="btn" data-a="pk3d" data-src="up">🧊 Guarda in 3D</button><span class="small mut">${ancoraDi(m)==='scena'?'Prima di salvare: controlla il modello e i nomi delle parti.':'Con lo scheletro dell\'atlante, prima di salvare: controlla misure, posizione e nomi delle parti.'}</span></div>`:''}</details>`:'';
 return mod+(m.attivita||[]).map(a=>{
  let body='';
  if(a.motore==='quiz')body=`<ol class="pkq">${(a.domande||[]).map(q=>`<li><p>${esc(q.d)}</p>${q.grafico?graficoSvg(q.grafico):''}${img(q.img,q.alt)}<ul>${(q.o||[]).map((o,i)=>`<li${i===0?' class="ok"':''}>${i===0?'✔ ':''}${esc(o)}</li>`).join('')}</ul>${q.s?`<p class="small mut">Risposte scritte: ${esc(q.s.join(' · '))}</p>`:''}${q.x?`<p class="small">${esc(q.x)}</p>`:''}<p class="small mut">${esc(q.fonte||'senza fonte')} · ${esc(q.stato||'da verificare')}</p></li>`).join('')}</ol>`;
  else if(a.motore==='html')body=`<p class="small">File iniziale <code>${esc(a.file)}</code> · ${Object.keys(m.file||{}).length} file${a.dati!=null?' · con «dati»':''}</p><p class="msg">⚠️ Il codice del gioco non viene controllato: gira isolato (senza rete, senza account né salvataggi), ma carica solo giochi di cui ti fidi.</p><button class="btn" data-a="pkgioco" data-src="up" data-act="${esc(a.id)}">▶ Prova il gioco</button>`;
  else if(a.motore==='grafico')body=`${a.testo?String(a.testo).split(/\n+/).map(p=>`<p>${esc(p)}</p>`).join(''):''}${graficoSvg(a.grafico)}${Object.keys(a.grafico.param||{}).length?`<p class="small mut">Nell'app: un cursore per ${Object.entries(a.grafico.param).map(([k,p])=>esc(p.n||k)).join(', ')}.</p>`:''}<p class="small mut">${esc(a.fonte||'senza fonte')} · ${esc(a.stato||'da verificare')}</p>`;
  else if(a.motore==='trova')body=`<p>${(a.strutture||[]).map(s=>esc(nome(s))).join(', ')}</p>`;
  else if(a.motore==='errore')body=(a.esercizi||[]).map(x=>`<div class="pkvfb"><p><b>${esc(x.titolo)}</b>${x.testo?` <span class="small mut">· ${esc(x.testo)}</span>`:''}</p><ol class="small">${x.passaggi.map((t,k)=>k+1===x.sbagliato?`<li><s>${esc(t)}</s> <b>✘ → ${esc(x.corretto)}</b></li>`:`<li>${esc(t)}</li>`).join('')}</ol><p class="small">${esc(x.x)}${x.rif?` <span class="mut">· allena ${esc(x.rif)}</span>`:''} <span class="mut">· ${esc(x.stato||'da verificare')}</span></p></div>`).join('');
  else if(a.motore==='ordina')body=(a.esercizi||[]).map(x=>`<div class="pkvfb"><p><b>${esc(x.consegna)}</b></p><ul class="small">${x.indizi.map(t=>`<li>${esc(t)}</li>`).join('')}</ul><p class="small">→ ${x.elementi.map(esc).join(' · ')}${x.rif?` <span class="mut">· allena ${esc(x.rif)}</span>`:''} <span class="mut">· ${esc(x.stato||'da verificare')}</span></p></div>`).join('');
  else if(a.motore==='calcolo')body=`<div class="pkvfb"><p>${a.modo==='stima'?'Stima':'Conto esatto'} · livello ${a.livello} · ${a.domande||10} domande per partita</p><p class="small">Modelli: ${(a.modelli||[]).map(m=>esc(CA_MOD[m]?.n||m)+(a.rif&&a.rif[m]?` (allena ${esc(a.rif[m])})`:'')).join(', ')}</p></div>`;
  else if(a.motore==='seallora')body=(a.frasi||[]).map(x=>`<div class="pkvfb"><p><b>${esc(x.f)}</b>${x.schema?` <span class="small mut">· ${esc(x.schema)}</span>`:''}</p><ol class="small">${(x.domande||[]).map(q=>`<li><i>${esc(SA_N[q.tipo]||q.tipo)}</i>: ${esc(q.d||SA_TIPI[q.tipo]||'')} <b>→ ${esc(q.o[0])}</b>${q.x?`<br>${esc(q.x)}`:''}${q.rif?` <span class="mut">· allena ${esc(q.rif)}</span>`:''} <span class="mut">· ${esc(q.stato||'da verificare')}</span></li>`).join('')}</ol></div>`).join('');
  else if(a.motore==='leggigrafico')body=(a.grafici||[]).map(g=>`<div class="pkvfb"><p><b>${esc(g.titolo||g.grafico?.titolo||g.id)}</b> <span class="small mut">${g.come==='tabella'?'come tabella':'come grafico'} · ${esc(g.stato||'da verificare')}</span></p>${g.grafico&&g.grafico.tipo!=='funzione'?graficoSvg(g.grafico):''}
   <p class="small">Modelli: ${(g.modelli||[]).map(m=>esc(LG_MOD[m]?.n||m)+(g.grafico&&lgPossibili(g.grafico,m)?'':' (non usabile)')).join(', ')||'nessuno'}${g.rif?` · allena ${esc(g.rif)}`:''}</p>
   ${(g.domande||[]).length?`<ol class="small">${g.domande.map(q=>`<li>${esc(q.d)} <b>→ ${esc(q.o[0])}</b>${q.x?`<br>${esc(q.x)}`:''}</li>`).join('')}</ol>`:''}</div>`).join('');
  else if(a.motore==='vfn')body=(a.brani||[]).map(b=>`<div class="pkvfb"><p><b>${esc(b.titolo||b.id)}</b></p>${String(b.testo).split(/\n+/).map(t=>`<p class="small">${esc(t)}</p>`).join('')}<ol>${(b.frasi||[]).map(f=>`<li>${esc(f.f)} <b>→ ${esc(VFN_N[f.r]||f.r)}</b>${f.x?`<br><span class="small">${esc(f.x)}</span>`:''}${f.rif?`<br><span class="small mut">allena ${esc(f.rif)}</span>`:''} <span class="small mut">· ${esc(f.stato||'da verificare')}</span></li>`).join('')}</ol></div>`).join('');
  else if(a.motore==='ponte3d'&&a.serie==='modello'){const pn=s=>esc((MO&&MO.parti[s]||{}).n||s),et=a.etichette||{da:'partenza',a:'arrivo'};
   body=`<p class="small mut">${esc(SERIE_PONTE.modello)} · ${esc(et.da)} → ${esc(et.a)}</p><ol class="pkq">${(a.coppie||[]).map(c=>`<li><b>${esc(c.n)}</b>: ${pn(c.da)} → ${pn(c.a)}${c.spiegazione?`<br><span class="small mut">${esc(c.spiegazione)}</span>`:''}</li>`).join('')}</ol>`;}
  else if(a.motore==='ricomponi3d'||a.motore==='ponte3d')body=`<p class="small mut">${esc((a.motore==='ricomponi3d'?SERIE_RIC:SERIE_PONTE)[a.serie]||a.serie)}</p><p>${(a.strutture||[]).map(s=>esc(a.serie==='modello'?((MO&&MO.parti[s]||{}).n||s):nome(s))).join(', ')}</p>`;
  else if(a.motore==='trova3d')body=`<p class="small mut">${esc(SERIE3D[a.serie]||a.serie)}</p><p>${(a.strutture||[]).map(s=>esc(a.serie==='modello'?((MO&&MO.parti[s]||{}).n||s):nome(s))).join(', ')}</p>`;
  else if(a.motore==='caso')body=`<ol>${(a.indizi||[]).map(x=>`<li>${esc(x)}</li>`).join('')}</ol>${img(a.img,a.alt)}<ul>${(a.opzioni||[]).map(o=>`<li${o===a.risposta?' class="ok"':''}>${o===a.risposta?'✔ ':''}${esc(o)}</li>`).join('')}</ul><p class="small">${esc(a.spiegazione||'')}</p>`;
  return `<details class="pka tex"><summary>${esc(a.icona||'')} <b>${esc(a.titolo||a.id)}</b> <span class="tag">${esc(MOTORI[a.motore]||a.motore)}</span></summary>${body}</details>`;
 }).join('');
}
/**
 * @param {object|null} U H.V.pk.up.
 * @returns {string} HTML dell'esito del controllo (errori, avvisi, anteprima, «Salva come bozza») oppure l'errore della lettura.
 */
function upHtml(U){
 const esc=H.esc;if(!U)return '';
 if(U.busy&&!U.m)return '<p class="mut" role="status">Leggo e controllo il pacchetto…</p>';
 if(U.fail)return erroreHtml(U.fail,{id:'pk-esito'});
 const m=U.m,v=U.v,nq=(m.attivita||[]).reduce((n,a)=>n+(a&&Array.isArray(a.domande)?a.domande.length:0),0),tot=Object.values(m.file||{}).reduce((n,f)=>n+(f.byte||0),0);
 return `<div class="box pkup" aria-labelledby="pk-esito"><h3 id="pk-esito" tabindex="-1">${v.err.length?'❌':'✅'} «${esc(m.titolo||m.id)}» ${esc(m.versione||'')}</h3>
  <p>${esc(AMBITI[ambitoDi(m)].ic+' '+AMBITI[ambitoDi(m)].n)} · ${esc(TIPI[m.tipo]||m.tipo)} · id <code>${esc(m.id)}</code> · ${(m.attivita||[]).length} attività${nq?` · ${nq} domande`:''} · ${Object.keys(m.file||{}).length} file (${fmtB(tot)}) · licenza: ${esc(m.licenza||'—')}</p>
  ${U.pub?`<p class="small">In uso nell'app: versione ${esc(U.pub)}. Questa la sostituirà quando la pubblichi.</p>`:''}${U.sost?'<p class="small">Sostituisce la bozza con la stessa versione.</p>':''}
  ${U.esito?erroreHtml(U.esito,{variante:'pannello'}):''}
  ${v.err.length?'':`<h4>Anteprima dei contenuti</h4>${anteprima(m,U.urls||{},U.nome||(s=>s),U.glb)}`}
  <div class="row"><button class="btn acc" data-a="pksave"${v.err.length||U.busy?' disabled':''}>${U.dopo?'Salva e pubblica':'Salva come bozza'}</button><button class="btn" data-a="pkannulla">Annulla</button></div></div>`;
}
/**
 * @returns {string} HTML della sezione Pacchetti: caricamento, editor, esito e ogni pacchetto con versioni, prodotto, galassia e azioni.
 */
export function pacchettiHtml(){
 const V=H.V,P=V.pk,esc=H.esc;
 if(P==null)return '<div class="box"><h2>Pacchetti</h2><p class="mut">Carico…</p></div>';
 if(P.err)return `<div class="box"><h2>Pacchetti</h2><p class="msg err">${esc(P.err)}</p></div>`;
 const by={};for(const r of P.list||[])(by[r.id]||(by[r.id]=[])).push(r);
 const ids=Object.keys(by).sort();
 return `<div class="box" aria-labelledby="pk-t"><h2 id="pk-t">Pacchetti di giochi ed esercizi</h2>
  <p>Un pacchetto è una cartella con <code>${MANIFESTO}</code> e i suoi file (immagini, un modello .glb): aggiunge giochi ed esercizi alla Palestra e modelli 3D a DexAtlante senza una nuova versione dell'app. I giochi li fanno i motori dell'app (${Object.values(MOTORI).join(', ')}); un «Gioco HTML» porta il suo codice, che gira isolato (senza rete, senza account né salvataggi): carica solo giochi di cui ti fidi.</p>
  <p class="small mut">I file dei pacchetti gratuiti sono leggibili da chi conosce il loro indirizzo anche prima della pubblicazione; quelli dei pacchetti a pagamento stanno in un archivio privato e li scarica solo chi ha l'accesso al prodotto (il prodotto si sceglie sul pacchetto, sotto).</p>
  <p class="small mut"> Ogni dato ha la sua fonte e il suo stato (${STATI.join(', ')}): l'app scrive «da verificare» finché non è verificato. Il formato è spiegato in docs/pacchetti.md.</p>
  <div class="row"><button class="btn" data-a="pkpick" data-v="pkfile">📦 Scegli .zip o file…</button><input type="file" id="pkfile" hidden multiple accept=".zip,.json,.webp,.png,.jpg,.jpeg,.glb,.html,.js,.css">
   <button class="btn" data-a="pkpick" data-v="pkdir">📁 Scegli una cartella…</button><input type="file" id="pkdir" hidden webkitdirectory>
   <button class="btn" data-a="pkednuovo"${P.ed?' disabled':''}>✏️ Scrivi un'attività</button></div>
  <p class="small mut">🔒 Quesiti delle galassie riservate degli enti: scegli la galassia nell'editor o sul pacchetto. Non vanno mai nei file di content/ né nella Struttura, che sono pubblici.</p>
  ${P.ed?edHtml(P.ed):''}${upHtml(P.up)}</div>
  <div class="box" aria-labelledby="pk-l"><h2 id="pk-l">Pacchetti caricati</h2>
  ${ids.length?ids.map(id=>{const rs=by[id],pub=rs.find(r=>r.stato==='pubblicato'),t=(pub||rs[0]).titolo;
   const pr=prodDi(id),prn=pr&&((P.prodotti||[]).find(x=>x.id===pr)?.nome||pr),g=galDi(id);
   return `<details class="pkp"${P.open===id?' open':''}><summary><b>${esc(t)}</b> <code>${esc(id)}</code> ${pub?`<span class="pill">in uso: ${esc(pub.versione)}</span>`:'<span class="pill">non in uso</span>'} ${pr?`<span class="pill">🔒 ${esc(prn)}</span>`:''}${g?`<span class="pill">🪐 ${esc(g)}</span>`:''}</summary>
    ${prodHtml(id,pr)}${galHtml(id,g)}
    <ul class="pkv">${rs.map(r=>`<li><p><b>${esc(r.versione)}</b> · ${STATO[r.stato]||esc(r.stato)} · caricato ${H.day(r.caricato_il)}${r.caricato?' da '+esc(r.caricato):''}${r.pubblicato_il?` · pubblicato ${H.day(r.pubblicato_il)}${r.pubblicato?' da '+esc(r.pubblicato):''}`:''}${r.nota?` · «${esc(r.nota)}»`:''}</p>
     <p class="small mut">${(r.manifesto.attivita||[]).map(a=>esc(a.titolo)+' ('+esc(MOTORI[a.motore]||a.motore)+')').join(' · ')}</p>
     <div class="row">${r.stato!=='pubblicato'?`<form class="pkpub row" data-id="${esc(r.id)}" data-v="${esc(r.versione)}"><label class="f">Nota<input name="nota" maxlength="300" placeholder="facoltativa"></label><button class="btn acc" type="submit">${r.stato==='bozza'?'Pubblica':'Pubblica questa versione'}</button></form>`
      :`<button class="btn bad" data-a="pkritira" data-id="${esc(r.id)}">Ritira dall'app…</button>`}
      ${r.stato!=='pubblicato'?`<button class="btn" data-a="pkdel" data-id="${esc(r.id)}" data-v="${esc(r.versione)}" data-s="${esc(r.stato)}">${r.stato==='bozza'?'Elimina la bozza…':'Elimina questa versione…'}</button>`:''}
      ${(r.manifesto.attivita||[]).filter(a=>a&&a.motore==='html').map(a=>`<button class="btn" data-a="pkgioco" data-id="${esc(r.id)}" data-v="${esc(r.versione)}" data-act="${esc(a.id)}">▶ Prova «${esc(a.titolo)}»</button>`).join('')}
      ${r.manifesto.tipo==='modello3d'?`<button class="btn" data-a="pk3d" data-id="${esc(r.id)}" data-v="${esc(r.versione)}">🧊 Guarda in 3D</button>`:''}
      ${editabile(r.manifesto)&&r.versione===rs.map(x=>x.versione).sort(cmpVer).pop()?`<button class="btn" data-a="pkedit" data-id="${esc(r.id)}" data-v="${esc(r.versione)}"${P.ed?' disabled':''}>✏️ Modifica</button>`:''}
      <button class="btn" data-a="pkjson" data-id="${esc(r.id)}" data-v="${esc(r.versione)}">Scarica il manifesto</button></div></li>`).join('')}</ul>
    <div class="row pkdanger"><button class="btn bad" data-a="pkcancella" data-id="${esc(id)}" data-n="${rs.length}" data-pub="${pub?1:0}" aria-label="Elimina il pacchetto ${esc(t)}">🗑 Elimina il pacchetto…</button>
     <span class="small mut">Tutte le versioni (${rs.length}) e i loro file. Non si può annullare.</span></div></details>`;}).join('')
   :'<p class="mut">Nessun pacchetto caricato.</p>'}</div>`;
}

/* ---------- eventi (delegati da admin.js) ---------- */
/**
 * Cambi nella sezione: tipo di grafico e «Con un grafico» nell'editor, scelte di Calcolo a mente, posto sbagliato di Trova l'errore, vincoli
 * di Metti in fila, tipi di domanda, serie 3D, motore (ridisegnano il modulo); file o cartella scelti (prepara()).
 * @param {HTMLElement} t Elemento cambiato.
 * @returns {boolean} true se gestito qui.
 */
export function pacchettiChange(t){
 if(t.form?.classList.contains('pked')&&(/tipo$/.test(t.name)&&t.closest('.pkgr')||/^gon\d+$/.test(t.name))){const n=t.name,E=H.V.pk.ed,gp=p=>grDi(E,p),vec=/tipo$/.test(n)?gp(n.slice(0,-4))?.tipo:null;edLeggi(t.form);
  if(/tipo$/.test(n)){const p=n.slice(0,-4),g=gp(p);if(g&&vec!==t.value){const ng=t.value==='funzione'?grVuoto():t.value==='torta'?{tipo:'torta',fette:[{n:'A',v:60},{n:'B',v:40}]}:{tipo:t.value,cat:['A','B','C'],serie:[{n:'',v:[1,2,3]}]};if(g.titolo)ng.titolo=g.titolo;grSet(E,p,ng);}}
  else if(t.checked){const i=+n.slice(3);if(!E.qs[i].grafico)E.qs[i].grafico=grVuoto();}
  H.render();document.querySelector(`.pked [name="${n}"]`)?.focus();return true;}
 if(/^(cam|cam_\w+|cal)$/.test(t.name)&&t.form?.classList.contains('pked')&&H.V.pk.ed?.motore==='calcolo'){const E=edLeggi(t.form);if(E.ca.modo==='stima')E.ca.modelli=E.ca.modelli.filter(caStima);H.render();document.querySelector(`.pked [name="${t.name}"]${t.type==='radio'?`[value="${t.value}"]`:''}`)?.focus();return true;}
 if(/^r\d+p$/.test(t.name)&&t.form?.classList.contains('pked')){edLeggi(t.form);H.render();document.querySelector(`.pked [name="${t.name}"]`)?.focus();return true;}
 if(/^o\d+(v\d+t|el)$/.test(t.name)&&t.form?.classList.contains('pked')){edLeggi(t.form);H.render();document.querySelector(`.pked [name="${t.name}"]`)?.focus();return true;}
 if(/^s\d+q\d+t$/.test(t.name)&&t.form?.classList.contains('pked')){edLeggi(t.form);H.render();document.querySelector(`.pked [name="${t.name}"]`)?.focus();return true;}
 if(t.name==='serie'&&t.form?.classList.contains('pked')){edLeggi(t.form);H.render();document.querySelector('.pked [name=serie]')?.focus();return true;}
 if(t.name==='motore'&&t.form?.classList.contains('pked')){edLeggi(t.form);H.render();document.querySelector(`.pked [name=motore][value=${H.V.pk.ed.motore}]`)?.focus();return true;}
 if(t.id!=='pkfile'&&t.id!=='pkdir')return false;
 const fs=[...(t.files||[])];t.value='';if(fs.length)prepara(fs);return true;
}
/**
 * @param {HTMLFormElement} f Modulo inviato: editor (.pked), galassia (.pkgal), prodotto (.pkprod) o pubblicazione.
 * @returns {boolean} true se il modulo è di questo modulo.
 */
export function pacchettiSubmit(f){if(f.classList.contains('pked')){edPrepara(f);return true;}if(f.classList.contains('pkgal')){galassia(f);return true;}if(f.classList.contains('pkprod')){prodotto(f);return true;}if(!f.classList.contains('pkpub'))return false;pubblica(f);return true;}
// scelta del prodotto di un pacchetto (gratuito o un prodotto di Studia)
/**
 * @param {string} id Id del pacchetto.
 * @param {string|null} pr Prodotto attuale.
 * @returns {string} HTML del modulo .pkprod (gratuito o un prodotto), o la riga che dice che manca il file SQL o i prodotti.
 */
function prodHtml(id,pr){
 const P=H.V.pk,esc=H.esc;
 if(!P.pagOk)return `<p class="small mut">Pacchetti a pagamento: sul server manca il file ${SQL_PAG}.</p>`;
 if(!P.prodotti)return '<p class="small mut">Non riesco a leggere i prodotti.</p>';
 return `<form class="pkprod row" data-id="${esc(id)}"><label class="f">Accesso<select name="prodotto"><option value="">Gratuito (per tutti)</option>${P.prodotti.map(x=>`<option value="${esc(x.id)}"${x.id===pr?' selected':''}>🔒 ${esc(x.nome)}${x.corso?' · corso '+esc(x.corso):''}</option>`).join('')}</select></label>
  <button class="btn" type="submit">Salva l'accesso</button><span class="small mut">${P.prodotti.length?'Vale per tutte le versioni. Gli accessi si danno nella scheda della persona o con le iscrizioni.':'Nessun prodotto: crealo in 🏷 Prodotti.'}</span></form>`;
}
/**
 * Rende un pacchetto a pagamento o gratuito: con conferma, sposta i file fra gli archivi intorno alla RPC dextera_admin_pacchetto_prodotto (sposta()).
 * @param {HTMLFormElement} f Modulo .pkprod (data-id, prodotto).
 * @returns {Promise<void>}
 */
async function prodotto(f){
 const V=H.V,id=f.dataset.id,nuovo=f.prodotto.value||null,prima=prodDi(id);
 if((nuovo||null)===(prima||null)){H.status('Nessun cambiamento.');return;}
 const da=prima?PRIV:BUCKET,a=nuovo?PRIV:BUCKET,b=f.querySelector('button[type=submit]');
 const nome=nuovo?((V.pk.prodotti||[]).find(x=>x.id===nuovo)?.nome||nuovo):'gratuito';
 if(!confirm(nuovo?`Rendere «${id}» a pagamento (${nome})? Chi non ha l'accesso vede solo titolo e descrizione con il lucchetto; i file passano all'archivio privato.`:`Rendere «${id}» gratuito? I suoi giochi tornano per tutti e i file passano all'archivio pubblico.`))return;
 b.disabled=true;
 const g=galDi(id),r=await sposta(id,g?PRIV:da,g?PRIV:a,()=>V.sb.rpc('dextera_admin_pacchetto_prodotto',{p_id:id,p_prodotto:nuovo}),SQL_PAG);
 if(r.err){b.disabled=false;H.status(r.err,true);return;}
 const rimasti=r.rimasti;
 V.pk.open=id;await loadPacchetti();
 H.status(`«${id}»: ${nuovo?'a pagamento ('+nome+')':'gratuito'}. Arriva nell'app alla prossima apertura con la rete.`+(rimasti?` ${rimasti} file sono rimasti anche nell'archivio ${da}: toglili dal pannello di Supabase.`:''),!!rimasti);
}
/* Sposta i file di tutte le versioni del pacchetto da un archivio all'altro intorno a una chiamata al server (fai): prima li copia, poi chiama,
   poi li toglie dal primo; se qualcosa va storto prima della chiamata non cambia niente. → {err} oppure {rimasti} */
/**
 * @param {string} id Id del pacchetto.
 * @param {string} da Archivio di adesso.
 * @param {string} a Archivio di destinazione.
 * @param {Function} fai Chiamata al server, () => Promise<{error}>.
 * @param {string} sql File SQL da nominare se la funzione manca.
 * @returns {Promise<{err?:string,rimasti?:number}>}
 * Effetti: Storage upload nell'archivio nuovo e remove dal vecchio (a gruppi di 100); messaggi di avanzamento.
 */
async function sposta(id,da,a,fai,sql){
 const V=H.V,paths=(V.pk.list||[]).filter(r=>r.id===id).flatMap(r=>Object.keys(r.manifesto.file||{}).map(p=>percorso(r.manifesto,p)));
 if(da!==a){
  for(const [i,p] of paths.entries()){
   H.say(`Copio i file nell'archivio ${a===PRIV?'privato':'pubblico'} (${i+1} di ${paths.length})…`);
   const buf=await leggiFile(id,p);
   if(!buf){H.say('');return {err:`Non cambio: il file «${p}» non si legge dall'archivio di adesso.`};}
   const ext=p.split('.').pop();
   const {error}=await V.sb.storage.from(a).upload(p,new Blob([buf],{type:EST[ext]}),{contentType:EST[ext],upsert:true});
   if(error){H.say('');return {err:`Non cambio: il file «${p}» non è arrivato nell'altro archivio (${error.message||error}).`+(a===PRIV?' Forse sul server manca il file '+SQL_PAG+'.':'')};}
  }
 }
 const {error}=await fai();
 if(error){H.say('');return {err:errP(error,sql)};}
 let rimasti=0;
 if(da!==a)for(let i=0;i<paths.length;i+=100){const {error:re}=await V.sb.storage.from(da).remove(paths.slice(i,i+100)).catch(e=>({error:e}));if(re)rimasti+=Math.min(100,paths.length-i);}
 H.say('');
 return {rimasti};
}
// galassia del pacchetto: con la galassia i file vanno nell'archivio privato. → testo d'errore o ''
/**
 * @param {string} id Id del pacchetto.
 * @param {string|null} nuova Galassia riservata; null = per tutti.
 * @returns {Promise<string>} Errore ('Non cambio…') o avviso sui file rimasti, '' se tutto bene.
 * Effetti: RPC dextera_admin_pacchetto_galassia con lo spostamento dei file (sposta()); aggiorna H.V.pk.gal.
 */
async function cambiaGalassia(id,nuova){
 const V=H.V,prima=galDi(id),pr=prodDi(id);
 const da=(pr||prima)?PRIV:BUCKET,a=(pr||nuova)?PRIV:BUCKET;
 const r=await sposta(id,da,a,()=>V.sb.rpc('dextera_admin_pacchetto_galassia',{p_id:id,p_percorso:nuova}),SQL_GAL);
 if(r.err)return r.err;
 if(V.pk.gal){if(nuova)V.pk.gal[id]=nuova;else delete V.pk.gal[id];}
 return r.rimasti?`${r.rimasti} file sono rimasti anche nell'altro archivio: toglili dal pannello di Supabase.`:'';
}
const galNome=g=>{const e=(H.V.pk.galassie||{})[g];return g+(e&&e.length?' ('+e.join(', ')+')':'');};
function galOpts(sel){
 const gs=Object.keys(H.V.pk.galassie||{});if(sel&&!gs.includes(sel))gs.push(sel);
 return `<option value="">Nessuna: per tutti</option>${gs.sort().map(g=>`<option value="${H.esc(g)}"${g===sel?' selected':''}>🔒 ${H.esc(galNome(g))}</option>`).join('')}`;
}
/**
 * @param {string} id Id del pacchetto.
 * @param {string|null} g Galassia attuale.
 * @returns {string} HTML del modulo .pkgal (galassia riservata) o la riga sul file SQL mancante.
 */
function galHtml(id,g){
 const P=H.V.pk,esc=H.esc;
 if(!P.galOk)return `<p class="small mut">Quesiti delle galassie riservate: ${P.galErr?esc(P.galErr):'sul server manca il file '+SQL_GAL+'.'}</p>`;
 return `<form class="pkgal row" data-id="${esc(id)}"><label class="f">Galassia riservata<select name="gal">${galOpts(g)}</select></label>
  <button class="btn" type="submit">Salva la galassia</button><span class="small mut">Con una galassia il pacchetto arriva solo a chi la vede (membri e staff dell'ente, classi e iscrizioni del percorso): gli altri non lo vedono neppure chiuso. I file passano all'archivio privato.</span></form>`;
}
/**
 * Cambia la galassia riservata di un pacchetto dopo la conferma (cambiaGalassia), poi ricarica.
 * @param {HTMLFormElement} f Modulo .pkgal (data-id, gal).
 * @returns {Promise<void>}
 */
async function galassia(f){
 const id=f.dataset.id,nuova=f.gal.value||null;
 if((nuova||null)===galDi(id)){H.status('Nessun cambiamento.');return;}
 if(!confirm(nuova?`Riservare «${id}» alla galassia «${nuova}»? Chi non la vede non trova più il pacchetto nell'app.`:`Togliere la galassia a «${id}»? Il pacchetto torna per tutti${prodDi(id)?' (con il suo prodotto)':''}.`))return;
 const b=f.querySelector('button[type=submit]');b.disabled=true;
 const e=await cambiaGalassia(id,nuova);
 H.V.pk.open=id;await loadPacchetti();
 if(e&&e.startsWith('Non cambio')){H.status(e,true);return;}
 H.status(`«${id}»: ${nuova?'riservato alla galassia '+nuova:'per tutti'}. Arriva nell'app alla prossima apertura con la rete.`+(e?' '+e:''),!!e);
}

/* ---------- editor delle attività (v0.177.0 quiz; v0.254.0, tipi di contenuto fase T6: anche «Trova sulla figura» e «Caso clinico») ----------
   Un pacchetto con un'attività, scritto qui senza zip né file. Nell'editor delle galassie (E.dopo) si salva e si pubblica in un colpo e
   l'attività entra nel blocco «🎮 Attività» del satellite. */
const nuovaQ=()=>({d:'',o:['','',''],x:'',fonte:'',stato:'da verificare'});
export const MOT_ED={quiz:['❓','Quiz'],trova:['🎯','Trova sulla figura'],caso:['🩺','Caso clinico'],
 trova3d:['🧊','Trova sul modello 3D'],ricomponi3d:['🧩','Ricomponi sul modello 3D'],ponte3d:['🔗','Collega sul modello 3D'],grafico:['📈','Grafico da esplorare'],
 vfn:['⚖️','Vero, falso o non ricavabile'],leggigrafico:['📊','Leggi il grafico'],seallora:['🔀','Smonta il «se… allora»'],calcolo:['🧮','Calcolo a mente'],ordina:['🔢','Metti in fila'],errore:['🔍',"Trova l'errore"]};
// v0.263.0 (giochi del percorso LUISS, fase 1): brani e frasi di «Vero, falso o non ricavabile»
const VFN_N={vero:'Vero',falso:'Falso',nr:'Non ricavabile'};
const fraseVuota=j=>({id:'f'+j,f:'',r:'vero',x:'',rif:'',stato:'da verificare'});
const branoVuoto=i=>({id:'b'+i,titolo:'',testo:'',fonte:'',frasi:[fraseVuota(1),fraseVuota(2),fraseVuota(3)]});
// v0.264.0 (fase 2): grafici di «Leggi il grafico», con i dati, i modelli di domanda e le domande scritte a mano
const lgDomVuota=j=>({id:'d'+j,d:'',o:['','','',''],x:'',rif:'',stato:'da verificare'});
const lgVuoto=i=>({id:'g'+i,titolo:'',fonte:'',come:'grafico',rif:'',stato:'da verificare',modelli:['variazione','percentuale','massimo'],domande:[],
 gr:{tipo:'barre',titolo:'',cat:['2021','2022','2023','2024'],serie:[{n:'',v:[40,50,45,60]}]}});
// grafico del modulo dal prefisso dei campi: «g_» attività grafico, «q<i>_» domanda del quiz, «l<i>_» grafico di Leggi il grafico
const grDi=(E,p)=>p==='g_'?E.gr:p[0]==='l'?E.lg?.[+p.slice(1,-1)]?.gr:E.qs[+p.slice(1,-1)]?.grafico;
const grSet=(E,p,g)=>{if(p==='g_')E.gr=g;else if(p[0]==='l')E.lg[+p.slice(1,-1)].gr=g;else E.qs[+p.slice(1,-1)].grafico=g;};
// v0.265.0 (fase 3): frasi di «Smonta il «se… allora»», con 1–4 domande di tipo diverso
const SA_N={segue:'Che cosa ne segue',negazione:'Negazione',contronominale:'Contronominale',non_segue:'Che cosa NON segue'};
const saDomVuota=t=>({tipo:t,d:'',o:['','','',''],x:'',rif:'',stato:'da verificare'});
const saVuota=i=>({id:'f'+i,f:'',schema:'',fonte:'',domande:[saDomVuota('segue'),saDomVuota('negazione'),saDomVuota('contronominale')]});
// v0.266.0 (fase 4): «Calcolo a mente», solo scelte (i modelli e i numeri li fa js/calcolo.js)
// v0.267.0 (fase 5): «Metti in fila»
const orVuoto=i=>({id:'e'+i,consegna:'',estremi:['primo','ultimo'],elementi:['','',''],indizi:[''],vincoli:[],x:'',rif:'',stato:'da verificare',fonte:''});
// v0.268.0 (fase 6): «Trova l'errore»
const erVuoto=i=>({id:'e'+i,titolo:'',testo:'',passaggi:['','',''],sbagliato:2,corretto:'',x:'',rif:'',stato:'da verificare',fonte:''});
const caVuoto=()=>({modelli:['percentuale','sconto','frazione','proporzione'],livello:1,domande:10,modo:'esatto',rif:{}});
const nuovoId=(L,p)=>{let i=L.length+1;while(L.some(x=>x.id===p+i))i++;return p+i;};
// v0.255.0 (T7): serie dell'atlante che ogni gioco 3D accetta (le parti di un modello caricato restano dei pacchetti con lo zip)
export const SERIE_ED={trova3d:['ossa','muscoli','reperi'],ricomponi3d:['ossa'],ponte3d:['muscoli']};
const SERIE_N={ossa:'Ossa',muscoli:'Muscoli',reperi:'Reperi'};
const is3=m=>m in SERIE_ED;
// si può modificare qui: una sola attività quiz, trova o caso, nessun file, domande senza immagini né grafici
/**
 * @param {object} m Manifesto.
 * @returns {boolean} true se si può aprire nell'editor: una sola attività di un motore di MOT_ED, nessun file, serie 3D ammessa, niente immagini.
 */
export const editabile=m=>!!m&&Array.isArray(m.attivita)&&m.attivita.length===1&&m.attivita[0].motore in MOT_ED&&!Object.keys(m.file||{}).length
 &&(!is3(m.attivita[0].motore)||(SERIE_ED[m.attivita[0].motore]||[]).includes(m.attivita[0].serie))
 &&(m.attivita[0].domande||[]).every(q=>!q.img)&&!m.attivita[0].img;
const casoVuoto=()=>({indizi:['','',''],risposta:'',sbagliate:['','',''],spiegazione:'',fonte:'',stato:'da verificare'});
/**
 * Apre l'editor delle attività: da una versione salvata (ne copia l'attività nei campi dell'editor) o vuoto.
 * @param {object|null} r Riga del pacchetto (manifesto) o null per un'attività nuova.
 * @param {object} [o] Per una nuova: id, titolo, motore; dopo = richiamo dell'editor delle galassie dopo la pubblicazione (con annulla facoltativo).
 * @returns {Promise<void>}
 * Effetti: H.V.pk.ed, H.V.pk.str e atl (da ctx()); H.render() e fuoco sul titolo.
 */
export async function edApri(r,o={}){
 const V=H.V,m=r&&r.manifesto,a=m?.attivita?.[0];
 const C=await ctx();V.pk.str=C.lista||[];V.pk.atl=C.atlL||{};
 V.pk.ed=m?{id:m.id,titolo:m.titolo,descrizione:m.descrizione||'',gal:galDi(m.id)||'',licenza:m.licenza,ambito:m.ambito,base:m,motore:a.motore,
   qs:a.motore==='quiz'?(a.domande||[]).map(q=>({...q,o:[...q.o]})):[nuovaQ()],str:a.motore==='trova'||is3(a.motore)?[...a.strutture]:[],serie:a.serie||null,gr:a.motore==='grafico'?JSON.parse(JSON.stringify(a.grafico)):grVuoto(),testo:a.testo||'',gfonte:a.fonte||'',gstato:a.stato||'da verificare',
   caso:a.motore==='caso'?{indizi:[...a.indizi],risposta:a.risposta,sbagliate:a.opzioni.filter(x=>x!==a.risposta),spiegazione:a.spiegazione||'',fonte:a.fonte||'',stato:a.stato||'da verificare'}:casoVuoto(),
   brani:a.motore==='vfn'?JSON.parse(JSON.stringify(a.brani)).map(b=>({titolo:'',fonte:'',...b,frasi:b.frasi.map(f=>({x:'',rif:'',stato:'da verificare',...f}))})):[branoVuoto(1)],
   or:a.motore==='ordina'?JSON.parse(JSON.stringify(a.esercizi)).map(x=>({estremi:['primo','ultimo'],vincoli:[],x:'',rif:'',stato:'da verificare',fonte:'',...x})):[orVuoto(1)],
   er:a.motore==='errore'?JSON.parse(JSON.stringify(a.esercizi)).map(x=>({testo:'',rif:'',stato:'da verificare',fonte:'',...x})):[erVuoto(1)],
   ca:a.motore==='calcolo'?{modelli:[...a.modelli],livello:a.livello,domande:a.domande||10,modo:a.modo||'esatto',rif:{...(a.rif||{})}}:caVuoto(),
   sa:a.motore==='seallora'?JSON.parse(JSON.stringify(a.frasi)).map(f=>({schema:'',fonte:'',...f,domande:f.domande.map(q=>({d:'',x:'',rif:'',stato:'da verificare',...q,o:[...q.o]}))})):[saVuota(1)],
   lg:a.motore==='leggigrafico'?JSON.parse(JSON.stringify(a.grafici)).map(g=>{const {grafico,...r}=g;return {titolo:'',fonte:'',come:'grafico',rif:'',stato:'da verificare',modelli:[],...r,gr:grafico,
    domande:(g.domande||[]).map(q=>({x:'',rif:'',stato:'da verificare',...q,o:[...q.o]}))};}):[lgVuoto(1)]}
  :{id:o.id||'',titolo:o.titolo||'',descrizione:'',gal:'',motore:o.motore||'quiz',qs:[nuovaQ()],str:[],caso:casoVuoto(),nuovo:true,serie:null,gr:grVuoto(),testo:'',gfonte:'',gstato:'da verificare',brani:[branoVuoto(1)],lg:[lgVuoto(1)],sa:[saVuota(1)],ca:caVuoto(),or:[orVuoto(1)],er:[erVuoto(1)]};
 if(is3(V.pk.ed.motore)&&!SERIE_ED[V.pk.ed.motore].includes(V.pk.ed.serie))V.pk.ed.serie=SERIE_ED[V.pk.ed.motore][0];
 V.pk.ed.dopo=o.dopo||null;
 H.render();document.querySelector('#pked-t')?.focus();
}
// legge il modulo nell'editor (prima di aggiungere o togliere domande e opzioni, e al «Controlla»)
/**
 * Copia i campi del modulo dell'editor in H.V.pk.ed, secondo il motore.
 * @param {HTMLFormElement} f Modulo .pked.
 * @returns {object} H.V.pk.ed aggiornato (o undefined senza editor).
 */
function edLeggi(f){
 const E=H.V.pk.ed;if(!E||!f)return E;const v=n=>(f.elements[n]?.value??'');
 if(E.nuovo)E.id=v('id').trim().toLowerCase();E.titolo=v('titolo').trim();E.descrizione=v('descrizione').trim();E.gal=v('gal');
 if(E.nuovo&&f.elements.motore){const mo=v('motore')||'quiz';if(mo!==E.motore)E.str=[];E.motore=mo;}
 if(is3(E.motore)){const se=f.elements.serie?v('serie'):E.serie;if(se!==E.serie)E.str=[];E.serie=SERIE_ED[E.motore].includes(se)?se:SERIE_ED[E.motore][0];}
 if(E.motore==='caso'){const c=E.caso;c.indizi=c.indizi.map((_,k)=>v('ci'+k).trim());c.risposta=v('cr').trim();c.sbagliate=c.sbagliate.map((_,k)=>v('cw'+k).trim());
  c.spiegazione=v('cx').trim();c.fonte=v('cf').trim();c.stato=v('cs')||'da verificare';return E;}
 if(E.motore==='trova'||is3(E.motore))return E;
 if(E.motore==='vfn'){E.brani.forEach((b,i)=>{b.titolo=v(`vb${i}t`).trim();b.testo=v(`vb${i}x`).trim();b.fonte=v(`vb${i}f`).trim();
  b.frasi.forEach((x,j)=>{const k=`vf${i}_${j}`;x.f=v(k+'f').trim();x.r=v(k+'r')||'vero';x.x=v(k+'x').trim();x.rif=v(k+'k').trim();x.stato=v(k+'s')||'da verificare';});});return E;}
 if(E.motore==='leggigrafico'){E.lg.forEach((g,i)=>lgLeggi(f,g,i));return E;}
 if(E.motore==='ordina'){E.or.forEach((x,i)=>orLeggi(f,x,i));return E;}
 if(E.motore==='errore'){E.er.forEach((x,i)=>erLeggi(f,x,i));return E;}
 if(E.motore==='calcolo'){const c=E.ca;c.livello=+v('cal')||1;c.domande=Math.max(5,Math.min(20,+v('cad')||10));c.modo=v('cam')==='stima'?'stima':'esatto';
  if(f.elements['cam_percentuale'])c.modelli=Object.keys(CA_MOD).filter(m=>f.elements['cam_'+m]?.checked);
  c.rif={};for(const m of c.modelli){const r=v('car_'+m).trim();if(r)c.rif[m]=r;}return E;}
 if(E.motore==='seallora'){E.sa.forEach((x,i)=>{const k='s'+i;x.f=v(k+'f').trim();x.schema=v(k+'sc').trim();x.fonte=v(k+'fo').trim();
  x.domande.forEach((q,j)=>{const p=`${k}q${j}`;q.tipo=SA_TIPI[v(p+'t')]?v(p+'t'):q.tipo;q.d=v(p+'d').trim();q.o=q.o.map((_,o)=>v(`${p}o${o}`).trim());q.x=v(p+'x').trim();q.rif=v(p+'k').trim();q.stato=v(p+'s')||'da verificare';});});return E;}
 if(E.motore==='grafico'){E.gr=grLeggi(f,'g_',E.gr);E.testo=v('gtesto').trim();E.gfonte=v('gfonte').trim();E.gstato=v('gstato')||'da verificare';return E;}
 E.qs.forEach((q,i)=>{q.d=v('d'+i).trim();q.o=q.o.map((_,k)=>v(`o${i}_${k}`).trim());q.x=v('x'+i).trim();q.fonte=v('f'+i).trim();q.stato=v('s'+i)||'da verificare';
  if(f.elements['gon'+i]){if(f.elements['gon'+i].checked)q.grafico=grLeggi(f,`q${i}_`,q.grafico||grVuoto());else delete q.grafico;}});
 return E;
}
/**
 * @param {HTMLFormElement} f Modulo dell'editor.
 * @param {object} g Grafico i-esimo di «Leggi il grafico» (cambiato sul posto).
 * @param {number} i Indice.
 * @returns {object} g.
 */
function lgLeggi(f,g,i){
 const v=n=>(f.elements[n]?.value??''),k='l'+i;
 g.titolo=v(k+'t').trim();g.fonte=v(k+'f').trim();g.come=LG_COME.includes(v(k+'c'))?v(k+'c'):'grafico';g.rif=v(k+'k').trim();g.stato=v(k+'s')||'da verificare';
 g.gr=grLeggi(f,k+'_',g.gr);
 if(f.elements[k+'m_variazione'])g.modelli=Object.keys(LG_MOD).filter(m=>f.elements[k+'m_'+m]?.checked);
 g.domande.forEach((q,j)=>{const p=`${k}d${j}`;q.d=v(p+'d').trim();q.o=q.o.map((_,o)=>v(`${p}o${o}`).trim());q.x=v(p+'x').trim();q.rif=v(p+'k').trim();q.stato=v(p+'s')||'da verificare';});
 return g;
}
/**
 * @param {object} E Stato dell'editor (H.V.pk.ed).
 * @returns {string} HTML del modulo .pked: id, titolo, descrizione, galassia, motore e il corpo del motore scelto.
 */
function edHtml(E){
 const esc=H.esc,P=H.V.pk;
 return `<form class="pked box" aria-labelledby="pked-t"><h3 id="pked-t" tabindex="-1">✏️ ${E.nuovo?'Scrivi un\'attività':'Modifica «'+esc(E.id)+'»'}</h3>
  <p class="small mut">Diventa un pacchetto: un'attività nella Palestra (sezione ${E.motore==='trova'?'Sulla figura':is3(E.motore)?'Sul modello 3D':'Quiz'})${E.dopo?' e nel blocco «🎮 Attività» del satellite':''}. ${E.motore==='quiz'?'In ogni domanda la <b>prima opzione è quella giusta</b>: l\'app le mescola. ':''}${E.dopo?'Si controlla, poi «Salva e pubblica»':'Prima si controlla e si salva come bozza, poi si pubblica come ogni pacchetto'}${E.nuovo?'':'; si salva come versione nuova'}.</p>
  <div class="row"><label class="f">Id del pacchetto<input name="id" required pattern="[a-z0-9][a-z0-9\\-]{1,29}" maxlength="30" placeholder="es. atm-mcb-quiz" value="${esc(E.id)}"${E.nuovo?'':' readonly'}></label>
   <label class="f">Titolo<input name="titolo" required maxlength="80" value="${esc(E.titolo)}"></label></div>
  <label class="f">Descrizione<input name="descrizione" maxlength="120" value="${esc(E.descrizione)}" placeholder="facoltativa"></label>
  ${E.nuovo?`<fieldset class="f"><legend>Che attività è</legend><div class="row">${Object.entries(MOT_ED).map(([k,[ic,n]])=>`<label class="ck"><input type="radio" name="motore" value="${k}"${E.motore===k?' checked':''} > ${ic} ${esc(n)}</label>`).join('')}</div></fieldset>`:`<p class="small">${MOT_ED[E.motore][0]} ${esc(MOT_ED[E.motore][1])}</p>`}
  ${P.galOk?`<label class="f">Galassia riservata<select name="gal">${galOpts(E.gal)}</select></label>`:`<p class="small mut">Galassie riservate: sul server manca il file ${SQL_GAL}.</p>`}
  ${E.motore==='vfn'?vfnHtml(E):E.motore==='leggigrafico'?lgHtml(E):E.motore==='seallora'?saHtml(E):E.motore==='calcolo'?caHtml(E):E.motore==='ordina'?orHtml(E):E.motore==='errore'?erHtml(E):E.motore==='grafico'?graficoHtml(E):E.motore==='trova'||is3(E.motore)?trovaHtml(E):E.motore==='caso'?casoHtml(E):E.qs.map((q,i)=>`<fieldset class="pkedq"><legend>Domanda ${i+1}</legend>
   <label class="f">Testo<textarea name="d${i}" rows="2" maxlength="600" required>${esc(q.d)}</textarea></label>
   ${q.o.map((o,k)=>`<label class="f">${k===0?'✔ Opzione giusta':'Opzione '+(k+1)}<input name="o${i}_${k}" maxlength="200" value="${esc(o)}"${k<2?' required':''}></label>`).join('')}
   <div class="row">${q.o.length<6?`<button type="button" class="btn" data-a="pkedop" data-i="${i}" data-v="1">+ Opzione</button>`:''}${q.o.length>2?`<button type="button" class="btn" data-a="pkedop" data-i="${i}" data-v="-1">− Opzione</button>`:''}</div>
   <label class="ck"><input type="checkbox" name="gon${i}"${q.grafico?' checked':''}> 📈 Con un grafico nella domanda</label>
   ${q.grafico?grForm(q.grafico,`q${i}_`):''}
   <label class="f">Spiegazione<textarea name="x${i}" rows="2" maxlength="1000" placeholder="facoltativa, si legge dopo la risposta">${esc(q.x||'')}</textarea></label>
   <div class="row"><label class="f">Fonte<input name="f${i}" maxlength="120" value="${esc(q.fonte||'')}" placeholder="libro, docente, AI…"></label>
    <label class="f">Stato<select name="s${i}">${STATI.map(s=>`<option${s===(q.stato||'da verificare')?' selected':''}>${s}</option>`).join('')}</select></label>
    ${E.qs.length>1?`<button type="button" class="btn bad" data-a="pkedqdel" data-i="${i}" aria-label="Togli la domanda ${i+1}">Togli la domanda</button>`:''}</div></fieldset>`).join('')}
  ${E.motore==='quiz'?`<div class="row"><button type="button" class="btn" data-a="pkedqadd"${E.qs.length>=LIM.domande?' disabled':''}>+ Aggiungi una domanda</button></div>`:''}
  <div class="row"><button type="submit" class="btn acc">Controlla e prepara la bozza</button><button type="button" class="btn" data-a="pkedchiudi">Annulla</button></div></form>`;
}
const listaDi=E=>is3(E.motore)?(H.V.pk.atl?.[E.serie]||[]):(H.V.pk.str||[]);
const TESTO3={trova3d:'Lo studente tocca ognuna sul modello 3D (restano solo quelle che si vedono da fuori ruotando il modello).',
 ricomponi3d:'Le ossa diventano trasparenti: lo studente sceglie un pezzo e tocca il suo posto (almeno 2; a ogni partita 8 a caso).',
 ponte3d:'Per ogni muscolo lo studente tocca l\'osso di origine e poi quello di inserzione.'};
/* ---------- grafici (v0.256.0, tipi di contenuto fase T8) ----------
   Un modulo per i quattro tipi di js/grafici.js (funzione con parametri e cursori, barre, linee, torta), usato dall'attività «Grafico da
   esplorare» e dalle domande dei quiz. Righe semplici con «|»; l'anteprima è lo stesso disegno dell'app e si aggiorna mentre si scrive.
   Le espressioni si scrivono come «a*x^2 + b» (le legge il lettore di js/grafici.js, mai eval). I punti (grafico.punti) restano se c'erano. */
const grVuoto=()=>({tipo:'funzione',titolo:'',x:[-5,5],curve:[{f:'x^2',n:''}]});
const nT=v=>{const t=String(v??'').trim().replace(/\s/g,'').replace(',','.');return t===''?NaN:Number(t);};
/**
 * Legge dal modulo un grafico (funzione, barre, linee o torta) con i campi che cominciano per p.
 * @param {HTMLFormElement} f Modulo.
 * @param {string} p Prefisso ('g_', 'q<i>_', 'l<i>_').
 * @param {object} [prima] Grafico di prima (tipo predefinito e punti tenuti).
 * @returns {object} Grafico nel formato di js/grafici.js (prima se il modulo non ha il campo del tipo).
 */
function grLeggi(f,p,prima){
 const el=n=>f.elements[p+n],v=n=>String(el(n)?.value??'').trim(),righe=n=>v(n).split('\n').map(l=>l.split('|').map(c=>c.trim())).filter(r=>r.some(Boolean));
 const tipo=TIPI_GRAFICO.includes(v('tipo'))?v('tipo'):(prima?.tipo||'funzione'),g={tipo};if(v('tit'))g.titolo=v('tit');
 if(!el('tipo'))return prima;
 if(tipo==='torta'){g.fette=righe('fet').map(([n,x])=>({n:n||'',v:nT(x)}));return g;}
 if(tipo==='barre'||tipo==='linee'){g.cat=v('cat').split(/;/).map(x=>x.trim()).filter(Boolean);
  g.serie=righe('ser').map(([n,x])=>({n:n||'',v:String(x||'').split(';').map(nT)}));if(v('uni'))g.unita=v('uni');return g;}
 g.x=[nT(v('x0')),nT(v('x1'))];if(v('y0')!==''||v('y1')!=='')g.y=[nT(v('y0')),nT(v('y1'))];
 if(v('ax')||v('ay')){g.assi={};if(v('ax'))g.assi.x=v('ax');if(v('ay'))g.assi.y=v('ay');}
 g.curve=righe('cur').map(([fx,n])=>{const c={f:fx||''};if(n)c.n=n;return c;});
 const par=righe('par');if(par.length){g.param={};for(const [k,val,mi,ma,pa,n] of par){const o={v:nT(val),min:nT(mi),max:nT(ma)};if(pa)o.passo=nT(pa);if(n)o.n=n;g.param[k||'?']=o;}}
 if(prima&&prima.tipo==='funzione'&&Array.isArray(prima.punti))g.punti=prima.punti;
 return g;
}
function grErr(g){const e=[];validaGrafico(g,'Grafico',t=>e.push(t));return e;}
/**
 * @param {object} g Grafico.
 * @returns {string} SVG dell'anteprima, oppure gli errori di validaGrafico.
 */
function grPrev(g){const e=grErr(g);if(e.length)return `<p class="small msg err">${e.map(H.esc).join('<br>')}</p>`;try{return graficoSvg(g);}catch(x){return `<p class="small msg err">${H.esc(x.message||String(x))}</p>`;}}
/**
 * @param {object} g Grafico.
 * @param {string} p Prefisso dei campi.
 * @param {string[]} [tipi] Tipi offerti.
 * @returns {string} HTML del fieldset del grafico con l'anteprima.
 */
function grForm(g,p,tipi=TIPI_GRAFICO){
 const esc=H.esc,t=g.tipo,inp=(n,l,val,ex='')=>`<label class="f">${l}<input name="${p}${n}" value="${esc(val??'')}" autocomplete="off"${ex}></label>`;
 const ta=(n,l,val,rows=3)=>`<label class="f">${l}<textarea name="${p}${n}" rows="${rows}">${esc(val)}</textarea></label>`;
 let corpo='';
 if(t==='torta')corpo=ta('fet','Fette: una per riga, «nome | valore»',(g.fette||[]).map(x=>`${x.n} | ${x.v}`).join('\n'),4);
 else if(t==='barre'||t==='linee')corpo=inp('cat','Categorie sull\'asse orizzontale, separate da «;» (es. «gen; feb; mar»)',(g.cat||[]).join('; '))
  +ta('ser','Serie: una per riga, «nome | valori separati da ;» (un valore per categoria)',(g.serie||[]).map(x=>`${x.n} | ${(x.v||[]).join('; ')}`).join('\n'))+inp('uni','Unità di misura (facoltativa)',g.unita||'',' maxlength="20"');
 else corpo=`<div class="row">${inp('x0','x da',g.x?.[0])}${inp('x1','x fino a',g.x?.[1])}${inp('y0','y da (facoltativo)',g.y?.[0])}${inp('y1','y fino a',g.y?.[1])}</div>
  <div class="row">${inp('ax','Nome dell\'asse x (facoltativo)',g.assi?.x||'',' maxlength="30"')}${inp('ay','Nome dell\'asse y',g.assi?.y||'',' maxlength="30"')}</div>
  ${ta('cur','Curve: una per riga, «funzione | nome» (es. «a*x^2 + b | parabola»)',(g.curve||[]).map(c=>c.f+(c.n?' | '+c.n:'')).join('\n'))}
  ${ta('par','Parametri con un cursore (facoltativi, al massimo 4): una per riga, «nome | valore | minimo | massimo | passo | etichetta»',Object.entries(g.param||{}).map(([k,o])=>[k,o.v,o.min,o.max,o.passo??'',o.n||''].join(' | ')).join('\n'),2)}
  ${Array.isArray(g.punti)&&g.punti.length?`<p class="small mut">E ${g.punti.length} punti dal file (restano).</p>`:''}`;
 return `<fieldset class="pkgr" data-gp="${esc(p)}"><legend>Grafico</legend>
  <div class="row"><label class="f">Tipo<select name="${p}tipo">${tipi.map(x=>`<option value="${x}"${x===t?' selected':''}>${{funzione:'Funzione (curve e cursori)',barre:'Barre',linee:'Linee',torta:'Torta'}[x]}</option>`).join('')}</select></label>
   ${inp('tit','Titolo (facoltativo)',g.titolo||'',' maxlength="120"')}</div>${corpo}
  <div class="pkgrprev" aria-live="polite"><p class="small mut">Anteprima (come nell'app${t==='funzione'&&Object.keys(g.param||{}).length?', con i parametri al valore iniziale: nell\'app si muovono con i cursori':''})</p><div class="gfxbox" data-gprev="${esc(p)}">${grPrev(g)}</div></div></fieldset>`;
}
function graficoHtml(E){
 const esc=H.esc;
 return `<label class="f">Testo prima del grafico (facoltativo, anche formule $…$)<textarea name="gtesto" rows="3" maxlength="2000">${esc(E.testo)}</textarea></label>
  ${grForm(E.gr,'g_')}
  <div class="row"><label class="f">Fonte<input name="gfonte" maxlength="120" value="${esc(E.gfonte)}" placeholder="libro, docente, AI…"></label>
   <label class="f">Stato<select name="gstato">${STATI.map(s=>`<option${s===E.gstato?' selected':''}>${s}</option>`).join('')}</select></label></div>
  <p class="small mut">Niente punteggio: lo studente esplora il grafico e muove i cursori dei parametri.</p>`;
}
// v0.256.0: mentre si scrive il grafico si ridisegna l'anteprima; tipo e «Con un grafico» ridisegnano il modulo
/**
 * @param {HTMLElement} t Campo in cui si scrive.
 * @returns {boolean} true se ha aggiornato un'anteprima dell'editor (Trova l'errore, Metti in fila, Leggi il grafico, grafico).
 */
export function pacchettiInput(t){
 const f=t.form;if(!f||!f.classList.contains('pked'))return false;
 const er=t.closest('.pker');
 if(er){const E=H.V.pk.ed,i=+er.dataset.er,x=E?.er?.[i];if(!x)return false;erLeggi(f,x,i);const d=er.querySelector('[data-erprev]');if(d)d.innerHTML=erPrev(x);return true;}
 const or=t.closest('.pkor');
 if(or){const E=H.V.pk.ed,i=+or.dataset.or,x=E?.or?.[i];if(!x)return false;orLeggi(f,x,i);const d=or.querySelector('[data-orprev]');if(d)d.innerHTML=orPrev(x);return true;}
 const lg=t.closest('.pklg');
 if(lg&&!/tipo$/.test(t.name)){const E=H.V.pk.ed,i=+lg.dataset.lg,g=E?.lg?.[i];if(!g)return false;lgLeggi(f,g,i);
  const d=lg.querySelector(`[data-gprev="l${i}_"]`);if(d)d.innerHTML=grPrev(g.gr);const q=lg.querySelector('[data-lgprev]');if(q)q.innerHTML=lgPrev(g);return true;}
 const box=t.closest('.pkgr');if(!box||/tipo$/.test(t.name))return false;
 const p=box.dataset.gp,E=H.V.pk.ed;if(!E)return false;
 const prima=grDi(E,p);const g=grLeggi(f,p,prima);
 const d=box.querySelector('[data-gprev]');if(d)d.innerHTML=grPrev(g);return true;
}
/**
 * @param {object} E Stato dell'editor.
 * @returns {string} HTML delle strutture da trovare (figura 2D o atlante 3D) con aggiunta per nome e «Scegli sul modello 3D».
 */
function trovaHtml(E){
 const esc=H.esc,L=listaDi(E),nm=new Map(L.map(x=>[x[0],x])),mods=is3(E.motore)?[]:[...new Set(E.str.map(s=>nm.get(s)?.[2]).filter(Boolean))];
 return `<fieldset class="pkedq"><legend>${is3(E.motore)?'Strutture sul modello 3D':'Strutture da trovare sulla figura'}</legend>
  ${is3(E.motore)?`${SERIE_ED[E.motore].length>1?`<label class="f">Che cosa<select name="serie">${SERIE_ED[E.motore].map(k=>`<option value="${k}"${k===E.serie?' selected':''}>${SERIE_N[k]}</option>`).join('')}</select></label>`:`<p class="small">${SERIE_N[E.serie]} dell'atlante 3D</p>`}
   <p class="small mut">${TESTO3[E.motore]}</p>
   <div class="row"><button type="button" class="btn" data-a="pk3dsel">🧊 Scegli sul modello 3D</button></div>`
  :`<p class="small mut">Lo studente tocca ognuna sulla figura 2D. Tutte della stessa figura${mods.length?` (qui: ${esc(mods.join(', '))})`:''}.</p>`}
  ${E.str.length?`<ul class="pkstr">${E.str.map((s,i)=>`<li>${esc(nm.get(s)?.[1]||s)} <span class="small mut">${esc(s)}</span> <button type="button" class="btn" data-a="pkedstrdel" data-i="${i}" aria-label="Togli ${esc(nm.get(s)?.[1]||s)}">✕</button></li>`).join('')}</ul>`:'<p class="small mut">Nessuna struttura.</p>'}
  <div class="row"><label class="f">Aggiungi una struttura (scrivi il nome)<input name="stradd" list="pked-str" autocomplete="off"></label><datalist id="pked-str">${L.map(x=>`<option value="${esc(x[1])}">${esc(x[0])}${x[2]?' · '+esc(x[2]):''}</option>`).join('')}</datalist>
   <button type="button" class="btn" data-a="pkedstradd">+ Aggiungi</button></div></fieldset>`;
}
// anteprima come sul telefono: il brano e la prima frase con i tre pulsanti (nell'app sul computer il brano sta a sinistra)
const vfnPrev=(b,esc)=>`<div class="pkvfprev" aria-label="Come lo vede lo studente"><p class="small mut">Come lo vede lo studente</p>
 <div class="stim">${b.titolo?`<b>${esc(b.titolo)}</b>`:''}${String(b.testo||'').split(/\n+/).filter(Boolean).map(t=>`<p>${esc(t)}</p>`).join('')||'<p class="mut">Il brano…</p>'}</div>
 <p class="small">Secondo il brano, questa frase è…</p><blockquote>${esc(b.frasi[0]?.f||'La frase…')}</blockquote>
 <div class="row">${VFN_R.map(r=>`<span class="tag${b.frasi[0]?.r===r?' ok':''}">${VFN_N[r]}</span>`).join(' ')}</div></div>`;
/**
 * @param {object} E Stato dell'editor.
 * @returns {string} HTML dei brani e delle frasi di «Vero, falso o non ricavabile».
 */
function vfnHtml(E){
 const esc=H.esc;
 return `<p class="small mut">Ogni brano è breve (qualche riga); lo studente legge il brano e risponde a una frase alla volta: <b>Vero</b>, <b>Falso</b> o <b>Non ricavabile</b> (il brano non lo dice). La spiegazione si legge dopo la risposta: scrivi perché, citando la parola del brano che decide.
  «Quesito legato» (facoltativo): l'id di un quesito del satellite che la frase allena (es. «q.luiss.vf.12»): una risposta giusta lo fa salire fino ad argento.</p>`+
 E.brani.map((b,i)=>`<fieldset class="pkedq"><legend>Brano ${i+1} <span class="small mut">${esc(b.id)}</span></legend>
  <label class="f">Titolo (facoltativo)<input name="vb${i}t" maxlength="80" value="${esc(b.titolo||'')}"></label>
  <label class="f">Brano<textarea name="vb${i}x" rows="5" maxlength="2500" required>${esc(b.testo||'')}</textarea></label>
  <label class="f">Fonte<input name="vb${i}f" maxlength="120" value="${esc(b.fonte||'')}" placeholder="libro, docente, AI…"></label>
  ${b.frasi.map((x,j)=>{const k=`vf${i}_${j}`;return `<fieldset class="pkedq pkvf"><legend>Frase ${j+1}</legend>
   <label class="f">Frase<textarea name="${k}f" rows="2" maxlength="400" required>${esc(x.f)}</textarea></label>
   <fieldset class="f"><legend>Risposta giusta</legend><div class="row">${VFN_R.map(r=>`<label class="ck"><input type="radio" name="${k}r" value="${r}"${x.r===r?' checked':''}> ${VFN_N[r]}</label>`).join('')}</div></fieldset>
   <label class="f">Spiegazione (si legge dopo la risposta)<textarea name="${k}x" rows="2" maxlength="600">${esc(x.x||'')}</textarea></label>
   <div class="row"><label class="f">Quesito legato<input name="${k}k" maxlength="110" value="${esc(x.rif||'')}" placeholder="facoltativo, es. q.luiss.vf.12"></label>
    <label class="f">Stato<select name="${k}s">${STATI.map(s=>`<option${s===(x.stato||'da verificare')?' selected':''}>${s}</option>`).join('')}</select></label>
    ${b.frasi.length>1?`<button type="button" class="btn bad" data-a="pkedvfdel" data-i="${i}" data-j="${j}" aria-label="Togli la frase ${j+1} del brano ${i+1}">Togli la frase</button>`:''}</div></fieldset>`;}).join('')}
  <div class="row">${b.frasi.length<10?`<button type="button" class="btn" data-a="pkedvfadd" data-i="${i}">+ Frase</button>`:''}${E.brani.length>1?`<button type="button" class="btn bad" data-a="pkedvbdel" data-i="${i}" aria-label="Togli il brano ${i+1}">Togli il brano</button>`:''}</div>
  ${vfnPrev(b,esc)}</fieldset>`).join('')+
 `<div class="row"><button type="button" class="btn" data-a="pkedvbadd"${E.brani.length>=30?' disabled':''}>+ Aggiungi un brano</button></div>`;
}
// anteprima: una domanda di esempio per ogni modello scelto (i valori cambiano a ogni partita)
function lgPrev(g){
 const esc=H.esc;if(grErr(g.gr).length)return '';
 const rnd=(()=>{let x=7;return ()=>(x=(x*16807)%2147483647)/2147483647;})();
 const Q=(g.modelli||[]).map(m=>{const q=lgPossibili(g.gr,m)?lgDomanda(g.gr,m,rnd):null;
  return `<li><b>${esc(LG_MOD[m].n)}</b>: ${q?`${esc(q.d)}<br><span class="small">${q.opts.map(o=>o.ok?`<b>✔ ${esc(o.t)}</b>`:esc(o.t)).join(' · ')}</span>`:'<span class="msg err small">non si può usare con questi dati</span>'}</li>`;});
 return Q.length?`<p class="small mut">Domande di esempio (a ogni partita l'app sceglie altri valori):</p><ol class="small">${Q.join('')}</ol>`:'<p class="small mut">Nessun modello scelto.</p>';
}
/**
 * @param {object} E Stato dell'editor.
 * @returns {string} HTML dei grafici di «Leggi il grafico» con modelli, domande di esempio e domande scritte.
 */
function lgHtml(E){
 const esc=H.esc,ST=s=>STATI.map(x=>`<option${x===(s||'da verificare')?' selected':''}>${x}</option>`).join('');
 return `<p class="small mut">Ogni grafico ha i suoi dati (barre, linee o torta: dati verosimili scritti a mano, mai presentati come veri). Scegli i <b>modelli di domanda</b>: l'app calcola da sola la risposta giusta e prende le sbagliate dagli errori tipici (base sbagliata della percentuale, punti percentuali, verso della variazione, serie scambiata), ognuna con il suo «perché». Puoi aggiungere anche domande scritte a mano (la prima risposta è la giusta).</p>`+
 E.lg.map((g,i)=>{const k='l'+i;return `<fieldset class="pkedq pklg" data-lg="${i}"><legend>Grafico ${i+1} <span class="small mut">${esc(g.id)}</span></legend>
  <div class="row"><label class="f">Titolo (facoltativo)<input name="${k}t" maxlength="80" value="${esc(g.titolo||'')}"></label>
   <label class="f">Come si mostra<select name="${k}c">${LG_COME.map(c=>`<option value="${c}"${g.come===c?' selected':''}>${c==='grafico'?'Grafico':'Tabella'}</option>`).join('')}</select></label></div>
  ${grForm(g.gr,k+'_',['barre','linee','torta'])}
  <fieldset class="f"><legend>Modelli di domanda</legend>${Object.entries(LG_MOD).map(([m,x])=>`<label class="ck"><input type="checkbox" name="${k}m_${m}"${(g.modelli||[]).includes(m)?' checked':''}> ${esc(x.n)} <span class="small mut">${esc(x.d)}</span></label>`).join('')}</fieldset>
  <div class="pklgprev" data-lgprev="${i}" aria-live="polite">${lgPrev(g)}</div>
  ${g.domande.map((q,j)=>{const p=`${k}d${j}`;return `<fieldset class="pkedq pkvf"><legend>Domanda scritta ${j+1}</legend>
   <label class="f">Domanda<textarea name="${p}d" rows="2" maxlength="400" required>${esc(q.d)}</textarea></label>
   ${q.o.map((o,oi)=>`<label class="f">${oi===0?'✔ Risposta giusta':'Risposta '+(oi+1)}<input name="${p}o${oi}" maxlength="120" value="${esc(o)}"${oi<2?' required':''}></label>`).join('')}
   <div class="row">${q.o.length<5?`<button type="button" class="btn" data-a="pkedlgop" data-i="${i}" data-j="${j}" data-v="1">+ Risposta</button>`:''}${q.o.length>2?`<button type="button" class="btn" data-a="pkedlgop" data-i="${i}" data-j="${j}" data-v="-1">− Risposta</button>`:''}</div>
   <label class="f">Spiegazione<textarea name="${p}x" rows="2" maxlength="600">${esc(q.x||'')}</textarea></label>
   <div class="row"><label class="f">Quesito legato<input name="${p}k" maxlength="110" value="${esc(q.rif||'')}" placeholder="facoltativo"></label>
    <label class="f">Stato<select name="${p}s">${ST(q.stato)}</select></label>
    <button type="button" class="btn bad" data-a="pkedlgddel" data-i="${i}" data-j="${j}" aria-label="Togli la domanda scritta ${j+1} del grafico ${i+1}">Togli la domanda</button></div></fieldset>`;}).join('')}
  <div class="row"><label class="f">Fonte<input name="${k}f" maxlength="120" value="${esc(g.fonte||'')}" placeholder="es. dati inventati per l'esercizio"></label>
   <label class="f">Quesito legato<input name="${k}k" maxlength="110" value="${esc(g.rif||'')}" placeholder="facoltativo, es. q.luiss.graf.03"></label>
   <label class="f">Stato<select name="${k}s">${ST(g.stato)}</select></label></div>
  <div class="row">${g.domande.length<10?`<button type="button" class="btn" data-a="pkedlgdadd" data-i="${i}">+ Domanda scritta</button>`:''}${E.lg.length>1?`<button type="button" class="btn bad" data-a="pkedlgdel" data-i="${i}" aria-label="Togli il grafico ${i+1}">Togli il grafico</button>`:''}</div></fieldset>`;}).join('')+
 `<div class="row"><button type="button" class="btn" data-a="pkedlgadd"${E.lg.length>=30?' disabled':''}>+ Aggiungi un grafico</button></div>`;
}
function caPrev(c){
 const esc=H.esc,rnd=(()=>{let x=11;return ()=>(x=(x*16807)%2147483647)/2147483647;})();
 const L=c.modelli.map(m=>{const q=c.modo==='stima'&&!caStima(m)?null:caDomanda(m,c.livello,c.modo,rnd);
  return `<li><b>${esc(CA_MOD[m].n)}</b>: ${q?`${esc(q.d)}<br><span class="small">${q.opts.map(o=>o.ok?`<b>✔ ${esc(o.t)}</b>`:esc(o.t)).join(' · ')}</span>`:'<span class="msg err small">niente stima per questo modello</span>'}</li>`;});
 return L.length?`<p class="small mut">Domande di esempio (a ogni partita altri numeri):</p><ol class="small">${L.join('')}</ol>`:'<p class="small mut">Scegli almeno un modello.</p>';
}
/**
 * @param {object} E Stato dell'editor.
 * @returns {string} HTML delle scelte di «Calcolo a mente» (modalità, livello, domande, modelli, quesiti legati) con le domande di esempio.
 */
function caHtml(E){
 const esc=H.esc,c=E.ca;
 return `<p class="small mut">I conti li fa l'app: scegli i modelli, il livello e quante domande. I numeri sono scelti perché il conto torni, le risposte sbagliate vengono dagli errori tipici di ogni modello (per esempio sommare due percentuali invece di applicarle una dopo l'altra), ognuna con il suo «perché». In <b>stima</b> i numeri sono meno tondi e le risposte lontane fra loro: si sceglie la più vicina senza fare il conto esatto.</p>
  <fieldset class="pkedq pkca"><legend>Calcolo a mente</legend>
  <fieldset class="f"><legend>Modalità</legend><div class="row">${['esatto','stima'].map(x=>`<label class="ck"><input type="radio" name="cam" value="${x}"${c.modo===x?' checked':''}> ${x==='esatto'?'Conto esatto':'Stima'}</label>`).join('')}</div></fieldset>
  <div class="row"><label class="f">Livello<select name="cal">${[1,2,3].map(l=>`<option value="${l}"${c.livello===l?' selected':''}>${l} · ${['numeri piccoli e tondi','numeri medi','numeri più grandi, decimali'][l-1]}</option>`).join('')}</select></label>
   <label class="f">Domande per partita<input name="cad" type="number" min="5" max="20" value="${c.domande}"></label></div>
  <fieldset class="f"><legend>Modelli</legend>${Object.entries(CA_MOD).map(([m,x])=>{const no=c.modo==='stima'&&!caStima(m);return `<label class="ck"><input type="checkbox" name="cam_${m}"${c.modelli.includes(m)?' checked':''}${no?' disabled':''}> ${esc(x.n)}${no?' <span class="small mut">(niente stima: numeri già tondi)</span>':''}</label>`;}).join('')}</fieldset>
  ${c.modelli.length?`<details class="f"><summary>Quesiti legati (facoltativi)</summary>${c.modelli.map(m=>`<label class="f">${esc(CA_MOD[m].n)}<input name="car_${m}" maxlength="110" value="${esc(c.rif[m]||'')}" placeholder="es. q.luiss.calc.05"></label>`).join('')}</details>`:''}
  <div class="pklgprev" data-caprev aria-live="polite">${caPrev(c)}</div></fieldset>`;
}
/**
 * @param {HTMLFormElement} f Modulo dell'editor.
 * @param {object} x Esercizio i-esimo di «Trova l'errore» (cambiato sul posto; sbagliato resta tra 1 e il numero di passaggi).
 * @param {number} i Indice.
 * @returns {void}
 */
function erLeggi(f,x,i){
 const v=n=>(f.elements[n]?.value??''),k='r'+i;
 x.titolo=v(k+'t').trim();x.testo=v(k+'te').trim();
 const P=v(k+'p').split('\n').map(r=>r.trim()).filter(Boolean);x.passaggi=P.length?P:x.passaggi;
 x.sbagliato=Math.max(1,Math.min(x.passaggi.length,+v(k+'sb')||x.sbagliato||1));
 x.corretto=v(k+'co').trim();x.x=v(k+'x').trim();x.rif=v(k+'k').trim();x.stato=v(k+'s')||'da verificare';x.fonte=v(k+'fo').trim();
}
// come lo vede lo studente dopo la risposta (aggiornato mentre si scrive)
function erPrev(x){
 const esc=H.esc,P=x.passaggi.filter(Boolean);
 if(P.length<3)return '<p class="small mut">Scrivi almeno 3 passaggi, uno per riga.</p>';
 if(P.length>ER_MAX)return `<p class="msg err small">Al massimo ${ER_MAX} passaggi.</p>`;
 return `<p class="small mut">Come lo vede lo studente dopo la risposta</p><ol class="small">${P.map((t,k)=>k+1===x.sbagliato?`<li><s>${esc(t)}</s> <b>✘</b><br><b>✔ ${esc(x.corretto||'…')}</b></li>`:`<li>${esc(t)}</li>`).join('')}</ol>${x.corretto&&x.corretto===P[x.sbagliato-1]?'<p class="msg err small">Il passaggio scritto giusto è uguale a quello sbagliato.</p>':''}`;
}
/**
 * @param {object} E Stato dell'editor.
 * @returns {string} HTML degli esercizi di «Trova l'errore».
 */
function erHtml(E){
 const esc=H.esc,ST=s=>STATI.map(y=>`<option${y===(s||'da verificare')?' selected':''}>${y}</option>`).join('');
 return `<p class="small mut">Scrivi un calcolo o un ragionamento in <b>passaggi</b>, uno per riga (da 3 a ${ER_MAX}), con un errore. Lo studente tocca il <b>primo passaggio sbagliato</b> (quelli dopo possono portarsi dietro l'errore); poi legge la spiegazione e il passaggio scritto giusto.</p>`+
 E.er.map((x,i)=>{const k='r'+i,P=x.passaggi.filter(Boolean);
  return `<fieldset class="pkedq pker" data-er="${i}"><legend>Esercizio ${i+1} <span class="small mut">${esc(x.id)}</span></legend>
  <label class="f">Titolo<input name="${k}t" maxlength="80" value="${esc(x.titolo)}" required placeholder="es. Sconto e poi aumento"></label>
  <label class="f">Il problema (facoltativo)<textarea name="${k}te" rows="2" maxlength="600">${esc(x.testo||'')}</textarea></label>
  <label class="f">Passaggi, nell'ordine (uno per riga)<textarea name="${k}p" rows="${Math.max(4,P.length)}" required>${esc(P.join('\n'))}</textarea></label>
  <div class="row"><label class="f">Il primo sbagliato<select name="${k}sb">${P.map((t,j)=>`<option value="${j+1}"${j+1===x.sbagliato?' selected':''}>${j+1} · ${esc(t.length>50?t.slice(0,48)+'…':t)}</option>`).join('')}</select></label></div>
  <label class="f">Quel passaggio, scritto giusto<input name="${k}co" maxlength="200" value="${esc(x.corretto)}" required></label>
  <label class="f">Spiegazione dell'errore<textarea name="${k}x" rows="3" maxlength="800" required>${esc(x.x||'')}</textarea></label>
  <div class="pklgprev" data-erprev aria-live="polite">${erPrev(x)}</div>
  <div class="row"><label class="f">Quesito legato<input name="${k}k" maxlength="110" value="${esc(x.rif||'')}" placeholder="facoltativo, es. q.luiss.calc.05"></label>
   <label class="f">Stato<select name="${k}s">${ST(x.stato)}</select></label><label class="f">Fonte<input name="${k}fo" maxlength="120" value="${esc(x.fonte||'')}"></label></div>
  ${E.er.length>1?`<div class="row"><button type="button" class="btn bad" data-a="pkederdel" data-i="${i}" aria-label="Togli l'esercizio ${i+1}">Togli l'esercizio</button></div>`:''}</fieldset>`;}).join('')+
 `<div class="row"><button type="button" class="btn" data-a="pkederadd"${E.er.length>=60?' disabled':''}>+ Aggiungi un esercizio</button></div>`;
}
/**
 * @param {HTMLFormElement} f Modulo dell'editor.
 * @param {object} x Fila i-esima di «Metti in fila» (cambiata sul posto).
 * @param {number} i Indice.
 * @returns {void}
 */
function orLeggi(f,x,i){
 const v=n=>(f.elements[n]?.value??''),k='o'+i,righe=t=>t.split('\n').map(r=>r.trim()).filter(Boolean);
 x.consegna=v(k+'c').trim();x.estremi=[v(k+'e0').trim()||'primo',v(k+'e1').trim()||'ultimo'];
 const el=righe(v(k+'el'));x.elementi=el.length?el:x.elementi;x.indizi=righe(v(k+'in'));if(!x.indizi.length)x.indizi=[''];
 x.vincoli=x.vincoli.map((w,j)=>{const p=`${k}v${j}`,t=OR_V[v(p+'t')]?v(p+'t'):w.t,D=OR_V[t],r={t,a:+v(p+'a')||0};if(D.b)r.b=+v(p+'b')||0;if(D.num)r.n=+v(p+'n')||0;return r;});
 x.x=v(k+'x').trim();x.rif=v(k+'k').trim();x.stato=v(k+'s')||'da verificare';x.fonte=v(k+'fo').trim();
}
// esito del controllo della soluzione (aggiornato mentre si scrive)
function orPrev(x){
 const esc=H.esc,El=x.elementi.filter(Boolean),n=El.length;
 if(n<3)return '<p class="small mut">Scrivi almeno 3 elementi, uno per riga, nell\'ordine giusto.</p>';
 if(n>OR_MAX)return `<p class="msg err small">Al massimo ${OR_MAX} elementi.</p>`;
 if(!x.vincoli.length)return '<p class="small mut">Aggiungi i vincoli (gli indizi in forma che l\'app capisce): così controlla che la fila sia l\'unica possibile.</p>';
 if(x.vincoli.some(v=>v.a>=n||(v.b!=null&&v.b>=n)))return '<p class="msg err small">Un vincolo usa un elemento che non c\'è più: sistemalo.</p>';
 const c=orControlla(n,x.vincoli);
 if(c.rotti.length)return `<p class="msg err small">La fila scritta non rispetta: ${c.rotti.map(i=>'«'+esc(orTxt(x.vincoli[i],El))+'»').join(', ')}.</p>`;
 if(!c.ok)return `<p class="msg err small">La fila non è l'unica: va bene anche ${esc([...Array(n).keys()].map(k=>El[c.altra.indexOf(k)]).join(', '))}. Aggiungi un indizio.</p>`;
 return '<p class="msg ok small">✔ Soluzione unica: è la fila scritta.</p>';
}
/**
 * @param {object} E Stato dell'editor.
 * @returns {string} HTML delle file di «Metti in fila» con vincoli ed esito del controllo della soluzione.
 */
function orHtml(E){
 const esc=H.esc,ST=s=>STATI.map(y=>`<option${y===(s||'da verificare')?' selected':''}>${y}</option>`).join('');
 return `<p class="small mut">Scrivi gli <b>elementi nell'ordine giusto</b>, uno per riga (da 3 a ${OR_MAX}): l'app li mescola. Gli <b>indizi</b> sono quello che legge lo studente; i <b>vincoli</b> sono gli stessi indizi detti all'app, che così controlla che la fila sia l'unica possibile. Lo studente sposta gli elementi trascinando, con ↑ ↓ o toccando un elemento e poi il posto; ha due tentativi.</p>`+
 E.or.map((x,i)=>{const k='o'+i,El=x.elementi.filter(Boolean),opt=sel=>El.map((t,j)=>`<option value="${j}"${j===sel?' selected':''}>${esc(t)}</option>`).join('');
  return `<fieldset class="pkedq pkor" data-or="${i}"><legend>Fila ${i+1} <span class="small mut">${esc(x.id)}</span></legend>
  <label class="f">Consegna<input name="${k}c" maxlength="200" value="${esc(x.consegna)}" required placeholder="es. Metti in fila i cinque amici, dal primo all'ultimo"></label>
  <div class="row"><label class="f">Capo in alto<input name="${k}e0" maxlength="24" value="${esc(x.estremi[0])}"></label><label class="f">Capo in basso<input name="${k}e1" maxlength="24" value="${esc(x.estremi[1])}"></label></div>
  <label class="f">Elementi, nell'ordine giusto (uno per riga)<textarea name="${k}el" rows="${Math.max(3,El.length)}" required>${esc(El.join('\n'))}</textarea></label>
  <label class="f">Indizi (uno per riga)<textarea name="${k}in" rows="${Math.max(3,x.indizi.length)}" required>${esc(x.indizi.filter(Boolean).join('\n'))}</textarea></label>
  <fieldset class="f"><legend>Vincoli</legend>${x.vincoli.map((v,j)=>{const p=`${k}v${j}`,D=OR_V[v.t];return `<div class="row pkorv">
   <label class="f">Elemento<select name="${p}a">${opt(v.a)}</select></label>
   <label class="f">Vincolo ${j+1}<select name="${p}t">${Object.entries(OR_V).map(([t,d])=>`<option value="${t}"${t===v.t?' selected':''}>${d.n}</option>`).join('')}</select></label>
   ${D.b?`<label class="f">${v.t==='distanza'?'e':'Elemento'}<select name="${p}b">${opt(v.b)}</select></label>`:''}
   ${D.num?`<label class="f">${v.t==='distanza'?'Posti in mezzo':'Posto'}<input type="number" name="${p}n" min="${v.t==='distanza'?0:1}" max="${OR_MAX}" value="${v.n??1}"></label>`:''}
   <button type="button" class="btn bad" data-a="pkedorvdel" data-i="${i}" data-j="${j}" aria-label="Togli il vincolo ${j+1}">Togli</button></div>`;}).join('')}
   <button type="button" class="btn" data-a="pkedorvadd" data-i="${i}"${x.vincoli.length>=20||El.length<2?' disabled':''}>+ Vincolo</button></fieldset>
  <div class="pklgprev" data-orprev aria-live="polite">${orPrev(x)}</div>
  <label class="f">Spiegazione (come si ragiona)<textarea name="${k}x" rows="3" maxlength="800">${esc(x.x||'')}</textarea></label>
  <div class="row"><label class="f">Quesito legato<input name="${k}k" maxlength="110" value="${esc(x.rif||'')}" placeholder="facoltativo, es. q.luiss.neg.21"></label>
   <label class="f">Stato<select name="${k}s">${ST(x.stato)}</select></label><label class="f">Fonte<input name="${k}fo" maxlength="120" value="${esc(x.fonte||'')}"></label></div>
  ${E.or.length>1?`<div class="row"><button type="button" class="btn bad" data-a="pkedordel" data-i="${i}" aria-label="Togli la fila ${i+1}">Togli la fila</button></div>`:''}</fieldset>`;}).join('')+
 `<div class="row"><button type="button" class="btn" data-a="pkedoradd"${E.or.length>=60?' disabled':''}>+ Aggiungi una fila</button></div>`;
}
const saPrev=(x,esc)=>{const q=x.domande[0];return `<div class="pkvfprev" aria-label="Come lo vede lo studente"><p class="small mut">Come lo vede lo studente</p>
 <div class="stim"><b>${esc(x.f||'La frase…')}</b></div><p class="small">${esc(q?.d||SA_TIPI[q?.tipo]||'')}</p>
 <div class="row">${(q?.o||[]).filter(Boolean).map((o,i)=>`<span class="tag${i===0?' ok':''}">${esc(o)}</span>`).join(' ')}</div></div>`;};
/**
 * @param {object} E Stato dell'editor.
 * @returns {string} HTML delle frasi e domande di «Smonta il «se… allora»».
 */
function saHtml(E){
 const esc=H.esc,ST=s=>STATI.map(x=>`<option${x===(s||'da verificare')?' selected':''}>${x}</option>`).join('');
 return `<p class="small mut">Ogni frase («se… allora», «tutti», «nessuno», «solo se», «a meno che») resta in vista mentre lo studente risponde alle sue domande, una dopo l'altra: <b>che cosa ne segue</b> (scrivi il fatto in più nella domanda), <b>la negazione</b>, <b>la contronominale</b> e <b>che cosa NON segue</b> (la giusta è quella che non segue: l'inverso o il contrario). In ogni domanda la <b>prima risposta è la giusta</b>. Lo «schema» si legge dopo la risposta (es. «Se A allora B. Ne segue: se non B allora non A»).</p>`+
 E.sa.map((x,i)=>{const k='s'+i;return `<fieldset class="pkedq"><legend>Frase ${i+1} <span class="small mut">${esc(x.id)}</span></legend>
  <label class="f">Frase<textarea name="${k}f" rows="2" maxlength="300" required>${esc(x.f)}</textarea></label>
  <label class="f">Schema (facoltativo)<input name="${k}sc" maxlength="300" value="${esc(x.schema||'')}" placeholder="es. A solo se B = se A allora B"></label>
  ${x.domande.map((q,j)=>{const p=`${k}q${j}`;return `<fieldset class="pkedq pkvf"><legend>Domanda ${j+1}</legend>
   <label class="f">Tipo<select name="${p}t">${Object.keys(SA_TIPI).map(t=>`<option value="${t}"${q.tipo===t?' selected':''}>${SA_N[t]}</option>`).join('')}</select></label>
   <label class="f">Domanda ${q.tipo==='segue'?'(obbligatoria: scrivi il fatto in più)':'(facoltativa: altrimenti «'+esc(SA_TIPI[q.tipo])+'»)'}<textarea name="${p}d" rows="2" maxlength="300">${esc(q.d||'')}</textarea></label>
   ${q.o.map((o,oi)=>`<label class="f">${oi===0?'✔ Risposta giusta':'Risposta '+(oi+1)}<input name="${p}o${oi}" maxlength="200" value="${esc(o)}"${oi<2?' required':''}></label>`).join('')}
   <div class="row">${q.o.length<5?`<button type="button" class="btn" data-a="pkedsqop" data-i="${i}" data-j="${j}" data-v="1">+ Risposta</button>`:''}${q.o.length>2?`<button type="button" class="btn" data-a="pkedsqop" data-i="${i}" data-j="${j}" data-v="-1">− Risposta</button>`:''}</div>
   <label class="f">Spiegazione<textarea name="${p}x" rows="2" maxlength="600">${esc(q.x||'')}</textarea></label>
   <div class="row"><label class="f">Quesito legato<input name="${p}k" maxlength="110" value="${esc(q.rif||'')}" placeholder="facoltativo, es. q.luiss.cond.16"></label>
    <label class="f">Stato<select name="${p}s">${ST(q.stato)}</select></label>
    ${x.domande.length>1?`<button type="button" class="btn bad" data-a="pkedsqdel" data-i="${i}" data-j="${j}" aria-label="Togli la domanda ${j+1} della frase ${i+1}">Togli la domanda</button>`:''}</div></fieldset>`;}).join('')}
  <label class="f">Fonte<input name="${k}fo" maxlength="120" value="${esc(x.fonte||'')}" placeholder="libro, docente, AI…"></label>
  <div class="row">${x.domande.length<4?`<button type="button" class="btn" data-a="pkedsqadd" data-i="${i}">+ Domanda</button>`:''}${E.sa.length>1?`<button type="button" class="btn bad" data-a="pkedsadel" data-i="${i}" aria-label="Togli la frase ${i+1}">Togli la frase</button>`:''}</div>
  ${saPrev(x,esc)}</fieldset>`;}).join('')+
 `<div class="row"><button type="button" class="btn" data-a="pkedsaadd"${E.sa.length>=30?' disabled':''}>+ Aggiungi una frase</button></div>`;
}
/**
 * @param {object} E Stato dell'editor.
 * @returns {string} HTML del caso clinico (indizi, risposta, sbagliate, spiegazione, fonte, stato).
 */
function casoHtml(E){
 const esc=H.esc,c=E.caso;
 return `<fieldset class="pkedq"><legend>Caso clinico</legend>
  ${c.indizi.map((x,k)=>`<label class="f">Indizio ${k+1}${k?' (facoltativo)':''}<textarea name="ci${k}" rows="2" maxlength="300"${k?'':' required'}>${esc(x)}</textarea></label>`).join('')}
  <label class="f">✔ Risposta giusta<input name="cr" maxlength="200" required value="${esc(c.risposta)}"></label>
  ${c.sbagliate.map((x,k)=>`<label class="f">Risposta sbagliata ${k+1}${k?' (facoltativa)':''}<input name="cw${k}" maxlength="200" value="${esc(x)}"${k?'':' required'}></label>`).join('')}
  <label class="f">Spiegazione (si legge alla fine)<textarea name="cx" rows="2" maxlength="600" required>${esc(c.spiegazione)}</textarea></label>
  <div class="row"><label class="f">Fonte<input name="cf" maxlength="120" value="${esc(c.fonte)}" placeholder="libro, docente, AI…"></label>
   <label class="f">Stato<select name="cs">${STATI.map(s=>`<option${s===c.stato?' selected':''}>${s}</option>`).join('')}</select></label></div></fieldset>`;
}
// dall'editor al controllo di sempre (valida + anteprima + «Salva come bozza»)
/**
 * @param {object} E Stato dell'editor.
 * @returns {object} Campi dell'attività nel formato del manifesto per il motore E.motore (campi vuoti tolti).
 */
function corpoAtt(E){
 if(E.motore==='trova')return {strutture:[...E.str]};
 if(is3(E.motore))return {serie:E.serie,strutture:[...E.str]};
 if(E.motore==='vfn')return {brani:E.brani.map(b=>{const r={id:b.id,...(b.titolo?{titolo:b.titolo}:{}),testo:b.testo,...(b.fonte?{fonte:b.fonte}:{}),
  frasi:b.frasi.map(x=>({id:x.id,f:x.f,r:x.r,...(x.x?{x:x.x}:{}),...(x.rif?{rif:x.rif}:{}),stato:x.stato||'da verificare'}))};return r;})};
 if(E.motore==='errore')return {esercizi:E.er.map(x=>({id:x.id,titolo:x.titolo,...(x.testo?{testo:x.testo}:{}),passaggi:x.passaggi.filter(Boolean),sbagliato:x.sbagliato,corretto:x.corretto,x:x.x,
  ...(x.rif?{rif:x.rif}:{}),stato:x.stato||'da verificare',...(x.fonte?{fonte:x.fonte}:{})}))};
 if(E.motore==='ordina')return {esercizi:E.or.map(x=>({id:x.id,consegna:x.consegna,indizi:x.indizi.filter(Boolean),elementi:x.elementi.filter(Boolean),
  ...(x.vincoli.length?{vincoli:x.vincoli.map(v=>({...v}))}:{}),...(x.estremi[0]!=='primo'||x.estremi[1]!=='ultimo'?{estremi:[...x.estremi]}:{}),
  ...(x.x?{x:x.x}:{}),...(x.rif?{rif:x.rif}:{}),stato:x.stato||'da verificare',...(x.fonte?{fonte:x.fonte}:{})}))};
 if(E.motore==='calcolo'){const c=E.ca;return {modelli:[...c.modelli],livello:c.livello,domande:c.domande,modo:c.modo,...(Object.keys(c.rif).length?{rif:{...c.rif}}:{})};}
 if(E.motore==='seallora')return {frasi:E.sa.map(x=>({id:x.id,f:x.f,...(x.schema?{schema:x.schema}:{}),domande:x.domande.map(q=>({tipo:q.tipo,...(q.d?{d:q.d}:{}),o:q.o.filter(Boolean),...(q.x?{x:q.x}:{}),...(q.rif?{rif:q.rif}:{}),stato:q.stato||'da verificare'})),...(x.fonte?{fonte:x.fonte}:{})}))};
 if(E.motore==='leggigrafico')return {grafici:E.lg.map(g=>({id:g.id,...(g.titolo?{titolo:g.titolo}:{}),grafico:g.gr,...(g.come==='tabella'?{come:'tabella'}:{}),modelli:[...(g.modelli||[])],
  ...(g.domande.length?{domande:g.domande.map(q=>({id:q.id,d:q.d,o:q.o.filter(Boolean),...(q.x?{x:q.x}:{}),...(q.rif?{rif:q.rif}:{}),stato:q.stato||'da verificare'}))}:{}),
  ...(g.rif?{rif:g.rif}:{}),...(g.fonte?{fonte:g.fonte}:{}),stato:g.stato||'da verificare'}))};
 if(E.motore==='grafico'){const r={grafico:E.gr};if(E.testo)r.testo=E.testo;if(E.gfonte)r.fonte=E.gfonte;if(E.gstato)r.stato=E.gstato;return r;}
 if(E.motore==='caso'){const c=E.caso,o=[c.risposta,...c.sbagliate].filter(Boolean),r={indizi:c.indizi.filter(Boolean),opzioni:o,risposta:c.risposta,spiegazione:c.spiegazione};
  if(c.fonte)r.fonte=c.fonte;if(c.stato)r.stato=c.stato;return r;}
 return {domande:E.qs.map((q,i)=>{const o=q.o.filter(Boolean),r={...q,id:q.id||'d'+(i+1),d:q.d,o};if(!r.x)delete r.x;if(!r.fonte)delete r.fonte;return r;})};
}
/**
 * Dall'editor al controllo di sempre: costruisce il manifesto (versione minore successiva all'ultima, o 1.0.0) e lo valida; con errori l'editor
 * resta aperto. Niente va sul server: si salva poi con «Salva come bozza».
 * @param {HTMLFormElement} f Modulo .pked.
 * @returns {void}
 * Effetti: H.V.pk.up (con gal e dopo), H.V.pk.ed; H.render() e fuoco su #pk-esito.
 */
function edPrepara(f){
 const V=H.V,P=V.pk,E=edLeggi(f);
 const vs=(P.list||[]).filter(x=>x.id===E.id).map(x=>x.versione).sort(cmpVer),ult=vs[vs.length-1];
 const ver=ult?(([a,b])=>`${a}.${b+1}.0`)(ult.split('.').map(Number)):'1.0.0';
 const base=E.base||{};
 const m={formato:1,id:E.id,versione:ver,tipo:'esercizi',...(base.ambito?{ambito:base.ambito}:{}),titolo:E.titolo,...(E.descrizione?{descrizione:E.descrizione}:{}),
  dove:base.dove||{palestra:E.motore==='trova'?'2D':is3(E.motore)?'3D':'quiz'},licenza:base.licenza||'Tutti i diritti riservati',...(base.crediti?{crediti:base.crediti}:{}),
  attivita:[{id:(base.attivita&&base.attivita[0].id)||E.motore,motore:E.motore,titolo:E.titolo,...(base.attivita&&base.attivita[0].icona?{icona:base.attivita[0].icona}:{}),...corpoAtt(E)}]};
 const C=CTX||{};
 const v=valida(m,{app:V.aver||null,modulo:C.ok?C.modulo:null,corsi:C.ok?C.corsi:null,atlante:C.atlOk?C.atlante:null});
 if(E.nuovo&&vs.length)v.err.unshift(`C'è già un pacchetto «${E.id}»: scegli un altro id, oppure aprilo e usa «✏️ Modifica».`);
 const pub=(P.list||[]).find(x=>x.id===E.id&&x.stato==='pubblicato');
 P.up={m,F:{},v,urls:{},glb:{},nome:C.nome||(s=>s),pub:pub?.versione||null,sost:false,gal:P.galOk?(E.gal||null):undefined,dopo:E.dopo||null};
 P.ed=v.err.length?P.ed:null; // con errori l'editor resta aperto per correggere
 H.render();document.querySelector('#pk-esito')?.focus();
}
/**
 * Clic con data-a 'pk…': editor (apri, chiudi, strutture, brani, esercizi, file, frasi, grafici, domande e opzioni), salva, scegli file,
 * annulla, anteprima 3D, prova del gioco, manifesto JSON, ritira (RPC dextera_admin_pacchetto_ritira), elimina una versione
 * (dextera_admin_pacchetto_elimina più i file in Storage) o il pacchetto intero (dextera_admin_pacchetto_cancella, file tolti a gruppi di 100).
 * @param {string} a Azione.
 * @param {HTMLElement} b Elemento cliccato.
 * @returns {Promise<void>}
 */
export async function pacchettiClick(a,b){
 const V=H.V;
 if(a==='pkednuovo'){edApri(null);return;}
 if(a==='pkedit'){edApri((V.pk.list||[]).find(x=>x.id===b.dataset.id&&x.versione===b.dataset.v));return;}
 if(a==='pkedchiudi'){const d=V.pk.ed?.dopo;V.pk.ed=null;V.pk.up=null;H.render();if(d&&d.annulla)d.annulla();return;}
 if(a==='pkedstrdel'){const E=edLeggi(b.closest('form'));E.str.splice(+b.dataset.i,1);H.render();document.querySelector('.pked [name=stradd]')?.focus();return;}
 if(a==='pk3dsel'){edLeggi(b.closest('form'));scegli3d(b);return;}
 if(a==='pkedstradd'){const f=b.closest('form'),E=edLeggi(f),t=String(f.elements.stradd.value||'').trim(),L=listaDi(E);
  const x=L.find(y=>y[0]===t)||L.find(y=>y[1].toLowerCase()===t.toLowerCase());
  if(!x){H.status(t?`Non trovo la struttura «${t}»: scegli un nome dall'elenco.`:'Scrivi il nome di una struttura.',true);f.elements.stradd.focus();return;}
  if(!E.str.includes(x[0]))E.str.push(x[0]);H.render();document.querySelector('.pked [name=stradd]')?.focus();return;}
 if(a==='pkedvbadd'||a==='pkedvbdel'||a==='pkedvfadd'||a==='pkedvfdel'){const E=edLeggi(b.closest('form'));if(!E)return;const i=+b.dataset.i,B=E.brani;
  if(a==='pkedvbadd')B.push(branoVuoto(0)),B[B.length-1].id=nuovoId(B.slice(0,-1),'b');else if(a==='pkedvbdel')B.splice(i,1);
  else if(a==='pkedvfadd'){const F=B[i].frasi;F.push({...fraseVuota(0),id:nuovoId(F,'f')});}else B[i].frasi.splice(+b.dataset.j,1);
  H.render();const k=a==='pkedvbadd'?B.length-1:Math.min(i,B.length-1);document.querySelector(a==='pkedvfadd'?`.pked [name=vf${k}_${B[k].frasi.length-1}f]`:`.pked [name=vb${k}x]`)?.focus();return;}
 if(a==='pkederadd'||a==='pkederdel'){const E=edLeggi(b.closest('form'));if(!E)return;const R=E.er,i=+b.dataset.i;
  if(a==='pkederadd')R.push({...erVuoto(0),id:nuovoId(R,'e')});else R.splice(i,1);
  H.render();document.querySelector(`.pked [name=r${a==='pkederadd'?R.length-1:Math.min(i,R.length-1)}t]`)?.focus();return;}
 if(/^pkedor/.test(a)){const E=edLeggi(b.closest('form'));if(!E)return;const i=+b.dataset.i,j=+b.dataset.j,O=E.or;let foc;
  if(a==='pkedoradd'){O.push({...orVuoto(0),id:nuovoId(O,'e')});foc=`.pked [name=o${O.length-1}c]`;}
  else if(a==='pkedordel'){O.splice(i,1);foc=`.pked [name=o${Math.min(i,O.length-1)}c]`;}
  else if(a==='pkedorvadd'){const V=O[i].vincoli;V.push({t:'prima',a:0,b:1});foc=`.pked [name=o${i}v${V.length-1}a]`;}
  else{O[i].vincoli.splice(j,1);foc=`.pked [name=o${i}in]`;}
  H.render();document.querySelector(foc)?.focus();return;}
 if(/^pkeds[aq]/.test(a)){const E=edLeggi(b.closest('form'));if(!E)return;const i=+b.dataset.i,j=+b.dataset.j,F=E.sa;let foc;
  if(a==='pkedsaadd'){F.push({...saVuota(0),id:nuovoId(F,'f')});foc=`.pked [name=s${F.length-1}f]`;}
  else if(a==='pkedsadel'){F.splice(i,1);foc=`.pked [name=s${Math.min(i,F.length-1)}f]`;}
  else if(a==='pkedsqadd'){const D=F[i].domande,lib=Object.keys(SA_TIPI).find(t=>!D.some(q=>q.tipo===t))||'non_segue';D.push(saDomVuota(lib));foc=`.pked [name=s${i}q${D.length-1}t]`;}
  else if(a==='pkedsqdel'){F[i].domande.splice(j,1);foc=`.pked [name=s${i}f]`;}
  else{const O=F[i].domande[j].o;if(b.dataset.v==='1'&&O.length<5)O.push('');else if(O.length>2)O.pop();foc=`.pked [name=s${i}q${j}d]`;}
  H.render();document.querySelector(foc)?.focus();return;}
 if(/^pkedlg/.test(a)){const E=edLeggi(b.closest('form'));if(!E)return;const i=+b.dataset.i,j=+b.dataset.j,G=E.lg;let foc;
  if(a==='pkedlgadd'){G.push({...lgVuoto(0),id:nuovoId(G,'g')});foc=`.pked [name=l${G.length-1}t]`;}
  else if(a==='pkedlgdel'){G.splice(i,1);foc=`.pked [name=l${Math.min(i,G.length-1)}t]`;}
  else if(a==='pkedlgdadd'){const D=G[i].domande;D.push({...lgDomVuota(0),id:nuovoId(D,'d')});foc=`.pked [name=l${i}d${D.length-1}d]`;}
  else if(a==='pkedlgddel'){G[i].domande.splice(j,1);foc=`.pked [name=l${i}t]`;}
  else{const O=G[i].domande[j].o;if(b.dataset.v==='1'&&O.length<5)O.push('');else if(O.length>2)O.pop();foc=`.pked [name=l${i}d${j}d]`;}
  H.render();document.querySelector(foc)?.focus();return;}
 if(a==='pkedqadd'||a==='pkedqdel'||a==='pkedop'){const E=edLeggi(b.closest('form'));if(!E)return;const i=+b.dataset.i;
  if(a==='pkedqadd')E.qs.push(nuovaQ());else if(a==='pkedqdel')E.qs.splice(i,1);
  else if(b.dataset.v==='1'&&E.qs[i].o.length<6)E.qs[i].o.push('');else if(E.qs[i].o.length>2)E.qs[i].o.pop();
  H.render();const k=a==='pkedqadd'?E.qs.length-1:Math.min(i,E.qs.length-1);document.querySelector(`.pked [name=d${k}]`)?.focus();return;}
 if(a==='pksave')return salva();
 if(a==='pkpick'){H.$(b.dataset.v)?.click();return;}
 if(a==='pkannulla'){for(const u of Object.values(V.pk.up?.urls||{}))URL.revokeObjectURL(u);const d=V.pk.up?.dopo;V.pk.up=null;if(d&&!V.pk.ed&&d.annulla){d.annulla();return;}H.render();document.querySelector('[data-a=pkpick]')?.focus();return;}
 if(a==='pk3d')return guarda3d(b);
 if(a==='pkgioco')return provaGioco(b);
 const id=b.dataset.id,ver=b.dataset.v;
 if(a==='pkjson'){const r=V.pk.list.find(x=>x.id===id&&x.versione===ver);if(!r)return;
  const el=document.createElement('a');el.href=URL.createObjectURL(new Blob([JSON.stringify(r.manifesto,null,1)],{type:'application/json'}));el.download=MANIFESTO;document.body.appendChild(el);el.click();setTimeout(()=>{URL.revokeObjectURL(el.href);el.remove();},1000);return;}
 if(a==='pkritira'){
  if(!confirm('Ritirare «'+id+'» dall\'app? Alla prossima apertura con la rete i suoi giochi spariscono dalla Palestra (la maestria resta). Puoi ripubblicarlo quando vuoi.'))return;
  const {error}=await V.sb.rpc('dextera_admin_pacchetto_ritira',{p_id:id});
  if(error){H.status(errP(error),true);return;}
  V.pk.open=id;await loadPacchetti();H.status('«'+id+'» ritirato dall\'app.');return;}
 if(a==='pkdel'){
  if(!confirm('Eliminare '+(b.dataset.s==='bozza'?'la bozza ':'la versione ')+ver+' di «'+id+'» e i suoi file? Non si può annullare.'))return;
  const {data,error}=await V.sb.rpc('dextera_admin_pacchetto_elimina',{p_id:id,p_versione:ver});
  if(error){H.status(errP(error),true);return;}
  if(Array.isArray(data)&&data.length)await V.sb.storage.from(bk(id)).remove(data).catch(()=>{});
  V.pk.open=id;await loadPacchetti();H.status(b.dataset.s==='bozza'?'Bozza eliminata.':'Versione '+ver+' eliminata.');return;}
 if(a==='pkcancella'){
  const n=+b.dataset.n||1,pub=b.dataset.pub==='1';
  if(!confirm('Eliminare il pacchetto «'+id+'» con tutte le sue versioni ('+n+') e i suoi file?'+(pub?' È in uso: i suoi giochi spariscono dall\'app alla prossima apertura con la rete (la maestria degli studenti resta).':'')+' Non si può annullare.'))return;
  const {data,error}=await V.sb.rpc('dextera_admin_pacchetto_cancella',{p_id:id});
  if(error){H.status(errP(error,SQL_EL),true);return;}
  // file nell'archivio: a gruppi (la richiesta di Storage ha un limite di percorsi)
  let rimasti=0;const ps=Array.isArray(data)?data:[];
  const b0=bk(id);
  for(let i=0;i<ps.length;i+=100){const {error:re}=await V.sb.storage.from(b0).remove(ps.slice(i,i+100)).catch(e=>({error:e}));if(re)rimasti+=Math.min(100,ps.length-i);}
  V.pk.open=null;await loadPacchetti();
  H.status('Pacchetto «'+id+'» eliminato.'+(rimasti?' '+rimasti+' file non sono stati tolti dall\'archivio: toglili dal pannello di Supabase (Storage → '+b0+' → '+id+').':''),!!rimasti);
  document.querySelector('[data-a=pkpick]')?.focus();return;}
}
// v0.254.0: l'editor delle attività dentro l'editor delle galassie (al posto della mappa)
/**
 * @returns {string} HTML dell'editor delle attività e dell'esito, per l'editor delle galassie ('' se non è aperto).
 */
export const pkEditorHtml=()=>{const P=H.V.pk;return P&&(P.ed||P.up)?`<div class="box">${P.ed?edHtml(P.ed):''}${upHtml(P.up)}</div>`:'';};
/**
 * @returns {boolean} true se l'editor delle attività o un esito da salvare per l'editor delle galassie è aperto.
 */
export const pkEditorAperto=()=>!!(H.V.pk&&(H.V.pk.ed||H.V.pk.up?.dopo));
