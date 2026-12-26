"use client";

import type { TypeLieu } from "@/lib-web/adresses";

export type ValeurAdresse = { typeLieu: TypeLieu; adresse: string; url: string };

export function ChampsAdresse({
  value,
  onChange,
}: {
  value: ValeurAdresse;
  onChange: (v: ValeurAdresse) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-xs font-semibold text-foreground">
        Lieu
        <select
          value={value.typeLieu}
          onChange={(e) => onChange({ ...value, typeLieu: e.target.value as TypeLieu })}
          className="px-3 py-2 border border-border rounded-xl bg-background text-sm font-normal"
        >
          <option value="depot">Dépôt</option>
          <option value="magasin">Magasin</option>
          <option value="maison">Maison</option>
        </select>
      </label>

      <label className="flex flex-col gap-1.5 text-xs font-semibold text-foreground">
        Adresse complète *
        <textarea
          required
          rows={3}
          value={value.adresse}
          onChange={(e) => onChange({ ...value, adresse: e.target.value })}
          className="px-3 py-2 border border-border rounded-xl bg-background text-sm font-normal resize-none"
        />
      </label>

      <label className="flex flex-col gap-1.5 text-xs font-semibold text-foreground">
        Lien Google Maps (optionnel)
        <input
          type="url"
          value={value.url}
          onChange={(e) => onChange({ ...value, url: e.target.value })}
          className="px-3 py-2 border border-border rounded-xl bg-background text-sm font-normal"
        />
      </label>
    </div>
  );
}