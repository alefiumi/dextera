/* Pacchetto Dextera (formato 1): schema e controlli, senza DOM e senza import. Lo usano l'app (js/pacchetti.js), il gestionale
   (admin/pacchetti.js) e la prova da riga di comando (node --test docs/pacchetti.test.mjs). Spiegazione in docs/pacchetti.md.
   Un pacchetto contiene solo dati, mai codice: i giochi li fanno i motori dell'app (MOTORI). Il server ricontrolla la forma
   (private.pacchetto_valido nel file SQL dei pacchetti): tenere uguali id, limiti e motori. */

export const FORMATO=1;
export const MANIFESTO='dextera-pack.json';
// motori dell'app (rilascio 1): quiz a scelta o con risposta scritta, «tocca sulla figura» con strutture esistenti, caso clinico
export const MOTORI={quiz:'Quiz',trova:'Trova sulla figura',caso:'Caso clinico'};
export const TIPI={giochi:'Giochi',esercizi:'Esercizi'};
export const STATI=['da verificare','verificato','corretto'];
export const SEZIONI={quiz:'Quiz','2D':'Sulla figura'};
export const EST={webp:'image/webp',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg'};
export const LIM={file_byte:1048576,tot_byte:5242880,file:50,attivita:100,domande:100,strutture:200,manifesto:524288};

const ID=/^[a-z0-9][a-z0-9-]{1,29}$/,AID=/^[a-z0-9][a-z0-9-]{0,29}$/,VER=/^(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,3})$/;
const PATH=/^[a-z0-9][a-z0-9_-]{0,60}(\/[a-z0-9][a-z0-9_-]{0,60}){0,3}\.(webp|png|jpe?g)$/;
const SHA=/^[0-9a-f]{64}$/;
const str=(v,min,max)=>typeof v==='string'&&v.trim().length>=min&&v.length<=max;
const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
export const verOk=v=>typeof v==='string'&&VER.test(v);
export const idOk=v=>typeof v==='string'&&ID.test(v);
// confronto di versioni «1.2.3» (anche app «0.154.0» o «v0.154.0»): <0, 0, >0
export function cmpVer(a,b){
 const p=v=>String(v||'0').replace(/^v/,'').split('.').map(x=>parseInt(x,10)||0);
 const x=p(a),y=p(b);for(let i=0;i<3;i++){if((x[i]||0)!==(y[i]||0))return (x[i]||0)-(y[i]||0);}return 0;
}
const CAMPI_TOP=['formato','id','versione','tipo','titolo','descrizione','app_min','dove','licenza','crediti','offline','attivita','file'];
const CAMPI_ATT={quiz:['id','motore','titolo','descrizione','icona','domande'],trova:['id','motore','titolo','descrizione','icona','strutture'],
 caso:['id','motore','titolo','descrizione','icona','indizi','opzioni','risposta','spiegazione','fonte','stato','img','alt']};
const CAMPI_DOM=['id','d','o','x','s','img','alt','fonte','stato'];

/* Controlla un manifesto. ctx (facoltativo):
   - file: {percorso: {byte, sha256}} dei file davvero presenti (gestionale, al caricamento): ogni file del manifesto deve esserci e
     coincidere; se il manifesto non ha «file», si possono passare i file e il gestionale li scrive con compila();
   - modulo: funzione sid → modulo ('corpo', 'cervello', 'cuore', 'polmoni') o null se la struttura non esiste (app e gestionale);
   - corsi: Set degli id dei corsi della mappa;
   - app: versione dell'app che lo usa (avviso se app_min è più nuova).
   Restituisce {err: [testi], avv: [testi]}: con un errore il pacchetto non si pubblica e l'app lo ignora. */
export function valida(m,ctx={}){
 const err=[],avv=[],E=t=>err.push(t),A=t=>avv.push(t);
 if(!isObj(m)){E('Il manifesto non è un oggetto JSON.');return {err,avv};}
 try{if(JSON.stringify(m).length>LIM.manifesto)E('Il manifesto è troppo grande (al massimo 512 KB).');}catch(e){E('Il manifesto non si può leggere.');}
 for(const k of Object.keys(m))if(!CAMPI_TOP.includes(k))A(`Campo sconosciuto «${k}»: si ignora.`);
 if(m.formato!==FORMATO)E(`«formato» deve essere ${FORMATO} (questo è il formato che l'app conosce).`);
 if(!idOk(m.id))E('«id»: da 2 a 30 caratteri, lettere minuscole, cifre e trattini, senza spazi (es. «anca-quiz»).');
 if(!verOk(m.versione))E('«versione»: tre numeri separati da punti, es. «1.0.0».');
 if(!(m.tipo in TIPI))E('«tipo»: «giochi» o «esercizi» (i modelli 3D arrivano con il rilascio 2).');
 if(!str(m.titolo,1,80))E('«titolo»: da 1 a 80 caratteri.');
 if(m.descrizione!=null&&!str(m.descrizione,0,300))E('«descrizione»: al massimo 300 caratteri.');
 if(m.app_min!=null){if(!/^v?\d+\.\d+\.\d+$/.test(String(m.app_min)))E('«app_min»: versione dell\'app, es. «0.154.0».');
  else if(ctx.app&&cmpVer(m.app_min,ctx.app)>0)A(`Chiede l'app ${m.app_min} o più nuova: le app più vecchie non lo mostrano.`);}
 if(!str(m.licenza,1,120))E('«licenza»: obbligatoria (es. «Tutti i diritti riservati» o «CC BY-SA 4.0»).');
 if(m.crediti!=null&&!str(m.crediti,0,300))E('«crediti»: al massimo 300 caratteri.');
 if(m.offline!=null&&!['subito','a richiesta'].includes(m.offline))E('«offline»: «subito» o «a richiesta».');
 const d=m.dove==null?{}:m.dove;
 if(!isObj(d))E('«dove» deve essere un oggetto.');
 else{
  for(const k of Object.keys(d))if(!['palestra','corsi'].includes(k))A(`«dove.${k}» sconosciuto: si ignora.`);
  if(d.palestra!=null&&!(d.palestra in SEZIONI))E('«dove.palestra»: «quiz» o «2D».');
  if(d.corsi!=null){if(!Array.isArray(d.corsi)||d.corsi.length>30||d.corsi.some(c=>typeof c!=='string'))E('«dove.corsi»: elenco di id dei corsi (sistemi).');
   else if(ctx.corsi)for(const c of d.corsi)if(!ctx.corsi.has(c))E(`«dove.corsi»: il corso «${c}» non c'è nella mappa.`);}
 }
 // file
 const F=m.file==null?{}:m.file,usati=new Set();
 if(!isObj(F))E('«file» deve essere un oggetto {percorso: {byte, sha256}}.');
 else{
  const ks=Object.keys(F);let tot=0;
  if(ks.length>LIM.file)E(`Troppi file (al massimo ${LIM.file}).`);
  for(const p of ks){const f=F[p];
   if(!PATH.test(p)||p.includes('..'))E(`File «${p}»: nome non valido (minuscole, cifre, - e _, al massimo 4 cartelle; solo .webp, .png, .jpg).`);
   if(!isObj(f)||!Number.isInteger(f.byte)||f.byte<1||!SHA.test(f.sha256||'')){E(`File «${p}»: servono «byte» e «sha256».`);continue;}
   if(f.byte>LIM.file_byte)E(`File «${p}»: troppo grande (al massimo 1 MB).`);
   tot+=f.byte;
   if(ctx.file){const g=ctx.file[p];if(!g)E(`File «${p}»: elencato nel manifesto ma non caricato.`);
    else if(g.byte!==f.byte||g.sha256!==f.sha256)E(`File «${p}»: non è quello del manifesto (dimensione o impronta diversa).`);}
  }
  if(tot>LIM.tot_byte)E('File troppo grandi in tutto (al massimo 5 MB).');
  if(ctx.file)for(const p of Object.keys(ctx.file))if(!(p in F)&&p!==MANIFESTO)A(`File «${p}» caricato ma non elencato nel manifesto: non si usa.`);
 }
 const img=(x,dove)=>{if(x.img==null)return;
  if(typeof x.img!=='string'||!(isObj(F)&&x.img in F))E(`${dove}: l'immagine «${x.img}» non è tra i file del pacchetto.`);else usati.add(x.img);
  if(!str(x.alt,3,300))E(`${dove}: con un'immagine serve «alt», la descrizione per chi non la vede (da 3 a 300 caratteri).`);};
 const fonte=(x,dove)=>{
  if(x.fonte!=null&&!str(x.fonte,0,120))E(`${dove}: «fonte» al massimo 120 caratteri.`);
  if(x.stato!=null&&!STATI.includes(x.stato))E(`${dove}: «stato» è «da verificare», «verificato» o «corretto».`);
  if(x.fonte==null)A(`${dove}: senza «fonte» (consigliata: libro, docente, «AI»).`);};
 const opzioni=(o,dove)=>{
  if(!Array.isArray(o)||o.length<2||o.length>6||o.some(x=>!str(x,1,200))){E(`${dove}: da 2 a 6 opzioni, testi da 1 a 200 caratteri.`);return;}
  const n=o.map(x=>x.trim().toLowerCase());if(new Set(n).size!==n.length)E(`${dove}: due opzioni uguali.`);};
 // attività
 const AT=m.attivita;
 if(!Array.isArray(AT)||!AT.length||AT.length>LIM.attivita){E(`«attivita»: da 1 a ${LIM.attivita} attività.`);return {err,avv};}
 const ids=new Set();
 AT.forEach((a,i)=>{
  const dove=`Attività ${i+1}${a&&a.id?` «${a.id}»`:''}`;
  if(!isObj(a)){E(dove+': non è un oggetto.');return;}
  if(typeof a.id!=='string'||!AID.test(a.id))E(dove+': «id» da 1 a 30 caratteri, minuscole, cifre e trattini.');
  else if(ids.has(a.id))E(dove+': «id» ripetuto.');else ids.add(a.id);
  if(!(a.motore in MOTORI)){E(`${dove}: motore «${a.motore}» sconosciuto (${Object.keys(MOTORI).join(', ')}).`);return;}
  for(const k of Object.keys(a))if(!CAMPI_ATT[a.motore].includes(k))A(`${dove}: campo «${k}» sconosciuto per il motore ${a.motore}.`);
  if(!str(a.titolo,1,80))E(dove+': «titolo» da 1 a 80 caratteri.');
  if(a.descrizione!=null&&!str(a.descrizione,0,120))E(dove+': «descrizione» al massimo 120 caratteri.');
  if(a.icona!=null&&!str(a.icona,1,8))E(dove+': «icona» è un\'emoji.');
  if(a.motore==='quiz'){
   const D=a.domande;
   if(!Array.isArray(D)||!D.length||D.length>LIM.domande){E(`${dove}: «domande» da 1 a ${LIM.domande}.`);return;}
   const qid=new Set();
   D.forEach((q,j)=>{const dq=`${dove}, domanda ${j+1}`;
    if(!isObj(q)){E(dq+': non è un oggetto.');return;}
    for(const k of Object.keys(q))if(!CAMPI_DOM.includes(k))A(`${dq}: campo «${k}» sconosciuto.`);
    if(q.id!=null){if(typeof q.id!=='string'||!AID.test(q.id))E(dq+': «id» da 1 a 30 caratteri, minuscole, cifre e trattini.');else if(qid.has(q.id))E(dq+': «id» ripetuto.');else qid.add(q.id);}
    else A(dq+': senza «id» la maestria segue la posizione (se cambi l\'ordine, cambia la domanda a cui è legata).');
    if(!str(q.d,3,600))E(dq+': «d» (la domanda) da 3 a 600 caratteri.');
    opzioni(q.o,dq+' (la prima opzione è quella giusta)');
    if(q.x!=null&&!str(q.x,0,1000))E(dq+': «x» (la spiegazione) al massimo 1000 caratteri.');
    if(q.s!=null&&(!Array.isArray(q.s)||q.s.length>10||q.s.some(v=>!(typeof v==='number'&&Number.isFinite(v))&&!str(v,1,120))))E(dq+': «s» (risposte scritte accettate): elenco di testi o numeri.');
    img(q,dq);fonte(q,dq);
   });
  }else if(a.motore==='trova'){
   const S=a.strutture;
   if(!Array.isArray(S)||!S.length||S.length>LIM.strutture||S.some(x=>typeof x!=='string')){E(`${dove}: «strutture» da 1 a ${LIM.strutture} id.`);return;}
   if(new Set(S).size!==S.length)A(dove+': strutture ripetute.');
   if(ctx.modulo){const mods=new Set();
    for(const s of S){const mo=ctx.modulo(s);if(!mo)E(`${dove}: la struttura «${s}» non c'è nei contenuti.`);else mods.add(mo);}
    if(mods.size>1)E(`${dove}: strutture di figure diverse (${[...mods].join(', ')}): un'attività «trova» usa una figura sola.`);}
  }else if(a.motore==='caso'){
   if(!Array.isArray(a.indizi)||!a.indizi.length||a.indizi.length>5||a.indizi.some(x=>!str(x,3,300)))E(dove+': «indizi» da 1 a 5, testi da 3 a 300 caratteri.');
   opzioni(a.opzioni,dove);
   if(!Array.isArray(a.opzioni)||!a.opzioni.includes(a.risposta))E(dove+': «risposta» deve essere una delle «opzioni».');
   if(!str(a.spiegazione,3,600))E(dove+': «spiegazione» da 3 a 600 caratteri.');
   img(a,dove);fonte(a,dove);
  }
 });
 if(isObj(F))for(const p of Object.keys(F))if(!usati.has(p))A(`File «${p}» elencato ma non usato da nessuna domanda.`);
 return {err,avv};
}

// impronta sha256 in esadecimale (browser e Node 20+)
export async function sha256(buf){
 const h=await crypto.subtle.digest('SHA-256',buf instanceof ArrayBuffer?buf:buf.buffer?buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength):buf);
 return [...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join('');
}
// id delle domande nell'app: «q.pk.<pacchetto>.<attività>.<domanda>» (maestria e ripasso su questa chiave, uguale tra le versioni)
export const qId=(p,a,q,j)=>`q.pk.${p}.${a}.${q.id||String(j+1)}`;
// percorso del file nell'archivio (bucket dextera-pacchetti): «<id>/<versione>/<file>»; i file di una versione pubblicata non cambiano
export const percorso=(m,f)=>`${m.id}/${m.versione}/${f}`;
