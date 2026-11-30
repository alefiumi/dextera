/* Testi di studio (gestionale, rilascio 4): un formato semplice, scritto nel gestionale e mostrato nell'app (senza dipendenze, lo usa
   anche admin/). Righe che iniziano con «# » o «## » = titoli; «- » = elenco puntato; «1. » = elenco numerato; **grassetto**, *corsivo*;
   una riga vuota separa i paragrafi. Tutto il testo passa da esc(): niente HTML scritto a mano, niente link. */
export const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const inl=t=>esc(t).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/(^|[^*])\*([^*\s][^*]*?)\*/g,'$1<i>$2</i>');
export function md(src){
 const out=[];let list=null,para=[];
 const endPara=()=>{if(para.length){out.push('<p>'+para.map(inl).join('<br>')+'</p>');para=[];}};
 const endList=()=>{if(list){out.push(`<${list.t}>${list.li.map(x=>'<li>'+inl(x)+'</li>').join('')}</${list.t}>`);list=null;}};
 for(const raw of String(src||'').replace(/\r/g,'').split('\n')){
  const l=raw.trimEnd();let m;
  if(!l.trim()){endPara();endList();continue;}
  if((m=l.match(/^(#{1,2})\s+(.+)$/))){endPara();endList();out.push(m[1].length===1?`<h3>${inl(m[2])}</h3>`:`<h4>${inl(m[2])}</h4>`);continue;}
  if((m=l.match(/^\s*[-•]\s+(.+)$/))||(m=l.match(/^\s*\d+[.)]\s+(.+)$/))){
   const t=/^\s*\d/.test(l)?'ol':'ul';endPara();if(list&&list.t!==t)endList();if(!list)list={t,li:[]};list.li.push(m[1]);continue;}
  endList();para.push(l.trim());
 }
 endPara();endList();
 return out.join('');
}
// id di un video YouTube da un indirizzo (watch?v=, youtu.be/, shorts/, embed/) o dall'id stesso; null se non si riconosce
export function ytId(s){
 s=String(s||'').trim();if(/^[A-Za-z0-9_-]{11}$/.test(s))return s;
 const m=s.match(/(?:youtu\.be\/|[?&]v=|\/(?:embed|shorts|live)\/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/);return m?m[1]:null;
}
export const minTxt=m=>m?(m<1?'meno di 1 minuto':Number(m).toLocaleString('it')+(Number(m)===1?' minuto':' minuti')):'';
export const dataIt=s=>{const d=new Date(s);return isNaN(d)?'':d.toLocaleDateString('it',{day:'numeric',month:'long',year:'numeric'});};
