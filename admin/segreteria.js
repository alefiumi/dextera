/* Segreteria e anagrafica (file supabase/migrations/20261214090000_dextera_segreteria.sql).
   - Riquadro «Anagrafica» nella scheda di una persona (Utenti): tutti i campi facoltativi, salvati con dextera_admin_anagrafica_salva.
   - Colonne dell'anagrafica nel CSV degli utenti (ANAG_COLS, anagCells) e importazione da CSV (dextera_admin_anagrafica_importa):
     si riconoscono le persone dall'email o dall'id; un campo vuoto nel CSV non cancella quello che c'è.
   Li usano amministratori e segreteria (ruolo «segreteria» di staff_role, con la verifica in due passaggi). Tutto il testo passa da esc(). */
export const SQL_SEGR='supabase/migrations/20261214090000_dextera_segreteria.sql';
let H=null; // {V, $, esc, day, dt, status, say, errText, render}
export const initSegr=h=>{H=h;};
export const SEGR_HINT={dextera_anag:'Dati non validi.',dextera_anag_data:'Data di nascita non valida: dal 1900 a oggi.',dextera_troppe:'Troppe righe in una volta (al massimo 2000).'};
const missing=e=>/PGRST202|Could not find the function|schema cache/i.test(((e&&e.message)||'')+' '+((e&&e.code)||''));

// campi in ordine: [chiave, etichetta, tipo dell'input, attributi]
export const CAMPI=[['nome','Nome','text','maxlength="80" autocomplete="off"'],['cognome','Cognome','text','maxlength="80" autocomplete="off"'],
 ['telefono','Telefono','tel','maxlength="25" autocomplete="off" inputmode="tel"'],['data_nascita','Data di nascita','date','min="1900-01-01"'],
 ['luogo_nascita','Luogo di nascita','text','maxlength="100" autocomplete="off"'],['codice_fiscale','Codice fiscale','text','maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false"'],
 ['indirizzo','Indirizzo','text','maxlength="200" autocomplete="off"'],['cap','CAP','text','maxlength="10" autocomplete="off" inputmode="numeric"'],
 ['comune','Comune','text','maxlength="100" autocomplete="off"'],['provincia','Provincia','text','maxlength="40" autocomplete="off"'],
 ['scuola','Scuola o ente','text','maxlength="120" autocomplete="off"'],['matricola','Matricola','text','maxlength="40" autocomplete="off"']];
const CNOME=Object.fromEntries(CAMPI.map(c=>[c[0],c[1]]));
// messaggi per i vincoli del database (il nome del vincolo è nel testo dell'errore)
const VINC={anag_nome:'Nome troppo lungo (al massimo 80 caratteri).',anag_cognome:'Cognome troppo lungo (al massimo 80 caratteri).',
 anag_telefono:'Telefono non valido: solo cifre, spazi e + iniziale (es. +39 333 1234567).',anag_cf:'Codice fiscale non valido: 16 caratteri (o 11 cifre per una partita IVA).',
 anag_cap:'CAP non valido.',anag_luogo:'Luogo di nascita troppo lungo.',anag_indirizzo:'Indirizzo troppo lungo.',anag_comune:'Comune troppo lungo.',
 anag_provincia:'Provincia troppo lunga.',anag_scuola:'Scuola o ente troppo lungo.',anag_matricola:'Matricola troppo lunga.'};
export function anagErr(e){
 const m=(e&&e.message)||'';const k=Object.keys(VINC).find(k=>m.includes('"'+k+'"')||m.includes(k+' '));
 if(k)return VINC[k];
 if(missing(e))return 'Sul server manca il file '+SQL_SEGR+': l\'autore deve applicarlo dallo SQL Editor di Supabase (dopo aver pubblicato l\'app).';
 return H.errText(e);
}

/* ---------- riquadro nella scheda della persona ---------- */
export async function loadAnag(id){
 const V=H.V;V.anag=null;
 const {data,error}=await V.sb.rpc('dextera_admin_anagrafica',{p_user:id});
 if(V.sel!==id)return;
 V.anag=error?{err:anagErr(error)}:data||{};
 if(V.tab==='utenti'&&V.det)H.render();
}
export function anagHtml(){
 const V=H.V,esc=H.esc,a=V.anag;
 if(a==null)return '<section aria-labelledby="an-t"><h3 id="an-t">Anagrafica</h3><p class="mut small">Carico…</p></section>';
 if(a.err)return `<section aria-labelledby="an-t"><h3 id="an-t">Anagrafica</h3><p class="small mut">${esc(a.err)}</p></section>`;
 const d=a.anagrafica||{},pieni=CAMPI.filter(c=>d[c[0]]).length;
 return `<section aria-labelledby="an-t"><h3 id="an-t">Anagrafica</h3>
  <p class="small mut">${pieni?pieni+' campi compilati su '+CAMPI.length:'Nessun dato inserito'}. Tutti i campi sono facoltativi: chi non li ha dati si contatta per email.${a.anagrafica?` Ultima modifica ${H.dt(d.aggiornato_il)}${d.propria?' dalla persona stessa':a.aggiornato_da?' da '+esc(a.aggiornato_da):''}.`:''}</p>
  ${a.nome_account?`<p class="small">Nome dell'account (Google o iscrizione): <b>${esc(a.nome_account)}</b></p>`:''}
  <form id="anag" class="agrid" data-id="${esc(V.sel||'')}" aria-labelledby="an-t">
   ${CAMPI.map(([k,t,ty,at])=>`<label class="f">${esc(t)}<input type="${ty}" name="${k}" value="${esc(d[k]||'')}" ${at}${ty==='date'?` max="${new Date().toISOString().slice(0,10)}"`:''}></label>`).join('')}
   <div class="row"><button class="btn acc">Salva l'anagrafica</button></div></form>
  <p class="small mut">La persona riceve una notifica e vede i dati in ⚙️ Impostazioni → Dati personali, dove li può cambiare.</p></section>`;
}
export async function anagSubmit(f){
 const p={};for(const [k] of CAMPI)p[k]=f.elements[k].value.trim();
 const b=f.querySelector('button');b.disabled=true;H.say('Salvo l\'anagrafica…');
 const {data,error}=await H.V.sb.rpc('dextera_admin_anagrafica_salva',{p_user:f.dataset.id,p});
 b.disabled=false;
 if(error){H.status(anagErr(error),true);return;}
 const c=(data&&data.cambiati)||[];
 await loadAnag(f.dataset.id);
 H.say(c.length?'Anagrafica salvata: '+c.map(k=>CNOME[k]||k).join(', ')+'.':'Niente da salvare: i dati sono uguali.');
 document.getElementById('an-t')?.focus();
}

/* ---------- CSV ---------- */
export const ANAG_COLS=['nome','cognome','telefono','data di nascita','luogo di nascita','codice fiscale','indirizzo','CAP','comune','provincia','scuola o ente','matricola','nome dell\'account'];
export const anagCells=r=>{const a=r.anag||{};return [...CAMPI.map(([k])=>a[k]||''),r.nome_account||''];};

// lettura di un CSV (separatore ; o , scelto dalla prima riga, virgolette doppie, BOM di Excel)
export function parseCsv(txt){
 txt=String(txt||'').replace(/^﻿/,'');
 const first=txt.split(/\r?\n/,1)[0]||'',sep=(first.match(/;/g)||[]).length>=(first.match(/,/g)||[]).length?';':',';
 const rows=[];let row=[],cell='',q=false;
 for(let i=0;i<txt.length;i++){
  const c=txt[i];
  if(q){if(c==='"'){if(txt[i+1]==='"'){cell+='"';i++;}else q=false;}else cell+=c;continue;}
  if(c==='"'&&cell==='')q=true;else if(c===sep){row.push(cell);cell='';}
  else if(c==='\n'||c==='\r'){if(c==='\r'&&txt[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell='';}
  else cell+=c;
 }
 if(cell!==''||row.length){row.push(cell);rows.push(row);}
 return rows.filter(r=>r.some(x=>x.trim()!==''));
}
// intestazioni riconosciute (senza accenti, spazi e maiuscole)
const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]/g,'');
const COLMAP={id:'id',email:'email',mail:'email',indirizzoemail:'email',nome:'nome',cognome:'cognome',telefono:'telefono',cellulare:'telefono',tel:'telefono',
 datadinascita:'data_nascita',datanascita:'data_nascita',nascita:'data_nascita',luogodinascita:'luogo_nascita',luogonascita:'luogo_nascita',natoa:'luogo_nascita',
 codicefiscale:'codice_fiscale',cf:'codice_fiscale',indirizzo:'indirizzo',via:'indirizzo',cap:'cap',comune:'comune',citta:'comune',provincia:'provincia',prov:'provincia',
 scuola:'scuola',scuolaoente:'scuola',ente:'scuola',istituto:'scuola',matricola:'matricola'};
// 03/02/2001 o 3-2-2001 → 2001-02-03; il resto com'è (il server controlla)
const isoDate=s=>{s=String(s||'').trim();const m=s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);return m?`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`:s;};
export function csvRighe(txt){
 const rows=parseCsv(txt);if(!rows.length)return {righe:[],cols:[],ignorate:[]};
 const head=rows[0].map(h=>COLMAP[norm(h)]||null);
 const cols=[...new Set(head.filter(Boolean))],ignorate=rows[0].filter((h,i)=>!head[i]&&h.trim());
 const righe=rows.slice(1).map(r=>{const o={};head.forEach((k,i)=>{if(k&&r[i]!=null&&r[i].trim()!=='')o[k]=k==='data_nascita'?isoDate(r[i]):r[i].trim();});return o;})
  .filter(o=>o.email||o.id);
 return {righe,cols,ignorate,senza:rows.length-1-righe.length};
}

/* ---------- importazione (riquadro sopra l'elenco degli utenti) ---------- */
export function impHtml(){
 const V=H.V,esc=H.esc,m=V.imp;if(!m)return '';
 const r=m.res;
 return `<div class="box" id="imp" aria-labelledby="imp-t"><h2 id="imp-t" tabindex="-1">Importa l'anagrafica da un CSV</h2>
  <p class="small">Una riga per persona. Serve la colonna <b>email</b> (o <b>id</b>) per riconoscere la persona; le altre colonne sono facoltative:
   ${CAMPI.map(c=>esc(c[1].toLowerCase())).join(', ')}. Separatore punto e virgola o virgola; date come 03/02/2001 o 2001-02-03.
   Un campo vuoto non cancella quello che c'è. Va bene anche il CSV esportato da qui.</p>
  <div class="row"><button type="button" class="btn" data-a="sgmodello">⬇️ Scarica un modello</button></div>
  <label class="f">File CSV<input type="file" id="impfile" accept=".csv,text/csv,text/plain"></label>
  ${m.err?`<p class="msg err" role="alert">${esc(m.err)}</p>`:''}
  ${m.righe?`<p class="small" aria-live="polite"><b>${m.righe.length}</b> ${m.righe.length===1?'persona':'persone'} da importare · colonne riconosciute: ${m.cols.map(k=>esc(k==='email'||k==='id'?k:CNOME[k].toLowerCase())).join(', ')||'nessuna'}${m.ignorate.length?' · ignorate: '+m.ignorate.map(esc).join(', '):''}${m.senza?` · ${m.senza} righe senza email né id saltate`:''}</p>`:''}
  ${r?`<div class="msg" role="status"><p><b>Fatto.</b> ${r.cambiate} ${r.cambiate===1?'persona aggiornata':'persone aggiornate'}, ${r.uguali} già uguali${r.non_trovate.length?`, ${r.non_trovate.length} non trovate`:''}${r.errori.length?`, ${r.errori.length} con errori`:''}.</p>
   ${r.non_trovate.length?`<details><summary>Non trovate (nessun account con quell'email)</summary><ul class="small">${r.non_trovate.slice(0,200).map(x=>`<li>Riga ${x.riga+1}: ${esc(x.email||'—')}</li>`).join('')}</ul></details>`:''}
   ${r.errori.length?`<details open><summary>Righe con errori (non importate)</summary><ul class="small">${r.errori.slice(0,200).map(x=>`<li>Riga ${x.riga+1} · ${esc(x.email||'')}: ${esc(VINC['anag_'+x.campo]||(x.campo==='data'?SEGR_HINT.dextera_anag_data:x.errore))}</li>`).join('')}</ul></details>`:''}</div>`:''}
  <div class="row"><button type="button" class="btn acc" data-a="sgimporta"${m.righe&&m.righe.length&&!m.busy?'':' disabled'}>Importa</button><button type="button" class="btn" data-a="sgchiudi">Chiudi</button></div></div>`;
}
export async function segrChange(t){
 if(t.id!=='impfile')return false;
 const V=H.V,f=t.files&&t.files[0];V.imp={...V.imp,righe:null,res:null,err:''};
 if(!f){H.render();return true;}
 if(f.size>5e6){V.imp.err='File troppo grande (al massimo 5 MB).';H.render();return true;}
 try{const x=csvRighe(await f.text());Object.assign(V.imp,x);if(!x.righe.length)V.imp.err='Nessuna riga con email o id: controlla che la prima riga abbia i nomi delle colonne.';}
 catch(e){V.imp.err='File non leggibile.';}
 H.render();document.getElementById('impfile')?.focus();return true;
}
function download(name,lines){
 const cell=v=>{const s=v==null?'':String(v);return /[;"\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
 const blob=new Blob(['﻿'+lines.map(l=>l.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'});
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);
}
export async function segrClick(a){
 const V=H.V;
 if(a==='sgapri'){V.imp={righe:null,res:null,err:''};H.render();document.getElementById('imp-t')?.focus();return;}
 if(a==='sgchiudi'){const ch=V.imp&&V.imp.res&&V.imp.res.cambiate;V.imp=null;H.render();document.querySelector('[data-a=sgapri]')?.focus();return ch;}
 if(a==='sgmodello'){download('dextera-anagrafica-modello.csv',[['email',...CAMPI.map(c=>c[1].toLowerCase())],['mario.rossi@esempio.it','Mario','Rossi','+39 333 1234567','03/02/2001','Roma','RSSMRA01B03H501X','Via Roma 1','00100','Roma','RM','Liceo Galilei','M123']]);return;}
 if(a==='sgimporta'){
  const m=V.imp;if(!m||!m.righe||!m.righe.length)return;
  if(!confirm('Importare l\'anagrafica di '+m.righe.length+' persone? I campi pieni del file sostituiscono quelli che ci sono; quelli vuoti restano come sono.'))return;
  m.busy=true;H.render();H.say('Importo…');
  const tot={righe:0,cambiate:0,uguali:0,non_trovate:[],errori:[]};
  for(let i=0;i<m.righe.length;i+=2000){
   const {data,error}=await V.sb.rpc('dextera_admin_anagrafica_importa',{p_righe:m.righe.slice(i,i+2000)});
   if(error){m.busy=false;m.err=anagErr(error);H.render();H.status(m.err,true);return;}
   tot.righe+=data.righe;tot.cambiate+=data.cambiate;tot.uguali+=data.uguali;
   tot.non_trovate.push(...data.non_trovate.map(x=>({...x,riga:x.riga+i})));tot.errori.push(...data.errori.map(x=>({...x,riga:x.riga+i})));
  }
  m.busy=false;m.res=tot;H.render();H.say('Importazione finita: '+tot.cambiate+' persone aggiornate.');
  document.getElementById('imp-t')?.focus();return true;
 }
}
