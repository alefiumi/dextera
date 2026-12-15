// Ossa e regioni: gioco di prova del motore «Gioco HTML» di Dextera.
// Domande da DEXTERA.dati (manifesto del pacchetto); risposte all'app con DEXTERA.risposta(id, giusta), fine con DEXTERA.fine(punti, totale).
(function(){
  var D=window.DEXTERA&&DEXTERA.dati||{};
  var regioni=D.regioni||[],ossa=(D.ossa||[]).slice();
  var n=Math.min(D.domande||8,ossa.length);
  for(var i=ossa.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=ossa[i];ossa[i]=ossa[j];ossa[j]=t;}
  ossa=ossa.slice(0,n);
  var k=0,punti=0;
  var $=function(id){return document.getElementById(id);};
  function nomeDi(r){for(var i=0;i<regioni.length;i++)if(regioni[i].id===r)return regioni[i].nome;return r;}
  function mostra(){
    var o=ossa[k];
    $('n').textContent='Osso '+(k+1)+' di '+n;
    $('osso').textContent=o.nome;
    $('esito').textContent='';$('perche').textContent='';$('avanti').hidden=true;
    $('avanz').style.width=(k/n*100)+'%';
    var box=$('scelte');box.innerHTML='';
    regioni.forEach(function(r){
      var b=document.createElement('button');b.type='button';b.textContent=r.nome;
      b.addEventListener('click',function(){rispondi(b,r.id);});
      box.appendChild(b);
    });
  }
  function rispondi(b,r){
    var o=ossa[k],giusta=r===o.r;
    var bs=$('scelte').querySelectorAll('button');
    for(var i=0;i<bs.length;i++){bs[i].disabled=true;if(regioni[i].id===o.r)bs[i].classList.add('ok');}
    if(giusta){punti++;$('punti').textContent=punti;$('esito').textContent='Giusto!';}
    else{b.classList.add('ko');$('esito').textContent='No: '+o.nome+' → '+nomeDi(o.r)+'.';}
    $('perche').textContent=o.perche||'';
    if(window.DEXTERA)DEXTERA.risposta(o.id,giusta);
    // spiegazione da leggere con calma: si va avanti con «Avanti»
    var av=$('avanti');av.hidden=false;av.textContent=k+1<n?'Avanti':'Vedi il risultato';av.focus();
  }
  $('avanti').addEventListener('click',function(){k++;if(k<n)mostra();else fine();});
  function fine(){
    $('avanz').style.width='100%';
    $('gioco').hidden=true;$('fine').hidden=false;
    $('ris').textContent=punti+' su '+n;
    $('msg').textContent=punti===n?'Perfetto!':punti>=n/2?'Bene, ancora un giro?':'Riprova con «Rigioca».';
    if(window.DEXTERA)DEXTERA.fine(punti,n);
  }
  if(!regioni.length||!n){$('osso').textContent='Mancano i dati del gioco.';return;}
  mostra();
})();
