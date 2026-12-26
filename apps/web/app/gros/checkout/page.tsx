import { createClient } from "@repo/database/server";
import { chargerAdresses } from "@/lib-web/adresses";
import CheckoutGrosClient from "./CheckoutGrosClient";

export default async function CheckoutGrosPage() {
  const supabase = await createClient();
  const { data } = await supabase.rpc("panier_tarif");
  const minimum = Number(data?.minimum_gros_ht ?? 150000);
  const adresses = await chargerAdresses();

  return <CheckoutGrosClient minimum={minimum} adresses={adresses} />;
}