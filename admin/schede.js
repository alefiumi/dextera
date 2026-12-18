/* v0.230.0 (Corso Standard ABA, fase 6, docs/corso-standard-aba/piano-codice.md): editor delle schede di «Leggi e guarda» e della strategia
   di un satellite. Vale per qualunque satellite di qualunque galassia (anche dello staff dell'ente, sulle sue materie). Si apre da Struttura:
   Mappa dei corsi → satellite → «📖 Leggi e guarda», o dall'albero delle galassie. Le schede vanno nella bozza della struttura come campi
   «leggi» ({sezioni: [{titolo, testo, lunga?, misura?}], registrazione?}) e «strategia» della riga del satellite (ambito 'mappa'); il server
   le controlla (20270211090000_dextera_schede.sql: al massimo 20 schede, niente HTML) e «Pubblica» le porta nell'app, sopra quelle dei file
   (js/struttura.js). Testo formattato con md() di js/studia-testo.js, come nell'app. Il contatore delle parole avvisa sopra 60 (consigliate) e
   70 parole, e oltre 10 schede; l'anteprima mostra la scheda come nel carosello del telefono (js/carosello.js), con la misura del carattere.
   v0.231.0 (fase 7): «＋ Video». Una scheda video ha nella bozza solo {tipo:'video', titolo, video: <id del contenuto di Studia>,
   sottotitoli, domanda}; indirizzo di YouTube, minuti, pagamento, prodotto, «attivo» e il segno «visto» stanno nel contenuto di Studia
   (study_items con «scheda», file 20270212090000_dextera_video_schede.sql), che «Salva nella bozza» crea o aggiorna prima della riga
   (dextera_admin_scheda_video). Il segno «visto» si mette con dextera_studia_visto, come in Studia; un video si attiva solo dopo. Per ora
   solo gli amministratori di Dextera (lo staff dell'ente nella fase 9). */
import {F,S,rowOf,vistaSx,rawI,rpcN,errS,loadStruttura,clone,canon,hh} from './struttura.js';
import {quizFiles} from './domande.js';
import {md,ytId} from '../js/studia-testo.js';

const MAX=20,CONS=10,PAR_OK=60,PAR_MAX=70;
const MIS=[['piccolo','Piccolo'],['medio','Medio (come di solito)'],['grande','Grande']];
const HTML_RE=/<[A-Za-z/!?]/;
const SQLV='supabase/migrations/20270212090000_dextera_video_schede.sql';
const LINGUE=[['it','Italiano'],['en','Inglese']];
const isV=z=>z&&z.tipo==='video';
const isD=z=>z&&z.tipo==='domanda'; // v0.241.0 (fase G5): domanda come scheda a sé
/* v0.241.0: domanda dopo un video o come scheda a sé: scelta (la prima risposta è la giusta, dà XP solo dopo un video), scala Likert 1–5 o
   risposta aperta (senza risposta giusta: niente XP, va solo nel registro delle risposte) */
const KD=[['','Scelta multipla (la prima risposta è la giusta)'],['likert','Scala da 1 a 5 (Likert)'],['aperta','Risposta aperta (testo breve)']];
const normD=d=>{if(!d||!String(d.d||'').trim())return null;const t=String(d.d).trim();
 if(d.k==='likert'){const y={k:'likert',d:t};if(String(d.min||'').trim())y.min=String(d.min).trim();if(String(d.max||'').trim())y.max=String(d.max).trim();return y;}
 if(d.k==='aperta')return {k:'aperta',d:t};
 const y={d:t,o:(d.o||[]).map(o=>String(o).trim()).filter(Boolean)};if(String(d.x||'').trim())y.x=String(d.x).trim();return y;};
const domStato=d=>d?{k:d.k||'',d:d.d||'',o:[...(d.o||[])],x:d.x||'',min:d.min||'',max:d.max||''}:null;
function errD(d,lab,E){
 if(!d.d.trim())E.push(`${lab}: manca il testo della domanda.`);else if(d.d.trim().length>500)E.push(`${lab}: domanda oltre 500 caratteri.`);
 if(d.k==='likert'){if((d.min||'').length>40||(d.max||'').length>40)E.push(`${lab}: etichette della scala al massimo 40 caratteri.`);
  if([d.d,d.min||'',d.max||''].some(t=>HTML_RE.test(t)))E.push(`${lab}: niente HTML nella domanda.`);return;}
 if(d.k==='aperta'){if(HTML_RE.test(d.d))E.push(`${lab}: niente HTML nella domanda.`);return;}
 const o=d.o.map(x=>x.trim()).filter(Boolean);
 if(o.length<2)E.push(`${lab}: la domanda vuole almeno 2 risposte (la prima è la giusta).`);
 if(new Set(o.map(x=>x.toLowerCase())).size!==o.length)E.push(`${lab}: risposte uguali.`);
 if(o.some(x=>x.length>200))E.push(`${lab}: una risposta supera 200 caratteri.`);
 if((d.x||'').length>600)E.push(`${lab}: spiegazione oltre 600 caratteri.`);
 if([d.d,d.x||'',...o].some(t=>HTML_RE.test(t)))E.push(`${lab}: niente HTML nella domanda.`);
}
function domForm(d,esc){
 const o=[...d.o];const want=Math.max(3,Math.min(5,o.filter(t=>String(t).trim()).length+1));while(!d.k&&o.length<want)o.push('');
 return `<label class="f">Tipo di domanda<select id="lgdk">${KD.map(([k,t])=>`<option value="${k}"${(d.k||'')===k?' selected':''}>${t}</option>`).join('')}</select></label>
  <label class="f">Domanda<textarea id="lgvd" rows="2" maxlength="500">${esc(d.d)}</textarea></label>
  ${d.k==='likert'?`<div class="row"><label class="f">Etichetta di 1<input type="text" id="lglmin" maxlength="40" value="${esc(d.min)}" placeholder="per niente"></label><label class="f">Etichetta di 5<input type="text" id="lglmax" maxlength="40" value="${esc(d.max)}" placeholder="moltissimo"></label></div>
   <p class="small mut">Lo studente sceglie da 1 a 5; nessuna risposta è giusta: va solo nel registro delle risposte, senza XP.</p>`
  :d.k==='aperta'?`<p class="small mut">Lo studente scrive una risposta breve (al massimo 300 caratteri): va nel registro delle risposte, senza XP. Dopo 1 anno di inattività il testo si cancella.</p>`
  :`${o.map((t,k)=>`<label class="f">${k?'Risposta sbagliata '+k:'Risposta giusta'}<input type="text" data-lgvo="${k}" maxlength="200" value="${esc(t)}"></label>`).join('')}
   <label class="f">Spiegazione (facoltativa)<textarea id="lgvx" rows="2" maxlength="600">${esc(d.x||'')}</textarea></label>`}`;
}
function leggiDom(d){const g=id=>document.getElementById(id);if(!d)return;
 if(g('lgdk'))d.k=g('lgdk').value;if(g('lgvd'))d.d=g('lgvd').value;if(g('lgvx'))d.x=g('lgvx').value;if(g('lglmin'))d.min=g('lglmin').value;if(g('lglmax'))d.max=g('lglmax').value;
 const os=[...document.querySelectorAll('[data-lgvo]')];if(os.length)d.o=os.map(e=>e.value);}
const anteD=(d,esc)=>!d||!d.d?'':d.k==='likert'?`<p><b>❓ ${esc(d.d)}</b></p><p class="small">1 (${esc(d.min||'per niente')}) · 2 · 3 · 4 · 5 (${esc(d.max||'moltissimo')})</p>`
 :d.k==='aperta'?`<p><b>❓ ${esc(d.d)}</b></p><p class="small mut">[casella per scrivere la risposta]</p>`
 :`<p><b>❓ ${esc(d.d)}</b></p><ol type="A">${d.o.filter(o=>o.trim()).map((o,k)=>`<li>${esc(o)}${k?'':' ✓'}</li>`).join('')}</ol>`;
// contenuti di Studia (per i video delle schede: indirizzo, minuti, pagamento, visto) e prodotti, letti una volta per apertura dell'editor
const VD={items:new Map(),prodotti:[],ok:false};
// v0.233.0: con il permesso «schede» di una galassia (S().corso) le stesse azioni sui video passano dalle funzioni dextera_corso_*
const vrpc=(n,a)=>{const g=S()?.corso,H=hh();if(!g)return H.V.sb.rpc(n,a);
 const m={dextera_admin_studia:'dextera_corso_video',dextera_admin_scheda_video:'dextera_corso_scheda_video',dextera_studia_visto:'dextera_corso_video_visto'};
 return H.V.sb.rpc(m[n],{p_galassia:g,...a});};
async function loadVid(){
 const H=hh();const {data,error}=await vrpc('dextera_admin_studia');
 if(error){VD.ok=false;return;}
 VD.items=new Map((data?.items||[]).map(i=>[String(i.id),i]));VD.prodotti=data?.prodotti||[];VD.ok=true;
}
// stato di modifica di una scheda video: i campi del contenuto di Studia in _v
const vState=z=>{const i=z.video?VD.items.get(String(z.video)):null;
 return {url:i?.video||'',minuti:i?.minuti??'',pagamento:!!i?.pagamento,prodotto:i?.prodotto||'',attivo:!!i?.attivo,visto_il:i?.visto_il||null,visto_nome:i?.visto_nome||'',trovato:!!i};};
export const parole=t=>String(t||'').replace(/[*#•]/g,' ').split(/\s+/).filter(w=>/[\p{L}\p{N}]/u.test(w)).length;

// corso del satellite (nella mappa dei file, o nella bozza per un satellite nuovo)
function corsoDi(sid){const W=vistaSx();let x=rawI().get(sid)||W.I.get(sid);while(x&&x.par){const id=x.par.id;x=rawI().get(id)||W.I.get(id);}return x?.n||null;}
// schede e strategia dei file: content/<quiz>.json (aba.json, luiss.json…), altrimenti content/mappa.json
function base(sid){
 const c=corsoDi(sid),f=c&&(c.quiz||(c.id==='ucbm'?'ucbm.json':null)),d=f?F.quiz?.[f]:null,raw=rawI().get(sid)?.n||{};
 return {leggi:d?.leggi?.[sid]||raw.leggi||null,strategia:d?.strategie?.[sid]??raw.strategia??''};
}
// valore in uso nella bozza: la riga del satellite, se ha il campo; altrimenti i file
function attuale(sid){
 const b=base(sid),r=rowOf('mappa',sid),d=r?.dati||{};
 return {leggi:'leggi' in d?d.leggi:b.leggi,strategia:'strategia' in d?(d.strategia||''):b.strategia,cambiato:'leggi' in d||'strategia' in d,b};
}
export const contaSchede=sid=>F.quiz?((attuale(sid).leggi?.sezioni)||[]).length:null;
// forma canonica per confrontare con i file
const normV=z=>{const y={tipo:'video',titolo:String(z.titolo||'').trim(),video:Number(z.video)};const c=z.sottotitoli;if(c&&c!=='it')y.sottotitoli=c;
 const d=normD(z.domanda);if(d)y.domanda=d;return y;};
const norm=L=>{const sz=((L&&L.sezioni)||[]).map(z=>{if(isV(z))return normV(z);if(isD(z))return {tipo:'domanda',titolo:String(z.titolo||'').trim(),domanda:normD(z.domanda)};const y={titolo:String(z.titolo||'').trim(),testo:String(z.testo||'').replace(/\r/g,'').replace(/\s+$/,'')};if(z.lunga)y.lunga=true;if(z.misura==='piccolo'||z.misura==='grande')y.misura=z.misura;return y;});
 if(!sz.length)return null;const o={sezioni:sz};if(L.registrazione&&String(L.registrazione).trim())o.registrazione=String(L.registrazione).trim();return o;};

export async function apriSchede(sid){
 const X=S(),H=hh();if(!X)return;
 if(!F.Q){H.say('Leggo le schede dei file…');try{await quizFiles();}catch(e){}H.say('');}
 if(!X.ente)await loadVid(); // v0.231.0: video delle schede
 const W=vistaSx(),x=W.I.get(sid);if(!x||x.tipo!=='satellite')return;
 const A=attuale(sid);
 X.edit=null;
 X.lg={sid,nome:x.n.nome,sezioni:clone(A.leggi?.sezioni||[]).map(z=>isV(z)?{tipo:'video',titolo:z.titolo||'',video:z.video,sottotitoli:z.sottotitoli||'it',domanda:domStato(z.domanda),_v:vState(z)}:isD(z)?{tipo:'domanda',titolo:z.titolo||'',domanda:domStato(z.domanda)||{k:'likert',d:'',o:[],x:'',min:'',max:''}}:({titolo:z.titolo||'',testo:z.testo||'',lunga:!!z.lunga,misura:z.misura||'medio'})),
  registrazione:A.leggi?.registrazione||'',strategia:A.strategia||'',i:0,pv:0,dirty:false,cambiato:A.cambiato};
 H.render();document.getElementById('lg-t')?.focus();
}
export const schedeDirty=()=>!!S()?.lg?.dirty;

function problemi(L){
 const E=[],A=[];
 if(L.sezioni.length>MAX)E.push(`Al massimo ${MAX} schede (ora ${L.sezioni.length}).`);
 else if(L.sezioni.length>CONS)A.push(`${L.sezioni.length} schede: ne sono consigliate al massimo ${CONS}. Valuta di dividere l'argomento.`);
 L.sezioni.forEach((z,i)=>{const n=i+1;
  if(isV(z)){const v=z._v||{},d=z.domanda;
   if(!z.titolo.trim())E.push(`Video ${n}: manca il titolo.`);else if(z.titolo.trim().length>120)E.push(`Video ${n}: titolo oltre 120 caratteri.`);
   if(HTML_RE.test(z.titolo))E.push(`Video ${n}: niente HTML nel titolo.`);
   if(!ytId(v.url))E.push(`Video ${n}: indirizzo di YouTube mancante o non riconosciuto.`);
   if(v.minuti!==''&&!(+v.minuti>0&&+v.minuti<=600))E.push(`Video ${n}: minuti tra 0,1 e 600.`);
   if(v.attivo&&!v.visto_il)E.push(`Video ${n}: si attiva solo dopo il segno «visto» del docente.`);
   if(d)errD(d,`Video ${n}`,E);
   if(!v.visto_il)A.push(`Video ${n} «${z.titolo.trim()||'senza titolo'}»: manca il segno «visto» del docente (finché non è attivo gli studenti non lo vedono).`);
   else if(!v.attivo)A.push(`Video ${n} «${z.titolo.trim()||'senza titolo'}»: non attivo, gli studenti non lo vedono.`);
   return;}
  if(isD(z)){if(!z.titolo.trim())E.push(`Domanda ${n}: manca il titolo.`);else if(z.titolo.trim().length>120)E.push(`Domanda ${n}: titolo oltre 120 caratteri.`);
   if(HTML_RE.test(z.titolo))E.push(`Domanda ${n}: niente HTML nel titolo.`);errD(z.domanda,`Domanda ${n}`,E);return;}
  if(!z.titolo.trim())E.push(`Scheda ${n}: manca il titolo.`);else if(z.titolo.trim().length>120)E.push(`Scheda ${n}: titolo oltre 120 caratteri.`);
  if(!z.testo.trim())E.push(`Scheda ${n}: manca il testo.`);else if(z.testo.trim().length>2000)E.push(`Scheda ${n}: testo oltre 2000 caratteri.`);
  if(HTML_RE.test(z.titolo)||HTML_RE.test(z.testo))E.push(`Scheda ${n}: niente HTML (usa la barra: grassetto, corsivo, elenchi).`);
  const p=parole(z.testo);if(p>PAR_MAX&&!z.lunga)A.push(`Scheda ${n} «${z.titolo.trim()||'senza titolo'}»: ${p} parole (al massimo ${PAR_MAX}, consigliate ${PAR_OK}). Accorciala, dividila in due o segnala «scheda lunga».`);});
 if(HTML_RE.test(L.registrazione))E.push('Registrazione: niente HTML.');
 if(L.registrazione.length>200)E.push('Registrazione: al massimo 200 caratteri.');
 if(HTML_RE.test(L.strategia))E.push('Strategia: niente HTML.');
 if(L.strategia.trim().length>2000)E.push('Strategia: al massimo 2000 caratteri.');
 return {E,A};
}
const parTxt=p=>p>PAR_MAX?`⚠️ ${p} parole: troppe (al massimo ${PAR_MAX}, consigliate ${PAR_OK})`:p>PAR_OK?`${p} parole: sopra le ${PAR_OK} consigliate`:`${p} parole`;
const parCls=p=>p>PAR_MAX?'bad':p>PAR_OK?'warn':'';

function anteprima(L){
 const H=hh(),esc=H.esc,n=L.sezioni.length;
 if(!n)return '<p class="small mut">Nessuna scheda: nell\'app il pulsante «📖 Leggi e guarda» non compare.</p>';
 const i=Math.max(0,Math.min(n-1,L.pv)),z=L.sezioni[i],m=z.misura==='piccolo'||z.misura==='grande'?' m-'+z.misura:'';
 const sec=isV(z)?`<section class="lgs"><h3>🎬 ${esc(z.titolo||'(senza titolo)')}</h3><p class="small mut">Video${z._v?.minuti?' · '+esc(String(z._v.minuti).replace('.',','))+' min':''}${z.domanda?' · poi una domanda':''}${z._v?.pagamento?' · 🔒 riservato':''}</p>
   ${ytId(z._v?.url)?`<div class="stv" id="lgvp"><button type="button" class="btn" data-a="sxlgvp" style="position:absolute;inset:0;margin:auto;width:max-content;height:max-content">▶ Anteprima del video</button></div><p class="small mut">Il lettore si carica solo dopo il tocco, come nell'app.</p>`:'<p class="small mut">Incolla l\'indirizzo di YouTube.</p>'}
   ${anteD(z.domanda,esc)}</section>`
  :isD(z)?`<section class="lgs"><h3>💬 ${esc(z.titolo||'(senza titolo)')}</h3><div class="lgb">${anteD(z.domanda,esc)}</div></section>`
  :`<section class="lgs${z.lunga?' lunga':''}${m}"><h3>${esc(z.titolo||'(senza titolo)')}</h3><div class="lgb">${md(z.testo)}</div>${z.lunga?'<p class="lgl">↕ Scheda lunga: scorri per leggerla tutta</p>':''}</section>`;
 return `<div class="lgph" aria-label="Anteprima come sul telefono">
   <div class="lgk">📖 Leggi e guarda</div><div class="lgh">${esc(L.nome)}</div>
   <div class="lgbar" aria-hidden="true"><i style="width:${((i+1)/(n+1)*100).toFixed(1)}%"></i></div>
   <div class="lgn">${i+1} di ${n+1}</div>
   ${sec}
  </div>
  <div class="row"><button type="button" class="btn" data-a="sxlgpv"${i?'':' disabled'}>‹ Indietro</button><button type="button" class="btn" data-a="sxlgnx"${i<n-1?'':' disabled'}>Avanti ›</button></div>`;
}

function videoForm(z,i,esc){
 const v=z._v,d=z.domanda;
 const prod=VD.prodotti;
 return `<div class="lgform lgvid">
  <h3>Video ${i+1}</h3>
  <label class="f">Titolo<input type="text" id="lgtit" maxlength="120" value="${esc(z.titolo)}"></label>
  <label class="f">Indirizzo di YouTube<input type="url" id="lgvurl" value="${esc(v.url?'https://youtu.be/'+v.url:'')}" placeholder="https://www.youtube.com/watch?v=…" aria-describedby="lgvurl-d"></label>
  <span class="small ${v.url&&!ytId(v.url)?'bad':'mut'}" id="lgvurl-d">${v.url&&!ytId(v.url)?'Indirizzo non riconosciuto.':'L\'id del video resta sul server: lo riceve solo chi ha l\'accesso.'}</span>
  <label class="f">Minuti (facoltativo)<input type="number" id="lgvmin" min="0.1" max="600" step="0.1" value="${esc(v.minuti)}"></label>
  <label class="f">Sottotitoli<select id="lgvcc">${LINGUE.map(([c,t])=>`<option value="${c}"${(z.sottotitoli||'it')===c?' selected':''}>${t}</option>`).join('')}</select></label>
  <label class="ck"><input type="checkbox" id="lgvpag"${v.pagamento?' checked':''}> Video riservato (a pagamento)</label>
  ${v.pagamento?`<label class="f">Chi lo vede<select id="lgvprod"><option value="">Chi ha un prodotto che sblocca questo sistema</option>${prod.map(p=>`<option value="${esc(p.id)}"${v.prodotto===p.id?' selected':''}>Chi ha «${esc(p.nome)}»</option>`).join('')}</select></label>`:''}
  <p class="small">${v.visto_il?`✔ Visto da ${esc(v.visto_nome||'un docente')} il ${esc(new Date(v.visto_il).toLocaleDateString('it'))}`:'Non ancora visto da un docente.'}</p>
  <div class="row">${z.video&&v.trovato&&!v.visto_il?'<button type="button" class="btn" data-a="sxlgvisto">✔ Ho visto il video: segna come visto</button>':''}${!z.video?'<span class="small mut">Salva nella bozza, poi segna il video come visto e attivalo.</span>':''}</div>
  <label class="ck"><input type="checkbox" id="lgvatt"${v.attivo?' checked':''}${v.visto_il?'':' disabled'}> Attivo (gli studenti lo vedono)</label>
  <label class="ck"><input type="checkbox" id="lgvdom"${d?' checked':''}> Domanda dopo il video (con la scelta multipla la risposta giusta dà XP; il video da solo no)</label>
  ${d?domForm(d,esc):''}
 </div>`;
}

export function schedeHtml(){
 const X=S(),L=X?.lg;if(!L)return '';
 const H=hh(),esc=H.esc,n=L.sezioni.length,z=L.sezioni[L.i],{E,A}=problemi(L),p=z&&!isV(z)?parole(z.testo):0;
 return `<div class="box lged" id="sxlg" aria-labelledby="lg-t"><h2 id="lg-t" tabindex="-1">📖 Leggi e guarda · ${esc(L.nome)}</h2>
  <p class="small mut">${esc(L.sid)} · ${n} ${n===1?'scheda':'schede'} · ${L.cambiato?'cambiate nella bozza':'come nei file'}${L.dirty?' · <b>modifiche non salvate</b>':''}. Una idea per scheda, ${PAR_OK} parole consigliate (al massimo ${PAR_MAX}); al massimo ${CONS} schede consigliate. I testi scritti con l'AI restano «da verificare».</p>
  ${E.length?`<div class="msg err" role="alert"><b>Da correggere prima di salvare</b><ul>${E.map(e=>`<li>${esc(e)}</li>`).join('')}</ul></div>`:''}
  ${A.length?`<div class="msg"><b>Da controllare</b><ul>${A.map(e=>`<li>${esc(e)}</li>`).join('')}</ul></div>`:''}
  <div class="lgcols">
   <div class="lgsx">
    <h3>Schede</h3>
    ${n?`<ol class="lgl1">${L.sezioni.map((s,k)=>{const q=parole(s.testo);return `<li${k===L.i?' class="on"':''}><button type="button" class="lgsel" data-a="sxlgsel" data-v="${k}" aria-current="${k===L.i?'true':'false'}">${k+1}. ${isV(s)?'🎬 ':isD(s)?'💬 ':''}<span data-lgt="${k}">${esc(s.titolo||'(senza titolo)')}</span> ${isV(s)?`<span class="small" data-lgw="${k}">video${s.domanda?' e domanda':''}</span>`:isD(s)?`<span class="small" data-lgw="${k}">domanda</span>`:`<span class="small ${parCls(q)}" data-lgw="${k}">${q} parole</span>`}</button>
      <span class="row lgmv"><button type="button" class="btn" data-a="sxlgsu" data-v="${k}"${k?'':' disabled'} aria-label="Sposta su la scheda ${k+1}">↑</button><button type="button" class="btn" data-a="sxlggiu" data-v="${k}"${k<n-1?'':' disabled'} aria-label="Sposta giù la scheda ${k+1}">↓</button><button type="button" class="btn lgdel" data-a="sxlgdel" data-v="${k}" aria-label="Togli la scheda ${k+1}">✕</button></span></li>`;}).join('')}</ol>`:'<p class="small mut">Nessuna scheda.</p>'}
    <div class="row"><button type="button" class="btn" data-a="sxlgadd"${n>=MAX?' disabled':''}>＋ Aggiungi una scheda</button><button type="button" class="btn" data-a="sxlgaddv"${n>=MAX||X.ente||!VD.ok?' disabled':''}>＋ Video</button><button type="button" class="btn" data-a="sxlgaddd"${n>=MAX?' disabled':''}>＋ Domanda</button></div>
    ${X.ente?'<p class="small mut">I video delle schede li aggiunge per ora l\'amministratore di Dextera.</p>':!VD.ok?'<p class="small mut">Non riesco a leggere i contenuti di Studia: i video non si possono aggiungere ora.</p>':''}
    ${z&&isV(z)?videoForm(z,L.i,esc):z&&isD(z)?`<div class="lgform"><h3>Domanda ${L.i+1}</h3>
     <label class="f">Titolo della scheda<input type="text" id="lgtit" maxlength="120" value="${esc(z.titolo)}" placeholder="Per esempio: Come ti senti?"></label>${domForm(z.domanda,esc)}</div>`:z?`<div class="lgform">
     <h3>Scheda ${L.i+1}</h3>
     <label class="f">Titolo<input type="text" id="lgtit" maxlength="120" value="${esc(z.titolo)}"></label>
     <div class="row" role="toolbar" aria-label="Formato del testo" style="gap:4px"><button type="button" class="btn" data-a="sxlgfmt" data-v="b"><b>G</b><span class="sr"> grassetto</span></button><button type="button" class="btn" data-a="sxlgfmt" data-v="i"><i>C</i><span class="sr"> corsivo</span></button><button type="button" class="btn" data-a="sxlgfmt" data-v="ul">• Elenco</button><button type="button" class="btn" data-a="sxlgfmt" data-v="ol">1. Elenco</button></div>
     <label class="f">Testo<textarea id="lgtxt" rows="8" maxlength="2000" aria-describedby="lgtxt-d lgwc">${esc(z.testo)}</textarea></label>
     <span class="small mut" id="lgtxt-d">**grassetto** · *corsivo* · «- » = elenco · «1. » = elenco numerato · una riga vuota tra i paragrafi.</span>
     <p class="small ${parCls(p)}" id="lgwc" aria-live="polite">${parTxt(p)}</p>
     <label class="ck"><input type="checkbox" id="lglun"${z.lunga?' checked':''}> Scheda lunga (scorre dentro la scheda, senza spezzarsi)</label>
     <label class="f">Misura del carattere<select id="lgmis">${MIS.map(([v,t])=>`<option value="${v}"${(z.misura||'medio')===v?' selected':''}>${t}</option>`).join('')}</select></label>
    </div>`:''}
    <h3>In fondo alle schede</h3>
    <label class="f">Registrazione della lezione (titolo, facoltativo)<input type="text" id="lgreg" maxlength="200" value="${esc(L.registrazione)}"></label>
    <label class="f">Strategia del satellite (facoltativa; una riga per punto)<textarea id="lgstr" rows="5" maxlength="2000">${esc(L.strategia)}</textarea></label>
   </div>
   <div class="lgdx"><h3>Anteprima come sul telefono</h3><div id="lgpv">${anteprima(L)}</div></div>
  </div>
  <div class="row"><button type="button" class="btn acc" data-a="sxlgsave"${E.length?' disabled':''}>Salva nella bozza</button><button type="button" class="btn" data-a="sxlgx">${L.dirty?'Annulla':'Chiudi'}</button>
   ${L.cambiato?'<button type="button" class="btn" data-a="sxlgdef">Come nei file</button>':''}</div></div>`;
}

// legge i campi nello stato senza ridisegnare
function leggiCampi(){
 const L=S()?.lg;if(!L)return;const z=L.sezioni[L.i],g=id=>document.getElementById(id);
 if(z&&isV(z)){if(g('lgtit'))z.titolo=g('lgtit').value;const v=z._v;
  if(g('lgvurl')){const u=g('lgvurl').value.trim();v.url=ytId(u)||u;}if(g('lgvmin'))v.minuti=g('lgvmin').value;if(g('lgvcc'))z.sottotitoli=g('lgvcc').value;
  if(g('lgvpag'))v.pagamento=g('lgvpag').checked;if(g('lgvprod'))v.prodotto=g('lgvprod').value;if(!v.pagamento)v.prodotto='';if(g('lgvatt'))v.attivo=g('lgvatt').checked&&!!v.visto_il;
  if(g('lgvdom')){if(g('lgvdom').checked&&!z.domanda)z.domanda={k:'',d:'',o:['','',''],x:'',min:'',max:''};else if(!g('lgvdom').checked)z.domanda=null;}
  leggiDom(z.domanda);}
 else if(z&&isD(z)){if(g('lgtit'))z.titolo=g('lgtit').value;leggiDom(z.domanda);}
 else if(z){if(g('lgtit'))z.titolo=g('lgtit').value;if(g('lgtxt'))z.testo=g('lgtxt').value;if(g('lglun'))z.lunga=g('lglun').checked;if(g('lgmis'))z.misura=g('lgmis').value;}
 if(g('lgreg'))L.registrazione=g('lgreg').value;if(g('lgstr'))L.strategia=g('lgstr').value;
}
// fuoco di nuovo sul pulsante del satellite, aprendo i livelli chiusi che lo contengono
function alPulsante(sid){const b=document.querySelector(`[data-a=sxlg][data-id="${CSS.escape(sid)}"]`);if(!b)return;
 for(let d=b.closest('details');d;d=d.parentElement?.closest('details'))if(!d.open){d.open=true;const X=S();if(X&&d.dataset.o)X.open[d.dataset.o]=true;}
 b.focus();}
function ridisegna(focusSel){const H=hh(),sc=scrollY;H.render();if(focusSel){const el=document.querySelector(focusSel);if(el){el.focus({preventScroll:true});}}scrollTo({top:sc,behavior:'auto'});}

export function schedeInput(t){
 const L=S()?.lg;if(!L||!t.closest||!t.closest('#sxlg'))return false;
 leggiCampi();L.dirty=true;
 const z=L.sezioni[L.i];
 if(z&&(isV(z)||isD(z))){const lt=document.querySelector(`[data-lgt="${L.i}"]`);if(lt)lt.textContent=z.titolo||'(senza titolo)';}
 else if(z){const p=parole(z.testo),w=document.getElementById('lgwc');if(w){w.textContent=parTxt(p);w.className='small '+parCls(p);}
  const lt=document.querySelector(`[data-lgt="${L.i}"]`);if(lt)lt.textContent=z.titolo||'(senza titolo)';
  const lw=document.querySelector(`[data-lgw="${L.i}"]`);if(lw){lw.textContent=p+' parole';lw.className='small '+parCls(p);}}
 L.pv=L.i;const pv=document.getElementById('lgpv');if(pv)pv.innerHTML=anteprima(L);
 const sv=document.querySelector('[data-a=sxlgsave]');if(sv)sv.disabled=problemi(L).E.length>0;
 return true;
}
export function schedeChange(t){
 const L=S()?.lg;if(!L||!t.closest||!t.closest('#sxlg'))return false;
 leggiCampi();L.dirty=true;L.pv=L.i;ridisegna('#'+t.id);return true;
}

function fmt(kind){
 const ta=document.getElementById('lgtxt');if(!ta)return;
 const s=ta.selectionStart,e=ta.selectionEnd,v=ta.value,selT=v.slice(s,e);
 if(kind==='b'||kind==='i'){const m=kind==='b'?'**':'*',w=selT||'testo';ta.setRangeText(m+w+m,s,e,'end');ta.setSelectionRange(s+m.length,s+m.length+w.length);}
 else{const ls=v.lastIndexOf('\n',s-1)+1,le=v.indexOf('\n',e),end=le<0?v.length:le;
  const lines=v.slice(ls,end).split('\n').map((l,i)=>kind==='ul'?'- '+l.replace(/^\s*[-•]\s+/,'').replace(/^\s*\d+[.)]\s+/,''):(i+1)+'. '+l.replace(/^\s*\d+[.)]\s+/,'').replace(/^\s*[-•]\s+/,''));
  ta.setRangeText(lines.join('\n'),ls,end,'select');}
 ta.dispatchEvent(new Event('input',{bubbles:true}));ta.focus();
}

async function salva(def){
 const X=S(),L=X.lg,H=hh();leggiCampi();
 const row=rowOf('mappa',L.sid),b=base(L.sid),d=row?clone(row.dati||{}):{};
 if(def){delete d.leggi;delete d.strategia;}
 else{
  const {E}=problemi(L);if(E.length){H.status(E[0],true);return;}
  // v0.231.0: prima i video (contenuti di Studia segnati «scheda»), così la riga ha il loro numero
  const corso=corsoDi(L.sid)?.id;
  for(const z of L.sezioni.filter(isV)){const v=z._v;
   const p={nodo:L.sid,corso,titolo:z.titolo.trim(),video:ytId(v.url),minuti:v.minuti===''?null:+v.minuti,pagamento:!!v.pagamento,prodotto:v.pagamento&&v.prodotto||null,attivo:!!v.attivo&&!!v.visto_il,ordine:0};
   if(z.video)p.id=z.video;
   H.say('Salvo il video «'+p.titolo+'»…');
   const {data,error}=await vrpc('dextera_admin_scheda_video',{p});
   if(error){H.status(/PGRST202|Could not find the function|schema cache/i.test(error.message+' '+(error.code||''))?'Sul server manca il file '+SQLV+': l\'autore deve applicarlo dallo SQL Editor di Supabase dopo aver pubblicato l\'app.':
    error.hint==='dextera_video_visto'?'Il video si attiva solo dopo il segno «visto».':error.hint==='dextera_video'?'Indirizzo di YouTube non valido.':error.hint==='dextera_permesso_corso'?'Non hai il permesso di cambiare le schede di questo satellite.':errS(error),true);return;}
   z.video=Number(data);}
  const nuovo=norm({sezioni:L.sezioni,registrazione:L.registrazione}),fil=norm(b.leggi);
  if(canon(nuovo)===canon(fil))delete d.leggi;else d.leggi=nuovo;
  const st=L.strategia.replace(/\r/g,'').trim();
  if(st===String(b.strategia||'').trim())delete d.strategia;else d.strategia=st||null;
 }
 // v0.245.0: l'editor delle galassie chiede che cosa fare con le altre galassie che usano il satellite (L.prima, come E.prima in struttura.js)
 if(L.prima&&!def&&Object.keys(d).length){let go;try{go=await L.prima({p_ambito:'mappa',p_id:L.sid,p_tipo:'satellite',p_dati:d,p_nuovo:!!row?.nuovo,p_tolto:false});}catch(e){H.status(errS(e),true);return;}
  if(go===null)return;
  if(go===false){X.lg=null;await loadStruttura();H.say('Schede salvate nella bozza: ricordati di pubblicare.');return;}}
 let error;H.say('Salvo…');
 if(row&&!row.nuovo&&!Object.keys(d).length)({error}=await rpcN('dextera_admin_nodo_togli',{p_ambito:'mappa',p_id:L.sid}));
 else if(!row&&!Object.keys(d).length){X.lg=null;H.render();H.say('Uguale ai file: niente nella bozza.');return;}
 else ({error}=await rpcN('dextera_admin_nodo_salva',{p_ambito:'mappa',p_id:L.sid,p_tipo:'satellite',p_dati:d,p_nuovo:!!row?.nuovo,p_tolto:false}));
 if(error){H.status(error.hint==='dextera_nodo_campo'?'Sul server manca il file 20270211090000_dextera_schede.sql: l\'autore deve applicarlo dallo SQL Editor di Supabase dopo aver pubblicato l\'app.':errS(error),true);return;}
 const sid=L.sid;X.lg=null;await loadStruttura();
 H.say(def?'Schede e strategia di nuovo come nei file (nella bozza).':'Schede salvate nella bozza: ricordati di pubblicare.');
 alPulsante(sid);
}

export async function schedeClick(a,b){
 const X=S(),H=hh();if(!X)return;
 if(a==='sxlg'){if(X.lg?.dirty&&X.lg.sid!==b.dataset.id&&!confirm('Le schede aperte hanno modifiche non salvate. Le lascio?'))return;await apriSchede(b.dataset.id);return;}
 const L=X.lg;if(!L)return;
 if(a!=='sxlgx'&&a!=='sxlgdef')leggiCampi();
 const k=Number(b.dataset.v);
 if(a==='sxlgx'){if(L.dirty&&!confirm('Lasciare le modifiche non salvate?'))return;const sid=L.sid;X.lg=null;H.render();alPulsante(sid);return;}
 if(a==='sxlgsave'){await salva(false);return;}
 if(a==='sxlgdef'){if(!confirm('Rimettere schede e strategia come nei file? Le modifiche di questo satellite escono dalla bozza.'))return;await salva(true);return;}
 if(a==='sxlgfmt'){fmt(b.dataset.v);return;}
 if(a==='sxlgpv'||a==='sxlgnx'){L.pv=Math.max(0,Math.min(L.sezioni.length-1,L.pv+(a==='sxlgnx'?1:-1)));const pv=document.getElementById('lgpv');if(pv)pv.innerHTML=anteprima(L);
  (document.querySelector(`#lgpv [data-a=${a}]:not([disabled])`)||document.querySelector('#lgpv [data-a]:not([disabled])'))?.focus();return;}
 if(a==='sxlgsel'){L.i=k;L.pv=k;ridisegna('#lgtit');return;}
 if(a==='sxlgaddv'){if(L.sezioni.length>=MAX||X.ente)return;L.sezioni.push({tipo:'video',titolo:'',video:null,sottotitoli:'it',domanda:null,_v:{url:'',minuti:'',pagamento:false,prodotto:'',attivo:false,visto_il:null,visto_nome:'',trovato:false}});L.i=L.pv=L.sezioni.length-1;L.dirty=true;ridisegna('#lgtit');H.say('Video aggiunto: scrivi titolo e indirizzo di YouTube.');return;}
 if(a==='sxlgvp'){const box=document.getElementById('lgvp'),z=L.sezioni[L.pv];const id=ytId(z?._v?.url);if(box&&id)box.innerHTML=`<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?rel=0&amp;cc_load_policy=1&amp;cc_lang_pref=${encodeURIComponent(z.sottotitoli||'it')}" title="Anteprima del video" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;return;}
 if(a==='sxlgvisto'){const z=L.sezioni[L.i];if(!isV(z)||!z.video)return;H.say('Segno il video come visto…');
  const {data,error}=await vrpc('dextera_studia_visto',{p_id:z.video,p_visto:true});
  if(error){H.status(error.hint==='dextera_staff_solo'?'Solo docenti e amministratori possono segnarlo.':errS(error),true);return;}
  z._v.visto_il=data?.visto_il||new Date().toISOString();z._v.visto_nome=hh().V.user?.email||'';await loadVid();const i=VD.items.get(String(z.video));if(i){z._v.visto_nome=i.visto_nome||z._v.visto_nome;}
  ridisegna('#lgvatt');H.say('Segnato come visto: ora puoi attivarlo e salvare.');return;}
 if(a==='sxlgaddd'){if(L.sezioni.length>=MAX)return;L.sezioni.push({tipo:'domanda',titolo:'',domanda:{k:'likert',d:'',o:[],x:'',min:'',max:''}});L.i=L.pv=L.sezioni.length-1;L.dirty=true;ridisegna('#lgtit');H.say('Domanda aggiunta: scegli il tipo e scrivi il testo.');return;}
 if(a==='sxlgadd'){if(L.sezioni.length>=MAX)return;L.sezioni.push({titolo:'',testo:'',lunga:false,misura:'medio'});L.i=L.pv=L.sezioni.length-1;L.dirty=true;ridisegna('#lgtit');H.say('Scheda aggiunta: scrivi titolo e testo.');return;}
 if(a==='sxlgsu'||a==='sxlggiu'){const j=a==='sxlgsu'?k-1:k+1;if(j<0||j>=L.sezioni.length)return;[L.sezioni[k],L.sezioni[j]]=[L.sezioni[j],L.sezioni[k]];L.i=L.pv=j;L.dirty=true;
  ridisegna(`[data-a=${a}][data-v="${j}"]:not([disabled])`);if(!document.activeElement?.dataset?.a)document.querySelector(`[data-a=sxlgsel][data-v="${j}"]`)?.focus();H.say(`Scheda spostata al posto ${j+1}.`);return;}
 if(a==='sxlgdel'){const z=L.sezioni[k];if((z.titolo||z.testo)&&!confirm(`Togliere la scheda ${k+1} «${z.titolo||'senza titolo'}»?`))return;L.sezioni.splice(k,1);L.i=L.pv=Math.max(0,Math.min(k,L.sezioni.length-1));L.dirty=true;
  ridisegna(L.sezioni.length?`[data-a=sxlgsel][data-v="${L.i}"]`:'[data-a=sxlgadd]');H.say('Scheda tolta (salva per tenerla).');return;}
}
// il pulsante che apre l'editor (mappa dei corsi, albero delle galassie, modulo del satellite)
export function lgBtn(sid,esc){const n=contaSchede(sid);return `<button type="button" class="btn" data-a="sxlg" data-id="${esc(sid)}">📖 Leggi e guarda${n?` (${n})`:''}</button>`;}
// può l'utente salvare le schede di questo satellite? Dextera sì; lo staff dell'ente solo sulle materie del suo ente
export function lgPuo(sid){const X=S();if(X?.corso)return X.tutte||(X.satelliti||[]).includes(sid);const e=X?.ente;if(!e)return true;const c=corsoDi(sid);return !!c&&c.ente===e;}
