// DEX fase 3: prove delle regole e delle battute. Si lancia dalla cartella del repository con:  node --test docs/dex/voce.test.mjs
import {test} from 'node:test';
import assert from 'node:assert/strict';

const mem=new Map();
globalThis.localStorage={getItem:k=>mem.has(k)?mem.get(k):null,setItem:(k,v)=>mem.set(k,String(v)),removeItem:k=>mem.delete(k)};
const V=await import('../../js/dex-voce.js');
const {DIALOGHI}=await import('../../js/dex-dialoghi.js');

const POSE=['naturale','curioso','felice','pensieroso','sorpreso','determinato','sornione','assonnato'];
const UNA=new Set(['saluto_notte']); // frase unica scelta dall'autore

test('le battute rispettano il tono (docs/dex/identita.md)',()=>{
 for(const [m,D] of Object.entries(DIALOGHI)){
  assert.ok(POSE.includes(D.posa),`${m}: posa ${D.posa}`);
  if(D.passi){assert.ok(D.passi.length>=2,`${m}: dialogo di almeno 2 battute`);for(const p of D.passi)assert.ok(POSE.includes(p.posa),`${m}: posa ${p.posa}`);}
  else assert.ok(D.frasi.length>=(UNA.has(m)?1:2),`${m}: almeno 2 frasi`);
  for(const f of D.passi?D.passi.map(p=>p.testo):D.frasi){
   const parole=f.replace(/\{\w+\}/g,'X').split(/\s+/).filter(Boolean).length;
   assert.ok(parole>=4&&parole<=16,`${m}: «${f}» ha ${parole} parole`);
   assert.ok((f.match(/[.!?](\s|$)/g)||[]).length<=2,`${m}: «${f}» più di 2 frasi`);
   assert.doesNotMatch(f,/bentornat|\bbrav[oa]\b|\bpront[oa]\b|\bstanc[oa]\b|\bsolo\/a|\bo\/a\b/i,`${m}: «${f}» non neutro`);
   assert.doesNotMatch(f,/42|guida galattica|robot/i,`${m}: «${f}»`);
  }
 }
});

test('mai nelle prove valutate, e il controllo fallisce chiuso',()=>{
 for(const k of ['esame','sim','amm','prova','sfida',undefined,null,'',{},'nuovo-tipo'])assert.equal(V.puoParlare(k),false,String(k));
 for(const k of ['lezione','quiz','palestra','ripasso','caso'])assert.equal(V.puoParlare(k),true,k);
 assert.equal(V.puoParlare('esame','fine'),true);
 for(const k of ['sim','amm','prova','sfida'])assert.equal(V.puoParlare(k,'fine'),false,k);
});

test('modalità: silenzioso spegne tutto, valori sconosciuti tornano a contestuale',()=>{
 assert.equal(V.modo(),'contestuale');
 V.setModo('silenzioso');assert.equal(V.puoParlare('lezione'),false);assert.equal(V.puoParlare('esame','fine'),false);
 V.setModo('boh');assert.equal(V.modo(),'silenzioso');
 mem.set('dextera-dex-mode','boh');assert.equal(V.modo(),'contestuale');
 V.setModo('copilota');assert.equal(V.modo(),'copilota');assert.equal(V.puoParlare('lezione'),true);
 mem.delete('dextera-dex-mode');
});

test('mai la stessa battuta due volte di seguito; segnaposto sostituiti',()=>{
 let prima=null;
 for(let i=0;i<50;i++){const b=V.battuta('errore',{},()=>0);assert.notEqual(b.testo,prima);prima=b.testo;}
 const b=V.battuta('traguardo',{n:7});assert.match(b.testo,/7/);assert.doesNotMatch(b.testo,/\{/);
 assert.equal(V.battuta('non-esiste'),null);
});

test('nelle lezioni al massimo una battuta ogni 3 risposte',()=>{
 const st=V.nuovoStato();
 assert.equal(V.suRisposta(st,{ok:false}),'errore');          // la prima utile parla
 assert.equal(V.suRisposta(st,{ok:true}),'giusta_ripresa');   // v0.149.0: la giusta dopo un errore parla sempre
 assert.equal(V.suRisposta(st,{ok:false}),null);               // troppo presto
 assert.equal(V.suRisposta(st,{ok:false,timeout:true}),null);
 assert.equal(V.suRisposta(st,{ok:false}),'errore_fila');      // terzo di fila
 assert.equal(V.suRisposta(st,{ok:true}),'giusta_ripresa');
 assert.equal(V.suRisposta(st,{ok:true}),null);
 assert.equal(V.suRisposta(st,{ok:true}),null);                // 3 di fila, ma troppo presto
 assert.equal(V.suRisposta(st,{ok:true}),null);
 assert.equal(V.suRisposta(st,{ok:true}),null);
 assert.equal(V.suRisposta(st,{ok:true}),'giusta_fila');       // 6 di fila
 const s2=V.nuovoStato();
 assert.equal(V.suRisposta(s2,{ok:true}),null);                // una giusta qualunque: niente
 assert.equal(V.suRisposta(s2,{ok:true,maestria3:true}),'maestria');
 const s3=V.nuovoStato();V.suRisposta(s3,{ok:false});V.suRisposta(s3,{ok:false});
 assert.equal(V.suRisposta(s3,{ok:false}),'errore_fila');            // terzo errore di fila: parla subito
 assert.equal(V.suRisposta(s3,{ok:false}),null);
});

test('risultato: una sola battuta, la più importante',()=>{
 assert.equal(V.momentoFine({kind:'esame',passed:true,satellite:true}),'esame_ok');
 assert.equal(V.momentoFine({kind:'esame',passed:false}),'esame_ko');
 assert.equal(V.momentoFine({kind:'esame',passed:true,sistema:true}),'fine_sistema');
 assert.equal(V.momentoFine({kind:'esame',passed:true,sistema:true,galassia:true}),'fine_galassia');
 assert.equal(V.momentoFine({kind:'esame',passed:false,sistema:true}),'esame_ko');
 assert.equal(V.momentoFine({kind:'lezione',satellite:true,cuori0:true}),'fine_satellite');
 assert.equal(V.momentoFine({kind:'lezione',cuori0:true,giornoNuovo:true}),'fine_cuori0');
 assert.equal(V.momentoFine({kind:'lezione',giornoNuovo:true,serie:7,stelle:3}),'traguardo');
 assert.equal(V.momentoFine({kind:'lezione',giornoNuovo:true,serie:8,stelle:3}),'giorno');
 assert.equal(V.momentoFine({kind:'quiz',stelle:3,passo:true}),'fine_stelle3');
 assert.equal(V.momentoFine({kind:'lezione',stelle:2,passo:true}),'fine_passo');
 assert.equal(V.momentoFine({kind:'ripasso'}),'fine');
});

test('saluto una volta al giorno, secondo l\'ora',()=>{
 assert.equal(V.primoDelGiorno('2026-12-14'),true);
 assert.equal(V.primoDelGiorno('2026-12-14'),false);
 assert.equal(V.primoDelGiorno('2026-12-15'),true);
 assert.equal(V.momentoSaluto(8),'saluto_mattina');assert.equal(V.momentoSaluto(15),'saluto_pomeriggio');
 assert.equal(V.momentoSaluto(21),'saluto_sera');assert.equal(V.momentoSaluto(2),'saluto_notte');
 assert.equal(V.momentoSaluto(0),'saluto_notte');assert.equal(V.momentoSaluto(6),'saluto_mattina');assert.equal(V.momentoSaluto(5),'saluto_notte');
 for(const m of ['saluto_notte','saluto_mattina','saluto_pomeriggio','saluto_sera','consiglio','vuoto_atlante','vuoto_palestra'])assert.ok(DIALOGHI[m],m);
});

test('esame: due espressioni, la seconda determinato',()=>{
 for(const m of ['esame_ok','esame_ko']){const b=V.battuta(m);assert.equal(b.poi,'determinato');assert.ok(POSE.includes(DIALOGHI[m].poi));}
 assert.equal(V.battuta('esame_ok').posa,'felice');assert.equal(V.battuta('esame_ko').posa,'pensieroso');
 assert.equal(V.battuta('errore').poi,null);
});

test('dialogo: tutte le battute in ordine, la presentazione una volta sola',()=>{
 const b=V.battuta('presentazione');assert.equal(b.passi.length,DIALOGHI.presentazione.passi.length);assert.equal(b.testo,b.passi[0].testo);assert.equal(b.posa,b.passi[0].posa);
 assert.equal(V.primaVolta(),true);assert.equal(V.primaVolta(),false);
});

test('notte: da mezzanotte alle 6',()=>{
 for(const h of [0,2,5])assert.equal(V.notte(h),true,String(h));
 for(const h of [6,12,23])assert.equal(V.notte(h),false,String(h));
});

test('v0.167.0: saluto e presentazione si controllano senza segnarli', async () => {
 const V = await import('../../js/dex-voce.js');
 localStorage.removeItem('dextera-dex-presentato');localStorage.removeItem('dextera-dex-giorno');
 assert.equal(V.daPresentare(), true);assert.equal(V.daPresentare(), true); // controllare non consuma
 V.segnaPresentato();assert.equal(V.daPresentare(), false);
 assert.equal(V.daSalutare('2026-12-15'), true);assert.equal(V.daSalutare('2026-12-15'), true);
 V.segnaSaluto('2026-12-15');assert.equal(V.daSalutare('2026-12-15'), false);
 assert.equal(V.daSalutare('2026-12-15-notte'), true);
});

test('v0.168.0: battute del tour guidato da DEX (4–16 parole, pose esistenti, tutti i passi)', async () => {
 const {TOUR,DIALOGHI:D}=await import('../../js/dex-dialoghi.js');
 const PASSI=['profilo','serie','notifiche','musica','impostazioni','universo','ripasso','palestra','atlante','flotta','fine'];
 assert.deepEqual(Object.keys(TOUR).sort(),[...PASSI].sort());
 for(const [k,L] of [...Object.entries(TOUR),['presentazione',D.presentazione.passi]]){
  assert.ok(L.length>=1,k);
  for(const b of L){const n=b.testo.split(/\s+/).filter(w=>/[\p{L}\d]/u.test(w)).length;
   assert.ok(n>=4&&n<=16,`${k}: ${n} parole in «${b.testo}»`);assert.ok(POSE.includes(b.posa),`${k}: posa ${b.posa}`);}
 }
});

test('v0.170.0 (fase 4): consigli nell\'ordine dell\'elenco, singolare e plurale, contestuale solo 1, 2 e 7', async () => {
 const {CONSIGLI}=await import('../../js/dex-dialoghi.js');
 for(const [m,D] of Object.entries(CONSIGLI)){assert.ok(POSE.includes(D.posa),m);for(const f of D.frasi){const n=f.split(/\s+/).filter(w=>/[\p{L}\d]/u.test(w)).length;assert.ok(n>=4&&n<=16,`${m}: ${n}`);}}
 const tutto={esame:{g:3,nome:'Arto inferiore',id:'pl'},ripasso:5,pianeta:{nome:'Torace',id:'p2'},satellite:{nome:'Ginocchio',id:'s1'},incerta:{nome:'Femore'},
  spegne:{nome:'Anca',id:'s2'},assenza:4,obiettivo:{mancano:10,pct:.8}};
 assert.deepEqual(V.consigliDa(tutto).map(c=>c.momento),['consiglio_esame','consiglio_ritorno','consiglio_ripasso','consiglio_pianeta','consiglio_satellite','consiglio_incerta','consiglio_spegne','consiglio_obiettivo']);
 assert.equal(V.battuta('consiglio_esame',V.consiglioDa(tutto).vars).testo,"Mancano 3 giorni all'esame di Arto inferiore: puntiamo sul ripasso.");
 assert.equal(V.battuta('consiglio_esame',V.consiglioDa({esame:{g:1,nome:'Arto',id:'x'}}).vars).testo,"Manca 1 giorno all'esame di Arto: puntiamo sul ripasso.");
 assert.equal(V.battuta('consiglio_ripasso',V.consiglioDa({ripasso:1}).vars).testo,'Oggi torna 1 struttura nel ripasso: pochi minuti e restano.');
 assert.equal(V.consiglioDa({esame:{g:9,nome:'A',id:'x'}}),null); // oltre 7 giorni niente
 assert.equal(V.consiglioDa({...tutto,esame:null},V.CONTESTUALE).momento,'consiglio_ritorno');
 assert.equal(V.consiglioDa({...tutto,esame:null,ripasso:0},V.CONTESTUALE),null); // senza ripasso niente «ripartiamo dal ripasso»
 assert.equal(V.consiglioDa({pianeta:{nome:'T',id:'p'},satellite:{nome:'G',id:'s'}},V.CONTESTUALE),null);
 assert.equal(V.consiglioDa({ripasso:2}).azione.p,'rip');
 assert.equal(V.consiglioDa({obiettivo:{mancano:5,pct:1}}),null);
 assert.equal(V.momentoFine({kind:'lezione',difficile:true}),'fine_difficile');
 assert.equal(V.momentoFine({kind:'lezione',passo:true,difficile:true}),'fine_passo');
 localStorage.removeItem('dextera-dex-consiglio');assert.equal(V.daConsigliare('2026-12-15'),true);V.segnaConsiglio('2026-12-15');assert.equal(V.daConsigliare('2026-12-15'),false);
});

// v0.172.0: battute pubblicate dal gestionale (js/dex-battute.js)
test('battute del gestionale: controlli e sostituzione con ripiego sul codice',async()=>{
 const B=await import('../../js/dex-battute.js');
 const {TOUR,CONSIGLI}=await import('../../js/dex-dialoghi.js');
 const C=B.codice();
 for(const [k,o] of Object.entries(C))for(const r of o.righe)assert.equal(B.erroreRiga(k,r,true),'',k+': '+r.t); // il codice rispetta le regole
 assert.match(B.erroreRiga('errore',{t:'Con {nome} non vale qui.'}),/Segnaposto sconosciuto/);
 assert.equal(B.erroreRiga('maestria',{t:'{nome} è tua ormai, davvero.'}),'');
 assert.match(B.erroreRiga('errore',{t:'<b>niente</b> HTML qui'}),/< e >/);
 assert.match(B.erroreRiga('errore',{t:'Troppo corta'},true),/2 parole/);
 assert.match(B.erroreRiga('tour.fine',{t:'Senza posa non va bene.'}),/posa/);
 assert.equal(B.POSE.includes('forma-osso'),false);
 const n=B.applicaBattute({errore:{posa:'felice',righe:[{t:'Una battuta nuova per la prova.'},{t:'<i>scartata</i>'}]},giorno:{righe:[{t:'Con {xyz} non vale.'}]},
  'tour.fine':{righe:[{t:'Ultima battuta del giro guidato.',p:'sorpreso'}]},consiglio_esame:{righe:[{t:"{manca} {g} all'esame di {nome}: si ripassa."}]}});
 assert.equal(n,3);
 assert.deepEqual([DIALOGHI.errore.posa,DIALOGHI.errore.frasi],['felice',['Una battuta nuova per la prova.']]);
 assert.equal(DIALOGHI.giorno.frasi.length,C.giorno.righe.length);                  // nessuna valida: restano quelle del codice
 assert.deepEqual(TOUR.fine,[{posa:'sorpreso',testo:'Ultima battuta del giro guidato.'}]);
 assert.equal(CONSIGLI.consiglio_esame.frasi[0],"{manca} {g} all'esame di {nome}: si ripassa.");
 B.applicaBattute(null);                                                            // versione ritirata: tutto come nel codice
 assert.equal(DIALOGHI.errore.posa,C.errore.posa);assert.equal(DIALOGHI.errore.frasi.length,C.errore.righe.length);assert.equal(TOUR.fine.length,C['tour.fine'].righe.length);
});

// v0.173.0: diramazioni (js/dex-rami.js)
test('diramazioni: controlli, condizioni, frequenza, ordine',async()=>{
 const R=await import('../../js/dex-rami.js');
 const r={id:'natale',nome:'Auguri',evento:'universo',freq:'giorno',cond:{date:{da:'12-24',a:'12-26'}},righe:[{t:'Buone feste da tutto l\'equipaggio di bordo.',p:'felice'}],azione:{p:'cont',label:'Si riparte'}};
 assert.equal(R.erroreRamo(r,true),'');
 assert.match(R.erroreRamo({...r,evento:'giusta'}),/pulsante/i);
 assert.match(R.erroreRamo({...r,righe:[{t:'Ciao {nome} da DEX qui.',p:'felice'}]}),/segnaposto/);
 assert.equal(R.erroreRamo({...r,evento:'pianeta',righe:[{t:'Benvenuti su {nome}, si parte.',p:'felice'}]}),'');
 assert.match(R.erroreRamo({...r,cond:{struttura:'o.femur'}}),/non vale per questo evento/);
 assert.match(R.erroreRamo({...r,righe:[{t:'Troppo corta',p:'felice'}]},true),/4–16/);
 assert.match(R.erroreRamo({...r,righe:[{t:'Senza posa qui non va.',p:'forma-osso'}]}),/posa/);
 const d=(m,g,h=10)=>new Date(2026,m-1,g,h);
 assert.equal(R.vale(r,{},d(12,25)),true);assert.equal(R.vale(r,{},d(12,27)),false);
 const cap={...r,cond:{date:{da:'12-30',a:'01-02'},ore:{da:22,a:6}}};
 assert.equal(R.vale(cap,{},d(1,1,23)),true);assert.equal(R.vale(cap,{},d(1,1,12)),false);assert.equal(R.vale(cap,{},d(6,1,23)),false);
 const s={...r,id:'s',evento:'sbagliata',cond:{satellite:'piede'},azione:null,righe:[{t:'Il piede è difficile, coraggio: si riprova.',p:'determinato'}]};
 assert.equal(R.trovaRamo([s],'sbagliata',{satellite:'gamba'},d(3,3),{}),null);
 assert.equal(R.trovaRamo([s],'sbagliata',{satellite:'piede'},d(3,3),{})?.id,'s');
 assert.equal(R.trovaRamo([{...s,attivo:false}],'sbagliata',{satellite:'piede'},d(3,3),{}),null);
 // frequenza
 assert.equal(R.puoDire({...s,freq:'una'},d(3,3),{s:'2026-03-01'}),false);
 assert.equal(R.puoDire({...s,freq:'giorno'},d(3,3),{s:'2026-03-03'}),false);
 assert.equal(R.puoDire({...s,freq:'giorno'},d(3,4),{s:'2026-03-03'}),true);
 assert.equal(R.puoDire({...s,freq:'sempre'},d(3,3),{s:'2026-03-03'}),true);
 // la prima valida dell'elenco vince
 const a={...s,id:'a',cond:{}},b={...s,id:'b'};
 assert.equal(R.trovaRamo([b,a],'sbagliata',{satellite:'piede'},d(3,3),{}).id,'b');
 assert.equal(R.trovaRamo([b,a],'sbagliata',{satellite:'gamba'},d(3,3),{}).id,'a');
 assert.deepEqual(R.passiDi({righe:[{t:'Su {nome} si vola.',p:'felice'}]},{nome:'Femore'}),[{posa:'felice',testo:'Su Femore si vola.'}]);
});

// v0.174.0: immagini e animazioni caricate (js/dex-immagini.js)
test('diramazioni: immagini e animazioni',async()=>{
 const R=await import('../../js/dex-rami.js'),I=await import('../../js/dex-immagini.js');
 const H='img/'+'a'.repeat(64)+'.webp',H2='img/'+'b'.repeat(64)+'.png';
 const r=img=>({id:'x',nome:'X',evento:'giusta',freq:'sempre',cond:{},righe:[{t:'Ottimo lavoro, si continua così.',p:'felice',img}]});
 assert.equal(R.erroreRamo(r({f:[H,H2],ms:150,giri:2}),true),'');
 assert.equal(R.erroreRamo(r({f:[H],ms:150,giri:0}),true),'');
 assert.match(R.erroreRamo(r({f:['../x.webp'],ms:150,giri:0})),/immagine/);
 assert.match(R.erroreRamo(r({f:Array(13).fill(H),ms:150,giri:0})),/immagine/);
 assert.match(R.erroreRamo(r({f:[H],ms:10,giri:0})),/durata/);
 assert.match(R.erroreRamo(r({f:[H],ms:150,giri:30})),/ripetizioni/);
 assert.deepEqual(I.percorsiDi([r({f:[H,H2,H],ms:150,giri:0}),{righe:[{t:'x'}]},null]),[H,H2]);
 assert.equal(I.visDi({f:[H],ms:150,giri:0}),null);          // file non ancora scaricato: si usa la posa
 assert.equal(I.visDi(null),null);
 assert.deepEqual(R.passiDi(r({f:[H],ms:150,giri:0}))[0].img,{f:[H],ms:150,giri:0});
 assert.equal(await I.sha256(new TextEncoder().encode('abc')),'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});

test('v0.180.0: animazioni di DEX per galassia (libreria, scelte, ripiego, ingresso)',async()=>{
 const X=await import('../../js/dex-anim.js');
 const h=c=>'img/'+c.repeat(64)+'.';
 const lib=[{id:'seq1',nome:'Saluto',tipo:'seq',f:[h('a')+'png',h('b')+'png'],ms:120,giri:0},
  {id:'gif1',nome:'Gif',tipo:'file',f:[h('c')+'gif'],fermo:h('d')+'png'},{id:'lot1',nome:'Lottie',tipo:'lottie',f:[h('e')+'json'],giri:2}];
 const A={lib,usa:{'*':{guida:'seq1','posa.felice':'gif1'},luiss:{guida:'lot1','posa.felice':'-','pres.0':'gif1'}},ingresso:{luiss:[{t:'Benvenuto in {galassia}, si parte!',p:'curioso',a:'lot1'}]}};
 assert.equal(X.erroreAnim(A,true),'');
 assert.equal(X.fileDi(A).length,5);
 // errori
 assert.match(X.erroreAnim({...A,lib:[...lib,{...lib[0]}]}),/stesso codice/);
 assert.match(X.erroreAnim({...A,lib:[{...lib[0],f:[h('a')+'png']}]}),/da 2 a 12/);
 assert.match(X.erroreAnim({lib:[{...lib[1],f:[h('c')+'json']}]}),/WebP, GIF o PNG/);
 assert.match(X.erroreAnim({lib:[{...lib[2],giri:30}]}),/ripetizioni/);
 assert.match(X.erroreAnim({lib:[{...lib[0],ms:10}]}),/durata/);
 assert.match(X.erroreAnim({lib:[{...lib[0],nome:'<b>'}]}),/nome/);
 assert.match(X.erroreAnim({lib,usa:{luiss:{guida:'nessuna'}}}),/non più in libreria/);
 assert.match(X.erroreAnim({lib,usa:{luiss:{boh:'seq1'}}}),/Momento sconosciuto/);
 assert.match(X.erroreAnim({lib,usa:{'LUISS!':{guida:'seq1'}}}),/non valide/);
 assert.match(X.erroreAnim({lib,ingresso:{luiss:[{t:'Ciao {nome} come va oggi',p:'curioso'}]}}),/segnaposto/);
 assert.match(X.erroreAnim({lib,ingresso:{luiss:[{t:'Ciao a tutti quanti voi',p:'boh'}]}}),/posa/);
 assert.match(X.erroreAnim({lib,ingresso:{luiss:[{t:'Ciao',p:'curioso'}]}},true),/1 parola/);
 assert.match(X.erroreAnim({lib,ingresso:{luiss:[]}}),/da 1 a 5/);
 // ripiego: galassia → tutte → DEX di sempre
 X.impostaAnim(A);
 assert.equal(X.voceDi('guida','luiss').id,'lot1');
 assert.equal(X.voceDi('guida','base').id,'seq1');
 assert.equal(X.voceDi('posa.felice','luiss'),null,'«-» toglie la predefinita');
 assert.equal(X.voceDi('posa.felice','base').id,'gif1');
 assert.equal(X.voceDi('pres.0','base'),null);
 assert.equal(X.voceDi('pres.0','luiss').id,'gif1');
 assert.equal(X.ingressoDi('luiss').length,1);assert.equal(X.ingressoDi('base'),null);
 // ingresso visto per galassia
 assert.equal(X.ingressoVisto('luiss'),false);X.segnaIngresso('luiss');assert.equal(X.ingressoVisto('luiss'),true);assert.equal(X.ingressoVisto('ucbm'),false);
 // un insieme non valido non si usa
 X.impostaAnim({lib:[{id:'x'}]});assert.equal(X.voceDi('guida','luiss'),null);
 X.impostaAnim(null);assert.equal(X.voceDi('guida','base'),null);
});

// v0.203.0: la battuta che cambia forma sceglie set di giri o animazione della libreria
test('giro della battuta: set, animazione o ripiego sul set del contesto',async()=>{
 const AN=await import('../../js/dex-anim.js');
 const h='img/'+'a'.repeat(64);
 AN.impostaAnim({lib:[{id:'gif1',nome:'Gif',tipo:'file',f:[h+'.gif']}],usa:{},ingresso:{},
  giri:[{id:'ana',nome:'Anatomia',forme:['forma-osso','forma-cuore']},{id:'tutti',nome:'Tutti',forme:['forma-polmoni']}],giro_usa:{'*':'tutti'}});
 assert.deepEqual(AN.giroBattuta(true,{}).map(t=>t.base),['forma-polmoni'],'senza scelta: set del contesto');
 assert.deepEqual(AN.giroBattuta('s:ana',{}).map(t=>t.base),['forma-osso','forma-cuore'],'set scelto');
 const a=AN.giroBattuta('a:gif1',{});assert.equal(a.length,1);assert.equal(a[0].voce.id,'gif1');assert.ok(a[0].solo,'animazione scelta da sola');
 assert.deepEqual(AN.giroBattuta('a:tolta',{}).map(t=>t.base),['forma-polmoni'],'animazione tolta: set del contesto');
 assert.deepEqual(AN.giroBattuta('s:tolto',{}).map(t=>t.base),['forma-polmoni'],'set tolto: set del contesto');
 AN.impostaAnim(null);
});
