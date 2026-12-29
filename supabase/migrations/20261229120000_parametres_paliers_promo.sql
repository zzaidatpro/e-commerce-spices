-- Paramètres modifiables dans /admin/settings, remise par paliers et livraison offerte (détail seul).

-- 1. Paramètres manquants (les valeurs déjà réglées sont conservées)
insert into public.parametres_site (cle, valeur, libelle) values
  ('boutique_ouverte', 'true'::jsonb, 'Boutique ouverte aux commandes'),
  ('bandeau_information', '""'::jsonb, 'Bandeau d''information affiché en haut du site'),
  ('frais_livraison', '400'::jsonb, 'Frais de livraison (DA)'),
  ('seuil_livraison_gratuite', '20000'::jsonb, 'Livraison offerte au-dessus de (DA)'),
  ('delai_relance_livraison_heures', '48'::jsonb, 'Délai avant relance d''une livraison (heures)'),
  ('seuil_alerte_stock', '200'::jsonb, 'Seuil d''alerte de stock (g ou ml)'),
  ('seuil_promo_fidelite', '50000'::jsonb, 'Cumul d''achats donnant droit à un code fidélité (DA)'),
  ('promo_pourcentage', '10'::jsonb, 'Remise du code fidélité (%)'),
  ('promo_validite_jours', '30'::jsonb, 'Validité du code fidélité (jours)'),
  ('promo_palier1_montant', '15000'::jsonb, 'Palier 1 : à partir de (DA)'),
  ('promo_palier1_pourcentage', '5'::jsonb, 'Palier 1 : remise (%)'),
  ('promo_palier2_montant', '20001'::jsonb, 'Palier 2 : à partir de (DA)'),
  ('promo_palier2_pourcentage', '10'::jsonb, 'Palier 2 : remise (%)'),
  ('promo_palier3_montant', '50001'::jsonb, 'Palier 3 : à partir de (DA)'),
  ('promo_palier3_pourcentage', '20'::jsonb, 'Palier 3 : remise (%)')
on conflict (cle) do nothing;

-- Nouvelle règle : ce seuil change même s'il était déjà réglé
update public.parametres_site
set valeur = '20000'::jsonb, updated_at = now()
where cle = 'seuil_livraison_gratuite';

-- 2. Paliers de remise, du plus petit au plus grand montant
create or replace function public.paliers_promo()
returns table (montant numeric, pourcentage numeric)
language sql
stable
security definer
set search_path = public
as $$
  select (m.valeur #>> '{}')::numeric, (p.valeur #>> '{}')::numeric
  from generate_series(1, 3) as n
  join public.parametres_site m on m.cle = 'promo_palier' || n || '_montant'
  join public.parametres_site p on p.cle = 'promo_palier' || n || '_pourcentage'
  order by 1;
$$;

-- Remise (%) du palier atteint : le plus élevé dont le montant de départ est couvert
create or replace function public.remise_palier(p_sous_total numeric)
returns numeric
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select t.pourcentage from public.paliers_promo() t
    where t.montant <= p_sous_total
    order by t.montant desc
    limit 1
  ), 0);
$$;

revoke all on function public.paliers_promo() from public, anon, authenticated;
revoke all on function public.remise_palier(numeric) from public, anon, authenticated;

-- 3. Réglages lus par le panier et le checkout
create or replace function public.panier_tarif()
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object(
    'canal', case when public.mon_type_tarif() = 'gros' then 'gros' else 'detail' end,
    'tva_taux', (select (valeur #>> '{}')::numeric from public.parametres_site where cle = 'tva_taux'),
    'minimum_gros_ht', (select (valeur #>> '{}')::numeric from public.parametres_site where cle = 'minimum_gros_ht'),
    'frais_livraison', (select (valeur #>> '{}')::numeric from public.parametres_site where cle = 'frais_livraison'),
    'seuil_livraison_gratuite', (select (valeur #>> '{}')::numeric from public.parametres_site where cle = 'seuil_livraison_gratuite'),
    'paliers', (
      select coalesce(json_agg(json_build_object('montant', t.montant, 'pourcentage', t.pourcentage) order by t.montant), '[]'::json)
      from public.paliers_promo() t
    )
  );
$$;

revoke all on function public.panier_tarif() from public;
grant execute on function public.panier_tarif() to anon, authenticated;

-- 4. Enregistrement groupé : tout est modifié, ou rien.
-- SECURITY INVOKER : la RLS de parametres_site (admin seul) s'applique.
create or replace function public.modifier_parametres(p_valeurs jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_attendu int;
  v_modifie int;
  v_m numeric[];
  v_p numeric[];
begin
  if p_valeurs is null or jsonb_typeof(p_valeurs) <> 'object' then
    raise exception 'Valeurs invalides.';
  end if;
  select count(*) into v_attendu from jsonb_object_keys(p_valeurs);

  update public.parametres_site s
  set valeur = e.value, updated_at = now(), updated_by = auth.uid()
  from jsonb_each(p_valeurs) e
  where s.cle = e.key;
  get diagnostics v_modifie = row_count;

  if v_modifie <> v_attendu then
    raise exception 'Paramètre introuvable ou accès refusé.';
  end if;

  select array_agg((valeur #>> '{}')::numeric order by cle) into v_m
  from public.parametres_site where cle like 'promo\_palier_\_montant';
  select array_agg((valeur #>> '{}')::numeric order by cle) into v_p
  from public.parametres_site where cle like 'promo\_palier_\_pourcentage';

  if not (v_m[1] > 0 and v_m[1] < v_m[2] and v_m[2] < v_m[3]) then
    raise exception 'Les montants des paliers doivent être croissants.';
  end if;
  if exists (select 1 from unnest(v_p) x where x < 0 or x > 100) then
    raise exception 'La remise d''un palier doit être comprise entre 0 et 100 %%.';
  end if;
end;
$$;

revoke all on function public.modifier_parametres(jsonb) from public, anon;
grant execute on function public.modifier_parametres(jsonb) to authenticated;

-- 5. create_order : paliers et livraison offerte pour le détail, sans cumul avec un code promo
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
  v_pct_palier numeric := 0;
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

      select p.prix_unitaire, p.nom, p.poids_unitaire
        into v_prix, v_libelle, v_qte_base
      from public.produits p where p.id = v_prod_id;

      if not found then
        raise exception 'Produit introuvable.';
      end if;
      if v_qte_base is null then
        raise exception 'Poids unitaire manquant pour %.', v_libelle;
      end if;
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
    -- Livraison offerte au-dessus du seuil, sur le sous-total avant remise
    v_frais := case when v_sous_total > coalesce(v_seuil, 20000) then 0 else coalesce(v_frais_std, 400) end;
    v_pct_palier := public.remise_palier(v_sous_total);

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

      -- Pas de cumul : le code n'est consommé que s'il est plus avantageux que le palier
      if v_pct > v_pct_palier then
        update public.promo_codes
        set used_at = now(), order_id = v_order_id
        where id = v_promo_id;
      else
        v_pct := v_pct_palier;
      end if;
    else
      v_pct := v_pct_palier;
    end if;

    v_remise := round(v_sous_total * v_pct / 100, 2);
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
