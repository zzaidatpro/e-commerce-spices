'use client';

import { useCallback, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { LivraisonCard, type Livraison, type OnSucces } from '@/components/molecules/LivraisonCard';

type Contact = { nom: string | null; prenom: string | null; telephone: string | null } | null;
type Confirmation = { ref: string; texte: string } | null;

// La confirmation vit hors des cartes : après une action réussie, la page est revalidée
// et la carte change d'étape ou disparaît (refus), ce qui effacerait un message interne.
export function LivraisonsEnCours({ livraisons, contacts }: { livraisons: Livraison[]; contacts: Contact[] }) {
  const [confirmation, setConfirmation] = useState<Confirmation>(null);

  const onSucces = useCallback<OnSucces>((orderId, texte) => {
    setConfirmation({ ref: orderId.slice(0, 8), texte });
  }, []);

  return (
    <>
      <div role="status" aria-live="polite" data-testid="confirmation-livraison">
        {confirmation && (
          <div className="flex items-start gap-2 border border-green-600/30 bg-green-600/10 rounded-2xl p-4 text-xs text-green-700 dark:text-green-400">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <p className="flex-1">
              <span className="font-mono font-semibold">#{confirmation.ref}</span> : {confirmation.texte}
            </p>
            <button
              type="button"
              onClick={() => setConfirmation(null)}
              aria-label="Fermer la confirmation"
              className="shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {livraisons.length === 0 && <p className="text-xs text-muted-foreground">Aucune livraison en cours.</p>}

      {livraisons.map((l, i) => (
        <LivraisonCard key={l.id} livraison={l} contact={contacts[i] ?? null} onSucces={onSucces} />
      ))}
    </>
  );
}
