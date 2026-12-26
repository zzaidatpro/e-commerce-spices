'use client';

import { useState } from 'react';
import { useCartGros } from '@/lib-web/useCartGros';

export type OffreGrosCard = {
  conditionnementId: string;
  produitId: string;
  nom: string;
  slug: string;
  image: string | null;
  libelle: string;
  prixHt: number;
};

export function AjouterOffreGros({ offre }: { offre: OffreGrosCard }) {
  const { ajouter } = useCartGros();
  const [cartons, setCartons] = useState(1);
  const [ajoute, setAjoute] = useState(false);

  return (
    <div className="flex items-center gap-2">
      <input
        type="number"
        min={1}
        value={cartons}
        onChange={(e) => setCartons(Math.max(1, Number(e.target.value) || 1))}
        className="w-16 px-2 py-1.5 border border-border rounded-lg text-sm bg-background"
        aria-label="Nombre de cartons"
      />
      <button
        type="button"
        onClick={() => {
          ajouter(offre, cartons);
          setAjoute(true);
        }}
        className="flex-1 py-2 bg-shop-orange hover:bg-shop-orange/90 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
      >
        Ajouter au panier
      </button>
      {ajoute && <span className="text-[11px] text-green-600">Ajouté</span>}
    </div>
  );
}