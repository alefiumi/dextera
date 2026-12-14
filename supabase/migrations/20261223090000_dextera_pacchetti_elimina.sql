-- Dextera: pacchetti di contenuto, eliminazione (Dextera v0.156.0). Spiegazione in docs/pacchetti.md.
-- Da applicare dall'autore dallo SQL Editor DOPO aver pubblicato l'app 0.156.0 e dopo 20261221090000_dextera_pacchetti.sql. Si può rieseguire.
--
--   dextera_admin_pacchetto_elimina(id, versione)  ora elimina ogni versione che non è in uso (bozza, superata, ritirata); la versione
--                                                  pubblicata no (prima si ritira o se ne pubblica un'altra).
--   dextera_admin_pacchetto_cancella(id)           elimina il pacchetto intero, tutte le versioni (anche quella in uso: sparisce dall'app
--                                                  alla prossima apertura con la rete). Restituisce i percorsi dei file, che il gestionale
--                                                  toglie dall'archivio dextera-pacchetti. L'id torna libero.
-- Solo amministratori (private.solo_admin, con la verifica in due passaggi); ogni azione nel registro (azione «pacchetti»).

create or replace function interno.dextera_admin_pacchetto_elimina(p_id text, p_versione text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_admin(); r public.dextera_pacchetti;
begin
  delete from public.dextera_pacchetti where id = p_id and versione = p_versione and stato <> 'pubblicato' returning * into r;
  if not found then
    if exists (select 1 from public.dextera_pacchetti where id = p_id and versione = p_versione) then
      raise exception 'la versione in uso non si elimina' using errcode = 'P0001', hint = 'dextera_pk_bozza';
    end if;
    raise exception 'versione non trovata' using errcode = 'P0001', hint = 'dextera_pk_manca';
  end if;
  perform private.registra('pacchetti', u, null, jsonb_build_object('cosa', 'versione eliminata', 'nome', p_id, 'versione', p_versione));
  return coalesce((select jsonb_agg(p_id || '/' || p_versione || '/' || k) from jsonb_object_keys(coalesce(r.manifesto -> 'file', '{}'::jsonb)) k), '[]'::jsonb);
end $$;

create or replace function interno.dextera_admin_pacchetto_cancella(p_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_admin(); f jsonb; n int;
begin
  select coalesce(jsonb_agg(p.id || '/' || p.versione || '/' || k), '[]'::jsonb) into f
    from public.dextera_pacchetti p, jsonb_object_keys(coalesce(p.manifesto -> 'file', '{}'::jsonb)) k where p.id = p_id;
  delete from public.dextera_pacchetti where id = p_id;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'pacchetto non trovato' using errcode = 'P0001', hint = 'dextera_pk_manca'; end if;
  perform private.registra('pacchetti', u, null, jsonb_build_object('cosa', 'pacchetto eliminato', 'nome', p_id, 'nota', n || ' versioni'));
  return f;
end $$;

revoke all on function interno.dextera_admin_pacchetto_cancella(text) from public, anon, authenticated, service_role;
grant execute on function interno.dextera_admin_pacchetto_cancella(text) to authenticated;
create or replace function public.dextera_admin_pacchetto_cancella(p_id text) returns jsonb
language sql security invoker set search_path = '' as 'select interno.dextera_admin_pacchetto_cancella($1)';
comment on function public.dextera_admin_pacchetto_cancella(text) is 'Funzione ponte: chiama interno.dextera_admin_pacchetto_cancella (security definer, non esposta dall''API).';
revoke all on function public.dextera_admin_pacchetto_cancella(text) from public, anon, authenticated, service_role;
grant execute on function public.dextera_admin_pacchetto_cancella(text) to authenticated;

notify pgrst, 'reload schema';
