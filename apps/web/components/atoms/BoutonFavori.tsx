"use client";

import { useState, useTransition } from "react";
import { Heart } from "lucide-react";
import { ajouterFavori, retirerFavori } from "@/actions/actionWishlist";

export function BoutonFavori({
  produitId,
  estFavoriInitial,
}: {
  produitId: string;
  estFavoriInitial: boolean;
}) {
  const [estFavori, setEstFavori] = useState(estFavoriInitial);
  const [pending, startTransition] = useTransition();

  const basculer = () => {
    const ancien = estFavori;
    setEstFavori(!ancien);
    startTransition(async () => {
      const res = ancien ? await retirerFavori(produitId) : await ajouterFavori(produitId);
      if (res.error) setEstFavori(ancien);
    });
  };

  return (
    <button
      type="button"
      onClick={basculer}
      disabled={pending}
      aria-pressed={estFavori}
      aria-label={estFavori ? "Retirer des favoris" : "Ajouter aux favoris"}
      className="p-2 rounded-full hover:bg-secondary transition-colors cursor-pointer disabled:opacity-50"
    >
      <Heart
        className={`w-5 h-5 ${estFavori ? "fill-red-500 text-red-500" : "text-muted-foreground"}`}
      />
    </button>
  );
}