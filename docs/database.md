# Database di Dextera (Supabase / PostgreSQL)

Questo documento descrive il database così come risulta dai file SQL in `supabase/migrations/` (110 file, dal 17/11/2026 al
27/02/2027 nel nome). Dove questo documento e i file SQL differiscono, **valgono i file SQL**. Il diario del progetto è `CLAUDE.md`.

Documenti collegati:
- [`docs/api.md`](api.md): funzioni RPC chiamate da app e gestionale, Edge Functions.
- [`docs/security-privacy.md`](security-privacy.md): sicurezza, GDPR, segreti.
- [`docs/multi-tenancy-domains.md`](multi-tenancy-domains.md): enti, galassie degli enti, domini propri.
- [`docs/gamification.md`](gamification.md): XP, serie, maestria, badge, Flotta.
- [`docs/universo.md`](universo.md), [`docs/pacchetti.md`](pacchetti.md), [`docs/errori.md`](errori.md): già esistenti.

Indice: 1. Regole generali · 2. Schemi · 3. Tabelle per area · 4. Modelli di RLS e permessi · 5. Indici notevoli ·
6. Job di pg_cron · 7. Conservazione dei dati e storage · 8. Funzioni da SQL Editor · 9. Elenco delle migrazioni · 10. TODO.

---

## 1. Regole generali

1. **Progetto condiviso con BodyMania.** Dextera usa lo stesso progetto Supabase e gli stessi account di BodyMania. Le tabelle di
   BodyMania (`profiles`, `friendships`, `game_results`, `mastery`, `badge_classes`, `badge_assertions`) sono in comune: Dextera non ne
   cambia la struttura per le sue funzioni. Le eccezioni scritte nei file sono poche e dichiarate:
   - `profiles` ha ricevuto colonne e regole negli 11 file del 2026-11-17…20 (di BodyMania);
   - `20270120090000_dextera_mondi.sql` riscrive la regola di lettura di `profiles` con `interno.si_vedono` (eccezione approvata dall'autore
     il 16/12/2026: chi esiste solo in un ente non compare nelle classifiche di BodyMania);
   - in `badge_classes` Dextera aggiunge solo righe nuove (`dx-…`, `sat1-<percorso>`…), non cambia quelle di sempre.
2. **Le funzioni nuove vanno in tabelle nuove**: di solito `dextera_*`, ma ci sono anche nomi senza prefisso nati prima della regola
   (`path_progress`, `review_items`, `fleet_days`, `crews`, `nodes`, `releases`, `products`, `entitlements`, `study_items`,
   `content_reviews`, `staff_role`, `answer_counts`, `error_reports`…).
3. **RLS su ogni tabella.** Tutte le 99 tabelle create dai file hanno `enable row level security` (alcune in cicli `execute format`, per
   esempio in `20261128090000_dextera_gruppi.sql`). Le tabelle lette solo da funzioni hanno la regola esplicita `nessun_accesso_diretto`
   (`using (false) with check (false)`), aggiunta dalla blindatura e dai file successivi.
4. **Blindatura** (`20261211090000_dextera_blindatura.sql`): ogni funzione `security definer` sta nello schema `interno` (non esposto
   dall'API REST); in `public` resta una **funzione ponte** con lo stesso nome, argomenti e permessi, `security invoker`, che chiama quella
   di `interno`. I controlli (`auth.uid()`, `private.solo_admin()`…) restano nelle funzioni di `interno`.
   **Regola**: dopo ogni file che crea o ricrea una funzione security definer in `public`, rieseguire la blindatura; i file più recenti
   scrivono direttamente in `interno` con il ponte e i permessi giusti.
5. **`(select auth.uid())`** invece di `auth.uid()` nelle regole (calcolato una volta per richiesta; `20261120100000_prestazioni_rls.sql`).
6. **safeupdate**: su Supabase l'estensione rifiuta `update` (e `delete`) senza `where`, anche nei trigger. Ogni update ha un `where`;
   dove serve tutto si scrive `where true` (es. `delete from public.nodes where true` in `20261205090000_dextera_struttura.sql`).
7. **File rieseguibili**: quasi tutti usano `if not exists`, `create or replace`, `drop … if exists` e sono in una transazione
   (`begin; … commit;`). Il Security Advisor segnala i `drop … if exists` come «operazioni distruttive»: è voluto.
8. **Ordine di pubblicazione**: l'autore applica il SQL **a mano** dallo SQL Editor **dopo** aver pubblicato l'app (che deve funzionare sia
   prima sia dopo il file). Eccezione storica: `20261126090000_dextera_percorsi.sql` cambia chiavi lette da app vecchie (vedi il file).
9. **Patch leggendo la definizione**: molti file aggiornano funzioni già esistenti con `pg_get_functiondef` + `replace` (e si fermano se la
   definizione non è quella attesa): `20261214…segreteria`, `20261219…superadmin`, `20270123…ente_ruoli`, `20270125…gestionale_ruoli`,
   `20270127…ruoli_personali`, `20270129…ente_galassie`, `20270209…corsi_prodotto`, `20270211…schede`, `20270214…permessi_corso`,
   `20270219…badge_parametro`, `20270221…editor_copie`, `20270222…editor_galassie`, `20270225…quesiti_campi`,
   `20270226…satellite_attivita`, `20270227…giochi_luiss`.

### Quando un file va rieseguito dopo un altro

Se si riapplica il file a sinistra, vanno rieseguiti (in ordine) i file a destra, perché riscrivono le stesse funzioni. Dai commenti in testa
ai file:

| Se si riapplica… | …rieseguire |
|---|---|
| un file che crea funzioni security definer in `public` | `20261211090000_dextera_blindatura.sql` |
| `20261206090000_dextera_domande.sql` | `20270103…catalogo`, `20270104…enti`, `20270118…enti_vetrina` e la catena di `private.nodo_campi` qui sotto |
| `20270103090000_dextera_catalogo.sql` | `20270104…enti`, `20270118…enti_vetrina`, `20270119…enti_offerta` |
| `20270204090000_dextera_vetrina_testi_link.sql` | `20270209…corsi_prodotto`, `20270211…schede`, `20270221…editor_copie`, `20270225…quesiti_campi`, `20270226…satellite_attivita` (catena di `private.nodo_campi` / `nodo_valido`) |
| `20270106…enti_marchio`, `20270111…enti_logo_scala` | `20270112…enti_solo`, `20270114…enti_app`, `20270115…enti_accesso`, `20270116…enti_avvio` |
| `20270125…gestionale_ruoli` (o `20270123…ente_ruoli`) | `20270127…ruoli_personali` |
| `20270127…`, `20270210…calendario`, `20270213…reel` | `20270214…permessi_corso`, poi `20270222…editor_galassie` |
| `20270121…ente_c2` o `20270123…ente_ruoli` | `20270219…badge_parametro` (e prima `20270218…badge_tipi`) |
| `20270212…video_schede` | `20270220…domande_likert` |
| `20261216…documenti` | `20270215…visti` |
| `20270223…editor_conf` | `20270224…editor_tipi`, `20270227…giochi_luiss` |
| `20261227…pacchetti_html` | `20270227…giochi_luiss` |

TODO / DA VERIFICARE: la tabella riassume i commenti dei file; non è stato provato rieseguire ogni catena su una copia del database.

---

## 2. Schemi

| Schema | Esposto dall'API | Contenuto |
|---|---|---|
| `public` | sì (REST e RPC) | tabelle, viste, funzioni ponte `security invoker` |
| `interno` | no | funzioni `security definer` vere (dalla blindatura) e funzioni di controllo come `interno.si_vedono`, `interno.doc_staff` |
| `private` | no | funzioni di servizio dei trigger e dei controlli (`private.e_admin`, `private.solo_admin`, `private.solo_segreteria`, `private.solo_superadmin`, `private.nodo_valido`, `private.oggi`…), job notturni; due tabelle con segreti cifrati (`private.dextera_ente_paypal`, `private.dextera_ente_satispay`) |
| `admin` | no | funzioni e viste solo per lo SQL Editor (sezione 8) |
| `storage` | (Supabase) | bucket e regole su `storage.objects` (sezione 7) |
| `auth` | (Supabase) | utenti; i file vi aggiungono solo il trigger `dextera_eventi_anonimi` e leggono `auth.users`/`auth.sessions` da funzioni definer |

---

## 3. Tabelle per area

Legenda «Chi legge/scrive»: **proprie** = RLS con `user_id = (select auth.uid())`; **funzioni** = nessun accesso diretto (RLS che nega
tutto o nessun grant), solo funzioni `security definer`. Le FK verso `auth.users` sono quasi tutte `on delete cascade` (i dati spariscono con
l'account), salvo dove indicato. TODO / DA VERIFICARE per ogni singola FK: il comportamento `on delete` non è stato controllato riga per riga.

### 3.1 Account e profilo (BodyMania, in comune)

| Tabella | Scopo | Chiave | Relazioni | Chi legge/scrive | File |
|---|---|---|---|---|---|
| `profiles` | nome utente, XP, serie, foto, ruolo, bio, cancellazione (`deleted_at`, `deleted_username`) | `id` | → `auth.users` | proprio profilo; gli iscritti vedono solo alcune colonne (grant per colonna) dei profili attivi e visibili (`interno.si_vedono`); update solo su colonne elencate | `20261117000000_schema.sql` (+ file 2026-11-17…20, `20270120…mondi`) |
| `friendships` | amicizie (in attesa / accettata) | `user_id, friend_id` | → `profiles` | i due; accetta solo chi riceve; update solo di `status` | `20261117000000_schema.sql` |
| `game_results` | partite finite (id generato dal client) | `id` | → `profiles` | proprie | idem |
| `mastery` | maestria 0–3 per voce | `user_id, item_id` | → `profiles` | proprie | idem |
| `badge_classes` | classi dei badge (Open Badges) | `id` | — | lettura per tutti; righe nuove solo da file/funzioni | idem |
| `badge_assertions` | badge assegnati | `id` | → `badge_classes`, `profiles` | proprie (insert e select) | idem |

Viste: `public_profiles`, `leaderboard`, `leaderboard_friends` (`security_invoker`, `20261120090000_viste_senza_definer.sql`);
`dextera_classifica_settimana` (`20261123090000_dextera_flotta.sql`). Funzioni `my_profile()` e `delete_my_account()` (security definer volute).

### 3.2 Percorso e progressi

| Tabella | Scopo | Chiave | Relazioni | Chi legge/scrive | File |
|---|---|---|---|---|---|
| `path_progress` | passi fatti, satelliti accesi, esami, per percorso | `user_id, percorso, node_id` (prima senza `percorso`) | → `auth.users` | proprie | `20261121090000_dextera_percorso.sql`, `20261126090000_dextera_percorsi.sql` |
| `dextera_settings` | obiettivo, scudi, date d'esame, pianeta | `user_id` | → `auth.users` | proprie | `20261121…percorso` |
| `error_reports` | segnalazioni di errori nei contenuti | `id` | → `auth.users` | proprie (insert con grant per colonna) | idem |
| `error_report_flags` | dati segnalati (conteggio) | `data_id` | — | lettura degli iscritti | idem |
| `dextera_studio` | «Cosa studi?» (percorso, corsi) | `user_id` | → `auth.users` | proprie | `20261125090000_dextera_studio.sql` |
| `dextera_percorsi_xp` | XP per percorso (vince il più alto) | `user_id, percorso` | → `auth.users` | proprie | `20261126…percorsi` |
| `answer_counts` | giuste e sbagliate per voce (statistiche) | `user_id, item_id` | → `auth.users` | proprie | `20270201090000_dextera_quiz_opzioni_errori.sql` |
| `dextera_visti` | «Leggi e guarda» letti (frequenza) | `user_id, galassia, satellite` | → `auth.users` | proprie: select, insert, delete; niente update; max 3000 righe | `20270215090000_dextera_visti.sql` |

Vista `admin.segnalazioni` (`20261121…percorso`).

### 3.3 Ripasso

| Tabella | Scopo | Chiave | Relazioni | Chi legge/scrive | File |
|---|---|---|---|---|---|
| `review_items` | calendario del ripasso a intervalli (vince il più recente, trigger) | `user_id, item_id` | → `auth.users` | proprie | `20261122090000_dextera_ripasso.sql` |

### 3.4 Flotta: casate, equipaggi, stagioni

| Tabella | Scopo | Chiave | Relazioni | Chi legge/scrive | File |
|---|---|---|---|---|---|
| `constellations` | casate (ambito `app`, `base`, percorso o `ente-<id>`; `macro`, archiviazione) | `id` | — | lettura iscritti | `20261123090000_dextera_flotta.sql`, `20261127…casate`, `20270120…mondi` |
| `constellation_members` | casata del percorso completo | `user_id` | → `auth.users`, `constellations` | propria (insert `user_id`, update `constellation_id`) | `20261123…flotta` |
| `dextera_casate` | casata grande e casate degli altri ambiti | `user_id, ambito` | → `auth.users`, `constellations` | proprie | `20261127090000_dextera_casate.sql` |
| `fleet_days` | punti e XP del giorno per percorso (tipi, `xp_tutto`, `mondo`) | `user_id, giorno, percorso` | → `auth.users`, `constellations` | proprie; lettura anche agli amici (`interno.si_vedono`); ultimi 35 giorni, max 300 punti | `20261123…flotta`, `20261126…`, `20261208…tabellone` |
| `season_scores` | punti delle casate per stagione e percorso (trigger) | `stagione, constellation_id, percorso` | → `constellations` | lettura iscritti | `20261123…flotta` |
| `seasons` | albo delle stagioni chiuse | `stagione` | → `constellations` | lettura iscritti | idem |
| `dextera_stagioni` | stagioni decise dal gestionale | `id` | → `auth.users` | funzioni | `20261210090000_dextera_gestionale2.sql` |
| `crews` | equipaggi (codice, membri_ids, obiettivo, percorso) | `id` | → `auth.users` | membri; capo e vice modificano; grant per colonna | `20261123…flotta`, `20270124…flotta_dextera` |
| `crew_members` | membri degli equipaggi | `crew_id, user_id` | → `crews`, `auth.users` | membri; si entra con il codice | `20261123…flotta` |
| `crew_weeks` | contributi della settimana per pianeta | `crew_id, user_id, settimana, pianeta` | → `crews` | proprie | idem |
| `crew_challenges` | sfide | `id` | → `crews` | membri | idem |
| `crew_challenge_answers` | risposte alle sfide (una volta) | `challenge_id, user_id` | → `crew_challenges` | membri | idem |
| `dextera_azioni` | azioni del tabellone (7 giorni, max 400 al giorno) | `id` | → `auth.users` | proprie (select, insert; niente update) | `20261208090000_dextera_tabellone.sql` |
| `dextera_flotta_conf` | interruttore delle casate delle galassie | `id` | → `auth.users` | funzioni | `20270124090000_dextera_flotta_dextera.sql` |

### 3.5 Gruppi e moderazione

| Tabella | Scopo | Chiave | Relazioni | Chi legge/scrive | File |
|---|---|---|---|---|---|
| `dextera_voto_finestre` | date del voto per stagione | `stagione` | — | funzioni | `20261128090000_dextera_gruppi.sql` |
| `dextera_voti` | voti per capo e vice | `stagione, constellation_id, user_id` | → `constellations`, `auth.users` | funzioni | idem |
| `dextera_capi` | capi e vice eletti | `stagione, constellation_id` | → `constellations`, `auth.users` | funzioni | idem |
| `dextera_bacheche` | annuncio e banner di casata o equipaggio | `id` | → `constellations`, `crews`, `auth.users` | funzioni | idem |
| `dextera_moderazione` | contenuti segnalati (stato, copia) | `id` | → `dextera_bacheche`, `auth.users` | funzioni | idem |
| `dextera_segnalazioni` | chi ha segnalato e perché | `moderazione_id, user_id` | → `dextera_moderazione` | funzioni | idem |
| `dextera_admin` | amministratori dell'app | `user_id` | → `auth.users` | funzioni (SQL Editor) | idem |

Vista `admin.segnalazioni_flotta`.

### 3.6 Notifiche

| Tabella | Scopo | Chiave | Relazioni | Chi legge/scrive | File |
|---|---|---|---|---|---|
| `dextera_notifiche` | notifiche dell'app e del server | `id`, unica `user_id, chiave` | → `auth.users` | proprie; l'app scrive solo le sue in gruppi permessi; 90 giorni, max 300, max 200 dall'app in 24 h | `20261209090000_dextera_notifiche.sql` |
| `dextera_avvisi` | messaggi dell'amministratore | `id` | → `auth.users` | funzioni | idem |

### 3.7 Gestionale, ruoli e registro

| Tabella | Scopo | Chiave | Relazioni | Chi legge/scrive | File |
|---|---|---|---|---|---|
| `staff_role` | ruoli (`admin`, `revisore`, `segreteria`), aree, `profilo` | `user_id` | → `auth.users` | funzioni; allineata a `dextera_admin` da trigger | `20261130090000_dextera_gestionale.sql`, `20261201…`, `20261214…`, `20270127…` |
| `dextera_superadmin` | super amministratori | `user_id` | → `dextera_admin` (cascade) | funzioni | `20261219090000_dextera_superadmin.sql` |
| `dextera_admin_note` | note dell'admin sulle segnalazioni | `tipo, rif` | → `auth.users` | funzioni | `20261130…gestionale` |
| `dextera_azzeramenti` | azzeramenti dei progressi | `id` | → `auth.users` | lettura dei propri (colonne scelte) | idem |
| `dextera_admin_azioni` | registro delle azioni sugli account | `id` | → `auth.users` | funzioni | `20261202090000_dextera_accesso.sql` |
| `dextera_registro` | registro generale del gestionale | `id` | → `auth.users` | funzioni | `20261210090000_dextera_gestionale2.sql` |
| `dextera_classi`, `dextera_classe_docenti`, `dextera_classe_studenti` | classi (codice, ente, archivio, cestino; `sblocco`/`frequenza` null = come l'offerta) e loro persone | `id`; `classe_id, user_id` | → `dextera_classi`, `auth.users` | funzioni | `20261210…gestionale2`, `20270104…enti` |
| `dextera_dispositivi` | conteggio anonimo per dispositivo (400 giorni) | `id` (a caso) | — | funzioni (`dextera_conta`, anche anon, max 1000 nuovi al giorno) | `20261210…`, `20261211…`, `20261213…` |
| `dextera_uso` | totali giornalieri del conteggio (800 giorni) | `giorno, installata, account, piattaforma` | — | funzioni | idem |
| `dextera_gestionale_conf` | voci del menu nascoste per ruolo, permessi del corso | `id` | → `auth.users` | funzioni | `20270126090000_dextera_gestionale_permessi.sql`, `20270214…` |
| `dextera_ruoli` | ruoli nuovi (ente o Dextera) con permessi | `id` | → `auth.users` | funzioni | `20270127090000_dextera_ruoli_personali.sql` |
| `dextera_cestino_conf` | giorni del cestino (1–365, di serie 30) | `id` | → `auth.users` | funzioni | `20270122090000_dextera_archivio_cestino.sql` |
| `dextera_cestino` | copie di ciò che si elimina (badge dell'ente, struttura) | `id` | → `auth.users` | funzioni | idem |

### 3.8 Revisioni dei contenuti

| Tabella | Scopo | Chiave | Relazioni | Chi legge/scrive | File |
|---|---|---|---|---|---|
| `content_reviews` | proposte dei docenti e decisioni | `id`; unica aperta per `docente, dato` | → `auth.users` | funzioni (`dextera_rev_*`, `dextera_admin_revisione*`, `dextera_correzioni()` anche anon) | `20261201090000_dextera_revisioni.sql`, `20261207…` |

### 3.9 Regole e badge

| Tabella | Scopo | Chiave | Relazioni | Chi legge/scrive | File |
|---|---|---|---|---|---|
| `dextera_regole_bozza` | bozza delle regole e dei badge | `id` | → `auth.users` | funzioni | `20261203090000_dextera_regole.sql` |
| `dextera_regole` | versioni pubblicate (immutabili) | `versione` | → `auth.users` | funzioni (`dextera_regole()` anche anon) | idem |
| `dextera_profili` | copertina, vetrina, titolo | `user_id` | → `auth.users` | propria; lettura agli amici visibili | `20261124090000_dextera_badge.sql` |
| `dextera_ente_badge` | badge dell'ente (tipo, soglia, parametro, ambito) | `id` | → `dextera_enti` | funzioni | `20270121090000_dextera_ente_c2.sql`, `20270218…`, `20270219…` |
| `dextera_ente_badge_assegnati` | badge dell'ente presi | `badge_id, user_id` | → `dextera_ente_badge` | funzioni | `20270121…` |

### 3.10 Studia, prodotti e accessi

| Tabella | Scopo | Chiave | Relazioni | Chi legge/scrive | File |
|---|---|---|---|---|---|
| `dextera_studia_conf` | interruttore della scheda Studia | `id` | → `auth.users` | funzioni | `20261204090000_dextera_studia.sql` |
| `products` | prodotti (corso, `corsi`, `ente`; per il negozio `tipo`, `evidenza` 1–9, `descrizione` ≤ 600) | `id` | — | funzioni | idem, `20270202…`, `20270209…`, `20270301…` |
| `dextera_negozio_conf` | vetrina e sezioni del negozio nascoste per ambito (`dextera`, `e:<ente>`, `c:<classe>`) | `ambito` | — | funzioni (`dextera_negozio_conf`, `dextera_negozio`, permessi in `private.negozio_puo`) | `20270228090000_dextera_pannello.sql` |
| `study_items` | testi e video (anche video delle schede, `ente`, `percorso`) | `id` | → `products`, `auth.users` | funzioni (`dextera_studia()`, `dextera_schede_video()`) | `20261204…`, `20270130…`, `20270212…` |
| `entitlements` | accessi ai prodotti (dal/al) | `id` | → `products`, `auth.users` | lettura delle proprie (senza nota) | `20261204…` |
| `dextera_pacchetti_prodotto` | prodotto che sblocca un pacchetto | `id` | → `products` | funzioni | `20261226090000_dextera_pacchetti_pagamento.sql` |

### 3.11 Struttura, domande e catalogo

| Tabella | Scopo | Chiave | Relazioni | Chi legge/scrive | File |
|---|---|---|---|---|---|
| `nodes` | bozza: righe per ambito (`mappa`, percorso, `domande`, `casi`, `catalogo`) | `ambito, id` | → `auth.users` | funzioni (campi e controlli in `private.nodo_campi`, `private.nodo_valido`) | `20261205090000_dextera_struttura.sql` + molti file successivi |
| `releases` | versioni pubblicate (immutabili) | `numero` | → `auth.users` | funzioni (`dextera_struttura()` anche anon) | idem |
| `dextera_editor_conf` | impostazioni dell'editor delle galassie | `id` | → `auth.users` | funzioni | `20270223090000_dextera_editor_conf.sql`, `20270224…` |

Il catalogo delle galassie (`20270103090000_dextera_catalogo.sql`) non ha una tabella sua: sono righe `ambito = 'catalogo'` di `nodes`.

### 3.12 Segreteria: anagrafica, iscrizioni, rate, ricevute, documenti, attestati

| Tabella | Scopo | Chiave | Relazioni | Chi legge/scrive | File |
|---|---|---|---|---|---|
| `dextera_anagrafica` | dati anagrafici (tutto facoltativo) | `user_id` | → `auth.users` | propria (grant per colonna); segreteria da funzioni | `20261214090000_dextera_segreteria.sql` |
| `dextera_offerte` | offerte (prezzo, rate, prodotto, classe, ente, prezzi speciali, metodi; `sblocco` `data`/`avanzamento` e `frequenza`, v0.272.0) | `id` | → `dextera_classi`, `products` | funzioni | `20261215090000_dextera_iscrizioni.sql`, `20270205…`, `20270206…` |
| `dextera_iscrizioni` | iscrizioni (stato, promo, metodo) | `id`; unica aperta per `user_id, offerta_id` | → `dextera_offerte`, `entitlements` | funzioni | idem |
| `dextera_rate` | rate da pagare e pagate | `id` | → `dextera_iscrizioni` | funzioni | idem |
| `dextera_ricevute` | ricevute (copia dei dati) | `numero` | → `dextera_rate`, `dextera_iscrizioni` | funzioni | idem |
| `dextera_ricevute_contatore` | numerazione per anno | `anno` | — | funzioni | idem |
| `dextera_ente_ricevute_contatore` | numerazione per ente e anno | `ente_id, anno` | → `dextera_enti` | funzioni | `20270106…enti_marchio` |
| `dextera_segreteria_conf` | intestazione, pagamento online, archivio, firmatario | `id` | → `auth.users` | funzioni | `20261215…`, `20261216…`, `20261217…` |
| `dextera_doc_tipi` | tipi di documento richiesti | `id` | → `auth.users` | funzioni | `20261216090000_dextera_documenti.sql` |
| `dextera_documenti` | documenti (storage o link) | `id` | → `dextera_doc_tipi` | funzioni | idem |
| `dextera_doc_da_cancellare` | file dello storage da togliere | `percorso` | — | funzioni | idem |
| `dextera_attestati` | attestati con codice di verifica (restano anche senza account: `user_id` null) | `id` | → `dextera_iscrizioni`, `dextera_offerte` | funzioni (`dextera_attestato_verifica` anche anon) | idem |

### 3.13 Pagamenti online

| Tabella | Scopo | Chiave | Relazioni | Chi legge/scrive | File |
|---|---|---|---|---|---|
| `dextera_pagamenti_online` | sessioni Stripe, ordini PayPal, pagamenti Satispay (`fornitore`, `conto`) | `id` (`cs_…`, `paypal_…`, `satispay_…`) | → `dextera_rate`, `dextera_iscrizioni` | funzioni (Edge Functions con chiave di servizio) | `20261217090000_dextera_stripe.sql`, `20270202…`, `20270207…`, `20270208…` |
| `dextera_stripe_collega` | stato OAuth di Stripe Connect (30 minuti, una volta) | `stato` | → `dextera_enti` | funzioni | `20270202090000_dextera_enti_stripe_prodotti.sql` |
| `private.dextera_ente_paypal` | credenziali PayPal dell'ente (Secret cifrato AES-GCM) | `ente` | → `dextera_enti` | solo funzioni (schema non esposto) | `20270207090000_dextera_paypal.sql` |
| `private.dextera_ente_satispay` | KeyId e chiave privata cifrata dell'ente | `ente` | → `dextera_enti` | solo funzioni | `20270208090000_dextera_satispay.sql` |

Le colonne Stripe dell'ente (`stripe_account`, `stripe_live`, `commissione`…) stanno in `dextera_enti`. Le chiavi di cifratura sono segreti
delle Edge Functions (solo per nome: vedi `docs/security-privacy.md`).

### 3.14 Enti

| Tabella | Scopo | Chiave | Relazioni | Chi legge/scrive | File |
|---|---|---|---|---|---|
| `dextera_enti` | ente: codice, posti, marchio, dominio, sigla, incassa, vetrina, app installata, metodi, Stripe | `id`; uniche `sigla`, `dominio`, `stripe_account` | → `auth.users` | funzioni (`dextera_ente_dominio`, `dextera_ente_app` anche anon) | `20270104090000_dextera_enti.sql` + `20270105…`–`20270208…` |
| `dextera_ente_percorsi` | galassie dell'ente e offerta | `ente_id, percorso` | → `dextera_enti` | funzioni | `20270104…`, `20270119…` |
| `dextera_ente_staff` | referente, collaboratore e altri ruoli | `ente_id, user_id` | → `dextera_enti` | funzioni (`private.ente_puo`, `private.ente_ruolo_puo`) | `20270104…`, `20270123…` |
| `dextera_ente_membri` | membri dell'ente | `ente_id, user_id` | → `dextera_enti` | funzioni | `20270104…` |

Approfondimento: `docs/multi-tenancy-domains.md`.

### 3.15 Pacchetti di contenuto

| Tabella | Scopo | Chiave | Relazioni | Chi legge/scrive | File |
|---|---|---|---|---|---|
| `dextera_pacchetti` | versioni dei pacchetti (manifesto, stato) | `id, versione`; unica pubblicata per `id` | → `auth.users` | funzioni (`dextera_pacchetti()` anche anon; controllo `private.pacchetto_valido`) | `20261221090000_dextera_pacchetti.sql` + `20261222…`–`20261228…`, `20270227…` |
| `dextera_pacchetti_galassia` | pacchetto legato a una galassia (quesiti privati) | `id` | → `auth.users` | funzioni | `20270107090000_dextera_quesiti_privati.sql` |

### 3.16 DEX

| Tabella | Scopo | Chiave | Relazioni | Chi legge/scrive | File |
|---|---|---|---|---|---|
| `dextera_dex_bozza` | bozza delle battute (diramazioni, animazioni, varianti) | `id` | → `auth.users` | funzioni (solo super) | `20261230090000_dextera_dex_battute.sql` + `20261231…`, `20270101…`, `20270110…`, `20270117…` |
| `dextera_dex` | versioni pubblicate | `versione` | → `auth.users` | funzioni (lettura anche anon) | idem |

### 3.17 Corso: calendario, schede, video, reel, visti

| Tabella | Scopo | Chiave | Relazioni | Chi legge/scrive | File |
|---|---|---|---|---|---|
| `dextera_lezioni` | lezioni dal vivo per classe (link, registrazione, `aperto_dal`) | `id` | → `dextera_classi` | funzioni (`dextera_mio_calendario`: link solo nella finestra giusta) | `20270210090000_dextera_calendario.sql` |
| `dextera_reel` | reel verticali (tratto di YouTube, domanda, visto) | `id` | → `auth.users` | funzioni (`dextera_reel(galassia)` anche anon, sblocco sul server) | `20270213090000_dextera_reel.sql` |
| `dextera_reel_conf` | reel accesi per galassia | `galassia` | → `auth.users` | funzioni | idem |

**Capire prima di memorizzare** (v0.275.0–v0.276.0): `dr` dei quesiti (ambito `domande`) e `ricordare` del passo sono campi di `nodes`
(`20270303100000_dextera_dati_ricordare.sql`, controllo `private.dato_ricordare_ok`). L'immagine dello studente è in `dextera_immagini`:

| Tabella | Scopo | Chiave | Relazioni | Chi legge/scrive | File |
|---|---|---|---|---|---|
| `dextera_immagini` | immagine personale per un «dato da ricordare» (testo ≤ 500) | `user_id, voce` | → `auth.users` (cascade) | **solo la persona** (select, insert, update di testo e data, delete; nessuna regola per lo staff); trigger `private.immagini_controllo` (testo ripulito, vuoto rifiutato, data nel futuro → adesso, max 3000) | `20270303110000_dextera_immagini.sql` |

**Livello 1 senza docente, fase 5** (v0.277.0, `docs/senza-docente/promemoria.md`): giorni e ora di studio.

| Tabella | Scopo | Chiave | Relazioni | Chi legge/scrive | File |
|---|---|---|---|---|---|
| `dextera_ritmo` | giorni (1–7, lunedì = 1) e ora 'HH:MM' dei promemoria di studio, `saltato` = «Non ora» | `user_id` | → `auth.users` (cascade) | **solo la persona** (select, insert, update di giorni, ora, saltato, data, delete); trigger `private.ritmo_controllo` (giorni senza doppioni e in ordine, data nel futuro → adesso) | `20270304090000_dextera_ritmo.sql` |

Le schede di «Leggi e guarda» sono campi `leggi`/`strategia` delle righe di `nodes` (`20270211…`); i video delle schede sono righe di
`study_items` con `scheda` (`20270212…`); i «visti» sono in `dextera_visti` (3.2).

### 3.18 Eventi e anonimizzazione

| Tabella | Scopo | Chiave | Relazioni | Chi legge/scrive | File |
|---|---|---|---|---|---|
| `dextera_eventi` | registro di risposte e azioni (formato vicino a xAPI) | `id` (dal telefono) | → `auth.users` (cascade, ma prima il trigger anonimizza) | proprie: solo select e insert; max 5000 al giorno; non più vecchie di 30 giorni; `ente` azzerato dal trigger se la persona non è membro di quell'ente | `20270216090000_dextera_eventi.sql`, `20270302090000_dextera_eventi_ente_membri.sql` |
| `dextera_eventi_anon` | eventi anonimi (anon_id, solo giorno, testi tolti) | `id` | — | funzioni (`dextera_eventi_statistiche`, almeno 5 persone; per un ente: eventi personali solo dei membri di oggi più gli anonimi con quell'ente) | `20270217090000_dextera_eventi_anon.sql`, `20270302090000_dextera_eventi_ente_membri.sql` |

Totale: **101 tabelle** create dai file (99 in `public`, 2 in `private`).

---

## 4. Modelli di RLS e permessi

| Modello | Come è scritto | Esempi |
|---|---|---|
| Solo le proprie righe | `using (user_id = (select auth.uid()))` per select/insert/update/delete | `path_progress`, `review_items`, `dextera_settings`, `dextera_studio`, `dextera_percorsi_xp`, `answer_counts`, `dextera_notifiche`, `dextera_azioni`, `dextera_visti`, `dextera_eventi` |
| Solo aggiunte (registro) | select e insert propri, nessun update/delete | `dextera_eventi`, `dextera_azioni`, `dextera_visti` (delete sì, update no) |
| Proprie + amici visibili | lettura se la persona è un amico accettato e `interno.si_vedono(a, b)` | `fleet_days`, `dextera_profili`, `profiles` |
| Lettura pubblica agli iscritti | `for select to authenticated using (true)` | `constellations`, `season_scores`, `seasons`, `error_report_flags`, `badge_classes` |
| Membri di un gruppo | `membri_ids` tenuto da trigger | `crews`, `crew_members`, `crew_challenges`, `crew_challenge_answers` |
| Nessun accesso diretto | RLS attiva, regola `nessun_accesso_diretto` (o nessuna regola e nessun grant), tutto da funzioni `security definer` in `interno` | quasi tutte le tabelle del gestionale, enti, iscrizioni, pagamenti, pacchetti, DEX, reel, lezioni, eventi anonimi |
| Grant per colonna | `grant insert (…)`/`grant update (…)`/`grant select (…)` solo su alcune colonne | `profiles` (select e update), `friendships` (update di `status`), `path_progress`, `fleet_days`, `crews`, `dextera_anagrafica`, `entitlements` |
| Trigger di controllo | `before insert/update` che pulisce, limita, rifiuta con `hint = 'dextera_*'` | `dextera_notifiche`, `dextera_azioni`, `dextera_visti`, `dextera_eventi`, `fleet_days`, `dextera_profili`, `dextera_anagrafica` |

Ruoli applicativi (controllati nelle funzioni, non ruoli PostgreSQL): utente, docente di classe, revisore, segreteria, amministratore,
super amministratore, staff dell'ente (referente, amministrazione, LDM, collaboratore, docente, ruoli nuovi). Funzioni chiave:
`private.e_admin(u)` (vale solo con sessione `aal2`, `20261212090000_dextera_mfa.sql`), `private.solo_admin()`, `private.solo_segreteria()`,
`private.solo_superadmin()`, `private.solo_ente(...)`, `private.ente_puo(...)`, `private.ente_ruolo_puo(...)`, `private.corso_galassia(...)`.

Attenzione (da `CLAUDE.md`, v0.126.2): non usare `upsert` sulle tabelle con permesso di update solo su alcune colonne (l'upsert riscrive
anche `user_id`).

---

## 5. Indici notevoli

I file creano 151 indici. Quasi tutti sono sulle FK (`*_da`, `user_id`) per i controlli dell'Advisor. Quelli che contano per il funzionamento:

| Indice | Tabella | Perché |
|---|---|---|
| `content_reviews_aperta` (unico, `where stato = 'proposta'`) | `content_reviews` | una sola proposta aperta per docente e dato |
| `content_reviews_pubbliche` (parziale) | `content_reviews` | correzioni accettate non ancora entrate nei file |
| `dextera_notifiche_chiave` (unico) | `dextera_notifiche` | la stessa notifica da più dispositivi è una sola |
| `dextera_iscrizioni_aperta` (unico, `where stato in ('richiesta', 'attiva', 'sospesa')`) | `dextera_iscrizioni` | una sola iscrizione aperta per persona e offerta |
| `dextera_rate_scadenza` (`where pagata_il is null`) | `dextera_rate` | promemoria delle rate |
| `dextera_documenti_percorso` (unico, parziale) | `dextera_documenti` | un file dello storage per documento |
| `dextera_attestati_iscrizione` (unico, non revocati) | `dextera_attestati` | un attestato valido per iscrizione |
| `dextera_pacchetti_uno` (unico, `where stato = 'pubblicato'`) | `dextera_pacchetti` | una sola versione pubblicata per pacchetto |
| `dextera_enti_sigla`, `dextera_enti_dominio`, `dextera_enti_stripe` (unici, parziali) | `dextera_enti` | sigla, dominio e account Stripe non condivisi |
| `dextera_ruoli_nome` (unico su `tipo, lower(btrim(nome))`) | `dextera_ruoli` | nomi dei ruoli non doppi |
| `crews_membri` (GIN su `membri_ids`) | `crews` | regole di accesso degli equipaggi |
| `fleet_days_casata`, `fleet_days_macro`, `fleet_days_mondo` (parziale `mondo like 'ente-%'`) | `fleet_days` | conteggi delle casate |
| `error_reports_dato` (`where stato = 'aperta'`) | `error_reports` | segnalazioni aperte per dato |
| `dextera_eventi_utente/oggetto/galassia/ente` | `dextera_eventi` | letture del gestionale e statistiche |
| `dextera_eventi_anon_*` | `dextera_eventi_anon` | statistiche per domanda |
| `dextera_reel_galassia` (`galassia, ordine, id`) | `dextera_reel` | elenco dei reel |
| `dextera_lezioni_inizio` | `dextera_lezioni` | promemoria ogni 10 minuti |
| `dextera_dispositivi_primo` / `_ultimo` | `dextera_dispositivi` | tetto giornaliero e pulizia |

Elenco completo: `grep -hoiE "create (unique )?index [^;]*" supabase/migrations/*.sql`.

---

## 6. Job di pg_cron

Dai `cron.schedule` dei file (orari in UTC). Ogni file crea il job solo se l'estensione c'è (`if exists … cron`).

| Job | Orario | Funzione | File |
|---|---|---|---|
| `bodymania-pulisci-cancellati` | 03:17 ogni giorno | `admin.pulisci_cancellati()` | `20261119120000_cancellazione_ripristino.sql` |
| `dextera-chiudi-stagione` | 00:30 ogni giorno (prima: il 1° del mese) | `admin.chiudi_stagione()` | `20261123…flotta`, riprogrammato da `20261210…gestionale2` |
| `dextera-chiudi-voti` | 00:40 ogni giorno | `private.chiudi_voti_scaduti()` | `20261128…gruppi` |
| `dextera-promemoria-rate` | 06:45 ogni giorno | `private.promemoria_rate()` | `20261215…iscrizioni` |
| `dextera-promemoria-documenti` | 06:50 ogni giorno | `private.promemoria_documenti()` | `20261216…documenti` |
| `dextera-acquisti-abbandonati` | 03:40 ogni giorno | `private.acquisti_abbandonati()` | `20261229…acquisto_diretto` |
| `dextera-pulisci-cestino` | 03:25 ogni giorno | `private.cestino_pulisci()` | `20270122…archivio_cestino` |
| `dextera-promemoria-lezioni` | ogni 10 minuti | `private.promemoria_lezioni()` | `20270210…calendario` |
| `dextera-eventi-anonimi` | 03:05 ogni giorno | `private.anonimizza_inattivi()` | `20270217…eventi_anon` |

TODO / DA VERIFICARE: che tutti i job esistano davvero sul server (`select jobname, schedule from cron.job;`).

---

## 7. Conservazione dei dati, cancellazione, storage

| Dato | Regola | Dove |
|---|---|---|
| Account | `delete_my_account()` mette `deleted_at`, blocca l'accesso, chiude le sessioni; dopo **30 giorni** `admin.pulisci_cancellati()` cancella `auth.users` e a cascata il resto | `20261119120000…`, `20261119130000_nome_libero.sql` |
| Eventi | anonimizzati dopo **1 anno** senza eventi né accessi (`private.anonimizza_inattivi`) e sempre prima della cancellazione di `auth.users` (trigger `dextera_eventi_anonimi`) | `20270217…` |
| Cestino | dopo `dextera_cestino_conf.giorni` (30 di serie, 1–365) la pulizia notturna cancella; ciò che non si può cancellare torna in archivio | `20270122…` |
| Notifiche | 90 giorni, max 300 per persona | `20261209…` |
| `fleet_days` | si accettano solo gli ultimi 35 giorni | `20261123…` |
| `dextera_azioni` | 7 giorni, max 400 in 24 ore | `20261208…` |
| `dextera_dispositivi` / `dextera_uso` | 400 / 800 giorni | `20261211…` |
| `dextera_eventi` | non più vecchi di 30 giorni all'invio; max 5000 al giorno; `ente` solo dei membri | `20270216…`, `20270302…` |
| `dextera_visti` | max 3000 righe a testa | `20270215…` |
| Attestati | restano verificabili dopo la cancellazione dell'account (`user_id` null) | `20261216…` |

**Bucket dello storage** (creati dai file con `insert into storage.buckets … on conflict`):

| Bucket | Pubblico | Limite | Tipi | File |
|---|---|---|---|---|
| `dextera-documenti` | no | 5 MB | PDF, JPEG, PNG, WebP | `20261216…documenti` (regola `dextera_documenti_staff`: solo segreteria e amministratori) |
| `dextera-pacchetti` | sì | 1 MB, poi 3 MB | immagini, poi `.glb`, HTML, JS, CSS | `20261221…`, `20261222…`, `20261227…` |
| `dextera-pacchetti-privati` | no | 3 MB | immagini e `.glb` (poi anche HTML…) | `20261226…`, `20261227…` |
| `dextera-dex` | sì | 512 KB, poi 2 MB | immagini, poi GIF e JSON | `20270102…`, `20270110…` |

I file nello storage non si cancellano dal SQL: `dextera_doc_da_cancellare` li mette in coda e li toglie il gestionale.

**Backup**: TODO / DA VERIFICARE. Il repository non dice nulla sui backup di Supabase (progetto sul piano gratuito: controllare nel
pannello che cosa offre il piano e se serve un'esportazione periodica, per esempio `pg_dump`). Nessuna procedura di ripristino è scritta.

---

## 8. Funzioni da usare dallo SQL Editor

Schema `admin` (non esposto) e poche funzioni di `public` senza permessi per gli iscritti:

| Funzione | Cosa fa | File |
|---|---|---|
| `admin.aggiungi_admin('email')` | rende amministratore (`dextera_admin`, allineato a `staff_role`) | `20261128…gruppi` |
| `admin.aggiungi_superadmin('email')` / `admin.togli_superadmin('email')` | nomina o toglie un super amministratore | `20261219…superadmin` |
| `admin.azzera_mfa('email')` | toglie i fattori della verifica in due passaggi (telefono perso) | `20261212…mfa` |
| `admin.ripristina_account('email')` | annulla una cancellazione in corso | `20261119120000…`, `20261119130000…` |
| `admin.cancella_definitivamente('email')` | cancella subito un account in cancellazione | `20261119120000…` |
| `admin.pulisci_cancellati()` | cancella gli account oltre i 30 giorni (lo fa pg_cron) | idem |
| `admin.chiudi_stagione(stagione)` | chiude una stagione (lo fa pg_cron) | `20261123…` e seguenti |
| `public.dextera_modera_admin(id, 'rimuovi'\|'approva')` | decide su un contenuto segnalato (nessun permesso agli iscritti) | `20261128…gruppi` |

Viste: `admin.account_in_cancellazione`, `admin.segnalazioni`, `admin.segnalazioni_flotta`.

---

## 9. Migrazioni in ordine

Generato da `ls supabase/migrations/`. Le date nel nome sono l'ordine di applicazione, non il giorno del rilascio.

**BodyMania (in comune)**
- `20261117000000_schema` · `20261117120000_profilo_badge` · `20261118090000_amici_classifiche` · `20261118150000_badge_3d` ·
  `20261119090000_badge_moduli` · `20261119100000_privacy_sicurezza` · `20261119120000_cancellazione_ripristino` ·
  `20261119130000_nome_libero` · `20261120090000_viste_senza_definer` · `20261120100000_prestazioni_rls` · `20261120110000_trigger_privato`

**Percorso, ripasso, Flotta, profilo (fasi 1–6)**
- `20261121_dextera_percorso` · `20261122_ripasso` · `20261123_flotta` · `20261124_badge` · `20261125_studio` · `20261126_percorsi` ·
  `20261127_casate` · `20261128_gruppi` · `20261129_mcb`

**Gestionale (rilasci 1–5) e sicurezza**
- `20261130_gestionale` · `20261201_revisioni` · `20261202_accesso` · `20261203_regole` · `20261204_studia` · `20261205_struttura` ·
  `20261206_domande` · `20261207_revisione_domande` · `20261208_tabellone` · `20261209_notifiche` · `20261210_gestionale2` ·
  `20261211_blindatura` · `20261212_mfa` · `20261213_conta_vera`

**Segreteria, pagamenti, ruoli**
- `20261214_segreteria` · `20261215_iscrizioni` · `20261216_documenti` · `20261217_stripe` · `20261218_account` · `20261219_superadmin` ·
  `20261220_luiss`

**Pacchetti**
- `20261221_pacchetti` · `20261222_pacchetti_3d` · `20261223_pacchetti_elimina` · `20261224_pacchetti_ambiti` ·
  `20261225_pacchetti_giochi3d` · `20261226_pacchetti_pagamento` · `20261227_pacchetti_html` · `20261228_pacchetti_vetrina` ·
  `20261229_acquisto_diretto`

**DEX**
- `20261230_dex_battute` · `20261231_dex_super` · `20270101_dex_rami` · `20270102_dex_immagini` · (`20270110_dex_animazioni`,
  `20270117_dex_varianti` più avanti)

**Catalogo ed enti**
- `20270103_catalogo` · `20270104_enti` · `20270105_enti_nomi` · `20270106_enti_marchio` · `20270107_quesiti_privati` ·
  `20270108_enti_logo_scuro` · `20270109_enti_colore_scuro` · `20270110_dex_animazioni` · `20270111_enti_logo_scala` ·
  `20270112_enti_solo` · `20270113_conta_domini` · `20270114_enti_app` · `20270115_enti_accesso` · `20270116_enti_avvio` ·
  `20270117_dex_varianti` · `20270118_enti_vetrina` · `20270119_enti_offerta` · `20270120_mondi` · `20270121_ente_c2` ·
  `20270122_archivio_cestino` · `20270123_ente_ruoli` · `20270124_flotta_dextera` · `20270125_gestionale_ruoli` ·
  `20270126_gestionale_permessi` · `20270127_ruoli_personali` · `20270128_ente_cruscotto` · `20270129_ente_galassie` ·
  `20270130_ente_studia` · `20270131_ente_materie` · `20270201_quiz_opzioni_errori`

**Vendite degli enti**
- `20270202_enti_stripe_prodotti` · `20270203_galassie_vetrina_modelli` · `20270204_vetrina_testi_link` ·
  `20270205_enti_offerte_prezzi` · `20270206_metodi_pagamento` · `20270207_paypal` · `20270208_satispay`

**Corso Standard ABA**
- `20270209_corsi_prodotto` · `20270210_calendario` · `20270211_schede` · `20270212_video_schede` · `20270213_reel` ·
  `20270214_permessi_corso` · `20270215_visti`

**Registro e gamification degli enti (G1–G5)**
- `20270216_eventi` · `20270217_eventi_anon` · `20270218_badge_tipi` · `20270219_badge_parametro` · `20270220_domande_likert`

**Editor delle galassie e dei tipi di contenuto, giochi LUISS**
- `20270221_editor_copie` · `20270222_editor_galassie` · `20270223_editor_conf` · `20270224_editor_tipi` ·
  `20270225_quesiti_campi` · `20270226_satellite_attivita` · `20270227_giochi_luiss`

**Pannello delle galassie e negozio**
- `20270228_pannello` · `20270301_negozio` (dopo quello del pannello)
- `20270303_sblocco_offerta` (Livello 1 senza docente: sblocco e frequenza per offerta o classe; applicato dall'autore il 20/12/2026, dopo la pubblicazione della v0.272.0; `docs/senza-docente/piano.md`)

**Correzioni**
- `20270302_eventi_ente_membri` (l'ente degli eventi solo per i membri; dopo `20270216` e `20270217`; applicato il 19/12/2026)

**Capire prima di memorizzare** (applicati dall'autore il 20/12/2026, dopo la pubblicazione della v0.276.0)
- `20270303100000_dextera_dati_ricordare` (`dr` e `ricordare` in `nodes`; se si riapplica `20270204…`–`20270226…` va rieseguito)
- `20270303110000_dextera_immagini` (tabella `dextera_immagini`, RLS sulla persona)

**Livello 1 senza docente, fase 5** (TODO / DA VERIFICARE: da applicare dall'autore dopo la pubblicazione della v0.277.0)
- `20270304090000_dextera_ritmo` (tabella `dextera_ritmo`, RLS sulla persona; senza il file la scelta resta sul dispositivo)

**Sicurezza** (da applicare: l'app non cambia, si può applicare quando si vuole)
- `20270304100000_classi_docente_interno` (`dextera_classi_docente()` security definer passa in `interno`, in public il ponte security invoker: avviso 0029 del Security Advisor del 20/12/2026; prova `tests/sql/classi-docente.test.mjs`)

(Nei nomi abbreviati qui sopra manca `090000_dextera`: il nome vero è per esempio `20261121090000_dextera_percorso.sql`.)

Quali file sono applicati sul server: `CLAUDE.md` tiene lo stato («applicato dall'autore il …»). TODO / DA VERIFICARE: non c'è una tabella
delle migrazioni applicate (i file non passano da `supabase db push`); controllare sul server quando serve.

---

## 10. TODO / DA VERIFICARE

- Backup e ripristino del database (piano gratuito di Supabase): nessuna procedura nel repository.
- Elenco dei file effettivamente applicati sul server (si applicano a mano; non c'è uno storico delle migrazioni).
- Presenza reale dei job di pg_cron (`cron.job`).
- Comportamento `on delete` di ogni FK (qui riassunto come «cascade quasi ovunque»).
- Le catene «se si riapplica X, rieseguire Y» (sezione 1) vengono dai commenti dei file: non provate tutte insieme.
- La regola dello storage `dextera_documenti_staff`: il file avvisa che dallo SQL Editor potrebbe non crearsi; va controllata nel pannello.
