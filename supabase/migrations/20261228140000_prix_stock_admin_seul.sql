-- Prix et stock : modification réservée à l'administrateur.
-- Le manager fixe prix et stock à la création du produit. Ensuite, il passe par une demande
-- approuvée par l'admin (voir demandes_modification_produit). Il garde l'édition des autres champs.
--
-- Le contrôle ne vise que les écritures directes via l'API (current_user = authenticated).
-- Les fonctions SECURITY DEFINER (create_order, rembourser_retour...) s'exécutent en tant que
-- propriétaire et ne sont pas concernées : un manager qui passe commande décrémente bien le stock.
-- La fonction du trigger est volontairement SECURITY INVOKER pour que current_user reste celui de l'appelant.

create or replace function public.proteger_prix_stock_produit()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if current_user = 'authenticated' and public.est_staff() and not public.est_admin() then
    if new.prix_unitaire is distinct from old.prix_unitaire then
      raise exception 'Modification du prix : envoyez une demande à l''administrateur.';
    end if;
    if new.stock is distinct from old.stock then
      raise exception 'Modification du stock : envoyez une demande à l''administrateur.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists produits_proteger_prix_stock on public.produits;
create trigger produits_proteger_prix_stock
before update on public.produits
for each row execute function public.proteger_prix_stock_produit();

-- Prix gros (conditionnements) : écriture réservée à l'administrateur, lecture staff inchangée
drop policy if exists "conditionnements: staff écrit" on public.conditionnements;
drop policy if exists "conditionnements: admin écrit" on public.conditionnements;
create policy "conditionnements: admin écrit" on public.conditionnements
for all to authenticated
using (public.est_admin()) with check (public.est_admin());
