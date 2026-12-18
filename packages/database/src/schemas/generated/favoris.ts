// Genere par scripts/generer-schemas.ts : ne pas modifier a la main.
import { z } from 'zod';

export const favorisRow = z.object({
  created_at: z.string(),
  produit_id: z.string().uuid(),
  profile_id: z.string().uuid(),
});

export type FavorisRow = z.infer<typeof favorisRow>;
