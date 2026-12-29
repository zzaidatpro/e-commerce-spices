// Paramètres modifiables dans /admin/settings (table parametres_site)
type Commun = { cle: string; label: string; aide?: string };

export type Champ = Commun &
  (
    | { type: 'boolean' }
    | { type: 'texte'; maxLength: number }
    | { type: 'nombre'; unite: string; min: number; max?: number; entier?: boolean }
  );

export type Section = { id: string; titre: string; description?: string; champs: Champ[] };

export type ValeurParametre = boolean | number | string;

export const NUMEROS_PALIERS = [1, 2, 3] as const;

export const clePalier = (n: number, champ: 'montant' | 'pourcentage') => `promo_palier${n}_${champ}`;

export const SECTIONS: Section[] = [
  {
    id: 'boutique',
    titre: 'Boutique',
    champs: [
      { cle: 'boutique_ouverte', label: 'Boutique ouverte', aide: 'Décochée, aucune commande ne peut être passée.', type: 'boolean' },
      { cle: 'bandeau_information', label: 'Bandeau d’information', aide: 'Affiché en haut du site. Vide : pas de bandeau.', type: 'texte', maxLength: 200 },
    ],
  },
  {
    id: 'livraison',
    titre: 'Livraison',
    description: 'Les frais et la livraison offerte concernent uniquement les clients détail.',
    champs: [
      { cle: 'frais_livraison', label: 'Frais de livraison', type: 'nombre', unite: 'DA', min: 0 },
      { cle: 'seuil_livraison_gratuite', label: 'Livraison offerte au-dessus de', type: 'nombre', unite: 'DA', min: 0 },
      { cle: 'delai_relance_livraison_heures', label: 'Relance d’une livraison après', type: 'nombre', unite: 'heures', min: 1, max: 168, entier: true },
    ],
  },
  {
    id: 'promotions',
    titre: 'Promotions',
    description:
      'Remise automatique selon le sous-total de la commande, clients détail uniquement. Chaque palier s’arrête où commence le suivant. Une remise de 0 % désactive le palier.',
    champs: NUMEROS_PALIERS.flatMap((n): Champ[] => [
      { cle: clePalier(n, 'montant'), label: `Palier ${n} : à partir de`, type: 'nombre', unite: 'DA', min: 1 },
      { cle: clePalier(n, 'pourcentage'), label: `Palier ${n} : remise`, type: 'nombre', unite: '%', min: 0, max: 100 },
    ]),
  },
  {
    id: 'fidelite',
    titre: 'Fidélité',
    description: 'Codes personnels, non cumulables avec un palier : la remise la plus forte s’applique.',
    champs: [
      { cle: 'seuil_promo_fidelite', label: 'Un code tous les', aide: 'Cumul des achats du client.', type: 'nombre', unite: 'DA', min: 1 },
      { cle: 'promo_pourcentage', label: 'Remise du code', type: 'nombre', unite: '%', min: 1, max: 100 },
      { cle: 'promo_validite_jours', label: 'Validité du code', type: 'nombre', unite: 'jours', min: 1, max: 365, entier: true },
    ],
  },
  {
    id: 'gros',
    titre: 'Vente en gros',
    champs: [
      { cle: 'tva_taux', label: 'Taux de TVA', type: 'nombre', unite: '%', min: 0, max: 100 },
      { cle: 'minimum_gros_ht', label: 'Minimum de commande', type: 'nombre', unite: 'DA HT', min: 0 },
      { cle: 'delai_documents_jours', label: 'Délai de remise des documents', type: 'nombre', unite: 'jours', min: 1, max: 365, entier: true },
    ],
  },
  {
    id: 'stock',
    titre: 'Stock',
    champs: [
      { cle: 'seuil_alerte_stock', label: 'Alerte en dessous de', aide: '1000 = 1 kg ou 1 L.', type: 'nombre', unite: 'g ou ml', min: 0, max: 1_000_000_000, entier: true },
    ],
  },
];

type Resultat = { valeurs: Record<string, ValeurParametre>; error?: undefined } | { error: string };

// Contrôle toute une section : rien n'est enregistré si un champ est invalide
export function validerSection(sectionId: string, lire: (cle: string) => string | null): Resultat {
  const section = SECTIONS.find((s) => s.id === sectionId);
  if (!section) return { error: 'Section inconnue.' };

  const valeurs: Record<string, ValeurParametre> = {};

  for (const champ of section.champs) {
    const brut = (lire(champ.cle) ?? '').trim();

    if (champ.type === 'boolean') {
      valeurs[champ.cle] = brut === 'true';
    } else if (champ.type === 'texte') {
      if (brut.length > champ.maxLength) return { error: `${champ.label} : ${champ.maxLength} caractères maximum.` };
      valeurs[champ.cle] = brut;
    } else {
      const n = Number(brut.replace(/\s/g, '').replace(',', '.'));
      if (brut === '' || !Number.isFinite(n)) return { error: `${champ.label} : nombre attendu.` };
      if (champ.entier && !Number.isInteger(n)) return { error: `${champ.label} : nombre entier attendu.` };
      if (n < champ.min) return { error: `${champ.label} : minimum ${champ.min}.` };
      if (champ.max !== undefined && n > champ.max) return { error: `${champ.label} : maximum ${champ.max}.` };
      valeurs[champ.cle] = n;
    }
  }

  if (sectionId === 'promotions') {
    const montants = NUMEROS_PALIERS.map((n) => Number(valeurs[clePalier(n, 'montant')]));
    if (montants.some((m, i) => i > 0 && m <= montants[i - 1])) {
      return { error: 'Les montants des paliers doivent être croissants.' };
    }
  }

  return { valeurs };
}
