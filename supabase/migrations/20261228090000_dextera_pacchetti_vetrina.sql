-- Dextera: pacchetti a pagamento, vetrina dei giochi (Dextera v0.165.0). Spiegazione in docs/pacchetti.md, «Pacchetti a pagamento».
-- Da applicare dall'autore dallo SQL Editor DOPO aver pubblicato l'app 0.165.0. Si può rieseguire.
--
-- interno.dextera_pacchetti(): ai pacchetti non sbloccati dà anche l'elenco dei giochi (id, motore, titolo, descrizione, icona) in info.attivita,
-- così la Palestra mostra le loro tessere con il lucchetto. Niente contenuti: domande, strutture, dati, modello e file restano solo a chi ha
-- l'accesso. Il resto della funzione è come in 20261226090000_dextera_pacchetti_pagamento.sql; permessi invariati (create or replace).

create or replace function interno.dextera_pacchetti() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(
    case when private.pk_sbloccato((select auth.uid()), p.id) then
      jsonb_build_object('id', p.id, 'versione', p.versione, 'manifesto', p.manifesto)
        || coalesce((select jsonb_build_object('prodotto', jsonb_build_object('id', pr.id, 'nome', pr.nome))
             from public.dextera_pacchetti_prodotto x join public.products pr on pr.id = x.prodotto where x.id = p.id), '{}'::jsonb)
    else
      jsonb_build_object('id', p.id, 'versione', p.versione, 'chiuso', true,
        'info', jsonb_strip_nulls(jsonb_build_object('titolo', p.manifesto -> 'titolo', 'descrizione', p.manifesto -> 'descrizione',
          'tipo', p.manifesto -> 'tipo', 'ambito', p.manifesto -> 'ambito', 'dove', p.manifesto -> 'dove',
          -- v0.165.0: la vetrina dei giochi (titolo, descrizione, icona, motore), senza contenuti: domande, parti e file restano chiusi
          'attivita', (select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', a -> 'id', 'motore', a -> 'motore', 'titolo', a -> 'titolo',
              'descrizione', a -> 'descrizione', 'icona', a -> 'icona')) order by n)
            from jsonb_array_elements(case when jsonb_typeof(p.manifesto -> 'attivita') = 'array' then p.manifesto -> 'attivita' else '[]'::jsonb end)
              with ordinality as t(a, n)))),
        'prodotto', (select jsonb_build_object('id', pr.id, 'nome', pr.nome)
             from public.dextera_pacchetti_prodotto x join public.products pr on pr.id = x.prodotto where x.id = p.id))
    end order by p.id), '[]'::jsonb)
  from public.dextera_pacchetti p where p.stato = 'pubblicato'
$$;

notify pgrst, 'reload schema';
