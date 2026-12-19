// Edge Function di Supabase (Deno): la logica è in handler.ts (provata a parte con handler.test.ts).
import { handle } from './handler.ts';

/**
 * Avvio della Edge Function: passa ogni richiesta a `handle` di handler.ts con `Deno.env.get` come lettore dei segreti.
 * Le eccezioni non gestite le trasforma Deno in una risposta 500 (qui non c'è `conErrori`).
 */
Deno.serve((req) => handle(req, (k) => Deno.env.get(k)));
