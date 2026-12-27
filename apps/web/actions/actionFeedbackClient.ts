'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@repo/database/server';

type Resultat = { ok: boolean; message: string };

export async function envoyerFeedbackAction(formData: FormData): Promise<Resultat> {
  const supabase = await createClient();
  const { error } = await supabase.rpc('envoyer_feedback_client', {
    p_sujet: String(formData.get('sujet') ?? ''),
    p_message: String(formData.get('message') ?? ''),
  });
  if (error) return { ok: false, message: error.message };

  revalidatePath('/dashboard');
  return { ok: true, message: 'Message envoyé. Nous vous répondrons ici.' };
}

export async function marquerReponseLueAction(id: string): Promise<Resultat> {
  const supabase = await createClient();
  const { error } = await supabase.rpc('marquer_reponse_lue', { p_id: id });
  if (error) return { ok: false, message: error.message };

  revalidatePath('/dashboard');
  return { ok: true, message: 'Réponse marquée comme lue.' };
}

export async function envoyerNoteGros(sujet: string, message: string): Promise<Resultat> {
  if (!sujet.trim() || !message.trim()) {
    return { ok: false, message: 'Le sujet et le message sont requis.' };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc('envoyer_feedback_client', {
    p_sujet: sujet.trim(),
    p_message: message.trim(),
  });
  if (error) return { ok: false, message: error.message };

  revalidatePath('/gros/compte');
  return { ok: true, message: 'Votre note a été transmise à l\'équipe.' };
}