-- Demandes de modification des coordonnées grossiste : périmètre et validation finale.
-- Champs modifiables : raison_sociale, adresse, wilaya, activite, num_rc, rib.
-- NIF et NIS identifient l'entreprise : ils ne se modifient pas par cette voie.
-- Documents traités hors ligne : l'admin les marque reçus puis vérifiés.
--
-- Étapes :
--   envoyee → recue → documents_demandes → documents_envoyes (reçus) → documents_verifies
--   → code_envoye → code_saisi → donnees_confirmees → approuvee (valeurs appliquées)
--   refusee (avec motif) depuis toute étape ouverte.

alter table public.demandes_modification_gros
  add column motif_refus text;

grant select (motif_refus) on public.demandes_modification_gros to authenticated;

-- Soumission : champs autorisés uniquement, valeurs non vides, au moins un changement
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

  -- Au moins une valeur différente de l'actuelle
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

-- Transitions manuelles de l'admin (le refus passe par refuser_modification_gros)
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

  select statut into v_actuel from public.demandes_modification_gros where id = p_demande for update;
  if not found then
    raise exception 'Demande introuvable.';
  end if;

  if not (
    (v_actuel = 'envoyee' and p_nouveau = 'recue')
    or (v_actuel = 'recue' and p_nouveau = 'documents_demandes')
    or (v_actuel = 'documents_demandes' and p_nouveau = 'documents_envoyes')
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

-- Refus motivé, depuis toute étape ouverte
create function public.refuser_modification_gros(p_demande uuid, p_motif text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.est_admin() then
    raise exception 'Accès réservé à l''admin.';
  end if;
  if p_motif is null or length(btrim(p_motif)) < 5 then
    raise exception 'Motif requis (5 caractères minimum).';
  end if;

  update public.demandes_modification_gros
  set statut = 'refusee',
      motif_refus = btrim(p_motif),
      code_hash = null,
      code_expire_at = null,
      traitee_par = auth.uid(),
      updated_at = now()
  where id = p_demande and statut not in ('approuvee', 'refusee', 'expiree');

  if not found then
    raise exception 'Demande introuvable ou déjà clôturée.';
  end if;
end;
$$;

-- Validation finale : applique les nouvelles valeurs aux coordonnées du grossiste
create function public.approuver_modification_gros(p_demande uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.demandes_modification_gros;
  n jsonb;
begin
  if not public.est_admin() then
    raise exception 'Accès réservé à l''admin.';
  end if;

  select * into v from public.demandes_modification_gros where id = p_demande for update;
  if not found then
    raise exception 'Demande introuvable.';
  end if;
  if v.statut <> 'donnees_confirmees' then
    raise exception 'Les données doivent être confirmées avant l''approbation.';
  end if;

  n := v.nouvelles_valeurs;

  update public.identifiants_gros
  set raison_sociale = coalesce(n->>'raison_sociale', raison_sociale),
      adresse = coalesce(n->>'adresse', adresse),
      wilaya = coalesce(n->>'wilaya', wilaya),
      activite = coalesce(n->>'activite', activite),
      num_rc = coalesce(n->>'num_rc', num_rc),
      rib = coalesce(n->>'rib', rib)
  where profile_id = v.profile_id;

  if not found then
    raise exception 'Coordonnées du grossiste introuvables.';
  end if;

  update public.demandes_modification_gros
  set statut = 'approuvee', traitee_par = auth.uid(), updated_at = now()
  where id = p_demande;
end;
$$;

-- Génération du code : aussi depuis code_envoye, pour remplacer un code expiré ou perdu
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

  update public.demandes_modification_gros
  set statut = 'code_envoye',
      code_hash = encode(sha256(convert_to(v_code, 'UTF8')), 'hex'),
      code_expire_at = now() + interval '48 hours',
      tentatives_code = 0,
      traitee_par = auth.uid(),
      updated_at = now()
  where id = p_demande and statut in ('documents_verifies', 'code_envoye');

  if not found then
    raise exception 'Les documents doivent être vérifiés avant de générer un code.';
  end if;

  return v_code;
end;
$$;

revoke all on function public.refuser_modification_gros(uuid, text) from public, anon;
revoke all on function public.approuver_modification_gros(uuid) from public, anon;
grant execute on function public.refuser_modification_gros(uuid, text) to authenticated;
grant execute on function public.approuver_modification_gros(uuid) to authenticated;
