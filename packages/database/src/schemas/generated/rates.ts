// Genere par scripts/generer-schemas.ts : ne pas modifier a la main.
import { z } from 'zod';

export const ratesRow = z.object({
  client_id: z.string().uuid(),
  commentaire: z.string().nullable(),
  created_at: z.string(),
  id: z.string().uuid(),
  note: z.number(),
  produit_id: z.string().uuid(),
  publie: z.boolean(),
  updated_at: z.string(),
});

export type RatesRow = z.infer<typeof ratesRow>;
