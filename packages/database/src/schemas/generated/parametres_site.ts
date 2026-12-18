// Genere par scripts/generer-schemas.ts : ne pas modifier a la main.
import { z } from 'zod';

export const parametres_siteRow = z.object({
  cle: z.string(),
  libelle: z.string(),
  updated_at: z.string(),
  updated_by: z.string().nullable(),
  valeur: z.unknown(),
});

export type Parametres_siteRow = z.infer<typeof parametres_siteRow>;
