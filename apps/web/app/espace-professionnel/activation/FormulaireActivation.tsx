'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { majMotDePasseAction } from '@/actions/actionMotDePasse';

// Session par la page serveur (cookie httpOnly)
export function FormulaireActivation({ sessionValide }: { sessionValide: boolean }) {
  const router = useRouter();
  const [erreur, setErreur] = useState<string | null>(null);
  const [isPending, setPending] = useState(false);

  const soumettre = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const mdp = String(form.get('mot_de_passe') ?? '');
    const confirmation = String(form.get('confirmation') ?? '');

    if (mdp.length < 8) return setErreur('Mot de passe : 8 caractères minimum.');
    if (mdp !== confirmation) return setErreur('Les deux mots de passe ne correspondent pas.');

    setErreur(null);
    setPending(true);
    const resultat = await majMotDePasseAction(mdp, confirmation);
    setPending(false);

    if (!resultat.ok) return setErreur(resultat.message);
    router.replace('/dashboard');
  };

  if (!sessionValide) {
    return (
      <p className="p-8 text-xs text-muted-foreground">
        Lien d'activation invalide ou expiré. Contactez Tej Patta pour recevoir une nouvelle invitation.
      </p>
    );
  }

  return (
    <main className="max-w-md mx-auto py-12 px-4 flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-bold text-foreground">Bienvenue sur la plateforme B2B</h1>
        <p className="text-xs text-muted-foreground mt-1">
          Choisissez votre mot de passe pour accéder à votre espace.
        </p>
      </div>

      <form onSubmit={soumettre} className="flex flex-col gap-3">
        <input name="mot_de_passe" type="password" required minLength={8} placeholder="Mot de passe"
          className="px-3 py-2 border border-border rounded-xl bg-background text-sm" />
        <input name="confirmation" type="password" required minLength={8} placeholder="Confirmer"
          className="px-3 py-2 border border-border rounded-xl bg-background text-sm" />
        {erreur && <p className="text-xs text-destructive">{erreur}</p>}
        <button type="submit" disabled={isPending}
          className="px-4 py-2 bg-shop-orange text-white text-sm font-bold rounded-xl disabled:opacity-50">
          {isPending ? '...' : 'Activer mon espace'}
        </button>
      </form>
    </main>
  );
}