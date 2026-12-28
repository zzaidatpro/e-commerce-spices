'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@repo/database/server';
import { modificationGrosSchema } from '@repo/database';

type Resultat = { ok: boolean; message: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Demande de modification : seuls les champs modifiés sont envoyés, l'admin valide
export async function soumettreModificationGrosAction(valeurs: Record<string, string>): Promise<Resultat> {
  const parse = modificationGrosSchema.safeParse(valeurs);
  if (!parse.success) {
    return { ok: false, message: parse.error.issues[0]?.message ?? 'Valeurs invalides.' };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc('soumettre_modification_gros', { p_valeurs: parse.data });
  if (error) return { ok: false, message: error.message };

  revalidatePath('/gros/compte');
  return { ok: true, message: 'Demande envoyée. L’équipe va l’examiner.' };
}

export async function saisirCodeModificationAction(demandeId: string, code: string): Promise<Resultat> {
  if (!UUID_RE.test(demandeId)) return { ok: false, message: 'Demande invalide.' };
  const propre = code.replace(/\s/g, '');
  if (!/^\d{8}$/.test(propre)) return { ok: false, message: 'Le code comporte 8 chiffres.' };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('saisir_code_modification', { p_demande: demandeId, p_code: propre });
  if (error) return { ok: false, message: error.message };

  revalidatePath('/gros/compte');
  const r = data as { valide: boolean; tentatives_restantes: number };
  if (r.valide) return { ok: true, message: 'Code confirmé. L’équipe va finaliser la modification.' };
  if (r.tentatives_restantes <= 0) {
    return { ok: false, message: 'Code incorrect. Trop de tentatives : un nouveau code va vous être envoyé.' };
  }
  return {
    ok: false,
    message: `Code incorrect. ${r.tentatives_restantes} tentative${r.tentatives_restantes > 1 ? 's' : ''} restante${r.tentatives_restantes > 1 ? 's' : ''}.`,
  };
}
