-- Limite la saisie du code de modification à 5 tentatives.
-- Un raise exception annulerait le compteur : un mauvais code renvoie donc un résultat
-- au lieu d'une erreur. Au 5e échec, le code est invalidé et la demande repasse à
-- documents_verifies : l'admin doit générer un nouveau code.

alter table public.demandes_modification_gros
  add column tentatives_code smallint not null default 0;

grant select (tentatives_code) on public.demandes_modification_gros to authenticated;

-- Le type de retour change : la fonction doit être recréée
drop function public.saisir_code_modification(uuid, text);

create function public.saisir_code_modification(p_demande uuid, p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v record;
  v_max constant smallint := 5;
  v_tentatives smallint;
begin
  -- Verrou de ligne : des appels simultanés ne dépassent pas la limite
  select * into v
  from public.demandes_modification_gros
  where id = p_demande and profile_id = auth.uid()
  for update;

  if not found then
    raise exception 'Demande introuvable.';
  end if;
  if v.statut <> 'code_envoye' then
    raise exception 'Aucun code attendu pour cette demande.';
  end if;
  if v.code_expire_at < now() then
    raise exception 'Code expiré : demandez-en un nouveau à l''équipe.';
  end if;

  if encode(sha256(convert_to(p_code, 'UTF8')), 'hex') = v.code_hash then
    update public.demandes_modification_gros
    set statut = 'code_saisi', code_hash = null, updated_at = now()
    where id = p_demande;
    return jsonb_build_object('valide', true, 'tentatives_restantes', v_max - v.tentatives_code);
  end if;

  v_tentatives := v.tentatives_code + 1;

  if v_tentatives >= v_max then
    update public.demandes_modification_gros
    set tentatives_code = v_tentatives,
        code_hash = null,
        code_expire_at = null,
        statut = 'documents_verifies',
        updated_at = now()
    where id = p_demande;
  else
    update public.demandes_modification_gros
    set tentatives_code = v_tentatives, updated_at = now()
    where id = p_demande;
  end if;

  return jsonb_build_object('valide', false, 'tentatives_restantes', v_max - v_tentatives);
end;
$$;

revoke all on function public.saisir_code_modification(uuid, text) from public, anon;
grant execute on function public.saisir_code_modification(uuid, text) to authenticated;

-- Un nouveau code remet le compteur à zéro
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
      tentatives_code = 0,
      traitee_par = auth.uid(),
      updated_at = now()
  where id = p_demande;

  return v_code;
end;
$$;
