'use client';

import { useState, useTransition, type FormEvent, type ReactNode } from 'react';
import { Pencil } from 'lucide-react';
import type { ResultatDashboard } from '@/actions/actionDashboard';

export const champ =
  'w-full px-3 py-2 border border-border rounded-xl bg-background text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-shop-orange/50';

export function Champ({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 text-left">
      <label htmlFor={id} className="text-xs font-semibold text-foreground">{label}</label>
      {children}
    </div>
  );
}

export function Ligne({ label, valeur }: { label: string; valeur?: ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:gap-4 py-2 border-b border-border/40 last:border-0">
      <dt className="sm:w-40 shrink-0 text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium text-foreground break-words min-w-0">
        {valeur || <span className="font-normal text-muted-foreground">Non renseigné</span>}
      </dd>
    </div>
  );
}

// Affiche la fiche une fois remplie ; le formulaire n'apparaît qu'à la première saisie ou sur « Modifier »
export function SectionModifiable({
  titre,
  testId,
  rempli,
  fiche,
  champs,
  enregistrer,
}: {
  titre: string;
  testId: string;
  rempli: boolean;
  fiche: ReactNode;
  champs: ReactNode;
  enregistrer: (formData: FormData) => Promise<ResultatDashboard>;
}) {
  const [edition, setEdition] = useState(false);
  const [msg, setMsg] = useState<ResultatDashboard | null>(null);
  const [isPending, startTransition] = useTransition();
  const formulaire = edition || !rempli;

  const soumettre = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    setMsg(null);
    startTransition(async () => {
      let r: ResultatDashboard;
      try {
        r = await enregistrer(formData);
      } catch {
        r = { ok: false, message: 'Une erreur est survenue. Réessayez.' };
      }
      startTransition(() => {
        setMsg(r);
        if (r.ok) setEdition(false);
      });
    });
  };

  const basculer = (ouvert: boolean) => {
    setMsg(null);
    setEdition(ouvert);
  };

  return (
    <section
      data-testid={testId}
      className="flex flex-col gap-4 bg-background p-6 border border-border/80 rounded-2xl shadow-xs"
    >
      <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-1.5">
        <h2 className="text-sm font-semibold text-shop-orange uppercase tracking-wider">{titre}</h2>
        {!formulaire && (
          <button
            type="button"
            onClick={() => basculer(true)}
            aria-label={`Modifier : ${titre}`}
            className="inline-flex shrink-0 items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border border-border hover:bg-muted transition-colors cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            Modifier
          </button>
        )}
      </div>

      {msg && (
        <p role="status" className={`text-xs font-medium ${msg.ok ? 'text-green-600' : 'text-destructive'}`}>
          {msg.message}
        </p>
      )}

      {formulaire ? (
        <form onSubmit={soumettre} className="flex flex-col gap-4">
          {champs}
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={isPending}
              className="flex-1 py-2.5 bg-shop-orange hover:bg-shop-orange/90 text-white font-bold text-xs rounded-xl transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isPending ? 'Enregistrement...' : 'Enregistrer'}
            </button>
            {rempli && (
              <button
                type="button"
                onClick={() => basculer(false)}
                disabled={isPending}
                className="px-5 py-2.5 text-xs font-semibold rounded-xl border border-border disabled:opacity-50 cursor-pointer"
              >
                Annuler
              </button>
            )}
          </div>
        </form>
      ) : (
        <dl>{fiche}</dl>
      )}
    </section>
  );
}
