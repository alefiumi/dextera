// deno test supabase/functions/dextera-manifest/handler.test.ts
import { handle } from './handler.ts';

const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const env = (k: string) => ({ SUPABASE_URL: 'https://x.supabase.co', SUPABASE_ANON_KEY: 'anon' } as Record<string, string>)[k];
const finto = (app: unknown, ok = true) => (async (_u: string | URL | Request, init?: RequestInit) => {
  const b = JSON.parse(String(init?.body || '{}'));
  if (b.p_host !== 'edu.ente.it') return new Response('null', { status: 200 });
  return new Response(JSON.stringify(app), { status: ok ? 200 : 404 });
}) as typeof fetch;
const get = (q: string, f: typeof fetch) => handle(new Request('https://x.supabase.co/functions/v1/dextera-manifest' + q), env, f);
const eq = (a: unknown, b: unknown, m: string) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`); };

Deno.test('manifest dell\'ente con «con Dextera»', async () => {
  const r = await get('?d=edu.ente.it', finto({ nome: 'Ente', breve: 'Ente', icona: PNG, icona_m: PNG, colore: '#0a4987', sfondo: '#ffffff', senza_dextera: false }));
  eq(r.status, 200, 'stato'); eq(r.headers.get('content-type'), 'application/manifest+json; charset=utf-8', 'tipo');
  eq(r.headers.get('access-control-allow-origin'), '*', 'cors');
  const m = await r.json();
  eq([m.name, m.short_name, m.start_url, m.scope, m.id, m.theme_color], ['Ente – con Dextera', 'Ente', 'https://edu.ente.it/', 'https://edu.ente.it/', '/', '#0a4987'], 'campi');
  eq(m.icons.map((i: any) => i.purpose + ' ' + i.src), ['any https://x.supabase.co/functions/v1/dextera-manifest?d=edu.ente.it&f=icona',
    'maskable https://x.supabase.co/functions/v1/dextera-manifest?d=edu.ente.it&f=icona_m'], 'icone');
});
Deno.test('senza «con Dextera»', async () => {
  const m = await (await get('?d=edu.ente.it', finto({ nome: 'Ente', icona: PNG, senza_dextera: true }))).json();
  eq([m.name, m.icons.length], ['Ente', 1], 'nome e icone');
});
Deno.test('dominio sconosciuto o file SQL mancante: Dextera', async () => {
  const m = await (await get('?d=altro.it', finto(null))).json();
  eq([m.name, m.icons[0].src], ['Dextera – il percorso dell\'anatomia', 'https://altro.it/icons/icon-192.png'], 'sconosciuto');
  const m2 = await (await get('?d=edu.ente.it', finto({ message: 'no' }, false))).json();
  eq(m2.short_name, 'Dextera', 'sql mancante');
});
Deno.test('icone: immagine, ripiego e rinvio', async () => {
  const r = await get('?d=edu.ente.it&f=favicon', finto({ nome: 'Ente', icona: PNG }));
  eq([r.status, r.headers.get('content-type')], [200, 'image/png'], 'favicon dall\'icona');
  eq(Array.from(new Uint8Array(await r.arrayBuffer())).slice(0, 4), [0x89, 0x50, 0x4e, 0x47], 'byte PNG');
  const r2 = await get('?d=edu.ente.it&f=icona', finto({ nome: 'Ente' }));
  eq([r2.status, r2.headers.get('location')], [302, 'https://edu.ente.it/icons/icon-512.png'], 'rinvio');
});
Deno.test('richieste non valide', async () => {
  eq((await get('?d=<script>', finto(null))).status, 400, 'dominio');
  eq((await get('?d=edu.ente.it&f=../x', finto(null))).status, 400, 'file');
  eq((await handle(new Request('https://x/f?d=a.it', { method: 'POST' }), env, finto(null))).status, 405, 'metodo');
});
