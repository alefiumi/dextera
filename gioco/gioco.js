/* Pagina dei giochi HTML dei pacchetti (v0.163.0; docs/pacchetti.md, «Giochi HTML»).
   Due livelli:
   - questa pagina (gioco/index.html) è dell'app: stessa origine, la serve il service worker anche offline, ma qui gira solo questo codice;
     la sua CSP (nel <meta>) non permette nessuna rete, né moduli, finestre o altre pagine.
   - il gioco gira in un iframe interno sandbox="allow-scripts" (origine opaca: niente account, salvataggi, cookie, pagina dell'app né
     questa pagina) scritto con srcdoc, che eredita la stessa CSP: script e stili del gioco sì, rete no.
   L'app manda un solo messaggio {dx:'avvia', entry, files:{percorso:{type, buf}}, dati, titolo}; questa pagina lo passa al gioco, che fa
   di ogni file un indirizzo blob:, sostituisce nei file .html e .css i riferimenti relativi (src, href, poster, url(…)) e scrive l'HTML.
   Il gioco parla solo con window.DEXTERA: risposta(id, giusta), fine(punti, totale); file(percorso), dati, titolo. Questa pagina passa
   all'app solo quei messaggi, con i valori controllati; se il gioco prova ad andare su un'altra pagina, lo chiude. */
(()=>{
 const APP=window.parent;if(!APP||APP===window)return;
 const toApp=m=>APP.postMessage({dx1:1,...m},location.origin);
 // codice di avvio dentro il gioco (in linea nel srcdoc: la CSP lo permette; la pagina del gioco è vuota fino al messaggio)
 const BOOT=`(()=>{const P=parent;let ok=false;const send=m=>P.postMessage(m,'*');
 const risolvi=(base,ref)=>{if(!ref||/^[a-z][a-z0-9+.-]*:|^\\/\\/|^#|^\\//i.test(ref))return null;
  const parti=(base.includes('/')?base.slice(0,base.lastIndexOf('/')+1):'').split('/').filter(Boolean);
  for(const x of ref.split(/[?#]/)[0].split('/')){if(x==='..')parti.pop();else if(x&&x!=='.')parti.push(x);}return parti.join('/');};
 function avvia(d){const files=d.files||{},url={},dec=b=>new TextDecoder().decode(b);
  for(const [p,f] of Object.entries(files))if(!/\\.(css|html?)$/.test(p))url[p]=URL.createObjectURL(new Blob([f.buf],{type:f.type}));
  const cssFix=(base,s)=>s.replace(/url\\(\\s*(['"]?)([^'")]+)\\1\\s*\\)/g,(m,q,r)=>{const k=risolvi(base,r.trim());return k&&url[k]?'url("'+url[k]+'")':m;});
  for(const [p,f] of Object.entries(files))if(/\\.css$/.test(p))url[p]=URL.createObjectURL(new Blob([cssFix(p,dec(f.buf))],{type:'text/css'}));
  const htmlFix=(base,s)=>cssFix(base,s.replace(/\\b(src|href|poster)\\s*=\\s*(["'])([^"']*)\\2/gi,(m,a,q,r)=>{const k=risolvi(base,r.trim());return k&&url[k]?a+'='+q+url[k]+q:m;}));
  const entry=d.entry;if(!files[entry]){send({dx:'errore',testo:'file iniziale mancante'});return;}
  const api=Object.freeze({file:p=>url[risolvi(entry,String(p))]||null,
   risposta:(id,giusta)=>send({dx:'risposta',id:String(id),giusta:giusta===true}),
   fine:(punti,totale)=>send({dx:'fine',punti:Number(punti),totale:Number(totale)}),
   dati:d.dati==null?null:JSON.parse(JSON.stringify(d.dati)),titolo:String(d.titolo||'')});
  Object.defineProperty(window,'DEXTERA',{value:api,writable:false,configurable:false});
  const html=htmlFix(entry,dec(files[entry].buf));document.open();document.write(html);document.close();}
 addEventListener('message',e=>{if(e.source!==P||ok)return;const d=e.data;if(!d||d.dx!=='avvia')return;ok=true;
  try{avvia(d);}catch(err){send({dx:'errore',testo:String(err&&err.message||err).slice(0,200)});}});
 send({dx:'pronto'});})();`;
 let G=null,avvio=null,pronto=false,loads=0,chiuso=false;
 const chiudi=testo=>{if(chiuso)return;chiuso=true;if(G)G.remove();toApp({dx:'errore',testo});};
 const passa=d=>G.contentWindow.postMessage({dx:'avvia',entry:d.entry,files:d.files,dati:d.dati,titolo:d.titolo},'*');
 addEventListener('message',e=>{
  // dall'app: l'unico messaggio è l'avvio
  if(e.source===APP&&e.origin===location.origin){const d=e.data;
   if(d&&d.dx1===1&&d.dx==='avvia'&&!avvio){avvio=d;if(pronto)passa(d);}
   return;}
  // dal gioco: solo questi messaggi, con valori controllati
  if(!G||e.source!==G.contentWindow||chiuso)return;const d=e.data;if(!d||typeof d!=='object')return;
  if(d.dx==='pronto'&&!pronto){pronto=true;if(avvio)passa(avvio);}
  else if(d.dx==='risposta'&&typeof d.id==='string'&&/^[a-z0-9][a-z0-9-]{0,39}$/.test(d.id))toApp({dx:'risposta',id:d.id,giusta:d.giusta===true});
  else if(d.dx==='fine'&&Number.isInteger(d.punti)&&Number.isInteger(d.totale)&&d.totale>0&&d.totale<=100&&d.punti>=0&&d.punti<=d.totale)toApp({dx:'fine',punti:d.punti,totale:d.totale});
  else if(d.dx==='errore')toApp({dx:'errore',testo:String(d.testo||'').slice(0,200)});
 });
 G=document.createElement('iframe');
 G.setAttribute('sandbox','allow-scripts');G.setAttribute('title','Gioco');G.setAttribute('referrerpolicy','no-referrer');
 G.className='gioco';
 // il primo caricamento è la pagina con l'avvio; il gioco la riscrive con document.write; un caricamento in più vuol dire che il
 // gioco è andato su un'altra pagina: si chiude
 G.addEventListener('load',()=>{loads++;if(loads>2)chiudi('Il gioco ha provato ad aprire un\'altra pagina: chiuso.');});
 G.srcdoc='<!DOCTYPE html><meta charset="utf-8"><script>'+BOOT+'<\/script>';
 document.body.appendChild(G);
 toApp({dx:'pronto'});
})();
