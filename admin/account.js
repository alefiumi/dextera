/* Gestionale: nuovi account (v0.128.0, file SQL 20261218090000_dextera_account.sql, Edge Function dextera-admin-account).
   La segreteria crea studenti e docenti delle classi; un amministratore anche docenti revisori, segreteria e amministratori.
   Una persona alla volta oppure da un elenco (CSV o righe incollate: email;nome;cognome;telefono, al massimo 200).
   Come entra la persona: con una password temporanea (email già confermata; la password si vede solo qui, una volta, e si scarica nel
   CSV delle credenziali; al primo accesso l'app chiede di sceglierne una e di accettare termini e informativa) oppure con l'invito per
   email (serve un SMTP personalizzato su Supabase: quello di prova manda solo agli indirizzi del team).
   L'account lo crea la Edge Function (chiave di servizio, solo sul server); ruolo, classe, iscrizione e anagrafica li mette poi questa
   pagina con le funzioni di sempre, che hanno i loro controlli. Un'email già registrata non si ricrea: si usa l'account che c'è (niente
   anagrafica, per non cancellare i dati che ha). */
export const SQL_A='supabase/migrations/20261218090000_dextera_account.sql';
const FN='dextera-admin-account',MAX=200;
let H=null; // {V, $, esc, status, say, errText, render, loadUser, NOMI_T}
export const initAccount=h=>{H=h;};

export const RUOLI_A={studente:['🎓','Studente','Usa l\'app; puoi metterlo in una classe e iscriverlo a un\'offerta.'],
 docente:['🏫','Docente di classe','Vede nel gestionale solo «Le mie classi» e l\'avanzamento dei suoi studenti. Scegli la classe qui sotto.'],
 revisore:['✍️','Docente revisore','Verifica i contenuti dalla pagina di revisione, nelle aree che scegli.'],
 segreteria:['🗂️','Amministrazione (segreteria)','Persone, classi, iscrizioni, documenti, attestati e messaggi. Al primo accesso al gestionale attiva la verifica in due passaggi.'],
 admin:['🛠️','Amministratore','Tutto il gestionale. Al primo accesso attiva la verifica in due passaggi.']};
const STAFF=['revisore','segreteria','admin'];
// v0.209.0 (chiesto dall'autore il 16/12/2026): si mette subito in un ente, come studente (occupa un posto) o con un ruolo dello staff
export const RUOLI_ENTE=[['membro','🎓 Studente dell\'ente (occupa un posto)'],['referente','Referente'],['amministrazione','Amministrazione (segreteria dell\'ente)'],
 ['ldm','LDM (contenuti e classi)'],['docente','Docente dell\'ente'],['collaboratore','Collaboratore (solo lettura)']];
// v0.209.0: ruoli nuovi (dextera_gestionale_conf().ruoli): quelli dell'ente si aggiungono all'elenco; quelli di Dextera (solo il super) sono un ruolo
// del gestionale con la loro base (amministratore o segreteria) più staff_role.profilo
// v0.209.2 (chiesto dall'autore il 16/12/2026): prima si sceglie per chi è l'account (Dextera o un ente), poi compaiono solo i ruoli di quella scelta
const NOME_E={membro:'Studente dell\'ente',referente:'Referente',amministrazione:'Amministrazione',ldm:'Learning development manager (LDM)',docente:'Docente dell\'ente',collaboratore:'Collaboratore'};
const nomeE=k=>NOME_E[k]||(nuovi('ente').find(r=>r.id===k)||{}).nome||k;
const DESC_E={membro:['🎓','Usa l\'app con le galassie dell\'ente e occupa un posto del contratto. Puoi iscriverlo a un\'offerta.'],
 referente:['🏢','Amministra l\'ente dentro il contratto e nomina lo staff. Vede il gestionale con le sezioni dell\'ente.'],
 amministrazione:['🗂️','Studenti con email e anagrafica, iscrizioni, rate e ricevute dell\'ente.'],ldm:['🧭','Offerta, badge, casate e classi dell\'ente.'],
 docente:['🏫','Solo le sue classi dell\'ente, in «Le mie classi».'],collaboratore:['👀','Vede gli studenti senza dati personali, senza cambiare nulla.']};
const nuovi=t=>((H.V.gconf&&H.V.gconf.ruoli)||[]).filter(r=>r.tipo===t);
export const ruoliEnte=()=>[...RUOLI_ENTE,...nuovi('ente').map(r=>[r.id,r.nome])];
const pers=s=>s.ruolo.startsWith('p:')?nuovi('dextera').find(r=>r.id===s.ruolo.slice(2)):null;
const baseR=s=>{const p=pers(s);return p?p.base:s.ruolo;};
const nomeR=s=>{const p=pers(s);return p?p.nome:(RUOLI_A[s.ruolo]||['',''])[1];};
// nell'ente: membro con dextera_admin_ente_membro, staff con dextera_ente_staff_salva (i controlli sono quelli di sempre)
export async function mettiNellEnte(sb,uid,ente,ruolo){
 if(!ente||!ruolo)return '';
 const {error}=ruolo==='membro'?await sb.rpc('dextera_admin_ente_membro',{p_ente:ente,p_user:uid,p_dentro:true})
  :await sb.rpc('dextera_ente_staff_salva',{p_ente:ente,p_email:null,p_user:uid,p_ruolo:ruolo});
 const t=ruolo==='membro'?'studente':nomeE(ruolo).toLowerCase();
 return error?'ente non riuscito: '+H.errText(error):'nell\'ente come '+t;
}
const ERR={dextera_superadmin:'Solo il super amministratore può creare account di amministratori.',dextera_account_permesso:'Solo un amministratore può creare account di docenti revisori, segreteria e amministratori.',
 dextera_account_email:'Email non valida.',dextera_account_troppi:'Raggiunto il limite di 300 account al giorno: riprova domani.',
 dextera_account_ruolo:'Ruolo non valido.',dextera_account_esiste:'Email già registrata.',
 dextera_account_email_limite:'Troppe email in poco tempo (limite di Supabase): usa la password temporanea o riprova più tardi.',
 dextera_account_smtp:'Supabase non può mandare l\'invito a questo indirizzo: serve un servizio email (SMTP) configurato su Supabase. Usa la password temporanea.',
 dextera_account_auth:'Supabase non ha creato l\'account: riprova.',dextera_account_sql:'Sul server manca il file '+SQL_A+': l\'autore deve applicarlo dallo SQL Editor di Supabase.',
 dextera_mfa:'Serve la verifica in due passaggi: esci e rientra nel gestionale.',dextera_admin:'Il tuo account non può creare account.',
 dextera_accesso:'Sessione scaduta: esci e rientra.',dextera_errore:'Errore del server: riprova.'};
const NOFN='La funzione '+FN+' non risponde: l\'autore deve pubblicarla su Supabase (Edge Functions) e applicare il file '+SQL_A+'.';

const S=()=>H.V.nacc||(H.V.nacc={per:'dextera',ruolo:'studente',metodo:'password',come:'uno',classe:'',offerta:'',ente:'',eruolo:'membro',enti:null,aree:[],f:{email:'',nome:'',cognome:'',telefono:''},
 testo:'',righe:null,busy:false,prog:'',err:'',res:null,classi:null,off:null});
const canStaff=()=>!H.V.segr;

export async function loadAccount(){
 const s=S(),sb=H.V.sb;
 const [c,o,en]=await Promise.all([sb.rpc('dextera_admin_classi'),sb.rpc('dextera_admin_offerte'),sb.rpc('dextera_admin_enti')]);
 s.enti=en.error?[]:((en.data&&en.data.enti)||[]).filter(x=>!x.archiviato);
 s.classi=c.error?[]:(c.data||[]).filter(x=>!x.archiviata);
 s.off=o.error?[]:((o.data&&o.data.offerte)||[]).filter(x=>!x.archiviata);
 H.render();
}

/* ---------- elenco: CSV o righe incollate ---------- */
const COL={email:/^e-?mail|^posta/i,nome:/^nome|^first|^name/i,cognome:/^cognome|^last|^surname/i,telefono:/^tel|^cell|^phone/i};
export function parseElenco(txt){
 const lines=String(txt||'').replace(/^﻿/,'').split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
 if(!lines.length)return {rows:[],err:''};
 const sep=[';','\t',','].find(c=>lines[0].includes(c))||';';
 const cells=l=>l.split(sep).map(x=>x.trim().replace(/^"(.*)"$/,'$1').trim());
 let idx={email:0,nome:1,cognome:2,telefono:3},start=0;
 const h=cells(lines[0]);
 if(!h.some(x=>x.includes('@'))){ // intestazione
  idx={};for(const [k,re] of Object.entries(COL)){const i=h.findIndex(x=>re.test(x));if(i>=0)idx[k]=i;}
  if(idx.email==null)return {rows:[],err:'Nell\'intestazione manca la colonna «email».'};
  start=1;
 }
 const seen=new Set(),rows=[];
 for(const l of lines.slice(start)){
  const c=cells(l),email=(c[idx.email]||'').toLowerCase();
  if(!email||seen.has(email))continue;seen.add(email);
  rows.push({email,nome:idx.nome!=null?c[idx.nome]||'':'',cognome:idx.cognome!=null?c[idx.cognome]||'':'',telefono:idx.telefono!=null?c[idx.telefono]||'':''});
 }
 if(rows.length>MAX)return {rows:rows.slice(0,MAX),err:`L'elenco ha ${rows.length} persone: al massimo ${MAX} per volta. Dividilo in più parti.`};
 return {rows,err:''};
}

const countTxt=pr=>!pr?'':(pr.err?pr.err+' ':'')+pr.rows.length+' '+(pr.rows.length===1?'persona':'persone')+' nell\'elenco.';
/* ---------- disegno ---------- */
export function accountHtml(){
 const s=S(),e=H.esc,ruoli=[...Object.entries(RUOLI_A).filter(([k])=>(canStaff()||!STAFF.includes(k))&&(k!=='admin'||H.V.super)),
  ...(H.V.super?nuovi('dextera').map(r=>['p:'+r.id,['🧩',r.nome,'Ruolo nuovo: nel gestionale vale come '+(r.base==='admin'?'amministratore':'segreteria')+', con le voci scelte in «Ruoli e permessi».']]):[])];
 if(!canStaff()&&STAFF.includes(s.ruolo)||s.ruolo==='admin'&&!H.V.super||s.ruolo.startsWith('p:')&&(!H.V.super||!pers(s)))s.ruolo='studente';
 const dx=s.per!=='ente',cl=dx&&(s.ruolo==='studente'||s.ruolo==='docente'),dis=s.busy?' disabled':'';
 const opt=(v,t,cur)=>`<option value="${e(v)}"${v===cur?' selected':''}>${e(t)}</option>`;
 const classi=s.classi==null?'<p class="small mut">Carico le classi…</p>':`<label class="f">${s.ruolo==='docente'?'Docente della classe':'Metti nella classe'} (facoltativo)<select name="classe"${dis}>${opt('','Nessuna',s.classe)}${s.classi.map(c=>opt(c.id,c.nome,s.classe)).join('')}</select></label>`;
 const off=(dx?s.ruolo!=='studente':s.eruolo!=='membro')?'':s.off==null?'':`<label class="f">Iscrivi all'offerta (facoltativo)<select name="offerta"${dis}>${opt('','Nessuna',s.offerta)}${s.off.map(o=>opt(o.id,o.nome+(o.anno?' · '+o.anno:''),s.offerta)).join('')}</select></label>`;
 const aree=!dx||s.ruolo!=='revisore'?'':`<fieldset${dis}><legend class="small">Aree che può segnare</legend><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(11rem,1fr));gap:0 12px">${Object.entries(H.NOMI_T).map(([k,t])=>`<label class="ck"><input type="checkbox" name="aree" value="${k}"${s.aree.includes(k)?' checked':''}> ${e(t)}</label>`).join('')}</div></fieldset>`;
 const uno=`<div class="agrid">
   <label class="f">Email<input type="email" name="email" autocomplete="off" maxlength="254" value="${e(s.f.email)}"${dis}></label>
   <label class="f">Nome (facoltativo)<input type="text" name="nome" maxlength="80" value="${e(s.f.nome)}"${dis}></label>
   <label class="f">Cognome (facoltativo)<input type="text" name="cognome" maxlength="80" value="${e(s.f.cognome)}"${dis}></label>
   <label class="f">Telefono (facoltativo)<input type="tel" name="telefono" maxlength="30" value="${e(s.f.telefono)}"${dis}></label></div>`;
 const pr=s.righe;
 const csv=`<p class="small mut">Una persona per riga: <code>email;nome;cognome;telefono</code> (nome, cognome e telefono facoltativi), con o senza intestazione, separati da punto e virgola, virgola o tabulazione. Al massimo ${MAX} per volta. Ruolo, classe e offerta scelti sopra valgono per tutti.</p>
   <label class="f">File CSV<input type="file" name="file" accept=".csv,text/csv,text/plain"${dis}></label>
   <label class="f">oppure incolla l'elenco<textarea name="testo" rows="6"${dis}>${e(s.testo)}</textarea></label>
   <p class="small" id="nacount" role="status">${countTxt(pr)}</p>`;
 const chi=`<fieldset${dis}><legend>Chi è</legend>${ruoli.map(([k,[ic,t,x]])=>`<label class="ck" style="align-items:flex-start"><input type="radio" name="ruolo" value="${e(k)}"${s.ruolo===k?' checked':''}> <span><span aria-hidden="true">${ic}</span> <b>${e(t)}</b><br><span class="small mut">${e(x)}</span></span></label>`).join('')}</fieldset>`;
 const res=s.res?resHtml():'';
 return `<div class="box"><h2>➕ Nuovi account</h2>
  <p class="small mut">Crea l'account e consegna le credenziali alla persona. Con la <b>password temporanea</b> entra con email e password e al primo accesso sceglie la sua (e accetta termini e informativa). Con l'<b>invito per email</b> riceve un link per scegliere la password: funziona solo se su Supabase è configurato un servizio email (SMTP).${canStaff()?(H.V.super?'':' Gli account di amministratore li crea solo il super amministratore.'):' La segreteria crea studenti e docenti delle classi; gli account dello staff li crea un amministratore.'}</p>
  <form id="naform">
   <div class="seg" role="group" aria-label="Per chi è l'account"><button type="button" data-a="naper" data-v="dextera" aria-pressed="${dx}"${dis}>🪐 Account di Dextera</button><button type="button" data-a="naper" data-v="ente" aria-pressed="${!dx}"${dis}>🏢 Account per un ente</button></div>
   ${dx?chi:enteHtml(s,dis)}
   ${aree}
   ${cl?classi:''}${off}
   <fieldset${dis}><legend>Come entra</legend>
    <label class="ck"><input type="radio" name="metodo" value="password"${s.metodo==='password'?' checked':''}> <span><b>Password temporanea</b> (consigliata) <span class="small mut">· la vedi solo qui, una volta</span></span></label>
    <label class="ck"><input type="radio" name="metodo" value="invito"${s.metodo==='invito'?' checked':''}> <span><b>Invito per email</b> <span class="small mut">· serve l'SMTP su Supabase</span></span></label></fieldset>
   <div class="seg" role="group" aria-label="Quante persone"><button type="button" data-a="nacome" data-v="uno" aria-pressed="${s.come==='uno'}"${dis}>Una persona</button><button type="button" data-a="nacome" data-v="csv" aria-pressed="${s.come==='csv'}"${dis}>Da un elenco (CSV)</button></div>
   ${s.come==='uno'?uno:csv}
   ${s.err?`<p class="msg err" role="alert">${e(s.err)}</p>`:''}
   ${s.prog?`<p class="small" role="status">${e(s.prog)}</p>`:''}
   <div class="row"><button class="btn acc"${dis}>${s.busy?'Creo…':s.come==='uno'?'Crea l\'account':'Crea gli account'}</button></div>
  </form></div>${res}`;
}
function enteHtml(s,dis){
 const e=H.esc,opt=(v,t,cur)=>`<option value="${e(v)}"${v===cur?' selected':''}>${e(t)}</option>`;
 if(s.enti==null)return '<p class="small mut">Carico gli enti…</p>';
 if(!s.enti.length)return '<p class="msg">Non ci sono enti: creane uno in 🏢 Enti.</p>';
 const L=[...RUOLI_ENTE.map(([k])=>[k,DESC_E[k][0],NOME_E[k],DESC_E[k][1]]),
  ...nuovi('ente').map(r=>[r.id,'🧩',r.nome,'Ruolo nuovo: '+((r.permessi||[]).filter(p=>p!=='vedi'&&!(p==='leggi_studenti'&&r.permessi.includes('studenti'))).join(', ')||'vede la panoramica')+'.'])];
 if(!L.some(x=>x[0]===s.eruolo))s.eruolo='membro';
 return `<label class="f">Ente<select name="ente" required${dis}>${opt('','Scegli l\'ente…',s.ente)}${s.enti.map(x=>opt(x.id,x.nome,s.ente)).join('')}</select></label>
  <fieldset${dis}><legend>Ruolo nell'ente</legend>${L.map(([k,ic,t,x])=>`<label class="ck" style="align-items:flex-start"><input type="radio" name="eruolo" value="${e(k)}"${s.eruolo===k?' checked':''}> <span><span aria-hidden="true">${ic}</span> <b>${e(t)}</b><br><span class="small mut">${e(x)}</span></span></label>`).join('')}</fieldset>`;
}
function resHtml(){
 const s=S(),e=H.esc,r=s.res,pw=r.some(x=>x.password);
 const ok=r.filter(x=>x.ok).length;
 return `<div class="box" id="nares"><h2 tabindex="-1" id="nares-t">Risultato</h2>
  <p>${ok} su ${r.length} ${r.length===1?'account pronto':'account pronti'}.${pw?' <b>Le password temporanee si vedono solo ora</b>: scarica il CSV o copiale e consegnale in privato (non per email in chiaro a più persone).':''}</p>
  <div class="tscroll"><table class="tbl"><thead><tr><th scope="col">Email</th><th scope="col">Esito</th><th scope="col">Password temporanea</th><th scope="col"><span class="sr">Azioni</span></th></tr></thead><tbody>
  ${r.map((x,i)=>`<tr><td>${e(x.email)}${x.nome||x.cognome?`<br><span class="small mut">${e([x.nome,x.cognome].filter(Boolean).join(' '))}</span>`:''}</td>
   <td>${x.ok?'✅':'⚠️'} ${e(x.esito)}${x.note&&x.note.length?`<br><span class="small mut">${e(x.note.join(' · '))}</span>`:''}</td>
   <td>${x.password?`<code>${e(x.password)}</code> <button type="button" class="btn" data-a="nacopy" data-i="${i}">Copia</button>`:'—'}</td>
   <td>${x.id?`<button type="button" class="btn" data-a="nauser" data-id="${e(x.id)}">Apri la scheda</button>`:''}</td></tr>`).join('')}</tbody></table></div>
  <div class="row">${pw?'<button type="button" class="btn acc" data-a="nacsv">Scarica le credenziali (CSV)</button>':''}<button type="button" class="btn" data-a="naclear">${pw?'Ho consegnato le password: togli dalla pagina':'Chiudi'}</button></div></div>`;
}

/* ---------- eventi ---------- */
function readForm(f){
 const s=S();
 if(f.ruolo)s.ruolo=f.ruolo.value||'studente';s.metodo=f.metodo.value||'password';
 if(f.classe)s.classe=f.classe.value;if(f.offerta)s.offerta=f.offerta.value;
 s.ente=f.ente?f.ente.value:'';if(f.eruolo)s.eruolo=f.eruolo.value;
 s.aree=[...f.querySelectorAll('[name=aree]:checked')].map(x=>x.value);
 if(f.email)for(const k of ['email','nome','cognome','telefono'])s.f[k]=f[k].value;
 if(f.testo)s.testo=f.testo.value;
}
export function accountChange(t){
 const f=t.form;if(!f||f.getAttribute('id')!=='naform')return false;
 if(t.name==='file'&&t.files&&t.files[0]){const fl=t.files[0];if(fl.size>1e6){S().err='File troppo grande (al massimo 1 MB).';H.render();return true;}
  fl.text().then(x=>{const s=S();s.testo=x;s.righe=parseElenco(x);s.err='';H.render();}).catch(()=>{S().err='Non riesco a leggere il file.';H.render();});return true;}
 if(t.name==='ruolo'||t.name==='metodo'){readForm(f);H.render();H.$('pan')?.querySelector(`[name=${t.name}][value="${t.value}"]`)?.focus();return true;}
 if(t.name==='eruolo'){readForm(f);H.render();H.$('pan')?.querySelector(`[name=eruolo][value="${t.value}"]`)?.focus();return true;}
 if(t.name==='classe'||t.name==='offerta'||t.name==='aree'||t.name==='ente'){readForm(f);return true;}
 return false;
}
export function accountInput(t){
 const f=t.form;if(!f||f.getAttribute('id')!=='naform')return false;
 const s=S();if(t.name==='testo'){s.testo=t.value;s.righe=t.value.trim()?parseElenco(t.value):null;const c=H.$('nacount');if(c)c.textContent=countTxt(s.righe);}else if(s.f[t.name]!=null)s.f[t.name]=t.value;
 return true;
}
export async function accountClick(a,b){
 const s=S();
 if(a==='naper'){s.per=b.dataset.v;s.err='';H.render();H.$('pan')?.querySelector(`[data-a=naper][data-v=${s.per}]`)?.focus();return;}
 if(a==='nacome'){s.come=b.dataset.v;s.err='';H.render();H.$('pan')?.querySelector(`[data-a=nacome][data-v=${s.come}]`)?.focus();}
 else if(a==='nacopy'){const x=s.res&&s.res[+b.dataset.i];if(!x)return;try{await navigator.clipboard.writeText(x.password);H.say('Password copiata.');}catch(e){H.status('Non riesco a copiare: selezionala e copiala a mano.',true);}}
 else if(a==='nauser'){H.V.tab='utenti';H.render();H.loadUser(b.dataset.id);}
 else if(a==='nacsv')downloadCsv();
 else if(a==='naclear'){if(s.res.some(x=>x.password)&&!confirm('Le password temporanee non si potranno più vedere. Le hai scaricate o consegnate?'))return;s.res=null;H.render();H.$('pan')?.querySelector('h2')?.focus();}
}
function downloadCsv(){
 const s=S(),q=v=>/[";\n]/.test(v)?'"'+String(v).replace(/"/g,'""')+'"':String(v??'');
 const rows=[['email','nome','cognome','password_temporanea','esito'],...s.res.map(x=>[x.email,x.nome||'',x.cognome||'',x.password||'',x.esito])];
 const blob=new Blob(['﻿'+rows.map(r=>r.map(q).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'});
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='dextera-credenziali-'+new Date().toISOString().slice(0,10)+'.csv';
 document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);
}

// una persona: account (Edge Function), poi ruolo, classe, offerta e anagrafica con le funzioni di sempre
async function crea(p,s){
 const sb=H.V.sb,x={...p,ok:false,note:[]};
 let data=null,error=null;
 try{({data,error}=await sb.functions.invoke(FN,{body:{email:p.email,ruolo:s.per==='ente'?'studente':baseR(s),modo:s.metodo}}));}catch(e){error=e||{};}
 if(error){
  let hint='';const st=error.context&&error.context.status;
  try{const b=error.context&&typeof error.context.json==='function'?await error.context.json():null;hint=b&&b.errore||'';}catch(e){}
  x.esito=ERR[hint]||(st===404||!st?NOFN:'Errore del server ('+st+'): riprova.');x.fatal=!hint||['dextera_account_sql','dextera_account_permesso','dextera_superadmin','dextera_account_troppi','dextera_mfa','dextera_admin','dextera_accesso'].includes(hint);
  return x;
 }
 x.id=data.id;x.password=data.password||'';x.ok=true;
 if(data.cancellato){x.ok=false;x.esito='Email di un account in cancellazione: ripristinalo dalla sua scheda (riquadro Accesso).';return x;}
 x.esito=data.gia?'Già registrato: uso il suo account':s.metodo==='invito'?'Creato, invito mandato':'Creato';
 const nome=[p.nome,p.cognome].filter(Boolean).join(' ');
 if(s.per!=='ente'&&STAFF.includes(baseR(s))){
  const {error:e}=await sb.rpc('dextera_admin_ruolo',{p_user:x.id,p_ruolo:baseR(s),p_nome:nome,p_area:'',p_aree:s.ruolo==='revisore'?s.aree:[]});
  let e2=null;if(!e&&pers(s))({error:e2}=await sb.rpc('dextera_admin_profilo',{p_user:x.id,p_profilo:pers(s).id}));
  x.note.push(e||e2?'ruolo non dato: '+H.errText(e||e2):'ruolo: '+nomeR(s).toLowerCase());
 }
 if(s.per!=='ente'&&(s.ruolo==='studente'||s.ruolo==='docente')&&s.classe){
  const {error:e}=await sb.rpc('dextera_admin_classe_persone',{p_id:s.classe,p_ruolo:s.ruolo,p_ids:[x.id],p_togli:false});
  x.note.push(e?'classe non riuscita: '+H.errText(e):'nella classe');
 }
 if((s.per!=='ente'?s.ruolo==='studente':s.eruolo==='membro')&&s.offerta){
  const {error:e}=await sb.rpc('dextera_admin_iscrivi',{p_user:x.id,p_offerta:s.offerta,p_nota:'Account creato dal gestionale'});
  x.note.push(e?(e.hint==='dextera_iscritto'?'già iscritto all\'offerta':'iscrizione non riuscita: '+H.errText(e)):'iscritto all\'offerta');
 }
 if(s.per==='ente'&&s.ente){const n=await mettiNellEnte(sb,x.id,s.ente,s.eruolo);if(n)x.note.push(n);}
 if(!data.gia&&(p.nome||p.cognome||p.telefono)){
  const {error:e}=await sb.rpc('dextera_admin_anagrafica_salva',{p_user:x.id,p:{nome:p.nome||'',cognome:p.cognome||'',telefono:p.telefono||''}});
  if(e)x.note.push('anagrafica non salvata: '+H.errText(e));
 }
 return x;
}

export async function accountSubmit(f){
 const s=S();readForm(f);s.err='';
 let list;
 if(s.come==='uno'){
  const em=s.f.email.trim().toLowerCase();
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)){s.err='Scrivi un\'email valida.';H.render();H.$('pan')?.querySelector('[name=email]')?.focus();return;}
  list=[{email:em,nome:s.f.nome.trim(),cognome:s.f.cognome.trim(),telefono:s.f.telefono.trim()}];
 }else{
  s.righe=parseElenco(s.testo);
  if(s.righe.err&&!s.righe.rows.length){s.err=s.righe.err;H.render();return;}
  if(s.righe.err){s.err=s.righe.err;H.render();return;}
  list=s.righe.rows;if(!list.length){s.err='L\'elenco è vuoto.';H.render();return;}
 }
 if(s.per==='ente'&&!s.ente){s.err='Scegli l\'ente.';H.render();H.$('pan')?.querySelector('[name=ente]')?.focus();return;}
 if(s.per!=='ente'&&s.ruolo==='revisore'&&!s.aree.length&&!confirm('Nessuna area scelta: il docente revisore potrà solo leggere. Continuare?'))return;
 const chi=(s.per==='ente'?nomeE(s.eruolo)+' · '+((s.enti||[]).find(x=>x.id===s.ente)||{}).nome:nomeR(s)).toLowerCase();
 if(s.per!=='ente'&&STAFF.includes(baseR(s))&&s.ruolo!=='revisore'&&!confirm(`Creare ${list.length===1?'un account':list.length+' account'} «${chi}»? Vedrà i dati di tutti gli utenti.`))return;
 if(list.length>1&&!confirm(`Creare ${list.length} account «${chi}»?`))return;
 s.busy=true;s.res=null;H.render();
 const out=[];
 for(let i=0;i<list.length;i++){
  s.prog=`Creo ${i+1} di ${list.length}: ${list[i].email}`;H.render();
  const r=await crea(list[i],s);out.push(r);
  if(r.fatal){s.err=r.esito;for(const q of list.slice(i+1))out.push({...q,ok:false,esito:'Non provato',note:[]});break;}
 }
 s.busy=false;s.prog='';s.res=out;
 if(out.some(x=>x.ok)){s.f={email:'',nome:'',cognome:'',telefono:''};s.testo='';s.righe=null;}
 H.render();
 const t=H.$('nares-t');if(t)t.focus();
 H.say(`${out.filter(x=>x.ok).length} su ${out.length} account pronti.`);
}
