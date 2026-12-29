'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bell, FilePen, MessageSquare, ShoppingBag, Tags, UserPlus, type LucideIcon } from 'lucide-react';
import {
  lireNotificationsAction,
  marquerToutesLuesAction,
  type Notif,
} from '@/actions/actionNotifications';

const ICONES: Record<string, LucideIcon> = {
  commande: ShoppingBag,
  nouveau_client: UserPlus,
  modification_gros: FilePen,
  modification_produit: Tags,
};

const icone = (type: string): LucideIcon => ICONES[type] ?? MessageSquare;

const DUREE_TOAST_MS = 8000;
// Interrogation périodique par server action : le cookie de session reste httpOnly
const INTERVALLE_MS = 30_000;

export function NotificationBell() {
  const [connecte, setConnecte] = useState(false);
  const [items, setItems] = useState<Notif[]>([]);
  const [toasts, setToasts] = useState<Notif[]>([]);
  const [ouvert, setOuvert] = useState(false);
  // Identifiants déjà vus : null tant que le premier chargement n'a pas eu lieu
  const connus = useRef<Set<string> | null>(null);
  const actif = useRef(true);

  const charger = useCallback(async (): Promise<Notif[] | null> => {
    const liste = await lireNotificationsAction();
    if (!actif.current) return null;
    if (liste === null) {
      setConnecte(false);
      return null;
    }
    setConnecte(true);

    // Pas de toast pour l'historique affiché au premier chargement
    const vus = connus.current;
    if (vus) {
      const nouvelles = liste.filter((n) => !vus.has(n.id));
      if (nouvelles.length > 0) {
        setToasts((prev) => [...nouvelles, ...prev].slice(0, 3));
        nouvelles.forEach((n) =>
          setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== n.id)), DUREE_TOAST_MS),
        );
      }
    }
    connus.current = new Set(liste.map((n) => n.id));
    setItems(liste);
    return liste;
  }, []);

  useEffect(() => {
    actif.current = true;
    charger();

    const siVisible = () => {
      if (document.visibilityState === 'visible') charger();
    };
    const minuteur = setInterval(siVisible, INTERVALLE_MS);
    document.addEventListener('visibilitychange', siVisible);

    return () => {
      actif.current = false;
      clearInterval(minuteur);
      document.removeEventListener('visibilitychange', siVisible);
    };
  }, [charger]);

  const nonLues = items.filter((i) => !i.lu_at).length;

  const basculer = async () => {
    const nouvelEtat = !ouvert;
    setOuvert(nouvelEtat);
    if (!nouvelEtat) return;

    // Liste à jour à l'ouverture, sans attendre la prochaine interrogation
    const liste = await charger();
    if ((liste ?? items).some((i) => !i.lu_at)) {
      await marquerToutesLuesAction();
      setItems((prev) => prev.map((i) => ({ ...i, lu_at: i.lu_at ?? new Date().toISOString() })));
    }
  };

  if (!connecte) return null;

  return (
    <>
      <div className="relative">
        <button
          type="button"
          data-testid="notif-bell"
          onClick={basculer}
          aria-label="Notifications"
          className="relative p-2 text-foreground hover:bg-secondary rounded-md transition-colors"
        >
          <Bell className="w-4 h-4" />
          {nonLues > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-shop-orange text-white text-[9px] font-bold flex items-center justify-center">
              {nonLues}
            </span>
          )}
        </button>

        {ouvert && (
          <div
            data-testid="notif-list"
            className="fixed inset-x-4 top-16 sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 mt-2 sm:w-80 max-h-96 overflow-y-auto bg-background border border-border rounded-xl shadow-2xl z-50"
          >
            {items.length === 0 && (
              <p className="p-4 text-xs text-muted-foreground">Aucune notification.</p>
            )}
            {items.map((n) => {
              const Icone = icone(n.type);
              const contenu = (
                <div className={`p-3 flex items-start gap-2 ${n.lu_at ? '' : 'bg-shop-orange/5'}`}>
                  <Icone className="w-4 h-4 mt-0.5 text-shop-orange shrink-0" />
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="text-xs font-semibold text-foreground">{n.titre}</span>
                    {n.corps && <span className="text-[11px] text-muted-foreground truncate">{n.corps}</span>}
                    <span className="text-[10px] text-muted-foreground">
                      {new Date(n.created_at).toLocaleString('fr-FR', {
                        day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
                      })}
                    </span>
                  </div>
                </div>
              );
              return n.lien ? (
                <Link
                  key={n.id}
                  href={n.lien}
                  onClick={() => setOuvert(false)}
                  className="block hover:bg-muted/50 border-b border-border/60"
                >
                  {contenu}
                </Link>
              ) : (
                <div key={n.id} className="border-b border-border/60">{contenu}</div>
              );
            })}
          </div>
        )}
      </div>

      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2">
        {toasts.map((t) => {
          const Icone = icone(t.type);
          return (
            <div
              key={t.id}
              className="flex items-start gap-3 w-72 max-w-[calc(100vw-2rem)] p-3 bg-background border border-shop-orange/40 rounded-xl shadow-xl text-xs"
            >
              <Icone className="w-4 h-4 mt-0.5 text-shop-orange shrink-0" />
              <div>
                <p className="font-semibold text-foreground">{t.titre}</p>
                {t.corps && <p className="text-muted-foreground">{t.corps}</p>}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

export default NotificationBell;