/* DEX e DexAtlante (Fase 1, v0.133.0). Specifica del personaggio e decisioni in docs/dex/.
   - Nomi dell'interfaccia in un punto solo (NOMI, in nomi.js): il nome della sezione Atlante si cambia lì.
     Identificatori, schede (`atlas`), chiavi salvate (`dextera-atlante`…) e cartelle (`atlante/`) restano quelli di prima.
   - Immagini di DEX: ASSET elenca i file in img/dex/ (disegni dell'autore dalla v0.139.0). Senza file si disegna un segnaposto
     dichiarato (classe .dex-ph). Per cambiare un disegno: il file in img/dex/, il nome qui in ASSET, il file in APP_FILES di sw.js e APP_VERSION +1.
   - Contesto di DexAtlante: viene solo dal corso aperto nell'app (P.corso(), il sistema scelto nell'Universo). Nessuna seconda scelta.
   DEX fase 2 (v0.135.0): animazioni brevi solo CSS (comparsa, metamorfosi), interrompibili; con «riduci movimento» niente comparsa e metamorfosi in sola dissolvenza;
   niente AI (fasi 4–5, solo documentate).
   DEX fase 3 (v0.141.0): battute già scritte (dex-dialoghi.js), regole su quando parla (dex-voce.js), fumetto dexBolla() qui sotto. */
import {app} from './state.js';
import * as P from './percorso.js';
import * as V from './dex-voce.js';

import {NOMI} from './nomi.js';
export {NOMI};                 // nomi a tema: il file piccolo che usa anche l'atlante 3D

/* Pose (brief in docs/dex/identita.md, prompt in docs/dex/prompt-disegni.md). Valore = nome del file in img/dex/; null = segnaposto.
   v0.139.0: disegni dell'autore (generati con un'AI dalla tavola concept, 14/12/2026), WebP 256 px con trasparenza. L'icona piccola dedicata
   non c'è ancora: per ora l'icona usa DEX curioso, che resta leggibile anche a 24 px. */
export const ASSET=Object.freeze({
 naturale:'dex-neutral.webp',
 curioso:'dex-curious.webp',
 icona:'dex-curious.webp',
 felice:'dex-happy.webp',assonnato:'dex-sleepy.webp',pensieroso:'dex-thoughtful.webp',sorpreso:'dex-surprised.webp',determinato:'dex-determined.webp',sornione:'dex-sly.webp',
 // forme di metamorfosi (solo illustrazioni stilizzate, mai al posto dei modelli anatomici)
 'forma-cuore':'dex-morph-heart.webp','forma-encefalo':'dex-morph-brain.webp','forma-osso':'dex-morph-femur.webp',
 'forma-neurone':'dex-morph-neuron.webp','forma-polmoni':'dex-morph-lungs.webp'
});

/* Forme di metamorfosi: emoji usata come segnaposto se manca il file, e nome della forma. */
const FORMA={cuore:['🫀','cuore'],encefalo:['🧠','encefalo'],osso:['🦴','osso'],neurone:['✳️','neurone'],polmoni:['🫁','polmoni']};
/* Immagine di DEX: il file se c'è, altrimenti il segnaposto. Sempre decorativa (aria-hidden): accanto c'è sempre il testo.
   px: lato in pixel; sotto 28 px il segnaposto non ha scritta. Dai 48 px DEX compare con una breve animazione (.dx-in, solo CSS). */
export function dexImg(posa='naturale',px=48,cls=''){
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
export function dexBolla(momento,vars={},cls='',coda=false,posa=null){
 if(!V.parla())return '';
 const b=V.battuta(momento,vars);if(!b)return '';
 if(posa&&ASSET[posa]){b.posa=posa;b.poi=null;} // es. assonnato di notte nelle lezioni (v0.144.0): resta assonnato, niente seconda espressione
 const img=coda?'':`<span class="dxslot"${b.poi&&ASSET[b.poi]?` data-poi="${escD(b.poi)}"`:''}>${dexImg(b.posa,40)}</span>`;
 return `<p class="dxsay${coda?' dxsay-c':''} ${cls}" data-momento="${escD(momento)}" data-posa="${escD(b.posa)}">${img}<span class="dxb"><span class="sr">${NOMI.dex}: </span>${escD(b.testo)}</span></p>`;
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
 const s=talk&&talk.querySelector('.dxsay-c'),img=talk&&talk.previousElementSibling?.querySelector('img.dex'),f=s&&ASSET[s.dataset.posa];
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
export const dexGuida=c=>`<div class="dxguida"><span class="dxslot">${dexImg(V.notte()?'assonnato':'naturale',40)}</span><span class="dxg-t"><small>${NOMI.dex} ti accompagna in</small><b>${escD(c.nome)}</b></span></div>`;
export function morphGuida(root,c,pl){
 const s=root&&root.querySelector('.dxguida'),f=formaDi(c,pl);
 return !!s&&!!f&&dexMorph(s.querySelector('.dxslot'),f,{px:40});
}
/* Palestra (v0.136.0, deciso dall'autore il 13/12/2026): i giochi sono di anatomia e valgono per galassia, non per sistema. Le galassie dei
   test d'ammissione non hanno giochi a tema e la Palestra lo dice; le altre (Completo, MCB, e in futuro Fisioterapia e Medicina) li hanno
   tutti, qualunque sistema si stia studiando. Una galassia nuova senza giochi si aggiunge qui. */
export const SENZA_GIOCHI=Object.freeze(new Set(['ucbm','luiss']));
export const giochiOk=()=>!P.ready()||!SENZA_GIOCHI.has(P.percorsoId());
// sistemi della galassia aperta che hanno contenuti nell'atlante (per lo stato vuoto)
export const corsiConAtlante=()=>P.corsi().filter(c=>c.modulo&&app.MODS[c.modulo]);
