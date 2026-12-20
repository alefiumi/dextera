/* Scheda Profilo: foto, nome, ruolo e presentazione (modificabili), titolo scelto, statistiche, sagoma e radar delle competenze
   (fase 5, js/competenze.js), obiettivo del giorno e date d'esame (studyHtml), casata ed equipaggi (fleetCard in social.js), badge, account, maestria. */
import {$,toast} from './util.js';
import {app,S,save,level,levelOf,items,xpMondo} from './state.js';
import {account as A,accountHtml,saveProfile,NAME_RE,NAME_RULE,esc,myData,deleteAccount,CONTATTO,online} from './account.js';
import {badgeList,hasBadge,badgeDate,nelMondo} from './badges.js';
import {enteAttivo,EN} from './enti.js';
import {fillVersion} from './install.js';
import * as P from './percorso.js';
import {openSat} from './path.js';
import {fleetCard,openFleet,refreshFleet} from './social.js';
import {GALLERIA,galleryHtml,banId,safeImg,shrinkBanner,adminCard,GR,GR_SQL} from './gruppi.js';
import {radar,radarSvg,sagoma,hasSagoma,satList,titoli,titolo,vetrinaMax} from './competenze.js';
import {NOMI} from './nomi.js';
import {frequenza,soglia,passa,art} from './frequenza.js';
import {ora,apreTxt} from './calendario.js';

let editing=false,draft=null,pmod=null; // pmod: modulo di cui si guarda la maestria (corpo o cervello)
const ROLES=['Studente di fisioterapia','Fisioterapista','Studente di medicina','Medico','Studente di scienze motorie','Chinesiologo','Altro'];
const avatar=(src,name,cls='av')=>src?`<img class="${cls}" src="${esc(src)}" alt="">`:`<div class="${cls}">${esc((name||'?').trim().charAt(0).toUpperCase()||'?')}</div>`;
// copertina del profilo (come la foto di copertina di Facebook): sfondi della galleria, sopra i badge scelti da mostrare.
// Con l'account vanno sul server con il titolo scelto (tabella dextera_profili, fase 5) e li vedono gli amici nella Flotta.
// S.prof.ct = ultima modifica di copertina, vetrina o titolo; S.prof.cu = da inviare.
// v0.94.0: 12 sfondi (GALLERIA di gruppi.js, tre si sbloccano col livello) e, a scelta, una foto di copertina caricata (S.prof.bimg, 960×320 JPEG):
// la vedono gli amici (dextera_profili.copertina_img, con il file dei gruppi) e la possono segnalare.
export const BANNERS=GALLERIA;
let SHOW_MAX=3;
// scelte della scheda: corso di sagoma e radar, vista del radar (passi o regioni); solo comodità del dispositivo
const PS={c:'',r:'passi'};
try{Object.assign(PS,JSON.parse(localStorage.getItem('dextera-profilo')||'{}'));}catch(e){}
const keepPS=()=>{try{localStorage.setItem('dextera-profilo',JSON.stringify(PS));}catch(e){}};
const banner=(p,got)=>{
 const b=banId(p.banner),show=(p.show||[]).map(id=>got.find(x=>x.id===id)).filter(Boolean),img=safeImg(p.bimg);
 return `<div class="pfban ban-${b}">`+(img?`<img src="${esc(img)}" alt="La tua foto di copertina">`:'')+(show.length?`<ul class="vetrina" aria-label="Badge in vetrina">${show.map(x=>`<li title="${esc(x.name)}"><span aria-hidden="true">${x.icon}</span><span class="sr">${esc(x.name)}</span></li>`).join('')}</ul>`
  :got.length&&!editing?'<button class="banhint" data-pf="edit">🏅 Scegli i badge da mostrare</button>':'')+'</div>';
};
const day=iso=>new Date(iso).toLocaleDateString('it',{day:'numeric',month:'short',year:'numeric'});

export function renderProg(){
 SHOW_MAX=vetrinaMax();
 const p=S.prof,{L,title}=level(),tot=S.ok+S.ko,st=S.stats||{};
 const name=p.name||(A.user?'':'Ospite'),BADGES=badgeList(),got=BADGES.filter(hasBadge),X=xpMondo(),ente=enteAttivo();
 const lo=30*(L-1)**2,hi=30*L**2,pct=Math.round((X-lo)/(hi-lo)*100);
 const hero=editing?`<div class="card pfhero edit">${banner({...p,banner:draft.banner,show:draft.show,bimg:draft.bimg},got)}<div class="kick">Modifica profilo</div>${editHtml(got)}</div>`:
  `<div class="card pfhero">${banner(p,got)}<div class="pf">${avatar(p.avatar,name)}<div class="pfi"><div class="kick">Profilo</div><h2>${esc(name)||'<span class="mut">Senza nome</span>'}</h2>
   <div class="ptit"><span aria-hidden="true">🎖️</span> ${esc(titolo())}</div><div class="mut">${p.role?esc(p.role):A.user?'':'Senza account: i progressi restano su questo dispositivo'}</div></div></div>${p.bio?`<p class="bio">${esc(p.bio)}</p>`:''}
   <div class="pflv"><b>Liv. ${L} · ${title}</b><span>${X-lo}/${hi-lo} XP al livello ${L+1}</span></div>
   <div class="pbar" role="progressbar" aria-label="Avanzamento del livello" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div>
   <button class="btn alt wide" data-pf="edit">✏️ Modifica profilo</button></div>`;
 const stat=(i,v,l)=>`<div class="card"><i aria-hidden="true">${i}</i><b>${v}</b><span>${l}</span></div>`;
 const stats=`<div class="stats">${stat('⚡',X,ente?'XP nell\'ente':'XP')}${stat('🔥',S.streak,'giorni di fila')}${stat('🎯',tot?Math.round(S.ok/tot*100)+'%':'–','precisione')}${stat('🎮',st.games||0,'partite')}</div>`;
 const badges=`<div class="card pfb"><div class="kick">Badge e traguardi</div><h2>${got.length} su ${BADGES.length}</h2>${A.badgeMissing?`<p class="note">⚠️ ${esc(A.badgeMissing)}</p>`:''}
  <div class="pbar" aria-hidden="true"><i style="width:${BADGES.length?Math.round(got.length/BADGES.length*100):0}%"></i></div><div class="bdg">`+
  [...BADGES].sort((x,y)=>(hasBadge(y)?1:0)-(hasBadge(x)?1:0)).map(b=>{const d=badgeDate(b);return `<div class="b${d?'':' lock'}" title="${esc(b.desc)}${b.ente?' · badge di '+esc(b.enteNome||'')+(b.mano?', lo assegna il referente':''):''}"><i>${b.icon}</i><b>${esc(b.name)}</b><small>${d?day(d):esc(b.desc)}</small>${d?'':'<span class="blk" aria-hidden="true">🔒</span>'}</div>`;}).join('')+'</div></div>';
 // maestria del modulo scelto qui (all'inizio quello aperto), singole o gruppi come nella figura
 const M=app.MODS[pmod]||app.MOD;pmod=M.id;
 const IL=(app.grp?M.GR:M.B).filter(b=>!b.area),mastered=IL.filter(b=>(S.mastery[b.id]||0)>=3).length;
 // in ordine di gruppo (dalla testa ai piedi per le ossa, per lobo nel cervello)
 const ord=Object.fromEntries(M.GR.map((g,i)=>[g.id,i]));
 const rows=IL.slice().sort((a,b)=>(ord[a.group?a.id:a.g]??99)-(ord[b.group?b.id:b.g]??99)).map(b=>{const m=S.mastery[b.id]||0;return `<div class="row" data-id="${b.id}" data-mod="${M.id}"><span>${b.n}</span><span class="dots" aria-label="maestria ${m} su 3">${'●'.repeat(m)}<span class="off">${'●'.repeat(3-m)}</span></span></div>`;}).join('');
 const seg=`<div class="chips pmods" role="group" aria-label="Modulo">`+Object.values(app.MODS).map(x=>`<button class="chip${x.id===M.id?' on':''}" aria-pressed="${x.id===M.id}" data-pf="mod" data-v="${x.id}">${esc(x.label)}</button>`).join('')+'</div>';
 const mast=`<div class="card pfm"><div class="kick">Maestria</div><h2>${mastered} su ${IL.length} ${app.grp?'gruppi':'strutture'}</h2><p class="mut">${app.grp?'Gruppi padroneggiati':'Strutture padroneggiate'}. ${tot?`Tocca una voce per aprirla in ${NOMI.atlante}.`:'Gioca un round per iniziare a riempire i progressi.'}</p>
  <div class="pbar" aria-hidden="true"><i style="width:${IL.length?Math.round(mastered/IL.length*100):0}%"></i></div>${seg}<div class="mrows">${rows}</div></div>`;
 // due colonne sul computer; sul telefono una sola nell'ordine profilo, numeri, badge, account e privacy, maestria (order in style.css)
 const [sag,comp]=compHtml();
 $('panel').innerHTML=`<div class="prof"><div class="pcol">${hero}${sag}${badges}</div><div class="pcol">${stats}${pathsHtml()}${studyHtml()}${freqHtml()}${fleetCard()}${comp}<div class="pfside"><div class="acc pfset"><div class="sub">Account e impostazioni</div><p class="mut">${A.user?'Account collegato: '+esc(A.user.email||''):'Senza account: i progressi restano su questo dispositivo.'} Account, sfondo, musica, privacy e aiuto sono nelle impostazioni.</p><button class="btn alt wide" data-pf="set">⚙️ Apri impostazioni e aiuto</button></div></div>${nelMondo({ambito:'anatomia'})?mast:''}</div></div>`;
 fillVersion($('panel'));
 refreshFleet(()=>{if(app.tab==='prog'&&!editing)renderProg();});
}

// Percorsi (v0.92.0): per ogni percorso aperto o già giocato il suo livello (XP guadagnati lì, S.xpBy) e il completamento
// (satelliti accesi, ospiti compresi, ed esami superati, calcolati come se quel percorso fosse aperto); sotto, il livello totale
function pathsHtml(){
 if(!P.ready())return '';
 const cur=P.percorsoId(),L=P.percorsiCat().filter(x=>x.ok&&(x.id===cur||P.xpOf(x.id)>0));
 if(!L.length)return '';
 const rows=L.map(x=>{const xp=P.xpOf(x.id),lv=levelOf(xp),c=P.withPercorso(x.id,P.completamento)||{lit:0,n:0,esami:0,pianeti:0},pct=c.n?Math.round(c.lit/c.n*100):0;
  return `<li class="pfp${x.id===cur?' on':''}"><div class="pfph"><b>${esc(x.nome)}</b>${x.id===cur?' <small class="mut">(aperto)</small>':''}<span>Liv. ${lv} · ${xp.toLocaleString('it')} XP</span></div>
   <div class="pbar" role="progressbar" aria-label="Completamento di ${esc(x.nome)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div>
   <small class="mut">${pct}% completato · ${c.lit} su ${c.n} satelliti accesi${c.pianeti?` · ${c.esami} su ${c.pianeti} esami`:''}</small></li>`;}).join('');
 const {L:T}=level();
 return `<div class="card pfpc"><div class="kick">Galassie</div><h2>Livello ${enteAttivo()?'nell\'ente':'totale'} ${T}</h2><p class="mut">${xpMondo().toLocaleString('it')} XP ${enteAttivo()?'nelle galassie dell\'ente':'in tutto'}. Ogni galassia (percorso di studio) ha il suo livello con gli XP guadagnati lì; maestria, ripasso e passi fatti valgono in tutti.</p><ul class="pfpl">${rows}</ul></div>`;
}

// Studio: obiettivo del giorno (anello come nel Percorso, scelta 30/60/120 XP), serie con gli scudi, date d'esame dei pianeti
// (le stesse del riquadro sotto il pianeta: P.setExam accorcia i ripassi). Sezione 7 della specifica.
function studyHtml(){
 if(!P.ready())return '';
 const day=S.day&&S.day.d===P.today()?S.day:{xp:0},goal=P.goal(),xp=day.xp||0,pct=Math.min(1,xp/goal);
 const ring=`<div class="ring big" role="img" aria-label="Obiettivo del giorno: ${xp} XP su ${goal}"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15" class="rb"/><circle cx="18" cy="18" r="15" class="rf" stroke-dasharray="${(pct*94.2).toFixed(1)} 94.2"/></svg><span>${xp}/${goal}</span></div>`;
 const nm=v=>v===30?'Leggero':v===60?'Normale':'Intenso';
 const seg=`<div class="seg3" role="group" aria-label="Obiettivo del giorno">${P.R().obiettivo.scelte.map(v=>`<button data-pf="goal" data-v="${v}" aria-pressed="${v===goal}">${nm(v)}<small>${v} XP</small></button>`).join('')}</div>`;
 const min=new Date(Date.now()+864e5).toISOString().slice(0,10),E=P.exams(),nd=Object.values(E).filter(d=>P.daysTo(d)>0).length;
 const rows=P.corsi().map(c=>{const pl=P.pianeti(c);return `<div class="sub">${esc(c.nome)}</div><ul class="exl">${pl.map(p=>{const d=E[p.id]||'',left=d?P.daysTo(d):null;
  return `<li><label for="ex-${esc(p.id)}">${esc(p.nome)}<small>${d&&left>0?`tra ${left===1?'1 giorno':left+' giorni'}`:d?'data passata':'nessuna data'}</small></label><input type="date" id="ex-${esc(p.id)}" data-pf="exam" data-id="${esc(p.id)}" value="${esc(d)}" min="${min}">${d?`<button type="button" class="chip" data-pf="noexam" data-id="${esc(p.id)}" aria-label="Togli la data dell'esame di ${esc(p.nome)}">Togli</button>`:''}</li>`;}).join('')}</ul>`;}).join('');
 return `<div class="card pfst"><div class="kick">Studio</div><h2>Obiettivo di oggi${day.goal?' ✓':''}</h2>
  <div class="dayrow">${ring}<span class="dst"><b>${day.goal?'Raggiunto':goal-xp+' XP al traguardo'}</b><span>🔥 ${S.streak===1?'1 giorno di fila':(S.streak||0)+' giorni di fila'}${S.shields?` · 🛡 ${S.shields} ${S.shields===1?'scudo':'scudi'}`:''}</span></span></div>
  ${seg}<p class="mut">Con almeno ${P.R().serie.xp_giorno} XP (o il Ripasso del giorno finito) il giorno vale per la serie, qualunque obiettivo scegli.</p>
  <details class="exams"${nd?' open':''}><summary>Date degli esami${nd?` · ${nd}`:''}</summary><p class="mut">Facoltative: con una data i ripassi di quel pianeta si accorciano, così ogni struttura si ripassa almeno 2 volte prima.</p>${rows}</details></div>`;
}

/* Frequenza del corso (v0.234.0, Corso Standard ABA fase 10, js/frequenza.js): «Leggi e guarda» visti (S.visti) sui satelliti con le schede
   della galassia aperta già aperti dal calendario (P.satCal) e dei sistemi sbloccati (P.corsoChiuso). Solo nelle galassie con «Leggi e guarda». */
function freqHtml(){
 if(!P.ready()||!P.frequenzaRichiesta())return ''; // v0.272.0: offerta o classe senza regola della frequenza (Livello 1 senza docente)
 const L=P.tuttiSat().filter(s=>(s.leggi?.sezioni||[]).length&&!P.corsoChiuso(P.corsoOf(s)));if(!L.length)return '';
 const V=new Set(Object.keys(S.visti||{})),f=frequenza(L.map(s=>({id:s.id,apre:P.satCal(s)||0})),V,ora()),R=P.R(),sg=Math.round(soglia(R)*100);
 const pct=f.pct??0,ok=passa(f,R);
 const bar=`<div class="pfqbar" role="img" aria-label="Frequenza ${pct}%, per l'attestato serve ${art(sg)}${sg}%"><i style="width:${pct}%"></i><b style="left:${sg}%" aria-hidden="true"></b></div>`;
 return `<div class="card pfq"><div class="kick">Frequenza del corso</div><h2>${f.aperti?pct+'%':'Non ancora iniziata'}${ok?' ✓':''}</h2>
  ${f.aperti?bar:''}<p class="mut">${f.aperti?`«Leggi e guarda» letti: <b>${f.visti} su ${f.aperti}</b> già aperti${f.tutti>f.aperti?` (${f.tutti} in tutto)`:''}. `:''}Per l'attestato di frequenza serve almeno ${art(sg)}${sg}%${ok?': ci sei.':f.aperti?`: ne mancano ${Math.max(0,Math.ceil(sg/100*f.aperti)-f.visti)}.`:'.'}${Number.isFinite(f.prossima)?` Il prossimo si apre ${esc(apreTxt(f.prossima))}.`:''}</p>
  <p class="mut small">Conta il «Leggi e guarda» letto fino in fondo, nella galassia ${esc(P.nomeGalassia(P.percorsoId()))}. ${A.user?'Arriva alla segreteria con la sincronizzazione.':'Senza account resta su questo dispositivo: accedi perché la segreteria lo veda.'}</p></div>`;
}

// Sagoma e radar delle competenze (fase 5): corso scelto qui (all'inizio quello del percorso), radar per passo o per regione
function compHtml(){
 if(!P.ready())return ['',''];
 const cs=[...P.corsi(),...P.corsiOspiti()],c=cs.find(x=>x.id===PS.c)||P.corso();PS.c=c.id; // con i corsi dei satelliti ospiti (UCBM)
 const chips=cs.length>1?`<div class="chips pmods" role="group" aria-label="Sistema">${cs.map(x=>`<button class="chip${x===c?' on':''}" aria-pressed="${x===c}" data-pf="pc" data-v="${esc(x.id)}">${esc(x.nome)}</button>`).join('')}</div>`:'';
 const ax=radar(c,PS.r),seg=`<div class="seg3" role="group" aria-label="Vista del radar">${[['passi','Per passo'],['regioni','Per regione']].map(([v,t])=>`<button data-pf="rm" data-v="${v}" aria-pressed="${PS.r===v}">${t}</button>`).join('')}</div>`;
 const tot=ax.length?Math.round(ax.reduce((a,x)=>a+x.v,0)/ax.length*100):0;
 const comp=`<div class="card pfc"><div class="kick">Competenze</div><h2>${esc(c.nome)} · ${tot}%</h2>${chips}${seg}${radarSvg(ax,'Radar delle competenze, '+(PS.r==='passi'?'per passo':'per regione'))}
  <p class="mut">Ogni asse è la maestria media di tutte le strutture del sistema ${PS.r==='passi'?'per quel tipo di passo (i casi clinici: satelliti con il caso risolto)':'di quella regione'}, anche quelle non ancora iniziate.</p></div>`;
 if(!hasSagoma(c))return ['',comp];
 const L=satList(c),lit=L.filter(x=>x.st==='acceso'||x.st==='brillante'||x.st==='ripassare').length;
 const sag=`<div class="card pfs"><div class="kick">Sagoma</div><h2>${lit} su ${L.length} satelliti accesi</h2>${chips}<div class="sagw">${sagoma(c)}</div>
  <ul class="legend aleg" aria-label="Colori della maestria">${['da studiare','iniziato','in corso','padroneggiato'].map((t,i)=>`<li><span class="mdot m${i}" aria-hidden="true">${i}</span>${t}</li>`).join('')}</ul>
  <p class="mut">Tocca una zona o un simbolo per aprire il suo satellite nella Galassia.</p>
  <details class="sats"><summary>Stato dei satelliti</summary><ul>${L.map(({s,st})=>`<li><button class="srow" data-pf="sat" data-id="${esc(s.id)}"><span class="sn">${esc(s.nome)}</span><small>${P.STATI[st]}</small></button></li>`).join('')}</ul></details></div>`;
 return [sag,comp];
}

function editHtml(got){
 const d=draft,login=!!A.user;
 return `<form class="pfe" data-pf="save"><div class="pf">${avatar(d.avatar,d.name)}<div class="pfi">
   <label class="chip">📷 ${d.avatar?'Cambia foto':'Aggiungi foto'}<input type="file" accept="image/*" data-pf="photo" hidden></label>
   ${d.avatar?'<button type="button" class="chip" data-pf="nophoto">Togli foto</button>':''}</div></div>
  <label>Nome${login?' utente':''}<input name="name" value="${esc(d.name)}" maxlength="20" ${login?'pattern="[A-Za-z0-9_.]{3,20}" required':''} autocomplete="nickname"></label>
  ${login?`<p class="note">${NAME_RULE} Deve essere libero: è quello che vedono gli amici.</p>`:''}
  <label>Ruolo<input name="role" value="${esc(d.role)}" maxlength="40" list="roles" placeholder="Es. Studente di fisioterapia"></label>
  <datalist id="roles">${ROLES.map(r=>`<option value="${r}">`).join('')}</datalist>
  <label>Presentazione<textarea name="bio" maxlength="160" rows="2" placeholder="Due righe su di te (facoltativo)">${esc(d.bio)}</textarea></label>
  <label>Titolo<select name="titolo">${tsel(d.titolo)}</select></label>
  <p class="note">Compare sotto il tuo nome e nell'intestazione. Altri titoli arrivano con i livelli, gli esami dei pianeti e alcuni badge.</p>
  <fieldset class="bansel"><legend>Copertina</legend>${galleryHtml('ban',d.banner,level().L)}
   <div class="chips"><label class="chip">🖼️ ${d.bimg?'Cambia foto di copertina':'Carica una foto di copertina'}<input type="file" accept="image/*" data-pf="cover" hidden></label>${d.bimg?'<button type="button" class="chip" data-pf="nocover">Togli la foto</button>':''}</div>
   ${d.bimg?`<p class="note">${A.user?(GR.ok===false?'La foto resta su questo telefono finché sul server non c\'è il file '+GR_SQL+'.':'La vedono i tuoi amici e la possono segnalare: con 2 segnalazioni si nasconde finché un amministratore non la controlla.'):'Senza account la foto resta su questo dispositivo.'} Usa solo foto tue o libere.</p>`:''}</fieldset>
  <fieldset class="showsel"><legend>Badge in vetrina (fino a ${SHOW_MAX})</legend>${got.length?`<div class="chips">${got.map(b=>`<label class="chip"><input type="checkbox" name="show" value="${b.id}"${d.show.includes(b.id)?' checked':''}> ${b.icon} ${esc(b.name)}</label>`).join('')}</div>`:'<p class="note">Quando guadagni un badge puoi metterlo qui, sulla copertina.</p>'}</fieldset>
  ${A.err?`<p class="err">${esc(A.err)}</p>`:''}
  <div class="pfbtn"><button class="btn"${A.busy?' disabled':''}>${A.busy?'Salvo…':'Salva'}</button><button type="button" class="btn alt" data-pf="cancel">Annulla</button></div>
  ${login?'':'<p class="note">Senza account il profilo resta su questo dispositivo.</p>'}</form>`;
}

// titoli da scegliere, divisi per provenienza; vuoto = il titolo del livello
function tsel(cur){
 const T=titoli(),g=[['liv:','Livelli'],['esp:','Esami dei pianeti'],['badge:','Badge']],id=cur&&cur.id||'';
 return `<option value=""${id?'':' selected'}>Quello del livello (${esc(level().title)})</option>`+g.map(([p,n])=>{const L=T.filter(t=>t.id.startsWith(p));return L.length?`<optgroup label="${n}">${L.map(t=>`<option value="${esc(t.id)}"${t.id===id?' selected':''}>${esc(t.t)}</option>`).join('')}</optgroup>`:'';}).join('');
}
// foto: ritaglio quadrato al centro, 128×128 JPEG (circa 5–10 KB), così sta nel profilo e si vede anche offline
function shrink(file){
 return new Promise((ok,ko)=>{
  const img=new Image(),url=URL.createObjectURL(file);
  img.onload=()=>{const s=Math.min(img.width,img.height),c=document.createElement('canvas');c.width=c.height=128;
   c.getContext('2d').drawImage(img,(img.width-s)/2,(img.height-s)/2,s,s,0,0,128,128);URL.revokeObjectURL(url);ok(c.toDataURL('image/jpeg',.82));};
  img.onerror=()=>{URL.revokeObjectURL(url);ko(new Error('Immagine non leggibile.'));};img.src=url;
 });
}
const formVals=()=>{const f=$('panel').querySelector('form.pfe');if(f){draft.name=f.elements.name.value.trim();draft.role=f.elements.role.value.trim();draft.bio=f.elements.bio.value.trim();draft.banner=(f.querySelector('input[name=ban]:checked')||{}).value||draft.banner;draft.show=[...f.querySelectorAll('input[name=show]:checked')].map(i=>i.value).slice(0,SHOW_MAX);
 const tv=f.elements.titolo?.value||'',t=titoli().find(x=>x.id===tv);draft.titolo=t?{id:t.id,t:t.t}:null;}};

export function wireProfile(panel){
 panel.addEventListener('click',e=>{
  const b=e.target.closest('[data-pf]');if(!b||b.tagName==='FORM'||b.tagName==='INPUT')return;const k=b.dataset.pf;
  if(k==='edit'){editing=true;A.err='';A.msg='';draft={name:S.prof.name||'',role:S.prof.role||'',bio:S.prof.bio||'',avatar:S.prof.avatar||'',bimg:safeImg(S.prof.bimg),banner:S.prof.banner||'notte',show:(S.prof.show||[]).slice(),titolo:S.prof.titolo||null};renderProg();}
  else if(k==='cancel'){editing=false;A.err='';renderProg();}
  else if(k==='nophoto'){formVals();draft.avatar='';renderProg();}
  else if(k==='nocover'){formVals();draft.bimg='';renderProg();}
  else if(k==='mod'){pmod=b.dataset.v;renderProg();}
  else if(k==='flotta')openFleet(b.dataset.v);
  else if(k==='goal'){P.setGoal(+b.dataset.v);save();renderProg();panel.querySelector(`[data-pf=goal][data-v="${+b.dataset.v}"]`)?.focus();}
  else if(k==='noexam'){P.setExam(b.dataset.id,'');save();renderProg();toast('Data dell\'esame tolta');}
  else if(k==='pc'){PS.c=b.dataset.v;keepPS();renderProg();}
  else if(k==='rm'){PS.r=b.dataset.v==='regioni'?'regioni':'passi';keepPS();renderProg();panel.querySelector(`[data-pf=rm][data-v=${PS.r}]`)?.focus();}
  else if(k==='sat'){if(P.satById(b.dataset.id))openSat(b.dataset.id);}
  else if(k==='bone'){const c=[...P.corsi(),...P.corsiOspiti()].find(x=>x.id===PS.c)||P.corso(),s=P.satsOf(b.dataset.id,c)[0];if(s)openSat(s.id);}
  else if(k==='set')document.getElementById('set')?.click();
 });
 // simboli della sagoma: si aprono anche con Invio e Spazio
 panel.addEventListener('keydown',e=>{if(app.tab!=='prog'||(e.key!=='Enter'&&e.key!==' '))return;const g=e.target.closest('[data-pf][role=button]');if(g&&g===e.target){e.preventDefault();g.dispatchEvent(new MouseEvent('click',{bubbles:true}));}});
 panel.addEventListener('change',async e=>{
  const ex=e.target.closest('input[data-pf=exam]');
  if(ex){const v=/^\d{4}-\d{2}-\d{2}$/.test(ex.value)&&P.daysTo(ex.value)>0?ex.value:'';P.setExam(ex.dataset.id,v);save();renderProg();$('ex-'+ex.dataset.id)?.focus();toast(v?'Data dell\'esame salvata':'Data dell\'esame tolta');return;}
  // copertina e vetrina: anteprima subito; al massimo SHOW_MAX badge
  if(e.target.name==='ban'||e.target.name==='show'){
   const f=e.target.form,on=[...f.querySelectorAll('input[name=show]:checked')];
   if(on.length>SHOW_MAX){e.target.checked=false;toast('Al massimo '+SHOW_MAX+' badge in vetrina.');return;}
   const id=e.target.name+':'+e.target.value;formVals();renderProg();$('panel').querySelector(`input[name=${id.split(':')[0]}][value="${id.split(':')[1]}"]`)?.focus();return;
  }
  const cv=e.target.closest('input[data-pf="cover"]');
  if(cv&&cv.files[0]){formVals();try{draft.bimg=await shrinkBanner(cv.files[0]);}catch(x){toast(x.message);}renderProg();return;}
  const i=e.target.closest('input[data-pf="photo"]');if(!i||!i.files[0])return;
  formVals();try{draft.avatar=await shrink(i.files[0]);}catch(x){toast(x.message);}renderProg();
 });
 panel.addEventListener('submit',async e=>{
  const f=e.target.closest('form[data-pf="save"]');if(!f)return;e.preventDefault();formVals();
  // copertina, vetrina o titolo cambiati: da inviare a dextera_profili (li vedono gli amici)
  const card=x=>JSON.stringify([x.banner||'notte',x.show||[],(x.titolo&&x.titolo.id)||'',x.bimg||'']);
  if(card(draft)!==card(S.prof)){draft.ct=Date.now();draft.cu=1;}
  if(A.user&&!NAME_RE.test(draft.name)){A.err=NAME_RULE;renderProg();return;}
  await saveProfile({...draft});
  if(!A.err){editing=false;toast('Profilo salvato.');}
  renderProg();
 });
}
// il profilo si ridisegna quando cambia l'account: durante la modifica si tengono i campi già scritti
export function refreshProg(){if(app.tab!=='prog')return;if(editing)formVals();renderProg();}
