'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from './helper';
import { validerSection } from '@/lib-admin/parametres';

export async function enregistrerParametresAction(sectionId: string, formData: FormData) {
  const auth = await requireRole(['admin']).catch(() => null);
  if (!auth) return { error: 'Accès refusé.' };

  const controle = validerSection(sectionId, (cle) => {
    const v = formData.get(cle);
    return typeof v === 'string' ? v : null;
  });
  if (controle.error !== undefined) return { error: controle.error };

  // Tout est enregistré ou rien ; erreur si un paramètre n'existe pas en base
  const { error } = await auth.supabase.rpc('modifier_parametres', { p_valeurs: controle.valeurs });
  if (error) return { error: error.message };

  revalidatePath('/admin', 'layout');
  return { success: true };
}
