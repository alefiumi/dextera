/* 📅 Calendario delle lezioni dal vivo (v0.227.0, Corso Standard ABA fase 3; file supabase/migrations/20270210090000_dextera_calendario.sql).
   L'edizione di un corso è una classe: ogni classe ha fino a 20 lezioni (numero = campo «lezione» dei satelliti di content/mappa.json; nel
   Corso Standard ABA 1–10 Livello 1, 11–20 Livello 2). Per ogni lezione data e ora (ora italiana), durata, link della live, link della
   registrazione e da quando si vede, nota; «Apri in anticipo» (i satelliti della lezione si aprono prima, regola dell'app dalla fase 4);
   «Copia da un'altra classe» spostando le date; CSV. v0.233.0 (fase 9): lo usa chi ha il permesso «calendario» (super amministratore, ruoli a cui
   il super lo dà in «Ruoli e permessi»): le classi fra cui scegliere vengono da dextera_corso_permessi (tutte, quelle dell'ente o quelle del docente).
   Allo studente il link della live si mostra da 30 minuti prima alla fine, la registrazione dopo (dextera_mio_calendario, fase 4).
   Stato: V.cal {classi, open, dati, liv, err, edit, apri, copia, lez: numero → {nomi, livello}}. */
import {scarica} from '../js/ricevuta.js';
let H=null; // {V, esc, render, status, say, errText}
export const initCalendario=h=>{H=h;};
export const SQL_CAL='supabase/migrations/20270210090000_dextera_calendario.sql';
const TZ='Europe/Rome';
const missing=e=>/PGRST202|Could not find the function|schema cache/i.test(((e&&e.message)||'')+' '+((e&&e.code)||''));
const HINT={dextera_classe:'Scegli due classi diverse che esistono.',dextera_lezione_numero:'Il numero della lezione va da 1 a 20.',
 dextera_lezione_data:'Data, ora o durata non valide (durata da 15 a 480 minuti).',dextera_lezione_link:'I link devono cominciare con https://.',
 dextera_lezione:'Dati non validi: titolo fino a 120 caratteri, nota fino a 500.',dextera_superadmin:'Lo può fare solo il super amministratore.',
 dextera_permesso_corso:'Non hai il permesso «calendario» per questa classe (lo dà il super amministratore in «Ruoli e permessi»).'};
const err=e=>missing(e)?'Sul server manca il file '+SQL_CAL+': l\'autore deve applicarlo dallo SQL Editor (dopo aver pubblicato l\'app 0.227.0).':HINT[e?.hint]||H.errText(e);
const C=()=>H.V.cal||(H.V.cal={classi:null,open:'',dati:null,liv:'tutte',err:'',edit:null,apri:null,copia:false,lez:null});

/* ---------- ora italiana ---------- */
// parti di una data in Italia: {d:'AAAA-MM-GG', t:'HH:MM'}
export function romaParti(iso){
 if(!iso)return {d:'',t:''};
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(iso)).map(x=>[x.type,x.value]));
 return {d:`${p.year}-${p.month}-${p.day}`,t:`${p.hour}:${p.minute}`};
}
// data e ora scritte in Italia → istante ISO (regge l'ora legale)
export function romaIso(d,t){
 if(!d)return null;
 const [y,m,g]=d.split('-').map(Number),[h,mi]=(t||'00:00').split(':').map(Number);
 if(![y,m,g,h,mi].every(Number.isFinite))return null;
 let ms=Date.UTC(y,m-1,g,h,mi);
 for(let i=0;i<2;i++){const p=romaParti(new Date(ms).toISOString()),[py,pm,pg]=p.d.split('-').map(Number),[ph,pmi]=p.t.split(':').map(Number);
  ms+=Date.UTC(y,m-1,g,h,mi)-Date.UTC(py,pm-1,pg,ph,pmi);}
 return new Date(ms).toISOString();
}
const GG=['dom','lun','mar','mer','gio','ven','sab'];
const quando=iso=>{if(!iso)return '';const p=romaParti(iso),[y,m,g]=p.d.split('-');const wd=GG[new Date(Date.UTC(+y,+m-1,+g)).getUTCDay()];return `${wd} ${g}/${m}/${y} ${p.t}`;};

/* ---------- caricamento ---------- */
async function lezioniMappa(){
 const c=C();if(c.lez)return;
 try{const m=await (await fetch('../content/mappa.json',{cache:'no-cache'})).json(),L={};
  for(const co of m.corsi||[])for(const p of co.pianeti||[])for(const s of p.satelliti||[]){const n=Number(s.lezione);if(!(n>=1&&n<=20))continue;
   const x=L[n]||(L[n]={nomi:[],livelli:new Set(),corsi:new Set()});x.nomi.push(s.nome);if(co.livello)x.livelli.add(Number(co.livello));x.corsi.add(co.id);}
  c.lez=L;}catch(e){c.lez={};}
}
export async function loadCalendario(){
 const c=C(),V=H.V;
 // v0.233.0: le classi del proprio permesso (senza il file della fase 9, come prima: tutte le classi)
 const cp=V.cp?.calendario,[r]=await Promise.all([cp&&!cp.tutte?Promise.resolve({data:cp.classi||[],error:null}):V.sb.rpc('dextera_admin_classi'),lezioniMappa()]);
 if(r.error){c.err=H.errText(r.error);c.classi=[];}
 else{c.classi=(r.data||[]).slice().sort((a,b)=>(a.archiviata-b.archiviata)||String(a.nome).localeCompare(b.nome,'it'));c.err='';}
 if(c.open&&!c.classi.some(x=>x.id===c.open))c.open='';
 if(c.open)await apri(c.open);else if(V.tab==='cal')H.render();
}
async function apri(id){
 const c=C();c.open=id;c.dati=null;c.edit=null;c.apri=null;c.copia=false;
 if(!id){H.render();return;}
 const {data,error}=await H.V.sb.rpc('dextera_admin_lezioni',{p_classe:id});
 if(error){c.err=err(error);c.dati=null;}else{c.err='';c.dati=data;}
 H.render();
}

/* ---------- disegno ---------- */
const livelli=()=>{const L=C().lez||{},s=new Set();for(const x of Object.values(L))for(const v of x.livelli)s.add(v);return [...s].sort();};
const numeri=()=>{const c=C(),L=c.lez||{};const tutti=Array.from({length:20},(_,i)=>i+1);
 if(c.liv==='tutte')return tutti;const v=Number(c.liv);return tutti.filter(n=>L[n]?.livelli.has(v));};
const nomiLez=n=>(C().lez?.[n]?.nomi||[]);
export function calendarioHtml(){
 const c=C(),esc=H.esc,V=H.V;
 if(c.classi==null)return '<div class="box"><h2>📅 Calendario</h2><p class="mut">Carico…</p></div>';
 const lv=livelli();
 const head=`<div class="box" aria-labelledby="cal-t"><h2 id="cal-t">📅 Calendario delle lezioni</h2>
  <p class="small mut">Ogni classe è un'edizione del corso, con le sue date. Per ogni lezione: data e ora (ora italiana), durata, link della live e, dopo, la registrazione. Allo studente il link della live compare 30 minuti prima dell'inizio e sparisce alla fine; la registrazione dopo la fine. Il giorno prima e un'ora prima studenti e docenti della classe ricevono un promemoria. I numeri delle lezioni sono quelli dei satelliti della galassia (campo «lezione»).</p>
  ${c.err?`<p class="msg err" role="alert">${esc(c.err)}</p>`:''}
  <div class="row"><label class="f">Classe (edizione)<select id="calcl"><option value="">Scegli una classe…</option>${c.classi.map(k=>`<option value="${esc(k.id)}"${k.id===c.open?' selected':''}>${esc(k.nome)}${k.archiviata?' (archiviata)':''}${k.studenti!=null?' · '+Number(k.studenti)+' studenti':''}</option>`).join('')}</select></label>
  ${lv.length?`<label class="f">Lezioni<select id="callv"><option value="tutte"${c.liv==='tutte'?' selected':''}>Tutte (1–20)</option>${lv.map(v=>`<option value="${v}"${String(c.liv)===String(v)?' selected':''}>Solo Livello ${v}</option>`).join('')}</select></label>`:''}</div>
  ${c.classi.length?'':'<p class="mut">Nessuna classe: creala in 🏫 Classi.</p>'}</div>`;
 if(!c.open||!c.dati)return head+(c.open&&!c.err?'<div class="box"><p class="mut">Carico…</p></div>':'');
 const D=c.dati,byN=Object.fromEntries((D.lezioni||[]).map(l=>[l.numero,l]));
 const azioni=`<div class="row"><button class="btn" data-a="calcopia" aria-expanded="${c.copia}">📋 Copia da un'altra classe…</button><button class="btn" data-a="calcsv">⬇ CSV</button></div>
  ${c.copia?copiaHtml():''}`;
 const righe=numeri().map(n=>{const l=byN[n],nm=nomiLez(n);
  const tit=l?.titolo||nm.join(' · ')||'Lezione '+n;
  const stato=l?.inizio?quando(l.inizio)+' · '+l.durata+' min':'<span class="mut">senza data</span>';
  const info=[l?.link_live?'🔗 live':'',l?.link_registrazione?'🎬 registrazione'+(l.registrazione_il?' dal '+quando(l.registrazione_il):''):'',l?.aperto_dal?'🔓 aperta dal '+quando(l.aperto_dal):''].filter(Boolean);
  return `<li class="item" id="cal-l${n}"><span><b>${n}. ${esc(tit)}</b><br><span class="small">${stato}</span>${info.length?'<br><span class="small">'+info.map(esc).join(' · ')+'</span>':''}${l?.nota?'<br><span class="small mut">'+esc(l.nota)+'</span>':''}${l?.titolo&&nm.length?'<br><span class="small mut">Satelliti: '+esc(nm.join(', '))+'</span>':''}</span>
   <div class="row"><button class="btn" data-a="calmod" data-n="${n}" aria-expanded="${c.edit===n}">✏️ ${l?'Modifica':'Aggiungi'}</button><button class="btn" data-a="calapri" data-n="${n}" aria-expanded="${c.apri===n}">🔓 Apri in anticipo…</button>${l?`<button class="btn" data-a="caltogli" data-n="${n}">Togli</button>`:''}</div></li>
   ${c.edit===n?`<li>${formHtml(n,l,nm)}</li>`:''}${c.apri===n?`<li>${apriHtml(n,l)}</li>`:''}`;}).join('');
 return head+`<div class="box" aria-labelledby="cal-k"><h2 id="cal-k">${esc(D.classe.nome)}</h2>
  <p class="small mut">${Number(D.classe.studenti||0)} studenti · ${(D.lezioni||[]).filter(l=>l.inizio).length} lezioni con la data${D.classe.archiviata?' · classe archiviata: niente promemoria':''}</p>
  ${azioni}<ul class="callist" style="list-style:none;padding:0;margin:0;display:grid;gap:8px">${righe}</ul></div>`;
}
function formHtml(n,l,nm){
 const esc=H.esc,p=romaParti(l?.inizio),r=romaParti(l?.registrazione_il);
 return `<form id="calform" class="inset" data-n="${n}" novalidate><fieldset class="f"><legend>Lezione ${n}${nm.length?' · '+esc(nm.join(', ')):''}</legend>
  <label class="f">Titolo (facoltativo)<input name="titolo" maxlength="120" value="${esc(l?.titolo||'')}" placeholder="${esc(nm.join(' · ')||'Lezione '+n)}"></label>
  <div class="row"><label class="f">Data<input type="date" name="data" value="${p.d}"></label><label class="f">Ora (italiana)<input type="time" name="ora" value="${p.t}"></label>
  <label class="f">Durata (minuti)<input type="number" name="durata" min="15" max="480" step="5" value="${l?.durata||120}"></label></div>
  <label class="f">Link della live<input type="url" name="link_live" inputmode="url" placeholder="https://…" value="${esc(l?.link_live||'')}"></label>
  <label class="f">Link della registrazione<input type="url" name="link_registrazione" inputmode="url" placeholder="https://…" value="${esc(l?.link_registrazione||'')}"></label>
  <div class="row"><label class="f">Registrazione visibile dal (vuoto = dalla fine della lezione)<input type="date" name="rdata" value="${r.d}"></label><label class="f">alle<input type="time" name="rora" value="${r.t}"></label></div>
  <label class="f">Nota per gli studenti<textarea name="nota" maxlength="500" rows="2">${esc(l?.nota||'')}</textarea></label></fieldset>
  <div class="row"><button class="btn acc">Salva</button><button type="button" class="btn" data-a="calchiudi">Annulla</button></div></form>`;
}
function apriHtml(n,l){
 const p=romaParti(l?.aperto_dal||new Date().toISOString());
 return `<form id="calapform" class="inset" data-n="${n}" novalidate><fieldset class="f"><legend>Apri in anticipo la lezione ${n}</legend>
  <p class="small mut">I satelliti di questa lezione si aprono dalla data scelta invece che con il calendario (passo 1 due giorni prima della live, passi 2–3 all'ora della live). Vale per tutta la classe.</p>
  <div class="row"><label class="f">Dal<input type="date" name="data" value="${p.d}"></label><label class="f">alle<input type="time" name="ora" value="${p.t}"></label></div></fieldset>
  <div class="row"><button class="btn acc">Apri</button>${l?.aperto_dal?'<button type="button" class="btn" data-a="calapnull" data-n="'+n+'">Togli l\'apertura anticipata</button>':''}<button type="button" class="btn" data-a="calchiudi">Annulla</button></div></form>`;
}
function copiaHtml(){
 const c=C(),esc=H.esc,altre=c.classi.filter(k=>k.id!==c.open);
 return `<form id="calcpform" class="inset" novalidate><fieldset class="f"><legend>Copia le lezioni da un'altra classe</legend>
  <p class="small mut">Copia titoli, date, durate, note e aperture anticipate nella classe aperta, spostando le date. Le lezioni con lo stesso numero si sostituiscono, le altre restano.</p>
  <label class="f">Da<select name="da"><option value="">Scegli…</option>${altre.map(k=>`<option value="${esc(k.id)}">${esc(k.nome)}</option>`).join('')}</select></label>
  <label class="f">Sposta le date di (giorni, anche negativi)<input type="number" name="giorni" value="0" min="-3650" max="3650" step="1"></label>
  <label class="ck"><input type="checkbox" name="link"> Copia anche i link della live e delle registrazioni</label></fieldset>
  <div class="row"><button class="btn acc">Copia</button><button type="button" class="btn" data-a="calchiudi">Annulla</button></div></form>`;
}

/* ---------- azioni ---------- */
export function calendarioChange(t){
 const c=C();
 if(t.id==='calcl'){apri(t.value).then(()=>document.getElementById('calcl')?.focus());return true;}
 if(t.id==='callv'){c.liv=t.value;H.render();document.getElementById('callv')?.focus();return true;}
 return false;
}
const RPC=async(f,p)=>{const {data,error}=await H.V.sb.rpc(f,p);if(error){H.status(err(error),true);return false;}C().dati=data;C().err='';return true;};
export async function calendarioClick(a,b){
 const c=C(),n=Number(b.dataset.n)||null;
 if(a==='calmod'){c.edit=c.edit===n?null:n;c.apri=null;H.render();document.querySelector('#calform input')?.focus();return;}
 if(a==='calapri'){c.apri=c.apri===n?null:n;c.edit=null;H.render();document.querySelector('#calapform input')?.focus();return;}
 if(a==='calcopia'){c.copia=!c.copia;H.render();document.querySelector('#calcpform select')?.focus();return;}
 if(a==='calchiudi'){const f=c.edit||c.apri;c.edit=c.apri=null;c.copia=false;H.render();document.querySelector(f?`[data-a="calmod"][data-n="${f}"]`:'[data-a="calcopia"]')?.focus();return;}
 if(a==='caltogli'){if(!confirm('Togliere la lezione '+n+' da questa classe? Data, link e nota si perdono.'))return;
  if(await RPC('dextera_admin_lezione_togli',{p_classe:c.open,p_numero:n})){H.say('Lezione '+n+' tolta.');H.render();}return;}
 if(a==='calapnull'){if(await RPC('dextera_admin_lezione_apri',{p_classe:c.open,p_numero:n,p_dal:null})){c.apri=null;H.say('Apertura anticipata tolta: la lezione '+n+' segue il calendario.');H.render();}return;}
 if(a==='calcsv'){csv();return;}
}
export async function calendarioSubmit(f){
 const c=C(),id=f.getAttribute('id'),n=Number(f.dataset.n),v=k=>(f.elements[k]?.value||'').trim();
 if(id==='calform'){
  if(v('rdata')&&!v('data')){H.status('Per la registrazione serve prima la data della lezione.',true);return;}
  const inizio=v('data')?romaIso(v('data'),v('ora')||'00:00'):null;
  if(v('data')&&!inizio){H.status(HINT.dextera_lezione_data,true);return;}
  for(const k of ['link_live','link_registrazione'])if(v(k)&&!/^https:\/\/\S+$/.test(v(k))){H.status(HINT.dextera_lezione_link,true);f.elements[k].focus();return;}
  const dati={titolo:v('titolo'),inizio,durata:Number(v('durata'))||120,link_live:v('link_live'),link_registrazione:v('link_registrazione'),
   registrazione_il:v('rdata')?romaIso(v('rdata'),v('rora')||'00:00'):null,nota:v('nota')};
  if(await RPC('dextera_admin_lezione_salva',{p_classe:c.open,p_numero:n,p_dati:dati})){c.edit=null;H.say('Lezione '+n+' salvata.');H.render();document.querySelector(`[data-a="calmod"][data-n="${n}"]`)?.focus();}
  return;
 }
 if(id==='calapform'){
  const dal=romaIso(v('data'),v('ora')||'00:00');if(!dal){H.status('Scegli la data.',true);return;}
  if(await RPC('dextera_admin_lezione_apri',{p_classe:c.open,p_numero:n,p_dal:dal})){c.apri=null;H.say('Lezione '+n+' aperta dal '+quando(dal)+'.');H.render();document.querySelector(`[data-a="calapri"][data-n="${n}"]`)?.focus();}
  return;
 }
 if(id==='calcpform'){
  const da=v('da'),g=Math.round(Number(v('giorni'))||0);if(!da){H.status('Scegli la classe da cui copiare.',true);return;}
  const nome=c.classi.find(k=>k.id===da)?.nome||'';
  if(!confirm(`Copiare le lezioni di «${nome}» in «${c.dati.classe.nome}»${g?`, spostando le date di ${g} giorni`:''}? Le lezioni con lo stesso numero si sostituiscono.`))return;
  if(await RPC('dextera_admin_lezioni_copia',{p_da:da,p_a:c.open,p_giorni:g,p_link:!!f.elements.link?.checked})){c.copia=false;H.say('Lezioni copiate da «'+nome+'».');H.render();document.querySelector('[data-a="calcopia"]')?.focus();}
 }
}
export const isCalForm=id=>['calform','calapform','calcpform'].includes(id);
const cell=v=>{const s=v==null?'':String(v);return /[;"\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
function csv(){
 const c=C();if(!c.dati)return;
 const rows=[['numero','titolo','satelliti','data','ora','durata (min)','link della live','link della registrazione','registrazione dal','aperta in anticipo dal','nota']];
 const byN=Object.fromEntries((c.dati.lezioni||[]).map(l=>[l.numero,l]));
 for(const n of numeri()){const l=byN[n];if(!l)continue;const p=romaParti(l.inizio);
  rows.push([n,l.titolo||'',nomiLez(n).join(', '),p.d,p.t,l.durata,l.link_live||'',l.link_registrazione||'',l.registrazione_il?quando(l.registrazione_il):'',l.aperto_dal?quando(l.aperto_dal):'',l.nota||'']);}
 const nome='calendario-'+String(c.dati.classe.nome).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'.csv';
 scarica(new Blob(['﻿'+rows.map(r=>r.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}),nome);
}
