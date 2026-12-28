'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { StatutModificationGros } from '@repo/database';
import {
  approuverModificationAction,
  changerStatutModificationAction,
  genererCodeModificationAction,
  refuserModificationAction,
} from '@/actions/actionModificationsGros';

const bouton = 'px-3 py-2 text-white text-xs font-bold rounded-xl disabled:opacity-50';
const champ = 'w-full px-3 py-2 border border-border rounded-xl bg-background text-xs';

type Resultat = { success?: boolean; error?: string; code?: string };

// Étape suivante proposée à l'admin selon le statut
const SUIVANTE: Partial<
  Record<StatutModificationGros, { libelle: string; action: (id: string) => Promise<Resultat> }>
> = {
  envoyee: { libelle: 'Marquer reçue', action: (id) => changerStatutModificationAction(id, 'recue') },
  recue: { libelle: 'Demander les justificatifs', action: (id) => changerStatutModificationAction(id, 'documents_demandes') },
  documents_demandes: { libelle: 'Justificatifs reçus', action: (id) => changerStatutModificationAction(id, 'documents_envoyes') },
  documents_envoyes: { libelle: 'Justificatifs vérifiés', action: (id) => changerStatutModificationAction(id, 'documents_verifies') },
  documents_verifies: { libelle: 'Générer le code', action: genererCodeModificationAction },
  code_envoye: { libelle: 'Générer un nouveau code', action: genererCodeModificationAction },
  code_saisi: { libelle: 'Confirmer les données', action: (id) => changerStatutModificationAction(id, 'donnees_confirmees') },
  donnees_confirmees: { libelle: 'Approuver et appliquer', action: approuverModificationAction },
};

export function DecisionModificationGros({ id, statut }: { id: string; statut: StatutModificationGros }) {
  const router = useRouter();
  const [motif, setMotif] = useState('');
  const [refus, setRefus] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  // Affiché une seule fois : il n'est stocké que haché
  const [code, setCode] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const lancer = (action: () => Promise<Resultat>) => {
    setErreur(null);
    startTransition(async () => {
      const r = await action();
      if (r.error) return setErreur(r.error);
      setCode(r.code ?? null);
      setRefus(false);
      setMotif('');
      router.refresh();
    });
  };

  const suivante = SUIVANTE[statut];

  return (
    <div className="flex flex-col gap-2">
      {code && (
        <div className="p-3 rounded-xl border border-green-600/30 bg-green-600/10 flex flex-col gap-1">
          <span className="text-muted-foreground">Code à transmettre au grossiste (affiché une seule fois, valable 48 h) :</span>
          <span data-testid="code-modification" className="font-mono text-lg font-bold tracking-widest text-foreground">
            {code}
          </span>
        </div>
      )}

      {statut === 'code_envoye' && !code && (
        <p className="text-muted-foreground">En attente de la saisie du code par le grossiste.</p>
      )}

      <div className="flex flex-wrap gap-2">
        {suivante && (
          <button
            type="button"
            disabled={isPending}
            onClick={() => lancer(() => suivante.action(id))}
            className={`${bouton} ${statut === 'donnees_confirmees' ? 'bg-green-600' : 'bg-shop-orange'}`}
          >
            {suivante.libelle}
          </button>
        )}
        <button type="button" onClick={() => setRefus((v) => !v)} className={`${bouton} bg-red-600`}>
          Refuser
        </button>
      </div>

      {refus && (
        <div className="flex gap-2">
          <input
            value={motif}
            onChange={(e) => setMotif(e.target.value)}
            placeholder="Motif du refus (visible par le grossiste)"
            className={champ}
          />
          <button
            type="button"
            disabled={isPending || motif.trim().length < 5}
            onClick={() => lancer(() => refuserModificationAction(id, motif))}
            className={`${bouton} bg-red-600`}
          >
            Confirmer
          </button>
        </div>
      )}

      {erreur && <span className="text-destructive">{erreur}</span>}
    </div>
  );
}
