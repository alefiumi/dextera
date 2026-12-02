/* Codice QR senza librerie (modo byte, correzione M, versioni 1–10: fino a 213 byte). qr(testo) → matrice di booleani (true = nero),
   senza il margine bianco. Lo usano gli attestati in PDF (js/attestato.js) per il link di verifica. Algoritmo dello standard
   ISO/IEC 18004 (come la libreria di Nayuki): blocchi Reed-Solomon, disposizione a zig-zag, maschera con la penalità più bassa. */
const ECC=[0,10,16,26,18,24,16,18,22,22,26],BLK=[0,1,1,1,2,2,4,4,4,5,5]; // codici di correzione per blocco e numero di blocchi (livello M)
const raw=v=>{let r=(16*v+128)*v+64;if(v>=2){const n=Math.floor(v/7)+2;r-=(25*n-10)*n-55;if(v>=7)r-=36;}return r;};
const mul=(x,y)=>{let z=0;for(let i=7;i>=0;i--){z=(z<<1)^((z>>>7)*0x11D);z^=((y>>>i)&1)*x;}return z;};
function divisor(d){const r=new Array(d).fill(0);r[d-1]=1;let root=1;for(let i=0;i<d;i++){for(let j=0;j<d;j++){r[j]=mul(r[j],root);if(j+1<d)r[j]^=r[j+1];}root=mul(root,2);}return r;}
function remainder(data,div){const r=div.map(()=>0);for(const b of data){const f=b^r.shift();r.push(0);div.forEach((c,i)=>{r[i]^=mul(c,f);});}return r;}
function alignPos(v,size){if(v===1)return [];const n=Math.floor(v/7)+2,step=Math.ceil((v*4+4)/(n*2-2))*2,out=[6];for(let p=size-7;out.length<n;p-=step)out.splice(1,0,p);return out;}
const MASKS=[(x,y)=>(x+y)%2===0,(x,y)=>y%2===0,x=>x%3===0,(x,y)=>(x+y)%3===0,(x,y)=>(Math.floor(x/3)+Math.floor(y/2))%2===0,
 (x,y)=>x*y%2+x*y%3===0,(x,y)=>(x*y%2+x*y%3)%2===0,(x,y)=>((x+y)%2+x*y%3)%2===0];

export function qr(text){
 const bytes=[...new TextEncoder().encode(String(text))];
 let v=1;for(;v<=10;v++){const cap=Math.floor(raw(v)/8)-ECC[v]*BLK[v];if(4+(v<10?8:16)+bytes.length*8<=cap*8)break;}
 if(v>10)throw new Error('testo troppo lungo per il QR');
 const size=v*4+17,cap=Math.floor(raw(v)/8)-ECC[v]*BLK[v];
 // dati: modo byte, lunghezza, byte, terminatore, riempimento
 const bits=[];const put=(val,n)=>{for(let i=n-1;i>=0;i--)bits.push((val>>>i)&1);};
 put(4,4);put(bytes.length,v<10?8:16);bytes.forEach(b=>put(b,8));
 put(0,Math.min(4,cap*8-bits.length));while(bits.length%8)bits.push(0);
 for(let p=0xEC;bits.length<cap*8;p^=0xEC^0x11)put(p,8);
 const data=[];for(let i=0;i<bits.length;i+=8)data.push(parseInt(bits.slice(i,i+8).join(''),2));
 // blocchi con la correzione, intercalati
 const nb=BLK[v],el=ECC[v],tot=Math.floor(raw(v)/8),nshort=nb-tot%nb,slen=Math.floor(tot/nb),div=divisor(el),blocks=[];
 for(let i=0,k=0;i<nb;i++){const dl=slen-el+(i<nshort?0:1),d=data.slice(k,k+dl);k+=dl;const e=remainder(d,div);if(i<nshort)d.push(0);blocks.push(d.concat(e));}
 const cw=[];for(let i=0;i<blocks[0].length;i++)blocks.forEach((b,j)=>{if(i!==slen-el||j>=nshort)cw.push(b[i]);});
 // schema fisso
 const M=[...Array(size)].map(()=>Array(size).fill(false)),F=[...Array(size)].map(()=>Array(size).fill(false));
 const set=(x,y,d)=>{M[y][x]=d;F[y][x]=true;};
 for(let i=0;i<size;i++){set(6,i,i%2===0);set(i,6,i%2===0);}
 const finder=(cx,cy)=>{for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const x=cx+dx,y=cy+dy;if(x<0||y<0||x>=size||y>=size)continue;const d=Math.max(Math.abs(dx),Math.abs(dy));set(x,y,d!==2&&d!==4);}};
 finder(3,3);finder(size-4,3);finder(3,size-4);
 const al=alignPos(v,size);
 for(let i=0;i<al.length;i++)for(let j=0;j<al.length;j++){if((i===0&&j===0)||(i===0&&j===al.length-1)||(i===al.length-1&&j===0))continue;
  for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)set(al[i]+dx,al[j]+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1);}
 const format=mask=>{const d=mask;let r=d;for(let i=0;i<10;i++)r=(r<<1)^((r>>>9)*0x537);const b=((d<<10)|r)^0x5412,g=i=>((b>>>i)&1)===1; // livello M = 00
  for(let i=0;i<=5;i++)set(8,i,g(i));set(8,7,g(6));set(8,8,g(7));set(7,8,g(8));for(let i=9;i<15;i++)set(14-i,8,g(i));
  for(let i=0;i<8;i++)set(size-1-i,8,g(i));for(let i=8;i<15;i++)set(8,size-15+i,g(i));set(8,size-8,true);};
 format(0);
 if(v>=7){let r=v;for(let i=0;i<12;i++)r=(r<<1)^((r>>>11)*0x1F25);const b=(v<<12)|r;
  for(let i=0;i<18;i++){const d=((b>>>i)&1)===1,a=size-11+i%3,c=Math.floor(i/3);set(a,c,d);set(c,a,d);}}
 // dati a zig-zag
 let i=0;
 for(let right=size-1;right>=1;right-=2){if(right===6)right=5;
  for(let vert=0;vert<size;vert++)for(let j=0;j<2;j++){const x=right-j,up=((right+1)&2)===0,y=up?size-1-vert:vert;
   if(!F[y][x]&&i<cw.length*8){M[y][x]=((cw[i>>>3]>>>(7-(i&7)))&1)===1;i++;}}}
 // maschera con la penalità più bassa
 let best=null,bp=Infinity;
 for(let m=0;m<8;m++){
  const T=M.map((row,y)=>row.map((d,x)=>F[y][x]?d:d!==MASKS[m](x,y)));
  const save=M.map(r=>r.slice());for(let y=0;y<size;y++)M[y]=T[y];format(m);const C=M.map(r=>r.slice());for(let y=0;y<size;y++)M[y]=save[y];
  const p=penalty(C,size);if(p<bp){bp=p;best=C;}
 }
 return best;
}
function penalty(M,n){
 let p=0,dark=0;
 const line=get=>{let run=1,s=0,prev=get(0),str=prev?'1':'0';for(let i=1;i<n;i++){const c=get(i);str+=c?'1':'0';if(c===prev){run++;if(run===5)s+=3;else if(run>5)s++;}else{run=1;prev=c;}}
  for(const pat of ['10111010000','00001011101']){let k=str.indexOf(pat);while(k>=0){s+=40;k=str.indexOf(pat,k+1);}}return s;};
 for(let y=0;y<n;y++){p+=line(x=>M[y][x]);p+=line(x=>M[x][y]);}
 for(let y=0;y<n-1;y++)for(let x=0;x<n-1;x++){const c=M[y][x];if(c===M[y][x+1]&&c===M[y+1][x]&&c===M[y+1][x+1])p+=3;}
 for(const r of M)for(const c of r)if(c)dark++;
 p+=Math.floor(Math.abs(dark*20-n*n*10)/(n*n))*10;
 return p;
}
