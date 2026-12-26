"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@repo/database/server";
import type { TypeLieu } from "@/lib-web/adresses";

export type AdresseInput = { id?: string; typeLieu: TypeLieu; adresse: string; url: string };

export async function enregistrerAdresse(input: AdresseInput) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Connexion requise.");

  const valeurs = {
    type_lieu: input.typeLieu,
    adresse_complete: input.adresse.trim(),
    url_google_maps: input.url.trim() || null,
  };

  const { error } = input.id
    ? await supabase.from("adresses_livraison").update(valeurs).eq("id", input.id).eq("profile_id", user.id)
    : await supabase.from("adresses_livraison").insert({ ...valeurs, profile_id: user.id });

  if (error) throw new Error(error.message);
  revalidatePath("/gros/checkout");
  revalidatePath("/gros/adresses");
}

export async function supprimerAdresse(id: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Connexion requise.");

  const { error } = await supabase
    .from("adresses_livraison")
    .delete()
    .eq("id", id)
    .eq("profile_id", user.id);

  if (error) throw new Error(error.message);
  revalidatePath("/gros/checkout");
  revalidatePath("/gros/adresses");
}