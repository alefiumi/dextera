// Manifest e icone dell'app installata dal dominio di un ente (file SQL 20270114090000_dextera_enti_app.sql, scheda dell'ente nel gestionale,
// riquadro «📱 App installata»). L'app aperta da un dominio che non è github.io (js/marchio.js) dice al browser di prendere da qui:
//   GET ?d=<dominio>               manifest (application/manifest+json)
//   GET ?d=<dominio>&f=icona       icona 512×512 (anche per iPhone)
//   GET ?d=<dominio>&f=icona_m     icona con il margine per Android (maskable)
//   GET ?d=<dominio>&f=favicon     favicon (senza: l'icona)
// I dati li dà dextera_ente_app(dominio) con la chiave pubblica (gli stessi del marchio, visibili anche senza account): niente segreti.
// Dominio sconosciuto, ente non valido, file SQL mancante: il manifest di Dextera con le icone di Dextera di quel dominio.
// Pubblica, «Verify JWT» spento (il browser scarica il manifest senza token). Nessun import da _shared: index.ts e handler.ts bastano, si pubblica anche dal pannello.
/**
 * Edge Function `dextera-manifest`: manifest e icone dell'app installata dal dominio di un ente (vedi il commento di testa).
 * Pubblica, senza token e senza segreti: usa solo la chiave anon.
 * @module
 */
export type Env = (k: string) => string | undefined;

const DOM = /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/;
const IMG = /^data:(image\/(?:png|jpeg));base64,([A-Za-z0-9+/=]+)$/;
const CACHE = 'public, max-age=600';
const DESCR = 'Percorso guidato di anatomia: passi brevi, giochi, atlante 2D e 3D. Funziona anche offline.';

/** Dati dell'app dell'ente come li dà `dextera_ente_app` (immagini come URL `data:` PNG o JPEG); `null` = nessun ente valido. */
type App = { nome?: string; breve?: string | null; icona?: string | null; icona_m?: string | null; favicon?: string | null;
  sfondo?: string | null; colore?: string | null; senza_dextera?: boolean } | null;

/** Tipo MIME di un'immagine `data:` (PNG o JPEG); `image/png` se manca o non è riconosciuta. */
const tipo = (u: string | null | undefined) => (u && IMG.exec(u)?.[1]) || 'image/png';

/**
 * Costruisce il manifest web dell'app per un dominio.
 * @param host Dominio dell'ente (già controllato con `DOM`); `start_url`, `scope` e icone di ripiego stanno su `https://<host>/`.
 * @param app Dati dell'ente, oppure `null` per il manifest di Dextera.
 * @param self Indirizzo di questa funzione, per i link delle icone dell'ente (`?d=<host>&f=icona|icona_m`).
 * @returns Oggetto del manifest (nome al massimo 60 caratteri, nome breve 15; «– con Dextera» tranne con `senza_dextera`).
 */
export function manifest(host: string, app: App, self: string) {
  const base = `https://${host}/`, q = (f: string) => `${self}?d=${encodeURIComponent(host)}&f=${f}`;
  if (!app) {
    return { id: '/', name: 'Dextera – il percorso dell\'anatomia', short_name: 'Dextera', description: DESCR, lang: 'it', start_url: base, scope: base,
      display: 'standalone', orientation: 'portrait', background_color: '#f6f4ef', theme_color: '#312e81',
      icons: [{ src: base + 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: base + 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: base + 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] };
  }
  const nome = String(app.nome || 'Dextera').slice(0, 60);
  const icons = app.icona
    ? [{ src: q('icona'), sizes: '512x512', type: tipo(app.icona), purpose: 'any' },
      ...(app.icona_m ? [{ src: q('icona_m'), sizes: '512x512', type: tipo(app.icona_m), purpose: 'maskable' }] : [])]
    : [{ src: base + 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: base + 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }];
  return { id: '/', name: app.senza_dextera ? nome : `${nome} – con Dextera`, short_name: String(app.breve || nome).slice(0, 15),
    description: app.senza_dextera ? DESCR : `${nome}, con Dextera. ${DESCR}`, lang: 'it', start_url: base, scope: base,
    display: 'standalone', orientation: 'portrait', background_color: app.sfondo || '#ffffff', theme_color: app.colore || '#312e81', icons };
}

/**
 * Decodifica una stringa base64 in byte.
 * @throws Se `b64` non è base64 valido (`atob`). DA VERIFICARE: l'eccezione arriva fino a Deno (500), non c'è un gestore in index.ts.
 */
function bytes(b64: string) {
  const s = atob(b64), out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

/**
 * Handler HTTP: `GET`/`HEAD ?d=<dominio>[&f=manifest|icona|icona_m|favicon]`, `OPTIONS` per CORS (`Access-Control-Allow-Origin: *`).
 * Autenticazione: nessuna («Verify JWT» spento).
 * @param req Richiesta HTTP.
 * @param env Lettore delle variabili: `SUPABASE_URL`, `SUPABASE_ANON_KEY`.
 * @param fetchFn `fetch` da usare.
 * @returns 200 manifest `application/manifest+json`; 200 immagine con il suo tipo e `Content-Length`; 302 verso
 *   `https://<dominio>/icons/…` se l'ente non ha l'icona; 204 per OPTIONS; testo semplice 405 `metodo`, 400 `dominio` (formato o oltre
 *   120 caratteri), 400 `file`. Con HEAD nessun corpo. `Cache-Control: public, max-age=600`.
 * Effetti collaterali: RPC `dextera_ente_app` con la chiave anon; un suo errore (rete, file SQL mancante) dà il manifest di Dextera.
 */
export async function handle(req: Request, env: Env, fetchFn: typeof fetch = fetch): Promise<Response> {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS' };
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('metodo', { status: 405, headers: cors });
  const u = new URL(req.url), host = (u.searchParams.get('d') || '').toLowerCase().trim(), f = u.searchParams.get('f') || 'manifest';
  if (!DOM.test(host) || host.length > 120) return new Response('dominio', { status: 400, headers: cors });
  if (!['manifest', 'icona', 'icona_m', 'favicon'].includes(f)) return new Response('file', { status: 400, headers: cors });

  const sb = env('SUPABASE_URL') || '', key = env('SUPABASE_ANON_KEY') || '';
  let app: App = null;
  try {
    const r = await fetchFn(`${sb}/rest/v1/rpc/dextera_ente_app`, {
      method: 'POST', headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_host: host }),
    });
    if (r.ok) app = await r.json();
  } catch { /* rete o file SQL mancante: Dextera */ }

  if (f === 'manifest') {
    const body = JSON.stringify(manifest(host, app, `${sb}/functions/v1/dextera-manifest`));
    return new Response(req.method === 'HEAD' ? null : body, { headers: { ...cors, 'Content-Type': 'application/manifest+json; charset=utf-8', 'Cache-Control': CACHE } });
  }
  const src = f === 'favicon' ? (app?.favicon || app?.icona) : f === 'icona_m' ? (app?.icona_m || app?.icona) : app?.icona;
  const m = src ? IMG.exec(src) : null;
  if (!m) {
    // nessuna icona dell'ente: quella di Dextera sul dominio dell'ente
    const alt = `https://${host}/icons/${f === 'favicon' ? 'icon-192.png' : 'icon-512.png'}`;
    return new Response(null, { status: 302, headers: { ...cors, Location: alt, 'Cache-Control': CACHE } });
  }
  const b = bytes(m[2]);
  return new Response(req.method === 'HEAD' ? null : b, { headers: { ...cors, 'Content-Type': m[1], 'Content-Length': String(b.length), 'Cache-Control': CACHE } });
}
