export type LignePanier = { prix_ht: number; quantite: number };

export function calculerPanier(lignes: LignePanier[], tauxTva: number) {
  const sousTotalHt = lignes.reduce((s, l) => s + l.prix_ht * l.quantite, 0);
  const tva = Math.round(sousTotalHt * tauxTva) / 100;
  return {
    sousTotalHt,
    tauxTva,
    tva,
    ttc: sousTotalHt + tva,
  };
}