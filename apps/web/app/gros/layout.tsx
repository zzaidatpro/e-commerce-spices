import { redirect } from "next/navigation";
import { createClient } from "@repo/database/server";

export default async function GrosLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/"); 

  const { data: profil } = await supabase
    .from("profiles").select("type_tarif, status").eq("id", user.id).maybeSingle();
  if (!profil || profil.type_tarif !== "gros") redirect("/products");
  if (profil.status !== "approved") {
    return <p className="p-8 text-sm">Votre compte est en attente de validation.</p>;
  }
  return <>{children}</>;
}