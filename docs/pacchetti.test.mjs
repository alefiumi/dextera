// Prove del formato dei pacchetti (js/pacchetto.js). Uso: node --test docs/pacchetti.test.mjs
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {valida,cmpVer,qId,percorso,sha256,FORMATO} from '../js/pacchetto.js';

const SHA='b'.repeat(64);
const base=()=>({formato:FORMATO,id:'anca-quiz',versione:'1.0.0',tipo:'giochi',titolo:'Anca',licenza:'Tutti i diritti riservati',
 dove:{palestra:'quiz',corsi:['msk']},
 attivita:[
  {id:'q',motore:'quiz',titolo:'Quiz',domande:[{id:'a',d:'Quale osso?',o:['Femore','Tibia'],img:'img/rx.webp',alt:'Radiografia dell\'anca',fonte:'docente',stato:'verificato'}]},
  {id:'t',motore:'trova',titolo:'Trova',strutture:['o.femur','o.hip-bone']},
  {id:'c',motore:'caso',titolo:'Caso',indizi:['Dolore all\'anca'],opzioni:['Gluteo medio','Sartorio'],risposta:'Gluteo medio',spiegazione:'Trendelenburg positivo.',fonte:'docente'}],
 file:{'img/rx.webp':{byte:10,sha256:SHA}}});
const ctx={file:{'img/rx.webp':{byte:10,sha256:SHA}},modulo:s=>({'o.femur':'corpo','o.hip-bone':'corpo','n.x':'cervello'})[s]||null,corsi:new Set(['msk'])};

test('pacchetto giusto',()=>{const v=valida(base(),ctx);assert.deepEqual(v.err,[]);});
test('formato e campi obbligatori',()=>{
 for(const [k,val] of [['formato',2],['id','Anca Quiz'],['versione','1.0'],['tipo','modello3d'],['titolo',''],['licenza',undefined]]){
  const m=base();m[k]=val;assert.ok(valida(m,ctx).err.length,k);}
});
test('motore sconosciuto (niente codice)',()=>{const m=base();m.attivita.push({id:'h',motore:'html',titolo:'X'});assert.ok(valida(m,ctx).err.some(e=>/motore/.test(e)));});
test('attività con id ripetuto',()=>{const m=base();m.attivita[1].id='q';assert.ok(valida(m,ctx).err.some(e=>/ripetuto/.test(e)));});
test('quiz: opzioni',()=>{const m=base();m.attivita[0].domande[0].o=['Sì'];assert.ok(valida(m,ctx).err.length);
 m.attivita[0].domande[0].o=['Sì','sì'];assert.ok(valida(m,ctx).err.some(e=>/uguali/.test(e)));});
test('immagine senza alt',()=>{const m=base();delete m.attivita[0].domande[0].alt;assert.ok(valida(m,ctx).err.some(e=>/alt/.test(e)));});
test('immagine non tra i file',()=>{const m=base();m.attivita[0].domande[0].img='img/altro.webp';assert.ok(valida(m,ctx).err.some(e=>/non è tra i file/.test(e)));});
test('file: nomi, estensioni, dimensioni, impronte',()=>{
 for(const p of ['../x.webp','x.js','X.webp','a/b/c/d/e/f.png']){const m=base();m.file={[p]:{byte:1,sha256:SHA}};assert.ok(valida(m,{}).err.some(e=>/nome non valido/.test(e)),p);}
 const m=base();m.file['img/rx.webp'].byte=2e6;assert.ok(valida(m,{}).err.some(e=>/troppo grande/.test(e)));
 const n=base();assert.ok(valida(n,{...ctx,file:{'img/rx.webp':{byte:10,sha256:'c'.repeat(64)}}}).err.some(e=>/impronta/.test(e)));
 assert.ok(valida(base(),{...ctx,file:{}}).err.some(e=>/non caricato/.test(e)));
});
test('trova: strutture che non esistono o di figure diverse',()=>{
 const m=base();m.attivita[1].strutture=['o.femur','o.nessuno'];assert.ok(valida(m,ctx).err.some(e=>/non c'è/.test(e)));
 m.attivita[1].strutture=['o.femur','n.x'];assert.ok(valida(m,ctx).err.some(e=>/figure diverse/.test(e)));
});
test('caso: risposta tra le opzioni',()=>{const m=base();m.attivita[2].risposta='Altro';assert.ok(valida(m,ctx).err.some(e=>/risposta/.test(e)));});
test('corso che non esiste',()=>{const m=base();m.dove.corsi=['zzz'];assert.ok(valida(m,ctx).err.some(e=>/zzz/.test(e)));});
test('campi sconosciuti: solo avvisi',()=>{const m=base();m.extra=1;m.attivita[0].script='x';const v=valida(m,ctx);assert.deepEqual(v.err,[]);assert.ok(v.avv.length>=2);});
test('app_min più nuova: avviso',()=>{const m=base();m.app_min='9.0.0';assert.ok(valida(m,{...ctx,app:'v0.154.0'}).avv.some(e=>/9\.0\.0/.test(e)));});
test('versioni e id',async()=>{
 assert.ok(cmpVer('1.10.0','1.9.0')>0);assert.equal(cmpVer('v0.154.0','0.154.0'),0);assert.ok(cmpVer('0.153.9','0.154.0')<0);
 assert.equal(qId('p','a',{id:'x'},0),'q.pk.p.a.x');assert.equal(qId('p','a',{},2),'q.pk.p.a.3');
 assert.equal(percorso({id:'p',versione:'1.0.0'},'img/a.png'),'p/1.0.0/img/a.png');
 assert.equal(await sha256(new TextEncoder().encode('abc')),'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});

// ---------- rilascio 2: modelli 3D e trova3d ----------
const m3=()=>({formato:1,id:'anca-3d',versione:'1.0.0',tipo:'modello3d',titolo:'Anca 3D',licenza:'CC BY-SA 4.0',
 modello:{file:'m/anca.glb',strato:'Anca',colore:'#7c3aed',parti:{Acetabolo:{n:'Acetabolo',la:'Acetabulum'}}},file:{'m/anca.glb':{byte:2000000,sha256:SHA}},
 attivita:[{id:'p',motore:'trova3d',titolo:'Parti',serie:'modello',strutture:['Acetabolo']},{id:'o',motore:'trova3d',titolo:'Ossa',serie:'ossa',strutture:['o.femur']}]});
const c3={glb:{'m/anca.glb':{nodi:['Acetabolo.r','Acetabolo.l'],ext:['KHR_mesh_quantization'],tri:100}},atlante:(s,id)=>s==='ossa'&&id==='o.femur'};
test('modello3d giusto',()=>assert.deepEqual(valida(m3(),c3).err,[]));
test('modello3d senza attività',()=>{const m=m3();delete m.attivita;assert.deepEqual(valida(m,c3).err,[]);});
test('modello: obbligatorio e solo in modello3d',()=>{const m=m3();delete m.modello;assert.ok(valida(m,c3).err.some(e=>/modello/.test(e)));
 const g=base();g.modello={file:'x.glb'};assert.ok(valida(g,ctx).err.some(e=>/modello3d/.test(e)));});
test('glb: 3 MB e solo nei modelli',()=>{const m=m3();m.file['m/anca.glb'].byte=3200000;assert.ok(valida(m,c3).err.some(e=>/3 MB/.test(e)));
 const g=base();g.file['m/x.glb']={byte:10,sha256:SHA};assert.ok(valida(g,ctx).err.some(e=>/modello3d/.test(e)));});
test('glb letto: parti, estensioni, triangoli',()=>{
 const m=m3();m.modello.parti.Pube={n:'Pube'};assert.ok(valida(m,c3).err.some(e=>/«Pube»: nel \.glb/.test(e)));
 assert.ok(valida(m3(),{...c3,glb:{'m/anca.glb':{nodi:['Acetabolo'],ext:['KHR_draco_mesh_compression'],tri:1}}}).err.some(e=>/draco/i.test(e)));
 assert.ok(valida(m3(),{...c3,glb:{'m/anca.glb':{nodi:['Acetabolo'],ext:[],tri:400000}}}).err.some(e=>/triangoli/.test(e)));
 assert.ok(valida(m3(),{...c3,glb:{'m/anca.glb':{nodi:['Acetabolo','Altro'],ext:[],tri:1}}}).avv.some(e=>/senza nome/.test(e)));});
test('parti: nome senza lato',()=>{const m=m3();m.modello.parti['Acetabolo.r']={n:'X'};assert.ok(valida(m,c3).err.some(e=>/senza il lato/.test(e)));});
test('trova3d: serie e strutture',()=>{
 const m=m3();m.attivita[1].strutture=['o.nessuno'];assert.ok(valida(m,c3).err.some(e=>/non c'è tra ossa/.test(e)));
 const n=m3();n.attivita[0].strutture=['Pube'];assert.ok(valida(n,c3).err.some(e=>/non è tra le «parti»/.test(e)));
 const g=base();g.attivita.push({id:'x',motore:'trova3d',titolo:'X',serie:'modello',strutture:['a']});assert.ok(valida(g,ctx).err.some(e=>/solo in un pacchetto «modello3d»/.test(e)));
 const h=m3();h.attivita[0].serie='html';assert.ok(valida(h,c3).err.some(e=>/serie/.test(e)));});
test('chiave di una parte',async()=>{const {parteId}=await import('../js/pacchetto.js');assert.equal(parteId('anca-3d','Grande trocantere'),'pk.anca-3d.grande-trocantere');});
test('modello: ancora corpo o scena',()=>{const m=m3();m.modello.ancora='scena';assert.deepEqual(valida(m,c3).err,[]);
 m.modello.ancora='cielo';assert.ok(valida(m,c3).err.some(e=>/ancora/.test(e)));});
