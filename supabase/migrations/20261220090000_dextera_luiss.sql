-- Dextera, galassia «Test di ammissione LUISS» (decisa il 9/12/2026; app 0.130.0).
-- Si applica dopo aver pubblicato l'app 0.130.0: SQL Editor → incolla tutto il file → Run. Si può rieseguire.
-- L'app funziona anche prima di questo file: i badge della galassia LUISS restano sul telefono finché le righe non ci sono.
--
-- Le tabelle di BodyMania non cambiano. Nessuna funzione nuova. Righe nuove in badge_classes: i quattro badge di contenuto del percorso
-- luiss ('<id>-luiss', stessi testi di js/badges.js, badgeById, con il nome del percorso in content/index.json: «Test di ammissione LUISS»).
-- Il percorso LUISS non ha casate sue: i punti vanno solo alla casata grande (fleet_days.constellation_id vuoto).

begin;

insert into public.badge_classes (id, name, description, criteria, image) values
  ('sat1-luiss', 'Primo satellite acceso · Test di ammissione LUISS', 'Accendi il tuo primo satellite nel percorso Test di ammissione LUISS', 'Accendi il tuo primo satellite nel percorso Test di ammissione LUISS', '🛰️'),
  ('pianeta1-luiss', 'Primo pianeta · Test di ammissione LUISS', 'Supera l''esame di un pianeta nel percorso Test di ammissione LUISS', 'Supera l''esame di un pianeta nel percorso Test di ammissione LUISS', '🪐'),
  ('corso1-luiss', 'Primo corso · Test di ammissione LUISS', 'Completa un corso: tutti i suoi pianeti con l''esame superato nel percorso Test di ammissione LUISS', 'Completa un corso: tutti i suoi pianeti con l''esame superato nel percorso Test di ammissione LUISS', '☀️'),
  ('sistema-luiss', 'Sistema completo · Test di ammissione LUISS', 'Rendi brillanti tutti i satelliti di un pianeta nel percorso Test di ammissione LUISS', 'Rendi brillanti tutti i satelliti di un pianeta nel percorso Test di ammissione LUISS', '✨')
on conflict (id) do update set name = excluded.name, description = excluded.description,
  criteria = excluded.criteria, image = excluded.image;

commit;
