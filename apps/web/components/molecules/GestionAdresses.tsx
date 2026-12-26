"use client";

import { useState, useTransition } from "react";
import { CarteAdresse } from "./CarteAdresse";
import { ChampsAdresse, type ValeurAdresse } from "./ChampsAdresse";
import { enregistrerAdresse, supprimerAdresse } from "@/actions/adresses";
import type { AdresseLivraison } from "@/lib-web/adresses";

const VIDE: ValeurAdresse = { typeLieu: "maison", adresse: "", url: "" };
const NOUVELLE = "nouvelle";

export function GestionAdresses({ adresses }: { adresses: AdresseLivraison[] }) {
  const [edition, setEdition] = useState<string | null>(null);
  const [valeur, setValeur] = useState<ValeurAdresse>(VIDE);
  const [erreur, setErreur] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const modifier = (a: AdresseLivraison) => {
    setErreur(null);
    setEdition(a.id);
    setValeur({ typeLieu: a.type_lieu, adresse: a.adresse_complete, url: a.url_google_maps ?? "" });
  };

  const ajouter = () => {
    setErreur(null);
    setEdition(NOUVELLE);
    setValeur(VIDE);
  };

  const enregistrer = (e: React.FormEvent) => {
    e.preventDefault();
    setErreur(null);
    startTransition(async () => {
      try {
        await enregistrerAdresse({
          id: edition === NOUVELLE || edition === null ? undefined : edition,
          typeLieu: valeur.typeLieu,
          adresse: valeur.adresse,
          url: valeur.url,
        });
        setEdition(null);
      } catch (err) {
        setErreur(err instanceof Error ? err.message : "Une erreur est survenue.");
      }
    });
  };

  const supprimer = (id: string) => {
    if (!confirm("Supprimer cette adresse ?")) return;
    startTransition(async () => {
      try {
        await supprimerAdresse(id);
      } catch (err) {
        setErreur(err instanceof Error ? err.message : "Une erreur est survenue.");
      }
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {erreur && (
        <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-500 text-sm rounded-xl">{erreur}</div>
      )}

      {adresses.length === 0 && edition === null && (
        <p className="text-sm text-muted-foreground">Vous n'avez pas encore d'adresse enregistrée.</p>
      )}

      {adresses.map((a) =>
        edition === a.id ? null : (
          <CarteAdresse
            key={a.id}
            adresse={a}
            onModifier={() => modifier(a)}
            onSupprimer={() => supprimer(a.id)}
          />
        ),
      )}

      {edition !== null ? (
        <form onSubmit={enregistrer} className="p-4 rounded-xl border border-shop-orange/40 flex flex-col gap-4">
          <ChampsAdresse value={valeur} onChange={setValeur} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEdition(null)} className="px-4 py-2 border border-border rounded-xl text-xs font-semibold">
              Annuler
            </button>
            <button type="submit" disabled={pending} className="px-4 py-2 bg-shop-orange text-white rounded-xl text-xs font-bold disabled:opacity-50">
              {pending ? "Enregistrement…" : "Enregistrer"}
            </button>
          </div>
        </form>
      ) : (
        <button type="button" onClick={ajouter} className="self-start px-4 py-2 border border-border rounded-xl text-xs font-semibold">
          + Ajouter une adresse
        </button>
      )}
    </div>
  );
}