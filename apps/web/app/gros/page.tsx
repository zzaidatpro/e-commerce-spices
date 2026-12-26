import Image from 'next/image';
import { createClient } from '@repo/database/server';
import { AjouterOffreGros } from '@/components/atoms/AjouterOffreGros';
import { BoutonFavori } from '@/components/atoms/BoutonFavori';

type OffreGros = {
  id: string;
  libelle: string;
  quantite_base: number;
  prix: number;
  produit: {
    id: string;
    nom: string;
    image_url: string | null;
    slug : string;
    family: string | null;
  } | null;
};

export default async function GrosPage() {
  const supabase = await createClient();
  const { data: favs } = await supabase.from("favoris").select("produit_id");
  const favoris = new Set((favs ?? []).map((f) => f.produit_id));
  const { data, error } = await supabase
    .from('conditionnements')
    .select('id, libelle, quantite_base, prix, produit:produits(id, nom, image_url, family, slug)')
    .eq('tarif', 'gros')
    .eq('actif', true)
    .order('libelle');

  if (error) console.error('Offres gros :', error.message);
  const offres = (data ?? []) as unknown as OffreGros[];

  return (
    <main className="max-w-6xl mx-auto p-4 md:p-8 space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Espace professionnel</h1>
        <p className="text-sm text-muted-foreground">
          Prix grossiste HT par conditionnement. La TVA (19 %) est ajoutée à la commande.
        </p>
      </header>

      {offres.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucune offre disponible pour le moment.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {offres.map((o) => (
            <article
              key={o.id}
              className="bg-background border border-border/60 rounded-xl overflow-hidden flex flex-col"
            >
              <div className="relative aspect-video bg-muted">
                {o.produit?.image_url ? (
                  <Image
                    src={o.produit.image_url}
                    alt={o.produit.nom}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="object-cover"
                  />
                ) : (
                  <div className="flex items-center justify-center h-full text-xs text-muted-foreground">
                    Image non disponible
                  </div>
                )}
              </div>

              <div className="p-4 space-y-2 flex-1">
                {o.produit?.family && (
                  <p className="text-[10px] font-medium uppercase tracking-wider text-shop-orange">
                    {o.produit.family}
                  </p>
                )}
                <h2 className="font-bold text-foreground">{o.produit?.nom}</h2>
                <p className="text-sm text-muted-foreground">{o.libelle}</p>
                <p className="text-xs text-muted-foreground">
                  {o.quantite_base} g ou ml par conditionnement
                </p>
                <p className="text-lg font-extrabold text-foreground">
                  {Number(o.prix).toFixed(2)} DA HT
                </p>
              </div>
              <div className="p-4 pt-0 flex items-center gap-2">
                <div className="flex-1">
                    <AjouterOffreGros
                    offre={{
                        conditionnementId: o.id,
                        produitId: o.produit?.id ?? '',
                        nom: o.produit?.nom ?? '',
                        slug: o.produit?.slug ?? '',
                        image: o.produit?.image_url ?? null,
                        libelle: o.libelle,
                        prixHt: Number(o.prix),
                    }}
                    />
                </div>
                {o.produit && (
                    <BoutonFavori produitId={o.produit.id} estFavoriInitial={favoris.has(o.produit.id)} />
                )}
                </div>
                            </article>
                        ))}
                        </div>
                    )}
    </main>
  );
}