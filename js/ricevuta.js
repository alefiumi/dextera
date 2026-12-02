/* Ricevuta di pagamento in PDF (non fiscale), fatta nel browser senza librerie: una pagina A4 con i caratteri Helvetica del PDF
   (codifica WinAnsi: lettere accentate, «», €). La usano l'app (⚙️ Impostazioni → Iscrizioni e pagamenti) e il gestionale.
   r = ricevuta come la dà il server (dextera_ricevute): numero, data, importo_cent, metodo, riferimento, intestatario,
   codice_fiscale, descrizione, emittente {intestazione, indirizzo, codice, email, telefono, nota}, annullata_il, motivo. */
export const METODI={bonifico:'Bonifico',contanti:'Contanti',pos:'POS',carta:'Carta',online:'Online',altro:'Altro'};
export const euro=c=>'€ '+(Number(c||0)/100).toLocaleString('it-IT',{minimumFractionDigits:2,maximumFractionDigits:2});
const data=s=>{if(!s)return '';const d=new Date(String(s).length===10?s+'T12:00:00':s);return isNaN(d)?String(s):d.toLocaleDateString('it-IT',{day:'2-digit',month:'2-digit',year:'numeric'});};

// caratteri di Windows-1252 fuori da Latin-1
const W={'€':128,'‚':130,'ƒ':131,'„':132,'…':133,'†':134,'‡':135,'ˆ':136,'‰':137,'Š':138,'‹':139,'Œ':140,'Ž':142,'‘':145,'’':146,'“':147,'”':148,'•':149,'–':150,'—':151,'˜':152,'™':153,'š':154,'›':155,'œ':156,'ž':158,'Ÿ':159};
export function pdfStr(s){
 let o='';
 for(const ch of String(s??'').normalize('NFC')){
  let c=W[ch]??ch.codePointAt(0);
  if(c>255||(c<32&&c!==9))c=63; // ?
  if(c===40||c===41||c===92)o+='\\'+ch;
  else if(c<128)o+=String.fromCharCode(c);
  else o+='\\'+c.toString(8).padStart(3,'0');
 }
 return '('+o+')';
}
// a capo per larghezza (stima: Helvetica ≈ 0,5 em per carattere)
export function wrap(s,size,width){
 const max=Math.max(10,Math.floor(width/(size*0.5))),out=[];
 for(const par of String(s??'').split(/\n/)){
  let line='';
  for(const w of par.split(/\s+/).filter(Boolean)){
   if(!line)line=w;else if((line+' '+w).length<=max)line+=' '+w;else{out.push(line);line=w;}
   while(line.length>max){out.push(line.slice(0,max));line=line.slice(max);}
  }
  out.push(line);
 }
 return out;
}

export function ricevutaPdf(r){
 const e=r.emittente||{},ops=[];let y=790;
 const T=(x,yy,size,bold,s,rgb)=>ops.push(`BT ${rgb?rgb+' rg ':''}/${bold?'F2':'F1'} ${size} Tf ${x} ${+yy.toFixed(1)} Td ${pdfStr(s)} Tj ET${rgb?' 0 0 0 rg':''}`);
 const L=(yy)=>ops.push(`0.75 G 0.6 w 50 ${yy} m 545 ${yy} l S 0 G`);
 const para=(s,size,bold,x=50,w=495,gap=1.35)=>{for(const l of wrap(s,size,w)){T(x,y,size,bold,l);y-=size*gap;}};
 // emittente
 if(e.intestazione){para(e.intestazione,15,true);}
 for(const s of [e.indirizzo,e.codice?'C.F. / P. IVA '+e.codice:'',[e.email,e.telefono].filter(Boolean).join(' · ')].filter(Boolean))para(s,9.5,false);
 y-=6;L(y);y-=28;
 T(50,y,14,true,'Ricevuta di pagamento n. '+r.numero);T(420,y,10.5,false,'Data: '+data(r.data));y-=34;
 const row=(k,v,bold)=>{if(v==null||v==='')return;T(50,y,10.5,true,k);const ls=wrap(v,bold?13:10.5,365);ls.forEach((l,i)=>{T(180,y,bold?13:10.5,!!bold,l);if(i<ls.length-1)y-=15;});y-=bold?24:19;};
 row('Ricevuto da',r.intestatario);
 row('Codice fiscale',r.codice_fiscale);
 row('Causale',r.descrizione);
 row('Importo',euro(r.importo_cent),true);
 row('Metodo',METODI[r.metodo]||r.metodo);
 row('Riferimento',r.riferimento);
 if(r.annullata_il){y-=6;T(50,y,15,true,'ANNULLATA il '+data(r.annullata_il),'0.75 0 0');y-=18;if(r.motivo)para('Motivo: '+r.motivo,10,false);}
 y-=10;L(y);y-=18;
 para(e.nota||'Ricevuta non fiscale.',8.5,false);
 T(50,40,7.5,false,'Documento generato da Dextera il '+data(new Date().toISOString())+'.');
 const content=ops.join('\n');
 return pdfDoc(content,'Ricevuta '+r.numero,595,842);
}
// documento PDF di una pagina (w × h punti) con Helvetica (F1) e Helvetica-Bold (F2) e il contenuto già scritto
export function pdfDoc(content,title,w,h){
 const objs=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
  `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>`,
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
  `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
  `<< /Title ${pdfStr(title)} /Producer (Dextera) >>`];
 let pdf='%PDF-1.4\n';const off=[]; // tutto in ASCII (lettere accentate in ottale): lunghezza = byte, per la tabella xref
 objs.forEach((o,i)=>{off.push(pdf.length);pdf+=`${i+1} 0 obj\n${o}\nendobj\n`;});
 const x=pdf.length;
 pdf+=`xref\n0 ${objs.length+1}\n0000000000 65535 f \n${off.map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<< /Size ${objs.length+1} /Root 1 0 R /Info 7 0 R >>\nstartxref\n${x}\n%%EOF\n`;
 return new Blob([pdf],{type:'application/pdf'});
}
export function scarica(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;
 document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},4000);
}
export function scaricaRicevuta(r){scarica(ricevutaPdf(r),'ricevuta-'+r.numero+'.pdf');}
