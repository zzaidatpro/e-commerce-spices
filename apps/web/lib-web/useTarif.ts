'use client';

import { useEffect, useState } from 'react';
import { createUserClient } from '@repo/database/client';

// Relu à chaque changement de session : le header reste monté après une connexion
// (router.refresh), un appel unique garderait le tarif du visiteur anonyme.
export function useTarif(): 'detail' | 'gros' | null {
  const [tarif, setTarif] = useState<'detail' | 'gros' | null>(null);

  useEffect(() => {
    let actif = true;
    const supabase = createUserClient();

    const charger = () => {
      supabase.rpc('mon_type_tarif').then(({ data, error }) => {
        if (actif && !error) setTarif(data === 'gros' ? 'gros' : 'detail');
      });
    };

    // INITIAL_SESSION est émis à l'abonnement : il couvre le premier chargement
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        // Hors du callback : un appel Supabase dans onAuthStateChange peut bloquer
        setTimeout(charger, 0);
      }
    });

    return () => {
      actif = false;
      subscription.unsubscribe();
    };
  }, []);

  return tarif;
}
