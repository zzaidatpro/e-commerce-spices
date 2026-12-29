import { NextResponse } from "next/server";
import { createClient } from "@repo/database/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  // Chemin interne uniquement : refuse "@domaine", "//domaine" et les URL absolues (redirection ouverte)
  const brut = searchParams.get("next") ?? "";
  const next = /^\/(?![/\\])[^\x00-\x1f\\]*$/.test(brut) ? brut : "/resetPassword/update";

  if (code) {
    // Client partagé : lit le code-verifier PKCE et écrit la session sous AUTH_COOKIE_NAME
    const supabase = await createClient();

    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=reset_link_invalid`);
}
