"use server";

import { createClient } from "@repo/database/server";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function requestPasswordResetAction(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();

  if (!EMAIL_RE.test(email)) {
    return { error: "Veuillez saisir une adresse e-mail valide." };
  }

  // Client partagé (PKCE par défaut) : le code-verifier est écrit sous AUTH_COOKIE_NAME,
  // le même nom que celui lu par /callback
  const supabase = await createClient();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3001";

  // Le groupe (auth) n'apparaît pas dans l'URL : la route est /callback
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${siteUrl}/callback?next=/resetPassword/update`,
  });

  if (error) {
    // Message neutre : ne révèle ni l'existence du compte ni le détail de l'erreur
    console.error("[reset password]", error.message);
    return { error: "Envoi impossible pour le moment. Réessayez dans quelques minutes." };
  }

  return { success: true };
}
