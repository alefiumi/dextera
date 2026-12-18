/* Gestionale, rilascio 4: contenuti di studio (scheda «Studia»), prodotti e accessi (file 20261204090000_dextera_studia.sql).
   Testi e video legati a corso, pianeta, satellite o passo; anteprima come nell'app; attivo, gratuito o a pagamento; «visto» da un docente
   (un video si attiva solo dopo); fino a 3 domande di richiamo scelte a mano (le altre automatiche); interruttore della scheda «Studia»
   per tutti. Gli accessi ai contenuti a pagamento si danno a mano nella scheda di una persona (Utenti). */
import {md,ytId,minTxt,dataIt} from '../js/studia-testo.js';
import {vistaSx} from './struttura.js';

export const SQL5='supabase/migrations/20261204090000_dextera_studia.sql';
// v0.212.0: con V.stEnte (lo mette la scheda dell'ente) la stessa sezione gestisce i testi e i video delle galassie dell'ente (niente pagamento,
// niente interruttore della scheda, un video acceso vale come visto da chi lo salva)
export const SQL_STE='supabase/migrations/20270130090000_dextera_ente_studia.sql';
const EN=()=>H.V.st?.ente||null;
const rpcS=(n,a={})=>EN()?H.V.sb.rpc(n.replace('dextera_admin_','dextera_ente_'),{p_ente:EN(),...a}):H.V.sb.rpc(n,a);
// galassie dell'ente: nomi e materie (dalla Struttura dell'ente, se è caricata)
const galW=()=>{try{return H.V.sx&&!H.V.sx.err&&H.V.sx.ente===EN()?vistaSx():null;}catch(e){return null;}};
const galNome=g=>galW()?.cat.find(x=>x.id===g)?.nome||g;
const galNodi=g=>{const W=galW();return W&&W.p[g]?new Set((W.p[g].nodi||[]).map(n=>n.id)):null;};
let H=null; // {V, $, esc, day, status, say, errText, render}
export const initStudia=h=>{H=h;};
const missing=e=>/PGRST202|Could not find the function|schema cache/i.test(((e&&e.message)||'')+' '+((e&&e.code)||''));
const errS=e=>missing(e)?'Sul server manca il file '+(EN()?SQL_STE+' (dopo aver pubblicato l\'app 0.212.0)':SQL5)+': l\'autore deve applicarlo dallo SQL Editor di Supabase.':H.errText(e);
export const STUDIA_HINT={dextera_studia:'Contenuto non valido: controlla titolo, tipo, testo o video e durata.',dextera_video:'Indirizzo o id del video di YouTube non riconosciuto.',
 dextera_video_visto:'Un video si attiva solo dopo che un docente (o un amministratore) l\'ha visto: prima segnalo come visto.',
 dextera_prodotto:'Prodotto non valido (id: lettere minuscole, numeri e trattini).',dextera_domande:'Domande di richiamo non valide (al massimo 3).',
 dextera_staff_solo:'Solo docenti e amministratori possono segnarlo.',dextera_data:'La data di fine non può essere nel passato.'};

/* ---------- mappa dei corsi e nomi delle strutture (dai file di content/, letti solo qui) ---------- */
const J=f=>fetch('../content/'+f,{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error(f);return r.json();});
let MAPPA=null,QUIZ={},NOMI={};
async function mappa(){
 if(MAPPA)return MAPPA;
 MAPPA=await J('mappa.json');
 return MAPPA;
}
const corsoById=id=>MAPPA?.corsi.find(c=>c.id===id);
const quizFile=c=>c.quiz||(c.id==='ucbm'?'ucbm.json':null);
async function loadCorso(c){
 const f=quizFile(c);if(!f||QUIZ[c.id])return;
 const d=await J(f);QUIZ[c.id]=d;
 for(const pl of c.pianeti)for(const s of pl.satelliti){const ps=d.passi?.[s.id];if(ps&&ps.length)s.passi=ps;}
}
async function nomi(c){
 if(NOMI[c.id])return NOMI[c.id];
 const n={};
 if(quizFile(c)){await loadCorso(c);for(const [id,q] of Object.entries(QUIZ[c.id].quesiti||{}))n[id]=q.d.length>90?q.d.slice(0,88)+'…':q.d;}
 else if(c.modulo==='cervello'){const l=await J('lezioni.json');for(const [id,x] of Object.entries(l.neuro||{}))n[id]=x.n;}
 else if(c.modulo){const m=await J(c.modulo+'.json');for(const x of [...(m.structures||[]),...(m.muscles||[])])n[x.id]=x.n;
  if(c.modulo==='corpo'){const l=await J('lezioni.json');for(const [id,x] of Object.entries(l.reperi||{}))n[id]=x.n;}}
 return NOMI[c.id]=n;
}
// dov'è un nodo: [corso, pianeta, satellite, passo] (quelli che ci sono)
function where(nodo){
 for(const c of MAPPA?.corsi||[]){if(c.id===nodo)return [c];
  for(const pl of c.pianeti){if(pl.id===nodo)return [c,pl];
   for(const s of pl.satelliti){if(s.id===nodo)return [c,pl,s];const ps=(s.passi||[]).find(p=>p.id===nodo);if(ps)return [c,pl,s,ps];}}}
 return [];
}
const nodeLabel=nodo=>{const w=where(nodo);return w.length?w.map((x,i)=>i===3?'Passo '+x.n+' · '+x.nome:x.nome).join(' › '):nodo;};

/* ---------- caricamento ---------- */
export async function loadStudia(){
 const V=H.V;
 try{await mappa();}catch(e){}
 const ente=V.stEnte||null;if((V.st?.ente||null)!==ente)V.st={ente};
 const {data:d0,error}=ente?await V.sb.rpc('dextera_ente_studia',{p_ente:ente}):await V.sb.rpc('dextera_admin_studia');const data=d0||{};
 V.st={...(V.st||{}),...(error?{err:errS(error)}:{err:null,acceso:data.acceso,items:data.items||[],prodotti:data.prodotti||[],galassie:data.galassie||[]}),filt:V.st?.filt||'',edit:V.st?.edit||null,ente};
 if(V.st.edit?.id){const i=V.st.items?.find(x=>x.id===V.st.edit.id);if(!i)V.st.edit=null;}
 for(const c of new Set((V.st.items||[]).map(i=>i.corso))){const co=corsoById(c);if(co&&quizFile(co))await loadCorso(co).catch(()=>{});}
 if(V.tab==='studia'||V.tab==='prod'||V.tab==='ed'||V.tab==='enti'&&ente)H.render();
}

/* ---------- disegno ---------- */
const tag=(t,cls='')=>`<span class="tag ${cls}">${t}</span>`;
export function studiaHtml(){
 const V=H.V,S=V.st,esc=H.esc;
 if(S==null)return '<div class="box"><h2>Studia</h2><p class="mut">Carico…</p></div>';
 if(S.err)return `<div class="box"><h2>Studia</h2><p class="msg err">${esc(S.err)}</p></div>`;
 if(S.ente)return studiaEnteHtml();
 const items=S.items.filter(i=>!S.filt||i.corso===S.filt),att=S.items.filter(i=>i.attivo).length;
 const corsi=MAPPA?MAPPA.corsi:[];
 return `<div class="box" aria-labelledby="sts-t"><h2 id="sts-t">Scheda «Studia»</h2>
  <p>${S.acceso?'<b>Accesa</b>: gli studenti vedono i contenuti attivi.':'<b>Spenta</b>: gli studenti non la vedono. Tu e i docenti la vedete nell\'app come anteprima, con anche i contenuti non attivi.'}</p>
  <p class="small mut">${S.items.length} contenuti, ${att} attivi. Un video si attiva solo dopo che un docente l'ha visto; senza il segno l'app scrive «Da verificare».</p>
  ${H.V.super?`<div class="row"><button class="btn ${S.acceso?'':'acc'}" data-a="stacc">${S.acceso?'Spegni la scheda per tutti':'Accendi la scheda per tutti'}</button></div>`:'<p class="small mut">Accendere o spegnere la scheda per tutti lo può fare solo il super amministratore.</p>'}</div>
 ${S.edit?formHtml(S.edit):''}
 <div class="box" aria-labelledby="stc-t"><h2 id="stc-t">Contenuti</h2>
  <div class="row"><label class="f">Corso<select id="stfilt"><option value="">Tutti i corsi</option>${corsi.map(c=>`<option value="${esc(c.id)}"${S.filt===c.id?' selected':''}>${esc(c.nome)}</option>`).join('')}</select></label>
   ${S.edit?'':'<button class="btn acc" data-a="stnew">Nuovo contenuto</button>'}</div>
  ${items.length?`<ul class="list">${items.map(i=>`<li><button data-a="stedit" data-id="${i.id}" aria-current="${S.edit?.id===i.id}">
   <span><b>${i.tipo==='video'?'🎬':'📄'} ${esc(i.titolo)}</b><br><span class="small mut">${esc(nodeLabel(i.nodo))}</span></span>
   <span class="row" style="gap:4px">${i.attivo?tag('Attivo','risolta'):tag('Non attivo','scartata')}${i.verificato?tag('Visto','risolta'):tag('Da verificare','aperta')}${i.pagamento?tag('🔒 A pagamento'):''}${i.breve?tag('Breve'):''}</span></button></li>`).join('')}</ul>`
   :`<p class="mut">${S.items.length?'Nessun contenuto in questo corso.':'Nessun contenuto: aggiungine uno con «Nuovo contenuto».'}</p>`}</div>
 <div class="box"><h2>Prodotti</h2><p class="small mut">I prodotti (che cosa si vende o si regala e che cosa sblocca) hanno ora una voce a sé nel menu Universo.</p><div class="row"><button class="btn" data-a="tab" data-v="prod">🏷 Apri Prodotti →</button></div></div>`;
}
// v0.212.0: Studia dell'ente
const itemLi=(i,S)=>{const esc=H.esc;return `<li><button data-a="stedit" data-id="${i.id}" aria-current="${S.edit?.id===i.id}">
   <span><b>${i.tipo==='video'?'🎬':'📄'} ${esc(i.titolo)}</b><br><span class="small mut">${S.ente?esc(galNome(i.percorso))+' › ':''}${esc(nodeLabel(i.nodo))}</span></span>
   <span class="row" style="gap:4px">${i.attivo?tag('Attivo','risolta'):tag('Non attivo','scartata')}${i.verificato?tag('Visto','risolta'):tag('Da verificare','aperta')}${i.pagamento?tag('🔒 A pagamento'):''}${i.breve?tag('Breve'):''}</span></button></li>`;};
function studiaEnteHtml(){
 const S=H.V.st,esc=H.esc,G=S.galassie||[],items=S.items.filter(i=>!S.filt||i.percorso===S.filt);
 return `<div class="box" aria-labelledby="sts-t"><h2 id="sts-t">📚 Studia</h2>
  <p>Testi e video delle galassie dell'ente, collegati a una materia, un'unità, un argomento o un'attività. Si vedono nell'app solo dentro la loro galassia, a chi la apre, appena li attivi.</p>
  <p class="small mut">${S.items.length} contenuti, ${S.items.filter(i=>i.attivo).length} attivi. Attivando un testo o un video confermi di averlo riletto o visto per intero. I testi e i video di Dextera nelle galassie comprate non si cambiano da qui.</p></div>
 ${S.edit?formHtml(S.edit):''}
 <div class="box" aria-labelledby="stc-t"><h2 id="stc-t">Contenuti</h2>
  ${G.length?`<div class="row"><label class="f">Galassia<select id="stfilt"><option value="">Tutte le galassie dell'ente</option>${G.map(g=>`<option value="${esc(g)}"${S.filt===g?' selected':''}>${esc(galNome(g))}</option>`).join('')}</select></label>
   ${S.edit?'':'<button class="btn acc" data-a="stnew">Nuovo contenuto</button>'}</div>`
   :'<p class="mut">L\'ente non ha ancora galassie sue: creane una (o fai una copia di una comprata) in 🧭 Struttura.</p>'}
  ${items.length?`<ul class="list">${items.map(i=>itemLi(i,S)).join('')}</ul>`:G.length?`<p class="mut">${S.items.length?'Nessun contenuto in questa galassia.':'Nessun contenuto: aggiungine uno con «Nuovo contenuto».'}</p>`:''}</div>`;
}
function sel(name,label,opts,cur,first){
 const esc=H.esc;
 return `<label class="f">${label}<select name="${name}">${first?`<option value="">${esc(first)}</option>`:''}${opts.map(([v,t])=>`<option value="${esc(v)}"${v===cur?' selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
}
const vprev=v=>ytId(v)?`<div class="stv"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(ytId(v))}?rel=0" title="Anteprima del video" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`:'<p class="small mut">Incolla l\'indirizzo del video per vederlo qui.</p>';
function formHtml(E){
 const esc=H.esc,S=H.V.st,ENT=!!S.ente,IN=ENT&&E.gal?galNodi(E.gal):null,ok=x=>!IN||IN.has(x.id);
 // unità e argomenti: se la galassia ne sceglie alcuni, solo quelli; se non ne elenca nessuno, tutti quelli della materia
 const sub=L=>!IN||!L.some(ok)?L:L.filter(ok);
 const c=corsoById(E.corso),pls=c?sub(c.pianeti):[],pl=pls.find(p=>p.id===E.pl),sats=pl?sub(pl.satelliti):[],sat=sats.find(s=>s.id===E.sat),steps=sat?(sat.passi||[]).filter(p=>!p.salta):[];
 const corsi=(MAPPA?.corsi||[]).filter(ok);
 const it=E.id?S.items.find(i=>i.id===E.id):null,vid=E.tipo==='video',seen=!!it?.verificato&&!E.changed;
 const canQ=!!sat,nm=c&&NOMI[c.id]||{},qOpts=steps.filter(p=>p.tipo!=='progetto'&&(!E.ps||p.id===E.ps)).flatMap(p=>(p.strutture||[]).map(sid=>[p.id+'|'+sid,'Passo '+p.n+' · '+(nm[sid]||sid)]));
 const prev=vid?`<div id="stvprev">${vprev(E.video)}</div>`:`<div class="stt" id="stprev">${md(E.testo)||'<p class="mut">L\'anteprima del testo compare qui.</p>'}</div>`;
 return `<form class="box" id="stform" aria-labelledby="stf-t" novalidate>
  <h2 id="stf-t">${E.id?'Modifica contenuto':'Nuovo contenuto'}</h2>
  <fieldset class="row" style="border:0;padding:0;margin:0"><legend class="small mut">Tipo</legend>
   <label class="ck"><input type="radio" name="tipo" value="testo"${vid?'':' checked'}> 📄 Testo</label><label class="ck"><input type="radio" name="tipo" value="video"${vid?' checked':''}> 🎬 Video (YouTube)</label></fieldset>
  <label class="f">Titolo<input type="text" name="titolo" maxlength="120" required value="${esc(E.titolo)}"></label>
  <fieldset style="border:1px solid var(--line);border-radius:10px;padding:8px 12px;display:flex;flex-direction:column;gap:8px"><legend class="small">Collegato a (il più preciso scelto vale)</legend>
   ${ENT?sel('gal','Galassia',(S.galassie||[]).map(g=>[g,galNome(g)]),E.gal,'Scegli la galassia'):''}
   ${ENT&&!E.gal?'':sel('corso',ENT?'Materia':'Corso',corsi.map(x=>[x.id,x.nome]),E.corso,ENT?'Scegli la materia':'Scegli il corso')}
   ${ENT&&E.gal&&!corsi.length?'<p class="small mut">Questa galassia non ha ancora materie: sceglile in 🧭 Struttura (Contenuti →).</p>':''}
   ${c?sel('pl','Pianeta',pls.map(x=>[x.id,x.nome]),E.pl,'Tutto il corso'):''}
   ${pl?sel('sat','Satellite',sats.map(x=>[x.id,x.nome]),E.sat,'Tutto il pianeta'):''}
   ${sat?sel('ps','Passo',steps.map(x=>[x.id,'Passo '+x.n+' · '+x.nome]),E.ps,'Tutto il satellite'):''}
   <p class="small mut">Compare nella pagina ${E.ps?'del satellite, sotto il passo':E.sat?'del satellite':E.pl?'del pianeta':E.corso?'del corso':'scelta'}.</p></fieldset>
  <label class="f">Anteprima (una o due frasi: chi non ha l'accesso vede solo titolo e anteprima)<textarea name="anteprima" maxlength="300" rows="2">${esc(E.anteprima)}</textarea></label>
  ${vid?`<label class="f">Indirizzo del video su YouTube (o il suo id)<input type="text" name="video" value="${esc(E.video)}" autocomplete="off" inputmode="url"></label>`
  :`<div class="f" style="display:flex;flex-direction:column;gap:4px"><label for="sttesto" class="small mut">Testo</label>
   <div class="row" role="toolbar" aria-label="Formato del testo" style="gap:4px"><button type="button" class="btn" data-a="stfmt" data-v="b"><b>G</b><span class="sr"> grassetto</span></button><button type="button" class="btn" data-a="stfmt" data-v="i"><i>C</i><span class="sr"> corsivo</span></button><button type="button" class="btn" data-a="stfmt" data-v="h">Titolo</button><button type="button" class="btn" data-a="stfmt" data-v="ul">• Elenco</button><button type="button" class="btn" data-a="stfmt" data-v="ol">1. Elenco</button></div>
   <textarea id="sttesto" name="testo" rows="10" maxlength="20000" aria-describedby="sttesto-d">${esc(E.testo)}</textarea>
   <span class="small mut" id="sttesto-d">«# » o «## » all'inizio della riga = titolo · «- » = elenco · **grassetto** · *corsivo* · una riga vuota tra i paragrafi.</span></div>`}
  <div><p class="small mut" style="margin-bottom:4px">Come lo vede lo studente</p>${prev}</div>
  <div class="row"><label class="f">Durata in minuti (facoltativa)<input type="text" name="minuti" inputmode="decimal" value="${esc(E.minuti??'')}" autocomplete="off"></label>
   <label class="f">Ordine (più basso = prima)<input type="text" name="ordine" inputmode="numeric" value="${esc(E.ordine??0)}" autocomplete="off"></label></div>
  <label class="ck"><input type="checkbox" name="breve"${E.breve?' checked':''}> Breve (1–2 minuti, su un solo punto): compare come «Rivedi la spiegazione» dopo un errore nel suo passo o satellite</label>
  ${canQ?`<fieldset style="border:1px solid var(--line);border-radius:10px;padding:8px 12px;display:flex;flex-direction:column;gap:8px"><legend class="small">Domande di richiamo alla fine (3)</legend>
   <p class="small mut">Dopo il contenuto lo studente risponde a 3 domande. Scegline fino a 3; quelle lasciate «automatica» sono le strutture più deboli dello studente ${E.ps?'nel passo':'nel satellite'}.${E.breve?' Per un contenuto breve, la prima scelta è anche la struttura per cui compare «Rivedi la spiegazione».':''}</p>
   ${[0,1,2].map(k=>sel('dom'+k,'Domanda '+(k+1),qOpts,(E.domande||[])[k]||'','Automatica')).join('')}</fieldset>`
   :'<p class="small mut">Domande di richiamo: automatiche (per sceglierle a mano collega il contenuto a un satellite o a un passo).</p>'}
  <fieldset style="border:1px solid var(--line);border-radius:10px;padding:8px 12px;display:flex;flex-direction:column;gap:6px"><legend class="small">Pubblicazione</legend>
   ${ENT?`<p class="small">${seen?`✔ Visto da ${esc(it.visto_nome||'lo staff')} il ${esc(dataIt(it.visto_il))}`:'Attivandolo confermi di aver '+(vid?'visto il video':'riletto il testo')+' per intero: il segno «visto» porta il tuo nome.'}</p>
   <label class="ck"><input type="checkbox" name="attivo"${E.attivo?' checked':''}> Attivo (lo vedono subito nell'app quelli che aprono la galassia)</label>`:`
   <p class="small">${seen?`✔ Visto da ${esc(it.visto_nome||'un docente')} il ${esc(dataIt(it.visto_il))}`:it?.verificato&&E.changed?'Hai cambiato il '+(vid?'video':'testo')+': salvando, il segno «visto» si toglie.':'Da verificare: nessun docente l\'ha ancora visto.'}</p>
   ${E.id&&!E.changed?`<div class="row">${seen?'<button type="button" class="btn" data-a="stunseen">Togli il segno «visto»</button>':'<button type="button" class="btn" data-a="stseen">Segna come visto</button>'}</div>`:''}
   <label class="ck"><input type="checkbox" name="attivo"${E.attivo?' checked':''}${vid&&!seen?' disabled aria-describedby="statt-d"':''}> Attivo (con la scheda accesa lo vedono gli studenti)</label>
   ${vid&&!seen?'<span class="small mut" id="statt-d">Un video si attiva solo dopo che un docente l\'ha visto.</span>':''}
   <label class="ck"><input type="checkbox" name="pagamento"${E.pagamento?' checked':''}> A pagamento (senza accesso: titolo, anteprima e lucchetto)</label>
   ${E.pagamento?sel('prodotto','Prodotto che lo sblocca (oltre al prodotto del corso intero, se c\'è)',S.prodotti.map(p=>[p.id,p.nome+(p.corso?' (corso intero)':'')]),E.prodotto||'','Nessuno: solo con il corso intero'):''}`}</fieldset>
  <div class="row"><button class="btn acc" data-a="stsave">Salva</button><button type="button" class="btn" data-a="stcancel">Annulla</button>${E.id?'<button type="button" class="btn bad" data-a="stdel">Elimina…</button>':''}</div></form>`;
}
// v0.215.0: i prodotti di Dextera stanno nella voce 🏷 Prodotti (admin/prodotti.js); qui solo quelli scelti da ok (non degli enti)
export function prodHtml(ok=()=>true){
 const esc=H.esc,S=H.V.st,corsi=MAPPA?.corsi||[],L=(S.prodotti||[]).filter(ok);
 return `<div class="box" aria-labelledby="stp-t"><h2 id="stp-t">Prodotti di Dextera</h2>
  <p class="small mut">Sbloccano i contenuti a pagamento che li indicano, oppure tutti quelli di un corso. Gli accessi arrivano con le iscrizioni pagate (🎓 Iscrizioni) o si danno a mano nella scheda della persona (Utenti).</p>
  ${L.length?`<ul class="small">${L.map(p=>`<li style="margin:4px 0"><b>${esc(p.nome)}</b> <code>${esc(p.id)}</code>${p.corso?' · corso intero: '+esc(corsoById(p.corso)?.nome||p.corso):''} · ${p.contenuti} contenuti · ${p.accessi} accessi
   ${H.V.super?`<button class="btn" data-a="stpdel" data-id="${esc(p.id)}" style="min-height:36px;padding:4px 10px;margin-left:6px">Togli…</button>`:''}</li>`).join('')}</ul>`:'<p class="mut small">Nessun prodotto.</p>'}
  ${H.V.super?'':'<p class="small mut">Aggiungere o togliere prodotti (i prezzi) lo può fare solo il super amministratore.</p>'}
  ${!H.V.super?'':`<form id="stprod" class="row" style="align-items:flex-end">
   <label class="f">Nome<input type="text" name="nome" maxlength="80" required autocomplete="off"></label>
   <label class="f">Corso intero (facoltativo)<select name="corso"><option value="">Nessuno</option>${corsi.map(c=>`<option value="${esc(c.id)}">${esc(c.nome)}</option>`).join('')}</select></label>
   <button class="btn acc">Aggiungi prodotto</button></form>`}</div>`;
}

/* ---------- accessi di una persona (scheda Utenti) ---------- */
export function sblHtml(){
 const V=H.V,esc=H.esc,a=V.sbl;
 if(a==null)return '<h3>Accessi ai contenuti</h3><p class="mut small">Carico…</p>';
 if(a.err)return `<h3>Accessi ai contenuti</h3><p class="small mut">${esc(a.err)}</p>`;
 const P=V.st?.prodotti||[];
 return `<section aria-labelledby="sbl-t"><h3 id="sbl-t">Accessi ai contenuti</h3>
  ${a.length?`<ul class="small">${a.map(x=>`<li style="margin:4px 0">${esc(x.nome)} · dal ${H.day(x.dal)}${x.al?' al '+H.day(x.al):' senza scadenza'}${x.valido?'':' · <b>non valido oggi</b>'}${x.nota?' · '+esc(x.nota):''}${x.da?' · dato da '+esc(x.da):''}
   <button class="btn" data-a="sbldel" data-id="${x.id}" style="min-height:36px;padding:4px 10px;margin-left:6px">Togli</button></li>`).join('')}</ul>`:'<p class="small mut">Nessun accesso ai contenuti a pagamento.</p>'}
  ${P.length?`<form id="sblform" class="row" style="align-items:flex-end">
   <label class="f">Prodotto<select name="prodotto">${P.map(p=>`<option value="${esc(p.id)}">${esc(p.nome)}</option>`).join('')}</select></label>
   <label class="f">Fino al (facoltativo)<input type="date" name="al" min="${new Date().toISOString().slice(0,10)}"></label>
   <label class="f">Nota (facoltativa)<input type="text" name="nota" maxlength="200" autocomplete="off"></label>
   <button class="btn acc">Dai l'accesso</button></form>`:'<p class="small mut">Per dare un accesso crea prima un prodotto in 🏷 Prodotti.</p>'}</section>`;
}
export async function loadSbl(id){
 const V=H.V;
 if(V.segr){if(!V.st){const r=await V.sb.rpc('dextera_admin_prodotti');V.st={prodotti:r.error?[]:r.data||[]};}} // la segreteria non apre la scheda Studia
 else if(!V.st||V.st.err)await loadStudia().catch(()=>{});
 const {data,error}=await V.sb.rpc('dextera_admin_sblocchi',{p_user:id});
 if(V.sel!==id)return;
 V.sbl=error?{err:missing(error)?'Per gli accessi ai contenuti serve il file '+SQL5+'.':H.errText(error)}:data||[];
 if(V.tab==='utenti'&&V.det)H.render();
}

/* ---------- modifica ---------- */
function draftOf(i){
 const w=where(i.nodo);
 return {id:i.id,gal:i.percorso||'',tipo:i.tipo,titolo:i.titolo,corso:i.corso,pl:w[1]?.id||'',sat:w[2]?.id||'',ps:w[3]?.id||'',anteprima:i.anteprima||'',testo:i.testo||'',
  video:i.video||'',minuti:i.minuti??'',ordine:i.ordine??0,breve:!!i.breve,domande:i.domande||[],attivo:!!i.attivo,pagamento:!!i.pagamento,prodotto:i.prodotto||'',changed:false};
}
// legge il modulo nella bozza (senza ridisegnare)
function readForm(f){
 const E=H.V.st.edit,it=E.id?H.V.st.items.find(i=>i.id===E.id):null;
 E.tipo=f.querySelector('[name=tipo]:checked')?.value||'testo';E.titolo=f.titolo.value;E.anteprima=f.anteprima.value;
 if(f.testo)E.testo=f.testo.value;if(f.video)E.video=f.video.value;
 E.minuti=f.minuti.value;E.ordine=f.ordine.value;E.breve=f.breve.checked;E.attivo=f.attivo.checked&&!f.attivo.disabled;E.pagamento=!!f.pagamento?.checked;
 if(f.prodotto)E.prodotto=f.prodotto.value;
 if(f.dom0)E.domande=[0,1,2].map(k=>f['dom'+k].value).filter(Boolean);
 E.changed=!!it&&(E.tipo!==it.tipo||(E.tipo==='video'?ytId(E.video)!==it.video:E.testo!==(it.testo||'')));
 return E;
}
const focusName=n=>{const e=document.querySelector(`#stform [name=${n}]`);e?.focus();};
async function ensureNames(E){const c=corsoById(E.corso);if(c){await loadCorso(c).catch(()=>{});await nomi(c).catch(()=>{});}}
export async function studiaChange(t){
 const V=H.V;if(!V.st)return;
 if(t.id==='stfilt'){V.st.filt=t.value;H.render();document.getElementById('stfilt')?.focus();return;}
 const f=t.closest('#stform');if(!f)return;
 const E=readForm(f),n=t.name;
 if(n==='gal'){E.gal=t.value;E.corso=E.pl=E.sat=E.ps='';E.domande=[];}
 else if(n==='corso'){E.pl=E.sat=E.ps='';E.corso=t.value;E.domande=[];await ensureNames(E);}
 else if(n==='pl'){E.pl=t.value;E.sat=E.ps='';E.domande=[];}
 else if(n==='sat'){E.sat=t.value;E.ps='';E.domande=[];}
 else if(n==='ps'){E.ps=t.value;E.domande=[];}
 else if(!['tipo','pagamento','breve'].includes(n))return; // i campi di testo non ridisegnano (il clic dopo andrebbe perso)
 H.render();focusName(n==='tipo'?'tipo':n);
}
export function studiaInput(t){
 if(t.name==='video'&&t.closest('#stform')){const v=document.getElementById('stvprev');if(v)v.innerHTML=vprev(t.value);return;}
 if(t.id!=='sttesto')return;
 const p=document.getElementById('stprev');if(p)p.innerHTML=md(t.value)||'<p class="mut">L\'anteprima del testo compare qui.</p>';
}
function fmt(kind){
 const ta=document.getElementById('sttesto');if(!ta)return;
 const s=ta.selectionStart,e=ta.selectionEnd,v=ta.value,selT=v.slice(s,e);
 let rep,cs,ce;
 if(kind==='b'||kind==='i'){const m=kind==='b'?'**':'*';rep=m+(selT||'testo')+m;cs=s+m.length;ce=cs+(selT||'testo').length;}
 else{const ls=v.lastIndexOf('\n',s-1)+1,le=v.indexOf('\n',e);const end=le<0?v.length:le,block=v.slice(ls,end);
  const lines=block.split('\n').map((l,i)=>kind==='h'?'## '+l.replace(/^#{1,2}\s+/,''):kind==='ul'?'- '+l.replace(/^\s*[-•]\s+/,''):(i+1)+'. '+l.replace(/^\s*\d+[.)]\s+/,''));
  ta.setRangeText(lines.join('\n'),ls,end,'select');ta.dispatchEvent(new Event('input',{bubbles:true}));ta.focus();return;}
 ta.setRangeText(rep,s,e,'end');ta.setSelectionRange(cs,ce);ta.dispatchEvent(new Event('input',{bubbles:true}));ta.focus();
}
function payload(E){
 const nodo=E.ps||E.sat||E.pl||E.corso,min=String(E.minuti).trim().replace(',','.'),ord=String(E.ordine).trim();
 if(!E.titolo.trim())return {err:'Scrivi il titolo.',f:'titolo'};
 if(EN()&&!E.gal)return {err:'Scegli la galassia.',f:'gal'};
 if(!E.corso)return {err:EN()?'Scegli la materia a cui è collegato.':'Scegli il corso a cui è collegato.',f:'corso'};
 if(E.tipo==='video'&&!ytId(E.video))return {err:'Indirizzo del video di YouTube non riconosciuto.',f:'video'};
 if(E.tipo==='testo'&&!E.testo.trim())return {err:'Scrivi il testo.',f:'testo'};
 if(min&&!(Number(min)>0&&Number(min)<=600))return {err:'Durata: un numero di minuti (per esempio 2 o 1,5).',f:'minuti'};
 if(ord&&!/^-?\d{1,4}$/.test(ord))return {err:'Ordine: un numero intero.',f:'ordine'};
 return {p:{id:E.id||null,nodo,corso:E.corso,tipo:E.tipo,titolo:E.titolo.trim(),anteprima:E.anteprima.trim(),testo:E.tipo==='testo'?E.testo:'',
  video:E.tipo==='video'?ytId(E.video):null,minuti:min?Number(min):null,ordine:ord?Number(ord):0,breve:E.breve,domande:E.domande||[],
  attivo:E.attivo,pagamento:E.pagamento,prodotto:E.pagamento?E.prodotto||null:null,...(EN()?{percorso:E.gal}:{})}};
}
export async function studiaSubmit(f){
 const V=H.V;
 if(f.id==='stform'){
  const E=readForm(f),r=payload(E);
  f.querySelectorAll('[aria-invalid]').forEach(x=>x.removeAttribute('aria-invalid'));
  if(r.err){H.status(r.err,true);const x=f.querySelector(`[name=${r.f}]`);if(x){x.setAttribute('aria-invalid','true');x.focus();}return;}
  H.say('Salvo…');
  const {data,error}=await rpcS('dextera_admin_studia_salva',{p:r.p});
  if(error){H.status(errS(error),true);return;}
  V.st.edit=null;await loadStudia();
  H.say('Salvato'+(E.changed&&!EN()?': il segno «visto» è stato tolto, serve di nuovo un docente.':'.'));
  document.querySelector(`[data-a=stedit][data-id="${data}"]`)?.focus();return;
 }
 if(f.id==='stprod'){
  const nome=f.nome.value.trim();if(!nome){H.status('Scrivi il nome del prodotto.',true);f.nome.focus();return;}
  let id=nome.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)||'prodotto';
  const ids=new Set(V.st.prodotti.map(p=>p.id));for(let i=2,b=id;ids.has(id);i++)id=(b.slice(0,37)+'-'+i);
  const {error}=await V.sb.rpc('dextera_admin_prodotto_salva',{p_id:id,p_nome:nome,p_corso:f.corso.value||null});
  if(error){H.status(errS(error),true);return;}
  await loadStudia();H.say('Prodotto «'+nome+'» aggiunto.');document.querySelector('#stprod [name=nome]')?.focus();return;
 }
 if(f.id==='sblform'){
  const id=V.sel,p=V.st?.prodotti.find(x=>x.id===f.prodotto.value);
  if(!confirm('Dare l\'accesso a «'+(p?.nome||f.prodotto.value)+'»'+(f.al.value?' fino al '+H.day(f.al.value):' senza scadenza')+'?'))return;
  const {error}=await V.sb.rpc('dextera_admin_sblocco_dai',{p_user:id,p_prodotto:f.prodotto.value,p_al:f.al.value||null,p_nota:f.nota.value});
  if(error){H.status(errS(error),true);return;}
  await loadSbl(id);H.say('Accesso dato: vale dalla prossima apertura dell\'app con la rete.');document.getElementById('sbl-t')?.focus();
 }
}
export async function studiaClick(a,b){
 const V=H.V,S=V.st;
 if(a==='stnew'){const g1=S.ente?(S.filt||(S.galassie?.length===1?S.galassie[0]:'')):'';
  S.edit={id:null,gal:g1,tipo:'testo',titolo:'',corso:S.ente?'':S.filt||'',pl:'',sat:'',ps:'',anteprima:'',testo:'',video:'',minuti:'',ordine:0,breve:false,domande:[],attivo:false,pagamento:false,prodotto:'',changed:false};
  if(S.edit.corso)await ensureNames(S.edit);H.render();focusName('titolo');}
 else if(a==='stedit'){const i=S.items.find(x=>String(x.id)===b.dataset.id);if(!i)return;S.edit=draftOf(i);await ensureNames(S.edit);H.render();document.getElementById('stf-t')?.setAttribute('tabindex','-1');document.getElementById('stf-t')?.focus();}
 else if(a==='stcancel'){const id=S.edit?.id;S.edit=null;H.render();(id&&document.querySelector(`[data-a=stedit][data-id="${id}"]`)||document.querySelector('[data-a=stnew]'))?.focus();}
 else if(a==='stfmt')fmt(b.dataset.v);
 else if(a==='stdel'){const i=S.items.find(x=>x.id===S.edit.id);if(!confirm('Eliminare «'+i.titolo+'» per sempre? Sparisce anche dall\'app.'))return;
  const {error}=await rpcS('dextera_admin_studia_togli',{p_id:i.id});if(error){H.status(errS(error),true);return;}
  S.edit=null;await loadStudia();H.say('Contenuto eliminato.');document.querySelector('[data-a=stnew]')?.focus();}
 else if(a==='stseen'||a==='stunseen'){const i=S.items.find(x=>x.id===S.edit.id),un=a==='stunseen';
  if(un&&!confirm('Togliere il segno «visto»? '+(i.attivo?'Il contenuto si spegne e gli studenti non lo vedono più.':'')))return;
  if(!un&&!confirm('Confermi di aver '+(i.tipo==='video'?'visto il video':'letto il testo')+' «'+i.titolo+'» per intero?'))return;
  const {error}=await V.sb.rpc('dextera_studia_visto',{p_id:i.id,p_visto:!un});if(error){H.status(errS(error),true);return;}
  await loadStudia();if(V.st.edit){const n=V.st.items.find(x=>x.id===i.id);if(n){const k=V.st.edit;Object.assign(k,{attivo:n.attivo});}}H.render();
  H.say(un?'Segno tolto.':'Segnato come visto: ora puoi attivarlo.');document.querySelector('[data-a=stseen],[data-a=stunseen]')?.focus();}
 else if(a==='stacc'){const on=!S.acceso;
  if(!confirm(on?'Accendere la scheda «Studia» per tutti? Gli studenti vedranno i contenuti attivi ('+S.items.filter(i=>i.attivo).length+') dalla prossima apertura dell\'app con la rete.':'Spegnere la scheda «Studia»? Gli studenti non la vedranno più (tu e i docenti sì, come anteprima).'))return;
  const {error}=await V.sb.rpc('dextera_admin_studia_accendi',{p_acceso:on});if(error){H.status(errS(error),true);return;}
  await loadStudia();H.say(on?'Scheda «Studia» accesa per tutti.':'Scheda «Studia» spenta.');document.querySelector('[data-a=stacc]')?.focus();}
 else if(a==='stpdel'){const p=S.prodotti.find(x=>x.id===b.dataset.id);
  if(!confirm('Togliere il prodotto «'+p.nome+'»? Si tolgono anche i suoi '+p.accessi+' accessi; i contenuti restano, senza prodotto.'))return;
  const {error}=await V.sb.rpc('dextera_admin_prodotto_togli',{p_id:p.id});if(error){H.status(errS(error),true);return;}
  await loadStudia();H.say('Prodotto tolto.');document.querySelector('#stprod [name=nome]')?.focus();}
 else if(a==='sbldel'){const x=(V.sbl||[]).find(y=>String(y.id)===b.dataset.id);if(!x||!confirm('Togliere l\'accesso a «'+x.nome+'»?'))return;
  const {error}=await V.sb.rpc('dextera_admin_sblocco_togli',{p_id:x.id});if(error){H.status(errS(error),true);return;}
  await loadSbl(V.sel);H.say('Accesso tolto.');document.getElementById('sbl-t')?.focus();}
}
// v0.250.0: l'editor delle galassie apre il modulo di Studia nel suo spazio, già collegato al satellite o al passo
export const studiaForm=()=>H.V.st?.edit?formHtml(H.V.st.edit):'';
export async function studiaNuovo(o){
 const S=H.V.st;if(!S)return;try{await mappa();}catch(e){}
 S.edit={id:null,gal:'',tipo:'testo',titolo:'',corso:'',pl:'',sat:'',ps:'',anteprima:'',testo:'',video:'',minuti:'',ordine:0,breve:false,domande:[],attivo:false,pagamento:false,prodotto:'',changed:false,...o};
 await ensureNames(S.edit);H.render();focusName('titolo');
}
export const studiaDi=ids=>(H.V.st?.items||[]).filter(i=>!i.scheda&&ids.includes(i.nodo));
export const studiaDirty=()=>!!H?.V.st?.edit;
