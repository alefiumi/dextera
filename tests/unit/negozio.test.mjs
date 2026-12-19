// Negozio (v0.271.0, docs/pannello-negozio/piano.md): sezioni, vetrina in evidenza, galassie già vendute.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SEZIONI,sezioniNegozio,inEvidenza,galassieSenzaProdotto} from '../../js/negozio-logica.js';

const P=[{id:'l1',tipo:'corsi',evidenza:2,offerte:[{id:'o1',percorso:'aba'}]},{id:'kit',tipo:'pacchetti',evidenza:null,offerte:[]},
 {id:'pdf',tipo:'materiali',evidenza:1,offerte:[]},{id:'x',tipo:'boh',evidenza:3,offerte:[]}];

test('sezioni fisse nell\'ordine: Corsi, Pacchetti di giochi, Materiali, Altro',()=>{
 assert.deepEqual(SEZIONI.map(s=>s.nome),['Corsi','Pacchetti di giochi','Materiali','Altro']);
 assert.deepEqual(sezioniNegozio(P,[]).map(s=>s.id),['corsi','pacchetti','materiali','altro']);
});
test('una sezione vuota resta nascosta da sola; un tipo sconosciuto va in Altro',()=>{
 assert.deepEqual(sezioniNegozio([P[0]],[]).map(s=>s.id),['corsi']);
 assert.equal(sezioniNegozio(P,[]).find(s=>s.id==='altro').prodotti[0].id,'x');
});
test('sezione nascosta dal gestionale',()=>{
 assert.deepEqual(sezioniNegozio(P,['pacchetti','altro']).map(s=>s.id),['corsi','materiali']);
});
test('le galassie in vetrina vanno in Corsi, anche senza prodotti',()=>{
 const s=sezioniNegozio([],[],[{id:'luiss'}]);assert.equal(s.length,1);assert.equal(s[0].galassie[0].id,'luiss');
 assert.equal(sezioniNegozio([],['corsi'],[{id:'luiss'}]).length,0);
});
test('in evidenza: ordine scelto, al massimo n, non dalle sezioni nascoste',()=>{
 assert.deepEqual(inEvidenza(P,3).map(p=>p.id),['pdf','l1','x']);
 assert.deepEqual(inEvidenza(P,2).map(p=>p.id),['pdf','l1']);
 assert.deepEqual(inEvidenza(P,3,['materiali']).map(p=>p.id),['l1','x']);
 assert.deepEqual(inEvidenza([],3),[]);
});
test('una galassia già venduta da un prodotto non si ripete',()=>{
 assert.deepEqual(galassieSenzaProdotto([{id:'aba'},{id:'luiss'}],P).map(g=>g.id),['luiss']);
});
