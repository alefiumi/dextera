// v0.274.0 «Capire prima di memorizzare», fase 3: immagine dello studente sul dispositivo e sincronizzazione (js/immagini.js)
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {immagine,scriviImmagine,unisciImmagini,syncImmagini,IMM_MAX} from '../../js/immagini.js';

test('scriviImmagine: testo ripulito e tagliato, voce valida, niente se uguale', ()=>{
 const S={};
 assert.equal(scriviImmagine(S,'Q.non.valida','x'),false);
 assert.equal(scriviImmagine(S,'q.aba.basi.01','  un elefante che balla  ',0),true);
 assert.equal(immagine(S,'q.aba.basi.01'),'un elefante che balla');
 assert.equal(S.imm['q.aba.basi.01'].s,0);
 assert.equal(scriviImmagine(S,'q.aba.basi.01','un elefante che balla'),false);
 scriviImmagine(S,'o.femur','x'.repeat(900));assert.equal(immagine(S,'o.femur').length,IMM_MAX);
 assert.equal(scriviImmagine(S,'r.nuova',''),false); // cancellare ciò che non c'è non fa niente
 assert.equal(scriviImmagine(S,'o.femur',''),true);assert.equal(immagine(S,'o.femur'),'');assert.equal(S.imm['o.femur'].t,'');
});
test('unisciImmagini: vince la modifica più recente, le cancellate altrove spariscono', ()=>{
 const S={imm:{
  a1:{t:'mia nuova',at:'2026-12-19T10:00:00Z',s:0},   // modificata qui dopo il server: resta mia
  a2:{t:'mia vecchia',at:'2026-12-18T10:00:00Z',s:0}, // il server è più recente: vince il server
  a3:{t:'inviata',at:'2026-12-18T10:00:00Z',s:1},     // non c'è più sul server: cancellata su un altro dispositivo
  a4:{t:'uguale',at:'2026-12-18T10:00:00Z',s:0}}};
 const ch=unisciImmagini(S,[{voce:'a1',testo:'server',aggiornata_il:'2026-12-18T09:00:00Z'},{voce:'a2',testo:'server nuova',aggiornata_il:'2026-12-19T11:00:00Z'},
  {voce:'a4',testo:'uguale',aggiornata_il:'2026-12-18T10:00:00Z'},{voce:'a5',testo:'da un altro telefono',aggiornata_il:'2026-12-19T08:00:00Z'}]);
 assert.equal(ch,true);
 assert.equal(S.imm.a1.t,'mia nuova');assert.equal(S.imm.a1.s,0);
 assert.equal(S.imm.a2.t,'server nuova');assert.equal(S.imm.a2.s,1);
 assert.equal(S.imm.a3,undefined);
 assert.equal(S.imm.a4.s,1);
 assert.equal(S.imm.a5.t,'da un altro telefono');
});
test('syncImmagini: upsert delle nuove, delete delle cancellate, solo righe dell\'utente', async ()=>{
 const calls=[];
 const q=tab=>({select(){return this;},eq(c,v){calls.push(['eq',tab,c,v]);return this;},limit(){return Promise.resolve({data:[],error:null});},
  upsert(rows,o){calls.push(['upsert',tab,rows,o]);return Promise.resolve({error:null});},
  delete(){calls.push(['delete',tab]);return this;},in(c,v){calls.push(['in',tab,c,v]);return Promise.resolve({error:null});}});
 const sb={from:q};
 const S={imm:{'q.x.01':{t:'nuova',at:'2026-12-19T10:00:00Z',s:0},'q.x.02':{t:'',at:'2026-12-19T10:00:00Z',s:0},'q.x.03':{t:'già',at:'x',s:1}}};
 assert.equal(await syncImmagini(sb,'u1',S,false),true);
 const up=calls.find(c=>c[0]==='upsert');
 assert.deepEqual(up[2],[{user_id:'u1',voce:'q.x.01',testo:'nuova',aggiornata_il:'2026-12-19T10:00:00Z'}]);
 assert.ok(calls.some(c=>c[0]==='eq'&&c[2]==='user_id'&&c[3]==='u1'));
 assert.deepEqual(calls.find(c=>c[0]==='in')[3],['q.x.02']);
 assert.equal(S.imm['q.x.01'].s,1);assert.equal(S.imm['q.x.02'],undefined);assert.equal(S.imm['q.x.03'].t,'già');
});
test('syncImmagini: un errore (tabella che manca) passa al chiamante e lascia tutto da inviare', async ()=>{
 const sb={from:()=>({upsert:()=>Promise.resolve({error:{code:'PGRST205',message:'manca'}})})};
 const S={imm:{'q.x.01':{t:'a',at:'t',s:0}}};
 await assert.rejects(syncImmagini(sb,'u',S,false));
 assert.equal(S.imm['q.x.01'].s,0);
});
