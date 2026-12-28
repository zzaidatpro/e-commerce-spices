import Link from 'next/link';
import { requireRole } from '@/actions/helper';
import { DecisionModificationProduit } from '@/components/molecules/DecisionModificationProduit';
import {
  COLONNES_DEMANDE_PRODUIT,
  formaterDate,
  formaterPrixDA,
  formaterStock,
  LIBELLE_STATUT_PRODUIT,
  STYLE_STATUT_PRODUIT,
  type DemandeModificationProduit,
} from '@/lib-admin/modificationsProduits';

type Produit = { id: string; nom: string; image_url: string | null; unite_base: string | null; prix_unitaire: number | string; stock: number };
type Personne = { id: string; prenom: string | null; nom: string | null };

export default async function ModificationsProduitsPage() {
  const auth = await requireRole(['admin', 'manager']);
  const isAdmin = auth.role === 'admin';

  // Le manager ne suit que ses propres demandes
  let requete = auth.supabase
    .from('demandes_modification_produit')
    .select(COLONNES_DEMANDE_PRODUIT)
    .order('created_at', { ascending: false })
    .limit(200);
  if (!isAdmin) requete = requete.eq('demande_par', auth.user.id);

  const { data, error } = await requete;
  if (error) return <p className="text-xs text-destructive">Erreur : {error.message}</p>;
  const demandes = (data ?? []) as DemandeModificationProduit[];

  const idsProduits = [...new Set(demandes.map((d) => d.produit_id))];
  const { data: prods } = idsProduits.length
    ? await auth.supabase.from('produits').select('id, nom, image_url, unite_base, prix_unitaire, stock').in('id', idsProduits)
    : { data: [] };
  const produits = new Map(((prods ?? []) as Produit[]).map((p) => [p.id, p]));

  // Noms des demandeurs : l'admin lit tous les profils
  const idsPersonnes = [...new Set(demandes.map((d) => d.demande_par).filter((v): v is string => Boolean(v)))];
  const { data: pers } = isAdmin && idsPersonnes.length
    ? await auth.supabase.from('profiles').select('id, prenom, nom').in('id', idsPersonnes)
    : { data: [] };
  const personnes = new Map(((pers ?? []) as Personne[]).map((p) => [p.id, `${p.prenom ?? ''} ${p.nom ?? ''}`.trim()]));

  const ouvertes = demandes.filter((d) => d.statut === 'en_attente' || d.statut === 'approuvee');
  const cloturees = demandes.filter((d) => d.statut !== 'en_attente' && d.statut !== 'approuvee');

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-xl font-bold text-foreground">Demandes de modification prix / stock</h1>
        <p className="text-xs text-muted-foreground">
          {isAdmin
            ? 'Le manager propose, vous approuvez (valeurs ajustables) ou refusez. Une approbation donne un droit unique, valable 7 jours.'
            : 'Vos demandes. Une fois approuvée, appliquez la modification depuis la fiche produit (droit unique, valable 7 jours).'}
        </p>
      </div>

      <section className="flex flex-col gap-4">
        <h2 className="text-sm font-bold text-foreground">En cours ({ouvertes.length})</h2>
        {ouvertes.length === 0 && <p className="text-xs text-muted-foreground">Aucune demande en cours.</p>}
        {ouvertes.map((d) => {
          const p = produits.get(d.produit_id);
          const unite = p?.unite_base === 'ml' ? 'L' : 'kg';
          return (
            <article
              key={d.id}
              data-testid="modification-produit"
              className="border border-border rounded-2xl bg-card p-5 flex flex-col gap-3 text-xs"
            >
              <div className="flex items-center justify-between gap-3">
                <Link href={`/admin/products/${d.produit_id}`} className="flex items-center gap-3 hover:underline">
                  {p?.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.image_url} alt={p.nom} className="w-10 h-10 object-cover rounded-lg border border-border" />
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-muted" />
                  )}
                  <span className="font-semibold text-foreground">{p?.nom ?? 'Produit supprimé'}</span>
                </Link>
                <span className={`px-2 py-1 rounded-full text-[10px] font-bold ${STYLE_STATUT_PRODUIT[d.statut]}`}>
                  {LIBELLE_STATUT_PRODUIT[d.statut]}
                </span>
              </div>
              <p className="text-muted-foreground">
                {isAdmin && <>{(d.demande_par && personnes.get(d.demande_par)) || 'Manager'} · </>}
                demandée le {formaterDate(d.created_at)}
              </p>

              <div className="overflow-x-auto"><table className="w-full min-w-[22rem] text-left">
                <thead>
                  <tr className="text-muted-foreground border-b border-border">
                    <th className="py-1 font-semibold" />
                    <th className="py-1 font-semibold">Lors de la demande</th>
                    <th className="py-1 font-semibold">Actuel</th>
                    <th className="py-1 font-semibold">Suggéré</th>
                    {d.statut === 'approuvee' && <th className="py-1 font-semibold">Approuvé</th>}
                  </tr>
                </thead>
                <tbody>
                  {d.prix_suggere !== null && (
                    <tr>
                      <td className="py-1 text-muted-foreground">Prix</td>
                      <td className="py-1">{formaterPrixDA(d.prix_actuel)}</td>
                      <td className="py-1">{formaterPrixDA(p?.prix_unitaire ?? null)}</td>
                      <td className="py-1 font-semibold text-foreground">{formaterPrixDA(d.prix_suggere)}</td>
                      {d.statut === 'approuvee' && <td className="py-1 font-semibold">{formaterPrixDA(d.prix_approuve)}</td>}
                    </tr>
                  )}
                  {d.stock_suggere !== null && (
                    <tr>
                      <td className="py-1 text-muted-foreground">Stock</td>
                      <td className="py-1">{formaterStock(d.stock_actuel, p?.unite_base ?? null)}</td>
                      <td className="py-1">{formaterStock(p?.stock ?? null, p?.unite_base ?? null)}</td>
                      <td className="py-1 font-semibold text-foreground">{formaterStock(d.stock_suggere, p?.unite_base ?? null)}</td>
                      {d.statut === 'approuvee' && (
                        <td className="py-1 font-semibold">{formaterStock(d.stock_approuve, p?.unite_base ?? null)}</td>
                      )}
                    </tr>
                  )}
                </tbody>
              </table></div>

              <p className="text-foreground">Motif : {d.motif}</p>
              {d.commentaire_admin && <p className="text-muted-foreground">Avis de l’admin : {d.commentaire_admin}</p>}
              {d.statut === 'approuvee' && d.droit_expire_at && (
                <p className="text-muted-foreground">Droit valable jusqu’au {formaterDate(d.droit_expire_at)}</p>
              )}

              {isAdmin && d.statut === 'en_attente' && (
                <DecisionModificationProduit
                  id={d.id}
                  prixSuggere={d.prix_suggere === null ? null : Number(d.prix_suggere)}
                  stockSuggere={d.stock_suggere}
                  unite={unite}
                />
              )}
              {!isAdmin && d.statut === 'approuvee' && (
                <Link
                  href={`/admin/products/${d.produit_id}#demande`}
                  className="self-start px-3 py-2 bg-green-600 text-white text-xs font-bold rounded-xl"
                >
                  Appliquer depuis la fiche produit
                </Link>
              )}
            </article>
          );
        })}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-bold text-foreground">Historique</h2>
        {cloturees.length === 0 && <p className="text-xs text-muted-foreground">Aucune demande clôturée.</p>}
        {cloturees.map((d) => {
          const p = produits.get(d.produit_id);
          const u = p?.unite_base ?? null;
          return (
            <div key={d.id} className="flex flex-col gap-1 border border-border rounded-xl p-3 text-xs">
              <div className="flex items-center justify-between gap-3">
                <span>
                  <span className="font-semibold">{p?.nom ?? 'Produit supprimé'}</span>
                  {isAdmin && d.demande_par && <> · {personnes.get(d.demande_par) || 'Manager'}</>} ·{' '}
                  {formaterDate(d.created_at)}
                </span>
                <span className={`px-2 py-1 rounded-full text-[10px] font-bold ${STYLE_STATUT_PRODUIT[d.statut]}`}>
                  {LIBELLE_STATUT_PRODUIT[d.statut]}
                </span>
              </div>
              <span className="text-muted-foreground">
                {d.prix_suggere !== null &&
                  `Prix ${formaterPrixDA(d.prix_actuel)} → ${formaterPrixDA(d.prix_approuve ?? d.prix_suggere)} `}
                {d.stock_suggere !== null &&
                  `Stock ${formaterStock(d.stock_actuel, u)} → ${formaterStock(d.stock_approuve ?? d.stock_suggere, u)}`}
              </span>
              <span className="text-muted-foreground">Motif : {d.motif}</span>
              {d.commentaire_admin && <span className="text-muted-foreground">Avis de l’admin : {d.commentaire_admin}</span>}
            </div>
          );
        })}
      </section>
    </div>
  );
}
