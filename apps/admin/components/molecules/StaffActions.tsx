'use client';

import { useState, useTransition } from 'react';
import { Pencil, Trash2, Ban, CheckCircle2, X } from 'lucide-react';
import {
  modifierCompteStaffAction,
  changerBlocageStaffAction,
  supprimerCompteStaffAction,
} from '@/actions/actionUserManagement';

export type CompteStaff = {
  id: string;
  nom: string | null;
  prenom: string | null;
  email: string | null;
  telephone: string | null;
  role: string;
  status: string;
};

const champ =
  'w-full px-3 py-2 border border-border rounded-xl bg-background text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-shop-orange/50';

const bouton = 'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium disabled:opacity-50';

export function StaffActions({ compte }: { compte: CompteStaff }) {
  const [edition, setEdition] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const bloque = compte.status === 'blocked';
  const nomComplet = `${compte.prenom ?? ''} ${compte.nom ?? ''}`.trim() || compte.email || 'ce compte';

  const lancer = (fn: () => Promise<{ error?: string; success?: boolean }>, apres?: () => void) => {
    setErreur(null);
    startTransition(async () => {
      const res = await fn();
      if (res.error) setErreur(res.error);
      else apres?.();
    });
  };

  const basculerBlocage = () => {
    const question = bloque
      ? `Débloquer ${nomComplet} ?`
      : `Bloquer ${nomComplet} ? Il ne pourra plus se connecter.`;
    if (confirm(question)) lancer(() => changerBlocageStaffAction(compte.id, !bloque));
  };

  const supprimer = () => {
    if (confirm(`Supprimer définitivement ${nomComplet} ? Cette action est irréversible.`)) {
      lancer(() => supprimerCompteStaffAction(compte.id));
    }
  };

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setEdition((v) => !v)}
          disabled={isPending}
          className={`${bouton} bg-muted hover:bg-muted/70 text-foreground`}
          title="Modifier"
        >
          {edition ? <X className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
          {edition ? 'Annuler' : 'Modifier'}
        </button>
        <button
          type="button"
          onClick={basculerBlocage}
          disabled={isPending}
          className={`${bouton} text-white ${bloque ? 'bg-blue-600 hover:bg-blue-700' : 'bg-amber-600 hover:bg-amber-700'}`}
          title={bloque ? 'Débloquer' : 'Bloquer'}
        >
          {bloque ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
          {bloque ? 'Débloquer' : 'Bloquer'}
        </button>
        <button
          type="button"
          onClick={supprimer}
          disabled={isPending}
          className={`${bouton} bg-destructive/10 hover:bg-destructive/20 text-destructive`}
          title="Supprimer"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {erreur && <span className="text-[10px] text-destructive">{erreur}</span>}

      {edition && (
        <form
          action={(formData) => lancer(() => modifierCompteStaffAction(compte.id, formData), () => setEdition(false))}
          className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-[min(28rem,80vw)] p-3 border border-border rounded-xl bg-background text-left"
        >
          <input name="prenom" required defaultValue={compte.prenom ?? ''} placeholder="Prénom" className={champ} />
          <input name="nom" required defaultValue={compte.nom ?? ''} placeholder="Nom" className={champ} />
          <input name="email" type="email" required defaultValue={compte.email ?? ''} placeholder="E-mail" className={champ} />
          <input name="telephone" type="tel" defaultValue={compte.telephone ?? ''} placeholder="Téléphone" className={champ} />
          <select name="role" defaultValue={compte.role} className={champ}>
            <option value="manager">Manager</option>
            <option value="livreur">Livreur</option>
          </select>
          <button
            type="submit"
            disabled={isPending}
            className="py-2 bg-shop-orange text-white font-bold text-xs rounded-xl disabled:opacity-50"
          >
            {isPending ? 'Enregistrement...' : 'Enregistrer'}
          </button>
        </form>
      )}
    </div>
  );
}
