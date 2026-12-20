/* Gestionale, rilascio 5, seconda parte: domande e casi clinici (scheda «Struttura» → «Domande e casi», file
   20261206090000_dextera_domande.sql). Stanno nella stessa bozza della struttura (tabella nodes, ambiti 'domande' e 'casi') e si
   pubblicano con lei. Una domanda è un quesito come quelli dei corsi a quiz ({passo, d, o, x, c?, s?, u?}: la prima opzione è la
   giusta): si possono correggere o togliere quelli dei file (Test UCBM, corsi MCB) e scriverne di nuovi, anche nei passi dell'anatomia
   (id q.dx.<satellite>.<n>), dove si mescolano alle domande generate dai dati. Un caso clinico è {clues, a, opts, r, mid?, bid?} nel
   suo modulo (corpo, neuro, cuore, polmoni). L'app li applica con js/struttura.js; importa_struttura.py li riporta in testi/. */
import {applica,indice} from '../js/struttura.js';
import {graficoSvg,daTabella} from '../js/grafici.js'; // v0.253.0: anteprima del quesito con la tabella o il grafico
import {hh,F,S,rowsOf,rowOf,modulo,clone,canon,isQuiz,quizOpt,quizOptTxt,errS,redraw,tag,loadStruttura,rpcN} from './struttura.js'; // rpcN: v0.213.0, funzioni dell'ente nella Struttura dell'ente

const J=f=>fetch('../content/'+f,{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error(f+': HTTP '+r.status);return r.json();});
export const CMODS=[['corpo','Muscolo-scheletrico (corpo)','corpo'],['neuro','Neurologia','cervello'],['cuore','Cuore e vasi','cuore'],['polmoni','Respiratorio','polmoni']];
const CMOD=Object.fromEntries(CMODS.map(([k,,m])=>[m,k])); // modulo della figura → modulo dei casi
export const casoMod=mod=>CMOD[mod]||mod;

/* ---------- dati: quesiti dei corsi a quiz e casi completi (si caricano solo quando servono) ---------- */
export async function quizFiles(){
 if(F.Q)return;
 const idx=await J('index.json'),Q={},QD={};F.quiz={};
 await Promise.all(F.mappa.corsi.filter(isQuiz).map(async c=>{const f=c.quiz||'ucbm.json';try{const d=await J(f);F.quiz[f]=d;Object.assign(Q,d.quesiti||{});}catch(e){}}));
 if((idx.files||[]).includes('domande.json')){try{Object.assign(QD,(await J('domande.json')).quesiti||{});}catch(e){}}
 F.Q=Q;F.QD=QD;
}
export async function casiFiles(){await Promise.all(['corpo','cuore','polmoni'].map(m=>modulo(m)));}
export const fileCasi=k=>k==='neuro'?(F.lez.casi_neuro||[]):(F.mod[k==='corpo'?'corpo':k]?.full||[]);
// mappa con i passi dei corsi a quiz, quesiti e casi come li vedrà l'app (file + bozza)
export function vistaDQ(){
 const m=clone(F.mappa),p=clone(F.perc),Q=clone({...(F.Q||{}),...(F.QD||{})});
 for(const c of m.corsi){if(!isQuiz(c))continue;const d=F.quiz?.[c.quiz||'ucbm.json'];if(!d)continue;
  for(const pl of c.pianeti)for(const s of pl.satelliti){const ps=d.passi?.[s.id];if(ps&&ps.length)s.passi=clone(ps);}}
 const casi=Object.fromEntries(CMODS.map(([k])=>[k,clone(fileCasi(k)).map(c=>{const x={...c};delete x.src;return x;})]));
 const err=F.Q?applica(m,p,rowsOf().map(r=>({ambito:r.ambito,id:r.id,tipo:r.tipo,dati:r.dati,nuovo:r.nuovo,tolto:r.tolto})),{Q,casi}):[];
 return {m,p,Q,casi,err,I:indice(m)};
}
// casi di un modulo dopo la bozza: [{id, a}] (per le scelte di passi, percorsi ed esami)
export function casiDi(mod){
 const k=casoMod(mod),L=clone(fileCasi(k)).map(c=>({id:c.id,a:c.a}));
 for(const r of rowsOf()){if(r.ambito!=='casi'||!r.id.startsWith(k+'.'))continue;const id=r.id.slice(k.length+1),i=L.findIndex(c=>c.id===id);
  if(r.tolto){if(i>=0)L.splice(i,1);}else if(i>=0)L[i]={id,a:r.dati.a};else L.push({id,a:r.dati.a});}
 return L;
}
const short=t=>{t=String(t||'').replace(/\s+/g,' ').trim();return t.length>110?t.slice(0,107)+'…':t;};
export function nomeRiga(r){
 if(r.ambito==='domande'){const q=r.dati?.d||F.Q?.[r.id]?.d||F.QD?.[r.id]?.d;return q?short(q):r.id;}
 if(r.ambito==='casi'){const [k,id]=r.id.split('.');return id+' · '+(r.dati?.a||fileCasi(k).find(c=>c.id===id)?.a||'');}
 return r.id;
}

/* ---------- controlli prima di pubblicare ---------- */
export function dqControlli(){
 const E=[],A=[];if(!rowsOf().some(r=>r.ambito==='domande'||r.ambito==='casi'))return {E,A};
 if(!F.Q){A.push('Domande e casi: apri «Domande e casi» per controllarli prima di pubblicare.');return {E,A};}
 const W=vistaDQ();for(const e of W.err)if(/^q\.|^(corpo|neuro|cuore|polmoni)\./.test(e))E.push('Domande e casi: '+e);
 for(const r of rowsOf()){
  if(r.ambito==='domande'&&!r.tolto){const x=W.I.get(r.dati.passo),c=x&&corsoOf(W.I,x);if(!x)continue;
   if(isQuiz(c)){if(!quizOpt(c).includes((r.dati.o||[]).length))E.push(`Domanda «${short(r.dati.d)}»: in ${c.nome} servono ${quizOptTxt(c)} opzioni`);
    if(x.n.n===1&&!r.dati.c)E.push(`Domanda «${short(r.dati.d)}»: nel passo 1 serve il concetto da presentare`);
    if(x.n.tipo==='test'&&(r.dati.s||[]).length)E.push(`Domanda «${short(r.dati.d)}»: il passo dei quesiti d'esame è solo a scelta (niente risposte scritte)`);}
   else if(!r.id.startsWith('q.dx.'))E.push(`Domanda ${r.id}: un quesito di un corso a quiz non si sposta in un passo dell'anatomia`);}
  if(r.ambito==='casi'&&!r.tolto){const k=r.id.split('.')[0];
   if(r.dati.mid&&F.mod.corpo&&!F.mod.corpo.mu[r.dati.mid])E.push(`Caso ${r.id}: il muscolo «${r.dati.mid}» non c'è`);
   if(!r.dati.mid&&!r.dati.bid&&k!=='corpo')A.push(`Caso ${r.id}: senza la struttura della risposta non entra nell'esame del pianeta in automatico`);}
  if(r.ambito==='casi'&&r.tolto){const id=r.id.split('.')[1],k=r.id.split('.')[0];
   const usi=[];
   for(const [pid,P] of Object.entries(W.p))for(const n of P.nodi||[])if((n.caso===id||n.esame?.caso===id)&&casoMod(corsoOf(W.I,W.I.get(n.id))?.modulo)===k)usi.push((F.cat.find(x=>x.id===pid)?.nome||pid)+' · '+n.id);
   for(const c of W.m.corsi)for(const pl of c.pianeti||[])for(const s of pl.satelliti||[])for(const ps of s.passi||[])if((ps.casi||[]).includes(id)&&casoMod(c.modulo)===k)usi.push(ps.id);
   if(usi.length)E.push(`Caso ${r.id} tolto ma ancora usato nei passi ${usi.join(', ')}`);}
 }
 return {E,A};
}
const corsoOf=(I,x)=>{while(x&&x.par)x=I.get(x.par.id);return x?x.n:null;};

/* ---------- disegno ---------- */
function st(amb,id){const r=rowOf(amb,id);return r?(r.tolto?tag('Tolta','scartata'):r.nuovo?tag('Nuova','risolta'):tag('Cambiata','aperta')):'';}
const inFiles=id=>!!(F.Q?.[id]||F.QD?.[id]);
export function dcHtml(){
 const H=hh(),X=S(),esc=H.esc;
 if(!F.Q||!F.mod.corpo)return '<p class="mut">Carico domande e casi…</p>';
 const D=X.dq||(X.dq={corso:'',cm:'corpo',open:{}}),W=vistaDQ();
 const EN=X.ente,corsi=W.m.corsi.filter(c=>(!c.in_arrivo||isQuiz(c))&&(!EN||c.ente===EN)); // v0.213.0: nell'ente solo le sue materie
 if(!D.corso||!corsi.find(c=>c.id===D.corso))D.corso=corsi[0]?.id||'';
 const c=W.m.corsi.find(k=>k.id===D.corso),q=isQuiz(c);
 const tolte=EN?[]:rowsOf().filter(r=>r.ambito==='domande'&&r.tolto);
 const casi=(W.casi[D.cm]||[]).filter(k=>!EN||k.ente===EN),tc=EN?[]:rowsOf().filter(r=>r.ambito==='casi'&&r.tolto&&r.id.startsWith(D.cm+'.'));
 return `<h3 id="dq-h">Domande</h3>
  <p class="small mut">${q?`In questo corso ogni domanda ha ${quizOptTxt(c)} opzioni (la prima è quella giusta): puoi correggerle, toglierle o aggiungerne.${c?.opzioni?' Tabelle, trappole e ordine fisso delle risposte stanno solo nei file (testi/): qui non si cambiano e restano quelli dei file.':''}`:'Nei corsi dell\'anatomia le domande nascono dai dati delle strutture; qui puoi aggiungere domande tue a scelta multipla o a risposta scritta, che si mescolano alle altre del passo.'}</p>
  ${EN&&!corsi.length?'<p class="mut">L\'ente non ha ancora materie sue: creane una in «📚 Materie dell\'ente», con le sue attività; poi qui scrivi le domande.</p>':''}
  <label class="f">${EN?'Materia':'Corso'}<select id="dqcorso" data-dq="corso">${corsi.map(k=>`<option value="${esc(k.id)}"${k.id===D.corso?' selected':''}>${esc(k.nome)}</option>`).join('')}</select></label>
  ${c?(c.pianeti||[]).map(pl=>`<h4>${esc(pl.nome)}</h4>${(pl.satelliti||[]).map(s=>satHtml(s,q,W,D)).join('')}`).join(''):''}
  ${tolte.length?`<h4>Domande tolte nella bozza</h4><ul class="list">${tolte.map(r=>`<li class="item"><span>${esc(nomeRiga(r))}</span><div class="row"><button class="btn" data-a="sxdqdef" data-amb="domande" data-id="${esc(r.id)}">Rimetti com'è nei file</button></div></li>`).join('')}</ul>`:''}
  <h3 id="dc-h">Casi clinici</h3>
  <label class="f">Modulo<select id="dqcm" data-dq="cm">${CMODS.map(([k,t])=>`<option value="${k}"${k===D.cm?' selected':''}>${esc(t)}</option>`).join('')}</select></label>
  <div class="row"><button class="btn acc" data-a="sxdcnew">+ Nuovo caso</button></div>
  <ul class="list">${casi.map(k=>`<li class="item"><span><b>${esc(k.id)}</b> · ${esc(k.a)} ${st('casi',D.cm+'.'+k.id)}</span><span class="small mut">${esc(short((k.clues||[])[0]))}</span>
   <div class="row"><button class="btn" data-a="sxdcedit" data-id="${esc(D.cm+'.'+k.id)}">Modifica</button></div></li>`).join('')||'<li class="item mut">Nessun caso.</li>'}</ul>
  ${tc.length?`<h4>Casi tolti nella bozza</h4><ul class="list">${tc.map(r=>`<li class="item"><span>${esc(nomeRiga(r))}</span><div class="row"><button class="btn" data-a="sxdqdef" data-amb="casi" data-id="${esc(r.id)}">Rimetti com'è nei file</button></div></li>`).join('')}</ul>`:''}`;
}
function satHtml(s,q,W,D){
 const esc=hh().esc,open=!!D.open[s.id],ps=(s.passi||[]).filter(p=>Array.isArray(p.strutture)&&p.tipo!=='progetto');
 const qs=p=>p.strutture.filter(x=>x.startsWith('q.'));
 const n=ps.reduce((a,p)=>a+qs(p).length,0),ch=rowsOf().some(r=>r.ambito==='domande'&&(r.dati?.passo||'').startsWith(s.id+'.'));
 return `<details class="sxc"${open?' open':''} data-dq-sat="${esc(s.id)}"><summary>${esc(s.nome)} <span class="small mut">${n} ${n===1?'domanda':'domande'}${q?'':' scritte'}</span>${ch?' '+tag('Cambiata','aperta'):''}</summary>
  ${open?ps.map(p=>`<div class="sxn"><span>Passo ${p.n} · ${esc(p.nome)}</span><button class="btn" data-a="sxdqnew" data-v="${esc(p.id)}">+ Domanda</button></div>
   <ul class="list">${qs(p).map(id=>{const x=W.Q[id];return `<li class="item"><span>${esc(short(x?.d||id))} ${st('domande',id)}</span><span class="small mut">${esc(id)}</span>
    <div class="row"><button class="btn" data-a="sxdqedit" data-id="${esc(id)}">Modifica</button></div></li>`;}).join('')||'<li class="item mut small">Nessuna domanda scritta.</li>'}</ul>`).join('')||'<p class="small mut">Nessun passo con domande.</p>':''}</details>`;
}

/* ---------- tabella, trappola, tipo e ordine fisso (T5, v0.253.0, file 20270225090000_dextera_quesiti_campi.sql) ----------
   Solo nei corsi «come i test d'ammissione» (LUISS, ABA: opzioni diverse dalle 5 fisse). La tabella si scrive una riga per riga, celle
   separate da «|», la prima riga è l'intestazione; un titolo che comincia con «grafico a torta», «istogramma» o «grafico lineare» la fa
   disegnare come grafico (js/grafici.js, come nell'app). Vero / falso / non ricavabile: tre risposte fisse, sempre in quest'ordine. */
export const VF=['vera, poiché è contenuta nel brano o da esso deducibile','falsa, poiché contraddice un\'affermazione che è contenuta nel brano o da esso deducibile','non ricavabile dal testo, poiché non ci sono abbastanza informazioni nel brano per trarre conclusioni certe'];
export const VF_TIPO='Vero / falso / non ricavabile';
const stileTest=c=>{if(!isQuiz(c))return false;const o=quizOpt(c);return !(o.length===1&&o[0]===5);};
const vfGiusta=f=>Math.max(0,VF.indexOf((f.o||[])[0]));
const posDi=(f,i)=>{const k=(f.f||[]).indexOf(i);return k>=0?k+1:i+1;};
const tbTesto=tb=>tb?[tb.colonne,...(tb.righe||[])].map(r=>r.join(' | ')).join('\n'):'';
function extraHtml(E,W){
 const esc=hh().esc,f=E.f,tipi=[...new Set(Object.values(W.Q||{}).map(q=>q.ty).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'it'));
 return `<fieldset class="f dqx"><legend>Come nei test d'ammissione</legend>
  <label class="f">Tipo di quesito (facoltativo)<input type="text" name="ty" maxlength="80" list="dqtipi" value="${esc(f.ty||'')}" autocomplete="off"></label>
  <datalist id="dqtipi">${tipi.map(t=>`<option value="${esc(t)}"></option>`).join('')}</datalist>
  ${area('t','Trappola: l\'errore tipico, mostrato dopo la risposta (facoltativa)',f.t,false,600)}
  ${E.vf?'':`<label class="ck"><input type="checkbox" name="ford"${Array.isArray(f.f)?' checked':''}> Risposte sempre nello stesso ordine (per esempio valutazioni o scale): scegli la posizione di ognuna</label>`}
  <label class="ck"><input type="checkbox" name="tbon"${f.tb?' checked':''}> Con una tabella o un grafico dopo il primo paragrafo della domanda</label>
  ${f.tb?`${inp('tbt','Titolo della tabella (con «grafico a torta: …», «istogramma: …» o «grafico lineare: …» diventa un grafico)',f.tb.titolo,false,200)}
   <label class="f">Righe della tabella: una per riga, celle separate da «|», la prima riga è l'intestazione<textarea name="tbd" rows="6" maxlength="4000">${esc(tbTesto(f.tb))}</textarea></label>`:''}</fieldset>`;
}
const para=t=>String(t||'').split(/\n+/).filter(Boolean).map(p=>`<p>${hh().esc(p)}</p>`).join('');
function tabVera(tb){const esc=hh().esc;return `<div class="qtw"><table class="qt">${tb.titolo?`<caption>${esc(tb.titolo)}</caption>`:''}<thead><tr>${tb.colonne.map(c=>`<th scope="col">${esc(c)}</th>`).join('')}</tr></thead>
  <tbody>${(tb.righe||[]).map(r=>`<tr>${r.map((v,i)=>i===0?`<th scope="row">${esc(v)}</th>`:`<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;}
// come qBody di js/ammissione.js: la tabella (o il grafico) dopo il primo paragrafo
function corpo(d,tb){
 if(!tb||!Array.isArray(tb.colonne))return para(d);
 const ps=String(d||'').split(/\n+/).filter(Boolean);let t;try{const g=daTabella(tb);t=g?graficoSvg(g,{tabella:tabVera({...tb,titolo:''})}):tabVera(tb);}catch(e){t=tabVera(tb);}
 return para(ps[0]||'')+t+para(ps.slice(1).join('\n'));
}
function anteprima(E){
 const esc=hh().esc,f=E.f,o=(f.o||[]).filter(Boolean),fx=Array.isArray(f.f)&&f.f.length===o.length,ord=fx?f.f.map(i=>o[i]):o;
 if(!f.d&&!o.length)return '<p class="mut small">L\'anteprima compare mentre scrivi.</p>';
 return `<div class="dqq">${corpo(f.d,f.tb)}<ol class="dqo" type="A">${ord.map(t=>`<li>${esc(t)}${t===o[0]?' <span class="tag risolta">giusta</span>':''}</li>`).join('')}</ol>
  <p class="small mut">${fx?'Le risposte si vedono in quest\'ordine.':'Nell\'app le risposte si mescolano.'}</p>
  ${f.x?`<p class="small"><b>Spiegazione:</b> ${esc(f.x)}</p>`:''}${f.t?`<p class="small"><b>Trappola:</b> ${esc(f.t)}</p>`:''}${f.ty?`<p class="small mut">Tipo: ${esc(f.ty)}</p>`:''}${f.dr?`<p class="small"><b>🧩 Dato da ricordare</b> (${esc((DR.find(d=>d[0]===f.dr)||[,''])[1].toLowerCase())}): lo studente può scrivere la sua immagine.</p>`:''}</div>`;
}
// v0.253.0: mentre si scrive si aggiorna l'anteprima; le caselle che cambiano il modulo lo ridisegnano
export function dqInput(t){
 const X=S(),E=X?.edit;if(!E||E.kind!=='domanda'||!t.form||t.form.getAttribute('id')!=='sxform')return false;
 dqLeggi(t.form);
 if(['ford','tbon','vfg','dron'].includes(t.name)){const n=t.name;redraw(true);setTimeout(()=>document.querySelector(`#sxform [name=${n}]`)?.focus(),0);return true;}
 const p=document.getElementById('dqprev');if(p)p.innerHTML=anteprima(E);return true;
}
/* ---------- v0.273.0: dato da ricordare (capire prima di memorizzare, fase 2; file 20270303100000_dextera_dati_ricordare.sql) ----------
   Un quesito senza una logica da capire (un nome, una data, una sigla, una formula, un elenco): nell'app la soluzione lo dice e lo
   studente può scrivere la sua immagine per ricordarlo. Vale in ogni corso. */
export const DR=[['nome','Un nome'],['data','Una data'],['sigla','Una sigla'],['formula','Una formula'],['elenco','Un elenco']];
function drFieldHtml(f){
 const esc=hh().esc;
 return `<fieldset class="f dqdr"><legend>Dato da ricordare</legend>
  <label class="ck"><input type="checkbox" name="dron"${f.dr?' checked':''}> È un dato da ricordare: non c'è una logica da capire (nome, data, sigla, formula, elenco)</label>
  ${f.dr?`<label class="f">Che tipo di dato<select name="drt">${DR.map(([k,t])=>`<option value="${k}"${f.dr===k?' selected':''}>${esc(t)}</option>`).join('')}</select></label>
  <p class="small mut">Lo studente vede «Dato da ricordare» sotto la soluzione e può scrivere la sua immagine per ricordarlo.</p>`:''}</fieldset>`;
}
/* ---------- moduli di modifica ---------- */
const area=(name,label,v,req,max,help='')=>`<label class="f">${label}<textarea name="${name}" maxlength="${max}"${req?' required':''}>${hh().esc(v||'')}</textarea></label>${help}`;
const inp=(name,label,v,req,max)=>`<label class="f">${label}<input type="text" name="${name}" maxlength="${max}"${req?' required':''} value="${hh().esc(v||'')}" autocomplete="off"></label>`;
export function dqFormHtml(E){
 const H=hh(),esc=H.esc,W=vistaDQ(),f=E.f;
 if(E.kind==='caso')return casoForm(E,W);
 const x=W.I.get(f.passo),sat=x?.par,c=x&&corsoOf(W.I,x),q=isQuiz(c),test=x?.n.tipo==='test',p1=q&&x?.n.n===1;
 const lui=stileTest(c),fisso=Array.isArray(f.f)&&!E.vf;
 const ps=(sat?.passi||[]).filter(p=>Array.isArray(p.strutture)&&p.tipo!=='progetto');
 const R=rowOf('domande',E.id),vero=inFiles(E.id);
 const op=f.o||[];
 return `<form class="box" id="sxform" aria-labelledby="sxf-t" novalidate><h2 id="sxf-t" tabindex="-1">${E.nuovo?'Nuova domanda':'Modifica la domanda'}</h2>
  <p class="small mut">${esc(c?.nome||'')} · ${esc(sat?.nome||'')} · id ${esc(E.id||'(nuovo)')}${R?' · cambiata nella bozza':''}</p>
  <label class="f">Passo<select name="passo">${ps.map(p=>`<option value="${esc(p.id)}"${p.id===f.passo?' selected':''}>Passo ${p.n} · ${esc(p.nome)}</option>`).join('')}</select></label>
  ${area('d','Domanda',f.d,true,2000)}
  <fieldset><legend>Opzioni (${q?(quizOpt(c).length>1?quizOptTxt(c):'tutte e '+quizOpt(c)[0]):'almeno 2'})</legend>
   ${E.vf?`<fieldset class="f"><legend>La risposta giusta è</legend>${VF.map((t,i)=>`<label class="ck"><input type="radio" name="vfg" value="${i}"${vfGiusta(f)===i?' checked':''}> ${esc(t)}</label>`).join('')}</fieldset>
   <p class="small mut">Le tre risposte sono sempre queste, in quest'ordine.</p>`
   :[0,1,2,3,4].map(i=>`${inp('o'+i,i===0?'Risposta giusta':'Risposta sbagliata '+i,op[i],q?i<Math.min(...quizOpt(c)):i<2,300)}${lui&&fisso?`<label class="f dqpos">Posizione per lo studente<input type="number" name="pos${i}" min="1" max="5" step="1" value="${posDi(f,i)}"></label>`:''}`).join('')}
   <p class="small mut">Nell'app le opzioni si mescolano${q&&c?.opzioni?', tranne dove il file fissa l\'ordine (vero / falso / non ricavabile, valutazioni): lì l\'ordine vale solo se il numero di opzioni non cambia':''}.</p></fieldset>
  ${lui?extraHtml(E,W):''}
  ${drFieldHtml(f)}
  ${area('x','Spiegazione (si vede dopo la risposta)',f.x,true,3000)}
  ${area('c',p1?'Concetto da presentare prima della domanda (obbligatorio nel passo 1)':'Concetto da presentare prima della domanda (facoltativo)',f.c,p1,4000)}
  ${test?'<p class="small mut">Passo dei quesiti d\'esame: solo a scelta, niente risposte scritte.</p>':inp('s','Risposte scritte accettate (facoltative, separate da punto e virgola; un numero si confronta con una tolleranza del 2%)',(f.s||[]).join('; '),false,1000)+inp('u','Unità di misura della risposta scritta (facoltativa, es. mol/L)',f.u,false,20)}
  <div class="dqprev" aria-labelledby="dqp-t"><p class="small mut" id="dqp-t">Come lo vede lo studente</p><div id="dqprev">${anteprima(E)}</div></div>
  <div class="row"><button class="btn acc" data-a="sxsave">Salva nella bozza</button><button type="button" class="btn" data-a="sxcancel">Annulla</button>
   ${R&&vero?`<button type="button" class="btn" data-a="sxdqdef" data-amb="domande" data-id="${esc(E.id)}">Come nei file</button>`:''}
   ${!E.nuovo||R?`<button type="button" class="btn bad" data-a="sxdqdel">${vero?'Togli dal passo…':'Elimina…'}</button>`:''}</div></form>`;
}
function casoForm(E,W){
 const H=hh(),esc=H.esc,f=E.f,k=E.cm,R=rowOf('casi',E.key),vero=!!fileCasi(k).find(c=>c.id===E.cid);
 const M=F.mod[k==='neuro'?'cervello':k]||{},cand=k==='corpo'?M.mu:k==='neuro'?Object.fromEntries(Object.entries(F.lez.neuro||{}).map(([i,x])=>[i,x.n])):M.st;
 const sel=k==='corpo'?f.mid:f.bid,wrong=(f.opts||[]).filter(o=>o!==f.a),cl=f.clues||[];
 return `<form class="box" id="sxform" aria-labelledby="sxf-t" novalidate><h2 id="sxf-t" tabindex="-1">${E.nuovo?'Nuovo caso clinico':'Modifica il caso '+esc(E.cid)}</h2>
  <p class="small mut">${esc(CMODS.find(m=>m[0]===k)?.[1]||k)} · id ${esc(E.cid)}${R?' · cambiato nella bozza':''}. Gli indizi si mostrano uno alla volta.</p>
  ${[0,1,2,3].map(i=>area('cl'+i,'Indizio '+(i+1)+(i===0?'':' (facoltativo)'),cl[i],i===0,600)).join('')}
  ${inp('a','Risposta giusta',f.a,true,200)}
  <fieldset><legend>Risposte sbagliate (almeno 1)</legend>${[0,1,2].map(i=>inp('w'+i,'Risposta sbagliata '+(i+1),wrong[i],i===0,200)).join('')}</fieldset>
  <label class="f">${k==='corpo'?'Muscolo della risposta':'Struttura della risposta'} (serve all'esame del pianeta e all'ipotesi sulla funzione)<select name="ans">
   <option value="">Nessuna</option>${Object.entries(cand||{}).sort((a,b)=>String(a[1]).localeCompare(String(b[1]),'it')).map(([i,n])=>`<option value="${esc(i)}"${i===sel?' selected':''}>${esc(n)}</option>`).join('')}</select></label>
  ${area('r','Spiegazione (si vede alla fine)',f.r,true,3000)}
  <div class="row"><button class="btn acc" data-a="sxsave">Salva nella bozza</button><button type="button" class="btn" data-a="sxcancel">Annulla</button>
   ${R&&vero?`<button type="button" class="btn" data-a="sxdqdef" data-amb="casi" data-id="${esc(E.key)}">Come nei file</button>`:''}
   ${!E.nuovo||R?`<button type="button" class="btn bad" data-a="sxdqdel">${vero?'Togli il caso…':'Elimina…'}</button>`:''}</div></form>`;
}

/* ---------- apertura ---------- */
const QK=['passo','d','o','x','c','s','u','tb','t','ty','f','dr'];
function openQ(id,passo,{vf=false,tab=false}={}){
 const W=vistaDQ(),E={kind:'domanda',id:id||'',nuovo:!id,f:{}};
 if(id){const x=W.Q[id];if(!x)return;for(const k of QK.slice(1))if(x[k]!=null)E.f[k]=clone(x[k]);E.f.passo=x.sat+'.'+x.p;E.nuovo=!!rowOf('domande',id)?.nuovo;}
 else E.f={passo,o:[]};
 if(vf){E.vf=true;E.f.o=VF.slice();E.f.f=[0,1,2];E.f.ty=VF_TIPO;}else if(E.f.ty===VF_TIPO&&VF.includes((E.f.o||[])[0])&&(E.f.o||[]).length===3)E.vf=true;
 if(tab&&!E.f.tb)E.f.tb={titolo:'',colonne:['Voce','Valore'],righe:[['','']]};
 S().edit=E;redraw(true);
}
function openC(key){
 const D=S().dq,W=vistaDQ(),E={kind:'caso',nuovo:!key,cm:key?key.split('.')[0]:D.cm,f:{}};
 if(key){const [k,cid]=key.split('.'),c=W.casi[k].find(x=>x.id===cid);if(!c)return;E.cid=cid;E.key=key;E.f=clone(c);delete E.f.id;E.nuovo=!!rowOf('casi',key)?.nuovo;}
 else{const ids=new Set(W.casi[E.cm].map(c=>c.id)),pre=S().ente?S().ente+'-':'dx';let n=1;while(ids.has(pre+n))n++;E.cid=pre+n;E.key=E.cm+'.'+E.cid;}
 S().edit=E;redraw(true);
}
// legge i campi del modulo in E.f
export function dqLeggi(form){
 const E=S().edit,f=E.f,el=form.elements,v=n=>el[n]?String(el[n].value).trim():undefined;
 if(E.kind==='caso'){f.clues=[0,1,2,3].map(i=>v('cl'+i)).filter(Boolean);f.a=v('a');f.opts=[f.a,...[0,1,2].map(i=>v('w'+i))].filter(Boolean);f.r=v('r');
  const s=v('ans');delete f.mid;delete f.bid;if(s)f[E.cm==='corpo'?'mid':'bid']=s;return;}
 f.passo=v('passo');f.d=v('d');f.x=v('x');f.c=v('c')||undefined;
 if(E.vf){const g=Number(el.vfg?.value??vfGiusta(f));f.o=[VF[g],...VF.filter((_,i)=>i!==g)];f.f=VF.map(t=>f.o.indexOf(t));}
 else{const raw=[0,1,2,3,4].map(i=>v('o'+i));f.o=raw.filter(Boolean);
  if(el.ford){if(el.ford.checked){const pos=raw.map((t,i)=>t?{i,p:Number(v('pos'+i))||i+1}:null).filter(Boolean),idx=new Map(raw.map((t,i)=>[i,raw.slice(0,i).filter(Boolean).length]));
    f.f=pos.sort((a,b)=>a.p-b.p||a.i-b.i).map(x=>idx.get(x.i));}else f.f=null;}}
 if(el.ty){f.ty=v('ty')||null;f.t=v('t')||null;}
 if(el.dron)f.dr=el.dron.checked?(DR.some(d=>d[0]===v('drt'))?v('drt'):f.dr&&DR.some(d=>d[0]===f.dr)?f.dr:'nome'):null; // v0.273.0
 if(el.tbon){if(!el.tbon.checked)f.tb=null;else{const ls=String(el.tbd?.value??tbTesto(f.tb)).split('\n').map(l=>l.split('|').map(c=>c.trim())).filter(r=>r.some(Boolean));
   const col=ls[0]||['Voce','Valore'],n=col.length;f.tb={...(v('tbt')?{titolo:v('tbt')}:{}),colonne:col,righe:(ls.slice(1).length?ls.slice(1):[col.map(()=>'')]).map(r=>{const x=r.slice(0,n);while(x.length<n)x.push('');return x;})};}}
 // risposte scritte: un numero resta numero (confronto con la tolleranza), ma se nei file era scritto come testo resta testo
 if(el.s){const s=v('s'),was=E.s0||(E.s0=(f.s||[]).slice()),txt=new Set(was.filter(x=>typeof x==='string'));
  f.s=s?s.split(';').map(t=>t.trim()).filter(Boolean).map(t=>/^-?\d+([.,]\d+)?$/.test(t)&&!txt.has(t)?Number(t.replace(',','.')):t):undefined;f.u=v('u')||undefined;}else{delete f.s;delete f.u;}
}
// id nuovo: nei corsi a quiz come gli altri quesiti del satellite (q.bio.chimica.31), nell'anatomia q.dx.<satellite>.<n>
function newId(W,passo){
 const x=W.I.get(passo),sat=x.par,c=corsoOf(W.I,x),used=new Set([...Object.keys(W.Q),...rowsOf().filter(r=>r.ambito==='domande').map(r=>r.id)]);
 let pre;
 if(S().ente)pre='q.dx.'+sat.id+'.'; // v0.213.0: le domande dell'ente hanno l'id del suo satellite («q.dx.<ente>-…»)
 else if(isQuiz(c)){const sib=(sat.passi||[]).flatMap(p=>Array.isArray(p.strutture)?p.strutture:[]).find(i=>/^q\..+\.\d{2}$/.test(i));
  if(sib)pre=sib.replace(/\d{2}$/,'');
  else{const any=c.pianeti.flatMap(p=>p.satelliti).flatMap(s=>(s.passi||[]).flatMap(p=>Array.isArray(p.strutture)?p.strutture:[])).find(i=>/^q\..+\.\d{2}$/.test(i));
   const suf=sat.id.split('-').pop().replace(/[^a-z0-9]/g,'').slice(0,20)||'x';pre=any?any.split('.').slice(0,-2).join('.')+'.'+suf+'.':'q.dx.'+sat.id+'.';}}
 else pre='q.dx.'+sat.id+'.';
 for(let n=1;n<100;n++){const id=pre+String(n).padStart(2,'0');if(!used.has(id))return id;}
 return null;
}

/* ---------- eventi ---------- */
export async function dqClick(a,b){
 const H=hh(),X=S(),V=H.V;
 if(a==='sxdqnew'){openQ('',b.dataset.v,{vf:b.dataset.vf==='1',tab:b.dataset.tab==='1'});return;}
 if(a==='sxdqedit'){openQ(b.dataset.id);return;}
 if(a==='sxdcnew'){openC('');return;}
 if(a==='sxdcedit'){openC(b.dataset.id);return;}
 if(a==='sxdqdef'){const {error}=await rpcN('dextera_admin_nodo_togli',{p_ambito:b.dataset.amb,p_id:b.dataset.id});
  if(error){H.status(errS(error),true);return;}X.edit=null;await loadStruttura();H.say('Di nuovo com\'è nei file (nella bozza).');return;}
 if(a==='sxdqdel'){const E=X.edit,caso=E.kind==='caso',amb=caso?'casi':'domande',id=caso?E.key:E.id,vero=caso?!!fileCasi(E.cm).find(c=>c.id===E.cid):inFiles(E.id);
  if(!confirm(vero?(caso?`Togliere il caso ${E.cid}? Se un passo o un percorso lo usa, la bozza lo segnala.`:'Togliere questa domanda dal suo passo? Chi l\'ha già studiata non la vede più.'):'Eliminare dalla bozza?'))return;
  const {error}=vero?await rpcN('dextera_admin_nodo_salva',{p_ambito:amb,p_id:id,p_tipo:caso?'caso':'domanda',p_dati:{},p_nuovo:false,p_tolto:true})
   :await rpcN('dextera_admin_nodo_togli',{p_ambito:amb,p_id:id});
  if(error){H.status(errS(error),true);return;}X.edit=null;await loadStruttura();H.say(vero?'Tolta nella bozza.':'Eliminata dalla bozza.');return;}
}
export function dqChange(t){
 const X=S();if(!X?.dq)return false;
 if(t.dataset&&t.dataset.dq){X.dq[t.dataset.dq]=t.value;X.edit=null;redraw();document.querySelector(`[data-dq="${t.dataset.dq}"]`)?.focus();return true;}
 return false;
}
// un <details> disegnato già aperto manda anche lui «toggle»: si ridisegna solo se cambia davvero (altrimenti il modulo aperto si svuota)
export function dqToggle(d){const X=S();if(X?.dq&&d.dataset.dqSat){const k=d.dataset.dqSat,was=!!X.dq.open[k];X.dq.open[k]=d.open;if(d.open&&!was){if(X.edit&&document.getElementById('sxform'))dqLeggi(document.getElementById('sxform'));redraw();}return true;}return false;}
const bad=(form,name,msg)=>{const i=form.elements[name];if(i){i.setAttribute('aria-invalid','true');i.focus();}hh().status(msg,true);return false;};
// v0.249.0: l'editor delle galassie chiede che cosa fare di un quesito o di un caso usato in più galassie (stesso schema di E.prima in
// struttura.js: true = salva come sempre, false = ha già salvato l'editor, null = annullato, il modulo resta)
let primaDQ=null;export const setPrimaDQ=f=>{primaDQ=f;};
export async function dqSubmit(form){
 const H=hh(),X=S(),V=H.V,E=X.edit;
 dqLeggi(form);form.querySelectorAll('[aria-invalid]').forEach(i=>i.removeAttribute('aria-invalid'));
 const W=vistaDQ(),f=E.f;let row;
 if(E.kind==='caso'){
  if(!f.clues.length)return bad(form,'cl0','Scrivi almeno il primo indizio.');
  if(!f.a)return bad(form,'a','Scrivi la risposta giusta.');
  if(f.opts.length<2)return bad(form,'w0','Scrivi almeno una risposta sbagliata.');
  if(new Set(f.opts.map(o=>o.toLowerCase())).size!==f.opts.length)return bad(form,'w0','Le risposte devono essere tutte diverse.');
  if(!f.r)return bad(form,'r','Scrivi la spiegazione.');
  const dati={clues:f.clues,a:f.a,opts:f.opts,r:f.r};if(f.mid)dati.mid=f.mid;if(f.bid)dati.bid=f.bid;
  const fc=fileCasi(E.cm).find(c=>c.id===E.cid);
  if(fc){const o={clues:fc.clues,a:fc.a,opts:fc.opts,r:fc.r};if(fc.mid)o.mid=fc.mid;if(fc.bid)o.bid=fc.bid;
   if(canon(o)===canon(dati))return same('casi',E.key);}
  row={p_ambito:'casi',p_id:E.key,p_tipo:'caso',p_dati:dati,p_nuovo:!fc,p_tolto:false};
  const rc=rowOf('casi',E.key);row.prima=rc&&!rc.tolto?rc.dati:fc?(({id,src,...o})=>o)(fc):null;
 }else{
  const x=W.I.get(f.passo),c=x&&corsoOf(W.I,x),q=isQuiz(c);
  if(!x)return bad(form,'passo','Scegli il passo.');
  if(!f.d)return bad(form,'d','Scrivi la domanda.');
  if(q&&!quizOpt(c).includes(f.o.length))return bad(form,'o'+Math.min(f.o.length,4),`In questo corso servono ${quizOptTxt(c)} opzioni.`);
  if(f.o.length<2)return bad(form,'o1','Servono almeno la risposta giusta e una sbagliata.');
  if(new Set(f.o.map(o=>o.toLowerCase())).size!==f.o.length)return bad(form,'o1','Le opzioni devono essere tutte diverse.');
  if(!f.x)return bad(form,'x','Scrivi la spiegazione.');
  if(q&&x.n.n===1&&!f.c)return bad(form,'c','Nel passo 1 serve il concetto da presentare.');
  let id=E.id;if(!id){id=newId(W,f.passo);if(!id)return bad(form,'passo','Questo satellite ha già 99 domande.');}
  const dati={passo:f.passo,d:f.d,o:f.o,x:f.x};for(const k of ['c','s','u'])if(f[k]!=null&&f[k]!==''&&!(Array.isArray(f[k])&&!f[k].length))dati[k]=f[k];
  const fq=F.Q?.[id]||F.QD?.[id];
  // v0.253.0: tabella, trappola, tipo e ordine fisso; null = tolto (solo se il quesito dei file l'aveva)
  if(stileTest(c))for(const k of ['tb','t','ty','f']){if(f[k]!=null)dati[k]=f[k];else if(f[k]===null&&fq?.[k]!=null)dati[k]=null;}
  // v0.273.0: dato da ricordare in ogni corso; null = tolto (solo se il quesito dei file l'aveva)
  if(f.dr)dati.dr=f.dr;else if(f.dr===null&&fq?.dr!=null)dati.dr=null;
  if(dati.tb&&(!dati.tb.colonne.some(Boolean)||!dati.tb.righe.length))return bad(form,'tbd','La tabella vuole l\'intestazione e almeno una riga.');
  if(fq){const o={passo:fq.sat+'.'+fq.p,d:fq.d,o:fq.o,x:fq.x};for(const k of ['c','s','u','tb','t','ty','f','dr'])if(fq[k]!=null)o[k]=fq[k];const dd={...dati};for(const k in dd)if(dd[k]===null)delete dd[k];if(canon(o)===canon(dd))return same('domande',id);}
  row={p_ambito:'domande',p_id:id,p_tipo:'domanda',p_dati:dati,p_nuovo:!fq,p_tolto:false};
  const rq=rowOf('domande',id);row.prima=E.id?(rq&&!rq.tolto?rq.dati:fq?(()=>{const o={passo:fq.sat+'.'+fq.p,d:fq.d,o:fq.o,x:fq.x};for(const k of ['c','s','u','tb','t','ty','f','dr'])if(fq[k]!=null)o[k]=fq[k];return o;})():null):null;
 }
 if(primaDQ&&row.prima){let go;try{go=await primaDQ(row);}catch(e){H.status(errS(e),true);return;}
  if(go===null)return;if(go===false){X.edit=null;await loadStruttura();H.say('Salvato nella bozza: ricordati di pubblicare.');return;}}
 delete row.prima;
 H.say('Salvo…');
 const {error}=await rpcN('dextera_admin_nodo_salva',row);
 if(error&&/campo non ammesso|dextera_nodo_campo/.test((error.message||'')+' '+(error.hint||''))&&'dr' in row.p_dati){H.status('Sul server manca il file supabase/migrations/20270303100000_dextera_dati_ricordare.sql (v0.273.0): senza, «dato da ricordare» non si salva. Chiedi di applicarlo.',true);return;}
 if(error){H.status(/campo non ammesso|dextera_nodo_campo/.test((error.message||'')+' '+(error.hint||''))&&['tb','t','ty','f'].some(k=>k in row.p_dati)?'Sul server manca il file supabase/migrations/20270225090000_dextera_quesiti_campi.sql (v0.253.0): senza, tabella, trappola, tipo e ordine fisso non si salvano. Chiedi di applicarlo.':errS(error),true);return;}
 X.edit=null;await loadStruttura();H.say('Salvato nella bozza: ricordati di pubblicare.');
 document.querySelector(`[data-a="${row.p_ambito==='casi'?'sxdcedit':'sxdqedit'}"][data-id="${CSS.escape(row.p_id)}"]`)?.focus();
}
async function same(amb,id){
 const H=hh(),X=S();
 if(rowOf(amb,id)){const {error}=await rpcN('dextera_admin_nodo_togli',{p_ambito:amb,p_id:id});if(error){H.status(errS(error),true);return;}}
 X.edit=null;await loadStruttura();H.say('Nessuna differenza dai file: niente nella bozza.');
}
