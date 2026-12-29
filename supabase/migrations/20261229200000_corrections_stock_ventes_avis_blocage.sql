-- Corrections : stock rendu à l'annulation et au retour, ventes confirmées dans les
-- statistiques, avis réservés aux acheteurs, comptes staff et livreurs bloqués sans droits.

-- 1. Quantité réellement retirée du stock, figée sur chaque ligne
alter table public.order_items add column if not exists quantite_stock integer;
comment on column public.order_items.quantite_stock is
  'Quantité retirée du stock pour la ligne, en unité de base du produit (g ou ml). Null : inconnue.';

-- update_order_total écraserait remises, frais et TVA des commandes existantes
alter table public.order_items disable trigger on_order_item_change;

-- Commandes gros existantes : poids vendu inconnu, laissé à null
update public.order_items oi
set quantite_stock = round(oi.quantite * pr.poids_unitaire)::int
from public.produits pr, public.orders o, public.profiles c
where pr.id = oi.produit_id
  and o.id = oi.order_id
  and c.id = o.client_id
  and oi.quantite_stock is null
  and pr.poids_unitaire is not null
  and o.canal is distinct from 'gros'
  and c.type_tarif is distinct from 'gros';

alter table public.order_items enable trigger on_order_item_change;

CREATE OR REPLACE FUNCTION public.create_order(p_type_lieu type_emplacement, p_adresse text, p_url text, p_items jsonb, p_promo text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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

    insert into public.order_items (order_id, produit_id, quantite, prix_facture, quantite_stock)
    values (v_order_id, v_prod_id, v_qte, v_prix, round(v_qte * v_qte_base)::int);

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
$function$;

-- 2. Annulation : le stock est rendu une seule fois, au passage à « annulée »
create or replace function public.rendre_stock_annulation()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  -- Même ordre de verrouillage que create_order
  perform 1 from public.produits
  where id in (select oi.produit_id from public.order_items oi where oi.order_id = new.id)
  order by id
  for update;

  update public.produits pr
  set stock = pr.stock + l.qte
  from (
    select oi.produit_id, sum(oi.quantite_stock)::int as qte
    from public.order_items oi
    where oi.order_id = new.id and oi.produit_id is not null and oi.quantite_stock is not null
    group by oi.produit_id
  ) l
  where pr.id = l.produit_id;

  return null;
end;
$$;

revoke all on function public.rendre_stock_annulation() from public, anon, authenticated;

drop trigger if exists orders_rendre_stock_annulation on public.orders;
create trigger orders_rendre_stock_annulation
after update of statut on public.orders
for each row
when (old.statut is distinct from new.statut and new.statut = 'annulée')
execute function public.rendre_stock_annulation();

-- 3. Retour : remise en stock en unité de base, comme le décrément
CREATE OR REPLACE FUNCTION public.rembourser_retour(p_retour uuid, p_montant numeric, p_reference text, p_stock_remis boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_order uuid;
  v_total numeric;
  v_statut text;
begin
  if not public.est_admin() then
    raise exception 'Seul un administrateur peut rembourser.';
  end if;
  if nullif(btrim(coalesce(p_reference, '')), '') is null then
    raise exception 'La référence de paiement est obligatoire.';
  end if;

  select r.order_id, o.total, o.statut::text
  into v_order, v_total, v_statut
  from public.retours r
  join public.orders o on o.id = r.order_id
  where r.id = p_retour and r.statut = 'accepte';

  if not found then
    raise exception 'Retour introuvable ou non accepté.';
  end if;
  if v_statut <> 'confirmée' then
    raise exception 'Seule une vente confirmée peut être remboursée.';
  end if;
  if p_montant is null or p_montant < 0 or p_montant > v_total then
    raise exception 'Montant invalide (maximum : % DA).', v_total;
  end if;

  if p_stock_remis then
    if exists (
      select 1 from public.order_items oi
      where oi.order_id = v_order and oi.produit_id is not null and oi.quantite_stock is null
    ) then
      raise exception 'Poids vendu inconnu pour cette commande : remboursez sans remise en stock, puis corrigez le stock.';
    end if;

    update public.produits pr
    set stock = pr.stock + l.qte
    from (
      select oi.produit_id, sum(oi.quantite_stock)::int as qte
      from public.order_items oi
      where oi.order_id = v_order and oi.produit_id is not null
      group by oi.produit_id
    ) l
    where pr.id = l.produit_id;
  end if;

  update public.retours r
  set statut = 'rembourse',
      montant_rembourse = p_montant,
      reference_paiement = btrim(p_reference),
      stock_remis = p_stock_remis,
      rembourse_at = now()
  where r.id = p_retour;

  perform set_config('app.flux', 'remboursée', true);
  update public.orders set statut = 'remboursée' where id = v_order;
end;
$function$;

-- 4. Une vente confirmée reste une vente
CREATE OR REPLACE FUNCTION public.meilleures_ventes(p_periode text DEFAULT 'mois'::text, p_ref timestamp with time zone DEFAULT now(), p_limit integer DEFAULT 10)
 RETURNS TABLE(produit_id uuid, nom text, family text, image_url text, quantite_vendue bigint, chiffre_affaires numeric, nb_commandes bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_tz text := 'Africa/Algiers';
  v_unite text;
  v_debut timestamptz;
  v_fin timestamptz;
begin
  if not public.est_staff() then
    raise exception 'Accès refusé.';
  end if;

  if p_periode not in ('semaine', 'mois', 'annee') then
    raise exception 'Période invalide.';
  end if;

  v_unite := case p_periode when 'semaine' then 'week' when 'mois' then 'month' else 'year' end;

  -- Bornes de la période, calculées dans le fuseau local
  v_debut := date_trunc(v_unite, p_ref at time zone v_tz) at time zone v_tz;
  v_fin := v_debut + case p_periode
    when 'semaine' then interval '1 week'
    when 'mois' then interval '1 month'
    else interval '1 year'
  end;

  return query
  select
    p.id,
    p.nom,
    p.family,
    p.image_url,
    sum(oi.quantite)::bigint,
    sum(oi.quantite * oi.prix_facture),
    count(distinct o.id)
  from public.order_items oi
  join public.orders o on o.id = oi.order_id
  join public.produits p on p.id = oi.produit_id
  where o.statut in ('payée', 'expédiée', 'livrée', 'confirmée')
    and o.created_at >= v_debut
    and o.created_at < v_fin
  group by p.id, p.nom, p.family, p.image_url
  order by sum(oi.quantite) desc, sum(oi.quantite * oi.prix_facture) desc, p.nom asc
  limit greatest(p_limit, 1);
end;
$function$;

CREATE OR REPLACE FUNCTION public.ventes_par_jour(p_mois date DEFAULT CURRENT_DATE)
 RETURNS TABLE(jour date, nb_commandes bigint, chiffre_affaires numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_tz text := 'Africa/Algiers';
  v_debut timestamptz;
  v_fin timestamptz;
begin
  if not public.est_staff() then
    raise exception 'Accès refusé.';
  end if;

  -- Bornes du mois, en heure locale
  v_debut := date_trunc('month', p_mois::timestamp) at time zone v_tz;
  v_fin := v_debut + interval '1 month';

  return query
  select
    (o.created_at at time zone v_tz)::date as jour,
    count(*) as nb_commandes,
    sum(o.total) as chiffre_affaires
  from public.orders o
  where o.statut in ('payée', 'expédiée', 'livrée', 'confirmée')
    and o.created_at >= v_debut
    and o.created_at < v_fin
  group by 1
  order by 1;
end;
$function$;

CREATE OR REPLACE FUNCTION public.a_achete_produit(p_produit_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1
    from public.orders o
    join public.order_items oi on oi.order_id = o.id
    where o.client_id = auth.uid()
      and oi.produit_id = p_produit_id
      and o.statut in ('payée', 'expédiée', 'livrée', 'confirmée')
  );
$function$;

-- 5. Avis : cette politique permissive contournait rates_insert_buyer
drop policy if exists "Les utilisateurs connectés peuvent laisser un avis" on public.rates;

-- 6. Un compte non approuvé (bloqué) perd ses droits immédiatement
CREATE OR REPLACE FUNCTION public.est_staff()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'manager') and status = 'approved'
  );
$function$;

CREATE OR REPLACE FUNCTION public.est_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and status = 'approved'
  );
$function$;

CREATE OR REPLACE FUNCTION public.est_livreur()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'livreur' and status = 'approved'
  );
$function$;

CREATE OR REPLACE FUNCTION public.is_admin_or_livreur(allowed_roles text[])
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  return exists (
    select 1 from public.profiles
    where id = auth.uid() and role::text = any(allowed_roles) and status = 'approved'
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.peut_generer_promo()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.status = 'approved'
      and (
        p.role = 'admin'
        or (p.role = 'manager' and p.peut_generer_promo)
      )
  );
$function$;
