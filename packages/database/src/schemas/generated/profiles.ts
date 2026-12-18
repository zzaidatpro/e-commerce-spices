// Genere par scripts/generer-schemas.ts : ne pas modifier a la main.
import { z } from 'zod';

export const profilesRow = z.object({
  code_livreur: z.string().nullable(),
  created_at: z.string(),
  date_naissance: z.string().nullable(),
  email: z.string().nullable(),
  id: z.string().uuid(),
  nom: z.string(),
  peut_generer_promo: z.boolean(),
  prenom: z.string(),
  role: z.enum(['client', 'admin', 'livreur', 'manager']),
  status: z.enum(['pending', 'approved', 'blocked']),
  telephone: z.string().nullable(),
  type_tarif: z.enum(['detail', 'gros']),
  whatsapp: z.string().nullable(),
});

export type ProfilesRow = z.infer<typeof profilesRow>;
