export type Palier = { montant: number; pourcentage: number };

// Réglages du panier détail, modifiables dans /admin/settings
export type ReglagesDetail = {
  frais_livraison: number;
  seuil_livraison_gratuite: number;
  paliers: Palier[];
};

const centimes = (n: number) => Math.round(n * 100) / 100;

// Même calcul que create_order, qui reste seul à décider du montant facturé
export function calculerDetail(sousTotalBrut: number, reglages: ReglagesDetail, pourcentageCode = 0) {
  const sousTotal = centimes(sousTotalBrut);

  const palier = reglages.paliers
    .filter((p) => p.montant <= sousTotal)
    .reduce<Palier | null>((max, p) => (!max || p.montant > max.montant ? p : max), null);
  const pourcentagePalier = palier?.pourcentage ?? 0;

  // Pas de cumul : la remise la plus forte s'applique
  const codeApplique = pourcentageCode > pourcentagePalier;
  const pourcentage = codeApplique ? pourcentageCode : pourcentagePalier;
  const remise = centimes((sousTotal * pourcentage) / 100);

  const livraisonOfferte = sousTotal > reglages.seuil_livraison_gratuite;
  const frais = livraisonOfferte || sousTotal === 0 ? 0 : reglages.frais_livraison;

  return {
    sousTotal,
    pourcentage,
    remise,
    codeApplique,
    livraisonOfferte,
    frais,
    total: centimes(sousTotal - remise + frais),
  };
}
