-- B2B : canal gros
-- 1. ajout type_tarif dans profiles ('detail' , 'gros')
alter table public.profiles
  add column if not exists type_tarif text not null default 'detail';

alter table public.profiles drop constraint if exists profiles_type_tarif_check;
alter table public.profiles
  add constraint profiles_type_tarif_check check (type_tarif in ('detail', 'gros'));

-- 2. TVA, Seuil minimum d'achat, delais pour confirmation du compte 'gros'
insert into public.parametres_site (cle, valeur, libelle) values
  ('tva_taux', '19'::jsonb, 'Taux de TVA appliqué aux ventes gros (%)'),
  ('minimum_gros_ht', '150000'::jsonb, 'Minimum de commande gros (DA HT), contrôlé au panier'),
  ('delai_documents_jours', '7'::jsonb, 'Délai de remise des documents (jours, depuis la soumission)')
on conflict (cle) do nothing;

-- 3. Creation d'une table pour y mettre les donnees en attente d'approbation 
create table if not exists public.demandes_pro (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  raison_sociale text not null,
  nom_contact text not null,
  email text not null,
  telephone text not null,
  adresse text not null,
  wilaya text not null,
  activite text not null,
  nif text not null,
  nis text not null,
  num_rc text not null,
  rib text not null,
  -- suivi de la demande par l'admin
  statut text not null default 'soumise' check (statut in (
    'soumise', 'en_correction', 'documents_recus', 'approuvee', 'refusee', 'expiree'
  )),
  -- en cas d'anomalies, le client doit renvoyer les donnees exactes 
  anomalies text,
  motif_refus text,
  echeance_documents timestamptz not null,
  documents_recus_at timestamptz,
  traitee_par uuid references public.profiles(id) on delete set null,
  traitee_at timestamptz,
  profile_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Une seule demande par adresse e-mail
create unique index if not exists demandes_pro_email_ouverte
  on public.demandes_pro (lower(email))
  where statut in ('soumise', 'en_correction', 'documents_recus');

alter table public.demandes_pro enable row level security;
revoke all on public.demandes_pro from anon, authenticated;
grant select on public.demandes_pro to authenticated;

drop policy if exists "demandes_pro: admin" on public.demandes_pro;
create policy "demandes_pro: admin" on public.demandes_pro
for select to authenticated using (public.est_admin());

-- 4. Table des coordonnees du grossite apres approbation
create table if not exists public.identifiants_gros (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  raison_sociale text not null,
  adresse text not null,
  wilaya text not null,
  activite text not null,
  num_rc text not null,
  nif text not null check (nif ~ '^[0-9]{15}$'),
  nis text not null check (nis ~ '^[0-9]{15}$'),
  rib text not null check (rib ~ '^[0-9]{20}$'),
  demande_id uuid references public.demandes_pro(id) on delete set null,
  approuve_par uuid references public.profiles(id) on delete set null,
  approuve_at timestamptz not null default now()
);

alter table public.identifiants_gros enable row level security;
revoke all on public.identifiants_gros from anon, authenticated;
grant select on public.identifiants_gros to authenticated;

drop policy if exists "identifiants_gros: admin lit" on public.identifiants_gros;
create policy "identifiants_gros: admin lit" on public.identifiants_gros
for select to authenticated using (public.est_admin());

-- 5. Soumission publique : seule voie d'entrée, avec resoumission après correction
create or replace function public.soumettre_demande_pro(p_donnees jsonb)
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_champ text;
  v_email text;
  v_delai int;
  v_existante public.demandes_pro%rowtype;
  v_ref text;
begin
  -- Champ piège : un robot le remplit. Accusé neutre, rien d'enregistré.
  if coalesce(p_donnees->>'site_web', '') <> '' then
    return 'PRO-' || upper(substr(encode(extensions.gen_random_bytes(4), 'hex'), 1, 8));
  end if;

  foreach v_champ in array array[
    'raison_sociale', 'nom_contact', 'email', 'telephone', 'adresse',
    'wilaya', 'activite', 'nif', 'nis', 'num_rc', 'rib'
  ] loop
    if btrim(coalesce(p_donnees->>v_champ, '')) = '' then
      raise exception 'Champ requis manquant : %', v_champ;
    end if;
  end loop;

  v_email := lower(btrim(p_donnees->>'email'));

  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Adresse e-mail invalide.';
  end if;
  if (p_donnees->>'nif') !~ '^[0-9]{15}$' then
    raise exception 'NIF invalide : 15 chiffres attendus.';
  end if;
  if (p_donnees->>'nis') !~ '^[0-9]{15}$' then
    raise exception 'NIS invalide : 15 chiffres attendus.';
  end if;
  if (p_donnees->>'rib') !~ '^[0-9]{20}$' then
    raise exception 'RIB invalide : 20 chiffres attendus.';
  end if;

  select (valeur #>> '{}')::int into v_delai
  from public.parametres_site where cle = 'delai_documents_jours';

  -- Resoumission après demande de correction : même dossier, même référence
  select * into v_existante
  from public.demandes_pro
  where lower(email) = v_email and statut = 'en_correction'
  for update;

  if found then
    update public.demandes_pro
    set raison_sociale = btrim(p_donnees->>'raison_sociale'),
        nom_contact = btrim(p_donnees->>'nom_contact'),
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

  if exists (
    select 1 from public.demandes_pro
    where lower(email) = v_email and statut in ('soumise', 'documents_recus')
  ) then
    raise exception 'Une demande est déjà en cours pour cette adresse e-mail.';
  end if;

  v_ref := 'PRO-' || upper(substr(encode(extensions.gen_random_bytes(4), 'hex'), 1, 8));

  insert into public.demandes_pro (
    reference, raison_sociale, nom_contact, email, telephone, adresse,
    wilaya, activite, nif, nis, num_rc, rib, echeance_documents
  ) values (
    v_ref,
    btrim(p_donnees->>'raison_sociale'),
    btrim(p_donnees->>'nom_contact'),
    v_email,
    btrim(p_donnees->>'telephone'),
    btrim(p_donnees->>'adresse'),
    btrim(p_donnees->>'wilaya'),
    btrim(p_donnees->>'activite'),
    btrim(p_donnees->>'nif'),
    btrim(p_donnees->>'nis'),
    btrim(p_donnees->>'num_rc'),
    btrim(p_donnees->>'rib'),
    now() + make_interval(days => coalesce(v_delai, 7))
  );

  return v_ref;
end;
$$;

-- 6. Réglages lisibles par le site (TVA, minimum ht, délai)
create or replace function public.reglages_pro()
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object(
    'tva_taux', (select (valeur #>> '{}')::numeric from public.parametres_site where cle = 'tva_taux'),
    'minimum_gros_ht', (select (valeur #>> '{}')::numeric from public.parametres_site where cle = 'minimum_gros_ht'),
    'delai_documents_jours', (select (valeur #>> '{}')::int from public.parametres_site where cle = 'delai_documents_jours')
  );
$$;

-- 7. Transitions déclenchées par l'admin
create or replace function public.marquer_documents_recus(p_demande uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.est_admin() then
    raise exception 'Accès refusé.';
  end if;

  update public.demandes_pro
  set statut = 'documents_recus',
      documents_recus_at = now(),
      traitee_par = auth.uid(),
      traitee_at = now()
  where id = p_demande and statut = 'soumise';

  if not found then
    raise exception 'Transition impossible : la demande n''est pas en attente de documents.';
  end if;
end;
$$;

create or replace function public.demander_correction(p_demande uuid, p_anomalies text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.est_admin() then
    raise exception 'Accès refusé.';
  end if;
  if char_length(btrim(coalesce(p_anomalies, ''))) < 5 then
    raise exception 'Décrivez les anomalies (5 caractères minimum).';
  end if;

  update public.demandes_pro
  set statut = 'en_correction',
      anomalies = btrim(p_anomalies),
      traitee_par = auth.uid(),
      traitee_at = now()
  where id = p_demande and statut in ('soumise', 'documents_recus');

  if not found then
    raise exception 'Demande introuvable ou déjà clôturée.';
  end if;
end;
$$;

create or replace function public.refuser_demande(p_demande uuid, p_motif text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.est_admin() then
    raise exception 'Accès refusé.';
  end if;
  if char_length(btrim(coalesce(p_motif, ''))) < 5 then
    raise exception 'Motif requis (5 caractères minimum).';
  end if;

  update public.demandes_pro
  set statut = 'refusee',
      motif_refus = btrim(p_motif),
      traitee_par = auth.uid(),
      traitee_at = now()
  where id = p_demande and statut in ('soumise', 'documents_recus', 'en_correction');

  if not found then
    raise exception 'Demande introuvable ou déjà clôturée.';
  end if;
end;
$$;

-- 8. Approbation : compte gros + identifiants, dans une seule transaction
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

  update public.profiles
  set type_tarif = 'gros', status = 'approved'
  where id = p_profile and role = 'client';

  if not found then
    raise exception 'Compte client introuvable pour cette demande.';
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
      profile_id = p_profile,
      traitee_par = auth.uid(),
      traitee_at = now()
  where id = p_demande;
end;
$$;

-- 9. Purge des données sensibles d'une demande clôturée
--    La référence, le nom du contact, l'e-mail et le statut sont conservés.
create or replace function public.purger_donnees_demande(p_demande uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.est_admin() then
    raise exception 'Accès refusé.';
  end if;

  update public.demandes_pro
  set nif = '', nis = '', num_rc = '', rib = '',
      telephone = '', adresse = ''
  where id = p_demande
    and statut in ('approuvee', 'refusee', 'expiree');
end;
$$;

-- 10. Expiration automatique (appelée par un job, service role)
create or replace function public.expirer_demandes_pro()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nb integer;
begin
  with u as (
    update public.demandes_pro
    set statut = 'expiree'
    where statut in ('soumise', 'en_correction')
      and echeance_documents < now()
    returning 1
  )
  select count(*) into v_nb from u;

  return v_nb;
end;
$$;

-- 11. Droits d'exécution explicites
revoke all on function public.soumettre_demande_pro(jsonb) from public;
revoke all on function public.reglages_pro() from public;
revoke all on function public.marquer_documents_recus(uuid) from public, anon;
revoke all on function public.demander_correction(uuid, text) from public, anon;
revoke all on function public.refuser_demande(uuid, text) from public, anon;
revoke all on function public.approuver_demande_pro(uuid, uuid) from public, anon;
revoke all on function public.purger_donnees_demande(uuid) from public, anon;
revoke all on function public.expirer_demandes_pro() from public, anon, authenticated;

grant execute on function public.soumettre_demande_pro(jsonb) to anon, authenticated;
grant execute on function public.reglages_pro() to anon, authenticated;
grant execute on function public.marquer_documents_recus(uuid) to authenticated;
grant execute on function public.demander_correction(uuid, text) to authenticated;
grant execute on function public.refuser_demande(uuid, text) to authenticated;
grant execute on function public.approuver_demande_pro(uuid, uuid) to authenticated;
grant execute on function public.purger_donnees_demande(uuid) to authenticated;