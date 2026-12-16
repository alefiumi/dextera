/* Casate: creare, modificare e archiviare le casate; per un ente anche spostare le persone e smistare chi non ha casata
   (v0.199.0, rilascio C1, scelte dell'autore del 16/12/2026; file SQL 20270120090000_dextera_mondi.sql).
   - Ambiti di Dextera (casate grandi, percorso completo, galassie): solo gli amministratori, dalla sezione Casate (lms.js usa
     casateEditHtml e cardBtns).
   - Ambito di un ente ('ente-<id>'): amministratori, segreteria e referente, dalla scheda «✨ Casate» dell'ente (enteCasateHtml).
   Chi studia nell'ente vede solo i totali delle casate, mai i nomi delle persone delle altre casate. */
let H=null;
export function initCasate(h){H=h;}
const K=()=>H.V.ks||(H.V.ks={ente:null,dati:null,persone:null,err:'',edit:null,q:''});
const e_=s=>H.esc(s);
const COL=/^#[0-9a-f]{6}$/i;
const SQL='supabase/migrations/20270120090000_dextera_mondi.sql';
const missing=e=>/PGRST202|Could not find the function|does not exist/i.test(((e&&e.code)||'')+' '+((e&&e.message)||''));
const err=e=>missing(e)?'Sul server manca il file '+SQL+': l\'autore deve applicarlo dallo SQL Editor (dopo aver pubblicato l\'app 0.199.0).':H.errText(e);
let reloadDextera=async()=>{};
export function setReloadDextera(f){reloadDextera=f;}

/* ---------- ente ---------- */
export async function loadEnteCasate(ente){
 const k=K();k.ente=ente;k.dati=null;k.persone=null;k.err='';H.render();
 const [a,p]=await Promise.all([H.V.sb.rpc('dextera_ente_casate',{p_ente:ente}),H.V.sb.rpc('dextera_ente_casate_persone',{p_ente:ente,p_q:null})]);
 if(k.ente!==ente)return;
 if(a.error||p.error){k.err=err(a.error||p.error);k.dati={};k.persone=[];}
 else{k.dati=a.data||{};k.persone=p.data||[];}
 H.render();
}
export function enteCasateHtml(ente,puo){
 const k=K();
 if(k.ente!==ente||!k.dati)return '<div class="box"><h3>✨ Casate</h3><p class="mut">Carico…</p></div>';
 if(k.err)return `<div class="box"><h3>✨ Casate</h3><p class="msg err">${e_(k.err)}</p></div>`;
 const st=k.dati.stagione||{},a=k.dati.ambito||{casate:[],senza:0},cs=a.casate||[];
 const nome=id=>{const c=cs.find(x=>x.id===id);return c?(c.simbolo||'')+' '+c.nome:'—';};
 const q=k.q.trim().toLowerCase(),pp=(k.persone||[]).filter(p=>!q||(p.nome||'').toLowerCase().includes(q));
 return `<div class="box" aria-labelledby="ks-t"><h3 id="ks-t">✨ Casate</h3>
  <p class="small mut">Le casate dell'ente valgono per tutte le sue galassie: chi studia nell'ente gareggia solo con le persone dell'ente. Dentro le galassie ci sono gli equipaggi. Nell'app gli studenti vedono solo i totali delle casate (punti e quante persone), non i nomi.
   Stagione in corso: <b>${e_(st.nome||st.id||'')}</b>${st.fine?' (fino al '+e_(H.day(st.fine))+')':''}.</p>
  ${cs.length?`<div class="ccards">${cs.map(c=>`<div class="ccard" style="--kc:${COL.test(c.colore||'')?c.colore:'var(--acc)'}">
   <p class="cnm"><span aria-hidden="true">${e_(c.simbolo||'')}</span> <b>${e_(c.nome)}</b></p>
   <p class="small"><span class="num">${H.N(c.membri)}</span> ${c.membri===1?"membro":"membri"} · <span class="num">${H.N(c.punti)}</span> punti</p>${puo?cardBtns(a.ambito,c):''}</div>`).join('')}</div>`
   :'<p class="msg">L\'ente non ha ancora casate: di solito ne bastano 3. Finché non ci sono, i punti degli studenti non vanno a nessuna casata.</p>'}
  ${puo?casateEditHtml(a):''}
  ${puo&&cs.length?`<div class="row"><button type="button" class="btn" data-a="kssenza" data-amb="${e_(a.ambito)}"${a.senza?'':' disabled'}>🎲 Smista i ${H.N(a.senza)} senza casata</button></div>`:''}</div>
  <div class="box" aria-labelledby="ksp-t"><h3 id="ksp-t">Persone e casate</h3>
  <label class="f">Cerca per nome utente<input type="search" id="ksq" value="${e_(k.q)}" maxlength="100" autocomplete="off"></label>
  ${pp.length?`<div class="tw"><table><thead><tr><th scope="col">Persona</th><th scope="col">Casata</th></tr></thead><tbody>${pp.map(p=>`<tr><td>${e_(p.nome||'(senza nome)')}</td><td>${puo&&cs.length?`<select class="ksmove" data-id="${e_(p.id)}" data-amb="${e_(a.ambito)}" aria-label="Casata di ${e_(p.nome||'')}">${p.casata?'':'<option value="" selected>— senza casata —</option>'}${cs.map(c=>`<option value="${e_(c.id)}"${c.id===p.casata?' selected':''}>${e_((c.simbolo||'')+' '+c.nome)}</option>`).join('')}</select>`:e_(nome(p.casata))}</td></tr>`).join('')}</tbody></table></div>`
   :`<p class="mut">${(k.persone||[]).length?'Nessuno con questo nome.':'Nessun membro nell\'ente.'}</p>`}
  <p class="small mut">Spostare qualcuno vale da subito; i punti già fatti restano alla casata di prima. La persona riceve una notifica.</p></div>`;
}

/* ---------- comune (Dextera ed ente) ---------- */
export function cardBtns(amb,c){
 return `<div class="row"><button type="button" class="btn mini" data-a="ksedit" data-amb="${e_(amb)}" data-id="${e_(c.id)}">✏️ Modifica</button><button type="button" class="btn mini" data-a="ksdel" data-amb="${e_(amb)}" data-id="${e_(c.id)}" data-n="${e_(c.nome)}">🗄 Archivia</button></div>`;
}
export function casateEditHtml(a){
 const k=K(),E=k.edit&&k.edit.amb===a.ambito?k.edit:null;
 if(!E)return `<div class="row"><button type="button" class="btn" data-a="ksnew" data-amb="${e_(a.ambito)}">＋ Nuova casata</button></div>`;
 return `<form id="ksform" class="box inset" aria-labelledby="ksf-t"><h4 id="ksf-t">${E.nuova?'Nuova casata':'Modifica «'+e_(E.nome)+'»'}</h4>
  <label class="f">Nome<input type="text" name="nome" required minlength="2" maxlength="30" value="${e_(E.nome||'')}" placeholder="Per esempio: Leoni"></label>
  ${E.nuova?`<label class="f">Id (solo lettere minuscole, da 2 a 20; non si cambia)<input type="text" name="id" required pattern="[a-z]{2,20}" maxlength="20" value="${e_(E.id||'')}"></label>`:`<p class="small mut">Id: <code>${e_(E.id)}</code></p>`}
  <div class="row"><label class="f">Simbolo (un'emoji)<input type="text" name="simbolo" required maxlength="8" value="${e_(E.simbolo||'')}" placeholder="🦁"></label>
   <label class="f">Colore<input type="color" name="colore" value="${e_(COL.test(E.colore||'')?E.colore:'#7c3aed')}"></label>
   <label class="f">Ordine<input type="number" name="ordine" min="0" max="99" value="${E.ordine??1}"></label></div>
  <div class="row"><button class="btn acc">Salva</button><button type="button" class="btn" data-a="kscancel">Annulla</button></div></form>`;
}
// v0.202.0: nella sezione Casate le casate degli enti stanno in V.cas.enti, nella scheda dell'ente in K().dati
const casateDi=amb=>amb.startsWith('ente-')?(H.V.tab==='cas'?(H.V.cas?.enti||[]).find(e=>e.a?.ambito===amb)?.a?.casate:K().dati?.ambito?.casate)||[]:((H.V.cas?.ambiti||[]).find(x=>x.ambito===amb)?.casate||[]);
// v0.202.0: le casate degli enti si cambiano anche dalla sezione Casate: lì si ricarica la sezione
const reload=async amb=>{if(amb.startsWith('ente-')&&H.V.tab!=='cas')await loadEnteCasate(amb.slice(5));else await reloadDextera();};
// id proposto dal nome: lettere minuscole senza accenti, con il prefisso dell'ente se c'è posto
const slug=(amb,n)=>{const b=(n||'').normalize('NFD').replace(/[^a-zA-Z]/g,'').toLowerCase();const p=amb.startsWith('ente-')?amb.slice(5).replace(/[^a-z]/g,''):'';return ((p&&(p+b).length<=20?p:'')+b).slice(0,20);};

export async function casateClick(a,b){
 const k=K(),amb=b.dataset.amb||'';
 switch(a){
  case 'ksnew':k.edit={amb,nuova:true,ordine:casateDi(amb).length+1};H.render();H.$('ksform')?.nome?.focus();return true;
  case 'ksedit':{const c=casateDi(amb).find(x=>x.id===b.dataset.id);if(!c)return true;k.edit={amb,nuova:false,...c};H.render();H.$('ksform')?.nome?.focus();return true;}
  case 'kscancel':{const amb0=k.edit?.amb;k.edit=null;H.render();document.querySelector(`[data-a=ksnew][data-amb="${CSS.escape(amb0||'')}"]`)?.focus();return true;}
  case 'ksdel':{if(!confirm(`Archiviare la casata «${b.dataset.n}»? I suoi membri passano alle altre casate (a caso, in modo equilibrato) e ricevono una notifica. I punti già fatti restano nello storico. La casata resta in 🗄 Archivio e cestino, da dove si rimette in uso.`))return true;
   const {error}=await H.V.sb.rpc('dextera_admin_casata_togli',{p_id:b.dataset.id});if(error){H.status(err(error),true);return true;}
   await reload(amb);H.say('Casata archiviata.');return true;}
  case 'ksgal':{const on=b.dataset.v==='1';
   if(!confirm(on?'Riaccendere le casate delle galassie? Da oggi ogni punto conta anche per la casata della galassia in cui si studia.':'Spegnere le casate delle galassie? Da oggi ogni punto va solo alla casata grande. Chi è già in una casata di galassia la ritrova quando le riaccendi.'))return true;
   const {data,error}=await H.V.sb.rpc('dextera_admin_flotta_conf_salva',{p_casate_galassie:on});
   if(error){H.status(missing(error)?'Sul server manca il file supabase/migrations/20270124090000_dextera_flotta_dextera.sql: l\'autore deve applicarlo dallo SQL Editor (dopo aver pubblicato l\'app 0.206.0).':H.errText(error),true);return true;}
   H.V.fconf=data;H.render();H.say(on?'Casate delle galassie riaccese.':'Casate delle galassie spente: ora ci sono solo le casate grandi.');H.$('ksgalbox')?.querySelector('button')?.focus();return true;}
  case 'kssenza':{if(!confirm('Mettere in una casata, a caso e in modo equilibrato, tutte le persone che non ne hanno una?'))return true;
   const {data,error}=await H.V.sb.rpc('dextera_admin_casata_assegna',{p_ids:null,p_ambito:amb,p_casata:null,p_blocca:false,p_senza:true});
   if(error){H.status(err(error),true);return true;}await reload(amb);H.say(`Fatto: ${H.N(data?.persone||0)} ${data?.persone===1?'persona smistata':'persone smistate'}.`);return true;}
 }
 return false;
}
export async function casateSubmit(f){
 if(f.getAttribute('id')!=='ksform')return false;
 const k=K(),E=k.edit;if(!E)return true;
 const p={nome:f.nome.value.trim(),simbolo:f.simbolo.value.trim(),colore:f.colore.value,ordine:+f.ordine.value||0};
 const id=E.nuova?(f.elements.namedItem('id')?.value||'').trim():E.id;
 const {error}=await H.V.sb.rpc('dextera_admin_casata_salva',{p_ambito:E.amb,p_id:id,p,p_nuova:!!E.nuova});
 if(error){H.status(/dextera_casata_doppia/.test(error.hint||error.message||'')?'Questo id è già usato da un\'altra casata: scegline un altro.':err(error),true);return true;}
 const amb=E.amb;k.edit=null;await reload(amb);H.say(E.nuova?'Casata creata.':'Casata salvata.');
 return true;
}
export async function casateChange(t){
 if(t.id==='ksq'){K().q=t.value;H.render();const i=H.$('ksq');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length);}return true;}
 if(t.classList?.contains('ksmove')){
  if(!t.value)return true;
  const {error}=await H.V.sb.rpc('dextera_admin_casata_assegna',{p_ids:[t.dataset.id],p_ambito:t.dataset.amb,p_casata:t.value,p_blocca:false,p_senza:false});
  if(error){H.status(err(error),true);return true;}
  await reload(t.dataset.amb);H.say('Persona spostata.');return true;
 }
 if(t.form?.getAttribute('id')==='ksform'&&t.name==='nome'&&K().edit?.nuova){const i=t.form.querySelector('[name=id]');if(i&&!i.dataset.toccato)i.value=slug(K().edit.amb,t.value);return true;}
 if(t.form?.getAttribute('id')==='ksform'&&t.name==='id'){t.dataset.toccato='1';return true;}
 return false;
}
