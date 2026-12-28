'use client';

import React, { useTransition } from 'react';
import { logoutAdmin } from '@/actions/actionLogOut';
import { LogOut } from 'lucide-react';

export default function LogoutButton({ replie = false }: { replie?: boolean }) {
  const [isPending, startTransition] = useTransition();

  const handleLogout = () => {
    startTransition(async () => {
      await logoutAdmin();
    });
  };

  return (
    <button
      onClick={handleLogout}
      disabled={isPending}
      title={replie ? 'Se déconnecter' : undefined}
      aria-label="Se déconnecter"
      className={`flex items-center gap-2 px-3 py-2 text-xs font-semibold text-destructive hover:bg-destructive/10 rounded-xl transition-colors w-full cursor-pointer disabled:opacity-50 ${
        replie ? 'md:justify-center md:px-0' : ''
      }`}
    >
      <LogOut className="w-4 h-4 shrink-0" />
      <span className={replie ? 'md:hidden' : undefined}>{isPending ? 'Déconnexion...' : 'Se déconnecter'}</span>
    </button>
  );
}