/* Pacchetto Dextera (formato 1; rilascio 2: modelli 3D e motore trova3d): schema e controlli, senza DOM e senza import. Lo usano l'app (js/pacchetti.js), il gestionale
   (admin/pacchetti.js) e la prova da riga di comando (node --test docs/pacchetti.test.mjs). Spiegazione in docs/pacchetti.md.
   Un pacchetto contiene solo dati, mai codice: i giochi li fanno i motori dell'app (MOTORI). Il server ricontrolla la forma
   (private.pacchetto_valido nel file SQL dei pacchetti): tenere uguali id, limiti e motori. */
import {validaGrafico} from './grafici.js';
import {MODELLI as MOD_LG,possibili} from './leggigrafico.js';
import {MODELLI as MOD_CA,conStima} from './calcolo.js';
import {MAX_EL as OR_MAX,vincoloErr,controlla as orControlla,vincoloTxt} from './ordina.js';

export const FORMATO=1;
export const MANIFESTO='dextera-pack.json';
// motori dell'app: quiz a scelta o con risposta scritta, «tocca sulla figura» con strutture esistenti, caso clinico (rilascio 1);
// «tocca sul modello 3D» con ossa, muscoli e reperi dell'atlante o con le parti del modello del pacchetto (rilascio 2)
export const MOTORI={quiz:'Quiz',trova:'Trova sulla figura',caso:'Caso clinico',trova3d:'Trova sul modello 3D',grafico:'Grafico da esplorare',
 ricomponi3d:'Ricomponi sul modello 3D',ponte3d:'Collega sul modello 3D',html:'Gioco HTML',vfn:'Vero, falso o non ricavabile',leggigrafico:'Leggi il grafico',seallora:'Smonta il «se… allora»',calcolo:'Calcolo a mente',ordina:'Metti in fila',errore:'Trova l\'errore'};
// giochi del percorso LUISS (v0.263.0, docs/giochi-luiss/piano.md): si giocano con js/giochi.js (stimolo, «Escludi», cronometro)
export const MOTORI_GX=['vfn','leggigrafico','seallora','calcolo','ordina','errore'];
// tipi di domanda di «Smonta il «se… allora»» (v0.265.0) e il testo che l'app mostra se l'autore non ne scrive uno
export const SA_TIPI={segue:'Che cosa ne segue con certezza?',negazione:'Qual è la negazione della frase?',contronominale:'Quale frase dice la stessa cosa (contronominale)?',non_segue:'Quale di queste frasi NON segue dalla frase?'};
export const LG_COME=['grafico','tabella'];
export const VFN_R=['vero','falso','nr'];
export const TIPI={giochi:'Giochi',esercizi:'Esercizi',modello3d:'Modello 3D'};
// serie del motore trova3d: le prime tre sono i giochi 3D di sempre (id come nei passi: o.<osso>, <muscolo>, r.<repere>)
export const SERIE3D={ossa:'Ossa',muscoli:'Muscoli',reperi:'Reperi',modello:'Parti del modello'};
// serie di ricomponi3d (pezzi da rimettere al posto) e di ponte3d (Tendine-ponte dei muscoli, o coppie di parti del modello da collegare)
export const SERIE_RIC={ossa:'Ossa',modello:'Parti del modello'};
export const SERIE_PONTE={muscoli:'Muscoli (osso di origine e di inserzione)',modello:'Coppie di parti del modello'};
// motori che si giocano in DexAtlante 3D
export const MOTORI3D=['trova3d','ricomponi3d','ponte3d'];
// estensioni glTF che l'atlante sa leggere (GLTFLoader con il decodificatore meshopt); Draco no
export const GLB_EXT=['EXT_meshopt_compression','KHR_mesh_quantization'];
export const STATI=['da verificare','verificato','corretto'];
export const SEZIONI={quiz:'Quiz','2D':'Sulla figura','3D':'Sul modello 3D'};
export const EST={webp:'image/webp',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',glb:'model/gltf-binary',html:'text/html',js:'text/javascript',css:'text/css'};
// file di codice: solo nei pacchetti con un gioco HTML (motore «html», v0.163.0), che girano isolati in gioco/index.html
export const CODICE=/\.(html|js|css)$/;
export const LIM={file_byte:1048576,glb_byte:3145728,tot_byte:10485760,file:50,attivita:100,domande:100,strutture:200,parti:500,triangoli:300000,manifesto:524288};

const ID=/^[a-z0-9][a-z0-9-]{1,29}$/,AID=/^[a-z0-9][a-z0-9-]{0,29}$/,VER=/^(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,3})$/;
const PATH=/^[a-z0-9][a-z0-9_-]{0,60}(\/[a-z0-9][a-z0-9_-]{0,60}){0,3}\.(webp|png|jpe?g|glb|html|js|css)$/;
const SHA=/^[0-9a-f]{64}$/,COL=/^#[0-9a-f]{6}$/i;
// nome della parte senza il lato (.r destro, .l sinistro), come baseOf nell'atlante
export const baseParte=n=>String(n).replace(/\.[rl]$/,'');
/**
 * @param {string} t nome qualsiasi
 * @returns {string} minuscole, cifre e trattini (niente trattini ai bordi): usato per le chiavi delle parti del modello (parteId)
 */
export const slugParte=t=>String(t).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const str=(v,min,max)=>typeof v==='string'&&v.trim().length>=min&&v.length<=max;
const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
/**
 * @param {*} v valore da controllare
 * @returns {boolean} true se è una stringa di versione valida per i pacchetti (espressione VER)
 */
export const verOk=v=>typeof v==='string'&&VER.test(v);
/**
 * @param {*} v valore da controllare
 * @returns {boolean} true se è un id di pacchetto valido (espressione ID)
 */
export const idOk=v=>typeof v==='string'&&ID.test(v);
// confronto di versioni «1.2.3» (anche app «0.154.0» o «v0.154.0»): <0, 0, >0
export function cmpVer(a,b){
 const p=v=>String(v||'0').replace(/^v/,'').split('.').map(x=>parseInt(x,10)||0);
 const x=p(a),y=p(b);for(let i=0;i<3;i++){if((x[i]||0)!==(y[i]||0))return (x[i]||0)-(y[i]||0);}return 0;
}
const CAMPI_TOP=['formato','id','versione','tipo','ambito','titolo','descrizione','app_min','dove','licenza','crediti','offline','modello','attivita','file'];
const CAMPI_ATT={quiz:['id','motore','titolo','descrizione','icona','domande'],trova:['id','motore','titolo','descrizione','icona','strutture'],
 caso:['id','motore','titolo','descrizione','icona','indizi','opzioni','risposta','spiegazione','fonte','stato','img','alt'],
 trova3d:['id','motore','titolo','descrizione','icona','serie','strutture'],
 ricomponi3d:['id','motore','titolo','descrizione','icona','serie','strutture'],
 ponte3d:['id','motore','titolo','descrizione','icona','serie','strutture','coppie','etichette'],
 grafico:['id','motore','titolo','descrizione','icona','testo','grafico','fonte','stato'],
 html:['id','motore','titolo','descrizione','icona','file','dati','fonte','stato'],
 vfn:['id','motore','titolo','descrizione','icona','brani'],
 leggigrafico:['id','motore','titolo','descrizione','icona','grafici'],
 seallora:['id','motore','titolo','descrizione','icona','frasi'],
 calcolo:['id','motore','titolo','descrizione','icona','modelli','livello','domande','modo','rif'],
 ordina:['id','motore','titolo','descrizione','icona','esercizi'],
 errore:['id','motore','titolo','descrizione','icona','esercizi']};
const CAMPI_LG=['id','titolo','grafico','come','modelli','domande','rif','fonte','stato'],CAMPI_LGD=['id','d','o','x','rif','stato'];
const CAMPI_OR=['id','consegna','indizi','elementi','vincoli','estremi','x','rif','stato','fonte'];
const CAMPI_ER=['id','titolo','testo','passaggi','sbagliato','corretto','x','rif','stato','fonte'];
export const ER_MIN=3,ER_MAX=8; // passaggi di un esercizio di «Trova l'errore»
const CAMPI_SA=['id','f','schema','domande','fonte'],CAMPI_SAD=['tipo','d','o','x','rif','stato'];
const CAMPI_BRANO=['id','titolo','testo','frasi','fonte'],CAMPI_FRASE=['id','f','r','x','rif','stato'];
const BID=/^[a-z0-9][a-z0-9-]{0,11}$/,RIF=/^q\.[a-z0-9._-]{1,100}$/;
// dove sta il modello in DexAtlante: corpo = strato sopra lo scheletro (predefinito); scena = da solo, senza corpo, portato a grandezza di lettura
export const ANCORE=['corpo','scena'];
// ambiti (materie) dei pacchetti: raggruppano i contenuti e scelgono dove si guardano i modelli. Solo l'anatomia ha il corpo; negli altri
// ambiti i modelli sono sempre «a sé» e si aprono nel Laboratorio (DexAtlante senza corpo). Per aggiungerne uno basta una riga qui.
export const AMBITI={anatomia:{n:'Anatomia',ic:'🦴'},biologia:{n:'Biologia',ic:'🧬'},elettronica:{n:'Elettronica',ic:'🔌'},economia:{n:'Economia',ic:'📈'},matematica:{n:'Matematica',ic:'📐'}};
/**
 * @param {object} m manifesto del pacchetto
 * @returns {string} ambito del manifesto se è fra quelli di AMBITI, altrimenti 'anatomia'
 */
export const ambitoDi=m=>m&&AMBITI[m.ambito]?m.ambito:'anatomia';
// dove sta il modello: dato nel manifesto, altrimenti corpo per l'anatomia e scena per gli altri ambiti
export const ancoraDi=m=>m&&m.modello&&ANCORE.includes(m.modello.ancora)?m.modello.ancora:ambitoDi(m)==='anatomia'?'corpo':'scena';
const CAMPI_MOD=['file','strato','colore','ancora','parti'],CAMPI_PARTE=['n','la','g','desc','fonte','stato'];
const CAMPI_DOM=['id','d','o','x','s','img','alt','grafico','fonte','stato'];

/* Controlla un manifesto. ctx (facoltativo):
   - file: {percorso: {byte, sha256}} dei file davvero presenti (gestionale, al caricamento): ogni file del manifesto deve esserci e
     coincidere; se il manifesto non ha «file», si possono passare i file e il gestionale li scrive con compila();
   - modulo: funzione sid → modulo ('corpo', 'cervello', 'cuore', 'polmoni') o null se la struttura non esiste (app e gestionale);
   - corsi: Set degli id dei corsi della mappa;
   - atlante: funzione (serie, id) → true se la struttura c'è nell'atlante 3D (gestionale, da atlante/dati.json);
   - glb: {percorso: {nodi: [nomi], ext: [estensioni richieste], tri: triangoli}} dei modelli letti dal gestionale;
   - app: versione dell'app che lo usa (avviso se app_min è più nuova).
   Restituisce {err: [testi], avv: [testi]}: con un errore il pacchetto non si pubblica e l'app lo ignora. */
export function valida(m,ctx={}){
 const err=[],avv=[],E=t=>err.push(t),A=t=>avv.push(t);
 if(!isObj(m)){E('Il manifesto non è un oggetto JSON.');return {err,avv};}
 try{if(JSON.stringify(m).length>LIM.manifesto)E('Il manifesto è troppo grande (al massimo 512 KB).');}catch(e){E('Il manifesto non si può leggere.');}
 for(const k of Object.keys(m))if(!CAMPI_TOP.includes(k))A(`Campo sconosciuto «${k}»: si ignora.`);
 if(m.ambito!=null&&!(m.ambito in AMBITI))E(`«ambito»: ${Object.keys(AMBITI).map(x=>'«'+x+'»').join(', ')} (predefinito «anatomia»).`);
 if(m.formato!==FORMATO)E(`«formato» deve essere ${FORMATO} (questo è il formato che l'app conosce).`);
 if(!idOk(m.id))E('«id»: da 2 a 30 caratteri, lettere minuscole, cifre e trattini, senza spazi (es. «anca-quiz»).');
 if(!verOk(m.versione))E('«versione»: tre numeri separati da punti, es. «1.0.0».');
 if(!(m.tipo in TIPI))E('«tipo»: «giochi», «esercizi» o «modello3d».');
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
 const HTMLG=Array.isArray(m.attivita)&&m.attivita.some(a=>a&&a.motore==='html');
 if(!isObj(F))E('«file» deve essere un oggetto {percorso: {byte, sha256}}.');
 else{
  const ks=Object.keys(F);let tot=0;
  if(ks.length>LIM.file)E(`Troppi file (al massimo ${LIM.file}).`);
  for(const p of ks){const f=F[p];
   if(!PATH.test(p)||p.includes('..'))E(`File «${p}»: nome non valido (minuscole, cifre, - e _, al massimo 4 cartelle; solo .webp, .png, .jpg, .glb e, per i giochi HTML, .html, .js, .css).`);
   if(!isObj(f)||!Number.isInteger(f.byte)||f.byte<1||!SHA.test(f.sha256||'')){E(`File «${p}»: servono «byte» e «sha256».`);continue;}
   const glb=p.endsWith('.glb');
   if(f.byte>(glb?LIM.glb_byte:LIM.file_byte))E(`File «${p}»: troppo grande (al massimo ${glb?'3 MB per un modello':'1 MB per un\'immagine'}).`);
   if(glb&&m.tipo!=='modello3d')E(`File «${p}»: i modelli .glb stanno solo nei pacchetti di tipo «modello3d».`);
   if(CODICE.test(p)&&!HTMLG)E(`File «${p}»: i file .html, .js e .css stanno solo nei pacchetti con un gioco HTML (motore «html»).`);
   tot+=f.byte;
   if(ctx.file){const g=ctx.file[p];if(!g)E(`File «${p}»: elencato nel manifesto ma non caricato.`);
    else if(g.byte!==f.byte||g.sha256!==f.sha256)E(`File «${p}»: non è quello del manifesto (dimensione o impronta diversa).`);}
  }
  if(tot>LIM.tot_byte)E('File troppo grandi in tutto (al massimo 10 MB).');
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
 // modello 3D: un .glb del pacchetto e il significato delle sue parti (nome italiano e latino, gruppo, descrizione)
 const MO=m.modello,PARTI=new Set();
 if(m.tipo==='modello3d'){
  if(!isObj(MO))E('«modello»: obbligatorio nei pacchetti «modello3d» ({file, strato, parti}).');
  else{
   for(const k of Object.keys(MO))if(!CAMPI_MOD.includes(k))A(`«modello.${k}» sconosciuto: si ignora.`);
   if(typeof MO.file!=='string'||!MO.file.endsWith('.glb')||!(isObj(F)&&MO.file in F))E('«modello.file»: il .glb del pacchetto, elencato in «file».');else usati.add(MO.file);
   if(!str(MO.strato,1,40))E('«modello.strato»: il nome dello strato in DexAtlante, da 1 a 40 caratteri.');
   if(MO.colore!=null&&!(typeof MO.colore==='string'&&COL.test(MO.colore)))E('«modello.colore»: colore come «#c8553d».');
   if(MO.ancora==='corpo'&&ambitoDi(m)!=='anatomia')E('«modello.ancora» «corpo» vale solo nell\'ambito «anatomia»: negli altri ambiti il modello è sempre a sé.');
   if(MO.ancora!=null&&!ANCORE.includes(MO.ancora))E('«modello.ancora»: «corpo» (strato sopra lo scheletro, in metri e con gli assi dell\'atlante) o «scena» (modello a sé: neurone, cellula, circuito; misure qualsiasi).');
   const P=MO.parti;
   if(!isObj(P)||!Object.keys(P).length||Object.keys(P).length>LIM.parti)E(`«modello.parti»: da 1 a ${LIM.parti} parti, {nome del nodo: {n, la, g, desc}}.`);
   else for(const [b,x] of Object.entries(P)){const dp=`Parte «${b}»`;
    if(!str(b,1,120)||/\.[rl]$/.test(b)){E(`${dp}: il nome è quello del nodo nel .glb senza il lato (.r, .l), al massimo 120 caratteri.`);continue;}
    PARTI.add(b);
    if(!isObj(x)){E(dp+': non è un oggetto.');continue;}
    for(const k of Object.keys(x))if(!CAMPI_PARTE.includes(k))A(`${dp}: campo «${k}» sconosciuto.`);
    if(!str(x.n,1,80))E(dp+': «n» (nome italiano) da 1 a 80 caratteri.');
    if(x.la!=null&&!str(x.la,0,120))E(dp+': «la» (nome latino) al massimo 120 caratteri.');
    if(x.g!=null&&!str(x.g,0,80))E(dp+': «g» (gruppo) al massimo 80 caratteri.');
    if(x.desc!=null&&!str(x.desc,0,600))E(dp+': «desc» al massimo 600 caratteri.');
    if(x.fonte!=null&&!str(x.fonte,0,120))E(dp+': «fonte» al massimo 120 caratteri.');
    if(x.stato!=null&&!STATI.includes(x.stato))E(dp+': «stato» è «da verificare», «verificato» o «corretto».');}
   // il .glb letto dal gestionale: estensioni, triangoli, nomi dei nodi
   const g=ctx.glb&&typeof MO.file==='string'&&ctx.glb[MO.file];
   if(g){
    for(const x of g.ext||[])if(!GLB_EXT.includes(x))E(`Il modello richiede l'estensione «${x}», che l'atlante non sa leggere (vanno bene: ${GLB_EXT.join(', ')}).`);
    if(g.tri>LIM.triangoli)E(`Il modello ha ${g.tri} triangoli: al massimo ${LIM.triangoli} (semplificalo, per esempio con gltf-transform).`);
    const nodi=new Set((g.nodi||[]).map(baseParte));
    for(const b of PARTI)if(!nodi.has(b))E(`Parte «${b}»: nel .glb non c'è una parte con questo nome.`);
    const senza=[...nodi].filter(b=>!PARTI.has(b));
    if(senza.length)A(`${senza.length} parti del .glb senza nome in «parti» (si vedono ma non si possono toccare): ${senza.slice(0,8).join(', ')}${senza.length>8?'…':''}.`);
   }
  }
 }else if(MO!=null)E('«modello»: solo nei pacchetti di tipo «modello3d».');
 // attività (un pacchetto «modello3d» può non averne: aggiunge solo lo strato in DexAtlante)
 const AT=m.attivita==null&&m.tipo==='modello3d'?[]:m.attivita;
 if(!Array.isArray(AT)||(!AT.length&&m.tipo!=='modello3d')||AT.length>LIM.attivita){E(`«attivita»: da 1 a ${LIM.attivita} attività.`);return {err,avv};}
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
    if(q.grafico!=null)validaGrafico(q.grafico,dq,E);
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
  }else if(a.motore==='grafico'){
   // grafico da esplorare: testo (con formule $…$) e un grafico, con i cursori dei parametri; niente punteggio
   if(a.testo!=null&&!str(a.testo,0,2000))E(dove+': «testo» al massimo 2000 caratteri.');
   if(a.grafico==null)E(dove+': «grafico» obbligatorio.');else validaGrafico(a.grafico,dove,E);
   fonte(a,dove);
  }else if(a.motore==='trova3d'){
   if(!(a.serie in SERIE3D)){E(`${dove}: «serie» è ${Object.keys(SERIE3D).map(x=>'«'+x+'»').join(', ')}.`);return;}
   const S=a.strutture;
   if(!Array.isArray(S)||!S.length||S.length>LIM.strutture||S.some(x=>typeof x!=='string')){E(`${dove}: «strutture» da 1 a ${LIM.strutture}.`);return;}
   if(new Set(S).size!==S.length)A(dove+': strutture ripetute.');
   if(a.serie==='modello'){
    if(m.tipo!=='modello3d')E(dove+': la serie «modello» si usa solo in un pacchetto «modello3d» (le parti del suo modello).');
    else for(const s of S)if(!PARTI.has(s))E(`${dove}: «${s}» non è tra le «parti» del modello.`);
   }else if(ambitoDi(m)!=='anatomia')E(`${dove}: le serie «ossa», «muscoli» e «reperi» sono dell'atlante del corpo: valgono solo nell'ambito «anatomia».`);
   else if(ctx.atlante)for(const s of S)if(!ctx.atlante(a.serie,s))E(`${dove}: «${s}» non c'è tra ${SERIE3D[a.serie].toLowerCase()} dell'atlante 3D.`);
   if(a.serie!=='modello')A(dove+': nel gioco restano solo le strutture che si vedono da fuori ruotando il modello (come nei giochi 3D di sempre).');
  }else if(a.motore==='ricomponi3d'||a.motore==='ponte3d'){
   // v0.161.0: Ricomponi (i pezzi diventano trasparenti: si sceglie un pezzo e si tocca il suo posto) e Collega (tocca la prima parte,
   // poi la seconda: Tendine-ponte con i muscoli dell'atlante, o coppie di parti del modello del pacchetto)
   const ric=a.motore==='ricomponi3d',SER=ric?SERIE_RIC:SERIE_PONTE;
   if(!(a.serie in SER)){E(`${dove}: «serie» è ${Object.keys(SER).map(x=>'«'+x+'»').join(', ')}.`);return;}
   if(a.serie==='modello'&&m.tipo!=='modello3d'){E(dove+': la serie «modello» si usa solo in un pacchetto «modello3d» (le parti del suo modello).');return;}
   if(a.serie!=='modello'&&ambitoDi(m)!=='anatomia'){E(`${dove}: la serie «${a.serie}» è dell'atlante del corpo: vale solo nell'ambito «anatomia».`);return;}
   if(!ric&&a.serie==='modello'){
    const C=a.coppie;
    if(!Array.isArray(C)||!C.length||C.length>LIM.domande){E(`${dove}: «coppie» da 1 a ${LIM.domande} ({n, da, a}).`);return;}
    const ids=new Set();
    C.forEach((c,j)=>{const dc=`${dove}, coppia ${j+1}`;
     if(!isObj(c)){E(dc+': vuota.');return;}
     if(c.id!=null){if(!str(c.id,1,40)||!/^[a-z0-9][a-z0-9-]*$/.test(c.id))E(dc+': «id» in minuscolo, numeri e trattini.');else if(ids.has(c.id))E(dc+': «id» ripetuto.');else ids.add(c.id);}
     if(!str(c.n,1,200))E(dc+': «n» (cosa si collega) da 1 a 200 caratteri.');
     for(const k of ['da','a'])if(!PARTI.has(c[k]))E(`${dc}: «${k}» dev'essere una delle «parti» del modello.`);
     if(c.da!=null&&c.da===c.a)E(dc+': «da» e «a» sono la stessa parte.');
     if(c.spiegazione!=null&&!str(c.spiegazione,0,1000))E(dc+': «spiegazione» al massimo 1000 caratteri.');});
    if(a.etichette!=null&&!(isObj(a.etichette)&&str(a.etichette.da,1,30)&&str(a.etichette.a,1,30)))E(dove+': «etichette» come {"da":"partenza","a":"arrivo"} (1–30 caratteri).');
    if(a.strutture!=null)A(dove+': «strutture» non serve con le coppie: si ignora.');
    return;}
   const S=a.strutture,min=ric?2:1;
   if(!Array.isArray(S)||S.length<min||S.length>LIM.strutture||S.some(x=>typeof x!=='string')){E(`${dove}: «strutture» da ${min} a ${LIM.strutture}.`);return;}
   if(new Set(S).size!==S.length)A(dove+': strutture ripetute.');
   if(a.serie==='modello'){for(const s of S)if(!PARTI.has(s))E(`${dove}: «${s}» non è tra le «parti» del modello.`);}
   else if(ctx.atlante)for(const s of S)if(!ctx.atlante(a.serie,s))E(`${dove}: «${s}» non c'è tra ${SERIE3D[a.serie].toLowerCase()} dell'atlante 3D.`);
   if(ric&&S.length>8)A(dove+': a ogni partita si rimettono al posto 8 pezzi scelti a caso.');
   if(a.serie!=='modello')A(dove+': nel gioco restano solo le strutture che si vedono da fuori ruotando il modello (come nei giochi 3D di sempre).');
  }
  else if(a.motore==='vfn'){
   // v0.263.0: Vero, falso o non ricavabile. Brani brevi, ognuno con le sue frasi; la risposta è «vero», «falso» o «nr» (non ricavabile)
   const B=a.brani;
   if(!Array.isArray(B)||!B.length||B.length>30){E(dove+': «brani» da 1 a 30.');return;}
   const bid=new Set();
   B.forEach((b,j)=>{const db=`${dove}, brano ${j+1}`;
    if(!isObj(b)){E(db+': non è un oggetto.');return;}
    for(const k of Object.keys(b))if(!CAMPI_BRANO.includes(k))A(`${db}: campo «${k}» sconosciuto.`);
    if(typeof b.id!=='string'||!BID.test(b.id))E(db+': «id» da 1 a 12 caratteri, minuscole, cifre e trattini.');else if(bid.has(b.id))E(db+': «id» ripetuto.');else bid.add(b.id);
    if(b.titolo!=null&&!str(b.titolo,0,80))E(db+': «titolo» al massimo 80 caratteri.');
    if(!str(b.testo,20,2500))E(db+': «testo» (il brano) da 20 a 2500 caratteri.');
    if(b.fonte!=null&&!str(b.fonte,0,120))E(db+': «fonte» al massimo 120 caratteri.');
    const F=b.frasi;
    if(!Array.isArray(F)||!F.length||F.length>10){E(db+': «frasi» da 1 a 10.');return;}
    const fid=new Set();
    F.forEach((f,i)=>{const df=`${db}, frase ${i+1}`;
     if(!isObj(f)){E(df+': non è un oggetto.');return;}
     for(const k of Object.keys(f))if(!CAMPI_FRASE.includes(k))A(`${df}: campo «${k}» sconosciuto.`);
     if(typeof f.id!=='string'||!BID.test(f.id))E(df+': «id» da 1 a 12 caratteri, minuscole, cifre e trattini.');else if(fid.has(f.id))E(df+': «id» ripetuto.');else fid.add(f.id);
     if(!str(f.f,3,400))E(df+': «f» (la frase) da 3 a 400 caratteri.');
     if(!VFN_R.includes(f.r))E(df+': «r» è «vero», «falso» o «nr» (non ricavabile).');
     if(f.x==null)A(df+': senza «x» (la spiegazione), chi sbaglia non sa perché.');else if(!str(f.x,0,600))E(df+': «x» (la spiegazione) al massimo 600 caratteri.');
     if(f.rif!=null&&(typeof f.rif!=='string'||!RIF.test(f.rif)))E(df+': «rif» è l\'id di un quesito del satellite (es. «q.luiss.vf.12»).');
     if(f.stato!=null&&!STATI.includes(f.stato))E(`${df}: «stato» è uno di ${STATI.join(', ')}.`);
    });
    const r=new Set(F.map(f=>f.r));if(F.length>=3&&r.size<2)A(db+': tutte le frasi hanno la stessa risposta.');
   });
  }
  else if(a.motore==='leggigrafico'){
   // v0.264.0: Leggi il grafico. Ogni grafico ha i dati (barre, linee o torta), i modelli di domanda (le domande le calcola l'app) e,
   // se si vuole, domande scritte a mano (la prima risposta è la giusta)
   const G=a.grafici;
   if(!Array.isArray(G)||!G.length||G.length>30){E(dove+': «grafici» da 1 a 30.');return;}
   const gid=new Set();
   G.forEach((g,j)=>{const dg=`${dove}, grafico ${j+1}`;
    if(!isObj(g)){E(dg+': non è un oggetto.');return;}
    for(const k of Object.keys(g))if(!CAMPI_LG.includes(k))A(`${dg}: campo «${k}» sconosciuto.`);
    if(typeof g.id!=='string'||!BID.test(g.id))E(dg+': «id» da 1 a 12 caratteri, minuscole, cifre e trattini.');else if(gid.has(g.id))E(dg+': «id» ripetuto.');else gid.add(g.id);
    if(g.titolo!=null&&!str(g.titolo,0,80))E(dg+': «titolo» al massimo 80 caratteri.');
    if(g.fonte!=null&&!str(g.fonte,0,120))E(dg+': «fonte» al massimo 120 caratteri.');
    if(g.stato!=null&&!STATI.includes(g.stato))E(`${dg}: «stato» è uno di ${STATI.join(', ')}.`);
    if(g.rif!=null&&(typeof g.rif!=='string'||!RIF.test(g.rif)))E(dg+': «rif» è l\'id di un quesito del satellite (es. «q.luiss.graf.03»).');
    if(g.come!=null&&!LG_COME.includes(g.come))E(dg+': «come» è «grafico» o «tabella».');
    let gok=false;
    if(!isObj(g.grafico))E(dg+': «grafico» (i dati) obbligatorio.');
    else if(g.grafico.tipo==='funzione')E(dg+': «grafico.tipo» è «barre», «linee» o «torta» (le funzioni non hanno valori da leggere).');
    else{const n0=err.length;validaGrafico(g.grafico,dg,E);gok=err.length===n0;}
    const Mo=g.modelli??[],Dm=g.domande??[];
    if(!Array.isArray(Mo)||Mo.some(m=>!(m in MOD_LG))||new Set(Mo).size!==Mo.length){E(`${dg}: «modelli» è un elenco senza doppioni di ${Object.keys(MOD_LG).join(', ')}.`);return;}
    let usabili=0;
    if(gok)for(const m of Mo){if(possibili(g.grafico,m))usabili++;else A(`${dg}: il modello «${MOD_LG[m].n}» non si può usare con questi dati (servono almeno 3 categorie per massimo, minimo e quota, valori diversi da zero per i rapporti…).`);}
    if(!Array.isArray(Dm)||Dm.length>10){E(dg+': «domande» (scritte a mano) al massimo 10.');return;}
    const did=new Set();
    Dm.forEach((q,i)=>{const dq=`${dg}, domanda ${i+1}`;
     if(!isObj(q)){E(dq+': non è un oggetto.');return;}
     for(const k of Object.keys(q))if(!CAMPI_LGD.includes(k))A(`${dq}: campo «${k}» sconosciuto.`);
     if(typeof q.id!=='string'||!BID.test(q.id)||q.id in MOD_LG)E(dq+': «id» da 1 a 12 caratteri, minuscole, cifre e trattini, diverso dai nomi dei modelli.');else if(did.has(q.id))E(dq+': «id» ripetuto.');else did.add(q.id);
     if(!str(q.d,3,400))E(dq+': «d» (la domanda) da 3 a 400 caratteri.');
     if(!Array.isArray(q.o)||q.o.length<2||q.o.length>5||q.o.some(o=>!str(o,1,120)))E(dq+': «o» da 2 a 5 risposte (la prima è la giusta), al massimo 120 caratteri.');
     else if(new Set(q.o.map(o=>o.trim().toLowerCase())).size!==q.o.length)E(dq+': risposte ripetute.');
     if(q.x==null)A(dq+': senza «x» (la spiegazione), chi sbaglia non sa perché.');else if(!str(q.x,0,600))E(dq+': «x» al massimo 600 caratteri.');
     if(q.rif!=null&&(typeof q.rif!=='string'||!RIF.test(q.rif)))E(dq+': «rif» è l\'id di un quesito del satellite.');
     if(q.stato!=null&&!STATI.includes(q.stato))E(`${dq}: «stato» è uno di ${STATI.join(', ')}.`);
    });
    if(gok&&!usabili&&!Dm.length)E(dg+': nessuna domanda: scegli almeno un modello che si possa usare o scrivi una domanda.');
   });
  }
  else if(a.motore==='calcolo'){
   // v0.266.0: Calcolo a mente. I modelli sono codice (js/calcolo.js): il pacchetto sceglie quali, il livello, quante domande e la modalità
   const Mo=a.modelli;
   if(!Array.isArray(Mo)||!Mo.length||Mo.some(m=>!(m in MOD_CA))||new Set(Mo).size!==Mo.length)E(`${dove}: «modelli» è un elenco senza doppioni di ${Object.keys(MOD_CA).join(', ')}.`);
   if(![1,2,3].includes(a.livello))E(dove+': «livello» è 1, 2 o 3.');
   if(a.domande!=null&&!(Number.isInteger(a.domande)&&a.domande>=5&&a.domande<=20))E(dove+': «domande» (quante per partita) da 5 a 20.');
   if(a.modo!=null&&!['esatto','stima'].includes(a.modo))E(dove+': «modo» è «esatto» o «stima».');
   if(a.modo==='stima'&&Array.isArray(Mo))for(const m of Mo)if(m in MOD_CA&&!conStima(m))E(`${dove}: il modello «${MOD_CA[m].n}» non ha la stima (i suoi numeri sono già tondi): toglilo o usa la modalità «esatto».`);
   if(a.rif!=null){if(!isObj(a.rif))E(dove+': «rif» è {modello: id del quesito del satellite}.');
    else for(const [k,v] of Object.entries(a.rif)){if(!Array.isArray(Mo)||!Mo.includes(k))E(`${dove}: «rif.${k}»: il modello non è tra quelli scelti.`);else if(typeof v!=='string'||!RIF.test(v))E(`${dove}: «rif.${k}» è l'id di un quesito del satellite (es. «q.luiss.calc.05»).`);}}
  }
  else if(a.motore==='ordina'){
   // v0.267.0: Metti in fila. «elementi» nell'ordine giusto (3–8); «indizi» per lo studente; «vincoli» gli stessi indizi per il codice:
   // se ci sono, la fila scritta deve rispettarli ed essere l'unica possibile (js/ordina.js); «estremi» le parole dei due capi della fila
   const X=a.esercizi;
   if(!Array.isArray(X)||!X.length||X.length>60){E(dove+': «esercizi» da 1 a 60.');return;}
   const eid=new Set();
   X.forEach((x,j)=>{const de=`${dove}, esercizio ${j+1}`;
    if(!isObj(x)){E(de+': non è un oggetto.');return;}
    for(const k of Object.keys(x))if(!CAMPI_OR.includes(k))A(`${de}: campo «${k}» sconosciuto.`);
    if(typeof x.id!=='string'||!BID.test(x.id))E(de+': «id» da 1 a 12 caratteri, minuscole, cifre e trattini.');else if(eid.has(x.id))E(de+': «id» ripetuto.');else eid.add(x.id);
    if(!str(x.consegna,8,200))E(de+': «consegna» da 8 a 200 caratteri (es. «Metti in fila i cinque amici, dal primo all\'ultimo»).');
    if(!Array.isArray(x.indizi)||!x.indizi.length||x.indizi.length>10||x.indizi.some(t=>!str(t,3,200)))E(de+': «indizi» da 1 a 10, ognuno da 3 a 200 caratteri.');
    const El=x.elementi,n=Array.isArray(El)?El.length:0;
    if(!Array.isArray(El)||n<3||n>OR_MAX||El.some(t=>!str(t,1,60))){E(`${de}: «elementi» da 3 a ${OR_MAX}, nell'ordine giusto, al massimo 60 caratteri.`);return;}
    if(new Set(El.map(t=>t.trim().toLowerCase())).size!==n)E(de+': elementi ripetuti.');
    if(x.estremi!=null&&(!Array.isArray(x.estremi)||x.estremi.length!==2||x.estremi.some(t=>!str(t,1,24))))E(de+': «estremi» sono due parole per i capi della fila (es. ["davanti", "in fondo"]), al massimo 24 caratteri.');
    if(x.vincoli==null)A(de+': senza «vincoli» non si controlla che la soluzione sia unica.');
    else if(!Array.isArray(x.vincoli)||x.vincoli.length>20)E(de+': «vincoli» al massimo 20.');
    else{let forma=true;x.vincoli.forEach((v,i)=>{const e=vincoloErr(v,n);if(e.length){forma=false;E(`${de}, vincolo ${i+1}: ${e.join('; ')}.`);}});
     if(forma){const c=orControlla(n,x.vincoli);
      if(c.rotti.length)E(`${de}: la fila scritta non rispetta ${c.rotti.map(i=>`il vincolo ${i+1} («${vincoloTxt(x.vincoli[i],El)}»)`).join(', ')}.`);
      else if(!c.ok)E(`${de}: con questi vincoli la fila non è unica (va bene anche: ${[...Array(n).keys()].map(k=>El[c.altra.indexOf(k)]).join(', ')}): aggiungi un indizio.`);}}
    if(x.x==null)A(de+': senza «x» (la spiegazione), chi sbaglia non sa come si ragiona.');else if(!str(x.x,0,800))E(de+': «x» al massimo 800 caratteri.');
    if(x.rif!=null&&(typeof x.rif!=='string'||!RIF.test(x.rif)))E(de+': «rif» è l\'id di un quesito del satellite (es. «q.luiss.neg.21»).');
    if(x.stato!=null&&!STATI.includes(x.stato))E(`${de}: «stato» è uno di ${STATI.join(', ')}.`);
    if(x.fonte!=null&&!str(x.fonte,0,120))E(de+': «fonte» al massimo 120 caratteri.');
   });
  }
  else if(a.motore==='errore'){
   // v0.268.0: Trova l'errore. Un calcolo o un ragionamento in 3–8 passaggi; «sbagliato» è il NUMERO (da 1) del primo passaggio sbagliato
   // (quelli dopo possono trascinarsi l'errore); «corretto» è come andava scritto quel passaggio; «x» la spiegazione; «testo» il problema
   const X=a.esercizi;
   if(!Array.isArray(X)||!X.length||X.length>60){E(dove+': «esercizi» da 1 a 60.');return;}
   const eid=new Set();
   X.forEach((x,j)=>{const de=`${dove}, esercizio ${j+1}`;
    if(!isObj(x)){E(de+': non è un oggetto.');return;}
    for(const k of Object.keys(x))if(!CAMPI_ER.includes(k))A(`${de}: campo «${k}» sconosciuto.`);
    if(typeof x.id!=='string'||!BID.test(x.id))E(de+': «id» da 1 a 12 caratteri, minuscole, cifre e trattini.');else if(eid.has(x.id))E(de+': «id» ripetuto.');else eid.add(x.id);
    if(!str(x.titolo,3,80))E(de+': «titolo» da 3 a 80 caratteri (es. «Sconto e IVA»).');
    if(x.testo!=null&&!str(x.testo,0,600))E(de+': «testo» (il problema) al massimo 600 caratteri.');
    const Ps=x.passaggi,n=Array.isArray(Ps)?Ps.length:0;
    if(!Array.isArray(Ps)||n<ER_MIN||n>ER_MAX||Ps.some(t=>!str(t,1,200))){E(`${de}: «passaggi» da ${ER_MIN} a ${ER_MAX}, ognuno al massimo 200 caratteri.`);return;}
    if(new Set(Ps.map(t=>t.trim())).size!==n)E(de+': passaggi ripetuti.');
    if(!(Number.isInteger(x.sbagliato)&&x.sbagliato>=1&&x.sbagliato<=n))E(`${de}: «sbagliato» è il numero del primo passaggio sbagliato, da 1 a ${n}.`);
    if(!str(x.corretto,1,200))E(de+': «corretto» (il passaggio scritto giusto) da 1 a 200 caratteri.');
    else if(Number.isInteger(x.sbagliato)&&Ps[x.sbagliato-1]&&x.corretto.trim()===Ps[x.sbagliato-1].trim())E(de+': «corretto» è uguale al passaggio sbagliato.');
    if(!str(x.x,1,800))E(de+': «x» (la spiegazione dell\'errore) da 1 a 800 caratteri.');
    if(x.rif!=null&&(typeof x.rif!=='string'||!RIF.test(x.rif)))E(de+': «rif» è l\'id di un quesito del satellite (es. «q.luiss.calc.05»).');
    if(x.stato!=null&&!STATI.includes(x.stato))E(`${de}: «stato» è uno di ${STATI.join(', ')}.`);
    if(x.fonte!=null&&!str(x.fonte,0,120))E(de+': «fonte» al massimo 120 caratteri.');
   });
  }
  else if(a.motore==='seallora'){
   // v0.265.0: Smonta il «se… allora». Ogni frase condizionale con 1–4 domande, una per tipo (che cosa segue, negazione, contronominale,
   // che cosa non segue); la prima risposta è la giusta; «schema» (facoltativo) si legge dopo la risposta
   const Fr=a.frasi;
   if(!Array.isArray(Fr)||!Fr.length||Fr.length>30){E(dove+': «frasi» da 1 a 30.');return;}
   const fid=new Set();
   Fr.forEach((fr,j)=>{const df=`${dove}, frase ${j+1}`;
    if(!isObj(fr)){E(df+': non è un oggetto.');return;}
    for(const k of Object.keys(fr))if(!CAMPI_SA.includes(k))A(`${df}: campo «${k}» sconosciuto.`);
    if(typeof fr.id!=='string'||!BID.test(fr.id))E(df+': «id» da 1 a 12 caratteri, minuscole, cifre e trattini.');else if(fid.has(fr.id))E(df+': «id» ripetuto.');else fid.add(fr.id);
    if(!str(fr.f,8,300))E(df+': «f» (la frase) da 8 a 300 caratteri.');
    if(fr.schema!=null&&!str(fr.schema,0,300))E(df+': «schema» al massimo 300 caratteri.');
    if(fr.fonte!=null&&!str(fr.fonte,0,120))E(df+': «fonte» al massimo 120 caratteri.');
    const D=fr.domande;
    if(!Array.isArray(D)||!D.length||D.length>4){E(df+': «domande» da 1 a 4.');return;}
    const tipi=new Set();
    D.forEach((q,i)=>{const dq=`${df}, domanda ${i+1}`;
     if(!isObj(q)){E(dq+': non è un oggetto.');return;}
     for(const k of Object.keys(q))if(!CAMPI_SAD.includes(k))A(`${dq}: campo «${k}» sconosciuto.`);
     if(!(q.tipo in SA_TIPI))E(`${dq}: «tipo» è uno di ${Object.keys(SA_TIPI).join(', ')}.`);else if(tipi.has(q.tipo))E(dq+': c\'è già una domanda di questo tipo per la frase.');else tipi.add(q.tipo);
     if(q.d!=null&&!str(q.d,3,300))E(dq+': «d» (la domanda) da 3 a 300 caratteri.');
     if(q.tipo==='segue'&&q.d==null)E(dq+': per «segue» scrivi la domanda con il fatto in più (es. «Oggi non ha l\'ombrello. Che cosa ne segue?»).');
     if(!Array.isArray(q.o)||q.o.length<2||q.o.length>5||q.o.some(o=>!str(o,1,200)))E(dq+': «o» da 2 a 5 risposte (la prima è la giusta), al massimo 200 caratteri.');
     else if(new Set(q.o.map(o=>o.trim().toLowerCase())).size!==q.o.length)E(dq+': risposte ripetute.');
     if(q.x==null)A(dq+': senza «x» (la spiegazione), chi sbaglia non sa perché.');else if(!str(q.x,0,600))E(dq+': «x» al massimo 600 caratteri.');
     if(q.rif!=null&&(typeof q.rif!=='string'||!RIF.test(q.rif)))E(dq+': «rif» è l\'id di un quesito del satellite (es. «q.luiss.cond.16»).');
     if(q.stato!=null&&!STATI.includes(q.stato))E(`${dq}: «stato» è uno di ${STATI.join(', ')}.`);
    });
   });
  }
  else if(a.motore==='html'){
   // v0.163.0: gioco HTML con il suo codice, isolato (gioco/index.html): file iniziale, dati facoltativi per il gioco
   if(typeof a.file!=='string'||!/\.html$/.test(a.file)||!(isObj(F)&&a.file in F))E(dove+': «file» è il file .html iniziale del gioco, elencato in «file».');
   if(a.dati!=null){let n=0;try{n=JSON.stringify(a.dati).length;}catch(e){n=Infinity;}if(!(isObj(a.dati)||Array.isArray(a.dati))||n>65536)E(dove+': «dati» è un oggetto o un elenco JSON di al massimo 64 KB.');}
   if(a.fonte!=null&&!str(a.fonte,0,300))E(dove+': «fonte» al massimo 300 caratteri.');
   if(a.stato!=null&&!STATI.includes(a.stato))E(`${dove}: «stato» è uno di ${STATI.join(', ')}.`);
   A(dove+': il codice del gioco non viene controllato: gira isolato (senza rete, senza account né salvataggi), ma carica solo giochi di cui ti fidi. Il gioco manda le risposte con DEXTERA.risposta(id, giusta) e la fine con DEXTERA.fine(punti, totale).');
  }
 });
 if(HTMLG)for(const p of Object.keys(isObj(F)?F:{}))usati.add(p); // i file di un gioco HTML li usa il suo codice
 if(isObj(F))for(const p of Object.keys(F))if(!usati.has(p))A(`File «${p}» elencato ma non usato (né da una domanda né come modello).`);
 return {err,avv};
}

// impronta sha256 in esadecimale (browser e Node 20+)
export async function sha256(buf){
 const h=await crypto.subtle.digest('SHA-256',buf instanceof ArrayBuffer?buf:buf.buffer?buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength):buf);
 return [...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join('');
}
// v0.269.0: file che un manifesto senza «file» usa davvero (modello, immagini di attività e domande; un gioco HTML li usa tutti).
// «domande» non è sempre un elenco: in «Calcolo a mente» è il numero di domande per partita (era il bug «number 10 is not iterable»).
export function fileUsati(m,paths){
 const used=new Set();if(!m||typeof m!=='object')return used;
 if(m.modello&&m.modello.file)used.add(m.modello.file);
 const att=Array.isArray(m.attivita)?m.attivita:[];
 if(att.some(a=>a&&a.motore==='html'))for(const p of paths||[])used.add(p);
 for(const a of att){if(!a||typeof a!=='object')continue;if(typeof a.img==='string')used.add(a.img);
  for(const q of Array.isArray(a.domande)?a.domande:[])if(q&&typeof q.img==='string')used.add(q.img);}
 return used;
}

// id delle domande nell'app: «q.pk.<pacchetto>.<attività>.<domanda>» (maestria e ripasso su questa chiave, uguale tra le versioni)
export const qId=(p,a,q,j)=>`q.pk.${p}.${a}.${q.id||String(j+1)}`;
// percorso del file nell'archivio (bucket dextera-pacchetti): «<id>/<versione>/<file>»; i file di una versione pubblicata non cambiano
export const percorso=(m,f)=>`${m.id}/${m.versione}/${f}`;
// chiave di maestria di una parte del modello di un pacchetto: «pk.<pacchetto>.<parte>» (uguale tra le versioni)
export const parteId=(p,b)=>`pk.${p}.${slugParte(b)}`.slice(0,120);
