'use server';

import { createClient as createAdminClient } from '@supabase/supabase-js';
import { createClient } from '@repo/database/server';

type Resultat = { ok: boolean; message: string; reference?: string };

const MOT_DE_PASSE_MIN = 8;

// Clé service : uniquement côté serveur, jamais préfixée NEXT_PUBLIC_
function clientAdmin() {
  return createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } }
  );
}

export async function soumettreDemandeProAction(formData: FormData): Promise<Resultat> {
  const brut = Object.fromEntries(
    [...formData.entries()].map(([cle, valeur]) => [cle, String(valeur)])
  ) as Record<string, string>;

  // Champ piège : accusé neutre, aucun compte créé, rien enregistré
  if ((brut.site_web ?? '') !== '') {
    return { ok: true, message: 'Demande enregistrée.', reference: 'PRO-00000000' };
  }

  const { mot_de_passe = '', confirmation = '', site_web: _piege, ...donnees } = brut;

  if (mot_de_passe.length < MOT_DE_PASSE_MIN) {
    return { ok: false, message: `Mot de passe : ${MOT_DE_PASSE_MIN} caractères minimum.` };
  }
  if (mot_de_passe !== confirmation) {
    return { ok: false, message: 'Les deux mots de passe ne correspondent pas.' };
  }

  const supabase = await createClient();

  const { data: session } = await supabase.auth.getUser();
  if (session.user) {
    return {
      ok: false,
      message: 'Vous êtes déjà connecté. Déconnectez-vous pour créer un compte professionnel.',
    };
  }

  const { data: compte, error: errCompte } = await supabase.auth.signUp({
    email: donnees.email,
    password: mot_de_passe,
    options: { data: { prenom: donnees.prenom, nom: donnees.nom } },
  });

  // Message neutre : ne révèle pas si l'adresse existe déjà
  if (errCompte || !compte.user) {
    return { ok: false, message: 'Création du compte impossible. Vérifiez vos informations.' };
  }

  const { data: reference, error } = await supabase.rpc('soumettre_demande_pro', {
    p_donnees: donnees,
  });

  if (error) {
    // Pas de demande : on supprime le compte créé, pour permettre une nouvelle tentative
    await clientAdmin().auth.admin.deleteUser(compte.user.id);
    await supabase.auth.signOut();
    return { ok: false, message: error.message };
  }

  return { ok: true, message: 'Demande enregistrée.', reference: reference as string };
}