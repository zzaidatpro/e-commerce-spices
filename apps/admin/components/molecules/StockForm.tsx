'use client';

import { useState, useTransition } from 'react';
import { majStockAction } from '@/actions/actionStock';

// stock : en unité de base (g ou ml). Saisie et affichage en kg ou L.
export function StockForm({ produitId, stock, unite }: { produitId: string; stock: number; unite: 'kg' | 'L' }) {
  const initial = String(stock / 1000);
  const [valeur, setValeur] = useState(initial);
  const [erreur, setErreur] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const enregistrer = () => {
    setErreur(null);
    const nombre = Number(valeur.replace(',', '.'));
    if (!Number.isFinite(nombre) || nombre < 0) {
      setErreur('Quantité invalide.');
      return;
    }
    startTransition(async () => {
      const res = await majStockAction(produitId, Math.round(nombre * 1000));
      if (res.error) setErreur(res.error);
    });
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center justify-end gap-2">
        <input
          type="text"
          inputMode="decimal"
          value={valeur}
          onChange={(e) => setValeur(e.target.value)}
          className="w-24 px-2 py-1 border border-border rounded-lg bg-background text-xs text-right"
          aria-label={`Stock en ${unite}`}
        />
        <span className="w-4 text-[11px] text-muted-foreground">{unite}</span>
        <button
          type="button"
          onClick={enregistrer}
          disabled={isPending || valeur === initial}
          className="px-2.5 py-1.5 bg-shop-orange text-white text-[11px] font-bold rounded-lg disabled:opacity-50"
        >
          {isPending ? '...' : 'Enregistrer'}
        </button>
      </div>
      {erreur && <span className="text-[10px] text-destructive">{erreur}</span>}
    </div>
  );
}
