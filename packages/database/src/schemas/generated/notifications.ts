// Genere par scripts/generer-schemas.ts : ne pas modifier a la main.
import { z } from 'zod';

export const notificationsRow = z.object({
  corps: z.string().nullable(),
  created_at: z.string(),
  destinataire_id: z.string().uuid(),
  id: z.string().uuid(),
  lien: z.string().nullable(),
  lu_at: z.string().nullable(),
  titre: z.string(),
  type: z.string(),
});

export type NotificationsRow = z.infer<typeof notificationsRow>;
