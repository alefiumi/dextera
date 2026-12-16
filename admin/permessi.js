/* «🔐 Ruoli e permessi» (v0.208.0, file supabase/migrations/20270126090000_dextera_gestionale_permessi.sql; scelta dell'autore del 16/12/2026).
   Solo per il super amministratore: per ogni ruolo quali voci del menu vede. Si possono solo togliere voci a quelle del ruolo; i permessi veri
   restano sul server. Il super vede sempre tutto; cruscotto e panoramica dell'ente non si tolgono. */
let H=null;
export function initPermessi(h){H=h;}
const e_=s=>H.esc(s);
const SQL='supabase/migrations/20270126090000_dextera_gestionale_permessi.sql';
export const DEF_NASCOSTE={admin:['str','uni','pk']};
const RUOLI_DX=[['admin','Amministratore'],['segreteria','Segreteria']];
const RUOLI_EN=[['referente','Referente'],['amministrazione','Amministrazione'],['ldm','LDM'],['collaboratore','Collaboratore']];
const SEZ_EN=[['pers','👥 Persone e staff'],['stud','📋 Studenti'],['cls','🏫 Classi'],['cas','✨ Casate'],['badge','🏅 Badge'],['priv','🔒 Privacy'],
 ['arc','🗄 Archivio'],['vista','🌐 Cosa si vede'],['soldi','🧾 Incassi']];
// voci nascoste di un ruolo (senza il file: le scelte della v0.207.0)
export const nascosteDi=(V,r)=>((V.gconf?V.gconf.nascoste:DEF_NASCOSTE)||{})[r]||[];
function tabella(titolo,ruoli,righe,voci,nasc,nota){
 return `<section class="box" aria-labelledby="pm-${e_(ruoli[0][0])}"><h3 id="pm-${e_(ruoli[0][0])}">${titolo}</h3><p class="small mut">${nota}</p>
  <div class="tw"><table><thead><tr><th scope="col">Voce</th>${ruoli.map(([,t])=>`<th scope="col">${e_(t)}</th>`).join('')}</tr></thead><tbody>
  ${righe.filter(([k])=>ruoli.some(([r])=>(voci[r]||[]).includes(k))).map(([k,t])=>`<tr><th scope="row">${e_(t)}</th>${ruoli.map(([r,rt])=>(voci[r]||[]).includes(k)
    ?`<td><input type="checkbox" name="${e_(r+':'+k)}" aria-label="${e_(t.replace(/^\S+ /,'')+': '+rt)}"${(nasc[r]||[]).includes(k)?'':' checked'}></td>`:'<td class="mut" aria-label="non è del ruolo">—</td>').join('')}</tr>`).join('')}
  </tbody></table></div></section>`;
}
export function permessiHtml(nomi){
 const V=H.V,g=V.gconf;
 if(!g)return `<div class="box"><h2>🔐 Ruoli e permessi</h2><p class="msg err">Sul server manca il file ${SQL}: l'autore deve applicarlo dallo SQL Editor (dopo aver pubblicato l'app 0.208.0). Intanto valgono le scelte della v0.207.0.</p></div>`;
 const nasc=V.pmDraft||g.nascoste||{},righe=Object.entries(nomi).filter(([k])=>k!=='dash');
 return `<div class="box"><h2>🔐 Ruoli e permessi</h2>
  <p class="small mut">Scegli quali voci del menu vede ogni ruolo. Si possono solo togliere voci a quelle che il ruolo può avere (il trattino): chi non vede una voce non può usarla dal gestionale, ma i permessi del server restano quelli del ruolo. Il super amministratore vede sempre tutto; il cruscotto e la panoramica dell'ente ci sono per tutti.</p></div>
  <form id="pmform">
  ${tabella('Dextera',RUOLI_DX,righe,g.voci,nasc,'Amministratori e segreteria di Dextera. DEX e questa sezione sono solo del super amministratore.')}
  ${tabella('Persone degli enti',RUOLI_EN,SEZ_EN,g.voci,nasc,'Le voci del menu di chi lavora in un ente. Una funzione spenta nel contratto dell\'ente toglie comunque la sua voce. Il docente vede solo «Le mie classi».')}
  <div class="row"><button class="btn acc">Salva</button><button type="button" class="btn" data-a="pmdef">Torna alle scelte iniziali</button></div></form>`;
}
const leggi=f=>{const g=H.V.gconf,n={};for(const [r,L] of Object.entries(g.voci||{})){const x=L.filter(k=>{const c=f.elements.namedItem(r+':'+k);return c&&!c.checked;});if(x.length)n[r]=x;}return n;};
async function salva(n,msg){
 const {data,error}=await H.V.sb.rpc('dextera_admin_gestionale_conf_salva',{p_nascoste:n});
 if(error){H.status(H.errText(error),true);return;}
 H.V.gconf=data;H.V.pmDraft=null;H.render();H.say(msg);
}
export async function permessiClick(a){
 if(a!=='pmdef')return false;
 if(!confirm('Tornare alle scelte iniziali? All\'amministratore mancano Struttura, Universo e Pacchetti; gli altri ruoli vedono tutte le loro voci.'))return true;
 await salva(DEF_NASCOSTE,'Scelte iniziali ripristinate.');return true;
}
export async function permessiSubmit(f){
 if(f.getAttribute('id')!=='pmform')return false;
 await salva(leggi(f),'Permessi salvati: valgono dal prossimo accesso di ognuno (o ricaricando la pagina).');return true;
}
