'use server';

import { createClient } from '@repo/database/server';

type Resultat = { ok: boolean; message: string; reference?: string };

export async function soumettreDemandeProAction(formData: FormData): Promise<Resultat> {
  const donnees = Object.fromEntries(
    [...formData.entries()].map(([cle, valeur]) => [cle, String(valeur)])
  );

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('soumettre_demande_pro', { p_donnees: donnees });

  if (error) return { ok: false, message: error.message };
  return { ok: true, message: 'Demande enregistrée.', reference: data as string };
}