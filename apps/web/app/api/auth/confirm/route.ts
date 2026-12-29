import { type EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import { createClient } from "@repo/database/server";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  // Chemin interne uniquement : refuse les URL absolues et "//domaine" (redirection ouverte)
  const brut = searchParams.get("next") ?? "";
  const next = /^\/(?![/\\])[^\x00-\x1f\\]*$/.test(brut) ? brut : "/update-password";

  if (token_hash && type) {
    // Client partagé : cookie de session sous AUTH_COOKIE_NAME, écrit dans la réponse
    const supabase = await createClient();

    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash,
    });

    if (!error) {
      // Redirection réussie vers la page de modification avec la session active
      return NextResponse.redirect(new URL(next, request.url));
    }
  }

  // En cas d'erreur, redirection vers une page d'erreur
  return NextResponse.redirect(new URL("/reset-password?error=expired", request.url));
}
