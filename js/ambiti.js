/* Corsi che non sono di anatomia (v0.160.0, chiesto dall'autore il 14/12/2026): con la LUISS (ambiti economia e matematica) né la
   Palestra né DexAtlante mostrano il corpo. Al suo posto la lavagna (lavagna.js) con i grafici e le formule:
   - Palestra (gymAmbito): «Leggi il grafico» con i quesiti del corso che hanno un grafico, l'atlante dei grafici, i pacchetti degli
     ambiti del corso; sulla lavagna la voce del giorno dell'atlante;
   - DexAtlante 2D (atlasGrafici): l'atlante dei grafici e delle formule (content/grafici.json, testi dell'AI da verificare), una voce
     alla volta: grafico sulla lavagna, formula, spiegazione e cursori nella scheda; 3D: il Laboratorio dell'ambito con i modelli dei
     pacchetti (modelliAmbito), se ce ne sono, altrimenti lab3dVuoto. */
import {$} from './util.js';
import {app} from './state.js';
import * as P from './percorso.js';
import {simGym} from './simulazioni.js';
import {AMBITI,ambitoDi,ancoraDi} from './pacchetto.js';
import {graficoSvg,paramVal,daTabella} from './grafici.js';
import {lavagna} from './lavagna.js';
import {esc} from './studia-testo.js';
import {pkSecs} from './game.js';
import {pkList} from './pacchetti.js';
import {NOMI} from './nomi.js';

const paras=t=>String(t||'').split(/\n+/).filter(Boolean).map(p=>`<p>${esc(p)}</p>`).join('');
const ambN=A=>A.map(a=>AMBITI[a]?AMBITI[a].ic+' '+AMBITI[a].n:a).join(' · ');
// voci dell'atlante degli ambiti del corso
export const voci=c=>{const A=P.ambitiCorso(c);return A?(app.GRAF?.voci||[]).filter(v=>A.includes(v.ambito)):[];};
// quesiti del corso con un grafico: grafico di un pacchetto (gr) o tabella che è un grafico (LUISS: «grafico a torta: …»)
export const haGrafico=Q=>!!Q&&(!!Q.gr||!!(Q.tb&&daTabella(Q.tb)));
export const quesitiGrafico=c=>c?Object.keys(app.UCBM||{}).filter(k=>k.startsWith('q.'+c.id+'.')&&haGrafico(app.UCBM[k])):[];
// modelli 3D a sé dei pacchetti con l'ambito del corso (Laboratorio)
export const modelliAmbito=c=>{const A=P.ambitiCorso(c);return A?pkList(c.id).filter(m=>m.tipo==='modello3d'&&ancoraDi(m)==='scena'&&A.includes(ambitoDi(m))):[];};
// il corso ha qualcosa da mostrare al posto del corpo?
export const haAmbito=c=>P.senzaCorpo(c)&&!!(voci(c).length||quesitiGrafico(c).length||pkSecs('2D')+pkSecs('quiz')+pkSecs('3D'));

// voce dell'atlante sulla lavagna (con i valori dei cursori)
const vLav=(v,vals,kick)=>`<p class="lavk">${esc(kick)}</p><h2>${esc(v.n)}</h2>${(v.formule||[])[0]?`<div class="lavf">$$${v.formule[0]}$$</div>`:''}<div class="gfxbox">${graficoSvg(v.grafico,{vals})}</div>`;
const oggi=()=>Math.floor((Date.now()-new Date().getTimezoneOffset()*6e4)/864e5);

/* Giochi dei pacchetti divisi per materia (v0.278.0, chiesto dall'autore il 22/12/2026): in una galassia con più sistemi (Corso Standard ABA)
   prima i giochi del sistema aperto, poi quelli degli altri sistemi della galassia, ciascuno sotto il suo nome; un pacchetto di più sistemi
   compare una volta, nel primo. Prima si vedevano solo i giochi del sistema aperto per ultimo. Sistemi a pagamento non sbloccati esclusi. */
const pkTutti=o=>pkSecs('2D',false,o)+pkSecs('quiz',false,o)+pkSecs('3D',false,o);
export function pkMaterie(c){
 const visti=new Set(),qui=pkTutti({visti});
 const altri=P.corsi().filter(x=>x.id!==c?.id&&!P.corsoChiuso(x)).map(x=>({x,h:pkTutti({corso:x,visti})})).filter(o=>o.h);
 if(!altri.length)return qui;
 const tit=(n,kick)=>`<h3 class="gmat"><span class="kick">${esc(kick)}</span>${esc(n)}</h3>`;
 return (qui?tit(c?.nome||'',"La materia che stai studiando")+qui:'')+altri.map(o=>tit(o.x.nome,'Altra materia della galassia')+o.h).join('');
}

export function gymAmbito(c){
 const A=P.ambitiCorso(c),V=voci(c),Q=quesitiGrafico(c);
 const t=(Q.length?`<button class="mode tile" data-mode="leggi"><span class="ti" aria-hidden="true">📊</span><b>Leggi il grafico</b><small>${Q.length} quesiti del test con un grafico</small></button>`:'')+
  (V.length?`<button class="mode tile" data-go="atlas"><span class="ti" aria-hidden="true">📐</span><b>Atlante dei grafici</b><small>${V.length} voci con formule e cursori, in ${esc(NOMI.atlante)}</small></button>`:'');
 $('panel').innerHTML=`<div class="gym"><div class="card ghead"><div class="ghero"><span class="gic" aria-hidden="true">🏋️</span><div><div class="kick">Palestra · ${esc(ambN(A))}</div><h2>Scegli una sfida</h2></div></div>
  <p class="mut">Qui niente corpo umano: il riquadro dei grafici mostra il grafico e le formule del gioco che stai facendo.</p></div>`+simGym(c)+ // v0.280.0
  (t?`<h3 class="gsec gc-quiz"><span class="tag">Quiz</span>Grafici e formule</h3><div class="tiles gc-quiz">${t}</div>`:'')+
  pkMaterie(c)+'</div>';
 // sulla lavagna la voce del giorno dell'atlante
 if(V.length){const v=V[oggi()%V.length];lavagna(vLav(v,{},'La formula del giorno · '+(AMBITI[v.ambito]?.n||''))+`<p class="mut small">Dall'atlante dei grafici: aprilo per muovere i cursori.</p>`);}
 else lavagna(null);
}

/* ---------- DexAtlante: atlante dei grafici e delle formule ---------- */
const SEL='dextera-grafici-voce';
let VALS={};
const selId=V=>{let id='';try{id=localStorage.getItem(SEL)||'';}catch(e){}return V.find(v=>v.id===id)?id:V[0]?.id;};
export function atlasGrafici(c,id){
 const V=voci(c),A=P.ambitiCorso(c);if(!V.length)return false;
 if(id){try{localStorage.setItem(SEL,id);}catch(e){}VALS={};}
 const cur=V.find(v=>v.id===(id||selId(V)));
 const temi=[];for(const v of V){const k=v.ambito+'|'+v.tema;let g=temi.find(x=>x.k===k);if(!g)temi.push(g={k,a:v.ambito,t:v.tema,L:[]});g.L.push(v);}
 const P0=cur.grafico.param||{},vals=paramVal(P0,VALS);
 const sl=Object.entries(P0).map(([k,p])=>`<label class="gpar"><span>${esc(p.n||k)} = <b data-gv="${esc(k)}">${(+vals[k].toFixed(4)).toLocaleString('it-IT')}</b></span>
  <input type="range" data-gp="${esc(k)}" min="${p.min}" max="${p.max}" step="${p.passo||(p.max-p.min)/100}" value="${vals[k]}" aria-label="${esc(p.n||k)}"></label>`).join('');
 $('panel').innerHTML=`<div class="atl gatl"><div class="kick">${esc(NOMI.atlante)} · grafici e formule</div><h2>Atlante di ${esc(A.map(a=>AMBITI[a]?AMBITI[a].n.toLowerCase():a).join(' e '))}</h2>
  <div class="gvoce tex" id="gvoce"><p class="lavk">${esc(AMBITI[cur.ambito]?.ic||'')} ${esc(cur.tema)}</p><h3>${esc(cur.n)}</h3>${paras(cur.testo)}
  ${(cur.formule||[]).map(f=>`<div class="texd">$$${f}$$</div>`).join('')}
  ${sl?`<div class="gpars">${sl}</div><p class="mut small">Muovi i cursori: il grafico cambia subito.</p>`:''}
  <div class="lfoot"><span class="vtag${cur.stato==='verificato'?' ok':''}">${cur.stato==='verificato'?'✔ Verificato':'da verificare'}</span></div></div>
  ${temi.map(g=>`<div class="gtema">${esc(AMBITI[g.a]?.ic||'')} ${esc(g.t)}</div><div class="gvl">${g.L.map(v=>`<button type="button" data-gvoce="${esc(v.id)}"${v.id===cur.id?' class="on" aria-current="true"':''}>${esc(v.n)}</button>`).join('')}</div>`).join('')}
  <p class="mut small">Testi e formule scritti dall'AI: da verificare su un libro o con un docente.</p></div>`;
 lavagna(vLav(cur,vals,(AMBITI[cur.ambito]?.n||'')+' · '+cur.tema));
 $('panel').querySelector('.gpars')?.addEventListener('input',e=>{const k=e.target.dataset.gp;if(!k)return;
  VALS[k]=+e.target.value;const v=paramVal(P0,VALS),b=$('lav').querySelector('.gfxbox');if(b)b.innerHTML=graficoSvg(cur.grafico,{vals:v});
  const o=$('panel').querySelector(`[data-gv="${CSS.escape(k)}"]`);if(o)o.textContent=(+v[k].toFixed(4)).toLocaleString('it-IT');});
 if(id)$('panel').scrollTop=0;
 return true;
}
// DexAtlante 3D di un corso senza anatomia e senza modelli: lo dice e rimanda ai grafici
export function lab3dVuoto(c){
 const A=P.ambitiCorso(c);lavagna(null);document.body.classList.add('pg');
 $('panel').innerHTML=`<div class="atl dxvuoto"><div class="kick">${esc(NOMI.atlante)} · 3D</div><h2>Nessun modello 3D, per ora</h2>
  <p>Per ${esc(ambN(A))} non ci sono ancora modelli 3D: arriveranno con i pacchetti del gestionale e si apriranno qui, nel Laboratorio.</p>
  <button class="btn wide" data-av3="2d">📐 Guarda grafici e formule</button></div>`;
}
