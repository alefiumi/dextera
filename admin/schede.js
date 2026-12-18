/* v0.230.0 (Corso Standard ABA, fase 6, docs/corso-standard-aba/piano-codice.md): editor delle schede di «Leggi e guarda» e della strategia
   di un satellite. Vale per qualunque satellite di qualunque galassia (anche dello staff dell'ente, sulle sue materie). Si apre da Struttura:
   Mappa dei corsi → satellite → «📖 Leggi e guarda», o dall'albero delle galassie. Le schede vanno nella bozza della struttura come campi
   «leggi» ({sezioni: [{titolo, testo, lunga?, misura?}], registrazione?}) e «strategia» della riga del satellite (ambito 'mappa'); il server
   le controlla (20270211090000_dextera_schede.sql: al massimo 20 schede, niente HTML) e «Pubblica» le porta nell'app, sopra quelle dei file
   (js/struttura.js). Testo formattato con md() di js/studia-testo.js, come nell'app. Il contatore delle parole avvisa sopra 60 (consigliate) e
   70 parole, e oltre 10 schede; l'anteprima mostra la scheda come nel carosello del telefono (js/carosello.js), con la misura del carattere. */
import {F,S,rowOf,vistaSx,rawI,rpcN,errS,loadStruttura,clone,canon,hh} from './struttura.js';
import {quizFiles} from './domande.js';
import {md} from '../js/studia-testo.js';

const MAX=20,CONS=10,PAR_OK=60,PAR_MAX=70;
const MIS=[['piccolo','Piccolo'],['medio','Medio (come di solito)'],['grande','Grande']];
const HTML_RE=/<[A-Za-z/!?]/;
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
const norm=L=>{const sz=((L&&L.sezioni)||[]).map(z=>{const y={titolo:String(z.titolo||'').trim(),testo:String(z.testo||'').replace(/\r/g,'').replace(/\s+$/,'')};if(z.lunga)y.lunga=true;if(z.misura==='piccolo'||z.misura==='grande')y.misura=z.misura;return y;});
 if(!sz.length)return null;const o={sezioni:sz};if(L.registrazione&&String(L.registrazione).trim())o.registrazione=String(L.registrazione).trim();return o;};

export async function apriSchede(sid){
 const X=S(),H=hh();if(!X)return;
 if(!F.Q){H.say('Leggo le schede dei file…');try{await quizFiles();}catch(e){}H.say('');}
 const W=vistaSx(),x=W.I.get(sid);if(!x||x.tipo!=='satellite')return;
 const A=attuale(sid);
 X.edit=null;
 X.lg={sid,nome:x.n.nome,sezioni:clone(A.leggi?.sezioni||[]).map(z=>({titolo:z.titolo||'',testo:z.testo||'',lunga:!!z.lunga,misura:z.misura||'medio'})),
  registrazione:A.leggi?.registrazione||'',strategia:A.strategia||'',i:0,pv:0,dirty:false,cambiato:A.cambiato};
 H.render();document.getElementById('lg-t')?.focus();
}
export const schedeDirty=()=>!!S()?.lg?.dirty;

function problemi(L){
 const E=[],A=[];
 if(L.sezioni.length>MAX)E.push(`Al massimo ${MAX} schede (ora ${L.sezioni.length}).`);
 else if(L.sezioni.length>CONS)A.push(`${L.sezioni.length} schede: ne sono consigliate al massimo ${CONS}. Valuta di dividere l'argomento.`);
 L.sezioni.forEach((z,i)=>{const n=i+1;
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
 return `<div class="lgph" aria-label="Anteprima come sul telefono">
   <div class="lgk">📖 Leggi e guarda</div><div class="lgh">${esc(L.nome)}</div>
   <div class="lgbar" aria-hidden="true"><i style="width:${((i+1)/(n+1)*100).toFixed(1)}%"></i></div>
   <div class="lgn">${i+1} di ${n+1}</div>
   <section class="lgs${z.lunga?' lunga':''}${m}"><h3>${esc(z.titolo||'(senza titolo)')}</h3><div class="lgb">${md(z.testo)}</div>${z.lunga?'<p class="lgl">↕ Scheda lunga: scorri per leggerla tutta</p>':''}</section>
  </div>
  <div class="row"><button type="button" class="btn" data-a="sxlgpv"${i?'':' disabled'}>‹ Indietro</button><button type="button" class="btn" data-a="sxlgnx"${i<n-1?'':' disabled'}>Avanti ›</button></div>`;
}

export function schedeHtml(){
 const X=S(),L=X?.lg;if(!L)return '';
 const H=hh(),esc=H.esc,n=L.sezioni.length,z=L.sezioni[L.i],{E,A}=problemi(L),p=z?parole(z.testo):0;
 return `<div class="box lged" id="sxlg" aria-labelledby="lg-t"><h2 id="lg-t" tabindex="-1">📖 Leggi e guarda · ${esc(L.nome)}</h2>
  <p class="small mut">${esc(L.sid)} · ${n} ${n===1?'scheda':'schede'} · ${L.cambiato?'cambiate nella bozza':'come nei file'}${L.dirty?' · <b>modifiche non salvate</b>':''}. Una idea per scheda, ${PAR_OK} parole consigliate (al massimo ${PAR_MAX}); al massimo ${CONS} schede consigliate. I testi scritti con l'AI restano «da verificare».</p>
  ${E.length?`<div class="msg err" role="alert"><b>Da correggere prima di salvare</b><ul>${E.map(e=>`<li>${esc(e)}</li>`).join('')}</ul></div>`:''}
  ${A.length?`<div class="msg"><b>Da controllare</b><ul>${A.map(e=>`<li>${esc(e)}</li>`).join('')}</ul></div>`:''}
  <div class="lgcols">
   <div class="lgsx">
    <h3>Schede</h3>
    ${n?`<ol class="lgl1">${L.sezioni.map((s,k)=>{const q=parole(s.testo);return `<li${k===L.i?' class="on"':''}><button type="button" class="lgsel" data-a="sxlgsel" data-v="${k}" aria-current="${k===L.i?'true':'false'}">${k+1}. <span data-lgt="${k}">${esc(s.titolo||'(senza titolo)')}</span> <span class="small ${parCls(q)}" data-lgw="${k}">${q} parole</span></button>
      <span class="row lgmv"><button type="button" class="btn" data-a="sxlgsu" data-v="${k}"${k?'':' disabled'} aria-label="Sposta su la scheda ${k+1}">↑</button><button type="button" class="btn" data-a="sxlggiu" data-v="${k}"${k<n-1?'':' disabled'} aria-label="Sposta giù la scheda ${k+1}">↓</button><button type="button" class="btn lgdel" data-a="sxlgdel" data-v="${k}" aria-label="Togli la scheda ${k+1}">✕</button></span></li>`;}).join('')}</ol>`:'<p class="small mut">Nessuna scheda.</p>'}
    <div class="row"><button type="button" class="btn" data-a="sxlgadd"${n>=MAX?' disabled':''}>＋ Aggiungi una scheda</button></div>
    ${z?`<div class="lgform">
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
 if(z){if(g('lgtit'))z.titolo=g('lgtit').value;if(g('lgtxt'))z.testo=g('lgtxt').value;if(g('lglun'))z.lunga=g('lglun').checked;if(g('lgmis'))z.misura=g('lgmis').value;}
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
 if(z){const p=parole(z.testo),w=document.getElementById('lgwc');if(w){w.textContent=parTxt(p);w.className='small '+parCls(p);}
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
  const nuovo=norm({sezioni:L.sezioni,registrazione:L.registrazione}),fil=norm(b.leggi);
  if(canon(nuovo)===canon(fil))delete d.leggi;else d.leggi=nuovo;
  const st=L.strategia.replace(/\r/g,'').trim();
  if(st===String(b.strategia||'').trim())delete d.strategia;else d.strategia=st||null;
 }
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
 if(a==='sxlgadd'){if(L.sezioni.length>=MAX)return;L.sezioni.push({titolo:'',testo:'',lunga:false,misura:'medio'});L.i=L.pv=L.sezioni.length-1;L.dirty=true;ridisegna('#lgtit');H.say('Scheda aggiunta: scrivi titolo e testo.');return;}
 if(a==='sxlgsu'||a==='sxlggiu'){const j=a==='sxlgsu'?k-1:k+1;if(j<0||j>=L.sezioni.length)return;[L.sezioni[k],L.sezioni[j]]=[L.sezioni[j],L.sezioni[k]];L.i=L.pv=j;L.dirty=true;
  ridisegna(`[data-a=${a}][data-v="${j}"]:not([disabled])`);if(!document.activeElement?.dataset?.a)document.querySelector(`[data-a=sxlgsel][data-v="${j}"]`)?.focus();H.say(`Scheda spostata al posto ${j+1}.`);return;}
 if(a==='sxlgdel'){const z=L.sezioni[k];if((z.titolo||z.testo)&&!confirm(`Togliere la scheda ${k+1} «${z.titolo||'senza titolo'}»?`))return;L.sezioni.splice(k,1);L.i=L.pv=Math.max(0,Math.min(k,L.sezioni.length-1));L.dirty=true;
  ridisegna(L.sezioni.length?`[data-a=sxlgsel][data-v="${L.i}"]`:'[data-a=sxlgadd]');H.say('Scheda tolta (salva per tenerla).');return;}
}
// il pulsante che apre l'editor (mappa dei corsi, albero delle galassie, modulo del satellite)
export function lgBtn(sid,esc){const n=contaSchede(sid);return `<button type="button" class="btn" data-a="sxlg" data-id="${esc(sid)}">📖 Leggi e guarda${n?` (${n})`:''}</button>`;}
// può l'utente salvare le schede di questo satellite? Dextera sì; lo staff dell'ente solo sulle materie del suo ente
export function lgPuo(sid){const e=S()?.ente;if(!e)return true;const c=corsoDi(sid);return !!c&&c.ente===e;}
