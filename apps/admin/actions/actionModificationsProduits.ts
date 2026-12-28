'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from './helper';

type Resultat = { success?: boolean; error?: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Saisie : prix en DA, stock en kg ou L (converti en g ou ml). Vide = inchangé.
function lirePrix(v: FormDataEntryValue | null): number | null | 'invalide' {
  const s = String(v ?? '').trim().replace(',', '.');
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 'invalide';
}

function lireStock(v: FormDataEntryValue | null): number | null | 'invalide' {
  const s = String(v ?? '').trim().replace(',', '.');
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 1000) : 'invalide';
}

function revalider(produitId?: string) {
  revalidatePath('/admin/modifications-produits');
  revalidatePath('/admin/stock');
  revalidatePath('/admin/products');
  if (produitId) revalidatePath(`/admin/products/${produitId}`);
}

export async function soumettreModificationProduitAction(produitId: string, formData: FormData): Promise<Resultat> {
  const auth = await requireRole(['manager']).catch(() => null);
  if (!auth) return { error: 'Demande réservée aux managers.' };
  if (!UUID_RE.test(produitId)) return { error: 'Produit invalide.' };

  const prix = lirePrix(formData.get('prix'));
  const stock = lireStock(formData.get('stock'));
  const motif = String(formData.get('motif') ?? '').trim();
  if (prix === 'invalide') return { error: 'Prix invalide.' };
  if (stock === 'invalide') return { error: 'Stock invalide.' };
  if (prix === null && stock === null) return { error: 'Proposez un nouveau prix ou un nouveau stock.' };
  if (motif.length < 5) return { error: 'Motif requis (5 caractères minimum).' };

  const { error } = await auth.supabase.rpc('soumettre_modification_produit', {
    p_produit: produitId, p_prix: prix, p_stock: stock, p_motif: motif,
  });
  if (error) return { error: error.message };

  revalider(produitId);
  return { success: true };
}

export async function annulerModificationProduitAction(id: string): Promise<Resultat> {
  const auth = await requireRole(['manager']).catch(() => null);
  if (!auth) return { error: 'Accès refusé.' };
  if (!UUID_RE.test(id)) return { error: 'Demande invalide.' };

  const { error } = await auth.supabase.rpc('annuler_modification_produit', { p_demande: id });
  if (error) return { error: error.message };
  revalider();
  return { success: true };
}

export async function deciderModificationProduitAction(
  id: string,
  approuver: boolean,
  formData: FormData
): Promise<Resultat> {
  const auth = await requireRole(['admin']).catch(() => null);
  if (!auth) return { error: 'Décision réservée à l’administrateur.' };
  if (!UUID_RE.test(id)) return { error: 'Demande invalide.' };

  const prix = lirePrix(formData.get('prix'));
  const stock = lireStock(formData.get('stock'));
  const commentaire = String(formData.get('commentaire') ?? '').trim();
  if (prix === 'invalide') return { error: 'Prix invalide.' };
  if (stock === 'invalide') return { error: 'Stock invalide.' };
  if (!approuver && commentaire.length < 5) return { error: 'Motif du refus requis (5 caractères minimum).' };

  const { error } = await auth.supabase.rpc('decider_modification_produit', {
    p_demande: id,
    p_approuver: approuver,
    p_prix: approuver ? prix : null,
    p_stock: approuver ? stock : null,
    p_commentaire: commentaire || null,
  });
  if (error) return { error: error.message };
  revalider();
  return { success: true };
}

export async function appliquerModificationProduitAction(id: string): Promise<Resultat> {
  const auth = await requireRole(['manager']).catch(() => null);
  if (!auth) return { error: 'Accès refusé.' };
  if (!UUID_RE.test(id)) return { error: 'Demande invalide.' };

  const { error } = await auth.supabase.rpc('appliquer_modification_produit', { p_demande: id });
  if (error) return { error: error.message };
  revalider();
  return { success: true };
}
