// Genere par scripts/generer-schemas.ts : ne pas modifier a la main.
import { z } from 'zod';

export const retoursRow = z.object({
  decide_at: z.string().nullable(),
  decide_par: z.string().nullable(),
  demande_at: z.string(),
  demande_par: z.string().nullable(),
  id: z.string().uuid(),
  montant_rembourse: z.number().nullable(),
  motif: z.string(),
  order_id: z.string().uuid(),
  reference_paiement: z.string().nullable(),
  rembourse_at: z.string().nullable(),
  statut: z.enum(['demande', 'accepte', 'refuse', 'rembourse']),
  stock_remis: z.boolean(),
});

export type RetoursRow = z.infer<typeof retoursRow>;
