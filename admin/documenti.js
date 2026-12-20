/* Documenti e attestati (file supabase/migrations/20261216090000_dextera_documenti.sql), per amministratori e segreteria.
   - «📄 Documenti»: Da controllare (documenti ricevuti da approvare o rifiutare), Mancanti (documenti richiesti dalle offerte e non ancora
     approvati, scaduti o in scadenza, con email e telefono e CSV), Tipi (cosa serve per ogni offerta, con la validità) e Impostazioni
     (archivio predefinito: Supabase Storage oppure Google Drive come link; firmatario degli attestati).
   - «🏅 Attestati»: proposte (iscritti alle offerte con un percorso, con il completamento calcolato sul file del percorso e il saldo delle
     rate) ed emessi (PDF, revoca, pagina di verifica). v0.234.0 (Corso Standard ABA fase 10, file 20270215090000_dextera_visti.sql): nelle
     proposte anche la frequenza («Leggi e guarda» visti sui satelliti già aperti dal calendario della classe, js/frequenza.js) e chi ha la
     soglia di regole → frequenza.soglia (80%); senza quel file la colonna dice che manca.
   - Nella scheda di una persona (Utenti) il riquadro «Documenti e attestati»: documenti richiesti, caricati (Storage o link), attestati.
   I file dello Storage stanno nel contenitore privato `dextera-documenti` (percorso <persona>/<id a caso>.<est>): li legge e li scrive solo
   chi ha la regola (segreteria e amministratori con la verifica in due passaggi). Tutto il testo passa da esc(). */
import {scaricaAttestato,verificaUrl} from '../js/attestato.js';
import {scarica} from '../js/ricevuta.js';
import {inCestino} from './archivio.js'; // v0.204.0
import {frequenza,soglia,passa,apreLezione,art} from '../js/frequenza.js'; // v0.234.0
import {applyRegole} from '../js/regole.js';
export const SQL_DOC='supabase/migrations/20261216090000_dextera_documenti.sql';
const BUCKET='dextera-documenti',MAXB=5*1024*1024,EXT={'application/pdf':'pdf','image/jpeg':'jpg','image/png':'png','image/webp':'webp'};
let H=null; // {V, $, esc, day, dt, status, say, errText, render, loadUser}
export const initDoc=h=>{H=h;};
const missing=e=>/PGRST202|Could not find the function|schema cache/i.test(((e&&e.message)||'')+' '+((e&&e.code)||''));
const HINT={dextera_doc_nome:'Scrivi il nome del tipo di documento.',dextera_doc_validita:'Validità da 1 a 120 mesi.',dextera_doc_tipo:'Dati non validi.',
 dextera_doc_titolo:'Scrivi il titolo del documento.',dextera_doc_file:'Il file non è arrivato nello Storage: riprova.',dextera_doc_link:'Il link deve cominciare con https://',
 dextera_documento:'Dati non validi.',dextera_stato:'Stato non valido.',dextera_trovata:'Non esiste più.',dextera_att_titolo:'Scrivi il titolo dell\'attestato.',
 dextera_att_ore:'Ore non valide.',dextera_data:'Data non valida (non può essere nel futuro).',dextera_att_doppio:'Per questa iscrizione c\'è già un attestato valido: per rifarlo revoca quello di prima.',
 dextera_attestato:'Dati non validi.',dextera_motivo:'Scrivi il motivo.'};
const err=e=>e&&HINT[e.hint]?HINT[e.hint]:missing(e)?'Sul server manca il file '+SQL_DOC+': l\'autore deve applicarlo dallo SQL Editor di Supabase (dopo aver pubblicato l\'app).':H.errText(e);
const e_=s=>H.esc(s);
const oggi=()=>new Date().toLocaleDateString('sv',{timeZone:'Europe/Rome'});
const nomeP=x=>[x.nome,x.cognome].filter(Boolean).join(' ')||x.intestatario||x.persona||x.email||'(senza nome)';
const focusEl=sel=>{const e=document.querySelector(sel);if(e)e.focus();};
const D=()=>H.V.doc||(H.V.doc={vista:'ctrl',home:null,err:'',missing:false,tipo:null});
const A=()=>H.V.att||(H.V.att={data:null,filt:{offerta:'',q:''},err:'',missing:false,form:null,info:{},fq:null,soloFq:false});
const STATO={ricevuto:'📥 Da controllare',approvato:'✅ Approvato',rifiutato:'✖️ Rifiutato'};
const RICH={mancante:'❌ Manca',ricevuto:'📥 Da controllare',approvato:'✅ Approvato',rifiutato:'✖️ Rifiutato, da rifare',scaduto:'⌛ Scaduto',in_scadenza:'⏳ In scadenza'};
const kb=n=>n>=1048576?(n/1048576).toLocaleString('it-IT',{maximumFractionDigits:1})+' MB':Math.max(1,Math.round(n/1024))+' kB';

/* ---------- dati ---------- */
export async function loadDoc(){
 const V=H.V,s=D();
 const {data,error}=await V.sb.rpc('dextera_admin_documenti_home');
 if(error){s.err=err(error);s.missing=missing(error);s.home={tipi:[],da_controllare:[],mancanti:[],da_cancellare:[],conf:{},offerte:[]};H.render();return;}
 s.err='';s.missing=false;s.home=data;H.render();
 pulisci(data.da_cancellare);
}
// file tolti (anche da account cancellati): si tolgono dallo Storage con l'API e si conferma al server
async function pulisci(paths){
 if(!paths||!paths.length||!H.V.sb.storage)return;
 try{const {error}=await H.V.sb.storage.from(BUCKET).remove(paths);if(error)return;await H.V.sb.rpc('dextera_admin_doc_cancellati',{p_percorsi:paths});}catch(e){}
}
export async function loadAtt(){
 const V=H.V,s=A();
 const {data,error}=await V.sb.rpc('dextera_admin_attestati',{p:{offerta:s.filt.offerta||null,q:s.filt.q||null}});
 if(error){s.err=err(error);s.missing=missing(error);s.data={proposte:[],emessi:[],conf:{}};H.render();return;}
 s.err='';s.missing=false;s.data=data;H.render();
 const ps=[...new Set(data.proposte.map(x=>x.percorso).filter(Boolean))].filter(p=>!s.info[p]);
 if(ps.length){await Promise.all(ps.map(async p=>{s.info[p]=await percorsoInfo(p);}));H.render();}
 if(!s.fq&&data.proposte.some(x=>Array.isArray(x.visti))){s.fq=await freqInfo();H.render();}
 // v0.272.0: regole dell'offerta o della classe di ogni persona (file 20270303090000_dextera_sblocco_offerta.sql); senza il file s.rg resta {}
 const ids=[...new Set(data.proposte.map(x=>x.user_id).filter(Boolean))];
 if(ids.length){try{const r=await V.sb.rpc('dextera_admin_regole_corso',{p_utenti:ids});if(!r.error&&r.data){s.rg=r.data;H.render();}}catch(e){}}
}
/* v0.234.0: per la frequenza: satelliti di content/mappa.json con «lezione» e sistema, quali hanno «Leggi e guarda» (campo leggi dei file dei
   quesiti dei corsi a quiz) e le regole (content/regole.json con quelle pubblicate dal gestionale). Le schede cambiate in Struttura non contano qui. */
let FQ=null;
function freqInfo(){
 if(FQ)return FQ;
 FQ=(async()=>{const get=async u=>{try{const r=await fetch('../content/'+u,{cache:'no-cache'});return r.ok?await r.json():null;}catch(e){return null;}};
  const m=await get('mappa.json'),R=await get('regole.json')||{},sat={},files=new Set();
  for(const co of m?.corsi||[]){if(co.quiz)files.add(co.quiz);for(const p of co.pianeti||[])for(const x of p.satelliti||[])sat[x.id]={lezione:+x.lezione||0,corso:co.id,leggi:!!(x.leggi?.sezioni||[]).length};}
  for(const f of files){const q=await get(f);for(const [id,L] of Object.entries(q?.leggi||{}))if(sat[id]&&(L?.sezioni||[]).length)sat[id].leggi=true;}
  try{const {data}=await H.V.sb.rpc('dextera_regole');if(data&&data.regole)applyRegole(R,data);}catch(e){}
  return {sat,R};})();
 return FQ;
}
/**
 * Frequenza di una proposta d'attestato (v0.234.0). Dalla v0.272.0, se l'offerta o la classe della persona non chiede la frequenza
 * (s.rg da dextera_admin_regole_corso), {non:true, ok:true}: la colonna dice «Non richiesta» e la proposta passa il filtro.
 * @param {Object} x proposta di dextera_admin_attestati (user_id, percorso, visti, lezioni, docente, sbloccati)
 * @returns {Object|null} risultato di frequenza() con ok, {non:true, ok:true}, oppure null senza dati
 */
function freqDi(x){
 const s=A(),F=s.fq;if(!F||!Array.isArray(x.visti))return null;
 if(s.rg?.[x.user_id]?.[x.percorso]?.frequenza===false)return {non:true,ok:true,pct:null,visti:0,aperti:0,tutti:0};
 const pub=(s.data.satelliti||{})[x.percorso]||[],ids=pub.length?pub:(s.info[x.percorso]?.sats||[]);
 const pag=new Set((s.data.a_pagamento||{})[x.percorso]||[]),sb=new Set(x.sbloccati||[]);
 const g=+F.R?.calendario?.passo1_giorni,giorni=Number.isFinite(g)&&g>=0?g:2;
 const L=ids.map(id=>[id,F.sat[id]]).filter(([,i])=>i&&i.leggi&&!(pag.has(i.corso)&&!sb.has(i.corso)))
  .map(([id,i])=>({id,apre:apreLezione(i.lezione,x.lezioni,x.docente,giorni)}));
 if(!L.length)return null;
 const f=frequenza(L,new Set(x.visti));return {...f,ok:passa(f,F.R)};
}
// satelliti e pianeti (esami) del file del percorso, per il completamento
const PF={};
async function percorsoInfo(pid){
 if(PF[pid])return PF[pid];
 PF[pid]=(async()=>{try{
  const idx=await (await fetch('../content/index.json',{cache:'no-cache'})).json(),p=(idx.percorsi||[]).find(x=>x.id===pid);
  const pf=p&&p.file?await (await fetch('../content/'+p.file,{cache:'no-cache'})).json():null,n=pf?.nodi||[];
  return {sats:n.filter(x=>x.tipo==='satellite').map(x=>x.id),pls:n.filter(x=>x.tipo==='pianeta').map(x=>x.id)};
 }catch(e){return {sats:[],pls:[]};}})();
 return PF[pid];
}
function compl(x){
 const inf=A().info[x.percorso];if(!inf||!(inf.sats.length+inf.pls.length))return null;
 const acc=new Set((x.nodi||[]).filter(([id,st,p])=>st==='acceso'&&(p===x.percorso||p==='base')).map(n=>n[0]));
 const s=inf.sats.filter(i=>acc.has(i)).length,e=inf.pls.filter(i=>acc.has(i)).length;
 return {s,e,S:inf.sats.length,E:inf.pls.length,pct:Math.round((s+e)/(inf.sats.length+inf.pls.length)*100)};
}
export async function loadUserDoc(id){
 const V=H.V;V.docU={id,d:null};
 const {data,error}=await V.sb.rpc('dextera_admin_documenti',{p_user:id});
 if(V.sel!==id)return;
 V.docU=error?{id,missing:missing(error),err:err(error)}:{id,d:data,add:V.docU.add||null};
 if(V.tab==='utenti'&&V.det)H.render();
}

/* ---------- Documenti ---------- */
const VISTE=[['ctrl','Da controllare'],['manc','Mancanti'],['tipi','Tipi'],['conf','Impostazioni']];
export function docHtml(){
 const s=D(),h=s.home;
 if(!h)return '<div class="box"><h2>Documenti</h2><p class="mut">Carico…</p></div>';
 if(s.missing)return `<div class="box"><h2>Documenti</h2><p class="msg err">${e_(s.err)}</p></div>`;
 const cnt={ctrl:h.da_controllare.length,manc:h.mancanti.length};
 return `<div class="box"><h2>Documenti</h2>
  <p class="small mut">I documenti li carica la segreteria (lo studente te li può mandare per email: nell'app trova l'indirizzo e cosa manca). Ogni tipo di documento dice per quali offerte serve.</p>
  <div class="seg tabs" role="group" aria-label="Vista">${VISTE.map(([k,t])=>`<button type="button" data-a="dcvista" data-v="${k}" aria-pressed="${s.vista===k}">${t}${cnt[k]?` <span class="pill" aria-label="${cnt[k]} ${k==='ctrl'?'da controllare':'mancanti'}">${cnt[k]}</span>`:''}</button>`).join('')}</div>
  ${s.err?`<p class="msg err" role="alert">${e_(s.err)}</p>`:''}</div>
  ${s.vista==='manc'?mancHtml():s.vista==='tipi'?tipiHtml():s.vista==='conf'?confHtml():ctrlHtml()}`;
}
const fileBtn=d=>d.archivio==='drive'?`<a class="btn mini" href="${e_(d.link)}" target="_blank" rel="noopener noreferrer">🔗 Apri su Drive</a>`
 :`<button class="btn mini" data-a="dcfile" data-id="${e_(d.id)}" data-v="${e_(d.percorso)}" data-n="${e_(d.nome_file||'')}">📄 Apri il file</button>`;
function ctrlHtml(){
 const l=D().home.da_controllare;
 return `<div class="box"><h3>Da controllare</h3>
  ${l.length?`<ul class="mlist">${l.map(d=>`<li class="row sp"><span><b>${e_(d.intestatario||d.persona)}</b> · ${e_(d.titolo)}${d.tipo&&d.tipo!==d.titolo?' ('+e_(d.tipo)+')':''}<br>
   <span class="small mut">Caricato il ${H.day(d.caricato_il)}${d.caricato_da?' da '+e_(d.caricato_da):''} · ${d.archivio==='drive'?'Google Drive':'Storage'+(d.dimensione?', '+kb(d.dimensione):'')}</span></span>
   <span class="row">${fileBtn(d)}<button class="btn mini acc" data-a="dcok" data-id="${e_(d.id)}">✅ Approva</button><button class="btn mini bad" data-a="dcno" data-id="${e_(d.id)}">Rifiuta…</button>
   <button class="btn mini" data-a="dcuser" data-id="${e_(d.user_id)}">👤 Scheda</button></span></li>`).join('')}</ul>`:'<p class="mut">Niente da controllare. 🎉</p>'}</div>`;
}
function mancHtml(){
 const l=D().home.mancanti;
 return `<div class="box"><h3>Documenti mancanti</h3><p class="small mut">Per chi ha un'iscrizione aperta: documenti che mancano, rifiutati, scaduti o che scadono entro 30 giorni. Lo studente vede l'elenco nell'app e riceve un promemoria quando un documento sta per scadere.</p>
  <div class="row"><button class="btn" data-a="dcmcsv"${l.length?'':' disabled'}>⬇️ Esporta CSV</button></div>
  ${l.length?`<div class="tw"><table><thead><tr><th scope="col">Persona</th><th scope="col">Contatti</th><th scope="col">Documento</th><th scope="col">Stato</th></tr></thead><tbody>
   ${l.map(x=>`<tr><th scope="row"><button class="lnk" data-a="dcuser" data-id="${e_(x.user_id)}">${e_(nomeP(x))}</button></th><td class="small">${e_(x.email||'')}${x.telefono?'<br>'+e_(x.telefono):''}</td>
    <td>${e_(x.documento)}</td><td>${e_(RICH[x.stato]||x.stato)}${x.valido_fino?' · fino al '+H.day(x.valido_fino):''}</td></tr>`).join('')}</tbody></table></div>`:'<p class="mut">Nessun documento mancante. 🎉</p>'}</div>`;
}
function tipiHtml(){
 const s=D(),l=s.home.tipi;
 return `<div class="cols"><div class="box"><h3>Tipi di documento</h3><p class="small mut">Per esempio «Certificato medico» (valido 12 mesi) per l'offerta MCB: chi è iscritto lo vede tra i documenti da consegnare.</p>
  <div class="row"><button class="btn acc" data-a="dctnew">＋ Nuovo tipo</button></div>
  ${l.length?`<ul class="list">${l.filter(t=>!inCestino('doc_tipo',t.id)).map(t=>`<li><button data-a="dctedit" data-id="${e_(t.id)}" aria-current="${!!(s.tipo&&s.tipo.id===t.id)}"><span><b>${e_(t.nome)}</b>${t.archiviato?' · archiviato':''}<br>
   <span class="small mut">${t.validita_mesi?'Valido '+t.validita_mesi+' mesi':'Senza scadenza'} · ${t.offerte_nomi.length?e_(t.offerte_nomi.join(', ')):'nessuna offerta'}</span></span></button></li>`).join('')}</ul>`:'<p class="mut">Nessun tipo.</p>'}
 </div><div>${s.tipo?tipoForm(s.tipo):''}</div></div>`;
}
function tipoForm(t){
 const offs=D().home.offerte||[];
 return `<form class="box" id="dctform" aria-labelledby="dct-t"><h3 id="dct-t">${t.id?'Modifica il tipo':'Nuovo tipo di documento'}</h3>
  <div class="fgrid"><label class="f">Nome<input type="text" name="nome" maxlength="80" required value="${e_(t.nome||'')}" placeholder="Certificato medico"></label>
  <label class="f">Validità in mesi (vuoto = senza scadenza)<input type="number" name="validita_mesi" min="1" max="120" value="${e_(t.validita_mesi||'')}"></label></div>
  <label class="f">Cosa serve (lo legge lo studente)<textarea name="descrizione" maxlength="500" rows="2">${e_(t.descrizione||'')}</textarea></label>
  <fieldset class="inset"><legend class="small"><b>Serve per le offerte</b></legend>
   ${offs.length?offs.map(o=>`<label class="ck"><input type="checkbox" name="off" value="${e_(o.id)}"${(t.offerte||[]).includes(o.id)?' checked':''}> ${e_(o.nome+(o.anno?' '+o.anno:''))}${o.archiviata?' (archiviata)':''}</label>`).join(''):'<p class="small mut">Nessuna offerta: creale in Iscrizioni → Offerte.</p>'}</fieldset>
  ${t.id?`<label class="ck"><input type="checkbox" name="archiviato"${t.archiviato?' checked':''}> Archiviato (non si chiede più)</label>`:''}
  <div class="row"><button class="btn acc">Salva il tipo</button><button type="button" class="btn" data-a="dctcancel">Annulla</button></div></form>`;
}
function confHtml(){
 const c=D().home.conf||{};
 return `<form class="box" id="dcconf" aria-labelledby="dcc-t"><h3 id="dcc-t">Impostazioni dei documenti e degli attestati</h3>
  <fieldset class="inset"><legend class="small"><b>Dove si salvano i documenti nuovi</b></legend>
   <label class="ck"><input type="radio" name="archivio" value="storage"${c.archivio!=='drive'?' checked':''}> In Dextera (Supabase Storage, privato: PDF e foto fino a 5 MB)</label>
   <label class="ck"><input type="radio" name="archivio" value="drive"${c.archivio==='drive'?' checked':''}> Su Google Drive della scuola (qui solo il link)</label>
   <p class="small mut">È la scelta proposta: ogni volta che carichi un documento puoi usare l'altra.</p></fieldset>
  <label class="f">Cartella di Google Drive (facoltativa: un link per aprirla in fretta)<input type="url" name="drive_cartella" maxlength="500" value="${e_(c.drive_cartella||'')}" placeholder="https://drive.google.com/drive/folders/…"></label>
  ${c.drive_cartella?`<p><a href="${e_(c.drive_cartella)}" target="_blank" rel="noopener noreferrer">📂 Apri la cartella di Drive</a></p>`:''}
  <div class="fgrid"><label class="f">Chi firma gli attestati<input type="text" name="firmatario" maxlength="100" value="${e_(c.firmatario||'')}" placeholder="Maria Rossi"></label>
  <label class="f">Ruolo di chi firma<input type="text" name="firmatario_ruolo" maxlength="100" value="${e_(c.firmatario_ruolo||'')}" placeholder="Direttrice"></label></div>
  <p class="small mut">Email per i documenti degli studenti: ${c.email?'<b>'+e_(c.email)+'</b>':'non impostata'} (si cambia in Iscrizioni → Ricevute, con l'intestazione della scuola).</p>
  <div class="row"><button class="btn acc">Salva le impostazioni</button></div></form>`;
}

/* ---------- Attestati ---------- */
export function attHtml(){
 const s=A(),d=s.data,V=H.V;
 if(!d)return '<div class="box"><h2>Attestati</h2><p class="mut">Carico…</p></div>';
 if(s.missing)return `<div class="box"><h2>Attestati</h2><p class="msg err">${e_(s.err)}</p></div>`;
 const offs=(D().home?.offerte)||[...new Map(d.proposte.map(x=>[x.offerta_id,{id:x.offerta_id,nome:x.offerta,anno:x.anno}])).values()];
 const pr=d.proposte.map(x=>({...x,c:compl(x),f:freqDi(x)})).filter(x=>!s.soloFq||x.f?.ok)
  .sort((a,b)=>(!!a.attestato-!!b.attestato)||(!!b.f?.ok-!!a.f?.ok)||((b.c?.pct??-1)-(a.c?.pct??-1)));
 const sg=Math.round(soglia(s.fq?.R)*100),conFq=d.proposte.some(x=>Array.isArray(x.visti)),nOk=d.proposte.filter(x=>freqDi(x)?.ok&&!x.attestato).length;
 const fqCell=x=>!conFq?'<span class="small mut">Manca il file SQL della frequenza</span>':!s.fq?'<span class="mut">…</span>':!x.f?'<span class="small mut">—</span>':x.f.non?'<span class="small">Non richiesta</span><br><span class="small mut">offerta o classe senza frequenza</span>'
  :`${x.f.ok?'✅ <b>'+x.f.pct+'%</b>':x.f.pct===null?'<span class="mut">non ancora iniziata</span>':x.f.pct+'%'}<br><span class="small mut">${x.f.visti}/${x.f.aperti} «Leggi e guarda»${x.f.tutti>x.f.aperti?' (di '+x.f.tutti+')':''}</span>`;
 return `<div class="box"><h2>Attestati</h2>
  <p class="small mut">Il gestionale propone chi ha finito il percorso della sua offerta; tu controlli ed emetti. Ogni attestato ha un codice e un QR per la verifica pubblica, senza account.</p>
  <form id="dcafilt" class="ufilt" role="search" aria-label="Filtra gli attestati"><label class="f">Cerca (nome, codice)<input type="search" name="q" maxlength="100" value="${e_(s.filt.q)}" autocomplete="off"></label>
   <label class="f">Offerta<select name="offerta"><option value="">Tutte</option>${offs.map(o=>`<option value="${e_(o.id)}"${s.filt.offerta===o.id?' selected':''}>${e_(o.nome+(o.anno?' '+o.anno:''))}</option>`).join('')}</select></label>
   <div class="row"><button class="btn acc">Filtra</button></div></form>
  ${s.err?`<p class="msg err" role="alert">${e_(s.err)}</p>`:''}</div>
  ${s.form?attForm(s.form):''}
  <div class="box"><h3>Proposte</h3><p class="small mut">Iscrizioni attive o concluse alle offerte con un percorso. «Finito» = tutti i satelliti accesi e tutti gli esami dei pianeti superati. «Frequenza» = «Leggi e guarda» letti sui satelliti già aperti dal calendario della classe (senza i sistemi a pagamento non comprati): con almeno ${art(sg)}${sg}% si propone l'attestato di frequenza.</p>
  ${conFq?`<div class="row"><button type="button" class="btn mini" data-a="dcafq" aria-pressed="${s.soloFq}">${s.soloFq?'✓ ':''}Solo chi ha almeno ${art(sg)}${sg}% di frequenza</button><span class="small mut">${nOk} ${nOk===1?'persona':'persone'} con la frequenza e senza attestato</span></div>`:''}
  ${pr.length?`<div class="tw"><table><thead><tr><th scope="col">Persona</th><th scope="col">Offerta</th><th scope="col">Percorso</th><th scope="col">Frequenza</th><th scope="col">Rate</th><th scope="col"><span class="sr">Azioni</span></th></tr></thead><tbody>
   ${pr.map(x=>`<tr><th scope="row">${e_(x.intestatario||x.persona)}</th><td>${e_(x.offerta+(x.anno?' '+x.anno:''))}</td>
    <td>${x.c?`${x.c.pct===100?'🏁 <b>Finito</b>':x.c.pct+'%'}<br><span class="small mut">${x.c.s}/${x.c.S} satelliti · ${x.c.e}/${x.c.E} esami</span>`:'<span class="mut">…</span>'}</td>
    <td>${fqCell(x)}</td><td>${x.saldo?'✅ Saldate':'⚠️ Da saldare'}</td>
    <td>${x.attestato?`<span class="small">Emesso: <b>${e_(x.attestato)}</b></span>`:`<button class="btn mini${x.c&&x.c.pct===100||x.f?.ok?' acc':''}" data-a="dcaprop" data-id="${e_(x.iscrizione_id)}">🏅 Emetti…</button>`}</td></tr>`).join('')}</tbody></table></div>`:s.soloFq?`<p class="mut">Nessuno ha ancora ${art(sg)}${sg}% di frequenza.</p>`:'<p class="mut">Nessuna iscrizione a offerte con un percorso.</p>'}</div>
  <div class="box"><h3>Emessi</h3>${attList(d.emessi,true)}</div>`;
}
function attList(l,conPersona){
 return l.length?`<ul class="mlist">${l.map(a=>`<li class="row sp"><span>${conPersona?'<b>'+e_(a.intestatario)+'</b> · ':''}${e_(a.titolo)}<br>
  <span class="small mut">Codice ${e_(a.codice)} · ${H.day(a.data)}${a.ore?' · '+e_(String(a.ore).replace('.',','))+' ore':''}${a.revocato_il?` · <b>⛔ revocato il ${H.day(a.revocato_il)}</b>${a.motivo?' ('+e_(a.motivo)+')':''}`:' · ✅ valido'}</span></span>
  <span class="row"><button class="btn mini" data-a="dcapdf" data-v="${e_(a.codice)}">📄 PDF</button><a class="btn mini" href="${e_(verificaUrl(a.codice))}" target="_blank" rel="noopener">🔎 Verifica</a>
  ${a.revocato_il?'':`<button class="btn mini bad" data-a="dcarev" data-id="${e_(a.id)}">Revoca…</button>`}</span></li>`).join('')}</ul>`:'<p class="mut small">Nessun attestato.</p>';
}
function attForm(f){
 return `<form class="box" id="dcaform" aria-labelledby="dcaf-t"><h3 id="dcaf-t">Emetti un attestato · ${e_(f.intestatario||'')}</h3>
  ${f.iscrizioni?`<label class="f">Iscrizione<select name="iscrizione_id"><option value="">Nessuna (attestato a mano)</option>${f.iscrizioni.map(i=>`<option value="${e_(i.id)}"${i.id===f.iscrizione_id?' selected':''}>${e_(i.offerta+(i.anno?' '+i.anno:''))}</option>`).join('')}</select></label>`:''}
  <label class="f">Titolo<input type="text" name="titolo" maxlength="160" required value="${e_(f.titolo||'')}"></label>
  <label class="f">Descrizione (facoltativa)<textarea name="descrizione" maxlength="1000" rows="2">${e_(f.descrizione||'')}</textarea></label>
  <div class="fgrid"><label class="f">Ore (facoltative)<input type="text" name="ore" inputmode="decimal" maxlength="8" value="${e_(f.ore||'')}"></label>
  <label class="f">Data<input type="date" name="data" max="${oggi()}" value="${e_(f.data||oggi())}"></label></div>
  ${f.saldo===false?'<p class="small">⚠️ Le rate di questa iscrizione non sono ancora tutte pagate.</p>':''}
  <p class="small mut">Nell'attestato: nome e cognome dai dati personali, intestazione della scuola (Iscrizioni → Ricevute) e chi firma (Documenti → Impostazioni). Lo studente riceve una notifica e lo scarica dall'app.</p>
  <div class="row"><button class="btn acc">🏅 Emetti l'attestato</button><button type="button" class="btn" data-a="dcacancel">Annulla</button></div></form>`;
}

/* ---------- riquadro nella scheda della persona ---------- */
export function userDocHtml(){
 const V=H.V,u=V.docU;
 if(!u||u.id!==V.sel||u.missing)return '';
 if(u.err)return `<h3>Documenti e attestati</h3><p class="msg err">${e_(u.err)}</p>`;
 if(!u.d)return '<h3>Documenti e attestati</h3><p class="mut">Carico…</p>';
 const d=u.d;
 return `<h3>Documenti e attestati</h3>
  ${d.richiesti.length?`<p class="small"><b>Richiesti dalle sue iscrizioni:</b> ${d.richiesti.map(r=>`${e_(r.nome)} ${e_(RICH[r.stato]||r.stato)}`).join(' · ')}</p>`:''}
  ${d.documenti.length?`<ul class="mlist">${d.documenti.map(x=>`<li class="row sp"><span><b>${e_(x.titolo)}</b>${x.tipo&&x.tipo!==x.titolo?' ('+e_(x.tipo)+')':''} · ${e_(STATO[x.stato])}${x.valido_fino?' · valido fino al '+H.day(x.valido_fino):''}<br>
   <span class="small mut">${x.archivio==='drive'?'Google Drive':'Storage'} · caricato il ${H.day(x.caricato_il)}${x.nota?' · nota: '+e_(x.nota):''}</span></span>
   <span class="row">${fileBtn(x)}${x.stato!=='approvato'?`<button class="btn mini acc" data-a="dcok" data-id="${e_(x.id)}">✅ Approva</button>`:''}${x.stato!=='rifiutato'?`<button class="btn mini" data-a="dcno" data-id="${e_(x.id)}">Rifiuta…</button>`:''}
   <button class="btn mini bad" data-a="dcdel" data-id="${e_(x.id)}" aria-label="Togli ${e_(x.titolo)}">Togli…</button></span></li>`).join('')}</ul>`:'<p class="small mut">Nessun documento.</p>'}
  ${u.add?addForm(u.add,d):'<div class="row"><button class="btn" data-a="dcadd">＋ Aggiungi un documento</button><button class="btn" data-a="dcaone">🏅 Emetti un attestato</button></div>'}
  ${V.att&&V.att.form&&V.att.form.user_id===V.sel&&V.tab==='utenti'?attForm(V.att.form):''}
  ${d.attestati.length?`<p class="small"><b>Attestati</b></p>${attList(d.attestati,false)}`:''}`;
}
function addForm(f,d){
 const drive=f.archivio==='drive';
 return `<form class="inset" id="dcform" aria-labelledby="dcform-t"><p id="dcform-t"><b>Aggiungi un documento</b></p>
  <div class="fgrid"><label class="f">Tipo<select name="tipo_id"><option value="">Altro</option>${d.tipi.map(t=>`<option value="${e_(t.id)}"${t.id===f.tipo_id?' selected':''}>${e_(t.nome)}</option>`).join('')}</select></label>
  <label class="f">Titolo<input type="text" name="titolo" maxlength="120" required value="${e_(f.titolo||'')}"></label></div>
  <fieldset class="inset"><legend class="small"><b>Dove sta il file</b></legend>
   <label class="ck"><input type="radio" name="archivio" value="storage"${drive?'':' checked'}> Carica in Dextera (PDF, JPEG, PNG, WebP fino a 5 MB)</label>
   <label class="ck"><input type="radio" name="archivio" value="drive"${drive?' checked':''}> Link a Google Drive</label></fieldset>
  ${drive?`<label class="f">Link del file su Drive<input type="url" name="link" maxlength="500" required value="${e_(f.link||'')}" placeholder="https://drive.google.com/file/d/…"></label>${d.conf.drive_cartella?`<p class="small"><a href="${e_(d.conf.drive_cartella)}" target="_blank" rel="noopener noreferrer">📂 Apri la cartella di Drive</a></p>`:''}`
   :'<label class="f">File<input type="file" name="file" accept="application/pdf,image/jpeg,image/png,image/webp" required></label>'}
  <div class="fgrid"><label class="f">Stato<select name="stato"><option value="ricevuto"${f.stato==='approvato'?'':' selected'}>Da controllare</option><option value="approvato"${f.stato==='approvato'?' selected':''}>Approvato</option></select></label>
  <label class="f">Valido fino al (vuoto = dalla validità del tipo)<input type="date" name="valido_fino" value="${e_(f.valido_fino||'')}"></label></div>
  <label class="f">Nota (facoltativa)<input type="text" name="nota" maxlength="500" value="${e_(f.nota||'')}"></label>
  <div class="row"><button class="btn acc"${f.busy?' disabled':''}>${f.busy?'Carico…':'Salva il documento'}</button><button type="button" class="btn" data-a="dcaddno">Annulla</button></div></form>`;
}

/* ---------- CSV ---------- */
const cell=v=>{const s=v==null?'':String(v);return /[;"\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
const csv=(name,rows)=>scarica(new Blob(['﻿'+rows.map(r=>r.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}),name);

/* ---------- eventi ---------- */
const keepAdd=()=>{const f=H.$('dcform'),u=H.V.docU;if(!f||!u||!u.add)return;
 Object.assign(u.add,{tipo_id:f.tipo_id.value,titolo:f.titolo.value,archivio:f.querySelector('[name=archivio]:checked')?.value||'storage',link:f.link?f.link.value:u.add.link,
  stato:f.stato.value,valido_fino:f.valido_fino.value,nota:f.nota.value});};
function docById(id){
 const V=H.V;return [...(D().home?.da_controllare||[]),...((V.docU&&V.docU.d&&V.docU.d.documenti)||[])].find(x=>x.id===id);
}
async function refreshAll(){const V=H.V;if(V.tab==='doc')await loadDoc();if(V.docU&&V.sel&&V.tab==='utenti')await loadUserDoc(V.sel);}
function openAttForm(base){
 const s=A();s.form={...base};H.render();focusEl('#dcaform input[name=titolo]');
}
const titoloDi=(off,anno)=>'Attestato di frequenza – '+off+(anno?' '+anno:'');
export function docInput(t){
 if(t.name==='archivio'&&t.form&&t.form.id==='dcform'){keepAdd();H.render();focusEl(`#dcform input[name=archivio][value=${t.value}]`);return true;}
 if(t.name==='tipo_id'&&t.form&&t.form.id==='dcform'){const u=H.V.docU,ti=u.d.tipi.find(x=>x.id===t.value),prev=u.d.tipi.find(x=>x.id===u.add.tipo_id);
  if(ti&&(!t.form.titolo.value||(prev&&t.form.titolo.value===prev.nome)))t.form.titolo.value=ti.nome;keepAdd();return true;}
 if(t.name==='iscrizione_id'&&t.form&&t.form.id==='dcaform'){const f=A().form,i=(f.iscrizioni||[]).find(x=>x.id===t.value);
  if(i&&(!t.form.titolo.value||t.form.titolo.value===f.titolo))t.form.titolo.value=titoloDi(i.offerta,i.anno);f.iscrizione_id=t.value;f.titolo=t.form.titolo.value;return true;}
 return false;
}
export async function docClick(a,b){
 const V=H.V,s=D();
 if(a==='dcvista'){s.vista=b.dataset.v;H.render();focusEl(`[data-a=dcvista][data-v=${s.vista}]`);return;}
 if(a==='dcuser'){V.tab='utenti';H.render();H.loadUser(b.dataset.id);return;}
 if(a==='dcfile'){
  const {data,error}=await V.sb.storage.from(BUCKET).download(b.dataset.v);
  if(error||!data){H.status('File non trovato nello Storage.',true);return;}
  scarica(data,b.dataset.n||b.dataset.v.split('/').pop());return;}
 if(a==='dcok'||a==='dcno'){
  const d=docById(b.dataset.id);if(!d)return;let nota=d.nota||null;
  if(a==='dcno'){nota=prompt('Perché il documento non va bene? Lo studente lo legge nella notifica (per esempio: «Manca il timbro del medico»).',d.nota||'');if(nota===null)return;}
  const {error}=await V.sb.rpc('dextera_admin_documento_salva',{p:{id:d.id,tipo_id:d.tipo_id,titolo:d.titolo,stato:a==='dcok'?'approvato':'rifiutato',nota:nota||null,valido_fino:a==='dcok'?null:d.valido_fino}});
  if(error){H.status(err(error),true);return;}
  H.say(a==='dcok'?'Documento approvato.':'Documento rifiutato: lo studente riceve una notifica.');await refreshAll();return;}
 if(a==='dcdel'){
  const d=docById(b.dataset.id);if(!d||!confirm('Togliere «'+d.titolo+'»?'+(d.archivio==='storage'?' Il file viene cancellato da Dextera.':' Il file su Drive resta: lo togli tu da Drive.')))return;
  const {data,error}=await V.sb.rpc('dextera_admin_documento_togli',{p_id:d.id});
  if(error){H.status(err(error),true);return;}
  if(data&&data.percorso)await pulisci([data.percorso]);
  H.say('Documento tolto.');await refreshAll();return;}
 if(a==='dcmcsv'){csv('dextera-documenti-mancanti-'+oggi()+'.csv',[['persona','nome','cognome','email','telefono','documento','stato','valido fino al'],
  ...s.home.mancanti.map(x=>[x.persona,x.nome,x.cognome,x.email,x.telefono,x.documento,(RICH[x.stato]||x.stato).replace(/^\S+\s/,''),x.valido_fino||''])]);H.say('CSV esportato.');return;}
 if(a==='dctnew'){s.tipo={offerte:[]};H.render();focusEl('#dctform input[name=nome]');return;}
 if(a==='dctedit'){s.tipo={...s.home.tipi.find(x=>x.id===b.dataset.id)};H.render();focusEl('#dctform input[name=nome]');return;}
 if(a==='dctcancel'){s.tipo=null;H.render();focusEl('[data-a=dctnew]');return;}
 if(a==='dcadd'){const c=V.docU.d.conf||{};V.docU.add={archivio:c.archivio||'storage',stato:'ricevuto'};H.render();focusEl('#dcform select[name=tipo_id]');return;}
 if(a==='dcaddno'){V.docU.add=null;H.render();focusEl('[data-a=dcadd]');return;}
 // attestati
 if(a==='dcaprop'){const x=A().data.proposte.find(p=>p.iscrizione_id===b.dataset.id);if(!x)return;
  openAttForm({user_id:x.user_id,iscrizione_id:x.iscrizione_id,intestatario:x.intestatario,titolo:titoloDi(x.offerta,x.anno),saldo:x.saldo});return;}
 if(a==='dcaone'){const d=V.docU.d,i=d.iscrizioni[0];
  openAttForm({user_id:V.sel,intestatario:d.intestatario,iscrizioni:d.iscrizioni,iscrizione_id:i?i.id:'',titolo:i?titoloDi(i.offerta,i.anno):''});return;}
 if(a==='dcacancel'){A().form=null;H.render();return;}
 if(a==='dcafq'){A().soloFq=!A().soloFq;H.render();focusEl('[data-a=dcafq]');return;}
 if(a==='dcapdf'){const all=[...(A().data?.emessi||[]),...((V.docU&&V.docU.d&&V.docU.d.attestati)||[])],x=all.find(z=>z.codice===b.dataset.v);if(x)scaricaAttestato(x);return;}
 if(a==='dcarev'){const m=prompt('Revocare l\'attestato? Non varrà più e la pagina di verifica lo dirà. Motivo (obbligatorio):','');if(m===null)return;
  if(!m.trim()){H.status(HINT.dextera_motivo,true);return;}
  const {error}=await V.sb.rpc('dextera_admin_attestato_revoca',{p_id:b.dataset.id,p_motivo:m.trim()});
  if(error){H.status(err(error),true);return;}
  H.say('Attestato revocato.');if(V.tab==='att')await loadAtt();else await refreshAll();return;}
}
export function docSubmit(f){
 const id=f.getAttribute('id');
 if(!['dctform','dcconf','dcform','dcaform','dcafilt'].includes(id))return false;
 const V=H.V,s=D();
 (async()=>{
  if(id==='dctform'){
   const p={id:s.tipo.id||null,nome:f.nome.value.trim(),descrizione:f.descrizione.value.trim(),validita_mesi:f.validita_mesi.value||null,
    offerte:[...f.querySelectorAll('input[name=off]:checked')].map(x=>x.value),archiviato:!!(f.archiviato&&f.archiviato.checked)};
   if(!p.nome){H.status(HINT.dextera_doc_nome,true);focusEl('#dctform input[name=nome]');return;}
   const {error}=await V.sb.rpc('dextera_admin_doc_tipo_salva',{p});
   if(error){H.status(err(error),true);return;}
   s.tipo=null;H.say('Tipo «'+p.nome+'» salvato.');await loadDoc();focusEl('[data-a=dctnew]');return;}
  if(id==='dcconf'){
   const p={archivio:f.querySelector('[name=archivio]:checked').value,drive_cartella:f.drive_cartella.value.trim()||null,firmatario:f.firmatario.value.trim()||null,firmatario_ruolo:f.firmatario_ruolo.value.trim()||null};
   const {data,error}=await V.sb.rpc('dextera_admin_documenti_conf_salva',{p});
   if(error){H.status(err(error),true);return;}
   s.home.conf=data;H.render();H.say('Impostazioni salvate.');return;}
  if(id==='dcform'){
   keepAdd();const u=V.docU,x=u.add;
   if(!x.titolo.trim()){H.status(HINT.dextera_doc_titolo,true);focusEl('#dcform input[name=titolo]');return;}
   const p={user_id:u.id,tipo_id:x.tipo_id||null,titolo:x.titolo.trim(),archivio:x.archivio,stato:x.stato,valido_fino:x.valido_fino||null,nota:x.nota.trim()||null};
   let path=null;
   if(x.archivio==='drive'){
    if(!/^https:\/\/\S+$/.test((x.link||'').trim())){H.status(HINT.dextera_doc_link,true);focusEl('#dcform input[name=link]');return;}
    p.link=x.link.trim();
   }else{
    const file=f.file.files[0];
    if(!file){H.status('Scegli il file.',true);focusEl('#dcform input[name=file]');return;}
    if(!EXT[file.type]){H.status('Formato non ammesso: PDF, JPEG, PNG o WebP.',true);return;}
    if(file.size>MAXB){H.status('File troppo grande: al massimo 5 MB ('+kb(file.size)+').',true);return;}
    path=u.id+'/'+crypto.randomUUID()+'.'+EXT[file.type];
    x.busy=true;H.render();
    const {error:ue}=await V.sb.storage.from(BUCKET).upload(path,file,{contentType:file.type,upsert:false});
    if(ue){x.busy=false;H.render();H.status('Caricamento non riuscito: '+(ue.message||'riprova.'),true);return;}
    Object.assign(p,{percorso:path,nome_file:file.name.slice(0,200),mime:file.type,dimensione:file.size});
   }
   const {error}=await V.sb.rpc('dextera_admin_documento_salva',{p});
   x.busy=false;
   if(error){if(path)await V.sb.storage.from(BUCKET).remove([path]).catch(()=>{});H.render();H.status(err(error),true);return;}
   u.add=null;H.say('Documento salvato.');await loadUserDoc(u.id);focusEl('[data-a=dcadd]');return;}
  if(id==='dcaform'){
   const fm=A().form;
   const p={user_id:fm.user_id,iscrizione_id:(f.iscrizione_id?f.iscrizione_id.value:fm.iscrizione_id)||null,titolo:f.titolo.value.trim(),descrizione:f.descrizione.value.trim()||null,
    ore:f.ore.value.trim()||null,data:f.data.value||null};
   if(!p.titolo){H.status(HINT.dextera_att_titolo,true);focusEl('#dcaform input[name=titolo]');return;}
   if(p.ore&&!/^\d+([.,]\d)?$/.test(p.ore)){H.status(HINT.dextera_att_ore+' Per esempio 120 o 120,5.',true);focusEl('#dcaform input[name=ore]');return;}
   if(!confirm('Emettere l\'attestato «'+p.titolo+'» per '+(fm.intestatario||'questa persona')+'? Lo studente riceve una notifica.'))return;
   const {data,error}=await V.sb.rpc('dextera_admin_attestato_emetti',{p});
   if(error){H.status(err(error),true);return;}
   A().form=null;H.say('Attestato emesso: codice '+data.codice+'.');
   if(V.tab==='att')await loadAtt();else await loadUserDoc(fm.user_id);
   focusEl(`[data-a=dcapdf][data-v="${data.codice}"]`);return;}
  if(id==='dcafilt'){const s2=A();s2.filt={q:f.q.value.trim(),offerta:f.offerta.value};await loadAtt();H.say((s2.data.proposte.length)+' proposte, '+s2.data.emessi.length+' attestati emessi.');focusEl('#dcafilt input');return;}
 })();
 return true;
}
