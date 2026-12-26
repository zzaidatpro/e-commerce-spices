-- Prix gros validés : prix HT par carton, quantité de base en g ou ml.
-- quantite = nombre de sacs (ou flacons) par carton ; quantite_base = quantite × taille du libellé.
-- Rejouable : ne modifie que les offres gros existantes, identifiées par le slug du produit.
-- Échoue si le nombre d'offres mises à jour n'est pas 68 : aucune réussite silencieuse.

do $$
declare
  v_attendu constant int := 68;
  v_maj int;
begin
  -- Fresh database: products are loaded by seed.sql which runs after migrations.
  -- seed.sql already applies this same pricing update, so skip here.
  if not exists (select 1 from public.produits limit 1) then
    return;
  end if;

  with saisie (slug, libelle, quantite, prix, actif) as (
    values
      ('pink-peppercorn', 'Sac 1kg', 10, 12000, false),
      ('mango-extract', 'Sac 1kg', 10, 15000, false),
      ('espelette-pepper', 'Sac 1kg', 10, 14500, true),
      ('jakhya', 'Sac 1kg', 5, 9500, true),
      ('tonka-beans', 'Sac 1kg', 5, 10500, false),
      ('mace', 'Sac 1kg', 10, 16500, false),
      ('kalpasi', 'Sac 1kg', 2, 17000, false),
      ('bergamot-essential-oil', '900ml', 5, 32000, false),
      ('tamarind', 'Sac 1kg', 1, 9600, false),
      ('saffron-powder', 'Sac 500gr', 1, 15000, true),
      ('saffron', 'Sac 500gr', 1, 35000, true),
      ('spiced-fleur-de-sel', 'Sac 1kg', 5, 12500, false),
      ('madagascar-vanilla-pods', 'Sac 1kg', 3, 33000, true),
      ('black-cumin', 'Sac 5kg', 2, 29000, false),
      ('celery-radish', 'Sac 2kg', 2, 28000, false),
      ('black-pepper', 'Sac 5kg', 1, 29000, false),
      ('colombo-powder', 'Sac 2kg', 2, 15000, false),
      ('capers', 'Sac 2kg', 1, 9000, true),
      ('red-ras-el-hanout', 'Sac 2kg', 2, 9000, false),
      ('black-cardamom', 'Sac 1kg', 1, 8900, false),
      ('chili-pepper', 'Sac 2kg', 2, 5500, true),
      ('amchoor', 'Sac 2kg', 2, 12000, false),
      ('ground-cinnamon-ceylon', 'Sac 2kg', 2, 8900, false),
      ('asafoetida', 'Sac 2kg', 2, 9800, false),
      ('black-poppy-seed', 'Sac 2kg', 2, 6500, false),
      ('ground-cumin', 'Sac 2kg', 2, 7900, false),
      ('charoli', 'Sac 2kg', 2, 23500, false),
      ('cumin-seed', 'Sac 2kg', 2, 7000, false),
      ('green-chili', 'Sac 1kg', 1, 3000, false),
      ('star-anise', 'Sac 2kg', 2, 10000, false),
      ('capsicum', 'Sac 3kg', 3, 8900, false),
      ('garam-masala', 'Sac 2kg', 2, 9000, true),
      ('panch-phoron', 'Sac 1kg', 1, 4000, false),
      ('licorice-powder', 'Sac 1kg', 1, 3500, false),
      ('long-pepper', 'Sac 2kg', 2, 17000, false),
      ('alkanet-root', 'Sac 1kg', 1, 6000, false),
      ('curry-tree', 'Sac 2kg', 2, 5000, false),
      ('mustard-seed', 'Sac 5kg', 5, 11000, false),
      ('indian-bedellium', 'Sac 1kg', 1, 8000, false),
      ('garcinia-indica', 'Sac 1kg', 1, 4500, false),
      ('pomegranate-seed', 'Sac 1kg', 1, 5000, false),
      ('cinnamon', 'Sac 1kg', 1, 4500, true),
      ('fennel-seed', 'Sac 1kg', 1, 3000, false),
      ('brown-mustard', 'Sac 1kg', 1, 2400, false),
      ('thymol-carom', 'Sac 1kg', 1, 2400, false),
      ('indian-gooseberry', 'Sac 1kg', 1, 4500, false),
      ('garlic', 'Sac 1kg', 5, 10000, false),
      ('poppy-seed', 'Sac 1kg', 5, 15000, false),
      ('citric-acid', 'Sac 1kg', 5, 19000, false),
      ('ginger', 'Sac 1kg', 3, 10000, false),
      ('fenugreek', 'Sac 1kg', 2, 5000, false),
      ('nigella-seed', 'Sac 1kg', 2, 6000, false),
      ('turmeric', 'Sac 1kg', 2, 6000, false),
      ('inknut', 'Sac 1kg', 2, 10000, false),
      ('cloves', 'Sac 1kg', 2, 14000, false),
      ('dried-ginger', 'Sac 1kg', 2, 6500, false),
      ('four-seeds', 'Sac 1kg', 4, 20000, false),
      ('nutmeg', 'Sac 1kg', 2, 12500, false),
      ('gum-tragacanth', 'Sac 1kg', 2, 15000, false),
      ('coriander', 'Sac 1kg', 5, 13000, false),
      ('zaatar', 'Sac 1kg', 5, 21500, true),
      ('garcinia-gummi-gutta', 'Sac 1kg', 3, 2000, false),
      ('peppercorn', 'Sac 1kg', 3, 20500, false),
      ('white-pepper', 'Sac 1kg', 5, 39000, false),
      ('cubeb', 'Sac 1kg', 2, 17900, false),
      ('bay-leaf-indian', 'Sac 1kg', 3, 6500, false),
      ('green-cardamom', 'Sac 1kg', 3, 4000, true),
      ('sesame-seed', 'Sac 1kg', 3, 6000, false)
  )
  update public.conditionnements c
  set libelle = s.libelle,
      quantite_base = s.quantite * t.taille,
      prix = s.prix,
      actif = s.actif
  from saisie s
  join public.produits p on p.slug = s.slug
  cross join lateral (
    select case
      when s.libelle ~ 'gr$' then substring(s.libelle from '([0-9]+)')::int
      when s.libelle ~ 'kg$' then substring(s.libelle from '([0-9]+)')::int * 1000
      when s.libelle ~ 'ml$' then substring(s.libelle from '([0-9]+)')::int
    end as taille
  ) t
  where c.produit_id = p.id
    and c.tarif = 'gros';

  get diagnostics v_maj = row_count;

  if v_maj <> v_attendu then
    raise exception 'Prix gros : % offres mises à jour sur % attendues. Offres manquantes en base.', v_maj, v_attendu;
  end if;

  if exists (
    select 1 from public.conditionnements
    where tarif = 'gros' and libelle <> 'À définir' and quantite_base < 100
  ) then
    raise exception 'Prix gros : une quantité de base reste en sacs (inférieure à 100 g ou ml).';
  end if;
end $$;