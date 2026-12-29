'use server';

import { createClient } from '@repo/database/server';

// Connexion / inscription depuis la barre du header (AdminBar).
// Cookie de session écrit httpOnly, le navigateur n'y touche jamais.
// router.refresh() pour relire la session.

export type ResultatAuth = { ok: true; connecte: boolean; message?: string } | { ok: false; message: string };

const MESSAGES_CONNEXION: Record<string, string> = {
  'Invalid login credentials': 'Email ou mot de passe incorrect.',
  'Email not confirmed': "Votre adresse e-mail n'est pas encore confirmée.",
};

export async function connexionEnLigneAction(email: string, password: string): Promise<ResultatAuth> {
  const adresse = String(email ?? '').trim();
  if (!adresse || !password) return { ok: false, message: 'Veuillez remplir tous les champs.' };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: adresse, password });

  if (error) {
    return { ok: false, message: MESSAGES_CONNEXION[error.message] ?? `Connexion impossible : ${error.message}` };
  }
  return { ok: true, connecte: true };
}

export async function inscriptionEnLigneAction(
  email: string,
  password: string,
  confirmation: string,
): Promise<ResultatAuth> {
  const adresse = String(email ?? '').trim();
  if (!adresse) return { ok: false, message: 'Veuillez saisir votre adresse e-mail.' };
  if (password !== confirmation) return { ok: false, message: 'Les mots de passe ne correspondent pas.' };
  if (password.length < 8) {
    return { ok: false, message: 'Le mot de passe doit contenir au moins 8 caractères.' };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({ email: adresse, password });

  if (error || !data.user) {
    return { ok: false, message: error?.message || "Erreur lors de l'inscription." };
  }

  // Confirmation par e-mail désactivée : signUp ouvre directement la session
  if (data.session) return { ok: true, connecte: true, message: 'Compte créé avec succès !' };
  return { ok: true, connecte: false, message: 'Compte créé : vérifiez votre boîte mail pour le confirmer.' };
}
