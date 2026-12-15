/* Marchio dell'ente (v0.177.0, enti rilascio 2, scelta dell'autore «completo», docs/universo.md). Per i membri di un ente con il marchio (e per chi
   apre il suo link d'ingresso o il suo dominio) l'app prende nome, logo e colore dell'ente: schermata d'avvio, intestazione, titolo della
   pagina, pulsanti e colore principale, riquadro «Cosa studi?» dell'Universo. Dextera resta solo come «con Dextera».
   Script classico caricato in testa a index.html (come tema.js): applica subito il marchio salvato in «dextera-marchio», prima di disegnare,
   così la schermata d'avvio non mostra Dextera per un attimo. enti.js sceglie il marchio e chiama window.dexMarchio(m | null).
   m = {nome, ente, logo (data:image/…), logo_scuro (negativo per il tema scuro, v0.178.0), colore (#rrggbb),
   colore_scuro (#rrggbb, colore nel tema scuro scelto dall'ente, v0.179.0; senza, il colore schiarito), logo_scala e logo_scuro_scala
   (40–100, «Dimensione nel riquadro» del gestionale, v0.180.0: il logo si ridisegna più piccolo dentro la stessa tela, con un margine
   trasparente; il risultato resta in «dextera-marchio-rid» così la schermata d'avvio lo ha subito)}.
   Logo: nell'intestazione il normale nel tema chiaro e il negativo nel tema scuro (classi ml/ms, regole in css/style.css); nella schermata
   d'avvio (sempre scura) il negativo senza riquadro, altrimenti il normale su un riquadro bianco. v0.185.0: se l'ente ha scelto nel gestionale
   le immagini della schermata d'accesso (accesso in positivo, accesso_scuro in negativo, accesso_usa), lì si usano quelle, anche larghe. */
/* App installata dal dominio di un ente (v0.183.0, 15/12/2026, scelta dell'autore): nome, icona e favicon dell'ente. Il browser li prende dal
   manifest e dai link in testa alla pagina. v0.184.0: si scelgono nel gestionale (scheda dell'ente, «📱 App installata», file SQL
   20270114090000_dextera_enti_app.sql) e li dà la Edge Function dextera-manifest (FN: manifest con start_url e scope https://<dominio>/,
   icone lette dal database). Si usa la funzione solo se il marchio salvato dice che l'ente ha un'icona (app_icona, dal file SQL): così l'app
   funziona prima e dopo il file SQL e la funzione. v0.186.2: tolti i file fissi di enti/edu.aba2020.it/ (DOMINI), l'icona è nel gestionale.
   Solo sui domini degli enti: su github.io e in locale i link restano quelli di Dextera. */
(function(){
 var FN='https://zxtamxgmvtgvpgngecyz.supabase.co/functions/v1/dextera-manifest';
 var h=location.hostname.toLowerCase();
 if(/(^|\.)github\.io$/.test(h)||h==='localhost'||h==='127.0.0.1'||h==='[::1]'||!/\./.test(h))return;
 function set(sel,attr,val){var el=document.querySelector(sel);if(el&&el.getAttribute(attr)!==val)el.setAttribute(attr,val);}
 function link(m){
  if(m&&m.app_icona){var q=FN+'?d='+encodeURIComponent(h);
   set('link[rel="manifest"]','href',q);set('link[rel="icon"]','href',q+'&f=favicon');set('link[rel="apple-touch-icon"]','href',q+'&f=icona');
   set('meta[name="apple-mobile-web-app-title"]','content',(m.breve||m.nome).slice(0,15));}
 }
 window.dexAppLink=link;
 var st=null;try{st=JSON.parse(localStorage.getItem('dextera-marchio')||'null');}catch(e){}
 link(st);
 // v0.186.0: alla prima apertura dal dominio di un ente il marchio non si sa ancora (lo dice il server): niente Dextera nel caricamento
 // (classe dexattesa, regole in css/style.css), finché dexMarchio non riceve la risposta; se non arriva (senza rete) dopo 8 s torna normale
 if(!st&&!/(^|\.)localhost$|\.test$/.test(h)){var R=document.documentElement;R.classList.add('dexattesa');
  setTimeout(function(){R.classList.remove('dexattesa');},8000);}
})();
(function(){
 var K='dextera-marchio',HEX=/^#[0-9a-f]{6}$/i,IMG=/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+\/=]+$/,orig=null,cur=null,T0=document.title;
 function rgb(h){return [1,3,5].map(function(i){return parseInt(h.substr(i,2),16);});}
 function hex(a){return '#'+a.map(function(v){return ('0'+Math.round(Math.max(0,Math.min(255,v))).toString(16)).slice(-2);}).join('');}
 function mix(h,t,w){var a=rgb(h),b=rgb(t);return hex(a.map(function(v,i){return v+(b[i]-v)*w;}));}
 function lum(h){var c=rgb(h).map(function(v){v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);});return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2];}
 // bianco o nero sopra il colore: quello con il contrasto più alto
 function on(h){var L=lum(h);return (L+0.05)/0.05>1.05/(L+0.05)?'#111111':'#ffffff';}
 // colore principale leggibile sullo sfondo chiaro (non troppo chiaro) e su quello scuro (non troppo scuro)
 function css(c,cs){
  var l=c,d=cs||c,i;
  for(i=0;i<6&&lum(l)>0.45;i++)l=mix(l,'#000000',0.18);
  if(!cs)for(i=0;i<6&&lum(d)<0.22;i++)d=mix(d,'#ffffff',0.22);
  // --acc-t: i testi che in Dextera hanno il colore principale restano del colore del testo (richiesta dell'autore: niente scritte blu o celesti)
  return ':root{--acc:'+l+';--on-acc:'+on(l)+';--on-m:'+on(l)+';--acc-t:var(--ink)}'+
   '@media(prefers-color-scheme:dark){:root:not([data-theme=light]){--acc:'+d+';--on-acc:'+on(d)+';--on-m:'+on(d)+'}}'+
   ':root[data-theme=dark]{--acc:'+d+';--on-acc:'+on(d)+';--on-m:'+on(d)+'}';
 }
 var RK='dextera-marchio-rid',RID=null;
 function sc(x){return typeof x==='number'&&x>=40&&x<100?Math.round(x):100;}
 // logo ridotto al s% (copia in memoria e in localStorage); finché non è pronto, il logo intero
 function rid(u,s){
  s=sc(s);if(!u||s>=100)return u;
  if(!RID){try{RID=JSON.parse(localStorage.getItem(RK)||'{}')||{};}catch(e){RID={};}}
  var k=s+':'+u.length+':'+u.slice(-48);if(RID[k])return RID[k];
  if(RID['@'+k])return u;RID['@'+k]=1;
  var img=new Image();img.onload=function(){try{var w=img.naturalWidth,h=img.naturalHeight,c=document.createElement('canvas'),f=s/100;c.width=w;c.height=h;
   c.getContext('2d').drawImage(img,(w-w*f)/2,(h-h*f)/2,w*f,h*f);var o={};o[k]=c.toDataURL('image/png');
   RID[k]=o[k];var keep={},n=0,ks=Object.keys(RID).filter(function(x){return x.charAt(0)!=='@';}).reverse();
   ks.forEach(function(x){if(n<4){keep[x]=RID[x];n++;}});
   try{localStorage.setItem(RK,JSON.stringify(keep));}catch(e){}
   if(cur)dom(cur);}catch(e){}};img.src=u;return u;
 }
 function valido(m){return m&&typeof m==='object'&&typeof m.nome==='string'&&m.nome.length>0&&m.nome.length<=60
  &&(!m.logo||IMG.test(m.logo))&&(!m.logo_scuro||IMG.test(m.logo_scuro))&&(!m.colore||HEX.test(m.colore))&&(!m.colore_scuro||HEX.test(m.colore_scuro))&&(m.logo_scala==null||typeof m.logo_scala==='number')&&(m.logo_scuro_scala==null||typeof m.logo_scuro_scala==='number')
  &&(m.breve==null||(typeof m.breve==='string'&&m.breve.length<=15))&&(!m.accesso||IMG.test(m.accesso))&&(!m.accesso_scuro||IMG.test(m.accesso_scuro));}
 function style(m){
  var s=document.getElementById('dex-marchio');
  if(!m||!m.colore){if(s)s.remove();return;}
  if(!s){s=document.createElement('style');s.id='dex-marchio';document.head.appendChild(s);}
  s.textContent=css(m.colore.toLowerCase(),m.colore_scuro?m.colore_scuro.toLowerCase():null);
 }
 function dom(m){
  var g=document.querySelector('#gate .gbox'),gt=g&&g.querySelector('.gt'),tag=g&&g.querySelector('.gtag'),svg=g&&g.querySelector('svg.glogo'),
   b=document.getElementById('mbrand');
  if(!orig)orig={title:T0,gt:gt?gt.textContent:'',tag:tag?tag.textContent:''};
  if(gt)gt.textContent=m?m.nome:orig.gt;
  // «Nascondi con Dextera» (v0.184.0, senza_dextera): resta solo il nome dell'ente, se è diverso da quello dell'app
  var en_=m&&m.ente&&m.ente!==m.nome?m.ente:'';
  if(tag)tag.textContent=m?(m.senza_dextera?en_:(en_?en_+' · ':'')+'con Dextera'):orig.tag;
  var im=g&&g.querySelector('img.glogo');
  var lo=m&&rid(m.logo,m.logo_scala),ls=m&&rid(m.logo_scuro,m.logo_scuro_scala),gl=m&&(ls||lo),gneg=!!(m&&m.logo_scuro),gacc=false;
  // immagine della schermata d'accesso scelta nel gestionale (v0.185.0): positivo su riquadro bianco, negativo sul cielo; accesso_usa dice quale
  if(m&&(m.accesso||m.accesso_scuro)){gl=m.accesso_usa==='positivo'?(m.accesso||m.accesso_scuro):(m.accesso_scuro||m.accesso);gneg=gl===m.accesso_scuro;gacc=true;}
  if(gl){if(!im&&svg){im=document.createElement('img');im.alt='';im.width=88;im.height=88;svg.after(im);}if(im){im.className='glogo gente'+(gneg?' neg':'')+(gacc?' gacc':'');if(im.src!==gl)im.src=gl;}if(svg)svg.style.display='none';}
  else{if(im)im.remove();if(svg)svg.style.display='';}
  if(g)g.classList.toggle('marchio',!!m);
  if(b){
   b.hidden=!m;b.title=m?m.nome:'';
   b.innerHTML='';
   if(m){if(m.logo||m.logo_scuro){
     var L=[[lo||ls,'ml'],[ls||lo,ls?'ms':'ms bianco']];
     L.forEach(function(x){var i=document.createElement('img');i.src=x[0];i.alt=m.nome;i.className=x[1];b.appendChild(i);});}else{var s=document.createElement('b');s.textContent=m.nome;b.appendChild(s);}}
  }
  document.title=m?m.nome+(m.senza_dextera?'':' – con Dextera'):orig.title;
  document.documentElement.classList.toggle('marchio',!!m);
  // «Nascondi Dextera nel caricamento e nell'accesso» (v0.186.0, avvio_neutro): niente pianeta di Dextera ed elenco dei punti (la versione resta)
  document.documentElement.classList.toggle('dexneutro',!!(m&&m.avvio_neutro));
  if(m)document.documentElement.classList.remove('dexattesa');
  document.documentElement.classList.remove('dexpre');
 }
 function applica(m){
  m=valido(m)?m:null;cur=m;style(m);
  // v0.186.2: le classi su <html> subito, in testa alla pagina (prima si mettevano a DOMContentLoaded e il telefono faceva in tempo a mostrare
  // per un attimo pianeta, nome e frase di Dextera); dexpre nasconde logo, nome e frase finché dom() non mette quelli dell'ente
  var R=document.documentElement;R.classList.toggle('marchio',!!m);R.classList.toggle('dexneutro',!!(m&&m.avvio_neutro));
  if(m&&document.readyState==='loading'){R.classList.add('dexpre');document.title=m.nome+(m.senza_dextera?'':' – con Dextera');}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){dom(cur);},{once:true});else dom(m);
 }
 window.dexMarchio=function(m){
  document.documentElement.classList.remove('dexattesa'); // risposta del server arrivata (anche «nessun ente»)
  m=valido(m)?{nome:m.nome,ente:m.ente||'',logo:m.logo||null,logo_scuro:m.logo_scuro||null,colore:m.colore||null,colore_scuro:m.colore_scuro||null,
   logo_scala:sc(m.logo_scala),logo_scuro_scala:sc(m.logo_scuro_scala),breve:m.breve||null,senza_dextera:m.senza_dextera===true,app_icona:m.app_icona===true,
   accesso:m.accesso||null,accesso_scuro:m.accesso_scuro||null,accesso_usa:m.accesso_usa==='positivo'||m.accesso_usa==='negativo'?m.accesso_usa:null,avvio_neutro:m.avvio_neutro===true}:null;
  if(JSON.stringify(m)===JSON.stringify(cur))return;
  try{if(m)localStorage.setItem(K,JSON.stringify(m));else localStorage.removeItem(K);}catch(e){}
  applica(m);
  if(window.dexAppLink)window.dexAppLink(m);
 };
 window.dexMarchioAttivo=function(){return cur;};
 try{applica(JSON.parse(localStorage.getItem(K)||'null'));}catch(e){}
})();
