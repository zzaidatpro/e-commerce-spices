// Genere par scripts/generer-schemas.ts : ne pas modifier a la main.
import { z } from 'zod';

export const stocksRow = z.object({
  id: z.string().uuid(),
  mis_a_jour_le: z.string(),
  produit_id: z.string().uuid(),
  quantite: z.number(),
});

export type StocksRow = z.infer<typeof stocksRow>;
