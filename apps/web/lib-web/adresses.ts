import { createClient } from "@repo/database/server";

export type TypeLieu = "maison" | "magasin" | "depot";

export type AdresseLivraison = {
  id: string;
  type_lieu: TypeLieu;
  adresse_complete: string;
  url_google_maps: string | null;
};

export async function chargerAdresses(): Promise<AdresseLivraison[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("adresses_livraison")
    .select("id, type_lieu, adresse_complete, url_google_maps")
    .order("created_at", { ascending: false });
  return (data ?? []) as AdresseLivraison[];
}