// Componente unico per mostrare un errore (v0.269.0): riquadro nella pagina («inline»), avviso in sovrimpressione («toast») o pannello
// con l'elenco dei punti (errori multipli, issues[]). Stesso contratto informativo ovunque: titolo, spiegazione, dove, cosa fare, e i
// dettagli tecnici chiusi (codice, trace_id, ora) da copiare con un tocco. Stile in css/errori.css. Contratto: js/errori.js.
import {dettagliTesto} from './errori.js';

const E = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const ICO = {blocking: '⛔', warning: '⚠️', info: 'ℹ️'};
const NOME_G = {blocking: 'Da correggere', warning: 'Da controllare', info: 'Informazioni'};
const MAX_VISTI = 8;
const cache = new Map(); // trace_id → contratto, per «Copia i dettagli»

const dove = c => { const k = c.contesto || {}; return [k.modulo, k.operazione, k.file && `file «${k.file}»`, k.riga != null && `riga ${k.riga}`, k.campo && `campo «${k.campo}»`].filter(Boolean).join(' · '); };

function issuesHtml(iss){
 const ord = ['blocking', 'warning', 'info'];
 return ord.map(g => {
  const L = iss.filter(i => i.gravita === g); if (!L.length) return '';
  const li = i => `<li>${i.percorso ? `<span class="dxe-dove">${E(i.percorso)}</span> ` : ''}${E(i.percorso && i.messaggio.startsWith(i.percorso) ? i.messaggio.slice(i.percorso.length).replace(/^:\s*/, '') : i.messaggio)}</li>`;
  const vis = L.slice(0, MAX_VISTI).map(li).join(''), resto = L.slice(MAX_VISTI).map(li).join('');
  return `<div class="dxe-gr dxe-${g}"><p class="dxe-grt">${ICO[g]} ${NOME_G[g]} (${L.length})</p><ul>${vis}</ul>${resto ? `<details><summary>Mostra gli altri ${L.length - MAX_VISTI}</summary><ul>${resto}</ul></details>` : ''}</div>`;
 }).join('');
}

// HTML del componente. o.variante: 'inline' (di serie), 'toast', 'pannello'; o.id: id del riquadro (per il fuoco); o.riprova: data-a del pulsante «Riprova»
export function erroreHtml(c, o = {}){
 cache.set(c.trace_id, c); if (cache.size > 50) cache.delete(cache.keys().next().value);
 const v = o.variante || (c.issues && c.issues.length ? 'pannello' : 'inline');
 const g = c.gravita || 'blocking', w = dove(c);
 const role = g === 'blocking' ? 'alert' : 'status';
 return `<div class="dxerr dxe-${g} dxe-v-${v}" role="${role}"${o.id ? ` id="${E(o.id)}" tabindex="-1"` : ''} data-trace="${E(c.trace_id)}">
  <p class="dxe-t"><span aria-hidden="true">${ICO[g]}</span> ${E(c.titolo)}</p>
  <p class="dxe-s">${E(c.spiega)}</p>
  ${w ? `<p class="dxe-c"><span class="dxe-l">Dove:</span> ${E(w)}</p>` : ''}
  ${c.issues && c.issues.length ? issuesHtml(c.issues) : ''}
  ${c.azione ? `<p class="dxe-a"><span class="dxe-l">Cosa fare:</span> ${E(c.azione)}</p>` : ''}
  <div class="dxe-row">${c.retry && o.riprova ? `<button type="button" class="btn" data-a="${E(o.riprova)}">Riprova</button>` : ''}${v === 'toast' ? `<button type="button" class="btn" data-dxerr-chiudi aria-label="Chiudi l'avviso">Chiudi</button>` : ''}</div>
  <details class="dxe-det"><summary>Dettagli tecnici</summary>
   <dl><dt>Codice</dt><dd><code>${E(c.error_code)}</code></dd><dt>Trace</dt><dd><code>${E(c.trace_id)}</code></dd><dt>Ora</dt><dd>${E(c.timestamp)}</dd>${c.motivo ? `<dt>Motivo</dt><dd><code>${E(c.motivo)}</code></dd>` : ''}${c.causa ? `<dt>Causa</dt><dd><code>${E(c.causa)}</code></dd>` : ''}</dl>
   <button type="button" class="btn" data-dxerr-copia="${E(c.trace_id)}">Copia i dettagli</button> <span class="dxe-ok" aria-live="polite"></span>
  </details></div>`;
}

// avviso in sovrimpressione, in basso; uno alla volta (il nuovo sostituisce il vecchio)
export function toastErrore(c){
 if (typeof document === 'undefined') return;
 let box = document.getElementById('dxerr-toast');
 if (!box){ box = document.createElement('div'); box.id = 'dxerr-toast'; box.className = 'dxerr-toastbox'; document.body.appendChild(box); }
 box.innerHTML = erroreHtml(c, {variante: 'toast'});
 box.hidden = false;
}

// pulsanti «Copia i dettagli» e «Chiudi», per tutta la pagina (una volta)
export function installaUI(doc = typeof document !== 'undefined' ? document : null){
 if (!doc || doc.__dxErrUI) return; doc.__dxErrUI = true;
 doc.addEventListener('click', async ev => {
  const b = ev.target.closest && ev.target.closest('[data-dxerr-copia],[data-dxerr-chiudi]'); if (!b) return;
  if (b.hasAttribute('data-dxerr-chiudi')){ const t = b.closest('.dxerr-toastbox'); if (t){ t.hidden = true; t.innerHTML = ''; } return; }
  const c = cache.get(b.getAttribute('data-dxerr-copia')); if (!c) return;
  const ok = b.parentElement.querySelector('.dxe-ok');
  const t = dettagliTesto(c);
  let fatto = false;
  try { await navigator.clipboard.writeText(t); fatto = true; } catch (_) {}
  if (!fatto){ // ripiego: senza il permesso degli appunti (pagine incorporate, browser vecchi)
   const ta = doc.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0';
   doc.body.appendChild(ta); ta.select(); try { fatto = doc.execCommand('copy'); } catch (_) {} ta.remove(); b.focus();
  }
  if (ok) ok.textContent = fatto ? 'Copiati.' : 'Copia non riuscita: seleziona il testo qui sopra.';
 });
}
