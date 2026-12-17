/* Prezzi speciali delle offerte (v0.217.0, file supabase/migrations/20270205090000_dextera_enti_offerte_prezzi.sql; chiesti dall'autore
   il 17/12/2026: early bird, Black Friday, Natale…). Righe {nome, prezzo, dal, al} nel modulo dell'offerta di 🎓 Iscrizioni (Dextera,
   prefisso «is») e in 🎓 Offerte dell'ente (prefisso «vd»). Il server sceglie il prezzo del giorno: il più basso fra quelli in corso;
   chi chiede l'iscrizione o compra tiene quel prezzo e le rate si riducono in proporzione. */
const eur=c=>(Number(c||0)/100).toLocaleString('it-IT',{minimumFractionDigits:2,maximumFractionDigits:2});
function parseEuro(s){
 let t=String(s??'').replace(/[€\s]/g,'');if(!t)return NaN;
 if(/,/.test(t))t=t.replace(/\./g,'').replace(',','.');else if(/^\d{1,3}(\.\d{3})+$/.test(t))t=t.replace(/\./g,'');
 if(!/^\d+(\.\d{1,2})?$/.test(t))return NaN;
 return Math.round(Number(t)*100);
}
const giorno=s=>{if(!s)return '';const d=new Date(s+'T12:00:00');return isNaN(d)?s:d.toLocaleDateString('it-IT',{day:'numeric',month:'short',year:'numeric'});};
const oggi=()=>new Date().toLocaleDateString('sv',{timeZone:'Europe/Rome'});

// v0.218.0: metodi di pagamento (file 20270206090000_dextera_metodi_pagamento.sql); un prezzo speciale può valere per un solo metodo
export const METODI_PAG={stripe:'💳 Carta e online (Stripe)',paypal:'PayPal',satispay:'Satispay',bonifico:'🏦 Bonifico'};
const METODO_BREVE={stripe:'carta',paypal:'PayPal',satispay:'Satispay',bonifico:'bonifico'};
export const prezziRighe=list=>(list||[]).map(p=>({nome:p.nome||'',prezzo:p.pct?p.pct+'%':eur(p.cent),dal:p.dal||'',al:p.al||'',metodo:p.metodo||'tutti'}));
export const prezzoNuovo=()=>({nome:'',prezzo:'',dal:oggi(),al:'',metodo:'tutti'});
const PCT_RE=/^\s*(\d{1,2})\s*%\s*$/;
// esempio nel testo: i nomi che l'autore ha chiesto
export function prezziHtml(rows,pre,esc,metodi=['stripe','bonifico']){
 const a=pre==='iso'?'is':'vd';
 return `<fieldset class="inset pzset" id="${pre}-pz"><legend>🏷 Prezzi speciali (facoltativi)</legend>
  <p class="small mut">Per esempio Early bird, Black Friday, Natale, «bonifico entro fine anno −10%»: dal primo all'ultimo giorno compresi vale il prezzo speciale, scritto come prezzo (320,00) o come sconto (10%), più basso del prezzo totale; «Vale per» lo limita a un metodo di pagamento, scelto dallo studente quando chiede l'iscrizione. Se più prezzi speciali valgono lo stesso giorno, vale il più basso. Chi chiede l'iscrizione o compra in quei giorni tiene quel prezzo; le rate si riducono in proporzione.</p>
  ${rows.length?`<div class="tw"><table><thead><tr><th scope="col">Nome</th><th scope="col">Prezzo (€) o sconto (%)</th><th scope="col">Vale per</th><th scope="col">Dal</th><th scope="col">Al</th><th scope="col"><span class="sr">Togli</span></th></tr></thead><tbody>
  ${rows.map((r,i)=>`<tr><td><input type="text" maxlength="40" data-pzp="${pre}" data-pzi="${i}" data-pzk="nome" value="${esc(r.nome)}" placeholder="Early bird" aria-label="Nome del prezzo speciale ${i+1}"></td>
   <td><input type="text" inputmode="decimal" size="8" data-pzp="${pre}" data-pzi="${i}" data-pzk="prezzo" value="${esc(r.prezzo)}" placeholder="320,00 o 10%" aria-label="Prezzo speciale ${i+1}: in euro o sconto in percentuale"${r.prezzo&&Number.isNaN(parseEuro(r.prezzo))&&!PCT_RE.test(r.prezzo)?' aria-invalid="true"':''}></td>
   <td><select data-pzp="${pre}" data-pzi="${i}" data-pzk="metodo" aria-label="Metodo di pagamento del prezzo speciale ${i+1}">${['tutti',...new Set([...metodi,...(r.metodo&&r.metodo!=='tutti'?[r.metodo]:[])])].map(m=>`<option value="${m}"${(r.metodo||'tutti')===m?' selected':''}>${m==='tutti'?'Tutti i metodi':esc(METODI_PAG[m]||m)}</option>`).join('')}</select></td>
   <td><input type="date" data-pzp="${pre}" data-pzi="${i}" data-pzk="dal" value="${esc(r.dal)}" aria-label="Primo giorno del prezzo speciale ${i+1}"></td>
   <td><input type="date" data-pzp="${pre}" data-pzi="${i}" data-pzk="al" value="${esc(r.al)}" aria-label="Ultimo giorno del prezzo speciale ${i+1}"></td>
   <td><button type="button" class="btn mini" data-a="${a}pzdel" data-v="${i}" aria-label="Togli il prezzo speciale ${i+1}">✕</button></td></tr>`).join('')}</tbody></table></div>`:''}
  <div class="row"><button type="button" class="btn" data-a="${a}pzadd"${rows.length>=10?' disabled':''}>＋ Prezzo speciale</button></div></fieldset>`;
}
// un campo cambiato: true se era di questo editor
export function prezziInput(t,rows){
 if(!t.dataset||t.dataset.pzk==null||!rows)return false;
 const r=rows[+t.dataset.pzi];if(r)r[t.dataset.pzk]=t.value;
 if(t.dataset.pzk==='prezzo')t.setAttribute('aria-invalid',t.value&&Number.isNaN(parseEuro(t.value))&&!PCT_RE.test(t.value)?'true':'false');
 return true;
}
// righe → elenco per il server, oppure {err} con il messaggio (righe vuote ignorate)
export function prezziLeggi(rows,base){
 const list=[];
 for(const [i,r] of (rows||[]).entries()){
  const nome=String(r.nome||'').trim().replace(/\s+/g,' '),vuota=!nome&&!String(r.prezzo||'').trim()&&!r.al;
  if(vuota)continue;
  const n=i+1,pm=PCT_RE.exec(String(r.prezzo||'')),pct=pm?+pm[1]:null,c=pct!=null?Math.round(base*(100-pct)/100):parseEuro(r.prezzo);
  if(!nome||nome.length>40)return {err:`Prezzo speciale ${n}: scrivi un nome (al massimo 40 caratteri), per esempio Early bird.`,i,k:'nome'};
  if(pct!=null&&(pct<1||pct>90))return {err:`Prezzo speciale «${nome}»: lo sconto va da 1% a 90%.`,i,k:'prezzo'};
  if(Number.isNaN(c))return {err:`Prezzo speciale «${nome}»: scrivi il prezzo (per esempio 320,00) o lo sconto (per esempio 10%).`,i,k:'prezzo'};
  if(!(c<base))return {err:`Prezzo speciale «${nome}»: dev'essere più basso del prezzo totale (${eur(base)} €).`,i,k:'prezzo'};
  if(!r.dal||!r.al)return {err:`Prezzo speciale «${nome}»: scegli il primo e l'ultimo giorno.`,i,k:r.dal?'al':'dal'};
  if(r.dal>r.al)return {err:`Prezzo speciale «${nome}»: l'ultimo giorno viene prima del primo.`,i,k:'al'};
  list.push({nome,...(pct!=null?{pct}:{cent:c}),dal:r.dal,al:r.al,metodo:r.metodo||'tutti'});
 }
 if(list.length>10)return {err:'Al massimo 10 prezzi speciali.'};
 return {list};
}
// riga dell'elenco delle offerte: il prezzo speciale di oggi e i prossimi
export function prezziRiassunto(o,esc){
 const og=o.oggi,prox=(o.prezzi||[]).filter(p=>p.dal>oggi());
 const sm=(o.prezzi||[]).filter(p=>p.metodo&&p.metodo!=='tutti'&&p.dal<=oggi()&&p.al>=oggi());
 return `${og&&og.nome?` · 🏷 oggi <b>${esc(og.nome)}</b> ${eur(og.cent)} € fino al ${esc(giorno(og.al))}`:''}${sm.map(p=>` · 🏷 con ${esc(METODO_BREVE[p.metodo]||p.metodo)} <b>${esc(p.nome)}</b> ${eur(p.cent)} €`).join('')}${prox.length?` · prossimi: ${prox.slice(0,3).map(p=>esc(p.nome)+' dal '+esc(giorno(p.dal))).join(', ')}`:''}`;
}
export const HINT_PREZZI={dextera_prezzi:'Un prezzo speciale non è valido: nome da 1 a 40 caratteri, prezzo e date (la seconda non prima della prima).',
 dextera_prezzi_alto:'Il prezzo speciale dev\'essere più basso del prezzo totale.',dextera_prezzi_pct:'Lo sconto va da 1% a 90%.',dextera_metodo:'Metodo di pagamento non valido o non disponibile.',dextera_prezzi_troppi:'Al massimo 10 prezzi speciali.'};
