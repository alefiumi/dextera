// Avvisi di Satispay dal conto di un ente (v0.220.0, file SQL 20270208090000_dextera_satispay.sql). L'indirizzo lo mette
// dextera-satispay-checkout in ogni pagamento: …/functions/v1/dextera-satispay-webhook?ente=<id>&payment_id=<id del pagamento>.
// Satispay lo chiama con GET a ogni cambio di stato, senza dire lo stato: va pubblicata senza il controllo del token e non si fida
// dell'avviso, ma rilegge il pagamento da Satispay con la chiave dell'ente (un id inventato non esiste sul conto dell'ente).
// Accettato → rata pagata con la ricevuta; annullato o scaduto → pagamento chiuso. Risposta 2xx, altrimenti Satispay riprova (3 volte).
import { ENTE } from '../_shared/paypal.ts';
import { contoFirma, controlla, ID_SP } from '../_shared/satispay.ts';
import type { Env } from '../_shared/stripe.ts';

/**
 * Edge Function `dextera-satispay-webhook`: avvisi di Satispay dal conto di un ente (vedi il commento di testa).
 * Autenticazione: nessuna; l'avviso non è firmato, quindi lo stato si rilegge sempre da Satispay con la chiave dell'ente.
 * @module
 */
/** Risposta JSON con lo stato dato (senza CORS: la chiama solo Satispay). */
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/**
 * Handler HTTP: `GET` (o `POST`) `?ente=<id>&payment_id=<uuid>`.
 * Invariante: 2xx = niente da riprovare; 5xx = errore temporaneo (Satispay riprova).
 * @param req Richiesta HTTP.
 * @param env Lettore dei segreti: `PAYPAL_CHIAVE`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`.
 * @param fetchFn `fetch` da usare.
 * @returns 200 JSON con il risultato di `controlla` (`{stato, ricevuta?}`), 200 `{ignorato: 'scollegato' | 'pagamento'}`;
 *   testo semplice 405 `metodo`, 400 `richiesta non valida`, 500 con il codice d'errore del conto, di Satispay o del database.
 * Effetti collaterali: RPC `dextera_satispay_conto` e `dextera_stripe_evento` (chiave di servizio); lettura firmata del pagamento da Satispay.
 * @throws Errori di rete di `fetchFn`.
 */
export async function handle(req: Request, env: Env, fetchFn: typeof fetch = fetch): Promise<Response> {
  if (req.method !== 'GET' && req.method !== 'POST') return new Response('metodo', { status: 405 });
  const q = new URL(req.url).searchParams;
  const ente = q.get('ente') || '', id = q.get('payment_id') || '';
  if (!ENTE.test(ente) || !ID_SP.test(id)) return new Response('richiesta non valida', { status: 400 });

  const cf = await contoFirma(env, fetchFn, ente);
  // ente scollegato: l'avviso non serve più (risposta 200, così Satispay non riprova)
  if ('errore' in cf) return cf.errore === 'dextera_satispay_scollegato' ? json(200, { ignorato: 'scollegato' }) : new Response(cf.errore, { status: 500 });
  const c = await controlla(env, fetchFn, cf.conto.live, cf.firma, id, null);
  // errore temporaneo (Satispay o database): Satispay riprova; pagamento non trovato o non nostro: niente da fare
  if ('errore' in c) return c.errore === 'dextera_satispay_pagamento' ? json(200, { ignorato: 'pagamento' }) : new Response(c.errore, { status: 500 });
  return json(200, c);
}
