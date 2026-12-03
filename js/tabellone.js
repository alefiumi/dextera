/* Tabellone dei gruppi (v0.103.0, sezione 6 della specifica; file SQL 20261208090000_dextera_tabellone.sql).
   Nella card di ogni casata e di ogni equipaggio: i migliori della settimana e del mese (per punti portati e per XP totali) e il
   pulsante «Tabellone», che apre due viste: «Per giorno» (punti di ognuno negli ultimi 7 giorni, divisi in lezioni, Palestra, badge)
   e «Azioni» (cronologia delle singole lezioni, partite e badge, con ora e punti; il server la tiene 7 giorni).
   Lo vedono solo i membri del gruppo (lo controlla dextera_tabellone sul server). Serve la rete: niente copia sul telefono.
   Testi degli utenti sempre con esc(). */
import {app} from './state.js';
import {account as A,esc,online} from './account.js';
import * as P from './percorso.js';
import {badgeById} from './badges.js';

const D={};               // 'k:<casata>' | 'c:<equipaggio>' → {at, d, full, busy, err}
const UI={open:null,view:'giorni'};
let HOOK={redraw:()=>{}},MISSING=0,UID=null; // MISSING = quando il server ha detto che la funzione non c'è (si riprova dopo 10 minuti)
export const setTabelloneHooks=o=>{HOOK={...HOOK,...o};};
const STALE=5*60e3;
// ridisegna la scheda e rimette il fuoco sul pulsante del tabellone che lo aveva (il disegno sostituisce i nodi)
const tbSel=b=>b?.dataset?.tb?`[data-tb="${b.dataset.tb}"]${b.dataset.c?`[data-c="${b.dataset.c}"]`:`[data-k="${b.dataset.k}"]`}${b.dataset.v?`[data-v="${b.dataset.v}"]`:''}`:'';
function redraw(sel=tbSel(document.activeElement)){HOOK.redraw();if(sel&&!document.activeElement?.dataset?.tb)document.querySelector(sel)?.focus();}
const key=(k,c)=>c?'c:'+c:'k:'+k;
const nm=(d,u)=>(u===A.user?.id?'Tu':(d.nomi||{})[u])||'(senza nome)';
const fmt=n=>Number(n||0).toLocaleString('it');
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,KID=/^[a-z0-9-]{1,40}$/;
const missingFn=e=>/PGRST202|42883|Could not find the function|dextera_tabellone/i.test((e.code||'')+' '+(e.message||''));

async function load(k,c,full){
 const id=key(k,c),x=D[id]||(D[id]={});
 if(x.busy||!A.sb||!A.user||!online())return;
 x.busy=true;
 const {data,error}=await A.sb.rpc('dextera_tabellone',{p_casata:c?null:k,p_crew:c||null,p_breve:!full});
 x.busy=false;
 if(error){if(missingFn(error))MISSING=Date.now();else x.err=/dextera_non_membro/.test((error.hint||'')+(error.message||''))?'Non sei più in questo gruppo.':'Non riesco a leggere il tabellone: riprova tra poco.';redraw();return;}
 const d=data&&typeof data==='object'?data:{};
 Object.assign(x,{d:{...d,giorni:Array.isArray(d.giorni)?d.giorni:[],azioni:Array.isArray(d.azioni)?d.azioni:[],nomi:d.nomi||{}},at:Date.now(),err:'',full:!!full||!!x.full&&Date.now()-x.at<STALE});
 redraw();
}
// carica i migliori la prima volta che la card si disegna (e dopo 5 minuti), fuori dal disegno
const gone=()=>MISSING&&Date.now()-MISSING<10*60e3;
// dimentica tutto (cambio di account; anche per le prove)
export function resetTabellone(){MISSING=0;for(const i of Object.keys(D))delete D[i];UI.open=null;}
const who=()=>{if(A.user?.id!==UID){UID=A.user?.id||null;resetTabellone();}};
function want(k,c){
 const x=D[key(k,c)];
 if(!gone()&&online()&&A.user&&(!x||(!x.busy&&!x.err&&Date.now()-(x.at||0)>STALE)))setTimeout(()=>load(k,c,UI.open===key(k,c)),0);
}

/* ---------- etichette ---------- */
const MODI={lezione:'Lezione',ripasso:'Ripasso',zona:'Palestra per zone',esame:'Esame del pianeta',caso:'Caso clinico',sfida:'Sfida d\'equipaggio',
 simulazione:'Simulazione del test',percorso:'Universo',badge:'Badge',puzzle:'Ricomponi',build:'Componi',bridge:'Tendine-ponte',find:'Trova la struttura',
 musc:'Origine e inserzione',func:'Funzione → struttura',nc:'Nervi cranici',mix:'Misto',case:'Caso clinico',
 '3d-ossa':'3D · Ossa','3d-muscoli':'3D · Muscoli','3d-reperi':'3D · Reperi','3d-oi':'3D · Origine e inserzione','3d-ricomponi':'3D · Ricomponi',
 '3d-ponte':'3D · Tendine-ponte','3d-caso':'3D · Caso clinico','3d-nervi':'3D · Nervi cranici','3d-neuro':'3D · Neurologia','3d-cuore':'3D · Cuore e grandi vasi',
 '3d-polmoni':'3D · Polmoni'};
const TIPI=[['lezioni','Lezioni'],['palestra','Palestra'],['badge','Badge']];
// che cosa: un passo (<satellite>.<n>), un satellite, un badge o un modulo della figura
function cosa(a){
 const c=a.cosa;if(!c)return '';
 if(a.modo==='badge'){const b=badgeById(c);return b?b.name:'';}
 if(app.MODS?.[c])return app.MODS[c].label||'';
 const m=/^(.+)\.(\d+)$/.exec(c),sid=m?m[1]:c;
 const find=()=>P.satById(sid);
 let s=null;try{s=P.withPercorso(a.percorso,find)||find();}catch(e){}
 if(!s)return '';
 const ps=m?(s.passi||[]).find(p=>String(p.n)===m[2]):null;
 return s.nome+(ps?.nome?' · '+ps.nome:'');
}
const giorno=g=>{const d=new Date(g+'T12:00:00'),o=new Date();o.setHours(12,0,0,0);const n=Math.round((o-d)/864e5);
 return n===0?'Oggi':n===1?'Ieri':d.toLocaleDateString('it',{weekday:'long',day:'numeric',month:'long'});};
const ora=q=>new Date(q).toLocaleTimeString('it',{hour:'2-digit',minute:'2-digit'});
const dayOf=q=>{const d=new Date(q);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
const ptsTxt=p=>TIPI.filter(([k])=>p&&p[k]>0).map(([k,t])=>t.toLowerCase()+' '+fmt(p[k])).join(' · ');
const sumPts=p=>TIPI.reduce((s,[k])=>s+(p&&p[k]>0?p[k]:0),0);

/* ---------- disegno ---------- */
function bestHtml(d){
 // quattro riquadri: settimana e mese, per punti portati e per XP totali (v0.115.0: prima era una tabella, nomi lunghi andavano a capo)
 const b=d.migliori||{};
 const tile=(x,per,u,ic,cl)=>{const n=x?nm(d,x.u):'';return `<li class="tbt ${cl}"><span class="tbk"><span aria-hidden="true">${ic}</span> ${per}<span class="sr"> · per ${u}</span></span>
  ${x?`<span class="tbw"><span class="tbav" aria-hidden="true">${esc((n.trim()[0]||'?').toUpperCase())}</span><b class="tbname" title="${esc(n)}">${esc(n)}</b></span><span class="tbv">${fmt(x.n)} <small>${u}</small></span>`
   :'<span class="tbw"><small class="mut">nessuno</small></span>'}</li>`;};
 return `<div class="tbbest"><h4 class="sub tbh">⭐ I migliori</h4><ul class="tbtiles">
  ${tile(b.settimana?.punti,'Settimana','punti','⚡','tp')}${tile(b.settimana?.xp,'Settimana','XP','🌟','tx')}
  ${tile(b.mese?.punti,'Mese','punti','⚡','tp')}${tile(b.mese?.xp,'Mese','XP','🌟','tx')}</ul></div>`;
}
function giorniHtml(d){
 if(!d.giorni.length)return '<p class="mut">Negli ultimi 7 giorni nessuno ha portato punti al gruppo.</p>';
 const by={};for(const r of d.giorni)(by[r.g]||(by[r.g]=[])).push(r);
 return Object.keys(by).sort().reverse().map(g=>`<h4 class="tbday">${esc(giorno(g))}</h4><ul class="tblist">${by[g].sort((a,b)=>b.punti-a.punti||b.xp-a.xp).map(r=>
  `<li><span><b>${esc(nm(d,r.u))}</b><br><small class="mut">${esc(ptsTxt(r.tipi)||'nessun punto')} · ${fmt(r.xp)} XP</small></span><span class="tbn">${fmt(r.punti)}<small> punti</small></span></li>`).join('')}</ul>`).join('');
}
function azioniHtml(d){
 if(!d.azioni.length)return '<p class="mut">Nessuna azione negli ultimi 7 giorni.</p>';
 const by={};for(const a of d.azioni)(by[dayOf(a.quando)]||(by[dayOf(a.quando)]=[])).push(a);
 return Object.keys(by).sort().reverse().map(g=>`<h4 class="tbday">${esc(giorno(g))}</h4><ul class="tblist">${by[g].map(a=>{
  const what=cosa(a),p=sumPts(a.punti);
  return `<li><span><small class="mut">${esc(ora(a.quando))}</small> <b>${esc(nm(d,a.u))}</b> · ${esc(MODI[a.modo]||a.modo)}${what?`<br><small class="mut">${esc(what)}</small>`:''}</span>
   <span class="tbn">${p?'+'+fmt(p)+'<small> punti</small>':''}${a.xp?`<br><small class="mut">${fmt(a.xp)} XP</small>`:''}</span></li>`;}).join('')}</ul>`).join('');
}
// parte della card: migliori, pulsante e (aperto) le due viste
export function tabelloneHtml(k,c){
 who();
 if(!A.user||gone())return '';
 if(c?!UUID.test(c):!KID.test(k||''))return '';
 want(k,c);
 const id=key(k,c),x=D[id],open=UI.open===id,attr=c?`data-c="${esc(c)}"`:`data-k="${esc(k)}"`;
 let body='';
 if(x?.err)body=`<p class="note">${esc(x.err)}</p>`;
 else if(x?.d)body=bestHtml(x.d);
 else body=`<p class="mut small">${online()?'Carico i migliori…':'📶 Il tabellone si vede con la connessione.'}</p>`;
 let more='';
 if(open){
  if(x?.full&&x.d){
   const v=UI.view;
   more=`<div class="seg3 tbseg" role="group" aria-label="Vista del tabellone"><button data-tb="v" data-v="giorni" ${attr} aria-pressed="${v==='giorni'}">Per giorno</button><button data-tb="v" data-v="azioni" ${attr} aria-pressed="${v==='azioni'}">Azioni</button></div>
    <div class="tbbody">${v==='giorni'?giorniHtml(x.d):azioniHtml(x.d)}</div>
    <p class="mut small">Lo vedono solo i ${fmt(x.d.membri)} membri del gruppo. Le azioni restano 7 giorni.</p>`;
  }else more=`<p class="mut small" role="status">${online()?'Carico il tabellone…':'📶 Serve la connessione.'}</p>`;
 }
 return `<div class="tbx">${body}<div class="chips"><button class="chip${open?' on':''}" data-tb="open" ${attr} aria-expanded="${open}">📋 Tabellone</button></div>${more}</div>`;
}
export function wireTabellone(panel){
 panel.addEventListener('click',e=>{
  const b=e.target.closest('[data-tb]');if(!b||!A.user)return;
  const k=b.dataset.k||null,c=b.dataset.c||null;if(c?!UUID.test(c):!KID.test(k||''))return;
  const id=key(k,c),sel=tbSel(b);
  if(b.dataset.tb==='open'){UI.open=UI.open===id?null:id;if(UI.open&&!D[id]?.full)load(k,c,true);}
  else if(b.dataset.tb==='v'){UI.view=b.dataset.v==='azioni'?'azioni':'giorni';}
  redraw(sel);document.querySelector(sel)?.focus();
 });
}
