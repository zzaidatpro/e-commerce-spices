// Genere par scripts/generer-schemas.ts : ne pas modifier a la main.
import { z } from 'zod';

export const feedbacksRow = z.object({
  categorie: z.string(),
  created_at: z.string(),
  from_profile_id: z.string().uuid(),
  id: z.string().uuid(),
  message: z.string(),
  reponse: z.string().nullable(),
  reponse_at: z.string().nullable(),
  reponse_lue_at: z.string().nullable(),
  reponse_par: z.string().nullable(),
  status: z.string(),
  subject: z.string(),
});

export type FeedbacksRow = z.infer<typeof feedbacksRow>;
