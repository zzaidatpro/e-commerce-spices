// Genere par scripts/generer-schemas.ts : ne pas modifier a la main.
import { z } from 'zod';

export const order_itemsRow = z.object({
  id: z.string().uuid(),
  order_id: z.string().uuid(),
  prix_facture: z.number(),
  prix_ht: z.number().nullable(),
  produit_id: z.string().uuid().nullable(),
  quantite: z.number(),
  quantite_stock: z.number().nullable(),
  tva_taux: z.number().nullable(),
});

export type Order_itemsRow = z.infer<typeof order_itemsRow>;
