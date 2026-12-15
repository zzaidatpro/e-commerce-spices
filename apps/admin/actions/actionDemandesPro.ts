'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from './helper';
import { createClient as createAdminClient } from '@supabase/supabase-js';

type Resultat = { success?: boolean; error?: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function clientAdmin() {
  return createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );
}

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
    .select('email, raison_sociale, statut')
    .eq('id', id)
    .single();
  if (errDemande || !demande) return { error: 'Demande introuvable.' };
  if (demande.statut !== 'documents_recus') {
    return { error: 'Approbation impossible : les documents doivent être reçus.' };
  }

  const admin = clientAdmin();

  // Refus si un compte existe (detail) deja pour cette adresse
  const { data: existant, error: errExistant } = await admin
    .from('profiles')
    .select('id')
    .eq('email', demande.email.toLowerCase())
    .maybeSingle();
  if (errExistant) return { error: errExistant.message };
  if (existant) {
    return {
      error:
        'Un compte existe déjà pour cette adresse e-mail. Demande refusee',
    };
  }

  const { data: invitation, error: errInvitation } = await admin.auth.admin.inviteUserByEmail(
    demande.email,
    {
      redirectTo: `${process.env.NEXT_PUBLIC_WEB_URL}/espace-professionnel/activation`,
      data: { raison_sociale: demande.raison_sociale },
    }
  );
  if (errInvitation) return { error: `Invitation impossible : ${errInvitation.message}` };

  const { error } = await auth.supabase.rpc('approuver_demande_pro', {
    p_demande: id,
    p_profile: invitation.user.id,
  });
  if (error) return { error: error.message };

  revalidatePath('/admin/demandes-pro');
  return { success: true };
}

export async function renvoyerInvitationAction(id: string): Promise<Resultat> {
  if (!UUID_RE.test(id)) return { error: 'Demande invalide.' };

  const auth = await requireRole(['admin']).catch(() => null);
  if (!auth) return { error: 'Accès réservé à l\'administrateur.' };

  const { data: demande, error: errDemande } = await auth.supabase
    .from('demandes_pro')
    .select('email, statut, profile_id')
    .eq('id', id)
    .single();
  if (errDemande || !demande) return { error: 'Demande introuvable.' };
  if (demande.statut !== 'approuvee' || !demande.profile_id) {
    return { error: 'Seule une demande approuvée peut recevoir une nouvelle invitation.' };
  }

  const admin = clientAdmin();

  const { data: utilisateur, error: errUser } = await admin.auth.admin.getUserById(demande.profile_id);
  if (errUser || !utilisateur.user) return { error: 'Compte introuvable.' };
  if (utilisateur.user.last_sign_in_at) {
    return { error: 'Le compte est déjà activé : utilisez la réinitialisation du mot de passe.' };
  }

  const { error } = await admin.auth.admin.inviteUserByEmail(demande.email, {
    redirectTo: `${process.env.NEXT_PUBLIC_WEB_URL}/espace-professionnel/activation`,
  });
  if (error) return { error: `Renvoi impossible : ${error.message}` };

  return { success: true };
}