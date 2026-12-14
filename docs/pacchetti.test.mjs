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
test('motore sconosciuto',()=>{const m=base();m.attivita.push({id:'h',motore:'eseguibile',titolo:'X'});assert.ok(valida(m,ctx).err.some(e=>/motore/.test(e)));});
test('attività con id ripetuto',()=>{const m=base();m.attivita[1].id='q';assert.ok(valida(m,ctx).err.some(e=>/ripetuto/.test(e)));});
test('quiz: opzioni',()=>{const m=base();m.attivita[0].domande[0].o=['Sì'];assert.ok(valida(m,ctx).err.length);
 m.attivita[0].domande[0].o=['Sì','sì'];assert.ok(valida(m,ctx).err.some(e=>/uguali/.test(e)));});
test('immagine senza alt',()=>{const m=base();delete m.attivita[0].domande[0].alt;assert.ok(valida(m,ctx).err.some(e=>/alt/.test(e)));});
test('immagine non tra i file',()=>{const m=base();m.attivita[0].domande[0].img='img/altro.webp';assert.ok(valida(m,ctx).err.some(e=>/non è tra i file/.test(e)));});
test('file: nomi, estensioni, dimensioni, impronte',()=>{
 for(const p of ['../x.webp','x.exe','X.webp','a/b/c/d/e/f.png']){const m=base();m.file={[p]:{byte:1,sha256:SHA}};assert.ok(valida(m,{}).err.some(e=>/nome non valido/.test(e)),p);}
 {const j=base();j.file={'x.js':{byte:1,sha256:SHA}};assert.ok(valida(j,{}).err.some(e=>/solo nei pacchetti con un gioco HTML/.test(e)));}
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

// ---------- ambiti, grafici e formule ----------
const gm=()=>({formato:1,id:'mat-1',versione:'1.0.0',tipo:'esercizi',ambito:'matematica',titolo:'Funzioni',licenza:'CC BY 4.0',
 attivita:[{id:'par',motore:'grafico',titolo:'Parabola',testo:'La parabola $y = ax^2$.',grafico:{tipo:'funzione',x:[-5,5],curve:[{f:'a*x^2',n:'y'}],param:{a:{v:1,min:-2,max:2,passo:0.1}},punti:[{x:0,y:'a*x^2',n:'V'}]}},
  {id:'q',motore:'quiz',titolo:'Quiz',domande:[{id:'d1',d:'Dove taglia l\'asse x la retta $y=2x-4$?',o:['x = 2','x = 4'],grafico:{tipo:'funzione',x:[-1,5],curve:[{f:'2x-4'}]}}]}]});
test('grafico giusto',()=>assert.deepEqual(valida(gm(),ctx).err,[]));
test('ambito: sconosciuto, serie del corpo, modello corpo',()=>{
 const a=gm();a.ambito='astrologia';assert.ok(valida(a,ctx).err.some(e=>/«ambito»/.test(e)));
 const b=m3();b.ambito='biologia';assert.ok(valida(b,c3).err.some(e=>/solo nell'ambito «anatomia»/.test(e)));
 const c=m3();c.ambito='biologia';c.modello.ancora='corpo';c.attivita=[c.attivita[0]];assert.ok(valida(c,c3).err.some(e=>/«corpo» vale solo/.test(e)));
 const d=m3();d.ambito='biologia';d.attivita=[d.attivita[0]];assert.deepEqual(valida(d,c3).err,[]);});
test('ancora predefinita per ambito',async()=>{const {ancoraDi}=await import('../js/pacchetto.js');
 assert.equal(ancoraDi(m3()),'corpo');const b=m3();b.ambito='biologia';assert.equal(ancoraDi(b),'scena');});
test('grafico: espressioni e campi',()=>{
 const a=gm();a.attivita[0].grafico.curve[0].f='a*x^^2';assert.ok(valida(a,ctx).err.some(e=>/inatteso/.test(e)));
 const b=gm();b.attivita[0].grafico.curve[0].f='b*x';assert.ok(valida(b,ctx).err.some(e=>/«b» sconosciuto/.test(e)));
 const c=gm();c.attivita[0].grafico.param.a.v=9;assert.ok(valida(c,ctx).err.some(e=>/min ≤ v ≤ max/.test(e)));
 const d=gm();d.attivita[0].grafico.x=[5,1];assert.ok(valida(d,ctx).err.some(e=>/grafico\.x/.test(e)));
 const e=gm();e.attivita[1].domande[0].grafico={tipo:'barre',cat:['A','B'],serie:[{n:'s',v:[1]}]};assert.ok(valida(e,ctx).err.some(x=>/serie 1/.test(x)));
 const f=gm();delete f.attivita[0].grafico;assert.ok(valida(f,ctx).err.some(x=>/«grafico» obbligatorio/.test(x)));});
test('lettore di espressioni',async()=>{const {espressione}=await import('../js/grafici.js');
 assert.equal(espressione('5(2+3)^2')({}),125);assert.equal(espressione('-x^2')({x:3}),-9);assert.equal(espressione('2x+1')({x:2}),5);
 assert.ok(Math.abs(espressione('sqrt(16)+ln(e)')({})-5)<1e-12);assert.throws(()=>espressione('alert(1)'));assert.throws(()=>espressione('x;1'));});
test('tabelle LUISS: grafici dal titolo',async()=>{const {daTabella,tipoTab}=await import('../js/grafici.js');
 assert.equal(tipoTab({titolo:'grafico a torta: spese'}),'torta');assert.equal(tipoTab({titolo:'istogramma: iscritti'}),'barre');
 assert.equal(tipoTab({titolo:'grafico lineare: prezzo'}),'linee');assert.equal(tipoTab({titolo:'tre negozi'}),null);
 const g=daTabella({titolo:'grafico lineare: prezzo (€)',colonne:['Anno','2021','2022'],righe:[['Prezzo','1,20','1.350']]});
 assert.deepEqual(g.serie[0].v,[1.2,1350]);});

// ---------- atlante dei grafici (content/grafici.json, v0.160.0) ----------
test('atlante dei grafici: voci, grafici e formule validi', async()=>{
 const fs=await import('node:fs'),{createRequire}=await import('node:module'),{validaGrafico}=await import('../js/grafici.js'),{AMBITI}=await import('../js/pacchetto.js');
 const R=new URL('..',import.meta.url).pathname,d=JSON.parse(fs.readFileSync(R+'content/grafici.json','utf8')),katex=createRequire(import.meta.url)('../vendor/katex/katex.min.js');
 const ids=new Set();
 for(const v of d.voci){assert.ok(!ids.has(v.id),v.id);ids.add(v.id);assert.ok(AMBITI[v.ambito],v.id);assert.ok(v.tema&&v.n&&v.testo,v.id);
  const E=[];validaGrafico(v.grafico,v.id,m=>E.push(m));assert.deepEqual(E,[]);
  const tex=[...v.formule,...[...v.testo.matchAll(/\$([^$]+?)\$/g)].map(m=>m[1])];for(const f of tex)katex.renderToString(f,{throwOnError:true});}
 const m=JSON.parse(fs.readFileSync(R+'content/mappa.json','utf8'));assert.deepEqual(m.corsi.find(c=>c.id==='luiss').ambiti,['economia','matematica']);
 assert.ok(JSON.parse(fs.readFileSync(R+'content/index.json','utf8')).files.includes('grafici.json'));});

// ---------- ricomponi3d e ponte3d (v0.161.0) ----------
const m3b=()=>{const m=m3();m.modello.parti.Trocantere={n:'Grande trocantere'};m.attivita=[
 {id:'r',motore:'ricomponi3d',titolo:'Rimetti i pezzi',serie:'modello',strutture:['Acetabolo','Trocantere']},
 {id:'c',motore:'ponte3d',titolo:'Collega',serie:'modello',etichette:{da:'partenza',a:'arrivo'},coppie:[{id:'ab',n:'Dal cotile al trocantere',da:'Acetabolo',a:'Trocantere',spiegazione:'Prova.'}]},
 {id:'ro',motore:'ricomponi3d',titolo:'Ossa',serie:'ossa',strutture:['o.femur','o.femur2']},
 {id:'pm',motore:'ponte3d',titolo:'Ponte',serie:'muscoli',strutture:['iliacus']}];return m;};
const c3b={...c3,glb:{'m/anca.glb':{...c3.glb['m/anca.glb'],nodi:['Acetabolo.r','Acetabolo.l','Trocantere.r']}},atlante:(s,id)=>(s==='ossa'&&/^o\.femur2?$/.test(id))||(s==='muscoli'&&id==='iliacus')};
test('ricomponi3d e ponte3d giusti',()=>assert.deepEqual(valida(m3b(),c3b).err,[]));
test('ricomponi3d e ponte3d: errori',()=>{
 const a=m3b();a.attivita[0].strutture=['Acetabolo'];assert.ok(valida(a,c3b).err.some(e=>/«strutture» da 2/.test(e)));
 const b=m3b();b.attivita[1].coppie[0].a='Femore';assert.ok(valida(b,c3b).err.some(e=>/«a» dev'essere una delle «parti»/.test(e)));
 const c=m3b();c.attivita[1].coppie[0].a='Acetabolo';assert.ok(valida(c,c3b).err.some(e=>/stessa parte/.test(e)));
 const d=m3b();d.attivita[3].serie='reperi';assert.ok(valida(d,c3b).err.some(e=>/«serie» è «muscoli», «modello»/.test(e)));
 const e=m3b();e.attivita[3].strutture=['nessuno'];assert.ok(valida(e,c3b).err.some(x=>/non c'è tra muscoli/.test(x)));
 const f=m3b();f.ambito='biologia';f.attivita=[f.attivita[2]];assert.ok(valida(f,c3b).err.some(x=>/solo nell'ambito «anatomia»/.test(x)));
 const g=m3b();delete g.attivita[1].coppie;assert.ok(valida(g,c3b).err.some(x=>/«coppie» da 1/.test(x)));
 const h=m3b();h.attivita[1].etichette={da:''};assert.ok(valida(h,c3b).err.some(x=>/«etichette»/.test(x)));});

// ---------- giochi HTML (v0.163.0) ----------
const SHA2='b'.repeat(64);
const mh=()=>({formato:1,id:'gioco-ossa',versione:'1.0.0',tipo:'giochi',titolo:'Gioco delle ossa',licenza:'CC BY 4.0',
 attivita:[{id:'g',motore:'html',titolo:'Memory delle ossa',file:'gioco/index.html',dati:{livelli:3},stato:'verificato',fonte:'docente'}],
 file:{'gioco/index.html':{byte:100,sha256:SHA2},'gioco/js/g.js':{byte:50,sha256:SHA2},'gioco/css/s.css':{byte:20,sha256:SHA2},'gioco/img/a.png':{byte:30,sha256:SHA2}}});
const ch={file:{'gioco/index.html':{byte:100,sha256:SHA2},'gioco/js/g.js':{byte:50,sha256:SHA2},'gioco/css/s.css':{byte:20,sha256:SHA2},'gioco/img/a.png':{byte:30,sha256:SHA2}}};
test('gioco HTML giusto',()=>{const v=valida(mh(),ch);assert.deepEqual(v.err,[]);assert.ok(v.avv.some(a=>/non viene controllato/.test(a)));assert.ok(!v.avv.some(a=>/non usato/.test(a)));});
test('gioco HTML: errori',()=>{
 const a=mh();a.attivita[0].file='gioco/manca.html';assert.ok(valida(a,ch).err.some(e=>/file .html iniziale/.test(e)));
 const b=mh();b.attivita[0].file='gioco/img/a.png';assert.ok(valida(b,ch).err.some(e=>/file .html iniziale/.test(e)));
 const c=mh();c.attivita[0].dati='x';assert.ok(valida(c,ch).err.some(e=>/«dati»/.test(e)));
 const d=mh();d.attivita[0].dati={t:'x'.repeat(70000)};assert.ok(valida(d,ch).err.some(e=>/64 KB/.test(e)));
 const f=mh();f.attivita=[{id:'q',motore:'quiz',titolo:'Q',domande:[{d:'D?',o:['a','b']}]}];assert.ok(valida(f,ch).err.some(e=>/stanno solo nei pacchetti con un gioco HTML/.test(e)));
 const g=mh();g.file['gioco/x.php']={byte:1,sha256:SHA2};assert.ok(valida(g,{file:{...ch.file,'gioco/x.php':{byte:1,sha256:SHA2}}}).err.some(e=>/nome non valido/.test(e)));});
