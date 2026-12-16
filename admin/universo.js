/* 🌌 Universo (v0.193.0, scelta dell'autore del 16/12/2026, docs/universo.md sezione 7): che cosa si offre e a chi, in un posto solo.
   - 🪐 Dextera, l'app madre: le galassie del catalogo con a chi si offrono (nascosta, riservata, solo enti, vetrina) e quali enti le hanno.
     Queste scelte stanno nella bozza della struttura (admin/struttura.js, catalogoHtml) e valgono dopo «Pubblica».
   - 🏢 Enti: per ogni ente le galassie comprate, quelle gratuite e la vetrina (dati di 20270118090000_dextera_enti_vetrina.sql); le scelte
     si fanno nella scheda dell'ente (🏢 Enti), che si apre da qui. Valgono subito.
   Struttura (🧭) resta il laboratorio: si creano galassie, sistemi, pianeti, satelliti e attività. Solo per gli amministratori. */
import {loadStruttura,sxPronta,sxErr,bozzaCat,catEditHtml,catalogoHtml,galassie,galassiaCard} from './struttura.js';
import {loadOfferta,offertaDi,offertaHtml} from './offerta.js';
let H=null; // {V, esc, render, status, say, go(tab), N}
export const initUniverso=h=>{H=h;};
const U=()=>H.V.uv||(H.V.uv={enti:null,err:''});
const missing=e=>/PGRST202|Could not find the function|schema cache/i.test(((e&&e.message)||'')+' '+((e&&e.code)||''));

export async function loadUniverso(){
 const V=H.V,u=U();
 const st=V.sx&&!V.sx.err?Promise.resolve():loadStruttura();
 const {data,error}=await V.sb.rpc('dextera_admin_enti');
 if(error){u.enti=[];u.err=missing(error)?'Sul server mancano gli enti (file 20270104090000_dextera_enti.sql).':H.errText?.(error)||'Errore';}
 else{
  const L=data?.enti||[];
  // v0.195.0: offerta di ogni ente (20270119090000); senza quel file, galassie gratuite e vetrina della v0.192.0
  const of=await Promise.all(L.map(e=>loadOfferta(e.id)));
  const vs=await Promise.all(L.map((e,i)=>of[i].missing?V.sb.rpc('dextera_admin_ente_vista',{p_ente:e.id}):Promise.resolve({data:null,error:null})));
  u.err='';u.senzaVista=vs.some(r=>r.error&&missing(r.error));u.senzaOfferta=of.some(x=>x.missing);
  u.enti=L.map((e,i)=>({...e,vista:vs[i].error?null:(vs[i].data||{})}));
 }
 await st;
 if(V.tab==='uni')H.render();
}

// per ogni galassia: gli enti che la hanno e come
function entiPer(){
 const M={};
 for(const e of U().enti||[]){
  if(e.archiviato)continue;
  const O=offertaDi(e.id)?.offerta;
  if(O){for(const [g,x] of Object.entries(O))(M[g]||(M[g]=[])).push({id:e.id,nome:e.nome,come:(galassie().find(c=>c.id===g)?.ente===e.id?'sua':x.comprata?'comprata':'aggiunta')+(x.nascosto?', nascosta':x.riservato?', ai membri':', a tutti')+(x.vetrina&&x.riservato&&!x.nascosto?', in vetrina':'')});continue;}
  const v=e.vista||{},vt=v.vetrina?new Set(v.vetrina_percorsi||[]):new Set(),add=(g,c)=>(M[g]||(M[g]=[])).push({id:e.id,nome:e.nome,come:c});
  for(const g of e.percorsi||[])add(g,'comprata'+(vt.has(g)?', in vetrina':''));
  for(const g of v.gratis||[])if(!(e.percorsi||[]).includes(g))add(g,'gratuita'+(v.gratis_ospiti===false?', con account':''));
 }
 return M;
}
const gn=id=>galassie().find(x=>x.id===id)?.nome||H.V.percorsi?.[id]||id;

// v0.194.0 (chiesto dall'autore): ogni ente ha il suo riquadro con le galassie che offre, come l'app madre
function enteBox(e){
 if(offertaDi(e.id)&&!offertaDi(e.id).missing)return enteBoxOfferta(e);
 const esc=H.esc,v=e.vista,tag=(t,c='')=>`<span class="tag ${c}">${t}</span>`,comp=e.percorsi||[];
 const vt=v&&v.vetrina?new Set(v.vetrina_percorsi||[]):new Set(),gr=new Set(v?.gratis||[]),ospGr=v?.gratis_ospiti!==false;
 const ids=[...new Set([...comp,...gr])];
 const card=g=>{const c=comp.includes(g),f=gr.has(g),x=galassie().find(y=>y.id===g);
  const tags=[c?tag('🏢 Comprata','aperta'):'',f?tag('🎁 Gratuita','risolta'):'',vt.has(g)?tag('🛍 In vetrina','risolta'):'',x?.riservato?tag('🔒 Riservata in Dextera','aperta'):'',!x?tag('Non più nel catalogo','scartata'):''];
  const chi=[c?'ai membri dell\'ente (e a referenti e collaboratori)':'',f?(ospGr?'sul dominio dell\'ente a tutti, anche senza account':'sul dominio dell\'ente a chi ha l\'account')+'; a chi è nell\'ente anche in Dextera':''].filter(Boolean).join('; ');
  const vet=vt.has(g)?('a chi non la apre, con il lucchetto'+(v.vetrina_ospiti?' (anche senza account)':' (solo con account)')):'no';
  return galassiaCard(g,tags,[['Si apre',esc(chi)],['Vetrina',esc(vet)]],
   `<button class="btn" data-a="ugvista" data-id="${esc(e.id)}">🌐 Cosa si vede…</button><button class="btn" data-a="ugbadge" data-id="${esc(e.id)}" data-v="${esc(g)}">🏅 Badge dell'ente →</button><button class="btn" data-a="ugstr" data-id="${esc(g)}">🧭 Contenuti in Struttura →</button>`);};
 const ospiti=!v?'':v.gratis_ospiti===false?'Senza account non si vede nessuna galassia.':gr.size?'Senza account si vedono le gratuite.':'Senza account: solo l\'invito ad accedere.';
 return `<div class="box" data-ente="${esc(e.id)}" aria-labelledby="uve-${esc(e.id)}"><h2 id="uve-${esc(e.id)}">🏢 ${esc(e.nome)}</h2>
  <p class="small mut">${esc(e.id)}${e.dominio?' · <code>'+esc(e.dominio)+'</code>':''}${e.usati!=null?' · '+H.N(e.usati)+(e.posti?' / '+H.N(e.posti):'')+' posti':''}${v?' · '+esc(ospiti):''}</p>
  ${e.archiviato?'<p class="msg err">Archiviato: il codice non vale e le sue galassie non si offrono.</p>':e.valido===false?'<p class="msg err">Contratto non attivo oggi: le galassie comprate non si offrono ai membri.</p>':''}
  ${v&&v.vetrina&&!(v.vetrina_percorsi||[]).length?'<p class="msg">Vetrina accesa senza galassie scelte.</p>':''}
  ${ids.length?`<ul class="ugals">${ids.map(card).join('')}</ul>`:'<p class="mut">Nessuna galassia: scegline in «Modifica» (comprate) o in «Cosa si vede» (gratuite).</p>'}
  <div class="row"><button class="btn" data-a="ugvista" data-id="${esc(e.id)}">🌐 Cosa si vede…</button><button class="btn" data-a="ugente" data-id="${esc(e.id)}">Scheda dell'ente →</button>
   ${H.V.super?`<button class="btn" data-a="ugdex" data-v="e:${esc(e.id)}">🪐 Battute di DEX →</button>`:''}</div></div>`;
}

function enteBoxOfferta(e){
 const esc=H.esc,mie=galassie().filter(x=>x.ente===e.id);
 return `<div class="box" data-ente="${esc(e.id)}" aria-labelledby="uve-${esc(e.id)}"><h2 id="uve-${esc(e.id)}">🏢 ${esc(e.nome)}</h2>
  <p class="small mut">${esc(e.id)}${e.dominio?' · <code>'+esc(e.dominio)+'</code>':''}${e.usati!=null?' · '+H.N(e.usati)+(e.posti?' / '+H.N(e.posti):'')+' posti':''}${mie.length?' · galassie sue: '+mie.map(x=>esc(x.nome)).join(', '):''}</p>
  ${e.archiviato?'<p class="msg err">Archiviato: il codice non vale e le sue galassie non si offrono.</p>':e.valido===false?'<p class="msg err">Contratto non attivo oggi: le galassie comprate non si offrono ai membri.</p>':''}
  ${offertaHtml(e.id,{puo:true,dove:'uni'})}
  <div class="row"><button class="btn" data-a="ugente" data-id="${esc(e.id)}">Scheda dell'ente →</button>
   ${H.V.super?`<button class="btn" data-a="ugdex" data-v="e:${esc(e.id)}">🪐 Battute di DEX →</button>`:''}</div></div>`;
}
/* v0.198.0: «Dai agli enti…»: la stessa galassia di Dextera a più enti in un colpo (diventa comprata da ognuno: i membri la aprono; a chi si
   offre nell'ente si sceglie nel suo riquadro). Prezzo e «Acquista» arrivano con le galassie a pagamento (rilascio B). */
function daiHtml(x){
 const esc=H.esc,L=(U().enti||[]).filter(e=>!e.archiviato);
 return `<form class="box inset" id="ugdaif" data-g="${esc(x.id)}" aria-labelledby="ugdai-t"><h3 id="ugdai-t" tabindex="-1">Dai «${esc(x.nome)}» agli enti</h3>
  <p class="small mut">Spunta gli enti che la comprano: per loro diventa una galassia comprata, che i loro membri aprono. Togliendo la spunta l'ente non la ha più (i progressi restano).
   A chi si offre nell'ente (riservata, vetrina, posizione) si sceglie poi nel suo riquadro. Il prezzo e «Acquista» arriveranno con le galassie a pagamento.</p>
  <fieldset class="f"><legend>Enti</legend>${L.map(e=>`<label class="ck"><input type="checkbox" name="e" value="${esc(e.id)}"${(e.percorsi||[]).includes(x.id)?' checked':''}> ${esc(e.nome)} <span class="small mut">${esc(e.id)}</span></label>`).join('')||'<p class="mut">Nessun ente.</p>'}</fieldset>
  <div class="row"><button class="btn acc">Salva</button><button type="button" class="btn" data-a="ugdaichiudi">Annulla</button></div></form>`;
}
export async function universoSubmit(f){
 if(f.id!=='ugdaif')return false;
 const V=H.V,g=f.dataset.g,on=new Set([...f.querySelectorAll('[name=e]:checked')].map(i=>i.value));
 const cambia=(U().enti||[]).filter(e=>!e.archiviato&&on.has(e.id)!==(e.percorsi||[]).includes(g));
 if(!cambia.length){U().dai=null;H.render();H.say('Niente da cambiare.');return true;}
 H.say('Salvo…');let n=0;
 for(const e of cambia){
  const sc=await V.sb.rpc('dextera_ente_scheda',{p_ente:e.id});if(sc.error){H.status(e.nome+': '+H.errText(sc.error),true);break;}
  const d=sc.data,P=new Set(d.percorsi||[]);if(on.has(e.id))P.add(g);else P.delete(g);
  const r=await V.sb.rpc('dextera_admin_ente_salva',{p:{id:e.id,nome:d.nome,posti:d.posti??null,dal:d.dal||null,al:d.al||null,nota:d.nota||null,archiviato:!!d.archiviato,percorsi:[...P],nuovo:false}});
  if(r.error){H.status(e.nome+': '+H.errText(r.error),true);break;}n++;
 }
 U().dai=null;await loadUniverso();H.render();
 if(n===cambia.length)H.say(`Fatto: ${cambia.map(e=>(on.has(e.id)?'data a ':'tolta a ')+e.nome).join(', ')}. Vale subito.`);
 document.querySelector(`[data-gal="${CSS.escape(g)}"] [data-a=ugdai]`)?.focus();
 return true;
}
export function universoHtml(){
 const V=H.V,u=U(),esc=H.esc;
 const T='<h2 id="uv-t">🌌 Universo</h2>';
 if(V.sx?.err)return `<div class="box">${T}<p class="msg err">${esc(sxErr())}</p></div>`;
 if(!sxPronta()||u.enti==null)return `<div class="box">${T}<p class="mut">Carico…</p></div>`;
 const b=bozzaCat();
 return `<div class="box" aria-labelledby="uv-t">${T}
  <p class="small mut">Che cosa si offre e a chi: le galassie dell'app di Dextera e quelle di ogni ente. Le galassie si creano e si riempiono in 🧭 Struttura.</p>
  ${b.n?`<p><b>${b.n} ${b.n===1?'modifica':'modifiche'}</b> alle galassie di Dextera da pubblicare.${b.tot>b.n?` <span class="small mut">«Pubblica» porta anche le altre ${b.tot-b.n} modifiche della bozza di Struttura.</span>`:''}</p>
   ${b.err?'<p class="msg err">Nella bozza ci sono errori: correggili in 🧭 Struttura prima di pubblicare.</p>':''}
   <div class="row"><button class="btn acc" data-a="sxpub"${b.err?' disabled':''}>Pubblica…</button></div>`:'<p class="small">Le galassie di Dextera sono come nella versione pubblicata.</p>'}</div>
 ${catEditHtml()}
 <div class="box" aria-labelledby="uvd-t"><h2 id="uvd-t">🪐 Dextera · app madre</h2>
  <p class="small mut">Chi apre Dextera (alefiumi.github.io/dextera) vede in «Cosa studi?» le galassie visibili a tutti, quelle riservate se ne fa parte, e la vetrina. Valgono dopo «Pubblica».</p>
  ${catalogoHtml({enti:entiPer(),dex:!!V.super,senza:x=>!!x.ente,dai:(u.enti||[]).length>0,extra:x=>u.dai===x.id?daiHtml(x):''})}
  ${galassie().some(x=>x.ente)?`<p class="small mut">Le galassie degli enti (${galassie().filter(x=>x.ente).map(x=>esc(x.nome)).join(', ')}) sono nei riquadri dei loro enti, qui sotto; «In Dextera…» decide se e come si offrono anche nell'app madre.</p>`:''}</div>
 <div class="box" aria-labelledby="uve-t"><h2 id="uve-t">🏢 Enti</h2>
  <p class="small mut">Sotto, un riquadro per ente con le galassie che offre: sul suo dominio e a chi ne fa parte si vedono le comprate e le gratuite, più la sua vetrina. Le scelte valgono subito.${(u.enti||[]).length?' Enti: '+u.enti.map(e=>`<a href="#uve-${esc(e.id)}">${esc(e.nome)}</a>`).join(', ')+'.':''}</p>
  ${u.err?`<p class="msg err">${esc(u.err)}</p>`:''}${u.senzaOfferta?'<p class="msg">Sul server manca il file 20270119090000_dextera_enti_offerta.sql: il menu «A chi si offre» delle galassie degli enti arriva dopo averlo applicato.</p>':''}${u.senzaVista?'<p class="msg">Sul server manca il file 20270118090000_dextera_enti_vetrina.sql: si vedono solo le galassie comprate.</p>':''}
  <div class="row"><button class="btn" data-a="ugnew">＋ Nuovo ente</button></div>
  ${(u.enti||[]).length?'':'<p class="mut">Nessun ente.</p>'}</div>
 ${(u.enti||[]).map(enteBox).join('')}`;
}

export async function universoClick(a,b){
 const V=H.V,id=b.dataset.id;
 // pulsante da cui si parte: «← Torna a Universo» ci rimette il focus (v0.194.0)
 // v0.197.0: con il riquadro in cui sta (lo stesso pulsante c'è in più riquadri: galassia di Dextera, riquadro dell'ente)
 const pre=['ente','gal','egal'].map(k=>{const x=b.closest(`[data-${k}]`);return x?`[data-${k}="${CSS.escape(x.dataset[k])}"] `:'';}).join('');
 const from=pre+`[data-a="${a}"]`+(id?`[data-id="${CSS.escape(id)}"]`:'')+(b.dataset.v?`[data-v="${CSS.escape(b.dataset.v)}"]`:''),L={link:true,from};
 if(a==='ugo'){const q=`[data-gal="${CSS.escape(id)}"],[data-egal="${CSS.escape(id)}"]`;await H.go('uni',{link:true,from:`[data-a=ugo][data-id="${CSS.escape(id)}"]`,dove:q});document.querySelector(q)?.querySelector('button')?.focus();return;}
 if(a==='ugente'||a==='ugvista'){await H.go('enti',{...L,ente:id,sub:a==='ugvista'?'vista':'gen'});return;}
 // v0.201.0: badge dell'ente filtrati sulla galassia
 if(a==='ugbadge'){V.sdFil=b.dataset.v||'';await H.go('enti',{...L,ente:id,sub:'badge'});return;}
 if(a==='ugnew'){await H.go('enti',{...L,nuovo:true});return;}
 if(a==='uggal'){if(V.sx&&!V.sx.err){V.sx.sel='uni';V.sx.edit=null;}const q=`[data-sgal="${CSS.escape(id)}"]`;await H.go('str',{...L,dove:q});document.querySelector(q)?.querySelector('button')?.focus();return;}
 if(a==='ugstr'){if(V.sx&&!V.sx.err){V.sx.sel=id;V.sx.edit=null;}await H.go('str',{...L,dove:'#pan .tabs'});return;}
 if(a==='ugdai'){U().dai=U().dai===id?null:id;H.render();document.getElementById('ugdai-t')?.focus();return;}
 if(a==='ugdaichiudi'){const g=U().dai;U().dai=null;H.render();document.querySelector(`[data-gal="${CSS.escape(g||'')}"] [data-a=ugdai]`)?.focus();return;}
 if(a==='ugdex'){await H.go('dex',{...L,scope:b.dataset.v});return;}
}
