'use client';

import { useSession } from './role-context';

// Tarif lu cote serveur par getSessionSite  maj : router.refresh()
export function useTarif(): 'detail' | 'gros' {
  return useSession().tarif;
}
