// Genere par scripts/generer-schemas.ts : ne pas modifier a la main.
import { z } from 'zod';

export const demandes_modification_produitRow = z.object({
  commentaire_admin: z.string().nullable(),
  created_at: z.string(),
  demande_par: z.string().nullable(),
  droit_expire_at: z.string().nullable(),
  id: z.string().uuid(),
  motif: z.string(),
  prix_actuel: z.number(),
  prix_approuve: z.number().nullable(),
  prix_suggere: z.number().nullable(),
  produit_id: z.string().uuid(),
  statut: z.string(),
  stock_actuel: z.number(),
  stock_approuve: z.number().nullable(),
  stock_suggere: z.number().nullable(),
  traitee_at: z.string().nullable(),
  traitee_par: z.string().nullable(),
  utilisee_at: z.string().nullable(),
});

export type Demandes_modification_produitRow = z.infer<typeof demandes_modification_produitRow>;
