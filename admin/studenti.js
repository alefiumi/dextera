/* Scheda dell'ente, parti del rilascio C2 (v0.200.0, scelte dell'autore del 16/12/2026; file SQL 20270121090000_dextera_ente_c2.sql):
   il referente è l'amministratore dell'ente.
   - «📋 Studenti»: riepilogo di tutti gli studenti con tutti i dati (email compresa), esportabile in CSV, e scheda completa di ognuno
     (dati personali, XP per galassia, satelliti ed esami, partite, giorni di studio, casata, badge, classi, iscrizioni); «Togli dall'ente».
     Solo referente, amministratori e segreteria.
   - «🏅 Badge»: badge dell'ente (v0.201.0: filtro tutti / globali / per galassia; dall'Universo ci porta «🏅 Badge dell'ente» di ogni galassia), con tipo e soglia (si prendono nell'app, contati nelle galassie dell'ente) o a mano (li dà il referente).
     Li creano, modificano e cancellano referente, amministratori e segreteria; i collaboratori li vedono.
   - «🔒 Privacy»: informativa dell'ente (testo libero del referente); chi è nell'ente la legge nell'app e dichiara di averla letta.
   - «Aggiungi con l'email»: il referente mette nell'ente una persona che ha già l'account. */
import {TIPI_NOMI,TIPI_PARAM} from '../js/badge-dati.js';
import {percorsoInfo} from './lms.js';
import {evHtml} from './eventi.js';
let H=null;
export function initStudenti(h){H=h;}
const S=()=>H.V.sd||(H.V.sd={ente:null,rie:null,stud:null,open:null,q:'',ord:'nome',bad:null,bedit:null,bgive:null,bfil:'',err:'',info:{}});
const e_=s=>H.esc(s);
const SQL='supabase/migrations/20270121090000_dextera_ente_c2.sql';
const missing=e=>/PGRST202|Could not find the function|does not exist/i.test(((e&&e.code)||'')+' '+((e&&e.message)||''));
const ERR={dextera_ente_email:'Nessun account con questa email. La persona deve prima registrarsi (o entrare con il codice dell\'ente).',
 dextera_ente_gia:'Questa persona è già nell\'ente.',dextera_ente_pieno:'I posti dell\'ente sono finiti.',dextera_max_enti:'Questa persona è già in 10 enti.',
 dextera_badge_doppio:'Esiste già un badge con questo nome: cambialo.',dextera_badge_parametro:'«Quale» manca o non va bene (lettere minuscole, numeri, punto e trattino); per la frequenza la soglia va da 1 a 100.',dextera_badge_tipo:'Che cosa conta: scegli dall\'elenco.',dextera_soglia:'La soglia è un numero intero da 1 in su.',
 dextera_badge_testo:'Nome (fino a 60 caratteri), descrizione (fino a 200) e icona sono obbligatori.',dextera_badge_auto:'Questo badge si prende da solo nell\'app: non si dà a mano.',
 dextera_privacy_lunga:'Informativa troppo lunga (massimo 20.000 caratteri).'};
const err=e=>missing(e)?'Sul server manca il file '+SQL+': l\'autore deve applicarlo dallo SQL Editor (dopo aver pubblicato l\'app 0.200.0).':ERR[e?.hint]||H.errText(e);
const pn=id=>H.V.percorsi?.[id]||id;
const lv=xp=>Math.floor(Math.sqrt(Math.max(0,xp)/30))+1;
const sum=o=>Object.values(o||{}).reduce((a,x)=>a+(+x||0),0);
const pct=(a,b)=>b?Math.round(a/b*100)+'%':'–';

/* ---------- caricamento ---------- */
export async function loadSub(ente,sub){
 const s=S();if(s.ente!==ente){Object.assign(s,{ente,rie:null,stud:null,open:null,bad:null,bedit:null,bgive:null,bfil:'',err:''});}
 // v0.201.0: dall'Universo («🏅 Badge dell'ente» su una galassia) si arriva con il filtro già sulla galassia
 if(sub==='badge'&&H.V.sdFil!=null){s.bfil=H.V.sdFil;H.V.sdFil=null;}
 if(sub==='stud'){s.rie=null;H.render();
  const {data,error}=await H.V.sb.rpc('dextera_ente_riepilogo',{p_ente:ente});if(s.ente!==ente)return;
  if(error){s.rie={err:err(error)};H.render();return;}
  s.rie=data||{studenti:[],galassie:[]};
  for(const g of s.rie.galassie||[])if(!s.info[g])s.info[g]=await percorsoInfo(g);
  H.render();}
 if(sub==='badge'){s.bad=null;H.render();
  const {data,error}=await H.V.sb.rpc('dextera_ente_badge_lista',{p_ente:ente});if(s.ente!==ente)return;
  s.bad=error?{err:err(error)}:(data||{badge:[]});H.render();}
}
// satelliti accesi ed esami superati di uno studente in una galassia (nodi del server, file della galassia)
function avanz(nodi,g){
 const inf=S().info[g];if(!inf)return null;
 const ok=new Set((nodi||[]).filter(n=>n[1]==='acceso'&&(n[2]===g||n[2]==='base')).map(n=>n[0]));
 return {sat:inf.sats.filter(x=>ok.has(x.id)).length,nsat:inf.sats.length,es:(inf.pianeti||[]).filter(x=>ok.has(x.id)).length,nes:(inf.pianeti||[]).length};
}

/* ---------- 📋 Studenti ---------- */
export function studentiHtml(d,ref){
 const s=S();
 if(!ref)return '<div class="box"><h3>📋 Studenti</h3><p class="mut">Il riepilogo degli studenti lo vedono il referente, l\'amministrazione e il collaboratore dell\'ente e gli amministratori.</p></div>';
 if(s.ente!==d.id||!s.rie)return '<div class="box"><h3>📋 Studenti</h3><p class="mut">Carico…</p></div>';
 if(s.rie.err)return `<div class="box"><h3>📋 Studenti</h3><p class="msg err">${e_(s.rie.err)}</p></div>`;
 if(s.open)return schedaHtml(d);
 const G=s.rie.galassie||[],q=s.q.trim().toLowerCase();
 let L=(s.rie.studenti||[]).filter(x=>!q||[x.nome,x.nome_vero,x.email,x.matricola].some(v=>(v||'').toLowerCase().includes(q)));
 const key={nome:x=>(x.nome||x.email||'').toLowerCase(),xp:x=>-sum(x.xp),ultimo:x=>-(Date.parse(x.ultimo_ente||x.ultimo_giorno||0)||0)}[s.ord]||(x=>x.nome);
 L=L.slice().sort((a,b)=>{const x=key(a),y=key(b);return x<y?-1:x>y?1:0;});
 const cas=Object.fromEntries((H.V.ks?.ente===d.id?H.V.ks?.dati?.ambito?.casate||[]:[]).map(c=>[c.id,(c.simbolo||'')+' '+c.nome]));
 const row=x=>{const xp=sum(x.xp),av=G.map(g=>avanz(x.nodi,g)).filter(Boolean),sat=av.reduce((a,v)=>a+v.sat,0),nsat=av.reduce((a,v)=>a+v.nsat,0),es=av.reduce((a,v)=>a+v.es,0),nes=av.reduce((a,v)=>a+v.nes,0);
  return `<tr><th scope="row"><button class="lnk" data-a="sdopen" data-id="${e_(x.id)}">${e_(x.nome||x.email||'(senza nome)')}</button>${x.nome_vero?`<br><span class="small">${e_(x.nome_vero)}</span>`:''}<br><span class="small mut">${e_(x.email||'')}</span></th>
   <td class="n">${H.N(xp)}<br><span class="small mut">liv. ${lv(xp)}</span></td><td>${nsat?`${H.N(sat)}/${H.N(nsat)}`:'–'}<br><span class="small mut">${nes?`esami ${es}/${nes}`:''}</span></td>
   <td class="n">${H.N(x.maestria_piena)}<br><span class="small mut">${H.N(x.maestria_iniziata)} iniziate</span></td><td class="n">${H.N(x.partite)}<br><span class="small mut">${pct(x.giuste,x.domande)} giuste</span></td>
   <td>🔥 ${H.N(x.serie)}<br><span class="small mut">${x.ultimo_ente?H.day(x.ultimo_ente):x.ultimo_giorno?H.day(x.ultimo_giorno):'mai'}</span></td>
   <td>${x.casata?e_(cas[x.casata]||x.casata):'–'}<br><span class="small mut">${(x.badge_ente||[]).length?'🏅 '+(x.badge_ente||[]).length:''}</span></td>
   <td>${x.privacy_il?'✅':'<span class="mut">no</span>'}</td></tr>`;};
 return `<div class="box" aria-labelledby="sd-t"><h3 id="sd-t">📋 Studenti <span class="pill">${H.N((s.rie.studenti||[]).length)}</span></h3>
  <p class="small mut">Tutti i dati degli studenti dell'ente: XP e livello nelle galassie dell'ente (${G.map(g=>e_(pn(g))).join(', ')||'nessuna'}), satelliti accesi ed esami superati, maestria, partite e risposte giuste, serie e ultimo giorno di studio nell'ente, casata, badge dell'ente, informativa letta. Tocca un nome per la scheda completa.</p>
  <div class="row"><label class="f">Cerca (nome, email, matricola)<input type="search" id="sdq" value="${e_(s.q)}" maxlength="100" autocomplete="off"></label>
   <label class="f">Ordina<select id="sdord">${[['nome','per nome'],['xp','per XP'],['ultimo','per ultima attività']].map(([k,t])=>`<option value="${k}"${s.ord===k?' selected':''}>${t}</option>`).join('')}</select></label></div>
  ${L.length?`<div class="tw"><table><thead><tr><th scope="col">Studente</th><th scope="col" class="n">XP</th><th scope="col">Satelliti</th><th scope="col" class="n">Maestria</th><th scope="col" class="n">Partite</th><th scope="col">Serie</th><th scope="col">Casata</th><th scope="col">Informativa</th></tr></thead>
   <tbody>${L.map(row).join('')}</tbody></table></div>`:`<p class="mut">${(s.rie.studenti||[]).length?'Nessuno con questa ricerca.':'Nessuno studente: dai il codice dell\'ente o aggiungili con l\'email (Persone e classi).'}</p>`}
  <div class="row"><button class="btn" data-a="sdcsv"${(s.rie.studenti||[]).length?'':' disabled'}>⬇️ Esporta il riepilogo (CSV)</button><button class="btn" data-a="sdload">↻ Aggiorna</button></div></div>`;
}
function schedaHtml(d){
 const s=S(),x=s.stud;
 const back='<div class="row"><button class="btn" data-a="sdback">← Tutti gli studenti</button></div>';
 if(!x)return `<div class="box">${back}<p class="mut">Carico…</p></div>`;
 if(x.err)return `<div class="box">${back}<p class="msg err">${e_(x.err)}</p></div>`;
 const A=x.anagrafica||{},G=S().rie?.galassie||[];
 const NA={nome:'Nome',cognome:'Cognome',matricola:'Matricola',scuola:'Scuola',telefono:'Telefono',data_nascita:'Data di nascita',luogo_nascita:'Luogo di nascita',codice_fiscale:'Codice fiscale',indirizzo:'Indirizzo',cap:'CAP',comune:'Comune',provincia:'Provincia'};
 const anag=Object.entries(NA).filter(([k])=>A[k]).map(([k,t])=>`<dt>${t}</dt><dd>${e_(k==='data_nascita'?H.day(A[k]):A[k])}</dd>`).join('');
 const gal=G.map(g=>{const xp=+(x.xp||{})[g]||0,v=avanz((x.nodi||[]).map(n=>[n[0],n[1],n[2]]),g);
  return `<li><b>${e_(pn(g))}</b>: ${H.N(xp)} XP · livello ${lv(xp)}${v?` · ${v.sat} su ${v.nsat} satelliti accesi · ${v.es} su ${v.nes} esami`:''}</li>`;}).join('');
 const esami=Object.entries(x.date_esame||{}).filter(([,v])=>v).map(([k,v])=>`<li>${e_(S().info[G.find(g=>(S().info[g]?.pianeti||[]).some(p=>p.id===k))]?.nomi?.[k]||k)}: ${e_(H.day(v))}</li>`).join('');
 return `<div class="box" aria-labelledby="sds-t">${back}
  <h3 id="sds-t">${e_(x.nome||x.email||'Studente')}</h3>
  <dl class="kv"><dt>Email</dt><dd>${e_(x.email||'')}</dd><dt>Nell'ente dal</dt><dd>${e_(H.day(x.entrato_il))} · ${x.via==='codice'?'con il codice':'aggiunto'+(x.aggiunto_da?' da '+e_(x.aggiunto_da):'')}</dd>
   <dt>Account dal</dt><dd>${x.iscritto_il?e_(H.day(x.iscritto_il)):'–'}</dd><dt>Ultimo accesso</dt><dd>${x.ultimo_accesso?e_(H.day(x.ultimo_accesso)):'–'}</dd>
   <dt>Informativa dell'ente</dt><dd>${x.privacy_il?'letta il '+e_(H.day(x.privacy_il)):'non ancora letta'}</dd>${anag}</dl>
  <h4>Studio</h4><ul class="mlist">${gal||'<li class="mut">Nessuna galassia nell\'ente.</li>'}</ul>
  <dl class="kv"><dt>XP di tutto Dextera</dt><dd>${H.N(x.xp_totali)}</dd><dt>Serie</dt><dd>🔥 ${H.N(x.serie)} giorni${x.ultimo_giorno?' · ultimo giorno '+e_(H.day(x.ultimo_giorno)):''}</dd>
   <dt>Maestria</dt><dd>${H.N(x.maestria_piena)} strutture padroneggiate, ${H.N(x.maestria_iniziata)} iniziate</dd>
   <dt>Casata</dt><dd>${x.casata?e_((x.casata.simbolo||'')+' '+x.casata.nome):'–'}</dd><dt>Badge</dt><dd>${H.N(x.badge)} di Dextera${(x.badge_ente||[]).length?' · dell\'ente: '+x.badge_ente.map(b=>e_(b.icona+' '+b.nome)).join(', '):''}</dd>
   <dt>Classi</dt><dd>${(x.classi||[]).map(c=>e_(c.nome)).join(', ')||'–'}</dd><dt>Iscrizioni</dt><dd>${(x.iscrizioni||[]).map(i=>e_(i.offerta+' ('+i.stato+')')).join(', ')||'–'}</dd></dl>
  ${esami?`<h4>Date degli esami scelte</h4><ul class="mlist">${esami}</ul>`:''}
  <h4>Ultime partite</h4>${(x.partite||[]).length?`<div class="tw"><table><thead><tr><th scope="col">Quando</th><th scope="col">Gioco</th><th scope="col" class="n">Giuste</th><th scope="col" class="n">XP</th></tr></thead><tbody>${x.partite.map(g=>`<tr><td>${e_(H.day(g.il))}</td><td>${e_(g.modulo+' · '+g.modo)}</td><td class="n">${H.N(g.giuste)}/${H.N(g.domande)}</td><td class="n">${H.N(g.xp)}</td></tr>`).join('')}</tbody></table></div>`:'<p class="mut">Nessuna partita.</p>'}
  <h4>Giorni di studio nell'ente</h4>${(x.giorni||[]).length?`<p class="small">${x.giorni.slice(0,30).map(g=>`${e_(H.day(g.giorno))} (${H.N(g.punti)})`).join(' · ')}</p>`:'<p class="mut">Nessun giorno di studio nelle galassie dell\'ente.</p>'}
  ${evHtml(x.id,H.V.en?.open||null)}
  <div class="row"><button class="btn" data-a="etogli" data-id="${e_(x.id)}">Togli dall'ente</button></div></div>`;
}
function csv(){
 const s=S(),r=s.rie;if(!r||!r.studenti)return;
 const G=r.galassie||[],q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
 const head=['nome utente','nome e cognome','email','matricola','entrato il','informativa letta',...G.flatMap(g=>['XP '+pn(g),'satelliti '+pn(g),'esami '+pn(g)]),'XP ente','livello','maestria piena','maestria iniziata','partite','risposte giuste','domande','serie','ultimo giorno nell\'ente','punti nell\'ente','casata','badge dell\'ente'];
 const rows=[head.map(q).join(';'),...r.studenti.map(x=>[x.nome,x.nome_vero,x.email,x.matricola,String(x.entrato_il||'').slice(0,10),String(x.privacy_il||'').slice(0,10),
  ...G.flatMap(g=>{const v=avanz(x.nodi,g);return [+(x.xp||{})[g]||0,v?v.sat+'/'+v.nsat:'',v?v.es+'/'+v.nes:''];}),sum(x.xp),lv(sum(x.xp)),x.maestria_piena,x.maestria_iniziata,x.partite,x.giuste,x.domande,x.serie,x.ultimo_ente||'',x.punti_ente,x.casata||'',(x.badge_ente||[]).length].map(q).join(';'))];
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['﻿'+rows.join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'}));a.download=`ente-${r.ente}-studenti.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}

/* ---------- 🏅 Badge dell'ente ---------- */
export function badgeHtml(d,ref){
 const s=S();
 if(s.ente!==d.id||!s.bad)return '<div class="box"><h3>🏅 Badge</h3><p class="mut">Carico…</p></div>';
 if(s.bad.err)return `<div class="box"><h3>🏅 Badge</h3><p class="msg err">${e_(s.bad.err)}</p></div>`;
 const T=s.bad.badge||[],G=[...new Set([...(s.bad.galassie||[]),...T.map(b=>b.percorso).filter(Boolean),...(s.bfil&&s.bfil!=='*'?[s.bfil]:[])])];
 // v0.201.0: filtro della vista: tutti, globali (valgono in tutte le galassie dell'ente) oppure i soli badge di una galassia
 const L=T.filter(b=>!s.bfil?true:s.bfil==='*'?!b.percorso:b.percorso===s.bfil);
 const nG=g=>T.filter(b=>b.percorso===g).length;
 const fil=`<label class="f">Mostra<select id="sdbfil">${[['','Tutti i badge ('+T.length+')'],['*','Globali: tutte le galassie dell\'ente ('+T.filter(b=>!b.percorso).length+')'],...G.map(g=>[g,'Galassia '+pn(g)+' ('+nG(g)+')'])].map(([k,t])=>`<option value="${e_(k)}"${s.bfil===k?' selected':''}>${e_(t)}</option>`).join('')}</select></label>`;
 const card=b=>`<li class="item"><div class="row sp"><span><span aria-hidden="true">${e_(b.icona)}</span> <b>${e_(b.nome)}</b>${b.attivo?'':' <span class="pill">spento</span>'}<br>
   <span class="small">${e_(b.desc)}</span><br><span class="small mut">${b.tipo?`${e_(TIPI_NOMI[b.tipo]||b.tipo)}${b.parametro?' «'+e_(b.parametro)+'»':''} ≥ ${H.N(b.soglia)} (si prende da solo nell'app)`:'A mano: lo dà il referente'}${b.percorso?' · solo '+e_(pn(b.percorso)):''}${b.titolo?' · titolo «'+e_(b.titolo)+'»':''} · ${H.N((b.persone||[]).length)} ${(b.persone||[]).length===1?'persona':'persone'}</span></span>
   ${ref?`<span class="row">${b.tipo?'':`<button class="btn mini" data-a="sdbgive" data-id="${e_(b.id)}">🎁 Dai o togli</button>`}<button class="btn mini" data-a="sdbedit" data-id="${e_(b.id)}">✏️ Modifica</button><button class="btn mini" data-a="sdbdel" data-id="${e_(b.id)}" data-n="${e_(b.nome)}">🗑 Cancella</button></span>`:''}</div>
   ${(b.persone||[]).length?`<p class="small mut">${b.persone.slice(0,30).map(p=>e_(p.nome||'?')).join(', ')}${b.persone.length>30?'…':''}</p>`:''}
   ${s.bgive===b.id?giveHtml(b):''}</li>`;
 return `<div class="box" aria-labelledby="sdb-t"><h3 id="sdb-t">🏅 Badge dell'ente</h3>
  <p class="small mut">Si vedono solo nell'ente (nell'app, nel profilo degli studenti). Con «che cosa conta» e una soglia si prendono da soli: gli XP contano solo nelle galassie dell'ente (o nella galassia scelta); partite, serie, risposte giuste e maestria sono quelle di tutto lo studio. Senza, sono «a mano»: li dai tu a chi vuoi (per esempio «Miglior tutor del mese») e la persona riceve una notifica.</p>
  ${T.length?fil:''}
  ${L.length?`<ul class="mlist">${L.map(card).join('')}</ul>`:`<p class="mut">${T.length?'Nessun badge con questo filtro.':'L\'ente non ha ancora badge suoi.'}</p>`}
  ${ref?(s.bedit?formHtml(d,G):`<div class="row"><button class="btn" data-a="sdbnew">＋ Nuovo badge</button>${baseMancanti(d.id,T).length?`<button class="btn" data-a="sdbbase">🏅 Aggiungi i badge di base (${baseMancanti(d.id,T).length})</button>`:''}</div>
   ${baseMancanti(d.id,T).length?`<p class="small mut">I badge di base valgono in tutte le galassie dell'ente: giorni di fila e di studio, minuti di studio, risposte giuste, «Leggi e guarda», video e lezioni dal vivo. Si creano attivi; poi si cambiano o si spengono come gli altri.</p>`:''}`):''}</div>`;
}
/* v0.239.0 (fase G3): badge di base dell'ente, validi in tutte le sue galassie; si creano attivi e poi si cambiano come gli altri */
export const BASE_ENTE=[
 ['🔥','Tre di fila','Studia 3 giorni di seguito','serie',3,''],['📅','Una settimana','Studia 7 giorni di seguito','serie',7,''],
 ['🗓️','Un mese costante','Studia 30 giorni di seguito','serie',30,'Costante'],['🚪','Sempre qui','Studia in 10 giorni diversi','accessi',10,''],
 ['🏠','Di casa','Studia in 40 giorni diversi','accessi',40,'Di casa'],['⏱️','Concentrato','Studia 25 minuti di fila, senza pause oltre 5 minuti','minuti_fila',25,''],
 ['🌊','In flusso','Studia 50 minuti di fila, senza pause oltre 5 minuti','minuti_fila',50,'Mente in flusso'],['⌛','Prima ora','Raggiungi 60 minuti di studio','minuti',60,''],
 ['📚','Dieci ore','Raggiungi 600 minuti di studio','minuti',600,'Studioso'],['✅','Cento giuste','Dai 100 risposte giuste','giuste',100,''],
 ['🎯','Cinquecento giuste','Dai 500 risposte giuste','giuste',500,'Preciso'],['📖','Lettore','Leggi fino in fondo 5 «Leggi e guarda»','letti',5,''],
 ['🎬','Spettatore attento','Rispondi alla domanda di 5 video','video',5,''],['🎓','In aula','Collegati a 5 lezioni dal vivo','live',5,'']];
const baseMancanti=(ente,T)=>BASE_ENTE.filter(b=>!T.some(x=>x.id===slug(ente,b[1])||x.nome===b[1]));
function formHtml(d,G){
 const E=S().bedit,mano=!E.tipo;
 return `<form id="sdbform" class="box inset" aria-labelledby="sdbf-t"><h4 id="sdbf-t">${E.nuovo?'Nuovo badge':'Modifica «'+e_(E.nome)+'»'}</h4>
  <div class="row"><label class="f">Icona (un'emoji)<input name="icona" required maxlength="16" value="${e_(E.icona||'🏅')}"></label>
   <label class="f">Nome<input name="nome" required maxlength="60" value="${e_(E.nome||'')}" placeholder="Per esempio: Miglior tutor del mese"></label></div>
  <label class="f">Descrizione<input name="desc" required maxlength="200" value="${e_(E.desc||'')}" placeholder="Come si guadagna"></label>
  <fieldset><legend>Come si prende</legend>
   <label class="chk"><input type="radio" name="modo" value="mano"${mano?' checked':''}> A mano: lo do io a chi voglio</label>
   <label class="chk"><input type="radio" name="modo" value="soglia"${mano?'':' checked'}> Da solo, quando un conto arriva a una soglia</label>
   <div class="row"><label class="f">Che cosa conta<select name="tipo">${Object.entries(TIPI_NOMI).map(([k,t])=>`<option value="${k}"${E.tipo===k?' selected':''}>${e_(t)}</option>`).join('')}</select></label>
    <label class="f">Soglia<input type="number" name="soglia" min="1" max="1000000" value="${E.soglia||10}"></label>
    <label class="f">Quale (per i tipi che lo chiedono)<input name="parametro" maxlength="60" value="${e_(E.parametro||'')}" placeholder="es. sim1, aba-verbale, 2" autocomplete="off"></label></div>
   <p class="small mut">«Quale»: per una prova intera l'id della prova (partenza, sim1, sim2, finale), per un sistema il suo id (es. aba-verbale), per un livello il numero. Per la frequenza la soglia è la percentuale (es. 80) e conta nella galassia scelta qui sotto.</p></fieldset>
  <label class="f">Galassia (facoltativa)<select name="percorso"><option value="">tutte le galassie dell'ente</option>${G.map(g=>`<option value="${e_(g)}"${E.percorso===g?' selected':''}>${e_(pn(g))}</option>`).join('')}</select></label>
  <label class="f">Titolo da scegliere nel profilo (facoltativo)<input name="titolo" maxlength="60" value="${e_(E.titolo||'')}"></label>
  <label class="chk"><input type="checkbox" name="attivo"${E.attivo===false?'':' checked'}> Attivo (spento: non si prende più, chi l'ha lo tiene)</label>
  <div class="row"><button class="btn acc">Salva</button><button type="button" class="btn" data-a="sdbcancel">Annulla</button></div></form>`;
}
function giveHtml(b){
 const s=S(),ha=new Set((b.persone||[]).map(p=>p.id)),M=(H.V.en?.det?.membri||[]);
 return `<div class="inset"><p class="small">Spunta chi deve avere il badge e salva: chi lo riceve ha una notifica.</p>
  ${M.length?`<ul class="mlist" id="sdgive" data-id="${e_(b.id)}">${M.map(m=>`<li><label class="chk"><input type="checkbox" value="${e_(m.user_id)}"${ha.has(m.user_id)?' checked':''}> ${e_(m.nome||m.nome_vero||m.email||'(senza nome)')}</label></li>`).join('')}</ul>
  <div class="row"><button class="btn acc" data-a="sdbsave" data-id="${e_(b.id)}">Salva</button><button class="btn" data-a="sdbgive" data-id="">Chiudi</button></div>`:'<p class="mut">Nessun membro nell\'ente.</p>'}</div>`;
}
const slug=(ente,n)=>'en-'+ente+'-'+((n||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40)||'badge');

/* ---------- 🔒 Privacy dell'ente ---------- */
export function privacyHtml(d,ref){
 const p=d.privacy||{},m=d.membri||[],lette=m.filter(x=>x.privacy_il&&(!p.il||x.privacy_il>=p.il)).length;
 if(!('privacy' in d))return `<div class="box"><h3>🔒 Privacy</h3><p class="msg err">${e_(err({code:'PGRST202'}))}</p></div>`;
 return `<div class="box" aria-labelledby="sdp-t"><h3 id="sdp-t">🔒 Informativa privacy dell'ente</h3>
  <p class="small mut">L'ente è un ente di formazione: per i dati che tratta sui suoi studenti (iscrizioni, progressi, risultati) è titolare del trattamento e scrive qui la sua informativa. Chi è nell'ente la vede nell'app la prima volta che la apre con la rete, e di nuovo quando la cambi, e dichiara di averla letta. Resta valida anche l'informativa di Dextera per l'uso dell'app.</p>
  ${p.il?`<p class="small">Pubblicata il ${e_(H.day(p.il))} · letta da ${H.N(lette)} su ${H.N(m.length)} membri.</p>`:'<p class="small">Nessuna informativa dell\'ente pubblicata.</p>'}
  ${ref?`<form id="sdpform"><label class="f">Testo (si può incollare da un documento; gli a capo restano)<textarea name="testo" rows="14" maxlength="20000" placeholder="Titolare del trattamento: … Finalità: … Dati trattati: … Conservazione: … Diritti dell'interessato: … Contatti: …">${e_(p.testo||'')}</textarea></label>
   <div class="row"><button class="btn acc">Pubblica l'informativa</button></div><p class="small mut">Pubblicando, tutti i membri la dovranno rileggere. Lasciando vuoto si toglie.</p></form>`:`<div class="eprivt">${e_(p.testo||'')}</div>`}</div>`;
}

/* ---------- aggiungere con l'email (referente) ---------- */
export function aggiungiHtml(){
 return `<form id="sdaddf" class="row" aria-label="Aggiungi una persona con l'email"><label class="f">Aggiungi con l'email del suo account<input type="email" name="email" required maxlength="200" autocomplete="off" placeholder="nome@esempio.it"></label><button class="btn">＋ Aggiungi</button></form>
  <p class="small mut">La persona deve avere già l'account. Riceve una notifica e occupa un posto dell'ente.</p>`;
}

/* ---------- eventi ---------- */
export async function studClick(a,b){
 const s=S(),en=H.V.en,ente=en?.open;
 switch(a){
  case 'sdopen':s.open=b.dataset.id;s.stud=null;H.render();{const {data,error}=await H.V.sb.rpc('dextera_ente_studente',{p_ente:ente,p_user:b.dataset.id});
   if(s.open!==b.dataset.id)return true;s.stud=error?{err:err(error)}:data;H.render();H.$('sds-t')?.focus?.();}return true;
  case 'sdback':{const id=s.open;s.open=null;s.stud=null;H.render();document.querySelector(`[data-a=sdopen][data-id="${CSS.escape(id||'')}"]`)?.focus();}return true;
  case 'sdcsv':csv();return true;
  case 'sdload':await loadSub(ente,'stud');return true;
  case 'sdbnew':s.bedit={nuovo:true,attivo:true,percorso:s.bfil&&s.bfil!=='*'?s.bfil:null};H.render();H.$('sdbform')?.nome?.focus();return true;
  case 'sdbedit':{const x=(s.bad?.badge||[]).find(y=>y.id===b.dataset.id);if(x){s.bedit={...x,nuovo:false};H.render();H.$('sdbform')?.nome?.focus();}}return true;
  case 'sdbcancel':s.bedit=null;H.render();return true;
  case 'sdbbase':{const M=baseMancanti(ente,s.bad?.badge||[]);if(!M.length)return true;
   if(!confirm(`Aggiungere ${M.length} badge di base all'ente? Si prendono da soli nell'app; puoi cambiarli o spegnerli dopo.`))return true;
   let n=0,last=null;for(const [i,b] of M.entries()){const [icona,nome,desc,tipo,soglia,titolo]=b;
    const {data,error}=await H.V.sb.rpc('dextera_ente_badge_salva',{p_ente:ente,p_id:slug(ente,nome),p:{nome,desc,icona,tipo,soglia,percorso:null,titolo:titolo||null,attivo:true,ordine:100+BASE_ENTE.indexOf(b)},p_nuovo:true});
    if(error){if(last)s.bad=last;H.render();H.status((n?`Aggiunti ${n}; poi: `:'')+err(error),true);return true;}last=data;n++;}
   s.bad=last;H.render();H.say(`Aggiunti ${n} badge di base.`);}return true;
  case 'sdbgive':s.bgive=b.dataset.id||null;H.render();return true;
  case 'sdbdel':{if(!confirm(`Cancellare il badge «${b.dataset.n}»? Chi l'ha lo perde. Va nel cestino (🗄 Archivio dell'ente): da lì si ripristina, con chi l'aveva, finché non si cancella da solo. Per non darlo più basta spegnerlo.`))return true;
   const {data,error}=await H.V.sb.rpc('dextera_ente_badge_togli',{p_ente:ente,p_id:b.dataset.id});if(error){H.status(err(error),true);return true;}
   s.bad=data;H.render();H.say('Badge cancellato: è nel cestino.');}return true;
  case 'sdbsave':{const ul=H.$('sdgive'),x=(s.bad?.badge||[]).find(y=>y.id===b.dataset.id);if(!ul||!x)return true;
   const ha=new Set((x.persone||[]).map(p=>p.id)),on=[...ul.querySelectorAll('input:checked')].map(i=>i.value),dai=on.filter(u=>!ha.has(u)),togli=[...ha].filter(u=>!on.includes(u));
   let r=null;
   if(dai.length){const {data,error}=await H.V.sb.rpc('dextera_ente_badge_assegna',{p_ente:ente,p_id:x.id,p_users:dai,p_dai:true});if(error){H.status(err(error),true);return true;}r=data;}
   if(togli.length){const {data,error}=await H.V.sb.rpc('dextera_ente_badge_assegna',{p_ente:ente,p_id:x.id,p_users:togli,p_dai:false});if(error){H.status(err(error),true);return true;}r=data;}
   if(r)s.bad=r;s.bgive=null;H.render();H.say(dai.length||togli.length?`Badge dato a ${dai.length}, tolto a ${togli.length}.`:'Nessun cambiamento.');}return true;
 }
 return false;
}
export function studSubmit(f){
 const id=f.getAttribute('id'),s=S(),ente=H.V.en?.open;
 if(id==='sdbform'){const F=f.elements,E=s.bedit||{},soglia=F.modo.value==='soglia';
  const p={nome:F.nome.value.trim(),desc:F.desc.value.trim(),icona:F.icona.value.trim(),tipo:soglia?F.tipo.value:null,soglia:soglia?Number(F.soglia.value):null,
   percorso:F.percorso.value||null,titolo:F.titolo.value.trim()||null,attivo:F.attivo.checked,parametro:soglia?F.parametro.value.trim()||null:null};
  if(soglia&&TIPI_PARAM.includes(p.tipo)&&!p.parametro){H.status('Questo tipo vuole «Quale»: l\'id della prova, del sistema o il numero del livello.',true);F.parametro.focus();return true;}
  const bid=E.nuovo?slug(ente,p.nome):E.id;
  H.V.sb.rpc('dextera_ente_badge_salva',{p_ente:ente,p_id:bid,p,p_nuovo:!!E.nuovo}).then(({data,error})=>{if(error){H.status(err(error),true);return;}
   s.bad=data;s.bedit=null;H.render();H.say(E.nuovo?'Badge creato.':'Badge salvato.');});return true;}
 if(id==='sdpform'){const t=f.testo.value;
  if(!confirm(t.trim()?'Pubblicare l\'informativa? Tutti i membri la dovranno rileggere nell\'app.':'Togliere l\'informativa dell\'ente?'))return true;
  H.V.sb.rpc('dextera_admin_ente_privacy_salva',{p_ente:ente,p_testo:t}).then(({data,error})=>{if(error){H.status(err(error),true);return;}
   if(H.V.en?.det)H.V.en.det.privacy=data;H.render();H.say(t.trim()?'Informativa pubblicata.':'Informativa tolta.');});return true;}
 if(id==='sdaddf'){const em=f.email.value.trim();if(!em)return true;
  H.V.sb.rpc('dextera_ente_aggiungi',{p_ente:ente,p_email:em}).then(async({data,error})=>{if(error){H.status(err(error),true);return;}
   await H.openEnte(ente);H.say('Aggiunto all\'ente: '+(data?.nome||em)+'.');});return true;}
 return false;
}
export function studChange(el){
 const s=S();
 if(el.id==='sdq'){s.q=el.value;H.render();H.$('sdq')?.focus();return true;}
 if(el.id==='sdord'){s.ord=el.value;H.render();H.$('sdord')?.focus();return true;}
 if(el.id==='sdbfil'){s.bfil=el.value;s.bgive=null;H.render();H.$('sdbfil')?.focus();return true;}
 return false;
}
