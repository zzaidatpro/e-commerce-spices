import { createClient } from "@repo/database/server";

const STATUTS_SUIVIS = ["confirmée", "expédiée"];

type Commande = { id: string; statut: string; created_at: string };

const LIBELLE: Record<string, string> = {
  confirmée: "Confirmée",
  expédiée: "Expédiée",
};

export default async function CommandesGrosPage() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select("id, statut, created_at")
    .in("statut", STATUTS_SUIVIS)
    .order("created_at", { ascending: false });

  if (error) {
    return <p className="p-8 text-sm text-red-500">Erreur : {error.message}</p>;
  }

  const commandes = (data ?? []) as Commande[];

  return (
    <main className="max-w-3xl mx-auto p-4 md:p-8 space-y-6">
      <h1 className="text-2xl font-bold">Mes commandes</h1>

      {commandes.length === 0 ? (
        <p className="text-sm text-muted-foreground">Aucune commande avec suivi pour le moment.</p>
      ) : (
        commandes.map((c) => (
          <div key={c.id} className="flex items-center justify-between p-4 bg-background border border-border/70 rounded-xl">
            <div>
              <p className="text-sm font-bold">Commande {c.id.slice(0, 8)}</p>
              <p className="text-xs text-muted-foreground">
                {new Date(c.created_at).toLocaleDateString("fr-FR")}
              </p>
            </div>
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-shop-orange/10 text-shop-orange">
              {LIBELLE[c.statut] ?? c.statut}
            </span>
          </div>
        ))
      )}
    </main>
  );
}