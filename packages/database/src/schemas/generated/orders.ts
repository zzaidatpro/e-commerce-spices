// Genere par scripts/generer-schemas.ts : ne pas modifier a la main.
import { z } from 'zod';

export const ordersRow = z.object({
  acceptee_at: z.string().nullable(),
  adresse_liv_id: z.string().uuid().nullable(),
  canal: z.enum(['detail', 'gros']),
  client_id: z.string().uuid().nullable(),
  code_envoye_at: z.string().nullable(),
  code_recu_at: z.string().nullable(),
  created_at: z.string(),
  demarree_at: z.string().nullable(),
  designe_at: z.string().nullable(),
  encaissement_at: z.string().nullable(),
  encaissement_livreur_id: z.string().uuid().nullable(),
  encaissement_montant: z.number().nullable(),
  encaissement_par: z.string().nullable(),
  expediee_at: z.string().nullable(),
  id: z.string().uuid(),
  livreur_id: z.string().uuid().nullable(),
  montant_declare: z.number().nullable(),
  montant_declare_at: z.string().nullable(),
  remise: z.number(),
  remise_at: z.string().nullable(),
  sous_total_ht: z.number().nullable(),
  statut: z.enum(['en_attente', 'payée', 'expédiée', 'livrée', 'annulée', 'confirmée', 'remboursée', 'terminée']),
  terminee_at: z.string().nullable(),
  total: z.number(),
  tva_montant: z.number().nullable(),
  tva_taux: z.number().nullable(),
  vente_confirmee_at: z.string().nullable(),
});

export type OrdersRow = z.infer<typeof ordersRow>;
