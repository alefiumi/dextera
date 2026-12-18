/* «🔐 Ruoli e permessi» (v0.208.0, file supabase/migrations/20270126090000_dextera_gestionale_permessi.sql; scelta dell'autore del 16/12/2026).
   Solo per il super amministratore: per ogni ruolo quali voci del menu vede. Si possono solo togliere voci a quelle del ruolo; i permessi veri
   restano sul server. Il super vede sempre tutto; cruscotto e panoramica dell'ente non si tolgono. */
/* v0.209.0 (file 20270127090000_dextera_ruoli_personali.sql): «Ruoli nuovi». Ruolo dell'ente: nome e permessi (valgono sul server).
   Ruolo di Dextera: nome e base (amministratore o segreteria): sul server vale la base, qui gli si tolgono voci come agli altri. */
/* v0.233.0 (file 20270214090000_dextera_permessi_corso.sql, Corso Standard ABA fase 9): tabella «Corso: calendario, schede e reel». Il super dà
   📅 calendario, 📖 schede e 🎬 reel ai ruoli di sempre (dextera_gestionale_conf.permessi) e ai ruoli nuovi (dextera_ruoli.permessi). Valgono sul
   server: Dextera ovunque, staff dell'ente nelle classi e galassie del suo ente, docente nella sua classe. Le voci del menu seguono il permesso. */
import {PERM_X,setRuoliPersonali} from './enti-ruoli.js';
let H=null;
export function initPermessi(h){H=h;}
const e_=s=>H.esc(s);
const SQL='supabase/migrations/20270126090000_dextera_gestionale_permessi.sql';
export const DEF_NASCOSTE={admin:['str','uni','pk']};
const RUOLI_DX=[['admin','Amministratore'],['segreteria','Segreteria']];
const RUOLI_EN=[['referente','Referente'],['amministrazione','Amministrazione'],['ldm','LDM'],['collaboratore','Collaboratore']];
const SEZ_EN=[['pers','👥 Persone e staff'],['stud','📋 Studenti'],['cls','🏫 Classi'],['cas','✨ Casate'],['badge','🏅 Badge'],['priv','🔒 Privacy'],
 ['arc','🗄 Archivio'],['vista','🌐 Cosa si vede'],['soldi','🧾 Incassi']];
// voci nascoste di un ruolo (senza il file: le scelte della v0.207.0)
export const nascosteDi=(V,r)=>((V.gconf?V.gconf.nascoste:DEF_NASCOSTE)||{})[r]||[];
function tabella(titolo,ruoli,righe,voci,nasc,nota){
 return `<section class="box" aria-labelledby="pm-${e_(ruoli[0][0])}"><h3 id="pm-${e_(ruoli[0][0])}">${titolo}</h3><p class="small mut">${nota}</p>
  <div class="tw"><table><thead><tr><th scope="col">Voce</th>${ruoli.map(([,t])=>`<th scope="col">${e_(t)}</th>`).join('')}</tr></thead><tbody>
  ${righe.filter(([k])=>ruoli.some(([r])=>(voci[r]||[]).includes(k))).map(([k,t])=>`<tr><th scope="row">${e_(t)}</th>${ruoli.map(([r,rt])=>(voci[r]||[]).includes(k)
    ?`<td><input type="checkbox" name="${e_(r+':'+k)}" aria-label="${e_(t.replace(/^\S+ /,'')+': '+rt)}"${(nasc[r]||[]).includes(k)?'':' checked'}></td>`:'<td class="mut" aria-label="non è del ruolo">—</td>').join('')}</tr>`).join('')}
  </tbody></table></div></section>`;
}
const SQL9='supabase/migrations/20270127090000_dextera_ruoli_personali.sql';
const SQL_CORSO='supabase/migrations/20270214090000_dextera_permessi_corso.sql';
const PERM_C=[['calendario','📅 Calendario','date, link delle live e registrazioni delle classi'],['schede','📖 Schede','schede di «Leggi e guarda», strategia e video delle schede'],['reel','🎬 Reel','video brevi della galassia'],
 ['editor','🪄 Editor delle galassie','amministratori: tutto l\'editor; staff dell\'ente, segreteria e docenti: i contenuti dei satelliti (schede, strategia, video) delle loro galassie']]; // v0.246.0: di serie ad amministratore, referente, LDM e docente
function corsoHtml(g){
 const e=e_;
 if(!g.permessi)return `<section class="box" aria-labelledby="pm-corso"><h3 id="pm-corso">Corso: calendario, schede e reel</h3><p class="msg err">Sul server manca il file ${SQL_CORSO}: l'autore deve applicarlo dallo SQL Editor (dopo aver pubblicato l'app 0.233.0). Intanto calendario e reel li usa solo il super amministratore.</p></section>`;
 const rn=(g.ruoli||[]),col=[...RUOLI_DX.map(([r,t])=>[r,t,'Dextera']),...rn.filter(r=>r.tipo==='dextera').map(r=>[r.id,r.nome,'Dextera']),
  ...RUOLI_EN.map(([r,t])=>[r,t,'ente']),['docente','Docente','classe'],...rn.filter(r=>r.tipo==='ente').map(r=>[r.id,r.nome,'ente'])];
 const ha=(r,p)=>{const x=rn.find(y=>y.id===r);return x?(x.permessi||[]).includes(p):((g.permessi||{})[r]||[]).includes(p);};
 return `<section class="box" aria-labelledby="pm-corso"><h3 id="pm-corso">Corso: calendario, schede e reel</h3>
  <p class="small mut">Il permesso «Editor delle galassie» si dà di serie ad amministratore, referente, LDM e docente; il docente cambia solo i contenuti dei satelliti delle galassie delle sue classi. Chi ha il permesso vede la voce nel menu e la usa anche sul server. Ruoli di Dextera: in tutte le classi e galassie. Ruoli dell'ente: solo nelle classi e nelle galassie del suo ente (un ente diverso è rifiutato). Docente: solo la sua classe e la galassia della sua classe (es. il docente mette link e registrazioni). Il super amministratore li ha sempre.</p>
  <form id="pmcform"><div class="tw"><table><thead><tr><th scope="col">Permesso</th>${col.map(([,t,d])=>`<th scope="col">${e(t)}<br><span class="small mut">${e(d)}</span></th>`).join('')}</tr></thead><tbody>
  ${PERM_C.map(([p,t,x])=>`<tr><th scope="row">${e(t)}<br><span class="small mut">${e(x)}</span></th>${col.map(([r,rt])=>`<td><input type="checkbox" name="${e('c:'+r+':'+p)}" aria-label="${e(t.replace(/^\S+ /,'')+': '+rt)}"${ha(r,p)?' checked':''}></td>`).join('')}</tr>`).join('')}
  </tbody></table></div><div class="row"><button class="btn acc">Salva i permessi del corso</button></div></form></section>`;
}
const PERM_ORD=['studenti','leggi_studenti','classi','casate','badge','offerta','contenuti','pagamenti'];
function ruoliHtml(g){
 const e=e_,r=g.ruoli,ed=H.V.pmRuolo;
 if(!r)return `<section class="box"><h3>Ruoli nuovi</h3><p class="msg err">Per creare ruoli nuovi sul server manca il file ${SQL9}: l'autore deve applicarlo dallo SQL Editor (dopo aver pubblicato l'app 0.209.0).</p></section>`;
 const base=b=>b==='admin'?'amministratore':'segreteria';
 const riga=x=>`<li class="row sp"><span><b>${e(x.nome)}</b> <span class="small mut">· ${x.tipo==='ente'?'ente: '+e((x.permessi||[]).filter(p=>PERM_X[p]&&!(p==='leggi_studenti'&&x.permessi.includes('studenti'))).map(p=>PERM_X[p]).join(', ')||'solo la panoramica'):'Dextera, come '+base(x.base)}${(x.permessi||[]).some(p=>PERM_C.some(c=>c[0]===p))?' · corso: '+e(PERM_C.filter(c=>(x.permessi||[]).includes(c[0])).map(c=>c[1].replace(/^\S+ /,'').toLowerCase()).join(', ')):''}
   · ${x.usato?x.usato+(x.usato===1?' persona':' persone'):'non dato a nessuno'}</span></span>
   <span class="row"><button type="button" class="btn mini" data-a="pmredit" data-id="${e(x.id)}">Modifica</button><button type="button" class="btn mini" data-a="pmrdel" data-id="${e(x.id)}"${x.usato?' disabled title="È dato a qualcuno: prima toglilo"':''}>Elimina</button></span></li>`;
 const form=!ed?`<div class="row"><button type="button" class="btn" data-a="pmrnew" data-v="ente">＋ Ruolo dell'ente</button><button type="button" class="btn" data-a="pmrnew" data-v="dextera">＋ Ruolo di Dextera</button></div>`
  :`<form id="pmrform" aria-labelledby="pmr-t"><h4 id="pmr-t">${ed.id?'Modifica il ruolo':ed.tipo==='ente'?'Nuovo ruolo dell\'ente':'Nuovo ruolo di Dextera'}</h4>
   <label class="f">Nome (es. ${ed.tipo==='ente'?'Tutor, Coordinatore':'Contenuti, Contabilità'})<input type="text" name="nome" maxlength="40" required value="${e(ed.nome||'')}"></label>
   ${ed.tipo==='ente'?`<fieldset class="f"><legend class="small">Cosa può fare nell'ente (oltre a vedere la panoramica). Una funzione spenta nel contratto resta spenta.</legend>
     ${PERM_ORD.map(p=>`<label class="ck"><input type="checkbox" name="perm" value="${p}"${(ed.permessi||[]).includes(p)?' checked':''}> ${e(PERM_X[p])}</label>`).join('')}</fieldset>
     <p class="small mut">Lo danno gli amministratori e la segreteria nella scheda dell'ente (Persone e staff) o in Nuovi account; il referente no.</p>`
   :ed.id?`<p class="small mut">Sul server vale come ${base(ed.base)}. Le voci si scelgono nella tabella qui sopra.</p>`
   :`<fieldset class="f"><legend class="small">Base: sul server vale come</legend>${['admin','segreteria'].map(b=>`<label class="ck"><input type="radio" name="base" value="${b}"${(ed.base||'segreteria')===b?' checked':''}> ${base(b)}</label>`).join('')}</fieldset>
     <p class="small mut">Parte con le voci della base; poi togli quelle che non servono nella tabella «Dextera». Lo dà solo il super amministratore, dalla scheda della persona (Ruolo nel gestionale) o in Nuovi account.</p>`}
   <div class="row"><button class="btn acc">${ed.id?'Salva':'Crea il ruolo'}</button><button type="button" class="btn" data-a="pmrcancel">Annulla</button></div></form>`;
 return `<section class="box" aria-labelledby="pm-nuovi"><h3 id="pm-nuovi">Ruoli nuovi</h3>
  <p class="small mut">Ruoli in più rispetto a quelli di sempre. Un ruolo dell'ente ha i permessi che scegli (valgono anche sul server). Un ruolo di Dextera vale sul server come la sua base e nel menu vede le voci che lasci.</p>
  ${r.length?`<ul class="mlist">${r.map(riga).join('')}</ul>`:'<p class="mut">Nessun ruolo nuovo.</p>'}${form}</section>`;
}
export function permessiHtml(nomi){
 const V=H.V,g=V.gconf;
 if(!g)return `<div class="box"><h2>🔐 Ruoli e permessi</h2><p class="msg err">Sul server manca il file ${SQL}: l'autore deve applicarlo dallo SQL Editor (dopo aver pubblicato l'app 0.208.0). Intanto valgono le scelte della v0.207.0.</p></div>`;
 const nasc=V.pmDraft||g.nascoste||{},righe=Object.entries(nomi).filter(([k])=>k!=='dash');
 return `<div class="box"><h2>🔐 Ruoli e permessi</h2>
  <p class="small mut">Scegli quali voci del menu vede ogni ruolo. Si possono solo togliere voci a quelle che il ruolo può avere (il trattino): chi non vede una voce non può usarla dal gestionale, ma i permessi del server restano quelli del ruolo. Il super amministratore vede sempre tutto; il cruscotto e la panoramica dell'ente ci sono per tutti.</p></div>
  <form id="pmform">
  ${tabella('Dextera',[...RUOLI_DX,...(g.ruoli||[]).filter(r=>r.tipo==='dextera').map(r=>[r.id,r.nome])],righe,g.voci,nasc,'Amministratori e segreteria di Dextera. DEX e questa sezione sono solo del super amministratore.')}
  ${tabella('Persone degli enti',RUOLI_EN,SEZ_EN,g.voci,nasc,'Le voci del menu di chi lavora in un ente. Una funzione spenta nel contratto dell\'ente toglie comunque la sua voce. Il docente vede solo «Le mie classi».')}
  <div class="row"><button class="btn acc">Salva</button><button type="button" class="btn" data-a="pmdef">Torna alle scelte iniziali</button></div></form>
  ${corsoHtml(g)}
  ${ruoliHtml(g)}`;
}
const leggi=f=>{const g=H.V.gconf,n={};for(const [r,L] of Object.entries(g.voci||{})){const x=L.filter(k=>{const c=f.elements.namedItem(r+':'+k);return c&&!c.checked;});if(x.length)n[r]=x;}return n;};
async function salva(n,msg){
 const {data,error}=await H.V.sb.rpc('dextera_admin_gestionale_conf_salva',{p_nascoste:n});
 if(error){H.status(H.errText(error),true);return;}
 H.V.gconf=data;setRuoliPersonali(data.ruoli);H.V.pmDraft=null;H.render();H.say(msg);
}
async function conf(nome,args,msg){
 const {data,error}=await H.V.sb.rpc(nome,args);
 if(error){H.status(/dextera_ruolo_in_uso/.test(error.hint||'')?'Il ruolo è dato a qualcuno: prima toglilo a tutti.':/dextera_ruolo_nome/.test(error.hint||'')?'Nome non valido: da 1 a 40 caratteri, diverso dai ruoli che ci sono.':H.errText(error),true);return null;}
 H.V.gconf=data;setRuoliPersonali(data.ruoli);H.V.pmRuolo=null;H.render();H.say(msg);return data;
}
export async function permessiClick(a,b){
 const V=H.V,g=V.gconf;
 if(a==='pmrnew'){V.pmRuolo={tipo:b.dataset.v,permessi:b.dataset.v==='ente'?['leggi_studenti']:[]};H.render();document.querySelector('#pmrform [name=nome]')?.focus();return true;}
 if(a==='pmredit'){const r=(g.ruoli||[]).find(x=>x.id===b.dataset.id);if(r){V.pmRuolo={...r};H.render();document.querySelector('#pmrform [name=nome]')?.focus();}return true;}
 if(a==='pmrcancel'){V.pmRuolo=null;H.render();return true;}
 if(a==='pmrdel'){const r=(g.ruoli||[]).find(x=>x.id===b.dataset.id);if(!r||!confirm(`Eliminare il ruolo «${r.nome}»?`))return true;
  await conf('dextera_admin_ruolo_personale_togli',{p_id:r.id},'Ruolo «'+r.nome+'» eliminato.');return true;}
 if(a!=='pmdef')return false;
 if(!confirm('Tornare alle scelte iniziali? All\'amministratore mancano Struttura, Universo e Pacchetti; gli altri ruoli vedono tutte le loro voci.'))return true;
 await salva(DEF_NASCOSTE,'Scelte iniziali ripristinate.');return true;
}
export async function permessiSubmit(f){
 if(f.getAttribute('id')==='pmrform'){
  const ed=H.V.pmRuolo,nome=f.nome.value.trim();if(!ed)return true;
  const p={id:ed.id||null,tipo:ed.tipo,nome,base:ed.id?ed.base:(f.base?f.base.value:null),permessi:[...f.querySelectorAll('[name=perm]:checked')].map(x=>x.value)};
  const prima=new Set((H.V.gconf.ruoli||[]).map(r=>r.id));
  const d=await conf('dextera_admin_ruolo_personale_salva',{p},ed.id?'Ruolo «'+nome+'» salvato.':'Ruolo «'+nome+'» creato.');
  // un ruolo di Dextera nuovo parte con le voci della base come sono ora
  const nuovo=d&&!ed.id&&ed.tipo==='dextera'?(d.ruoli||[]).find(r=>!prima.has(r.id)):null;
  if(nuovo&&nascosteDi(H.V,nuovo.base).length)await salva({...(d.nascoste||{}),[nuovo.id]:nascosteDi(H.V,nuovo.base)},'Ruolo «'+nome+'» creato: ha le voci di '+(nuovo.base==='admin'?'amministratore':'segreteria')+' di adesso.');
  return true;}
 if(f.getAttribute('id')==='pmcform'){ // v0.233.0
  const p={};for(const c of f.querySelectorAll('input[name^="c:"]')){const [,r,k]=c.name.split(':');(p[r]||(p[r]=[]));if(c.checked)p[r].push(k);}
  const {data,error}=await H.V.sb.rpc('dextera_admin_permessi_corso_salva',{p});
  if(error){H.status(H.errText(error),true);return true;}
  H.V.gconf=data;setRuoliPersonali(data.ruoli);H.render();H.say('Permessi del corso salvati: valgono dal prossimo accesso di ognuno (o ricaricando la pagina).');return true;}
 if(f.getAttribute('id')!=='pmform')return false;
 await salva(leggi(f),'Permessi salvati: valgono dal prossimo accesso di ognuno (o ricaricando la pagina).');return true;
}
