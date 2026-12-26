"use server";

import { createClient } from "@repo/database/server";

export type CommandeGrosInput = {
  typeLieu: "maison" | "magasin" | "depot";
  adresse: string;
  url: string;
  lignes: { produitId: string; conditionnementId: string; cartons: number }[];
};

export async function passerCommandeGros(input: CommandeGrosInput) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_order", {
    p_type_lieu: input.typeLieu,
    p_adresse: input.adresse.trim(),
    p_url: input.url.trim() || null,
    p_items: input.lignes.map((l) => ({
      produit_id: l.produitId,
      conditionnement_id: l.conditionnementId,
      quantite: l.cartons,
    })),
  });

  if (error) throw new Error(error.message);
  return { success: true as const, orderId: data as string };
}