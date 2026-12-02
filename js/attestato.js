/* Attestato in PDF (A4 orizzontale), fatto nel browser senza librerie come la ricevuta: ente, titolo, nome, descrizione, ore, data,
   firmatario e in basso il QR con il link della pagina di verifica pubblica (verifica/?c=CODICE). La usano l'app (⚙️ Impostazioni →
   Documenti e attestati) e il gestionale. a = attestato come lo dà il server: codice, titolo, descrizione, ore, data, intestatario,
   emittente {intestazione, indirizzo, codice}, firmatario, firmatario_ruolo, revocato_il. */
import {pdfStr,wrap,pdfDoc,scarica} from './ricevuta.js';
import {qr} from './qr.js';

export const verificaUrl=c=>new URL('../verifica/?c='+encodeURIComponent(c),import.meta.url).href;
const data=s=>{if(!s)return '';const d=new Date(String(s).length===10?s+'T12:00:00':s);return isNaN(d)?String(s):d.toLocaleDateString('it-IT',{day:'2-digit',month:'2-digit',year:'numeric'});};
const ore=h=>{const n=Number(h);return n?(n%1?n.toLocaleString('it-IT',{maximumFractionDigits:1}):String(n)):'';};
// larghezza stimata del testo in Helvetica (per centrarlo)
const CW=c=>c===' '?278:/[il.,:;'’|!]/.test(c)?240:/[fjtrI()\-]/.test(c)?320:/[mwMW]/.test(c)?850:/[A-ZÀ-Ý]/.test(c)?690:/[0-9]/.test(c)?556:530;
const tw=(s,size,bold)=>[...String(s)].reduce((a,c)=>a+CW(c),0)*size/1000*(bold?1.06:1);

export function attestatoPdf(a){
 const W=842,H=595,e=a.emittente||{},ops=[];
 const T=(x,y,size,bold,s,rgb)=>ops.push(`BT ${rgb||'0.12 0.14 0.16'} rg /${bold?'F2':'F1'} ${size} Tf ${+x.toFixed(1)} ${+y.toFixed(1)} Td ${pdfStr(s)} Tj ET`);
 const C=(y,size,bold,s,rgb)=>T((W-tw(s,size,bold))/2,y,size,bold,s,rgb);
 const ACC='0.06 0.45 0.42';
 // cornice
 ops.push(`${ACC} RG 3 w 22 22 ${W-44} ${H-44} re S 0.75 w 32 32 ${W-64} ${H-64} re S 0 G`);
 let y=H-80;
 if(e.intestazione){C(y,17,true,e.intestazione);y-=16;}
 const sub=[e.indirizzo,e.codice?'C.F. / P. IVA '+e.codice:''].filter(Boolean).join(' · ');
 if(sub){C(y,9,false,sub,'0.35 0.37 0.4');y-=10;}
 y=H-170;C(y,36,true,'ATTESTATO',ACC);y-=38;
 for(const l of wrap(a.titolo,15,640)){C(y,15,true,l);y-=20;}
 y-=14;C(y,12,false,'si attesta che');y-=40;
 const nm=String(a.intestatario||''),ns=tw(nm,28,true)>700?20:28;C(y,ns,true,nm);y-=32;
 const righe=[...(a.descrizione?wrap(a.descrizione,11,620):[]),...(a.ore?['Durata: '+ore(a.ore)+' ore']:[])];
 for(const l of righe.slice(0,6)){C(y,11,false,l);y-=15;}
 // in basso: QR e codice a sinistra, data al centro, firma a destra
 const url=verificaUrl(a.codice),m=qr(url),n=m.length,S=92,u=S/n,X0=60,Y0=62;
 ops.push('0 0 0 rg');
 for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(m[r][c])ops.push(`${+(X0+c*u).toFixed(2)} ${+(Y0+(n-1-r)*u).toFixed(2)} ${+u.toFixed(2)} ${+u.toFixed(2)} re`);
 ops.push('f');
 T(X0+S+12,Y0+60,8.5,true,'Verifica l\'attestato');
 T(X0+S+12,Y0+47,8.5,false,'Codice '+a.codice);
 for(const [i,l] of wrap(url.replace(/^https:\/\//,''),7.5,190).entries())T(X0+S+12,Y0+33-i*10,7.5,false,l,'0.35 0.37 0.4');
 C(Y0+40,11,false,'Data: '+data(a.data));
 if(a.firmatario||a.firmatario_ruolo){
  const fx=W-260;ops.push(`0.4 G 0.6 w ${fx} ${Y0+52} m ${fx+190} ${Y0+52} l S 0 G`);
  if(a.firmatario)T(fx+(190-tw(a.firmatario,11,true))/2,Y0+36,11,true,a.firmatario);
  if(a.firmatario_ruolo)T(fx+(190-tw(a.firmatario_ruolo,9,false))/2,Y0+22,9,false,a.firmatario_ruolo,'0.35 0.37 0.4');
 }
 if(a.revocato_il){T(W-250,H-70,16,true,'REVOCATO il '+data(a.revocato_il),'0.75 0 0');}
 return pdfDoc(ops.join('\n'),'Attestato '+a.codice,W,H);
}
export function scaricaAttestato(a){scarica(attestatoPdf(a),'attestato-'+a.codice+'.pdf');}
