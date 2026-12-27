create type public.statut_modification_gros as enum (
  'envoyee', 'recue', 'documents_demandes', 'documents_envoyes', 'documents_verifies',
  'code_envoye', 'code_saisi', 'donnees_confirmees', 'approuvee', 'refusee', 'expiree'
);

create table public.demandes_modification_gros (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  statut public.statut_modification_gros not null default 'envoyee',
  nouvelles_valeurs jsonb not null default '{}'::jsonb,
  code_hash text,
  code_expire_at timestamptz,
  echeance_documents timestamptz,
  traitee_par uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Une seule demande ouverte par compte
create unique index demandes_modification_gros_ouverte_unique
  on public.demandes_modification_gros (profile_id)
  where statut not in ('approuvee', 'refusee', 'expiree');

create table public.demandes_modification_gros_documents (
  id uuid primary key default gen_random_uuid(),
  demande_id uuid not null references public.demandes_modification_gros(id) on delete cascade,
  chemin_stockage text not null,
  nom_fichier text not null,
  created_at timestamptz not null default now()
);

alter table public.demandes_modification_gros enable row level security;
alter table public.demandes_modification_gros_documents enable row level security;

-- Lecture : le titulaire et l'admin. Aucune écriture directe : tout passe par les fonctions.
create policy "demandes_modif: titulaire et admin lisent" on public.demandes_modification_gros
  for select to authenticated
  using (profile_id = auth.uid() or public.est_admin());

create policy "demandes_modif_docs: titulaire et admin lisent" on public.demandes_modification_gros_documents
  for select to authenticated
  using (
    public.est_admin()
    or exists (
      select 1 from public.demandes_modification_gros d
      where d.id = demande_id and d.profile_id = auth.uid()
    )
  );

-- Soumission d'une demande par le grossiste approuvé
create or replace function public.soumettre_modification_gros(p_valeurs jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profil uuid := auth.uid();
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

  if exists (
    select 1 from public.demandes_modification_gros d
    where d.profile_id = v_profil and d.statut not in ('approuvee', 'refusee', 'expiree')
  ) then
    raise exception 'Une demande de modification est déjà en cours.';
  end if;

  if p_valeurs ? 'nif' and (p_valeurs->>'nif') !~ '^[0-9]{15}$' then
    raise exception 'NIF invalide : 15 chiffres attendus.';
  end if;
  if p_valeurs ? 'nis' and (p_valeurs->>'nis') !~ '^[0-9]{15}$' then
    raise exception 'NIS invalide : 15 chiffres attendus.';
  end if;
  if p_valeurs ? 'rib' and (p_valeurs->>'rib') !~ '^[0-9]{20}$' then
    raise exception 'RIB invalide : 20 chiffres attendus.';
  end if;

  insert into public.demandes_modification_gros (profile_id, nouvelles_valeurs)
  values (v_profil, p_valeurs)
  returning id into v_id;

  return v_id;
end;
$$;

-- Saisie du code par le grossiste : déverrouille l'étape suivante
create or replace function public.saisir_code_modification(p_demande uuid, p_code text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v record;
begin
  select * into v
  from public.demandes_modification_gros
  where id = p_demande and profile_id = auth.uid();

  if not found then
    raise exception 'Demande introuvable.';
  end if;
  if v.statut <> 'code_envoye' then
    raise exception 'Aucun code attendu pour cette demande.';
  end if;
  if v.code_expire_at < now() then
    raise exception 'Code expiré : demandez-en un nouveau à l''équipe.';
  end if;
  if encode(sha256(convert_to(p_code, 'UTF8')), 'hex') <> v.code_hash then
    raise exception 'Code incorrect.';
  end if;

  update public.demandes_modification_gros
  set statut = 'code_saisi', updated_at = now()
  where id = p_demande;
end;
$$;

-- Génération du code par l'admin : affiché une seule fois, stocké haché
create or replace function public.generer_code_modification(p_demande uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text := lpad((floor(random() * 100000000))::int::text, 8, '0');
begin
  if not public.est_admin() then
    raise exception 'Accès réservé à l''admin.';
  end if;

  if not exists (
    select 1 from public.demandes_modification_gros
    where id = p_demande and statut = 'documents_verifies'
  ) then
    raise exception 'Les documents doivent être vérifiés avant de générer un code.';
  end if;

  update public.demandes_modification_gros
  set statut = 'code_envoye',
      code_hash = encode(sha256(convert_to(v_code, 'UTF8')), 'hex'),
      code_expire_at = now() + interval '48 hours',
      traitee_par = auth.uid(),
      updated_at = now()
  where id = p_demande;

  return v_code;
end;
$$;

-- Transitions manuelles de l'admin, uniquement les transitions autorisées
create or replace function public.changer_statut_modification(p_demande uuid, p_nouveau public.statut_modification_gros)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actuel public.statut_modification_gros;
begin
  if not public.est_admin() then
    raise exception 'Accès réservé à l''admin.';
  end if;

  select statut into v_actuel from public.demandes_modification_gros where id = p_demande;
  if not found then
    raise exception 'Demande introuvable.';
  end if;

  if not (
    (v_actuel = 'envoyee' and p_nouveau in ('recue', 'refusee'))
    or (v_actuel = 'recue' and p_nouveau in ('documents_demandes', 'refusee'))
    or (v_actuel = 'documents_demandes' and p_nouveau = 'refusee')
    or (v_actuel = 'documents_envoyes' and p_nouveau = 'documents_verifies')
    or (v_actuel = 'code_saisi' and p_nouveau = 'donnees_confirmees')
  ) then
    raise exception 'Transition non autorisée : % vers %', v_actuel, p_nouveau;
  end if;

  update public.demandes_modification_gros
  set statut = p_nouveau, traitee_par = auth.uid(), updated_at = now()
  where id = p_demande;
end;
$$;

-- Droits : seules les fonctions ci-dessus sont appelables
revoke all on function public.soumettre_modification_gros(jsonb) from public, anon;
revoke all on function public.saisir_code_modification(uuid, text) from public, anon;
revoke all on function public.generer_code_modification(uuid) from public, anon;
revoke all on function public.changer_statut_modification(uuid, public.statut_modification_gros) from public, anon;

grant execute on function public.soumettre_modification_gros(jsonb) to authenticated;
grant execute on function public.saisir_code_modification(uuid, text) to authenticated;
grant execute on function public.generer_code_modification(uuid) to authenticated;
grant execute on function public.changer_statut_modification(uuid, public.statut_modification_gros) to authenticated;