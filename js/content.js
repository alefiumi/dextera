/* Carica i contenuti da content/ e li trasforma nelle strutture usate dal gioco.
   Ogni modulo ha strutture singole (B: ossa, giri…) con le forme per ogni vista (s.a anteriore, s.p posteriore) e il gruppo (g),
   e gruppi (GR: ossa raggruppate, lobi e aree del cervello) con i membri (m). */
import {renderShape} from './shapes.js';
import {applyCorr,refreshCorr} from './correzioni.js';
import {applyRegole,refreshRegole} from './regole.js';
import {applyStruttura,refreshStruttura,copiaOrigine,origini} from './struttura.js';
import {applyPacchetti,refreshPacchetti} from './pacchetti.js';
import {refreshDexBattute} from './dex-battute.js';

// ogni file passa dalle correzioni dei docenti accettate (js/correzioni.js) prima di essere usato
const getRaw=f=>fetch('content/'+f).then(r=>{if(!r.ok)throw new Error(f+': HTTP '+r.status);return r.json();})
 .then(j=>{applyCorr('content/'+f.split('?')[0],j);return j;});

export async function loadContent(){
 // correzioni accettate dopo l'ultima apertura: si chiedono al server insieme all'indice (al massimo 1,5 s; senza rete la copia di prima)
 // e regole e badge (js/regole.js) e struttura dei corsi e dei percorsi (js/struttura.js) pubblicati dal gestionale, nello stesso tempo
 // e i pacchetti di contenuto (js/pacchetti.js: giochi ed esercizi della Palestra) e le battute di DEX (js/dex-battute.js, v0.172.0)
 const corr=refreshCorr(1500),reg=refreshRegole(1500),str=refreshStruttura(1500),pk=refreshPacchetti(1500),dx=refreshDexBattute(1500);
 const idx=await getRaw('index.json');
 await Promise.all([corr,reg,str,pk,dx]);
 // ?v= dice al service worker di servire tutti i file della stessa versione dell'indice.
 const get=f=>getRaw(f+'?v='+encodeURIComponent(idx.version));
 // file del percorso (fase 1): mappa delle competenze, dati delle lezioni, regole e percorso pubblicato (content/percorsi/)
 const has=f=>(idx.files||[]).includes(f),opt=f=>has(f)?get(f).catch(e=>{console.warn(e);return null;}):null;
 const [mods,nc,mappa,lez,regole,perc]=await Promise.all([Promise.all(idx.modules.map(id=>get(id+'.json'))),get(idx.nc),
  opt('mappa.json'),opt('lezioni.json'),opt('regole.json'),opt('percorsi/base.json')]);
 // atlante dei grafici e delle formule dei corsi che non sono di anatomia (ambiti.js)
 const graf=await opt('grafici.json');
 // corsi a quiz (Test UCBM, corsi MCB): il file dei quesiti è in mappa → corso → quiz (senza: ucbm.json per il corso ucbm)
 const QZ={};
 if(mappa)await Promise.all(mappa.corsi.map(async c=>{const f=c.quiz||(c.id==='ucbm'?'ucbm.json':null);const d=f&&await opt(f);if(d){mergeQuiz(c,d);Object.assign(QZ,d.quesiti||{});}}));
 // domande scritte nel gestionale e riportate nei file per i passi dell'anatomia (testi/domande.json → content/domande.json)
 const dq=await opt('domande.json');if(dq)Object.assign(QZ,dq.quesiti||{});
 // altri percorsi (fase 6): catalogo in index.json → percorsi [{id, nome, file?, bozza?}]; senza file = «in arrivo»
 const CAT=(idx.percorsi||[{id:'base',nome:'Percorso completo',file:'percorsi/base.json'}]).filter(x=>x&&x.id);
 const PERCORSI={};if(perc)PERCORSI[perc.id||'base']=perc;
 await Promise.all(CAT.filter(x=>x.file&&x.file!=='percorsi/base.json').map(async x=>{const d=await opt(x.file);if(d)PERCORSI[x.id]=d;}));
 // struttura cambiata dal gestionale (versione pubblicata): nomi, ordine, strutture dei passi, nodi nuovi, nodi dei percorsi
 // e domande e casi clinici (seconda parte del rilascio 5): quesiti in QZ, casi negli elenchi dei moduli e di lezioni.json
 const cm=id=>mods.find(m=>m.id===id)?.cases;
 const STR=mappa?applyStruttura(mappa,PERCORSI,{Q:QZ,cat:CAT,casi:{corpo:cm('corpo'),neuro:lez?.casi_neuro,cuore:cm('cuore'),polmoni:cm('polmoni')}}):0; // anche il catalogo (v0.175.0)
 if(mappa)copiaOrigine(mappa); // v0.244.0: copie dell'editor delle galassie (passi, schede e strategia dell'originale)
 const PK=mappa?applyPacchetti(QZ,new Set(mappa.corsi.map(c=>c.id))):0; // pacchetti pubblicati: domande dei quiz in QZ
 if(regole)applyRegole(regole); // numeri cambiati dal gestionale (versione pubblicata)
 const MODS={};
 for(const m of mods){
  const GR=m.groups.map(g=>({...g,group:true}));
  const gOf=Object.fromEntries(GR.filter(g=>!g.area).flatMap(g=>g.m.map(id=>[id,g])));
  const B=m.structures.map(x=>({...x,r:x.r||gOf[x.id]?.n||'',s:Object.fromEntries(Object.entries(x.s).map(([v,sh])=>[v,renderShape(sh)])),
   // s1: solo il primo tracciato (il lato destro per le ossa pari); sf: sagoma intera del lato destro, senza ciò che la
   // copre (pezzi del puzzle: una costa intera e non i tratti che si vedono tra le altre), sb: il suo riquadro
   s1:Object.fromEntries(Object.entries(x.s).map(([v,sh])=>[v,renderShape(sh.slice(0,1))])),
   sf:Object.fromEntries(Object.entries(x.sf||{}).map(([v,d])=>[v,renderShape([{poly:d}])])),sb:x.sb||{},vis:x.vis||{}}));
  const byId=Object.fromEntries([...B,...GR].map(x=>[x.id,x]));
  MODS[m.id]={id:m.id,label:m.label,B,GR,byId,M:m.muscles||[],CASES:m.cases,W:m.W,H:m.H,views:m.views||['a'],vnames:m.vnames||{},zviews:m.zviews||{},grpn:m.grpn,expl:m.expl,thin:m.thin||[],LM:m.lm||{}};
 }
 return {version:idx.version,GRAF:graf,STR,PK,UCBM:QZ,MODS,NC:nc.items,MAPPA:mappa,ORIG:origini(mappa),LEZ:lez,REGOLE:regole,PERCORSO:perc,PERCORSI,PCAT:CAT};
}
// Corsi a quiz (Test UCBM, fase 6; corsi MCB): content/<quiz> (generato da testi.py da testi/ucbm-*.json, testi/mcb-*.json) ha i quesiti
// e i passi dei satelliti. La mappa resta scritta a mano senza passi: qui i satelliti ricevono i loro passi; un pianeta senza passi resta
// «in arrivo» (pl.in_arrivo) e il corso si apre appena un pianeta è pronto. In un pianeta pronto, un satellite senza passi resta «in arrivo»
// (s.in_arrivo; la galassia LUISS è uscita con 4 satelliti su 9, dalla v0.131.0 tutti e 9): fuori dai conti, mostrato solo come programma. Galassia LUISS: il riquadro
// «Strategia» di ogni satellite (u.strategie → s.strategia) e le prove intere del corso (u.prove → c.prove: il Test di partenza).
// Corso Standard ABA: le schede di «Leggi e guarda» (u.leggi → s.leggi: {registrazione, sezioni [{titolo, testo, lunga}]}).
function mergeQuiz(c,u){
 let any=false;
 for(const pl of c.pianeti){let has=false;for(const s of pl.satelliti){const ps=u.passi?.[s.id];if(ps&&ps.length){s.passi=ps;has=true;delete s.in_arrivo;}else if(!(s.passi||[]).length)s.in_arrivo=true;if(u.strategie?.[s.id])s.strategia=u.strategie[s.id];if(u.leggi?.[s.id])s.leggi=u.leggi[s.id];}if(has)any=true;else pl.in_arrivo=true;}
 if(any)delete c.in_arrivo;
 if(u.prove)c.prove=u.prove;
}
