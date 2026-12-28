export type StatutModificationProduit =
  | 'en_attente'
  | 'approuvee'
  | 'refusee'
  | 'utilisee'
  | 'annulee'
  | 'expiree';

export type DemandeModificationProduit = {
  id: string;
  produit_id: string;
  demande_par: string | null;
  statut: StatutModificationProduit;
  motif: string;
  prix_actuel: number | string;
  stock_actuel: number;
  prix_suggere: number | string | null;
  stock_suggere: number | null;
  prix_approuve: number | string | null;
  stock_approuve: number | null;
  commentaire_admin: string | null;
  traitee_at: string | null;
  droit_expire_at: string | null;
  utilisee_at: string | null;
  created_at: string;
};

export const COLONNES_DEMANDE_PRODUIT =
  'id, produit_id, demande_par, statut, motif, prix_actuel, stock_actuel, prix_suggere, stock_suggere, prix_approuve, stock_approuve, commentaire_admin, traitee_at, droit_expire_at, utilisee_at, created_at';

export const LIBELLE_STATUT_PRODUIT: Record<StatutModificationProduit, string> = {
  en_attente: 'En attente de l’admin',
  approuvee: 'Approuvée · à appliquer',
  refusee: 'Refusée',
  utilisee: 'Appliquée',
  annulee: 'Annulée',
  expiree: 'Droit expiré',
};

export const STYLE_STATUT_PRODUIT: Record<StatutModificationProduit, string> = {
  en_attente: 'bg-amber-500/10 text-amber-600',
  approuvee: 'bg-blue-500/10 text-blue-600',
  refusee: 'bg-red-500/10 text-red-600',
  utilisee: 'bg-green-500/10 text-green-600',
  annulee: 'bg-muted text-muted-foreground',
  expiree: 'bg-muted text-muted-foreground',
};

export const formaterPrixDA = (v: number | string | null) =>
  v === null ? '—' : `${Number(v).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} DA`;

// Stock en unité de base (g ou ml) → kg ou L
export const formaterStock = (v: number | null, uniteBase: string | null) =>
  v === null
    ? '—'
    : `${(v / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 3 })} ${uniteBase === 'ml' ? 'L' : 'kg'}`;

export const formaterDate = (d: string) =>
  new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
