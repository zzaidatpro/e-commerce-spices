"use client";

import React from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { ShoppingCart, X, Plus, Minus, Trash2, ArrowRight } from "lucide-react";
import { useCart } from "@/lib-web/useCart";
import { useCartGros } from "@/lib-web/useCartGros";
import { useTarif } from "@/lib-web/useTarif";

interface CartSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

type LigneAffichee = {
  id: string;
  nom: string;
  image: string | null;
  detail: string | null;
  prix: number;
  quantite: number;
};

export const CartSheet = ({ isOpen, onClose }: CartSheetProps) => {
  const tarif = useTarif();
  const detail = useCart();
  const gros = useCartGros();

  if (!isOpen) return null;

  const estGros = tarif === "gros";
  const pret = estGros ? gros.isHydrated : detail.isHydrated;

  const lignes: LigneAffichee[] = estGros
    ? gros.lignes.map((l) => ({
        id: l.conditionnementId,
        nom: l.nom,
        image: l.image ?? null,
        detail: l.libelle,
        prix: l.prixHt,
        quantite: l.quantite,
      }))
    : detail.cart.map((i) => ({
        id: i.id,
        nom: i.name,
        image: i.image ?? null,
        detail: i.weight ?? null,
        prix: i.price,
        quantite: i.quantity,
      }));

  const nombreArticles = lignes.reduce((somme, l) => somme + l.quantite, 0);
  const total = lignes.reduce((somme, l) => somme + l.prix * l.quantite, 0);
  const unite = estGros ? "DA HT / carton" : "Da";

  const changerQuantite = (id: string, quantite: number) =>
    estGros ? gros.changerQuantite(id, quantite) : detail.updateQuantity(id, quantite);
  const retirer = (id: string) => (estGros ? gros.retirer(id) : detail.removeItem(id));
  const viderPanier = () => (estGros ? gros.vider() : detail.clearCart());

  // Rendu dans <body> : le backdrop-blur du header enferme sinon le panneau dans sa hauteur
  return createPortal(
    <div data-testid="panier-lateral" className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-background h-full shadow-2xl flex flex-col border-l border-border animate-in slide-in-from-right duration-300">
        <div className="flex items-center justify-between p-4 border-b border-border bg-secondary/10">
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 text-shop-orange" />
            <h2 className="text-base font-bold text-foreground">Votre Panier ({nombreArticles})</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-muted-foreground hover:text-foreground rounded-md transition-colors cursor-pointer"
            aria-label="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div data-testid="panier-lignes" className="flex-1 min-h-0 overflow-y-auto p-4 flex flex-col gap-3">
          {!pret ? (
            <p className="text-sm text-muted-foreground text-center">Chargement…</p>
          ) : lignes.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center gap-3 text-muted-foreground">
              <div className="p-4 bg-secondary/40 rounded-full border border-border/60">
                <ShoppingCart className="w-10 h-10 stroke-1 text-muted-foreground/60" />
              </div>
              <p className="text-sm font-medium">Votre panier est actuellement vide.</p>
              <Link
                href={estGros ? "/gros" : "/products"}
                onClick={onClose}
                className="mt-2 px-5 py-2.5 bg-shop-orange text-white text-xs font-semibold rounded-xl hover:bg-shop-orange/90 transition-colors shadow-xs"
              >
                {estGros ? "Voir les offres gros" : "Découvrir nos épices"}
              </Link>
            </div>
          ) : (
            lignes.map((l) => (
              <div
                key={l.id}
                className="shrink-0 flex items-center gap-3 p-3 bg-background border border-border/80 rounded-2xl shadow-2xs"
              >
                <div className="relative w-16 h-16 rounded-xl overflow-hidden bg-secondary/40 shrink-0 border border-border/40">
                  {l.image ? (
                    <Image src={l.image} alt={l.nom} fill className="object-cover" />
                  ) : (
                    <div className="flex items-center justify-center h-full text-[10px] text-muted-foreground font-medium">
                      Tej Patta
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-1 text-left flex-1 min-w-0">
                  <h4 className="text-xs font-bold text-foreground line-clamp-1">{l.nom}</h4>
                  {l.detail && (
                    <span className="text-[11px] text-muted-foreground">{l.detail}</span>
                  )}
                  <span className="text-xs font-semibold text-muted-foreground mt-1">
                    {l.prix.toFixed(2)} {unite}
                  </span>
                </div>

                <div className="flex flex-col items-end gap-2 shrink-0">
                  <button
                    onClick={() => retirer(l.id)}
                    className="p-1 text-muted-foreground hover:text-red-500 transition-colors cursor-pointer"
                    title="Supprimer l'article"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>

                  <div className="flex items-center gap-1 border border-border rounded-lg bg-secondary/30 px-1.5 py-0.5">
                    <button
                      onClick={() => changerQuantite(l.id, l.quantite - 1)}
                      className="p-1 text-muted-foreground hover:text-foreground cursor-pointer rounded-md hover:bg-background transition-colors"
                      aria-label="Diminuer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="text-xs font-bold w-4 text-center text-foreground">
                      {l.quantite}
                    </span>
                    <button
                      onClick={() => changerQuantite(l.id, l.quantite + 1)}
                      className="p-1 text-muted-foreground hover:text-foreground cursor-pointer rounded-md hover:bg-background transition-colors"
                      aria-label="Augmenter"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {pret && lignes.length > 0 && (
          <div className="p-4 border-t border-border bg-secondary/20 flex flex-col gap-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground font-medium">Sous-total :</span>
              <span className="font-extrabold text-foreground text-base">
                {total.toFixed(2)} {unite}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <Link
                href={estGros ? "/gros/panier" : "/cart"}
                onClick={onClose}
                className="w-full py-2.5 bg-shop-orange hover:bg-shop-orange/90 text-white font-bold text-xs rounded-xl text-center transition-colors shadow-xs flex items-center justify-center gap-2"
              >
                <span>Voir le panier complet</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <button
                onClick={viderPanier}
                className="w-full py-1 text-[11px] text-muted-foreground hover:text-red-500 transition-colors cursor-pointer"
              >
                Vider le panier
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
};