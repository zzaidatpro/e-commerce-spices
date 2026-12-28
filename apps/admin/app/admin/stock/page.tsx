import Link from 'next/link';
import { requireRole } from '@/actions/helper';
import { getAdminClient } from '@/lib-admin/supabase/admin';
import { StockForm } from '@/components/molecules/StockForm';

type ProduitStock = {
  id: string;
  nom: string;
  family: string | null;
  stock: number;
  image_url: string | null;
  prix_unitaire: number | string;
  unite_base: string | null;
  weight: string | null;
  poids_unitaire: number | string | null;
  conditionnements: OffreGros[] | null;
};

type OffreGros = {
  libelle: string;
  quantite_base: number | string;
  prix: number | string;
  actif: boolean;
};

type Tri = 'nom' | 'prix' | 'ventes' | 'stock';

const TRIS: { valeur: Tri; libelle: string }[] = [
  { valeur: 'stock', libelle: 'Stock' },
  { valeur: 'nom', libelle: 'Nom' },
  { valeur: 'prix', libelle: 'Prix détail' },
  { valeur: 'ventes', libelle: 'Meilleures ventes' },
];

// Commandes comptées comme ventes (mêmes statuts que la page Meilleures ventes, plus confirmée)
const STATUTS_VENTE = ['payée', 'expédiée', 'livrée', 'confirmée'];

const formaterQuantite = (base: number) =>
  (base / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 3 });

const formaterPrix = (prix: number) =>
  `${prix.toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} DA`;

// Taille d'un sac ou flacon d'après son libellé (« Sac 2kg », « Sac 500gr », « 900ml »), en g ou ml
function tailleLibelle(libelle: string): number | null {
  const m = libelle.toLowerCase().match(/([0-9]+(?:[.,][0-9]+)?)\s*(kg|gr|g|ml|l)\b/);
  if (!m) return null;
  const n = Number(m[1].replace(',', '.'));
  return m[2] === 'kg' || m[2] === 'l' ? n * 1000 : n;
}

export default async function StockPage({
  searchParams,
}: {
  searchParams: Promise<{ alerte?: string; tri?: string; ordre?: string }>;
}) {
  const { alerte, tri: triBrut, ordre: ordreBrut } = await searchParams;
  const auth = await requireRole(['admin', 'manager']);
  const isAdmin = auth.role === 'admin';

  const tri: Tri = (['nom', 'prix', 'ventes', 'stock'] as const).includes(triBrut as Tri)
    ? (triBrut as Tri)
    : 'stock';
  // Ordre par défaut : stock et nom croissants, prix et ventes décroissants
  const ordreDefaut = tri === 'prix' || tri === 'ventes' ? 'desc' : 'asc';
  const ordre = ordreBrut === 'asc' || ordreBrut === 'desc' ? ordreBrut : ordreDefaut;

  const { data: param } = await auth.supabase
    .from('parametres_site')
    .select('valeur')
    .eq('cle', 'seuil_alerte_stock')
    .maybeSingle();
  const seuil = Number(param?.valeur ?? 200); // en g ou ml

  const { data, error } = await auth.supabase
    .from('produits')
    .select(
      'id, nom, family, stock, image_url, prix_unitaire, unite_base, weight, poids_unitaire, conditionnements(libelle, quantite_base, prix, actif)'
    )
    .eq('conditionnements.tarif', 'gros');

  if (error) {
    return <p className="text-xs text-destructive">Erreur de chargement : {error.message}</p>;
  }

  // Ventes cumulées par produit (rôle vérifié ci-dessus ; lecture serveur des lignes de commande)
  // Lecture par pages : l'API limite à 1000 lignes par requête
  const ventes = new Map<string, number>();
  const TAILLE_PAGE = 1000;
  for (let debut = 0; ; debut += TAILLE_PAGE) {
    const { data: lignes, error: erreurVentes } = await getAdminClient()
      .from('order_items')
      .select('produit_id, quantite, orders!inner(statut)')
      .in('orders.statut', STATUTS_VENTE)
      .order('id', { ascending: true })
      .range(debut, debut + TAILLE_PAGE - 1);
    if (erreurVentes || !lignes) break;
    for (const l of lignes as { produit_id: string; quantite: number }[]) {
      ventes.set(l.produit_id, (ventes.get(l.produit_id) ?? 0) + Number(l.quantite));
    }
    if (lignes.length < TAILLE_PAGE) break;
  }

  const produits: ProduitStock[] = data ?? [];
  const enAlerte = produits.filter((p) => p.stock < seuil);
  const affiches = [...(alerte === '1' ? enAlerte : produits)];

  const sens = ordre === 'asc' ? 1 : -1;
  affiches.sort((a, b) => {
    let diff = 0;
    if (tri === 'nom') diff = a.nom.localeCompare(b.nom, 'fr');
    else if (tri === 'prix') diff = Number(a.prix_unitaire) - Number(b.prix_unitaire);
    else if (tri === 'ventes') diff = (ventes.get(a.id) ?? 0) - (ventes.get(b.id) ?? 0);
    else diff = a.stock - b.stock;
    return diff * sens || a.nom.localeCompare(b.nom, 'fr');
  });

  const lien = (params: { tri?: Tri; ordre?: string; alerte?: string }) => {
    const p = new URLSearchParams();
    const t = params.tri ?? tri;
    if (t !== 'stock') p.set('tri', t);
    if (params.ordre) p.set('ordre', params.ordre);
    const a = params.alerte ?? alerte;
    if (a === '1') p.set('alerte', '1');
    const s = p.toString();
    return s ? `/admin/stock?${s}` : '/admin/stock';
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-foreground">Stock</h1>
          <p className="text-xs text-muted-foreground">
            Seuil d'alerte : {formaterQuantite(seuil)} kg ou L · {enAlerte.length} produit(s) en alerte
            {!isAdmin && ' · lecture seule'}
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs">
          {alerte === '1' ? (
            <Link href={lien({ alerte: '0', ordre })} className="text-muted-foreground hover:underline">
              Afficher tous les produits
            </Link>
          ) : (
            <Link href={lien({ alerte: '1', ordre })} className="text-shop-orange font-semibold hover:underline">
              Afficher les alertes seulement
            </Link>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted-foreground">Trier par :</span>
        {TRIS.map((t) => {
          const actif = t.valeur === tri;
          // Un second clic sur le tri actif inverse l'ordre
          const href = actif ? lien({ tri: t.valeur, ordre: ordre === 'asc' ? 'desc' : 'asc' }) : lien({ tri: t.valeur });
          return (
            <Link
              key={t.valeur}
              href={href}
              className={`px-3 py-1.5 rounded-xl font-semibold ${
                actif ? 'bg-shop-orange text-white' : 'bg-muted text-muted-foreground hover:text-foreground'
              }`}
            >
              {t.libelle}
              {actif && (ordre === 'asc' ? ' ↑' : ' ↓')}
            </Link>
          );
        })}
      </div>

      <div className="border border-border rounded-2xl bg-card overflow-x-auto">
        <table className="w-full min-w-[48rem] text-left text-xs">
          <thead>
            <tr className="border-b border-border bg-muted/50 text-muted-foreground font-semibold">
              <th className="p-4">Produit</th>
              <th className="p-4">Famille</th>
              <th className="p-4 text-right">Prix détail</th>
              <th className="p-4 text-right">Prix gros (HT)</th>
              <th className="p-4 text-right">Vendus</th>
              <th className="p-4 text-right">Stock</th>
              <th className="p-4">État</th>
              <th className="p-4 text-right">{isAdmin ? 'Mise à jour' : 'Modification'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {affiches.length > 0 ? (
              affiches.map((p) => {
                const unite = p.unite_base === 'ml' ? 'L' : 'kg';
                const rupture = p.stock === 0;
                const alerteStock = p.stock > 0 && p.stock < seuil;
                return (
                  <tr
                    key={p.id}
                    className={rupture ? 'bg-red-500/5' : alerteStock ? 'bg-amber-500/5' : 'hover:bg-muted/30'}
                  >
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        {p.image_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={p.image_url}
                            alt={p.nom}
                            className="w-10 h-10 object-cover rounded-lg border border-border"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-muted" />
                        )}
                        <span className="font-semibold text-foreground">{p.nom}</span>
                      </div>
                    </td>
                    <td className="p-4 text-muted-foreground">{p.family ?? '—'}</td>
                    <td className="p-4 text-right whitespace-nowrap">
                      <div className="font-semibold">
                        {formaterPrix(Number(p.prix_unitaire))}
                        {p.weight && <span className="font-normal text-muted-foreground"> / {p.weight}</span>}
                      </div>
                      {Number(p.poids_unitaire) > 0 && (
                        <div className="text-[10px] text-muted-foreground">
                          {formaterPrix((Number(p.prix_unitaire) * 1000) / Number(p.poids_unitaire))} / {unite}
                        </div>
                      )}
                    </td>
                    <td className="p-4 text-right whitespace-nowrap">
                      {(p.conditionnements ?? []).filter((o) => Number(o.prix) > 0).length > 0 ? (
                        (p.conditionnements ?? [])
                          .filter((o) => Number(o.prix) > 0)
                          .map((o, i) => {
                            const total = Number(o.quantite_base);
                            const taille = tailleLibelle(o.libelle);
                            const nb = taille ? Math.round(total / taille) : null;
                            return (
                              <div key={i} className={o.actif ? '' : 'opacity-50'} title={o.actif ? undefined : 'Offre inactive'}>
                                <div className="font-semibold">
                                  {formaterPrix(Number(o.prix))}
                                  <span className="font-normal text-muted-foreground">
                                    {' '}/ {formaterQuantite(total)} {unite}
                                  </span>
                                </div>
                                <div className="text-[10px] text-muted-foreground">
                                  {nb && nb > 1 ? `${nb} × ${o.libelle}` : o.libelle}
                                  {total > 0 && ` · ${formaterPrix((Number(o.prix) * 1000) / total)} / ${unite}`}
                                  {!o.actif && ' · inactive'}
                                </div>
                              </div>
                            );
                          })
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="p-4 text-right font-mono">{ventes.get(p.id) ?? 0}</td>
                    <td className="p-4 text-right font-mono font-semibold whitespace-nowrap">
                      {formaterQuantite(p.stock)} {unite}
                    </td>
                    <td className="p-4">
                      {rupture ? (
                        <span className="px-2 py-1 rounded-full text-[10px] font-bold bg-red-500/10 text-red-600">
                          Rupture
                        </span>
                      ) : alerteStock ? (
                        <span className="px-2 py-1 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-600">
                          Alerte
                        </span>
                      ) : (
                        <span className="px-2 py-1 rounded-full text-[10px] font-bold bg-green-500/10 text-green-600">
                          Suffisant
                        </span>
                      )}
                    </td>
                    <td className="p-4 text-right">
                      {isAdmin ? (
                        <StockForm produitId={p.id} stock={p.stock} unite={unite} />
                      ) : (
                        <Link href={`/admin/products/${p.id}#demande`} className="text-shop-orange font-semibold hover:underline">
                          Demander
                        </Link>
                      )}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={8} className="p-8 text-center text-muted-foreground">
                  {alerte === '1' ? 'Aucun produit en alerte.' : 'Aucun produit.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
