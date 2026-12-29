import Link from 'next/link';
import { requireRole } from '@/actions/helper';
import type { Notif } from '@/actions/actionNotifications';
import { MarquerLuesButton } from '@/components/molecules/MarquerLuesButton';
import { LIBELLES_NOTIFICATION, iconeNotification } from '@/lib-admin/notifications';

const PAR_PAGE = 25;
const ETATS = { toutes: 'Toutes', 'non-lues': 'Non lues', lues: 'Lues' } as const;
type Etat = keyof typeof ETATS;

const dateFr = (d: string) =>
  new Date(d).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Algiers' });

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ etat?: string; type?: string; page?: string }>;
}) {
  const params = await searchParams;
  const { supabase, user } = await requireRole(['admin', 'manager']);

  const etat: Etat = params.etat && Object.hasOwn(ETATS, params.etat) ? (params.etat as Etat) : 'toutes';
  const type = params.type && Object.hasOwn(LIBELLES_NOTIFICATION, params.type) ? params.type : null;

  const requete = (colonnes: string, head: boolean) => {
    let q = supabase
      .from('notifications')
      .select(colonnes, { count: 'exact', head })
      .eq('destinataire_id', user.id);
    if (etat === 'non-lues') q = q.is('lu_at', null);
    if (etat === 'lues') q = q.not('lu_at', 'is', null);
    if (type) q = q.eq('type', type);
    return q;
  };

  // Le total d'abord : une page au-delà de la fin serait refusée par l'API
  const { count, error: erreurTotal } = await requete('id', true);
  const total = count ?? 0;
  const nbPages = Math.max(1, Math.ceil(total / PAR_PAGE));
  const page = Math.min(Math.max(1, Math.trunc(Number(params.page)) || 1), nbPages);
  const debut = (page - 1) * PAR_PAGE;

  const { data, error } = await requete('id, type, titre, corps, lien, created_at, lu_at', false)
    .order('created_at', { ascending: false })
    .order('id')
    .range(debut, debut + PAR_PAGE - 1);

  if (erreurTotal || error) {
    return <p className="text-xs text-destructive">L’historique des notifications n’a pas pu être chargé.</p>;
  }
  const notifications = (data ?? []) as unknown as Notif[];

  const lien = (modif: { etat?: Etat; type?: string | null; page?: number }) => {
    const p = new URLSearchParams();
    const e = modif.etat ?? etat;
    const t = modif.type === undefined ? type : modif.type;
    if (e !== 'toutes') p.set('etat', e);
    if (t) p.set('type', t);
    if (modif.page && modif.page > 1) p.set('page', String(modif.page));
    const s = p.toString();
    return `/admin/notifications${s ? `?${s}` : ''}`;
  };
  const filtre = (actif: boolean) =>
    `px-3 py-1.5 rounded-lg border text-xs font-semibold ${
      actif ? 'border-shop-orange bg-shop-orange text-white' : 'border-border text-muted-foreground hover:text-foreground'
    }`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-foreground">Notifications</h1>
          <p className="text-xs text-muted-foreground">{total} notification(s)</p>
        </div>
        <MarquerLuesButton />
      </div>

      <div className="flex flex-col gap-2">
        <nav aria-label="Filtrer par état" className="flex flex-wrap gap-2">
          {(Object.keys(ETATS) as Etat[]).map((e) => (
            <Link key={e} href={lien({ etat: e })} aria-current={etat === e ? 'true' : undefined} className={filtre(etat === e)}>
              {ETATS[e]}
            </Link>
          ))}
        </nav>
        <nav aria-label="Filtrer par type" className="flex flex-wrap gap-2">
          <Link href={lien({ type: null })} aria-current={!type ? 'true' : undefined} className={filtre(!type)}>
            Tous les types
          </Link>
          {Object.entries(LIBELLES_NOTIFICATION).map(([valeur, libelle]) => (
            <Link key={valeur} href={lien({ type: valeur })} aria-current={type === valeur ? 'true' : undefined} className={filtre(type === valeur)}>
              {libelle}
            </Link>
          ))}
        </nav>
      </div>

      {notifications.length === 0 ? (
        <p className="p-6 text-xs text-muted-foreground border border-border rounded-2xl">Aucune notification.</p>
      ) : (
        <ul data-testid="historique-notifications" className="border border-border rounded-2xl divide-y divide-border overflow-hidden">
          {notifications.map((n) => {
            const Icone = iconeNotification(n.type);
            return (
              <li
                key={n.id}
                className={`p-4 flex flex-col sm:flex-row sm:items-center gap-3 ${n.lu_at ? '' : 'bg-shop-orange/5'}`}
              >
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <Icone className="w-4 h-4 mt-0.5 text-shop-orange shrink-0" />
                  <div className="flex flex-col gap-0.5 min-w-0">
                    {n.lien ? (
                      <Link href={n.lien} className="text-xs font-semibold text-foreground hover:underline">{n.titre}</Link>
                    ) : (
                      <span className="text-xs font-semibold text-foreground">{n.titre}</span>
                    )}
                    {n.corps && <span className="text-xs text-muted-foreground break-words">{n.corps}</span>}
                    <span className="text-[11px] text-muted-foreground">
                      {dateFr(n.created_at)}
                      {n.lu_at && ` · lue le ${dateFr(n.lu_at)}`}
                    </span>
                  </div>
                </div>
                {!n.lu_at && <MarquerLuesButton id={n.id} />}
              </li>
            );
          })}
        </ul>
      )}

      {nbPages > 1 && (
        <nav aria-label="Pagination" className="flex items-center justify-center gap-3 text-xs">
          {page > 1 && <Link href={lien({ page: page - 1 })} className={filtre(false)}>← Précédent</Link>}
          <span className="text-muted-foreground">Page {page} / {nbPages}</span>
          {page < nbPages && <Link href={lien({ page: page + 1 })} className={filtre(false)}>Suivant →</Link>}
        </nav>
      )}
    </div>
  );
}
