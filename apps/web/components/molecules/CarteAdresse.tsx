"use client";

import type { AdresseLivraison, TypeLieu } from "@/lib-web/adresses";

const LIBELLE: Record<TypeLieu, string> = {
  maison: "Maison",
  magasin: "Magasin",
  depot: "Dépôt",
};

type Props = {
  adresse: AdresseLivraison;
  selectionnee?: boolean;
  onSelectionner?: () => void;
  onModifier?: () => void;
  onSupprimer?: () => void;
};

export function CarteAdresse({ adresse, selectionnee, onSelectionner, onModifier, onSupprimer }: Props) {
  const texte = (
    <div className="flex flex-col gap-1 text-left">
      <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
        {LIBELLE[adresse.type_lieu]}
      </span>
      <p className="text-sm text-foreground">{adresse.adresse_complete}</p>
    </div>
  );

  if (onSelectionner) {
    return (
      <button
        type="button"
        onClick={onSelectionner}
        aria-pressed={selectionnee}
        className={`w-full p-4 rounded-xl border transition-colors ${
          selectionnee ? "border-shop-orange bg-shop-orange/5" : "border-border hover:border-shop-orange/50"
        }`}
      >
        {texte}
      </button>
    );
  }

  return (
    <div className="p-4 rounded-xl border border-border flex flex-col gap-3">
      {texte}
      <div className="flex gap-3 text-xs font-semibold">
        {onModifier && (
          <button type="button" onClick={onModifier} className="text-shop-orange hover:underline cursor-pointer">
            Modifier
          </button>
        )}
        {onSupprimer && (
          <button type="button" onClick={onSupprimer} className="text-red-500 hover:underline cursor-pointer">
            Supprimer
          </button>
        )}
      </div>
    </div>
  );
}