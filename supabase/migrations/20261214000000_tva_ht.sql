-- Colonnes de commande : canal et montants HT / TVA
alter table public.orders
  add column if not exists canal text not null default 'detail'
    check (canal in ('detail', 'gros')),
  add column if not exists tva_taux numeric(5,2),
  add column if not exists sous_total_ht numeric(12,2),
  add column if not exists tva_montant numeric(12,2);

-- Lignes : prix HT appliqué et taux, pour la facture
alter table public.order_items
  add column if not exists prix_ht numeric(12,2),
  add column if not exists tva_taux numeric(5,2);

-- Calcul et figement de la TVA, appelé en fin de create_order
create or replace function public.appliquer_tva_commande(p_order uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_client uuid;
  v_tarif text;
  v_taux numeric;
  v_ht numeric;
  v_tva numeric;
begin
  -- Idempotence : une commande n'est traitée qu'une fois
  if exists (select 1 from public.orders where id = p_order and tva_montant is not null) then
    return;
  end if;

  select o.client_id into v_client from public.orders o where o.id = p_order;
  select p.type_tarif into v_tarif from public.profiles p where p.id = v_client;

  if v_tarif is distinct from 'gros' then
    update public.orders set canal = 'detail' where id = p_order;
    return;
  end if;

  select (valeur #>> '{}')::numeric into v_taux
  from public.parametres_site where cle = 'tva_taux';

  if v_taux is null then
    raise exception 'Taux de TVA non configuré.';
  end if;

  select coalesce(sum(quantite * prix_facture), 0) into v_ht
  from public.order_items where order_id = p_order;

  v_tva := round(v_ht * v_taux / 100, 2);

  update public.order_items
  set prix_ht = prix_facture, tva_taux = v_taux
  where order_id = p_order;

  -- Le total passe de HT à TTC ; le reste (frais, remise) déjà pris en compte par create_order
  update public.orders
  set canal = 'gros',
      tva_taux = v_taux,
      sous_total_ht = v_ht,
      tva_montant = v_tva,
      total = total + v_tva
  where id = p_order;
end;
$$;

revoke all on function public.appliquer_tva_commande(uuid) from public, anon, authenticated;