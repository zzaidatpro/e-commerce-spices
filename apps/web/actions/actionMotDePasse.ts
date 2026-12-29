'use server';

import { createClient } from '@repo/database/server';

type Resultat = { ok: boolean; message: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOT_DE_PASSE_MIN = 8;

export async function demanderReinitialisationAction(email: string): Promise<Resultat> {
  const adresse = String(email ?? '').trim().toLowerCase();
  if (!EMAIL_RE.test(adresse)) return { ok: false, message: 'Veuillez saisir une adresse e-mail valide.' };

  const supabase = await createClient();
  const siteUrl = process.env.NEXT_PUBLIC_WEB_URL ?? 'http://localhost:3000';

  const { error } = await supabase.auth.resetPasswordForEmail(adresse, {
    redirectTo: `${siteUrl}/api/auth/callback?next=/update-password`,
  });

  if (error) {
    // Message neutre : ne révèle ni l'existence du compte ni le détail de l'erreur
    console.error('[reset password]', error.message);
    return { ok: false, message: 'Envoi impossible pour le moment. Réessayez dans quelques minutes.' };
  }
  return { ok: true, message: 'Lien envoyé.' };
}

// Nouveau mot de passe pour la session courante (lien de réinitialisation ou d'activation)
export async function majMotDePasseAction(motDePasse: string, confirmation: string): Promise<Resultat> {
  if (motDePasse.length < MOT_DE_PASSE_MIN) {
    return { ok: false, message: `Le mot de passe doit contenir au moins ${MOT_DE_PASSE_MIN} caractères.` };
  }
  if (motDePasse !== confirmation) return { ok: false, message: 'Les mots de passe ne correspondent pas.' };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: 'Le lien est invalide ou a expiré. Faites une nouvelle demande.' };

  const { error } = await supabase.auth.updateUser({ password: motDePasse });
  if (error) return { ok: false, message: `Mise à jour impossible : ${error.message}` };

  return { ok: true, message: 'Mot de passe mis à jour.' };
}
