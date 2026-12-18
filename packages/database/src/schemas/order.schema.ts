import { z } from 'zod';
import { Tables, TablesInsert, TablesUpdate } from '../types/db.types';
import { ordersRow } from './generated/orders';
import { order_itemsRow } from './generated/order_items';

const uuidNullable = z.uuid().nullable();
const dateNullable = z.string().nullable();
const montantNullable = z.number().nonnegative().nullable();

export const orderSchema = ordersRow satisfies z.ZodType<Tables<'orders'>>;

export const orderInsertSchema = z.object({
  id: z.uuid().optional(),
  client_id: uuidNullable.optional(),
  adresse_liv_id: uuidNullable.optional(),
  statut: orderSchema.shape.statut.optional(),
  total: z.number().optional(),
  remise: z.number().nonnegative().optional(),
  created_at: z.string().optional(),
  livreur_id: uuidNullable.optional(),
  designe_at: dateNullable.optional(),
  code_envoye_at: dateNullable.optional(),
  code_recu_at: dateNullable.optional(),
  acceptee_at: dateNullable.optional(),
  expediee_at: dateNullable.optional(),
  demarree_at: dateNullable.optional(),
  remise_at: dateNullable.optional(),
  montant_declare: montantNullable.optional(),
  montant_declare_at: dateNullable.optional(),
  encaissement_montant: montantNullable.optional(),
  encaissement_livreur_id: uuidNullable.optional(),
  encaissement_par: uuidNullable.optional(),
  encaissement_at: dateNullable.optional(),
  vente_confirmee_at: dateNullable.optional(),
  terminee_at: dateNullable.optional(),
}) satisfies z.ZodType<TablesInsert<'orders'>>;

export const orderUpdateSchema = orderInsertSchema
  .omit({ id: true, created_at: true })
  .partial() satisfies z.ZodType<TablesUpdate<'orders'>>;

// Ce que le staff peut modifier directement : statut libre, uniquement en amont
export const orderStaffUpdateSchema = z.object({
  statut: z.enum(['en_attente', 'payée', 'annulée']).optional(),
});

// order_items
export const orderItemSchema = order_itemsRow satisfies z.ZodType<Tables<'order_items'>>;

export const orderItemInsertSchema = z.object({
  id: z.uuid().optional(),
  order_id: z.uuid(),
  produit_id: uuidNullable.optional(),
  quantite: z.number().int().positive(),
  prix_facture: z.number().nonnegative(),
}) satisfies z.ZodType<TablesInsert<'order_items'>>;

export const orderItemUpdateSchema = z.object({
  id: z.uuid().optional(),
  order_id: z.uuid().optional(),
  produit_id: uuidNullable.optional(),
  quantite: z.number().int().positive().optional(),
  prix_facture: z.number().nonnegative().optional(),
}) satisfies z.ZodType<TablesUpdate<'order_items'>>;