/* Gestionale nuovo (v0.118.0, file supabase/migrations/20261210090000_dextera_gestionale2.sql): cruscotto, elenco degli utenti con
   filtri, selezione ed esportazione CSV, casate assegnate dall'amministratore (a una casata scelta o a caso, con il blocco del cambio
   fino alla fine della stagione), stagioni con inizio e durata decisi qui, classi con docenti e studenti, registro delle attività.
   Un docente che non è amministratore vede solo «Le mie classi». Senza il file SQL queste sezioni lo dicono e il resto del gestionale
   funziona come prima (la ricerca degli utenti torna quella del rilascio 1). Tutto il testo passa da esc(). */
export const SQL_G2='supabase/migrations/20261210090000_dextera_gestionale2.sql';
import {casateEditHtml,cardBtns} from './casate.js';
import {ANAG_COLS,anagCells} from './segreteria.js';
import {inCestino} from './archivio.js'; // v0.204.0
import {sbHtml} from './sblocco.js'; // v0.272.0: come si aprono i satelliti
import {ngHtml} from './negozio.js'; // v0.270.0: vetrina nascosta per la classe
let H=null; // {V, $, esc, day, dt, N, status, say, errText, render, loadUser}
export const initLms=h=>{H=h;};
export const LMS_HINT={dextera_filtro:'Filtro non valido.',dextera_senza_casate:'Questo percorso non ha casate.',dextera_troppe:'Troppe persone in una volta.',
 dextera_bloccata:'Il cambio di casata è bloccato fino alla fine della stagione.',dextera_casata:'Questa casata non esiste.',
 dextera_stagione_nome:'Scrivi il nome della stagione (fino a 60 caratteri).',dextera_stagione_date:'Date non valide: la fine viene dopo l\'inizio e una stagione dura al massimo 400 giorni.',
 dextera_stagione_passato:'Una stagione nuova comincia da oggi in poi; di una già cominciata non si cambia l\'inizio.',
 dextera_stagione_fine:'La fine non può essere prima di oggi.',dextera_stagione_voto:'Le date del voto devono stare dentro la stagione, con l\'apertura prima della chiusura.',
 dextera_stagione_sovrapposta:'Si sovrappone a un\'altra stagione decisa: cambia le date.',dextera_stagione_cominciata:'Una stagione già cominciata non si può eliminare.',
 dextera_classe_nome:'Nome della classe da 1 a 80 caratteri, descrizione fino a 300.',dextera_classe:'Questa classe non esiste più.',
 dextera_docente:'Solo i docenti della classe possono vederla.',dextera_codice:'Codice non valido.'};
const missing=e=>/PGRST202|Could not find the function|schema cache/i.test(((e&&e.message)||'')+' '+((e&&e.code)||''));
const errT=e=>missing(e)?'Sul server manca il file '+SQL_G2+': l\'autore deve applicarlo dallo SQL Editor di Supabase (dopo aver pubblicato l\'app).':H.errText(e);
const rpc=async(fn,args)=>{const r=await H.V.sb.rpc(fn,args||{});return r;};
const MISS=()=>`<div class="box"><p class="msg">Questa sezione arriva con il file <code>${SQL_G2}</code>: l'autore lo applica dallo SQL Editor di Supabase dopo aver pubblicato l'app.</p></div>`;
const e_=t=>H.esc(t);
const pn=id=>id==='app'?'Casate grandi (tutta l\'app)':id==='base'?'Percorso completo':H.V.percorsi[id]||id;
const ATT={'':'Qualsiasi',oggi:'Oggi','7':'Ultimi 7 giorni','30':'Ultimi 30 giorni',inattivi30:'Non attivi da 30 giorni',mai:'Mai giocato'};
const RUO={'':'Tutti',admin:'Amministratori',segreteria:'Segreteria',revisore:'Docenti revisori',docente:'Docenti di una classe',studente:'Studenti di una classe'};
const RUO1={admin:'Amministratore',segreteria:'Segreteria',revisore:'Docente revisore',docente:'Docente'};
const ORD={nome:'Nome',xp:'XP (dal più alto)',attivita:'Ultima attività',iscrizione:'Iscrizione (dal più recente)'};
const PAG=100;
const today=()=>new Date().toLocaleDateString('sv',{timeZone:'Europe/Rome'});

/* ---------- prova del file SQL: il cruscotto risponde ---------- */
export async function probeG2(){
 const V=H.V;
 const {data,error}=await rpc('dextera_admin_cruscotto');
 if(error||!data||typeof data!=='object'){V.g2=false;V.dash={err:error&&!missing(error)?H.errText(error):''};}
 else{V.g2=true;V.dash=data;}
 return V.g2;
}

/* ---------- cruscotto ---------- */
const tile=(ic,n,t,sub)=>`<div class="tile"><span class="tic" aria-hidden="true">${ic}</span><b class="num">${H.N(n)}</b><span>${t}</span>${sub?`<small class="mut">${sub}</small>`:''}</div>`;
function bars(giorni,k,label,color){
 const max=Math.max(1,...giorni.map(g=>g[k]||0)),tot=giorni.reduce((s,g)=>s+(g[k]||0),0);
 return `<figure class="chart"><figcaption><b>${label}</b> <span class="mut small">ultimi 30 giorni · ${H.N(tot)} in tutto</span></figcaption>
  <div class="bars" role="img" aria-label="${e_(label)}: ${giorni.map(g=>H.day(g.giorno)+' '+(g[k]||0)).slice(-7).join(', ')} (ultimi 7 giorni; tabella sotto)">${giorni.map(g=>`<span style="--h:${Math.round((g[k]||0)/max*100)}%;--c:${color}" title="${e_(H.day(g.giorno))}: ${g[k]||0}"></span>`).join('')}</div>
  <div class="bx mut small"><span>${e_(H.day(giorni[0]?.giorno))}</span><span>oggi</span></div></figure>`;
}
export function dashHtml(){
 const V=H.V,d=V.dash;
 if(V.g2===false)return `<div class="box"><h2>Cruscotto</h2>${d&&d.err?`<p class="msg err">${e_(d.err)}</p>`:''}</div>${MISS()}`;
 if(!d)return '<div class="box"><p class="mut">Carico…</p></div>';
 const dv=d.dispositivi||{},pf=dv.piattaforme||{},g=d.giorni||[];
 const nodi={};for(const x of d.nodi||[])nodi[x.percorso]=(nodi[x.percorso]||0)+x.n;
 return `<div class="box"><div class="row sp"><h2>Cruscotto</h2><button class="btn" data-a="g2dash">↻ Aggiorna</button></div>
  <div class="tiles">${tile('👥',d.iscritti,'iscritti',H.N(d.con_nome)+' con un nome · '+H.N(d.in_cancellazione)+' in cancellazione')}
   ${tile('✨',d.nuovi7,'nuovi in 7 giorni',H.N(d.nuovi30)+' in 30 giorni')}
   ${tile('🔥',d.attivi_oggi,'attivi oggi',H.N(d.attivi7)+' in 7 giorni · '+H.N(d.attivi30)+' in 30')}
   ${tile('✅',d.passi_fatti,'passi fatti',H.N(Object.values(nodi).reduce((a,b)=>a+b,0))+' satelliti accesi ed esami')}</div>
  <div class="row">${H.V.segr?'':`<button class="btn" data-a="tab" data-v="segn">🚩 ${H.N(d.segnalazioni)} segnalazioni aperte</button><button class="btn" data-a="tab" data-v="rev">✍️ ${H.N(d.revisioni)} revisioni in attesa</button>`}<button class="btn" data-a="tab" data-v="classi">🏫 ${H.N(d.classi)} ${d.classi===1?'classe':'classi'}</button></div></div>
 <div class="box"><h2>Dispositivi (anche senza account)</h2>
  <p class="small mut">Conteggio anonimo: ogni dispositivo manda una volta al giorno un numero a caso, se l'app è installata e se c'è un account (sì o no). Chi lo spegne dalle impostazioni non si conta; le app più vecchie della 0.118.0 non mandano niente. Dal 02/12/2026 contano solo le aperture dalla pagina pubblicata (non le prove).</p>
  <details class="small"><summary>Quanto sono precisi questi numeri?</summary><p class="mut">Un dispositivo è un browser, non una persona: chi usa telefono e computer conta due volte, chi apre l'app in due browser pure. Safari cancella il numero del dispositivo se il sito non installato non si apre per 7 giorni, e chi cancella i dati del browser riparte da capo: per questo «da sempre» cresce più delle persone vere. I più affidabili sono i numeri di un giorno (oggi, le barre dell'andamento) e quelli con l'app installata. Le persone con un account le conta per bene la riga «attivi».</p></details>
  <div class="tiles">${tile('📱',dv.attivi30,'dispositivi in 30 giorni',H.N(dv.oggi)+' oggi · '+H.N(dv.totale)+' da sempre')}
   ${tile('📲',dv.installati30,'con l\'app installata',H.N(dv.installati)+' da sempre')}
   ${tile('🕶️',dv.senza_account30,'senza account','negli ultimi 30 giorni')}
   ${tile('💻',(pf.desktop||0),'computer',`${H.N(pf.ios||0)} iPhone e iPad · ${H.N(pf.android||0)} Android${pf.altro?' · '+H.N(pf.altro)+' altri':''}`)}</div>
  ${H.V.segr?'':'<div class="row"><button class="btn" data-a="g2azzdisp" data-v="oggi">🧹 Azzera il conteggio di oggi</button><button class="btn" data-a="g2azzdisp" data-v="tutto">Azzera tutto il conteggio</button></div>'}</div>
 ${g.length?`<div class="box"><h2>Andamento</h2><div class="charts">${bars(g,'attivi','Persone attive','var(--acc)')}${bars(g,'nuovi','Nuovi iscritti','#7c3aed')}${bars(g,'dispositivi','Dispositivi','#d97706')}${bars(g,'senza_account','Dispositivi senza account','#64748b')}</div>
  <details><summary>Tabella dei giorni</summary><div class="tw"><table><thead><tr><th scope="col">Giorno</th><th scope="col" class="n">Attivi</th><th scope="col" class="n">Nuovi</th><th scope="col" class="n">Dispositivi</th><th scope="col" class="n">Senza account</th><th scope="col" class="n">Installati</th></tr></thead>
  <tbody>${g.slice().reverse().map(x=>`<tr><th scope="row">${e_(H.day(x.giorno))}</th><td class="n">${H.N(x.attivi)}</td><td class="n">${H.N(x.nuovi)}</td><td class="n">${H.N(x.dispositivi)}</td><td class="n">${H.N(x.senza_account)}</td><td class="n">${H.N(x.installati)}</td></tr>`).join('')}</tbody></table></div></details></div>`:''}
 <div class="box"><h2>Percorsi</h2>${(d.percorsi||[]).length?`<div class="tw"><table><thead><tr><th scope="col">Percorso</th><th scope="col" class="n">Scelto in «Cosa studi?»</th><th scope="col" class="n">Persone con progressi</th><th scope="col" class="n">Satelliti accesi ed esami</th><th scope="col" class="n">XP</th></tr></thead>
  <tbody>${d.percorsi.map(x=>`<tr><th scope="row">${e_(pn(x.percorso))}</th><td class="n">${H.N(x.scelto)}</td><td class="n">${H.N(x.con_progressi)}</td><td class="n">${H.N(nodi[x.percorso]||0)}</td><td class="n">${H.N(x.xp)}</td></tr>`).join('')}</tbody></table></div>`:'<p class="mut">Ancora nessun dato.</p>'}</div>`;
}
export async function loadDash(){const V=H.V;V.dash=null;H.render();await probeG2();H.render();H.say('Cruscotto aggiornato.');}

/* ---------- utenti: elenco con filtri ---------- */
const UL=()=>H.V.ul||(H.V.ul={f:{q:'',percorso:'',attivita:'',ruolo:'',casata:'',classe:'',ordine:'nome',cancellati:false,dal:'',al:''},res:null,tot:0,off:0,sel:new Set(),busy:false});
function ulArgs(f,off,lim){
 const p={ordine:f.ordine||'nome',limite:lim,offset:off};
 for(const k of ['q','percorso','attivita','ruolo','casata','classe','dal','al'])if(f[k])p[k]=f[k];
 if(f.cancellati)p.cancellati=true;
 return {p};
}
export async function loadUtenti(more){
 const V=H.V,u=UL();u.busy=true;if(!more){u.off=0;}
 H.say('Carico gli utenti…');
 const {data,error}=await rpc('dextera_admin_utenti',ulArgs(u.f,more?u.off:0,PAG));
 u.busy=false;
 if(error||!data){if(!data&&!error){V.g2=false;}H.status(error?errT(error):'Sul server manca il file '+SQL_G2+'.',true);u.res=u.res||[];H.render();return;}
 u.tot=data.totale||0;u.res=more?[...(u.res||[]),...(data.righe||[])]:(data.righe||[]);u.off=u.res.length;
 H.render();H.say(u.tot+(u.tot===1?' persona.':' persone.')+(u.res.length<u.tot?' Ne vedi '+u.res.length+'.':''));
}
function selOpts(o,v){return Object.entries(o).map(([k,t])=>`<option value="${e_(k)}"${k===v?' selected':''}>${e_(t)}</option>`).join('');}
function casOpts(v){
 const c=H.V.cas;if(!c||!c.ambiti)return '';
 return c.ambiti.map(a=>`<optgroup label="${e_(pn(a.ambito))}">${a.casate.map(k=>`<option value="${e_(k.id)}"${k.id===v?' selected':''}>${e_((k.simbolo||'')+' '+k.nome)}</option>`).join('')}<option value="senza:${e_(a.ambito)}"${v==='senza:'+a.ambito?' selected':''}>Senza casata</option></optgroup>`).join('');
}
const casName=id=>{for(const a of [...(H.V.cas?.ambiti||[]),...(H.V.cas?.enti||[]).map(e=>e.a)])for(const k of a.casate||[])if(k.id===id)return (k.simbolo||'')+' '+k.nome;return id;};
export function utentiListHtml(){
 const V=H.V,u=UL(),f=u.f,cl=V.cls?.list||[];
 const pOpts=Object.entries(V.percorsi).map(([k,t])=>`<option value="${e_(k)}"${k===f.percorso?' selected':''}>${e_(t)}</option>`).join('');
 const more=[f.attivita,f.ruolo,f.casata,f.classe,f.dal,f.al,f.cancellati].filter(Boolean).length;
 const rows=u.res;
 return `<div class="box"><h2>Utenti</h2>
  <form id="cerca" class="ufilt" role="search">
   <label class="f">Cerca per nome utente, email, nome e cognome, telefono, codice fiscale, matricola o id<input type="search" name="q" value="${e_(f.q)}" maxlength="100" autocomplete="off"></label>
   <label class="f">Percorso<select name="percorso"><option value="">Tutti</option>${pOpts}</select></label>
   <details${more?' open':''}><summary>Altri filtri${more?` <span class="pill">${more}</span>`:''}</summary>
    <div class="fgrid">
     <label class="f">Attività<select name="attivita">${selOpts(ATT,f.attivita)}</select></label>
     <label class="f">Ruolo<select name="ruolo">${selOpts(RUO,f.ruolo)}</select></label>
     ${V.segr?'':`<label class="f">Casata<select name="casata"><option value="">Tutte</option>${casOpts(f.casata)}</select></label>`}
     <label class="f">Classe<select name="classe"><option value="">Tutte</option>${cl.map(c=>`<option value="${e_(c.id)}"${c.id===f.classe?' selected':''}>${e_(c.nome)}</option>`).join('')}</select></label>
     <label class="f">Iscritti dal<input type="date" name="dal" value="${e_(f.dal)}"></label>
     <label class="f">Iscritti fino al<input type="date" name="al" value="${e_(f.al)}"></label>
     <label class="f">Ordina per<select name="ordine">${selOpts(ORD,f.ordine)}</select></label>
     <label class="ck"><input type="checkbox" name="cancellati"${f.cancellati?' checked':''}> Anche gli account in cancellazione</label>
    </div></details>
   <div class="row"><button class="btn acc">Filtra</button><button type="button" class="btn" data-a="g2ureset">Azzera i filtri</button></div></form>
  ${rows==null?'<p class="mut">Carico…</p>':`<div class="row sp"><p class="small mut" aria-live="polite">${H.N(u.tot)} ${u.tot===1?'persona':'persone'}${rows.length<u.tot?' · ne vedi '+H.N(rows.length):''}</p>
   <span class="row"><button type="button" class="btn" data-a="sgapri"${V.imp?' disabled':''}>⬆️ Importa anagrafica</button><button type="button" class="btn" data-a="g2csv"${u.tot?'':' disabled'}>⬇️ Esporta CSV</button></span></div>
   ${u.sel.size?`<div class="selbar" role="region" aria-label="Persone selezionate"><b>${u.sel.size} ${u.sel.size===1?'selezionata':'selezionate'}</b>
    ${V.segr?'':'<button type="button" class="btn" data-a="g2assegna">🏠 Assegna casata…</button>'}<button type="button" class="btn" data-a="g2inclasse">🏫 Metti in una classe…</button><button type="button" class="btn" data-a="isbulk">🎓 Iscrivi a un'offerta…</button><button type="button" class="btn" data-a="g2desel">Deseleziona</button></div>`:''}
   ${rows.length?`<label class="ck"><input type="checkbox" data-a2="selall"${rows.every(r=>u.sel.has(r.id))?' checked':''}> Seleziona tutte quelle in elenco</label>
   <ul class="list ulist">${rows.map(r=>`<li><input type="checkbox" data-a2="sel" data-id="${e_(r.id)}" aria-label="Seleziona ${e_(r.nome||r.email||'utente')}"${u.sel.has(r.id)?' checked':''}>
    <button data-a="user" data-id="${e_(r.id)}" aria-current="${V.sel===r.id}"><span><b>${e_(r.nome||'(senza nome)')}</b>${r.anag&&(r.anag.nome||r.anag.cognome)?' · '+e_([r.anag.nome,r.anag.cognome].filter(Boolean).join(' ')):''}${RUO1[r.ruolo]?' · '+RUO1[r.ruolo]:''}${r.cancellato_il?' · in cancellazione':''}<br><span class="small mut">${e_(r.email||'')}</span></span>
    <span class="small mut num">${H.N(r.xp)} XP · ${r.ultimo_giorno?'attivo '+e_(H.day(r.ultimo_giorno)):'mai giocato'}</span></button></li>`).join('')}</ul>
   ${rows.length<u.tot?`<button type="button" class="btn" data-a="g2more"${u.busy?' disabled':''}>Mostra altre ${Math.min(PAG,u.tot-rows.length)}</button>`:''}`:'<p class="mut">Nessuna persona con questi filtri.</p>'}`}
 </div>`;
}
export function utentiSubmit(form){
 const u=UL(),f=u.f,E=form.elements;
 f.q=E.q.value.trim();f.percorso=E.percorso.value;
 if(E.attivita){f.attivita=E.attivita.value;f.ruolo=E.ruolo.value;f.casata=E.casata?E.casata.value:'';f.classe=E.classe.value;f.dal=E.dal.value;f.al=E.al.value;f.ordine=E.ordine.value;f.cancellati=E.cancellati.checked;}
 u.sel.clear();loadUtenti();
}
export function utentiChange(t){
 const u=UL();
 if(t.dataset.a2==='sel'){if(t.checked)u.sel.add(t.dataset.id);else u.sel.delete(t.dataset.id);H.render();H.say(u.sel.size+' selezionate.');return true;}
 if(t.dataset.a2==='selall'){for(const r of u.res||[])if(t.checked)u.sel.add(r.id);else u.sel.delete(r.id);H.render();H.say(u.sel.size+' selezionate.');return true;}
 return false;
}
const csvCell=v=>{const s=v==null?'':String(v);return /[;"\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
async function csvUtenti(){
 const u=UL(),all=[];let off=0;H.say('Preparo il CSV…');
 for(let i=0;i<50;i++){
  const {data,error}=await rpc('dextera_admin_utenti',ulArgs(u.f,off,1000));
  if(error||!data){H.status(error?errT(error):'Non riuscito.',true);return;}
  all.push(...(data.righe||[]));off=all.length;if(off>=(data.totale||0)||!(data.righe||[]).length)break;
 }
 const amb=[...new Set(all.flatMap(r=>Object.keys(r.casate||{})))].sort((a,b)=>(a!=='app')-(b!=='app')||(a!=='base')-(b!=='base')||a.localeCompare(b));
 const head=['id','nome utente','email',...ANAG_COLS,'XP','serie','ultimo giorno','iscritto il','percorso scelto','ruolo',...amb.map(a=>'casata '+(a==='app'?'grande':a)),'classi','satelliti accesi ed esami','passi fatti','in cancellazione dal'];
 const lines=[head,...all.map(r=>[r.id,r.nome,r.email,...anagCells(r),r.xp,r.serie,r.ultimo_giorno,(r.iscritto_il||'').slice(0,10),r.percorso,r.ruolo,...amb.map(a=>r.casate?.[a]?casName(r.casate[a]):''),(r.classi||[]).join(' | '),r.accesi,r.passi,(r.cancellato_il||'').slice(0,10)])];
 const blob=new Blob(['﻿'+lines.map(l=>l.map(csvCell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'});
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='dextera-utenti-'+today()+'.csv';document.body.appendChild(a);a.click();
 setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);
 H.say('CSV pronto: '+all.length+' persone.');
}

/* ---------- casate ---------- */
export async function loadCasate(quiet){
 const V=H.V;if(!quiet){V.cas=null;H.render();}
 const [{data,error},fc]=await Promise.all([rpc('dextera_admin_casate'),rpc('dextera_flotta_conf')]);
 V.fconf=fc.error||!fc.data?null:fc.data; // v0.206.0: interruttore delle casate delle galassie (null = file non ancora applicato)
 if(error||!data){V.cas={err:error?errT(error):''};if(!error)V.g2=false;}else{const prima=V.cas?.enti;V.cas=data;if(prima)V.cas.enti=prima;}
 H.render();
 if(data&&!error)loadCasateEnti();
}
/* v0.202.0 (chiesto dall'autore): sotto le casate di Dextera quelle di ogni ente, un riquadro per ente come nell'Universo.
   Stesse funzioni della scheda «✨ Casate» dell'ente (dextera_ente_casate: amministratori, segreteria e referente). */
async function loadCasateEnti(){
 const V=H.V,{data,error}=await rpc('dextera_admin_enti');
 if(error||!data||!V.cas||V.cas.err)return;
 const L=(data.enti||[]).filter(e=>!e.archiviato).sort((a,b)=>(a.nome||'').localeCompare(b.nome||'','it'));
 const R=await Promise.all(L.map(e=>rpc('dextera_ente_casate',{p_ente:e.id})));
 if(!V.cas||V.cas.err)return;
 V.cas.enti=L.map((e,i)=>({id:e.id,nome:e.nome,valido:e.valido!==false,a:R[i].error?null:(R[i].data?.ambito||{ambito:'ente-'+e.id,casate:[],senza:0}),err:R[i].error?errT(R[i].error):''}));
 H.render();
}
export function casateHtml(){
 const V=H.V,c=V.cas;
 if(V.g2===false)return `<div class="box"><h2>Casate</h2></div>${MISS()}`;
 if(!c)return '<div class="box"><h2>Casate</h2><p class="mut">Carico…</p></div>';
 if(c.err)return `<div class="box"><h2>Casate</h2><p class="msg err">${e_(c.err)}</p></div>`;
 const st=c.stagione||{},m=V.casM||{};
 return `<div class="box"><h2>Casate</h2>
  <p class="small mut">Stagione in corso: <b>${e_(st.nome||st.id||'')}</b>${st.fine?' (fino al '+e_(H.day(st.fine))+')':''}. Puoi mettere le persone in una casata scelta o a caso, in modo che le casate restino equilibrate. Con «Blocca il cambio» la persona non può cambiare casata fino alla fine della stagione.</p>
  <p class="small mut">Per scegliere le persone vai in <button type="button" class="lnk" data-a="tab" data-v="utenti">Utenti</button>, filtra, selezionale e scegli «Assegna casata…».</p></div>
  ${galSwitchHtml()}
  ${(c.ambiti||[]).map(a=>`<section class="box" aria-labelledby="ca-${e_(a.ambito)}"><div class="row sp"><h3 id="ca-${e_(a.ambito)}">${e_(pn(a.ambito))}${a.ambito!=='app'&&V.fconf?.casate_galassie===false?' <span class="tag">spente</span>':''}</h3>
   <button type="button" class="btn" data-a="g2senza" data-v="${e_(a.ambito)}"${a.senza?'':' disabled'}>🎲 Assegna i ${H.N(a.senza)} senza casata…</button></div>
   <div class="ccards">${(a.casate||[]).map(k=>`<div class="ccard" style="--kc:${/^#[0-9a-f]{3,8}$/i.test(k.colore||'')?k.colore:'var(--acc)'}">
    <p class="cnm"><span aria-hidden="true">${e_(k.simbolo||'')}</span> <b>${e_(k.nome)}</b></p>
    <p class="small"><span class="num">${H.N(k.membri)}</span> membri · <span class="num">${H.N(k.punti)}</span> punti${k.bloccati?` · 🔒 ${H.N(k.bloccati)}`:''}</p>
    <button type="button" class="btn" data-a="g2membri" data-v="${e_(k.id)}" aria-expanded="${m.id===k.id}">${m.id===k.id?'Chiudi i membri':'Membri'}</button>${cardBtns(a.ambito,k)}</div>`).join('')}</div>
   ${casateEditHtml(a)}
   ${(a.casate||[]).some(k=>k.id===m.id)?membriHtml(a.ambito):''}</section>`).join('')}
  ${enteCasHtml()}`;
}
// v0.206.0 (chiesto dall'autore, 16/12/2026): casate delle galassie di Dextera accese o spente. Spente: ogni punto va alla casata grande;
// chi è già in una casata di galassia la ritrova quando si riaccendono. Le casate degli enti non cambiano.
function galSwitchHtml(){
 const f=H.V.fconf;
 if(!f)return `<div class="box"><h3>Casate delle galassie</h3><p class="small mut">Per spegnerle per un po' serve sul server il file supabase/migrations/20270124090000_dextera_flotta_dextera.sql (dopo aver pubblicato l'app 0.206.0).</p></div>`;
 const on=f.casate_galassie!==false;
 return `<div class="box" id="ksgalbox"><h3>Casate delle galassie in Dextera: ${on?'accese':'spente'}</h3>
  <p class="small mut">${on?'Ogni punto vale due volte: per la casata grande (Nova, Pulsar, Quasar, Nebula) e per la casata della galassia in cui si studia.':'Ci sono solo le casate grandi: ogni punto, in qualunque galassia, va alla casata grande. Chi era già in una casata di galassia la ritrova quando le riaccendi. I punti delle stagioni passate restano.'} Le casate degli enti non cambiano.</p>
  <button type="button" class="btn" data-a="ksgal" data-v="${on?'0':'1'}">${on?'Spegni le casate delle galassie':'Riaccendi le casate delle galassie'}</button></div>`;
}
function enteCasHtml(){
 const V=H.V,E=V.cas?.enti,m=V.casM||{};
 if(!E)return '<div class="box"><h2>Casate degli enti</h2><p class="mut">Carico…</p></div>';
 if(!E.length)return '';
 const card=(a,k)=>`<div class="ccard" style="--kc:${/^#[0-9a-f]{3,8}$/i.test(k.colore||'')?k.colore:'var(--acc)'}">
    <p class="cnm"><span aria-hidden="true">${e_(k.simbolo||'')}</span> <b>${e_(k.nome)}</b></p>
    <p class="small"><span class="num">${H.N(k.membri)}</span> ${k.membri===1?'membro':'membri'} · <span class="num">${H.N(k.punti)}</span> punti</p>
    <button type="button" class="btn" data-a="g2membri" data-v="${e_(k.id)}" aria-expanded="${m.id===k.id}">${m.id===k.id?'Chiudi i membri':'Membri'}</button>${cardBtns(a.ambito,k)}</div>`;
 return `<div class="box"><h2>Casate degli enti</h2><p class="small mut">Ogni ente ha le sue casate, che valgono per tutte le sue galassie: chi studia nell'ente gareggia solo con le persone dell'ente. Le stesse cose si fanno dalla scheda «✨ Casate» di ogni ente, dove si spostano anche le singole persone.</p></div>
  ${E.map(e=>{const a=e.a;return `<section class="box" data-ente="${e_(e.id)}" aria-labelledby="cae-${e_(e.id)}"><div class="row sp"><h3 id="cae-${e_(e.id)}">🏢 ${e_(e.nome)}</h3>
   ${a&&(a.casate||[]).length?`<button type="button" class="btn" data-a="kssenza" data-amb="${e_(a.ambito)}"${a.senza?'':' disabled'}>🎲 Smista i ${H.N(a.senza)} senza casata</button>`:''}</div>
   ${e.valido?'':'<p class="msg">Contratto non attivo oggi.</p>'}
   ${e.err?`<p class="msg err">${e_(e.err)}</p>`:(a.casate||[]).length?`<div class="ccards">${a.casate.map(k=>card(a,k)).join('')}</div>`:'<p class="msg">L\'ente non ha ancora casate: di solito ne bastano 3.</p>'}
   ${a?casateEditHtml(a):''}
   ${a&&(a.casate||[]).some(k=>k.id===m.id)?membriHtml(a.ambito):''}
   <div class="row"><button type="button" class="btn" data-a="ugente" data-id="${e_(e.id)}">Scheda dell'ente →</button></div></section>`;}).join('')}`;
}
function membriHtml(amb){
 const m=H.V.casM;
 return `<div class="cmem"><h4>Membri di ${e_(casName(m.id))}</h4>
  <form id="g2mcerca" class="row" role="search"><label class="f">Cerca tra i membri<input type="search" name="q" value="${e_(m.q||'')}" maxlength="100" autocomplete="off"></label><button class="btn">Cerca</button></form>
  ${m.list==null?'<p class="mut">Carico…</p>':m.list.length?`<ul class="mlist">${m.list.map(p=>`<li class="row sp"><span><button type="button" class="lnk" data-a="user" data-id="${e_(p.id)}">${e_(p.nome||'(senza nome)')}</button>
   <span class="small mut">${e_(p.email||'')}${p.assegnata_il?' · assegnata da '+e_(p.assegnata_da||'?')+' il '+e_(H.day(p.assegnata_il)):p.scelta_il?' · scelta il '+e_(H.day(p.scelta_il)):''}${p.bloccata_fino&&p.bloccata_fino>=today()?' · 🔒 fino al '+e_(H.day(p.bloccata_fino)):''}</span></span>
   ${p.bloccata_fino&&p.bloccata_fino>=today()?`<button type="button" class="btn" data-a="g2sblocca" data-id="${e_(p.id)}" data-v="${e_(amb)}">Sblocca</button>`:''}</li>`).join('')}</ul>`:'<p class="mut">Nessun membro.</p>'}</div>`;
}
async function loadMembri(id,q){
 const V=H.V;V.casM={id,q:q||'',list:null};H.render();
 const {data,error}=await rpc('dextera_admin_casata_membri',{p_casata:id,p_q:q||null});
 if(error){H.status(errT(error),true);V.casM.list=[];}else V.casM.list=data||[];
 H.render();
}
function assegnaDialog(ids,ambito0,senza){
 const V=H.V,dlg=H.$('conferma'),amb=(V.cas?.ambiti||[]);
 if(!amb.length){H.status('Prima carico le casate: riprova tra un attimo.',true);loadCasate(true);return;}
 const a0=ambito0||amb[0].ambito;
 const opts=a=>`<option value="">🎲 A caso, in modo equilibrato</option>`+((amb.find(x=>x.ambito===a)||{}).casate||[]).map(k=>`<option value="${e_(k.id)}">${e_((k.simbolo||'')+' '+k.nome)}</option>`).join('');
 const fine=V.cas?.stagione?.fine;
 dlg.innerHTML=`<form method="dialog" id="g2af"><h2 id="conf-t">${senza?'Assegnare una casata a chi non ce l\'ha?':'Assegnare una casata a '+ids.length+(ids.length===1?' persona':' persone')+'?'}</h2>
  <label class="f">Quali casate<select name="amb"${senza?' disabled':''}>${amb.map(a=>`<option value="${e_(a.ambito)}"${a.ambito===a0?' selected':''}>${e_(pn(a.ambito))}</option>`).join('')}</select></label>
  <label class="f">Casata<select name="cas">${opts(a0)}</select></label>
  <label class="ck"><input type="checkbox" name="blocca"> Blocca il cambio fino alla fine della stagione${fine?' ('+e_(H.day(fine))+')':''}</label>
  <p class="small mut">${senza?'Tutti gli iscritti con un nome che qui non hanno ancora una casata.':'Chi aveva già una casata qui la cambia; i punti già fatti restano alla casata di prima.'} Le persone ricevono una notifica.</p>
  <div class="row"><button class="btn" value="no" formnovalidate>Annulla</button><button class="btn acc" value="si">Assegna</button></div></form>`;
 const f=H.$('g2af');
 f.amb.addEventListener('change',()=>{f.cas.innerHTML=opts(f.amb.value);});
 dlg.onclose=async()=>{if(dlg.returnValue!=='si')return;
  const ambito=senza?a0:f.amb.value;H.say('Assegno…');
  const {data,error}=await rpc('dextera_admin_casata_assegna',{p_ids:senza?null:ids,p_ambito:ambito,p_casata:f.cas.value||null,p_blocca:f.blocca.checked,p_senza:!!senza});
  if(error){H.status(errT(error),true);return;}
  await loadCasate(true);if(V.ul?.res&&V.tab==='utenti')await loadUtenti();
  H.say(`Fatto: ${data?.n||0} ${data?.n===1?'persona cambiata':'persone cambiate'}${data?.uguali?', '+data.uguali+' erano già lì':''}${f.blocca.checked?', cambio bloccato':''}.`);
 };
 dlg.returnValue='';dlg.showModal();f.cas.focus();
}

/* ---------- stagioni ---------- */
export async function loadStagioni(){
 const V=H.V;V.stg=null;H.render();
 const {data,error}=await rpc('dextera_admin_stagioni');
 if(error||!data){V.stg={err:error?errT(error):''};if(!error)V.g2=false;}else V.stg=data;
 H.render();
}
export function stagioniHtml(){
 const V=H.V,s=V.stg;
 if(V.g2===false)return `<div class="box"><h2>Stagioni</h2></div>${MISS()}`;
 if(!s)return '<div class="box"><h2>Stagioni</h2><p class="mut">Carico…</p></div>';
 if(s.err)return `<div class="box"><h2>Stagioni</h2><p class="msg err">${e_(s.err)}</p></div>`;
 const a=s.attuale||{},n=s.prossima||{},ed=V.stgE;
 const dec=(s.decise||[]);
 return `<div class="box"><h2>Stagioni</h2>
  <p class="small mut">Ogni stagione ha un vincitore tra le casate. Qui decidi quando comincia e quanto dura. I giorni senza una stagione decisa qui vanno a stagioni di un mese (come prima).</p>
  <dl class="kv"><dt>In corso</dt><dd><b>${e_(a.nome||a.id)}</b> · dal ${e_(H.day(a.inizio))} al ${e_(H.day(a.fine))}${a.creata?'':' <span class="tag">mese</span>'}${a.voto_apre?' · voto dal '+e_(H.day(a.voto_apre))+' al '+e_(H.day(a.voto_chiude)):''}</dd>
   <dt>Dopo</dt><dd><b>${e_(n.nome||n.id)}</b> · dal ${e_(H.day(n.inizio))} al ${e_(H.day(n.fine))}${n.creata?'':' <span class="tag">mese</span>'}</dd></dl>
  ${n.creata?'':`<p class="msg">ℹ️ Dopo il ${e_(H.day(a.fine))} non c'è una stagione decisa qui: si torna alle stagioni di un mese.</p>`}
  ${s.da_chiudere?`<div class="row"><p>Stagioni finite da chiudere: <b>${H.N(s.da_chiudere)}</b> (si chiudono anche da sole ogni notte).</p><button class="btn" data-a="g2chiudi">Chiudi adesso</button></div>`:''}
  <div class="row"><button class="btn acc" data-a="g2snew">＋ Nuova stagione</button></div></div>
  ${ed?stagioneForm(ed,s.oggi):''}
  <div class="box"><h3>Stagioni decise qui</h3>${dec.length?`<ul class="mlist">${dec.map(x=>`<li class="row sp"><span><b>${e_(x.nome)}</b><br><span class="small mut">dal ${e_(H.day(x.inizio))} al ${e_(H.day(x.fine))}${x.voto_apre?' · voto dal '+e_(H.day(x.voto_apre))+' al '+e_(H.day(x.voto_chiude)):''}${x.chiusa?' · chiusa':''}${x.creata_da?' · da '+e_(x.creata_da):''}</span></span>
   <span class="row">${x.fine>=s.oggi||!x.chiusa?`<button class="btn" data-a="g2sedit" data-id="${e_(x.id)}" aria-label="Modifica ${e_(x.nome)}">Modifica</button>`:''}${x.inizio>s.oggi?`<button class="btn bad" data-a="g2sdel" data-id="${e_(x.id)}" aria-label="Elimina ${e_(x.nome)}">Elimina</button>`:''}</span></li>`).join('')}</ul>`:'<p class="mut">Nessuna: finora tutte le stagioni sono di un mese.</p>'}</div>
  <div class="box"><h3>Albo delle stagioni chiuse</h3>${(s.chiuse||[]).length?`<ul class="mlist">${s.chiuse.map(x=>`<li><b>${e_(x.nome||x.id)}</b>${x.inizio?' <span class="small mut">('+e_(H.day(x.inizio))+' – '+e_(H.day(x.fine))+')</span>':''} · vince ${e_(x.vincitore?casName(x.vincitore):'nessuno')}</li>`).join('')}</ul>`:'<p class="mut">Nessuna.</p>'}</div>`;
}
function stagioneForm(x,oggi){
 const nuova=!x.id,coming=!nuova&&x.inizio<=oggi;
 return `<form class="box" id="g2sform" aria-labelledby="sf-t"><h3 id="sf-t">${nuova?'Nuova stagione':'Modifica «'+e_(x.nome)+'»'}</h3>
  <label class="f">Nome<input type="text" name="nome" maxlength="60" required value="${e_(x.nome||'')}" placeholder="Per esempio: Stagione d'inverno"></label>
  <div class="fgrid"><label class="f">Inizio<input type="date" name="inizio" required value="${e_(x.inizio||'')}" min="${e_(oggi)}"${coming?' disabled':''}></label>
   <label class="f">Fine (compresa)<input type="date" name="fine" required value="${e_(x.fine||'')}" min="${e_(oggi)}"></label></div>
  <fieldset><legend>Voto di capo e vice (facoltativo: senza date, i primi 7 giorni)</legend><div class="fgrid">
   <label class="f">Il voto apre<input type="date" name="va" value="${e_(x.voto_apre||'')}"></label>
   <label class="f">Il voto chiude<input type="date" name="vc" value="${e_(x.voto_chiude||'')}"></label></div></fieldset>
  ${coming?'<p class="small mut">La stagione è già cominciata: l\'inizio non si cambia.</p>':''}
  <div class="row"><button class="btn acc">Salva</button><button type="button" class="btn" data-a="g2scancel">Annulla</button></div></form>`;
}
async function saveStagione(f){
 const V=H.V,x=V.stgE||{},E=f.elements;
 H.say('Salvo…');
 const {error}=await rpc('dextera_admin_stagione_salva',{p_id:x.id||null,p_nome:E.nome.value,p_inizio:E.inizio.value||x.inizio,p_fine:E.fine.value,p_voto_apre:E.va.value||null,p_voto_chiude:E.vc.value||null});
 if(error){H.status(errT(error),true);return;}
 V.stgE=null;await loadStagioni();H.say('Stagione salvata.');
}

/* ---------- classi ---------- */
const PFILE={};
export async function percorsoInfo(pid){
 if(PFILE[pid])return PFILE[pid];
 PFILE[pid]=(async()=>{
  try{
   const idx=await (await fetch('../content/index.json',{cache:'no-cache'})).json(),p=(idx.percorsi||[]).find(x=>x.id===pid);
   const [pf,mp]=await Promise.all([p&&p.file?fetch('../content/'+p.file,{cache:'no-cache'}).then(r=>r.json()):null,fetch('../content/mappa.json',{cache:'no-cache'}).then(r=>r.json())]);
   const nomi={};(function walk(o){if(Array.isArray(o))o.forEach(walk);else if(o&&typeof o==='object'){if(o.id&&o.nome&&!nomi[o.id])nomi[o.id]=o.nome;Object.values(o).forEach(walk);}})(mp);
   const sats=(pf?.nodi||[]).filter(n=>n.tipo==='satellite').map(n=>({id:n.id,nome:nomi[n.id]||n.id}));
   const pianeti=(pf?.nodi||[]).filter(n=>n.tipo==='pianeta').map(n=>({id:n.id,nome:nomi[n.id]||n.id})); // v0.200.0: riepilogo dell'ente
   return {sats,nomi,pianeti};
  }catch(e){return {sats:[],nomi:{},pianeti:[]};}
 })();
 return PFILE[pid];
}
const CL=()=>H.V.cls||(H.V.cls={list:null,open:null,det:null,edit:null,find:null,err:''});
export async function loadClassi(){
 const V=H.V,c=CL();
 const {data,error}=await rpc(V.teacher?'dextera_classi_docente':'dextera_admin_classi');
 if(error||!data){c.list=[];c.err=error?errT(error):'';if(!error&&!V.teacher)V.g2=false;}else{c.list=data;c.err='';}
 H.render();
}
export async function openClasse(id){
 const c=CL();c.open=id;c.det=null;c.find=null;H.render();
 const {data,error}=await rpc('dextera_classe',{p_id:id});
 if(error){H.status(errT(error),true);c.det={err:errT(error)};H.render();return;}
 c.det=data;c.info=await percorsoInfo(data.classe?.percorso||'base');H.render();
 const t=H.$('cl-t');if(t){t.tabIndex=-1;t.focus();}
}
export function classiHtml(){
 const V=H.V,c=CL();
 if(V.g2===false&&!V.teacher)return `<div class="box"><h2>Classi</h2></div>${MISS()}`;
 if(c.list==null)return `<div class="box"><h2>${V.teacher?'Le mie classi':'Classi'}</h2><p class="mut">Carico…</p></div>`;
 return `<div class="cols"><div class="box"><h2>${V.teacher?'Le mie classi':'Classi'}</h2>
  ${c.err?`<p class="msg err">${e_(c.err)}</p>`:''}
  ${V.teacher?'<p class="small mut">Vedi nome utente, XP, serie, ultima attività e satelliti accesi degli studenti delle tue classi. Le email non si vedono.</p>':'<p class="small mut">Lo studente entra con il codice dalle impostazioni dell\'app (⚙️ → Classi), oppure lo aggiungi tu. I docenti della classe vedono i progressi degli studenti, senza le email.</p><div class="row"><button class="btn acc" data-a="g2cnew">＋ Nuova classe</button></div>'}
  ${c.edit&&!V.teacher?classeForm(c.edit):''}
  ${c.list.length?`<ul class="list">${c.list.filter(x=>!inCestino('classe',x.id)).map(x=>`<li><button data-a="g2copen" data-id="${e_(x.id)}" aria-current="${c.open===x.id}"><span><b>${e_(x.nome)}</b>${x.archiviata?' · archiviata':''}<br><span class="small mut">${e_(pn(x.percorso))}${x.docenti?.length?' · '+x.docenti.map(d=>e_(d.nome||'?')).join(', '):''}</span></span><span class="small mut num">${H.N(x.studenti)} studenti</span></button></li>`).join('')}</ul>`:'<p class="mut">Nessuna classe.</p>'}
 </div><div id="cldet">${c.open?classeDet():''}</div></div>`;
}
function classeForm(x){
 const V=H.V;
 return `<form class="box inset" id="g2cform" aria-labelledby="cf-t"><h3 id="cf-t">${x.id?'Modifica la classe':'Nuova classe'}</h3>
  <label class="f">Nome<input type="text" name="nome" maxlength="80" required value="${e_(x.nome||'')}" placeholder="Per esempio: MCB Roma 2026"></label>
  <label class="f">Percorso<select name="percorso">${Object.entries(V.percorsi).map(([k,t])=>`<option value="${e_(k)}"${k===(x.percorso||'base')?' selected':''}>${e_(t)}</option>`).join('')}</select></label>
  <label class="f">Descrizione (facoltativa)<textarea name="descr" maxlength="300" rows="2">${e_(x.descrizione||'')}</textarea></label>
  ${x.id?`<label class="ck"><input type="checkbox" name="arch"${x.archiviata?' checked':''}> Archiviata (il codice non vale più)</label>${ngHtml('c:'+x.id)}${sbHtml('classe',x.id)}`:''}
  <div class="row"><button class="btn acc">Salva</button><button type="button" class="btn" data-a="g2ccancel">Annulla</button></div></form>`;
}
function classeDet(){
 const V=H.V,c=CL(),d=c.det;
 if(!d)return '<div class="box"><p class="mut">Carico…</p></div>';
 if(d.err)return `<div class="box"><p class="msg err">${e_(d.err)}</p></div>`;
 const k=d.classe||{},st=d.studenti||[],info=c.info||{sats:[]},satSet=new Set(info.sats.map(s=>s.id)),P=k.percorso;
 const acc=s=>new Set((s.nodi||[]).filter(([id,stato,p])=>stato==='acceso'&&satSet.has(id)&&(p===P||P==='base')).map(x=>x[0]));
 const passi=s=>(s.nodi||[]).filter(([id,stato])=>id.includes('.')&&(stato==='fatto'||stato==='acceso')&&satSet.has(id.split('.')[0])).length;
 const per={};for(const s of st)for(const id of acc(s))per[id]=(per[id]||0)+1;
 const T=info.sats.length;
 const find=c.find;
 return `<div class="box"><h2 id="cl-t">${e_(k.nome)}</h2>
  <dl class="kv"><dt>Percorso</dt><dd>${e_(pn(P))}</dd>${k.descrizione?`<dt>Descrizione</dt><dd>${e_(k.descrizione)}</dd>`:''}
   ${V.teacher?'':`<dt>Codice</dt><dd><code class="ccode">${e_(k.codice)}</code> <button class="btn" data-a="g2ccopy" data-v="${e_(k.codice)}">Copia</button> <button class="btn" data-a="g2ccode" data-id="${e_(k.id)}">Nuovo codice</button></dd>`}
   <dt>Docenti</dt><dd>${(k.docenti||[]).length?k.docenti.map(x=>`${e_(x.nome||'?')}${V.teacher?'':` <button class="btn mini" data-a="g2ctogli" data-r="docente" data-id="${e_(x.id)}" aria-label="Togli ${e_(x.nome||'')} dai docenti">✕</button>`}`).join(' · '):'Nessuno'}</dd></dl>
  ${V.teacher?'':`<div class="row"><button class="btn" data-a="g2cedit" data-id="${e_(k.id)}">Modifica</button><button class="btn" data-a="g2cfind" aria-expanded="${!!find}">＋ Aggiungi persone</button><button class="btn bad" data-a="g2cdel" data-id="${e_(k.id)}">Elimina la classe</button></div>`}
  ${find?`<div class="inset"><form id="g2cfindf" class="row" role="search"><label class="f">Cerca per nome utente o email<input type="search" name="q" minlength="2" maxlength="100" value="${e_(find.q||'')}" autocomplete="off"></label><button class="btn">Cerca</button></form>
   ${find.res?find.res.length?`<ul class="mlist">${find.res.map(p=>`<li class="row sp"><span><b>${e_(p.nome||'(senza nome)')}</b> <span class="small mut">${e_(p.email||'')}</span></span><span class="row"><button class="btn" data-a="g2cadd" data-r="studente" data-id="${e_(p.id)}">Studente</button><button class="btn" data-a="g2cadd" data-r="docente" data-id="${e_(p.id)}">Docente</button></span></li>`).join('')}</ul>`:'<p class="mut">Nessuno trovato.</p>':''}
   ${H.V.ul?.sel?.size?`<p class="small">Oppure aggiungi le ${H.V.ul.sel.size} persone selezionate in Utenti: <button class="btn" data-a="g2caddsel" data-r="studente">come studenti</button></p>`:''}</div>`:''}
 </div>
 <div class="box"><h3>Studenti <span class="pill">${st.length}</span></h3>
  ${st.length?`<div class="tw"><table><thead><tr><th scope="col">Studente</th><th scope="col" class="n">XP${P!=='base'?' del percorso':''}</th><th scope="col" class="n">Serie</th><th scope="col">Ultima attività</th><th scope="col" class="n">Satelliti accesi</th><th scope="col" class="n">Passi fatti</th><th scope="col"><span class="sr">Azioni</span></th></tr></thead>
  <tbody>${st.map(s=>{const a=acc(s).size;return `<tr><th scope="row">${e_(s.nome||'(senza nome)')}</th><td class="n">${H.N(P!=='base'&&s.xp_percorso!=null?s.xp_percorso:s.xp)}</td><td class="n">${H.N(s.serie)}</td><td>${s.ultimo_giorno?e_(H.day(s.ultimo_giorno)):'—'}</td>
   <td class="n"><span class="minibar" style="--p:${T?Math.round(a/T*100):0}%" aria-hidden="true"></span>${a}${T?' / '+T:''}</td><td class="n">${H.N(passi(s))}</td>
   <td><button class="btn mini" data-a="g2ctogli" data-r="studente" data-id="${e_(s.id)}" aria-label="Togli ${e_(s.nome||'')} dalla classe">Togli</button></td></tr>`;}).join('')}</tbody></table></div>
  <button class="btn" data-a="g2ccsv">⬇️ Esporta CSV della classe</button>`:'<p class="mut">Nessuno studente: dai il codice della classe.</p>'}</div>
 ${st.length&&T?`<div class="box"><h3>Satelliti accesi dalla classe</h3><ul class="satl">${info.sats.map(x=>`<li><span>${e_(x.nome)}</span><span class="minibar" style="--p:${Math.round((per[x.id]||0)/st.length*100)}%" aria-hidden="true"></span><span class="num small">${per[x.id]||0}/${st.length}</span></li>`).join('')}</ul></div>`:''}`;
}
async function saveClasse(f){
 const c=CL(),x=c.edit||{},E=f.elements;H.say('Salvo…');
 const {data,error}=await rpc('dextera_admin_classe_salva',{p_id:x.id||null,p_nome:E.nome.value,p_percorso:E.percorso.value,p_descrizione:E.descr.value||null,p_archiviata:!!(E.arch&&E.arch.checked)});
 if(error){H.status(errT(error),true);return;}
 c.edit=null;await loadClassi();await openClasse(data||x.id);H.say('Classe salvata.');
}
async function persone(ruolo,ids,togli){
 const c=CL();
 const {data,error}=await rpc('dextera_admin_classe_persone',{p_id:c.open,p_ruolo:ruolo,p_ids:ids,p_togli:!!togli});
 if(error){H.status(errT(error),true);return;}
 await loadClassi();await openClasse(c.open);H.say((togli?'Tolte: ':'Aggiunte: ')+(data||0)+'.');
}
function classeDialog(ids){
 const V=H.V,dlg=H.$('conferma'),l=(V.cls?.list||[]).filter(x=>!x.archiviata);
 if(!l.length){H.status('Non ci sono classi: creane una nella sezione Classi.',true);return;}
 dlg.innerHTML=`<form method="dialog" id="g2cd"><h2 id="conf-t">Mettere ${ids.length} ${ids.length===1?'persona':'persone'} in una classe?</h2>
  <label class="f">Classe<select name="cl">${l.map(x=>`<option value="${e_(x.id)}">${e_(x.nome)}</option>`).join('')}</select></label>
  <label class="f">Come<select name="r"><option value="studente">Studenti</option><option value="docente">Docenti</option></select></label>
  <p class="small mut">Ricevono una notifica. Gli studenti possono uscire dalle impostazioni.</p>
  <div class="row"><button class="btn" value="no" formnovalidate>Annulla</button><button class="btn acc" value="si">Aggiungi</button></div></form>`;
 const f=H.$('g2cd');
 dlg.onclose=async()=>{if(dlg.returnValue!=='si')return;
  const {data,error}=await rpc('dextera_admin_classe_persone',{p_id:f.cl.value,p_ruolo:f.r.value,p_ids:ids,p_togli:false});
  if(error){H.status(errT(error),true);return;}
  await loadClassi();H.say('Aggiunte alla classe: '+(data||0)+'.');
 };
 dlg.returnValue='';dlg.showModal();f.cl.focus();
}
function confirmDlg(title,body,okTxt,bad){
 return new Promise(res=>{const dlg=H.$('conferma');
  dlg.innerHTML=`<form method="dialog"><h2 id="conf-t">${e_(title)}</h2><p>${e_(body)}</p><div class="row"><button class="btn" value="no">Annulla</button><button class="btn ${bad?'bad':'acc'}" value="si">${e_(okTxt)}</button></div></form>`;
  dlg.onclose=()=>res(dlg.returnValue==='si');dlg.returnValue='';dlg.showModal();dlg.querySelector('button[value=no]').focus();});
}
function csvClasse(){
 const c=CL(),d=c.det,k=d.classe,info=c.info||{sats:[]},satSet=new Set(info.sats.map(s=>s.id));
 const lines=[['studente','XP','XP del percorso','serie','ultima attività','entrato il','satelliti accesi','passi fatti'],...(d.studenti||[]).map(s=>[s.nome,s.xp,s.xp_percorso,s.serie,s.ultimo_giorno,(s.entrato_il||'').slice(0,10),
  (s.nodi||[]).filter(([id,st,p])=>st==='acceso'&&satSet.has(id)&&(p===k.percorso||k.percorso==='base')).length,(s.nodi||[]).filter(([id,st])=>id.includes('.')&&satSet.has(id.split('.')[0])).length])];
 const blob=new Blob(['﻿'+lines.map(l=>l.map(csvCell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'});
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='dextera-classe-'+(k.nome||'').toLowerCase().replace(/[^a-z0-9]+/g,'-')+'.csv';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);
}

/* ---------- registro ---------- */
const LOGT={'':'Tutto',casate:'Casate',stagioni:'Stagioni',classi:'Classi',azzeramenti:'Azzeramenti',accesso:'Accesso degli account',regole:'Regole e badge',struttura:'Struttura',messaggi:'Messaggi',revisioni:'Revisioni',segnalazioni:'Segnalazioni',ruoli:'Ruoli',anagrafica:'Anagrafica',anagrafica_importa:'Importazioni dell\'anagrafica',dispositivi_azzerati:'Conteggio dei dispositivi',iscrizione:'Iscrizioni e pagamenti',documento:'Documenti',attestato:'Attestati',account:'Account creati',pacchetti:'Pacchetti'};
const AZN={casate:'Casata assegnata',casata_sblocca:'Cambio di casata sbloccato',stagione:'Stagione salvata',stagione_elimina:'Stagione eliminata',stagioni_chiudi:'Stagioni chiuse',
 classe:'Classe salvata',classe_codice:'Nuovo codice della classe',classe_elimina:'Classe eliminata',classe_aggiungi:'Persone aggiunte alla classe',classe_togli:'Persone tolte dalla classe',
 azzera:'Progressi azzerati',pubblica:'Versione pubblicata',messaggio:'Messaggio mandato',accettata:'Proposta accettata',respinta:'Proposta respinta',annullata:'Proposta annullata',
 rimosso:'Contenuto rimosso',approvato:'Contenuto approvato',admin:'Amministratore nominato',revisore:'Docente revisore nominato',segreteria:'Segreteria nominata',anagrafica:'Anagrafica modificata',anagrafica_importa:'Anagrafica importata da un CSV',conferma_email:'Email confermata a mano',
 email_password:'Email per la password',email_conferma:'Email di conferma rimandata',scollega:'Scollegato dai dispositivi',ripristina:'Account ripristinato',dispositivi_azzerati:'Conteggio dei dispositivi azzerato',iscrizione:'Iscrizioni e pagamenti',documento:'Documenti',attestato:'Attestati',account:'Account creato',pacchetti:'Pacchetto',dex:'Battute di DEX',calendario:'Calendario delle lezioni',reel:'Reel'};
function detTxt(x){
 const d=x.dettaglio||{},o=[];
 if(d.cosa)o.push(d.cosa);if(d.codice)o.push('codice '+d.codice);if(d.archivio)o.push(d.archivio);if(d.motivo)o.push('motivo: '+d.motivo);if(d.importo)o.push(d.importo);if(d.ricevuta)o.push('ricevuta '+d.ricevuta);if(d.totale)o.push('totale '+d.totale);
 if(d.ambito)o.push(pn(d.ambito));if(d.casata)o.push(d.casata==='caso'?'a caso':casName(d.casata));if(d.persone!=null)o.push(d.persone+' persone');if(d.cambiate!=null)o.push(d.cambiate+' cambiate');if(Array.isArray(d.campi))o.push(d.campi.map(c=>c.replace(/_/g,' ')).join(', '));if(d.righe!=null)o.push(d.righe+' righe');
 if(d.blocca)o.push('🔒 bloccato');if(d.senza)o.push('tutti i senza casata');if(d.nome)o.push('«'+d.nome+'»');if(d.ruolo)o.push(d.ruolo);if(d.versione!=null)o.push('versione '+d.versione);
 if(d.nota)o.push(d.nota);if(d.titolo)o.push('«'+d.titolo+'»');if(d.dato)o.push(d.dato);if(d.esito)o.push(d.esito);if(d.contenuto)o.push(d.contenuto);if(d.inizio)o.push(H.day(d.inizio)+' – '+H.day(d.fine));if(d.area)o.push(d.area);
 return o.join(' · ');
}
export async function loadRegistro(more){
 const V=H.V,l=V.log||(V.log={tipo:'',items:null,end:false});
 if(!more){l.items=null;H.render();}
 const prima=more&&l.items?.length?l.items[l.items.length-1].il:null;
 const {data,error}=await rpc('dextera_admin_registro',{p_tipo:l.tipo||null,p_prima:prima,p_limite:100});
 if(error||!Array.isArray(data)){if(!error)V.g2=false;l.err=error?errT(error):'';l.items=l.items||[];H.render();return;}
 l.err='';l.items=more?[...(l.items||[]),...data]:data;l.end=data.length<100;H.render();
}
export function registroHtml(){
 const V=H.V,l=V.log||{tipo:'',items:null};
 if(V.g2===false)return `<div class="box"><h2>Registro delle attività</h2></div>${MISS()}`;
 return `<div class="box"><h2>Registro delle attività</h2>
  <p class="small mut">Che cosa hanno fatto gli amministratori nel gestionale, dal più recente.</p>
  <label class="f">Mostra<select id="g2logt">${selOpts(LOGT,l.tipo)}</select></label>
  ${l.err?`<p class="msg err">${e_(l.err)}</p>`:''}
  ${l.items==null?'<p class="mut">Carico…</p>':l.items.length?`<ol class="logl">${l.items.map(x=>`<li><p><b>${e_(AZN[x.azione]||x.azione)}</b> <span class="tag">${e_(LOGT[x.tipo]||x.tipo)}</span></p>
   <p class="small">${x.persona?(x.persona_id?`<button type="button" class="lnk" data-a="user" data-id="${e_(x.persona_id)}">${e_(x.persona)}</button>`:e_(x.persona))+' · ':''}${e_(detTxt(x))}</p>
   <p class="small mut">${e_(H.dt(x.il))}${x.chi?' · '+e_(x.chi):''}</p></li>`).join('')}</ol>
   ${l.end?'':'<button class="btn" data-a="g2logmore">Mostra le precedenti</button>'}`:'<p class="mut">Niente da mostrare.</p>'}</div>`;
}

/* ---------- eventi delle sezioni nuove ---------- */
export function lmsSubmit(f){
 const id=f.getAttribute('id');
 if(id==='g2mcerca'){loadMembri(H.V.casM.id,f.q.value.trim());return true;}
 if(id==='g2sform'){saveStagione(f);return true;}
 if(id==='g2cform'){saveClasse(f);return true;}
 if(id==='g2cfindf'){const q=f.q.value.trim();if(q.length<2){H.status('Scrivi almeno 2 caratteri.',true);return true;}
  const c=CL();c.find={q,res:null};H.render();
  H.V.sb.rpc('dextera_admin_cerca',{p_q:q}).then(({data,error})=>{if(error)H.status(errT(error),true);c.find={q,res:data||[]};H.render();H.$('cldet')?.querySelector('[data-a=g2cadd]')?.focus();});return true;}
 return false;
}
export function lmsChange(t){
 if(t.id==='g2logt'){H.V.log.tipo=t.value;loadRegistro();return true;}
 return utentiChange(t);
}
export async function lmsClick(a,b){
 const V=H.V,c=CL();
 switch(a){
  case 'g2dash':loadDash();break;
  case 'g2azzdisp':{const tutto=b.dataset.v==='tutto';
   if(!confirm(tutto?'Cancellare tutto il conteggio dei dispositivi? I numeri ripartono da zero. Non si può annullare.':'Cancellare il conteggio di oggi? I dispositivi già contati oggi tornano a contarsi da domani. Non si può annullare.'))break;
   H.say('Azzero…');const {data,error}=await V.sb.rpc('dextera_admin_azzera_dispositivi',tutto?{}:{p_da:V.dash?.oggi||new Date().toLocaleDateString('sv',{timeZone:'Europe/Rome'})});
   if(error){H.status(/PGRST202|Could not find the function/.test((error.code||'')+' '+(error.message||''))?'Sul server manca il file 20261213090000_dextera_conta_vera.sql: l\'autore deve applicarlo dallo SQL Editor di Supabase.':errT(error),true);break;}
   await loadDash();H.say(`Conteggio azzerato: ${H.N(data?.dispositivi||0)} dispositivi tolti.`);break;}
  case 'g2ureset':V.ul=null;UL();loadUtenti();break;
  case 'g2more':await loadUtenti(true);break;
  case 'g2csv':csvUtenti();break;
  case 'g2desel':UL().sel.clear();H.render();H.say('Nessuna selezionata.');break;
  case 'g2assegna':if(!V.cas||V.cas.err)await loadCasate(true);assegnaDialog([...UL().sel]);break;
  case 'g2inclasse':if(!c.list)await loadClassi();classeDialog([...UL().sel]);break;
  case 'g2senza':assegnaDialog([],b.dataset.v,true);break;
  case 'g2membri':if(V.casM?.id===b.dataset.v){V.casM=null;H.render();}else loadMembri(b.dataset.v);break;
  case 'g2sblocca':{const {error}=await rpc('dextera_admin_casata_sblocca',{p_id:b.dataset.id,p_ambito:b.dataset.v});if(error){H.status(errT(error),true);break;}await loadMembri(V.casM.id,V.casM.q);loadCasate(true);H.say('Cambio sbloccato.');break;}
  case 'g2snew':{const o=V.stg?.oggi||today();V.stgE={inizio:o};H.render();H.$('g2sform')?.nome?.focus();break;}
  case 'g2sedit':V.stgE={...(V.stg.decise||[]).find(x=>x.id===b.dataset.id)};H.render();H.$('g2sform')?.nome?.focus();break;
  case 'g2scancel':V.stgE=null;H.render();break;
  case 'g2sdel':{const x=(V.stg.decise||[]).find(y=>y.id===b.dataset.id);if(!await confirmDlg('Eliminare «'+(x?.nome||'')+'»?','La stagione non è ancora cominciata: quei giorni tornano alle stagioni di un mese.','Elimina',true))break;
   const {error}=await rpc('dextera_admin_stagione_elimina',{p_id:b.dataset.id});if(error){H.status(errT(error),true);break;}await loadStagioni();H.say('Stagione eliminata.');break;}
  case 'g2chiudi':{const {data,error}=await rpc('dextera_admin_stagioni_chiudi');if(error){H.status(errT(error),true);break;}await loadStagioni();H.say('Stagioni chiuse: '+(data||0)+'.');break;}
  case 'g2cnew':c.edit={percorso:'base'};H.render();H.$('g2cform')?.nome?.focus();break;
  case 'g2cedit':c.edit={...(c.det?.classe||{})};H.render();H.$('g2cform')?.nome?.focus();break;
  case 'g2ccancel':c.edit=null;H.render();break;
  case 'g2copen':openClasse(b.dataset.id);break;
  case 'g2ccopy':try{await navigator.clipboard.writeText(b.dataset.v);H.say('Codice copiato.');}catch(e){H.say('Il codice è '+b.dataset.v+'.');}break;
  case 'g2ccode':{if(!await confirmDlg('Fare un codice nuovo?','Il codice di adesso non vale più; chi è già nella classe resta.','Nuovo codice'))break;
   const {error}=await rpc('dextera_admin_classe_codice',{p_id:b.dataset.id});if(error){H.status(errT(error),true);break;}await openClasse(c.open);H.say('Nuovo codice pronto.');break;}
  case 'g2cdel':{if(!await confirmDlg('Eliminare la classe «'+(c.det?.classe?.nome||'')+'»?','Docenti e studenti escono dalla classe. I progressi degli studenti restano. Non si può annullare.','Elimina',true))break;
   const {error}=await rpc('dextera_admin_classe_elimina',{p_id:c.open});if(error){H.status(errT(error),true);break;}c.open=null;c.det=null;await loadClassi();H.say('Classe eliminata.');break;}
  case 'g2cfind':c.find=c.find?null:{q:'',res:null};H.render();if(c.find)H.$('g2cfindf')?.q?.focus();break;
  case 'g2cadd':persone(b.dataset.r,[b.dataset.id]);break;
  case 'g2caddsel':persone(b.dataset.r,[...V.ul.sel]);break;
  case 'g2ctogli':{
   if(V.teacher){if(!await confirmDlg('Togliere lo studente dalla classe?','Non vedrai più i suoi progressi; per tornare gli serve il codice.','Togli',true))break;
    const {error}=await rpc('dextera_classe_togli',{p_id:c.open,p_user:b.dataset.id});if(error){H.status(errT(error),true);break;}await openClasse(c.open);H.say('Studente tolto.');break;}
   if(!await confirmDlg(b.dataset.r==='docente'?'Togliere il docente dalla classe?':'Togliere lo studente dalla classe?','Non sarà più nella classe; i suoi progressi restano.','Togli',true))break;
   persone(b.dataset.r,[b.dataset.id],true);break;}
  case 'g2ccsv':csvClasse();break;
  case 'g2logmore':loadRegistro(true);break;
  default:return false;
 }
 return true;
}
