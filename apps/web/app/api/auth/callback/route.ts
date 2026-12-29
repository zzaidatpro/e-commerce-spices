import { NextResponse } from "next/server";
import { createClient } from "@repo/database/server";

// Lien PKCE (mot de passe oublié) : échange du code côté serveur, session écrite en cookie httpOnly
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  // Chemin interne uniquement : refuse "@domaine", "//domaine" et les URL absolues (redirection ouverte)
  const brut = searchParams.get("next") ?? "";
  const next = /^\/(?![/\\])[^\x00-\x1f\\]*$/.test(brut) ? brut : "/update-password";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next}`);
  }

  return NextResponse.redirect(`${origin}/reset-password?error=expired`);
}
