"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "./helper";
import { getAdminClient } from "@/lib-admin/supabase/admin";

const ROLES_CREABLES = ["manager", "livreur"] as const;
type RoleCreable = (typeof ROLES_CREABLES)[number];

export async function creerCompteStaffAction(formData: FormData) {
  const auth = await requireRole(["admin"]).catch(() => null);
  if (!auth) return { error: "Accès refusé." };

  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") ?? "");
  const nom = String(formData.get("nom") ?? "").trim();
  const prenom = String(formData.get("prenom") ?? "").trim();
  const telephone = String(formData.get("telephone") ?? "").trim();
  const role = String(formData.get("role") ?? "") as RoleCreable;

  if (!email || !nom || !prenom) return { error: "Email, nom et prénom sont obligatoires." };
  if (password.length < 8) return { error: "Le mot de passe doit contenir au moins 8 caractères." };
  if (!ROLES_CREABLES.includes(role)) return { error: "Rôle invalide." };

  const { data, error } = await getAdminClient().auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { nom, prenom, telephone },
  });

  if (error || !data.user) {
    return { error: error?.message ?? "Création impossible." };
  }

  // Le trigger handle_new_user crée le profil en client/approved : on corrige le rôle
  const { error: updateError } = await getAdminClient()
    .from("profiles")
    .update({ role, status: "approved", nom, prenom, telephone })
    .eq("id", data.user.id);

  if (updateError) {
    // Ne pas laisser un compte à moitié configuré : on le supprime
    await getAdminClient().auth.admin.deleteUser(data.user.id);
    return { error: `Profil non configuré : ${updateError.message}` };
  }

  revalidatePath("/admin/managers");
  return { success: true };
}

// ---------------------------------------------------------------------------
// Gestion des comptes staff (managers et livreurs) : modifier, bloquer, supprimer
// ---------------------------------------------------------------------------

type ResultatAction = { error?: string; success?: boolean };

// Bannissement Supabase Auth pendant ~100 ans : coupe aussi le renouvellement de session
const DUREE_BLOCAGE = "876000h";

function revaliderPagesStaff() {
  revalidatePath("/admin/users");
  revalidatePath("/admin/managers");
  revalidatePath("/admin/livreurs");
}

// Vérifie que l'appelant est admin et que la cible est bien un manager ou un livreur
async function verifierCibleStaff(userId: string) {
  const auth = await requireRole(["admin"]).catch(() => null);
  if (!auth) return { error: "Accès refusé." } as const;
  if (!userId || userId === auth.user.id) return { error: "Action impossible sur ce compte." } as const;

  const { data: cible, error } = await getAdminClient()
    .from("profiles")
    .select("id, role, status, email")
    .eq("id", userId)
    .maybeSingle();

  if (error) return { error: error.message } as const;
  if (!cible || !ROLES_CREABLES.includes(cible.role as RoleCreable)) {
    return { error: "Compte introuvable ou non modifiable." } as const;
  }
  return { cible } as const;
}

export async function modifierCompteStaffAction(
  userId: string,
  formData: FormData
): Promise<ResultatAction> {
  const verif = await verifierCibleStaff(userId);
  if ("error" in verif) return { error: verif.error };

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const nom = String(formData.get("nom") ?? "").trim();
  const prenom = String(formData.get("prenom") ?? "").trim();
  const telephone = String(formData.get("telephone") ?? "").trim();
  const role = String(formData.get("role") ?? "") as RoleCreable;

  if (!email || !nom || !prenom) return { error: "Email, nom et prénom sont obligatoires." };
  if (!ROLES_CREABLES.includes(role)) return { error: "Rôle invalide." };

  const admin = getAdminClient();

  if (email !== (verif.cible.email ?? "").toLowerCase()) {
    const { error } = await admin.auth.admin.updateUserById(userId, { email, email_confirm: true });
    if (error) return { error: `E-mail non modifié : ${error.message}` };
  }

  const { error } = await admin
    .from("profiles")
    .update({ nom, prenom, telephone: telephone || null, email, role })
    .eq("id", userId);

  if (error) return { error: error.message };

  revaliderPagesStaff();
  return { success: true };
}

export async function changerBlocageStaffAction(
  userId: string,
  bloquer: boolean
): Promise<ResultatAction> {
  const verif = await verifierCibleStaff(userId);
  if ("error" in verif) return { error: verif.error };

  const admin = getAdminClient();

  const { error: authError } = await admin.auth.admin.updateUserById(userId, {
    ban_duration: bloquer ? DUREE_BLOCAGE : "none",
  });
  if (authError) return { error: authError.message };

  const { error } = await admin
    .from("profiles")
    .update({ status: bloquer ? "blocked" : "approved" })
    .eq("id", userId);

  if (error) {
    // Garder Auth et profil cohérents
    await admin.auth.admin.updateUserById(userId, { ban_duration: bloquer ? "none" : DUREE_BLOCAGE });
    return { error: error.message };
  }

  revaliderPagesStaff();
  return { success: true };
}

export async function supprimerCompteStaffAction(userId: string): Promise<ResultatAction> {
  const verif = await verifierCibleStaff(userId);
  if ("error" in verif) return { error: verif.error };

  const admin = getAdminClient();

  // Seule référence sans ON DELETE : on garde l'historique en détachant le traitant
  const { error: detachError } = await admin
    .from("demandes_modification_gros")
    .update({ traitee_par: null })
    .eq("traitee_par", userId);
  if (detachError) return { error: detachError.message };

  // La suppression Auth supprime le profil en cascade
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) return { error: error.message };

  revaliderPagesStaff();
  return { success: true };
}
