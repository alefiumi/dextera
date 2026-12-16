/* Animazioni di DEX scelte per galassia (v0.180.0, chiesto dall'autore il 15/12/2026; spiegazione in docs/dex/gestionale.md, «Rilascio 4»).
   Nel gestionale (solo il super amministratore) si carica una libreria di animazioni e si sceglie quale usare in ogni momento, per tutte le
   galassie (predefinita) o per una galassia sola (sopra la predefinita). Si pubblica insieme a battute e diramazioni (colonna `anim`):
     anim = {
      lib: [{id, nome, tipo: 'seq' | 'file' | 'lottie', f: ["img/<sha256>.<est>", …], ms?, giri?, fermo?}],
      usa: {"*": {<momento>: <id> | "-"}, "<galassia>": {…}},     "-" = DEX di sempre (toglie la predefinita in quella galassia)
      ingresso: {"*" | "<galassia>": [{t, p, a?}]}                 battute del primo ingresso nella galassia ({galassia} = il suo nome)
     }
   Tipi: `seq` sequenza di 2–12 immagini (ms = durata di ognuna, giri = ripetizioni, 0 = sempre); `file` un solo file che si anima da sé
   (WebP animato, GIF, APNG) con `fermo` = la prima immagine per «riduci movimento»; `lottie` un'animazione Lottie (JSON), giri come sopra.
   Momenti (MOMENTI): riga «DEX ti accompagna», le battute della presentazione nel tour, ogni posa di DEX (vale in tutti i fumetti).
   Ripiego: galassia → tutte le galassie → DEX di sempre. Un file che manca sul telefono (prima volta senza rete) non blocca: DEX di sempre.
   Questo modulo non tocca il DOM (lo provano i test in docs/dex/voce.test.mjs); il disegno sta in dex-immagini.js. */
import {ASSET} from './dex-dialoghi.js';
const POSE=Object.keys(ASSET).filter(p=>p!=='icona'&&!p.startsWith('forma-')); // come in dex-battute.js (che importa questo modulo: niente giro di import)

export const ANIM_RE=/^img\/[0-9a-f]{64}\.(webp|png|jpg|gif|json)$/;
const STILL=/^img\/[0-9a-f]{64}\.(webp|png|jpg)$/,FILE1=/^img\/[0-9a-f]{64}\.(webp|png|jpg|gif)$/,JSONF=/^img\/[0-9a-f]{64}\.json$/;
const ID=/^[a-z0-9][a-z0-9-]{0,39}$/,GAL=/^([*]|[a-z0-9][a-z0-9_-]{0,39})$/,TXT=/^[^<>]*$/;
export const TIPI=Object.freeze({seq:'Sequenza di immagini',file:'File animato (WebP, GIF, APNG)',lottie:'Lottie (JSON)'});
export const MAX_PRES=10,MAX_INGR=5,MAX_LIB=40;

// i momenti, nell'ordine del gestionale (le battute della presentazione si numerano dal codice: pres.0 … pres.9)
export const MOMENTI=Object.freeze(['guida',...Array.from({length:MAX_PRES},(_,i)=>'pres.'+i),...POSE.map(p=>'posa.'+p)]);
export const nomeMomento=m=>m==='guida'?'Riga «DEX ti accompagna» (sopra la mappa)':m.startsWith('pres.')?'Presentazione nel tour, battuta '+(+m.slice(5)+1):m.startsWith('posa.')?'Posa «'+m.slice(5)+'» (in tutti i fumetti)':m;
export const vuota=()=>({lib:[],usa:{},ingresso:{}});
/* v0.189.0 (chiesto dall'autore il 16/12/2026): forme del «giro del mutaforma» (battuta della presentazione con «Cambia forma mentre parla»).
   anim.giro = [codice, …] nell'ordine: le forme di sempre (FORME_BASE) o le voci della libreria. Senza giro: le cinque forme di sempre. */
export const FORME_BASE=Object.freeze(['forma-osso','forma-cuore','forma-encefalo','forma-neurone','forma-polmoni']);
export const MAX_GIRO=20,MAX_SET=20;
/* v0.191.0 (chiesto dall'autore il 16/12/2026): set di giri con un nome e scelta del set per tutti, per galassia o per ente.
   anim.giri = [{id, nome, forme: [codice, …]}], anim.giro_usa = {"*" | "g:<galassia>" | "e:<ente>": <id del set>}.
   Vince l'ente, poi la galassia, poi «*»; senza scelta vale anim.giro (v0.189.0) o le cinque forme di sempre. */
const SID=/^[a-z0-9][a-z0-9-]{0,39}$/,GKEY=/^([*]|[ge]:[a-z0-9][a-z0-9_-]{0,39})$/;

// perché una voce della libreria non va ('' se va bene)
export function erroreVoce(a){
 if(!a||typeof a!=='object')return 'voce non valida.';
 if(!ID.test(a.id||''))return 'codice non valido.';
 if(typeof a.nome!=='string'||!a.nome.trim()||a.nome.length>60||!TXT.test(a.nome))return 'scrivi un nome (fino a 60 caratteri, niente < >).';
 if(!TIPI[a.tipo])return 'tipo sconosciuto.';
 const f=a.f;if(!Array.isArray(f)||!f.every(x=>typeof x==='string'))return 'file mancanti.';
 if(a.tipo==='seq'&&(f.length<2||f.length>12||!f.every(x=>STILL.test(x))))return 'da 2 a 12 immagini WebP, PNG o JPEG.';
 if(a.tipo==='file'&&(f.length!==1||!FILE1.test(f[0])))return 'un solo file WebP, GIF o PNG.';
 if(a.tipo==='lottie'&&(f.length!==1||!JSONF.test(f[0])))return 'un solo file Lottie (JSON).';
 if(a.fermo!=null&&(a.tipo!=='file'||typeof a.fermo!=='string'||!STILL.test(a.fermo)))return 'immagine ferma non valida.';
 if(a.tipo==='seq'&&(!Number.isInteger(a.ms)||a.ms<60||a.ms>2000))return 'durata di ogni immagine tra 60 e 2000 ms.';
 if(a.tipo!=='file'&&(!Number.isInteger(a.giri)||a.giri<0||a.giri>20))return 'ripetizioni tra 0 (sempre) e 20.';
 return '';
}
// una battuta dell'ingresso ('' se va bene); `misura` controlla anche le 4–16 parole (solo il gestionale)
export function erroreIngresso(x,ids,misura=false){
 const t=x&&typeof x.t==='string'?x.t.trim():'';
 if(!t)return 'vuota.';
 if(t.length>200)return 'più di 200 caratteri.';
 if(!TXT.test(t))return 'niente < e >.';
 const s=[...t.matchAll(/\{([a-z]+)\}/g)].map(m=>m[1]).filter(v=>v!=='galassia');
 if(s.length)return 'segnaposto sconosciuto {'+s[0]+'}. Qui vale solo {galassia}.';
 if(/[{}]/.test(t.replace(/\{[a-z]+\}/g,'')))return 'le { } servono solo per i segnaposto.';
 if(!POSE.includes(x.p))return 'scegli la posa.';
 if(x.a!=null&&!ids.has(x.a))return 'animazione non più in libreria.';
 if(misura){const n=t.split(/\s+/).filter(w=>/[\p{L}\p{N}]/u.test(w)).length;if(n<4||n>16)return n+(n===1?' parola':' parole')+', la misura è 4–16.';}
 return '';
}
// tutto l'insieme ('' se va bene): stessi controlli del server (private.dex_anim_validi)
export function erroreAnim(A,misura=false){
 if(!A||typeof A!=='object'||Array.isArray(A))return 'Animazioni non valide.';
 const lib=A.lib??[],usa=A.usa??{},ing=A.ingresso??{};
 if(!Array.isArray(lib)||lib.length>MAX_LIB)return 'Libreria: al massimo '+MAX_LIB+' animazioni.';
 const ids=new Set();
 for(const a of lib){const e=erroreVoce(a);if(e)return 'Animazione «'+(a&&a.nome||'?')+'»: '+e;if(ids.has(a.id))return 'Due animazioni con lo stesso codice.';ids.add(a.id);}
 if(typeof usa!=='object'||Array.isArray(usa)||Object.keys(usa).length>60)return 'Scelte non valide.';
 for(const [g,m] of Object.entries(usa)){
  if(!GAL.test(g)||!m||typeof m!=='object'||Array.isArray(m))return 'Scelte della galassia «'+g+'» non valide.';
  for(const [k,v] of Object.entries(m)){if(!MOMENTI.includes(k))return 'Momento sconosciuto: '+k+'.';if(v!=='-'&&!ids.has(v))return 'Nella galassia «'+g+'» il momento «'+nomeMomento(k)+'» usa un\'animazione non più in libreria.';}
 }
 if(A.giro!=null){
  if(!Array.isArray(A.giro)||A.giro.length>MAX_GIRO||!A.giro.every(x=>typeof x==='string'&&x.length<=40))return 'Giro del mutaforma: al massimo '+MAX_GIRO+' forme.';
  if(misura){const x=A.giro.find(x=>!FORME_BASE.includes(x)&&!ids.has(x));if(x)return 'Giro del mutaforma: una forma non è più in libreria.';}
 }
 if(A.giri!=null){
  if(!Array.isArray(A.giri)||A.giri.length>MAX_SET)return 'Giri del mutaforma: al massimo '+MAX_SET+' set.';
  const sid=new Set();
  for(const g of A.giri){
   if(!g||typeof g!=='object'||!SID.test(g.id||'')||sid.has(g.id))return 'Giri del mutaforma: un set non è valido.';sid.add(g.id);
   if(typeof g.nome!=='string'||!g.nome.trim()||g.nome.length>60||!TXT.test(g.nome))return 'Giri del mutaforma: dai un nome a ogni set (fino a 60 caratteri, niente < >).';
   if(!Array.isArray(g.forme)||g.forme.length>MAX_GIRO||!g.forme.every(x=>typeof x==='string'&&x.length<=40))return 'Set «'+g.nome+'»: al massimo '+MAX_GIRO+' forme.';
   if(misura){const x=g.forme.find(x=>!FORME_BASE.includes(x)&&!ids.has(x));if(x)return 'Set «'+g.nome+'»: una forma non è più in libreria.';}
  }
  if(A.giro_usa!=null){
   if(typeof A.giro_usa!=='object'||Array.isArray(A.giro_usa)||Object.keys(A.giro_usa).length>60)return 'Giri del mutaforma: scelte non valide.';
   for(const [k,v] of Object.entries(A.giro_usa)){if(!GKEY.test(k)||typeof v!=='string')return 'Giri del mutaforma: scelte non valide.';if(misura&&!sid.has(v))return 'Giri del mutaforma: una scelta usa un set che non c\'è più.';}
  }
 }else if(A.giro_usa!=null&&(typeof A.giro_usa!=='object'||Array.isArray(A.giro_usa)))return 'Giri del mutaforma: scelte non valide.';
 if(typeof ing!=='object'||Array.isArray(ing)||Object.keys(ing).length>60)return 'Ingressi non validi.';
 for(const [g,rs] of Object.entries(ing)){
  if(!GAL.test(g)||!Array.isArray(rs)||rs.length<1||rs.length>MAX_INGR)return 'Ingresso della galassia «'+g+'»: da 1 a '+MAX_INGR+' battute.';
  for(const [i,x] of rs.entries()){const e=erroreIngresso(x,ids,misura);if(e)return 'Ingresso «'+g+'», battuta '+(i+1)+': '+e;}
 }
 return '';
}
// i file usati (per scaricarli e tenerli offline)
export const fileDi=A=>[...new Set((A&&Array.isArray(A.lib)?A.lib:[]).flatMap(a=>a&&Array.isArray(a.f)?[...a.f,...(a.fermo?[a.fermo]:[])]:[]).filter(p=>typeof p==='string'&&ANIM_RE.test(p)))];

/* ---------- l'insieme pubblicato (lo imposta dex-battute.js) ---------- */
let A=vuota(),LIB=new Map();
export function impostaAnim(x){A=x&&typeof x==='object'&&!erroreAnim(x)?x:vuota();LIB=new Map((A.lib||[]).map(a=>[a.id,a]));}
export const animPubblicate=()=>A;
// la voce della libreria per un momento in una galassia (null = DEX di sempre)
export function voceDi(momento,gal){
 const g=A.usa||{};let v=g[gal]&&g[gal][momento];
 if(v==null)v=g['*']&&g['*'][momento];
 return v&&v!=='-'?LIB.get(v)||null:null;
}
export const voceId=id=>LIB.get(id)||null;
// le tappe del giro del mutaforma: {base:'forma-…'} o {voce} (le voci tolte dalla libreria si saltano)
// c = {gal, ente}: il set scelto per l'ente, poi per la galassia, poi per tutti; poi anim.giro di prima; poi le cinque di sempre
export function formeGiro(c={}){
 const u=A.giro_usa&&typeof A.giro_usa==='object'?A.giro_usa:{},S=new Map((Array.isArray(A.giri)?A.giri:[]).map(g=>[g.id,g]));
 for(const k of [c.ente&&'e:'+c.ente,c.gal&&'g:'+c.gal,'*']){const g=k&&S.get(u[k]);if(g&&Array.isArray(g.forme))return g.forme;}
 return Array.isArray(A.giro)?A.giro:FORME_BASE;
}
export const giroPubblicato=(c)=>formeGiro(c).map(tappa).filter(Boolean);
const tappa=x=>FORME_BASE.includes(x)?{base:x}:LIB.get(x)?{voce:LIB.get(x)}:null;
/* v0.203.0 (chiesto dall'autore il 16/12/2026): la battuta con «Cambia forma mentre parla» può scegliere che cosa fare (campo `fa` della battuta):
   '' = il set di giri dell'ente o della galassia (come prima), 's:<set>' = quel set, 'a:<voce>' = quell'animazione della libreria (GIF, WebP,
   Lottie, sequenza), poi DEX torna alla sua posa. Un set o un'animazione tolti dalla libreria: vale il set dell'ente o della galassia. */
export const FA_RE=/^[sa]:[a-z0-9][a-z0-9-]{0,39}$/;
export function giroBattuta(fa,c){
 if(typeof fa==='string'&&FA_RE.test(fa)){
  const id=fa.slice(2);
  if(fa[0]==='a'){const v=LIB.get(id);if(v)return [{voce:v,solo:true}];}
  else{const g=(Array.isArray(A.giri)?A.giri:[]).find(x=>x.id===id);if(g&&Array.isArray(g.forme)){const t=g.forme.map(tappa).filter(Boolean);if(t.length)return t;}}
 }
 return giroPubblicato(c);
}
// battute dell'ingresso nella galassia (o quelle per tutte le galassie), null se non ce ne sono
export function ingressoDi(gal){const g=A.ingresso||{};const r=Array.isArray(g[gal])?g[gal]:Array.isArray(g['*'])?g['*']:null;return r&&r.length?r:null;}

/* ---------- ingresso già visto (sul telefono: dextera-dex-ingresso {galassia: giorno}) ---------- */
const KEY='dextera-dex-ingresso';
const leggi=()=>{try{const v=JSON.parse(localStorage.getItem(KEY)||'{}');return v&&typeof v==='object'?v:{};}catch(e){return {};}};
export const ingressoVisto=gal=>!!leggi()[gal];
export function segnaIngresso(gal){try{const v=leggi();v[gal]=new Date().toISOString().slice(0,10);localStorage.setItem(KEY,JSON.stringify(v));}catch(e){}}
