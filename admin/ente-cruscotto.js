/* Cruscotto dell'ente (v0.210.0, file supabase/migrations/20270128090000_dextera_ente_cruscotto.sql; scelta dell'autore del 16/12/2026:
   la Panoramica dell'ente è la dashboard dei corsi con grafici e dati utili). Solo membri e galassie dell'ente. Nomi delle persone solo a chi
   legge gli studenti, incassi solo a chi li gestisce (lo decide il server: 'persone' e 'incassi' nella risposta). */
import {loadStat,statHtml} from './eventi.js'; // v0.238.0: risposte per domanda dal registro
let H=null,pn=x=>x;
export function initCruscotto(h,o){H=h;pn=o.pn;}
const e_=s=>H.esc(s),N=x=>H.N(x),eur=c=>(Number(c||0)/100).toLocaleString('it-IT',{style:'currency',currency:'EUR'});
const SQL='supabase/migrations/20270128090000_dextera_ente_cruscotto.sql';
const tile=(ic,n,t,sub)=>`<div class="tile"><span class="tic" aria-hidden="true">${ic}</span><b class="num">${n}</b><span>${t}</span>${sub?`<small class="mut">${sub}</small>`:''}</div>`;
function bars(serie,giorni,label,color,unita){
 const max=Math.max(1,...serie),tot=serie.reduce((a,b)=>a+b,0);
 return `<figure class="chart"><figcaption><b>${e_(label)}</b> <span class="mut small">${N(tot)} ${unita} in ${giorni.length} giorni</span></figcaption>
  <div class="bars" role="img" aria-label="${e_(label)}: ${giorni.slice(-7).map((g,i)=>H.day(g)+' '+serie[serie.length-7+i]).join(', ')} (ultimi 7 giorni)">${serie.map((v,i)=>`<span style="--h:${Math.round(v/max*100)}%;--c:${color}" title="${e_(H.day(giorni[i]))}: ${N(v)}"></span>`).join('')}</div>
  <div class="bx mut small"><span>${e_(H.day(giorni[0]))}</span><span>oggi</span></div></figure>`;
}
// barrette piccole in una riga di tabella
const spark=(s,c)=>{const m=Math.max(1,...(s||[]));return `<span class="bars" style="height:28px;width:120px;display:inline-flex" aria-hidden="true">${(s||[]).map(v=>`<span style="--h:${Math.round(v/m*100)}%;--c:${c}"></span>`).join('')}</span>`;};
const itemNome=k=>{const m=/^([a-z]{1,2})\.(.+)$/.exec(k||'');const T={q:'Domanda',m:'Muscolo',o:'Osso',oi:'Origine e inserzione',fn:'Funzione',r:'Repere'};
 return m?`${T[m[1]]||m[1]} · ${m[2].replace(/[-_]/g,' ')}`:k;};

export async function loadCruscotto(id,giorni){
 const en=H.V.en,g=giorni||en.cruG||30;en.cruG=g;en.cru={id,data:null};H.render();
 const [{data,error},er]=await Promise.all([H.V.sb.rpc('dextera_ente_cruscotto',{p_ente:id,p_giorni:g}),H.V.sb.rpc('dextera_ente_errori',{p_ente:id})]);
 if(en.open!==id)return;
 loadStat(id); // v0.238.0
 if(data)data.errori=er.error?null:er.data||[]; // v0.214.0: errori veri per voce (senza il file SQL: null, resta «Da ripassare»)
 en.cru={id,data:error?null:data,err:error?(/PGRST202|schema cache|Could not find/i.test((error.message||'')+(error.code||''))?'Sul server manca il file '+SQL+': l\'autore deve applicarlo dallo SQL Editor (dopo aver pubblicato l\'app 0.210.0).':H.errText(error)):''};
 H.render();
}
export function cruscottoHtml(d){
 const en=H.V.en,c=en.cru&&en.cru.id===d.id?en.cru:null;
 if(!c||(!c.data&&!c.err))return '<div class="box"><p class="mut">Carico il cruscotto…</p></div>';
 if(c.err)return `<div class="box"><p class="msg err">${e_(c.err)}</p></div>`;
 const x=c.data,gg=(x.giorni||[]).map(g=>g.giorno),G=en.cruG||30;
 const per=`<div class="seg" role="group" aria-label="Periodo">${[7,30,90].map(n=>`<button type="button" data-a="ecru" data-v="${n}" aria-pressed="${G===n}">${n} giorni</button>`).join('')}</div>`;
 const posti=x.posti?`${N(x.membri)} di ${N(x.posti)} posti`:`${N(x.membri)} membri`;
 const classi=(x.classi||[]).length?`<div class="box"><h3>Esperienza per classe</h3><div class="tw"><table><thead><tr><th scope="col">Classe</th><th scope="col" class="n">Studenti</th><th scope="col" class="n">Attivi in 7 giorni</th><th scope="col" class="n">XP in ${G} giorni</th><th scope="col">Andamento</th></tr></thead>
   <tbody>${x.classi.map(k=>`<tr><th scope="row">${e_(k.nome)}</th><td class="n">${N(k.studenti)}</td><td class="n">${N(k.attivi7)}</td><td class="n">${N(k.xp)}</td><td>${spark(k.serie,'#7c3aed')}</td></tr>`).join('')}</tbody></table></div></div>`
  :'<div class="box"><h3>Esperienza per classe</h3><p class="mut">Nessuna classe dell\'ente: creane una in «Classi».</p></div>';
 const top=x.persone?`<div class="box"><h3>Chi ha raccolto più esperienza</h3><p class="small mut">Ultimi ${G} giorni, i primi 20.</p>${(x.top||[]).length?`<div class="tw"><table><thead><tr><th scope="col">Persona</th><th scope="col" class="n">XP</th><th scope="col">Andamento</th></tr></thead>
   <tbody>${x.top.map(p=>`<tr><th scope="row">${e_(p.nome||'—')}</th><td class="n">${N(p.xp)}</td><td>${spark(p.serie,'var(--acc)')}</td></tr>`).join('')}</tbody></table></div>`:'<p class="mut">Nessuno ha raccolto esperienza in questo periodo.</p>'}</div>`:'';
 const gal=`<div class="box"><h3>Galassie dell'ente</h3>${(x.galassie||[]).length?`<div class="tw"><table><thead><tr><th scope="col">Galassia</th><th scope="col" class="n">Persone con progressi</th><th scope="col" class="n">Satelliti accesi</th><th scope="col" class="n">Passi fatti</th><th scope="col" class="n">XP</th></tr></thead>
   <tbody>${x.galassie.map(g=>`<tr><th scope="row">${e_(pn(g.percorso))}</th><td class="n">${N(g.con_progressi)}</td><td class="n">${N(g.satelliti)}</td><td class="n">${N(g.passi)}</td><td class="n">${N(g.xp)}</td></tr>`).join('')}</tbody></table></div>`:'<p class="mut">L\'ente non ha galassie.</p>'}</div>`;
 const err=Array.isArray(x.errori)&&x.errori.length?`<div class="box"><h3>Domande più sbagliate</h3><p class="small mut">Le domande e le strutture con più risposte sbagliate dai membri (in lezione, Palestra e prove): dove serve spiegare di nuovo.</p>
  <ol class="small">${x.errori.map(r=>`<li>${e_(itemNome(r.item))} <span class="mut">· ${N(r.errori)} ${r.errori===1?'errore':'errori'} su ${N(r.risposte)} risposte (${Math.round(100*r.errori/Math.max(1,r.risposte))}%) · ${N(r.persone)} ${r.persone===1?'persona':'persone'}</span></li>`).join('')}</ol></div>`:'';
 const rip=`<div class="box"><h3>Da ripassare</h3><p class="small mut">Domande e strutture sbagliate di recente dai membri (tornate a un giorno nel ripasso): dove serve spiegare di nuovo.</p>
  ${(x.ripasso||[]).length?`<ol class="small">${x.ripasso.map(r=>`<li>${e_(itemNome(r.item))} <span class="mut">· ${N(r.persone)} ${r.persone===1?'persona':'persone'}</span></li>`).join('')}</ol>`:'<p class="mut">Niente da segnalare.</p>'}</div>`;
 const isc=(x.iscrizioni||[]).length?`<div class="box"><h3>Iscrizioni alle offerte</h3><div class="tw"><table><thead><tr><th scope="col">Offerta</th><th scope="col" class="n">Attive</th><th scope="col" class="n">Da confermare</th><th scope="col" class="n">In tutto</th></tr></thead>
   <tbody>${x.iscrizioni.map(i=>`<tr><th scope="row">${e_(i.offerta+(i.anno?' '+i.anno:''))}</th><td class="n">${N(i.attive)}</td><td class="n">${N(i.richieste)}</td><td class="n">${N(i.tutte)}</td></tr>`).join('')}</tbody></table></div></div>`:'';
 const soldi=x.incassi&&x.soldi?`<div class="box"><h3>Incassi</h3><div class="tiles">${tile('💶',eur(x.soldi.pagato_periodo_cent),'incassati in '+G+' giorni',eur(x.soldi.pagato_cent)+' da sempre')}
   ${tile('🗓️',eur(x.soldi.da_pagare_cent),'da incassare','rate non ancora scadute')}${tile('⚠️',eur(x.soldi.scaduto_cent),'scaduti','rate scadute e non pagate')}</div></div>`:'';
 return `<div class="box"><div class="row sp"><h3>📊 Andamento</h3>${per}</div>
  <div class="tiles">${tile('👥',N(x.membri),'membri',posti)}${tile('🔥',N(x.attivi_oggi),'attivi oggi',N(x.attivi7)+' in 7 giorni · '+N(x.attivi30)+' in 30')}
   ${tile('⭐',N(x.xp_periodo),'XP in '+G+' giorni','esperienza raccolta dai membri')}${tile('🎓',N((x.iscrizioni||[]).reduce((a,i)=>a+i.attive,0)),'iscrizioni attive',N((x.iscrizioni||[]).reduce((a,i)=>a+i.richieste,0))+' da confermare')}</div>
  <div class="charts" style="margin-top:12px">${bars((x.giorni||[]).map(g=>g.attivi),gg,'Persone attive','var(--acc)','presenze')}${bars((x.giorni||[]).map(g=>g.xp),gg,'Esperienza raccolta','#d97706','XP')}</div></div>
 ${classi}${top}${gal}${err}${statHtml(d.id,itemNome)}${rip}${isc}${soldi}`;
}
