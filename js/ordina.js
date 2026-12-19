/* «Metti in fila» (motore «ordina», v0.267.0; giochi del percorso LUISS, fase 5, docs/giochi-luiss/piano.md).
   Senza DOM e senza import: lo usano il gioco (js/giochi.js), il validatore (js/pacchetto.js), il gestionale e le prove
   (node --test docs/giochi-luiss/ordina.test.mjs). Gli indizi lo studente li legge come testo; i «vincoli» sono gli stessi indizi in forma che
   il codice capisce, così si controlla che la fila scritta li rispetti e che sia l'unica possibile.
   Un vincolo: {t, a, b?, n?}; a e b sono posizioni in «elementi» (la fila giusta, contata da 0), n un numero. Tipi:
   prima (a sta prima di b, non per forza subito), subito (a subito prima di b), vicini, non_vicini, posto (a al posto n, da 1),
   non_posto, distanza (fra a e b ci sono esattamente n posti, in qualunque ordine), non_estremi (a non è né primo né ultimo). */
export const VINCOLI={
 prima:{n:'sta prima di',b:true},
 subito:{n:'sta subito prima di',b:true},
 vicini:{n:'è vicino a',b:true},
 non_vicini:{n:'non è vicino a',b:true},
 posto:{n:'è al posto',num:true},
 non_posto:{n:'non è al posto',num:true},
 distanza:{n:'ha fra sé e',b:true,num:true},
 non_estremi:{n:'non è né primo né ultimo'}
};
export const MAX_EL=8;

// testo leggibile di un vincolo (per il gestionale)
export function vincoloTxt(v,el){
 const A=el[v.a]??'?',B=el[v.b]??'?',D=VINCOLI[v.t];if(!D)return '?';
 if(v.t==='distanza')return `fra ${A} e ${B} ci sono ${v.n} ${v.n===1?'posto':'posti'}`;
 if(v.t==='posto'||v.t==='non_posto')return `${A} ${D.n} ${v.n}`;
 return D.b?`${A} ${D.n} ${B}`:`${A} ${D.n}`;
}
// pos[i] = posto (da 0) dell'elemento i nella fila provata
export function rispetta(pos,v,n){
 const a=pos[v.a],b=pos[v.b];
 switch(v.t){
  case 'prima':return a<b;
  case 'subito':return b===a+1;
  case 'vicini':return Math.abs(a-b)===1;
  case 'non_vicini':return Math.abs(a-b)!==1;
  case 'posto':return a===v.n-1;
  case 'non_posto':return a!==v.n-1;
  case 'distanza':return Math.abs(a-b)===v.n+1;
  case 'non_estremi':return a!==0&&a!==n-1;
 }
 return false;
}
// quante file rispettano tutti i vincoli (si ferma a «max»); con la prima trovata
export function soluzioni(n,V,max=2){
 const pos=new Array(n),usato=new Array(n).fill(false),trovate=[];
 const ok=()=>V.every(v=>rispetta(pos,v,n));
 (function giro(i){
  if(trovate.length>=max)return;
  if(i===n){if(ok())trovate.push(pos.slice());return;}
  for(let p=0;p<n;p++)if(!usato[p]){usato[p]=true;pos[i]=p;giro(i+1);usato[p]=false;if(trovate.length>=max)return;}
 })(0);
 return trovate;
}
// errori del vincolo (forma), [] se va bene
export function vincoloErr(v,n){
 const E=[];if(!v||typeof v!=='object'){E.push('non è un oggetto');return E;}
 const D=VINCOLI[v.t];if(!D){E.push('«t» è uno di '+Object.keys(VINCOLI).join(', '));return E;}
 const idx=x=>Number.isInteger(x)&&x>=0&&x<n;
 if(!idx(v.a))E.push('«a» è un elemento (da 0 a '+(n-1)+')');
 if(D.b){if(!idx(v.b))E.push('«b» è un elemento (da 0 a '+(n-1)+')');else if(v.b===v.a)E.push('«a» e «b» sono lo stesso elemento');}
 if(D.num){const lo=v.t==='distanza'?0:1,hi=v.t==='distanza'?n-2:n;if(!Number.isInteger(v.n)||v.n<lo||v.n>hi)E.push(`«n» da ${lo} a ${hi}`);}
 return E;
}
// controllo completo: la fila scritta (posto i = elemento i) rispetta i vincoli ed è l'unica
export function controlla(n,V){
 const id=[...Array(n).keys()],rotti=V.map((v,i)=>rispetta(id,v,n)?-1:i).filter(i=>i>=0);
 if(rotti.length)return {ok:false,rotti,uniche:null};
 const S=soluzioni(n,V,2);
 return {ok:S.length===1,rotti:[],uniche:S.length,altra:S.find(p=>p.some((x,i)=>x!==i))||null};
}
// ordine di partenza mescolato, mai già giusto (con 2+ elementi)
export function mescolaFila(n,rnd=Math.random){
 const I=[...Array(n).keys()];
 for(let t=0;t<50;t++){for(let i=n-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[I[i],I[j]]=[I[j],I[i]];}if(n<2||I.some((x,i)=>x!==i))return I;}
 return I.reverse();
}
