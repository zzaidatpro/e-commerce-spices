'use client';

import { useState, useTransition, type FormEvent } from 'react';
import { soumettreDemandeProAction } from '@/actions/actionDemandePro';

const champ =
  'w-full px-3 py-2 border border-border rounded-xl bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-shop-orange/50';

const CHAMPS: { nom: string; label: string; type?: string; placeholder?: string; maxLength?: number }[] = [
  { nom: 'raison_sociale', label: 'Raison sociale *' },
  { nom: 'prenom', label: 'Prénom *' },
  { nom: 'nom', label: 'Nom *' },
  { nom: 'email', label: 'E-mail *', type: 'email' },
  { nom: 'telephone', label: 'Téléphone *', type: 'tel' },
  { nom: 'adresse', label: 'Adresse *' },
  { nom: 'wilaya', label: 'Wilaya *' },
  { nom: 'activite', label: 'Activité *', placeholder: 'Ex. grossiste en épices, restaurant' },
  { nom: 'nif', label: 'NIF * (15 chiffres)', maxLength: 15 },
  { nom: 'nis', label: 'NIS * (15 chiffres)', maxLength: 15 },
  { nom: 'num_rc', label: 'Numéro RC *' },
  { nom: 'rib', label: 'RIB * (20 chiffres)', maxLength: 20 },
];

export function FormulaireDemandePro() {
  const [erreur, setErreur] = useState<string | null>(null);
  const [reference, setReference] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const soumettre = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErreur(null);
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const res = await soumettreDemandeProAction(formData);
      if (!res.ok) {
        setErreur(res.message);
        return;
      }
      setReference(res.reference ?? null);
    });
  };

  if (reference) {
    return (
      <div className="p-5 rounded-2xl border border-green-500/30 bg-green-500/5 flex flex-col gap-2">
        <p className="font-semibold text-foreground">
          Votre demande est enregistrée sous la référence {reference}.
        </p>
        <p className="text-xs text-muted-foreground">
          Votre compte est créé et en attente de validation. Remettez vos documents à la direction de Tej Patta
          dans le délai indiqué : votre compte sera activé après réception.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={soumettre} className="flex flex-col gap-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {CHAMPS.map((c) => (
          <label key={c.nom} className="flex flex-col gap-1.5 text-xs">
            <span className="font-semibold text-foreground">{c.label}</span>
            <input
              name={c.nom}
              type={c.type ?? 'text'}
              required
              maxLength={c.maxLength}
              placeholder={c.placeholder}
              className={champ}
            />
          </label>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="flex flex-col gap-1.5 text-xs">
          <span className="font-semibold text-foreground">Mot de passe * (8 caractères minimum)</span>
          <input name="mot_de_passe" type="password" required minLength={8} autoComplete="new-password" className={champ} />
        </label>
        <label className="flex flex-col gap-1.5 text-xs">
          <span className="font-semibold text-foreground">Confirmer le mot de passe *</span>
          <input name="confirmation" type="password" required minLength={8} autoComplete="new-password" className={champ} />
        </label>
      </div>

      {/* Champ piège : invisible pour un humain, rempli par un robot */}
      <input name="site_web" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />

      {erreur && <p className="text-xs text-destructive">{erreur}</p>}

      <button
        type="submit"
        disabled={isPending}
        className="px-5 py-2.5 bg-shop-orange hover:bg-shop-orange/90 text-white font-bold text-sm rounded-xl disabled:opacity-50"
      >
        {isPending ? 'Envoi...' : 'Créer mon compte et envoyer ma demande'}
      </button>
    </form>
  );
}