/* 🎬 Reel (v0.232.0, Corso Standard ABA fase 8; file supabase/migrations/20270213090000_dextera_reel.sql). Video brevi verticali di una galassia:
   un tratto di 1–3 minuti di un video di YouTube (minuto di inizio e di fine), collegato a un satellite, con una domanda facoltativa.
   Interruttore per galassia («Accendi i reel»); un reel diventa attivo solo dopo il segno «✔ Ho visto il video» (cambiando video o minuti il
   segno si toglie). Sistema e lezione del reel si copiano dal satellite scelto (content/mappa.json): servono al server per lo sblocco
   (sistemi a pagamento a parte della fase 2, data della lezione della fase 4). v0.233.0 (fase 9): lo usa chi ha il permesso «reel» (super
   amministratore, ruoli a cui il super lo dà in «Ruoli e permessi»), sulle galassie del permesso (tutte, del suo ente, della sua classe).
   Stato: V.reel {gal, dati, err, edit (id | 'nuovo' | null), sat: {galassia: [{id, nome, corso, lezione, pianeta}]}}. */
import {ytId} from '../js/studia-testo.js';
let H=null; // {V, esc, render, status, say, errText}
export const initReel=h=>{H=h;};
export const SQL_REEL='supabase/migrations/20270213090000_dextera_reel.sql';
const missing=e=>/PGRST202|Could not find the function|schema cache/i.test(((e&&e.message)||'')+' '+((e&&e.code)||''));
const HINT={dextera_reel:'Dati non validi: servono galassia, satellite e titolo (fino a 120 caratteri, senza HTML).',dextera_reel_yt:'Indirizzo di YouTube non riconosciuto.',
 dextera_reel_durata:'Un reel dura da 1 a 3 minuti: controlla il minuto di inizio e di fine.',dextera_reel_visto:'Un reel si attiva solo dopo il segno «✔ Ho visto il video».',
 dextera_reel_domanda:'Domanda non valida: testo, da 2 a 5 risposte diverse (scelta multipla), etichette al massimo 40 caratteri (Likert), niente HTML. Per Likert e aperte serve il file SQL 20270220090000_dextera_domande_likert.sql.',dextera_trovata:'Reel non trovato: ricarica la pagina.',dextera_superadmin:'Lo può fare solo il super amministratore.',
 dextera_permesso_corso:'Non hai il permesso «reel» per questa galassia (lo dà il super amministratore in «Ruoli e permessi»).'};
const err=e=>missing(e)?'Sul server manca il file '+SQL_REEL+': l\'autore deve applicarlo dallo SQL Editor (dopo aver pubblicato l\'app 0.232.0).':HINT[e?.hint]||H.errText(e);
const R=()=>H.V.reel||(H.V.reel={gal:'',dati:null,err:'',edit:null,sat:{},mappa:null,righe:null,file:null,prev:null});
export const mmss=s=>`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
// «1:30», «90», «1.30», «1m30s» → secondi (null se non si capisce)
export function secondi(t){
 t=String(t||'').trim().toLowerCase();if(!t)return null;
 let m=t.match(/^(\d{1,3})[:.,](\d{1,2})$/);if(m&&+m[2]<60)return +m[1]*60+ +m[2];
 m=t.match(/^(?:(\d{1,3})\s*m(?:in)?)?\s*(?:(\d{1,2})\s*s)?$/);if(m&&(m[1]||m[2]))return (+m[1]||0)*60+(+m[2]||0);
 return /^\d{1,5}$/.test(t)?+t:null;
}
// minuto d'inizio scritto nell'indirizzo (…&t=95 o ?t=1m35s)
const tUrl=u=>{const m=String(u||'').match(/[?&#](?:t|start)=([0-9hms]+)/);if(!m)return null;const x=m[1];
 if(/^\d+$/.test(x))return +x;const h=+(x.match(/(\d+)h/)||[])[1]||0,mi=+(x.match(/(\d+)m/)||[])[1]||0,s=+(x.match(/(\d+)s/)||[])[1]||0;return h*3600+mi*60+s;};

/* ---------- caricamento ---------- */
async function base(){
 const r=R();
 if(!r.mappa){try{r.mappa=await (await fetch('../content/mappa.json',{cache:'no-cache'})).json();}catch(e){r.mappa={corsi:[]};}}
 if(!r.file){r.file={};try{const ix=await (await fetch('../content/index.json',{cache:'no-cache'})).json();
  await Promise.all((ix.percorsi||[]).filter(p=>p.file).map(async p=>{try{const d=await (await fetch('../content/'+p.file,{cache:'no-cache'})).json();r.file[p.id]=(d.nodi||[]).filter(n=>n.tipo==='corso').map(n=>n.id);}catch(e){}}));}catch(e){}}
 if(!r.righe){r.righe=[];try{const x=await H.V.sb.rpc('dextera_struttura');if(!x.error&&Array.isArray(x.data?.struttura))r.righe=x.data.struttura;}catch(e){}}
}
// satelliti della galassia: dai sistemi dei suoi nodi (file e struttura pubblicata); se non si trovano, tutti i sistemi della mappa
function satelliti(g){
 const r=R();if(r.sat[g])return r.sat[g];
 const ids=new Set(r.file[g]||[]);for(const x of r.righe)if(x.ambito===g&&x.tipo==='corso'&&!x.tolto)ids.add(x.id);
 const corsi=(r.mappa.corsi||[]).filter(c=>!ids.size||ids.has(c.id)),out=[];
 for(const c of corsi)for(const p of c.pianeti||[])for(const s of p.satelliti||[])out.push({id:s.id,nome:s.nome,corso:c.id,nomeCorso:c.nome,pianeta:p.nome,lezione:Number(s.lezione)||null});
 return r.sat[g]=out;
}
export async function loadReel(){
 const r=R();await base();
 if(!r.gal){const g=galassie();if(g.length===1&&H.V.cp?.reel&&!H.V.cp.reel.tutte)r.gal=g[0][0];} // v0.233.0: una sola galassia del permesso
 await apri(r.gal);
}
async function apri(g){
 const r=R();r.gal=g||'';r.edit=null;r.prev=null;
 const {data,error}=await H.V.sb.rpc('dextera_admin_reel',{p_galassia:r.gal||null});
 if(error){r.err=err(error);r.dati=null;}else{r.err='';r.dati=data;}
 if(H.V.tab==='reel'||H.V.tab==='ed')H.render();
}
// v0.250.0: l'editor delle galassie mostra i reel di un satellite nel suo pannello
export async function reelPer(g){const r=R();await base();if(r.gal!==g||!r.dati)await apri(g);}
export const reelDi=sat=>(R().gal&&R().dati?.items||[]).filter(x=>x.nodo===sat);
export const reelStato=()=>({edit:R().edit,err:R().err,acceso:!!R().dati?.acceso,ok:!!R().dati});
export const reelForm=(x,nodo)=>formHtml(x,satelliti(R().gal),nodo);

/* ---------- disegno ---------- */
const galassie=()=>{const r=R(),cp=H.V.cp?.reel;
 if(cp&&!cp.tutte&&!H.V.super)return (cp.galassie||[]).map(id=>[id,H.V.percorsi?.[id]||id]).sort((a,b)=>String(a[1]).localeCompare(String(b[1]),'it')); // v0.233.0: solo le galassie del permesso
 const s=new Map(Object.entries(H.V.percorsi||{}));for(const g of r.dati?.galassie||[])if(!s.has(g.galassia))s.set(g.galassia,g.galassia);return [...s].sort((a,b)=>String(a[1]).localeCompare(String(b[1]),'it'));};
export function reelHtml(){
 const r=R(),esc=H.esc;
 if(!r.mappa)return '<div class="box"><h2>🎬 Reel</h2><p class="mut">Carico…</p></div>';
 const info=Object.fromEntries((r.dati?.galassie||[]).map(g=>[g.galassia,g]));
 const head=`<div class="box" aria-labelledby="reel-t"><h2 id="reel-t">🎬 Reel</h2>
  <p class="small mut">Video brevi verticali (da 1 a 3 minuti: un tratto di un video di YouTube) da scorrere nella galassia, ognuno collegato a un satellite, con una domanda facoltativa (la risposta giusta dà XP, guardare no). Lo studente vede solo i reel dei satelliti aperti per lui: sistema comprato (Livello 1 a parte) e lezione dal vivo già cominciata, o aperta in anticipo nel 📅 Calendario. In cima vede quelli degli argomenti da ripassare oggi. Il lettore di YouTube si carica solo quando lo studente tocca «Guarda il video».</p>
  ${r.err?`<p class="msg err" role="alert">${esc(r.err)}</p>`:''}
  <label class="f">Galassia<select id="reelg"><option value="">Scegli una galassia…</option>${galassie().map(([id,n])=>`<option value="${esc(id)}"${id===r.gal?' selected':''}>${esc(n)}${info[id]?` · ${info[id].reel} reel${info[id].acceso?' · accesi':''}`:''}</option>`).join('')}</select></label></div>`;
 if(!r.gal||!r.dati)return head;
 const D=r.dati,S=satelliti(r.gal),sn=id=>S.find(s=>s.id===id);
 const righe=(D.items||[]).map(x=>{const s=sn(x.nodo);
  return `<li class="item" id="reel-${x.id}"><span><b>${esc(x.titolo)}</b> ${x.attivo?'<span class="pill ok">attivo</span>':'<span class="pill">spento</span>'}<br>
   <span class="small">${esc(s?s.nome+' · '+s.nomeCorso:x.nodo)}${x.lezione?' · lezione '+x.lezione:''} · dal minuto ${mmss(x.inizio)} al ${mmss(x.fine)} (${x.fine-x.inizio} s)${x.domanda?' · con domanda':''} · ordine ${x.ordine}</span><br>
   <span class="small ${x.verificato?'':'mut'}">${x.verificato?'✔ Visto da '+esc(x.visto_nome||'un docente')+(x.visto_il?' il '+new Date(x.visto_il).toLocaleDateString('it'):''):'Da vedere: non ancora controllato'}</span></span>
   <div class="row"><button class="btn" data-a="reelmod" data-id="${x.id}" aria-expanded="${r.edit===x.id}">✏️ Modifica</button>
   <button class="btn" data-a="reelvisto" data-id="${x.id}" data-v="${x.verificato?0:1}">${x.verificato?'Togli «visto»':'✔ Ho visto il video'}</button>
   ${x.verificato?`<button class="btn" data-a="reelatt" data-id="${x.id}" data-v="${x.attivo?0:1}">${x.attivo?'Spegni':'Attiva'}</button>`:''}
   <button class="btn" data-a="reeltogli" data-id="${x.id}">Togli</button></div></li>${r.edit===x.id?`<li>${formHtml(x,S)}</li>`:''}`;}).join('');
 return head+`<div class="box" aria-labelledby="reel-k"><h2 id="reel-k">${esc(H.V.percorsi?.[r.gal]||r.gal)}</h2>
  <p>${D.acceso?'✅ Reel accesi: il pulsante «🎬 Reel» compare nella galassia.':'Reel spenti: gli studenti non li vedono (lo staff sì, in anteprima).'}</p>
  <div class="row"><button class="btn${D.acceso?'':' acc'}" data-a="reelacc" data-v="${D.acceso?0:1}">${D.acceso?'Spegni i reel':'Accendi i reel'}</button>
  <button class="btn" data-a="reelmod" data-id="nuovo" aria-expanded="${r.edit==='nuovo'}">＋ Aggiungi un reel</button></div>
  ${r.edit==='nuovo'?formHtml(null,S):''}
  ${(D.items||[]).length?`<ul style="list-style:none;padding:0;margin:12px 0 0;display:grid;gap:8px">${righe}</ul>`:'<p class="mut">Nessun reel in questa galassia.</p>'}</div>`;
}
function formHtml(x,S,nodo0=''){
 const esc=H.esc,d=x?.domanda,url=x?'https://www.youtube.com/watch?v='+x.yt:'';
 const gr={};for(const s of S)(gr[s.nomeCorso]||(gr[s.nomeCorso]=[])).push(s);
 const sb=d&&Array.isArray(d.o)?d.o.slice(1):[];while(sb.length<4)sb.push('');const dk=d?.k||'';
 return `<form id="reelform" class="inset" data-id="${x?x.id:''}" novalidate><fieldset class="f"><legend>${x?'Modifica il reel':'Nuovo reel'}</legend>
  <label class="f">Titolo<input name="titolo" maxlength="120" required value="${esc(x?.titolo||'')}"></label>
  <label class="f">Indirizzo di YouTube<input name="url" type="url" inputmode="url" placeholder="https://www.youtube.com/watch?v=… o /shorts/…" value="${esc(url)}"></label>
  <div class="row"><label class="f">Minuto di inizio (min:sec)<input name="inizio" inputmode="numeric" placeholder="0:30" value="${x?mmss(x.inizio):''}"></label>
  <label class="f">Minuto di fine (min:sec)<input name="fine" inputmode="numeric" placeholder="2:00" value="${x?mmss(x.fine):''}"></label></div>
  <p class="small mut">Da 1 a 3 minuti. Se l'indirizzo ha già il minuto (&t=…), l'inizio si riempie da solo. Cambiando video o minuti il segno «visto» si toglie.</p>
  <label class="f">Satellite<select name="nodo" required><option value="">Scegli…</option>${Object.entries(gr).map(([c,L])=>`<optgroup label="${esc(c)}">${L.map(s=>`<option value="${esc(s.id)}"${(x?.nodo||nodo0)===s.id?' selected':''}>${esc(s.pianeta+' › '+s.nome)}${s.lezione?' · lezione '+s.lezione:''}</option>`).join('')}</optgroup>`).join('')}</select></label>
  <label class="f">Ordine (i numeri più bassi prima)<input name="ordine" type="number" step="1" value="${x?.ordine??0}"></label>
  <fieldset class="f"><legend>Domanda dopo il video (facoltativa)</legend>
   <label class="f">Tipo di domanda<select name="dk">${[['','Scelta multipla (la giusta dà XP)'],['likert','Scala da 1 a 5 (Likert, senza XP)'],['aperta','Risposta aperta (testo breve, senza XP)']].map(([k,t])=>`<option value="${k}"${dk===k?' selected':''}>${t}</option>`).join('')}</select></label>
   <label class="f">Domanda<input name="dd" maxlength="500" value="${esc(d?.d||'')}"></label>
   <div class="row"><label class="f">Etichetta di 1 (solo Likert)<input name="dmin" maxlength="40" placeholder="per niente" value="${esc(d?.min||'')}"></label><label class="f">Etichetta di 5 (solo Likert)<input name="dmax" maxlength="40" placeholder="moltissimo" value="${esc(d?.max||'')}"></label></div>
   <p class="small mut">Risposte e spiegazione servono solo per la scelta multipla. Likert e aperte vanno nel registro delle risposte.</p>
   <label class="f">Risposta giusta<input name="dg" maxlength="200" value="${esc(d?.o?.[0]||'')}"></label>
   ${sb.map((v,i)=>`<label class="f">Risposta sbagliata ${i+1}${i?' (facoltativa)':''}<input name="ds${i}" maxlength="200" value="${esc(v)}"></label>`).join('')}
   <label class="f">Spiegazione (facoltativa)<textarea name="dx" maxlength="600" rows="2">${esc(d?.x||'')}</textarea></label></fieldset>
  ${x?`<div class="reelprev" id="reelprev"></div><button type="button" class="btn" data-a="reelprev" data-id="${x.id}">▶ Anteprima del tratto</button><p class="small mut">Il lettore si carica solo dopo il tocco, come nell'app.</p>`:''}</fieldset>
  <div class="row"><button class="btn acc">Salva</button><button type="button" class="btn" data-a="reelchiudi">Annulla</button></div></form>`;
}

/* ---------- azioni ---------- */
export function reelChange(t){
 if(t.id==='reelg'){apri(t.value).then(()=>document.getElementById('reelg')?.focus());return true;}
 if(t.name==='url'&&t.form?.id==='reelform'){const s=tUrl(t.value),f=t.form.elements.inizio;if(s!=null&&!f.value)f.value=mmss(s);return true;}
 return false;
}
const RPC=async(f,p)=>{const {data,error}=await H.V.sb.rpc(f,p);if(error){H.status(err(error),true);return null;}R().dati=data;R().err='';return data;};
export async function reelClick(a,b){
 const r=R(),id=b.dataset.id==='nuovo'?'nuovo':Number(b.dataset.id)||null;
 if(a==='reelmod'){r.edit=r.edit===id?null:id;H.render();document.querySelector('#reelform input')?.focus();return;}
 if(a==='reelchiudi'){const e=r.edit;r.edit=null;H.render();document.querySelector(`[data-a="reelmod"][data-id="${e}"]`)?.focus();return;}
 if(a==='reelacc'){const on=b.dataset.v==='1';if(await RPC('dextera_admin_reel_accendi',{p_galassia:r.gal,p_acceso:on})){H.say(on?'Reel accesi.':'Reel spenti.');H.render();}return;}
 if(a==='reelvisto'){const on=b.dataset.v==='1';if(await RPC('dextera_admin_reel_visto',{p_id:id,p_visto:on})){H.say(on?'Segnato come visto: ora lo puoi attivare.':'Segno «visto» tolto: il reel è spento.');H.render();document.getElementById('reel-'+id)?.querySelector('button')?.focus();}return;}
 if(a==='reelatt'){const on=b.dataset.v==='1';if(await RPC('dextera_admin_reel_salva',{p:{id,attivo:on}})){H.say(on?'Reel attivo.':'Reel spento.');H.render();}return;}
 if(a==='reeltogli'){const x=r.dati.items.find(i=>i.id===id);if(!confirm(`Togliere il reel «${x?.titolo||''}»?`))return;
  if(await RPC('dextera_admin_reel_togli',{p_id:id})){r.edit=null;H.say('Reel tolto.');H.render();}return;}
 if(a==='reelprev'){const x=r.dati.items.find(i=>i.id===id),box=document.getElementById('reelprev');if(!x||!box)return;
  box.innerHTML=`<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(x.yt)}?start=${x.inizio}&amp;end=${x.fine}&amp;rel=0&amp;playsinline=1&amp;cc_load_policy=1&amp;hl=it" title="Anteprima: ${H.esc(x.titolo)}" style="width:100%;max-width:280px;aspect-ratio:9/16;border:0;border-radius:12px" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;return;}
}
export async function reelSubmit(f){
 const r=R(),v=k=>(f.elements[k]?.value||'').trim(),id=Number(f.dataset.id)||null;
 const yt=ytId(v('url'));if(!yt){H.status(HINT.dextera_reel_yt,true);f.elements.url.focus();return;}
 const s=secondi(v('inizio')),e=secondi(v('fine'));
 if(s==null||e==null){H.status('Scrivi il minuto di inizio e di fine come min:sec (es. 0:30 e 2:00).',true);f.elements[s==null?'inizio':'fine'].focus();return;}
 if(e-s<60||e-s>180){H.status(HINT.dextera_reel_durata+` (ora: ${e-s} secondi)`,true);f.elements.fine.focus();return;}
 if(!v('titolo')){H.status('Scrivi il titolo.',true);f.elements.titolo.focus();return;}
 const sat=satelliti(r.gal).find(x=>x.id===v('nodo'));if(!sat){H.status('Scegli il satellite.',true);f.elements.nodo.focus();return;}
 let domanda=null;
 if(v('dk')&&v('dd')){domanda=v('dk')==='likert'?{k:'likert',d:v('dd'),...(v('dmin')?{min:v('dmin')}:{}),...(v('dmax')?{max:v('dmax')}:{})}:{k:'aperta',d:v('dd')};}
 else if(v('dk')&&!v('dd')){H.status('Scrivi il testo della domanda (o scegli «Scelta multipla» e lasciala vuota).',true);f.elements.dd.focus();return;}
 else if(v('dd')||v('dg')){const o=[v('dg'),v('ds0'),v('ds1'),v('ds2'),v('ds3')].filter(Boolean);
  if(!v('dd')||!v('dg')||o.length<2){H.status('La domanda vuole il testo, la risposta giusta e almeno una sbagliata.',true);f.elements.dd.focus();return;}
  if(new Set(o.map(x=>x.toLowerCase())).size!==o.length){H.status('Le risposte devono essere tutte diverse.',true);return;}
  domanda={d:v('dd'),o};if(v('dx'))domanda.x=v('dx');}
 const p={galassia:r.gal,corso:sat.corso,nodo:sat.id,lezione:sat.lezione,yt,inizio:s,fine:e,titolo:v('titolo'),domanda,ordine:Number(v('ordine'))||0};
 if(id)p.id=id;
 const d=await RPC('dextera_admin_reel_salva',{p});
 if(d){r.edit=null;H.say(id?'Reel salvato.':'Reel aggiunto: ora guardalo e segna «✔ Ho visto il video» per poterlo attivare.');H.render();document.getElementById('reel-'+(d.id||id))?.querySelector('button')?.focus();}
}
export const isReelForm=id=>id==='reelform';
