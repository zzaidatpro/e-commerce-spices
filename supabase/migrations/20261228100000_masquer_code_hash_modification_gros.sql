-- code_hash est un sha256 sans sel d'un code à 8 chiffres : lisible, il se retrouve
-- par force brute en quelques secondes. Seules les fonctions security definer le lisent.
-- Les clients lisent toutes les colonnes sauf code_hash (select * est donc refusé :
-- lister les colonnes voulues).
revoke select on public.demandes_modification_gros from anon, authenticated;

grant select (
  id,
  profile_id,
  statut,
  nouvelles_valeurs,
  code_expire_at,
  echeance_documents,
  traitee_par,
  created_at,
  updated_at
) on public.demandes_modification_gros to authenticated;
