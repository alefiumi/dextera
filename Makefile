# Test di Dextera (v0.269.0). Ogni target esce con un codice diverso da 0 se una prova fallisce (adatto alla CI).
#   make test              tutto quello che si può lanciare qui (unità, integrazione, contenuti, Deno se c'è, e2e se c'è Chrome)
#   make test-unit         unità (Node): errori, componente, ...
#   make test-integration  integrazione (Node): pacchetto calcolo, errori di Supabase; più Deno per le Edge Functions
#   make test-errors       solo le prove della gestione degli errori (unità + integrazione + e2e)
#   make test-contenuti    prove dei motori dei giochi e del validatore dei pacchetti (docs/)
#   make test-edge         Edge Functions (Deno)
#   make test-sql          prove SQL e RLS con PGlite (si saltano se PGlite manca: PGLITE_DIR=<cartella con node_modules>)
#   make test-e2e          end-to-end nel browser (Chrome headless; senza Chrome si salta)
NODE  ?= node
DENO  ?= deno
NODETEST = $(NODE) --no-warnings --test

.PHONY: test test-unit test-integration test-errors test-contenuti test-edge test-sql test-e2e help
.DEFAULT_GOAL := help

help:
	@sed -n 's/^#   //p' Makefile

test: test-unit test-integration test-contenuti test-sql test-e2e
	@echo "✅ Tutte le prove passate"

test-unit:
	$(NODETEST) tests/unit/*.test.mjs

test-integration:
	$(NODETEST) tests/integration/*.test.mjs
	@if command -v $(DENO) >/dev/null 2>&1; then $(MAKE) --no-print-directory test-edge; else echo "⏭  Deno non trovato: prove delle Edge Functions saltate"; fi

test-errors:
	$(NODETEST) tests/unit/errori*.test.mjs tests/integration/pacchetto-calcolo.test.mjs tests/integration/supabase-errori.test.mjs
	@if command -v $(DENO) >/dev/null 2>&1; then $(DENO) test -q tests/integration/edge-errori.test.ts; fi
	$(NODE) tests/e2e/pacchetto.e2e.mjs

test-contenuti:
	$(NODETEST) docs/pacchetti.test.mjs docs/giochi-luiss/*.test.mjs

test-sql:
	$(NODETEST) tests/sql/*.test.mjs

test-edge:
	$(DENO) test -q tests/integration/edge-errori.test.ts supabase/functions/_shared/paypal.test.ts supabase/functions/_shared/satispay.test.ts

test-e2e:
	$(NODE) tests/e2e/pacchetto.e2e.mjs
