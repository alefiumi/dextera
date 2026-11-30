/* Gestionale di Dextera (fase 3): utenti e segnalazioni (rilascio 1), revisioni dei docenti e ruoli (rilascio 2),
   accesso degli account (riquadro «Accesso» nella scheda di una persona), solo per gli amministratori.
   Pagina a sé come revisione/, non è nella copia offline. Usa la stessa sessione dell'app (dextera-auth, stessa origine).
   La protezione vera è sul server: ogni funzione dextera_admin_* controlla private.e_admin() e un utente normale riceve
   un errore e nessun dato (file supabase/migrations/20261130090000_dextera_gestionale.sql). */
import {SUPABASE_URL,SUPABASE_KEY} from '../js/config.js';

const SQL='supabase/migrations/20261130090000_dextera_gestionale.sql',SQL2='supabase/migrations/20261201090000_dextera_revisioni.sql',SQL3='supabase/migrations/20261202090000_dextera_accesso.sql';
const $=id=>document.getElementById(id);
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dt=s=>{if(!s)return '—';const d=new Date(s);return isNaN(d)?esc(s):d.toLocaleString('it',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});};
const day=s=>{if(!s)return '—';const d=new Date(s.length===10?s+'T12:00:00':s);return isNaN(d)?esc(s):d.toLocaleDateString('it',{day:'numeric',month:'short',year:'numeric'});};
const N=n=>Number(n||0).toLocaleString('it');

// scelte comode di chi usa la pagina (scheda e filtro): solo in questo browser
const PK='dextera-admin';
const pref=(()=>{try{return JSON.parse(localStorage.getItem(PK)||'{}');}catch(e){return {};}})();
const savePref=()=>{try{localStorage.setItem(PK,JSON.stringify({tab:V.tab,filt:V.filt,rf:V.rf}));}catch(e){}};

const V={sb:null,user:null,tab:['segn','rev'].includes(pref.tab)?pref.tab:'utenti',filt:['aperta','risolta','scartata','tutte'].includes(pref.filt)?pref.filt:'aperta',
 q:'',res:null,sel:null,det:null,seg:null,conta:null,percorsi:{},busy:false,
 rf:['proposta','accettata','entrata','respinta','annullata','tutte'].includes(pref.rf)?pref.rf:'proposta',rq:'',rev:null,rconta:null,staff:null,cver:null,acc:null};
const STATI={aperta:'Aperta',risolta:'Risolta',scartata:'Scartata'};
const FILT={aperta:'Aperte',risolta:'Risolte',scartata:'Scartate',tutte:'Tutte'};
const TIPI_G={annuncio:'Annuncio',banner:'Banner',copertina:'Copertina del profilo'};

const HINT={dextera_admin:'Solo gli amministratori possono farlo.',dextera_ricerca:'Scrivi almeno 2 caratteri (al massimo 100).',
 dextera_conferma:'Per confermare scrivi AZZERA.',dextera_ambito:'Scegli che cosa azzerare.',dextera_utente:'Questo utente non esiste più.',
 dextera_stato:'Stato non valido.',dextera_deciso:'Questa segnalazione è già stata decisa: la decisione non si cambia.',
 dextera_segnalazione:'Questa segnalazione non esiste più.',dextera_tipo:'Tipo di segnalazione non valido.',
 dextera_se_stesso:'Sul tuo account non puoi farlo: lo fa un altro amministratore.',dextera_area:'Area non valida.',dextera_ruolo:'Ruolo non valido.',
 dextera_trovata:'Non esiste più.',dextera_ops:'Punti dei contenuti non validi.',dextera_valore:'Scrivi il valore da pubblicare.',
 dextera_esito:'Esito non valido.',dextera_versione:'Scrivi la versione dei contenuti.',
 dextera_non_cancellato:'Questo account non è in cancellazione.',dextera_azione:'Azione non valida.'};
const ERRA={'Invalid login credentials':'Email o password sbagliate.','Email not confirmed':'Conferma prima l\'email: ti abbiamo mandato un link.'};
function errText(e){
 const m=(e&&e.message)||String(e||'');
 if(e&&HINT[e.hint])return HINT[e.hint];
 if(ERRA[m])return ERRA[m];
 if(/PGRST202|Could not find the function|schema cache/i.test(m+' '+(e&&e.code||'')))return 'Sul server manca il file '+SQL+': l\'autore deve applicarlo dallo SQL Editor di Supabase.';
 if(/fetch|network|load failed/i.test(m))return 'Server non raggiungibile: controlla la connessione e riprova.';
 return m||'Errore';
}
const status=(t,err)=>{const s=$('stato');s.textContent=t||'';s.className=err?'msg err':t?'mut':'mut';};
const say=t=>status(t,false); // annuncio per chi usa il lettore di schermo (role=status)

/* ---------- avvio e accesso ---------- */
async function start(){
 if(!SUPABASE_URL||!SUPABASE_KEY){status('Il progetto Supabase non è configurato (js/config.js).',true);return;}
 if(!window.supabase){status('Libreria di Supabase non caricata: ricarica la pagina.',true);return;}
 V.sb=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{storageKey:'dextera-auth',persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,flowType:'pkce'}});
 let session=null;
 try{session=(await V.sb.auth.getSession()).data.session;}catch(e){}
 if(!session){showLogin();return;}
 V.user=session.user;
 await checkStaff();
}
function showLogin(err){
 say('');
 $('vista').innerHTML=`<form class="box" id="login" aria-labelledby="login-t">
  <h2 id="login-t">Accedi</h2>
  <p>Questa pagina è solo per gli amministratori di Dextera. Usa lo stesso account dell'app.</p>
  ${err?`<p class="msg err" role="alert">${esc(err)}</p>`:''}
  <label class="f">Email<input type="email" name="email" autocomplete="username" required></label>
  <label class="f">Password<input type="password" name="pw" autocomplete="current-password" required></label>
  <div class="row"><button class="btn acc">Accedi</button></div>
  <p class="small mut">Entri con Google? Accedi dall'app in questo browser (<a href="../">apri l'app</a>) e poi torna qui.</p></form>`;
}
async function checkStaff(){
 say('Controllo il ruolo…');
 const {data,error}=await V.sb.rpc('dextera_staff');
 if(error){showNo(errText(error));return;}
 if(!data||data.ruolo!=='admin'){
  showNo(data&&data.ruolo==='revisore'?'Sei un docente revisore: lavori dalla pagina di revisione, dove le tue segnature arrivano all\'autore. Il gestionale è solo per gli amministratori.'
   :'Questa pagina è solo per gli amministratori di Dextera. Con il tuo account non puoi vedere nulla qui.');return;}
 say('');
 fetch('../content/index.json',{cache:'no-cache'}).then(r=>r.json()).then(d=>{for(const p of d.percorsi||[])V.percorsi[p.id]=p.nome;V.cver=d.version;render();}).catch(()=>{});
 render();
 if(V.tab==='segn')loadSeg();else loadConta();
 if(V.tab==='rev')loadRev();else loadRconta();
 if(V.tab==='utenti')loadStaff();
}
function showNo(t){
 say('');
 $('vista').innerHTML=`<div class="box"><h2>Accesso non consentito</h2><p>${esc(t)}</p>
  <p class="small mut">Account: ${esc(V.user&&V.user.email||'')}</p>
  <div class="row"><a class="btn" href="../revisione/">Pagina di revisione</a><button class="btn" data-a="out">Esci da questo account (anche dall'app in questo browser)</button></div></div>`;
}

/* ---------- disegno ---------- */
const pName=id=>id==='tutto'?'Tutto':V.percorsi[id]||id;
function render(){
 const c=V.conta||{},n=(c.errori||0)+(c.gruppi||0);
 $('vista').innerHTML=`<div class="seg" role="group" aria-label="Sezione">
   <button data-a="tab" data-v="utenti" aria-pressed="${V.tab==='utenti'}">Utenti</button>
   <button data-a="tab" data-v="segn" aria-pressed="${V.tab==='segn'}">Segnalazioni ${V.conta?`<span class="pill" aria-label="${n} aperte">${n}</span>`:''}</button>
   <button data-a="tab" data-v="rev" aria-pressed="${V.tab==='rev'}">Revisioni ${V.rconta?`<span class="pill" aria-label="${V.rconta.proposta} in attesa">${V.rconta.proposta}</span>`:''}</button></div>
  <div id="pan">${V.tab==='utenti'?usersHtml():V.tab==='rev'?revHtml():segHtml()}</div>
  <p class="small mut">Account: ${esc(V.user&&V.user.email||'')} · <button class="btn" data-a="out" style="min-height:36px;padding:4px 10px">Esci (anche dall'app in questo browser)</button></p>`;
}

/* Utenti */
function usersHtml(){
 const res=V.res;
 return `<div class="cols"><div class="box">
   <h2>Utenti</h2>
   <form id="cerca" class="row" role="search">
    <label class="f">Cerca per nome utente o email<input type="search" name="q" value="${esc(V.q)}" minlength="2" maxlength="100" required autocomplete="off"></label>
    <button class="btn acc">Cerca</button></form>
   ${res==null?'<p class="mut small">Scrivi almeno 2 caratteri.</p>':!res.length?'<p class="mut">Nessun utente trovato.</p>':
    `<p class="small mut">${res.length===30?'Primi 30 risultati: scrivi di più per restringere.':res.length+(res.length===1?' utente':' utenti')}</p>
    <ul class="list">${res.map(u=>`<li><button data-a="user" data-id="${esc(u.id)}" aria-current="${V.sel===u.id}">
     <span><b>${esc(u.nome||'(senza nome)')}</b>${u.admin?' · admin':''}${u.cancellato_il?' · in cancellazione':''}<br><span class="small mut">${esc(u.email||'')}</span></span>
     <span class="small mut num">${N(u.xp)} XP</span></button></li>`).join('')}</ul>`}
  </div>
  ${staffHtml()}
  <div id="det" tabindex="-1">${V.det?detHtml(V.det):V.sel?'<div class="box"><p class="mut">Carico…</p></div>':''}</div></div>`;
}
function detHtml(d){
 const p=d.profilo||{},c=d.comuni||{},pc=d.percorsi||[];
 const opts=[...new Set([...Object.keys(V.percorsi).filter(id=>!['fisioterapia','medicina'].includes(id)||pc.some(x=>x.percorso===id)),...pc.map(x=>x.percorso)])];
 return `<div class="box">
  <h2 id="det-t">${esc(p.nome||p.email||'Utente')}</h2>
  <dl class="kv"><dt>Email</dt><dd>${esc(p.email||'—')}</dd><dt>XP totali</dt><dd class="num">${N(p.xp)}</dd>
   <dt>Risposte</dt><dd class="num">${N(p.giuste)} giuste, ${N(p.sbagliate)} sbagliate</dd><dt>Serie</dt><dd class="num">${N(p.serie)} giorni (ultimo: ${day(p.ultimo_giorno)})</dd>
   <dt>Iscritto il</dt><dd>${day(p.iscritto_il)}</dd>${p.cancellato_il?`<dt>Account</dt><dd>In cancellazione dal ${day(p.cancellato_il)}</dd>`:''}${p.admin?'<dt>Ruolo</dt><dd>Amministratore</dd>':''}</dl>
  ${accHtml()}
  <h3>Progressi per percorso</h3>
  ${pc.length?`<div class="tw"><table><thead><tr><th scope="col">Percorso</th><th scope="col" class="n">XP</th><th scope="col" class="n">Passi fatti</th><th scope="col" class="n">Satelliti accesi ed esami</th><th scope="col">Ultimo progresso</th></tr></thead>
   <tbody>${pc.map(x=>`<tr><th scope="row">${esc(pName(x.percorso))}</th><td class="n">${x.xp==null?'—':N(x.xp)}</td><td class="n">${N(x.passi_fatti)}</td><td class="n">${N(x.nodi_accesi)}</td><td>${day(x.ultimo)}</td></tr>`).join('')}</tbody></table></div>`
   :'<p class="mut">Nessun progresso del percorso salvato online.</p>'}
  <h3>In comune tra i percorsi</h3>
  <dl class="kv"><dt>Maestria</dt><dd class="num">${N(c.maestria)} strutture (${N(c.maestria_piena)} al massimo)</dd><dt>Ripasso</dt><dd class="num">${N(c.ripasso)} nel calendario</dd>
   <dt>Partite</dt><dd class="num">${N(c.partite)} (ultima: ${day(c.ultima_partita)})</dd><dt>Badge</dt><dd class="num">${N(c.badge)}</dd>
   <dt>Punti Flotta</dt><dd class="num">${N(c.punti_flotta)}</dd><dt>Segnalazioni inviate</dt><dd class="num">${N(c.segnalazioni)}</dd></dl>
  ${(d.azzeramenti||[]).length?`<h3>Azzeramenti fatti</h3><ul>${d.azzeramenti.map(z=>`<li>${esc(pName(z.ambito))} · ${dt(z.il)}${z.da?' · da '+esc(z.da):''}</li>`).join('')}</ul>`:''}
  ${ruoloHtml(p)}
  <div class="warnbox"><h3>Azzera i progressi</h3>
   <p class="small">Solo su richiesta della persona. Vale anche sui suoi telefoni: alla prossima sincronizzazione l'app cancella la stessa parte.</p>
   <div class="row"><label class="f">Che cosa azzerare<select id="amb">${opts.map(id=>`<option value="${esc(id)}">${esc(pName(id))}</option>`).join('')}<option value="tutto">Tutto (tutti i percorsi e i dati in comune)</option></select></label>
   <button class="btn bad" data-a="reset">Azzera…</button></div></div>
 </div>`;
}
function resetDialog(amb){
 const p=V.det.profilo||{},who=p.nome||p.email||'questo utente',tutto=amb==='tutto';
 const dlg=$('conferma');
 dlg.innerHTML=`<form method="dialog" id="conf-f">
  <h2 id="conf-t">Azzerare ${tutto?'tutti i progressi':'il percorso «'+esc(pName(amb))+'»'} di ${esc(who)}?</h2>
  <p>Si cancellano:</p>
  <ul>${tutto?'<li>XP, risposte giuste e sbagliate, serie di giorni</li><li>maestria e calendario del ripasso</li><li>passi, satelliti ed esami di tutti i percorsi</li><li>punti della Flotta, partite giocate e badge</li>'
   :`<li>satelliti accesi ed esami del percorso${amb==='base'?' e i passi fatti':''}</li><li>gli XP del percorso (tolti anche dal totale)</li>`}</ul>
  ${tutto?'':'<p class="small mut">Maestria e ripasso sono in comune tra i percorsi e restano: i passi già completati possono tornare fatti da soli.</p>'}
  <p>Restano account, nome, foto, amici, casate, equipaggi e impostazioni.${tutto?' Attenzione: XP, maestria, partite e badge sono in comune con BodyMania (stesso account) e si azzerano anche lì.':''}</p>
  <p><b>Non si può annullare.</b></p>
  <label class="f">Per confermare scrivi AZZERA<input type="text" id="conf-in" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>
  <div class="row"><button class="btn" value="no" formnovalidate>Annulla</button><button class="btn bad" id="conf-ok" value="si" disabled>Azzera</button></div></form>`;
 const inp=$('conf-in'),okb=$('conf-ok');
 inp.addEventListener('input',()=>{okb.disabled=inp.value.trim()!=='AZZERA';});
 dlg.onclose=async()=>{if(dlg.returnValue!=='si'||inp.value.trim()!=='AZZERA'){$('det')?.querySelector('[data-a=reset]')?.focus();return;}
  say('Azzero…');
  const {data,error}=await V.sb.rpc('dextera_admin_azzera',{p_id:p.id,p_ambito:amb,p_conferma:'AZZERA'});
  if(error){status(errText(error),true);return;}
  await loadUser(p.id,true);
  say('Fatto: '+(tutto?'tutti i progressi':'il percorso «'+pName(amb)+'»')+' di '+who+' azzerati'+(data&&data.xp?' ('+N(data.xp)+' XP tolti)':'')+'.');
 };
 dlg.returnValue='';dlg.showModal();inp.focus();
}

/* Segnalazioni */
function segHtml(){
 const s=V.seg;
 return `<div class="box"><h2>Segnalazioni</h2>
  <div class="seg" role="group" aria-label="Filtra per stato">${Object.entries(FILT).map(([k,t])=>`<button data-a="filt" data-v="${k}" aria-pressed="${V.filt===k}">${t}</button>`).join('')}</div></div>
  ${s==null?'<p class="mut">Carico…</p>':`
  <section class="box" aria-labelledby="se-t"><h2 id="se-t">Errori nei contenuti <span class="pill">${s.errori.length}</span></h2>
   <p class="small mut">«Segnala un errore» nelle lezioni. Un dato segnalato da 2 persone esce dalle lezioni finché le segnalazioni restano aperte.</p>
   ${s.errori.length?s.errori.map(errHtml).join(''):'<p class="mut">Nessuna.</p>'}</section>
  <section class="box" aria-labelledby="sg-t"><h2 id="sg-t">Gruppi: annunci, banner e copertine <span class="pill">${s.gruppi.length}</span></h2>
   <p class="small mut">Con 2 segnalazioni il contenuto si nasconde. Risolta = rimosso per sempre; scartata = approvato, torna visibile e non si può più nascondere con le segnalazioni.</p>
   ${s.gruppi.length?s.gruppi.map(grHtml).join(''):'<p class="mut">Nessuna.</p>'}</section>`}`;
}
const noteHtml=x=>`<label class="f">Nota (la vedono solo gli amministratori)<textarea name="nota" maxlength="1000">${esc(x.nota_admin||'')}</textarea></label>
 ${x.nota_admin?`<p class="small mut">Nota di ${esc(x.nota_da||'?')} · ${dt(x.nota_il)}</p>`:''}`;
function errHtml(e){
 return `<form class="item" data-f="errore" data-id="${esc(e.id)}" aria-labelledby="e-${esc(e.id)}">
  <header><code id="e-${esc(e.id)}">${esc(e.dato)}</code><span class="tag ${esc(e.stato)}">${esc(STATI[e.stato]||e.stato)}</span></header>
  <p class="small mut">Da ${esc(e.autore||'utente senza nome')} · ${dt(e.creato_il)}${e.persone>1?` · ${N(e.persone)} persone segnalano questo dato`:''}</p>
  ${e.nota?`<p class="quote">${esc(e.nota)}</p>`:'<p class="small mut">Senza commento.</p>'}
  ${e.valore?`<details><summary class="small">Testo mostrato allo studente</summary><p class="quote">${esc(e.valore)}</p></details>`:''}
  <label class="f">Stato<select name="stato">${Object.entries(STATI).map(([k,t])=>`<option value="${k}"${k===e.stato?' selected':''}>${t}</option>`).join('')}</select></label>
  ${e.aperte_stesso_dato>0?`<label class="ck"><input type="checkbox" name="tutte" checked> Cambia anche ${e.aperte_stesso_dato==1?'l\'altra segnalazione aperta':'le altre '+N(e.aperte_stesso_dato)+' segnalazioni aperte'} su questo dato</label>`:''}
  ${noteHtml(e)}
  <div class="row"><button class="btn acc">Salva</button></div></form>`;
}
const isImg=s=>/^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(s||'');
function grHtml(g){
 const open=g.stato==='aperta',mot=(g.motivi||[]).filter(Boolean);
 return `<form class="item" data-f="gruppi" data-id="${esc(g.id)}" aria-labelledby="g-${esc(g.id)}">
  <header><h3 id="g-${esc(g.id)}">${esc(TIPI_G[g.tipo]||g.tipo)} · ${esc(g.gruppo||'')}</h3><span class="tag ${esc(g.stato)}">${esc(STATI[g.stato]||g.stato)}</span></header>
  <p class="small mut">Messo da ${esc(g.autore||'?')} · segnalato il ${dt(g.creato_il)}${g.deciso_il?' · deciso il '+dt(g.deciso_il):''}${open?` · ${N(g.segnalazioni)} ${g.segnalazioni==1?'segnalazione':'segnalazioni'}`:''}${g.nascosto?' · <b>nascosto</b> finché non decidi':''}</p>
  ${mot.length?`<p class="small">Motivi: ${mot.map(esc).join(' · ')}</p>`:''}
  ${g.contenuto?(isImg(g.contenuto)?`<div class="quote"><img src="${g.contenuto}" alt="Immagine segnalata (${esc(TIPI_G[g.tipo]||g.tipo)})"></div>`:`<p class="quote">${esc(g.contenuto)}</p>`)
   :open?'<p class="small mut">Il contenuto non c\'è più (è stato cambiato o tolto).</p>':''}
  ${open?`<div class="row"><button class="btn bad" type="button" data-a="dec" data-v="risolta">Risolta: rimuovi per sempre</button>
   <button class="btn" type="button" data-a="dec" data-v="scartata">Scartata: approva e rimetti</button></div>`:''}
  ${noteHtml(g)}
  <div class="row"><button class="btn acc">Salva la nota</button></div></form>`;
}

/* ---------- dati ---------- */
async function search(q){
 V.q=q;V.busy=true;say('Cerco…');
 const {data,error}=await V.sb.rpc('dextera_admin_cerca',{p_q:q});
 V.busy=false;
 if(error){status(errText(error),true);return;}
 V.res=data||[];render();say(V.res.length?V.res.length+(V.res.length===1?' utente trovato.':' utenti trovati.'):'Nessun utente trovato.');
 document.querySelector('#cerca input')?.focus();
}
async function loadUser(id,keep){
 V.sel=id;if(!keep){V.det=null;V.acc=null;}render();
 loadAcc(id);
 const {data,error}=await V.sb.rpc('dextera_admin_utente',{p_id:id});
 if(error){status(errText(error),true);return;}
 V.det=data;render();
 if(!keep){const t=$('det-t');if(t){t.tabIndex=-1;t.focus();t.scrollIntoView({block:'start'});}}
}
async function loadConta(){
 const {data,error}=await V.sb.rpc('dextera_admin_segnalazioni',{p_stato:'aperta'});
 if(!error&&data){V.conta=data.conta;render();}
}
async function loadSeg(){
 V.seg=null;render();
 const {data,error}=await V.sb.rpc('dextera_admin_segnalazioni',{p_stato:V.filt});
 if(error){status(errText(error),true);V.seg={errori:[],gruppi:[]};render();return;}
 V.seg={errori:data.errori||[],gruppi:data.gruppi||[]};V.conta=data.conta;render();
}
async function saveReport(form,stato){
 const tipo=form.dataset.f,id=form.dataset.id,item=(V.seg[tipo==='errore'?'errori':'gruppi']||[]).find(x=>x.id===id)||{};
 const nota=form.elements.nota.value,st=stato||(form.elements.stato?form.elements.stato.value:null);
 const args={p_tipo:tipo,p_id:id,p_stato:st&&st!==item.stato?st:null,p_nota:nota.trim()===(item.nota_admin||'').trim()?null:nota,p_stesso_dato:!!(form.elements.tutte&&form.elements.tutte.checked)};
 if(args.p_stato==null&&args.p_nota==null){say('Niente da salvare.');return;}
 say('Salvo…');
 const {error}=await V.sb.rpc('dextera_admin_segnalazione',args);
 if(error){status(errText(error),true);return;}
 await loadSeg();
 say('Salvato'+(args.p_stato?': segnalazione '+STATI[args.p_stato].toLowerCase():'')+'.');
}
function decideDialog(form,stato){
 const dlg=$('conferma'),rim=stato==='risolta';
 dlg.innerHTML=`<form method="dialog"><h2 id="conf-t">${rim?'Rimuovere per sempre questo contenuto?':'Approvare questo contenuto?'}</h2>
  <p>${rim?'Il contenuto si toglie e non si potrà rimettere uguale.':'Il contenuto torna visibile e non si potrà più nascondere con le segnalazioni.'} La decisione non si cambia.</p>
  <div class="row"><button class="btn" value="no">Annulla</button><button class="btn ${rim?'bad':'acc'}" value="si">${rim?'Rimuovi':'Approva'}</button></div></form>`;
 dlg.onclose=()=>{if(dlg.returnValue==='si')saveReport(form,stato);else form.querySelector(`[data-a=dec][data-v=${stato}]`)?.focus();};
 dlg.returnValue='';dlg.showModal();dlg.querySelector('button[value=no]').focus();
}

/* ---------- ruoli dello staff (rilascio 2) ---------- */
const NOMI_T={ossa:'Ossa',reperi:'Reperi',muscoli:'Muscoli',encefalo:'Encefalo',
 'nervi-cranici':'Nervi cranici',torace:'Cuore, vasi e polmoni',gruppi:'Gruppi',casi:'Casi clinici',neuro:'Neurologia',correzioni:'Correzioni alla fonte',
 'ucbm-biologia':'UCBM Biologia','ucbm-chimica':'UCBM Chimica','ucbm-fisica':'UCBM Fisica','mcb-patologia':'MCB Patologia',
 'mcb-terapie':'MCB Terapie','mcb-scienze':'MCB Scienze','mcb-igiene':'MCB Igiene','mcb-apparati':'MCB Altri apparati'};
const RUOLI={admin:'Amministratore',revisore:'Docente revisore'};
function staffHtml(){
 const st=V.staff;
 if(st==null)return '';
 if(st.err)return `<div class="box"><h2>Docenti e amministratori</h2><p class="msg err">${esc(st.err)}</p></div>`;
 return `<div class="box"><h2>Docenti e amministratori</h2>
  <p class="small mut">Per dare un ruolo cerca la persona qui sopra, aprila e scegli il ruolo in fondo alla scheda.</p>
  <ul class="list">${st.map(x=>`<li><button data-a="user" data-id="${esc(x.id)}" aria-current="${V.sel===x.id}">
   <span><b>${esc(x.nome||x.username||x.email)}</b> · ${esc(RUOLI[x.ruolo]||x.ruolo)}<br><span class="small mut">${x.ruolo==='admin'?'Tutti i dati':(x.aree||[]).length?x.aree.map(t=>esc(NOMI_T[t]||t)).join(', '):'Nessuna area'}</span></span>
   <span class="small mut num">${x.aperte?N(x.aperte)+' in attesa':''}</span></button></li>`).join('')}</ul></div>`;
}
function ruoloHtml(p){
 if(V.staff&&V.staff.err)return '';
 const me=V.user&&p.id===V.user.id,cur=(V.staff||[]).find(x=>x.id===p.id)||{};
 return `<form class="box" id="ruolo" data-id="${esc(p.id)}" aria-labelledby="ru-t" style="padding:12px;background:var(--bg)">
  <h3 id="ru-t">Ruolo nel gestionale</h3>
  ${me?'<p class="small mut">È il tuo account: il ruolo lo può cambiare solo un altro amministratore.</p>':''}
  <label class="f">Ruolo<select name="ruolo"${me?' disabled':''}><option value="">Nessuno (utente normale)</option>${Object.entries(RUOLI).map(([k,t])=>`<option value="${k}"${cur.ruolo===k?' selected':''}>${t}</option>`).join('')}</select></label>
  <label class="f">Nome che vedono gli altri amministratori (es. Prof.ssa Rossi)<input type="text" name="nome" maxlength="80" value="${esc(cur.nome||'')}"${me?' disabled':''}></label>
  <label class="f">Descrizione dell'area (facoltativa)<input type="text" name="area" maxlength="200" value="${esc(cur.area||'')}"${me?' disabled':''}></label>
  <fieldset style="border:1px solid var(--line);border-radius:10px;padding:8px 12px"${me?' disabled':''}><legend class="small">Aree che può segnare (solo per il docente revisore; l'amministratore le ha tutte)</legend>
   <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(11rem,1fr));gap:0 12px">${Object.entries(NOMI_T).map(([k,t])=>`<label class="ck"><input type="checkbox" name="aree" value="${k}"${(cur.aree||[]).includes(k)?' checked':''}> ${esc(t)}</label>`).join('')}</div></fieldset>
  <div class="row"><button class="btn acc"${me?' disabled':''}>Salva il ruolo</button></div></form>`;
}
async function loadStaff(){
 const {data,error}=await V.sb.rpc('dextera_admin_staff');
 V.staff=error?{err:/PGRST202|Could not find the function|schema cache/i.test((error.message||'')+' '+(error.code||''))?'Sul server manca il file '+SQL2+': l\'autore deve applicarlo dallo SQL Editor di Supabase.':errText(error)}:data||[];
 if(V.tab==='utenti')render();
}
async function saveRuolo(f){
 const ruolo=f.ruolo.value||null,aree=[...f.querySelectorAll('[name=aree]:checked')].map(x=>x.value);
 if(ruolo==='revisore'&&!aree.length&&!confirm('Nessuna area scelta: il docente potrà solo leggere. Salvare lo stesso?'))return;
 if(ruolo==='admin'&&!confirm('Un amministratore vede tutti gli utenti, può azzerare i progressi e accettare le correzioni. Confermi?'))return;
 say('Salvo il ruolo…');
 const {error}=await V.sb.rpc('dextera_admin_ruolo',{p_user:f.dataset.id,p_ruolo:ruolo,p_nome:f.nome.value,p_area:f.area.value,p_aree:aree});
 if(error){status(errText(error),true);return;}
 await loadStaff();await loadUser(f.dataset.id,true);
 say(ruolo?'Ruolo salvato: '+RUOLI[ruolo].toLowerCase()+'.':'Ruolo tolto.');
}


/* ---------- accesso: per aiutare chi non riesce a entrare (file 20261202090000_dextera_accesso.sql) ---------- */
// Lo stato viene dal server (dextera_admin_accesso). Le email (nuova password, conferma) partono da qui con le funzioni normali di
// Supabase Auth, con un client a parte in modalità «implicit»: con il flusso PKCE il codice segreto resterebbe in questo browser e il
// link non funzionerebbe sul telefono della persona. Il link porta all'app (../), che riconosce l'accesso nell'indirizzo.
const AZIONI={conferma_email:'Email confermata a mano',email_password:'Mandata l\'email per la password',email_conferma:'Rimandata l\'email di conferma',
 scollega:'Scollegata da tutti i dispositivi',ripristina:'Account ripristinato'};
function devName(ua){
 ua=String(ua||'');if(!ua)return 'Dispositivo sconosciuto';
 const os=/iPhone/.test(ua)?'iPhone':/iPad/.test(ua)?'iPad':/Android/.test(ua)?'Android':/Macintosh|Mac OS X/.test(ua)?'Mac':/Windows/.test(ua)?'Windows':/Linux/.test(ua)?'Linux':'';
 const br=/EdgiOS|Edg\//.test(ua)?'Edge':/SamsungBrowser/.test(ua)?'Samsung Internet':/CriOS|Chrome\//.test(ua)?'Chrome':/FxiOS|Firefox\//.test(ua)?'Firefox':/Safari\//.test(ua)?'Safari':'';
 return [os,br].filter(Boolean).join(' · ')||ua.slice(0,60);
}
function accHtml(){
 const a=V.acc;
 if(a==null)return '<h3>Accesso</h3><p class="mut small">Carico…</p>';
 if(a.err)return `<h3>Accesso</h3><p class="msg err">${esc(a.err)}</p>`;
 const m=a.metodi||[],google=m.includes('google'),email=a.password||m.includes('email');
 const come=email&&google?'Email e password, e Google':google?'Solo Google':email?'Email e password':'—';
 const ses=a.sessioni||[],fine=a.cancellato_il?new Date(new Date(a.cancellato_il).getTime()+30*864e5).toISOString():null;
 const btn=(act,t,cls='')=>`<button type="button" class="btn ${cls}" data-a="${act}">${t}</button>`;
 return `<section aria-labelledby="acc-t"><h3 id="acc-t">Accesso</h3>
  <dl class="kv">
   <dt>Email confermata</dt><dd>${a.email_confermata_il?'Sì, il '+day(a.email_confermata_il):'<b>No</b>: non può entrare con email e password finché non la conferma'}</dd>
   <dt>Come entra</dt><dd>${esc(come)}</dd>
   <dt>Password</dt><dd>${a.password?'Sì':'No'+(google?' (entra con Google: può aggiungerla nel Profilo o con l\'email qui sotto)':'')}</dd>
   <dt>Ultimo accesso</dt><dd>${dt(a.ultimo_accesso)}</dd>
   ${a.cancellato_il?`<dt>Account</dt><dd><b>In cancellazione</b> dal ${day(a.cancellato_il)}: sparisce per sempre il ${day(fine)}</dd>`:a.bloccato_fino?`<dt>Account</dt><dd><b>Bloccato</b></dd>`:''}
   <dt>Dispositivi collegati</dt><dd>${ses.length?ses.length:'Nessuno'}</dd></dl>
  ${ses.length?`<ul class="small">${ses.map(x=>`<li>${esc(devName(x.dispositivo))} · usato ${dt(x.usata)}</li>`).join('')}</ul>`:''}
  ${a.io?'<p class="small mut">È il tuo account.</p>':''}
  <div class="row" style="flex-wrap:wrap">
   ${a.email_confermata_il?'':btn('aconf','Conferma l\'email','acc')+btn('aresend','Rimanda l\'email di conferma')}
   ${a.cancellato_il?btn('arip','Ripristina l\'account','acc'):btn('apw',a.password?'Manda l\'email per una nuova password':'Manda l\'email per scegliere una password')}
   ${ses.length&&!a.io?btn('aout','Scollega da tutti i dispositivi','bad'):''}
  </div>
  <p class="small mut">Le email arrivano da Supabase: se non le trova, controlli nello spam. Con il piano gratuito se ne possono mandare poche all'ora.</p>
  ${(a.registro||[]).length?`<h4 style="margin:.6em 0 .2em">Azioni sull'account</h4><ul class="small">${a.registro.map(r=>`<li>${esc(AZIONI[r.azione]||r.azione)}${r.esito?' ('+esc(r.esito)+')':''} · ${dt(r.il)}${r.da?' · '+esc(r.da):''}</li>`).join('')}</ul>`:''}
 </section>`;
}
async function loadAcc(id){
 const {data,error}=await V.sb.rpc('dextera_admin_accesso',{p_id:id});
 if(V.sel!==id)return;
 V.acc=error?{err:/PGRST202|Could not find the function|schema cache/i.test((error.message||'')+' '+(error.code||''))?'Sul server manca il file '+SQL3+': l\'autore deve applicarlo dallo SQL Editor di Supabase.':errText(error)}:data;
 if(V.tab==='utenti'&&V.det)render();
}
let mailer=null;
const mail=()=>mailer||(mailer=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,flowType:'implicit',storageKey:'dextera-invio'}}));
const appUrl=()=>new URL('../',location.href).href;
function mailErr(e){const m=(e&&(e.code||'')+' '+(e.message||''))||'';
 return /rate|429|too many/i.test(m+' '+(e&&e.status))?'Troppe email in poco tempo: Supabase ne manda poche all\'ora con il piano gratuito. Riprova più tardi.':errText(e);}
async function accAction(act){
 const a=V.acc,id=V.sel,p=(V.det&&V.det.profilo)||{},who=p.nome||a.email;
 const focus=()=>{const e=document.querySelector(`[data-a=${act}]`)||document.getElementById('acc-t');if(e){if(e.id==='acc-t')e.tabIndex=-1;e.focus();}};
 const done=async t=>{await loadAcc(id);say(t);focus();};
 if(act==='aconf'){if(!confirm('Confermare a mano l\'email di '+who+'? Fallo solo se sei sicuro che l\'indirizzo sia suo.'))return;
  say('Confermo…');const {data,error}=await V.sb.rpc('dextera_admin_conferma_email',{p_id:id});if(error){status(errText(error),true);return;}
  await done(data==='gia'?'L\'email era già confermata.':'Email confermata: ora può entrare con email e password.');}
 else if(act==='aout'){if(!confirm('Scollegare '+who+' da tutti i dispositivi? Vale anche per BodyMania (stesso account). Per rientrare dovrà fare di nuovo l\'accesso (entro un\'ora al massimo).'))return;
  say('Scollego…');const {data,error}=await V.sb.rpc('dextera_admin_scollega',{p_id:id});if(error){status(errText(error),true);return;}
  await done('Scollegato da '+N(data)+(data===1?' dispositivo.':' dispositivi.'));}
 else if(act==='arip'){if(!confirm('Ripristinare l\'account di '+who+'? Potrà entrare di nuovo; le amicizie cancellate non tornano.'))return;
  say('Ripristino…');const {data,error}=await V.sb.rpc('dextera_admin_ripristina',{p_id:id});if(error){status(errText(error),true);return;}
  await loadUser(id,true);say(String(data||'Account ripristinato.'));focus();}
 else if(act==='apw'||act==='aresend'){
  if(!a.email){status('Questo account non ha un\'email.',true);return;}
  if(!confirm((act==='apw'?'Mandare a '+a.email+' l\'email per scegliere una nuova password?':'Rimandare a '+a.email+' l\'email di conferma?')))return;
  say('Mando l\'email…');
  let error;
  try{({error}=act==='apw'?await mail().auth.resetPasswordForEmail(a.email,{redirectTo:appUrl()})
    :await mail().auth.resend({type:'signup',email:a.email,options:{emailRedirectTo:appUrl()}}));}catch(e){error=e;}
  if(error){status(mailErr(error),true);return;}
  await V.sb.rpc('dextera_admin_registra',{p_id:id,p_azione:act==='apw'?'email_password':'email_conferma'});
  await done(act==='apw'?'Email mandata a '+a.email+': il link apre l\'app e chiede la nuova password.':'Email di conferma rimandata a '+a.email+'.');}
}

/* ---------- revisioni dei docenti (rilascio 2) ---------- */
// Le proposte arrivano dalla pagina revisione/. Accettando, la pagina calcola i punti dei contenuti da cambiare con content/fonti.json
// (generato da testi.py: dove finisce ogni dato) e li salva con la decisione: da lì l'app li applica (js/correzioni.js).
const RFILT={proposta:'In attesa',accettata:'Accettate',entrata:'Entrate in testi/',respinta:'Respinte',annullata:'Annullate',tutte:'Tutte'};
const AZ={verificato:'Dice che è giusto',correzione:'Propone una correzione',sbagliato:'Dice che è sbagliato'};
const ESITI={verificato:'Verificato',corretto:'Corretto',segnalato:'Segnalato (tolto dalle lezioni)'};
const SEP=' | ',testo=v=>Array.isArray(v)?v.join(SEP):v==null?'':String(v);
const TESTI={},FONTI={d:null};
// voce e campo di un dato: l'ultimo pezzo dell'id è il campo (le correzioni alla fonte non hanno campi)
async function testi(tipo){
 TESTI[tipo]??=fetch('../testi/'+tipo+'.json',{cache:'no-cache'}).then(r=>r.json()).catch(()=>null);
 return TESTI[tipo];
}
async function datoInfo(r){
 const F=await testi(r.tipo);if(!F)return {};
 const i=r.dato.lastIndexOf('.'),vid=r.dato.slice(0,i),c=r.dato.slice(i+1);
 const v=F.voci.find(x=>x.id===vid),w=v?null:F.voci.find(x=>x.id===r.dato);
 if(v&&v.dati&&v.dati[c])return {voce:v.dati.nome?.valore||v.ref||v.id,campo:(F.campi||{})[c]||c,c,d:v.dati[c]};
 if(w)return {voce:w.id,campo:'Motivo',c:'motivo',d:{valore:w.motivo,fonte:w.fonte,stato:w.stato}};
 return {};
}
async function fonti(){
 FONTI.d??=fetch('../content/fonti.json',{cache:'no-cache'}).then(r=>r.json()).catch(()=>null);
 return FONTI.d;
}
function revHtml(){
 const L=V.rev;
 return `<div class="box"><h2>Revisioni dei docenti</h2>
  <p class="small mut">I docenti segnano i dati dalla <a href="../revisione/">pagina di revisione</a>. Quello che accetti vale subito nell'app (alla prossima apertura con la rete) e resta nello storico.</p>
  <div class="seg" role="group" aria-label="Filtra per stato" style="flex-wrap:wrap">${Object.entries(RFILT).map(([k,t])=>`<button data-a="rfilt" data-v="${k}" aria-pressed="${V.rf===k}">${t}${V.rconta&&V.rconta[k]!=null?` <span class="pill">${V.rconta[k]}</span>`:''}</button>`).join('')}</div>
  <form id="rcerca" class="row" role="search"><label class="f">Cerca per id del dato o tipo (es. soleus, muscoli)<input type="search" name="q" value="${esc(V.rq)}" maxlength="100" autocomplete="off"></label><button class="btn">Filtra</button></form>
  ${V.rf==='accettata'&&L&&L.length?`<div class="row"><button class="btn" data-a="rcsv">Esporta per testi/ (CSV)</button><button class="btn" data-a="rentrate">Segna tutte come entrate…</button></div>
   <p class="small mut">Quando vuoi fissarle nei file del repository: esporta il CSV e passalo all'autore (o a Claude) per <code>importa_revisione.py</code>; dopo la pubblicazione dei contenuti nuovi segnale «entrate» con quella versione.</p>`:''}</div>
  ${L==null?'<p class="mut">Carico…</p>':L.err?`<p class="msg err">${esc(L.err)}</p>`:!L.length?'<p class="mut">Nessuna revisione.</p>':L.map(revItem).join('')}`;
}
function revItem(r){
 const I=r.info||{},cur=I.d?testo(I.d.valore):'',cambiato=I.d&&r.prima!=null&&JSON.stringify(r.prima)!==JSON.stringify(I.d.valore);
 const st=r.stato==='accettata'&&r.versione?'entrata':r.stato,TAG={proposta:'aperta',accettata:'risolta',entrata:'risolta',respinta:'scartata',annullata:'scartata'};
 return `<article class="item" aria-labelledby="r-${esc(r.id)}">
  <header><h3 id="r-${esc(r.id)}">${esc(I.voce||r.dato)}${I.campo?' · '+esc(I.campo):''}</h3><span class="tag ${TAG[st]}">${esc(RFILT[st]||st)}</span></header>
  <p class="small"><code>${esc(r.dato)}</code> · ${esc(NOMI_T[r.tipo]||r.tipo)}</p>
  <p class="small mut">${esc(r.docente_nome||'Docente')} · ${dt(r.aggiornato_il)} · <b>${esc(AZ[r.azione]||r.azione)}</b></p>
  ${I.d?`<p class="small">Valore attuale in testi/ (fonte ${esc(I.d.fonte||'?')}, ${esc(I.d.stato||'?')}):</p><p class="quote">${esc(cur)||'<i>(vuoto)</i>'}</p>`:'<p class="small mut">Il dato non c\'è più in testi/.</p>'}
  ${cambiato?`<p class="msg err small">Il valore è cambiato da quando il docente l'ha visto. Lui vedeva: «${esc(testo(r.prima))}»</p>`:''}
  ${r.azione==='correzione'?`<p class="small">Proposto:</p><p class="quote"><b>${esc(testo(r.valore))}</b></p>`:''}
  ${r.nota?`<p class="small">Nota del docente:</p><p class="quote">${esc(r.nota)}</p>`:''}
  ${r.stato!=='proposta'?`<p class="small mut">Deciso il ${dt(r.deciso_il)}${r.deciso_da_nome?' da '+esc(r.deciso_da_nome):''}${r.esito?' · '+esc(ESITI[r.esito]):''}${r.versione?' · entrata nei contenuti '+N(r.versione):''}${r.stato==='accettata'&&!r.versione?' · '+N(r.ops_n)+' punti dei contenuti':''}</p>
   ${r.finale!=null?`<p class="small">Pubblicato:</p><p class="quote"><b>${esc(testo(r.finale))}</b></p>`:''}${r.nota_admin?`<p class="small">Nota: ${esc(r.nota_admin)}</p>`:''}`:''}
  <div class="row">${r.stato==='proposta'?`<button class="btn acc" data-a="racc" data-id="${esc(r.id)}">Accetta…</button><button class="btn" data-a="rresp" data-id="${esc(r.id)}">Respingi…</button>`
   :r.stato==='accettata'&&!r.versione?`<button class="btn" data-a="rann" data-id="${esc(r.id)}">Annulla…</button><button class="btn" data-a="rent" data-id="${esc(r.id)}">Segna entrata…</button>`:''}</div></article>`;
}
async function loadRconta(){
 const {data,error}=await V.sb.rpc('dextera_admin_revisioni',{p_stato:'proposta',p_q:null});
 if(!error&&data){V.rconta=data.conta;render();}
}
async function loadRev(){
 V.rev=null;render();
 const {data,error}=await V.sb.rpc('dextera_admin_revisioni',{p_stato:V.rf,p_q:V.rq||null});
 if(error){V.rev={err:/PGRST202|Could not find the function|schema cache/i.test((error.message||'')+' '+(error.code||''))?'Sul server manca il file '+SQL2+': l\'autore deve applicarlo dallo SQL Editor di Supabase.':errText(error)};render();return;}
 const L=data.revisioni||[];V.rconta=data.conta;
 await Promise.all(L.map(async r=>{r.info=await datoInfo(r);}));
 V.rev=L;render();
}
// valore scritto nella finestra: gli elenchi a «|», nelle risposte scritte dei quesiti i numeri restano numeri
function valoreDi(I,t){
 if(!Array.isArray(I.d?.valore))return t.trim();
 let l=t.split('|').map(x=>x.trim()).filter(Boolean);
 if(I.c==='scritta')l=l.map(x=>/^[-+]?\d+([.,]\d+)?$/.test(x)?Number(x.replace(',','.')):x);
 return l;
}
const oggi=()=>new Date().toISOString().slice(0,10);
async function opsDi(r,esito,finale){
 const ops=[{f:'content/lezioni.json',p:['stati',r.dato],v:esito==='segnalato'?['segnalato']:[esito,oggi()]}];
 let fuori=false;
 if(esito==='corretto'){
  const F=await fonti();if(!F)throw new Error('Non riesco a leggere content/fonti.json: riprova con la connessione.');
  const L=F.d[r.dato]||[];fuori=!L.length;
  for(const [fi,...p] of L)ops.push({f:F.files[fi],p,prima:r.info?.d?.valore??null,v:finale});
 }
 return {ops,fuori};
}
function revDialog(r,az){
 const dlg=$('conferma'),I=r.info||{},lista=Array.isArray(I.d?.valore);
 const acc=az==='racc',def=r.azione==='verificato'?'verificato':r.azione==='correzione'?'corretto':'';
 dlg.innerHTML=`<form method="dialog" id="rd"><h2 id="conf-t">${acc?'Accettare':az==='rresp'?'Respingere':az==='rann'?'Annullare':'Segnare come entrata'} · ${esc(I.voce||r.dato)}${I.campo?' · '+esc(I.campo):''}</h2>
  ${acc?`<fieldset style="border:0;padding:0;margin:0"><legend class="small">Che cosa pubblicare</legend>
    <label class="ck"><input type="radio" name="esito" value="verificato"${def==='verificato'?' checked':''}> Il dato è giusto: segnalo verificato</label>
    <label class="ck"><input type="radio" name="esito" value="corretto"${def==='corretto'?' checked':''}> Correggo il dato con il valore qui sotto</label>
    <label class="ck"><input type="radio" name="esito" value="segnalato"${def===''?' checked':''}> Lo segnalo: esce dalle lezioni finché non è corretto</label></fieldset>
   <label class="f">Valore da pubblicare${lista?' (elementi separati da |)':''}<textarea name="finale" rows="4">${esc(testo(r.azione==='correzione'?r.valore:I.d?.valore))}</textarea></label>
   <p class="small mut">Vale subito nell'app per tutti, alla prossima apertura con la rete.</p>`
   :az==='rent'?`<p>La correzione è già nei file di testi/ e nei contenuti pubblicati? L'app smette di applicarla da sola.</p>
   <label class="f">Versione dei contenuti in cui è entrata<input type="number" name="ver" min="1" value="${esc(V.cver||'')}" required></label>`
   :az==='rann'?'<p>L\'app smette di applicarla: torna il valore di testi/.</p>':'<p>Il docente vede che la proposta non è stata accettata, con la nota.</p>'}
  ${az!=='rent'?`<label class="f">Nota (la vede il docente)<textarea name="nota" maxlength="1000"></textarea></label>`:''}
  <p class="msg err" id="rd-err" hidden></p>
  <div class="row"><button class="btn" value="no" formnovalidate>Chiudi</button><button class="btn ${az==='rann'||az==='rresp'?'bad':'acc'}" value="si">${acc?'Accetta e pubblica':az==='rresp'?'Respingi':az==='rann'?'Annulla la correzione':'Segna entrata'}</button></div></form>`;
 const f=$('rd'),sync=()=>{if(acc){const t=f.finale;t.closest('label').hidden=f.esito.value!=='corretto';}};
 if(acc){f.addEventListener('change',sync);sync();}
 f.addEventListener('submit',async e=>{
  if(e.submitter?.value!=='si')return;
  e.preventDefault();
  const err=$('rd-err');err.hidden=true;
  const args={p_id:r.id,p_azione:{racc:'accetta',rresp:'respingi',rann:'annulla',rent:'entrata'}[az],p_nota:f.nota?f.nota.value:null};
  try{
   if(acc){
    const es=f.esito.value;if(!es)throw new Error('Scegli che cosa pubblicare.');
    const fin=es==='corretto'?valoreDi(I,f.finale.value):null;
    if(es==='corretto'&&(!fin||!fin.length))throw new Error('Scrivi il valore da pubblicare.');
    const {ops,fuori}=await opsDi(r,es,fin);
    if(fuori&&!confirm('Questo dato non compare nei file dell\'app: nell\'app cambia solo lo stato, il valore nuovo arriva quando entra in testi/. Accettare lo stesso?'))return;
    Object.assign(args,{p_esito:es,p_finale:fin,p_ops:ops});
   }
   if(az==='rent'){const n=+f.ver.value;if(!(n>0))throw new Error('Scrivi la versione dei contenuti.');args.p_versione=n;}
   say('Salvo…');
   const {error}=await V.sb.rpc('dextera_admin_revisione',args);
   if(error)throw error;
   dlg.close('ok');await loadRev();
   say({racc:'Accettata: vale nell\'app dalla prossima apertura.',rresp:'Respinta.',rann:'Annullata: l\'app non la applica più.',rent:'Segnata come entrata.'}[az]);
  }catch(x){err.textContent=x.hint?errText(x):x.message||String(x);err.hidden=false;}
 });
 dlg.returnValue='';dlg.showModal();(f.querySelector('input:checked')||f.querySelector('textarea,input'))?.focus();
}
function csvAccettate(){
 const q=s=>{s=String(s??'');return /[;"\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
 const L=['id;tipo;voce;campo;valore;fonte;stato;esito;correzione;nota;revisore;data'];
 for(const r of V.rev){const I=r.info||{};if(!I.d)continue;
  L.push([r.dato,r.tipo,I.voce,I.campo,testo(I.d.valore),I.d.fonte,I.d.stato,r.esito==='verificato'?'giusto':'sbagliato',r.esito==='corretto'?testo(r.finale):'',
   [r.nota,r.nota_admin].filter(Boolean).join(' — '),r.docente_nome||'',(r.deciso_il||'').slice(0,10)].map(q).join(';'));}
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['﻿'+L.join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'}));
 a.download='dextera-revisioni-accettate-'+oggi()+'.csv';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);
 say('Esportate '+(L.length-1)+' revisioni.');
}
async function entrateTutte(){
 const n=prompt('Versione dei contenuti in cui sono entrate tutte le '+V.rev.length+' revisioni accettate:',V.cver||'');
 if(n==null)return;const v=+n;if(!(v>0)){status('Versione non valida.',true);return;}
 say('Salvo…');
 for(const r of V.rev){const {error}=await V.sb.rpc('dextera_admin_revisione',{p_id:r.id,p_azione:'entrata',p_versione:v});if(error){status(errText(error),true);break;}}
 await loadRev();say('Segnate come entrate nella versione '+v+'.');
}

/* ---------- eventi (delegati: la pagina si ridisegna spesso) ---------- */
document.addEventListener('submit',async e=>{
 const f=e.target;
 if(f.id==='login'){e.preventDefault();const b=f.querySelector('button');b.disabled=true;say('Accedo…');
  const {data,error}=await V.sb.auth.signInWithPassword({email:f.email.value.trim(),password:f.pw.value});
  if(error){showLogin(errText(error));say('');return;}
  V.user=data.user;await checkStaff();return;}
 if(f.id==='cerca'){e.preventDefault();const q=f.q.value.trim();if(q.length<2){status(HINT.dextera_ricerca,true);return;}search(q);return;}
 if(f.id==='ruolo'){e.preventDefault();saveRuolo(f);return;}
 if(f.id==='rcerca'){e.preventDefault();V.rq=f.q.value.trim();loadRev();return;}
 if(f.dataset.f){e.preventDefault();saveReport(f);}
});
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-a]');if(!b||b.closest('dialog'))return;
 const a=b.dataset.a;
 if(a==='tab'){V.tab=b.dataset.v;savePref();render();if(V.tab==='segn'&&!V.seg)loadSeg();if(V.tab==='rev'&&!V.rev)loadRev();if(V.tab==='utenti'&&!V.staff)loadStaff();document.querySelector(`[data-a=tab][data-v=${V.tab}]`)?.focus();}
 else if(a==='rfilt'){V.rf=b.dataset.v;savePref();await loadRev();document.querySelector(`[data-a=rfilt][data-v=${V.rf}]`)?.focus();say(RFILT[V.rf]+': '+(V.rev?.length||0)+'.');}
 else if(['racc','rresp','rann','rent'].includes(a))revDialog(V.rev.find(r=>r.id===b.dataset.id),a);
 else if(a==='rcsv')csvAccettate();
 else if(a==='rentrate')entrateTutte();
 else if(a==='filt'){V.filt=b.dataset.v;savePref();await loadSeg();document.querySelector(`[data-a=filt][data-v=${V.filt}]`)?.focus();say(FILT[V.filt]+': '+V.seg.errori.length+' errori, '+V.seg.gruppi.length+' dei gruppi.');}
 else if(a==='user')loadUser(b.dataset.id);
 else if(a==='reset')resetDialog($('amb').value);
 else if(['aconf','aresend','apw','aout','arip'].includes(a))accAction(a);
 else if(a==='dec')decideDialog(b.closest('form'),b.dataset.v);
 else if(a==='out'){await V.sb.auth.signOut({scope:'local'}).catch(()=>{});V.user=null;V.res=V.det=V.seg=V.rev=V.staff=V.acc=null;showLogin();}
});

start().catch(e=>status(errText(e),true));
