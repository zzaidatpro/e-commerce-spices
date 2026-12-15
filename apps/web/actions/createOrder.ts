'use server';

import { createClient } from '@repo/database/server';
import { revalidatePath } from 'next/cache';

export interface CheckoutFormData {
  type_lieu: 'maison' | 'magasin' | 'depot';
  adresse_complete: string;
  url_google_maps?: string;
  items: Array<{ produit_id: string; quantite: number }>;
  code_promo?: string;
}

type Resultat = { success: boolean; orderId?: string; error?: string };

export async function createOrderAction(data: CheckoutFormData): Promise<Resultat> {
  const supabase = await createClient();

  const { data: orderId, error } = await supabase.rpc('create_order', {
    p_type_lieu: data.type_lieu,
    p_adresse: data.adresse_complete.trim(),
    p_url: data.url_google_maps?.trim() || null,
    p_items: data.items,
    p_promo: data.code_promo?.trim().toUpperCase() || null,
  });

  if (error) return { success: false, error: error.message };

  revalidatePath('/dashboard');
  revalidatePath('/orders');
  return { success: true, orderId: orderId as string };
}