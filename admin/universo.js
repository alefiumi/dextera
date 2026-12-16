/* 🌌 Universo (v0.193.0, scelta dell'autore del 16/12/2026, docs/universo.md sezione 7): che cosa si offre e a chi, in un posto solo.
   - 🪐 Dextera, l'app madre: le galassie del catalogo con a chi si offrono (nascosta, riservata, solo enti, vetrina) e quali enti le hanno.
     Queste scelte stanno nella bozza della struttura (admin/struttura.js, catalogoHtml) e valgono dopo «Pubblica».
   - 🏢 Enti: per ogni ente le galassie comprate, quelle gratuite e la vetrina (dati di 20270118090000_dextera_enti_vetrina.sql); le scelte
     si fanno nella scheda dell'ente (🏢 Enti), che si apre da qui. Valgono subito.
   Struttura (🧭) resta il laboratorio: si creano galassie, sistemi, pianeti, satelliti e attività. Solo per gli amministratori. */
import {loadStruttura,sxPronta,sxErr,bozzaCat,catEditHtml,catalogoHtml,galassie} from './struttura.js';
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
  // galassie gratuite e vetrina di ogni ente (senza il file della v0.192.0 restano solo le comprate)
  const vs=await Promise.all(L.map(e=>V.sb.rpc('dextera_admin_ente_vista',{p_ente:e.id})));
  u.err='';u.senzaVista=vs.some(r=>r.error&&missing(r.error));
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
  const v=e.vista||{},vt=v.vetrina?new Set(v.vetrina_percorsi||[]):new Set(),add=(g,c)=>(M[g]||(M[g]=[])).push({id:e.id,nome:e.nome,come:c});
  for(const g of e.percorsi||[])add(g,'comprata'+(vt.has(g)?', in vetrina':''));
  for(const g of v.gratis||[])if(!(e.percorsi||[]).includes(g))add(g,'gratuita'+(v.gratis_ospiti===false?', con account':''));
 }
 return M;
}
const gn=id=>galassie().find(x=>x.id===id)?.nome||H.V.percorsi?.[id]||id;

function enteCard(e){
 const esc=H.esc,v=e.vista,tag=(t,c='')=>`<span class="tag ${c}">${t}</span>`;
 const vt=v&&v.vetrina?new Set(v.vetrina_percorsi||[]):new Set();
 const comp=(e.percorsi||[]).map(g=>`${esc(gn(g))}${vt.has(g)?' 🛍':''}`).join(', ')||'<span class="mut">Nessuna</span>';
 const grat=v?((v.gratis||[]).map(g=>esc(gn(g))).join(', ')||'<span class="mut">Nessuna</span>'):'';
 const ospiti=!v?'':v.gratis_ospiti===false?'Senza account non si vede nessuna galassia':(v.gratis||[]).length?'Le gratuite si vedono anche senza account':'Senza account: solo l\'invito ad accedere';
 return `<li class="ugal" data-ente="${esc(e.id)}"><div class="uhead"><span class="ulv"><span class="uic" aria-hidden="true">🏢</span><span class="unm"><b>${esc(e.nome)}</b><span class="small mut">${esc(e.id)}${e.dominio?' · '+esc(e.dominio):''}${e.usati!=null?' · '+H.N(e.usati)+(e.posti?' / '+H.N(e.posti):'')+' posti':''}</span></span></span>
   ${e.archiviato?tag('Archiviato','scartata'):e.valido===false?tag('Contratto non attivo','scartata'):''}</div>
  <dl class="kv small"><dt>Comprate</dt><dd>${comp}</dd>
   ${v?`<dt>Gratuite</dt><dd>${grat}</dd><dt>Vetrina</dt><dd>${v.vetrina?(v.vetrina_percorsi||[]).length?(v.vetrina_percorsi.map(g=>esc(gn(g))).join(', ')+(v.vetrina_ospiti?' · anche senza account':' · solo con account')):'accesa, nessuna galassia scelta':'spenta'}</dd><dt>Senza account</dt><dd>${esc(ospiti)}</dd>`:''}</dl>
  <div class="row"><button class="btn" data-a="ugvista" data-id="${esc(e.id)}">🌐 Cosa si vede…</button><button class="btn" data-a="ugente" data-id="${esc(e.id)}">Scheda dell'ente →</button>
   ${H.V.super?`<button class="btn" data-a="ugdex" data-v="e:${esc(e.id)}">🪐 Battute di DEX →</button>`:''}</div></li>`;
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
  ${catalogoHtml({enti:entiPer(),dex:!!V.super})}</div>
 <div class="box" aria-labelledby="uve-t"><h2 id="uve-t">🏢 Enti</h2>
  <p class="small mut">Sul dominio dell'ente e per chi ne fa parte si vedono le sue galassie (comprate e gratuite) e la sua vetrina. Valgono subito.</p>
  ${u.err?`<p class="msg err">${esc(u.err)}</p>`:''}${u.senzaVista?'<p class="msg">Sul server manca il file 20270118090000_dextera_enti_vetrina.sql: si vedono solo le galassie comprate.</p>':''}
  <div class="row"><button class="btn" data-a="ugnew">＋ Nuovo ente</button></div>
  ${(u.enti||[]).length?`<ul class="ugals">${u.enti.map(enteCard).join('')}</ul>`:'<p class="mut">Nessun ente.</p>'}</div>`;
}

export async function universoClick(a,b){
 const V=H.V,id=b.dataset.id;
 if(a==='ugo'){await H.go('uni');const el=document.querySelector(`[data-gal="${CSS.escape(id)}"]`);if(el){el.scrollIntoView({block:'start'});el.querySelector('button')?.focus();}return;}
 if(a==='ugente'||a==='ugvista'){await H.go('enti',{ente:id,sub:a==='ugvista'?'vista':'gen'});return;}
 if(a==='ugnew'){await H.go('enti',{nuovo:true});return;}
 if(a==='ugstr'){if(V.sx&&!V.sx.err){V.sx.sel=id;V.sx.edit=null;}await H.go('str');return;}
 if(a==='ugdex'){await H.go('dex',{scope:b.dataset.v});return;}
}
