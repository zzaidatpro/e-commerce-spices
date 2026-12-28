-- Suivi des demandes de modification gros : notifications et échéance de 7 jours.
--
-- Échéance : 7 jours après la soumission pour que les justificatifs soient reçus
-- (même règle que les demandes pro). Passé ce délai, une demande dont les justificatifs
-- ne sont pas reçus (envoyee, recue, documents_demandes) expire.
--
-- Notifications (type modification_gros) :
--   admins : nouvelle demande, code confirmé par le grossiste, expiration
--   grossiste : chaque changement d'étape, refus (avec motif), approbation, expiration

-- 1. Type de notification
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications
  add constraint notifications_type_check check (type in (
    'message_client', 'message_interne', 'reponse_client', 'commande', 'nouveau_client', 'modification_gros'
  ));

-- 2. Échéance posée à la création, pour toute demande
create or replace function public.poser_echeance_modification_gros()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.echeance_documents := now() + interval '7 days';
  return new;
end;
$$;

create trigger demandes_modification_gros_echeance
  before insert on public.demandes_modification_gros
  for each row execute function public.poser_echeance_modification_gros();

-- Demandes ouvertes existantes sans échéance
update public.demandes_modification_gros
set echeance_documents = created_at + interval '7 days'
where echeance_documents is null and statut in ('envoyee', 'recue', 'documents_demandes');

-- 3. Notifications
create or replace function public.notifier_modification_gros()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_raison text;
  v_titre text;
  v_corps text;
  v_echeance text := to_char(new.echeance_documents at time zone 'Africa/Algiers', 'DD/MM/YYYY à HH24:MI');
begin
  -- Hors changement d'étape, seul un nouveau code est signalé
  if tg_op = 'UPDATE' and new.statut is not distinct from old.statut
     and not (new.statut = 'code_envoye' and new.code_hash is distinct from old.code_hash) then
    return new;
  end if;

  select raison_sociale into v_raison from public.identifiants_gros where profile_id = new.profile_id;
  v_raison := coalesce(v_raison, 'Un grossiste');

  -- Admins
  if tg_op = 'INSERT' or new.statut in ('code_saisi', 'expiree') then
    insert into public.notifications (destinataire_id, type, titre, corps, lien)
    select p.id, 'modification_gros',
           case
             when tg_op = 'INSERT' then 'Nouvelle demande de modification gros'
             when new.statut = 'code_saisi' then 'Code confirmé : données à vérifier'
             else 'Demande de modification expirée'
           end,
           v_raison,
           '/admin/modifications-gros'
    from public.profiles p
    where p.role = 'admin' and p.status = 'approved';
  end if;

  -- Grossiste
  v_titre := case new.statut
    when 'envoyee' then 'Demande de modification envoyée'
    when 'recue' then 'Demande de modification reçue'
    when 'documents_demandes' then 'Justificatifs demandés'
    when 'documents_envoyes' then 'Justificatifs reçus'
    when 'documents_verifies' then 'Justificatifs vérifiés'
    when 'code_envoye' then 'Code de confirmation envoyé'
    when 'code_saisi' then 'Code confirmé'
    when 'donnees_confirmees' then 'Données confirmées'
    when 'approuvee' then 'Modification approuvée'
    when 'refusee' then 'Demande de modification refusée'
    when 'expiree' then 'Demande de modification expirée'
  end;

  v_corps := case new.statut
    when 'envoyee' then 'Remettez vos justificatifs avant le ' || v_echeance || '.'
    when 'documents_demandes' then 'Remettez vos justificatifs à la direction avant le ' || v_echeance || '.'
    when 'code_envoye' then 'Saisissez le code reçu de l''équipe dans votre compte (valable 48 h).'
    when 'approuvee' then 'Vos nouvelles coordonnées sont en vigueur.'
    when 'refusee' then coalesce('Motif : ' || new.motif_refus, null)
    when 'expiree' then 'Les justificatifs n''ont pas été reçus à temps. Vous pouvez faire une nouvelle demande.'
    else null
  end;

  -- Après 5 codes erronés, la demande repasse à documents_verifies : message dédié
  if tg_op = 'UPDATE' and old.statut = 'code_envoye' and new.statut = 'documents_verifies' then
    v_titre := 'Code invalidé';
    v_corps := 'Trop de tentatives : l''équipe va vous envoyer un nouveau code.';
  end if;

  insert into public.notifications (destinataire_id, type, titre, corps, lien)
  values (new.profile_id, 'modification_gros', v_titre, v_corps, '/gros/compte');

  return new;
end;
$$;

create trigger demandes_modification_gros_notifier
  after insert or update of statut, code_hash on public.demandes_modification_gros
  for each row execute function public.notifier_modification_gros();

revoke all on function public.notifier_modification_gros() from public, anon, authenticated;
revoke all on function public.poser_echeance_modification_gros() from public, anon, authenticated;

-- 4. Expiration
create or replace function public.expirer_demandes_modification_gros()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nb integer;
begin
  with u as (
    update public.demandes_modification_gros
    set statut = 'expiree', updated_at = now()
    where statut in ('envoyee', 'recue', 'documents_demandes')
      and echeance_documents < now()
    returning 1
  )
  select count(*) into v_nb from u;
  return v_nb;
end;
$$;

revoke all on function public.expirer_demandes_modification_gros() from public, anon, authenticated;

-- Contrôle horaire
create extension if not exists pg_cron;

select cron.schedule(
  'expirer-demandes-modification-gros',
  '0 * * * *',
  'select public.expirer_demandes_modification_gros()'
);

-- 5. Sans attendre le job : une demande échue ne bloque pas une nouvelle soumission
-- et ne peut plus avancer.
create or replace function public.soumettre_modification_gros(p_valeurs jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profil uuid := auth.uid();
  v_actuel public.identifiants_gros;
  v_autorises constant text[] := array['raison_sociale', 'adresse', 'wilaya', 'activite', 'num_rc', 'rib'];
  v_cle text;
  v_valeur jsonb;
  v_propres jsonb := '{}'::jsonb;
  v_change boolean := false;
  v_id uuid;
begin
  if v_profil is null then
    raise exception 'Connexion requise.';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = v_profil and p.type_tarif = 'gros' and p.status = 'approved'
  ) then
    raise exception 'Espace réservé aux comptes gros approuvés.';
  end if;

  select * into v_actuel from public.identifiants_gros where profile_id = v_profil;
  if not found then
    raise exception 'Aucune coordonnée enregistrée pour ce compte.';
  end if;

  update public.demandes_modification_gros
  set statut = 'expiree', updated_at = now()
  where profile_id = v_profil
    and statut in ('envoyee', 'recue', 'documents_demandes')
    and echeance_documents < now();

  if exists (
    select 1 from public.demandes_modification_gros d
    where d.profile_id = v_profil and d.statut not in ('approuvee', 'refusee', 'expiree')
  ) then
    raise exception 'Une demande de modification est déjà en cours.';
  end if;

  if p_valeurs is null or jsonb_typeof(p_valeurs) <> 'object' then
    raise exception 'Valeurs invalides.';
  end if;

  if p_valeurs ? 'nif' or p_valeurs ? 'nis' then
    raise exception 'Le NIF et le NIS ne peuvent pas être modifiés : contactez l''équipe.';
  end if;

  for v_cle, v_valeur in select * from jsonb_each(p_valeurs) loop
    if not v_cle = any (v_autorises) then
      raise exception 'Champ non modifiable : %', v_cle;
    end if;
    if jsonb_typeof(v_valeur) <> 'string' or btrim(v_valeur #>> '{}') = '' then
      raise exception 'Valeur vide ou invalide pour %', v_cle;
    end if;
    v_propres := v_propres || jsonb_build_object(v_cle, btrim(v_valeur #>> '{}'));
  end loop;

  if v_propres ? 'rib' and (v_propres->>'rib') !~ '^[0-9]{20}$' then
    raise exception 'RIB invalide : 20 chiffres attendus.';
  end if;

  v_change := (v_propres ? 'raison_sociale' and v_propres->>'raison_sociale' <> v_actuel.raison_sociale)
    or (v_propres ? 'adresse' and v_propres->>'adresse' <> v_actuel.adresse)
    or (v_propres ? 'wilaya' and v_propres->>'wilaya' <> v_actuel.wilaya)
    or (v_propres ? 'activite' and v_propres->>'activite' <> v_actuel.activite)
    or (v_propres ? 'num_rc' and v_propres->>'num_rc' <> v_actuel.num_rc)
    or (v_propres ? 'rib' and v_propres->>'rib' <> v_actuel.rib);

  if not coalesce(v_change, false) then
    raise exception 'Aucune modification par rapport aux coordonnées actuelles.';
  end if;

  insert into public.demandes_modification_gros (profile_id, nouvelles_valeurs)
  values (v_profil, v_propres)
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.changer_statut_modification(p_demande uuid, p_nouveau public.statut_modification_gros)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.demandes_modification_gros;
begin
  if not public.est_admin() then
    raise exception 'Accès réservé à l''admin.';
  end if;

  select * into v from public.demandes_modification_gros where id = p_demande for update;
  if not found then
    raise exception 'Demande introuvable.';
  end if;

  if v.statut in ('envoyee', 'recue', 'documents_demandes') and v.echeance_documents < now() then
    raise exception 'Demande échue : les justificatifs n''ont pas été reçus avant le %.',
      to_char(v.echeance_documents at time zone 'Africa/Algiers', 'DD/MM/YYYY');
  end if;

  if not (
    (v.statut = 'envoyee' and p_nouveau = 'recue')
    or (v.statut = 'recue' and p_nouveau = 'documents_demandes')
    or (v.statut = 'documents_demandes' and p_nouveau = 'documents_envoyes')
    or (v.statut = 'documents_envoyes' and p_nouveau = 'documents_verifies')
    or (v.statut = 'code_saisi' and p_nouveau = 'donnees_confirmees')
  ) then
    raise exception 'Transition non autorisée : % vers %', v.statut, p_nouveau;
  end if;

  update public.demandes_modification_gros
  set statut = p_nouveau, traitee_par = auth.uid(), updated_at = now()
  where id = p_demande;
end;
$$;
