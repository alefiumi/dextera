/* Enti (v0.176.0, file supabase/migrations/20270104090000_dextera_enti.sql; scelte dell'autore in docs/universo.md).
   Sezione «🏢 Enti» del menu (Persone) per amministratori e segreteria: elenco degli enti (clienti: Accademia delle Terapie Manuali, ABA2020…),
   «＋ Nuovo ente» (id, nome, galassie comprate, posti, periodo del contratto, nota interna) e la scheda di un ente: codice di 8 caratteri e link
   d'ingresso dell'app (…/dextera/?ente=<codice>, con il QR da stampare), posti usati, persone dell'ente nel gestionale (referente: vede, toglie un
   membro, cambia il codice; collaboratore: solo vede), membri (nome utente, nome e cognome dell'anagrafica, mai l'email), classi e offerte
   collegate, iscrizioni alle offerte dell'ente, CSV dei membri.
   Le persone dello staff di un ente che non sono amministratori entrano nel gestionale con la sola voce «🏢 Il mio ente» (V.enteStaff).
   La galassia si segna «riservata» in Struttura → 🌌 Universo: si offre in «Cosa studi?» solo a chi la vede (membri dell'ente, classi, iscrizioni). */
import {qr} from '../js/qr.js';
export const SQL_ENTI='supabase/migrations/20270104090000_dextera_enti.sql';
let H=null; // {V, $, esc, day, dt, status, say, errText, render, N, loadUser}
export const initEnti=h=>{H=h;};
const missing=e=>/PGRST202|Could not find the function|schema cache/i.test(((e&&e.message)||'')+' '+((e&&e.code)||''));
const HINT={dextera_ente_id:'Id non valido: da 2 a 30 caratteri tra lettere minuscole, numeri e trattini (per esempio «atm» o «aba2020»).',
 dextera_ente_doppio:'Esiste già un ente con questo id.',dextera_ente:'Dati dell\'ente non validi: controlla nome, posti (da 1 a 100000) e date (la fine non prima dell\'inizio).'};
const errT=e=>HINT[e?.hint]||(missing(e)?'Sul server manca il file '+SQL_ENTI+': l\'autore deve applicarlo dallo SQL Editor di Supabase (dopo aver pubblicato l\'app 0.176.0).':H.errText(e));
const e_=s=>H.esc(s);
const E=()=>H.V.en||(H.V.en={list:null,classi:[],offerte:[],open:null,det:null,edit:null,find:null,err:'',missing:false});
const pn=id=>H.V.percorsi?.[id]||id;
// persona dello staff: nome utente, nome e cognome o (solo per amministratori e segreteria) email
const chi=s=>s.nome||s.email||'(senza nome utente)';
// link d'ingresso: la cartella dell'app accanto a /admin/
export const linkEnte=c=>new URL('../?ente='+encodeURIComponent(c),location.href).href;
function qrSvg(text){
 const m=qr(text),n=m.length,q=4,w=n+2*q;let d='';
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(m[y][x])d+=`M${x+q} ${y+q}h1v1h-1z`;
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${w}" width="160" height="160" shape-rendering="crispEdges" role="img" aria-label="Codice QR del link d'ingresso"><rect width="${w}" height="${w}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}

/* ---------- dati ---------- */
export async function loadEnti(){
 const en=E(),V=H.V;
 if(V.enteStaff&&!V.segrOrAdmin){en.list=V.enteStaff.map(x=>({id:x.id,nome:x.nome,ruolo:x.ruolo}));if(!en.open&&en.list.length===1)await openEnte(en.list[0].id);H.render();return;}
 const {data,error}=await V.sb.rpc('dextera_admin_enti');
 if(error){en.missing=missing(error);en.err=errT(error);en.list=[];H.render();return;}
 en.err='';en.missing=false;en.list=data?.enti||[];en.classi=data?.classi||[];en.offerte=data?.offerte||[];
 H.render();
}
export async function openEnte(id){
 const en=E();en.open=id;en.det=null;en.find=null;H.render();
 const {data,error}=await H.V.sb.rpc('dextera_ente_scheda',{p_ente:id});
 if(en.open!==id)return;
 en.det=error?{err:errT(error)}:data;
 // l'elenco si legge una volta: i posti usati e lo stato li aggiorna la scheda appena letta (qualcuno può essere entrato dall'app)
 const x=!error&&data&&en.list?.find(e=>e.id===id);if(x&&x.usati!=null)Object.assign(x,{usati:data.usati,posti:data.posti,valido:data.valido,archiviato:data.archiviato});
 H.render();
}
// gli enti di cui chi entra è nello staff (referente o collaboratore): null se il file SQL non c'è
export async function entiStaffMiei(sb){
 const {data,error}=await sb.rpc('dextera_enti_staff_miei');
 return error||!Array.isArray(data)?[]:data;
}

/* ---------- disegno ---------- */
const solo=()=>!!H.V.enteStaff&&!H.V.segrOrAdmin;
export function entiHtml(){
 const V=H.V,en=E();
 const titolo=solo()?(en.list?.length===1?'Il mio ente':'I miei enti'):'Enti';
 if(en.list==null)return `<div class="box"><h2>${titolo}</h2><p class="mut">Carico…</p></div>`;
 if(en.missing)return `<div class="box"><h2>${titolo}</h2><p class="msg err">${e_(en.err)}</p></div>`;
 const one=solo()&&en.list.length===1;
 return `<div class="cols">${one?'':`<div class="box"><h2>${titolo}</h2>
  ${en.err?`<p class="msg err">${e_(en.err)}</p>`:''}
  ${solo()?'<p class="small mut">Gli enti di cui fai parte nel gestionale.</p>':`<p class="small mut">Un ente è un cliente (scuola, accademia, azienda) che compra una o più galassie. Le persone entrano nell'ente con il suo codice dalle impostazioni dell'app (⚙️ → Enti) o dal link d'ingresso; ognuna occupa un posto. Per offrire una galassia solo a loro, segnala «riservata» in Struttura → 🌌 Universo.</p>
  <div class="row"><button class="btn acc" data-a="enew">＋ Nuovo ente</button></div>`}
  ${en.edit&&!solo()?enteForm(en.edit):''}
  ${en.list.length?`<ul class="list">${en.list.map(x=>`<li><button data-a="eopen" data-id="${e_(x.id)}" aria-current="${en.open===x.id}"><span><b>${e_(x.nome)}</b>${x.archiviato?' · archiviato':x.valido===false?' · contratto non attivo':''}<br><span class="small mut">${x.ruolo?e_(x.ruolo==='referente'?'Referente':'Collaboratore'):(x.percorsi||[]).map(p=>e_(pn(p))).join(', ')||'Nessuna galassia'}</span></span>${x.usati!=null?`<span class="small mut num">${H.N(x.usati)}${x.posti?' / '+H.N(x.posti):''} posti</span>`:''}</button></li>`).join('')}</ul>`:`<p class="mut">${solo()?'Non sei nello staff di nessun ente.':'Nessun ente.'}</p>`}
 </div>`}<div id="endet">${en.open?enteDet():''}</div></div>`;
}
function enteForm(x){
 const V=H.V,sel=new Set(x.percorsi||[]);
 const perc=Object.entries(V.percorsi||{}).filter(([k])=>k!=='tutto');
 return `<form class="box inset" id="eform" aria-labelledby="ef-t"><h3 id="ef-t">${x.id?'Modifica l\'ente':'Nuovo ente'}</h3>
  <label class="f">Nome<input type="text" name="nome" maxlength="100" required value="${e_(x.nome||'')}" placeholder="Per esempio: Accademia delle Terapie Manuali"></label>
  ${x.id?`<p class="small mut">Id: <code>${e_(x.id)}</code> (non si cambia)</p>`:`<label class="f">Id (lettere minuscole, numeri e trattini; non si cambia)<input type="text" name="id" required minlength="2" maxlength="30" pattern="[a-z0-9-]{2,30}" placeholder="atm" autocomplete="off"></label>`}
  <fieldset class="f" style="border:1px solid var(--line);border-radius:10px;padding:8px 12px"><legend class="small">Galassie comprate</legend>
   ${perc.map(([k,t])=>`<label class="ck"><input type="checkbox" name="perc" value="${e_(k)}"${sel.has(k)?' checked':''}> ${e_(t)}</label>`).join('')}</fieldset>
  <label class="f">Posti (vuoto = senza limite)<input type="number" name="posti" min="1" max="100000" step="1" value="${x.posti??''}"></label>
  <div class="row"><label class="f">Inizio del contratto (facoltativo)<input type="date" name="dal" value="${e_(x.dal||'')}"></label><label class="f">Fine (facoltativa)<input type="date" name="al" value="${e_(x.al||'')}"></label></div>
  <label class="f">Nota interna (facoltativa, solo nel gestionale)<textarea name="nota" maxlength="500" rows="2">${e_(x.nota||'')}</textarea></label>
  ${x.id?`<label class="ck"><input type="checkbox" name="arch"${x.archiviato?' checked':''}> Archiviato (il codice non vale più e le galassie riservate non si vedono più)</label>`:''}
  <div class="row"><button class="btn acc">Salva</button><button type="button" class="btn" data-a="ecancel">Annulla</button></div></form>`;
}
function enteDet(){
 const V=H.V,en=E(),d=en.det;
 if(!d)return '<div class="box"><p class="mut">Carico…</p></div>';
 if(d.err)return `<div class="box"><p class="msg err">${e_(d.err)}</p></div>`;
 const ref=d.mio_ruolo==='referente'||d.mio_ruolo==='admin',adm=d.mio_ruolo==='admin',m=d.membri||[],find=en.find;
 const pieni=d.posti&&d.usati>=d.posti;
 const link=d.codice?linkEnte(d.codice):'';
 let qrc='';try{qrc=link?qrSvg(link):'';}catch(e){}
 return `<div class="box"><h2 id="en-t">${e_(d.nome)}</h2>
  ${d.archiviato?'<p class="msg err">Archiviato: il codice non vale e le galassie riservate non si vedono.</p>':d.valido===false?'<p class="msg err">Contratto non attivo oggi (fuori dalle date): il codice non vale e le galassie riservate non si vedono.</p>':''}
  <dl class="kv"><dt>Galassie</dt><dd>${(d.percorsi||[]).map(p=>e_(pn(p))).join(', ')||'Nessuna'}</dd>
   <dt>Posti</dt><dd>${H.N(d.usati)} usati${d.posti?' su '+H.N(d.posti):' (senza limite)'}${pieni?' · <b>finiti</b>: chi prova a entrare riceve «posti finiti»':''}</dd>
   ${d.dal||d.al?`<dt>Contratto</dt><dd>${d.dal?'dal '+e_(H.day(d.dal)):''}${d.al?' al '+e_(H.day(d.al)):''}</dd>`:''}
   ${adm&&d.nota?`<dt>Nota</dt><dd>${e_(d.nota)}</dd>`:''}
   ${d.codice?`<dt>Codice</dt><dd><code class="ccode">${e_(d.codice)}</code> <button class="btn" data-a="ecopy" data-v="${e_(d.codice)}">Copia</button>${ref?` <button class="btn" data-a="ecode" data-id="${e_(d.id)}">Nuovo codice</button>`:''}</dd>
   <dt>Link d'ingresso</dt><dd><code class="small">${e_(link)}</code> <button class="btn" data-a="ecopy" data-v="${e_(link)}">Copia il link</button></dd>`:''}
   ${adm?`<dt>Persone dell'ente</dt><dd>${(d.staff||[]).length?`<ul class="estaff">${d.staff.map(s=>`<li><span><b>${e_(chi(s))}</b> · ${s.ruolo==='referente'?'referente':'collaboratore'}${s.email&&s.nome?`<br><span class="small mut">${e_(s.email)}</span>`:''}</span>
    <span class="row"><button class="btn mini" data-a="euser" data-id="${e_(s.user_id)}" aria-label="Apri la scheda di ${e_(chi(s))}">👤 Scheda</button><button class="btn mini" data-a="estaff" data-id="${e_(s.user_id)}" data-r="" aria-label="Togli ${e_(chi(s))} dallo staff dell'ente">✕</button></span></li>`).join('')}</ul>`:'Nessuna'}</dd>`:''}</dl>
  ${qrc?`<details><summary>Codice QR del link (da stampare o proiettare)</summary><div class="qrbox">${qrc}</div><p class="small mut">Chi lo inquadra apre l'app; dopo l'accesso entra nell'ente da solo${(d.percorsi||[]).length===1?' e trova la galassia già aperta':''}.</p></details>`:''}
  ${adm?`<div class="row"><button class="btn" data-a="eedit" data-id="${e_(d.id)}">Modifica</button><button class="btn" data-a="efind" aria-expanded="${!!find}">＋ Aggiungi persone</button></div>`:''}
  ${find&&adm?`<div class="inset"><form id="efindf" class="row" role="search"><label class="f">Cerca per nome utente o email<input type="search" name="q" minlength="2" maxlength="100" value="${e_(find.q||'')}" autocomplete="off"></label><button class="btn">Cerca</button></form>
   ${find.res?find.res.length?`<ul class="mlist">${find.res.map(p=>`<li class="row sp"><span><b>${e_(p.nome||'(senza nome)')}</b> <span class="small mut">${e_(p.email||'')}</span></span><span class="row"><button class="btn" data-a="emembro" data-id="${e_(p.id)}">Membro</button><button class="btn" data-a="estaff" data-r="referente" data-id="${e_(p.id)}">Referente</button><button class="btn" data-a="estaff" data-r="collaboratore" data-id="${e_(p.id)}">Collaboratore</button></span></li>`).join('')}</ul>`:'<p class="mut">Nessuno trovato.</p>':''}
   <p class="small mut">Membro: occupa un posto (qui si può superare il numero di posti). Referente e collaboratore: entrano nel gestionale con la sola voce «Il mio ente» (il referente toglie membri e cambia il codice).</p></div>`:''}
 </div>
 <div class="box"><h3>Membri <span class="pill">${m.length}</span></h3>
  ${m.length?`<div class="tw"><table><thead><tr><th scope="col">Nome utente</th><th scope="col">Nome e cognome</th><th scope="col">Entrato</th><th scope="col" class="n">XP</th><th scope="col">Ultima attività</th>${ref?'<th scope="col"><span class="sr">Azioni</span></th>':''}</tr></thead>
  <tbody>${m.map(x=>`<tr><th scope="row">${adm?`<button class="lnk" data-a="euser" data-id="${e_(x.user_id)}">${e_(x.nome||x.email||'(senza nome)')}</button>`:e_(x.nome||'(senza nome)')}${adm&&x.email&&x.nome?`<br><span class="small mut">${e_(x.email)}</span>`:''}</th><td>${e_(x.nome_vero||'—')}</td><td>${e_(H.day(String(x.entrato_il||'').slice(0,10)))}${x.via==='gestionale'?' <span class="small mut">(dal gestionale)</span>':''}</td><td class="n">${H.N(x.xp||0)}</td><td>${x.ultimo?e_(H.day(x.ultimo)):'—'}</td>
   ${ref?`<td><button class="btn mini" data-a="etogli" data-id="${e_(x.user_id)}" aria-label="Togli ${e_(x.nome||'')} dall'ente">Togli</button></td>`:''}</tr>`).join('')}</tbody></table></div>
  <button class="btn" data-a="ecsv">⬇️ Esporta CSV dei membri</button>`:'<p class="mut">Nessun membro: dai il codice o il link d\'ingresso.</p>'}</div>
 <div class="box"><h3>Classi e offerte dell'ente</h3>
  ${(d.classi||[]).length?`<ul class="mlist">${d.classi.map(c=>`<li class="row sp"><span>🏫 <b>${e_(c.nome)}</b> <span class="small mut">${e_(pn(c.percorso))} · ${H.N(c.studenti)} studenti${c.archiviata?' · archiviata':''}</span></span>${adm?`<button class="btn mini" data-a="ecoll" data-t="classe" data-id="${e_(c.id)}" data-e="" aria-label="Scollega la classe ${e_(c.nome)}">Scollega</button>`:''}</li>`).join('')}</ul>`:''}
  ${(d.offerte||[]).length?`<ul class="mlist">${d.offerte.map(o=>`<li class="row sp"><span>🎓 <b>${e_(o.nome)}${o.anno?' '+e_(o.anno):''}</b> <span class="small mut">${o.percorso?e_(pn(o.percorso))+' · ':''}${H.N(o.iscritti)} iscritti attivi${o.archiviata?' · archiviata':''}</span></span>${adm?`<button class="btn mini" data-a="ecoll" data-t="offerta" data-id="${e_(o.id)}" data-e="" aria-label="Scollega l'offerta ${e_(o.nome)}">Scollega</button>`:''}</li>`).join('')}</ul>`:''}
  ${!(d.classi||[]).length&&!(d.offerte||[]).length?'<p class="mut">Nessuna classe o offerta collegata.</p>':''}
  ${adm?collegaHtml(d):''}</div>
 ${(d.iscrizioni||[]).length?`<div class="box"><h3>Iscrizioni alle offerte dell'ente</h3><div class="tw"><table><thead><tr><th scope="col">Persona</th><th scope="col">Offerta</th><th scope="col">Stato</th><th scope="col">Aggiornata</th></tr></thead>
  <tbody>${d.iscrizioni.map(i=>`<tr><th scope="row">${e_(i.nome||'—')}</th><td>${e_(i.offerta)}</td><td>${e_(i.stato)}</td><td>${e_(H.dt(i.il))}</td></tr>`).join('')}</tbody></table></div></div>`:''}`;
}
function collegaHtml(d){
 const en=E(),cl=en.classi.filter(c=>c.ente!==d.id),of=en.offerte.filter(o=>o.ente!==d.id);
 if(!cl.length&&!of.length)return '';
 return `<form id="ecollf" class="row" style="align-items:flex-end"><label class="f">Collega all'ente<select name="x">
  ${cl.length?`<optgroup label="Classi">${cl.map(c=>`<option value="classe:${e_(c.id)}">${e_(c.nome)}${c.ente?' (ora: '+e_(c.ente)+')':''}</option>`).join('')}</optgroup>`:''}
  ${of.length?`<optgroup label="Offerte">${of.map(o=>`<option value="offerta:${e_(o.id)}">${e_(o.nome)}${o.anno?' '+e_(o.anno):''}${o.ente?' (ora: '+e_(o.ente)+')':''}</option>`).join('')}</optgroup>`:''}
 </select></label><button class="btn">Collega</button></form>
 <p class="small mut">Una classe o un'offerta dell'ente compare qui e nella vista del referente; chi vi entra vede anche le galassie riservate del suo percorso.</p>`;
}

/* ---------- azioni ---------- */
async function salva(f){
 const en=E(),x=en.edit||{},F=f.elements;
 const posti=F.posti.value.trim(),p={id:x.id||F.id.value.trim(),nome:F.nome.value.trim(),posti:posti?Number(posti):null,dal:F.dal.value||null,al:F.al.value||null,
  nota:F.nota.value.trim()||null,archiviato:!!(F.arch&&F.arch.checked),percorsi:[...f.querySelectorAll('[name=perc]:checked')].map(i=>i.value),nuovo:!x.id};
 if(!p.percorsi.length&&!confirm('Nessuna galassia scelta: i membri dell\'ente non vedranno galassie riservate. Salvare lo stesso?'))return;
 if(p.archiviato&&!x.archiviato&&!confirm('Archiviare l\'ente? Il codice smette di valere e i membri non vedono più le sue galassie riservate (i progressi restano).'))return;
 H.say('Salvo…');
 const {data,error}=await H.V.sb.rpc('dextera_admin_ente_salva',{p});
 if(error){H.status(errT(error),true);return;}
 en.edit=null;await loadEnti();await openEnte(data?.id||p.id);H.say(p.nuovo?'Ente creato: il codice è '+(data?.codice||'')+'.':'Ente salvato.');
}
function csv(){
 const d=E().det;if(!d)return;
 const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
 const em=(d.membri||[]).some(x=>x.email); // l'email arriva solo ad amministratori e segreteria
 const rows=[['nome utente','nome e cognome',...(em?['email']:[]),'entrato il','via','xp','ultima attività'].map(q).join(';'),...(d.membri||[]).map(x=>[x.nome,x.nome_vero,...(em?[x.email]:[]),String(x.entrato_il||'').slice(0,10),x.via,x.xp,x.ultimo].map(q).join(';'))];
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['﻿'+rows.join('\n')],{type:'text/csv'}));a.download=`ente-${d.id}-membri.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
export function entiSubmit(f){
 const id=f.getAttribute('id');
 if(id==='eform'){salva(f);return true;}
 if(id==='efindf'){const q=f.q.value.trim();if(q.length<2){H.status('Scrivi almeno 2 caratteri.',true);return true;}
  const en=E();H.V.sb.rpc('dextera_admin_cerca',{p_q:q}).then(({data,error})=>{if(error)H.status(errT(error),true);en.find={q,res:data||[]};H.render();H.$('endet')?.querySelector('[data-a=emembro]')?.focus();});return true;}
 if(id==='ecollf'){const [t,x]=String(f.x.value).split(':');coll(t,x,E().open);return true;}
 return false;
}
async function coll(t,x,ente){
 const {error}=await H.V.sb.rpc('dextera_admin_ente_collega',{p_tipo:t,p_id:x,p_ente:ente||null});
 if(error){H.status(errT(error),true);return;}
 const en=E(),o=E().open;await loadEnti();await openEnte(o);H.say(ente?'Collegata all\'ente.':'Scollegata dall\'ente.');
}
export async function entiClick(a,b){
 const en=E(),V=H.V;
 switch(a){
  case 'enew':en.edit={};H.render();H.$('eform')?.nome?.focus();break;
  case 'eedit':en.edit=en.list.find(x=>x.id===b.dataset.id)||{...en.det};H.render();H.$('eform')?.nome?.focus();break;
  case 'ecancel':en.edit=null;H.render();break;
  case 'eopen':await openEnte(b.dataset.id);H.$('en-t')?.focus?.();break;
  case 'ecopy':try{await navigator.clipboard.writeText(b.dataset.v);H.say('Copiato.');}catch(e){H.say(b.dataset.v);}break;
  case 'ecode':if(!confirm('Fare un codice nuovo? Il codice e il link d\'ingresso di adesso smettono di valere; chi è già nell\'ente resta.'))break;
   {const {data,error}=await V.sb.rpc('dextera_admin_ente_codice',{p_ente:b.dataset.id});if(error){H.status(errT(error),true);break;}await openEnte(b.dataset.id);H.say('Codice nuovo: '+data+'.');}break;
  case 'efind':en.find=en.find?null:{q:'',res:null};H.render();if(en.find)H.$('efindf')?.q?.focus();break;
  case 'emembro':{const {error}=await V.sb.rpc('dextera_admin_ente_membro',{p_ente:en.open,p_user:b.dataset.id,p_dentro:true});if(error){H.status(errT(error),true);break;}await openEnte(en.open);if(V.en.list&&!solo())loadEnti();H.say('Aggiunto ai membri.');}break;
  case 'etogli':if(!confirm('Togliere questa persona dall\'ente? Libera il posto e non vede più le galassie riservate dell\'ente. I suoi progressi restano.'))break;
   {const {error}=await V.sb.rpc('dextera_admin_ente_membro',{p_ente:en.open,p_user:b.dataset.id,p_dentro:false});if(error){H.status(errT(error),true);break;}await openEnte(en.open);if(!solo())loadEnti();H.say('Tolto dall\'ente.');}break;
  case 'estaff':{const r=b.dataset.r||null;if(!r&&!confirm('Togliere questa persona dallo staff dell\'ente? Non vedrà più l\'ente nel gestionale.'))break;
   const {error}=await V.sb.rpc('dextera_admin_ente_staff',{p_ente:en.open,p_user:b.dataset.id,p_ruolo:r});if(error){H.status(errT(error),true);break;}await openEnte(en.open);H.say(r?'Ora è '+r+' dell\'ente.':'Tolto dallo staff.');}break;
  case 'ecoll':if(confirm('Scollegare dall\'ente?'))await coll(b.dataset.t,b.dataset.id,null);break;
  case 'ecsv':csv();break;
  case 'euser':V.tab='utenti';V.chosen=true;H.render();await H.loadUser(b.dataset.id);break;
  default:return false;
 }
 return true;
}
