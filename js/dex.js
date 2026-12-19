/* DEX e DexAtlante (Fase 1, v0.133.0). Specifica del personaggio e decisioni in docs/dex/.
   - Nomi dell'interfaccia in un punto solo (NOMI, in nomi.js): il nome della sezione Atlante si cambia lì.
     Identificatori, schede (`atlas`), chiavi salvate (`dextera-atlante`…) e cartelle (`atlante/`) restano quelli di prima.
   - Immagini di DEX: ASSET elenca i file in img/dex/ (disegni dell'autore dalla v0.139.0). Senza file si disegna un segnaposto
     dichiarato (classe .dex-ph). Per cambiare un disegno: il file in img/dex/, il nome in ASSET (js/dex-dialoghi.js), il file in APP_FILES di sw.js e APP_VERSION +1.
   - Contesto di DexAtlante: viene solo dal corso aperto nell'app (P.corso(), il sistema scelto nell'Universo). Nessuna seconda scelta.
   DEX fase 2 (v0.135.0): animazioni brevi solo CSS (comparsa, metamorfosi), interrompibili; con «riduci movimento» niente comparsa e metamorfosi in sola dissolvenza;
   niente AI (fasi 4–5, solo documentate).
   DEX fase 3 (v0.141.0): battute già scritte (dex-dialoghi.js), regole su quando parla (dex-voce.js), fumetto dexBolla() qui sotto. */
import {app} from './state.js';
import * as P from './percorso.js';
import * as V from './dex-voce.js';
import {ASSET} from './dex-dialoghi.js';
import {passiDi} from './dex-rami.js';
import {visDi,visHtml,visVoce} from './dex-immagini.js';
import {voceDi,voceId,ingressoDi} from './dex-anim.js';

import {NOMI} from './nomi.js';
export {NOMI};                 // nomi a tema: il file piccolo che usa anche l'atlante 3D

/* Pose (brief in docs/dex/identita.md, prompt in docs/dex/prompt-disegni.md). Valore = nome del file in img/dex/; null = segnaposto.
   v0.139.0: disegni dell'autore (generati con un'AI dalla tavola concept, 14/12/2026), WebP 256 px con trasparenza. L'icona piccola dedicata
   non c'è ancora: per ora l'icona usa DEX curioso, che resta leggibile anche a 24 px. */
export {ASSET}; // v0.172.0: l'elenco sta in dex-dialoghi.js (solo dati), così lo leggono anche il gestionale e dex-battute.js

/* Forme di metamorfosi: emoji usata come segnaposto se manca il file, e nome della forma. */
const FORMA={cuore:['🫀','cuore'],encefalo:['🧠','encefalo'],osso:['🦴','osso'],neurone:['✳️','neurone'],polmoni:['🫁','polmoni']};
/* Immagine di DEX: il file se c'è, altrimenti il segnaposto. Sempre decorativa (aria-hidden): accanto c'è sempre il testo.
   px: lato in pixel; sotto 28 px il segnaposto non ha scritta. Dai 48 px DEX compare con una breve animazione (.dx-in, solo CSS). */
/* v0.180.0: animazioni scelte nel gestionale per la galassia aperta (js/dex-anim.js): una posa può avere la sua animazione, che vale
   in tutti i fumetti; senza (o con un file che manca sul telefono) resta il disegno di sempre. */
const POSE_ANIM=new Set(Object.keys(ASSET).filter(p=>p!=='icona'&&!p.startsWith('forma-')));
export const animMomento=m=>visVoce(voceDi(m,P.percorsoId()));
export const haAnim=posa=>POSE_ANIM.has(posa)&&!!animMomento('posa.'+posa);
export function dexImg(posa='naturale',px=48,cls=''){
 if(POSE_ANIM.has(posa)){const v=animMomento('posa.'+posa);if(v)return visHtml(v,px,('dex '+cls+(px>=48?' dx-in':'')).trim());}
 // sotto i 48 px la forma naturale (alta e sfrangiata) non si legge: si usa l'icona (DEX curioso, compatto)
 const f=(posa==='naturale'&&px<48?ASSET.icona:ASSET[posa])||(posa.startsWith('forma-')?null:ASSET.naturale);
 if(px>=48)cls+=' dx-in';
 if(f)return `<img class="dex ${cls}" src="img/dex/${f}" style="--dx:${px}px" width="${px}" height="${px}" alt="" aria-hidden="true" decoding="async">`;
 const fm=posa.startsWith('forma-')?FORMA[posa.slice(6)]:null;
 return `<span class="dex dex-ph ${cls}" style="--dx:${px}px" aria-hidden="true" data-posa="${posa}">${fm?fm[0]:px>=28?'DEX':''}</span>`;
}

/* Metamorfosi (DEX fase 2): DEX prende per un attimo la forma del sistema e torna naturale. Solo un'illustrazione stilizzata accanto al
   nome, mai sopra la figura o il modello. Dissolvenza incrociata (v0.137.0): la forma compare sopra DEX (0,3 s), resta 1,4 s e svanisce
   (0,3 s); niente scambio di colpo, rotazioni, sfocature o testo che cambia (prima la scritta accanto saltava). Non blocca nulla: un tocco
   o un tasto ovunque, il cambio di scheda o la pagina in secondo piano la fanno svanire subito. Con «riduci movimento» (v0.138.0, chiesto
   dall'autore il 14/12/2026) è una dissolvenza semplice, solo opacità, senza ingrandimento: è il sostituto che Apple stessa usa per i movimenti.
   el: contenitore dell'immagine di DEX (.dxslot). Il secondo argomento delle opzioni (sub) non è più usato. */
let M=null;
export function stopMorph(){
 if(!M)return;
 const m=M;M=null;clearTimeout(m.t);cancelAnimationFrame(m.f);
 removeEventListener('pointerdown',stopMorph,true);removeEventListener('keydown',stopMorph,true);document.removeEventListener('visibilitychange',stopMorph);
 m.el.classList.remove('dx-on');
 if(m.el.isConnected&&!document.hidden)setTimeout(()=>m.ov.remove(),320);else m.ov.remove();
}
export function dexMorph(el,forma,{px=30}={}){
 stopMorph();
 if(!el||!FORMA[forma]||document.hidden)return false;
 el.querySelectorAll('.dxov').forEach(o=>o.remove());
 const ov=document.createElement('span');ov.className='dxov';ov.setAttribute('aria-hidden','true');ov.innerHTML=dexImg('forma-'+forma,px);
 el.appendChild(ov);
 M={el,ov,t:0,f:0};
 addEventListener('pointerdown',stopMorph,true);addEventListener('keydown',stopMorph,true);document.addEventListener('visibilitychange',stopMorph);
 M.f=requestAnimationFrame(()=>{if(M&&M.ov===ov)M.f=requestAnimationFrame(()=>{if(M&&M.ov===ov)el.classList.add('dx-on');});});
 M.t=setTimeout(()=>{if(M&&M.ov===ov)stopMorph();},1700);
 return true;
}

/* Fumetto di DEX (DEX fase 3, v0.141.0): DEX con la posa del momento e una battuta già scritta (dex-dialoghi.js, regole in dex-voce.js).
   Restituisce '' se DEX è silenzioso o il momento non esiste. Mai sopra figura, modello o domanda: chi lo chiama lo mette nel flusso del
   pannello. Compare in dissolvenza (solo opacità, anche con «riduci movimento»); non è una regione live: il testo importante (giusto, sbagliato,
   risultato) è già annunciato dall'app.
   v0.142.0: coda=true dove DEX è già visibile subito sopra (riga «DEX ti accompagna», riquadro «Cosa studi?»): nuvoletta senza il secondo DEX,
   con la punta verso quello di sopra (prima i due DEX uguali uno sopra l'altro sembravano un doppione); la posa del momento cambia quel DEX. */
export function dexBolla(momento,vars={},cls='',coda=false,posa=null,azione=null){
 if(!V.parla())return '';
 const b=V.battuta(momento,vars);if(!b)return '';
 return bolla(b,momento,cls,coda,posa,azione);
}
/* v0.170.0 (fase 4): più momenti in un solo dialogo (es. saluto e poi consiglio), una battuta per volta con ‹ ›.
   parti: [[momento, vars], …]. azione: {p, id?, label}: pulsante che fa la cosa suggerita (data-p, lo gestisce chi disegna la schermata),
   nei dialoghi visibile all'ultima battuta. */
export function dexDialogo(parti,{cls='',coda=false,posa=null,azione=null}={}){
 if(!V.parla())return '';
 const bs=parti.map(([m,v])=>V.battuta(m,v||{})).filter(Boolean);if(!bs.length)return '';
 const passi=bs.flatMap(b=>b.passi||[{posa:b.posa,testo:b.testo}]);
 const b=passi.length>1?{posa:passi[0].posa,poi:null,testo:passi[0].testo,passi}:bs[0];
 return bolla(b,parti.map(x=>x[0]).join('+'),cls,coda,posa,azione);
}
/* v0.173.0: fumetto di una diramazione pubblicata dal gestionale (js/dex-rami.js): le sue battute con le sue pose (anche di notte). */
export function dexRamo(r,vars={},{cls='',coda=false}={}){
 if(!V.parla()||!r)return '';
 const passi=passiDi(r,vars).filter(p=>p.testo&&ASSET[p.posa]).map(p=>{const v=visDi(p.img);delete p.img;if(v)p.vis=v;return p;});if(!passi.length)return '';
 const az=r.azione?{p:r.azione.p,id:r.azione.id||'',label:r.azione.label}:null;
 const b=passi.length>1?{posa:passi[0].posa,poi:null,testo:passi[0].testo,passi}:{posa:passi[0].posa,poi:null,testo:passi[0].testo,vis:passi[0].vis};
 return bolla(b,'ramo.'+r.id,cls,coda,null,az);
}
/* v0.180.0: ingresso nella galassia (scritto nel gestionale, js/dex-anim.js): un dialogo con le sue battute, pose e animazioni.
   gal: id della galassia, nome: il suo nome per {galassia}. '' se DEX tace o la galassia non ha un ingresso. */
export function dexIngresso(gal,nome,{cls='',coda=false}={}){
 const rs=V.parla()&&ingressoDi(gal);if(!rs)return '';
 const passi=rs.filter(x=>ASSET[x.p]).map(x=>{const p={posa:x.p,testo:String(x.t).trim().replace(/\{galassia\}/g,nome||'')};const v=x.a?visVoce(voceId(x.a)):null;if(v)p.vis=v;return p;});
 if(!passi.length)return '';
 const b=passi.length>1?{posa:passi[0].posa,poi:null,testo:passi[0].testo,passi}:{posa:passi[0].posa,poi:null,testo:passi[0].testo,vis:passi[0].vis};
 return bolla(b,'ingresso.'+gal,cls,coda,null,null);
}
function bolla(b,momento,cls,coda,posa,azione){
 if(posa&&ASSET[posa]){b.posa=posa;b.poi=null;if(b.passi)b.passi=b.passi.map(p=>({...p,posa}));} // es. assonnato di notte (v0.144.0): resta assonnato
 const k=String(++DXK),dlg=b.passi&&b.passi.length>1;
 if(dlg)DLG.set(k,{passi:b.passi,i:0,coda});
 const p0=dlg?b.passi[0]:b;
 const img=coda?'':`<span class="dxslot"${!dlg&&b.poi&&ASSET[b.poi]?` data-poi="${escD(b.poi)}"`:''}>${p0.vis?visHtml(p0.vis,40):dexImg(p0.posa,40)}</span>`;
 // v0.151.0: ✕ per chiudere il fumetto; nei dialoghi «›» per la battuta successiva (dexDlg)
 const nav=dlg?`<span class="dxnav"><button type="button" class="dxprev" hidden aria-label="Indietro: battuta precedente di ${NOMI.dex}">‹</button><small class="dxn" aria-hidden="true">1/${b.passi.length}</small><button type="button" class="dxnext" aria-label="Avanti: battuta successiva di ${NOMI.dex}">›</button></span>`:'';
 return `<div class="dxsay${coda?' dxsay-c':''}${dlg?' dxdlg':''} ${cls}" data-dxk="${k}" data-momento="${escD(momento)}" data-posa="${escD(p0.posa)}"${p0.vis?` data-vis="${escD(JSON.stringify(p0.vis))}"`:''}>${img}<span class="dxb"><span class="sr">${NOMI.dex}: </span><span class="dxtxt" aria-live="polite">${escD(p0.testo)}</span>${azione?`<button type="button" class="dxact" data-p="${escD(azione.p)}"${azione.id?` data-id="${escD(azione.id)}"`:''}${dlg?' hidden':''}>${escD(azione.label)}</button>`:''}${nav}<button type="button" class="dxx" aria-label="Chiudi il fumetto di ${NOMI.dex}">✕</button></span></div>`;
}
/* v0.151.0 (chiesto dall'autore): ogni fumetto si chiude con ✕ e resta chiuso anche se la schermata si ridisegna (stessa stringa, stesso
   data-dxk). Dialoghi: un momento con più battute (`passi` in dex-dialoghi.js) mostra una battuta per volta; «›» passa alla successiva con
   una nuova espressione di DEX in dissolvenza (solo opacità con «riduci movimento»); all'ultima resta solo ✕. Stato in memoria (DLG). */
let DXK=0;const DLG=new Map(),CHIUSE=new Set();
function dlgShow(el,st,anim){
 const p=st.passi[st.i];if(!p)return;
 el.dataset.posa=p.posa;
 const t=el.querySelector('.dxtxt');if(t){t.textContent=p.testo;if(anim){t.classList.remove('dxt-in');void t.offsetWidth;t.classList.add('dxt-in');}}
 const n=el.querySelector('.dxn');if(n)n.textContent=`${st.i+1}/${st.passi.length}`;
 // v0.167.0 (chiesto dall'autore): «‹» torna alla battuta precedente; i pulsanti si nascondono (non si tolgono) a inizio e fine
 const nx=el.querySelector('.dxnext'),pv=el.querySelector('.dxprev'),fine=st.i>=st.passi.length-1,ae=document.activeElement;
 if(nx)nx.hidden=fine;if(pv)pv.hidden=st.i<=0;
 const ac=el.querySelector('.dxact');if(ac)ac.hidden=!fine; // v0.170.0: il pulsante del consiglio all'ultima battuta
 if(anim&&fine&&ae===nx)el.querySelector('.dxx')?.focus();else if(anim&&st.i<=0&&ae===pv)nx?.focus();
 // la posa: il DEX del fumetto, o con la coda quello della riga di sopra
 const slot=st.coda?el.closest('.dxtalk')?.previousElementSibling?.querySelector('.dxslot'):el.querySelector('.dxslot');
 const f=ASSET[p.posa];if(!slot||!f)return;
 // v0.174.0: immagine o animazione caricata dal gestionale (diramazioni): si sostituisce senza dissolvenza
 const im0=slot.querySelector('.dex');
 if(p.vis||haAnim(p.posa)||im0&&im0.classList.contains('dxcus')){slot.querySelectorAll('.dxov').forEach(o=>o.remove());if(im0)im0.outerHTML=p.vis?visHtml(p.vis,40):dexImg(p.posa,40);else slot.insertAdjacentHTML('afterbegin',p.vis?visHtml(p.vis,40):dexImg(p.posa,40));return;}
 const img=im0;if(!img)return;
 if(!anim){img.src='img/dex/'+f;return;}
 slot.querySelectorAll('.dxov').forEach(o=>o.remove());slot.classList.remove('dx-on');
 const ov=document.createElement('span');ov.className='dxov';ov.setAttribute('aria-hidden','true');ov.innerHTML=dexImg(p.posa,40);slot.appendChild(ov);
 requestAnimationFrame(()=>requestAnimationFrame(()=>slot.classList.add('dx-on')));
 setTimeout(()=>{if(!ov.isConnected)return;img.src='img/dex/'+f;slot.classList.remove('dx-on');setTimeout(()=>ov.remove(),50);},950);
}
function dxSistema(el){
 const k=el.dataset.dxk;
 if(CHIUSE.has(k)){el.remove();return;}
 const st=DLG.get(k);if(st&&st.i>0)dlgShow(el,st,false);
}
if(typeof document!=='undefined'){
 document.addEventListener('click',e=>{
  const x=e.target.closest('.dxsay .dxx'),nx=!x&&e.target.closest('.dxsay .dxnext'),pv=!x&&!nx&&e.target.closest('.dxsay .dxprev');if(!x&&!nx&&!pv)return;
  e.stopPropagation();e.preventDefault();const el=e.target.closest('.dxsay'),k=el.dataset.dxk;
  dispatchEvent(new CustomEvent('dex-letto',{detail:k})); // v0.167.0: chi ha toccato il fumetto l'ha visto (saluto in path.js)
  if(x){CHIUSE.add(k);DLG.delete(k);el.classList.add('dx-chiusa');setTimeout(()=>el.remove(),200);return;}
  const st=DLG.get(k);if(!st)return;
  if(nx&&st.i<st.passi.length-1){st.i++;dlgShow(el,st,true);}
  else if(pv&&st.i>0){st.i--;dlgShow(el,st,true);}
 },true);
 // la schermata si ridisegna spesso con le stesse stringhe: un fumetto chiuso non torna, un dialogo riprende dalla battuta a cui era
 new MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes){if(n.nodeType!==1)continue;
  if(n.matches?.('.dxsay[data-dxk]'))dxSistema(n);n.querySelectorAll?.('.dxsay[data-dxk]').forEach(dxSistema);}}).observe(document.documentElement,{childList:true,subtree:true});
}
/* Seconda espressione (v0.145.0, esame): dopo 1,5 s DEX sfuma lentamente nella posa `poi` (dissolvenza incrociata come la metamorfosi, ma resta lì).
   Un tocco o un tasto la porta subito alla fine; con «riduci movimento» è solo opacità. root: il contenitore appena disegnato. */
export function dexPoi(root){
 const s=root&&root.querySelector('.dxsay .dxslot[data-poi]');if(!s)return;
 const posa=s.dataset.poi;s.removeAttribute('data-poi');
 const ov=document.createElement('span');ov.className='dxov';ov.setAttribute('aria-hidden','true');ov.innerHTML=dexImg(posa,40);s.appendChild(ov);
 let t=0;const go=()=>{clearTimeout(t);removeEventListener('pointerdown',go,true);removeEventListener('keydown',go,true);if(s.isConnected)s.classList.add('dx-on');};
 t=setTimeout(go,1500);addEventListener('pointerdown',go,true);addEventListener('keydown',go,true);
}

// v0.142.0: con la nuvoletta a coda il DEX di sopra prende la posa del momento (es. assonnato di notte). talk: il contenitore .dxtalk.
export function dexPosa(talk){
 const s=talk&&talk.querySelector('.dxsay-c'),img=talk&&talk.previousElementSibling?.querySelector('.dxslot>.dex'),f=s&&ASSET[s.dataset.posa];
 // v0.174.0: un'immagine caricata dal gestionale (diramazioni) prende il posto di DEX nella riga di sopra; senza, torna la posa
 let v=null;try{v=s&&s.dataset.vis?JSON.parse(s.dataset.vis):null;}catch(e){}
 if(img&&(v||s&&haAnim(s.dataset.posa)||img.classList.contains('dxcus'))){img.outerHTML=v?visHtml(v,40):dexImg(s?s.dataset.posa:'naturale',40);return;}
 if(img&&f)img.src='img/dex/'+f;
}

/* Configurazione di DexAtlante per modulo 2D (content/index.json → modules). Estendibile: un modulo nuovo aggiunge una riga.
   d3: cosa apre l'atlante 3D (null = vista iniziale, tutto il corpo con lo scheletro); forma: forma di DEX prevista (null = naturale). */
export const MODULI=Object.freeze({
 corpo:   {d3:null,      forma:'osso'},
 cervello:{d3:'encefalo',forma:'encefalo'},
 cuore:   {d3:'cuore',   forma:'cuore'},
 polmoni: {d3:'polmoni', forma:'polmoni'}
});

/* Contesto dal corso aperto: {c, mods: moduli 2D da mostrare, d3, forma}.
   - corso con `modulo` (mappa.json): quel modulo;
   - corso senza modulo che ospita satelliti di anatomia (Test UCBM): i moduli dei corsi ospiti;
   - altrimenti (corsi a quiz: MCB, LUISS…) nessun modulo = stato vuoto.
   null se i contenuti non sono ancora sul telefono (si comporta come prima). */
export function atlasCtx(){
 if(!P.ready()||!app.MODS)return null;
 const c=P.corso();if(!c)return null;
 let mods=c.modulo?[c.modulo]:[...new Set(P.corsiOspiti().map(x=>x.modulo).filter(Boolean))];
 mods=mods.filter(m=>app.MODS[m]);
 const one=mods.length===1?MODULI[mods[0]]:null;
 return {c,mods,d3:one?one.d3:null,forma:one?one.forma:null};
}
/* DEX guida lo studio (v0.136.0): nell'Universo, dentro un sistema, una riga «DEX ti accompagna in <sistema>»; nelle lezioni DEX piccolo
   nell'intestazione. Entrando nello studio di un sistema con una forma (corsi di anatomia) DEX fa la metamorfosi; corsi a quiz: forma naturale. */
const escD=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* Forma per pianeta (v0.140.0, chiesta dall'autore il 14/12/2026): dove un pianeta parla d'altro rispetto al sistema, DEX prende la sua forma.
   Neurologia: le basi (neurone, sinapsi, riflessi) e il sistema periferico → neurone; gli altri pianeti restano encefalo. */
export const FORMA_PIANETA=Object.freeze({'neuro-basi':'neurone','neuro-midollo':'neurone'});
export const formaDi=(c,pl)=>pl&&FORMA_PIANETA[pl.id]||(c&&c.modulo&&MODULI[c.modulo]?MODULI[c.modulo].forma:null);
// v0.145.1: di notte (0–6) il DEX della riga è sempre assonnato, anche senza il saluto (l'autore non lo vedeva: il saluto è uno al giorno)
// v0.153.0 (chiesto dall'autore): ask=true (modalità copilota) aggiunge nella riga, a destra, il pulsante 💬 per chiedere un consiglio
// v0.180.0: di giorno, l'animazione scelta per la riga nella galassia aperta (di notte resta DEX assonnato, o l'animazione della sua posa)
const guidaImg=()=>{const nt=V.notte(),v=!nt&&animMomento('guida');return v?visHtml(v,40):dexImg(nt?'assonnato':'naturale',40);};
/* v0.182.0 (chiesto dall'autore il 15/12/2026): da PC sembrava che DEX non parlasse più, perché saluto e consiglio passano una volta al giorno.
   Toccando DEX nella riga si riapre il fumetto: un consiglio sui dati veri per tocco, poi quelli generali (come 💬). Non conta come saluto.
   Con DEX «silenzioso» niente pulsante: resta in silenzio. */
export const dexGuida=(c,ask=false)=>`<div class="dxguida">${V.parla()?`<button type="button" class="dxslot dxtap" data-p="dexc" aria-label="Fai parlare ${NOMI.dex}" title="Tocca ${NOMI.dex} per un consiglio">${guidaImg()}</button>`:`<span class="dxslot">${guidaImg()}</span>`}<span class="dxg-t"><small>${NOMI.dex} ti accompagna in</small><b>${escD(c.nome)}</b></span>${ask?`<button type="button" class="dxask" data-p="dexc" aria-label="Chiedi un consiglio a ${NOMI.dex}" title="Chiedi un consiglio a ${NOMI.dex}"><span aria-hidden="true">💬</span></button>`:''}</div>`;
export function morphGuida(root,c,pl){
 const s=root&&root.querySelector('.dxguida'),f=formaDi(c,pl);
 if(s&&s.querySelector('.dxcus'))return false; // v0.180.0: un'animazione della galassia non si copre con la metamorfosi
 return !!s&&!!f&&dexMorph(s.querySelector('.dxslot'),f,{px:40});
}
/* Palestra (v0.136.0, deciso dall'autore il 13/12/2026): i giochi sono di anatomia e valgono per galassia, non per sistema. Le galassie dei
   test d'ammissione non hanno giochi a tema e la Palestra lo dice; le altre (Completo, MCB, e in futuro Fisioterapia e Medicina) li hanno
   tutti, qualunque sistema si stia studiando. Una galassia nuova senza giochi si aggiunge qui.
   v0.263.0 (giochi del percorso LUISS): LUISS e aba-test-docente non sono più in SENZA_GIOCHI. Vale la regola nuova: una galassia i cui sistemi
   sono tutti senza corpo (ambiti senza «anatomia», P.senzaCorpo) non ha i giochi di anatomia, ma la Palestra dei suoi ambiti (ambiti.js:
   «Leggi il grafico», atlante dei grafici, giochi dei pacchetti della galassia, come i giochi di js/giochi.js); senza niente, lo stato vuoto. */
export const SENZA_GIOCHI=Object.freeze(new Set(['ucbm']));
const senzaCorpoTutti=L=>L.length>0&&L.every(c=>P.senzaCorpo(c));
// la galassia ha i giochi di anatomia della Palestra?
export const giochiAnatomia=pid=>!SENZA_GIOCHI.has(pid)&&!senzaCorpoTutti(P.corsiDi(pid));
export const giochiOk=()=>!P.ready()||(!SENZA_GIOCHI.has(P.percorsoId())&&!senzaCorpoTutti(P.corsi()));
// sistemi della galassia aperta che hanno contenuti nell'atlante (per lo stato vuoto)
export const corsiConAtlante=()=>P.corsi().filter(c=>c.modulo&&app.MODS[c.modulo]);
