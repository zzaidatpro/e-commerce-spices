'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from './helper';

type Resultat = { success?: boolean; error?: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function executer(nom: string, args: Record<string, unknown>): Promise<Resultat> {
  const auth = await requireRole(['admin']).catch(() => null);
  if (!auth) return { error: 'Accès réservé à l\'administrateur.' };

  const { error } = await auth.supabase.rpc(nom, args);
  if (error) return { error: error.message };

  revalidatePath('/admin/demandes-pro');
  return { success: true };
}

export async function marquerDocumentsRecusAction(id: string): Promise<Resultat> {
  if (!UUID_RE.test(id)) return { error: 'Demande invalide.' };
  return executer('marquer_documents_recus', { p_demande: id });
}

export async function demanderCorrectionAction(id: string, anomalies: string): Promise<Resultat> {
  if (!UUID_RE.test(id)) return { error: 'Demande invalide.' };
  return executer('demander_correction', { p_demande: id, p_anomalies: anomalies });
}

export async function refuserDemandeAction(id: string, motif: string): Promise<Resultat> {
  if (!UUID_RE.test(id)) return { error: 'Demande invalide.' };
  return executer('refuser_demande', { p_demande: id, p_motif: motif });
}

export async function purgerDemandeAction(id: string): Promise<Resultat> {
  if (!UUID_RE.test(id)) return { error: 'Demande invalide.' };
  return executer('purger_donnees_demande', { p_demande: id });
}

export async function approuverDemandeAction(id: string): Promise<Resultat> {
  if (!UUID_RE.test(id)) return { error: 'Demande invalide.' };

  const auth = await requireRole(['admin']).catch(() => null);
  if (!auth) return { error: 'Accès réservé à l\'administrateur.' };

  const { data: demande, error: errDemande } = await auth.supabase
    .from('demandes_pro')
    .select('statut, profile_id')
    .eq('id', id)
    .single();
  if (errDemande || !demande) return { error: 'Demande introuvable.' };
  if (demande.statut !== 'documents_recus') {
    return { error: 'Approbation impossible : les documents doivent être reçus.' };
  }
  if (!demande.profile_id) {
    return { error: 'Aucun compte lié à cette demande.' };
  }

  const { error } = await auth.supabase.rpc('approuver_demande_pro', {
    p_demande: id,
    p_profile: demande.profile_id,
  });
  if (error) return { error: error.message };

  revalidatePath('/admin/demandes-pro');
  return { success: true };
}