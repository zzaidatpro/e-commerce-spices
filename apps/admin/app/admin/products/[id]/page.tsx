import { notFound } from 'next/navigation';
import { requireRole } from '@/actions/helper';
import { ProductForm } from '@/components/molecules/ProductForm';
import { DemandeModificationProduit } from '@/components/molecules/DemandeModificationProduit';
import { COLONNES_DEMANDE_PRODUIT, type DemandeModificationProduit as Demande } from '@/lib-admin/modificationsProduits';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();

  const auth = await requireRole(['admin', 'manager']);
  const isAdmin = auth.role === 'admin';

  const { data: produit, error } = await auth.supabase
    .from('produits')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) return <p className="text-xs text-destructive">Erreur : {error.message}</p>;
  if (!produit) notFound();

  // Manager : prix et stock passent par une demande à l'admin
  let demandes: Demande[] = [];
  if (!isAdmin) {
    const { data } = await auth.supabase
      .from('demandes_modification_produit')
      .select(COLONNES_DEMANDE_PRODUIT)
      .eq('produit_id', id)
      .order('created_at', { ascending: false })
      .limit(5);
    demandes = (data ?? []) as Demande[];
  }
  const ouverte = demandes.find((d) => d.statut === 'en_attente' || d.statut === 'approuvee') ?? null;
  const derniere = demandes.find((d) => d.demande_par === auth.user.id && d !== ouverte) ?? null;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-bold text-foreground">Modifier le produit</h1>
        <p className="text-xs text-muted-foreground">{produit.nom}</p>
      </div>
      <ProductForm valeurs={produit} isAdmin={isAdmin} />
      {!isAdmin && (
        <DemandeModificationProduit
          produitId={produit.id}
          prixActuel={Number(produit.prix_unitaire)}
          stockActuel={Number(produit.stock)}
          uniteBase={produit.unite_base ?? null}
          demandeOuverte={ouverte}
          derniere={derniere}
          utilisateurId={auth.user.id}
        />
      )}
    </div>
  );
}
