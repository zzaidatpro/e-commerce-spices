"use server";

import { createClient } from "@repo/database/server";
import { revalidatePath } from "next/cache";
import type { TypeLieu } from "@/lib-web/adresses";

export type ResultatDashboard = { ok: boolean; message: string };

const TYPES_LIEU: readonly TypeLieu[] = ["maison", "magasin", "depot"];
const NON_CONNECTE: ResultatDashboard = { ok: false, message: "Connexion requise." };

const texte = (formData: FormData, nom: string) => String(formData.get(nom) ?? "").trim();

// Coordonnée GPS : nombre fini dans les bornes, sinon null
function coordonnee(valeur: string, max: number): number | null {
  if (!valeur) return null;
  const n = Number(valeur);
  return Number.isFinite(n) && Math.abs(n) <= max ? n : null;
}

export async function enregistrerCoordonneesAction(formData: FormData): Promise<ResultatDashboard> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NON_CONNECTE;

  const nom = texte(formData, "nom");
  const prenom = texte(formData, "prenom");
  const telephone = texte(formData, "telephone");
  if (!nom || !prenom || !telephone) {
    return { ok: false, message: "Nom, prénom et téléphone sont obligatoires." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      nom,
      prenom,
      telephone,
      whatsapp: texte(formData, "whatsapp") || null,
      date_naissance: texte(formData, "dateNaissance") || null,
    })
    .eq("id", user.id);

  if (error) {
    console.error("enregistrerCoordonneesAction", error.message);
    return { ok: false, message: "Vos coordonnées n’ont pas pu être enregistrées." };
  }

  revalidatePath("/dashboard");
  return { ok: true, message: "Coordonnées enregistrées." };
}

export async function enregistrerAdresseDashboardAction(formData: FormData): Promise<ResultatDashboard> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NON_CONNECTE;

  const echec = (detail: string): ResultatDashboard => {
    console.error("enregistrerAdresseDashboardAction", detail);
    return { ok: false, message: "Votre adresse n’a pas pu être enregistrée." };
  };

  // Modification : champ unique. Première saisie : champs détaillés, assemblés ici
  const numero = texte(formData, "numero");
  const adresse =
    texte(formData, "adresseComplete") ||
    [
      numero && `N° ${numero}`,
      texte(formData, "rue"),
      texte(formData, "cite"),
      texte(formData, "ville"),
      texte(formData, "codePostal"),
    ]
      .filter(Boolean)
      .join(", ");
  if (!adresse) return { ok: false, message: "Saisissez votre adresse." };

  const lieu = texte(formData, "lieu") as TypeLieu;
  if (!TYPES_LIEU.includes(lieu)) return { ok: false, message: "Type de lieu inconnu." };

  // Ce lien est ouvert par le livreur : http(s) uniquement
  const url = texte(formData, "urlGoogleMap");
  if (url && !/^https?:\/\//i.test(url)) return { ok: false, message: "Lien Google Maps invalide." };

  const valeurs = {
    type_lieu: lieu,
    adresse_complete: adresse,
    url_google_maps: url || null,
    latitude: coordonnee(texte(formData, "lat"), 90),
    longitude: coordonnee(texte(formData, "long"), 180),
  };

  const { data: actuelle, error: erreurLecture } = await supabase
    .from("adresses_livraison")
    .select("id")
    .eq("profile_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (erreurLecture) return echec(erreurLecture.message);

  // Une adresse liée à une commande n'est jamais réécrite : la commande garde la sienne
  let modifiable = false;
  if (actuelle) {
    const { data: commandes, error } = await supabase
      .from("orders")
      .select("id")
      .eq("adresse_liv_id", actuelle.id)
      .limit(1);
    if (error) return echec(error.message);
    modifiable = commandes.length === 0;
  }

  const { error } =
    actuelle && modifiable
      ? await supabase.from("adresses_livraison").update(valeurs).eq("id", actuelle.id).eq("profile_id", user.id)
      : await supabase.from("adresses_livraison").insert({ ...valeurs, profile_id: user.id });
  if (error) return echec(error.message);

  revalidatePath("/dashboard");
  return { ok: true, message: "Adresse de livraison enregistrée." };
}
