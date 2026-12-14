-- Dextera: pacchetti di contenuto, giochi HTML (Dextera v0.163.0). Spiegazione in docs/pacchetti.md, «Giochi HTML».
-- Da applicare dall'autore dallo SQL Editor DOPO aver pubblicato l'app 0.163.0 e dopo 20261226090000_dextera_pacchetti_pagamento.sql.
-- Si può rieseguire.
--
-- Motore «html»: un gioco con il suo codice (.html, .js, .css più immagini), caricato solo dagli amministratori (come ogni pacchetto).
-- L'app lo fa girare isolato: pagina gioco/index.html con una CSP senza rete e il gioco in un iframe con sandbox (origine opaca).
--   private.pacchetto_valido   accetta il motore «html» (con il file .html iniziale elencato in «file», «dati» ≤ 64 KB) e i file .html,
--                              .js, .css solo nei pacchetti con un gioco HTML.
--   archivi dextera-pacchetti e dextera-pacchetti-privati: accettano anche text/html, text/javascript e text/css.
-- Tabelle, funzioni e regole dei rilasci precedenti invariati.

create or replace function private.pacchetto_valido(m jsonb) returns void
language plpgsql immutable set search_path = '' as $$
declare a jsonb; f text; v jsonb; n int := 0; tot bigint := 0; na int; htmlg boolean := false;
begin
  if m is null or jsonb_typeof(m) <> 'object' or octet_length(m::text) > 524288 then
    raise exception 'manifesto non valido' using errcode = 'P0001', hint = 'dextera_pk';
  end if;
  if m -> 'formato' is distinct from '1'::jsonb then
    raise exception 'formato sconosciuto' using errcode = 'P0001', hint = 'dextera_pk_formato';
  end if;
  if coalesce(m ->> 'id', '') !~ '^[a-z0-9][a-z0-9-]{1,29}$'
     or coalesce(m ->> 'versione', '') !~ '^(0|[1-9][0-9]{0,3})\.(0|[1-9][0-9]{0,3})\.(0|[1-9][0-9]{0,3})$'
     or coalesce(m ->> 'tipo', '') not in ('giochi', 'esercizi', 'modello3d')
     or coalesce(m ->> 'ambito', 'anatomia') not in ('anatomia', 'biologia', 'elettronica', 'economia', 'matematica')
     or jsonb_typeof(m -> 'titolo') is distinct from 'string' or char_length(btrim(m ->> 'titolo')) not between 1 and 80
     or jsonb_typeof(m -> 'licenza') is distinct from 'string' or char_length(btrim(m ->> 'licenza')) not between 1 and 120 then
    raise exception 'campi del pacchetto non validi' using errcode = 'P0001', hint = 'dextera_pk';
  end if;
  -- modello 3D: solo nei pacchetti «modello3d», con il file .glb elencato in «file» e almeno una parte
  if m ->> 'tipo' = 'modello3d' then
    if jsonb_typeof(m -> 'modello') is distinct from 'object'
       or coalesce(m -> 'modello' ->> 'file', '') !~ '\.glb$' or not coalesce(m -> 'file' ? (m -> 'modello' ->> 'file'), false)
       or jsonb_typeof(m -> 'modello' -> 'strato') is distinct from 'string' or char_length(btrim(m -> 'modello' ->> 'strato')) not between 1 and 40
       or jsonb_typeof(m -> 'modello' -> 'parti') is distinct from 'object'
       or (m -> 'modello' ->> 'ancora' = 'corpo' and coalesce(m ->> 'ambito', 'anatomia') <> 'anatomia')
       or (select count(*) from jsonb_object_keys(m -> 'modello' -> 'parti')) not between 1 and 500 then
      raise exception 'modello non valido' using errcode = 'P0001', hint = 'dextera_pk';
    end if;
  elsif m ? 'modello' then
    raise exception 'modello in un pacchetto che non è «modello3d»' using errcode = 'P0001', hint = 'dextera_pk';
  end if;
  -- attività: da 1 a 100 (da 0 nei pacchetti «modello3d», che possono aggiungere solo lo strato)
  if m ->> 'tipo' = 'modello3d' and not (m ? 'attivita') then na := 0;
  elsif jsonb_typeof(m -> 'attivita') is distinct from 'array' then na := -1;
  else na := jsonb_array_length(m -> 'attivita');
  end if;
  if na < 0 or na > 100 or (na = 0 and m ->> 'tipo' <> 'modello3d') then
    raise exception 'attività non valide' using errcode = 'P0001', hint = 'dextera_pk_attivita';
  end if;
  if na > 0 then
    for a in select * from jsonb_array_elements(m -> 'attivita') loop
      if jsonb_typeof(a) <> 'object' or coalesce(a ->> 'id', '') !~ '^[a-z0-9][a-z0-9-]{0,29}$'
         or coalesce(a ->> 'motore', '') not in ('quiz', 'trova', 'caso', 'trova3d', 'grafico', 'ricomponi3d', 'ponte3d', 'html')
         or (a ->> 'motore' = 'grafico' and jsonb_typeof(a -> 'grafico') is distinct from 'object')
         -- ossa, muscoli e reperi sono dell'atlante del corpo: solo nell'ambito anatomia
         or (a ->> 'motore' in ('trova3d', 'ricomponi3d', 'ponte3d') and coalesce(a ->> 'serie', '') <> 'modello' and coalesce(m ->> 'ambito', 'anatomia') <> 'anatomia')
         -- ricomponi3d: ossa o parti del modello; ponte3d: muscoli o coppie di parti del modello (il resto lo controlla l'app)
         or (a ->> 'motore' = 'ricomponi3d' and coalesce(a ->> 'serie', '') not in ('ossa', 'modello'))
         or (a ->> 'motore' = 'ponte3d' and coalesce(a ->> 'serie', '') not in ('muscoli', 'modello'))
         or (a ->> 'motore' = 'ponte3d' and a ->> 'serie' = 'modello' and jsonb_typeof(a -> 'coppie') is distinct from 'array')
         or (a ->> 'motore' in ('ricomponi3d', 'ponte3d') and a ->> 'serie' = 'modello' and coalesce(m ->> 'tipo', '') <> 'modello3d')
         or (a ->> 'motore' = 'trova3d' and coalesce(a ->> 'serie', '') not in ('ossa', 'muscoli', 'reperi', 'modello'))
         or (a ->> 'serie' = 'modello' and m ->> 'tipo' <> 'modello3d')
         -- gioco HTML: il file .html iniziale elencato in «file»; dati facoltativi, al massimo 64 KB
         or (a ->> 'motore' = 'html' and (coalesce(a ->> 'file', '') !~ '\.html$' or not coalesce(m -> 'file' ? (a ->> 'file'), false)))
         or (a ->> 'motore' = 'html' and a ? 'dati' and (jsonb_typeof(a -> 'dati') not in ('object', 'array') or octet_length((a -> 'dati')::text) > 65536)) then
        raise exception 'attività non valida' using errcode = 'P0001', hint = 'dextera_pk_attivita';
      end if;
    end loop;
    htmlg := exists (select 1 from jsonb_array_elements(m -> 'attivita') x where x ->> 'motore' = 'html');
    if (select count(distinct x ->> 'id') from jsonb_array_elements(m -> 'attivita') x) <> na then
      raise exception 'id di attività ripetuto' using errcode = 'P0001', hint = 'dextera_pk_attivita';
    end if;
  end if;
  if m ? 'file' then
    if jsonb_typeof(m -> 'file') <> 'object' then
      raise exception 'file non validi' using errcode = 'P0001', hint = 'dextera_pk_file';
    end if;
    for f, v in select * from jsonb_each(m -> 'file') loop
      n := n + 1;
      if f !~ '^[a-z0-9][a-z0-9_-]{0,60}(/[a-z0-9][a-z0-9_-]{0,60}){0,3}\.(webp|png|jpe?g|glb|html|js|css)$'
         or jsonb_typeof(v) <> 'object' or jsonb_typeof(v -> 'byte') is distinct from 'number'
         or (v ->> 'byte')::numeric not between 1 and (case when f ~ '\.glb$' then 3145728 else 1048576 end)
         or coalesce(v ->> 'sha256', '') !~ '^[0-9a-f]{64}$'
         or (f ~ '\.glb$' and m ->> 'tipo' <> 'modello3d')
         -- file di codice solo con un gioco HTML (gira isolato in gioco/index.html)
         or (f ~ '\.(html|js|css)$' and not htmlg) then
        raise exception 'file non valido: %', left(f, 80) using errcode = 'P0001', hint = 'dextera_pk_file';
      end if;
      tot := tot + (v ->> 'byte')::bigint;
    end loop;
    if n > 50 or tot > 10485760 then
      raise exception 'troppi file' using errcode = 'P0001', hint = 'dextera_pk_file';
    end if;
  end if;
end $$;
revoke all on function private.pacchetto_valido(jsonb) from public, anon;


-- ---------- Storage: anche i file dei giochi HTML ----------
do $$
begin
  if to_regclass('storage.buckets') is null then
    raise notice 'Storage non trovato: nessun cambiamento agli archivi.';
    return;
  end if;
  update storage.buckets set allowed_mime_types = array['image/webp', 'image/png', 'image/jpeg', 'model/gltf-binary', 'text/html', 'text/javascript', 'text/css']
    where id in ('dextera-pacchetti', 'dextera-pacchetti-privati');
end $$;

notify pgrst, 'reload schema';
