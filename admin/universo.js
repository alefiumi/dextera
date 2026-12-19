/* 🌌 Universo (v0.193.0, scelta dell'autore del 16/12/2026, docs/universo.md sezione 7): che cosa si offre e a chi, in un posto solo.
   - 🪐 Dextera, l'app madre: le galassie del catalogo con a chi si offrono (nascosta, riservata, solo enti, vetrina) e quali enti le hanno.
     Queste scelte stanno nella bozza della struttura (admin/struttura.js, catalogoHtml) e valgono dopo «Pubblica».
   - 🏢 Enti: per ogni ente le galassie comprate, quelle gratuite e la vetrina (dati di 20270118090000_dextera_enti_vetrina.sql); le scelte
     si fanno nella scheda dell'ente (🏢 Enti), che si apre da qui. Valgono subito.
   Struttura (🧭) resta il laboratorio: si creano galassie, sistemi, pianeti, satelliti e attività. Solo per gli amministratori. */
import {loadStruttura,sxPronta,sxErr,bozzaCat,catEditHtml,catalogoHtml,galassie,galassiaCard} from './struttura.js';
import {loadOfferta,offertaDi,offertaHtml} from './offerta.js';
import {ngHtml} from './negozio.js'; // v0.270.0
import {ammassiSvg} from '../js/mappa-disegno.js';
import {wireMap,zoomBar,forgetMap} from '../js/mapnav.js';
let H=null; // {V, esc, render, status, say, go(tab), N}
export const initUniverso=h=>{H=h;};
const U=()=>H.V.uv||(H.V.uv={enti:null,err:'',vista:(()=>{try{return localStorage.getItem('dextera-universo-vista')||'elenco';}catch{return 'elenco';}})()});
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
 const b=bozzaCat(),mp=u.vista==='mappa';
 return `<div class="box" aria-labelledby="uv-t">${T}
  <div class="seg" role="group" aria-label="Come vedere l'universo"><button data-a="ugvis" data-v="elenco" aria-pressed="${!mp}">≡ Elenco</button><button data-a="ugvis" data-v="mappa" aria-pressed="${mp}">🌌 Mappa</button></div>
  <p class="small mut">Che cosa si offre e a chi: le galassie dell'app di Dextera e quelle di ogni ente. Le galassie si creano e si riempiono in 🧭 Struttura.</p>
  ${b.n?`<p><b>${b.n} ${b.n===1?'modifica':'modifiche'}</b> alle galassie di Dextera da pubblicare.${b.tot>b.n?` <span class="small mut">«Pubblica» porta anche le altre ${b.tot-b.n} modifiche della bozza di Struttura.</span>`:''}</p>
   ${b.err?'<p class="msg err">Nella bozza ci sono errori: correggili in 🧭 Struttura prima di pubblicare.</p>':''}
   <div class="row"><button class="btn acc" data-a="sxpub"${b.err?' disabled':''}>Pubblica…</button></div>`:'<p class="small">Le galassie di Dextera sono come nella versione pubblicata.</p>'}</div>
 ${catEditHtml()}
 ${mp?mappaHtml():`<div class="box" aria-labelledby="uvd-t"><h2 id="uvd-t">🪐 Dextera · app madre</h2>
  <p class="small mut">Chi apre Dextera (alefiumi.github.io/dextera) vede nel pannello delle galassie quelle visibili a tutti, quelle riservate se ne fa parte, e la vetrina. Valgono dopo «Pubblica».</p>
  ${ngHtml('dextera')}
  ${catalogoHtml({enti:entiPer(),dex:!!V.super,senza:x=>!!x.ente,dai:(u.enti||[]).length>0,extra:x=>u.dai===x.id?daiHtml(x):''})}
  ${galassie().some(x=>x.ente)?`<p class="small mut">Le galassie degli enti (${galassie().filter(x=>x.ente).map(x=>esc(x.nome)).join(', ')}) sono nei riquadri dei loro enti, qui sotto; «In Dextera…» decide se e come si offrono anche nell'app madre.</p>`:''}</div>
 <div class="box" aria-labelledby="uve-t"><h2 id="uve-t">🏢 Enti</h2>
  <p class="small mut">Sotto, un riquadro per ente con le galassie che offre: sul suo dominio e a chi ne fa parte si vedono le comprate e le gratuite, più la sua vetrina. Le scelte valgono subito.${(u.enti||[]).length?' Enti: '+u.enti.map(e=>`<a href="#uve-${esc(e.id)}">${esc(e.nome)}</a>`).join(', ')+'.':''}</p>
  ${u.err?`<p class="msg err">${esc(u.err)}</p>`:''}${u.senzaOfferta?'<p class="msg">Sul server manca il file 20270119090000_dextera_enti_offerta.sql: il menu «A chi si offre» delle galassie degli enti arriva dopo averlo applicato.</p>':''}${u.senzaVista?'<p class="msg">Sul server manca il file 20270118090000_dextera_enti_vetrina.sql: si vedono solo le galassie comprate.</p>':''}
  <div class="row"><button class="btn" data-a="ugnew">＋ Nuovo ente</button></div>
  ${(u.enti||[]).length?'':'<p class="mut">Nessun ente.</p>'}</div>
 ${(u.enti||[]).map(enteBox).join('')}`}`;
}
/* ---------- U3 (v0.260.0): l'universo ad ammassi ----------
   Un ammasso per Dextera (le galassie del catalogo che non sono di un ente) e uno per ogni ente non archiviato (le sue galassie, più
   quelle di Dextera che offre: comprate, gratuite, aggiunte). Toccando una galassia il pannello dice a chi si offre e quali enti la
   usano, con «🪄 Apri nell'editor delle galassie»; toccando il nome di un ammasso, i dati dell'ente. Le scelte restano quelle dell'elenco. */
function ammassi(){
 const u=U(),cat=galassie(),dx={id:'dextera',nome:'Dextera',ic:'🪐',galassie:[]};
 const segni=x=>[x.riservato?'🔒':'',x.vetrina?'🛍':'',x.modello?'📐':'',x.solo_enti?'🏢':''].join('');
 const tagDx=x=>[x.modello?'modello per gli enti':x.nascosto?'nascosta':'visibile',x.riservato?'riservata':'',x.solo_enti?'solo negli enti':'',x.vetrina?'in vetrina':''].filter(Boolean).join(', ');
 for(const x of cat)if(!x.ente)dx.galassie.push({id:x.id,nome:x.nome,nascosta:!!x.nascosto,segni:segni(x),etichetta:tagDx(x)});
 const M=entiPer(),L=[dx];
 for(const e of u.enti||[]){if(e.archiviato)continue;
  const ids=new Set(cat.filter(x=>x.ente===e.id).map(x=>x.id));for(const [g,l] of Object.entries(M))if(l.some(z=>z.id===e.id))ids.add(g);
  L.push({id:'e:'+e.id,nome:e.nome,ic:'🏢',ente:e.id,galassie:[...ids].map(g=>{const x=cat.find(c=>c.id===g),come=(M[g]||[]).find(z=>z.id===e.id)?.come||'sua';
   return {id:g,nome:x?.nome||gn(g),nascosta:/nascosta/.test(come),tratteggio:x&&!x.ente,segni:/vetrina/.test(come)?'🛍':'',etichetta:come};})});}
 return L;
}
function mappaHtml(){
 const esc=H.esc,u=U(),A=ammassi(),asp=matchMedia('(min-width:1100px)').matches?.9:matchMedia('(min-width:600px)').matches?1.1:.62;
 return `<div class="box" aria-labelledby="uvm-t"><h2 id="uvm-t">🌌 Mappa dell'universo</h2>
  <p class="small mut">Un ammasso per Dextera e uno per ogni ente, con dentro le sue galassie. Bordo tratteggiato = galassia di Dextera offerta dall'ente; più chiara = nascosta; 🔒 riservata, 🛍 in vetrina, 📐 modello per gli enti, 🏢 solo negli enti. Tocca una galassia o il nome di un ammasso.</p>
  ${u.err?`<p class="msg err">${esc(u.err)}</p>`:''}
  <div class="edcols"><div class="mapw edmap uvw">${ammassiSvg(A,{sel:u.msel||'',asp})}<div class="mapbar"><p class="maph" aria-hidden="true">Trascina per spostarti, pizzica o usa + − per lo zoom.</p>${zoomBar()}</div></div>
  ${pannelloUni(A)}</div></div>`;
}
function pannelloUni(A){
 const esc=H.esc,u=U(),sel=u.msel||'';
 if(!sel)return `<div class="box edpan" aria-labelledby="uvp-t"><h3 id="uvp-t" tabindex="-1">Dettaglio</h3><p class="mut">Tocca una galassia o il nome di un ammasso: qui vedi a chi si offre e lo apri nell'editor.</p></div>`;
 // id: 'a:<ammasso>' o 'g:<ammasso>:<galassia>'; l'ammasso è 'dextera' o 'e:<ente>'
 const k=sel[0],rest=sel.slice(2),am=k==='a'?rest:rest.startsWith('e:')?rest.split(':').slice(0,2).join(':'):rest.split(':')[0],g=k==='g'?rest.slice(am.length+1):'';
 const a=A.find(x=>x.id===am);if(!a){u.msel='';return pannelloUni(A);}
 const e=a.ente?(u.enti||[]).find(x=>x.id===a.ente):null;
 if(k==='a')return `<div class="box edpan" aria-labelledby="uvp-t"><p class="edk">Ammasso</p><h3 id="uvp-t" tabindex="-1">${esc((a.ic||'')+' '+a.nome)}</h3>
  <dl class="eddl"><dt>Galassie</dt><dd>${a.galassie.length}</dd>${e?`<dt>Id</dt><dd><code>${esc(e.id)}</code></dd>${e.dominio?`<dt>Dominio</dt><dd><code>${esc(e.dominio)}</code></dd>`:''}${e.usati!=null?`<dt>Posti</dt><dd>${H.N(e.usati)}${e.posti?' / '+H.N(e.posti):''}</dd>`:''}`:''}</dl>
  ${a.galassie.length?`<section class="edbl"><h4>Galassie</h4><ul class="edfigli">${a.galassie.map(x=>`<li><button type="button" class="edfig" data-a="ugmsel" data-id="g:${esc(a.id)}:${esc(x.id)}"><span class="edbi" aria-hidden="true">🌀</span><span class="edbt"><b>${esc(x.nome)}</b><span class="small mut">${esc(x.etichetta||'')}</span></span><span class="edgo" aria-hidden="true">›</span></button></li>`).join('')}</ul></section>`:''}
  <div class="edgrp"><div class="edgb">${e?`<button class="btn" data-a="ugente" data-id="${esc(e.id)}">Scheda dell'ente →</button><button class="btn" data-a="ugvista" data-id="${esc(e.id)}">🌐 A chi si offre →</button>`:`<button class="btn" data-a="ugmnew">＋ Galassia nuova in Struttura</button>`}</div></div></div>`;
 const x=galassie().find(c=>c.id===g),usi=(entiPer()[g]||[]);
 return `<div class="box edpan" aria-labelledby="uvp-t"><p class="edk">Galassia <span class="small mut">(percorso)</span></p><h3 id="uvp-t" tabindex="-1">${esc(x?.nome||gn(g))}</h3>
  <dl class="eddl"><dt>Id</dt><dd><code>${esc(g)}</code></dd><dt>Di chi è</dt><dd>${x?.ente?esc('Dell\'ente '+((u.enti||[]).find(z=>z.id===x.ente)?.nome||x.ente)):'Di Dextera'}</dd>
   ${x&&!x.ente?`<dt>In Dextera</dt><dd>${esc([x.modello?'modello per gli enti':x.nascosto?'nascosta':'visibile a tutti',x.riservato?'riservata':'',x.solo_enti?'solo negli enti':'',x.vetrina?'in vetrina':''].filter(Boolean).join(', '))}</dd>`:''}
   ${e?`<dt>In ${esc(e.nome)}</dt><dd>${esc(a.galassie.find(z=>z.id===g)?.etichetta||'')}</dd>`:''}
   <dt>Enti che la usano</dt><dd>${usi.length?`<ul>${usi.map(z=>`<li>${esc(z.nome)} <span class="small mut">· ${esc(z.come)}</span></li>`).join('')}</ul>`:'nessuno'}</dd></dl>
  <div class="edgrp"><p class="edgl">Apri</p><div class="edgb"><button class="btn acc" data-a="ugmed" data-id="${esc(g)}">🪄 Apri nell'editor delle galassie</button><button class="btn" data-a="ugstr" data-id="${esc(g)}">🧭 Contenuti in Struttura</button></div></div>
  <div class="edgrp"><p class="edgl">A chi si offre</p><div class="edgb">${x&&!x.ente||x?.ente?`<button class="btn" data-a="sxcedit" data-dove="uni" data-id="${esc(g)}">${x?.ente?'In Dextera…':'A chi si offre in Dextera…'}</button>`:''}${e?`<button class="btn" data-a="ugvista" data-id="${esc(e.id)}">🌐 In ${esc(e.nome)} →</button>`:''}</div></div></div>`;
}
export function universoDopo(){
 const m=document.querySelector('.uvw .map');if(!m)return;
 // v0.262.0: continuando a ingrandire su una galassia si entra nell'editor delle galassie, e lì si scende fino al passo
 wireMap(m,'uv:'+(matchMedia('(min-width:900px)').matches?'l':'s'),null,{maxz:4,deeper:a=>{const id=(a.dataset.id||'').split(':').slice(2).join(':');if(id)universoClick('ugmed',{dataset:{id},closest:()=>null});}});
 m.closest('.mapw')?.classList.toggle('fit',m.viewBox.baseVal.height<=m.getBoundingClientRect().height+1);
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
 if(a==='ugvis'){U().vista=b.dataset.v;try{localStorage.setItem('dextera-universo-vista',U().vista);}catch{}H.render();document.querySelector(`[data-a=ugvis][data-v=${U().vista}]`)?.focus();return;}
 if(a==='ugmsel'){U().msel=id;H.render();setTimeout(()=>document.getElementById('uvp-t')?.focus(),0);return;}
 if(a==='ugmed'){const e=V.ed||(V.ed={gal:'',lvl:'galassia',c:'',p:'',s:'',mode:'mappa',sel:''});Object.assign(e,{gal:id,lvl:'galassia',c:'',p:'',s:'',sel:''});await H.go('ed',L);return;}
 if(a==='ugmapda'){const u=U(),x=galassie().find(c=>c.id===id);u.vista='mappa';u.msel=id?`g:${x?.ente?'e:'+x.ente:'dextera'}:${id}`:'';await H.go('uni',L);setTimeout(()=>document.getElementById('uvp-t')?.focus(),50);return;}
 if(a==='ugmnew'){if(V.sx&&!V.sx.err){V.sx.sel='uni';V.sx.edit=null;}await H.go('str',{...L,dove:'#pan .tabs'});return;}
}
