'use client';

import { useEffect } from 'react';
import { sessionActiveAction } from '@/actions/actionSession';

// Au retour sur l'onglet, renvoie à l'accueil si la session a expiré ou a été fermée ailleurs.
// La session est vérifiée par le serveur (cookie httpOnly).
export function SessionWatcher() {
  useEffect(() => {
    let enCours = false;

    const verifier = async () => {
      if (enCours) return;
      enCours = true;
      try {
        if (!(await sessionActiveAction())) window.location.replace('/');
      } catch {
        // Réseau indisponible : on réessaiera au prochain retour sur l'onglet
      } finally {
        enCours = false;
      }
    };

    const surVisibilite = () => {
      if (document.visibilityState === 'visible') verifier();
    };

    window.addEventListener('focus', verifier);
    document.addEventListener('visibilitychange', surVisibilite);

    return () => {
      window.removeEventListener('focus', verifier);
      document.removeEventListener('visibilitychange', surVisibilite);
    };
  }, []);

  return null;
}
