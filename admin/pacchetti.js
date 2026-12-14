/* Gestionale: pacchetti di contenuto (sezione «Pacchetti», file 20261221090000_dextera_pacchetti.sql; formato in js/pacchetto.js e docs/pacchetti.md).
   Si carica un pacchetto (.zip, cartella o file scelti insieme: dextera-pack.json più le immagini), la pagina lo controlla tutto (manifesto,
   file presenti e con l'impronta giusta, strutture e corsi esistenti) e mostra un'anteprima dei contenuti; poi «Salva come bozza» (prima la
   riga nel database, che rifiuta una versione già pubblicata, poi i file nell'archivio dextera-pacchetti), «Pubblica» (ricontrolla i file
   nell'archivio), versioni con «Pubblica questa versione» (anche per tornare indietro), «Ritira» ed «Elimina» per le bozze. */
import {valida,sha256,percorso,MANIFESTO,MOTORI,TIPI,STATI,EST,cmpVer,SERIE3D,SERIE_RIC,SERIE_PONTE,MOTORI3D,LIM,AMBITI,ambitoDi,ancoraDi} from '../js/pacchetto.js';
import {SUPABASE_URL} from '../js/config.js';
import {graficoSvg} from '../js/grafici.js';
import {startFormule} from '../js/formule.js';
startFormule(); // formule $…$ nell'anteprima (dentro .tex)

export const SQL_PK='supabase/migrations/20261221090000_dextera_pacchetti.sql';
const BUCKET='dextera-pacchetti',PRIV='dextera-pacchetti-privati';
const SQL_PAG='supabase/migrations/20261226090000_dextera_pacchetti_pagamento.sql';
/* Pacchetti a pagamento (v0.162.0): il prodotto di Studia si sceglie sul pacchetto (tutte le versioni); i suoi file stanno nell'archivio
   privato (PRIV), quelli dei gratuiti nell'archivio pubblico. Cambiando prodotto i file si copiano nell'altro archivio, poi si cambia il
   prodotto sul server e solo alla fine si tolgono dal primo: se qualcosa va storto i file restano dove erano. */
const prodDi=id=>((H.V.pk&&H.V.pk.list)||[]).find(x=>x.id===id&&x.prodotto)?.prodotto||null;
const bk=id=>prodDi(id)?PRIV:BUCKET;
const via=p=>p.split('/').map(encodeURIComponent).join('/');
// un file di un pacchetto caricato, dall'archivio giusto (il privato con l'accesso da amministratore)
async function leggiFile(id,path){
 if(bk(id)===PRIV){const {data,error}=await H.V.sb.storage.from(PRIV).download(path);if(error||!data)return null;return await data.arrayBuffer();}
 const r=await fetch(SUPABASE_URL+'/storage/v1/object/public/'+BUCKET+'/'+via(path),{cache:'no-store'}).catch(()=>null);
 return r&&r.ok?await r.arrayBuffer():null;
}
let H=null; // {V, $, esc, day, status, say, errText, render}
export const initPacchetti=h=>{H=h;};
const missing=e=>/PGRST202|Could not find the function|schema cache/i.test(((e&&e.message)||'')+' '+((e&&e.code)||''));
export const PK_HINT={dextera_pk:'Il manifesto non è valido: controlla id, versione, tipo, titolo e licenza.',dextera_pk_formato:'Formato del pacchetto sconosciuto: deve essere 1.',
 dextera_pk_attivita:'Attività non valide (id, motore).',dextera_pk_file:'File del manifesto non validi (nome, dimensione o impronta).',
 dextera_pk_pubblicato:'Questa versione è già stata pubblicata: non si cambia più. Aumenta la versione nel manifesto (es. 1.0.1).',
 dextera_pk_versione:'La versione deve essere più alta di tutte quelle già caricate di questo pacchetto.',dextera_pk_manca:'Versione non trovata (forse è già cambiata: ricarica).',
 dextera_pk_bozza:'La versione in uso non si elimina da sola: ritirala prima, oppure elimina il pacchetto intero.',
 dextera_pk_prodotto:'Prodotto inesistente: ricarica la pagina.'};
const SQL_EL='supabase/migrations/20261223090000_dextera_pacchetti_elimina.sql';
const errP=(e,f=SQL_PK)=>missing(e)?'Sul server manca il file '+f+': l\'autore deve applicarlo dallo SQL Editor di Supabase.':H.errText(e);
const fmtB=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(0)+' KB':(n/1048576).toFixed(1).replace('.',',')+' MB';

/* ---------- strutture e corsi (dai file di content/, per controllare le attività «trova») ---------- */
const J=f=>fetch('../content/'+f,{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error(f);return r.json();});
let CTX=null;
const slug=t=>t.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''); // come SEL_ID dell'atlante
const baseOf=n=>n.replace(/\.(?:[oe]\d*[rl]|[rl]|[a-z])$/,'');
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
 return CTX={modulo:s=>mod.get(s)||null,nome:s=>nome.get(s)||s,corsi,ok:mod.size>0,atl,atlOk:atl.ossa.size>0,atlante:(serie,id)=>!!atl[serie]&&atl[serie].has(id)};
}

/* ---------- .zip (senza librerie: «stored» e «deflate» con DecompressionStream) ---------- */
async function unzip(buf){
 const dv=new DataView(buf),u8=new Uint8Array(buf),out={};
 let e=-1;for(let i=buf.byteLength-22;i>=Math.max(0,buf.byteLength-65557);i--)if(dv.getUint32(i,true)===0x06054b50){e=i;break;}
 if(e<0)throw new Error('Il file non è uno .zip valido.');
 const n=dv.getUint16(e+10,true);let p=dv.getUint32(e+16,true);
 for(let k=0;k<n;k++){
  if(dv.getUint32(p,true)!==0x02014b50)throw new Error('Indice dello .zip rovinato.');
  const met=dv.getUint16(p+10,true),cs=dv.getUint32(p+20,true),nl=dv.getUint16(p+28,true),xl=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),off=dv.getUint32(p+42,true);
  const name=new TextDecoder().decode(u8.subarray(p+46,p+46+nl));p+=46+nl+xl+cl;
  if(name.endsWith('/')||name.startsWith('__MACOSX/')||/(^|\/)\.[^/]*$/.test(name))continue;
  const ln=dv.getUint16(off+26,true),lx=dv.getUint16(off+28,true),data=u8.subarray(off+30+ln+lx,off+30+ln+lx+cs);
  if(met===0)out[name]=data.slice().buffer;
  else if(met===8)out[name]=await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
  else throw new Error('«'+name+'»: compressione non supportata (usa la compressione normale dello .zip).');
 }
 return out;
}
// file scelti → {percorso relativo: ArrayBuffer}; la cartella che contiene dextera-pack.json diventa la radice
async function leggi(files){
 let raw={};
 for(const f of files){
  if(/\.zip$/i.test(f.name))Object.assign(raw,await unzip(await f.arrayBuffer()));
  else raw[f.webkitRelativePath||f.name]=await f.arrayBuffer();
 }
 const man=Object.keys(raw).filter(k=>k===MANIFESTO||k.endsWith('/'+MANIFESTO)).sort((a,b)=>a.length-b.length)[0];
 if(!man)throw new Error('Non trovo '+MANIFESTO+' tra i file scelti.');
 const base=man.slice(0,-MANIFESTO.length),out={};
 for(const [k,v] of Object.entries(raw))if(k.startsWith(base))out[k.slice(base.length)]=v;
 return out;
}

/* ---------- modello .glb: intestazione glTF 2.0, estensioni richieste, triangoli, nomi delle parti ---------- */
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
export async function loadPacchetti(){
 const V=H.V;
 const [{data,error},pr]=await Promise.all([V.sb.rpc('dextera_admin_pacchetti'),V.sb.rpc('dextera_admin_prodotti')]);
 V.pk={...(V.pk||{}),...(error?{err:errP(error)}:{err:null,list:data||[]}),prodotti:pr.error?null:pr.data||[],pagOk:!!(data||[]).every(r=>'prodotto' in r)};
 if(V.tab==='pk')H.render();
}
async function prepara(files){
 const V=H.V,P=V.pk||(V.pk={});
 P.up={busy:true};H.render();
 try{
  const F=await leggi(files),C=await ctx();
  let m;try{m=JSON.parse(new TextDecoder().decode(F[MANIFESTO]));}catch(e){throw new Error(MANIFESTO+' non è un JSON valido: '+e.message);}
  const info={},glb={},gerr=[];
  for(const [k,v] of Object.entries(F))if(k!==MANIFESTO){info[k]={byte:v.byteLength,sha256:await sha256(v)};
   if(k.endsWith('.glb'))try{glb[k]=glbInfo(v);}catch(e){gerr.push(`Modello «${k}»: ${e.message}.`);}}
  // manifesto senza «file»: la pagina li aggiunge, solo quelli usati da domande e casi
  let auto=false;
  if(m&&typeof m==='object'&&m.file==null){
   const used=new Set();if(m.modello&&m.modello.file)used.add(m.modello.file);
   if((m.attivita||[]).some(a=>a&&a.motore==='html'))for(const p of Object.keys(info))used.add(p); // un gioco HTML usa tutti i suoi file
   for(const a of m.attivita||[]){if(a&&a.img)used.add(a.img);for(const q of (a&&a.domande)||[])if(q&&q.img)used.add(q.img);}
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
  P.up={m,F,v,urls,glb,nome:C.nome,pub:pub?.versione||null,sost:!!same};
 }catch(e){P.up={fail:e.message||String(e)};}
 H.render();document.querySelector('#pk-esito')?.focus();
}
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
 V.pk.up=null;V.pk.open=id;await loadPacchetti();H.status(`Bozza «${id}» ${ver} salvata. Controlla e poi «Pubblica».`);
}
// prima di pubblicare: ogni file del manifesto è nell'archivio ed è quello giusto
async function fileOk(m){
 for(const [p,f] of Object.entries(m.file||{})){
  const b=await leggiFile(m.id,percorso(m,p));
  if(!b)return `il file «${p}» non è nell'archivio`;if(b.byteLength!==f.byte||await sha256(b)!==f.sha256)return `il file «${p}» nell'archivio è diverso da quello del manifesto`;
 }
 return '';
}
async function pubblica(f){
 const V=H.V,id=f.dataset.id,ver=f.dataset.v,row=(V.pk.list||[]).find(x=>x.id===id&&x.versione===ver);if(!row)return;
 const b=f.querySelector('button[type=submit]');b.disabled=true;H.say('Controllo i file nell\'archivio…');
 const bad=await fileOk(row.manifesto);
 if(bad){b.disabled=false;H.say('');H.status('Non pubblico: '+bad+'. Ricarica il pacchetto come bozza.',true);return;}
 const {error}=await V.sb.rpc('dextera_admin_pacchetto_pubblica',{p_id:id,p_versione:ver,p_nota:f.nota.value.trim()||null});
 if(error){b.disabled=false;H.say('');H.status(errP(error),true);return;}
 V.pk.open=id;await loadPacchetti();H.status(`«${row.titolo}» ${ver} pubblicato: arriva nell'app alla prossima apertura con la rete.`);
}

/* ---------- prova di un gioco HTML ----------
   Lo stesso isolamento dell'app (../gioco/index.html: CSP senza rete, il codice in un iframe interno con sandbox); qui i messaggi del
   gioco non danno XP: si elencano, per vedere che risposte e fine arrivano come devono. */
let GH=null;
async function provaGioco(b){
 const V=H.V,esc=H.esc;let m,files={};
 if(b.dataset.src==='up'){const U=V.pk.up;m=U&&U.m;if(m)for(const p of Object.keys(m.file||{}))if(U.F[p]&&!p.endsWith('.glb'))files[p]={type:EST[p.split('.').pop()],buf:U.F[p].slice(0)};}
 else{const r=(V.pk.list||[]).find(x=>x.id===b.dataset.id&&x.versione===b.dataset.v);m=r&&r.manifesto;
  if(m){H.say('Scarico i file del gioco…');
   for(const p of Object.keys(m.file||{})){if(p.endsWith('.glb'))continue;const buf=await leggiFile(m.id,percorso(m,p));if(!buf){H.say('');H.status('Non riesco a scaricare «'+p+'» dall\'archivio.',true);return;}files[p]={type:EST[p.split('.').pop()],buf};}
   H.say('');}}
 const a=m&&(m.attivita||[]).find(x=>x.id===b.dataset.act);
 if(!a||!files[a.file]){H.status('Gioco non trovato.',true);return;}
 let dlg=document.getElementById('pkgh');if(!dlg){dlg=document.createElement('dialog');dlg.id='pkgh';dlg.className='pk3d';dlg.setAttribute('aria-labelledby','pkgh-t');document.body.appendChild(dlg);
  dlg.addEventListener('close',()=>{const f=dlg.querySelector('iframe');if(f)f.remove();GH=null;});}
 dlg.innerHTML=`<form method="dialog"><div class="row" style="justify-content:space-between;align-items:center"><h2 id="pkgh-t">🕹️ «${esc(a.titolo)}» · ${esc(m.id)} ${esc(m.versione)}</h2><button class="btn" value="ok">Chiudi</button></div></form>
  <iframe src="../gioco/index.html" title="${esc(a.titolo)}" referrerpolicy="no-referrer" style="width:100%;height:min(60vh,520px);border:1px solid var(--line);border-radius:10px;background:#fff"></iframe>
  <h3>Messaggi del gioco</h3><ol class="small" id="pkgh-log" aria-live="polite"><li class="mut">Ancora nessuno.</li></ol>`;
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
  else if(a.motore==='ponte3d'&&a.serie==='modello'){const pn=s=>esc((MO&&MO.parti[s]||{}).n||s),et=a.etichette||{da:'partenza',a:'arrivo'};
   body=`<p class="small mut">${esc(SERIE_PONTE.modello)} · ${esc(et.da)} → ${esc(et.a)}</p><ol class="pkq">${(a.coppie||[]).map(c=>`<li><b>${esc(c.n)}</b>: ${pn(c.da)} → ${pn(c.a)}${c.spiegazione?`<br><span class="small mut">${esc(c.spiegazione)}</span>`:''}</li>`).join('')}</ol>`;}
  else if(a.motore==='ricomponi3d'||a.motore==='ponte3d')body=`<p class="small mut">${esc((a.motore==='ricomponi3d'?SERIE_RIC:SERIE_PONTE)[a.serie]||a.serie)}</p><p>${(a.strutture||[]).map(s=>esc(a.serie==='modello'?((MO&&MO.parti[s]||{}).n||s):nome(s))).join(', ')}</p>`;
  else if(a.motore==='trova3d')body=`<p class="small mut">${esc(SERIE3D[a.serie]||a.serie)}</p><p>${(a.strutture||[]).map(s=>esc(a.serie==='modello'?((MO&&MO.parti[s]||{}).n||s):nome(s))).join(', ')}</p>`;
  else if(a.motore==='caso')body=`<ol>${(a.indizi||[]).map(x=>`<li>${esc(x)}</li>`).join('')}</ol>${img(a.img,a.alt)}<ul>${(a.opzioni||[]).map(o=>`<li${o===a.risposta?' class="ok"':''}>${o===a.risposta?'✔ ':''}${esc(o)}</li>`).join('')}</ul><p class="small">${esc(a.spiegazione||'')}</p>`;
  return `<details class="pka tex"><summary>${esc(a.icona||'')} <b>${esc(a.titolo||a.id)}</b> <span class="tag">${esc(MOTORI[a.motore]||a.motore)}</span></summary>${body}</details>`;
 }).join('');
}
function upHtml(U){
 const esc=H.esc;if(!U)return '';
 if(U.busy&&!U.m)return '<p class="mut" role="status">Leggo e controllo il pacchetto…</p>';
 if(U.fail)return `<div class="msg err" role="alert" id="pk-esito" tabindex="-1"><b>Pacchetto non letto</b><p>${esc(U.fail)}</p></div>`;
 const m=U.m,v=U.v,nq=(m.attivita||[]).reduce((n,a)=>n+((a&&a.domande)||[]).length,0),tot=Object.values(m.file||{}).reduce((n,f)=>n+(f.byte||0),0);
 return `<div class="box pkup" aria-labelledby="pk-esito"><h3 id="pk-esito" tabindex="-1">${v.err.length?'❌':'✅'} «${esc(m.titolo||m.id)}» ${esc(m.versione||'')}</h3>
  <p>${esc(AMBITI[ambitoDi(m)].ic+' '+AMBITI[ambitoDi(m)].n)} · ${esc(TIPI[m.tipo]||m.tipo)} · id <code>${esc(m.id)}</code> · ${(m.attivita||[]).length} attività${nq?` · ${nq} domande`:''} · ${Object.keys(m.file||{}).length} file (${fmtB(tot)}) · licenza: ${esc(m.licenza||'—')}</p>
  ${U.pub?`<p class="small">In uso nell'app: versione ${esc(U.pub)}. Questa la sostituirà quando la pubblichi.</p>`:''}${U.sost?'<p class="small">Sostituisce la bozza con la stessa versione.</p>':''}
  ${v.err.length?`<div class="msg err" role="alert"><b>Da correggere (${v.err.length})</b><ul>${v.err.slice(0,40).map(e=>`<li>${esc(e)}</li>`).join('')}</ul></div>`:''}
  ${v.avv.length?`<div class="msg"><b>Da controllare (${v.avv.length})</b><ul>${v.avv.slice(0,40).map(e=>`<li>${esc(e)}</li>`).join('')}</ul></div>`:''}
  ${v.err.length?'':`<h4>Anteprima dei contenuti</h4>${anteprima(m,U.urls||{},U.nome||(s=>s),U.glb)}`}
  <div class="row"><button class="btn acc" data-a="pksave"${v.err.length||U.busy?' disabled':''}>Salva come bozza</button><button class="btn" data-a="pkannulla">Annulla</button></div></div>`;
}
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
   <button class="btn" data-a="pkpick" data-v="pkdir">📁 Scegli una cartella…</button><input type="file" id="pkdir" hidden webkitdirectory></div>
  ${upHtml(P.up)}</div>
  <div class="box" aria-labelledby="pk-l"><h2 id="pk-l">Pacchetti caricati</h2>
  ${ids.length?ids.map(id=>{const rs=by[id],pub=rs.find(r=>r.stato==='pubblicato'),t=(pub||rs[0]).titolo;
   const pr=prodDi(id),prn=pr&&((P.prodotti||[]).find(x=>x.id===pr)?.nome||pr);
   return `<details class="pkp"${P.open===id?' open':''}><summary><b>${esc(t)}</b> <code>${esc(id)}</code> ${pub?`<span class="pill">in uso: ${esc(pub.versione)}</span>`:'<span class="pill">non in uso</span>'} ${pr?`<span class="pill">🔒 ${esc(prn)}</span>`:''}</summary>
    ${prodHtml(id,pr)}
    <ul class="pkv">${rs.map(r=>`<li><p><b>${esc(r.versione)}</b> · ${STATO[r.stato]||esc(r.stato)} · caricato ${H.day(r.caricato_il)}${r.caricato?' da '+esc(r.caricato):''}${r.pubblicato_il?` · pubblicato ${H.day(r.pubblicato_il)}${r.pubblicato?' da '+esc(r.pubblicato):''}`:''}${r.nota?` · «${esc(r.nota)}»`:''}</p>
     <p class="small mut">${(r.manifesto.attivita||[]).map(a=>esc(a.titolo)+' ('+esc(MOTORI[a.motore]||a.motore)+')').join(' · ')}</p>
     <div class="row">${r.stato!=='pubblicato'?`<form class="pkpub row" data-id="${esc(r.id)}" data-v="${esc(r.versione)}"><label class="f">Nota<input name="nota" maxlength="300" placeholder="facoltativa"></label><button class="btn acc" type="submit">${r.stato==='bozza'?'Pubblica':'Pubblica questa versione'}</button></form>`
      :`<button class="btn bad" data-a="pkritira" data-id="${esc(r.id)}">Ritira dall'app…</button>`}
      ${r.stato!=='pubblicato'?`<button class="btn" data-a="pkdel" data-id="${esc(r.id)}" data-v="${esc(r.versione)}" data-s="${esc(r.stato)}">${r.stato==='bozza'?'Elimina la bozza…':'Elimina questa versione…'}</button>`:''}
      ${(r.manifesto.attivita||[]).filter(a=>a&&a.motore==='html').map(a=>`<button class="btn" data-a="pkgioco" data-id="${esc(r.id)}" data-v="${esc(r.versione)}" data-act="${esc(a.id)}">▶ Prova «${esc(a.titolo)}»</button>`).join('')}
      ${r.manifesto.tipo==='modello3d'?`<button class="btn" data-a="pk3d" data-id="${esc(r.id)}" data-v="${esc(r.versione)}">🧊 Guarda in 3D</button>`:''}
      <button class="btn" data-a="pkjson" data-id="${esc(r.id)}" data-v="${esc(r.versione)}">Scarica il manifesto</button></div></li>`).join('')}</ul>
    <div class="row pkdanger"><button class="btn bad" data-a="pkcancella" data-id="${esc(id)}" data-n="${rs.length}" data-pub="${pub?1:0}" aria-label="Elimina il pacchetto ${esc(t)}">🗑 Elimina il pacchetto…</button>
     <span class="small mut">Tutte le versioni (${rs.length}) e i loro file. Non si può annullare.</span></div></details>`;}).join('')
   :'<p class="mut">Nessun pacchetto caricato.</p>'}</div>`;
}

/* ---------- eventi (delegati da admin.js) ---------- */
export function pacchettiChange(t){
 if(t.id!=='pkfile'&&t.id!=='pkdir')return false;
 const fs=[...(t.files||[])];t.value='';if(fs.length)prepara(fs);return true;
}
export function pacchettiSubmit(f){if(f.classList.contains('pkprod')){prodotto(f);return true;}if(!f.classList.contains('pkpub'))return false;pubblica(f);return true;}
// scelta del prodotto di un pacchetto (gratuito o un prodotto di Studia)
function prodHtml(id,pr){
 const P=H.V.pk,esc=H.esc;
 if(!P.pagOk)return `<p class="small mut">Pacchetti a pagamento: sul server manca il file ${SQL_PAG}.</p>`;
 if(!P.prodotti)return '<p class="small mut">Non riesco a leggere i prodotti di Studia.</p>';
 return `<form class="pkprod row" data-id="${esc(id)}"><label class="f">Accesso<select name="prodotto"><option value="">Gratuito (per tutti)</option>${P.prodotti.map(x=>`<option value="${esc(x.id)}"${x.id===pr?' selected':''}>🔒 ${esc(x.nome)}${x.corso?' · corso '+esc(x.corso):''}</option>`).join('')}</select></label>
  <button class="btn" type="submit">Salva l'accesso</button><span class="small mut">${P.prodotti.length?'Vale per tutte le versioni. Gli accessi si danno nella scheda della persona o con le iscrizioni.':'Nessun prodotto: crealo nella scheda Studia.'}</span></form>`;
}
async function prodotto(f){
 const V=H.V,id=f.dataset.id,nuovo=f.prodotto.value||null,prima=prodDi(id);
 if((nuovo||null)===(prima||null)){H.status('Nessun cambiamento.');return;}
 const da=prima?PRIV:BUCKET,a=nuovo?PRIV:BUCKET,b=f.querySelector('button[type=submit]');
 const nome=nuovo?((V.pk.prodotti||[]).find(x=>x.id===nuovo)?.nome||nuovo):'gratuito';
 if(!confirm(nuovo?`Rendere «${id}» a pagamento (${nome})? Chi non ha l'accesso vede solo titolo e descrizione con il lucchetto; i file passano all'archivio privato.`:`Rendere «${id}» gratuito? I suoi giochi tornano per tutti e i file passano all'archivio pubblico.`))return;
 b.disabled=true;
 const paths=(V.pk.list||[]).filter(r=>r.id===id).flatMap(r=>Object.keys(r.manifesto.file||{}).map(p=>percorso(r.manifesto,p)));
 if(da!==a){
  for(const [i,p] of paths.entries()){
   H.say(`Copio i file nell'archivio ${a===PRIV?'privato':'pubblico'} (${i+1} di ${paths.length})…`);
   const buf=await leggiFile(id,p);
   if(!buf){b.disabled=false;H.say('');H.status(`Non cambio: il file «${p}» non si legge dall'archivio di adesso.`,true);return;}
   const ext=p.split('.').pop();
   const {error}=await V.sb.storage.from(a).upload(p,new Blob([buf],{type:EST[ext]}),{contentType:EST[ext],upsert:true});
   if(error){b.disabled=false;H.say('');H.status(`Non cambio: il file «${p}» non è arrivato nell'altro archivio (${error.message||error}).`+(a===PRIV?' Forse sul server manca il file '+SQL_PAG+'.':''),true);return;}
  }
 }
 const {error}=await V.sb.rpc('dextera_admin_pacchetto_prodotto',{p_id:id,p_prodotto:nuovo});
 if(error){b.disabled=false;H.say('');H.status(errP(error,SQL_PAG),true);return;}
 let rimasti=0;
 if(da!==a)for(let i=0;i<paths.length;i+=100){const {error:re}=await V.sb.storage.from(da).remove(paths.slice(i,i+100)).catch(e=>({error:e}));if(re)rimasti+=Math.min(100,paths.length-i);}
 H.say('');V.pk.open=id;await loadPacchetti();
 H.status(`«${id}»: ${nuovo?'a pagamento ('+nome+')':'gratuito'}. Arriva nell'app alla prossima apertura con la rete.`+(rimasti?` ${rimasti} file sono rimasti anche nell'archivio ${da}: toglili dal pannello di Supabase.`:''),!!rimasti);
}
export async function pacchettiClick(a,b){
 const V=H.V;
 if(a==='pksave')return salva();
 if(a==='pkpick'){H.$(b.dataset.v)?.click();return;}
 if(a==='pkannulla'){for(const u of Object.values(V.pk.up?.urls||{}))URL.revokeObjectURL(u);V.pk.up=null;H.render();document.querySelector('[data-a=pkpick]')?.focus();return;}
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
