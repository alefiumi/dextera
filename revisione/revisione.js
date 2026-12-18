/* Pagina di revisione dei testi anatomici (sezione 12 della specifica). Legge testi/*.json e content/mappa.json,
   mostra ogni dato con fonte e stato, diviso per satellite; il docente segna Giusto/Sbagliato e scrive la correzione.
   Le risposte restano in questo browser (localStorage, chiave dextera-revisione) e si esportano in CSV per
   atlante/build/importa_revisione.py. Nessun account, nessun invio in rete.
   Docenti con un account di revisore (gestionale, rilascio 2): con l'accesso ogni segnatura va al server come proposta
   (dextera_rev_invia), solo nelle loro aree (il server rifiuta le altre); l'amministratore la accetta nella pagina admin/ e da lì
   vale subito nell'app. Senza accesso la pagina funziona come prima. */
import {SUPABASE_URL,SUPABASE_KEY} from '../js/config.js';
import {captcha} from '../js/captcha.js';
import {refreshCorr,corrList} from '../js/correzioni.js';
const TIPI=['ossa','reperi','muscoli','encefalo','nervi-cranici','torace','gruppi','casi','neuro','correzioni','ucbm-biologia','ucbm-chimica','ucbm-fisica','mcb-patologia','mcb-terapie','mcb-scienze','mcb-igiene','mcb-apparati','luiss-testo','luiss-numeri','luiss-logica','luiss-partenza','aba-metodo','aba-verbale','aba-quantitativo','aba-logica','aba-dati','domande'];
// domande scritte nel gestionale per i passi dell'anatomia (testi/domande.json, riportate da importa_struttura.py): il file c'è solo dopo la prima
const FACOLT=new Set(['domande']);
// test d'ingresso UCBM (fase 6): quesiti per materia (testi/ucbm-<materia>.json); ogni voce è un quesito, mostrato anche come lo vede lo studente
const PASSO_Q={1:'Concetti',2:'Applicazione',3:'Quesiti del test'};
// corsi a quiz del percorso MCB (testi/mcb-<corso>.json): stesso formato, il passo 3 si chiama «Quesiti d'esame»
// galassia «Test di ammissione LUISS» (testi/luiss-*.json): 3 o 4 opzioni, ordine fisso (vero / falso / non ricavabile, valutazioni),
// tabella e trappola; il Test di partenza (luiss-partenza) non ha passo
const PASSO_L={1:'Il metodo',2:'Esercizi',3:'Quesiti come nel test'};
// Corso Standard ABA (testi/aba-*.json): da 3 a 5 opzioni, ordine fisso, tabella e trappola come LUISS
const isQz=t=>/^(ucbm|mcb|luiss|aba)-/.test(t),isL=t=>/^(luiss|aba)-/.test(t),passoQ=(t,n)=>t==='luiss-partenza'?'Test di partenza':isL(t)?PASSO_L[n]||'':n===3&&t.startsWith('mcb-')?'Quesiti d\'esame':PASSO_Q[n]||'';
const STATI=['da verificare','verificato','corretto','segnalato'];
const FONTI=['Z-Anatomy','TA2','AI','docente','lezione'];   // lezione: materiale del corso (guida e slide del docente)
const SEP=' | ';           // valori che sono elenchi (opzioni dei casi, membri dei gruppi)
const KEY='dextera-revisione';
const PAG=40;              // voci mostrate per volta
const FUORI={enc:'Encefalo, midollo e nervi cranici',tor:'Cuore, vasi e polmoni',altro:'Altri dati (fuori dai satelliti)',corr:'Correzioni alla fonte'};
// casi clinici di neurologia: una voce per caso, mostrata anche come la vede lo studente; filtro a parte (non nel «tutto»)
const CASIN={id:'#casin',nome:'Casi clinici di neurologia'};
const TIPO_IT={'inverti_aree':'Origine e inserzione scambiate','aree_origine':'Aree segnate come origine','sposta_aree':'Area spostata','refuso':'Refuso di TA2','specchia':'Parte speculare'};

const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const slug=s=>s.normalize('NFKD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
// tabella di un quesito LUISS ({titolo, colonne, righe}): una riga per riga della tabella
const testo=v=>Array.isArray(v)?v.join(SEP):v&&typeof v==='object'&&Array.isArray(v.colonne)?[v.titolo,v.colonne.join(SEP),...(v.righe||[]).map(r=>r.join(SEP))].filter(Boolean).join('\n'):(v==null?'':String(v));
const norm=s=>String(s).normalize('NFKD').replace(/[̀-ͯ]/g,'').toLowerCase();

let R={nome:'',esiti:{}};  // esiti: id del dato → {e:'giusto'|'sbagliato', c:correzione, n:nota, t:data}
try{R={...R,...JSON.parse(localStorage.getItem(KEY)||'{}')};}catch(e){}
const salva=()=>{try{localStorage.setItem(KEY,JSON.stringify(R));}catch(e){}};

let SAT=[],SAT_BY={},VOCI=[],DATI=[],shown=PAG;

async function carica(){
 const get=f=>fetch(f,{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error(f+': HTTP '+r.status);return r.json();});
 const [mappa,...files]=await Promise.all([get('../content/mappa.json'),...TIPI.map(t=>FACOLT.has(t)?get('../testi/'+t+'.json').catch(()=>({voci:[]})):get('../testi/'+t+'.json'))]);
 const PASSO={};  // id del passo → [satellite, numero, nome]
 // satelliti e strutture di ogni satellite
 const dove={};  // id di content → satelliti
 const add=(id,s)=>{(dove[id]??=new Set()).add(s);};
 // tutti i corsi: il primo con i nomi dei pianeti, gli altri con il nome del corso davanti (es. «Neurologia · Encefalo»)
 mappa.corsi.forEach((co,ci)=>{for(const pl of co.pianeti)for(const s of pl.satelliti){
  SAT.push({id:s.id,nome:s.nome,pianeta:(ci?co.nome+' · ':'')+pl.nome,ordine:s.ordine});
  for(const p of s.passi){PASSO[p.id]=[s.id,p.n,p.nome];if(Array.isArray(p.strutture))p.strutture.forEach(id=>add(id,s.id));(p.casi||[]).forEach(c=>add('caso.neuro.'+c,s.id));}
  for(const g of s.ossa||[])add('g.'+g,s.id);
 }});
 SAT_BY=Object.fromEntries(SAT.map(s=>[s.id,s]));
 const satOf=ids=>[...new Set(ids.flatMap(id=>[...(dove[id]||[])]))];
 const NOMEN=Object.fromEntries(files[TIPI.indexOf('neuro')].voci.map(v=>['n.'+v.id.slice(6),v.dati?.nome?.valore||v.id]));
 files.forEach((F,i)=>{
  const tipo=TIPI[i];
  for(const v of F.voci){
   if(v.vedi)continue;  // reperi con lo stesso nome di un osso: i dati sono nella voce dell'osso
   let sats=[],sez=null,nome=v.dati?.nome?.valore||v.ref||v.id,atl=null;
   if(tipo==='ossa'){sats=satOf(['o.'+v.id.slice(5)]);atl=v.ref;}
   else if(tipo==='reperi'){sats=satOf(['r.'+v.id.slice(7)]);if(!sats.length)sats=satOf(['o.'+slug(v.osso||'')]);atl=v.ref;}
   else if(tipo==='muscoli'){sats=satOf([slug(v.ref)]);atl=v.ref;}
   else if(tipo==='neuro'){sats=satOf(['n.'+v.id.slice(6)]);atl=v.ref||null;}
   else if(tipo==='casi'&&v.modulo==='neuro'){sats=satOf([v.id]);nome='Caso clinico '+v.caso+' ('+(v.dati.risposta?.valore||'')+')';}
   else if(tipo==='casi'){  // corpo: satelliti con la risposta (muscolo, osso o.<…> o gruppo di ossa del 2D come 'rotula', 'carpo')
    const st=v.struttura||'';sats=v.modulo!=='corpo'?[]:v.muscolo?satOf([slug(v.muscolo)]):st?satOf([st.startsWith('o.')?st:'g.'+st]):[];
    if(!sats.length&&v.modulo!=='corpo')sez=['cuore','polmoni'].includes(v.modulo)?'tor':'enc';
    const ris=v.dati?.risposta?.valore;nome='Caso clinico '+v.caso+(ris?' ('+ris+')':v.muscolo?' ('+v.muscolo+')':'');}
   else if(tipo==='gruppi'){const [,k,r]=v.id.split('.');if(k==='ossa')sats=satOf(['g.'+r]);else if(k==='encefalo'||k==='strato-encefalo')sez='enc';else if(/^(strato-)?(cuore|polmoni)$/.test(k))sez='tor';}
   else if(tipo==='torace'){sez='tor';atl=v.ref;}
   else if(tipo==='encefalo'||tipo==='nervi-cranici'){sez='enc';if(tipo==='encefalo')atl=v.ref;if(tipo==='nervi-cranici')nome='Nervo '+v.numero+' – '+nome;}
   else if(isQz(tipo)){sats=[v.sat];const d=String(v.dati?.domanda?.valore||'');nome=`Quesito ${+v.id.split('.').pop()} · ${passoQ(tipo,v.passo)}${v.tipo&&isL(tipo)?' · '+v.tipo:''}: ${d.length>80?d.slice(0,78)+'…':d}`;}
   else if(tipo==='domande'){const [sid,,pn]=PASSO[v.passo]||[];sats=sid?[sid]:[];const d=String(v.dati?.domanda?.valore||'');nome=`Domanda ${+v.id.split('.').pop()} · ${pn||v.passo}: ${d.length>80?d.slice(0,78)+'…':d}`;}
   else if(tipo==='correzioni'){sez='corr';nome=(TIPO_IT[v.tipo]||v.tipo)+(v.muscolo?': '+v.muscolo:v.cerca?': «'+v.cerca+'»':v.parte?': '+v.parte:'');
    if(v.muscolo){sats=satOf([slug(v.muscolo)]);atl=v.muscolo;}}
   if(!sats.length&&!sez)sez='altro';
   const voce={id:v.id,tipo,nome,ref:v.ref,atl,sats,sez,lez:v.lezione||'',campi:F.campi||{motivo:'Motivo'},dati:[]};
   if(isQz(tipo))voce.quiz={passo:v.passo??(v.n?'n. '+v.n:''),nome:passoQ(tipo,v.passo),unita:v.unita||'',luiss:isL(tipo),aba:tipo.startsWith('aba-'),ordine:v.ordine||null};
   if(tipo==='domande'){const [,n,pn]=PASSO[v.passo]||[];voce.quiz={passo:n||v.passo,nome:pn||'',unita:v.unita||'',libera:true};}
   if(tipo==='casi'&&v.modulo==='neuro')voce.caso={n:+String(v.caso).replace(/\D/g,''),struttura:v.struttura,snome:NOMEN[v.struttura]||'',sat:v.satellite};
   const dati=v.dati?Object.entries(v.dati):[['motivo',{valore:v.motivo,fonte:v.fonte,stato:v.stato,verifica:v.verifica}]];
   for(const [c,d] of dati){
    const id=v.dati?v.id+'.'+c:v.id;
    const x={id,voce,campo:c,etichetta:(F.campi||{})[c]||(c==='motivo'?'Motivo':c),valore:testo(d.valore),raw:d.valore??null,lista:Array.isArray(d.valore),fonte:d.fonte,stato:d.stato,verifica:d.verifica,nota:d.nota||''};
    voce.dati.push(x);DATI.push(x);
   }
   VOCI.push(voce);
  }
 });
}

// ---------------------------------------------------------------- filtri
function opzioni(){
 const pl=[...new Set(SAT.map(s=>s.pianeta))];
 $('f-sat').innerHTML='<option value="">Tutti i satelliti e gli altri dati</option>'+
  pl.map(p=>`<optgroup label="${esc(p)}">${SAT.filter(s=>s.pianeta===p).map(s=>`<option value="${s.id}">${esc(s.nome)}</option>`).join('')}</optgroup>`).join('')+
  `<optgroup label="Casi clinici"><option value="${CASIN.id}">${esc(CASIN.nome)}</option></optgroup>`+
  `<optgroup label="Fuori dal percorso">${Object.entries(FUORI).map(([k,n])=>`<option value="#${k}">${esc(n)}</option>`).join('')}</optgroup>`;
 $('f-stato').innerHTML='<option value="">Tutti</option>'+STATI.map(s=>`<option>${s}</option>`).join('');
 $('f-fonte').innerHTML='<option value="">Tutte</option>'+FONTI.map(s=>`<option>${s}</option>`).join('');
 let f={};try{f=JSON.parse(sessionStorage.getItem(KEY+'-filtri')||'{}');}catch(e){}
 $('f-sat').value=f.sat??SAT[0].id;$('f-stato').value=f.stato||'';$('f-fonte').value=f.fonte||'';$('f-q').value=f.q||'';$('f-todo').checked=!!f.todo;
}
const filtri=()=>({sat:$('f-sat').value,stato:$('f-stato').value,fonte:$('f-fonte').value,q:norm($('f-q').value.trim()),todo:$('f-todo').checked});
function datoOk(x,f){
 if(f.stato&&x.stato!==f.stato)return false;
 if(f.fonte&&x.fonte!==f.fonte)return false;
 if(f.todo&&R.esiti[x.id]?.e)return false;
 if(f.q&&!norm(x.valore+' '+x.id+' '+x.voce.nome).includes(f.q))return false;
 return true;
}
// gruppi da mostrare: [{titolo, sottotitolo, voci:[{voce, dati}]}]
function gruppi(f){
 const out=[];
 const blocco=(titolo,sotto,test,lista=VOCI)=>{const voci=[];for(const v of lista)if(test(v)){const d=v.dati.filter(x=>datoOk(x,f));if(d.length)voci.push({voce:v,dati:d});}if(voci.length)out.push({titolo,sotto,voci});};
 if(f.sat&&f.sat[0]!=='#'){const s=SAT_BY[f.sat];blocco(s.nome,s.pianeta,v=>v.sats.includes(s.id));}
 else if(f.sat===CASIN.id){  // per satellite, nell'ordine del corso; ogni caso nel satellite del suo campo «satellite»
  const casi=VOCI.filter(v=>v.caso).sort((a,b)=>a.caso.n-b.caso.n);
  for(const s of SAT)blocco(s.nome,s.pianeta,v=>v.caso.sat===s.id,casi);
  blocco('Senza satellite',CASIN.nome,v=>!SAT_BY[v.caso.sat],casi);}
 else if(f.sat)blocco(FUORI[f.sat.slice(1)],'',v=>v.sez===f.sat.slice(1));
 else{for(const s of SAT)blocco(s.nome,s.pianeta,v=>v.sats.includes(s.id));for(const k in FUORI)blocco(FUORI[k],'Fuori dal percorso',v=>v.sez===k);}
 return out;
}

// ---------------------------------------------------------------- disegno
function datoHtml(x){
 const r=R.esiti[x.id]||{},ver=x.verifica&&x.verifica.quando?` · verificato il ${esc(x.verifica.quando)}`:'';
 const off=!puo(x),dis=off?' disabled':'';
 return `<div class="dato ${r.e==='giusto'?'ok':r.e==='sbagliato'?'no':''}" data-id="${esc(x.id)}">
  <div class="k">${esc(x.etichetta)}</div>
  <div class="v"><div class="t"><span class="print-box"></span>${esc(x.valore)||'<i class="mut">(vuoto)</i>'}</div>
   ${x.nota?`<p class="nota">ℹ️ ${esc(x.nota)}</p>`:''}<div class="tags"><span class="tag">fonte: ${esc(x.fonte)}</span><span class="tag s-${slug(x.stato)}">${esc(x.stato)}${ver}</span>
    <span class="esito"><button class="ok" data-e="giusto" aria-pressed="${r.e==='giusto'}"${dis}>Giusto</button><button class="no" data-e="sbagliato" aria-pressed="${r.e==='sbagliato'}"${dis}>Sbagliato</button></span></div>
   ${pubHtml(x)}<p class="srv small" aria-live="polite">${off?'<span class="mut">Fuori dalle tue aree: puoi solo leggerlo.</span>':srvHtml(x.id)}</p>
   <div class="corr">${r.e==='sbagliato'&&!off?corrHtml(x,r):''}</div></div></div>`;
}
const corrHtml=(x,r)=>`<textarea data-k="c" aria-label="Correzione" placeholder="${x.lista?'Valore giusto (elementi separati da |)':'Valore giusto, se lo sai'}">${esc(r.c??'')}</textarea>
 <textarea data-k="n" aria-label="Nota" placeholder="Nota o fonte (atlante, pagina…), facoltativa">${esc(r.n??'')}</textarea>`;
// come lo vede lo studente: indizi in ordine, domanda, opzioni con la giusta segnata, spiegazione; e due controlli
function casoHtml(voce){
 const c=voce.caso,d=Object.fromEntries(voce.dati.map(x=>[x.campo,x]));
 const corr=k=>{const r=R.esiti[d[k]?.id];return r?.e==='sbagliato'&&r.c?.trim()?r.c:'';};  // con una correzione si vede il caso corretto
 const val=k=>corr(k)||d[k]?.valore||'';
 const ris=val('risposta'),opz=(corr('opzioni')?corr('opzioni').split('|'):(d.opzioni?.valore||'').split(SEP)).map(s=>s.trim()).filter(Boolean);
 const ind=['indizio_1','indizio_2','indizio_3'].map(val).filter(Boolean);
 const avv=[];
 if(ris&&!opz.some(o=>norm(o)===norm(ris)))avv.push('La risposta giusta non è tra le opzioni.');
 if(new Set(opz.map(norm)).size<opz.length)avv.push('Ci sono opzioni ripetute.');
 const s=SAT_BY[c.sat];
 return `<div class="caso"><p class="small mut">Struttura del corso: <b>${esc(c.snome||c.struttura)}</b>${s?' · satellite '+esc(s.nome):''}</p>
  <details open><summary class="small"><b>Come lo vede lo studente</b></summary>
  <ol class="ind">${ind.map(t=>`<li>${esc(t)}</li>`).join('')}</ol>
  <p class="small"><b>Quale struttura è colpita?</b></p>
  <ul class="opz">${opz.map(o=>norm(o)===norm(ris)?`<li class="giusta"><span aria-hidden="true">✓</span> ${esc(o)} <span class="sr">(risposta giusta)</span></li>`:`<li>${esc(o)}</li>`).join('')}</ul>
  ${val('spiegazione')?`<p class="small"><b>Spiegazione:</b> ${esc(val('spiegazione'))}</p>`:''}</details>
  ${avv.map(a=>`<p class="avv" role="note">⚠️ ${esc(a)}</p>`).join('')}
  <div class="row noprint"><button class="btn small" data-tutto="${esc(voce.id)}">Segna giusti i dati ancora da segnare</button></div></div>`;
}
// quesito UCBM come lo vede lo studente: concetto (passo 1), domanda, 5 opzioni con la giusta segnata (la prima del file), risposte
// scritte accettate, spiegazione; con una correzione già scritta si vede il quesito corretto. Controlli: 5 opzioni diverse.
function quizHtml(voce){
 const d=Object.fromEntries(voce.dati.map(x=>[x.campo,x]));
 const corr=k=>{const r=R.esiti[d[k]?.id];return r?.e==='sbagliato'&&r.c?.trim()?r.c:'';};
 const val=k=>corr(k)||d[k]?.valore||'';
 const lst=k=>(corr(k)?corr(k).split('|'):(d[k]?.valore||'').split(SEP)).map(s=>s.trim()).filter(Boolean);
 const opz=lst('opzioni'),scr=lst('scritta'),avv=[];
 if(voce.quiz.libera){if(opz.length<2||opz.length>6)avv.push(`Le opzioni sono ${opz.length}: ne servono da 2 a 6.`);}
 else if(voce.quiz.aba){if(opz.length<3||opz.length>5)avv.push(`Le opzioni sono ${opz.length}: ne servono da 3 a 5.`);}
 else if(voce.quiz.luiss){if(opz.length<3||opz.length>4)avv.push(`Le opzioni sono ${opz.length}: ne servono 3 o 4.`);}
 else if(opz.length!==5)avv.push(`Le opzioni sono ${opz.length}: servono 5.`);
 if(new Set(opz.map(norm)).size<opz.length)avv.push('Ci sono opzioni ripetute.');
 const par=t=>String(t).split(/\n+/).filter(Boolean).map(x=>`<p class="small">${esc(x)}</p>`).join('');
 return `<div class="caso"><details open><summary class="small"><b>Come lo vede lo studente</b> · passo ${voce.quiz.passo} (${esc(voce.quiz.nome||'')})</summary>
  ${val('concetto')?`<p class="small mut">Prima della domanda, il concetto:</p>${par(val('concetto'))}`:''}
  <p class="small"><b>${esc(val('domanda'))}</b></p>${d.tabella?`<pre class="small">${esc(val('tabella'))}</pre>`:''}
  <ul class="opz">${(voce.quiz.ordine&&voce.quiz.ordine.length===opz.length?voce.quiz.ordine:opz.map((_,i)=>i)).map(i=>[opz[i],i]).map(([o,i])=>i===0?`<li class="giusta"><span aria-hidden="true">✓</span> ${esc(o)} <span class="sr">(risposta giusta)</span></li>`:`<li>${esc(o)}</li>`).join('')}</ul>
  ${val('trappola')?`<p class="small"><b>Trappola:</b> ${esc(val('trappola'))}</p>`:''}
  <p class="small mut">${voce.quiz.ordine?'Le risposte si mostrano sempre in quest\'ordine.':'Nell\'app le opzioni si mescolano.'} ${voce.quiz.passo===3&&!voce.quiz.libera?'Passo 3: solo scelta, con il tempo.':scr.length?`Risposta scritta accettata: ${scr.map(x=>'«'+esc(x)+'»').join(', ')}${voce.quiz.unita?' (in '+esc(voce.quiz.unita)+')':''}. Accenti, maiuscole e articoli non contano; i numeri valgono con il 2% di tolleranza.`:'Solo scelta (nessuna risposta scritta).'}</p>
  ${val('spiegazione')?`<p class="small"><b>Spiegazione:</b> ${esc(val('spiegazione'))}</p>`:''}</details>
  ${avv.map(a=>`<p class="avv" role="note">⚠️ ${esc(a)}</p>`).join('')}
  <div class="row noprint"><button class="btn small" data-tutto="${esc(voce.id)}">Segna giusti i dati ancora da segnare</button></div></div>`;
}
function voceHtml({voce,dati}){
 const link=voce.atl?`<a class="noprint small" href="../atlante/index.html?vedi=${encodeURIComponent(voce.atl)}" target="_blank" rel="noopener">Vedi nell'atlante</a>`:'';
 return `<article class="voce"><header><div><h3>${esc(voce.nome)}</h3><code>${esc(voce.id)}</code>${voce.lez?`<small class="mut"> · nel corso: ${esc(voce.lez)}</small>`:''}</div>${link}</header>${voce.caso?casoHtml(voce):voce.quiz?quizHtml(voce):''}${dati.map(datoHtml).join('')}</article>`;
}
function disegna(){
 const f=filtri();try{sessionStorage.setItem(KEY+'-filtri',JSON.stringify({...f,q:$('f-q').value}));}catch(e){}
 const G=gruppi(f);let n=0,h='';
 const tot=G.reduce((a,g)=>a+g.voci.length,0);
 for(const g of G){
  if(n>=shown)break;
  h+=`<h2>${esc(g.titolo)} <span class="num">${g.sotto?esc(g.sotto)+' · ':''}${g.voci.length} ${g.voci.length===1?'voce':'voci'}</span></h2>`;
  for(const v of g.voci){if(n++>=shown)break;h+=voceHtml(v);}
 }
 if(!tot)h='<p class="mut">Nessun dato con questi filtri.</p>';
 else if(tot>shown)h+=`<button class="btn more" id="more">Mostra altre voci (${Math.min(tot-shown,PAG)} di ${tot-shown})</button>`;
 $('lista').innerHTML=h;
 avanzamento();
}
function avanzamento(){
 const sat=$('f-sat').value,righe=[...SAT.map(s=>[s.id,s.nome,v=>v.sats.includes(s.id)]),[CASIN.id,CASIN.nome,v=>!!v.caso],...Object.entries(FUORI).map(([k,n])=>['#'+k,n,v=>v.sez===k])];
 let tg=0,tn=0,tt=0;
 $('prog').innerHTML=righe.map(([id,nome,test])=>{
  let g=0,no=0,t=0;for(const v of VOCI)if(test(v))for(const x of v.dati){t++;const e=R.esiti[x.id]?.e;if(e==='giusto')g++;else if(e==='sbagliato')no++;}
  return `<button data-sat="${id}" class="${id===sat?'on':''}"><span>${esc(nome)}</span><span class="num">${g+no} / ${t}</span>
   <span class="bar"><i class="i-ok" style="width:${t?g/t*100:0}%"></i><i class="i-no" style="width:${t?no/t*100:0}%"></i></span></button>`;
 }).join('');
 for(const x of DATI){tt++;const e=R.esiti[x.id]?.e;if(e==='giusto')tg++;else if(e==='sbagliato')tn++;}
 $('prog-tot').textContent=`· ${tg+tn} di ${tt} dati segnati`;
 $('conta').textContent=`${tg} giusti, ${tn} sbagliati`;
}

// ---------------------------------------------------------------- CSV
const COLS=['id','tipo','voce','campo','valore','fonte','stato','esito','correzione','nota','revisore','data'];
function csv(dati){
 const q=s=>{s=String(s??'');return /[;"\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
 const L=[COLS.join(';')];
 for(const x of dati){const r=R.esiti[x.id]||{};
  L.push([x.id,x.voce.tipo,x.voce.nome,x.etichetta,x.valore,x.fonte,x.stato,r.e||'',r.e==='sbagliato'?r.c||'':'',r.n||'',r.e?R.nome:'',r.t||''].map(q).join(';'));}
 return '﻿'+L.join('\r\n')+'\r\n';  // BOM e punto e virgola: Excel in italiano lo apre a colonne
}
function scarica(nome,txt){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:'text/csv;charset=utf-8'}));a.download=nome;
 document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);
}
const oggi=()=>new Date().toISOString().slice(0,10);

// ---------------------------------------------------------------- eventi
const rifaiCaso=el=>{const art=el.closest('.voce'),v=VOCI.find(x=>x.id===art?.querySelector('code')?.textContent);
 if(v?.caso){const box=art.querySelector('.caso'),open=box.querySelector('details').open;box.outerHTML=casoHtml(v);art.querySelector('.caso details').open=open;}};
$('lista').addEventListener('click',e=>{
 if(e.target.id==='more'){shown+=PAG;disegna();return;}
 const tt=e.target.closest('[data-tutto]');
 if(tt){const v=VOCI.find(x=>x.id===tt.dataset.tutto);let n=0;
  for(const x of v.dati)if(!R.esiti[x.id]?.e&&puo(x)){R.esiti[x.id]={e:'giusto',t:oggi()};n++;invia(x.id,0);}
  salva();const y=scrollY;disegna();scrollTo(0,y);
  $('conta').textContent+=n?` · segnati ${n} dati di «${v.nome}»`:'';return;}
 const b=e.target.closest('[data-e]');if(!b)return;
 const row=b.closest('.dato'),id=row.dataset.id,x=DATI.find(d=>d.id===id),r=R.esiti[id]||{};
 if(r.e===b.dataset.e)delete R.esiti[id];else R.esiti[id]={...r,e:b.dataset.e,t:oggi()};
 salva();
 const nr=R.esiti[id]||{};
 row.className='dato '+(nr.e==='giusto'?'ok':nr.e==='sbagliato'?'no':'');
 row.querySelectorAll('[data-e]').forEach(k=>k.setAttribute('aria-pressed',String(nr.e===k.dataset.e)));
 row.querySelector('.corr').innerHTML=nr.e==='sbagliato'?corrHtml(x,nr):'';
 rifaiCaso(row);
 if(nr.e==='sbagliato')row.querySelector('textarea').focus();
 avanzamento();
 invia(id,0);
});
$('lista').addEventListener('input',e=>{
 const k=e.target.dataset.k;if(!k)return;const id=e.target.closest('.dato').dataset.id;
 R.esiti[id]={...R.esiti[id],[k]:e.target.value};salva();
 if(k==='c')rifaiCaso(e.target);
 invia(id,1200);   // mentre si scrive, si invia dopo una pausa
});
for(const id of ['f-sat','f-stato','f-fonte','f-todo'])$(id).addEventListener('change',()=>{shown=PAG;disegna();});
let tq;$('f-q').addEventListener('input',()=>{clearTimeout(tq);tq=setTimeout(()=>{shown=PAG;disegna();},250);});
$('prog').addEventListener('click',e=>{const b=e.target.closest('[data-sat]');if(!b)return;$('f-sat').value=b.dataset.sat;shown=PAG;disegna();$('lista').scrollIntoView({behavior:'smooth'});});
$('nome').addEventListener('input',e=>{R.nome=e.target.value.trim();salva();});
$('esporta').addEventListener('click',()=>{
 const d=DATI.filter(x=>R.esiti[x.id]?.e);
 if(!d.length){alert('Non hai ancora segnato nessun dato.');return;}
 scarica(`dextera-revisione-${oggi()}.csv`,csv(d));
});
$('esporta-tutto').addEventListener('click',()=>{
 const f=filtri(),seen=new Set(),d=[];
 for(const g of gruppi(f))for(const v of g.voci)for(const x of v.dati)if(!seen.has(x.id)){seen.add(x.id);d.push(x);}
 scarica(`dextera-elenco-${f.sat.replace('#','')||'tutto'}-${oggi()}.csv`,csv(d));
});
$('stampa').addEventListener('click',()=>{shown=1e9;disegna();setTimeout(()=>window.print(),50);});

// ---------------------------------------------------------------- docenti con un account (revisione online)
// ON: ruolo e aree di chi ha fatto l'accesso (null = senza account, come prima); SRV: la mia ultima proposta per dato;
// PEND: dati da inviare (anche se manca la rete: restano in dextera-revisione-coda e partono appena si può)
const QK=KEY+'-coda';
let SB=null,ON=null,USER=null,SRV={},PEND={};
try{PEND=JSON.parse(localStorage.getItem(QK)||'{}')||{};}catch(e){}
const salvaCoda=()=>{try{localStorage.setItem(QK,JSON.stringify(PEND));}catch(e){}};
const NOMI_T={ossa:'Ossa',reperi:'Reperi',muscoli:'Muscoli',encefalo:'Encefalo',
 'nervi-cranici':'Nervi cranici',torace:'Cuore, vasi e polmoni',gruppi:'Gruppi',casi:'Casi clinici',neuro:'Neurologia',correzioni:'Correzioni alla fonte',
 'ucbm-biologia':'UCBM Biologia','ucbm-chimica':'UCBM Chimica','ucbm-fisica':'UCBM Fisica','mcb-patologia':'MCB Patologia',
 'mcb-terapie':'MCB Terapie','mcb-scienze':'MCB Scienze','mcb-igiene':'MCB Igiene','mcb-apparati':'MCB Altri apparati',domande:'Domande del gestionale'};
const HINT={dextera_area:'È fuori dalle tue aree.',dextera_revisore:'Questo account non è un docente revisore.',
 dextera_valore:'Scrivi il valore giusto.',dextera_dato:'Dato sconosciuto.',dextera_troppe:'Hai troppe proposte in attesa.'};
// posso segnare questo dato? senza account sempre (resta nel browser); con l'account solo nelle mie aree
const puo=x=>!ON||ON.ruolo==='admin'||(ON.aree||[]).includes(x.voce.tipo);
const giorno=s=>{const d=new Date(s);return isNaN(d)?'':d.toLocaleDateString('it',{day:'numeric',month:'short',year:'numeric'});};
function srvHtml(id){
 if(!ON)return '';
 if(PEND[id])return `<span class="s-wait">⏳ Da inviare${PEND[id]!==1?': '+esc(PEND[id]):''}</span>`;
 const r=SRV[id];if(!r)return '';
 if(r.stato==='proposta')return `<span class="s-wait">Inviata all'autore il ${giorno(r.aggiornato_il)}: in attesa</span>`;
 if(r.stato==='accettata')return `<span class="s-ok">✓ Accettata il ${giorno(r.deciso_il)}${r.nota_admin?': '+esc(r.nota_admin):''}</span>`;
 if(r.stato==='respinta')return `<span class="s-no">Non accettata${r.nota_admin?': '+esc(r.nota_admin):''}</span>`;
 if(r.stato==='annullata')return '<span class="mut">Accettata e poi annullata dall\'autore</span>';
 return '';
}
// correzione già accettata e in vigore nell'app (anche di un altro docente), prima che entri in testi/
function pubHtml(x){
 const c=corrList().filter(c=>c.dato===x.id).pop();if(!c)return '';
 if(c.esito==='corretto')return `<p class="pub small">✓ Nell'app vale già la correzione accettata il ${giorno(c.t)}: <b>${esc(testo(c.finale))}</b></p>`;
 if(c.esito==='verificato')return `<p class="pub small">✓ Verificato da un docente il ${giorno(c.t)}</p>`;
 return `<p class="pub small">⚠️ Segnalato da un docente il ${giorno(c.t)}: nell'app è tolto dalle lezioni finché non è corretto</p>`;
}
// valore proposto: gli elenchi si dividono a «|»; nelle risposte scritte dei quesiti i numeri restano numeri
function valoreDi(x,c){
 if(!x.lista)return c.trim();
 let l=c.split('|').map(t=>t.trim()).filter(Boolean);
 if(x.campo==='scritta')l=l.map(t=>/^[-+]?\d+([.,]\d+)?$/.test(t)?Number(t.replace(',','.')):t);
 return l;
}
const tmr={};
function invia(id,ms){
 if(!ON)return;
 const x=DATI.find(d=>d.id===id);if(!x||!puo(x))return;
 PEND[id]=1;salvaCoda();aggiorna(id);
 clearTimeout(tmr[id]);tmr[id]=setTimeout(()=>manda(id),ms);
}
async function manda(id){
 if(!SB||!ON)return;
 const x=DATI.find(d=>d.id===id),r=R.esiti[id]||{};
 try{
  let res;
  if(!r.e)res=await SB.rpc('dextera_rev_ritira',{p_dato:id});
  else{
   const c=(r.c||'').trim(),az=r.e==='giusto'?'verificato':c?'correzione':'sbagliato';
   res=await SB.rpc('dextera_rev_invia',{p_dato:id,p_azione:az,p_prima:x.raw,p_valore:az==='correzione'?valoreDi(x,c):null,p_nota:(r.n||'').trim()||null});
  }
  if(res.error)throw res.error;
  if(r.e)SRV[id]=res.data;else delete SRV[id];
  delete PEND[id];
 }catch(e){
  const m=e&&HINT[e.hint]||(/fetch|network|load failed/i.test(e?.message||'')?'manca la rete, riprovo':e?.message||'errore');
  PEND[id]=m;
  if(e&&HINT[e.hint])delete PEND[id];   // errore definitivo: non si riprova
  if(e&&HINT[e.hint])$('online-msg').textContent=HINT[e.hint];
 }
 salvaCoda();aggiorna(id);
}
async function svuota(){for(const id of Object.keys(PEND))await manda(id);}
function aggiorna(id){const row=document.querySelector(`.dato[data-id="${CSS.escape(id)}"] .srv`);if(row){const x=DATI.find(d=>d.id===id);row.innerHTML=x&&!puo(x)?'':srvHtml(id);}}
function onlineHtml(msg){
 const b=$('online');
 if(ON)b.innerHTML=`<p><b>Sei collegato come ${esc(ON.nome||USER?.email||'')}</b> · ${ON.ruolo==='admin'?'amministratore: puoi segnare tutti i dati':'docente revisore'}${ON.ruolo!=='admin'?`<br><span class="small">Le tue aree: ${(ON.aree||[]).length?ON.aree.map(t=>esc(NOMI_T[t]||t)).join(', '):'<b>nessuna ancora</b> (chiedi all\'autore di assegnartele)'}</span>`:''}</p>
  <p class="small">Ogni dato che segni va subito all'autore, che lo accetta o no; quando lo accetta vale nell'app. Gli altri dati puoi solo leggerli.</p>
  <p class="small" id="online-msg" role="status">${esc(msg||'')}</p>
  <div class="row"><button class="btn" id="out">Esci</button></div>`;
 else if(USER)b.innerHTML=`<p>Sei collegato come ${esc(USER.email||'')}, ma questo account non è un docente revisore: le risposte restano in questo browser, come senza account.</p>
  <p class="small" id="online-msg" role="status">${esc(msg||'')}</p><div class="row"><button class="btn" id="out">Esci</button></div>`;
 else b.innerHTML=`<p><b>Sei un docente con un account?</b> Accedi: le tue segnature arrivano direttamente all'autore, senza file da mandare.</p>
  <form class="row" id="acc"><label class="f">Email<input type="email" name="email" autocomplete="username" required></label>
   <label class="f">Password<input type="password" name="pw" autocomplete="current-password" required></label>
   <button class="btn acc">Accedi</button></form>
  <p class="small" id="online-msg" role="status">${esc(msg||'')}</p>
  <p class="small mut">Entri con Google? Accedi dall'app in questo browser (<a href="../">apri l'app</a>) e poi ricarica questa pagina.</p>`;
}
function libreria(){
 if(window.supabase)return Promise.resolve();
 return new Promise((ok,ko)=>{const sc=document.createElement('script');sc.src='../vendor/supabase.js';sc.onload=ok;sc.onerror=()=>ko(new Error('libreria non caricata'));document.head.appendChild(sc);});
}
async function client(){
 await libreria();
 SB??=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{storageKey:'dextera-auth',persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,flowType:'pkce'}});
 return SB;
}
// all'avvio: se in questo browser c'è già la sessione dell'app, si entra da soli
async function avviaOnline(){
 if(!SUPABASE_URL||!SUPABASE_KEY){$('online').hidden=true;return;}
 let c=null;try{c=localStorage.getItem('dextera-auth');}catch(e){}
 if(!c){onlineHtml();return;}
 try{await client();const {data}=await SB.auth.getSession();USER=data.session?.user||null;}catch(e){USER=null;}
 await ruolo();
}
async function ruolo(msg){
 ON=null;
 if(USER){
  const {data,error}=await SB.rpc('dextera_staff');
  if(!error&&data&&(data.ruolo==='revisore'||data.ruolo==='admin'))ON=data;
  if(ON){
   const m=await SB.rpc('dextera_rev_mie');
   if(!m.error){SRV={};for(const r of [...m.data].reverse())SRV[r.dato]=r;
    // le segnature fatte da un altro dispositivo tornano qui (le proposte aperte e decise sono quelle del server)
    for(const [id,r] of Object.entries(SRV))if(!PEND[id]&&r.stato!=='annullata')
     R.esiti[id]={...R.esiti[id],e:r.azione==='verificato'?'giusto':'sbagliato',c:r.azione==='correzione'?testo(r.valore):'',n:r.nota||'',t:(r.aggiornato_il||'').slice(0,10)};
    salva();}
   await svuota();
  }
 }
 onlineHtml(msg);
 if(VOCI.length)disegna();
}
$('online').addEventListener('submit',async e=>{
 e.preventDefault();const f=e.target,m=$('online-msg');m.textContent='Accesso…';
 try{
  await client();
  const {data,error}=await SB.auth.signInWithPassword({email:f.email.value.trim(),password:f.pw.value,options:{captchaToken:await captcha()}});
  if(error)throw error;
  USER=data.user;await ruolo();
 }catch(err){$('online-msg').textContent=/Invalid login/.test(err.message)?'Email o password sbagliate.':/not confirmed/i.test(err.message)?'Conferma prima l\'email.':'Accesso non riuscito: '+err.message;}
});
$('online').addEventListener('click',async e=>{
 if(e.target.id!=='out')return;
 if(!confirm('Esci da questo account? Uscirai anche dall\'app in questo browser.'))return;
 try{await SB.auth.signOut();}catch(err){}
 USER=null;ON=null;SRV={};onlineHtml();disegna();
});
addEventListener('online',()=>{if(ON)svuota();});

// correzioni accettate in vigore nell'app (si mostrano sotto il dato)
refreshCorr().then(c=>{if(c&&VOCI.length)disegna();});
avviaOnline();
carica().then(()=>{$('nome').value=R.nome||'';opzioni();disegna();})
 .catch(e=>{$('lista').innerHTML=`<p>Non riesco a caricare i dati: ${esc(e.message)}. Apri la pagina dal sito dell'app, con la connessione.</p>`;});
