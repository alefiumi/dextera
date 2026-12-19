// Pannello delle galassie (v0.270.0, docs/pannello-negozio/piano.md): che cosa mostra, senza DOM.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {vociPannello,VETRINA_MAX} from '../../js/pannello-logica.js';

const CAT=[{id:'base',nome:'Percorso completo',ok:true},{id:'mcb',nome:'MCB',ok:true},{id:'fisio',nome:'Fisioterapia',ok:false}];

test('la galassia aperta sta in cima e non tra le altre',()=>{
 const v=vociPannello(CAT,'mcb',true,0,false);
 assert.equal(v.cur.id,'mcb');
 assert.deepEqual(v.altre.map(a=>a.x.id),['base','fisio']);
});
test('una galassia senza contenuti sul dispositivo è spenta: «in arrivo» con la rete, «serve la rete» senza',()=>{
 assert.equal(vociPannello(CAT,'base',true,0,false).altre.find(a=>a.x.id==='fisio').stato,'in arrivo');
 const off=vociPannello(CAT,'base',false,0,false).altre.find(a=>a.x.id==='fisio');
 assert.equal(off.stato,'serve la rete');assert.equal(off.attiva,false);
 assert.equal(vociPannello(CAT,'base',false,0,false).altre.find(a=>a.x.id==='mcb').attiva,true);
});
test('vetrina corta: al massimo 3 voci e «Vedi tutto»',()=>{
 assert.equal(VETRINA_MAX,3);
 assert.deepEqual(vociPannello(CAT,'base',true,5,false).vetrina,{mostra:3,tutto:true});
 assert.deepEqual(vociPannello(CAT,'base',true,2,false).vetrina,{mostra:2,tutto:true});
 assert.deepEqual(vociPannello(CAT,'base',true,0,false).vetrina,{mostra:0,tutto:false});
});
test('vetrina nascosta dal gestionale (ente o classe): niente vetrina corta',()=>{
 assert.deepEqual(vociPannello(CAT,'base',true,4,true).vetrina,{mostra:0,tutto:false});
});
test('galassia aperta non più offerta: nessuna in cima, le altre restano',()=>{
 const v=vociPannello(CAT,'luiss',true,0,false);
 assert.equal(v.cur,null);assert.equal(v.altre.length,3);
 assert.deepEqual(vociPannello(null,'x',true,0,false).altre,[]);
});
