'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { majMotDePasseAction } from '@/actions/actionMotDePasse';
import { Eye, EyeOff, CheckCircle2 } from 'lucide-react';

// La session (lien de réinitialisation) est vérifiée par la page serveur : cookie httpOnly
export function FormulaireNouveauMotDePasse({ sessionValide }: { sessionValide: boolean }) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    sessionValide ? null : 'Le lien de réinitialisation est invalide ou a expiré. Veuillez refaire une demande.',
  );
  const [success, setSuccess] = useState(false);

  const router = useRouter();
  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const resultat = await majMotDePasseAction(password, confirmPassword);
      if (!resultat.ok) {
        throw new Error(resultat.message);
      }

      setSuccess(true);
      setTimeout(() => {
        router.push('/');
        router.refresh();
      }, 2000);
    } catch (err: any) {
      setError(err.message || "Erreur lors de la mise à jour du mot de passe.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-sm mx-auto py-12">
      <div className="flex flex-col gap-2 text-center">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Nouveau mot de passe
        </h1>
        <p className="text-sm text-muted-foreground">
          Veuillez saisir votre nouveau mot de passe ci-dessous.
        </p>
      </div>

      {error && (
        <div className="flex flex-col gap-3">
          <div className="p-3 bg-red-500/15 border border-red-500/30 text-red-500 text-xs rounded-lg font-medium text-center">
            {error}
          </div>
          <a
            href="/reset-password"
            className="text-center text-xs font-semibold text-shop-orange hover:underline"
          >
            Faire une nouvelle demande de réinitialisation
          </a>
        </div>
      )}

      {success ? (
        <div className="flex flex-col items-center gap-4 text-center py-6">
          <div className="w-12 h-12 bg-green-500/10 text-green-600 rounded-full flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <p className="text-sm font-medium text-foreground">
            Mot de passe mis à jour avec succès ! Redirection en cours...
          </p>
        </div>
      ) : (
        // Formulaire visible tant que la session est valide, même après une erreur de saisie
        sessionValide && (
          <form onSubmit={handleUpdatePassword} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1 text-left">
              <label className="text-xs font-medium text-foreground">Nouveau mot de passe</label>
              <div className="relative flex items-center">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 pr-9 border border-border rounded-lg bg-background text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-shop-orange/50"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-1 text-left">
              <label className="text-xs font-medium text-foreground">Confirmer le mot de passe</label>
              <input
                type={showPassword ? "text" : "password"}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-shop-orange/50"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-2.5 mt-2 bg-shop-orange hover:bg-shop-orange/95 text-white font-medium text-xs rounded-lg transition-colors cursor-pointer shadow-xs disabled:opacity-50"
            >
              {isLoading ? 'Mise à jour...' : 'Modifier le mot de passe'}
            </button>
          </form>
        )
      )}
    </div>
  );
}