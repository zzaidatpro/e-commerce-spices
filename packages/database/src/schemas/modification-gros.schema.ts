import { z } from 'zod';
import { Constants } from '../types/db.types';

// Coordonnées qu'un grossiste peut demander à modifier (NIF et NIS exclus).
// La même liste est appliquée côté base par soumettre_modification_gros.
export const CHAMPS_MODIFIABLES_GROS = [
  { nom: 'raison_sociale', label: 'Raison sociale' },
  { nom: 'adresse', label: 'Adresse' },
  { nom: 'wilaya', label: 'Wilaya' },
  { nom: 'activite', label: 'Activité' },
  { nom: 'num_rc', label: 'Numéro RC' },
  { nom: 'rib', label: 'RIB (20 chiffres)' },
] as const;

export type ChampModifiableGros = (typeof CHAMPS_MODIFIABLES_GROS)[number]['nom'];

const texte = z.string().trim().min(2, 'Deux caractères minimum.').max(200, '200 caractères maximum.');

export const modificationGrosSchema = z
  .object({
    raison_sociale: texte,
    adresse: texte,
    wilaya: texte,
    activite: texte,
    num_rc: texte,
    rib: z.string().trim().regex(/^\d{20}$/, 'RIB invalide : 20 chiffres attendus.'),
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Aucune modification.');

export type ModificationGros = z.infer<typeof modificationGrosSchema>;

export type StatutModificationGros = (typeof Constants.public.Enums.statut_modification_gros)[number];

export const LIBELLE_STATUT_MODIFICATION_GROS: Record<StatutModificationGros, string> = {
  envoyee: 'Envoyée',
  recue: 'Reçue par l’équipe',
  documents_demandes: 'Justificatifs demandés',
  documents_envoyes: 'Justificatifs reçus',
  documents_verifies: 'Justificatifs vérifiés',
  code_envoye: 'Code de confirmation envoyé',
  code_saisi: 'Code confirmé',
  donnees_confirmees: 'Données confirmées',
  approuvee: 'Approuvée',
  refusee: 'Refusée',
  expiree: 'Expirée',
};

export const STATUTS_CLOS_MODIFICATION_GROS: StatutModificationGros[] = ['approuvee', 'refusee', 'expiree'];
