'use client';

import { useState, useTransition } from 'react';
import { changerStatutClientAction } from '@/actions/actionClients';

type Statut = 'pending' | 'approved' | 'blocked';

const ACTIONS: Record<string, { libelle: string; cible: Statut; style: string }> = {
  pending: {
    libelle: 'Activer',
    cible: 'approved',
    style: 'bg-green-600 hover:bg-green-700',
  },
  blocked: {
    libelle: 'Débloquer',
    cible: 'approved',
    style: 'bg-blue-600 hover:bg-blue-700',
  },
  approved: {
    libelle: 'Bloquer',
    cible: 'blocked',
    style: 'bg-amber-600 hover:bg-amber-700',
  },
};

export function ClientStatutButton({
  clientId,
  statut,
  demandeProOuverte = false,
}: {
  clientId: string;
  statut: string;
  demandeProOuverte?: boolean;
}) {
  const [isPending, startTransition] = useTransition();
  const [erreur, setErreur] = useState<string | null>(null);

  // Compte avec une demande pro en cours : traitement depuis la page Demandes pro
  if (statut === 'pending' && demandeProOuverte) {
    return <span className="text-[11px] text-muted-foreground">Voir demande pro</span>;
  }

  const action = ACTIONS[statut];
  if (!action) return null;

  const lancer = () => {
    setErreur(null);
    startTransition(async () => {
      const res = await changerStatutClientAction(clientId, action.cible);
      if (res.error) setErreur(res.error);
    });
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={lancer}
        disabled={isPending}
        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-white disabled:opacity-50 ${action.style}`}
      >
        {isPending ? '...' : action.libelle}
      </button>
      {erreur && <span className="text-[10px] text-destructive">{erreur}</span>}
    </div>
  );
}