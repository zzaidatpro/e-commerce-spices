'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Menu, X, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import Sidebar from '@/components/molecules/Sidebar';
import LogoutButton from '@/components/atoms/LogoutButton';
import { NotificationBell } from '@/components/molecules/NotificationBell';

const CLE_REPLIE = 'admin-sidebar-replie';

// Sidebar fixe à partir de md (rétractable en mode icônes) ; en dessous, tiroir ouvert par le bouton menu
export type UtilisateurConnecte = { prenom: string; nom: string; email: string };

export function AdminShell({
  role,
  utilisateur,
  children,
}: {
  role: 'admin' | 'manager';
  utilisateur: UtilisateurConnecte;
  children: React.ReactNode;
}) {
  const [ouvert, setOuvert] = useState(false);
  const [replie, setReplie] = useState(false);
  const pathname = usePathname();

  // Restaurer la préférence de repli (desktop)
  useEffect(() => {
    setReplie(localStorage.getItem(CLE_REPLIE) === '1');
  }, []);

  const basculerReplie = () => {
    setReplie((r) => {
      localStorage.setItem(CLE_REPLIE, r ? '0' : '1');
      return !r;
    });
  };

  // Fermer le tiroir après navigation
  useEffect(() => setOuvert(false), [pathname]);

  // Bloquer le défilement de la page derrière le tiroir
  useEffect(() => {
    document.body.style.overflow = ouvert ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [ouvert]);

  const titre = role === 'admin' ? 'Espace Administrateur' : 'Espace Manager';

  return (
    <div className="flex min-h-screen bg-background">
      {ouvert && (
        <div className="fixed inset-0 z-40 bg-black/40 md:hidden" onClick={() => setOuvert(false)} aria-hidden />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 shrink-0 bg-background border-r border-border p-4 flex flex-col justify-between overflow-y-auto overflow-x-hidden transition-[transform,width] duration-200 md:sticky md:top-0 md:h-screen md:translate-x-0 ${
          ouvert ? 'translate-x-0' : '-translate-x-full'
        } ${replie ? 'md:w-16 md:px-2' : ''}`}
      >
        <div>
          <div className={`flex items-center justify-between mb-6 px-3 ${replie ? 'md:justify-center md:px-0' : ''}`}>
            <h2 className={`text-sm font-bold text-foreground truncate ${replie ? 'md:hidden' : ''}`}>{titre}</h2>
            <button
              type="button"
              onClick={basculerReplie}
              className="hidden md:inline-flex p-1 rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label={replie ? 'Déplier le menu' : 'Replier le menu'}
              title={replie ? 'Déplier le menu' : 'Replier le menu'}
              aria-expanded={!replie}
            >
              {replie ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setOuvert(false)}
              className="md:hidden p-1 rounded-lg hover:bg-muted"
              aria-label="Fermer le menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <Sidebar role={role} replie={replie} />
        </div>
        <div className="pt-4 border-t border-border flex flex-col gap-2">
          <CarteUtilisateur utilisateur={utilisateur} role={role} replie={replie} />
          <LogoutButton replie={replie} />
        </div>
      </aside>

      <main className="flex-1 min-w-0 flex flex-col bg-background">
        <header className="sticky top-0 z-30 bg-background flex justify-between md:justify-end items-center gap-2 px-4 py-3 md:p-4 border-b border-border">
          <button
            type="button"
            onClick={() => setOuvert(true)}
            className="md:hidden inline-flex items-center gap-2 p-2 -ml-2 rounded-lg hover:bg-muted text-xs font-semibold"
            aria-label="Ouvrir le menu"
          >
            <Menu className="w-5 h-5" />
            <span>{titre}</span>
          </button>
          <NotificationBell />
        </header>
        <div className="p-4 md:p-8">{children}</div>
      </main>
    </div>
  );
}


function CarteUtilisateur({
  utilisateur,
  role,
  replie,
}: {
  utilisateur: UtilisateurConnecte;
  role: 'admin' | 'manager';
  replie: boolean;
}) {
  const nomComplet = `${utilisateur.prenom} ${utilisateur.nom}`.trim();
  const initiales = `${utilisateur.prenom.charAt(0)}${utilisateur.nom.charAt(0)}`.toUpperCase();
  const libelleRole = role === 'admin' ? 'Administrateur' : 'Manager';

  return (
    <div
      className={`flex items-center gap-3 px-3 py-2 ${replie ? 'md:justify-center md:px-0' : ''}`}
      title={replie ? `${nomComplet} · ${libelleRole}` : undefined}
      data-testid="utilisateur-connecte"
    >
      <span
        className="w-8 h-8 shrink-0 rounded-full bg-shop-orange text-white text-xs font-bold flex items-center justify-center"
        aria-hidden
      >
        {initiales || '?'}
      </span>
      <div className={`min-w-0 ${replie ? 'md:hidden' : ''}`}>
        <p className="text-xs font-semibold text-foreground truncate">{nomComplet}</p>
        <p className="text-[11px] text-muted-foreground truncate">{utilisateur.email || libelleRole}</p>
        {utilisateur.email && <p className="text-[10px] font-semibold text-shop-orange">{libelleRole}</p>}
      </div>
    </div>
  );
}
