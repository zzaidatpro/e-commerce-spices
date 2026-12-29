'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bell, Check } from 'lucide-react';
import {
  lireNotificationsAction,
  marquerLueAction,
  marquerToutesLuesAction,
  type Notif,
} from '@/actions/actionNotifications';
import { EVENEMENT_NOTIFICATIONS, iconeNotification } from '@/lib-admin/notifications';

const DUREE_TOAST_MS = 8000;
// Interrogation périodique par server action : le cookie de session reste httpOnly
const INTERVALLE_MS = 30_000;

export function NotificationBell() {
  const [connecte, setConnecte] = useState(false);
  const [items, setItems] = useState<Notif[]>([]);
  const [toasts, setToasts] = useState<Notif[]>([]);
  const [ouvert, setOuvert] = useState(false);
  const [total, setTotal] = useState(0);
  // Date de la plus récente déjà reçue : null tant que le premier chargement n'a pas eu lieu.
  // Une plus ancienne qui remonte dans la liste après une lecture ne doit pas créer de toast.
  const derniere = useRef<number | null>(null);
  const actif = useRef(true);

  const charger = useCallback(async () => {
    let reponse;
    try {
      reponse = await lireNotificationsAction();
    } catch {
      return; // Échec passager : nouvel essai à la prochaine interrogation
    }
    if (!actif.current) return;
    if (reponse === null) {
      setConnecte(false);
      return;
    }
    setConnecte(true);

    const { items: liste } = reponse;
    const limite = derniere.current;
    // Pas de toast pour les notifications présentes au premier chargement
    if (limite !== null) {
      const nouvelles = liste.filter((n) => Date.parse(n.created_at) > limite);
      if (nouvelles.length > 0) {
        setToasts((prev) => [...nouvelles, ...prev].slice(0, 3));
        nouvelles.forEach((n) =>
          setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== n.id)), DUREE_TOAST_MS),
        );
      }
    }
    derniere.current = Math.max(limite ?? 0, ...liste.map((n) => Date.parse(n.created_at)));
    setItems(liste);
    setTotal(reponse.total);
  }, []);

  useEffect(() => {
    actif.current = true;
    charger();

    const siVisible = () => {
      if (document.visibilityState === 'visible') charger();
    };
    const minuteur = setInterval(siVisible, INTERVALLE_MS);
    document.addEventListener('visibilitychange', siVisible);
    window.addEventListener(EVENEMENT_NOTIFICATIONS, charger);

    return () => {
      actif.current = false;
      clearInterval(minuteur);
      document.removeEventListener('visibilitychange', siVisible);
      window.removeEventListener(EVENEMENT_NOTIFICATIONS, charger);
    };
  }, [charger]);

  const basculer = () => {
    if (!ouvert) charger();
    setOuvert(!ouvert);
  };

  // Retrait immédiat, puis relecture : la notification revient si l'enregistrement a échoué
  const marquerLue = async (id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
    setTotal((t) => Math.max(0, t - 1));
    await marquerLueAction(id).catch(() => false);
    charger();
  };

  const toutMarquer = async () => {
    setItems([]);
    setTotal(0);
    await marquerToutesLuesAction().catch(() => false);
    charger();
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
          {total > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-shop-orange text-white text-[9px] font-bold flex items-center justify-center">
              {total > 99 ? '99+' : total}
            </span>
          )}
        </button>

        {ouvert && (
          <div
            data-testid="notif-list"
            className="fixed inset-x-4 top-16 sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 mt-2 sm:w-80 max-h-96 overflow-y-auto bg-background border border-border rounded-xl shadow-2xl z-50"
          >
            <div className="sticky top-0 flex items-center justify-between gap-2 p-3 bg-background border-b border-border">
              <span className="text-xs font-bold text-foreground">Non lues ({total})</span>
              {total > 0 && (
                <button
                  type="button"
                  onClick={toutMarquer}
                  className="text-[11px] font-semibold text-shop-orange hover:underline"
                >
                  Tout marquer comme lu
                </button>
              )}
            </div>
            {items.length === 0 && (
              <p className="p-4 text-xs text-muted-foreground">Aucune nouvelle notification.</p>
            )}
            {items.map((n) => {
              const Icone = iconeNotification(n.type);
              const contenu = (
                <div className="p-3 flex items-start gap-2">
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
              return (
                <div key={n.id} className="flex items-center border-b border-border/60">
                  {n.lien ? (
                    <Link
                      href={n.lien}
                      onClick={() => {
                        setOuvert(false);
                        marquerLue(n.id);
                      }}
                      className="flex-1 min-w-0 hover:bg-muted/50"
                    >
                      {contenu}
                    </Link>
                  ) : (
                    <div className="flex-1 min-w-0">{contenu}</div>
                  )}
                  <button
                    type="button"
                    onClick={() => marquerLue(n.id)}
                    aria-label={`Marquer comme lue : ${n.titre}`}
                    title="Marquer comme lue"
                    className="p-2 mr-1 shrink-0 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
            <Link
              href="/admin/notifications"
              onClick={() => setOuvert(false)}
              className="block p-3 text-center text-xs font-semibold text-shop-orange hover:underline"
            >
              Voir l’historique
            </Link>
          </div>
        )}
      </div>

      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2">
        {toasts.map((t) => {
          const Icone = iconeNotification(t.type);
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