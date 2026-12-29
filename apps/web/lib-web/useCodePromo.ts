'use client';

import { useCallback, useEffect, useState } from 'react';
import { verifierCodePromoAction } from '@/actions/actionCodePromo';

const CLE = 'code-promo';

export type CodePromo = { code: string; pourcentage: number };

// Code saisi au panier, conservé jusqu'au checkout et revérifié à chaque chargement
export function useCodePromo() {
  const [promo, setPromo] = useState<CodePromo | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [verification, setVerification] = useState(false);

  const retirer = useCallback(() => {
    sessionStorage.removeItem(CLE);
    setPromo(null);
    setErreur(null);
  }, []);

  const appliquer = useCallback(async (code: string) => {
    setVerification(true);
    setErreur(null);
    try {
      const res = await verifierCodePromoAction(code);
      if ('error' in res) {
        sessionStorage.removeItem(CLE);
        setPromo(null);
        setErreur(res.error);
      } else {
        sessionStorage.setItem(CLE, res.code);
        setPromo(res);
      }
    } catch {
      setErreur('Vérification du code impossible pour le moment.');
    } finally {
      setVerification(false);
    }
  }, []);

  useEffect(() => {
    const code = sessionStorage.getItem(CLE);
    if (code) void appliquer(code);
  }, [appliquer]);

  return { promo, erreur, verification, appliquer, retirer };
}
