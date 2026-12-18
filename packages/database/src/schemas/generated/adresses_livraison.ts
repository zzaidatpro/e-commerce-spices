// Genere par scripts/generer-schemas.ts : ne pas modifier a la main.
import { z } from 'zod';

export const adresses_livraisonRow = z.object({
  adresse_complete: z.string(),
  created_at: z.string(),
  id: z.string().uuid(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  profile_id: z.string().uuid(),
  type_lieu: z.enum(['maison', 'magasin', 'depot']),
  url_google_maps: z.string().nullable(),
});

export type Adresses_livraisonRow = z.infer<typeof adresses_livraisonRow>;
