// Genere par scripts/generer-schemas.ts : ne pas modifier a la main.
import { z } from 'zod';

export const demandes_modification_gros_documentsRow = z.object({
  chemin_stockage: z.string(),
  created_at: z.string(),
  demande_id: z.string().uuid(),
  id: z.string().uuid(),
  nom_fichier: z.string(),
});

export type Demandes_modification_gros_documentsRow = z.infer<typeof demandes_modification_gros_documentsRow>;
