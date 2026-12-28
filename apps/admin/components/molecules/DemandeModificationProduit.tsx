'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  soumettreModificationProduitAction,
  annulerModificationProduitAction,
  appliquerModificationProduitAction,
} from '@/actions/actionModificationsProduits';
import {
  formaterDate,
  formaterPrixDA,
  formaterStock,
  LIBELLE_STATUT_PRODUIT,
  STYLE_STATUT_PRODUIT,
  type DemandeModificationProduit as Demande,
} from '@/lib-admin/modificationsProduits';

const champ =
  'w-full px-3 py-2 border border-border rounded-xl bg-background text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-shop-orange/50';
const bouton = 'px-3 py-2 text-white text-xs font-bold rounded-xl disabled:opacity-50';

type Props = {
  produitId: string;
  prixActuel: number;
  stockActuel: number;
  uniteBase: string | null;
  demandeOuverte: Demande | null;
  derniere: Demande | null;
  utilisateurId: string;
};

// Volet manager sur la fiche produit : demander, suivre, appliquer le droit unique
export function DemandeModificationProduit({
  produitId,
  prixActuel,
  stockActuel,
  uniteBase,
  demandeOuverte,
  derniere,
  utilisateurId,
}: Props) {
  const router = useRouter();
  const [erreur, setErreur] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const unite = uniteBase === 'ml' ? 'L' : 'kg';

  const lancer = (fn: () => Promise<{ error?: string }>) => {
    setErreur(null);
    startTransition(async () => {
      const r = await fn();
      if (r.error) setErreur(r.error);
      else router.refresh();
    });
  };

  const d = demandeOuverte;
  const mienne = d?.demande_par === utilisateurId;

  return (
    <section id="demande" className="flex flex-col gap-3 max-w-3xl border border-border rounded-2xl bg-card p-5 text-xs">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-bold text-foreground">Modifier le prix ou le stock</h2>
        {d && (
          <span className={`px-2 py-1 rounded-full text-[10px] font-bold ${STYLE_STATUT_PRODUIT[d.statut]}`}>
            {LIBELLE_STATUT_PRODUIT[d.statut]}
          </span>
        )}
      </div>

      {d ? (
        <>
          <div className="overflow-x-auto"><table className="w-full min-w-[22rem] text-left">
            <thead>
              <tr className="text-muted-foreground border-b border-border">
                <th className="py-1 font-semibold" />
                <th className="py-1 font-semibold">Actuel</th>
                <th className="py-1 font-semibold">Demandé</th>
                {d.statut === 'approuvee' && <th className="py-1 font-semibold">Approuvé</th>}
              </tr>
            </thead>
            <tbody>
              {d.prix_suggere !== null && (
                <tr>
                  <td className="py-1 text-muted-foreground">Prix</td>
                  <td className="py-1">{formaterPrixDA(prixActuel)}</td>
                  <td className="py-1">{formaterPrixDA(d.prix_suggere)}</td>
                  {d.statut === 'approuvee' && (
                    <td className="py-1 font-semibold text-foreground">{formaterPrixDA(d.prix_approuve)}</td>
                  )}
                </tr>
              )}
              {d.stock_suggere !== null && (
                <tr>
                  <td className="py-1 text-muted-foreground">Stock</td>
                  <td className="py-1">{formaterStock(stockActuel, uniteBase)}</td>
                  <td className="py-1">{formaterStock(d.stock_suggere, uniteBase)}</td>
                  {d.statut === 'approuvee' && (
                    <td className="py-1 font-semibold text-foreground">{formaterStock(d.stock_approuve, uniteBase)}</td>
                  )}
                </tr>
              )}
            </tbody>
          </table></div>
          <p className="text-muted-foreground">Motif : {d.motif} · envoyée le {formaterDate(d.created_at)}</p>
          {d.commentaire_admin && <p className="text-muted-foreground">Avis de l’admin : {d.commentaire_admin}</p>}

          {d.statut === 'approuvee' && d.stock_approuve !== null && stockActuel !== d.stock_actuel && (
            <p className="p-2 rounded-lg bg-amber-500/10 text-amber-700">
              Le stock a changé depuis la demande ({formaterStock(d.stock_actuel, uniteBase)} →{' '}
              {formaterStock(stockActuel, uniteBase)}). L’application remplacera le stock actuel par la valeur approuvée.
            </p>
          )}

          {!mienne && <p className="text-muted-foreground">Demande ouverte par un autre manager.</p>}

          {mienne && d.statut === 'en_attente' && (
            <button
              type="button"
              disabled={isPending}
              onClick={() => lancer(() => annulerModificationProduitAction(d.id))}
              className="self-start px-3 py-2 border border-border text-xs font-bold rounded-xl disabled:opacity-50"
            >
              Retirer la demande
            </button>
          )}

          {mienne && d.statut === 'approuvee' && (
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={isPending}
                onClick={() => {
                  if (confirm('Appliquer les valeurs approuvées ? Ce droit ne peut servir qu’une fois.')) {
                    lancer(() => appliquerModificationProduitAction(d.id));
                  }
                }}
                className={`${bouton} bg-green-600`}
              >
                {isPending ? '...' : 'Appliquer la modification'}
              </button>
              {d.droit_expire_at && (
                <span className="text-muted-foreground">Valable jusqu’au {formaterDate(d.droit_expire_at)}</span>
              )}
            </div>
          )}
        </>
      ) : (
        <form
          action={(fd) => lancer(() => soumettreModificationProduitAction(produitId, fd))}
          className="grid grid-cols-1 sm:grid-cols-2 gap-3"
        >
          {derniere && (
            <p className="sm:col-span-2 text-muted-foreground">
              Dernière demande : {LIBELLE_STATUT_PRODUIT[derniere.statut]} le{' '}
              {formaterDate(derniere.utilisee_at ?? derniere.traitee_at ?? derniere.created_at)}
              {derniere.statut === 'refusee' && derniere.commentaire_admin ? ` · Motif : ${derniere.commentaire_admin}` : ''}
            </p>
          )}
          <label className="flex flex-col gap-1.5">
            <span className="font-semibold">Prix suggéré (DA) · actuel {formaterPrixDA(prixActuel)}</span>
            <input name="prix" type="text" inputMode="decimal" placeholder="Laisser vide si inchangé" className={champ} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-semibold">
              Stock à mettre à jour ({unite}) · actuel {formaterStock(stockActuel, uniteBase)}
            </span>
            <input name="stock" type="text" inputMode="decimal" placeholder="Laisser vide si inchangé" className={champ} />
          </label>
          <label className="sm:col-span-2 flex flex-col gap-1.5">
            <span className="font-semibold">Motif *</span>
            <textarea
              name="motif"
              required
              minLength={5}
              rows={2}
              placeholder="Ex. : inventaire du 28/12, hausse du prix fournisseur..."
              className={champ}
            />
          </label>
          <button type="submit" disabled={isPending} className={`sm:col-span-2 ${bouton} bg-shop-orange`}>
            {isPending ? 'Envoi...' : 'Envoyer la demande à l’admin'}
          </button>
        </form>
      )}

      {erreur && <p className="text-destructive">{erreur}</p>}
    </section>
  );
}
