"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "./helper";
import { getAdminClient } from "@/lib-admin/supabase/admin";

// quantite : en unité de base du produit (grammes ou millilitres)
export async function majStockAction(produitId: string, quantite: number) {
  const auth = await requireRole(["admin"]).catch(() => null);
  if (!auth) return { success: false, error: "Modification du stock réservée à l'administrateur." };

  if (!Number.isInteger(quantite) || quantite < 0) {
    return { success: false, error: "Quantité invalide." };
  }

  const { error } = await getAdminClient().from("produits").update({ stock: quantite }).eq("id", produitId);

  if (error) return { success: false, error: error.message };

  revalidatePath("/admin/stock");
  return { success: true };
}
