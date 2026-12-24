insert into public.conditionnements (produit_id, tarif, libelle, quantite_base, prix, actif)
select p.id, 'gros', 'a definir', 1, 0, false
from public.produits p
where not exists (
  select 1
  from public.conditionnements c
  where c.produit_id = p.id
    and c.tarif = 'gros'
);