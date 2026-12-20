// v0.273.0: disposizione regolare delle mappe di sistema e pianeta (js/mappa-disegno.js, anello/griglia).
// In Node non c'è il canvas: le larghezze delle scritte si stimano (0,6 × corpo × lettere), come fa tw() senza DOM.
import test from 'node:test';
import assert from 'node:assert/strict';
import {_anello,setSbox,lines} from '../../js/mappa-disegno.js';

const NOMI=['Patologia generale','Patologia degli organi','Ortopedia e traumatologia','Reumatologia e sport','Dermatologia',
 'Sicurezza del trattamento','Atomo e tavola periodica','Composti e nomenclatura','Reazioni ed equilibrio','Chimica organica'];
const WD='Da iniziare · 0/6 accesi';
const BOX=[[347,355],[400,620],[516,464],[700,560]];
const tw=(t,fs)=>String(t).length*fs*.6+3;
// riquadri di un corpo (con le lune) e della sua etichetta, come li calcola anello()
function riquadri(A,rm){
 return A.P.map(([x,y,su,lx],i)=>{const lw=Math.max(...A.nl[i].map(l=>tw(l,A.fs)),...A.wl[i].map(l=>tw(l,A.fw))),t=su?y-rm-A.hh[i]:y+rm-2;
  return [[x-rm,y-rm,x+rm,y+rm],[lx-lw/2,t,lx+lw/2,t+A.hh[i]]];});
}
const ov=(a,b)=>a[0]<b[2]-.5&&b[0]<a[2]-.5&&a[1]<b[3]-.5&&b[1]<a[3]-.5;

for(const [w,h] of BOX)for(let n=1;n<=10;n++)test(`${n} corpi in un riquadro ${w}×${h}: niente sovrapposizioni, nomi dentro il disegno`,()=>{
 setSbox([w,h]);const rm=38,nomi=NOMI.slice(0,n),A=_anello(nomi,nomi.map(()=>WD),rm,{fs:14,fw:12,maxc:18,centro:40});
 assert.equal(A.P.length,n);assert.equal(A.W,w);assert.ok(A.H>=h,'il disegno è almeno alto quanto il riquadro');
 const B=riquadri(A,rm);
 for(let i=0;i<n;i++){const [,lab]=B[i];assert.ok(lab[0]>=0&&lab[2]<=w+.5,`etichetta ${i} dentro la larghezza`);assert.ok(lab[1]>=0&&lab[3]<=A.H+.5,`etichetta ${i} dentro l'altezza`);
  for(let j=i+1;j<n;j++)for(const p of B[i])for(const q of B[j])assert.ok(!ov(p,q),`${nomi[i]} e ${nomi[j]} si toccano`);}
 if(n>=7)assert.ok(A.grid,'da 7 corpi la griglia');
});

test('anello: punti fissi alla stessa distanza, il primo in alto', ()=>{
 setSbox([400,620]);const A=_anello(['a','b','c','d'],['x','x','x','x'],38,{fs:14,fw:12,maxc:18,centro:40});
 assert.ok(!A.grid);const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=A.P;
 assert.equal(x0,A.cx);assert.ok(y0<A.cy);assert.equal(y1,A.cy);assert.equal(x2,A.cx);assert.ok(y2>A.cy);assert.equal(y3,A.cy);
 assert.ok(Math.abs((A.cy-y0)-(y2-A.cy))<.2&&Math.abs((x1-A.cx)-(A.cx-x3))<.2,'simmetrico intorno al centro');
});
test('nomi lunghi su al massimo due righe nell\'anello', ()=>{assert.ok(lines('Ortopedia e traumatologia',18).length<=2);});
