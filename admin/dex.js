/* Gestionale: battute di DEX (v0.172.0, chiesto dall'autore il 15/12/2026; spiegazione in docs/dex/gestionale.md).
   Rilascio 1: tutte le battute dei momenti che esistono già (lezione, esame, fine lezione, Universo, consigli, tour): si cambiano, si
   aggiungono, si tolgono e si segnano «verificata». Bozza, poi «Pubblica»; versioni con «Torna a questa versione», come Regole e badge.
   Controlli uguali a quelli dell'app (js/dex-battute.js): segnaposto del momento, niente HTML, posa, 4–16 parole. Il server ricontrolla
   la forma (private.dex_valide nel file SQL). Le regole su quando DEX parla non si cambiano qui: restano nel codice (js/dex-voce.js). */
import {codice,erroreRiga,parole,POSE} from '../js/dex-battute.js';
import {ASSET} from '../js/dex-dialoghi.js';
import {EVENTI,CONDIZIONI,FREQ,AZIONI,NOME_DI,erroreRamo,erroreRigaRamo} from '../js/dex-rami.js';
import {IMG_RE,urlPubblico,sha256,percorsiDi,animaDex} from '../js/dex-immagini.js';
import {initAnim,animDa,animPulita,erroriAnim,anteprimeAnim,animHtml,animInput,animChange,animClick} from './dex-anim.js'; // v0.180.0

export const SQL_DEX='supabase/migrations/20261230090000_dextera_dex_battute.sql',SQL_RAMI='supabase/migrations/20270101090000_dextera_dex_rami.sql';
let H=null;
export const initDex=h=>{H=h;initAnim(h);};
const missing=e=>/PGRST202|Could not find the function|schema cache/i.test(((e&&e.message)||'')+' '+((e&&e.code)||''));
export const DEX_HINT={dextera_dex:'Battute non valide: ricarica la pagina e riprova.',dextera_dex_riga:'Una battuta non è valida (vuota, troppo lunga o con < >).',
 dextera_versione_dex:'Questa versione non esiste più: ricarica la pagina.',dextera_dex_varianti:'Le battute per galassia o ente non sono valide: ricarica la pagina e riprova.',dextera_dex_ramo:'Una diramazione non è valida: controlla quelle segnate con ⚠️.',dextera_dex_anim:'Le animazioni non sono valide: controlla il riquadro «Animazioni di DEX».'};
export const SQL_IMG='supabase/migrations/20270102090000_dextera_dex_immagini.sql',SQL_VAR='supabase/migrations/20270117090000_dextera_dex_varianti.sql';
/* v0.190.0 (chiesto dall'autore il 16/12/2026): battute per galassia o per ente. D.scope '*' = predefinite (D.B), 'g:<galassia>' o 'e:<ente>' =
   variante (D.VAR[scope], solo i momenti personalizzati). Nell'app vince l'ente, poi la galassia, poi le predefinite. */
const MB=D=>D.scope&&D.scope!=='*'?(D.VAR[D.scope]||(D.VAR[D.scope]={})):D.B;
const tutteLeMappe=D=>[D.B,...Object.values(D.VAR||{})];
const nomeScope=(D,s)=>s==='*'?'tutti (predefinite)':s.startsWith('g:')?'la galassia «'+((MAPPA?.gal||[]).find(g=>g.id===s.slice(2))?.nome||s.slice(2))+'»':'l\'ente «'+((D.enti||[]).find(e=>e.id===s.slice(2))?.nome||s.slice(2))+'»';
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
const pulisci=r=>{const x={t:String(r.t||'').trim()};if(r.p)x.p=r.p;if(r.f)x.f=true;if(r.f&&FA.test(r.fa||''))x.fa=r.fa;if(r.ok)x.ok=true;return x;};
const FA=/^[sa]:[a-z0-9][a-z0-9-]{0,39}$/; // v0.203.0: che cosa fa DEX nella battuta che cambia forma (set di giri o animazione della libreria)
const daCodice=(C,k)=>({...(C[k].tipo==='frasi'?{posa:C[k].posa}:{}),righe:C[k].righe.map(r=>({...r,ok:APPROVATE(k)}))});
// confronto senza lo stato «verificata»
const testi=m=>JSON.stringify({posa:m.posa||null,righe:(m.righe||[]).map(r=>[String(r.t||'').trim(),r.p||null,!!r.f,r.f&&r.fa||''])});
const uguale=(C,k,m)=>testi(m)===testi(daCodice(C,k));
function completa(C,B){
 const out={};
 for(const k of Object.keys(C)){const m=B&&B[k];out[k]=m&&Array.isArray(m.righe)&&m.righe.length?{...(C[k].tipo==='frasi'?{posa:m.posa||C[k].posa}:{}),righe:m.righe.map(r=>({...r}))}:daCodice(C,k);}
 return out;
}
export const dexDirty=()=>!!(H&&H.V.dx&&H.V.dx.dirty);
const errori=D=>{let n=erroriAnim(D);for(const B of tutteLeMappe(D))for(const [k,m] of Object.entries(B))for(const r of m.righe)if(erroreRiga(k,r,true))n++;for(const r of D.R||[])if(erroreRamo(r,true))n++;return n;};
const daVer=D=>{let n=0;for(const B of tutteLeMappe(D))for(const m of Object.values(B))for(const r of m.righe)if(!r.ok)n++;return n;};

export async function loadDex(){
 const V=H.V;
 const {data,error}=await V.sb.rpc('dextera_admin_dex');
 if(error){V.dx={err:errD(error)};if(V.tab==='dex')H.render();return;}
 const C=codice(),src=data?.bozza?.battute||data?.pubblicata?.battute||null,rs=data?.bozza?data.bozza.rami:data?.pubblicata?.rami;
 await mappa();
 anteprime(Array.isArray(rs)?rs:[]);
 const an=data?.bozza?data.bozza.anim:data?.pubblicata?.anim;anteprimeAnim(an||{});
 V.dx={err:null,C,B:completa(C,src),bozza:data?.bozza||null,pub:data?.pubblicata||null,versioni:data?.versioni||[],dirty:false,R:JSON.parse(JSON.stringify(Array.isArray(rs)?rs:[])),ramiOk:!!data?.rami,imgOk:!!data?.img,openR:V.dx?.openR??null,
  filt:V.dx?.filt||'tutte',open:V.dx?.open||null,nuova:!data?.bozza,
  A:animDa(an),animOk:!!data?.anim,agal:V.dx?.agal||'*',
  VAR:JSON.parse(JSON.stringify((data?.bozza?data.bozza.varianti:data?.pubblicata?.varianti)||{})),varOk:!!data?.varianti,enti:data?.enti||[],scope:V.dx?.scope||V.dxScope0||'*'};
 if(!V.dx.varOk)V.dx.scope='*';
 if(V.tab==='dex')H.render();
}

/* ---------- disegno ---------- */
const img=(p,cls='')=>ASSET[p]?`<img class="dxa${cls}" src="../img/dex/${ASSET[p]}" alt="" width="44" height="44">`:'';
/* v0.203.0 (chiesto dall'autore il 16/12/2026): con «Cambia forma mentre parla» si sceglie che cosa fa DEX: il set di giri dell'ente o della
   galassia (scelto in Animazioni di DEX), un set preciso o un'animazione della libreria (GIF, WebP, Lottie, sequenza). */
function faSel(D,r,id){
 const esc=H.esc,A=D.A||{},giri=Array.isArray(A.giri)?A.giri:[],lib=Array.isArray(A.lib)?A.lib:[],v=r.fa||'';
 const manca=v&&!(v[0]==='s'?giri.some(g=>'s:'+g.id===v):lib.some(a=>'a:'+a.id===v));
 return `<label class="f dxp">Che forma prende<select id="${esc(id)}-fa" data-dx="fa">
  <option value="">Il set di giri della galassia o dell'ente</option>
  ${giri.length?`<optgroup label="Set di giri">${giri.map(g=>`<option value="s:${esc(g.id)}"${v==='s:'+g.id?' selected':''}>🔄 ${esc(g.nome||g.id)}</option>`).join('')}</optgroup>`:''}
  ${lib.length?`<optgroup label="Animazioni della libreria">${lib.map(a=>`<option value="a:${esc(a.id)}"${v==='a:'+a.id?' selected':''}>🎞 ${esc(a.nome||a.id)} (${esc({seq:'sequenza',file:'GIF o WebP',lottie:'Lottie'}[a.tipo]||a.tipo)})</option>`).join('')}</optgroup>`:''}
  ${manca?`<option value="${esc(v)}" selected>⚠️ non più in Animazioni di DEX: vale il set della galassia o dell'ente</option>`:''}
 </select><span class="small mut">Set e animazioni si caricano in Animazioni di DEX.</span></label>`;
}
function rigaHtml(D,k,r,i){
 const esc=H.esc,o=D.C[k],e=erroreRiga(k,r,true),id=`dx-${k}-${i}`,posa=o.tipo==='dialogo'?r.p:MB(D)[k].posa;
 return `<li class="dxr${r.ok?' ok':''}" data-k="${esc(k)}" data-i="${i}">
  <div class="dxb">${img(posa)}<label class="f"><span class="sr">Battuta ${i+1}</span><textarea id="${esc(id)}-t" data-dx="t" rows="2" maxlength="200"${e?' aria-invalid="true"':''} aria-describedby="${esc(id)}-e">${esc(r.t)}</textarea></label></div>
  <p class="small${e?' dxerr':' mut'}" id="${esc(id)}-e">${e?'⚠️ '+esc(e):parole(r.t)+' parole'}</p>
  <div class="row">
   ${o.tipo==='dialogo'?`<label class="f dxp">Posa<select id="${esc(id)}-p" data-dx="p">${POSE.map(p=>`<option value="${p}"${p===r.p?' selected':''}>${NPOSA[p]||p}</option>`).join('')}</select></label>`:''}
   ${k==='presentazione'?`<label class="ck"><input type="checkbox" id="${esc(id)}-f" data-dx="f"${r.f?' checked':''}> Cambia forma mentre parla</label>${r.f?faSel(D,r,id):''}`:''}
   <label class="ck"><input type="checkbox" id="${esc(id)}-ok" data-dx="ok"${r.ok?' checked':''}> ✔ Verificata</label>
   ${o.tipo==='dialogo'?`<button type="button" class="btn mini" data-a="dxsu" aria-label="Sposta su la battuta ${i+1}"${i?'':' disabled'}>↑</button><button type="button" class="btn mini" data-a="dxgiu" aria-label="Sposta giù la battuta ${i+1}"${i<MB(D)[k].righe.length-1?'':' disabled'}>↓</button>`:''}
   <button type="button" class="btn mini" data-a="dxdel" aria-label="Togli la battuta ${i+1}"${MB(D)[k].righe.length>1?'':' disabled title="Ogni momento ha almeno una battuta"'}>Togli</button>
  </div></li>`;
}
function momentoHtml(D,k,q){
 const esc=H.esc,var_=D.scope!=='*',m=MB(D)[k],o=D.C[k];
 if(var_&&!m){ // non personalizzato per questa galassia o ente: valgono le predefinite
  if(D.filt!=='tutte')return '';
  return `<details class="dxm dxnv" data-k="${esc(k)}"${D.open===k?' open':''}><summary><b>${esc(q)}</b> <code>${esc(k)}</code> <span class="tag">come le predefinite</span></summary>
   <ol class="dxl">${D.B[k].righe.map(r=>`<li class="mut">${esc(r.t)}</li>`).join('')}</ol>
   <div class="row"><button type="button" class="btn" data-a="dxpers">✏️ Personalizza per ${esc(nomeScope(D,D.scope))}</button></div></details>`;
 }
 const nv=m.righe.filter(r=>!r.ok).length,ne=m.righe.filter(r=>erroreRiga(k,r,true)).length,mod=var_?true:!uguale(D.C,k,m);
 if(D.filt==='da'&&!nv)return '';if(D.filt==='ok'&&nv)return '';if(D.filt==='mod'&&!mod)return '';
 return `<details class="dxm" data-k="${esc(k)}"${D.open===k?' open':''}><summary><b>${esc(q)}</b> <code>${esc(k)}</code>
   <span class="tag">${m.righe.length} ${m.righe.length===1?'battuta':'battute'}</span>
   ${nv?`<span class="tag aperta">${nv} da verificare</span>`:'<span class="tag risolta">✔ verificate</span>'}${var_?'<span class="tag">personalizzato</span>':mod?'<span class="tag">modificato</span>':''}${ne?`<span class="tag dxerr">⚠️ ${ne}</span>`:''}</summary>
  <p class="small mut">${o.tipo==='dialogo'?'Dialogo: le battute si leggono una dopo l\'altra, ognuna con la sua posa.':'DEX dice una di queste battute, a caso, senza ripetere quella di prima.'}
   Segnaposto: ${o.vars.length?o.vars.map(v=>'<code>{'+v+'}</code>').join(' '):'nessuno'}.</p>
  ${o.tipo==='frasi'?`<label class="f dxp">Posa di DEX<select id="dx-${esc(k)}-posa" data-dx="posa">${POSE.map(p=>`<option value="${p}"${p===m.posa?' selected':''}>${NPOSA[p]||p}</option>`).join('')}</select></label>`:''}
  <ol class="dxl">${m.righe.map((r,i)=>rigaHtml(D,k,r,i)).join('')}</ol>
  <div class="row"><button type="button" class="btn" data-a="dxadd">＋ Aggiungi battuta</button>
   ${nv?'<button type="button" class="btn" data-a="dxokall">✔ Segna tutte verificate</button>':''}
   ${var_?'<button type="button" class="btn" data-a="dxvardel">Togli la personalizzazione</button>':mod?'<button type="button" class="btn" data-a="dxcod">Torna come nel codice</button>':''}</div></details>`;
}
function scopeHtml(D){
 const esc=H.esc;
 if(!D.varOk)return `<p class="small mut">Per scrivere battute e tour diversi per una galassia o un ente serve il file ${esc(SQL_VAR)} sul server.</p>`;
 const n=s=>Object.keys(D.VAR[s]||{}).length,opt=(v,t)=>`<option value="${esc(v)}"${D.scope===v?' selected':''}>${esc(t)}${v!=='*'&&n(v)?` · ${n(v)} ${n(v)===1?'momento':'momenti'}`:''}</option>`;
 return `<label class="f">Battute per<select id="dx-scope" data-dx="scope">${opt('*','Tutti (predefinite)')}
   <optgroup label="Galassia">${(MAPPA?.gal||[]).map(g=>opt('g:'+g.id,g.nome)).join('')}</optgroup>
   ${(D.enti||[]).length?`<optgroup label="Ente">${D.enti.map(e=>opt('e:'+e.id,e.nome)).join('')}</optgroup>`:''}</select></label>
  <p class="small mut">${D.scope==='*'?'Stai modificando le battute che valgono per tutti. Scegli una galassia o un ente per cambiare solo alcuni momenti (anche il tour) per chi la studia o ne fa parte.'
   :`Stai modificando le battute per ${esc(nomeScope(D,D.scope))}: personalizza solo i momenti che vuoi diversi, gli altri restano come le predefinite. Nell'app vince l'ente, poi la galassia, poi le predefinite. Le battute si leggono anche senza account: niente dati riservati.`}</p>`;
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
  ${scopeHtml(D)}
  <div class="row"><button type="button" class="btn acc" data-a="dxsave"${D.dirty?'':' disabled'}>💾 Salva la bozza</button>${D.dirty?'<span class="small" role="status">Modifiche non salvate</span>':''}</div>
  <form class="row dxpub" id="dxpub"><label class="f">Nota della versione<input name="nota" maxlength="300" placeholder="facoltativa, es. «battute della lezione riviste»"></label>
   <button class="btn acc" type="submit"${D.dirty||ne||!D.bozza?' disabled':''}>Pubblica</button></form>
  <p class="small mut">${D.dirty?'Salva la bozza prima di pubblicare.':ne?'Correggi le battute e le animazioni segnate con ⚠️ prima di pubblicare.':!D.bozza?'Salva la bozza, poi pubblica.':''}</p>
  <div class="seg tabs" role="group" aria-label="Mostra">${F.map(([v,t])=>`<button type="button" data-a="dxfilt" data-v="${v}" aria-pressed="${D.filt===v}">${t}</button>`).join('')}</div></div>
  ${GRUPPI.map(([g,ks])=>{const h=Object.entries(ks).filter(([k])=>D.B[k]).map(([k,q])=>momentoHtml(D,k,q)).join('');return h?`<div class="box"><h3>${esc(g)}</h3>${h}</div>`:'';}).join('')}
  ${(()=>{const altri=Object.keys(D.B).filter(k=>!GRUPPI.some(([,ks])=>k in ks)).map(k=>momentoHtml(D,k,k)).join('');return altri?`<div class="box"><h3>Altri momenti</h3>${altri}</div>`:'';})()}
  ${animHtml(D,MAPPA)}
  ${ramiHtml(D)}
  <div class="box" aria-labelledby="dx-v"><h2 id="dx-v">Versioni pubblicate</h2>
  ${D.versioni.length?`<ul class="logl">${D.versioni.map(v=>`<li><span><b>Versione ${v.versione}</b> · ${H.day(v.il)}${v.da?' · '+esc(v.da):''}${v.da_versione?' · copia della '+v.da_versione:''}${v.nota?' · «'+esc(v.nota)+'»':''}</span>
   ${v.versione!==pubV?`<span><button type="button" class="btn mini" data-a="dxrip" data-v="${v.versione}">Torna a questa versione</button></span>`:'<span class="small mut">in uso</span>'}</li>`).join('')}</ul>`:'<p class="mut">Nessuna versione pubblicata.</p>'}</div>`;
}

/* ---------- eventi (delegati da admin.js) ---------- */
const riga=t=>{const li=t.closest&&t.closest('.dxr');return li?{k:li.dataset.k,i:+li.dataset.i,li}:null;};
const segna=()=>{const D=H.V.dx;if(!D.dirty){D.dirty=true;H.render();}};
export function dexInput(t){
 const D=H.V.dx;if(D&&t.dataset.an)return animInput(t);if(D&&t.dataset.rx)return ramoInput(t);if(!D||t.dataset.dx!=='t')return false;
 const x=riga(t);if(!x)return false;
 const r=MB(D)[x.k].righe[x.i];r.t=t.value;
 const e=erroreRiga(x.k,r,true),p=x.li.querySelector('[id$="-e"]');
 if(p){p.className='small'+(e?' dxerr':' mut');p.textContent=e?'⚠️ '+e:parole(r.t)+' parole';}
 if(e)t.setAttribute('aria-invalid','true');else t.removeAttribute('aria-invalid');
 if(!D.dirty){D.dirty=true;const b=document.querySelector('[data-a=dxsave]');if(b)b.disabled=false;const pb=document.querySelector('#dxpub button');if(pb)pb.disabled=true;}
 return true;
}
export function dexChange(t){
 const D=H.V.dx;if(D&&t.dataset&&t.dataset.an)return animChange(t);if(D&&t.dataset&&t.dataset.rx)return ramoChange(t);if(!D||!t.dataset||!t.dataset.dx||t.dataset.dx==='t')return false;
 if(t.dataset.dx==='scope'){D.scope=t.value;D.open=null;H.render();document.getElementById('dx-scope')?.focus();return true;}
 const m=t.closest('.dxm');if(!m)return false;const k=m.dataset.k;D.open=k;
 if(t.dataset.dx==='posa'){MB(D)[k].posa=t.value;D.dirty=true;H.render();return true;}
 const x=riga(t);if(!x)return false;const r=MB(D)[k].righe[x.i];
 if(t.dataset.dx==='p')r.p=t.value;else if(t.dataset.dx==='f')r.f=t.checked;else if(t.dataset.dx==='fa'){if(t.value)r.fa=t.value;else delete r.fa;}else if(t.dataset.dx==='ok')r.ok=t.checked;
 D.dirty=true;H.render();return true;
}
export function dexToggle(d){const D=H.V.dx;if(D&&d.matches('details.dxramo')){const i=+d.dataset.r;if(d.open)D.openR=i;else if(D.openR===i)D.openR=null;return;}if(D&&d.matches('details.dxm')){if(d.open)D.open=d.dataset.k;else if(D.open===d.dataset.k)D.open=null;}}
export function dexSubmit(f){if(f.id!=='dxpub')return false;pubblica(f);return true;}

async function salva(){
 const V=H.V,D=V.dx,B={};
 for(const [k,m] of Object.entries(D.B))B[k]={...(m.posa?{posa:m.posa}:{}),righe:m.righe.map(pulisci)};
 H.say('Salvo la bozza…');
 const R=(D.R||[]).map(r=>{const x={id:r.id,nome:r.nome.trim(),attivo:r.attivo!==false,evento:r.evento,freq:r.freq,cond:r.cond||{},righe:r.righe.map(x=>{const y=pulisci(x);if(x.img)y.img={f:[...x.img.f],ms:x.img.ms,giri:x.img.giri};return y;})};if(r.azione)x.azione=r.azione;return x;});
 const args=D.ramiOk?{p_battute:B,p_rami:R}:{p_battute:B};if(D.animOk)args.p_anim=animPulita(D.A); // v0.180.0
 if(D.varOk){const VA={};for(const [sc,ms] of Object.entries(D.VAR||{})){const o={};for(const [k,m] of Object.entries(ms||{}))if(m&&m.righe&&m.righe.length)o[k]={...(m.posa?{posa:m.posa}:{}),righe:m.righe.map(pulisci)};if(Object.keys(o).length)VA[sc]=o;}args.p_varianti=VA;} // v0.190.0
 const {error}=await V.sb.rpc('dextera_admin_dex_salva',args);
 if(error){H.status(errD(error),true);return;}
 await loadDex();H.status('Bozza salvata. Nell\'app non cambia niente finché non pubblichi.');
}
async function pubblica(f){
 const V=H.V,D=V.dx;
 if(D.dirty){H.status('Salva la bozza prima di pubblicare.',true);return;}
 if(errori(D)){H.status('Correggi le battute e le animazioni segnate con ⚠️ prima di pubblicare.',true);return;}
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
 if(a.startsWith('dxr')&&a!=='dxrip')return ramoClick(a,b);
 if(a.startsWith('dxan'))return animClick(a,b);
 if(a==='dxrip'){
  if(D.dirty&&!confirm('Le modifiche non salvate vanno perse. Continuare?'))return;
  if(!confirm('Tornare alla versione '+b.dataset.v+'? Diventa la versione in uso nell\'app e anche la bozza.'))return;
  const {data,error}=await V.sb.rpc('dextera_admin_dex_ripristina',{p_versione:Number(b.dataset.v),p_nota:null});
  if(error){H.status(errD(error),true);return;}
  await loadDex();H.status('Ora è in uso la versione '+data+' (uguale alla '+b.dataset.v+').');return;}
 const m=b.closest('.dxm');if(!m)return;const k=m.dataset.k;D.open=k;
 if(a==='dxpers'){MB(D)[k]=JSON.parse(JSON.stringify(D.B[k]));for(const r of MB(D)[k].righe)r.ok=false;D.dirty=true;H.render();document.getElementById(`dx-${k}-0-t`)?.focus();H.say('Momento personalizzato: cambia le battute e ricordati di salvare.');return;}
 if(a==='dxvardel'){if(!confirm('Togliere la personalizzazione di questo momento? Tornano le battute predefinite.'))return;delete MB(D)[k];if(!Object.keys(D.VAR[D.scope]||{}).length)delete D.VAR[D.scope];D.dirty=true;H.render();H.say('Personalizzazione tolta: ricordati di salvare.');return;}
 const M=MB(D)[k];if(!M)return;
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

/* ---------- rilascio 2 (v0.173.0): diramazioni ----------
   Elenco in ordine di precedenza: per un evento vale la prima diramazione attiva le cui condizioni valgono. */
let MAPPA=null;
async function mappa(){
 if(MAPPA)return MAPPA;
 const J=f=>fetch('../content/'+f,{cache:'no-cache'}).then(r=>r.json()).catch(()=>null);
 const [idx,m]=await Promise.all([J('index.json'),J('mappa.json')]);
 const sis=(m?.corsi||[]).map(c=>({id:c.id,nome:c.nome})),pia=[],sat=[];
 for(const c of m?.corsi||[])for(const p of c.pianeti||[]){pia.push({id:p.id,nome:c.nome+' › '+p.nome});for(const s of p.satelliti||[])sat.push({id:s.id,nome:c.nome+' › '+p.nome+' › '+s.nome});}
 return MAPPA={gal:(idx?.percorsi||[]).map(x=>({id:x.id,nome:x.nome})),sis,pia,sat};
}
const LISTE={galassia:'gal',sistema:'sis',pianeta:'pia',satellite:'sat'};
const dm=v=>v?v.slice(3,5)+'/'+v.slice(0,2):'';                 // «12-24» → «24/12»
const md=t=>{const m=/^\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*$/.exec(t||'');return m?String(+m[2]).padStart(2,'0')+'-'+String(+m[1]).padStart(2,'0'):null;};
function ramoHtml(D,r,i){
 const esc=H.esc,E=EVENTI[r.evento],e=erroreRamo(r,true),id=`dxr-${i}`,c=r.cond||{},M=MAPPA||{gal:[],sis:[],pia:[],sat:[]};
 const sel=(k,lista)=>`<label class="f">${esc(CONDIZIONI[k])}<select id="${id}-c-${k}" data-rx="c:${k}"><option value="">qualunque</option>${lista.map(x=>`<option value="${esc(x.id)}"${c[k]===x.id?' selected':''}>${esc(x.nome)}</option>`).join('')}</select></label>`;
 const conds=(E?.cond||[]).map(k=>LISTE[k]?sel(k,M[LISTE[k]]):k==='nuovo'?`<label class="ck"><input type="checkbox" id="${id}-c-nuovo" data-rx="c:nuovo"${c.nuovo?' checked':''}> ${esc(CONDIZIONI.nuovo)}</label>`
  :k==='giorni'?`<label class="f">${esc(CONDIZIONI.giorni)}<input type="number" min="1" max="3650" id="${id}-c-giorni" data-rx="c:giorni" value="${c.giorni??''}" placeholder="qualunque"></label>`
  :`<label class="f">${esc(CONDIZIONI[k])}<input type="text" id="${id}-c-${k}" data-rx="c:${k}" value="${esc(c[k]||'')}" placeholder="qualunque"></label>`).join('');
 const vars=E?E.vars.map(v=>'<code>{'+v+'}</code>'+(v==='nome'&&NOME_DI[r.evento]?' = '+NOME_DI[r.evento]:v==='n'?' = giorni di serie':'')).join(', '):'';
 return `<details class="dxramo" data-r="${i}"${D.openR===i?' open':''}><summary><b>${esc(r.nome||'Senza nome')}</b> <span class="tag">${esc(E?E.nome:'evento da scegliere')}</span>
   <span class="tag">${esc(FREQ[r.freq]||'')}</span>${r.attivo===false?'<span class="tag">spenta</span>':'<span class="tag risolta">attiva</span>'}${e?'<span class="tag dxerr">⚠️</span>':''}</summary>
  <p class="small${e?' dxerr':' mut'}" id="${id}-e" role="status">${e?'⚠️ '+esc(e):'✔ Pronta.'}</p>
  <div class="fgrid"><label class="f">Nome (solo per te)<input type="text" id="${id}-nome" data-rx="nome" maxlength="80" value="${esc(r.nome||'')}"></label>
   <label class="f">Quando scatta<select id="${id}-ev" data-rx="evento">${Object.entries(EVENTI).map(([k,x])=>`<option value="${k}"${k===r.evento?' selected':''}>${esc(x.nome)}</option>`).join('')}</select></label>
   <label class="f">Quante volte<select id="${id}-fq" data-rx="freq">${Object.entries(FREQ).map(([k,t])=>`<option value="${k}"${k===r.freq?' selected':''}>${esc(t)}</option>`).join('')}</select></label>
   <label class="ck"><input type="checkbox" id="${id}-on" data-rx="attivo"${r.attivo!==false?' checked':''}> Attiva</label></div>
  <fieldset><legend>Solo se (vuoto = sempre)</legend><div class="fgrid">${conds}
   <label class="f">Dalle ore<input type="number" min="0" max="23" id="${id}-oda" data-rx="ore:da" value="${c.ore?c.ore.da:''}" placeholder="0–23"></label>
   <label class="f">Alle ore<input type="number" min="1" max="24" id="${id}-oa" data-rx="ore:a" value="${c.ore?c.ore.a:''}" placeholder="1–24"></label>
   <label class="f">Dal giorno (gg/mm)<input type="text" id="${id}-dda" data-rx="date:da" value="${c.date?dm(c.date.da):''}" placeholder="24/12" inputmode="numeric"></label>
   <label class="f">Al giorno (gg/mm)<input type="text" id="${id}-da" data-rx="date:a" value="${c.date?dm(c.date.a):''}" placeholder="26/12" inputmode="numeric"></label></div></fieldset>
  <p class="small mut">${r.righe.length>1?'Dialogo: una battuta dopo l\'altra.':'Una battuta.'} Segnaposto: ${vars||'nessuno'}. DEX tace comunque durante esami e prove.</p>
  <ol class="dxl">${r.righe.map((x,j)=>{const ej=erroreRigaRamo(r.evento,x,true);const rid=`${id}-${j}`;
   return `<li class="dxr${x.ok?' ok':''}" data-j="${j}"><div class="dxb">${img(x.p)}<label class="f"><span class="sr">Battuta ${j+1}</span><textarea id="${rid}-t" data-rx="t" rows="2" maxlength="200">${esc(x.t)}</textarea></label></div>
    <p class="small dxerr" id="${rid}-e">${ej?'⚠️ '+esc(ej):''}</p>
    <div class="row"><label class="f dxp">Posa<select id="${rid}-p" data-rx="p">${POSE.map(p=>`<option value="${p}"${p===x.p?' selected':''}>${NPOSA[p]||p}</option>`).join('')}</select></label>
    <label class="ck"><input type="checkbox" id="${rid}-ok" data-rx="ok"${x.ok?' checked':''}> ✔ Verificata</label>
    <button type="button" class="btn mini" data-a="dxrsu" aria-label="Sposta su la battuta ${j+1}"${j?'':' disabled'}>↑</button><button type="button" class="btn mini" data-a="dxrgiu" aria-label="Sposta giù la battuta ${j+1}"${j<r.righe.length-1?'':' disabled'}>↓</button>
    <button type="button" class="btn mini" data-a="dxrtogli" aria-label="Togli la battuta ${j+1}"${r.righe.length>1?'':' disabled'}>Togli</button></div>${imgHtml(D,x,rid,j)}</li>`;}).join('')}</ol>
  <div class="row"><button type="button" class="btn" data-a="dxrriga"${r.righe.length>=10?' disabled':''}>＋ Aggiungi battuta</button></div>
  ${E&&E.azione?`<fieldset><legend>Pulsante (facoltativo, all'ultima battuta)</legend><div class="fgrid">
   <label class="f">Cosa fa<select id="${id}-ap" data-rx="az:p"><option value="">nessun pulsante</option>${Object.entries(AZIONI).map(([k,t])=>`<option value="${k}"${r.azione?.p===k?' selected':''}>${esc(t)}</option>`).join('')}</select></label>
   ${r.azione?`<label class="f">Testo del pulsante<input type="text" id="${id}-al" data-rx="az:label" maxlength="40" value="${esc(r.azione.label||'')}"></label>`:''}
   ${r.azione?.p==='dxpl'?`<label class="f">Pianeta<select id="${id}-ai" data-rx="az:id"><option value="">scegli</option>${M.pia.map(x=>`<option value="${esc(x.id)}"${r.azione.id===x.id?' selected':''}>${esc(x.nome)}</option>`).join('')}</select></label>`:''}</div></fieldset>`:''}
  <div class="row"><button type="button" class="btn mini" data-a="dxrsopra" aria-label="Più precedenza"${i?'':' disabled'}>↑ Prima</button><button type="button" class="btn mini" data-a="dxrsotto" aria-label="Meno precedenza"${i<D.R.length-1?'':' disabled'}>↓ Dopo</button>
   <button type="button" class="btn bad" data-a="dxrdel">Elimina la diramazione…</button></div></details>`;
}
function ramiHtml(D){
 const esc=H.esc;
 return `<div class="box" aria-labelledby="dx-r"><h2 id="dx-r">Diramazioni</h2>
  <p>Una diramazione fa dire a DEX qualcosa di tuo in un momento preciso: per esempio auguri a Natale aprendo l'Universo, un incoraggiamento sbagliando in un satellite, un traguardo a 30 giorni di serie. Prende il posto della battuta di sempre di quel momento.</p>
  <p class="small mut">Per ogni momento vale la prima diramazione attiva dell'elenco le cui condizioni valgono («↑ Prima» per darle precedenza). Si salvano e si pubblicano insieme alle battute.</p>
  ${D.ramiOk&&!D.imgOk?`<p class="small mut">Per caricare immagini e animazioni serve il file ${esc(SQL_IMG)} sul server: intanto DEX usa le sue pose.</p>`:''}
  ${D.ramiOk?'':`<p class="msg err">Sul server manca il file ${esc(SQL_RAMI)}: le diramazioni non si salvano finché l'autore non lo applica dallo SQL Editor di Supabase.</p>`}
  ${(D.R||[]).length?D.R.map((r,i)=>ramoHtml(D,r,i)).join(''):'<p class="mut">Nessuna diramazione.</p>'}
  <div class="row"><button type="button" class="btn" data-a="dxrnuova"${D.ramiOk?'':' disabled'}>＋ Nuova diramazione</button></div></div>`;
}
const ramoDi=t=>{const d=t.closest&&t.closest('details.dxramo');return d?{i:+d.dataset.r,d}:null;};
function aggiornaErr(D,i){const r=D.R[i],e=erroreRamo(r,true),p=document.getElementById(`dxr-${i}-e`);if(p){p.className='small'+(e?' dxerr':' mut');p.textContent=e?'⚠️ '+e:'✔ Pronta.';}}
function sporca(D){if(!D.dirty){D.dirty=true;const b=document.querySelector('[data-a=dxsave]');if(b)b.disabled=false;const pb=document.querySelector('#dxpub button');if(pb)pb.disabled=true;}}
function campo(r,f,t){
 const c=r.cond||(r.cond={}),num=v=>v===''?null:Number(v);
 if(f==='nome'){r.nome=t.value;return;}
 if(f==='t'||f==='p'||f==='ok'){const j=+t.closest('li').dataset.j;const x=r.righe[j];if(f==='t')x.t=t.value;else if(f==='p')x.p=t.value;else x.ok=t.checked;return;}
 if(f==='evento'){r.evento=t.value;const E=EVENTI[r.evento];for(const k of Object.keys(c))if(!['ore','date'].includes(k)&&!E.cond.includes(k))delete c[k];if(!E.azione)delete r.azione;return;}
 if(f==='freq'){r.freq=t.value;return;}
 if(f==='attivo'){r.attivo=t.checked;return;}
 if(f.startsWith('c:')){const k=f.slice(2);const v=k==='nuovo'?t.checked||null:k==='giorni'?num(t.value):t.value.trim()||null;if(v==null||v===false)delete c[k];else c[k]=v;return;}
 if(f.startsWith('ore:')){const o=c.ore||{},k=f.slice(4);o[k]=num(t.value);if(o.da==null&&o.a==null)delete c.ore;else c.ore={da:o.da??0,a:o.a??24,[k]:o[k]??(k==='da'?0:24)};return;}
 if(f.startsWith('date:')){const o=c.date||{},k=f.slice(5),v=md(t.value);if(!t.value.trim()){delete o[k];}else o[k]=v||'??-??';if(!o.da&&!o.a)delete c.date;else c.date={da:o.da||'01-01',a:o.a||'12-31'};return;}
 if(f==='az:p'){r.azione=t.value?{p:t.value,label:r.azione?.label||(t.value==='rip'?'Ripasso':t.value==='cont'?'Continua':'Vai al pianeta')}:null;if(!r.azione)delete r.azione;return;}
 if(f==='az:label'){if(r.azione)r.azione.label=t.value;return;}
 if(f==='az:id'){if(r.azione)r.azione.id=t.value;return;}
}
function ramoInput(t){
 const D=H.V.dx,x=ramoDi(t);if(!x)return false;const f=t.dataset.rx;
 if(f==='img:ms'||f==='img:giri'){const li=t.closest('li[data-j]'),r=D.R[x.i],g=r.righe[+li.dataset.j].img;if(g){g[f.slice(4)]=t.value===''?NaN:Number(t.value);sporca(D);aggiornaErr(D,x.i);const e=erroreRigaRamo(r.evento,r.righe[+li.dataset.j],true),p=li.querySelector('[id$="-e"]');if(p)p.textContent=e?'⚠️ '+e:'';const im=li.querySelector('img[data-fr]');if(im&&g.ms>=60){im.dataset.ms=g.ms;im.dataset.giri=g.giri|0;delete im.dataset.t0;}}return true;}
 if(!['nome','t','az:label','c:giorni','c:struttura','ore:da','ore:a','date:da','date:a'].includes(f))return false;
 campo(D.R[x.i],f,t);sporca(D);aggiornaErr(D,x.i);
 if(f==='t'){const li=t.closest('li[data-j]'),r=D.R[x.i],e=erroreRigaRamo(r.evento,r.righe[+li.dataset.j],true),p=li.querySelector('[id$="-e"]');if(p)p.textContent=e?'⚠️ '+e:'';}
 return true;
}
function ramoChange(t){
 const D=H.V.dx,x=ramoDi(t);if(!x)return false;
 if(t.dataset.rx==='img:file'){carica(D,x.i,+t.closest('li[data-j]').dataset.j,[...t.files]);t.value='';return true;}
 if(t.dataset.rx==='img:ms'||t.dataset.rx==='img:giri')return true;D.openR=x.i;campo(D.R[x.i],t.dataset.rx,t);D.dirty=true;H.render();return true;
}
function ramoClick(a,b){
 const D=H.V.dx;
 if(a==='dxrnuova'){D.R.push({id:'r'+Date.now().toString(36),nome:'',attivo:true,evento:'universo',freq:'una',cond:{},righe:[{t:'',p:'curioso',ok:false}]});D.openR=D.R.length-1;D.dirty=true;H.render();document.getElementById(`dxr-${D.openR}-nome`)?.focus();return;}
 const x=ramoDi(b);if(!x)return;const r=D.R[x.i];D.openR=x.i;
 if(a==='dxrdel'){if(!confirm('Eliminare la diramazione «'+(r.nome||'senza nome')+'»? Si toglie dall\'app alla prossima pubblicazione.'))return;D.R.splice(x.i,1);D.openR=null;D.dirty=true;H.render();H.say('Diramazione eliminata: ricordati di salvare.');return;}
 if(a==='dxrsopra'||a==='dxrsotto'){const j=a==='dxrsopra'?x.i-1:x.i+1;if(j<0||j>=D.R.length)return;[D.R[x.i],D.R[j]]=[D.R[j],D.R[x.i]];D.openR=j;D.dirty=true;H.render();document.querySelector(`details.dxramo[data-r="${j}"] [data-a=${a}]`)?.focus();return;}
 if(a==='dxrriga'){if(r.righe.length>=10)return;r.righe.push({t:'',p:r.righe[r.righe.length-1]?.p||'curioso',ok:false});D.dirty=true;H.render();document.getElementById(`dxr-${x.i}-${r.righe.length-1}-t`)?.focus();return;}
 const li=b.closest('li[data-j]');if(!li)return;const j=+li.dataset.j;
 if(a==='dxrimgx'){if(!confirm('Togliere l\'immagine da questa battuta? DEX torna alla posa scelta.'))return;delete r.righe[j].img;D.dirty=true;H.render();return;}
 if(a==='dxrtogli'){if(r.righe.length<2)return;r.righe.splice(j,1);D.dirty=true;H.render();return;}
 if(a==='dxrsu'||a==='dxrgiu'){const k=a==='dxrsu'?j-1:j+1;if(k<0||k>=r.righe.length)return;[r.righe[j],r.righe[k]]=[r.righe[k],r.righe[j]];D.dirty=true;H.render();document.getElementById(`dxr-${x.i}-${k}-t`)?.focus();return;}
}

/* ---------- rilascio 3 (v0.174.0): immagini e animazioni caricate ----------
   Ogni file va nell'archivio pubblico dextera-dex con il nome = sha256 del contenuto (stesso file = stesso nome, niente doppioni). Anteprime come
   blob: (la CSP del gestionale non permette immagini da Supabase). Più file insieme = animazione, nell'ordine dei nomi dei file. */
const ANTE=new Map(),TIPI={'image/webp':'webp','image/png':'png','image/jpeg':'jpg'},MAXB=524288;
async function anteprime(rami){
 const ps=percorsiDi(rami).filter(p=>!ANTE.has(p));if(!ps.length)return;
 await Promise.all(ps.map(async p=>{try{const r=await fetch(urlPubblico(p),{cache:'no-cache'});if(r.ok)ANTE.set(p,URL.createObjectURL(await r.blob()));}catch(e){}}));
 if(H.V.dx&&H.V.tab==='dex')H.render();
}
function imgHtml(D,x,rid,j){
 if(!D.imgOk&&!x.img)return '';
 const g=x.img,esc=H.esc;let h='<div class="dxim">';
 if(g&&Array.isArray(g.f)){
  const u=g.f.map(p=>ANTE.get(p));const tutte=u.every(Boolean);
  const anim=g.f.length>1&&tutte&&!matchMedia('(prefers-reduced-motion: reduce)').matches;if(anim)animaDex();
  h+=`<div class="row">${tutte?`<img class="dex dxcus" src="${u[anim?0:u.length-1]}"${anim?` data-fr="${u.join(' ')}" data-ms="${g.ms}" data-giri="${g.giri|0}"`:''} width="64" height="64" alt="Anteprima${g.f.length>1?' dell\'animazione':' dell\'immagine'}">`:'<span class="mut small">Anteprima in arrivo…</span>'}
   <span class="small">${g.f.length>1?`Animazione di ${g.f.length} immagini`:'Immagine ferma'}${g.f.length>1?` · <span class="dxfr">${u.map((v,k)=>v?`<img src="${v}" width="28" height="28" alt="Immagine ${k+1}">`:'').join('')}</span>`:''}</span></div>`;
  if(g.f.length>1)h+=`<div class="fgrid"><label class="f">Ogni immagine (ms)<input type="number" min="60" max="2000" step="10" id="${rid}-ms" data-rx="img:ms" value="${Number.isFinite(g.ms)?g.ms:''}"></label>
   <label class="f">Quante volte (0 = sempre)<input type="number" min="0" max="20" id="${rid}-gi" data-rx="img:giri" value="${Number.isFinite(g.giri)?g.giri:''}"></label></div>
   <p class="small mut">Con «riduci movimento» attivo si vede solo l'ultima immagine.</p>`;
  h+=`<div class="row"><button type="button" class="btn mini" data-a="dxrimgx">Togli l'immagine</button>`;
 }else h+='<div class="row">';
 if(D.imgOk)h+=`<label class="btn mini" for="${rid}-f">🖼 ${g?'Sostituisci':'Immagine o animazione'}…</label><input type="file" class="sr" id="${rid}-f" data-rx="img:file" multiple accept="image/webp,image/png,image/jpeg">`;
 h+=`</div>${g?'':`<p class="small mut">Facoltativa: un file = immagine ferma; da 2 a 12 file = animazione, nell'ordine dei nomi. WebP, PNG o JPEG, al massimo 512 KB l'uno; quadrata, sfondo trasparente. Senza, DEX usa la posa.</p>`}</div>`;
 return h;
}
async function carica(D,i,j,files){
 if(!files.length)return;
 if(files.length>12){H.status('Al massimo 12 immagini per un\'animazione.',true);return;}
 files.sort((a,b)=>a.name.localeCompare(b.name,'it',{numeric:true}));
 for(const f of files){if(!TIPI[f.type]){H.status('«'+f.name+'»: solo WebP, PNG o JPEG.',true);return;}if(f.size>MAXB){H.status('«'+f.name+'» supera 512 KB: rimpiccioliscila (bastano 256×256 px).',true);return;}}
 H.status('Carico '+files.length+(files.length>1?' immagini…':' immagine…'));
 const ps=[];
 for(const f of files){
  const b=await f.arrayBuffer(),p='img/'+await sha256(b)+'.'+TIPI[f.type];
  if(!IMG_RE.test(p)){H.status('Nome del file non valido.',true);return;}
  const {error}=await H.V.sb.storage.from('dextera-dex').upload(p,new Blob([b],{type:f.type}),{contentType:f.type,upsert:true,cacheControl:'31536000'});
  if(error){H.status('Caricamento non riuscito: '+(error.message||error),true);return;}
  if(!ANTE.has(p))ANTE.set(p,URL.createObjectURL(f));ps.push(p);
 }
 const r=D.R[i];if(!r||!r.righe[j])return;
 const old=r.righe[j].img;r.righe[j].img={f:ps,ms:old?.ms||150,giri:old?.giri??0};
 D.openR=i;D.dirty=true;H.render();H.status(ps.length>1?'Animazione caricata: ricordati di salvare.':'Immagine caricata: ricordati di salvare.');
}
