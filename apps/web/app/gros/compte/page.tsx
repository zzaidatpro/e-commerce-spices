import { createClient } from "@repo/database/server";
import { FormulaireNote } from "@/components/molecules/FormulaireNote";

export default async function ComptePage() {
  const supabase = await createClient();
  const { data } = await supabase.rpc("panier_tarif");
  const minimum = Number(data?.minimum_gros_ht ?? 150000);
  const tva = Number(data?.tva_taux ?? 19);

  return (
    <main className="max-w-3xl mx-auto p-4 md:p-8 space-y-8">
      <section className="p-6 bg-background border border-border/80 rounded-2xl space-y-3">
        <h1 className="text-2xl font-bold">Mon compte grossiste</h1>
        <p className="text-sm">Minimum de commande : {minimum.toLocaleString("fr-FR")} DA HT</p>
        <p className="text-sm">TVA appliquée : {tva} %</p>
      </section>

      <section className="p-6 bg-background border border-border/80 rounded-2xl space-y-4">
        <h2 className="text-base font-bold">Envoyer une note à l'équipe</h2>
        <FormulaireNote />
      </section>
    </main>
  );
}