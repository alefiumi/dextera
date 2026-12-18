/* Esporta e importa galassie (v0.198.0, richiesta dell'autore del 16/12/2026). Struttura → «⬇ Esporta galassie…» / «⬆ Importa galassie…».
   Un file per una o più galassie, con tutto: voce del catalogo, nodi del percorso, materie della mappa che usa (con pianeti, satelliti,
   passi), quesiti dei suoi passi e casi clinici dei moduli delle sue materie, come si vedono nel gestionale (bozza compresa). Serve:
   - come copia di riserva (si reimporta e torna com'era);
   - per passare una galassia a un ente o farne una variante (si importa con un id nuovo);
   - per riportarla nei file del codice: il file ha anche «struttura» (le righe della bozza che la riguardano) e «numero», come
     l'esportazione di una versione, quindi va bene per atlante/build/importa_struttura.py.
   Importando, per ogni galassia del file che c'è già si sceglie «Sostituisci» o «Galassia nuova» (con un id nuovo). Tutto va nella bozza
   (vale dopo «Pubblica»), scrivendo solo le differenze. Materie, quesiti e casi sono comuni a tutte le galassie che li usano: si importano
   solo se la casella è accesa, e il modulo dice quanti ne cambiano. Campi che il server non conosce (tabelle e trappole dei quesiti LUISS…)
   restano quelli dei file. Stato in S().xch {modo:'exp'|'imp', file, nome, scelte, materie, bad}.
   v0.240.0 (fase G4): per le galassie di un ente il file porta anche «badge» (badge dell'ente della galassia: valgono solo lì) e
   «badge_ente» (badge dell'ente per tutte le sue galassie, es. i badge di base): {id, icona, nome, desc, tipo, soglia, parametro, titolo,
   attivo}. Importando si creano o si aggiornano subito nei badge dell'ente proprietario (non nella bozza: i badge non hanno versioni);
   id = en-<ente>-<id del file> (con una galassia nuova: en-<ente>-<id nuovo>-<id del file>). */
import {F,S,rowsOf,rowOf,clone,canon,isQuiz,loadStruttura,errS,vistaSx,rawNodi,rawI,RISERVATI_ID} from './struttura.js';
import {vistaDQ,quizFiles,casiFiles,casoMod,fileCasi} from './domande.js';
let H=null;
export const initScambio=h=>{H=h;};
const KIDS={corso:'pianeti',pianeta:'satelliti',satellite:'passi'};
const CAT=['nome','descrizione','nascosto','riservato','solo_enti','vetrina','bozza','ordine','ente'];
const CAMPI={corso:['nome','modulo','quiz','in_arrivo','nota','fonte'],pianeta:['nome','titolo','domande_test'],satellite:['nome','ordine','programma'],
 passo:['nome','n','tipo','aspetto','domande','giochi','strutture','salta','senza_figura','casi','non_3d','solo_2d','solo_3d']};
const QK=['passo','d','o','x','c','s','u'],CK=['clues','a','opts','r','mid','bid'];
const pick=(o,K)=>{const r={};for(const k of K)if(o&&o[k]!=null)r[k]=clone(o[k]);return r;};
const nq=q=>q?pick({...q,passo:q.passo||(q.sat!=null?q.sat+'.'+q.p:undefined)},QK):null;
const norm=v=>{if(typeof v==='string')v=v.trim();return v===''||v==null||v===false?undefined:v;};
const plur=(n,a,b)=>n+' '+(n===1?a:b);
/* ---------- badge dell'ente nel file (v0.240.0) ---------- */
const BK=['icona','nome','desc','tipo','soglia','parametro','titolo','attivo'];
const bOk=b=>b&&/^[a-z0-9-]{1,50}$/.test(b.id||'')&&typeof b.nome==='string'&&b.nome.trim()&&typeof b.desc==='string'&&b.desc.trim();
const enteDi=(g,T,W)=>g.catalogo?.ente||W.cat.find(x=>x.id===T)?.ente||null;
const bid=(ente,T,g,id)=>('en-'+ente+'-'+(T===g.id?'':T+'-')+id).slice(0,73);
const bSame=(a,b)=>BK.every(k=>String(a?.[k]??'')===String(b?.[k]??'')||(k==='attivo'&&(a?.[k]??true)===(b?.[k]??true)));
async function badgeEnti(enti){const out={};for(const e of new Set(enti.filter(Boolean))){const {data,error}=await H.V.sb.rpc('dextera_ente_badge_lista',{p_ente:e});out[e]=error?{err:errS(error)}:(data?.badge||[]);}return out;}
// badge da scrivere per le galassie scelte: [{g, ente, p_id, p, nuovo}]
export function pianoBadge(f,scelte,W,bad){
 const ops=[],viste=new Set();
 for(const g of f.galassie){const s=scelte[g.id];if(!s?.on)continue;const T=s.modo==='nuova'?s.id:g.id,ente=enteDi(g,T,W);
  if(!ente||!Array.isArray(bad?.[ente]))continue;
  const add=(b,perc,id)=>{if(!bOk(b)||viste.has(id))return;viste.add(id);const cur=bad[ente].find(x=>x.id===id);
   const p={nome:b.nome.trim(),desc:b.desc.trim(),icona:String(b.icona||'🏅').trim(),tipo:b.tipo||null,soglia:b.tipo?+b.soglia||1:null,parametro:b.parametro||null,
    percorso:perc,titolo:b.titolo||null,attivo:b.attivo!==false,ordine:Number.isInteger(b.ordine)?b.ordine:undefined};
   if(cur&&bSame({...cur,desc:cur.desc},p)&&(cur.percorso||null)===perc)return;ops.push({g:g.id,ente,p_id:id,p,nuovo:!cur});};
  for(const b of g.badge||[])add(b,T,bid(ente,T,g,b.id));
  for(const b of g.badge_ente||[])add(b,null,('en-'+ente+'-'+b.id).slice(0,73));}
 return ops;
}

async function dati(){await quizFiles();await casiFiles().catch(()=>{});return {D:vistaDQ(),W:vistaSx()};}
// tutto di una galassia, come la vede il gestionale
function galassia(id,D,W){
 const x=W.cat.find(c=>c.id===id)||{id,nome:id},nodi=clone(D.p[id]?.nodi||W.p[id]?.nodi||[]);
 const corsi=new Set();for(const n of nodi){let y=D.I.get(n.id);while(y&&y.par)y=D.I.get(y.par.id);if(y)corsi.add(y.n.id);}
 const materie=D.m.corsi.filter(c=>corsi.has(c.id)).map(clone);
 const passi=new Set(),mods=new Set();
 for(const c of materie){if(c.modulo)mods.add(casoMod(c.modulo));for(const p of c.pianeti||[])for(const s of p.satelliti||[])for(const ps of s.passi||[])passi.add(ps.id);}
 const domande={};for(const [q,v] of Object.entries(D.Q)){const z=nq(v);if(z?.passo&&passi.has(z.passo))domande[q]={...clone(v),...z};}
 const casi={};for(const k of mods)for(const c of D.casi[k]||[]){const o={...clone(c)};delete o.id;delete o.src;casi[k+'.'+c.id]=o;}
 return {id,catalogo:pick(x,CAT),nodi,materie,domande,casi,_c:corsi,_p:passi,_m:mods};
}

/* ---------- esporta ---------- */
export async function esportaGalassie(ids){
 H.say('Preparo il file…');
 const {D,W}=await dati(),U=S().versioni?.[0],G=ids.map(id=>galassia(id,D,W));
 const cs=new Set(G.flatMap(g=>[...g._c])),ps=new Set(G.flatMap(g=>[...g._p])),ms=new Set(G.flatMap(g=>[...g._m])),is=new Set(ids);
 const corsoR=id=>{let y=D.I.get(id)||rawI().get(id);while(y&&y.par)y=D.I.get(y.par.id)||rawI().get(y.par.id);return y?.n.id;};
 const righe=rowsOf().filter(r=>r.ambito==='catalogo'?is.has(r.id):is.has(r.ambito)||(r.ambito==='mappa'?cs.has(corsoR(r.id)||corsoR(r.dati?.genitore)):
  r.ambito==='domande'?ps.has(r.dati?.passo||nq(D.Q[r.id])?.passo):r.ambito==='casi'?ms.has(String(r.id).split('.')[0]):false))
  .map(r=>({ambito:r.ambito,id:r.id,tipo:r.tipo,dati:r.dati,nuovo:r.nuovo,tolto:r.tolto}));
 const out={formato:'dextera-galassie',versione:1,esportato_il:new Date().toISOString(),numero:U?.numero||0,il:new Date().toISOString(),
  nota:'Galassie esportate dal gestionale di Dextera: «galassie» per reimportarle dal gestionale, «struttura» per atlante/build/importa_struttura.py.',
  galassie:G.map(g=>({id:g.id,catalogo:g.catalogo,nodi:g.nodi,materie:g.materie,domande:g.domande,casi:g.casi})),struttura:righe};
 // v0.240.0: badge dell'ente della galassia («badge») e dell'ente per tutte le sue galassie («badge_ente»)
 const bad=await badgeEnti(G.map(g=>g.catalogo.ente));
 for(const g of out.galassie){const e=g.catalogo.ente,L=Array.isArray(bad[e])?bad[e]:[];if(!e||!L.length)continue;
  const m=b=>{const o={id:b.id.replace('en-'+e+'-','')};for(const k of BK)if(b[k]!=null&&b[k]!=='')o[k]=b[k];if(b.ordine)o.ordine=b.ordine;return o;};
  const mie=L.filter(b=>b.percorso===g.id).map(m);if(mie.length)g.badge=mie.map(b=>({...b,id:b.id.replace(g.id+'-','')}));
  const tutte=L.filter(b=>!b.percorso).map(m);if(tutte.length)g.badge_ente=tutte;}
 const a=document.createElement('a'),oggi=new Date().toISOString().slice(0,10);
 a.href=URL.createObjectURL(new Blob([JSON.stringify(out,null,1)],{type:'application/json'}));
 a.download=`dextera-galassie-${ids.length>3?ids.length+'-galassie':ids.join('-')}-${oggi}.json`;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);
 H.say(`Esportat${ids.length===1?'a':'e'} ${plur(ids.length,'galassia','galassie')}: ${G.map(g=>g.catalogo.nome||g.id).join(', ')}.`);
}

/* ---------- importa: piano delle righe da scrivere ---------- */
function piano(f,scelte,materie,D,W){
 const ops=new Map(),conta={};
 const put=(r,g,t)=>{ops.set(r.p_ambito+'\u0000'+r.p_id,{r,g});(conta[g]||(conta[g]={perc:0,mat:0,dom:0,casi:0,cat:0}))[t]++;};
 const togli=(amb,id,g,t)=>{if(rowOf(amb,id))put({p_ambito:amb,p_id:id,togli:true},g,t);};
 for(const g of f.galassie){
  const s=scelte[g.id];if(!s?.on)continue;const T=s.modo==='nuova'?s.id:g.id;
  // catalogo
  const raw=F.catAll.find(x=>x.id===T),cur=W.cat.find(x=>x.id===T),imp=pick(g.catalogo||{},CAT);if(s.modo==='nuova'&&!imp.nome)imp.nome=T;
  if(!cur||CAT.some(k=>JSON.stringify(norm(cur[k]))!==JSON.stringify(norm(imp[k])))){
   const d={};if(raw){for(const k of CAT){const v=norm(imp[k]),r=norm(raw[k]);if(JSON.stringify(v)!==JSON.stringify(r))d[k]=v===undefined?null:v;}}
   else for(const k of CAT){const v=norm(imp[k]);if(v!==undefined)d[k]=v;}
   if(raw&&!Object.keys(d).length)togli('catalogo',T,g.id,'cat');else put({p_ambito:'catalogo',p_id:T,p_tipo:'percorso',p_dati:d,p_nuovo:!raw,p_tolto:false},g.id,'cat');
  }
  // nodi del percorso
  const rn=new Map(rawNodi(T).map(n=>[n.id,n])),cn=new Map((W.p[T]?.nodi||[]).map(n=>[n.id,n])),dn=n=>Object.fromEntries(Object.entries(n).filter(([k])=>k!=='id'&&k!=='tipo'));
  const ids=new Set();
  for(const n of g.nodi||[]){ids.add(n.id);const d=dn(n);
   if(cn.has(n.id)&&canon(dn(cn.get(n.id)))===canon(d))continue;
   if(rn.has(n.id)&&canon(dn(rn.get(n.id)))===canon(d)){togli(T,n.id,g.id,'perc');continue;}
   put({p_ambito:T,p_id:n.id,p_tipo:n.tipo,p_dati:d,p_nuovo:false,p_tolto:false},g.id,'perc');}
  for(const [id,n] of cn)if(!ids.has(id)){if(rn.has(id))put({p_ambito:T,p_id:id,p_tipo:n.tipo,p_dati:{},p_nuovo:false,p_tolto:true},g.id,'perc');else togli(T,id,g.id,'perc');}
  if(!materie)continue;
  // materie della mappa (i passi dei corsi a quiz vengono dai file dei quesiti: non si scrivono)
  const walk=(n,tipo,par,quiz)=>{
   const x=pick(n,CAMPI[tipo]),c=D.I.get(n.id),r=rawI().get(n.id);
   const same=c&&canon(pick(c.n,CAMPI[tipo]))===canon(x)&&(tipo==='corso'||c.par?.id===par);
   if(!same&&!(tipo==='passo'&&quiz)){
    if(r){const d={};for(const k of CAMPI[tipo]){const v=x[k],o=r.n[k];if(canon(v??null)!==canon(o??null))d[k]=v===undefined?null:v;}
     if(tipo!=='corso'&&r.par?.id!==par)d.genitore=par;
     if(!Object.keys(d).length)togli('mappa',n.id,g.id,'mat');else put({p_ambito:'mappa',p_id:n.id,p_tipo:tipo,p_dati:d,p_nuovo:false,p_tolto:false},g.id,'mat');}
    else put({p_ambito:'mappa',p_id:n.id,p_tipo:tipo,p_dati:{...x,...(tipo==='corso'?{}:{genitore:par})},p_nuovo:true,p_tolto:false},g.id,'mat');
   }
   const k=KIDS[tipo];if(k)for(const y of n[k]||[])walk(y,{corso:'pianeta',pianeta:'satellite',satellite:'passo'}[tipo],n.id,quiz);
  };
  for(const c of g.materie||[])walk(c,'corso',null,isQuiz(c));
  // quesiti
  for(const [q,v] of Object.entries(g.domande||{})){const imp=nq(v),cur=nq(D.Q[q]),fq=nq(F.Q?.[q]||F.QD?.[q]);
   if(cur&&canon(cur)===canon(imp))continue;
   if(fq&&canon(fq)===canon(imp)){togli('domande',q,g.id,'dom');continue;}
   put({p_ambito:'domande',p_id:q,p_tipo:'domanda',p_dati:imp,p_nuovo:!fq,p_tolto:false},g.id,'dom');}
  // casi clinici
  for(const [key,v] of Object.entries(g.casi||{})){const [k,id]=key.split('.'),imp=pick(v,CK);
   const cur=(D.casi[k]||[]).find(c=>c.id===id),fc=fileCasi(k).find(c=>c.id===id);
   if(cur&&canon(pick(cur,CK))===canon(imp))continue;
   if(fc&&canon(pick(fc,CK))===canon(imp)){togli('casi',key,g.id,'casi');continue;}
   put({p_ambito:'casi',p_id:key,p_tipo:'caso',p_dati:imp,p_nuovo:!fc,p_tolto:false},g.id,'casi');}
 }
 // prima catalogo e mappa (dall'alto: corsi, pianeti, satelliti, passi), poi percorsi, quesiti e casi
 const LV={corso:0,pianeta:1,satellite:2,passo:3},ord=o=>o.r.p_ambito==='catalogo'?0:o.r.p_ambito==='mappa'?1+(LV[o.r.p_tipo]??0)/10:o.r.p_ambito==='domande'?3:o.r.p_ambito==='casi'?4:2;
 return {ops:[...ops.values()].sort((a,b)=>ord(a)-ord(b)),conta};
}

export async function leggiFile(file){
 let f;try{f=JSON.parse(await file.text());}catch(e){H.status('Il file non è un JSON valido.',true);return;}
 if(f?.formato!=='dextera-galassie'||!Array.isArray(f.galassie)||!f.galassie.length||f.galassie.some(g=>!g||!/^[a-z0-9-]{1,40}$/.test(g.id||'')||!Array.isArray(g.nodi||[]))){
  H.status('Non è un file di galassie esportato dal gestionale («dextera-galassie»).',true);return;}
 await quizFiles();await casiFiles().catch(()=>{});
 const W=vistaSx(),scelte={};
 for(const g of f.galassie){const c=W.cat.some(x=>x.id===g.id);let id=g.id+'-2',i=2;while(W.cat.some(x=>x.id===id)||f.galassie.some(y=>y.id===id))id=g.id+'-'+(++i);
  scelte[g.id]={on:true,modo:c?'sost':'agg',id:c?id.slice(0,30):g.id};}
 const bad=await badgeEnti(f.galassie.flatMap(g=>(g.badge||g.badge_ente)?[enteDi(g,g.id,W)]:[]));
 S().xch={modo:'imp',file:f,nome:file.name,scelte,materie:true,bad};H.render();document.getElementById('sxx-t')?.focus();
}

export function scambioHtml(){
 const X=S().xch,esc=H.esc;if(!X)return '';
 const W=vistaSx();
 if(X.modo==='exp')return `<form class="box" id="sxexpf" aria-labelledby="sxx-t"><h2 id="sxx-t" tabindex="-1">⬇ Esporta galassie</h2>
  <p class="small mut">Un file con tutto delle galassie scelte, come le vedi qui (bozza compresa): voce del catalogo, percorso, materie con pianeti, satelliti e
   attività, quesiti e casi clinici. Serve come copia di riserva, per importarle di nuovo (anche come galassia nuova, per un ente) e per riportarle nei file del codice.</p>
  <fieldset class="f"><legend>Galassie</legend>
   <label class="ck"><input type="checkbox" name="tutte"> <b>Tutte</b></label>
   ${W.cat.map(x=>`<label class="ck"><input type="checkbox" name="g" value="${esc(x.id)}"> ${esc(x.nome)} <span class="small mut">${esc(x.id)}${x.ente?' · di un ente':''}</span></label>`).join('')}</fieldset>
  <div class="row"><button class="btn acc">Esporta</button><button type="button" class="btn" data-a="sxxchiudi">Annulla</button>
   ${S().versioni?.[0]?'<button type="button" class="btn" data-a="sxexp">Tutta la versione pubblicata (per i file)</button>':''}</div></form>`;
 const f=X.file,P=piano(f,X.scelte,X.materie,vistaDQ(),W),B=pianoBadge(f,X.scelte,W,X.bad||{}),tot=P.ops.length+B.length;
 const riga=g=>{const s=X.scelte[g.id],c=W.cat.find(x=>x.id===g.id),n=P.conta[g.id]||{},id=esc(g.id);
  const cosa=[n.cat?'scheda della galassia':'',n.perc?plur(n.perc,'nodo del percorso','nodi del percorso'):'',n.mat?plur(n.mat,'nodo delle materie','nodi delle materie'):'',
   n.dom?plur(n.dom,'quesito','quesiti'):'',n.casi?plur(n.casi,'caso','casi'):''].filter(Boolean);
  const nb=B.filter(o=>o.g===g.id).length,hasB=(g.badge||[]).length+(g.badge_ente||[]).length,en=enteDi(g,s.modo==='nuova'?s.id:g.id,W);
  const bTxt=!hasB?'':!en?`<p class="small mut">Il file ha ${plur(hasB,'badge','badge')}: valgono solo per le galassie di un ente, qui non si importano.</p>`
   :X.bad?.[en]?.err?`<p class="small msg err">Badge dell'ente non letti: ${esc(X.bad[en].err)}</p>`
   :`<p class="small mut">${s.on?(nb?`E ${plur(nb,'badge','badge')} dell'ente ${esc(en)} da creare o aggiornare: subito, non nella bozza.`:'Badge dell\'ente: già uguali.'):''}</p>`;
  return `<li class="item sxximp"><label class="ck"><input type="checkbox" name="on" value="${id}"${s.on?' checked':''}> <b>${esc(g.catalogo?.nome||g.id)}</b> <span class="small mut">${id} · ${plur((g.nodi||[]).length,'nodo','nodi')}, ${plur((g.materie||[]).length,'materia','materie')}, ${plur(Object.keys(g.domande||{}).length,'quesito','quesiti')}</span></label>
   ${c?`<fieldset class="f"><legend>C'è già «${esc(c.nome)}»</legend>
    <label class="ck"><input type="radio" name="modo-${id}" value="sost"${s.modo==='sost'?' checked':''}> Sostituisci quella che c'è</label>
    <label class="ck"><input type="radio" name="modo-${id}" value="nuova"${s.modo==='nuova'?' checked':''}> Galassia nuova con id</label>
    <input type="text" name="id-${id}" value="${esc(s.id)}" maxlength="30" pattern="[a-z0-9-]{1,30}" aria-label="Id della galassia nuova" autocomplete="off"${s.modo==='nuova'?'':' disabled'}></fieldset>`:'<p class="small">Galassia nuova.</p>'}
   <p class="small mut">${s.on?(cosa.length?'Cambia nella bozza: '+esc(cosa.join(', '))+'.':'Niente da cambiare nella bozza.'):'Non si importa.'}</p>${bTxt}</li>`;};
 return `<form class="box" id="sximpf" aria-labelledby="sxx-t"><h2 id="sxx-t" tabindex="-1">⬆ Importa galassie</h2>
  <p class="small mut">File «${esc(X.nome)}»${f.esportato_il?' del '+esc(H.day(f.esportato_il)):''}: ${plur(f.galassie.length,'galassia','galassie')}. Va nella bozza: vale dopo «Pubblica».</p>
  <ul class="list">${f.galassie.map(riga).join('')}</ul>
  <label class="ck"><input type="checkbox" name="materie"${X.materie?' checked':''}> Importa anche materie, quesiti e casi del file (sono comuni: cambiano in tutte le galassie che li usano)</label>
  <div class="row"><button class="btn acc"${tot?'':' disabled'}>Importa nella bozza (${plur(tot,'modifica','modifiche')})</button><button type="button" class="btn" data-a="sxxchiudi">Annulla</button></div></form>`;
}
export function scambioChange(t){
 const X=S()?.xch;if(!X||X.modo!=='imp'||!t.closest('#sximpf'))return false;
 if(t.name==='materie')X.materie=t.checked;
 else if(t.name==='on')X.scelte[t.value].on=t.checked;
 else if(t.name.startsWith('modo-'))X.scelte[t.name.slice(5)].modo=t.value;
 else if(t.name.startsWith('id-')){X.scelte[t.name.slice(3)].id=t.value.trim();return true;}
 else return false;
 H.render();document.querySelector(`#sximpf [name="${CSS.escape(t.name)}"]${t.type==='radio'||t.name==='on'?`[value="${CSS.escape(t.value)}"]`:''}`)?.focus({preventScroll:true});return true;
}
export function scambioSubmit(form){
 if(form.id==='sxexpf'){const all=form.elements.tutte.checked,ids=[...form.querySelectorAll('[name=g]')].filter(i=>all||i.checked).map(i=>i.value);
  if(!ids.length){H.status('Scegli almeno una galassia.',true);return true;}
  esportaGalassie(ids).catch(e=>H.status('Esportazione non riuscita: '+e.message,true));return true;}
 if(form.id==='sximpf'){importa();return true;}
 return false;
}
async function importa(){
 const X=S().xch,W=vistaSx(),usati=new Set();
 for(const g of X.file.galassie){const s=X.scelte[g.id];if(!s.on)continue;const T=s.modo==='nuova'?s.id:g.id;
  if(s.modo==='nuova'){if(!/^[a-z0-9-]{1,30}$/.test(T)){H.status(`Id non valido per «${g.id}»: lettere minuscole, numeri e trattini (massimo 30).`,true);document.querySelector(`#sximpf [name="id-${CSS.escape(g.id)}"]`)?.focus();return;}
   if(W.cat.some(x=>x.id===T)||RISERVATI_ID.has(T)){H.status(`L'id «${T}» c'è già o è riservato: scegline un altro.`,true);document.querySelector(`#sximpf [name="id-${CSS.escape(g.id)}"]`)?.focus();return;}}
  if(usati.has(T)){H.status(`Due galassie del file finirebbero nello stesso id «${T}».`,true);return;}usati.add(T);}
 const {ops}=piano(X.file,X.scelte,X.materie,vistaDQ(),W),B=pianoBadge(X.file,X.scelte,W,X.bad||{});
 if(!ops.length&&!B.length){H.say('Niente da cambiare.');return;}
 if(!confirm([ops.length?`Scrivere ${plur(ops.length,'modifica','modifiche')} nella bozza (valgono dopo «Pubblica»)`:'',B.length?`${ops.length?'e c':'C'}reare o aggiornare subito ${plur(B.length,'badge','badge')} dell'ente`:''].join(' ')+'?'))return;
 let fatti=0,err=null;H.say('Importo…');
 for(const {r} of ops){const q=r.togli?H.V.sb.rpc('dextera_admin_nodo_togli',{p_ambito:r.p_ambito,p_id:r.p_id}):H.V.sb.rpc('dextera_admin_nodo_salva',r);
  const {error}=await q;if(error){err=`${r.p_ambito} · ${r.p_id}: `+errS(error);break;}fatti++;}
 let bf=0;
 if(!err)for(const o of B){const {error}=await H.V.sb.rpc('dextera_ente_badge_salva',{p_ente:o.ente,p_id:o.p_id,p:o.p,p_nuovo:o.nuovo});
  if(error){err=`badge ${o.p_id}: `+errS(error);break;}bf++;}
 S().xch=null;await loadStruttura();
 if(err)H.status(`Importate ${fatti} modifiche su ${ops.length}${B.length?` e ${bf} badge su ${B.length}`:''}, poi un errore: ${err}`,true);
 else H.say(`Importato${ops.length?` nella bozza: ${plur(fatti,'modifica','modifiche')}. Controlla e pubblica`:''}${B.length?`${ops.length?'; ':': '}${plur(bf,'badge','badge')} dell'ente creati o aggiornati`:''}.`);
 document.querySelector('[data-a=sximp]')?.focus();
}
