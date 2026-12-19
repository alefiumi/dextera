// Prove di «Trova l'errore» (motore errore, v0.268.0): node --test docs/giochi-luiss/errore.test.mjs
// Il pacchetto è valido; in ogni esercizio il passaggio «sbagliato» esiste, quello «corretto» è diverso e i conti delle spiegazioni tornano
// (ricalcolati qui a mano); più i controlli del validatore sugli errori tipici di chi scrive un esercizio.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {valida,ER_MIN,ER_MAX} from '../../js/pacchetto.js';

const man=JSON.parse(fs.readFileSync(new URL('./pacchetti/luiss-trova-errore/dextera-pack.json',import.meta.url),'utf8'));
const X=man.attivita.flatMap(a=>a.esercizi);
const by=Object.fromEntries(X.map(x=>[x.id,x]));
const vicino=(a,b)=>Math.abs(a-b)<1e-9;

test('il pacchetto ha 15 esercizi validi in due attività', () => {
 const {err,avv}=valida(man,{});
 assert.deepEqual(err,[]);assert.deepEqual(avv,[]);
 assert.equal(X.length,15);assert.deepEqual(man.attivita.map(a=>a.motore),['errore','errore']);
});

for(const x of X)test(`«${x.id}»: passaggi e correzione in ordine`, () => {
 assert.ok(x.passaggi.length>=ER_MIN&&x.passaggi.length<=ER_MAX);
 assert.ok(x.sbagliato>=1&&x.sbagliato<=x.passaggi.length);
 assert.notEqual(x.corretto,x.passaggi[x.sbagliato-1]);
 assert.ok(x.x.length>20);assert.equal(x.stato,'da verificare');
});

test('i conti delle spiegazioni tornano', () => {
 // aumento e sconto: 100 → 120 → 96, cioè −4%
 assert.ok(vicino(100*1.2*0.8,96));
 // prezzo prima dello sconto del 25%: 60 : 0,75 = 80, e 80 − 25% = 60
 assert.ok(vicino(60/0.75,80));assert.ok(vicino(80*0.75,60));
 // variazione: (2500 − 2000) / 2500 = 20%
 assert.ok(vicino((2500-2000)/2500,0.2));
 // 5x − 7 = 2x + 8 → x = 5
 assert.equal(5*5-7,2*5+8);
 // 3(x − 2) = x + 4 → x = 5
 assert.equal(3*(5-2),5+4);
 // x/2 + x/3 = 10 → x = 12
 assert.ok(vicino(12/2+12/3,10));
 // 2,4 m² = 24.000 cm²
 assert.ok(vicino(2.4*100*100,24000));
 // 180 km in 2 h 15 min = 80 km/h
 assert.ok(vicino(180/(2+15/60),80));
 // 4 pittori in 9 ore → 6 pittori in 6 ore
 assert.equal(4*9/6,6);
 // media: con 9 la media è 7,5; con 7,5 sarebbe circa 7,1
 assert.ok(vicino((6+7+8+9)/4,7.5));assert.ok(Math.abs((21+7.5)/4-7.125)<1e-9);
 // contronominale: 9 smentisce «se non divisibile per 6, non divisibile per 3»
 assert.ok(9%6!==0&&9%3===0);
});

test('la correzione sta nel passaggio indicato', () => {
 assert.equal(by['eq-segno'].sbagliato,2);assert.match(by['eq-segno'].corretto,/8 \+ 7/);
 assert.equal(by['eq-parent'].sbagliato,1);assert.match(by['eq-parent'].corretto,/3x − 6/);
 assert.equal(by['ore-min'].sbagliato,2);assert.match(by['ore-min'].corretto,/2,25/);
 assert.equal(by['contron'].sbagliato,3);assert.match(by['contron'].corretto,/non è divisibile per 3, non è divisibile per 6/);
});

test('il validatore trova gli errori di chi scrive', () => {
 const prova=x=>valida({...man,attivita:[{id:'a',motore:'errore',titolo:'Prova',esercizi:[{...by['variaz'],...x}]}]},{}).err.join(' | ');
 assert.match(prova({sbagliato:0}),/sbagliato/);
 assert.match(prova({sbagliato:4}),/da 1 a 3/);
 assert.match(prova({passaggi:['a','b']}),/passaggi/);
 assert.match(prova({passaggi:['a','b','a']}),/ripetuti/);
 assert.match(prova({corretto:by['variaz'].passaggi[1]}),/uguale/);
 assert.match(prova({x:''}),/spiegazione/);
 assert.match(prova({rif:'luiss.calc.1'}),/rif/);
 assert.match(prova({id:'Con Maiuscole'}),/id/);
 assert.equal(prova({}),'');
});
