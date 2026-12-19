// Integrazione: errori con la forma vera di supabase-js (PostgrestError, AuthApiError, FunctionsHttpError/FetchError) e i testi
// dei hint del gestionale (le tabelle HINT dei moduli) → contratto valido, codice giusto, messaggio senza dettagli interni.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {normalizza, contratto, CODICI} from '../../js/errori.js';
import {controlla} from '../helpers/schema.mjs';

const SCHEMA = JSON.parse(fs.readFileSync(new URL('../../docs/errori.schema.json', import.meta.url)));
class AuthApiError extends Error { constructor(m, s, c){ super(m); this.name = 'AuthApiError'; this.status = s; this.code = c; } }
class FunctionsFetchError extends Error { constructor(){ super('Failed to send a request to the Edge Function'); this.name = 'FunctionsFetchError'; } }

// hint scritti nelle migrazioni SQL: ognuno deve avere una traduzione nelle tabelle del gestionale o dell'app, oppure ricadere su una
// categoria sensata (mai «errore interno»)
const hintSql = () => {
 const dir = new URL('../../supabase/migrations/', import.meta.url), H = new Set();
 for (const f of fs.readdirSync(dir)) for (const m of fs.readFileSync(new URL(f, dir), 'utf8').matchAll(/hint\s*=\s*'(dextera_[a-z0-9_]+)'/g)) H.add(m[1]);
 return [...H];
};

const casi = [
 [{message: 'duplicate key value violates unique constraint "crews_codice_key"', code: '23505', details: 'Key (codice)=(ABC) already exists.', hint: null}, 'DATI_CONFLITTO_DUPLICATO'],
 [{message: 'permission denied for function dextera_admin_x', code: '42501', details: null, hint: null}, 'AUTH_PERMESSO_NEGATO'],
 [{message: 'Could not find the function public.dextera_ente_x(p_ente) in the schema cache', code: 'PGRST202', details: null, hint: 'Perhaps you meant…'}, 'SERVER_CONFIG_SQL_MANCANTE'],
 [{message: 'JWT expired', code: 'PGRST301', details: null, hint: null}, 'AUTH_SESSIONE_SCADUTA'],
 [{message: 'serve la verifica in due passaggi', code: 'P0001', details: null, hint: 'dextera_mfa'}, 'AUTH_VERIFICA_RICHIESTA'],
 [new AuthApiError('Invalid login credentials', 400, 'invalid_credentials'), 'AUTH_CREDENZIALI_ERRATE'],
 [new AuthApiError('Email rate limit exceeded', 429, 'over_email_send_rate_limit'), 'RETE_LIMITE_TROPPE_RICHIESTE'],
 [new FunctionsFetchError(), 'RETE_TECNICO_IRRAGGIUNGIBILE'],
 [{message: 'Edge Function returned a non-2xx status code', name: 'FunctionsHttpError', status: 502}, 'SERVER_TECNICO_INTERNO'],
];

test('errori di supabase-js → codici e contratto valido', () => {
 for (const [e, atteso] of casi){
  const c = contratto(normalizza(e, {modulo: 'Gestionale', operazione: 'prova'}));
  assert.equal(c.error_code, atteso, JSON.stringify(e.message));
  assert.deepEqual(controlla(SCHEMA, c), [], atteso);
  assert.doesNotMatch(c.spiega + c.titolo + c.azione, /PGRST|23505|42501|JWT|schema cache|Key \(/, atteso);
 }
});

test('ogni hint dextera_* delle migrazioni diventa un errore operativo o di configurazione, mai un bug', () => {
 const H = hintSql();
 assert.ok(H.length > 50, 'hint trovati: ' + H.length);
 for (const h of H){
  const c = contratto(normalizza({message: 'x', code: 'P0001', hint: h}));
  assert.notEqual(c.error_code, 'APP_BUG_INATTESO', h);
  assert.ok(['operativo', 'tecnico'].includes(c.categoria));
  if (c.categoria === 'tecnico') assert.ok(['SERVER_CONFIG_SQL_MANCANTE', 'RETE_LIMITE_TROPPE_RICHIESTE'].includes(c.error_code), h + ' → ' + c.error_code);
  assert.equal(c.motivo, h);
 }
});

test('il gestionale traduce gli hint con le sue tabelle', async () => {
 // errText di admin/admin.js usa normalizza(e, ctx, {hints: HINT}): qui la stessa chiamata con un hint vero dei pacchetti
 const src = fs.readFileSync(new URL('../../admin/pacchetti.js', import.meta.url), 'utf8');
 const m = /dextera_pk_formato:'([^']+)'/.exec(src);
 assert.ok(m, 'PK_HINT ha dextera_pk_formato');
 const c = contratto(normalizza({message: 'x', code: 'P0001', hint: 'dextera_pk_formato'}, {}, {hints: {dextera_pk_formato: m[1]}}));
 assert.equal(c.spiega, m[1]);
});

test('codici del catalogo: nessun doppione di titolo per la stessa categoria con gravità diverse', () => {
 const visti = new Map();
 for (const [k, d] of Object.entries(CODICI)){ const t = d.cat + '|' + d.titolo; if (visti.has(t)) assert.equal(CODICI[visti.get(t)].g, d.g, k); visti.set(t, k); }
});
