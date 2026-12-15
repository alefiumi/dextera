/* Gestionale: battute di DEX (v0.172.0, chiesto dall'autore il 15/12/2026; spiegazione in docs/dex/gestionale.md).
   Rilascio 1: tutte le battute dei momenti che esistono già (lezione, esame, fine lezione, Universo, consigli, tour): si cambiano, si
   aggiungono, si tolgono e si segnano «verificata». Bozza, poi «Pubblica»; versioni con «Torna a questa versione», come Regole e badge.
   Controlli uguali a quelli dell'app (js/dex-battute.js): segnaposto del momento, niente HTML, posa, 4–16 parole. Il server ricontrolla
   la forma (private.dex_valide nel file SQL). Le regole su quando DEX parla non si cambiano qui: restano nel codice (js/dex-voce.js). */
import {codice,erroreRiga,parole,POSE} from '../js/dex-battute.js';
import {ASSET} from '../js/dex-dialoghi.js';

export const SQL_DEX='supabase/migrations/20261230090000_dextera_dex_battute.sql';
let H=null;
export const initDex=h=>{H=h;};
const missing=e=>/PGRST202|Could not find the function|schema cache/i.test(((e&&e.message)||'')+' '+((e&&e.code)||''));
export const DEX_HINT={dextera_dex:'Battute non valide: ricarica la pagina e riprova.',dextera_dex_riga:'Una battuta non è valida (vuota, troppo lunga o con < >).',
 dextera_versione_dex:'Questa versione non esiste più: ricarica la pagina.'};
const errD=e=>missing(e)?'Sul server manca il file '+SQL_DEX+': l\'autore deve applicarlo dallo SQL Editor di Supabase.':H.errText(e);

/* ---------- quando compare ogni momento (testi per chi usa il gestionale) ---------- */
const GRUPPI=[
 ['Durante la lezione, dopo una risposta',{giusta_ripresa:'Risposta giusta subito dopo un errore',giusta_fila:'Risposte giuste di fila ({n} = quante)',
  maestria:'Una struttura arriva a maestria 3 ({nome} = la struttura)',errore:'Risposta sbagliata',errore_fila:'Terza risposta sbagliata di fila',tempo:'Tempo scaduto in una domanda'}],
 ['Esame del pianeta',{esame_ok:'Esame superato (la posa poi passa a «determinato»)',esame_ko:'Esame non superato (la posa poi passa a «determinato»)',
  fine_sistema:'Esame che completa un sistema',fine_galassia:'Esame che completa una galassia'}],
 ['Fine lezione',{fine_satellite:'Si accende un satellite',fine_cuori0:'Cuori finiti',traguardo:'Traguardo della serie ({n} = giorni)',
  giorno:'Prima lezione di un nuovo giorno di studio',fine_stelle3:'Tre stelle',fine_passo:'Passo completato',
  fine_difficile:'Una struttura sbagliata due volte nella lezione ({nome} = la struttura)',fine:'Nessun altro momento'}],
 ['Universo e schermate vuote',{saluto_mattina:'Saluto del giorno, 6–12',saluto_pomeriggio:'Saluto del giorno, 12–18',saluto_sera:'Saluto del giorno, 18–24',
  saluto_notte:'Saluto del giorno, 0–6',pianeta_nuovo:'Si apre un pianeta ancora da iniziare ({nome} = il pianeta)',
  vuoto_atlante:'DexAtlante senza contenuti per il sistema aperto',vuoto_palestra:'Palestra senza giochi nella galassia',
  consiglio:'💬 in copilota quando non c\'è un consiglio sui dati'}],
 ['Consigli sui dati (fase 4)',{consiglio_esame:'Esame di un pianeta tra 1 e 7 giorni ({manca} = Manca/Mancano, {g} = giorno/giorni, {nome} = pianeta)',
  consiglio_ritorno:'Ritorno dopo almeno 3 giorni, con strutture da ripassare',consiglio_ripasso:'Strutture da ripassare oggi ({torna} = torna/tornano, {n} = «1 struttura»/«3 strutture»)',
  consiglio_pianeta:'Tutti i satelliti di un pianeta accesi: esame da fare ({nome} = pianeta)',consiglio_satellite:'A un satellite manca un passo ({nome} = satellite)',
  consiglio_incerta:'Struttura ancora incerta ({nome})',consiglio_spegne:'Struttura che si sta spegnendo ({nome})',
  consiglio_obiettivo:'Obiettivo del giorno quasi raggiunto ({manca} = Manca/Mancano, {xp} = punti)'}],
 ['Tour dell\'app',{presentazione:'Primo passo: DEX si presenta (una battuta per volta)','tour.profilo':'Profilo','tour.serie':'Serie ed esperienza',
  'tour.notifiche':'Notifiche','tour.musica':'Musica','tour.impostazioni':'Impostazioni','tour.universo':'Universo','tour.ripasso':'Ripasso',
  'tour.palestra':'Palestra','tour.atlante':'DexAtlante','tour.flotta':'Flotta','tour.fine':'Ultimo passo'}]];
// battute approvate dall'autore prima di questa sezione (15/12/2026): partono «verificate»
const APPROVATE=k=>k==='presentazione'||k==='saluto_notte'||k.startsWith('tour.')||k.startsWith('consiglio_')||k==='fine_difficile';
const NPOSA={naturale:'naturale',curioso:'curioso',felice:'felice',assonnato:'assonnato',pensieroso:'pensieroso',sorpreso:'sorpreso',determinato:'determinato',sornione:'sornione'};

/* ---------- stato ---------- */
const pulisci=r=>{const x={t:String(r.t||'').trim()};if(r.p)x.p=r.p;if(r.f)x.f=true;if(r.ok)x.ok=true;return x;};
const daCodice=(C,k)=>({...(C[k].tipo==='frasi'?{posa:C[k].posa}:{}),righe:C[k].righe.map(r=>({...r,ok:APPROVATE(k)}))});
// confronto senza lo stato «verificata»
const testi=m=>JSON.stringify({posa:m.posa||null,righe:(m.righe||[]).map(r=>[String(r.t||'').trim(),r.p||null,!!r.f])});
const uguale=(C,k,m)=>testi(m)===testi(daCodice(C,k));
function completa(C,B){
 const out={};
 for(const k of Object.keys(C)){const m=B&&B[k];out[k]=m&&Array.isArray(m.righe)&&m.righe.length?{...(C[k].tipo==='frasi'?{posa:m.posa||C[k].posa}:{}),righe:m.righe.map(r=>({...r}))}:daCodice(C,k);}
 return out;
}
export const dexDirty=()=>!!(H&&H.V.dx&&H.V.dx.dirty);
const errori=D=>{let n=0;for(const [k,m] of Object.entries(D.B))for(const r of m.righe)if(erroreRiga(k,r,true))n++;return n;};
const daVer=D=>{let n=0;for(const m of Object.values(D.B))for(const r of m.righe)if(!r.ok)n++;return n;};

export async function loadDex(){
 const V=H.V;
 const {data,error}=await V.sb.rpc('dextera_admin_dex');
 if(error){V.dx={err:errD(error)};if(V.tab==='dex')H.render();return;}
 const C=codice(),src=data?.bozza?.battute||data?.pubblicata?.battute||null;
 V.dx={err:null,C,B:completa(C,src),bozza:data?.bozza||null,pub:data?.pubblicata||null,versioni:data?.versioni||[],dirty:false,
  filt:V.dx?.filt||'tutte',open:V.dx?.open||null,nuova:!data?.bozza};
 if(V.tab==='dex')H.render();
}

/* ---------- disegno ---------- */
const img=(p,cls='')=>ASSET[p]?`<img class="dxa${cls}" src="../img/dex/${ASSET[p]}" alt="" width="44" height="44">`:'';
function rigaHtml(D,k,r,i){
 const esc=H.esc,o=D.C[k],e=erroreRiga(k,r,true),id=`dx-${k}-${i}`,posa=o.tipo==='dialogo'?r.p:D.B[k].posa;
 return `<li class="dxr${r.ok?' ok':''}" data-k="${esc(k)}" data-i="${i}">
  <div class="dxb">${img(posa)}<label class="f"><span class="sr">Battuta ${i+1}</span><textarea id="${esc(id)}-t" data-dx="t" rows="2" maxlength="200"${e?' aria-invalid="true"':''} aria-describedby="${esc(id)}-e">${esc(r.t)}</textarea></label></div>
  <p class="small${e?' dxerr':' mut'}" id="${esc(id)}-e">${e?'⚠️ '+esc(e):parole(r.t)+' parole'}</p>
  <div class="row">
   ${o.tipo==='dialogo'?`<label class="f dxp">Posa<select id="${esc(id)}-p" data-dx="p">${POSE.map(p=>`<option value="${p}"${p===r.p?' selected':''}>${NPOSA[p]||p}</option>`).join('')}</select></label>`:''}
   ${k==='presentazione'?`<label class="ck"><input type="checkbox" id="${esc(id)}-f" data-dx="f"${r.f?' checked':''}> Cambia forma mentre parla</label>`:''}
   <label class="ck"><input type="checkbox" id="${esc(id)}-ok" data-dx="ok"${r.ok?' checked':''}> ✔ Verificata</label>
   ${o.tipo==='dialogo'?`<button type="button" class="btn mini" data-a="dxsu" aria-label="Sposta su la battuta ${i+1}"${i?'':' disabled'}>↑</button><button type="button" class="btn mini" data-a="dxgiu" aria-label="Sposta giù la battuta ${i+1}"${i<D.B[k].righe.length-1?'':' disabled'}>↓</button>`:''}
   <button type="button" class="btn mini" data-a="dxdel" aria-label="Togli la battuta ${i+1}"${D.B[k].righe.length>1?'':' disabled title="Ogni momento ha almeno una battuta"'}>Togli</button>
  </div></li>`;
}
function momentoHtml(D,k,q){
 const esc=H.esc,m=D.B[k],o=D.C[k],nv=m.righe.filter(r=>!r.ok).length,ne=m.righe.filter(r=>erroreRiga(k,r,true)).length,mod=!uguale(D.C,k,m);
 if(D.filt==='da'&&!nv)return '';if(D.filt==='ok'&&nv)return '';if(D.filt==='mod'&&!mod)return '';
 return `<details class="dxm" data-k="${esc(k)}"${D.open===k?' open':''}><summary><b>${esc(q)}</b> <code>${esc(k)}</code>
   <span class="tag">${m.righe.length} ${m.righe.length===1?'battuta':'battute'}</span>
   ${nv?`<span class="tag aperta">${nv} da verificare</span>`:'<span class="tag risolta">✔ verificate</span>'}${mod?'<span class="tag">modificato</span>':''}${ne?`<span class="tag dxerr">⚠️ ${ne}</span>`:''}</summary>
  <p class="small mut">${o.tipo==='dialogo'?'Dialogo: le battute si leggono una dopo l\'altra, ognuna con la sua posa.':'DEX dice una di queste battute, a caso, senza ripetere quella di prima.'}
   Segnaposto: ${o.vars.length?o.vars.map(v=>'<code>{'+v+'}</code>').join(' '):'nessuno'}.</p>
  ${o.tipo==='frasi'?`<label class="f dxp">Posa di DEX<select id="dx-${esc(k)}-posa" data-dx="posa">${POSE.map(p=>`<option value="${p}"${p===m.posa?' selected':''}>${NPOSA[p]||p}</option>`).join('')}</select></label>`:''}
  <ol class="dxl">${m.righe.map((r,i)=>rigaHtml(D,k,r,i)).join('')}</ol>
  <div class="row"><button type="button" class="btn" data-a="dxadd">＋ Aggiungi battuta</button>
   ${nv?'<button type="button" class="btn" data-a="dxokall">✔ Segna tutte verificate</button>':''}
   ${mod?'<button type="button" class="btn" data-a="dxcod">Torna come nel codice</button>':''}</div></details>`;
}
export function dexHtml(){
 const V=H.V,D=V.dx,esc=H.esc;
 if(D==null)return '<div class="box"><h2>DEX</h2><p class="mut">Carico…</p></div>';
 if(D.err)return `<div class="box"><h2>DEX</h2><p class="msg err">${esc(D.err)}</p></div>`;
 const tot=Object.values(D.B).reduce((a,m)=>a+m.righe.length,0),nv=daVer(D),ne=errori(D),nm=Object.keys(D.B).filter(k=>!uguale(D.C,k,D.B[k])).length;
 const F=[['tutte','Tutte'],['da','Da verificare'],['ok','Verificate'],['mod','Modificate']];
 const pubV=D.pub?D.pub.versione:null;
 return `<div class="box" aria-labelledby="dx-t"><h2 id="dx-t">Battute di DEX</h2>
  <p>Qui leggi, correggi, aggiungi e verifichi le battute di ${'DEX'}. Le modifiche arrivano nell'app dopo «Pubblica», alla prima apertura con la rete, e restano anche offline. Quando parla DEX lo decidono le regole del codice (mai durante esami e prove).</p>
  <p class="small mut">Ogni battuta: 4–16 parole, italiano neutro rispetto al genere, nessuna colpa per gli errori, nessuna pressione sulla serie. Tra { } i valori che l'app riempie da sola.</p>
  <p><b>${tot}</b> battute in ${Object.keys(D.B).length} momenti · <b>${nv}</b> da verificare · ${nm} momenti modificati rispetto al codice${ne?` · <b class="dxerr">${ne} da correggere</b>`:''}</p>
  <p class="small mut">${D.bozza?`Bozza salvata ${H.day(D.bozza.il)}${D.bozza.da?' da '+esc(D.bozza.da):''}.`:'Nessuna bozza salvata: parti dalle battute del codice.'} ${pubV?`In uso nell'app: versione ${pubV}.`:'Nell\'app valgono le battute del codice (nessuna versione pubblicata).'}</p>
  <div class="row"><button type="button" class="btn acc" data-a="dxsave"${D.dirty?'':' disabled'}>💾 Salva la bozza</button>${D.dirty?'<span class="small" role="status">Modifiche non salvate</span>':''}</div>
  <form class="row dxpub" id="dxpub"><label class="f">Nota della versione<input name="nota" maxlength="300" placeholder="facoltativa, es. «battute della lezione riviste»"></label>
   <button class="btn acc" type="submit"${D.dirty||ne||!D.bozza?' disabled':''}>Pubblica</button></form>
  <p class="small mut">${D.dirty?'Salva la bozza prima di pubblicare.':ne?'Correggi le battute segnate con ⚠️ prima di pubblicare.':!D.bozza?'Salva la bozza, poi pubblica.':''}</p>
  <div class="seg tabs" role="group" aria-label="Mostra">${F.map(([v,t])=>`<button type="button" data-a="dxfilt" data-v="${v}" aria-pressed="${D.filt===v}">${t}</button>`).join('')}</div></div>
  ${GRUPPI.map(([g,ks])=>{const h=Object.entries(ks).filter(([k])=>D.B[k]).map(([k,q])=>momentoHtml(D,k,q)).join('');return h?`<div class="box"><h3>${esc(g)}</h3>${h}</div>`:'';}).join('')}
  ${(()=>{const altri=Object.keys(D.B).filter(k=>!GRUPPI.some(([,ks])=>k in ks)).map(k=>momentoHtml(D,k,k)).join('');return altri?`<div class="box"><h3>Altri momenti</h3>${altri}</div>`:'';})()}
  <div class="box" aria-labelledby="dx-v"><h2 id="dx-v">Versioni pubblicate</h2>
  ${D.versioni.length?`<ul class="logl">${D.versioni.map(v=>`<li><span><b>Versione ${v.versione}</b> · ${H.day(v.il)}${v.da?' · '+esc(v.da):''}${v.da_versione?' · copia della '+v.da_versione:''}${v.nota?' · «'+esc(v.nota)+'»':''}</span>
   ${v.versione!==pubV?`<span><button type="button" class="btn mini" data-a="dxrip" data-v="${v.versione}">Torna a questa versione</button></span>`:'<span class="small mut">in uso</span>'}</li>`).join('')}</ul>`:'<p class="mut">Nessuna versione pubblicata.</p>'}</div>`;
}

/* ---------- eventi (delegati da admin.js) ---------- */
const riga=t=>{const li=t.closest&&t.closest('.dxr');return li?{k:li.dataset.k,i:+li.dataset.i,li}:null;};
const segna=()=>{const D=H.V.dx;if(!D.dirty){D.dirty=true;H.render();}};
export function dexInput(t){
 const D=H.V.dx;if(!D||t.dataset.dx!=='t')return false;
 const x=riga(t);if(!x)return false;
 const r=D.B[x.k].righe[x.i];r.t=t.value;
 const e=erroreRiga(x.k,r,true),p=x.li.querySelector('[id$="-e"]');
 if(p){p.className='small'+(e?' dxerr':' mut');p.textContent=e?'⚠️ '+e:parole(r.t)+' parole';}
 if(e)t.setAttribute('aria-invalid','true');else t.removeAttribute('aria-invalid');
 if(!D.dirty){D.dirty=true;const b=document.querySelector('[data-a=dxsave]');if(b)b.disabled=false;const pb=document.querySelector('#dxpub button');if(pb)pb.disabled=true;}
 return true;
}
export function dexChange(t){
 const D=H.V.dx;if(!D||!t.dataset||!t.dataset.dx||t.dataset.dx==='t')return false;
 const m=t.closest('.dxm');if(!m)return false;const k=m.dataset.k;D.open=k;
 if(t.dataset.dx==='posa'){D.B[k].posa=t.value;D.dirty=true;H.render();return true;}
 const x=riga(t);if(!x)return false;const r=D.B[k].righe[x.i];
 if(t.dataset.dx==='p')r.p=t.value;else if(t.dataset.dx==='f')r.f=t.checked;else if(t.dataset.dx==='ok')r.ok=t.checked;
 D.dirty=true;H.render();return true;
}
export function dexToggle(d){const D=H.V.dx;if(D&&d.matches('details.dxm')){if(d.open)D.open=d.dataset.k;else if(D.open===d.dataset.k)D.open=null;}}
export function dexSubmit(f){if(f.id!=='dxpub')return false;pubblica(f);return true;}

async function salva(){
 const V=H.V,D=V.dx,B={};
 for(const [k,m] of Object.entries(D.B))B[k]={...(m.posa?{posa:m.posa}:{}),righe:m.righe.map(pulisci)};
 H.say('Salvo la bozza…');
 const {error}=await V.sb.rpc('dextera_admin_dex_salva',{p_battute:B});
 if(error){H.status(errD(error),true);return;}
 await loadDex();H.status('Bozza salvata. Nell\'app non cambia niente finché non pubblichi.');
}
async function pubblica(f){
 const V=H.V,D=V.dx;
 if(D.dirty){H.status('Salva la bozza prima di pubblicare.',true);return;}
 if(errori(D)){H.status('Correggi le battute segnate con ⚠️ prima di pubblicare.',true);return;}
 const nota=f.nota.value.trim(),nv=daVer(D);
 if(!confirm('Pubblicare le battute di DEX? Arrivano nell\'app alla prossima apertura con la rete.'+(nv?' '+nv+' battute sono ancora da verificare: l\'app le mostra lo stesso.':'')))return;
 H.say('Pubblico…');
 const {data,error}=await V.sb.rpc('dextera_admin_dex_pubblica',{p_nota:nota||null});
 if(error){H.status(errD(error),true);return;}
 await loadDex();H.status('Battute pubblicate: versione '+data+'.');
}
export async function dexClick(a,b){
 const V=H.V,D=V.dx;if(!D)return;
 if(a==='dxsave')return salva();
 if(a==='dxfilt'){D.filt=b.dataset.v;H.render();document.querySelector(`[data-a=dxfilt][data-v=${D.filt}]`)?.focus();return;}
 if(a==='dxrip'){
  if(D.dirty&&!confirm('Le modifiche non salvate vanno perse. Continuare?'))return;
  if(!confirm('Tornare alla versione '+b.dataset.v+'? Diventa la versione in uso nell\'app e anche la bozza.'))return;
  const {data,error}=await V.sb.rpc('dextera_admin_dex_ripristina',{p_versione:Number(b.dataset.v),p_nota:null});
  if(error){H.status(errD(error),true);return;}
  await loadDex();H.status('Ora è in uso la versione '+data+' (uguale alla '+b.dataset.v+').');return;}
 const m=b.closest('.dxm');if(!m)return;const k=m.dataset.k,M=D.B[k];D.open=k;
 const x=riga(b);
 if(a==='dxadd'){const o=D.C[k];M.righe.push(o.tipo==='dialogo'?{t:'',p:M.righe[M.righe.length-1]?.p||o.righe[0].p,ok:false}:{t:'',ok:false});D.dirty=true;H.render();
  document.getElementById(`dx-${k}-${M.righe.length-1}-t`)?.focus();return;}
 if(a==='dxokall'){for(const r of M.righe)r.ok=true;D.dirty=true;H.render();H.say('Tutte le battute del momento segnate verificate: ricordati di salvare.');return;}
 if(a==='dxcod'){if(!confirm('Rimettere le battute del codice per questo momento? Le modifiche del momento vanno perse.'))return;D.B[k]=daCodice(D.C,k);D.dirty=true;H.render();H.say('Battute come nel codice: ricordati di salvare.');return;}
 if(!x)return;
 if(a==='dxdel'){if(M.righe.length<2)return;if(M.righe[x.i].t.trim()&&!confirm('Togliere la battuta «'+M.righe[x.i].t.trim()+'»?'))return;M.righe.splice(x.i,1);D.dirty=true;H.render();
  document.getElementById(`dx-${k}-${Math.min(x.i,M.righe.length-1)}-t`)?.focus();H.say('Battuta tolta: ricordati di salvare.');return;}
 if(a==='dxsu'||a==='dxgiu'){const j=a==='dxsu'?x.i-1:x.i+1;if(j<0||j>=M.righe.length)return;[M.righe[x.i],M.righe[j]]=[M.righe[j],M.righe[x.i]];D.dirty=true;H.render();
  document.getElementById(`dx-${k}-${j}-t`)?.focus();return;}
}
