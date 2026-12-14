/* Formule scritte bene con KaTeX (vendor/katex, licenza MIT), solo nei testi dei pacchetti (docs/pacchetti.md, «Formule»).
   Nei testi: $…$ formula nel testo, $$…$$ formula su una riga a sé, \$ per scrivere il simbolo del dollaro. Valgono solo dentro un elemento
   con la classe «tex» (le schermate dei pacchetti): nei contenuti dell'app «M$» o «$» restano testo. KaTeX si carica la prima volta che
   serve (script e foglio di stile), poi un osservatore trasforma da solo ogni testo nuovo dentro .tex. Formula sbagliata: resta il testo
   in rosso (throwOnError false), non si rompe la pagina. */
const BASE=new URL('../vendor/katex/',import.meta.url).href;
let loading=null;
function katex(){
 if(window.katex)return Promise.resolve(window.katex);
 if(!loading)loading=new Promise((ok,ko)=>{
  const l=document.createElement('link');l.rel='stylesheet';l.href=BASE+'katex.min.css';document.head.appendChild(l);
  const s=document.createElement('script');s.src=BASE+'katex.min.js';s.onload=()=>ok(window.katex);s.onerror=()=>{loading=null;ko(new Error('KaTeX non caricato'));};
  document.head.appendChild(s);});
 return loading;
}
const RE=/\$\$([^$]+?)\$\$|\$([^$\n]+?)\$/g,ESC='\u0001';
const hasTex=t=>/\$[^$\n]+\$|\\\$/.test(t);
// testi con formule dentro root (o root stesso) che sta in un .tex
function nodes(root){
 const out=[],w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:n=>{
  const p=n.parentElement;if(!p||!p.closest('.tex')||p.closest('.katex,script,style,textarea,input,svg'))return NodeFilter.FILTER_REJECT;
  return hasTex(n.data)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT;}});
 for(let n;(n=w.nextNode());)out.push(n);
 return out;
}
export async function texify(root=document.body){
 const ns=nodes(root);if(!ns.length)return;
 let K;try{K=await katex();}catch(e){return;}
 for(const n of ns){
  if(!n.isConnected)continue;
  const src=n.data.replace(/\\\$/g,ESC);RE.lastIndex=0;
  if(!RE.test(src)&&src===n.data)continue;RE.lastIndex=0;
  const frag=document.createDocumentFragment();let i=0,m;
  const txt=t=>frag.appendChild(document.createTextNode(t.split(ESC).join('$')));
  while((m=RE.exec(src))){
   if(m.index>i)txt(src.slice(i,m.index));
   const disp=m[1]!=null,sp=document.createElement('span');sp.className=disp?'texd':'texi';
   try{sp.innerHTML=K.renderToString((disp?m[1]:m[2]).split(ESC).join('\\$'),{throwOnError:false,displayMode:disp,output:'htmlAndMathml',strict:false,trust:false,maxSize:20,maxExpand:500});}
   catch(e){sp.textContent=m[0];}
   frag.appendChild(sp);i=m.index+m[0].length;
  }
  if(i<src.length)txt(src.slice(i));
  n.replaceWith(frag);
 }
}
// osservatore: ogni testo nuovo dentro un .tex passa da texify (schermate ridisegnate con innerHTML)
let obs=null,queued=false;
export function startFormule(){
 if(obs||typeof MutationObserver==='undefined')return;
 obs=new MutationObserver(()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;texify(document.body);});});
 obs.observe(document.body,{childList:true,subtree:true,characterData:true});
 texify(document.body);
}
