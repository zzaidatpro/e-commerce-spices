alter table public.produits add column if not exists poids_unitaire numeric;

update public.produits pr
set poids_unitaire = x.poids,
    stock = round(pr.stock * x.poids)::int
from (
  select id, substring(weight from '^[0-9]+(?:\.[0-9]+)?')::numeric as poids
  from public.produits
  where poids_unitaire is null
    and weight ~ '^[0-9]'
) x
where pr.id = x.id;