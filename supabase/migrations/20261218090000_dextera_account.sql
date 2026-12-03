-- Nuovi account dal gestionale (v0.128.0, 03/12/2026, chiesto dall'autore): la segreteria e gli amministratori creano gli account
-- degli studenti, dei docenti delle classi, dei docenti revisori, della segreteria e degli amministratori.
--
-- Come funziona: il gestionale chiama la Edge Function dextera-admin-account con il token di chi è entrato. La funzione chiede al
-- database se può farlo (dextera_admin_account_prepara, con quel token: segreteria con la verifica in due passaggi o amministratore),
-- poi crea l'account con la chiave di servizio (solo nei segreti delle Edge Functions): con una password temporanea (email già
-- confermata, la persona sceglie la sua password al primo accesso) oppure con l'invito per email (serve un SMTP personalizzato: quello
-- di prova di Supabase manda solo agli indirizzi del team). Infine scrive la riga nel registro (dextera_admin_account_creato).
-- Ruolo nel gestionale, classe, iscrizione e anagrafica li mette poi il gestionale con le funzioni di sempre (dextera_admin_ruolo,
-- dextera_admin_classe_persone, dextera_admin_iscrivi, dextera_admin_anagrafica_salva), che hanno i loro controlli.
--
-- Regole: la segreteria crea solo studenti e docenti delle classi; i ruoli dello staff (revisore, segreteria, amministratore) solo un
-- amministratore. Al massimo 300 account al giorno per tutto il gestionale. Un'email già registrata non si ricrea: si usa l'account
-- che c'è.
--
-- Funzioni in `interno` con la funzione ponte in public (regola della blindatura). Nessuna tabella nuova (registro di sempre).
-- Si applica DOPO aver pubblicato l'app (v0.128.0) e la Edge Function. Si può rieseguire.

begin;

create or replace function interno.dextera_admin_account_prepara(p_email text, p_ruolo text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  u uuid := private.solo_segreteria();
  e text := lower(btrim(coalesce(p_email, '')));
  r text := coalesce(p_ruolo, 'studente');
  esiste record;
begin
  if r not in ('studente', 'docente', 'revisore', 'segreteria', 'admin') then
    raise exception 'ruolo non valido' using errcode = 'P0001', hint = 'dextera_account_ruolo';
  end if;
  if r in ('revisore', 'segreteria', 'admin') and not private.e_admin(u) then
    raise exception 'solo un amministratore crea account dello staff' using errcode = 'P0001', hint = 'dextera_account_permesso';
  end if;
  if char_length(e) > 254 or e !~ '^[a-z0-9._%+''-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$' then
    raise exception 'email non valida' using errcode = 'P0001', hint = 'dextera_account_email';
  end if;
  if (select count(*) from public.dextera_registro where azione = 'account' and creato_il > now() - interval '1 day') >= 300 then
    raise exception 'troppi account oggi' using errcode = 'P0001', hint = 'dextera_account_troppi';
  end if;
  select a.id, p.deleted_at into esiste from auth.users a left join public.profiles p on p.id = a.id
   where lower(a.email) = e limit 1;
  return jsonb_build_object('email', e, 'ruolo', r, 'gia', esiste.id, 'cancellato', esiste.deleted_at is not null);
end $$;

create or replace function interno.dextera_admin_account_creato(p_user uuid, p_modo text, p_ruolo text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := private.solo_segreteria(); r text := coalesce(p_ruolo, 'studente');
begin
  if p_modo not in ('password', 'invito', 'esistente') or r not in ('studente', 'docente', 'revisore', 'segreteria', 'admin') then
    raise exception 'dati non validi' using errcode = 'P0001', hint = 'dextera_account_ruolo';
  end if;
  if r in ('revisore', 'segreteria', 'admin') and not private.e_admin(u) then
    raise exception 'solo un amministratore crea account dello staff' using errcode = 'P0001', hint = 'dextera_account_permesso';
  end if;
  if not exists (select 1 from auth.users where id = p_user) then
    raise exception 'account inesistente' using errcode = 'P0001', hint = 'dextera_utente';
  end if;
  perform private.registra('account', u, p_user, jsonb_build_object(
    'cosa', case p_modo when 'password' then 'con password temporanea' when 'invito' then 'con invito per email' else 'già registrato' end,
    'ruolo', case r when 'studente' then 'studente' when 'docente' then 'docente di classe' when 'revisore' then 'docente revisore'
                    when 'segreteria' then 'segreteria' else 'amministratore' end));
  return jsonb_build_object('ok', true);
end $$;

do $$ declare f record; begin
  for f in select * from (values
    ('dextera_admin_account_prepara', 'p_email text, p_ruolo text', 'volatile', 'select interno.dextera_admin_account_prepara($1, $2)', 'authenticated'),
    ('dextera_admin_account_creato', 'p_user uuid, p_modo text, p_ruolo text', 'volatile', 'select interno.dextera_admin_account_creato($1, $2, $3)', 'authenticated')
  ) v(nome, args, vol, corpo, chi) loop
    execute format('revoke all on function interno.%I from public, anon, authenticated, service_role', f.nome);
    execute format('grant execute on function interno.%I to %I', f.nome, f.chi);
    execute format('create or replace function public.%I(%s) returns jsonb language sql %s security invoker set search_path = %L as %L', f.nome, f.args, f.vol, '', f.corpo);
    execute format('comment on function public.%I is %L', f.nome, 'Funzione ponte: chiama interno.' || f.nome || ' (security definer, non esposta dall''API).');
    execute format('revoke all on function public.%I from public, anon, authenticated, service_role', f.nome);
    execute format('grant execute on function public.%I to %I', f.nome, f.chi);
  end loop;
end $$;

commit;
notify pgrst, 'reload schema';
