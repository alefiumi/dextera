/* Risposte e attività di una persona (v0.238.0, fase G2 di docs/corso-standard-aba/piano-gamification-tracciamento.md; file SQL
   20270217090000_dextera_eventi_anon.sql). Riquadro nella scheda della persona (Utenti: amministratori e segreteria, tutti gli eventi) e
   nella scheda dello studente dell'ente (staff con «leggi_studenti»: solo gli eventi dell'ente). Si carica solo con «Mostra» (ogni lettura
   va nel registro del gestionale), 300 alla volta, filtri per attività, galassia e prova, CSV di quelli caricati.
   Statistiche per quesito (almeno 5 persone) nel cruscotto dell'ente: statHtml/loadStat. */
let H=null;
export function initEventi(h){H=h;}
const ST=()=>H.V.evx||(H.V.evx={});
const e_=s=>H.esc(s);
const SQL='supabase/migrations/20270217090000_dextera_eventi_anon.sql';
const missing=e=>/PGRST202|Could not find the function|schema cache|does not exist/i.test(((e&&e.code)||'')+' '+((e&&e.message)||''));
const errT=e=>missing(e)?`Sul server manca il file ${SQL}: l'autore deve applicarlo dallo SQL Editor (dopo aver pubblicato l'app 0.238.0).`:H.errText(e);
const ATT={lezione:'Lezione',ripasso:'Ripasso',esame:'Esame del pianeta',quiz:'Quiz finale',prova:'Prova intera',palestra:'Palestra',sfida:'Sfida',caso:'Caso clinico',
 scheda:'«Leggi e guarda»',video:'Video',reel:'Reel',live:'Lezione dal vivo',registrazione:'Registrazione','3d':'Modello 3D',sondaggio:'Sondaggio'};
const VERBI={risposto:'ha risposto',visto:'ha visto',iniziato:'ha iniziato',finito:'ha finito',saltato:'ha saltato',aperto:'ha aperto',scritto:'ha scritto'};
const ora=s=>{try{return new Date(s).toLocaleString('it-IT',{day:'2-digit',month:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit'});}catch(e){return s||'';}};
const sec=ms=>ms==null||ms===''?'':ms<1000?'<1 s':Math.round(ms/1000)+' s';
const esito=r=>r&&('giusta' in r)?(r.risposta==null&&r.testo==null?'⚪':r.giusta?'✅':'❌'):'';
function cosa(x){
 const r=x.risultato||{};
 if(x.verbo==='risposto'||x.verbo==='saltato'||x.verbo==='scritto'){
  const t=r.testo!=null?`«${String(r.testo).slice(0,120)}»`:r.risposta!=null?`opzione ${r.risposta}`:'in bianco';
  return `${r.domanda?e_(String(r.domanda).slice(0,90))+' → ':''}${e_(t)}${r.likert!=null?' · Likert '+e_(r.likert):''}`;}
 if(x.verbo==='finito'&&r.punti!=null)return `${e_(r.punti)} punti · ${e_(r.giuste)} giuste, ${e_(r.sbagliate)} sbagliate, ${e_(r.bianche)} in bianco`;
 if(x.verbo==='finito'&&r.giuste!=null)return `${e_(r.giuste)} giuste su ${e_(r.risposte)}${r.superato!=null?(r.superato?' · superato':' · non superato'):''}`;
 if(x.attivita==='scheda'&&r.titolo)return `${e_(r.titolo)} (${e_(r.n)} di ${e_(r.di)})`;
 return '';
}
/* ---------- riquadro della persona ---------- */
export function evHtml(user,ente){
 const k=(ente||'*')+':'+user,s=ST()[k];
 const head=`<h3 id="evx-t">🧾 Risposte e attività</h3><p class="small mut">Ogni risposta e azione nello studio${ente?' nelle galassie dell\'ente':''}: domanda, risposta data, opzioni nell'ordine visto, esito, tempo. Ogni apertura resta nel registro del gestionale. Dopo 1 anno senza attività i dati diventano anonimi e non compaiono più qui.</p>`;
 if(!s)return `<div class="box evx">${head}<div class="row"><button class="btn" data-a="evxload" data-u="${e_(user)}" data-e="${e_(ente||'')}">Mostra le risposte</button></div></div>`;
 if(s.err)return `<div class="box evx">${head}<p class="msg err">${e_(s.err)}</p></div>`;
 if(!s.data)return `<div class="box evx">${head}<p class="mut">Carico…</p></div>`;
 const f=s.f||{},L=s.data.eventi||[];
 const sel=`<label class="f">Attività<select id="evxatt"><option value="">tutte</option>${Object.entries(ATT).map(([a,t])=>`<option value="${a}"${f.attivita===a?' selected':''}>${t}</option>`).join('')}</select></label>
  <label class="f">Galassia<input id="evxgal" value="${e_(f.galassia||'')}" maxlength="40" placeholder="es. aba-test-docente"></label>
  <label class="f">Prova<select id="evxprova"><option value="">—</option>${['partenza','sim1','sim2','finale'].map(p=>`<option value="${p}"${f.prova===p?' selected':''}>${p}</option>`).join('')}</select></label>
  <button class="btn" data-a="evxload" data-u="${e_(user)}" data-e="${e_(ente||'')}" data-f="1">Filtra</button>`;
 const rows=L.map(x=>{const r=x.risultato||{};return `<tr><td>${e_(ora(x.quando))}</td><td>${e_(ATT[x.attivita]||x.attivita)}<br><small class="mut">${e_(VERBI[x.verbo]||x.verbo)}</small></td>
  <td><small>${e_(x.oggetto||'')}</small>${x.satellite?`<br><small class="mut">${e_(x.satellite)}</small>`:''}</td><td>${cosa(x)}</td><td class="n">${esito(r)}</td><td class="n">${e_(sec(r.ms))}</td></tr>`;}).join('');
 return `<div class="box evx">${head}<div class="row">${sel}</div>
  <p class="small">${H.N(s.data.totale)} in tutto${L.length<s.data.totale?`, ne vedi ${H.N(L.length)}`:''}.</p>
  ${L.length?`<div class="tw"><table><thead><tr><th scope="col">Quando</th><th scope="col">Attività</th><th scope="col">Che cosa</th><th scope="col">Risposta o risultato</th><th scope="col" class="n">Esito</th><th scope="col" class="n">Tempo</th></tr></thead><tbody>${rows}</tbody></table></div>`:'<p class="mut">Niente con questi filtri.</p>'}
  <div class="row">${L.length<s.data.totale?`<button class="btn" data-a="evxmore" data-u="${e_(user)}" data-e="${e_(ente||'')}">Mostra altri 300</button>`:''}<button class="btn" data-a="evxcsv" data-u="${e_(user)}" data-e="${e_(ente||'')}"${L.length?'':' disabled'}>⬇️ Esporta (CSV)</button></div></div>`;
}
async function carica(user,ente,piu){
 const k=(ente||'*')+':'+user,st=ST(),s=st[k]||(st[k]={});
 const p={...(s.f||{}),limite:300};if(ente)p.ente=ente;
 if(piu&&s.data?.eventi?.length)p.dopo=s.data.eventi.at(-1).quando;else s.data=null;
 s.err='';H.render();
 const {data,error}=await H.V.sb.rpc('dextera_eventi_persona',{p_user:user,p});
 if(error){s.err=errT(error);H.render();return;}
 s.data=piu&&s.data?{...data,eventi:[...s.data.eventi,...(data.eventi||[])]}:data;H.render();
}
function csv(user,ente){
 const s=ST()[(ente||'*')+':'+user];if(!s?.data)return;
 const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
 const cols=['quando','sessione','verbo','attivita','oggetto','ente','galassia','corso','satellite','passo'];
 const rows=[[...cols,'risposta','testo','opzioni','giusta','ms','risultato','contesto'].map(q).join(';'),
  ...s.data.eventi.map(x=>{const r=x.risultato||{};return [...cols.map(c=>x[c]),r.risposta,r.testo,Array.isArray(r.opzioni)?r.opzioni.join('|'):'',r.giusta,r.ms,JSON.stringify(r),JSON.stringify(x.contesto||{})].map(q).join(';');})];
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'}));a.download=`risposte-${user.slice(0,8)}.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
export async function eventiClick(a,b){
 const user=b.dataset.u,ente=b.dataset.e||null,k=(ente||'*')+':'+user;
 if(a==='evxload'){const s=ST()[k]||(ST()[k]={});
  if(b.dataset.f){const v=id=>document.getElementById(id)?.value?.trim()||'';s.f={attivita:v('evxatt'),galassia:v('evxgal'),prova:v('evxprova')};for(const x of Object.keys(s.f))if(!s.f[x])delete s.f[x];}
  await carica(user,ente,false);return true;}
 if(a==='evxmore'){await carica(user,ente,true);return true;}
 if(a==='evxcsv'){csv(user,ente);return true;}
 return false;
}
/* ---------- statistiche per quesito (cruscotto dell'ente) ---------- */
export async function loadStat(ente,galassia){
 const st=ST(),k='stat:'+(ente||'*');st[k]={data:null};
 const {data,error}=await H.V.sb.rpc('dextera_eventi_statistiche',{p_ente:ente,p_galassia:galassia||null,p_giorni:365});
 st[k]=error?{err:missing(error)?'':H.errText(error)}:{data};H.render();
}
export function statHtml(ente,nomeQ){
 const s=ST()['stat:'+(ente||'*')];
 if(!s||(!s.data&&s.err===undefined))return '';
 if(s.err!==undefined&&!s.data)return s.err?`<div class="box"><h3>Risposte per domanda</h3><p class="msg err">${e_(s.err)}</p></div>`:'';
 const Q=(s.data.quesiti||[]).slice(0,40);
 const row=x=>{const op=Object.entries(x.per_opzione||{}).sort((a,b)=>b[1]-a[1]).map(([o,n])=>`${o==='0'?'<b>':''}${e_(o)}: ${H.N(n)}${o==='0'?' ✓</b>':''}`).join(' · ');
  return `<tr><th scope="row"><small>${e_(nomeQ?nomeQ(x.oggetto):x.oggetto)}</small></th><td class="n">${H.N(x.persone)}</td><td class="n">${Math.round(100*x.giuste/Math.max(1,x.risposte))}%</td><td class="n">${H.N(x.bianche)}</td><td class="n">${sec(x.ms_mediano)}</td><td><small>${op}</small></td></tr>`;};
 return `<div class="box"><h3>Risposte per domanda</h3><p class="small mut">Dal registro delle risposte, ultimo anno, solo le domande risposte da almeno ${s.data.minimo_persone} persone (anche dati già anonimi). Per ogni opzione quante volte è stata scelta: 0 è la risposta giusta. Prima le domande con meno risposte giuste.</p>
  ${Q.length?`<div class="tw"><table><thead><tr><th scope="col">Domanda</th><th scope="col" class="n">Persone</th><th scope="col" class="n">Giuste</th><th scope="col" class="n">In bianco</th><th scope="col" class="n">Tempo mediano</th><th scope="col">Scelte per opzione</th></tr></thead><tbody>${Q.map(row).join('')}</tbody></table></div>`:'<p class="mut">Ancora nessuna domanda con almeno 5 persone.</p>'}</div>`;
}
