'use client';

import { useCallback, useEffect, useState } from 'react';

export type LigneGros = {
  conditionnementId: string;
  produitId: string;
  nom: string;
  slug: string;
  image: string | null;
  libelle: string;
  prixHt: number;
  quantite: number; 
};

const CLE = 'cart-gros';

function lire(): LigneGros[] {
  try {
    const raw = localStorage.getItem(CLE);
    return raw ? (JSON.parse(raw) as LigneGros[]) : [];
  } catch {
    return [];
  }
}

function ecrire(lignes: LigneGros[]) {
  localStorage.setItem(CLE, JSON.stringify(lignes));
}

export function useCartGros() {
  const [lignes, setLignes] = useState<LigneGros[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    setLignes(lire());
    setIsHydrated(true);
  }, []);

  // Lit le stockage au moment de l'ajout : plusieurs cartes peuvent écrire dans le même panier.
  const ajouter = useCallback((ligne: Omit<LigneGros, 'quantite'>, quantite = 1) => {
    const actuel = lire();
    const existe = actuel.some((l) => l.conditionnementId === ligne.conditionnementId);
    const nouveau = existe
      ? actuel.map((l) =>
          l.conditionnementId === ligne.conditionnementId
            ? { ...l, quantite: l.quantite + quantite }
            : l,
        )
      : [...actuel, { ...ligne, quantite }];
    ecrire(nouveau);
    setLignes(nouveau);
  }, []);

  const changerQuantite = useCallback((id: string, quantite: number) => {
    const actuel = lire();
    const nouveau =
      quantite <= 0
        ? actuel.filter((l) => l.conditionnementId !== id)
        : actuel.map((l) => (l.conditionnementId === id ? { ...l, quantite } : l));
    ecrire(nouveau);
    setLignes(nouveau);
  }, []);

  const retirer = useCallback((id: string) => changerQuantite(id, 0), [changerQuantite]);

  const vider = useCallback(() => {
    ecrire([]);
    setLignes([]);
  }, []);

  return { lignes, isHydrated, ajouter, changerQuantite, retirer, vider };
}