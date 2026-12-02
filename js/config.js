/* Progetto Supabase. Qui va solo la chiave pubblica (anon): è fatta per stare nel browser, i dati li proteggono
   le regole di accesso per riga (supabase/migrations/). La chiave service_role non va mai messa qui.
   Lasciati vuoti, l'app funziona solo in locale e la sezione Account dice che non è configurata. */
export const SUPABASE_URL='https://zxtamxgmvtgvpgngecyz.supabase.co';
export const SUPABASE_KEY='sb_publishable_TX6utfAEciZVfzuAQU6zcQ_yP3Twnjg';
/* Chiave del sito di Cloudflare Turnstile (pubblica): controllo anti-robot di accesso e registrazione (js/captcha.js).
   La chiave segreta sta solo nel pannello di Supabase (Authentication → Attack Protection). Vuota = nessun controllo. */
export const TURNSTILE_KEY='0x4AAAAAAGcm3FhtKHoh_Dfh';
