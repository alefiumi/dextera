// Integrazione (Deno): gestore globale delle Edge Functions (supabase/functions/_shared/errori.ts). deno test tests/integration/edge-errori.test.ts
import { assert, assertEquals, assertMatch } from 'jsr:@std/assert@1';
import { conErrori, rispostaErrore } from '../../supabase/functions/_shared/errori.ts';

const STACK = /\n\s+at\s|\.ts:\d+:\d+/;
const RE_TRACE = /^dx-[0-9a-z]+-[0-9a-f]{10}$/;

Deno.test('eccezione non gestita → 500 con il contratto, trace nell\'intestazione, niente stack', async () => {
  const errs: string[] = []; const orig = console.error; console.error = (s: string) => errs.push(s);
  try {
    const h = conErrori(() => { throw new TypeError('number 10 is not iterable'); }, { modulo: 'Prova', headers: () => ({ 'Access-Control-Allow-Origin': 'https://x' }) });
    const r = await h(new Request('https://f.test/functions/v1/prova', { method: 'POST' }));
    assertEquals(r.status, 500);
    assertEquals(r.headers.get('Access-Control-Allow-Origin'), 'https://x');
    const b = await r.json();
    assertEquals(b.error.error_code, 'SERVER_TECNICO_INTERNO');
    assertEquals(b.error.categoria, 'tecnico');
    assertEquals(b.error.contesto.modulo, 'Prova');
    assertMatch(b.error.trace_id, RE_TRACE);
    assertEquals(r.headers.get('x-dextera-trace'), b.error.trace_id);
    const t = JSON.stringify(b);
    assert(!STACK.test(t) && !t.includes('iterable'), t);
    // il log ha lo stesso trace_id e lo stack
    const log = JSON.parse(errs[0]);
    assertEquals(log.trace_id, b.error.trace_id);
    assert(log.stack.includes('TypeError'));
  } finally { console.error = orig; }
});

Deno.test('risposta riuscita: passa com\'è, con x-dextera-trace (anche quello mandato dal client)', async () => {
  const h = conErrori(() => new Response('ok'));
  const r = await h(new Request('https://f.test/x', { headers: { 'x-dextera-trace': 'dx-abc-0123456789' } }));
  assertEquals(await r.text(), 'ok');
  assertEquals(r.headers.get('x-dextera-trace'), 'dx-abc-0123456789');
});

Deno.test('rispostaErrore: errore previsto con il vecchio campo «errore» per le pagine di prima', async () => {
  const r = rispostaErrore('DATI_CONFLITTO_DUPLICATO', { legacy: 'dextera_account_esiste', contesto: { modulo: 'Nuovi account' } });
  assertEquals(r.status, 409);
  const b = await r.json();
  assertEquals(b.errore, 'dextera_account_esiste');
  assertEquals(b.error.error_code, 'DATI_CONFLITTO_DUPLICATO');
  assertEquals(b.error.motivo, 'dextera_account_esiste');
  assertEquals(b.error.issues, []);
});
