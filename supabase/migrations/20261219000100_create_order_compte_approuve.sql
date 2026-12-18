perform public.exiger_compte_approuve();
CREATE OR REPLACE FUNCTION public.create_order(p_type_lieu type_emplacement, p_adresse text, p_url text, p_items jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_addr_id uuid;
  v_order_id uuid;
  v_sous_total numeric;
  v_total numeric;
  v_nb_demandes int;
  v_nb_trouves int;
begin
  if v_uid is null then raise exception 'Vous devez être connecté pour passer une commande.'; end if;
  if p_adresse is null or btrim(p_adresse) = '' then raise exception 'Adresse manquante.'; end if;
  if p_items is null or jsonb_array_length(p_items) = 0 then raise exception 'Le panier est vide.'; end if;
  if exists (
    select 1 from jsonb_array_elements(p_items) i
    where coalesce((i->>'quantite')::int, 0) < 1
  ) then
    raise exception 'Quantité invalide.';
  end if;

  -- Verrouille les produits concernés (évite les ventes concurrentes)
  perform 1 from public.produits
  where id in (select (i->>'produit_id')::uuid from jsonb_array_elements(p_items) i)
  order by id
  for update;

  create temp table lignes on commit drop as
  select p.id as produit_id, l.quantite, p.prix_unitaire, p.stock
  from (
    select (i->>'produit_id')::uuid as produit_id,
           sum((i->>'quantite')::int) as quantite
    from jsonb_array_elements(p_items) i
    group by 1
  ) l
  join public.produits p on p.id = l.produit_id;

  select count(distinct (i->>'produit_id')) into v_nb_demandes
  from jsonb_array_elements(p_items) i;
  select count(*) into v_nb_trouves from lignes;

  if v_nb_trouves <> v_nb_demandes then raise exception 'Un ou plusieurs produits sont introuvables.'; end if;
  if exists (select 1 from lignes where stock < quantite) then
    raise exception 'Stock insuffisant pour un ou plusieurs produits.';
  end if;

  select sum(prix_unitaire * quantite) into v_sous_total from lignes;
  v_total := v_sous_total + case when v_sous_total >= 5000 then 0 else 400 end;

  insert into public.adresses_livraison (profile_id, type_lieu, adresse_complete, url_google_maps)
  values (v_uid, p_type_lieu, p_adresse, nullif(p_url, ''))
  returning id into v_addr_id;

  insert into public.orders (client_id, adresse_liv_id, statut, total)
  values (v_uid, v_addr_id, 'en_attente', v_total)
  returning id into v_order_id;

  insert into public.order_items (order_id, produit_id, quantite, prix_facture)
  select v_order_id, produit_id, quantite, prix_unitaire from lignes;

  update public.produits p set stock = p.stock - l.quantite
  from lignes l where p.id = l.produit_id;

  return v_order_id;
end;
$function$
