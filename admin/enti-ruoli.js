/* Rilascio D (v0.205.0, scelte dell'autore del 16/12/2026; SQL 20270123090000_dextera_ente_ruoli.sql): ruoli sotto il referente e
   configurazioni del contratto, nella scheda dell'ente.
   - Ruoli: referente (tutto ciò che il contratto permette, e lo staff), amministrazione (studenti, iscrizioni, pagamenti), LDM (contenuti:
     offerta, badge, casate, archivio; classi dell'ente), docente (solo le sue classi, in «Le mie classi»), collaboratore (vede soltanto).
   - Contratto (solo amministratori di Dextera): funzioni accese o spente, limiti per ruolo e di classi, ruoli che il referente nomina da sé.
   - Classi dell'ente («🏫 Classi»): LDM e referente le creano, danno docenti e studenti.
   puo() ripete le regole del server (private.ente_ruolo_puo, private.ente_puo): serve solo a non mostrare pulsanti che il server rifiuterebbe. */
import {sbHtml} from './sblocco.js'; // v0.272.0: come si aprono i satelliti
import {ngHtml} from './negozio.js'; // v0.270.0: vetrina nascosta per la classe
let H=null,E=null,pn=null,errT=null;
export function initRuoli(h,o){H=h;E=o.E;pn=o.pn;errT=o.errT;}
const e_=s=>H.esc(s);
const SQL='supabase/migrations/20270123090000_dextera_ente_ruoli.sql';
const missing=e=>/PGRST202|Could not find the function|schema cache/i.test(((e&&e.message)||'')+' '+((e&&e.code)||''));
const HINT={dextera_ente_staff_delega:'Questo ruolo lo nomina Dextera: non è tra quelli che il contratto ti lascia nominare.',
 dextera_ente_staff_io:'Il tuo ruolo lo cambia Dextera.',dextera_contratto_limite:'Hai raggiunto il limite del contratto: per averne di più scrivi a Dextera.',
 dextera_contratto_funzione:'Questa funzione è spenta nel contratto dell\'ente.',dextera_contratto:'Valori non validi: limiti da 0 a 10000 (vuoto = senza limite).',
 dextera_ente_galassia:'Scegli una galassia dell\'ente.',dextera_ente_docente:'Può fare il docente solo chi è nello staff dell\'ente come docente, LDM o referente.',
 dextera_ente_membro:'Nella classe vanno solo le persone dell\'ente.',dextera_ente_email:'Nessun account con questa email: la persona deve prima registrarsi.',
 dextera_classe_nome:'Nome da 1 a 80 caratteri, descrizione fino a 300.',dextera_classe:'Classe non trovata in questo ente.'};
const err=e=>missing(e)?'Sul server manca il file '+SQL+': l\'autore deve applicarlo dallo SQL Editor (dopo aver pubblicato l\'app 0.205.0).':HINT[e?.hint]||errT(e);

export const RUOLI={referente:'Referente',amministrazione:'Amministrazione',ldm:'Learning development manager',docente:'Docente',collaboratore:'Collaboratore'};
const RUOLO_X={referente:'amministra l\'ente dentro il contratto e nomina lo staff',amministrazione:'studenti (con email), iscrizioni, rate e ricevute',
 ldm:'offerta, badge, casate e classi dell\'ente',docente:'solo le sue classi, in «Le mie classi»',collaboratore:'vede la scheda senza cambiare nulla'};
const FUNZ={offerta:'Offerta delle galassie (🌐 Cosa si vede)',casate:'Casate dell\'ente',badge:'Badge dell\'ente',classi:'Classi dell\'ente',incassi:'Incassi dell\'ente (registra i pagamenti)'};
const LIM={amministrazione:'Amministrazione',ldm:'LDM',docente:'Docenti',collaboratore:'Collaboratori',classi:'Classi non archiviate',galassie:'Galassie proprie'};
const DELEGA=['amministrazione','ldm','docente','collaboratore'];
const FRASE={referente:'referente',amministrazione:'nell\'amministrazione',ldm:'learning development manager',docente:'docente',collaboratore:'collaboratore'};
// v0.207.0: leggi_studenti = elenco e scheda degli studenti (il collaboratore in sola lettura, senza email né anagrafica)
const PERM={amministrazione:['vedi','studenti','leggi_studenti','pagamenti'],ldm:['vedi','contenuti','offerta','casate','badge','classi'],collaboratore:['vedi','leggi_studenti']};
// v0.209.0: ruoli dell'ente creati dal super amministratore (dextera_gestionale_conf().ruoli, tipo 'ente'): nome e permessi dalla tabella
export const PERM_X={studenti:'gestisce gli studenti (con email e anagrafica)',leggi_studenti:'legge gli studenti (senza dati personali)',pagamenti:'incassi',
 contenuti:'galassie dell\'ente e archivio',offerta:'cosa si vede (offerta)',casate:'casate',badge:'badge',classi:'classi'};
const BASE_R=Object.keys(RUOLI);
export function setRuoliPersonali(list){
 for(const k of Object.keys(RUOLI))if(!BASE_R.includes(k)){delete RUOLI[k];delete RUOLO_X[k];delete PERM[k];delete FRASE[k];}
 for(const r of list||[])if(r.tipo==='ente'){RUOLI[r.id]=r.nome;FRASE[r.id]=r.nome;PERM[r.id]=r.permessi||[];
  RUOLO_X[r.id]=(r.permessi||[]).filter(p=>PERM_X[p]&&!(p==='leggi_studenti'&&r.permessi.includes('studenti'))).map(p=>PERM_X[p]).join(', ')||'vede la scheda senza cambiare nulla';}
}
const FPERM={offerta:'offerta',casate:'casate',badge:'badge',classi:'classi',pagamenti:'incassi'};
export const funz=(d,f)=>d?.contratto?.funzioni?.[f]!==false;
export function puo(d,p){
 const r=d?.mio_ruolo;if(r==='admin')return true;
 const ok=r==='referente'||(PERM[r]||[]).includes(p);
 return ok&&(!FPERM[p]||funz(d,FPERM[p]));
}
const delega=d=>d?.contratto?.delega||DELEGA;

/* ---------- contratto ---------- */
export function contrattoHtml(d){
 const adm=d.mio_ruolo==='admin',c=d.contratto;
 if(!c)return adm?`<div class="box inset"><h3>⚙️ Configurazione del contratto</h3><p class="small mut">Arriva con il file ${e_(SQL)}: l'autore lo applica dallo SQL Editor dopo aver pubblicato l'app 0.205.0.</p></div>`:'';
 const conta=r=>(d.staff||[]).filter(s=>s.ruolo===r).length;
 if(!adm)return `<div class="box inset"><h3>⚙️ Che cosa permette il contratto</h3>
  <ul class="small">${Object.entries(FUNZ).map(([k,t])=>`<li>${c.funzioni[k]?'✅':'⛔'} ${e_(t)}</li>`).join('')}</ul>
  ${Object.entries(LIM).some(([k])=>c.limiti[k]!=null)?`<p class="small">Limiti: ${Object.entries(LIM).filter(([k])=>c.limiti[k]!=null).map(([k,t])=>`${e_(t)} ${k==='classi'||k==='galassie'?'':H.N(conta(k))+' su '}${H.N(c.limiti[k])}`).join(' · ')}</p>`:''}
  <p class="small mut">Per cambiarlo scrivi a Dextera.</p></div>`;
 return `<form class="box inset" id="excf" aria-labelledby="excf-t"><h3 id="excf-t">⚙️ Configurazione del contratto</h3>
  <p class="small mut">Vale per lo staff dell'ente (referente compreso). Amministratori e segreteria di Dextera fanno sempre tutto.</p>
  <fieldset class="f"><legend class="small">Funzioni accese</legend>${Object.entries(FUNZ).map(([k,t])=>`<label class="ck"><input type="checkbox" name="f_${k}"${c.funzioni[k]?' checked':''}> ${e_(t)}</label>`).join('')}</fieldset>
  <fieldset class="f"><legend class="small">Limiti (vuoto = senza limite)</legend><div class="row">${Object.entries(LIM).map(([k,t])=>`<label class="f">${e_(t)}<input type="number" name="l_${k}" min="0" max="10000" step="1" value="${c.limiti[k]??''}" inputmode="numeric"></label>`).join('')}</div></fieldset>
  <fieldset class="f"><legend class="small">Il referente nomina da sé</legend>${DELEGA.map(r=>`<label class="ck"><input type="checkbox" name="dl" value="${r}"${c.delega.includes(r)?' checked':''}> ${e_(RUOLI[r])}</label>`).join('')}
   <p class="small mut">Gli altri ruoli, e i referenti, li nomina Dextera.</p></fieldset>
  <div class="row"><button class="btn acc">Salva il contratto</button></div></form>`;
}

/* ---------- staff dell'ente ---------- */
export function staffHtml(d){
 const adm=d.mio_ruolo==='admin',edit=adm||puo(d,'staff'),st=d.staff||[],dl=delega(d),me=H.V.user?.id;
 const conta=r=>st.filter(s=>s.ruolo===r).length,lim=r=>d.contratto?.limiti?.[r];
 const libero=r=>adm||lim(r)==null||conta(r)<lim(r);
 const tocca=s=>adm||(s.user_id!==me&&s.ruolo!=='referente'&&dl.includes(s.ruolo));
 const scelte=s=>(adm?Object.keys(RUOLI):dl).filter(r=>r===s?.ruolo||libero(r));
 const chi=s=>s.nome||s.email||'(senza nome utente)';
 const righe=st.map(s=>`<li><span><b>${e_(chi(s))}</b> · ${e_(RUOLI[s.ruolo]||s.ruolo)}${s.email&&s.nome?`<br><span class="small mut">${e_(s.email)}</span>`:''}</span>
   ${edit&&tocca(s)?`<span class="row"><label class="sr" for="exr-${e_(s.user_id)}">Ruolo di ${e_(chi(s))}</label><select id="exr-${e_(s.user_id)}" class="exsel" data-id="${e_(s.user_id)}">${scelte(s).map(r=>`<option value="${r}"${r===s.ruolo?' selected':''}>${e_(RUOLI[r])}</option>`).join('')}</select>
    ${adm?`<button class="btn mini" data-a="euser" data-id="${e_(s.user_id)}" aria-label="Apri la scheda di ${e_(chi(s))}">👤 Scheda</button>`:''}<button class="btn mini" data-a="exstogli" data-id="${e_(s.user_id)}" data-n="${e_(chi(s))}" aria-label="Togli ${e_(chi(s))} dallo staff dell'ente">✕</button></span>`:''}</li>`).join('');
 const nuove=(adm?Object.keys(RUOLI):dl).filter(libero);
 return `<ul class="estaff">${righe||'<li class="mut">Nessuno</li>'}</ul>
  ${edit&&d.contratto?nuove.length?`<form id="exsf" class="row" aria-label="Aggiungi una persona allo staff dell'ente"><label class="f">Email del suo account<input type="email" name="email" required maxlength="200" autocomplete="off"></label>
   <label class="f">Ruolo<select name="ruolo">${nuove.map(r=>`<option value="${r}">${e_(RUOLI[r])}</option>`).join('')}</select></label><button class="btn">＋ Aggiungi allo staff</button></form>`
   :'<p class="small mut">Hai raggiunto i limiti del contratto per tutti i ruoli che puoi nominare.</p>':''}
  ${edit?`<details class="small"><summary>Che cosa fa ogni ruolo</summary><ul>${Object.entries(RUOLI).map(([k,t])=>`<li><b>${e_(t)}</b>: ${e_(RUOLO_X[k])}${d.contratto&&lim(k)!=null?` (limite ${H.N(conta(k))}/${H.N(lim(k))})`:''}</li>`).join('')}</ul></details>`:''}`;
}

/* ---------- classi dell'ente ---------- */
const CL=()=>{const en=E();return en.cls||(en.cls={});};
export async function loadClassiEnte(id){
 const {data,error}=await H.V.sb.rpc('dextera_ente_classi',{p_ente:id});
 CL()[id]=error?{err:err(error)}:data;H.render();
}
export function classiHtml(d){
 const x=CL()[d.id],edit=puo(d,'classi'),nuova=E().clsNew;
 if(!x)return '<div class="box"><h3>🏫 Classi dell\'ente</h3><p class="mut">Carico…</p></div>';
 if(x.err)return `<div class="box"><h3>🏫 Classi dell'ente</h3><p class="msg err">${e_(x.err)}</p></div>`;
 const L=x.classi||[],attive=L.filter(c=>!c.archiviata).length,pieno=d.mio_ruolo!=='admin'&&x.limite!=null&&attive>=x.limite;
 const membri=(d.membri||[]),perc=d.percorsi||[];
 const cl=c=>{const dc=new Set(c.docenti.map(p=>p.id)),poss=(x.possibili||[]).filter(p=>!dc.has(p.id));
  return `<li class="item"><p><b>${e_(c.nome)}</b> <span class="small mut">${e_(pn(c.percorso))} · ${H.N(c.studenti)} studenti${c.archiviata?' · archiviata':''}</span></p>
   ${c.descrizione?`<p class="small">${e_(c.descrizione)}</p>`:''}
   <p class="small">Docenti: ${c.docenti.length?c.docenti.map(p=>`<span class="tag">${e_(p.nome||'(senza nome)')}${edit?` <button type="button" class="lnk" data-a="excdoc" data-c="${e_(c.id)}" data-id="${e_(p.id)}" data-v="1" aria-label="Togli ${e_(p.nome||'')} dai docenti di ${e_(c.nome)}">✕</button>`:''}</span>`).join(' '):'nessuno'}</p>
   ${edit&&c.codice?`<p class="small">Codice della classe: <code>${e_(c.codice)}</code> (chi è nell'ente entra con questo codice dall'app)</p>`:''}
   ${edit?`<div class="row">${poss.length?`<label class="f">Aggiungi un docente<select class="excadd" data-c="${e_(c.id)}" data-r="docente"><option value="">Scegli…</option>${poss.map(p=>`<option value="${e_(p.id)}">${e_(p.nome||'(senza nome)')} · ${e_(RUOLI[p.ruolo]||p.ruolo)}</option>`).join('')}</select></label>`:''}
    ${membri.length?`<label class="f">Aggiungi uno studente<select class="excadd" data-c="${e_(c.id)}" data-r="studente"><option value="">Scegli…</option>${membri.map(m=>`<option value="${e_(m.user_id)}">${e_(m.nome||m.nome_vero||'(senza nome)')}</option>`).join('')}</select></label>`:''}</div>
    <div class="row"><button type="button" class="btn" data-a="excarch" data-c="${e_(c.id)}" data-v="${c.archiviata?'':'1'}"${c.archiviata&&pieno?' disabled':''}>${c.archiviata?'Riattiva':'Archivia'}</button></div>${ngHtml('c:'+c.id)}${sbHtml('classe',c.id)}`:''}</li>`;};
 return `<div class="box" aria-labelledby="excl-t"><h3 id="excl-t">🏫 Classi dell'ente</h3>
  <p class="small mut">${x.acceso?'I docenti vedono l\'avanzamento delle loro classi in «Le mie classi» (senza email); LDM e referente vedono tutte le classi.':'Le classi sono spente nel contratto dell\'ente.'}${x.limite!=null?` Limite del contratto: ${H.N(attive)} su ${H.N(x.limite)} classi non archiviate.`:''}</p>
  ${edit?pieno?'<p class="small">Hai raggiunto il limite di classi del contratto: archiviane una o scrivi a Dextera.</p>':nuova?`<form id="exclf" class="inset" aria-label="Nuova classe dell'ente">
   <label class="f">Nome<input type="text" name="nome" required maxlength="80"></label>
   <label class="f">Galassia<select name="percorso" required>${perc.map(p=>`<option value="${e_(p)}">${e_(pn(p))}</option>`).join('')}</select></label>
   <label class="f">Descrizione (facoltativa)<textarea name="descrizione" maxlength="300" rows="2"></textarea></label>
   <div class="row"><button class="btn acc">Crea la classe</button><button type="button" class="btn" data-a="exclno">Annulla</button></div></form>`
   :`<div class="row"><button type="button" class="btn acc" data-a="exclnew"${perc.length?'':' disabled'}>＋ Nuova classe</button></div>`:''}
  ${L.length?`<ul class="mlist">${L.map(cl).join('')}</ul>`:'<p class="mut">Nessuna classe.</p>'}</div>`;
}

/* ---------- eventi ---------- */
const ricarica=async()=>{const en=E();const {data,error}=await H.V.sb.rpc('dextera_ente_scheda',{p_ente:en.open});if(!error&&data)en.det=data;H.render();};
export async function ruoliClick(a,b){
 const en=E(),id=en.open,sb=H.V.sb;
 if(a==='exstogli'){if(!confirm(`Togliere ${b.dataset.n} dallo staff dell'ente? Esce anche dalle classi dell'ente in cui è docente.`))return true;
  const {error}=await sb.rpc('dextera_ente_staff_salva',{p_ente:id,p_email:null,p_user:b.dataset.id,p_ruolo:null});
  if(error){H.status(err(error),true);return true;}await ricarica();H.say('Tolto dallo staff.');return true;}
 if(a==='exclnew'){en.clsNew=true;H.render();H.$('exclf')?.nome?.focus();return true;}
 if(a==='exclno'){en.clsNew=false;H.render();return true;}
 if(a==='excdoc'){const {error}=await sb.rpc('dextera_ente_classe_persona',{p_ente:id,p_id:b.dataset.c,p_ruolo:'docente',p_user:b.dataset.id,p_togli:true});
  if(error){H.status(err(error),true);return true;}await loadClassiEnte(id);H.say('Docente tolto.');return true;}
 if(a==='excarch'){const c=(CL()[id]?.classi||[]).find(x=>x.id===b.dataset.c);if(!c)return true;
  const {error}=await sb.rpc('dextera_ente_classe_salva',{p_ente:id,p_id:c.id,p_nome:c.nome,p_percorso:c.percorso,p_descrizione:c.descrizione,p_archiviata:!!b.dataset.v});
  if(error){H.status(err(error),true);return true;}await loadClassiEnte(id);H.say(b.dataset.v?'Classe archiviata.':'Classe di nuovo attiva.');return true;}
 return false;
}
export function ruoliChange(t){
 const en=E(),id=en.open,sb=H.V.sb;
 if(t.classList?.contains('exsel')){sb.rpc('dextera_ente_staff_salva',{p_ente:id,p_email:null,p_user:t.dataset.id,p_ruolo:t.value}).then(async({error})=>{
   if(error){H.status(err(error),true);await ricarica();return;}await ricarica();H.say('Ruolo cambiato: '+RUOLI[t.value]+'.');document.getElementById(t.id)?.focus();});return true;}
 if(t.classList?.contains('excadd')&&t.value){const r=t.dataset.r;sb.rpc('dextera_ente_classe_persona',{p_ente:id,p_id:t.dataset.c,p_ruolo:r,p_user:t.value,p_togli:false}).then(async({error})=>{
   if(error){H.status(err(error),true);t.value='';return;}await loadClassiEnte(id);H.say(r==='docente'?'Docente aggiunto alla classe.':'Studente aggiunto alla classe.');});return true;}
 return false;
}
export function ruoliSubmit(f){
 const en=E(),id=en.open,sb=H.V.sb,fid=f.getAttribute('id');
 if(fid==='exsf'){const email=f.email.value.trim(),r=f.ruolo.value;
  sb.rpc('dextera_ente_staff_salva',{p_ente:id,p_email:email,p_user:null,p_ruolo:r}).then(async({data,error})=>{
   if(error){H.status(err(error),true);return;}await ricarica();H.say(`${data?.nome||email} ora è ${FRASE[r]} dell'ente: riceve una notifica.`);H.$('exsf')?.email?.focus();});return true;}
 if(fid==='excf'){const F=f.elements,p={funzioni:{},limiti:{},delega:[...f.querySelectorAll('[name=dl]:checked')].map(i=>i.value)};
  for(const k of Object.keys(FUNZ))p.funzioni[k]=F['f_'+k].checked;
  for(const k of Object.keys(LIM)){const v=F['l_'+k].value.trim();p.limiti[k]=v===''?null:Number(v);}
  sb.rpc('dextera_admin_ente_contratto',{p_ente:id,p}).then(({data,error})=>{
   if(error){H.status(err(error),true);return;}if(en.det)en.det.contratto=data;H.render();H.say('Contratto salvato: vale subito.');});return true;}
 if(fid==='exclf'){const F=f.elements;
  sb.rpc('dextera_ente_classe_salva',{p_ente:id,p_id:null,p_nome:F.nome.value.trim(),p_percorso:F.percorso.value,p_descrizione:F.descrizione.value.trim()||null,p_archiviata:false}).then(async({error})=>{
   if(error){H.status(err(error),true);return;}en.clsNew=false;await loadClassiEnte(id);H.say('Classe creata: aggiungi docenti e studenti.');});return true;}
 return false;
}
