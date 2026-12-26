"use client";

import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { Badge } from "@repo/ui";
import { useCart } from "@/lib-web/useCart";
import { useCartGros } from "@/lib-web/useCartGros";
import { useTarif } from "@/lib-web/useTarif";

interface IconePanierProps {
  onOuvrir: () => void;
}

export function IconePanier({ onOuvrir }: IconePanierProps) {
  const tarif = useTarif();
  const detail = useCart();
  const gros = useCartGros();

  const estGros = tarif === "gros";
  const quantite =
    tarif === "gros"
      ? gros.isHydrated
        ? gros.lignes.reduce((somme, l) => somme + l.quantite, 0)
        : 0
      : tarif === "detail" && detail.isHydrated
        ? detail.totalItems
        : 0;

  const contenu = (
    <>
      <ShoppingCart className="w-5 h-5" />
      {quantite > 0 && (
        <Badge className="absolute -top-1 -right-1 h-4 w-4 flex items-center justify-center p-0 bg-shop-light-green text-white text-[9px] font-bold">
          {quantite}
        </Badge>
      )}
    </>
  );

  const classe = "p-2 text-foreground hover:text-shop-orange relative transition-colors";

  if (estGros) {
    return (
      <Link href="/gros/panier" className={classe} aria-label="Panier">
        {contenu}
      </Link>
    );
  }

  return (
    <button type="button" onClick={onOuvrir} className={classe} aria-label="Panier">
      {contenu}
    </button>
  );
}