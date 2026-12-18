-- create_order : compte approuvé, remise promo (détail), offres gros, TVA
drop function if exists public.create_order(type_emplacement, text, text, jsonb);
drop function if exists public.create_order(type_emplacement, text, text, jsonb, text);

create or replace function public.create_order(
  p_type_lieu type_emplacement,
  p_adresse text,
  p_url text,
  p_items jsonb,
  p_promo text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_tarif text;
  v_ouverte boolean;
  v_frais_std numeric;
  v_seuil numeric;
  v_minimum numeric;
  v_addr_id uuid;
  v_order_id uuid;
  v_item jsonb;
  v_prod_id uuid;
  v_qte int;
  v_prix numeric;
  v_qte_base numeric;
  v_libelle text;
  v_stock numeric;
  v_sous_total numeric := 0;
  v_remise numeric := 0;
  v_frais numeric := 0;
  v_total numeric;
  v_promo_id uuid;
  v_pct numeric;
begin
  if v_uid is null then
    raise exception 'Vous devez être connecté pour passer une commande.';
  end if;

  perform public.exiger_compte_approuve();

  select (valeur #>> '{}') = 'true' into v_ouverte
  from public.parametres_site where cle = 'boutique_ouverte';
  if coalesce(v_ouverte, true) = false then
    raise exception 'La boutique est fermée pour le moment.';
  end if;

  if p_adresse is null or btrim(p_adresse) = '' then
    raise exception 'Adresse manquante.';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Le panier est vide.';
  end if;

  v_tarif := public.mon_type_tarif();

  if v_tarif = 'gros' and p_promo is not null and btrim(p_promo) <> '' then
    raise exception 'Les codes promo ne s''appliquent pas aux achats professionnels.';
  end if;

  select (valeur #>> '{}')::numeric into v_frais_std
  from public.parametres_site where cle = 'frais_livraison';
  select (valeur #>> '{}')::numeric into v_seuil
  from public.parametres_site where cle = 'seuil_livraison_gratuite';
  select (valeur #>> '{}')::numeric into v_minimum
  from public.parametres_site where cle = 'minimum_gros_ht';

  -- Verrou des produits concernés (évite les ventes concurrentes)
  perform 1 from public.produits
  where id in (select (i->>'produit_id')::uuid from jsonb_array_elements(p_items) i)
  order by id
  for update;

  -- Adresse et commande (total mis à jour à la fin)
  insert into public.adresses_livraison (profile_id, type_lieu, adresse_complete, url_google_maps)
  values (v_uid, p_type_lieu, btrim(p_adresse), nullif(btrim(coalesce(p_url, '')), ''))
  returning id into v_addr_id;

  insert into public.orders (client_id, adresse_liv_id, statut, total, remise)
  values (v_uid, v_addr_id, 'en_attente', 0, 0)
  returning id into v_order_id;

  for v_item in select value from jsonb_array_elements(p_items) loop
    v_prod_id := (v_item->>'produit_id')::uuid;
    v_qte := coalesce((v_item->>'quantite')::int, 0);
    if v_qte < 1 then
      raise exception 'Quantité invalide.';
    end if;

    if v_tarif = 'gros' then
      if v_item->>'conditionnement_id' is null then
        raise exception 'Choisissez un conditionnement.';
      end if;

      select c.prix, c.quantite_base, c.libelle
        into v_prix, v_qte_base, v_libelle
      from public.conditionnements c
      where c.id = (v_item->>'conditionnement_id')::uuid
        and c.produit_id = v_prod_id
        and c.tarif = 'gros'
        and c.actif;

      if not found then
        raise exception 'Offre indisponible pour votre tarif.';
      end if;
    else
      if v_item->>'conditionnement_id' is not null then
        raise exception 'Conditionnement réservé aux comptes professionnels.';
      end if;

      select p.prix_unitaire, p.nom into v_prix, v_libelle
      from public.produits p where p.id = v_prod_id;

      if not found then
        raise exception 'Produit introuvable.';
      end if;
      v_qte_base := 1;
    end if;

    select p.stock into v_stock from public.produits p where p.id = v_prod_id;
    if v_stock < round(v_qte * v_qte_base) then
      raise exception 'Stock insuffisant pour %.', v_libelle;
    end if;

    insert into public.order_items (order_id, produit_id, quantite, prix_facture)
    values (v_order_id, v_prod_id, v_qte, v_prix);

    update public.produits
    set stock = stock - round(v_qte * v_qte_base)::int
    where id = v_prod_id;

    v_sous_total := v_sous_total + v_prix * v_qte;
  end loop;

  if v_tarif = 'gros' then
    if v_sous_total < coalesce(v_minimum, 0) then
      raise exception 'Minimum de commande gros : % DA HT.', v_minimum;
    end if;
    v_frais := 0;
  else
    v_frais := case when v_sous_total >= coalesce(v_seuil, 5000) then 0 else coalesce(v_frais_std, 400) end;

    if p_promo is not null and btrim(p_promo) <> '' then
      select pc.id, pc.pourcentage into v_promo_id, v_pct
      from public.promo_codes pc
      where pc.code = upper(btrim(p_promo))
        and pc.profile_id = v_uid
        and pc.used_at is null
        and pc.expires_at > now()
      for update;

      if not found then
        raise exception 'Code promo invalide ou expiré.';
      end if;

      v_remise := round(v_sous_total * v_pct / 100, 2);

      update public.promo_codes
      set used_at = now(), order_id = v_order_id
      where id = v_promo_id;
    end if;
  end if;

  v_total := v_sous_total - v_remise + v_frais;

  update public.orders
  set total = v_total, remise = v_remise
  where id = v_order_id;

  -- Gros : passage HT -> TTC, taux figé sur la commande
  perform public.appliquer_tva_commande(v_order_id);

  return v_order_id;
end;
$$;

revoke all on function public.create_order(type_emplacement, text, text, jsonb, text) from public, anon;
grant execute on function public.create_order(type_emplacement, text, text, jsonb, text) to authenticated;