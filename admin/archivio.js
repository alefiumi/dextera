/* Archivio e cestino (v0.204.0, chiesti dall'autore il 16/12/2026; file SQL 20270122090000_dextera_archivio_cestino.sql).
   - Archivio: enti, classi, corsi (offerte), tipi di documento e casate archiviati. «Ripristina» li rimette in uso, «Sposta nel cestino»
     li manda a cancellare (solo se si possono cancellare: un corso con iscrizioni, un ente con ricevute, una casata con storico restano qui).
   - Cestino: ciò che si cancellerà davvero dopo N giorni (li sceglie il super amministratore). Ci finiscono anche i badge dell'ente e ciò
     che si elimina in Struttura. «Ripristina» (dal cestino una voce archiviata torna in archivio), «Elimina definitivamente» (amministratori).
   - Filtro per tipo e ricerca per nome. Sezione «🗄 Archivio e cestino» per gli amministratori; scheda «🗄 Archivio» dell'ente per il
     referente (solo casate e badge del suo ente).
   Le voci nel cestino spariscono dagli elenchi di Enti, Classi, Iscrizioni e Documenti (inCestino). */
let H=null;
export function initArchivio(h){H=h;}
const e_=s=>H.esc(s);
const SQL='supabase/migrations/20270122090000_dextera_archivio_cestino.sql';
const missing=e=>/PGRST202|Could not find the function|does not exist/i.test(((e&&e.code)||'')+' '+((e&&e.message)||''));
const err=e=>missing(e)?'Sul server manca il file '+SQL+': l\'autore deve applicarlo dallo SQL Editor (dopo aver pubblicato l\'app 0.204.0).'
 :/dextera_cestino_blocco/.test(e?.hint||'')?(e.message||'Non si può cancellare: resta in archivio.')
 :/dextera_cestino_occupato/.test(e?.hint||'')?'C\'è già una voce con lo stesso codice: rinominala o cancellala, poi ripristina.'
 :/dextera_cestino_ente/.test(e?.hint||'')?'L\'ente di questa voce non c\'è più: non si può ripristinare.'
 :/dextera_cestino_giorni/.test(e?.hint||'')?'Scegli da 1 a 365 giorni.':H.errText(e);
export const TIPI={ente:'🏢 Enti',classe:'🏫 Classi',offerta:'🎓 Corsi (Iscrizioni)',doc_tipo:'📄 Tipi di documento',casata:'🏠 Casate',
 badge_ente:'🏅 Badge dell\'ente',struttura:'🧭 Struttura (galassie, corsi, pianeti, satelliti)'};
const TIPO1={ente:'Ente',classe:'Classe',offerta:'Corso',doc_tipo:'Tipo di documento',casata:'Casata',badge_ente:'Badge dell\'ente',struttura:'Struttura'};
// stato per vista: 'tutto' (sezione) o l'id dell'ente (scheda dell'ente)
const A=k=>{const s=H.V.arc||(H.V.arc={});return s[k]||(s[k]={data:null,err:'',vista:'archivio',tipo:'',q:''});};
const kOf=ente=>ente||'tutto';

/* ---------- voci nel cestino (per togliere quelle voci dagli altri elenchi) ---------- */
let CEST=new Set();
export const inCestino=(tipo,id)=>CEST.has(tipo+':'+id);
const segna=d=>{CEST=new Set(((d&&d.voci)||[]).filter(v=>v.stato==='cestino').map(v=>v.tipo+':'+v.id));};
export async function loadCestino(){
 const {data,error}=await H.V.sb.rpc('dextera_archivio',{p_ente:null});
 if(!error&&data){segna(data);A('tutto').data=data;}
}

export async function loadArchivio(ente=null){
 const s=A(kOf(ente));s.err='';if(!s.data)H.render();
 const {data,error}=await H.V.sb.rpc('dextera_archivio',{p_ente:ente});
 if(error){s.err=err(error);s.data=s.data||{voci:[]};s.missing=missing(error);}else{s.data=data;s.missing=false;if(!ente)segna(data);}
 H.render();
}

const dove=v=>{
 const P=H.V.percorsi||{},d=v.dove;if(!d)return '';
 if(v.tipo==='casata')return d==='app'?'Casate grandi':d==='base'?'Percorso completo':d.startsWith('ente-')?'ente '+d.slice(5):(P[d]||d);
 if(v.tipo==='classe')return P[d]||d;
 if(v.tipo==='offerta'||v.tipo==='badge_ente')return 'ente '+d;
 return d;
};

export function archivioHtml(ente=null){
 const V=H.V,s=A(kOf(ente)),d=s.data,esc=e_,id=ente?'arc-'+ente:'arc';
 const tit=ente?'🗄 Archivio e cestino dell\'ente':'🗄 Archivio e cestino';
 if(!d)return `<div class="box"><h2>${tit}</h2><p class="mut">Carico…</p></div>`;
 if(s.missing)return `<div class="box"><h2>${tit}</h2><p class="msg err">${esc(s.err)}</p></div>`;
 const voci=d.voci||[],nA=voci.filter(v=>v.stato==='archivio').length,nC=voci.length-nA,g=d.giorni||30;
 const q=s.q.trim().toLowerCase();
 const L=voci.filter(v=>v.stato===s.vista&&(!s.tipo||v.tipo===s.tipo)&&(!q||(v.nome||'').toLowerCase().includes(q)))
  .sort((a,b)=>String(b.il||'').localeCompare(String(a.il||''))||(a.nome||'').localeCompare(b.nome||'','it'));
 const tipi=[...new Set(voci.filter(v=>v.stato===s.vista).map(v=>v.tipo))];
 const opzioni=Object.keys(TIPI).filter(t=>tipi.includes(t)||t===s.tipo);
 const pe=ente?` data-ente="${esc(ente)}"`:'';
 const riga=v=>{
  const bl=v.stato==='archivio'&&v.blocco;
  const info=v.stato==='cestino'
   ?`Nel cestino${v.il?' dal '+esc(H.day(v.il)):''}${v.da?' (da '+esc(v.da)+')':''}${v.scade_il?' · si cancella il <b>'+esc(H.day(v.scade_il))+'</b>':''}`
   :(v.tipo==='casata'&&v.il?'Archiviata il '+esc(H.day(v.il)):'Archiviato');
  const btn=v.stato==='archivio'
   ?`<button type="button" class="btn" data-a="czrip" data-t="${esc(v.tipo)}" data-id="${esc(v.id)}"${pe}>↩︎ Ripristina</button>
     <button type="button" class="btn bad" data-a="czmetti" data-t="${esc(v.tipo)}" data-id="${esc(v.id)}" data-n="${esc(v.nome)}"${pe}${bl?' disabled':''}>🗑 Sposta nel cestino</button>`
   :`<button type="button" class="btn" data-a="czcrip" data-t="${esc(v.tipo)}" data-id="${esc(v.id)}" data-n="${esc(v.nome)}"${pe}>↩︎ Ripristina</button>
     ${d.admin?`<button type="button" class="btn bad" data-a="czel" data-t="${esc(v.tipo)}" data-id="${esc(v.id)}" data-n="${esc(v.nome)}"${pe}>Elimina definitivamente</button>`:''}`;
  return `<li class="item"><p><b>${esc(v.nome||'(senza nome)')}</b> <span class="tag">${esc(TIPO1[v.tipo]||v.tipo)}</span>${dove(v)?' <span class="small mut">'+esc(dove(v))+'</span>':''}</p>
   <p class="small mut">${info}</p>${bl?`<p class="small">🔒 ${esc(v.blocco)}</p>`:''}<div class="row">${btn}</div></li>`;
 };
 return `<div class="box" aria-labelledby="${id}-t"><h2 id="${id}-t">${tit}</h2>
  <p class="small mut">${ente?'Casate e badge del tuo ente archiviati o eliminati.':'Ciò che è archiviato si rimette in uso o si sposta nel cestino.'} Il cestino si svuota da solo: ogni voce si cancella <b>${H.N(g)} ${g===1?'giorno':'giorni'}</b> dopo esserci entrata. Fino ad allora si ripristina.</p>
  ${s.err?`<p class="msg err">${esc(s.err)}</p>`:''}
  <div class="tabs" role="group" aria-label="Archivio o cestino"><button type="button" class="btn" data-a="czvista" data-v="archivio"${pe} aria-pressed="${s.vista==='archivio'}">🗄 Archivio (${H.N(nA)})</button><button type="button" class="btn" data-a="czvista" data-v="cestino"${pe} aria-pressed="${s.vista==='cestino'}">🗑 Cestino (${H.N(nC)})</button></div>
  <div class="row"><label class="f">Tipo<select id="${id}-fil" data-cz="tipo"${pe}><option value="">Tutti i tipi</option>${opzioni.map(t=>`<option value="${esc(t)}"${s.tipo===t?' selected':''}>${esc(TIPI[t])} (${voci.filter(v=>v.stato===s.vista&&v.tipo===t).length})</option>`).join('')}</select></label>
   <label class="f">Cerca per nome<input type="search" id="${id}-q" data-cz="q"${pe} value="${esc(s.q)}" maxlength="100" autocomplete="off"></label></div>
  ${L.length?`<ul class="mlist">${L.map(riga).join('')}</ul>`:`<p class="mut">${voci.some(v=>v.stato===s.vista)?'Nessuna voce con questo filtro.':s.vista==='archivio'?'L\'archivio è vuoto.':'Il cestino è vuoto.'}</p>`}
  ${!ente&&d.super?`<form id="czgiorni" class="row"><label class="f">Giorni nel cestino prima della cancellazione (da 1 a 365; solo il super amministratore)<input type="number" name="g" min="1" max="365" value="${g}" required></label><button class="btn">Salva</button></form>`:''}
 </div>`;
}

export async function archivioClick(a,b){
 const V=H.V,ente=b.dataset.ente||null,s=A(kOf(ente)),t=b.dataset.t,id=b.dataset.id,n=b.dataset.n||'';
 const fatto=(data,msg)=>{s.data=data;if(!ente)segna(data);else loadCestino();
  if(t==='struttura')V.sx=null;if(t==='badge_ente'&&V.sd)V.sd.bad=null; // si ricaricano aprendo Struttura o i badge dell'ente
  H.render();H.say(msg);};
 const call=async(fn,args,msg)=>{const {data,error}=await V.sb.rpc(fn,args);if(error){H.status(err(error),true);return;}fatto(data,msg);};
 switch(a){
  case 'czvista':s.vista=b.dataset.v;s.tipo='';H.render();document.querySelector(`[data-a=czvista][data-v="${b.dataset.v}"]`)?.focus();return true;
  case 'czrip':await call('dextera_archivio_ripristina',{p_tipo:t,p_id:id,p_ente:ente},'Di nuovo in uso.');return true;
  case 'czmetti':if(!confirm(`Spostare «${n}» nel cestino? Si cancella davvero tra ${s.data?.giorni||30} giorni; fino ad allora si ripristina.`))return true;
   await call('dextera_cestino_metti',{p_tipo:t,p_id:id,p_ente:ente},'Spostato nel cestino.');return true;
  case 'czcrip':{const dove=t==='badge_ente'?'torna tra i badge dell\'ente':t==='struttura'?'torna nella bozza di Struttura com\'era quando l\'hai eliminato (vale dopo «Pubblica»)':'torna in archivio';
   if(!confirm(`Ripristinare «${n}»? ${dove[0].toUpperCase()+dove.slice(1)}.`))return true;
   await call('dextera_cestino_ripristina',{p_tipo:t,p_id:id,p_ente:ente},'Ripristinato.');return true;}
  case 'czel':if(!confirm(`Eliminare definitivamente «${n}»? Non si può annullare.`))return true;
   await call('dextera_cestino_elimina',{p_tipo:t,p_id:id},'Eliminato definitivamente.');return true;
 }
 return false;
}
export function archivioChange(t){
 if(!t.dataset||!t.dataset.cz)return false;
 const s=A(kOf(t.dataset.ente||null));
 if(t.dataset.cz==='tipo'){s.tipo=t.value;H.render();document.getElementById(t.id)?.focus();return true;}
 return false;
}
export function archivioInput(t){
 if(!t.dataset||t.dataset.cz!=='q')return false;
 const s=A(kOf(t.dataset.ente||null));s.q=t.value;H.render();const i=document.getElementById(t.id);if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length);}return true;
}
export async function archivioSubmit(f){
 if(f.id!=='czgiorni')return false;
 const g=+f.g.value;const {data,error}=await H.V.sb.rpc('dextera_cestino_giorni_salva',{p_giorni:g});
 if(error){H.status(err(error),true);return true;}
 A('tutto').data=data;segna(data);H.render();H.say(`Il cestino ora tiene le voci ${g} ${g===1?'giorno':'giorni'}.`);return true;
}
// Struttura: copia della bozza dei nodi prima di eliminarli (se il server non ha ancora il file si elimina come prima)
export async function copiaStruttura(nome,cosa,chiavi){
 if(!chiavi.length)return true;
 const {error}=await H.V.sb.rpc('dextera_cestino_struttura',{p_nome:nome,p_dove:cosa,p_chiavi:chiavi});
 if(error&&!missing(error)){H.status(err(error),true);return false;}
 return true;
}
