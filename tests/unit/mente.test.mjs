// v0.274.0 «Capire prima di memorizzare», fase 1: quando si chiede di ricostruire a mente e come si salva l'autovalutazione (js/mente.js)
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chiediMente,segnaMente,interruttori,autoHtml,ESITI,MENTE_MAX} from '../../js/mente.js';

const base={kind:'ripasso',tipo:'scelta',quesito:true,maestria:0,tempo:false,pacchetto:false,R:{}};
test('ripasso: quesito a scelta sì, strutture e domande scritte no', ()=>{
 assert.equal(chiediMente(base),true);
 assert.equal(chiediMente({...base,tipo:'nome'}),false);
 assert.equal(chiediMente({...base,quesito:false}),false);
 assert.equal(chiediMente({...base,tipo:'tocco'}),false);
});
test('lezioni: solo con maestria almeno 1, mai a tempo né nei pacchetti, mai in esame, prove e sfide', ()=>{
 assert.equal(chiediMente({...base,kind:'lezione'}),false);
 assert.equal(chiediMente({...base,kind:'lezione',maestria:1}),true);
 assert.equal(chiediMente({...base,kind:'quiz',maestria:2}),true);
 assert.equal(chiediMente({...base,kind:'palestra',maestria:3}),true);
 assert.equal(chiediMente({...base,kind:'lezione',maestria:2,tempo:true}),false);
 assert.equal(chiediMente({...base,kind:'palestra',maestria:2,pacchetto:true}),false);
 for(const kind of ['esame','prova','sfida','amm','sim','caso'])assert.equal(chiediMente({...base,kind,maestria:3}),false,kind);
});
test('interruttori da regole.json → ricostruisci', ()=>{
 assert.deepEqual(interruttori(undefined),{ripasso:true,lezioni:true,schede:true});
 assert.deepEqual(interruttori({ricostruisci:{ripasso:0,lezioni:1,schede:0}}),{ripasso:false,lezioni:true,schede:false});
 assert.equal(chiediMente({...base,R:{ricostruisci:{ripasso:0}}}),false);
 assert.equal(chiediMente({...base,kind:'lezione',maestria:1,R:{ricostruisci:{lezioni:0}}}),false);
});
test('segnaMente: solo esiti validi, l\'ultima vince, tetto alle voci', ()=>{
 const S={};
 assert.equal(segnaMente(S,'q.x.01','forse'),false);
 assert.equal(segnaMente(S,'','si'),false);
 assert.equal(segnaMente(S,'q.x.01','no',0),true);
 assert.equal(segnaMente(S,'q.x.01','si',1000),true);
 assert.deepEqual(S.mente['q.x.01'],{e:'si',t:new Date(1000).toISOString()});
 for(let i=0;i<MENTE_MAX+5;i++)segnaMente(S,'k'+i,'parte',10000+i);
 assert.equal(Object.keys(S.mente).length,MENTE_MAX);
 assert.equal(S.mente['q.x.01'],undefined); // la più vecchia è uscita
});
test('autoHtml: tre pulsanti, quello scelto premuto, testo fisso senza HTML del chiamante', ()=>{
 const h=autoHtml('data-l','parte');
 assert.equal((h.match(/data-l="mau"/g)||[]).length,ESITI.length);
 assert.match(h,/data-k="parte" aria-pressed="true"/);
 assert.match(h,/Non dà XP/);
});
