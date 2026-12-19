// End-to-end (Chrome headless): carica i pacchetti veri e uno rotto nel componente del gestionale e controlla quello che vede
// l'utente. Serve Google Chrome (CHROME=percorso per cambiarlo); senza Chrome la prova si salta con il codice 0 e lo dice.
// node tests/e2e/pacchetto.e2e.mjs
import {spawn} from 'node:child_process';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CHROME = process.env.CHROME || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(p => fs.existsSync(p));
if (!CHROME){ console.log('⏭  Chrome non trovato: prova e2e saltata (CHROME=percorso per indicarlo).'); process.exit(0); }
const PORT = 8000 + Math.floor(Math.random() * 900), DBG = 9300 + Math.floor(Math.random() * 600);
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fallite = 0; const ok = (c, m) => { console.log((c ? '✅ ' : '❌ ') + m); if (!c) fallite++; };

const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], {cwd: ROOT, stdio: 'ignore'});
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'dextera-e2e-'));
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=' + DBG, '--user-data-dir=' + prof, '--no-first-run', 'about:blank'], {stdio: 'ignore'});
const fine = code => { try { chrome.kill(); } catch {} try { srv.kill(); } catch {} try { fs.rmSync(prof, {recursive: true, force: true}); } catch {} process.exit(code); };
process.on('uncaughtException', e => { console.error('❌ ' + (e && e.message)); fine(1); });

try {
 for (let i = 0; i < 60; i++){ try { await fetch(`http://127.0.0.1:${PORT}/index.html`); break; } catch { await sleep(150); } }
 let page; for (let i = 0; i < 80 && !page; i++){ try { page = (await (await fetch(`http://127.0.0.1:${DBG}/json`)).json()).find(t => t.type === 'page'); } catch { await sleep(250); } }
 const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
 let id = 0; const pend = {}, errori = [];
 ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pend[d.id]){ pend[d.id](d); delete pend[d.id]; }
  if (d.method === 'Runtime.exceptionThrown') errori.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); };
 const send = (method, params = {}) => new Promise(r => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({id: i, method, params})); });
 const ev = async e => { const r = await send('Runtime.evaluate', {expression: e, awaitPromise: true, returnByValue: true}); return r.result?.result?.value; };
 const until = async (e, ms = 10000) => { for (let t = 0; t < ms; t += 150){ if (await ev(e)) return true; await sleep(150); } return false; };
 await send('Runtime.enable'); await send('Page.enable'); await send('DOM.enable');
 await send('Page.navigate', {url: `http://127.0.0.1:${PORT}/tests/e2e/pagina-pacchetti.html`});
 ok(await until('window.__pronto===true'), 'pagina di prova pronta');
 const carica = async file => {
  const doc = await send('DOM.getDocument', {depth: -1});
  const q = await send('DOM.querySelector', {nodeId: doc.result.root.nodeId, selector: '#pkfile'});
  await send('DOM.setFileInputFiles', {nodeId: q.result.nodeId, files: [file]});
  return until(`!!document.querySelector('#pk-esito')`);
 };
 const testo = () => ev(`document.getElementById('v').innerText`);
 const annulla = () => ev(`(document.querySelector('[data-a="pkannulla"]')||{click(){}}).click(),true`);

 // 1. il pacchetto dello screenshot: ora si legge
 ok(await carica(path.join(ROOT, 'docs/giochi-luiss/pacchetti/luiss-calcolo.zip')), 'luiss-calcolo.zip: esito mostrato');
 let t = await testo();
 ok(!/not iterable|Pacchetto non letto/.test(t), 'luiss-calcolo.zip: niente più «number 10 is not iterable»');
 ok(/Calcolo a mente/.test(t) && !!(await ev(`!document.querySelector('[data-a="pksave"]').disabled`)), 'luiss-calcolo.zip: letto, valido, «Salva» attivo');
 await annulla();

 // 2. tutti gli altri pacchetti LUISS
 for (const z of fs.readdirSync(path.join(ROOT, 'docs/giochi-luiss/pacchetti')).filter(f => f.endsWith('.zip') && f !== 'luiss-calcolo.zip')){
  await carica(path.join(ROOT, 'docs/giochi-luiss/pacchetti', z));
  ok(!(await ev(`!!document.querySelector('.dxerr.dxe-blocking')`)) && !!(await ev(`!!document.querySelector('[data-a="pksave"]:not([disabled])')`)), z + ': letto senza errori');
  await annulla();
 }

 // 3. pacchetto calcolo rotto (manifesto JSON con più errori): pannello con issues[]
 const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dextera-e2e-pk-'));
 const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/giochi-luiss/pacchetti/luiss-calcolo/dextera-pack.json')));
 man.attivita[0] = {...man.attivita[0], livello: 9, domande: 'dieci'}; man.attivita[1] = {...man.attivita[1], modo: 'a occhio'};
 fs.writeFileSync(path.join(tmp, 'dextera-pack.json'), JSON.stringify(man));
 await carica(path.join(tmp, 'dextera-pack.json'));
 const pan = await ev(`(()=>{const p=document.querySelector('.dxerr.dxe-v-pannello');return p?{t:p.querySelector('.dxe-t').innerText,role:p.getAttribute('role'),gr:p.querySelector('.dxe-grt')?.innerText,li:p.querySelectorAll('.dxe-blocking li').length,dove:p.querySelector('.dxe-c')?.innerText,det:p.querySelector('.dxe-det').open,codice:p.querySelector('.dxe-det code').textContent}:null})()`);
 ok(pan && /Il pacchetto ha degli errori/.test(pan.t), 'rotto: titolo «Il pacchetto ha degli errori»');
 ok(pan && pan.role === 'alert' && pan.li >= 3 && /Da correggere \(\d+\)/.test(pan.gr), 'rotto: elenco dei punti da correggere (' + (pan && pan.li) + ')');
 ok(pan && /Pacchetti · Controllo del pacchetto · file «dextera-pack.json»/.test(pan.dove), 'rotto: «Dove» con modulo, operazione e file');
 ok(pan && pan.det === false && pan.codice === 'PACCHETTO_VALIDAZIONE_CONTENUTO', 'rotto: dettagli tecnici chiusi con il codice' + (pan ? ' (' + pan.det + ' ' + pan.codice + ')' : ''));
 ok(!!(await ev(`document.querySelector('[data-a="pksave"]').disabled`)), 'rotto: «Salva» spento');
 await annulla();

 // 4. manifesto non JSON: errore operativo, niente stack
 fs.writeFileSync(path.join(tmp, 'dextera-pack.json'), '{ non è json');
 await carica(path.join(tmp, 'dextera-pack.json'));
 t = await ev(`document.querySelector('#pk-esito').innerText`);
 ok(/Manifesto non valido/.test(t) && /Cosa fare:/.test(t), 'JSON rotto: «Manifesto non valido» con l\'azione');
 ok(!/\bat\s\S+\.js:\d+/.test(t), 'JSON rotto: nessuno stacktrace nel testo');
 ok(!!(await ev(`document.activeElement&&document.activeElement.id==='pk-esito'`)), 'JSON rotto: il fuoco va sull\'esito');
 fs.rmSync(tmp, {recursive: true, force: true});

 ok(errori.length === 0, 'nessuna eccezione nella pagina' + (errori.length ? ': ' + errori[0] : ''));
 ws.close();
} catch (e) { ok(false, 'prova interrotta: ' + (e && e.message)); }
console.log(fallite ? `\n${fallite} controlli falliti` : '\nTutti i controlli passati');
fine(fallite ? 1 : 0);
