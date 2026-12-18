'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from './helper';

const STATUTS_AUTORISES = ['pending', 'approved', 'blocked'] as const;
type Statut = (typeof STATUTS_AUTORISES)[number];

export async function changerStatutClientAction(clientId: string, statut: Statut) {
  const auth = await requireRole(['admin']).catch(() => null);
  if (!auth) return { error: 'Accès réservé à l\'administrateur.' };

  if (!STATUTS_AUTORISES.includes(statut)) return { error: 'Statut inconnu.' };

  const { error } = await auth.supabase
    .from('profiles')
    .update({ status: statut })
    .eq('id', clientId)
    .eq('role', 'client');

  if (error) return { error: error.message };

  revalidatePath('/admin/clients');
  return { success: true };
}