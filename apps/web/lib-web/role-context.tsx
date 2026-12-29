'use client';

import { createContext, useContext, type ReactNode } from 'react';
import type { SessionSite } from './session-role';

const SESSION_ANONYME: SessionSite = { role: null, email: null, tarif: 'detail' };

const SessionContext = createContext<SessionSite>(SESSION_ANONYME);

// le navigateur n'a jamais accès au cookie (httpOnly).
// router.refresh() après connexion / déconnexion relit le layout et met ce contexte à jour.
export function RoleProvider({ session, children }: { session: SessionSite; children: ReactNode }) {
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}

export const useSession = (): SessionSite => useContext(SessionContext);

export const useRole = () => useContext(SessionContext).role;
