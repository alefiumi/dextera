/* Gestionale, rilascio 5, prima parte: struttura dei corsi e dei percorsi (scheda «Struttura», file 20261205090000_dextera_struttura.sql).
   La base sono i file del repository (content/mappa.json, content/percorsi/*.json); il gestionale scrive una bozza nel database (tabella
   nodes, una riga per nodo cambiato), «Pubblica» crea una versione numerata (releases) che l'app scarica e applica sopra i file, anche
   offline (js/struttura.js). Si può tornare a una versione di prima ed esportare una versione per riportarla nei file
   (atlante/build/importa_struttura.py). Domande e casi clinici (seconda parte) sono in admin/domande.js. */
import {applica,indice,RISERVATI} from '../js/struttura.js';
import {scambioHtml,scambioChange,scambioSubmit,leggiFile} from './scambio.js';
import {schedeHtml,schedeClick,schedeInput,schedeChange,schedeDirty,lgBtn,lgPuo} from './schede.js'; // v0.230.0: editor delle schede di «Leggi e guarda»
import {dcHtml,dqFormHtml,dqControlli,dqClick,dqChange,dqToggle,dqSubmit,dqLeggi,dqInput,casiDi,nomeRiga,quizFiles,casiFiles} from './domande.js';
import {copiaStruttura} from './archivio.js'; // v0.204.0: ciò che si elimina va nel cestino

export const SQL_CORSO='supabase/migrations/20270214090000_dextera_permessi_corso.sql'; // v0.233.0
export const SQL6='supabase/migrations/20261205090000_dextera_struttura.sql',SQL7='supabase/migrations/20261206090000_dextera_domande.sql',SQL8='supabase/migrations/20270103090000_dextera_catalogo.sql';
let H=null; // {V, $, esc, day, status, say, errText, render}
export const initStruttura=h=>{H=h;};
const SQL_ENTE='supabase/migrations/20270129090000_dextera_ente_galassie.sql';
export const hh=()=>H;
const missing=e=>/PGRST202|Could not find the function|schema cache/i.test(((e&&e.message)||'')+' '+((e&&e.code)||''));
// senza il file della seconda parte il server rifiuta le righe di domande e casi con i controlli della prima
const vecchio=e=>/nodes_tipo_check|nodes_check|nodes_id_check/.test(((e&&e.message)||''))||((e&&e.hint)==='dextera_nodo_id'&&H.V.sx?.edit?.kind);
// senza il file del catalogo (v0.175.0) il server rifiuta il tipo «percorso» con i controlli di prima
const senzaCat=e=>/nodes_tipo_dx|nodes_ambito_tipo_dx|nodes_id_dx/.test(((e&&e.message)||''))||((e&&e.hint)==='dextera_nodo_id'&&H.V.sx?.edit?.amb==='catalogo');
export const errS=e=>missing(e)?'Sul server manca il file '+SQL6+': l\'autore deve applicarlo dallo SQL Editor di Supabase.':
 senzaCat(e)?'Sul server manca il file '+SQL8+' (catalogo dei percorsi): l\'autore deve applicarlo dallo SQL Editor di Supabase dopo aver pubblicato l\'app.':
 vecchio(e)?'Sul server manca il file '+SQL7+' (domande e casi): l\'autore deve applicarlo dallo SQL Editor di Supabase.':H.errText(e);
export const STRUTTURA_HINT={dextera_permesso_corso:'Non hai il permesso di cambiare le schede di questo satellite (lo dà il super amministratore in «Ruoli e permessi»).',dextera_nodo:'Dati del nodo non validi.',dextera_nodo_id:'Id non valido: lettere minuscole, numeri e trattini (massimo 40); per un passo «<satellite>.<numero>».',
 dextera_nodo_campo:'Questo campo non si può cambiare dal gestionale.',dextera_schede:'Schede di «Leggi e guarda» non valide: da 1 a 20 schede con titolo (al massimo 120 caratteri) e testo (al massimo 2000), niente HTML. Se il problema resta, sul server manca il file 20270211090000_dextera_schede.sql.',dextera_strategia:'Strategia non valida: al massimo 2000 caratteri, niente HTML.',dextera_nodo_nome:'Il nome va da 1 a 120 caratteri.',
 dextera_nodo_nuovo:'Nodo nuovo incompleto: servono il nome e il genitore (per un passo anche numero e tipo, per un corso il modulo).',
 dextera_nodo_troppi:'La bozza ha già 3000 nodi: pubblica o togli qualcosa.',dextera_versione_struttura:'Questa versione non esiste.',
 dextera_domanda_id:'Id della domanda non valido.',dextera_opzioni:'Numero di opzioni non valido: da 2 a 6.',dextera_domanda:'Domanda incompleta: servono passo, domanda, da 2 a 6 opzioni diverse e la spiegazione.',
 dextera_caso_id:'Id del caso non valido.',dextera_percorso_id:'Id del percorso non valido: lettere minuscole, numeri e trattini (massimo 30), non un nome riservato.',
 dextera_percorso_base:'Il percorso completo non si toglie né si nasconde: è quello di partenza di tutti.',dextera_caso:'Caso incompleto: servono almeno un indizio, la risposta (tra le opzioni), opzioni diverse e la spiegazione.',
 dextera_ente_contenuti:'Non puoi cambiare i contenuti di questo ente: serve il permesso dei contenuti (referente, LDM).',dextera_ente_galassia:'Questa galassia non è dell\'ente: si cambiano solo le galassie dell\'ente.',
 dextera_ente_solo_galassie:'Materie, domande e casi clinici sono di Dextera: l\'ente sceglie che cosa includere ma non li cambia.',dextera_ente_galassia_id:'Id non valido: comincia con l\'id dell\'ente e un trattino, poi lettere minuscole, numeri e trattini (massimo 30).',
 dextera_percorso_esiste:'Questo id è già usato da un\'altra galassia: scegline un altro.'};

/* ---------- file del repository (letti solo qui) ---------- */
const J=f=>fetch('../content/'+f,{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error(f+': HTTP '+r.status);return r.json();});
export const clone=o=>JSON.parse(JSON.stringify(o));
export const F={mappa:null,perc:{},cat:[],catAll:[],lez:null,mod:{}};
async function files(){
 if(F.mappa)return;
 const [idx,m,lez]=await Promise.all([J('index.json'),J('mappa.json'),J('lezioni.json')]);
 F.catAll=(idx.percorsi||[]).filter(x=>x&&x.id);F.cat=F.catAll.filter(x=>x.file);F.mappa=m;F.lez=lez;
 await Promise.all(F.cat.map(async x=>{F.perc[x.id]=await J(x.file);}));
}
export const isQuiz=c=>!!(c&&(c.quiz||c.id==='ucbm'));
// opzioni ammesse per una domanda di un corso a quiz: 5 (Test UCBM, MCB) o quelle del corso nella mappa (galassia LUISS: 3 o 4)
export const quizOpt=c=>Array.isArray(c?.opzioni)&&c.opzioni.length?c.opzioni:[5];
export const quizOptTxt=c=>{const n=quizOpt(c);return n.length>1?n.slice(0,-1).join(', ')+' o '+n.at(-1):String(n[0]);};
const OPZ=[['5','5 opzioni'],['4','4 opzioni'],['3','3 opzioni'],['3,4','3 o 4 opzioni'],['4,5','4 o 5 opzioni']];
const MODS=[['corpo','Apparato muscolo-scheletrico (figura del corpo)'],['cervello','Neurologia (figura del cervello)'],['cuore','Cuore e vasi (figura del cuore)'],['polmoni','Respiratorio (figura dei polmoni)'],['quiz','Corso a quiz (senza figura)']];
const TIPI={corpo:['ossa','reperi','muscoli','connessioni','funzione','progetto'],cervello:['strutture','dove','funzione','lesione','connessioni','progetto'],
 cuore:['strutture','descrizione','progetto'],polmoni:['strutture','descrizione','progetto'],quiz:['concetti','applicazione','test']}; // quiz: v0.213.0, attività delle materie a quiz dell'ente
const TNOME={ossa:'Ossa',reperi:'Reperi',muscoli:'Muscoli',connessioni:'Connessioni',funzione:'Funzione',progetto:'Caso clinico',strutture:'Strutture',dove:'Dove si trova',
 lesione:'Se si danneggia',descrizione:'Descrizione',concetti:'Concetti',applicazione:'Applicazione',test:'Quesiti del test'};
// strutture che un passo può avere, con il nome italiano: {id: nome}
export async function modulo(mod){
 if(F.mod[mod])return F.mod[mod];
 const r={st:{},mu:{},re:{},ne:{},casi:[]};
 if(mod==='cervello'){for(const [id,x] of Object.entries(F.lez.neuro||{}))r.ne[id]=x.n;r.casi=(F.lez.casi_neuro||[]).map(c=>({id:c.id,a:c.a}));}
 else if(mod){const m=await J(mod+'.json');for(const x of m.structures||[])r.st[x.id]=x.n;for(const x of m.muscles||[])r.mu[x.id]=x.n;r.casi=(m.cases||[]).map(c=>({id:c.id,a:c.a}));r.full=m.cases||[];
  if(mod==='corpo')for(const [id,x] of Object.entries(F.lez.reperi||{}))r.re[id]=x.n;}
 return F.mod[mod]=r;
}
// strutture adatte al tipo di passo
function scelta(mod,tipo){
 const M=F.mod[mod];if(!M)return {};
 if(mod==='cervello')return M.ne;
 if(mod==='corpo'){if(tipo==='ossa')return Object.fromEntries(Object.entries(M.st).filter(([k])=>k.startsWith('o.')));if(tipo==='reperi')return M.re;return M.mu;}
 return M.st;
}
export const tutteNomi=mod=>{const M=F.mod[mod];return M?{...M.st,...M.mu,...M.re,...M.ne}:{};};

/* ---------- bozza applicata ai file ---------- */
export const S=()=>H.V.sx;
// v0.211.0: Struttura dello staff dell'ente (S().ente): le stesse chiamate vanno alle funzioni dell'ente, che controllano che la galassia sia sua
export const rpcN=(n,a)=>{const e=S()?.ente,g=S()?.corso;
 // v0.233.0: chi ha il permesso «schede» per una galassia (📖 Schede, admin/corso-schede.js): funzioni dextera_corso_* con la galassia
 if(g)return H.V.sb.rpc(n.replace('dextera_admin_','dextera_corso_'),{p_galassia:g,...a});
 return H.V.sb.rpc(e?n.replace('dextera_admin_','dextera_ente_'):n,e?{p_ente:e,...a}:a);};
export const enteSx=()=>S()?.ente||null;
export const rowsOf=()=>S()?.bozza||[];
export const rowOf=(amb,id)=>rowsOf().find(r=>r.ambito===amb&&r.id===id);
// struttura come la vedrà l'app: file + bozza (oppure + una versione)
// anche il catalogo (Universo, v0.175.0): W.cat come lo vedrà l'app, e un percorso vuoto per ogni voce senza file
function vista(righe=rowsOf()){
 const m=clone(F.mappa),p=clone(F.perc),cat=clone(F.catAll);
 const err=applica(m,p,righe.map(r=>({ambito:r.ambito,id:r.id,tipo:r.tipo,dati:r.dati,nuovo:r.nuovo,tolto:r.tolto})),{cat});
 return {m,p,err,I:indice(m),cat};
}
// nome di un percorso: bozza, poi file, poi id
const catNome=(pid,W)=>(W||vista()).cat.find(x=>x.id===pid)?.nome||F.catAll.find(x=>x.id===pid)?.nome||pid;
export const rawNodi=pid=>F.perc[pid]?.nodi||[];
export const vistaSx=r=>vista(r),RISERVATI_ID=RISERVATI;
const corsoDi=(I,id)=>{let x=I.get(id);while(x&&x.par)x=I.get(x.par.id);return x?x.n:null;};
export const rawI=()=>F._ri||(F._ri=indice(F.mappa));

/* ---------- caricamento ---------- */
export async function loadStruttura(){
 const V=H.V;
 try{await files();}catch(e){V.sx={err:'Non riesco a leggere i file dei contenuti: '+e.message,ente:V.sxEnte||null};if(V.tab==='str'||V.tab==='uni'||V.tab==='enti')H.render();return;}
 const corso=(V.tab==='sch'||V.tab==='ed')&&V.sxCorso||null; // v0.246.0: anche l'editor delle galassie in modalità «solo contenuti» // v0.233.0: solo le schede di una galassia (📖 Schede)
 const ente=corso?null:V.sxEnte||null; // v0.211.0: galassie di un ente (V.sxEnte lo mette la scheda dell'ente)
 const {data:d0,error}=corso?await V.sb.rpc('dextera_corso_struttura',{p_galassia:corso}):ente?await V.sb.rpc('dextera_ente_struttura',{p_ente:ente}):await V.sb.rpc('dextera_admin_struttura');const data=d0||{};
 if(corso){V.sx=error?{err:missing(error)?'Sul server manca il file '+SQL_CORSO+': l\'autore deve applicarlo dallo SQL Editor (dopo aver pubblicato l\'app 0.233.0).':errS(error),corso}:{err:null,bozza:data.bozza||[],versioni:[],ultima:data.ultima||null,sel:'mappa',edit:null,open:{},dq:null,studia:null,enti:[],ente:null,en:null,corso,
   satelliti:data.satelliti||[],tutte:!!data.tutte,lg:V.sx?.corso===corso?V.sx.lg:null};
  if(V.tab==='sch'||V.tab==='ed')H.render();return;}
 const o=V.sx&&(V.sx.ente||null)===ente?V.sx:{};
 V.sx=error?{err:ente&&missing(error)?'Sul server manca il file '+SQL_ENTE+': l\'autore deve applicarlo dallo SQL Editor (dopo aver pubblicato l\'app 0.211.0).':errS(error),ente}
  :{err:null,bozza:data.bozza||[],versioni:data.versioni||[],ultima:data.ultima||null,sel:V.sxSel||o.sel||'uni',edit:V.sxSel?null:(o.edit||null),open:o.open||{},dq:o.dq||null,studia:ente?null:o.studia,enti:ente?[{id:ente,nome:data.nome,percorsi:[]}]:o.enti,
   ente,en:ente?{nome:data.nome,mie:data.mie||[],comprate:data.comprate||[],limite:data.limite??null,admin:!!data.admin}:null};
 V.sxSel=null;
 if(!error&&!['uni','mappa','dc'].includes(V.sx.sel)&&!vista().p[V.sx.sel])V.sx.sel='uni';
 // contenuti di Studia (testi e video) per l'albero dell'Universo: una volta sola (senza il loro file l'albero li salta)
 if(!error&&V.sx.enti===undefined){const r=await V.sb.rpc('dextera_admin_enti');V.sx.enti=r.error?[]:(r.data?.enti||[]).filter(e=>!e.archiviato).map(e=>({id:e.id,nome:e.nome,percorsi:e.percorsi||[]}));}
 if(!error&&V.sx.studia===undefined){const r=await V.sb.rpc('dextera_admin_studia');V.sx.studia=r.error?null:(r.data?.items||[]);}
 // attività e domande dei corsi a quiz (dai file dei quesiti) per i numeri dell'Universo
 if(!error&&V.sx.sel==='uni'&&!F.Q)await quizFiles().catch(()=>{});
 // nomi delle strutture dei moduli usati dai passi della bozza (servono ai controlli)
 if(!error){const W=vista();const mods=new Set(rowsOf().filter(r=>r.ambito==='mappa').map(r=>corsoDi(W.I,r.id)?.modulo).filter(m=>m&&TIPI[m]));
  await Promise.all([...mods].map(m=>modulo(m).catch(()=>{})));
  // domande e casi nella bozza (o la vista aperta): servono quesiti dei corsi a quiz e casi completi per i controlli
  if(V.sx.sel==='dc'||rowsOf().some(r=>r.ambito==='domande'||r.ambito==='casi'))await Promise.all([quizFiles(),casiFiles()]).catch(()=>{});}
 if(V.tab==='str'||V.tab==='uni'||V.tab==='ed'||ente&&V.tab==='enti')H.render(); // v0.243.0: anche l'editor delle galassie dopo un salvataggio
}

/* ---------- differenze e controlli ---------- */
const key=r=>r.ambito+'\u0000'+r.id;
export const canon=o=>JSON.stringify(o,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(x=>[x,v[x]])):v);
const sig=r=>canon([r.tipo,r.dati||{},!!r.nuovo,!!r.tolto]);
// v0.211.0: di chi è una riga (null = Dextera): voce del catalogo con «ente», righe di una galassia dell'ente
// v0.213.0: materie (e ciò che contengono), domande dei loro passi e casi con dati.ente sono dell'ente
const corsoEnte=(id,W,Wu)=>{const x=W.I.has(id)?W:Wu();return corsoDi(x.I,id)?.ente||null;};
function ownerOf(r,W,Wu){if(r.ambito==='casi')return r.dati?.ente||null;if(r.ambito==='mappa')return r.tipo==='corso'&&r.dati?.ente||corsoEnte(r.id,W,Wu);
 if(r.ambito==='domande')return r.dati?.passo?corsoEnte(r.dati.passo,W,Wu):null;const id=r.ambito==='catalogo'?r.id:r.ambito;
 return W.cat.find(c=>c.id===id)?.ente||(r.ambito==='catalogo'?r.dati?.ente:null)||Wu().cat.find(c=>c.id===id)?.ente||null;}
// modifiche non pubblicate: in Struttura di Dextera solo le sue (perEnte: {ente: n} di quelle degli enti), nella Struttura dell'ente le sue
function diff(perEnte){
 const A=new Map((S().ultima?.struttura||[]).map(r=>[key(r),r])),B=new Map(rowsOf().map(r=>[key(r),r])),L=[],W=vista();let wu=null;const Wu=()=>wu||(wu=vista(S().ultima?.struttura||[])),mio=r=>{const o=ownerOf(r,W,Wu);
  if(S().ente)return o===S().ente;if(o){if(perEnte)perEnte[o]=(perEnte[o]||0)+1;return false;}return true;};
 const nome=r=>{if(r.ambito==='domande'||r.ambito==='casi')return nomeRiga(r);if(r.ambito==='catalogo')return catNome(r.id,W);return W.I.get(r.id)?.n.nome||rawI().get(r.id)?.n.nome||r.id;};
 const dove=r=>r.ambito==='mappa'?'Mappa':r.ambito==='domande'?'Domande':r.ambito==='casi'?'Casi clinici':r.ambito==='catalogo'?'Galassie':'Percorso '+catNome(r.ambito,W);
 for(const [k,r] of B){const a=A.get(k);if(a&&sig(a)===sig(r))continue;if(!mio(r))continue;
  L.push(`${dove(r)} · ${r.tipo} «${nome(r)}»: ${r.tolto?'tolto':r.nuovo?'nuovo':a?'cambiato di nuovo':'cambiato'}`);}
 for(const [k,a] of A)if(!B.has(k)&&mio(a))L.push(`${dove(a)} · ${a.tipo} «${nome(a)}»: di nuovo come nei file`);
 return L;
}
function controlli(){
 const W=vista(),E=W.err.map(e=>'Mappa: '+e),A=[];
 const cnt=new Map();for(const c of W.m.corsi){const ids=[c.id];for(const p of c.pianeti||[]){ids.push(p.id);for(const s of p.satelliti||[]){ids.push(s.id);for(const ps of s.passi||[])ids.push(ps.id);}}
  for(const i of ids)cnt.set(i,(cnt.get(i)||0)+1);}
 for(const [i,n] of cnt)if(n>1)E.push(`Mappa: l'id «${i}» compare ${n} volte`);
 for(const r of rowsOf()){
  if(r.ambito==='mappa'&&!r.tolto){
   const x=W.I.get(r.id);if(!x)continue;const c=corsoDi(W.I,r.id);
   if(r.nuovo&&r.tipo==='corso'&&!(x.n.pianeti||[]).length)A.push(`Il corso «${x.n.nome}» non ha pianeti`);
   if(r.nuovo&&r.tipo==='pianeta'&&!(x.n.satelliti||[]).length)A.push(`Il pianeta «${x.n.nome}» non ha satelliti`);
   if(r.nuovo&&r.tipo==='satellite'&&!isQuiz(c)&&!(x.n.passi||[]).length)A.push(`Il satellite «${x.n.nome}» non ha passi`);
   if(r.tipo==='passo'&&c&&TIPI[c.modulo]&&F.mod[c.modulo]){
    const N=tutteNomi(c.modulo);
    if(Array.isArray(x.n.strutture)){const no=x.n.strutture.filter(s=>!N[s]&&!s.startsWith('q.'));if(no.length)E.push(`Passo «${x.n.nome}» (${r.id}): strutture che non ci sono nel modulo ${c.modulo}: ${no.slice(0,5).join(', ')}`);
     if(!x.n.strutture.length&&!x.n.salta&&x.n.tipo!=='progetto')A.push(`Passo «${x.n.nome}» (${r.id}) senza strutture: segnalo «da saltare» o aggiungine`);}
    const ci=new Set(casiDi(c.modulo).map(k=>k.id));const nc=(x.n.casi||[]).filter(k=>!ci.has(k));if(nc.length)E.push(`Passo «${x.n.nome}»: casi che non ci sono: ${nc.join(', ')}`);
   }
  }
 }
 for(const x of W.cat){const r=rowOf('catalogo',x.id);if(!r||r.tolto)continue;
  if(!x.nascosto&&!(W.p[x.id]?.nodi||[]).length)A.push(`Galassie: «${x.nome}» è vuota: nell'app si vede «in arrivo» finché non ci metti un corso (scheda «${x.nome}» in 🌀 Galassie)`);}
 for(const [pid,P] of Object.entries(W.p)){
  const nm=catNome(pid,W),ids=new Set(P.nodi.map(n=>n.id));
  const toccati=new Set(rowsOf().filter(r=>r.ambito===pid||r.ambito==='mappa').map(r=>r.id));
  for(const n of P.nodi){
   const x=W.I.get(n.id);
   if(!x){if(toccati.has(n.id))E.push(`${nm}: il nodo «${n.id}» non c'è nella mappa`);continue;}
   if(x.tipo!==n.tipo){E.push(`${nm}: «${n.id}» è un ${x.tipo} nella mappa, non un ${n.tipo}`);continue;}
   if(!toccati.has(n.id)&&!(x.par&&toccati.has(x.par.id)))continue;
   if(n.tipo!=='corso'){const g=n.ospite_di||x.par?.id;if(n.genitore!==g)E.push(`${nm}: «${x.n.nome}» ha come genitore «${n.genitore}», nella mappa è «${x.par?.id}»`);
    if(!n.ospite_di&&!ids.has(x.par?.id))E.push(`${nm}: «${x.n.nome}» è nel percorso ma il suo ${x.tipo==='pianeta'?'corso':x.tipo==='satellite'?'pianeta':'genitore'} no`);}
   if(n.ospite_di&&!ids.has(n.ospite_di))E.push(`${nm}: «${x.n.nome}» è ospite di «${n.ospite_di}», che non è nel percorso`);
   if(n.tipo==='satellite'&&Array.isArray(n.passi)&&(x.n.passi||[]).length){const ps=new Set(x.n.passi.map(p=>p.id));const no=n.passi.filter(p=>!ps.has(p));if(no.length)E.push(`${nm}: «${x.n.nome}» ha passi che non ci sono: ${no.join(', ')}`);}
  }
 }
 const dq=dqControlli();E.push(...dq.E);A.push(...dq.A);
 return {E,A};
}

/* ---------- disegno ---------- */
export const tag=(t,cls='')=>`<span class="tag ${cls}">${t}</span>`;
function stato(amb,id){const r=rowOf(amb,id);return r?(r.tolto?tag('Tolto','scartata'):r.nuovo?tag('Nuovo','risolta'):tag('Cambiato','aperta')):'';}
export function strutturaHtml(){
 const V=H.V,X=V.sx,esc=H.esc;
 if(X==null)return '<div class="box"><h2>Struttura</h2><p class="mut">Carico…</p></div>';
 if(X.err)return `<div class="box"><h2>Struttura</h2><p class="msg err">${esc(X.err)}</p></div>`;
 if(X.ente)return strutturaEnteHtml(X);
 const PE={},D=diff(PE),C=controlli(),U=X.versioni[0],W0=vista(),enN=id=>(X.enti||[]).find(e=>e.id===id)?.nome||id;
 return `<div class="box" aria-labelledby="sx-t"><h2 id="sx-t">Struttura dei corsi e dei percorsi</h2>
  <p>${U?`In uso nell'app: <b>versione ${U.numero}</b> del ${H.day(U.il)} (${U.n} nodi diversi dai file).`:'Nessuna versione pubblicata: l\'app usa i file del repository.'}</p>
  <p class="small mut">Le modifiche vanno in una bozza; «Pubblica» crea una versione che l'app scarica alla prossima apertura con la rete e tiene anche offline. Se un dato cambia nei file e qui, vince il gestionale.</p>
  <p>${D.length?`<b>${D.length} ${D.length===1?'modifica':'modifiche'}</b> nella bozza non ancora ${D.length===1?'pubblicata':'pubblicate'}.`:'La bozza è uguale alla versione in uso.'}</p>
  ${C.E.length?`<div class="msg err" role="alert"><b>Da correggere prima di pubblicare</b><ul>${C.E.slice(0,30).map(e=>`<li>${esc(e)}</li>`).join('')}</ul></div>`:''}
  ${C.A.length?`<div class="msg"><b>Da controllare</b><ul>${C.A.slice(0,30).map(e=>`<li>${esc(e)}</li>`).join('')}</ul></div>`:''}
  <div class="row"><button class="btn acc" data-a="sxpub"${D.length&&!C.E.length?'':' disabled'}>Pubblica…</button><button class="btn" data-a="sxxexp">⬇ Esporta galassie…</button><button class="btn" data-a="sximp">⬆ Importa galassie…</button>
   <input type="file" id="sximpfile" accept=".json,application/json" hidden></div>
  ${Object.keys(PE).length?`<div class="inset"><h3>Galassie degli enti con modifiche da pubblicare</h3><p class="small mut">Le galassie degli enti si pubblicano a parte (le pubblica anche lo staff dell'ente con il permesso dei contenuti): «Pubblica» qui sopra non le porta nell'app.</p>
   <ul class="list">${Object.entries(PE).map(([e,n])=>`<li class="item"><span><b>${esc(enN(e))}</b> <span class="small mut">${n} ${n===1?'modifica':'modifiche'}</span></span><div class="row"><button class="btn" data-a="sxpubente" data-v="${esc(e)}">Pubblica le galassie di ${esc(enN(e))}</button></div></li>`).join('')}</ul></div>`:''}</div>
 ${scambioHtml()}
 ${X.edit?formHtml(X.edit):''}
 ${schedeHtml()}
 <div class="box" aria-labelledby="sxv-t"><h2 id="sxv-t">Cosa modificare</h2>
  <div class="seg tabs" role="group" aria-label="Galassie, mappa, percorso o domande"><button data-a="sxsel" data-v="uni" aria-pressed="${X.sel==='uni'}">🌀 Galassie</button><button data-a="sxsel" data-v="mappa" aria-pressed="${X.sel==='mappa'}">Mappa dei corsi</button><button data-a="sxsel" data-v="dc" aria-pressed="${X.sel==='dc'}">Domande e casi</button></div>
  ${galSel(W0.cat,X.sel)}
  <p class="small mut">${X.sel==='uni'?'Le galassie (i percorsi) e che cosa contengono, fino alle attività, alle domande, ai testi e ai video. A chi si offrono si decide in 🌌 Universo.':X.sel==='mappa'?'La mappa dice che cosa c\'è in ogni corso: pianeti, satelliti, passi e le strutture di ogni passo. I percorsi scelgono che cosa includere.':X.sel==='dc'?'Domande e casi clinici si pubblicano insieme alla struttura.':'Il percorso sceglie quali corsi, pianeti, satelliti e passi della mappa includere, in che ordine e con quale caso clinico.'}</p>
  ${!['uni','mappa','dc'].includes(X.sel)?'<div class="row"><button class="btn" data-a="sxsel" data-v="uni">← Torna alle galassie</button></div>':''}
  ${X.sel==='uni'?uniHtml(W0):X.sel==='mappa'?mappaHtml():X.sel==='dc'?dcHtml():percHtml(X.sel)}</div>
 ${versioniHtml()}`;
}
// v0.211.0: Struttura dello staff dell'ente: solo le sue galassie (nome, descrizione, che cosa contengono) e «Pubblica» delle sue galassie
function strutturaEnteHtml(X){
 const esc=H.esc,D=diff(),W0=vista(),mie=W0.cat.filter(x=>x.ente===X.ente),sel=mie.some(x=>x.id===X.sel)||['mappa','dc'].includes(X.sel)?X.sel:'uni';
 return `<div class="box" aria-labelledby="sx-t"><h2 id="sx-t">Galassie di ${esc(X.en.nome)}</h2>
  <p class="small mut">Qui cambi ciò che è dell'ente: le sue galassie (nome, descrizione, che cosa contengono), le sue materie con unità, argomenti e attività, le sue domande e i suoi casi clinici. Le materie di Dextera si usano così come sono. Le modifiche vanno in una bozza; «Pubblica» le porta nell'app alla prossima apertura con la rete. Le regole dell'app sono di Dextera: per cambiarle scrivi a Dextera.</p>
  <p>${D.length?`<b>${D.length} ${D.length===1?'modifica':'modifiche'}</b> non ancora ${D.length===1?'pubblicata':'pubblicate'}.`:'Le galassie dell\'ente nell\'app sono uguali alla bozza.'}</p>
  <div class="row"><button class="btn acc" data-a="sxpub"${D.length?'':' disabled'}>Pubblica…</button></div></div>
 ${X.edit?formHtml(X.edit):''}
 ${schedeHtml()}
 <div class="box" aria-labelledby="sxv-t"><h2 id="sxv-t">Cosa modificare</h2>
  <div class="seg tabs" role="group" aria-label="Galassie, materie, domande e casi dell'ente"><button data-a="sxsel" data-v="uni" aria-pressed="${sel==='uni'}">🌀 Galassie</button><button data-a="sxsel" data-v="mappa" aria-pressed="${sel==='mappa'}">📚 Materie dell'ente</button><button data-a="sxsel" data-v="dc" aria-pressed="${sel==='dc'}">❓ Domande e casi</button></div>
  ${galSel(mie,sel)}
  <p class="small mut">${sel==='uni'?'Le galassie dell\'ente e quelle comprate da Dextera. Con «Modifica» cambi nome, descrizione e scheda della vetrina (testo lungo e link «Scopri di più» e «Iscriviti»); con «+ Nuova galassia» parti da zero, da una struttura vuota o dalla copia di una galassia dell\'ente, di una comprata o di un modello di Dextera. A chi si offrono si decide in 🌌 Universo.':sel==='mappa'?'Le materie dell\'ente, con unità (pianeti), argomenti (satelliti) e attività (passi). Una materia nuova si vede nell\'app quando la metti in una galassia dell\'ente (Contenuti →) e pubblichi.':sel==='dc'?'Le domande delle attività delle materie dell\'ente e i casi clinici dell\'ente. I casi dell\'ente compaiono solo dove li scegli (in un passo o nell\'esame di un\'unità delle sue galassie).':'La galassia sceglie quali materie, unità e argomenti includere (di Dextera e dell\'ente), in che ordine e con quali attività.'}</p>
  ${sel!=='uni'?'<div class="row"><button class="btn" data-a="sxsel" data-v="uni">← Torna alle galassie</button></div>':''}
  ${sel==='uni'?uniEnteHtml(W0,mie):sel==='mappa'?mappaHtml():sel==='dc'?dcHtml():percHtml(sel)}</div>`;
}
// v0.213.1: le galassie non sono più schede (con tante galassie la riga diventava illeggibile): si aprono da un elenco sotto le schede
function galSel(L,sel){const esc=H.esc;if(!L.length)return '';
 return `<div class="row sxgal"><label class="f">📂 Contenuti di una galassia<select id="sxgal"><option value="">Scegli una galassia…</option>${L.map(p=>`<option value="${esc(p.id)}"${sel===p.id?' selected':''}>${esc(p.nome)}${p.nascosto?' (nascosta)':''}</option>`).join('')}</select></label></div>`;}
function uniEnteHtml(W,mie){
 const X=S(),esc=H.esc,SP=studiaPer(),en=X.en,pieno=en.limite!=null&&!en.admin&&mie.length>=en.limite;
 const card=x=>{const T=albero(x.id,W),k=conta(T,SP),vuoto=!T.length;
  return `<li class="ugal" data-sgal="${esc(x.id)}"><div class="uhead">${lvHead('percorso',x.nome,x.id,' '+[x.bozza?tag('bozza'):'',vuoto?tag('in arrivo (vuoto)','aperta'):'',x.scheda||x.link_info||x.link_iscrizione?tag('🛍 Scheda della vetrina','risolta'):'',stato('catalogo',x.id)].join(' '))}</div>
   ${x.descrizione?`<p class="small">${esc(x.descrizione)}</p>`:''}
   <p class="small mut">${vuoto?'Nessuna materia: aprila con «Contenuti →» e scegli le materie.':numeri(k)}</p>
   <div class="row"><button class="btn" data-a="sxcedit" data-id="${esc(x.id)}">Modifica</button><button class="btn" data-a="sxsel" data-v="${esc(x.id)}">Contenuti →</button>
    <button class="btn" data-a="esub" data-v="vista">🌌 A chi si offre →</button><button class="btn bad" data-a="sxcdel" data-id="${esc(x.id)}">Elimina…</button></div>
   ${vuoto?'':det('u:'+x.id,'ul0',`Che cosa contiene <span class="small mut">(${plur(k.corsi,'materia','materie')})</span>`,()=>alberoHtml(x.id,W))}</li>`;};
 const nomeDi=id=>W.cat.find(c=>c.id===id)?.nome||F.catAll.find(c=>c.id===id)?.nome||id;
 return `<div class="uuni"><div class="row"><button class="btn acc" data-a="sxcnew"${pieno?' disabled':''}>+ Nuova galassia</button>
   <span class="small mut">${en.limite!=null?`${mie.length} di ${en.limite} galassie del contratto${pieno?': per altre chiedi a Dextera':''}`:'Il contratto non mette un limite alle galassie.'}</span></div>
  ${mie.length?`<ul class="ugals">${mie.map(card).join('')}</ul>`:'<p class="mut">L\'ente non ha ancora galassie sue: creane una o fai una copia di una comprata.</p>'}
  ${en.comprate.length?`<h3>Comprate da Dextera</h3><p class="small mut">Le cura Dextera e non si cambiano. Con la copia nasce una galassia dell'ente con le stesse materie, unità e argomenti, da cambiare a parte (XP e badge della copia ripartono).</p>
   <ul class="list">${en.comprate.map(id=>`<li class="item"><span><b>${esc(nomeDi(id))}</b> <span class="small mut">${esc(id)}</span></span><div class="row"><button class="btn" data-a="sxccopia" data-id="${esc(id)}"${pieno?' disabled':''}>📄 Fai una copia…</button></div></li>`).join('')}</ul>`:''}</div>`;
}
function versioniHtml(){
 const X=S(),esc=H.esc;
 return `<div class="box" aria-labelledby="sxh-t"><h2 id="sxh-t">Versioni pubblicate</h2>
  ${X.versioni.length?`<ul class="list">${X.versioni.map((v,i)=>`<li class="item"><span><b>Versione ${v.numero}</b> · ${H.day(v.il)}${v.da?' · '+esc(v.da):''}${i===0?' '+tag('In uso','risolta'):''}</span>
   <span class="small mut">${v.nota?esc(v.nota)+' · ':''}${v.n} nodi diversi dai file${v.da_numero?' · uguale alla versione '+v.da_numero:''}</span>
   ${i>0?`<div class="row"><button class="btn" data-a="sxrip" data-v="${v.numero}">Torna a questa versione…</button></div>`:''}</li>`).join('')}</ul>`:'<p class="mut small">Nessuna versione pubblicata.</p>'}</div>`;
}
const btn=(a,amb,id,t,extra='')=>`<button class="btn" data-a="${a}" data-amb="${H.esc(amb)}" data-id="${H.esc(id)}"${extra}>${t}</button>`;
function mappaHtml(){
 const X=S(),W=vista(),esc=H.esc;
 const tolti=X.ente?[]:rowsOf().filter(r=>r.ambito==='mappa'&&r.tolto),EN=X.ente,CS=EN?W.m.corsi.filter(c=>c.ente===EN):W.m.corsi;
 return `<div class="row"><button class="btn acc" data-a="sxnew" data-tipo="corso" data-par="">${EN?'+ Nuova materia':'+ Nuovo corso'}</button></div>
  ${EN&&!CS.length?'<p class="mut">L\'ente non ha ancora materie sue. Le galassie dell\'ente possono usare quelle di Dextera così come sono, oppure una materia dell\'ente creata qui.</p>':''}
  ${CS.map(c=>{const q=isQuiz(c),qf=q&&!EN;return `<details class="sxc"${X.open[c.id]?' open':''} data-o="${esc(c.id)}"><summary><b>${esc(c.nome)}</b> <span class="small mut">${esc(c.id)} · ${q?'a quiz':esc(c.modulo||'')}${c.in_arrivo?' · in arrivo':''}</span> ${stato('mappa',c.id)}</summary>
   <div class="row">${btn('sxedit','mappa',c.id,'Modifica il corso')}<button class="btn" data-a="sxnew" data-tipo="pianeta" data-par="${esc(c.id)}">+ Pianeta</button></div>
   <ul class="sxt">${(c.pianeti||[]).map(p=>`<li><div class="sxn"><span><b>${esc(p.nome)}</b> <span class="small mut">pianeta · ${esc(p.id)}</span> ${stato('mappa',p.id)}</span>
     <span class="row">${btn('sxedit','mappa',p.id,'Modifica')}<button class="btn" data-a="sxnew" data-tipo="satellite" data-par="${esc(p.id)}">+ Satellite</button></span></div>
     <ul class="sxt">${(p.satelliti||[]).map(s=>`<li><div class="sxn"><span>${esc(s.nome)} <span class="small mut">satellite · ${esc(s.id)}</span> ${stato('mappa',s.id)}</span>
       <span class="row">${btn('sxedit','mappa',s.id,'Modifica')}${lgPuo(s.id)?lgBtn(s.id,esc):''}${qf?'':`<button class="btn" data-a="sxnew" data-tipo="passo" data-par="${esc(s.id)}">+ Passo</button>`}</span></div>
       ${qf?'<p class="small mut">Passi e domande dai file dei quesiti (le domande si cambiano in «Domande e casi»).</p>':`<ul class="sxt">${(s.passi||[]).map(ps=>`<li><div class="sxn"><span>Passo ${ps.n} · ${esc(ps.nome)} <span class="small mut">${esc(TNOME[ps.tipo]||ps.tipo)} · ${Array.isArray(ps.strutture)?ps.strutture.length+' strutture':'tutte le strutture'}${ps.salta?' · da saltare':''}</span> ${stato('mappa',ps.id)}</span>
         ${btn('sxedit','mappa',ps.id,'Modifica')}</div></li>`).join('')}</ul>`}</li>`).join('')}</ul></li>`).join('')}</ul></details>`;}).join('')}
  ${tolti.length?`<h3>Tolti nella bozza</h3><ul class="list">${tolti.map(r=>`<li class="item"><span>${esc(r.tipo)} «${esc(rawI().get(r.id)?.n.nome||r.id)}» (${esc(r.id)})</span><div class="row">${btn('sxdef','mappa',r.id,'Rimetti com\'è nei file')}</div></li>`).join('')}</ul>`:''}`;
}
function percHtml(pid){
 const X=S(),W=vista(),P=W.p[pid]||{nodi:[]},esc=H.esc,N=new Map(P.nodi.map(n=>[n.id,n]));
 const inc=(id,label)=>{const n=N.get(id);return n?tag('Nel percorso'+(n.ordine!=null?' · '+n.ordine+'°':''),'risolta'):tag(label||'Non incluso','scartata');};
 const C=W.m.corsi.filter(c=>N.has(c.id)||(c.pianeti||[]).some(p=>N.has(p.id)||(p.satelliti||[]).some(s=>N.has(s.id))));
 const altri=W.m.corsi.filter(c=>!C.includes(c)&&!(c.ente&&c.ente!==X.ente)); // v0.213.0: le materie di un ente solo nelle galassie di quell'ente
 const corso=c=>`<details class="sxc"${X.open[pid+':'+c.id]?' open':''} data-o="${esc(pid+':'+c.id)}"><summary><b>${esc(c.nome)}</b> ${inc(c.id,'Corso non incluso')} ${stato(pid,c.id)}</summary>
   <div class="row">${btn('sxedit',pid,c.id,'Modifica')}</div>
   <ul class="sxt">${(c.pianeti||[]).map(p=>`<li><div class="sxn"><span><b>${esc(p.nome)}</b> ${inc(p.id)} ${stato(pid,p.id)}${N.get(p.id)?.esame?.caso?' <span class="small mut">caso dell\'esame '+esc(N.get(p.id).esame.caso)+'</span>':''}</span>${btn('sxedit',pid,p.id,'Modifica')}</div>
    <ul class="sxt">${(p.satelliti||[]).map(s=>{const n=N.get(s.id);return `<li><div class="sxn"><span>${esc(s.nome)} ${inc(s.id)} ${stato(pid,s.id)}
     ${n?`<span class="small mut">${Array.isArray(n.passi)?n.passi.length+' passi':''}${n.caso?' · caso '+esc(n.caso):''}${n.ospite_di?' · ospite di '+esc(n.ospite_di):''}</span>`:''}</span>${btn('sxedit',pid,s.id,'Modifica')}</div></li>`;}).join('')}</ul></li>`).join('')}</ul></details>`;
 return `${C.length?'':`<p class="msg">Il percorso «${esc(catNome(pid,W))}» è vuoto: apri un corso qui sotto e mettilo «Nel percorso» (poi i suoi pianeti e satelliti).</p>`}${C.map(corso).join('')}${altri.length?`<h3>Altri corsi della mappa</h3>${altri.map(corso).join('')}`:''}`;
}

/* ---------- modulo di modifica ---------- */
const opt=(v,t,cur)=>`<option value="${H.esc(v)}"${v===cur?' selected':''}>${H.esc(t)}</option>`;
// v0.258.0: nomi chiari dei tipi di domanda e dei giochi dei passi (gli id restano quelli della mappa)
export const DOM_N={presentazione:'Presentazione (scheda prima della domanda)',scelta:'Scelta fra più risposte',tocco:'Tocco sulla figura',nome:'Nome scritto',frase:'Completa la frase',caso:'Caso clinico'};
export const GIO_N={find:'Trova sulla figura',puzzle:'Ricomponi',funzione:'Funzione → struttura',musc:'Origine e inserzione',bridge:'Tendine-ponte',caso:'Caso clinico',
 '3d-ossa':'Ossa sul modello 3D','3d-ricomponi':'Ricomponi sul modello 3D','3d-reperi':'Reperi sul modello 3D','3d-muscoli':'Muscoli sul modello 3D','3d-oi':'Origine e inserzione sul 3D','3d-ponte':'Tendine-ponte sul 3D'};
const ck=(name,label,on,dis)=>`<label class="ck"><input type="checkbox" name="${name}"${on?' checked':''}${dis?' disabled':''}> ${H.esc(label)}</label>`;
function templ(mod,tipo){for(const c of F.mappa.corsi){if(c.modulo!==mod)continue;for(const p of c.pianeti)for(const s of p.satelliti)for(const ps of s.passi||[])if(ps.tipo===tipo)return ps;}return null;}
function valori(mod,tipo,campo){const v=new Set();for(const c of F.mappa.corsi){if(c.modulo!==mod)continue;for(const p of c.pianeti)for(const s of p.satelliti)for(const ps of s.passi||[])if(ps.tipo===tipo)for(const x of ps[campo]||[])v.add(x);}return [...v];}
export function formHtml(E){ // v0.242.0: anche nel pannello dell'editor delle galassie (admin/editor.js)
 if(E.kind)return dqFormHtml(E);
 const esc=H.esc,W=vista(),x=W.I.get(E.id),T={corso:'corso',pianeta:'pianeta',satellite:'satellite',passo:'passo'}[E.tipo];
 if(E.amb==='catalogo')return catForm(E,W);
 if(E.amb!=='mappa')return percForm(E,W);
 const c=E.tipo==='corso'?(x?x.n:null):corsoDi(W.I,E.par||E.id),mod=E.tipo==='corso'?E.modulo:(c?.modulo||(isQuiz(c)?'quiz':undefined));
 const EN=S().ente,genOpts=E.tipo==='pianeta'?W.m.corsi.filter(k=>!EN||k.ente===EN).map(k=>[k.id,k.nome]):E.tipo==='satellite'?(W.m.corsi.find(k=>k.id===c?.id)?.pianeti||[]).map(p=>[p.id,p.nome]):[];
 const R=rowOf('mappa',E.id),f=E.f;
 let campi=`<label class="f">Nome<input type="text" name="nome" maxlength="120" required value="${esc(f.nome||'')}" autocomplete="off"></label>`;
 if(E.nuovo&&!E.id&&E.tipo!=='passo')campi+=`${EN?`<p class="small mut">L'id comincia sempre con «${esc(EN)}-»: lo aggiunge il gestionale.</p>`:''}<label class="f">Id (non si cambia più: lettere minuscole, numeri e trattini)<input type="text" name="id" maxlength="40" pattern="[a-z0-9-]{1,40}" required value="${esc(f.id||'')}" autocomplete="off" aria-describedby="sxid-d"></label><span class="small mut" id="sxid-d">Si usa per i progressi e i ripassi di tutti: sceglilo bene.</span>`;
 if(E.tipo==='corso'){
  campi+=E.nuovo&&!E.id?`<label class="f">Tipo di corso<select name="modulo">${MODS.map(([v,t])=>opt(v,t,f.modulo||'corpo')).join('')}</select></label>`:`<p class="small mut">Tipo: ${esc(isQuiz(x?.n)?'corso a quiz':(MODS.find(m=>m[0]===x?.n.modulo)||[,x?.n.modulo])[1])} (non si cambia).</p>`;
  campi+=ck('in_arrivo','In arrivo (si vede spento, con il programma, senza domande)',f.in_arrivo);
  // v0.214.0: quante opzioni ha ogni domanda di un corso a quiz (prima solo dai file)
  if(E.nuovo&&!E.id||isQuiz(x?.n)){const cur=(Array.isArray(f.opzioni)&&f.opzioni.length?f.opzioni:[5]).join(',');
   campi+=`<label class="f">Opzioni per domanda${E.nuovo&&!E.id?' (solo per i corsi a quiz)':''}<select name="opzioni">${OPZ.map(([v,t])=>opt(v,t,cur)).join('')}${OPZ.some(([v])=>v===cur)?'':opt(cur,cur.replace(',',' o '),cur)}</select></label>
   <p class="small mut">Le domande nuove o corrette devono avere questo numero di opzioni (la prima è quella giusta); quelle già scritte restano come sono.</p>`;}
 }
 if(E.tipo==='pianeta'){campi+=`<label class="f">Corso<select name="genitore">${genOpts.map(([v,t])=>opt(v,t,f.genitore)).join('')}</select></label>
  <label class="f">Titolo dopo l'esame (facoltativo; senza: «Esperto di …» dal nome)<input type="text" name="titolo" maxlength="120" value="${esc(f.titolo||'')}" autocomplete="off"></label>`;}
 if(E.tipo==='satellite'){campi+=`<label class="f">Pianeta<select name="genitore">${genOpts.map(([v,t])=>opt(v,t,f.genitore)).join('')}</select></label>
  <label class="f">Numero d'ordine nella mappa<input type="number" name="ordine" min="0" max="999" step="1" value="${esc(f.ordine??'')}" inputmode="numeric"></label>
  ${isQuiz(c)?`<label class="f">Programma (facoltativo)<textarea name="programma" maxlength="2000">${esc(f.programma||'')}</textarea></label>`:''}`;}
 if(E.tipo==='passo'){
  const tipi=TIPI[mod]||[],cand=mod==='quiz'?{}:scelta(mod,f.tipo),N=tutteNomi(mod),all=Array.isArray(f.strutture)?f.strutture:null,cur=all&&all.filter(s=>!s.startsWith('q.')),nq=all?all.length-cur.length:0;
  campi+=E.nuovo&&!E.id?`<label class="f">Numero del passo<input type="number" name="n" min="1" max="99" step="1" required value="${esc(f.n??'')}" inputmode="numeric"></label>
   <label class="f">Tipo<select name="tipo">${tipi.map(t=>opt(t,TNOME[t]||t,f.tipo)).join('')}</select></label>`:`<p class="small mut">Passo ${esc(f.n)} · ${esc(TNOME[f.tipo]||f.tipo)} (numero e tipo non si cambiano: i progressi sono legati a loro).</p>`;
  campi+=ck('salta','Da saltare (passo vuoto)',f.salta);
  // v0.273.0 (capire prima di memorizzare): le strutture del passo sono dati da ricordare (nomi senza una logica da capire)
  if(mod!=='quiz'&&f.tipo!=='progetto')campi+=ck('ricordare',Array.isArray(f.ricordare)?`Dati da ricordare: ${f.ricordare.length} strutture del passo (togli la spunta per toglierli)`:'Le strutture di questo passo sono dati da ricordare: nomi senza una logica da capire (lo studente può scrivere la sua immagine)',!!f.ricordare);
  if(mod==='quiz')campi+=`<p class="small mut">Le domande di questa attività si scrivono in «❓ Domande e casi».${f.tipo==='test'?' Quesiti del test: solo a scelta.':''}</p>`;
  else if(f.tipo==='progetto'){
   const casi=casiDi(mod);
   campi+=`<p class="small mut">Il caso clinico usa tutte le strutture del satellite.</p>${mod==='corpo'?'<p class="small mut">Il caso del satellite si sceglie nel percorso.</p>':`<fieldset><legend>Casi del passo</legend>${casi.map(k=>ck('caso:'+k.id,k.id+' · '+k.a,(f.casi||[]).includes(k.id))).join('')||'<p class="small mut">Nessun caso in questo modulo.</p>'}</fieldset>`}`;
  }else{
   campi+=`<fieldset><legend>Strutture (${cur?cur.length:0})</legend>
    ${cur&&cur.length?`<ul class="sxch">${cur.map(s=>`<li><span>${esc(N[s]||s)}</span> <button type="button" class="btn" data-a="sxsdel" data-v="${esc(s)}" aria-label="Togli ${esc(N[s]||s)}">✕</button></li>`).join('')}</ul>`:'<p class="small mut">Nessuna struttura.</p>'}
    ${nq?`<p class="small mut">Più ${nq} ${nq===1?'domanda scritta':'domande scritte'}: si cambiano in «Domande e casi».</p>`:''}
    <div class="row"><label class="f">Aggiungi una struttura<input type="search" id="sxadd" list="sxdl" autocomplete="off" placeholder="Scrivi il nome"></label><button type="button" class="btn" data-a="sxsadd">Aggiungi</button></div>
    <datalist id="sxdl">${Object.entries(cand).filter(([k])=>!cur||!cur.includes(k)).map(([k,n])=>`<option value="${esc(n)}"></option>`).join('')}</datalist></fieldset>`;
   const dom=valori(mod,f.tipo,'domande'),gio=valori(mod,f.tipo,'giochi');
   if(dom.length)campi+=`<fieldset><legend>Tipi di domanda</legend>${dom.map(d=>ck('dom:'+d,DOM_N[d]||d,(f.domande||[]).includes(d))).join('')}</fieldset>`;
   if(gio.length)campi+=`<fieldset><legend>Giochi della Palestra</legend>${gio.map(g=>ck('gio:'+g,GIO_N[g]||g,(f.giochi||[]).includes(g))).join('')}</fieldset>`;
  }
 }
 const vero=!!rawI().get(E.id);
 return `<form class="box" id="sxform" aria-labelledby="sxf-t" novalidate><h2 id="sxf-t" tabindex="-1">${E.nuovo?'Nuovo '+T:'Modifica '+T+' «'+esc(x?.n.nome||E.id)+'»'}</h2>
  <p class="small mut">${E.nuovo?(E.par?'Dentro «'+esc(W.I.get(E.par)?.n.nome||E.par)+'».':'')+' Non c\'è nei file: esiste solo nel gestionale finché non lo riporti nei file.':'Id '+esc(E.id)+(R?' · cambiato nella bozza':'')}</p>
  ${campi}
  <div class="row"><button class="btn acc" data-a="sxsave">Salva nella bozza</button><button type="button" class="btn" data-a="sxcancel">Annulla</button>
   ${R&&vero?`<button type="button" class="btn" data-a="sxdef" data-amb="mappa" data-id="${esc(E.id)}">Come nei file</button>`:''}
   ${!E.nuovo||R?`<button type="button" class="btn bad" data-a="sxdel">${vero?'Togli dalla mappa…':'Elimina…'}</button>`:''}</div></form>`;
}
function percForm(E,W){
 const esc=H.esc,x=W.I.get(E.id),pid=E.amb,f=E.f,nm=catNome(pid,W),c=corsoDi(W.I,E.id),mod=c?.modulo;
 let campi=ck('incl','Nel percorso',f.incl)+`<label class="f">Ordine nel percorso<input type="number" name="ordine" min="0" max="999" step="1" value="${esc(f.ordine??'')}" inputmode="numeric"></label>`;
 if(E.tipo==='pianeta'){const casi=casiDi(mod);
  campi+=`<label class="f">Caso clinico dell'esame<select name="esame">${opt('','Scelto dall\'app',f.esame||'')}${casi.map(k=>opt(k.id,k.id+' · '+k.a,f.esame||'')).join('')}</select></label>`;}
 if(E.tipo==='satellite'){const casi=casiDi(mod),ps=x?.n.passi||[],own=(W.p[pid].nodi||[]).filter(n=>n.tipo==='satellite'&&!n.ospite_di&&n.id!==E.id&&corsoDi(W.I,n.id)?.id!==c?.id);
  campi+=ps.length?`<fieldset><legend>Passi inclusi</legend>${ps.map(p=>ck('passo:'+p.id,'Passo '+p.n+' · '+p.nome,(f.passi||[]).includes(p.id))).join('')}</fieldset>`:'<p class="small mut">I passi di un corso a quiz vengono dai file dei quesiti: sono tutti inclusi.</p>';
  if(!isQuiz(c))campi+=`<label class="f">Caso clinico del satellite<select name="caso">${opt('','Nessuno (quiz finale)',f.caso||'')}${casi.map(k=>opt(k.id,k.id+' · '+k.a,f.caso||'')).join('')}</select></label>`;
  campi+=`<label class="f">Ospite dentro un satellite di un altro corso (facoltativo)<select name="ospite_di">${opt('','No',f.ospite_di||'')}${own.map(n=>opt(n.id,W.I.get(n.id)?.n.nome||n.id,f.ospite_di||'')).join('')}</select></label>`;}
 const R=rowOf(pid,E.id);
 return `<form class="box" id="sxform" aria-labelledby="sxf-t" novalidate><h2 id="sxf-t" tabindex="-1">${esc(nm)} · «${esc(x?.n.nome||E.id)}»</h2>
  <p class="small mut">${esc(E.tipo)} · id ${esc(E.id)}${R?' · cambiato nella bozza':''}. Se lo includi, includi anche ${E.tipo==='corso'?'i suoi pianeti e satelliti':E.tipo==='pianeta'?'il suo corso e i satelliti':'il suo pianeta'}.</p>
  ${campi}
  <div class="row"><button class="btn acc" data-a="sxsave">Salva nella bozza</button><button type="button" class="btn" data-a="sxcancel">Annulla</button>
   ${R?`<button type="button" class="btn" data-a="sxdef" data-amb="${esc(pid)}" data-id="${esc(E.id)}">Come nei file</button>`:''}</div></form>`;
}

/* ---------- apertura del modulo ---------- */
const KEEP={corso:['nome','in_arrivo','opzioni'],pianeta:['nome','genitore','titolo'],satellite:['nome','genitore','ordine','programma'],passo:['nome','salta','strutture','domande','giochi','casi','n','tipo','aspetto','ricordare']};
export function openEdit(amb,id){
 const W=vista(),x=W.I.get(id);if(!x)return;
 const E={amb,id,tipo:x.tipo,nuovo:!!rowOf('mappa',id)?.nuovo,par:x.par?.id||'',f:{}};
 if(amb==='mappa'){for(const k of KEEP[x.tipo])if(x.n[k]!==undefined)E.f[k]=clone(x.n[k]);if(x.par)E.f.genitore=x.par.id;}
 else{const n=W.p[amb].nodi.find(k=>k.id===id);E.f={incl:!!n,ordine:n?.ordine??null,passi:n?.passi||(x.tipo==='satellite'?(x.n.passi||[]).filter(p=>!p.salta).map(p=>p.id):undefined),
  caso:n?.caso||'',esame:n?.esame?.caso||'',ospite_di:n?.ospite_di||''};}
 S().edit=E;
 const c=corsoDi(W.I,id);if(c&&TIPI[c.modulo]&&!F.mod[c.modulo])modulo(c.modulo).then(()=>{if(S().edit===E)redraw();}).catch(()=>{});
 redraw(true);
}
export function openNew(tipo,par){
 const W=vista(),p=par?W.I.get(par):null,c=tipo==='corso'?null:corsoDi(W.I,par),E={amb:'mappa',tipo,nuovo:true,par:par||'',id:'',f:{}};
 if(tipo==='corso')E.f={modulo:S().ente?'quiz':'corpo'};
 if(tipo==='pianeta'||tipo==='satellite')E.f={genitore:par};
 if(tipo==='satellite')E.f.ordine=Math.max(0,...W.I.get(par).n.satelliti.map(s=>s.ordine||0))+1;
 if(tipo==='passo'){const md=modDi(c),n=Math.max(0,...(p.n.passi||[]).map(s=>s.n||0))+1,t=(TIPI[md]||['strutture'])[Math.min(n-1,(TIPI[md]||[1]).length-1)];
  E.f={genitore:par,n,tipo:t};fromTempl(E,md);}
 S().edit=E;
 if(c&&TIPI[c.modulo]&&!F.mod[c.modulo])modulo(c.modulo).then(()=>{if(S().edit===E)redraw();}).catch(()=>{});
 redraw(true);
}
const modDi=c=>c?.modulo||(isQuiz(c)?'quiz':undefined);
function fromTempl(E,mod){
 if(mod==='quiz'){E.f.nome=E.f.nome&&E.f.nome!==E.f._tn?E.f.nome:(TNOME[E.f.tipo]||'');E.f._tn=E.f.nome;E.f.aspetto='q';E.f.domande=E.f.tipo==='test'?['scelta']:['scelta','nome'];E.f.giochi=[];E.f.strutture=Array.isArray(E.f.strutture)?E.f.strutture:[];return;}const t=templ(mod,E.f.tipo);E.f.nome=E.f.nome&&E.f.nome!==E.f._tn?E.f.nome:(t?.nome||TNOME[E.f.tipo]||'');E.f._tn=E.f.nome;
 E.f.aspetto=t?.aspetto;E.f.domande=clone(t?.domande||[]);E.f.giochi=clone(t?.giochi||[]);E.f.strutture=E.f.tipo==='progetto'?'tutte':(Array.isArray(E.f.strutture)?E.f.strutture:[]);if(E.f.tipo==='progetto'&&mod!=='corpo')E.f.casi=E.f.casi||[];}
export function redraw(focus){
 const sc=scrollY;H.render();
 if(focus){const h=document.getElementById('sxf-t');if(h)h.focus();}else scrollTo({top:sc,behavior:'auto'});
}
const slug=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40);
// legge i campi del modulo in E.f (senza ridisegnare)
function leggi(form){
 const E=S().edit,f=E.f,el=form.elements;
 if(E.kind){dqLeggi(form);return;}
 if(E.amb==='catalogo'){if(el.nome)f.nome=el.nome.value;if(el.descrizione)f.descrizione=el.descrizione.value;if(el.bozza)f.bozza=el.bozza.checked;if(el.nascosto)f.nascosto=el.nascosto.checked;if(el.riservato)f.riservato=el.riservato.checked;if(el.solo_enti)f.solo_enti=el.solo_enti.checked;if(el.vetrina)f.vetrina=el.vetrina.checked;if(el.scheda)f.scheda=el.scheda.value;if(el.link_info)f.link_info=el.link_info.value;if(el.link_iscrizione)f.link_iscrizione=el.link_iscrizione.value;if(el.link_info_testo)f.link_info_testo=el.link_info_testo.value;if(el.link_iscrizione_testo)f.link_iscrizione_testo=el.link_iscrizione_testo.value;if(el.modello)f.modello=el.modello.checked;
  if(form.querySelector('input[name=cpp]'))f.corsi_a_pagamento=[...form.querySelectorAll('input[name=cpp]:checked')].map(i=>i.value);
  if(el.part)f.part=el.part.value;if(el.s_nome)f.s_nome=el.s_nome.value;if(el.s_unita)f.s_unita=Number(el.s_unita.value);if(el.s_arg)f.s_arg=Number(el.s_arg.value);
  if(el.id){f.id=el.id.value.trim();}if(el.ente)f.ente=el.ente.value;if(el.gsrc)f.gsrc=el.gsrc.value;if(el.ordine)f.ordine=el.ordine.value===''?null:Number(el.ordine.value);return;}
 if(E.amb!=='mappa'){
  f.incl=el.incl.checked;f.ordine=el.ordine.value===''?null:Number(el.ordine.value);
  if(el.esame)f.esame=el.esame.value;if(el.caso)f.caso=el.caso.value;if(el.ospite_di)f.ospite_di=el.ospite_di.value;
  const ps=[...form.querySelectorAll('input[name^="passo:"]')];if(ps.length)f.passi=ps.filter(i=>i.checked).map(i=>i.name.slice(6));
  return;
 }
 if(el.nome)f.nome=el.nome.value;
 if(el.id){const was=f.id;f.id=el.id.value.trim();if(!was&&!f.id)f.id='';}
 if(el.modulo)f.modulo=el.modulo.value;
 if(el.in_arrivo)f.in_arrivo=el.in_arrivo.checked;
 if(el.opzioni)f.opzioni=el.opzioni.value.split(',').map(Number);
 if(el.genitore)f.genitore=el.genitore.value;
 if(el.titolo)f.titolo=el.titolo.value;
 if(el.ordine)f.ordine=el.ordine.value===''?undefined:Number(el.ordine.value);
 if(el.programma)f.programma=el.programma.value;
 if(el.n)f.n=el.n.value===''?undefined:Number(el.n.value);
 if(el.salta)f.salta=el.salta.checked;
 if(el.ricordare)f.ricordare=el.ricordare.checked?(Array.isArray(f.ricordare)?f.ricordare:true):undefined; // v0.273.0
 if(el.tipo&&el.tipo.tagName==='SELECT')f.tipo=el.tipo.value; // il tipo di un passo nuovo (prima non si leggeva)
 const d=[...form.querySelectorAll('input[name^="dom:"]')],g=[...form.querySelectorAll('input[name^="gio:"]')],k=[...form.querySelectorAll('input[name^="caso:"]')];
 if(d.length)f.domande=d.filter(i=>i.checked).map(i=>i.name.slice(4));
 if(g.length)f.giochi=g.filter(i=>i.checked).map(i=>i.name.slice(4));
 if(k.length)f.casi=k.filter(i=>i.checked).map(i=>i.name.slice(5));
}

/* ---------- eventi ---------- */
export function strutturaInput(t){
 if(schedeInput(t))return;
 if(dqInput(t))return; // v0.253.0: anteprima del quesito
 const E=S()?.edit;if(!E||!t.form||t.form.getAttribute('id')!=='sxform')return;
 if(t.name==='nome'&&E.nuovo&&!E.id&&E.tipo!=='passo'){const idI=t.form.elements.id;if(idI&&(!idI.value||idI.dataset.auto)){idI.value=slug(t.value).slice(0,E.amb==='catalogo'?30:40);idI.dataset.auto='1';}}
 if(t.name==='id')delete t.dataset.auto;
}
export function strutturaChange(t){
 if(schedeChange(t))return;
 if(t.id==='sximpfile'){if(t.files?.[0])leggiFile(t.files[0]);return;}
 if(scambioChange(t))return;
 const X=S();if(!X)return;
 if(t.id==='sxgf'){X.gf=t.value;H.render();document.getElementById('sxgf')?.focus();return;}
 if(t.id==='sxgal'){X.sel=t.value||'uni';X.edit=null;H.render();document.getElementById('sxgal')?.focus();return;}
 if(t.matches&&t.matches('details.sxc')){return;}
 if(dqChange(t))return;
 const E=X.edit;if(E&&E.kind)return;if(!E||!t.form||t.form.getAttribute('id')!=='sxform')return;
 leggi(t.form);
 if(t.name==='part'){redraw();document.querySelector('#sxform [name=part]')?.focus();return;}
 if(t.name==='tipo'){const c=corsoDi(vista().I,E.par);fromTempl(E,modDi(c));redraw();t&&document.querySelector('#sxform [name=tipo]')?.focus();}
}
// apertura e chiusura dei corsi (details) da ricordare tra un disegno e l'altro
export function strutturaToggle(d){const X=S();if(dqToggle(d))return;if(X&&d.dataset.o)X.open[d.dataset.o]=d.open;
 // albero dell'Universo: i figli si disegnano solo quando si apre (i quesiti dei corsi a quiz si leggono la prima volta)
 if(X&&d.open&&d.dataset.lazy&&!d.dataset.full){const k=d.dataset.o,fo=()=>document.querySelector(`details[data-o="${CSS.escape(k)}"]>summary`)?.focus();
  if(!F.Q){H.say('Leggo domande e attività…');quizFiles().catch(()=>{}).then(()=>{H.say('');redraw();fo();});}else{redraw();fo();}}}
export async function strutturaClick(a,b){
 const X=S(),V=H.V;if(!X)return;
 if(a.startsWith('sxlg')){schedeClick(a,b);return;}
 if(a==='sxsel'){X.sel=b.dataset.v;X.edit=null;H.render();const fo=()=>document.querySelector(`.tabs [data-a=sxsel][data-v="${CSS.escape(X.sel)}"]`)?.focus();fo();
  if(X.sel==='uni'&&!F.Q){await quizFiles().catch(()=>{});H.render();fo();}
  if(X.sel==='dc'&&(!F.Q||!F.mod.corpo)){try{await Promise.all([quizFiles(),casiFiles()]);}catch(e){H.status('Non riesco a leggere i file dei quesiti: '+e.message,true);}H.render();fo();}return;}
 if(a.startsWith('sxdq')||a.startsWith('sxdc')){dqClick(a,b);return;}
 if(a==='sxedit'){openEdit(b.dataset.amb,b.dataset.id);return;}
 if(a==='sxnew'){if(b.dataset.par)X.open[b.closest('details')?.dataset.o||'']=true;openNew(b.dataset.tipo,b.dataset.par);return;}
 if(a==='sxcancel'){const E=X.edit,id=E?.kind==='caso'?E.key:E?.id;X.edit=null;H.render();if(id)document.querySelector(`[data-a=${E.kind==='caso'?'sxdcedit':E.kind?'sxdqedit':'sxedit'}][data-id="${CSS.escape(id)}"]`)?.focus();return;}
 if(a==='sxsadd'||a==='sxsdel'){const f=$f();if(!f)return;leggi(f);const E=X.edit,c=corsoDi(vista().I,E.par||E.id);
  if(a==='sxsdel'){E.f.strutture=(E.f.strutture||[]).filter(s=>s!==b.dataset.v);redraw();document.getElementById('sxadd')?.focus();H.say('Struttura tolta (salva per tenerla).');return;}
  const v=document.getElementById('sxadd').value.trim().toLowerCase(),cand=scelta(c?.modulo,E.f.tipo);
  const id=Object.keys(cand).find(k=>cand[k].toLowerCase()===v||k===v);
  if(!id){H.status('Struttura non trovata: scegli un nome dall\'elenco.',true);document.getElementById('sxadd')?.focus();return;}
  if(!Array.isArray(E.f.strutture))E.f.strutture=[];if(!E.f.strutture.includes(id))E.f.strutture.push(id);
  redraw();document.getElementById('sxadd')?.focus();H.say('Aggiunta «'+cand[id]+'» (salva per tenerla).');return;}
 if(a==='sxdef'){const amb=b.dataset.amb,id=b.dataset.id;const {error}=await rpcN('dextera_admin_nodo_togli',{p_ambito:amb,p_id:id});
  if(error){H.status(errS(error),true);return;}X.edit=null;await loadStruttura();H.say('Di nuovo com\'è nei file (nella bozza).');return;}
 if(a==='sxdel'){const E=X.edit,vero=!!rawI().get(E.id),x=vista().I.get(E.id);
  if(!confirm(vero?`Togliere «${x?.n.nome}» dalla mappa? Spariscono anche i suoi figli e chi l'ha già studiato non lo vede più (i progressi restano sul server). Di solito basta toglierlo da un percorso.`:`Eliminare «${x?.n.nome||E.f.nome}» e i suoi figli nuovi dalla bozza?`))return;
  let error;
  // v0.204.0: prima una copia nel cestino (si ripristina da Archivio e cestino)
  const del=vero?[]:[E.id,...discendenti(E.id)].filter(i=>rowOf('mappa',i));
  if(!await copiaStruttura(x?.n.nome||E.f.nome||E.id,{corso:'corso',pianeta:'pianeta',satellite:'satellite',passo:'passo'}[E.tipo]||E.tipo,(vero?[E.id]:del).map(i=>['mappa',i])))return;
  if(vero)({error}=await rpcN('dextera_admin_nodo_salva',{p_ambito:'mappa',p_id:E.id,p_tipo:E.tipo,p_dati:{},p_nuovo:false,p_tolto:true}));
  else{for(const i of del){({error}=await rpcN('dextera_admin_nodo_togli',{p_ambito:'mappa',p_id:i}));if(error)break;}}
  if(error){H.status(errS(error),true);return;}
  X.edit=null;await loadStruttura();H.say((vero?'Tolto dalla mappa nella bozza.':'Eliminato dalla bozza.')+' Si ripristina da 🗄 Archivio e cestino.');return;}
 if(a==='sxcnew2'){X.sel='uni';X.edit={amb:'catalogo',tipo:'percorso',nuovo:true,id:'',f:{...catF(null),bozza:true}};redraw(true);return;}
 if(a.startsWith('sxc')&&a!=='sxcancel'){catClick(a,b);return;}
 if(a==='sxsave'){/* il modulo si invia da solo (evento submit) */return;}
 if(a==='sxpub'){pubDialog();return;}
 if(a==='sxpubente'){pubDialog(b.dataset.v);return;} // v0.211.0: Dextera pubblica le galassie di un ente
 if(a==='sxexp'){esporta();return;}
 if(a==='sxxexp'){X.xch={modo:'exp'};H.render();document.getElementById('sxx-t')?.focus();return;}
 if(a==='sximp'){const i=document.getElementById('sximpfile');if(i){i.value='';i.click();}return;}
 if(a==='sxxchiudi'){X.xch=null;H.render();document.querySelector('[data-a=sxxexp]')?.focus();return;}
 if(a==='sxrip'){ripristina(Number(b.dataset.v));return;}
}
const $f=()=>document.getElementById('sxform');
function discendenti(id){const x=vista().I.get(id);if(!x)return [];const out=[];const go=n=>{for(const k of ['pianeti','satelliti','passi'])for(const c of n[k]||[]){out.push(c.id);go(c);}};go(x.n);return out;}
const bad=(form,name,msg)=>{const i=form.elements[name];if(i){i.setAttribute('aria-invalid','true');i.focus();}H.status(msg,true);return false;};
export async function strutturaSubmit(form){
 if(scambioSubmit(form))return;
 const X=S(),V=H.V,E=X.edit;if(!E)return;
 if(E.kind)return dqSubmit(form);
 if(E.amb==='catalogo')return catSubmit(form);
 leggi(form);form.querySelectorAll('[aria-invalid]').forEach(i=>i.removeAttribute('aria-invalid'));
 const W=vista(),f=E.f;let row;
 if(E.amb==='mappa'){
  if(!String(f.nome||'').trim())return bad(form,'nome','Scrivi il nome.');
  let id=E.id;
  if(E.nuovo&&!E.id){
   if(E.tipo==='passo'){if(!Number.isInteger(f.n)||f.n<1||f.n>99)return bad(form,'n','Il numero del passo va da 1 a 99.');id=E.par+'.'+f.n;}
   else{id=f.id||slug(f.nome);if(X.ente&&!id.startsWith(X.ente+'-'))id=X.ente+'-'+id; // v0.213.0: materie dell'ente con il suo prefisso
    if(!/^[a-z0-9-]{1,40}$/.test(id))return bad(form,'id','Id non valido: lettere minuscole, numeri e trattini (massimo 40).');}
   if(W.I.has(id)||rawI().has(id))return bad(form,E.tipo==='passo'?'n':'id',`L'id «${id}» c'è già nella mappa: scegline un altro.`);
  }
  if(E.tipo==='satellite'&&f.ordine!==undefined&&(!Number.isInteger(f.ordine)||f.ordine<0))return bad(form,'ordine','L\'ordine è un numero intero.');
  const rx=rawI().get(id),raw=rx?.n,dati={};
  const norm=(k,v)=>{if(typeof v==='string')v=v.trim();if(v===''||v===undefined||v===null)return undefined;if((k==='in_arrivo'||k==='salta'||k==='ricordare')&&v===false)return undefined;if(k==='opzioni'&&(!Array.isArray(v)||!v.length||JSON.stringify(v)==='[5]'))return undefined;return v;};
  if(E.tipo==='corso'&&f.modulo&&f.modulo!=='quiz'&&!raw)delete f.opzioni;
  const FL={corso:['nome','in_arrivo','opzioni'],pianeta:['nome','titolo'],satellite:['nome','ordine','programma'],passo:['nome','salta','strutture','domande','giochi','casi','ricordare']}[E.tipo];
  if(!raw){
   for(const k of [...FL,...(E.tipo==='passo'?['n','tipo','aspetto']:[])]){const v=norm(k,f[k]);if(v!==undefined)dati[k]=v;}
   if(E.tipo==='corso'){if(f.modulo==='quiz')dati.quiz=id+'.json';else dati.modulo=f.modulo||'corpo';}
   else dati.genitore=E.tipo==='passo'?E.par:f.genitore;
  }else{
   for(const k of FL){const v=norm(k,f[k]),r=norm(k,raw[k]);if(JSON.stringify(v)!==JSON.stringify(r))dati[k]=v===undefined?null:v;}
   if((E.tipo==='pianeta'||E.tipo==='satellite')&&f.genitore&&f.genitore!==rx.par?.id)dati.genitore=f.genitore;
  }
  {const pr=rowOf('mappa',id)?.dati||{};for(const k of ['leggi','strategia','attivita'])if(k in pr)dati[k]=pr[k];} // v0.230.0: le schede di «Leggi e guarda» restano (v0.254.0: anche le attività)
  if(raw&&!Object.keys(dati).length){
   if(rowOf('mappa',id)){const {error}=await rpcN('dextera_admin_nodo_togli',{p_ambito:'mappa',p_id:id});if(error){H.status(errS(error),true);return;}}
   X.edit=null;await loadStruttura();H.say('Nessuna differenza dai file: niente nella bozza.');return;
  }
  row={p_ambito:'mappa',p_id:id,p_tipo:E.tipo,p_dati:dati,p_nuovo:!!E.nuovo&&!raw,p_tolto:false};
 }else{
  const pid=E.amb,raw=rawNodi(pid).find(n=>n.id===E.id),x=W.I.get(E.id);
  if(f.ordine!=null&&(!Number.isInteger(f.ordine)||f.ordine<0))return bad(form,'ordine','L\'ordine è un numero intero.');
  if(!f.incl){
   if(raw)row={p_ambito:pid,p_id:E.id,p_tipo:E.tipo,p_dati:{},p_nuovo:false,p_tolto:true};
   else{if(rowOf(pid,E.id)){const {error}=await rpcN('dextera_admin_nodo_togli',{p_ambito:pid,p_id:E.id});if(error){H.status(errS(error),true);return;}}
    X.edit=null;await loadStruttura();H.say('Non incluso nel percorso.');return;}
  }else{
   const n={},q=isQuiz(corsoDi(W.I,E.id)),fr=W.p[pid].nodi.filter(k=>k.tipo===E.tipo&&k.genitore===(f.ospite_di||x.par?.id||null));
   n.genitore=E.tipo==='corso'?null:(f.ospite_di||x.par.id);
   n.ordine=f.ordine??raw?.ordine??(Math.max(0,...fr.map(k=>k.ordine||0))+1);
   if(E.tipo==='pianeta'&&(raw?.esame||!q))n.esame={caso:f.esame||null};
   if(E.tipo==='satellite'){if((x.n.passi||[]).length)n.passi=f.passi||[];else if(raw?.passi)n.passi=raw.passi;
    if(f.caso||(raw&&'caso' in raw)||!q)n.caso=f.caso||null;if(f.ospite_di)n.ospite_di=f.ospite_di;}
   if(E.tipo==='satellite'&&(x.n.passi||[]).length&&!(n.passi||[]).length)return bad(form,'ordine','Scegli almeno un passo, oppure togli il satellite dal percorso.');
   const same=raw&&canon(Object.fromEntries(Object.entries(raw).filter(([k])=>k!=='id'&&k!=='tipo')))===canon(n);
   if(same){if(rowOf(pid,E.id)){const {error}=await rpcN('dextera_admin_nodo_togli',{p_ambito:pid,p_id:E.id});if(error){H.status(errS(error),true);return;}}
    X.edit=null;await loadStruttura();H.say('Uguale ai file: niente nella bozza.');return;}
   row={p_ambito:pid,p_id:E.id,p_tipo:E.tipo,p_dati:n,p_nuovo:false,p_tolto:false};
  }
 }
 // v0.244.0: l'editor delle galassie chiede prima che cosa fare con le altre galassie che usano l'elemento (E.prima: true = salva come
 // sempre, false = ha già salvato lui, null = annullato: il modulo resta aperto)
 if(E.prima){let go;try{go=await E.prima(row);}catch(e){H.status(errS(e),true);return;}
  if(go===null)return;
  if(go===false){X.edit=null;await loadStruttura();H.say('Salvato nella bozza: ricordati di pubblicare.');return;}}
 H.say('Salvo…');
 const {error}=await rpcN('dextera_admin_nodo_salva',row);
 if(error&&error.hint==='dextera_nodo_campo'&&'ricordare' in (row.p_dati||{})){H.status('Sul server manca il file supabase/migrations/20270303100000_dextera_dati_ricordare.sql (v0.273.0): senza, «dati da ricordare» del passo non si salva. Chiedi di applicarlo.',true);return;}
 if(error){H.status(errS(error),true);return;}
 const id=row.p_id,dopo=E.dopo;X.edit=null;
 // v0.243.0: l'editor delle galassie mette l'elemento nuovo nella galassia, al posto scelto (E.dopo)
 if(dopo){try{await dopo(id,row);}catch(e){H.status(errS(e),true);}}
 await loadStruttura();
 H.say('Salvato nella bozza: ricordati di pubblicare.');
 document.querySelector(`[data-a=sxedit][data-amb="${CSS.escape(row.p_ambito)}"][data-id="${CSS.escape(id)}"]`)?.focus();
}
export const strutturaDirty=()=>!!S()?.edit||schedeDirty();


/* ---------- Universo: catalogo dei percorsi e albero dei contenuti (v0.175.0, file 20270103090000_dextera_catalogo.sql) ----------
   Il catalogo (content/index.json → percorsi) si cambia con righe {ambito:'catalogo', tipo:'percorso'} della stessa bozza (regole in
   js/struttura.js, applicaCatalogo). L'albero mostra, per ogni percorso, la scala della presentazione: Percorso (galassia) › Materia (sistema)
   › Unità (pianeta) › Argomento (satellite) › Attività (passo), con domande, giochi, casi e i contenuti di Studia (testi e video) di ogni nodo.
   Ogni livello si apre come in un LMS; i figli si disegnano solo quando il livello è aperto. */
const LIV={percorso:['🌀','Percorso','galassia'],corso:['☀️','Materia','sistema'],pianeta:['🪐','Unità','pianeta'],satellite:['🛰️','Argomento','satellite'],passo:['👣','Attività','passo']};
const plur=(n,a,b)=>n+' '+(n===1?a:b);
const quizPassi=(c,sid)=>{const f=c?.quiz||(c?.id==='ucbm'?'ucbm.json':null);return f?F.quiz?.[f]?.passi?.[sid]||null:null;};
// contenuti di Studia per nodo: {nodo: [item]}
function studiaPer(){const X=S(),M=new Map();for(const i of X.studia||[]){if(!M.has(i.nodo))M.set(i.nodo,[]);M.get(i.nodo).push(i);}return M;}
// il percorso come albero: [{c, pianeti:[{p, sats:[{s, n, passi:[ps], ospiti:[s]}]}]}]
function albero(pid,W){
 const P=W.p[pid]||{nodi:[]},N=new Map(P.nodi.map(n=>[n.id,n])),ord=a=>a.sort((x,y)=>(N.get(x.n?.id||x.id)?.ordine??99)-(N.get(y.n?.id||y.id)?.ordine??99));
 const osp=new Map();for(const n of P.nodi)if(n.ospite_di){const x=W.I.get(n.id);if(x){if(!osp.has(n.ospite_di))osp.set(n.ospite_di,[]);osp.get(n.ospite_di).push(x.n);}}
 return ord(W.m.corsi.filter(c=>N.has(c.id))).map(c=>({c,q:isQuiz(c),pianeti:ord((c.pianeti||[]).filter(p=>N.has(p.id))).map(p=>({p,sats:ord((p.satelliti||[]).filter(s=>N.has(s.id)&&!N.get(s.id).ospite_di)).map(s=>{
  const n=N.get(s.id),all=isQuiz(c)?(quizPassi(c,s.id)||[]):(s.passi||[]).filter(x=>!x.salta);
  return {s,n,passi:Array.isArray(n.passi)&&!isQuiz(c)?all.filter(x=>n.passi.includes(x.id)):all,ospiti:osp.get(s.id)||[]};})}))}));
}
// numeri di un pezzo dell'albero
// (corso=false: i testi e video della materia non contano, per i numeri di una sola unità)
function conta(T,SP,corso=true){
 const k={corsi:0,pianeti:0,sats:0,passi:0,dom:0,testi:0,video:0};
 const st=id=>{for(const i of SP.get(id)||[])k[i.tipo==='video'?'video':'testi']++;};
 for(const C of T){k.corsi++;if(corso)st(C.c.id);for(const P of C.pianeti){k.pianeti++;st(P.p.id);for(const X of P.sats){k.sats++;st(X.s.id);for(const ps of X.passi){k.passi++;st(ps.id);k.dom+=domDi(ps,C.q);}}}}
 return k;
}
// domande di un'attività: nei corsi a quiz i quesiti del passo; nell'anatomia le strutture da riconoscere più le domande scritte
const domDi=(ps,q)=>Array.isArray(ps.strutture)?ps.strutture.length:0;
function numeri(k){
 const L=[k.corsi!=null&&plur(k.corsi,'materia','materie'),k.pianeti!=null&&plur(k.pianeti,'unità','unità'),plur(k.sats,'argomento','argomenti'),plur(k.passi,'attività','attività')];
 if(F.Q)L.push(plur(k.dom,'domanda o struttura','domande e strutture'));
 if(k.testi)L.push('📄 '+plur(k.testi,'testo','testi'));if(k.video)L.push('🎬 '+k.video+' video');
 return L.filter(Boolean).join(' · ');
}
const chips=a=>a.filter(Boolean).map(t=>`<span class="uchip">${t}</span>`).join('');
function lvHead(tipo,nome,sub,extra=''){const [ic,n,sp]=LIV[tipo],esc=H.esc;
 return `<span class="ulv"><span class="uic" aria-hidden="true">${ic}</span><span class="unm"><b>${esc(nome)}</b><span class="small mut">${n} · ${sp}${sub?' · '+esc(sub):''}</span></span></span>${extra}`;}
function studiaList(SP,id){const L=SP.get(id)||[],esc=H.esc;if(!L.length)return '';
 return `<ul class="ustd">${L.map(i=>`<li>${i.tipo==='video'?'🎬':'📄'} ${esc(i.titolo)}${i.prodotto?' 🔒':''}${i.attivo===false?' <span class="small mut">(spento)</span>':''}${i.tipo==='video'&&!i.visto_il?' <span class="small mut">(da verificare)</span>':''}</li>`).join('')}</ul>`;}
const det=(key,cls,sum,body)=>{const X=S(),o=!!X.open[key];return `<details class="sxc ${cls}" data-o="${H.esc(key)}" data-lazy="1"${o?' open data-full="1"':''}><summary>${sum}</summary>${o?body():''}</details>`;};
function alberoHtml(pid,W){
 const T=albero(pid,W),SP=studiaPer(),esc=H.esc;
 if(!T.length)return `<p class="small mut">Ancora vuoto: nessuna materia. Si riempie dalla scheda «${esc(catNome(pid,W))}» qui sopra (o dalla Mappa per materie nuove).</p>`;
 return `<ul class="utree">${T.map(C=>`<li>${det(`u:${pid}:${C.c.id}`,'ul1',lvHead('corso',C.c.nome,C.q?'a quiz':'',chips([numeri({...conta([C],SP),corsi:null})])),()=>`${studiaList(SP,C.c.id)}
  <ul class="utree">${C.pianeti.map(P=>`<li>${det(`u:${pid}:${P.p.id}`,'ul2',lvHead('pianeta',P.p.nome,'',chips([numeri({...conta([{...C,pianeti:[P]}],SP,false),corsi:null,pianeti:null})])),()=>`${studiaList(SP,P.p.id)}
   <ul class="utree">${P.sats.map(X=>`<li>${det(`u:${pid}:${X.s.id}`,'ul3',lvHead('satellite',X.s.nome,X.n?.caso?'caso '+X.n.caso:'',chips([plur(X.passi.length,'attività','attività'),...(SP.get(X.s.id)||[]).length?['📚 '+(SP.get(X.s.id)||[]).length]:[]])),()=>`${studiaList(SP,X.s.id)}${lgPuo(X.s.id)?`<div class="row">${lgBtn(X.s.id,esc)}</div>`:''}
    ${X.ospiti.length?`<p class="small mut">Ospiti: ${X.ospiti.map(o=>esc(o.nome)).join(', ')}</p>`:''}
    <ul class="utree">${X.passi.map(ps=>{const nd=domDi(ps,C.q),q=(ps.strutture||[]).filter?.(x=>String(x).startsWith('q.')).length||0;
     return `<li><div class="sxc ul4">${lvHead('passo',(ps.n?ps.n+'. ':'')+ps.nome,TNOME[ps.tipo]||ps.tipo,chips([
      C.q?plur(nd,'domanda','domande'):ps.strutture==='tutte'?'tutte le strutture':plur(nd-q,'struttura','strutture')+(q?' + '+plur(q,'domanda scritta','domande scritte'):''),
      (ps.domande||[]).length?'❓ '+ps.domande.join(', '):'',(ps.giochi||[]).length?'🎮 '+ps.giochi.join(', '):'',(ps.casi||[]).length?'🩺 '+ps.casi.join(', '):'']))}
      ${studiaList(SP,ps.id)}</div></li>`;}).join('')||'<li class="small mut">Nessuna attività (i quesiti arrivano dai file).</li>'}</ul>`)}</li>`).join('')}</ul>`)}</li>`).join('')}</ul>`)}</li>`).join('')}</ul>`;
}
const enteNome=id=>(S().enti||[]).find(e=>e.id===id)?.nome||id;
function uniHtml(W){
 const X=S(),esc=H.esc,SP=studiaPer(),tolti=rowsOf().filter(r=>r.ambito==='catalogo'&&r.tolto),gf=gfOf(W),dx=W.cat.filter(x=>!x.ente);
 const card=(x,i)=>{const T=albero(x.id,W),k=conta(T,SP),vuoto=!T.length,r=rowOf('catalogo',x.id);
  return `<li class="ugal${x.nascosto&&!x.ente?' unasc':''}" data-sgal="${esc(x.id)}"><div class="uhead">${lvHead('percorso',x.nome,x.id+' · '+(x.ente?'di '+enteNome(x.ente):(i+1)+'° nel catalogo di Dextera'),' '+(x.ente?[tag('🏢 Dell\'ente','aperta'),x.vetrina?tag('🛍 In vetrina su Dextera','risolta'):'']:[
    x.modello?tag('📐 Modello per gli enti','aperta'):x.nascosto?tag('🙈 Nascosto','scartata'):tag('👁 Visibile','risolta'),x.riservato?tag('🔒 Riservata','aperta'):'',x.solo_enti?tag('🏢 Solo enti','aperta'):'',x.vetrina?tag('🛍 In vetrina','risolta'):'']).concat([x.bozza?tag('bozza'):'',vuoto?tag('in arrivo (vuoto)','aperta'):'',stato('catalogo',x.id)]).join(' '))}</div>
   ${x.descrizione?`<p class="small">${esc(x.descrizione)}</p>`:''}
   <p class="small mut">${vuoto?'Nessuna materia.':numeri(k)}</p>
   <div class="row"><button class="btn" data-a="sxcedit" data-id="${esc(x.id)}">Modifica</button><button class="btn" data-a="sxsel" data-v="${esc(x.id)}">Contenuti →</button>
    <button class="btn" data-a="ugo" data-id="${esc(x.id)}">🌌 A chi si offre →</button>
    ${x.id==='base'||!(S().enti||[]).length?'':`<button class="btn" data-a="sxccopia" data-id="${esc(x.id)}">📄 Copia per un ente…</button>`}
    ${r&&!r.nuovo?`<button class="btn" data-a="sxcundo" data-id="${esc(x.id)}">Come nei file</button>`:''}
    ${x.id==='base'?'':`<button class="btn bad" data-a="sxcdel" data-id="${esc(x.id)}">Elimina…</button>`}</div>
   ${vuoto?'':det('u:'+x.id,'ul0',`Che cosa contiene <span class="small mut">(${plur(k.corsi,'materia','materie')})</span>`,()=>alberoHtml(x.id,W))}</li>`;};
 return `<div class="uuni"><div class="uhead">${'<span class="ulv"><span class="uic" aria-hidden="true">✨</span><span class="unm"><b>Galassie</b><span class="small mut">'+plur(W.cat.length,'galassia','galassie')+' · contenuti</span></span></span>'}</div>
  <div class="row"><button class="btn acc" data-a="sxcnew">+ Nuova galassia</button></div>
  ${galFiltro(W)}
  <p class="small mut">Qui si creano le galassie e se ne cambia il contenuto; a chi si offrono (nascoste, riservate, vetrina, enti) si decide in 🌌 Universo. «Elimina» toglie la galassia dal catalogo (chi la studiava torna al percorso completo, i progressi restano). Vale dopo «Pubblica».</p>
  ${gf==='tutte'||gf==='dx'?`${gf==='tutte'?'<h3>Di Dextera</h3>':''}${dx.length?`<ul class="ugals">${dx.map(card).join('')}</ul>`:'<p class="mut">Nessuna galassia di Dextera.</p>'}`:''}
  ${gf==='tutte'&&W.cat.some(x=>x.ente)?`<h3>Galassie degli enti</h3><p class="small mut">Non sono nel catalogo di Dextera: si offrono dal loro ente (riquadro dell'ente in 🌌 Universo); in Dextera al massimo in vetrina.</p>
   <ul class="ugals">${W.cat.filter(x=>x.ente).map(card).join('')}</ul>`:''}
  ${gf!=='tutte'&&gf!=='dx'?`<h3>Galassie di ${esc(enteNome(gf))}</h3><p class="small mut">Non sono nel catalogo di Dextera: si offrono dal loro ente (riquadro dell'ente in 🌌 Universo); in Dextera al massimo in vetrina.</p>
   ${W.cat.some(x=>x.ente===gf)?`<ul class="ugals">${W.cat.filter(x=>x.ente===gf).map(card).join('')}</ul>`:'<p class="mut">Questo ente non ha ancora galassie: creane una con «+ Nuova galassia» (il modulo la propone già per questo ente) o fai una copia per lui.</p>'}`:''}
  ${tolti.length?`<h3>Eliminati nella bozza</h3><ul class="list">${tolti.map(r=>`<li class="item"><span>Percorso «${esc(catNome(r.id,W))}» (${esc(r.id)})</span><div class="row"><button class="btn" data-a="sxcundo" data-id="${esc(r.id)}">Rimetti nel catalogo</button></div></li>`).join('')}</ul>`:''}</div>`;
}
// v0.214.1: filtro delle galassie sotto «Nuova galassia»: tutte, solo Dextera o un ente (elenco a tendina: con tanti enti resta leggibile)
function gfOf(W){const X=S(),g=X.gf||'tutte';return g==='tutte'||g==='dx'||(X.enti||[]).some(e=>e.id===g)||W.cat.some(x=>x.ente===g)?g:'tutte';}
function galFiltro(W){
 const esc=H.esc,X=S(),gf=gfOf(W),n=f=>W.cat.filter(f).length,ids=[...new Set([...(X.enti||[]).map(e=>e.id),...W.cat.filter(x=>x.ente).map(x=>x.ente)])];
 const en=ids.map(id=>[id,enteNome(id),n(x=>x.ente===id)]).sort((a,b)=>a[1].localeCompare(b[1],'it'));
 return `<div class="row sxgf"><label class="f">🔎 Mostra<select id="sxgf">
   <option value="tutte"${gf==='tutte'?' selected':''}>Tutte le galassie (${W.cat.length})</option>
   <option value="dx"${gf==='dx'?' selected':''}>Dextera (${n(x=>!x.ente)})</option>
   ${en.length?`<optgroup label="Enti">${en.map(([id,nm,k])=>`<option value="${esc(id)}"${gf===id?' selected':''}>${esc(nm)} (${k})</option>`).join('')}</optgroup>`:''}</select></label></div>`;
}
// v0.193.0: due moduli per la stessa voce del catalogo. In 🌌 Universo (E.dove==='uni') l'offerta: a chi si mostra, vetrina, posizione e
// descrizione di «Cosa studi?»; in Struttura → 🌀 Galassie l'identità: nome, id, descrizione, etichetta «bozza».
function copiaCampi(E,W){
 const esc=H.esc,f=E.f,en=S().enti||[];
 return `<label class="f">Per l'ente<select name="ente" required>${en.map(e=>opt(e.id,e.nome,f.ente||'')).join('')}</select></label>
  <label class="f">Nome della copia<input type="text" name="nome" maxlength="80" required value="${esc(f.nome||'')}" autocomplete="off"></label>
  <label class="f">Id (non si cambia più; di solito ente-galassia)<input type="text" name="id" maxlength="30" pattern="[a-z0-9-]{1,30}" required value="${esc(f.id||'')}" autocomplete="off"></label>
  <p class="small mut">La copia diventa una galassia dell'ente (comprata da lui, nel suo riquadro dell'Universo), non si offre nell'app madre («Non mostrare in Dextera») e va pubblicata. I progressi delle materie sono comuni; XP e badge della galassia ripartono.</p>`;
}
/* v0.216.0: scheda della vetrina (testo lungo) e due link facoltativi (solo https), per Dextera e per lo staff dell'ente. Nell'app si leggono
   aprendo la galassia in «🔒 In vetrina» (js/path.js, vetrinaHtml). Stessa regola dei link sul server (private.nodo_valido). */
export const LINK_RE=/^https:\/\/[A-Za-z0-9.-]+\.[A-Za-z]{2,}(:[0-9]{1,5})?(\/[^\s<>"'\\`]*)?$/;
function vetrinaCampi(f){const esc=H.esc;
 return `<fieldset class="f"><legend>Scheda della vetrina (facoltativa)</legend>
  <p class="small mut">Si legge nell'app aprendo la galassia in «🔒 In vetrina», sotto la descrizione: per un corso a pagamento programma, ore, docenti, date, prezzo. Va a capo dove vai a capo tu; le righe che cominciano con «- » diventano un elenco puntato.</p>
  <label class="f">Testo della scheda (al massimo 1500 caratteri)<textarea name="scheda" maxlength="1500" rows="8">${esc(f.scheda||'')}</textarea></label>
  <p class="small mut">Due pulsanti facoltativi accanto a «Chiedi l'iscrizione»: ognuno con il suo indirizzo e il testo che vuoi (se lo lasci vuoto: «Scopri di più» e «Iscriviti»).</p>
  <div class="row"><label class="f">Primo pulsante: indirizzo (il sito del corso)<input type="url" name="link_info" maxlength="300" placeholder="https://" value="${esc(f.link_info||'')}" autocomplete="off"></label>
   <label class="f">Testo del primo pulsante (al massimo 40 caratteri)<input type="text" name="link_info_testo" maxlength="40" placeholder="Scopri di più" value="${esc(f.link_info_testo||'')}" autocomplete="off"></label></div>
  <div class="row"><label class="f">Secondo pulsante: indirizzo (una pagina d'iscrizione fuori da Dextera)<input type="url" name="link_iscrizione" maxlength="300" placeholder="https://" value="${esc(f.link_iscrizione||'')}" autocomplete="off"></label>
   <label class="f">Testo del secondo pulsante (al massimo 40 caratteri)<input type="text" name="link_iscrizione_testo" maxlength="40" placeholder="Iscriviti" value="${esc(f.link_iscrizione_testo||'')}" autocomplete="off"></label></div></fieldset>`;}
function vetrinaOk(form,f){
 for(const k of ['link_info','link_iscrizione']){const v=String(f[k]||'').trim();f[k]=v;
  if(v&&(v.length>300||!LINK_RE.test(v)))return bad(form,k,'Il link comincia con https:// ed è un indirizzo completo (per esempio https://www.sito.it/corso).');}
 for(const k of ['link_info_testo','link_iscrizione_testo']){f[k]=String(f[k]||'').replace(/\s+/g,' ').trim();if(f[k].length>40)return bad(form,k,'Il testo del pulsante è lungo al massimo 40 caratteri.');}
 f.scheda=String(f.scheda||'').replace(/\r/g,'').trim();if(f.scheda.length>1500)return bad(form,'scheda','La scheda è lunga al massimo 1500 caratteri.');
 return true;}
const VK=['scheda','link_info','link_iscrizione','link_info_testo','link_iscrizione_testo'];
// v0.216.0: da dove parte una galassia nuova dell'ente: vuota, struttura vuota (materia con unità e argomenti numerati), copia di una sua
// galassia, di una comprata o di un modello di Dextera
function partenze(W){const X=S(),mie=W.cat.filter(c=>c.ente===X.ente),nome=id=>W.cat.find(c=>c.id===id)?.nome||F.catAll.find(c=>c.id===id)?.nome||id;
 return {mie:mie.map(c=>({id:c.id,nome:c.nome})),comprate:(X.en.comprate||[]).map(id=>({id,nome:nome(id)})),modelli:W.cat.filter(c=>c.modello&&!c.ente).map(c=>({id:c.id,nome:c.nome}))};}
function partenzaCampi(E,W){const esc=H.esc,f=E.f,P=partenze(W),v=f.part||'',o=(val,t)=>`<option value="${esc(val)}"${v===val?' selected':''}>${esc(t)}</option>`,
  grp=(t,L)=>L.length?`<optgroup label="${esc(t)}">${L.map(x=>o('g:'+x.id,x.nome)).join('')}</optgroup>`:'';
 return `<label class="f">Parti da<select name="part">${o('','Una galassia vuota (scegli poi le materie)')}${o('schema','Una struttura vuota: una materia nuova con unità e argomenti da riempire')}
   ${grp('Copia di una galassia dell\'ente',P.mie)}${grp('Copia di una galassia comprata da Dextera',P.comprate)}${grp('Da un modello di Dextera',P.modelli)}</select></label>
  ${v==='schema'?`<fieldset class="f"><legend>Struttura vuota</legend>
   <p class="small mut">Nasce una materia dell'ente (a domande) con le unità (pianeti) «Unità 1, 2…» e in ognuna gli argomenti (satelliti) «Argomento 1.1, 1.2…». Poi in «📚 Materie dell'ente» cambi i nomi e aggiungi attività e domande; i testi e i video in «📚 Studia».</p>
   <label class="f">Nome della materia<input type="text" name="s_nome" maxlength="80" value="${esc(f.s_nome||'')}" placeholder="per esempio: Preparazione al test" autocomplete="off"></label>
   <div class="row"><label class="f">Unità (da 1 a 10)<input type="number" name="s_unita" min="1" max="10" step="1" value="${esc(f.s_unita||4)}" inputmode="numeric"></label>
    <label class="f">Argomenti per unità (da 1 a 10)<input type="number" name="s_arg" min="1" max="10" step="1" value="${esc(f.s_arg||5)}" inputmode="numeric"></label></div></fieldset>`
  :v.startsWith('g:')?'<p class="small mut">Nasce una galassia dell\'ente con le stesse materie, unità e argomenti (e la stessa descrizione e scheda della vetrina): da qui in poi la cambi a parte. XP, classifiche e badge della copia ripartono.</p>'
  :`<p class="small mut">${P.modelli.length?'':'Dextera non ha ancora modelli. '}Le galassie comprate si copiano anche dal loro riquadro.</p>`}`;}
// v0.211.0: per lo staff dell'ente solo nome, id (con il prefisso dell'ente), descrizione ed etichetta «bozza»
function catFormEnte(E,W){
 const esc=H.esc,f=E.f,X=S(),pre=X.ente+'-',src=E.copia?(W.cat.find(c=>c.id===E.src)?.nome||F.catAll.find(c=>c.id===E.src)?.nome||E.src):'';
 return `<form class="box" id="sxform" aria-labelledby="sxf-t" novalidate><h2 id="sxf-t" tabindex="-1">${E.copia?'Copia di «'+esc(src)+'»':E.nuovo?'Nuova galassia':'Galassia «'+esc(f.nome||E.id)+'»'}</h2>
  <p class="small mut">${E.copia?`Nasce una galassia di ${esc(X.en.nome)} con le stesse materie, unità e argomenti; quella comprata resta com'è. Da qui in poi la cambi a parte; XP, classifiche e badge della copia ripartono.`:E.nuovo?'Nasce vuota: dopo averla salvata scegli le materie (Contenuti →), decidi a chi offrirla in 🌌 Universo e pubblica.':'Id '+esc(E.id)}</p>
  <label class="f">Nome<input type="text" name="nome" maxlength="80" required value="${esc(f.nome||'')}" autocomplete="off"></label>
  ${E.nuovo?`<label class="f">Id (non si cambia più: comincia con «${esc(pre)}», poi lettere minuscole, numeri e trattini; al massimo 30)<input type="text" name="id" maxlength="30" pattern="[a-z0-9-]{1,30}" required value="${esc(f.id||pre)}" autocomplete="off"></label>`:''}
  ${E.nuovo&&!E.copia?partenzaCampi(E,W):''}
  ${E.copia||(f.part||'').startsWith('g:')?'':`<label class="f">Descrizione (facoltativa, si legge in «Cosa studi?» e nella vetrina)<textarea name="descrizione" maxlength="300">${esc(f.descrizione||'')}</textarea></label>
  ${ck('bozza','Etichetta «bozza» (galassia in prova)',f.bozza)}`}
  ${E.nuovo?'':vetrinaCampi(f)}
  <div class="row"><button class="btn acc" data-a="sxsave">${E.copia?'Fai la copia':E.nuovo?'Crea la galassia':'Salva nella bozza'}</button><button type="button" class="btn" data-a="sxcancel">Annulla</button></div></form>`;
}
async function catSubmitEnte(form,E,W){
 const X=S(),V=H.V,f=E.f,pre=X.ente+'-',nome=String(f.nome||'').trim();
 form.querySelectorAll('[aria-invalid]').forEach(i=>i.removeAttribute('aria-invalid'));
 if(!nome)return bad(form,'nome','Scrivi il nome.');
 if(!E.nuovo){if(!vetrinaOk(form,f))return;H.say('Salvo…');
  const dati={nome,descrizione:String(f.descrizione||'').trim()||null,bozza:f.bozza?true:null};for(const k of VK)dati[k]=f[k]||null;
  const {error}=await rpcN('dextera_admin_nodo_salva',{p_ambito:'catalogo',p_id:E.id,p_tipo:'percorso',p_dati:dati,p_nuovo:false,p_tolto:false});
  if(error){H.status(errS(error),true);return;}
  X.edit=null;await loadStruttura();H.say('Salvato nella bozza: ricordati di pubblicare.');document.querySelector(`[data-a=sxcedit][data-id="${CSS.escape(E.id)}"]`)?.focus();return;}
 const id=String(f.id||'').trim();
 if(!/^[a-z0-9-]{1,30}$/.test(id)||!id.startsWith(pre)||id===pre)return bad(form,'id',`L'id comincia con «${pre}» e ha solo lettere minuscole, numeri e trattini (massimo 30).`);
 if(W.cat.some(x=>x.id===id)||F.catAll.some(x=>x.id===id)||rowOf('catalogo',id))return bad(form,'id',`La galassia «${id}» c'è già: scegli un altro id.`);
 // v0.216.0: copia (di una comprata, di una galassia dell'ente o di un modello) oppure struttura vuota
 const sid=E.copia?E.src:(f.part||'').startsWith('g:')?f.part.slice(2):null,schema=!sid&&f.part==='schema';
 const src=sid?(W.cat.find(x=>x.id===sid)||F.catAll.find(x=>x.id===sid)):null,K=['genitore','ordine','passi','caso','esame','ospite_di'];
 if(sid&&!src)return bad(form,'part','Galassia da copiare non trovata: ricarica la pagina.');
 let nodi=sid?(W.p[sid]?.nodi||[]):[],mappa=[];
 if(schema){const sn=String(f.s_nome||'').trim(),nu=f.s_unita,na=f.s_arg;
  if(!sn)return bad(form,'s_nome','Scrivi il nome della materia.');
  if(!Number.isInteger(nu)||nu<1||nu>10)return bad(form,'s_unita','Le unità sono da 1 a 10.');
  if(!Number.isInteger(na)||na<1||na>10)return bad(form,'s_arg','Gli argomenti per unità sono da 1 a 10.');
  let cid=(pre+slug(sn).replace(/^-+/,'')).slice(0,32).replace(/-+$/,''),k=2;const base=cid,usato=x=>W.I.has(x)||rawI().has(x)||rowOf('mappa',x);
  while(usato(cid)){cid=(base.slice(0,29)+'-'+k++).slice(0,32);if(k>99)return bad(form,'s_nome','Nome della materia già usato: scegline un altro.');}
  mappa.push({id:cid,tipo:'corso',d:{nome:sn,quiz:cid+'.json'}});nodi=[{id:cid,tipo:'corso',genitore:null,ordine:1}];
  for(let u=1;u<=nu;u++){const pid=cid+'-u'+u;mappa.push({id:pid,tipo:'pianeta',d:{nome:'Unità '+u,genitore:cid}});nodi.push({id:pid,tipo:'pianeta',genitore:cid,ordine:u});
   for(let a=1;a<=na;a++){const sat=pid+'-a'+a;mappa.push({id:sat,tipo:'satellite',d:{nome:`Argomento ${u}.${a}`,genitore:pid,ordine:a}});nodi.push({id:sat,tipo:'satellite',genitore:pid,ordine:a});}}}
 else if(!sid&&!vetrinaOk(form,f))return;
 H.say(sid?'Copio…':schema?`Creo la materia con ${mappa.length} nodi…`:'Creo…');
 let {error}=await V.sb.rpc('dextera_ente_galassia_nuova',{p_ente:X.ente,p_id:id,p_nome:nome,p_descrizione:sid?(src?.descrizione||null):(String(f.descrizione||'').trim()||null)});
 // la copia porta anche la scheda della vetrina; «bozza» solo se scelta
 if(!error){const d={};if(!sid&&f.bozza)d.bozza=true;if(sid)for(const k of VK)if(src[k])d[k]=src[k];
  if(Object.keys(d).length)({error}=await rpcN('dextera_admin_nodo_salva',{p_ambito:'catalogo',p_id:id,p_tipo:'percorso',p_dati:d,p_nuovo:false,p_tolto:false}));}
 for(const m of mappa){if(error)break;({error}=await rpcN('dextera_admin_nodo_salva',{p_ambito:'mappa',p_id:m.id,p_tipo:m.tipo,p_dati:m.d,p_nuovo:true,p_tolto:false}));}
 for(const n of nodi){if(error)break;const d={};for(const k of K)if(n[k]!==undefined)d[k]=n[k];
  ({error}=await rpcN('dextera_admin_nodo_salva',{p_ambito:id,p_id:n.id,p_tipo:n.tipo,p_dati:d,p_nuovo:false,p_tolto:false}));}
 if(error){H.status(errS(error),true);await loadStruttura();return;}
 X.edit=null;X.sel='uni';await loadStruttura();
 H.say(sid?`Copiata: «${nome}» (${nodi.length} nodi) è dell'ente. Pubblica perché arrivi nell'app.`
  :schema?`Galassia «${nome}» creata con la materia «${mappa[0].d.nome}» (${f.s_unita} unità, ${f.s_unita*f.s_arg} argomenti): cambia i nomi e aggiungi le attività in «📚 Materie dell'ente», poi pubblica.`
  :`Galassia «${nome}» creata: ora scegli le materie (Contenuti →) e pubblica.`);
 document.querySelector(`[data-a=sxcedit][data-id="${CSS.escape(id)}"]`)?.focus();
}
function catForm(E,W){
 if(S().ente)return catFormEnte(E,W);
 const esc=H.esc,f=E.f,DX=W.cat.filter(x=>!x.ente),i=DX.findIndex(x=>x.id===E.id),R=rowOf('catalogo',E.id),uni=E.dove==='uni';
 const desc=`<label class="f">Descrizione (facoltativa, si legge in «Cosa studi?» e nella vetrina)<textarea name="descrizione" maxlength="300">${esc(f.descrizione||'')}</textarea></label>`;
 const campi=uni&&f.ente?`${desc}
  <fieldset class="f"><legend>Nell'app di Dextera</legend>
   <p class="small mut">È una galassia di ${esc(enteNome(f.ente))}: non è nel catalogo di Dextera e si offre dal suo ente. Se è un corso a pagamento, in Dextera si può mostrare in vetrina.</p>
   ${ck('vetrina','In vetrina su Dextera 🔒 (a chi non la può aprire si mostra con il lucchetto e «Chiedi l\'iscrizione»)',f.vetrina)}</fieldset>
  <p class="small mut">A chi si offre nell'ente (nascosta, riservata, vetrina sul suo dominio, posizione) si sceglie con «A chi si offre…» nel riquadro dell'ente.</p>`
 :uni?`${desc}
  ${E.id==='base'?'<p class="small mut">Il percorso completo è sempre visibile: è quello di partenza.</p>':`<fieldset class="f"><legend>A chi si offre nell'app di Dextera</legend>
   ${ck('nascosto','Nascosta (non si offre a nessuno in «Cosa studi?»; chi l\'ha già scelta la tiene)',f.nascosto)}
   ${ck('riservato','Riservata 🔒 (si offre solo a chi la vede: membri degli enti che l\'hanno comprata, classi e iscrizioni di questa galassia)',f.riservato)}
   ${ck('solo_enti','Non mostrare in Dextera (si offre solo dagli enti che la hanno)',f.solo_enti)}
   ${ck('vetrina','In vetrina su Dextera 🔒 (a chi non la può aprire si mostra con il lucchetto e «Chiedi l\'iscrizione»)',f.vetrina)}</fieldset>`}
  <label class="f">Posizione in «Cosa studi?» (facoltativa; ora ${i>=0?i+1:DX.length+1}°)<input type="number" name="ordine" min="1" max="99" step="1" value="${esc(f.ordine??'')}" inputmode="numeric"></label>
  <p class="small mut">Le galassie degli enti (comprate, gratuite, in vetrina sul loro dominio) si scelgono nella scheda dell'ente, «🌐 Cosa si vede».</p>`
 :E.copia?copiaCampi(E,W)
 :`<label class="f">Nome<input type="text" name="nome" maxlength="80" required value="${esc(f.nome||'')}" autocomplete="off"></label>
  ${E.nuovo?`<label class="f">Id (non si cambia più: lettere minuscole, numeri e trattini, al massimo 30)<input type="text" name="id" maxlength="30" pattern="[a-z0-9-]{1,30}" required value="${esc(f.id||'')}" autocomplete="off" aria-describedby="sxid-d"></label><span class="small mut" id="sxid-d">Lega progressi, XP e badge del percorso: sceglilo bene.</span>`:''}
  ${desc}
  ${ck('bozza','Etichetta «bozza» (galassia in prova)',f.bozza)}
  ${E.id==='base'||f.ente?'':ck('modello','📐 Modello per gli enti (non si offre nell\'app né in vetrina: lo staff degli enti la copia con «+ Nuova galassia» → Da un modello)',f.modello)}
  ${E.id==='base'?'':`<label class="f">Di chi è<select name="ente">${opt('','Dextera',f.ente||'')}${(S().enti||[]).map(e=>opt(e.id,e.nome,f.ente||'')).join('')}</select></label>
   <p class="small mut">Una galassia di un ente sta nel suo riquadro dell'Universo; nell'app madre si offre come decidi in «In Dextera…».</p>`}
  ${E.nuovo?'':'<p class="small mut">A chi si offre (nascosta, riservata, vetrina) si sceglie in 🌌 Universo.</p>'}`;
 return `<form class="box" id="sxform" aria-labelledby="sxf-t" novalidate><h2 id="sxf-t" tabindex="-1">${E.copia?'Copia «'+esc(W.cat.find(c=>c.id===E.src)?.nome||E.src)+'» per un ente':E.nuovo?'Nuova galassia (percorso)':(uni?'Offerta di «':'Galassia «')+esc(f.nome||E.id)+'»'}</h2>
  <p class="small mut">${E.copia?'Nasce una galassia nuova dell\'ente, con le stesse materie, unità e argomenti; da lì in poi si cambia a parte. Le materie (corsi, domande) restano quelle della mappa, comuni alle due galassie.':E.nuovo?'Nasce vuota e nascosta a nessuno: dopo averla salvata, scegli le materie (Contenuti →), decidi a chi offrirla in 🌌 Universo e pubblica.':'Id '+esc(E.id)+(R?' · cambiata nella bozza':'')}</p>
  ${campi}
  ${uni?pagamentoCampi(E,W):''}
  ${E.copia||E.id==='base'?'':vetrinaCampi(f)}
  <div class="row"><button class="btn acc" data-a="sxsave">Salva nella bozza</button><button type="button" class="btn" data-a="sxcancel">Annulla</button></div></form>`;
}
/* v0.226.0 (Corso Standard ABA, fase 2): sistemi della galassia che si comprano a parte (catalogo: corsi_a_pagamento). Nell'app restano col
   lucchetto finché la persona non ha un accesso valido a un prodotto che li sblocca (🏷 Prodotti → «Sblocca i sistemi»); lo staff vede tutto. */
function pagamentoCampi(E,W){const esc=H.esc,f=E.f,L=(W.p[E.id]?.nodi||[]).filter(n=>n.tipo==='corso'&&!n.genitore);
 if(!L.length)return '';const on=f.corsi_a_pagamento||[];
 return `<fieldset class="f"><legend>Sistemi a pagamento a parte</legend>
  <p class="small mut">Chi apre la galassia vede questi sistemi con il lucchetto e l'invito ad acquistarli (per esempio il Livello 1 come aggiunta del corso). Si aprono con un prodotto che li sblocca (🏷 Prodotti → «Sblocca i sistemi») usato in un'offerta. Il Test di partenza resta aperto a tutti.</p>
  ${L.map(n=>`<label class="ck"><input type="checkbox" name="cpp" value="${esc(n.id)}"${on.includes(n.id)?' checked':''}> ${esc(W.I.get(n.id)?.n.nome||n.id)}: a pagamento a parte</label>`).join('')}</fieldset>`;}
const catF=x=>({ente:x?.ente||'',nome:x?.nome||'',descrizione:x?.descrizione||'',nascosto:!!x?.nascosto,riservato:!!x?.riservato,solo_enti:!!x?.solo_enti,vetrina:!!x?.vetrina,bozza:!!x?.bozza,ordine:x?.ordine??null,
 scheda:x?.scheda||'',link_info:x?.link_info||'',link_iscrizione:x?.link_iscrizione||'',link_info_testo:x?.link_info_testo||'',link_iscrizione_testo:x?.link_iscrizione_testo||'',modello:!!x?.modello,corsi_a_pagamento:Array.isArray(x?.corsi_a_pagamento)?[...x.corsi_a_pagamento]:[]});
// differenza dalla voce dei file: solo i campi cambiati (null = tolto); un percorso nuovo ha tutti i campi
function catDati(id,f){
 const raw=F.catAll.find(x=>x.id===id),norm=(k,v)=>{if(typeof v==='string')v=v.trim();if(Array.isArray(v)&&!v.length)return undefined;if(v===''||v==null||v===false)return undefined;return v;},d={};
 for(const k of ['nome','descrizione','nascosto','riservato','solo_enti','vetrina','bozza','ordine','ente','scheda','link_info','link_iscrizione','link_info_testo','link_iscrizione_testo','modello','corsi_a_pagamento']){const v=norm(k,f[k]);if(raw){const r=norm(k,raw[k]);if(JSON.stringify(v)!==JSON.stringify(r))d[k]=v===undefined?null:v;}else if(v!==undefined)d[k]=v;}
 return {raw,d};
}
async function catSave(id,f,msg){
 const V=H.V,{raw,d}=catDati(id,f);let error;
 if(raw&&!Object.keys(d).length){if(rowOf('catalogo',id))({error}=await rpcN('dextera_admin_nodo_togli',{p_ambito:'catalogo',p_id:id}));}
 else ({error}=await rpcN('dextera_admin_nodo_salva',{p_ambito:'catalogo',p_id:id,p_tipo:'percorso',p_dati:d,p_nuovo:!raw,p_tolto:false}));
 if(error){H.status(errS(error),true);return false;}
 S().edit=null;await loadStruttura();H.say(msg||'Salvato nella bozza: ricordati di pubblicare.');return true;
}
async function catSubmit(form){
 const E=S().edit,W=vista();leggi(form);
 if(S().ente)return catSubmitEnte(form,E,W);
 if(E.f.ente){E.f.solo_enti=true;E.f.nascosto=false;E.f.riservato=false;} // una galassia di un ente non si offre in Dextera: al massimo vetrina
 if(E.copia)return copiaSubmit(form,E,W);form.querySelectorAll('[aria-invalid]').forEach(i=>i.removeAttribute('aria-invalid'));
 const f=E.f;if(!String(f.nome||'').trim())return bad(form,'nome','Scrivi il nome.');
 if(!vetrinaOk(form,f))return;if(f.ente)f.modello=false; // v0.216.0: un modello è sempre di Dextera
 if(f.ordine!=null&&(!Number.isInteger(f.ordine)||f.ordine<1||f.ordine>99))return bad(form,'ordine','La posizione è un numero da 1 a 99.');
 let id=E.id;
 if(E.nuovo){id=f.id||slug(f.nome).slice(0,30);if(!/^[a-z0-9-]{1,30}$/.test(id))return bad(form,'id','Id non valido: lettere minuscole, numeri e trattini (massimo 30).');
  if(RISERVATI.has(id))return bad(form,'id',`«${id}» è un nome riservato: scegline un altro.`);
  if(W.cat.some(x=>x.id===id)||F.catAll.some(x=>x.id===id)||rowOf('catalogo',id))return bad(form,'id',`Il percorso «${id}» c'è già: scegli un altro id.`);}
 H.say('Salvo…');
 if(await catSave(id,f,E.nuovo?'Percorso creato nella bozza: ora scegli le materie (Contenuti →) e pubblica.':undefined))document.querySelector(`[data-a=sxcedit][data-id="${CSS.escape(id)}"]`)?.focus();
}
// copia di una galassia per un ente (v0.195.0): voce del catalogo dell'ente, nodi del percorso copiati nella bozza, galassia tra quelle dell'ente
async function copiaSubmit(form,E,W){
 const V=H.V,f=E.f,id=String(f.id||'').trim(),ente=f.ente;
 form.querySelectorAll('[aria-invalid]').forEach(i=>i.removeAttribute('aria-invalid'));
 if(!ente)return bad(form,'ente','Scegli l\'ente.');
 if(!String(f.nome||'').trim())return bad(form,'nome','Scrivi il nome.');
 if(!/^[a-z0-9-]{1,30}$/.test(id))return bad(form,'id','Id non valido: lettere minuscole, numeri e trattini (massimo 30).');
 if(RISERVATI.has(id))return bad(form,'id',`«${id}» è un nome riservato: scegline un altro.`);
 if(W.cat.some(x=>x.id===id)||F.catAll.some(x=>x.id===id)||rowOf('catalogo',id))return bad(form,'id',`La galassia «${id}» c'è già: scegli un altro id.`);
 const src=W.cat.find(x=>x.id===E.src),nodi=W.p[E.src]?.nodi||[],K=['genitore','ordine','passi','caso','esame','ospite_di'];
 H.say('Copio…');
 let {error}=await rpcN('dextera_admin_nodo_salva',{p_ambito:'catalogo',p_id:id,p_tipo:'percorso',p_dati:{nome:f.nome.trim(),ente,solo_enti:true,...(src?.descrizione?{descrizione:src.descrizione}:{})},p_nuovo:true,p_tolto:false});
 for(const n of nodi){if(error)break;const d={};for(const k of K)if(n[k]!==undefined)d[k]=n[k];
  ({error}=await rpcN('dextera_admin_nodo_salva',{p_ambito:id,p_id:n.id,p_tipo:n.tipo,p_dati:d,p_nuovo:false,p_tolto:false}));}
 if(error){H.status(errS(error),true);await loadStruttura();return;}
 // la copia è dell'ente: tra le sue galassie (comprate o proprie)
 const sc=await V.sb.rpc('dextera_ente_scheda',{p_ente:ente});
 if(!sc.error&&sc.data){const d=sc.data;
  const r=await V.sb.rpc('dextera_admin_ente_salva',{p:{id:ente,nome:d.nome,posti:d.posti??null,dal:d.dal||null,al:d.al||null,nota:d.nota||null,archiviato:!!d.archiviato,percorsi:[...new Set([...(d.percorsi||[]),id])],nuovo:false}});
  if(r.error)H.status('Copia fatta nella bozza, ma non sono riuscito ad aggiungerla alle galassie dell\'ente: aggiungila dalla sua scheda (Modifica).',true);}
 S().edit=null;if(V.uv)V.uv.enti=null;await loadStruttura();
 H.say(`Copiata: «${f.nome.trim()}» (${nodi.length} nodi) è dell'ente. Pubblica la bozza perché arrivi nell'app.`);
 document.querySelector(`[data-a=sxcedit][data-id="${CSS.escape(id)}"]`)?.focus();
}
async function catClick(a,b){
 const X=S(),V=H.V,W=vista(),id=b.dataset.id,x=W.cat.find(c=>c.id===id);
 if(X.ente&&(a==='sxccopia'||a==='sxcnew')){const pre=X.ente+'-',src=a==='sxccopia'?(x||F.catAll.find(c=>c.id===id)):null;if(a==='sxccopia'&&!src)return;
  X.edit={amb:'catalogo',tipo:'percorso',nuovo:true,copia:a==='sxccopia',src:id,id:'',f:{...catF(null),nome:src?src.nome+' ('+X.en.nome+')':'',id:src?(pre+id).slice(0,30):pre}};redraw(true);return;}
 if(X.ente&&a==='sxcdel'){if(!x)return;const pub=(X.ultima?.struttura||[]).some(r=>r.ambito==='catalogo'&&r.id===id);
  if(!confirm(`Eliminare «${x.nome}» con tutto il suo contenuto? ${pub?'Sparisce dall\'app con la prossima «Pubblica»: chi la studiava non la trova più (i progressi restano sul server).':'Non è mai stata pubblicata: sparisce subito.'}`))return;
  H.say('Elimino…');const {error}=await rpcN('dextera_admin_nodo_togli',{p_ambito:'catalogo',p_id:id});if(error){H.status(errS(error),true);return;}
  if(X.sel===id)X.sel='uni';X.edit=null;await loadStruttura();H.say(pub?`«${x.nome}» eliminata nella bozza: ricordati di pubblicare.`:`«${x.nome}» eliminata.`);document.querySelector('[data-a=sxcnew]')?.focus();return;}
 if(a==='sxccopia'){if(!x)return;const e0=(S().enti||[])[0];X.edit={amb:'catalogo',tipo:'percorso',nuovo:true,copia:true,src:id,id:'',f:{...catF(null),nome:x.nome,ente:e0?.id||'',id:e0?(e0.id+'-'+id).slice(0,30):''}};redraw(true);return;}
 if(a==='sxcnew'){const g=gfOf(vista());X.edit={amb:'catalogo',tipo:'percorso',nuovo:true,id:'',f:{...catF(null),bozza:true,ente:g==='tutte'||g==='dx'?'':g}};redraw(true);return;}
 if(a==='sxcedit'){if(!x)return;X.edit={amb:'catalogo',tipo:'percorso',nuovo:!F.catAll.some(c=>c.id===id),id,f:catF(x),dove:b.dataset.dove||'str'};
  X.edit.nuovo=false;redraw(true);return;}
 if(a==='sxcvis'){if(!x||id==='base')return;H.say('Salvo…');
  if(await catSave(id,{...catF(x),nascosto:!x.nascosto},x.nascosto?`«${x.nome}» di nuovo visibile nella bozza: ricordati di pubblicare.`:`«${x.nome}» nascosto nella bozza: ricordati di pubblicare.`))
   document.querySelector(`[data-a=sxcvis][data-id="${CSS.escape(id)}"]`)?.focus();return;}
 if(a==='sxcundo'){const {error}=await rpcN('dextera_admin_nodo_togli',{p_ambito:'catalogo',p_id:id});if(error){H.status(errS(error),true);return;}
  await loadStruttura();H.say('Di nuovo com\'è nei file (nella bozza).');return;}
 if(a==='sxcdel'){if(!x||id==='base')return;const file=F.catAll.some(c=>c.id===id),righe=rowsOf().filter(r=>r.ambito===id);
  if(!confirm(file?`Eliminare «${x.nome}» dal catalogo? Sparisce da «Cosa studi?»; chi lo studiava torna al percorso completo (i progressi restano sul server). Per non mostrarlo basta «Nascondi». Vale dopo «Pubblica».`
   :`Eliminare il percorso nuovo «${x.nome}» e le sue ${righe.length} scelte dalla bozza? Va nel cestino: si ripristina da 🗄 Archivio e cestino.`))return;
  H.say('Elimino…');let error;
  if(!await copiaStruttura(x.nome||id,'galassia',[['catalogo',id],...(file?[]:righe.map(r=>[id,r.id]))]))return; // v0.204.0
  if(file)({error}=await rpcN('dextera_admin_nodo_salva',{p_ambito:'catalogo',p_id:id,p_tipo:'percorso',p_dati:{},p_nuovo:false,p_tolto:true}));
  else{for(const r of righe){({error}=await rpcN('dextera_admin_nodo_togli',{p_ambito:id,p_id:r.id}));if(error)break;}
   if(!error)({error}=await rpcN('dextera_admin_nodo_togli',{p_ambito:'catalogo',p_id:id}));}
  if(error){H.status(errS(error),true);return;}
  if(X.sel===id)X.sel='uni';X.edit=null;await loadStruttura();H.say(file?`«${x.nome}» eliminato nella bozza: ricordati di pubblicare.`:`«${x.nome}» eliminato dalla bozza.`);document.querySelector('[data-a=sxcnew]')?.focus();return;}
}

/* ---------- 🌌 Universo (v0.193.0, scelta dell'autore del 16/12/2026) ----------
   La voce del menu «🌌 Universo» (admin/universo.js) mostra che cosa si offre e a chi: le galassie dell'app di Dextera (qui, dal catalogo
   della bozza) e quelle di ogni ente. Le scelte sulle galassie di Dextera stanno nella stessa bozza della struttura e valgono dopo «Pubblica». */
export const sxPronta=()=>!!S()&&!S().err&&!!F.mappa;
export const sxErr=()=>S()?.err||'';
// modifiche del catalogo non pubblicate, tutte le modifiche, errori che bloccano la pubblicazione
export function bozzaCat(){
 const A=new Map((S().ultima?.struttura||[]).filter(r=>r.ambito==='catalogo').map(r=>[r.id,r])),B=rowsOf().filter(r=>r.ambito==='catalogo');
 let n=B.filter(r=>{const a=A.get(r.id);return !a||sig(a)!==sig(r);}).length;for(const id of A.keys())if(!B.some(r=>r.id===id))n++;
 return {n,tot:diff().length,err:controlli().E.length};
}
export const catEditHtml=()=>{const E=S()?.edit;return E&&E.amb==='catalogo'&&E.dove==='uni'?catForm(E,vista()):'';};
export const galassie=()=>vista().cat;
// ctx: {enti: {galassia: [{id, nome, come}]}, dex: true se si possono aprire le battute di DEX}
// scheda di una galassia per un ente (v0.194.0): righe [[titolo, html]] e pulsanti già pronti
export function galassiaCard(id,tags,righe,bottoni){
 const W=vista(),x=W.cat.find(c=>c.id===id)||{id,nome:id},SP=studiaPer(),T=albero(id,W),k=conta(T,SP),esc=H.esc;
 return `<li class="ugal" data-egal="${esc(id)}"><div class="uhead">${lvHead('percorso',x.nome,id,' '+tags.join(' '))}</div>
  <dl class="kv small">${righe.map(([t,v])=>`<dt>${esc(t)}</dt><dd>${v}</dd>`).join('')}<dt>Contenuto</dt><dd>${T.length?esc(numeri(k)):'Nessuna materia.'}</dd></dl>
  <div class="row">${bottoni}</div></li>`;
}
export function catalogoHtml(ctx){
 const W=vista(),esc=H.esc,SP=studiaPer();
 const card=x=>{const T=albero(x.id,W),k=conta(T,SP),vuoto=!T.length,en=ctx.enti[x.id]||[];
  const dove=x.modello?'Non si offre: è un modello per gli enti':x.nascosto?'Non si offre':x.solo_enti?'Solo dagli enti':x.riservato?'Solo a chi la vede (enti, classi, iscrizioni)':'A tutti';
  return `<li class="ugal${x.nascosto?' unasc':''}" data-gal="${esc(x.id)}"><div class="uhead">${lvHead('percorso',x.nome,x.id,' '+[
    x.modello?tag('📐 Modello per gli enti','aperta'):x.nascosto?tag('🙈 Nascosta','scartata'):tag('👁 Visibile','risolta'),x.riservato?tag('🔒 Riservata','aperta'):'',x.solo_enti?tag('🏢 Solo enti','aperta'):'',x.vetrina?tag('🛍 In vetrina','risolta'):'',vuoto?tag('in arrivo (vuota)','aperta'):'',stato('catalogo',x.id)].join(' '))}</div>
   <dl class="kv small"><dt>In Dextera</dt><dd>${esc(dove)}${x.vetrina&&!x.nascosto?' · in vetrina a chi non la apre':''}</dd>
    <dt>Enti</dt><dd>${en.length?en.map(e=>`<button class="lnk" data-a="ugente" data-id="${esc(e.id)}">${esc(e.nome)}</button> <span class="mut">(${esc(e.come)})</span>`).join(', '):'<span class="mut">Nessuno</span>'}</dd>
    <dt>Contenuto</dt><dd>${vuoto?'Nessuna materia.':esc(numeri(k))}</dd></dl>
   <div class="row">${x.id==='base'?'':`<button class="btn" data-a="sxcvis" data-id="${esc(x.id)}">${x.nascosto?'👁 Mostra':'🙈 Nascondi'}</button>`}
    <button class="btn" data-a="sxcedit" data-dove="uni" data-id="${esc(x.id)}">A chi si offre…</button>
    <button class="btn" data-a="ugstr" data-id="${esc(x.id)}">🧭 Contenuti in Struttura →</button>
    ${ctx.dai&&x.id!=='base'?`<button class="btn" data-a="ugdai" data-id="${esc(x.id)}">🏢 Dai agli enti…</button>`:''}
    ${ctx.dex?`<button class="btn" data-a="ugdex" data-v="g:${esc(x.id)}">🪐 Battute di DEX →</button>`:''}</div>${ctx.extra?ctx.extra(x):''}</li>`;};
 return `<ul class="ugals">${W.cat.filter(x=>!(ctx.senza&&ctx.senza(x))).map(card).join('')}</ul>`;
}

/* ---------- pubblicazione, versioni, esportazione ---------- */
function pubDialog(ente){
 const X=S(),L=ente?[]:diff(),esc=H.esc,dlg=H.$('conferma'),nomeE=ente?((X.enti||[]).find(e=>e.id===ente)?.nome||ente):X.ente?X.en.nome:'';
 if(ente||X.ente){dlg.innerHTML=`<form method="dialog"><h2>Pubblicare le galassie di ${esc(nomeE)}?</h2>
  ${L.length?`<p>Cambia rispetto alla versione in uso:</p><ul>${L.slice(0,40).map(x=>`<li>${esc(x)}</li>`).join('')}${L.length>40?`<li>… e altre ${L.length-40}</li>`:''}</ul>`:''}
  <p class="small mut">Si pubblicano solo le galassie dell'ente: il resto dell'app resta com'è. Chi le studia le vede dalla prossima apertura con la rete.</p>
  <label class="f">Nota (facoltativa)<input type="text" id="sxpub-nota" maxlength="300" autocomplete="off"></label>
  <div class="row"><button class="btn" value="no" formnovalidate>Annulla</button><button class="btn acc" value="si">Pubblica</button></div></form>`;
  dlg.onclose=async()=>{const back=ente?`[data-a=sxpubente][data-v="${CSS.escape(ente)}"]`:'[data-a=sxpub]';if(dlg.returnValue!=='si'){document.querySelector(back)?.focus();return;}
   const nota=H.$('sxpub-nota').value;H.say('Pubblico…');
   const {data,error}=ente?await H.V.sb.rpc('dextera_ente_struttura_pubblica',{p_ente:ente,p_nota:nota}):await rpcN('dextera_admin_struttura_pubblica',{p_nota:nota});
   if(error){H.status(errS(error),true);return;}
   await loadStruttura();H.say('Pubblicate le galassie di '+nomeE+' (versione '+data+'): l\'app le usa dalla prossima apertura con la rete.');document.querySelector('[data-a=sxpub]')?.focus();};
  dlg.returnValue='';dlg.showModal();dlg.querySelector('button[value=no]').focus();return;}
 dlg.innerHTML=`<form method="dialog"><h2>Pubblicare la bozza della struttura?</h2>
  <p>Cambia rispetto alla versione in uso:</p><ul>${L.slice(0,40).map(x=>`<li>${esc(x)}</li>`).join('')}${L.length>40?`<li>… e altre ${L.length-40}</li>`:''}</ul>
  <p class="small mut">L'app la usa dalla prossima apertura con la rete e la tiene anche offline. Puoi sempre tornare a una versione di prima.</p>
  <label class="f">Nota (facoltativa, es. «nuovo satellite Tallone»)<input type="text" id="sxpub-nota" maxlength="300" autocomplete="off"></label>
  <div class="row"><button class="btn" value="no" formnovalidate>Annulla</button><button class="btn acc" value="si">Pubblica</button></div></form>`;
 dlg.onclose=async()=>{if(dlg.returnValue!=='si'){document.querySelector('[data-a=sxpub]')?.focus();return;}
  const nota=H.$('sxpub-nota').value;H.say('Pubblico…');
  const {data,error}=await rpcN('dextera_admin_struttura_pubblica',{p_nota:nota});
  if(error){H.status(errS(error),true);return;}
  await loadStruttura();H.say('Pubblicata la versione '+data+': l\'app la usa dalla prossima apertura con la rete.');document.querySelector('[data-a=sxpub]')?.focus();};
 dlg.returnValue='';dlg.showModal();dlg.querySelector('button[value=no]').focus();
}
async function ripristina(v){
 if(S().edit&&!confirm('Hai un modulo aperto non salvato: si perde. Continuare?'))return;
 if(!confirm('Tornare alla versione '+v+'? Si crea una versione nuova uguale alla '+v+' (anche la bozza diventa così) e l\'app la usa dalla prossima apertura con la rete.'))return;
 H.say('Torno alla versione '+v+'…');
 const {data,error}=await H.V.sb.rpc('dextera_admin_struttura_ripristina',{p_numero:v,p_nota:null});
 if(error){H.status(errS(error),true);return;}
 S().edit=null;await loadStruttura();H.say('Fatto: la versione '+data+' è uguale alla '+v+' ed è quella in uso.');
}
async function esporta(){
 const U=S().versioni[0];if(!U)return;
 const {data,error}=await H.V.sb.rpc('dextera_admin_struttura_versione',{p_numero:U.numero});
 if(error){H.status(errS(error),true);return;}
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,1)],{type:'application/json'}));
 a.download='dextera-struttura-v'+U.numero+'.json';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);
 H.say('Esportata la versione '+U.numero+'. Per riportarla nei file: python3 atlante/build/importa_struttura.py dextera-struttura-v'+U.numero+'.json --applica');
}
