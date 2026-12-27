"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useCartGros } from "@/lib-web/useCartGros";
import { passerCommandeGros } from "@/actions/createOrderGros";
import { CarteAdresse } from "@/components/molecules/CarteAdresse";
import { ChampsAdresse, type ValeurAdresse } from "@/components/molecules/ChampsAdresse";
import type { AdresseLivraison } from "@/lib-web/adresses";

const NOUVELLE = "nouvelle";
const VIDE: ValeurAdresse = { typeLieu: "depot", adresse: "", url: "" };

type Props = { minimum: number; adresses: AdresseLivraison[] };

export default function CheckoutGrosClient({ minimum, adresses }: Props) {
  const { lignes, isHydrated, vider } = useCartGros();
  const [selection, setSelection] = useState<string>(adresses[0]?.id ?? NOUVELLE);
  const [nouvelle, setNouvelle] = useState<ValeurAdresse>(VIDE);
  const [erreur, setErreur] = useState<string | null>(null);
  const [commandeId, setCommandeId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!isHydrated) return null;

  if (commandeId) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center flex flex-col items-center gap-4">
        <h1 className="text-2xl font-bold text-foreground">Commande enregistrée</h1>
        <p className="text-sm text-muted-foreground">
          Votre commande gros a bien été enregistrée. Notre équipe vous contactera pour la livraison.
        </p>
        <Link href="/gros/commandes" className="mt-4 px-6 py-3 bg-shop-orange text-white rounded-xl font-bold">
          Voir mes commandes
        </Link>
      </div>
    );
  }

  const totalHt = lignes.reduce((somme, l) => somme + l.prixHt * l.quantite, 0);
  const sousMinimum = totalHt < minimum;

  const adresseChoisie = adresses.find((a) => a.id === selection);
  const livraison: ValeurAdresse | null =
    selection === NOUVELLE
      ? nouvelle
      : adresseChoisie
        ? {
            typeLieu: adresseChoisie.type_lieu,
            adresse: adresseChoisie.adresse_complete,
            url: adresseChoisie.url_google_maps ?? "",
          }
        : null;

  const soumettre = (e: React.FormEvent) => {
    e.preventDefault();
    setErreur(null);

    if (lignes.length === 0) return setErreur("Votre panier est vide.");
    if (sousMinimum) return setErreur(`Le minimum de commande est de ${minimum.toLocaleString("fr-FR")} DA HT.`);
    if (!livraison || !livraison.adresse.trim()) return setErreur("Veuillez choisir une adresse de livraison.");

    startTransition(async () => {
      try {
        const res = await passerCommandeGros({
          typeLieu: livraison.typeLieu,
          adresse: livraison.adresse,
          url: livraison.url,
          lignes: lignes.map((l) => ({
            produitId: l.produitId,
            conditionnementId: l.conditionnementId,
            cartons: l.quantite,
          })),
        });
        vider();
        setCommandeId(res.orderId);
      } catch (err) {
        setErreur(err instanceof Error ? err.message : "Une erreur est survenue.");
      }
    });
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 md:py-12">
      <Link href="/gros/panier" className="text-sm font-semibold text-shop-orange hover:underline">
        ← Retour au panier
      </Link>
      <h1 className="text-2xl font-bold text-foreground mt-4 mb-8">Finaliser la commande gros</h1>

      {erreur && (
        <div className="mb-6 p-4 bg-red-500/10 border border-red-500/20 text-red-500 text-sm rounded-xl">
          {erreur}
        </div>
      )}

      <form onSubmit={soumettre} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 flex flex-col gap-4 p-6 bg-background border border-border/80 rounded-2xl">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-foreground">Adresse de livraison</h2>
            <Link href="/gros/adresses" className="text-xs font-semibold text-shop-orange hover:underline">
              Gérer mes adresses
            </Link>
          </div>

          {adresses.map((a) => (
            <CarteAdresse
              key={a.id}
              adresse={a}
              selectionnee={selection === a.id}
              onSelectionner={() => setSelection(a.id)}
            />
          ))}

          <button
            type="button"
            onClick={() => setSelection(NOUVELLE)}
            aria-pressed={selection === NOUVELLE}
            className={`w-full p-4 rounded-xl border text-left text-sm font-semibold transition-colors ${
              selection === NOUVELLE ? "border-shop-orange bg-shop-orange/5" : "border-dashed border-border"
            }`}
          >
            + Utiliser une autre adresse
          </button>

          {selection === NOUVELLE && <ChampsAdresse value={nouvelle} onChange={setNouvelle} />}
        </div>

        <aside className="lg:col-span-5 flex flex-col gap-4 p-6 bg-background border border-border/80 rounded-2xl">
          <h2 className="text-base font-bold text-foreground">Récapitulatif</h2>

          <ul className="flex flex-col gap-2 text-sm">
            {lignes.map((l) => (
              <li key={l.conditionnementId} className="flex justify-between gap-3">
                <span className="truncate">
                  {l.nom} · {l.libelle} × {l.quantite}
                </span>
                <span className="font-semibold shrink-0">{(l.prixHt * l.quantite).toFixed(2)} DA</span>
              </li>
            ))}
          </ul>

          <div className="border-t border-border pt-3 flex justify-between font-bold">
            <span>Sous-total HT</span>
            <span>{totalHt.toFixed(2)} DA</span>
          </div>
          <p className="text-xs text-muted-foreground">La TVA (19 %) et le total TTC sont calculés à la validation.</p>

          <button
            type="submit"
            disabled={pending || sousMinimum}
            className="w-full py-3 bg-shop-orange text-white font-bold rounded-xl disabled:opacity-50"
          >
            {pending ? "Enregistrement…" : "Confirmer la commande"}
          </button>
        </aside>
      </form>
    </div>
  );
}