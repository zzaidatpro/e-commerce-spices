'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { deciderModificationProduitAction } from '@/actions/actionModificationsProduits';

const champ = 'w-full px-3 py-2 border border-border rounded-xl bg-background text-xs';
const bouton = 'px-3 py-2 text-white text-xs font-bold rounded-xl disabled:opacity-50';

// Volet admin : valeurs préremplies avec la proposition, ajustables avant approbation
export function DecisionModificationProduit({
  id,
  prixSuggere,
  stockSuggere,
  unite,
}: {
  id: string;
  prixSuggere: number | null;
  stockSuggere: number | null; // en g ou ml
  unite: 'kg' | 'L';
}) {
  const router = useRouter();
  const [erreur, setErreur] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const decider = (approuver: boolean, form: HTMLFormElement) => {
    const fd = new FormData(form);
    if (!approuver && String(fd.get('commentaire') ?? '').trim().length < 5) {
      setErreur('Indiquez le motif du refus (5 caractères minimum) : il sera envoyé au manager.');
      return;
    }
    setErreur(null);
    startTransition(async () => {
      const r = await deciderModificationProduitAction(id, approuver, fd);
      if (r.error) setErreur(r.error);
      else router.refresh();
    });
  };

  return (
    <form onSubmit={(e) => e.preventDefault()} className="flex flex-col gap-2">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {prixSuggere !== null && (
          <label className="flex flex-col gap-1">
            <span className="text-muted-foreground">Prix approuvé (DA)</span>
            <input name="prix" inputMode="decimal" defaultValue={String(prixSuggere)} className={champ} />
          </label>
        )}
        {stockSuggere !== null && (
          <label className="flex flex-col gap-1">
            <span className="text-muted-foreground">Stock approuvé ({unite})</span>
            <input name="stock" inputMode="decimal" defaultValue={String(stockSuggere / 1000)} className={champ} />
          </label>
        )}
      </div>
      <input
        name="commentaire"
        placeholder="Avis / motif (obligatoire en cas de refus, visible par le manager)"
        className={champ}
      />
      <div className="flex gap-2">
        <button
          type="button"
          disabled={isPending}
          onClick={(e) => decider(true, e.currentTarget.form!)}
          className={`${bouton} bg-green-600`}
        >
          Approuver
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={(e) => decider(false, e.currentTarget.form!)}
          className={`${bouton} bg-red-600`}
        >
          Refuser
        </button>
      </div>
      {erreur && <span className="text-destructive">{erreur}</span>}
    </form>
  );
}
