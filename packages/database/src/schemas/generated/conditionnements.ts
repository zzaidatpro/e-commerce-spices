// Genere par scripts/generer-schemas.ts : ne pas modifier a la main.
import { z } from 'zod';

export const conditionnementsRow = z.object({
  actif: z.boolean(),
  created_at: z.string(),
  id: z.string().uuid(),
  libelle: z.string(),
  prix: z.number(),
  produit_id: z.string().uuid(),
  quantite_base: z.number(),
  tarif: z.enum(['detail', 'gros']),
});

export type ConditionnementsRow = z.infer<typeof conditionnementsRow>;
