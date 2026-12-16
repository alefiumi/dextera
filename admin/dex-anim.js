/* Gestionale: animazioni di DEX scelte per galassia (v0.180.0, rilascio 4 della sezione DEX; spiegazione in docs/dex/gestionale.md).
   Riquadro «Animazioni di DEX» nella sezione 🪐 DEX (solo super amministratore): libreria di animazioni caricate (sequenza di immagini,
   file animato WebP/GIF/APNG, Lottie), scelta di quale usare in ogni momento per tutte le galassie o per una galassia, battute dell'ingresso
   nella galassia. Si salva e si pubblica con battute e diramazioni (p_anim). Controlli uguali all'app: erroreAnim() in js/dex-anim.js. */
import {TIPI,MOMENTI,nomeMomento,erroreAnim,erroreVoce,erroreIngresso,fileDi,MAX_INGR,MAX_LIB,vuota,FORME_BASE,MAX_GIRO,MAX_SET} from '../js/dex-anim.js';
import {urlPubblico,sha256,visHtml,registraLottie,lottieDi,MAX_FILE} from '../js/dex-immagini.js';
import {POSE} from '../js/dex-battute.js';
import {ASSET} from '../js/dex-dialoghi.js';

export const SQL_ANIM='supabase/migrations/20270110090000_dextera_dex_animazioni.sql';
let H=null;
export const initAnim=h=>{H=h;};
const ANTE=new Map();                         // percorso → blob: per le anteprime (la CSP non permette immagini da Supabase)
const IMG={'image/webp':'webp','image/png':'png','image/jpeg':'jpg','image/gif':'gif'},MAX_SEQ=524288;
const NPOSA={naturale:'naturale',curioso:'curioso',felice:'felice',assonnato:'assonnato',pensieroso:'pensieroso',sorpreso:'sorpreso',determinato:'determinato',sornione:'sornione'};

// copia di lavoro: {lib, usa, ingresso}
export const animDa=x=>{const A=x&&typeof x==='object'?JSON.parse(JSON.stringify(x)):vuota();A.lib=Array.isArray(A.lib)?A.lib:[];A.usa=A.usa&&typeof A.usa==='object'?A.usa:{};A.ingresso=A.ingresso&&typeof A.ingresso==='object'?A.ingresso:{};
 // v0.191.0: il giro unico di prima diventa il set «Giro predefinito», usato da tutti
 if(!Array.isArray(A.giri)){A.giri=Array.isArray(A.giro)?[{id:'predefinito',nome:'Giro predefinito',forme:A.giro}]:[];A.giro_usa=Array.isArray(A.giro)?{'*':'predefinito'}:{};}
 if(!A.giro_usa||typeof A.giro_usa!=='object'||Array.isArray(A.giro_usa))A.giro_usa={};delete A.giro;return A;};
// per il salvataggio: senza le galassie vuote
export function animPulita(A){
 const usa={},ingresso={};
 for(const [g,m] of Object.entries(A.usa||{})){const k=Object.entries(m||{}).filter(([,v])=>v);if(k.length)usa[g]=Object.fromEntries(k);}
 for(const [g,rs] of Object.entries(A.ingresso||{}))if(Array.isArray(rs)&&rs.length)ingresso[g]=rs.map(x=>({t:String(x.t||'').trim(),p:x.p,...(x.a?{a:x.a}:{})}));
 const x={lib:(A.lib||[]).map(a=>{const y={id:a.id,nome:String(a.nome||'').trim(),tipo:a.tipo,f:[...a.f]};if(a.tipo==='seq')y.ms=a.ms;if(a.tipo!=='file')y.giri=a.giri;if(a.fermo)y.fermo=a.fermo;return y;}),usa,ingresso};
 // v0.191.0: set di giri e scelte (solo set che esistono); il giro unico di prima non si salva più
 const ok=g=>FORME_BASE.includes(g)||(A.lib||[]).some(a=>a.id===g);
 if(Array.isArray(A.giri)&&A.giri.length){x.giri=A.giri.map(g=>({id:g.id,nome:String(g.nome||'').trim(),forme:(g.forme||[]).filter(ok).slice(0,MAX_GIRO)}));
  const ids=new Set(x.giri.map(g=>g.id)),u={};for(const [k,v] of Object.entries(A.giro_usa||{}))if(ids.has(v))u[k]=v;if(Object.keys(u).length)x.giro_usa=u;}
 return x;
}
export const erroriAnim=D=>D.A&&erroreAnim(animPulita(D.A),true)?1:0;

// anteprime dei file già caricati (Lottie: i dati letti)
export async function anteprimeAnim(A){
 const ps=fileDi(A).filter(p=>!ANTE.has(p)&&!lottieDi(p));if(!ps.length)return;
 await Promise.all(ps.map(async p=>{try{const r=await fetch(urlPubblico(p),{cache:'no-cache'});if(!r.ok)return;
  if(p.endsWith('.json'))registraLottie(p,await r.json());else ANTE.set(p,URL.createObjectURL(await r.blob()));}catch(e){}}));
 if(H.V.dx&&H.V.tab==='dex')H.render();
}
// l'anteprima di una voce (px), o un segnaposto se i file non sono ancora qui
function ante(a,px=64){
 if(!a)return '';
 if(a.tipo==='lottie')return lottieDi(a.f[0])?visHtml({tipo:'lottie',p:a.f[0],giri:a.giri|0},px):'<span class="mut small">Anteprima in arrivo…</span>';
 const u=a.f.map(p=>ANTE.get(p));if(!u.every(Boolean))return '<span class="mut small">Anteprima in arrivo…</span>';
 if(a.tipo==='file')return visHtml({tipo:'file',f:u,fermo:a.fermo?ANTE.get(a.fermo)||null:null},px);
 return visHtml({f:u,ms:Number.isFinite(a.ms)&&a.ms>=60?a.ms:150,giri:a.giri|0},px);
}
const posaImg=(p,px=40)=>ASSET[p]?`<img class="dxa" src="../img/dex/${ASSET[p]}" alt="" width="${px}" height="${px}">`:'';
const quanteVolte=(A,id)=>{let n=0;for(const m of Object.values(A.usa||{}))for(const v of Object.values(m||{}))if(v===id)n++;for(const rs of Object.values(A.ingresso||{}))for(const x of rs||[])if(x.a===id)n++;return n;};

/* ---------- disegno ---------- */
const NFORMA={'forma-osso':'Osso','forma-cuore':'Cuore','forma-encefalo':'Encefalo','forma-neurone':'Neurone','forma-polmoni':'Polmoni'};
// v0.189.0: elenco da spuntare (forme di sempre, poi la libreria); senza scelta salvata sono spuntate le cinque di sempre
function giroH(D,MAPPA){
 const esc=H.esc,A=D.A,gals=(MAPPA&&MAPPA.gal)||[],enti=D.enti||[],ok=g=>FORME_BASE.includes(g)||A.lib.some(a=>a.id===g);
 const setH=(g,si)=>{const on=new Set(g.forme||[]),n=[...on].filter(ok).length,id=`dxan-gs-${si}`;
  const voce=(fid,img,nome)=>`<li><label class="ck dxgiro"><input type="checkbox" data-an="gsf" data-g="${esc(fid)}"${on.has(fid)?' checked':''}${!on.has(fid)&&n>=MAX_GIRO?' disabled':''}> <span class="dxvp">${img}</span> ${esc(nome)}</label></li>`;
  const usato=Object.entries(A.giro_usa).filter(([,v])=>v===g.id).length;
  return `<li class="dxgs" data-s="${si}"><details${D.gsOpen===si?' open':''}><summary><b>${esc(g.nome||'Senza nome')}</b> <span class="tag">${n} ${n===1?'forma':'forme'}</span>${usato?`<span class="tag risolta">usato in ${usato} ${usato===1?'scelta':'scelte'}</span>`:'<span class="tag">non usato</span>'}</summary>
   <label class="f">Nome del set<input type="text" id="${id}-n" data-an="gsn" maxlength="60" value="${esc(g.nome)}"></label>
   <ul class="dxgl">${FORME_BASE.map(f=>voce(f,posaImg(f,40),NFORMA[f]+' (di sempre)')).join('')}${A.lib.map(a=>voce(a.id,ante(a,40),a.nome||'Senza nome')).join('')}</ul>
   <p class="small mut">${n?`${n} ${n===1?'forma':'forme'} nel giro, nell'ordine dell'elenco.`:'Nessuna forma: con questo set DEX resta com\'è.'}</p>
   <div class="row"><button type="button" class="btn mini" data-a="dxangdup">Duplica</button><button type="button" class="btn mini bad" data-a="dxangdel">Elimina…</button></div></details></li>`;};
 const sel=(k,nome,eredita)=>`<li class="dxu"><span class="dxud"><b>${esc(nome)}</b><select id="dxan-gu-${esc(k.replace(/[^a-z0-9]/gi,'-'))}" data-an="gusa" data-k="${esc(k)}" aria-label="Set di giri per ${esc(nome)}">
   <option value="">${esc(eredita)}</option>${A.giri.map(g=>`<option value="${esc(g.id)}"${A.giro_usa[k]===g.id?' selected':''}>${esc(g.nome||'Senza nome')}</option>`).join('')}</select></span></li>`;
 const nT=A.giri.find(g=>g.id===A.giro_usa['*'])?.nome;
 const come='Come per tutti ('+(nT||'le cinque forme di sempre')+')';
 return `<h4>Set di giri</h4>${A.giri.length?`<ul class="dxgsl">${A.giri.map(setH).join('')}</ul>`:'<p class="mut">Nessun set: DEX passa per le cinque forme di sempre.</p>'}
  <div class="row"><button type="button" class="btn" data-a="dxangnew"${A.giri.length>=MAX_SET?' disabled':''}>＋ Nuovo set</button></div>
  <h4>Quale set usare</h4>
  <p class="small mut">Vince l'ente, poi la galassia, poi la scelta per tutti.</p>
  <ul class="dxus">${sel('*','Tutte le galassie e gli enti','Le cinque forme di sempre')}
   ${gals.map(g=>sel('g:'+g.id,'Galassia «'+g.nome+'»',come)).join('')}
   ${enti.map(e=>sel('e:'+e.id,'Ente «'+e.nome+'»',come)).join('')}</ul>`;
}

export function animHtml(D,MAPPA){
 const esc=H.esc,A=D.A,gal=D.agal||'*',gals=(MAPPA&&MAPPA.gal)||[];
 if(!D.animOk)return `<div class="box" aria-labelledby="dx-an"><h2 id="dx-an">Animazioni di DEX</h2><p class="msg err">Sul server manca il file ${esc(SQL_ANIM)}: le animazioni non si salvano finché l'autore non lo applica dallo SQL Editor di Supabase.</p></div>`;
 const e=erroreAnim(animPulita(A),true);
 const nomeV=id=>id==='-'?'DEX di sempre':(A.lib.find(a=>a.id===id)?.nome||'?');
 const libH=A.lib.length?`<ul class="dxlib">${A.lib.map((a,i)=>{const ev=erroreVoce({...a,nome:String(a.nome||'').trim()}),n=quanteVolte(A,a.id),id=`dxan-${i}`;
  return `<li class="dxv" data-i="${i}"><div class="dxvp">${ante(a)}</div><div class="dxvd">
   <label class="f">Nome<input type="text" id="${id}-n" data-an="nome" maxlength="60" value="${esc(a.nome)}"></label>
   <p class="small"><span class="tag">${esc(TIPI[a.tipo]||a.tipo)}</span>${a.tipo==='seq'?` ${a.f.length} immagini`:''} · ${n?`usata in ${n} ${n===1?'momento':'momenti'}`:'non usata'}</p>
   ${a.tipo!=='file'?`<div class="fgrid">${a.tipo==='seq'?`<label class="f">Ogni immagine (ms)<input type="number" min="60" max="2000" step="10" id="${id}-ms" data-an="ms" value="${Number.isFinite(a.ms)?a.ms:''}"></label>`:''}
    <label class="f">Quante volte (0 = sempre)<input type="number" min="0" max="20" id="${id}-gi" data-an="giri" value="${Number.isFinite(a.giri)?a.giri:''}"></label></div>`:'<p class="small mut">Velocità e ripetizioni sono quelle del file.</p>'}
   <p class="small${ev?' dxerr':' mut'}" id="${id}-e">${ev?'⚠️ '+esc(ev):''}</p>
   <div class="row"><button type="button" class="btn mini bad" data-a="dxandel">Elimina…</button></div></div></li>`;}).join('')}</ul>`:'<p class="mut">Nessuna animazione caricata.</p>';
 const sel=(m,v)=>{const dflt=gal!=='*'?(A.usa['*']||{})[m]:null;
  const opts=gal==='*'?[['','DEX di sempre']]:[['',`Come in tutte le galassie (${dflt?esc(nomeV(dflt)):'DEX di sempre'})`],['-','DEX di sempre']];
  return `<select id="dxan-u-${esc(m.replace('.','-'))}" data-an="usa" data-m="${esc(m)}" aria-label="${esc(nomeMomento(m))}">${opts.map(([k,t])=>`<option value="${k}"${(v||'')===k?' selected':''}>${t}</option>`).join('')}${A.lib.map(a=>`<option value="${esc(a.id)}"${v===a.id?' selected':''}>${esc(a.nome||'Senza nome')}</option>`).join('')}</select>`;};
 const pres=(D.B.presentazione?.righe||[]).slice(0,10);
 const mom=MOMENTI.filter(m=>!m.startsWith('pres.')||+m.slice(5)<pres.length);
 const scelte=A.usa[gal]||{};
 const righe=mom.map(m=>{const v=scelte[m]||'',vale=v||(gal!=='*'?(A.usa['*']||{})[m]:'')||'',voce=vale&&vale!=='-'?A.lib.find(a=>a.id===vale):null;
  const sotto=m.startsWith('pres.')?`<small class="mut">«${esc(pres[+m.slice(5)].t)}»</small>`:'';
  const base=m.startsWith('posa.')?m.slice(5):m.startsWith('pres.')?pres[+m.slice(5)].p:'naturale';
  return `<li class="dxu"><span class="dxvp">${voce?ante(voce,44):posaImg(base,44)}</span><span class="dxud"><b>${esc(nomeMomento(m))}</b>${sotto}${sel(m,v)}</span></li>`;}).join('');
 const ING=A.ingresso[gal],ingAll=gal!=='*'&&!ING&&A.ingresso['*'];
 const ingH=ING?`<ol class="dxl">${ING.map((x,j)=>{const ej=erroreIngresso(x,new Set(A.lib.map(a=>a.id)),true),id=`dxan-i-${j}`,voce=x.a?A.lib.find(a=>a.id===x.a):null;
   return `<li class="dxr" data-j="${j}"><div class="dxb">${voce?ante(voce,44):posaImg(x.p,44)}<label class="f"><span class="sr">Battuta ${j+1}</span><textarea id="${id}-t" data-an="it" rows="2" maxlength="200">${esc(x.t)}</textarea></label></div>
    <p class="small${ej?' dxerr':' mut'}" id="${id}-e">${ej?'⚠️ '+esc(ej):''}</p>
    <div class="row"><label class="f dxp">Posa<select id="${id}-p" data-an="ip">${POSE.map(p=>`<option value="${p}"${p===x.p?' selected':''}>${NPOSA[p]||p}</option>`).join('')}</select></label>
     <label class="f dxp">Animazione<select id="${id}-a" data-an="ia"><option value="">nessuna (la posa)</option>${A.lib.map(a=>`<option value="${esc(a.id)}"${x.a===a.id?' selected':''}>${esc(a.nome||'Senza nome')}</option>`).join('')}</select></label>
     <button type="button" class="btn mini" data-a="dxaniu" aria-label="Sposta su la battuta ${j+1}"${j?'':' disabled'}>↑</button><button type="button" class="btn mini" data-a="dxanig" aria-label="Sposta giù la battuta ${j+1}"${j<ING.length-1?'':' disabled'}>↓</button>
     <button type="button" class="btn mini" data-a="dxanix" aria-label="Togli la battuta ${j+1}">Togli</button></div></li>`;}).join('')}</ol>
   <div class="row"><button type="button" class="btn" data-a="dxanadd"${ING.length>=MAX_INGR?' disabled':''}>＋ Aggiungi battuta</button></div>`
  :`<p class="mut">${ingAll?'Vale l\'ingresso scritto per tutte le galassie.':'Nessun ingresso: entrando nella galassia DEX fa il saluto di sempre.'}</p><div class="row"><button type="button" class="btn" data-a="dxanadd">＋ Scrivi l'ingresso${gal==='*'?' per tutte le galassie':''}</button></div>`;
 const gnome=gal==='*'?'tutte le galassie':esc(gals.find(g=>g.id===gal)?.nome||gal);
 return `<div class="box" aria-labelledby="dx-an"><h2 id="dx-an">Animazioni di DEX</h2>
  <p>Carica animazioni di DEX e scegli dove si vedono: nella riga «DEX ti accompagna» sopra la mappa, nelle battute della presentazione del tour, al primo ingresso in una galassia e al posto di ogni posa, in tutti i fumetti. Le scelte valgono per tutte le galassie o per una sola (per esempio la LUISS), che vince sulla prima. Senza scelta resta DEX di sempre.</p>
  <p class="small mut">Si salvano e si pubblicano con le battute. L'app scarica i file una volta e li tiene sul telefono: valgono anche offline. Con «riduci movimento» un'animazione resta ferma.</p>
  ${!D.imgOk?`<p class="msg err">Per caricare i file serve l'archivio delle immagini di DEX (file supabase/migrations/20270102090000_dextera_dex_immagini.sql), poi ${esc(SQL_ANIM)}.</p>`:''}
  ${e?`<p class="small dxerr" role="status">⚠️ ${esc(e)}</p>`:''}
  <h3>Libreria</h3>${libH}
  <div class="row">${D.imgOk?`<label class="btn" for="dxan-file">＋ Carica un'animazione…</label><input type="file" class="sr" id="dxan-file" data-an="file" multiple accept="image/webp,image/png,image/jpeg,image/gif,application/json,.json"${A.lib.length>=MAX_LIB?' disabled':''}>`:''}</div>
  <p class="small mut">Un file WebP animato, GIF o PNG animato (APNG), fino a 2 MB; oppure da 2 a 12 immagini WebP, PNG o JPEG (fino a 512 KB l'una, nell'ordine dei nomi: 1.png, 2.png…); oppure un'animazione Lottie (.json, fino a 2 MB, senza immagini da altri siti). Quadrata, sfondo trasparente, bastano 256×256 px.</p>
  <h3>Dove si vede</h3>
  <label class="f">Galassia<select id="dxan-gal" data-an="gal"><option value="*"${gal==='*'?' selected':''}>Tutte le galassie (predefinita)</option>${gals.map(g=>{const n=Object.keys(A.usa[g.id]||{}).length+(A.ingresso[g.id]?1:0);return `<option value="${esc(g.id)}"${gal===g.id?' selected':''}>${esc(g.nome)}${n?` · ${n} ${n===1?'scelta':'scelte'}`:''}</option>`;}).join('')}</select></label>
  <p class="small mut">Scelte per ${gnome}.${gal!=='*'?' Dove lasci «Come in tutte le galassie» vale la scelta predefinita.':''} Di notte (0–6) la riga «DEX ti accompagna» mostra DEX assonnato.</p>
  <ul class="dxus">${righe}</ul>
  <h3>Giro del mutaforma</h3>
  <p class="small mut">Nella presentazione del tour, la battuta con «Cambia forma mentre parla» fa passare DEX per le forme di un set, poi torna alla sua posa. Crea i set che vuoi (per esempio «Anatomia», «LUISS») e scegli quale usare per tutti, per una galassia o per un ente. Se a quella battuta scegli un'animazione qui sopra, il giro non parte.</p>
  ${giroH(D,MAPPA)}
  <h3>Ingresso nella galassia</h3>
  <p class="small mut">La prima volta che si entra nella galassia (anche cambiandola) DEX la presenta, sopra la mappa, con queste battute al posto del saluto del giorno. Una sola volta per galassia. <code>{galassia}</code> = il nome della galassia.</p>
  ${ingH}</div>`;
}

/* ---------- eventi (da admin/dex.js) ---------- */
const sporca=D=>{D.dirty=true;};
const voceDi=t=>{const li=t.closest&&t.closest('li.dxv');return li?+li.dataset.i:-1;};
const rigaDi=t=>{const li=t.closest&&t.closest('li.dxr[data-j]');return li?+li.dataset.j:-1;};
export function animInput(t){
 const D=H.V.dx,f=t.dataset.an;if(!D||!f)return false;
 if(f==='nome'||f==='ms'||f==='giri'){const a=D.A.lib[voceDi(t)];if(!a)return true;
  if(f==='nome')a.nome=t.value;else a[f]=t.value===''?NaN:Number(t.value);
  sporca(D);const e=erroreVoce({...a,nome:String(a.nome||'').trim()}),p=t.closest('li.dxv')?.querySelector('[id$="-e"]');if(p){p.className='small'+(e?' dxerr':' mut');p.textContent=e?'⚠️ '+e:'';}
  const im=t.closest('li.dxv')?.querySelector('img[data-fr]');if(im&&a.tipo==='seq'&&a.ms>=60){im.dataset.ms=a.ms;im.dataset.giri=a.giri|0;delete im.dataset.t0;}
  abilita();return true;}
 if(f==='gsn'){const gs=t.closest('li.dxgs'),G=gs&&D.A.giri[+gs.dataset.s];if(G){G.nome=t.value;sporca(D);abilita();}return true;}
 if(f==='it'){const g=D.agal||'*',x=(D.A.ingresso[g]||[])[rigaDi(t)];if(!x)return true;x.t=t.value;sporca(D);
  const e=erroreIngresso(x,new Set(D.A.lib.map(a=>a.id)),true),p=t.closest('li')?.querySelector('[id$="-e"]');if(p){p.className='small'+(e?' dxerr':' mut');p.textContent=e?'⚠️ '+e:'';}
  abilita();return true;}
 return false;
}
// salva attivo e pubblica spento senza ridisegnare (il campo resta dov'è)
function abilita(){const b=document.querySelector('[data-a=dxsave]');if(b)b.disabled=false;const pb=document.querySelector('#dxpub button');if(pb)pb.disabled=true;}
export function animChange(t){
 const D=H.V.dx,f=t.dataset.an;if(!D||!f)return false;
 if(f==='nome'||f==='ms'||f==='giri'||f==='it')return true; // già fatto in animInput: niente ridisegno (il fuoco resta)
 if(f==='file'){carica(D,[...t.files]);t.value='';return true;}
 const gs=t.closest&&t.closest('li.dxgs'),si=gs?+gs.dataset.s:-1;
 if(f==='gsn')return true; // già fatto in animInput
 if(f==='gsf'){const G=D.A.giri[si];if(!G)return true;const on=new Set(G.forme||[]),g=t.dataset.g;if(t.checked)on.add(g);else on.delete(g);
  const ordine=[...FORME_BASE,...D.A.lib.map(a=>a.id)];G.forme=ordine.filter(x=>on.has(x)).slice(0,MAX_GIRO);D.gsOpen=si;
  sporca(D);H.render();document.querySelector(`li.dxgs[data-s="${si}"] [data-an=gsf][data-g="${CSS.escape(g)}"]`)?.focus();return true;}
 if(f==='gusa'){const k=t.dataset.k;if(t.value)D.A.giro_usa[k]=t.value;else delete D.A.giro_usa[k];sporca(D);H.render();document.getElementById(t.id)?.focus();return true;}
 if(f==='gal'){D.agal=t.value;H.render();document.getElementById('dxan-gal')?.focus();return true;}
 const g=D.agal||'*';
 if(f==='usa'){const m=t.dataset.m,u=D.A.usa[g]||(D.A.usa[g]={});if(t.value)u[m]=t.value;else delete u[m];if(!Object.keys(u).length)delete D.A.usa[g];
  sporca(D);H.render();document.getElementById(t.id)?.focus();return true;}
 if(f==='ip'||f==='ia'){const x=(D.A.ingresso[g]||[])[rigaDi(t)];if(!x)return true;if(f==='ip')x.p=t.value;else if(t.value)x.a=t.value;else delete x.a;sporca(D);H.render();document.getElementById(t.id)?.focus();return true;}
 return false;
}
export function animClick(a,b){
 const D=H.V.dx,g=D.agal||'*';
 if(a==='dxandel'){const i=voceDi(b),v=D.A.lib[i];if(!v)return;const n=quanteVolte(D.A,v.id);
  if(!confirm('Eliminare l\'animazione «'+(v.nome||'senza nome')+'» dalla libreria?'+(n?' È usata in '+n+(n===1?' momento, che torna':' momenti, che tornano')+' come prima.':'')+' Il file resta nell\'archivio.'))return;
  D.A.lib.splice(i,1);
  for(const [k,m] of Object.entries(D.A.usa)){for(const [mm,id] of Object.entries(m))if(id===v.id)delete m[mm];if(!Object.keys(m).length)delete D.A.usa[k];}
  for(const rs of Object.values(D.A.ingresso))for(const x of rs)if(x.a===v.id)delete x.a;
  for(const G of D.A.giri||[])G.forme=(G.forme||[]).filter(f=>f!==v.id); // v0.191.0
  sporca(D);H.render();H.say('Animazione eliminata: ricordati di salvare.');return;}
 if(a==='dxangnew'||a==='dxangdup'||a==='dxangdel'){ // v0.191.0: set di giri
  const gs=b.closest('li.dxgs'),si=gs?+gs.dataset.s:-1,G=D.A.giri[si],nid=()=>'s'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
  if(a==='dxangnew'){if(D.A.giri.length>=MAX_SET)return;D.A.giri.push({id:nid(),nome:'Nuovo giro '+(D.A.giri.length+1),forme:[...FORME_BASE]});D.gsOpen=D.A.giri.length-1;}
  else if(!G)return;
  else if(a==='dxangdup'){if(D.A.giri.length>=MAX_SET)return;D.A.giri.splice(si+1,0,{id:nid(),nome:(G.nome+' (copia)').slice(0,60),forme:[...G.forme]});D.gsOpen=si+1;}
  else{const n=Object.values(D.A.giro_usa).filter(v=>v===G.id).length;if(!confirm('Eliminare il set «'+G.nome+'»?'+(n?' È usato in '+n+(n===1?' scelta, che torna':' scelte, che tornano')+' come per tutti.':'')))return;
   D.A.giri.splice(si,1);for(const [k,v] of Object.entries(D.A.giro_usa))if(v===G.id)delete D.A.giro_usa[k];D.gsOpen=null;}
  sporca(D);H.render();if(a!=='dxangdel')document.getElementById(`dxan-gs-${D.gsOpen}-n`)?.focus();H.say('Set di giri cambiati: ricordati di salvare.');return;}
 if(a==='dxanadd'){const rs=D.A.ingresso[g]||(D.A.ingresso[g]=[]);if(rs.length>=MAX_INGR)return;
  rs.push({t:rs.length?'':'Benvenuto in {galassia}! Esploriamola insieme.',p:rs.length?rs[rs.length-1].p:'curioso'});sporca(D);H.render();document.getElementById(`dxan-i-${rs.length-1}-t`)?.focus();return;}
 const rs=D.A.ingresso[g],j=rigaDi(b);if(!rs||j<0)return;
 if(a==='dxanix'){rs.splice(j,1);if(!rs.length)delete D.A.ingresso[g];sporca(D);H.render();H.say('Battuta tolta: ricordati di salvare.');return;}
 if(a==='dxaniu'||a==='dxanig'){const k=a==='dxaniu'?j-1:j+1;if(k<0||k>=rs.length)return;[rs[j],rs[k]]=[rs[k],rs[j]];sporca(D);H.render();document.getElementById(`dxan-i-${k}-t`)?.focus();}
}

/* ---------- caricamento ----------
   Nome di ogni file = sha256 del contenuto (img/<sha256>.<tipo>), come le immagini delle diramazioni: stesso file, nessun doppione. */
async function su(b,tipo,est){
 const p='img/'+await sha256(b)+'.'+est;
 const {error}=await H.V.sb.storage.from('dextera-dex').upload(p,new Blob([b],{type:tipo}),{contentType:tipo,upsert:true,cacheControl:'31536000'});
 if(error)throw new Error(error.message||String(error));
 return p;
}
// prima immagine di un file animato (per «riduci movimento»): il browser disegna sulla tela il primo fotogramma
async function primaImmagine(file){
 const u=URL.createObjectURL(file);
 try{const im=new Image();im.src=u;await im.decode();
  const s=Math.min(1,256/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.naturalWidth*s));c.height=Math.max(1,Math.round(im.naturalHeight*s));
  c.getContext('2d').drawImage(im,0,0,c.width,c.height);
  const bl=await new Promise(r=>c.toBlob(r,'image/png'));return bl?await bl.arrayBuffer():null;}
 catch(e){return null;}finally{URL.revokeObjectURL(u);}
}
const nomeDa=f=>f.name.replace(/\.[a-z0-9]+$/i,'').replace(/[<>]/g,'').replace(/[_-]+/g,' ').trim().slice(0,60)||'Animazione';
async function carica(D,files){
 if(!files.length)return;
 if(D.A.lib.length>=MAX_LIB){H.status('La libreria ha già '+MAX_LIB+' animazioni: eliminane una.',true);return;}
 const js=files.filter(f=>f.type==='application/json'||/\.json$/i.test(f.name));
 const id='a'+Date.now().toString(36);
 try{
  if(js.length){
   if(files.length>1){H.status('Un\'animazione Lottie è un solo file .json.',true);return;}
   const f=js[0];if(f.size>MAX_FILE){H.status('«'+f.name+'» supera 2 MB.',true);return;}
   const b=await f.arrayBuffer();let d;try{d=JSON.parse(new TextDecoder().decode(b));}catch(e){H.status('«'+f.name+'» non è un file JSON valido.',true);return;}
   if(!d||typeof d!=='object'||!Array.isArray(d.layers)||!(d.fr>0)||!(d.op>d.ip-1)){H.status('«'+f.name+'» non sembra un\'animazione Lottie (mancano layers, fr, ip, op).',true);return;}
   if((d.assets||[]).some(x=>x&&typeof x.p==='string'&&!x.p.startsWith('data:')&&!x.layers)){H.status('L\'animazione Lottie usa immagini esterne: esportala con le immagini incluse (data:) o senza immagini.',true);return;}
   H.status('Carico l\'animazione Lottie…');
   const p=await su(b,'application/json','json');registraLottie(p,d);
   D.A.lib.push({id,nome:nomeDa(f),tipo:'lottie',f:[p],giri:0});
  }else if(files.length===1){
   const f=files[0];if(!IMG[f.type]){H.status('«'+f.name+'»: solo WebP, PNG, JPEG, GIF o Lottie (.json).',true);return;}
   if(f.size>MAX_FILE){H.status('«'+f.name+'» supera 2 MB: rimpiccioliscilo (bastano 256×256 px).',true);return;}
   H.status('Carico l\'animazione…');
   const p=await su(await f.arrayBuffer(),f.type,IMG[f.type]);ANTE.set(p,URL.createObjectURL(f));
   const fb=await primaImmagine(f);let fermo=null;if(fb){fermo=await su(fb,'image/png','png');ANTE.set(fermo,URL.createObjectURL(new Blob([fb],{type:'image/png'})));}
   D.A.lib.push({id,nome:nomeDa(f),tipo:'file',f:[p],...(fermo?{fermo}:{})});
  }else{
   if(files.length>12){H.status('Al massimo 12 immagini per una sequenza.',true);return;}
   files.sort((a,b)=>a.name.localeCompare(b.name,'it',{numeric:true}));
   for(const f of files){if(!IMG[f.type]||f.type==='image/gif'){H.status('«'+f.name+'»: in una sequenza solo WebP, PNG o JPEG.',true);return;}if(f.size>MAX_SEQ){H.status('«'+f.name+'» supera 512 KB: rimpiccioliscila (bastano 256×256 px).',true);return;}}
   H.status('Carico '+files.length+' immagini…');
   const ps=[];for(const f of files){const p=await su(await f.arrayBuffer(),f.type,IMG[f.type]);ANTE.set(p,URL.createObjectURL(f));ps.push(p);}
   D.A.lib.push({id,nome:nomeDa(files[0]),tipo:'seq',f:ps,ms:120,giri:0});
  }
 }catch(e){H.status('Caricamento non riuscito: '+e.message,true);return;}
 sporca(D);H.render();H.status('Animazione caricata nella libreria: sceglila sotto, in «Dove si vede», e ricordati di salvare.');
 document.querySelector(`li.dxv[data-i="${D.A.lib.length-1}"] input[data-an=nome]`)?.focus();
}
