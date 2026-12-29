'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from './helper';
import { getAdminClient } from '@/lib-admin/supabase/admin';

const STATUTS_AUTORISES = ['pending', 'approved', 'blocked'] as const;
type Statut = (typeof STATUTS_AUTORISES)[number];

export async function changerStatutClientAction(clientId: string, statut: Statut) {
  const auth = await requireRole(['admin']).catch(() => null);
  if (!auth) return { error: 'Accès réservé à l\'administrateur.' };

  if (!STATUTS_AUTORISES.includes(statut)) return { error: 'Statut inconnu.' };

  // authenticated n'a pas le droit UPDATE sur profiles.status : écriture avec la clé
  // serveur, uniquement après le contrôle admin ci-dessus
  let admin: ReturnType<typeof getAdminClient>;
  try {
    admin = getAdminClient();
  } catch (e) {
    console.error(e);
    return { error: 'Configuration serveur incomplète.' };
  }

  const { data, error } = await admin
    .from('profiles')
    .update({ status: statut })
    .eq('id', clientId)
    .eq('role', 'client')
    .select('id');

  if (error) return { error: error.message };
  if (!data.length) return { error: 'Client introuvable.' };

  revalidatePath('/admin/clients');
  return { success: true };
}