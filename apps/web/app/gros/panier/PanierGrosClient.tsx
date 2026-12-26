'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { useCartGros } from '@/lib-web/useCartGros';
import { calculerPanier } from '@/lib-web/calcul-panier';
import type { TarifPanier } from '@/components/molecules/panierGros';

const dinar = (n: number) => `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} DA`;

export default function PanierGrosClient({ tarif }: { tarif: TarifPanier }) {
  const { lignes, isHydrated, changerQuantite, retirer, vider } = useCartGros();

  if (!isHydrated) {
    return <p className="p-8 text-sm text-muted-foreground">Chargement du panier…</p>;
  }

  if (lignes.length === 0) {
    return (
      <main className="max-w-6xl mx-auto p-8 text-center space-y-4">
        <h1 className="text-2xl font-bold">Votre panier gros est vide</h1>
        <Link href="/gros" className="text-shop-orange font-semibold hover:underline">
          Voir les offres
        </Link>
      </main>
    );
  }

  const minimum = tarif.minimum_gros_ht ?? 150000;
  const calc = calculerPanier(
    lignes.map((l) => ({ prix_ht: l.prixHt, quantite: l.quantite })),
    tarif.tva_taux ?? 19,
  );
  const sousMinimum = calc.sousTotalHt < minimum;

  return (
    <main className="max-w-6xl mx-auto p-4 md:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <section className="lg:col-span-8 space-y-3">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold tracking-tight">Panier gros</h1>
          <button onClick={vider} className="text-xs text-muted-foreground hover:text-red-500 cursor-pointer">
            Vider le panier
          </button>
        </div>

        {lignes.map((l) => (
          <article
            key={l.conditionnementId}
            className="flex gap-4 p-4 bg-background border border-border/70 rounded-xl"
          >
            <div className="relative w-20 h-20 bg-muted rounded-lg overflow-hidden shrink-0">
              {l.image && (
                <Image src={l.image} alt={l.nom} fill sizes="80px" className="object-cover" />
              )}
            </div>

            <div className="flex-1 space-y-1">
              <p className="font-bold text-sm">{l.nom}</p>
              <p className="text-xs text-muted-foreground">{l.libelle}, prix HT par carton</p>
              <p className="text-sm font-semibold">{dinar(l.prixHt)}</p>
            </div>

            <div className="flex flex-col items-end gap-2">
              <div className="flex items-center gap-2 border border-border rounded-lg px-2 py-1">
                <button
                  aria-label="Diminuer"
                  onClick={() => changerQuantite(l.conditionnementId, l.quantite - 1)}
                  className="p-1 cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="text-xs font-bold w-6 text-center">{l.quantite}</span>
                <button
                  aria-label="Augmenter"
                  onClick={() => changerQuantite(l.conditionnementId, l.quantite + 1)}
                  className="p-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-sm font-bold">{dinar(l.prixHt * l.quantite)}</p>
              <button
                aria-label="Supprimer"
                onClick={() => retirer(l.conditionnementId)}
                className="p-2 text-muted-foreground hover:text-red-500 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </article>
        ))}
      </section>

      <aside className="lg:col-span-4 p-6 bg-background border border-border/80 rounded-2xl space-y-3 lg:sticky lg:top-20">
        <h2 className="text-base font-bold border-b border-border pb-3">Récapitulatif</h2>
        <div className="flex justify-between text-sm">
          <span>Sous-total HT</span>
          <span>{dinar(calc.sousTotalHt)}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span>TVA {calc.tauxTva} %</span>
          <span>{dinar(calc.tva)}</span>
        </div>
        <div className="flex justify-between font-bold">
          <span>Total TTC</span>
          <span>{dinar(calc.ttc)}</span>
        </div>

        {sousMinimum && (
          <p className="text-xs text-destructive">
            Minimum de commande : {dinar(minimum)} HT. Il vous manque {dinar(minimum - calc.sousTotalHt)} HT.
          </p>
        )}

        {/* Désactivé tant que le checkout gros n'existe pas */}
       {sousMinimum ? (
            <button
                type="button"
                disabled
                className="w-full py-3 rounded-xl bg-muted text-muted-foreground font-bold text-sm cursor-not-allowed"
            >
                Passer la commande
            </button>
            ) : (
            <Link
                href="/gros/checkout"
                className="block w-full py-3 rounded-xl bg-shop-orange text-white font-bold text-sm text-center hover:bg-shop-orange/90"
            >
                Passer la commande
            </Link>
            )}
      </aside>
    </main>
  );
}