import { chargerAdresses } from "@/lib-web/adresses";
import { GestionAdresses } from "@/components/molecules/GestionAdresses";

export default async function AdressesPage() {
  const adresses = await chargerAdresses();
  return (
    <main className="max-w-3xl mx-auto p-4 md:p-8 space-y-6">
      <h1 className="text-2xl font-bold">Mes adresses de livraison</h1>
      <GestionAdresses adresses={adresses} />
    </main>
  );
}