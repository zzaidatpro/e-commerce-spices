import { redirect } from "next/navigation";
import { createClient } from "@repo/database/server";
import { STATUTS_CLOS_MODIFICATION_GROS } from "@repo/database";
import { FormulaireNote } from "@/components/molecules/FormulaireNote";
import {
  CoordonneesGros,
  type DemandeModification,
  type Identifiants,
} from "@/components/molecules/CoordonneesGros";

export default async function ComptePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/");

  const [{ data: tarif }, { data: profil }, { data: identifiants }, { data: demandes }] = await Promise.all([
    supabase.rpc("panier_tarif"),
    supabase.from("profiles").select("prenom, nom, email, telephone").eq("id", user.id).maybeSingle(),
    supabase
      .from("identifiants_gros")
      .select("raison_sociale, adresse, wilaya, activite, num_rc, nif, nis, rib")
      .eq("profile_id", user.id)
      .maybeSingle(),
    // Colonnes listées : code_hash n'est pas lisible par le grossiste
    supabase
      .from("demandes_modification_gros")
      .select("id, statut, nouvelles_valeurs, code_expire_at, echeance_documents, tentatives_code, motif_refus, created_at")
      .eq("profile_id", user.id)
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  const minimum = Number(tarif?.minimum_gros_ht ?? 150000);
  const tva = Number(tarif?.tva_taux ?? 19);

  const liste = (demandes ?? []) as DemandeModification[];
  const demandeOuverte = liste.find((d) => !STATUTS_CLOS_MODIFICATION_GROS.includes(d.statut)) ?? null;
  const derniereClose = liste.find((d) => STATUTS_CLOS_MODIFICATION_GROS.includes(d.statut));
  const derniereRefusee = derniereClose?.statut === "refusee" ? derniereClose : null;

  return (
    <main className="max-w-3xl mx-auto p-4 md:p-8 space-y-8">
      <section className="p-6 bg-background border border-border/80 rounded-2xl space-y-3">
        <h1 className="text-2xl font-bold">Mon compte grossiste</h1>
        {profil && (
          <p className="text-sm text-muted-foreground">
            {profil.prenom} {profil.nom} · {profil.email}
            {profil.telephone ? ` · ${profil.telephone}` : ""}
          </p>
        )}
        <p className="text-sm">Minimum de commande : {minimum.toLocaleString("fr-FR")} DA HT</p>
        <p className="text-sm">TVA appliquée : {tva} %</p>
      </section>

      {identifiants ? (
        <CoordonneesGros
          identifiants={identifiants as Identifiants}
          demandeOuverte={demandeOuverte}
          derniereRefusee={derniereRefusee}
        />
      ) : (
        <section className="p-6 bg-background border border-border/80 rounded-2xl">
          <p className="text-sm text-muted-foreground">
            Aucune coordonnée d’entreprise enregistrée pour ce compte. Contactez l’équipe.
          </p>
        </section>
      )}

      <section className="p-6 bg-background border border-border/80 rounded-2xl space-y-4">
        <h2 className="text-base font-bold">Envoyer une note à l'équipe</h2>
        <FormulaireNote />
      </section>
    </main>
  );
}
