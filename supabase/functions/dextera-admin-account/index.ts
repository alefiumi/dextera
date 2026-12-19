// Edge Function di Supabase (Deno): la logica è in handler.ts (provata a parte).
// v0.269.0: conErrori è il gestore globale degli errori (risposta JSON con error_code e trace_id, log strutturato).
import { handle } from './handler.ts';
import { conErrori } from '../_shared/errori.ts';
import { corsHeaders } from '../_shared/stripe.ts';

/** Lettore dei segreti della funzione (solo per nome, con `Deno.env.get`). */
const env = (k: string) => Deno.env.get(k);
/**
 * Avvio della Edge Function con il gestore globale degli errori `conErrori`: un'eccezione diventa 500 `{error}` con
 * `x-dextera-trace` e le intestazioni CORS dell'app (`APP_URL` o il sito pubblicato).
 */
Deno.serve(conErrori((req) => handle(req, env), {
  modulo: 'Nuovi account',
  headers: (req) => corsHeaders(req.headers.get('origin'), env('APP_URL') || 'https://alefiumi.github.io/dextera/'),
}));
