import Link from "next/link";
import { createClient } from "@repo/database/server";
import { BoutonFavori } from "@/components/atoms/BoutonFavori";

type ProduitFavori = { id: string; nom: string; family: string | null };

export default async function FavorisPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("favoris")
    .select("produit:produits(id, nom, family)")
    .order("created_at", { ascending: false });

  const produits = ((data ?? []) as unknown as { produit: ProduitFavori | null }[])
    .map((f) => f.produit)
    .filter((p): p is ProduitFavori => p !== null);

  return (
    <main className="max-w-3xl mx-auto p-4 md:p-8 space-y-4">
      <h1 className="text-2xl font-bold">Mes favoris</h1>
      {produits.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Vous n'avez pas encore de favoris. <Link href="/gros" className="text-shop-orange underline">Voir les offres</Link>
        </p>
      ) : (
        produits.map((p) => (
          <div key={p.id} className="flex items-center justify-between p-4 bg-background border border-border/70 rounded-xl">
            <div>
              <p className="font-bold text-sm">{p.nom}</p>
              {p.family && <p className="text-xs text-muted-foreground">{p.family}</p>}
            </div>
            <BoutonFavori produitId={p.id} estFavoriInitial={true} />
          </div>
        ))
      )}
    </main>
  );
}