'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  marquerDocumentsRecusAction,
  demanderCorrectionAction,
  refuserDemandeAction,
  approuverDemandeAction,
  renvoyerInvitationAction,
} from '@/actions/actionDemandesPro';

const champ = 'w-full px-3 py-2 border border-border rounded-xl bg-background text-xs';
const bouton = 'px-3 py-2 text-white text-xs font-bold rounded-xl disabled:opacity-50';

type Mode = 'correction' | 'refus' | null;

export function DecisionDemande({ id, statut }: { id: string; statut: string }) {
  const router = useRouter();
  const [texte, setTexte] = useState('');
  const [mode, setMode] = useState<Mode>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const lancer = (action: () => Promise<{ error?: string }>) => {
    setErreur(null);
    startTransition(async () => {
      const r = await action();
      if (r.error) {
        setErreur(r.error);
      } else {
        setMode(null);
        setTexte('');
        router.refresh();
      }
    });
  };

  if (statut === 'soumise' || statut === 'en_correction') {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-muted-foreground">
          Les documents doivent être remis à la direction avant tout contrôle.
        </p>
        <button
          type="button"
          disabled={isPending || statut !== 'soumise'}
          onClick={() => lancer(() => marquerDocumentsRecusAction(id))}
          className={`${bouton} bg-green-600 self-start`}
        >
          Documents reçus
        </button>
        {statut === 'soumise' && (
          <DecisionTexte
            libelle="Demander une correction"
            mode="correction"
            modeActif={mode}
            setMode={setMode}
            texte={texte}
            setTexte={setTexte}
            isPending={isPending}
            onConfirmer={() => lancer(() => demanderCorrectionAction(id, texte))}
            placeholder="Anomalies à corriger"
          />
        )}
        <DecisionTexte
          libelle="Refuser"
          mode="refus"
          modeActif={mode}
          setMode={setMode}
          texte={texte}
          setTexte={setTexte}
          isPending={isPending}
          onConfirmer={() => lancer(() => refuserDemandeAction(id, texte))}
          placeholder="Motif du refus"
          danger
        />
        {erreur && <span className="text-destructive">{erreur}</span>}
      </div>
    );
  }

  if (statut === 'documents_recus') {
    return (
      <div className="flex flex-col gap-2">
        <button
          type="button"
          disabled={isPending}
          onClick={() => lancer(() => approuverDemandeAction(id))}
          className={`${bouton} bg-green-600 self-start`}
        >
          Approuver et inviter
        </button>
        <DecisionTexte
          libelle="Refuser"
          mode="refus"
          modeActif={mode}
          setMode={setMode}
          texte={texte}
          setTexte={setTexte}
          isPending={isPending}
          onConfirmer={() => lancer(() => refuserDemandeAction(id, texte))}
          placeholder="Motif du refus"
          danger
        />
        {erreur && <span className="text-destructive">{erreur}</span>}
      </div>
    );
  }

  if (statut === 'approuvee') {
    return (
      <div className="flex flex-col gap-2">
        <button
          type="button"
          disabled={isPending}
          onClick={() => lancer(() => renvoyerInvitationAction(id))}
          className={`${bouton} bg-shop-orange self-start`}
        >
          Renvoyer l'invitation
        </button>
        {erreur && <span className="text-destructive">{erreur}</span>}
      </div>
    );
  }

  return null;
}

function DecisionTexte({
  libelle,
  mode,
  modeActif,
  setMode,
  texte,
  setTexte,
  isPending,
  onConfirmer,
  placeholder,
  danger = false,
}: {
  libelle: string;
  mode: 'correction' | 'refus';
  modeActif: Mode;
  setMode: (m: Mode) => void;
  texte: string;
  setTexte: (t: string) => void;
  isPending: boolean;
  onConfirmer: () => void;
  placeholder: string;
  danger?: boolean;
}) {
  const ouvert = modeActif === mode;
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={() => setMode(ouvert ? null : mode)}
        className={`${bouton} ${danger ? 'bg-red-600' : 'bg-amber-600'} self-start`}
      >
        {libelle}
      </button>
      {ouvert && (
        <div className="flex gap-2">
          <input
            value={texte}
            onChange={(e) => setTexte(e.target.value)}
            placeholder={placeholder}
            className={champ}
          />
          <button
            type="button"
            disabled={isPending || texte.trim().length < 5}
            onClick={onConfirmer}
            className={`${bouton} ${danger ? 'bg-red-600' : 'bg-amber-600'}`}
          >
            Confirmer
          </button>
        </div>
      )}
    </div>
  );
}