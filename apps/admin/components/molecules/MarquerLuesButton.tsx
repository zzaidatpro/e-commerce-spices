'use client';

import { useState, useTransition } from 'react';
import { Check, CheckCheck } from 'lucide-react';
import { marquerLueAction, marquerToutesLuesAction } from '@/actions/actionNotifications';
import { EVENEMENT_NOTIFICATIONS } from '@/lib-admin/notifications';

// Avec id : une notification ; sans id : toutes
export function MarquerLuesButton({ id }: { id?: string }) {
  const [isPending, startTransition] = useTransition();
  const [echec, setEchec] = useState(false);
  const Icone = id ? Check : CheckCheck;

  const marquer = () => {
    setEchec(false);
    startTransition(async () => {
      const ok = await (id ? marquerLueAction(id) : marquerToutesLuesAction()).catch(() => false);
      if (ok) window.dispatchEvent(new Event(EVENEMENT_NOTIFICATIONS));
      else setEchec(true);
    });
  };

  return (
    <button
      type="button"
      onClick={marquer}
      disabled={isPending}
      className="inline-flex shrink-0 items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-[11px] font-semibold hover:bg-muted disabled:opacity-50"
    >
      <Icone className="w-3.5 h-3.5" />
      {echec ? 'Échec, réessayer' : id ? 'Marquer comme lue' : 'Tout marquer comme lu'}
    </button>
  );
}
