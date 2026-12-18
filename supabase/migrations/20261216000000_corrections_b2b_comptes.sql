-- =========================================================
-- Corrections B2B : tarifs détail/gros, comptes en attente,
-- identité saisie dans le formulaire pro, protection du statut
-- =========================================================

-- 1. Tarifs des comptes : restaurateur supprimé, grossiste renommé gros
alter table public.profiles drop constraint if exists profiles_type_tarif_check;

update public.profiles set type_tarif = 'gros' where type_tarif in ('grossiste', 'gros');
update public.profiles set type_tarif = 'detail' where type_tarif = 'restaurateur';

alter table public.profiles
  add constraint profiles_type_tarif_check check (type_tarif in ('detail', 'gros'));

-- 2. Offres : même règle, si la table existe (migration offres appliquée)
do $$
begin
  if to_regclass('public.conditionnements') is not null then
    alter table public.conditionnements drop constraint if exists conditionnements_tarif_check;

    delete from public.conditionnements where tarif = 'restaurateur';
    update public.conditionnements set tarif = 'gros' where tarif = 'grossiste';

    alter table public.conditionnements
      add constraint conditionnements_tarif_check check (tarif in ('detail', 'gros'));
  end if;
end $$;

-- 3. Protection des champs de statut : seul le staff les modifie
create or replace function public.proteger_statut_profil()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.est_staff() then
    if new.role is distinct from old.role
       or new.status is distinct from old.status
       or new.type_tarif is distinct from old.type_tarif then
      raise exception 'Ces informations sont gérées par l''administration.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_proteger_statut on public.profiles;
create trigger profiles_proteger_statut
before update on public.profiles
for each row execute function public.proteger_statut_profil();

-- 4. Changement de tarif par le staff : détail ou gros uniquement
create or replace function public.definir_type_tarif(p_client uuid, p_type text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.est_staff() then
    raise exception 'Accès refusé.';
  end if;
  if p_type not in ('detail', 'gros') then
    raise exception 'Tarif inconnu : detail ou gros.';
  end if;

  update public.profiles set type_tarif = p_type
  where id = p_client and role = 'client';

  if not found then
    raise exception 'Client introuvable.';
  end if;
end;
$$;

revoke all on function public.definir_type_tarif(uuid, text) from public, anon;
grant execute on function public.definir_type_tarif(uuid, text) to authenticated;

-- 5. Soumission : le compte existe déjà (créé à l'inscription), la demande lui est liée
create or replace function public.soumettre_demande_pro(p_donnees jsonb)
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_champ text;
  v_delai int;
  v_existante public.demandes_pro%rowtype;
  v_ref text;
  v_prenom text;
  v_nom text;
begin
  -- Champ piège : accusé neutre, rien d'enregistré
  if coalesce(p_donnees->>'site_web', '') <> '' then
    return 'PRO-' || upper(substr(encode(extensions.gen_random_bytes(4), 'hex'), 1, 8));
  end if;

  if v_uid is null then
    raise exception 'Créez d''abord votre compte, puis envoyez la demande.';
  end if;

  if exists (select 1 from public.profiles where id = v_uid and type_tarif = 'gros') then
    raise exception 'Votre compte professionnel est déjà activé.';
  end if;

  foreach v_champ in array array[
    'raison_sociale', 'prenom', 'nom', 'telephone', 'adresse',
    'wilaya', 'activite', 'nif', 'nis', 'num_rc', 'rib'
  ] loop
    if btrim(coalesce(p_donnees->>v_champ, '')) = '' then
      raise exception 'Champ requis manquant : %', v_champ;
    end if;
  end loop;

  if (p_donnees->>'nif') !~ '^[0-9]{15}$' then
    raise exception 'NIF invalide : 15 chiffres attendus.';
  end if;
  if (p_donnees->>'nis') !~ '^[0-9]{15}$' then
    raise exception 'NIS invalide : 15 chiffres attendus.';
  end if;
  if (p_donnees->>'rib') !~ '^[0-9]{20}$' then
    raise exception 'RIB invalide : 20 chiffres attendus.';
  end if;

  -- L'e-mail vient du compte authentifié, jamais du formulaire
  select lower(u.email::text) into v_email from auth.users u where u.id = v_uid;
  if v_email is null then
    raise exception 'Compte introuvable.';
  end if;

  v_prenom := btrim(p_donnees->>'prenom');
  v_nom := btrim(p_donnees->>'nom');

  select (valeur #>> '{}')::int into v_delai
  from public.parametres_site where cle = 'delai_documents_jours';

  -- Identité et coordonnées écrites dans le profil
  update public.profiles
  set nom = v_nom,
      prenom = v_prenom,
      telephone = btrim(p_donnees->>'telephone')
  where id = v_uid;

  -- Demande déjà ouverte pour ce compte
  select * into v_existante
  from public.demandes_pro
  where profile_id = v_uid and statut in ('soumise', 'en_correction', 'documents_recus')
  for update;

  if found and v_existante.statut = 'en_correction' then
    update public.demandes_pro
    set raison_sociale = btrim(p_donnees->>'raison_sociale'),
        nom_contact = v_prenom || ' ' || v_nom,
        telephone = btrim(p_donnees->>'telephone'),
        adresse = btrim(p_donnees->>'adresse'),
        wilaya = btrim(p_donnees->>'wilaya'),
        activite = btrim(p_donnees->>'activite'),
        nif = btrim(p_donnees->>'nif'),
        nis = btrim(p_donnees->>'nis'),
        num_rc = btrim(p_donnees->>'num_rc'),
        rib = btrim(p_donnees->>'rib'),
        statut = 'soumise',
        anomalies = null
    where id = v_existante.id;

    return v_existante.reference;
  end if;

  if found then
    raise exception 'Une demande est déjà en cours pour ce compte.';
  end if;

  v_ref := 'PRO-' || upper(substr(encode(extensions.gen_random_bytes(4), 'hex'), 1, 8));

  insert into public.demandes_pro (
    reference, raison_sociale, nom_contact, email, telephone, adresse,
    wilaya, activite, nif, nis, num_rc, rib, echeance_documents, profile_id
  ) values (
    v_ref,
    btrim(p_donnees->>'raison_sociale'),
    v_prenom || ' ' || v_nom,
    v_email,
    btrim(p_donnees->>'telephone'),
    btrim(p_donnees->>'adresse'),
    btrim(p_donnees->>'wilaya'),
    btrim(p_donnees->>'activite'),
    btrim(p_donnees->>'nif'),
    btrim(p_donnees->>'nis'),
    btrim(p_donnees->>'num_rc'),
    btrim(p_donnees->>'rib'),
    now() + make_interval(days => coalesce(v_delai, 7)),
    v_uid
  );

  return v_ref;
end;
$$;

-- 6. Approbation : le compte est celui de la demande, pas un compte libre
create or replace function public.approuver_demande_pro(p_demande uuid, p_profile uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_d public.demandes_pro%rowtype;
begin
  if not public.est_admin() then
    raise exception 'Accès refusé.';
  end if;

  select * into v_d from public.demandes_pro where id = p_demande for update;
  if not found then
    raise exception 'Demande introuvable.';
  end if;
  if v_d.statut <> 'documents_recus' then
    raise exception 'Approbation impossible : documents non reçus (statut %).', v_d.statut;
  end if;
  if v_d.profile_id is distinct from p_profile then
    raise exception 'Ce compte ne correspond pas à la demande.';
  end if;

  update public.profiles
  set type_tarif = 'gros', status = 'approved'
  where id = p_profile and role = 'client';

  if not found then
    raise exception 'Compte client introuvable.';
  end if;

  insert into public.identifiants_gros (
    profile_id, raison_sociale, adresse, wilaya, activite,
    num_rc, nif, nis, rib, demande_id, approuve_par
  ) values (
    p_profile, v_d.raison_sociale, v_d.adresse, v_d.wilaya, v_d.activite,
    v_d.num_rc, v_d.nif, v_d.nis, v_d.rib, v_d.id, auth.uid()
  );

  update public.demandes_pro
  set statut = 'approuvee',
      traitee_par = auth.uid(),
      traitee_at = now()
  where id = p_demande;
end;
$$;

revoke all on function public.approuver_demande_pro(uuid, uuid) from public, anon;
grant execute on function public.approuver_demande_pro(uuid, uuid) to authenticated;