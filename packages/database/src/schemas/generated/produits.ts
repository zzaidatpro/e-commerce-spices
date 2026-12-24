// Genere par scripts/generer-schemas.ts : ne pas modifier a la main.
import { z } from 'zod';

export const produitsRow = z.object({
  created_at: z.string(),
  description: z.string().nullable(),
  family: z.string().nullable(),
  id: z.string().uuid(),
  image_url: z.string().nullable(),
  is_best_seller: z.boolean(),
  is_featured: z.boolean(),
  nom: z.string(),
  origin: z.string().nullable(),
  poids_unitaire: z.number().nullable(),
  prix_unitaire: z.number(),
  region: z.string().nullable(),
  sku: z.string().nullable(),
  slug: z.string().nullable(),
  stock: z.number(),
  unite_base: z.string(),
  weight: z.string().nullable(),
});

export type ProduitsRow = z.infer<typeof produitsRow>;
