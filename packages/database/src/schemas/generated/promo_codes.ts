// Genere par scripts/generer-schemas.ts : ne pas modifier a la main.
import { z } from 'zod';

export const promo_codesRow = z.object({
  code: z.string(),
  created_at: z.string(),
  expires_at: z.string(),
  id: z.string().uuid(),
  order_id: z.string().uuid().nullable(),
  pourcentage: z.number(),
  profile_id: z.string().uuid(),
  used_at: z.string().nullable(),
});

export type Promo_codesRow = z.infer<typeof promo_codesRow>;
