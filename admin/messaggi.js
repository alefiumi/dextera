/* Gestionale: messaggi dell'amministratore (v0.106.0, file 20261209090000_dextera_notifiche.sql). Un messaggio arriva nella campanella
   dell'app, a tutti gli iscritti attivi o a una persona (dalla sua scheda in Utenti: «✉️ Manda un messaggio»). Sotto, i messaggi già
   mandati (ultimi 50) con quante persone li hanno ricevuti e letti. Solo testo (niente link né HTML), sempre con esc(). */
export const SQL_N='supabase/migrations/20261209090000_dextera_notifiche.sql';
let H=null; // {V, $, esc, day, status, say, errText, render}
export const initMessaggi=h=>{H=h;};
const missing=e=>/PGRST202|Could not find the function|schema cache/i.test(((e&&e.message)||'')+' '+((e&&e.code)||''));
const err=e=>missing(e)?'Sul server manca il file '+SQL_N+': l\'autore deve applicarlo dallo SQL Editor di Supabase.'
 :/dextera_avviso/.test((e.hint||'')+(e.message||''))?'Titolo da 1 a 140 caratteri, testo fino a 600.'
 :/dextera_utente/.test((e.hint||'')+(e.message||''))?'Questa persona non c\'è più (account cancellato o in cancellazione).':H.errText(e);
const M=()=>H.V.msg||(H.V.msg={list:null,dest:null,t:'',x:'',busy:false,err:''});
const when=s=>{const d=new Date(s);return isNaN(d)?'':d.toLocaleString('it',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});};

export async function loadMessaggi(){
 const m=M();m.err='';
 const {data,error}=await H.V.sb.rpc('dextera_admin_avvisi');
 if(error){m.list=[];m.err=err(error);}else m.list=Array.isArray(data)?data:[];
 H.render();
}
// dalla scheda di una persona: apre la scheda Messaggi con lei come destinataria
export function messaggioA(id,nome){const m=M();m.dest={id,nome};H.V.tab='msg';H.render();loadMessaggi();setTimeout(()=>H.$('mst')?.focus(),0);}

export function messaggiHtml(){
 const m=M(),e=H.esc;
 const sup=!!H.V.super,no=!m.dest&&!sup;
 const to=m.dest?`<p>A: <b>${e(m.dest.nome||'persona scelta')}</b> ${sup?'<button type="button" class="btn" data-a="msgall">Manda a tutti</button>':''}</p>`
  :no?'<p>Per scrivere a una persona apri la sua scheda in Utenti e scegli «✉️ Manda un messaggio». <span class="small mut">Il messaggio a tutti gli iscritti lo manda solo il super amministratore.</span></p>'
  :'<p>A: <b>tutti gli iscritti attivi</b>. <span class="small mut">Per scrivere a una persona apri la sua scheda in Utenti e scegli «✉️ Manda un messaggio».</span></p>';
 const list=m.list===null?'<p class="mut">Carico…</p>':m.list.length?`<ul class="mlist">${m.list.map(v=>`<li><b>${e(v.titolo)}</b>${v.testo?`<br>${e(v.testo)}`:''}
   <br><span class="small mut">${e(when(v.il))} · ${v.dest?'a '+e(v.dest_nome||'una persona'):'a tutti'} · ricevuto da ${Number(v.persone)||0}, letto da ${Number(v.lette)||0}${v.da?' · da '+e(v.da):''}</span></li>`).join('')}</ul>`
  :'<p class="mut">Nessun messaggio mandato.</p>';
 return `<div class="box"><h2>Manda un messaggio</h2>
  <p class="small mut">Arriva nella campanella dell'app (🔔), nel gruppo «Amministratore». Si vede alla prossima apertura dell'app con la rete. Solo testo.</p>
  <form id="msgform" class="box" style="border:0;padding:0">${to}
   <label class="f">Titolo (fino a 140 caratteri)<input type="text" id="mst" name="t" maxlength="140" required value="${e(m.t)}"></label>
   <label class="f">Testo (facoltativo, fino a 600 caratteri)<textarea name="x" maxlength="600" rows="4">${e(m.x)}</textarea></label>
   ${m.err?`<p class="msg err" role="alert">${e(m.err)}</p>`:''}
   <div class="row"><button class="btn acc" ${m.busy||no?'disabled':''}>${m.busy?'Invio…':'Invia'}</button></div></form></div>
  <div class="box"><h2>Messaggi mandati</h2>${list}</div>`;
}
export function messaggiInput(t){if(t.form?.id!=='msgform')return;const m=M();if(t.name==='t')m.t=t.value;if(t.name==='x')m.x=t.value;}
export async function messaggiSubmit(f){
 const m=M(),t=f.t.value.trim(),x=f.x.value.trim();m.t=f.t.value;m.x=f.x.value;
 if(!t){m.err='Scrivi il titolo.';H.render();H.$('mst')?.focus();return;}
 if(!confirm(m.dest?`Mandare il messaggio «${t}» a ${m.dest.nome||'questa persona'}?`:`Mandare il messaggio «${t}» a tutti gli iscritti? Non si può ritirare.`))return;
 m.busy=true;m.err='';H.render();
 const {data,error}=await H.V.sb.rpc('dextera_admin_avviso',{p_dest:m.dest?.id||null,p_titolo:t,p_testo:x||null});
 m.busy=false;
 if(error){m.err=err(error);H.render();return;}
 m.t='';m.x='';H.say(`Messaggio mandato a ${Number(data)||0} ${Number(data)===1?'persona':'persone'}.`);
 await loadMessaggi();
}
export function messaggiClick(a){if(a==='msgall'){M().dest=null;H.render();}}
