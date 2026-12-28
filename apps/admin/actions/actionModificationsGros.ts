'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from './helper';

type Resultat = { success?: boolean; error?: string; code?: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Transitions manuelles autorisées par changer_statut_modification
const TRANSITIONS = ['recue', 'documents_demandes', 'documents_envoyes', 'documents_verifies', 'donnees_confirmees'] as const;
type Transition = (typeof TRANSITIONS)[number];

async function executer(nom: string, args: Record<string, unknown>): Promise<Resultat> {
  const auth = await requireRole(['admin']).catch(() => null);
  if (!auth) return { error: 'Accès réservé à l’administrateur.' };

  const { data, error } = await auth.supabase.rpc(nom, args);
  if (error) return { error: error.message };

  revalidatePath('/admin/modifications-gros');
  return { success: true, code: typeof data === 'string' ? data : undefined };
}

export async function changerStatutModificationAction(id: string, statut: Transition): Promise<Resultat> {
  if (!UUID_RE.test(id)) return { error: 'Demande invalide.' };
  if (!TRANSITIONS.includes(statut)) return { error: 'Étape invalide.' };
  return executer('changer_statut_modification', { p_demande: id, p_nouveau: statut });
}

// Le code n'est renvoyé qu'une fois : l'admin le transmet au grossiste
export async function genererCodeModificationAction(id: string): Promise<Resultat> {
  if (!UUID_RE.test(id)) return { error: 'Demande invalide.' };
  return executer('generer_code_modification', { p_demande: id });
}

export async function refuserModificationAction(id: string, motif: string): Promise<Resultat> {
  if (!UUID_RE.test(id)) return { error: 'Demande invalide.' };
  if (motif.trim().length < 5) return { error: 'Motif requis (5 caractères minimum).' };
  return executer('refuser_modification_gros', { p_demande: id, p_motif: motif.trim() });
}

export async function approuverModificationAction(id: string): Promise<Resultat> {
  if (!UUID_RE.test(id)) return { error: 'Demande invalide.' };
  return executer('approuver_modification_gros', { p_demande: id });
}
