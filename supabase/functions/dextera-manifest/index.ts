// Edge Function di Supabase (Deno): la logica è in handler.ts (provata a parte con handler.test.ts).
import { handle } from './handler.ts';

Deno.serve((req) => handle(req, (k) => Deno.env.get(k)));
