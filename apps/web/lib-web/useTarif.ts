'use client';

import { useEffect, useState } from 'react';
import { createUserClient } from '@repo/database/client';

export function useTarif(): 'detail' | 'gros' | null {
  const [tarif, setTarif] = useState<'detail' | 'gros' | null>(null);

  useEffect(() => {
    let actif = true;
    createUserClient()
      .rpc('mon_type_tarif')
      .then(({ data, error }) => {
        if (actif && !error) setTarif(data === 'gros' ? 'gros' : 'detail');
      });
    return () => {
      actif = false;
    };
  }, []);

  return tarif;
}