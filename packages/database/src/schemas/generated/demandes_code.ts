// Genere par scripts/generer-schemas.ts : ne pas modifier a la main.
import { z } from 'zod';

export const demandes_codeRow = z.object({
  demande_at: z.string(),
  demande_par: z.string(),
  id: z.string().uuid(),
  order_id: z.string().uuid(),
  traitee_at: z.string().nullable(),
});

export type Demandes_codeRow = z.infer<typeof demandes_codeRow>;
