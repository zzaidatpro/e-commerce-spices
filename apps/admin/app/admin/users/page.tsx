import Link from 'next/link';
import { requireRole } from '@/actions/helper';
import { getAdminClient } from '@/lib-admin/supabase/admin';
import { StaffActions, type CompteStaff } from '@/components/molecules/StaffActions';

const STATUT_STYLE: Record<string, string> = {
  approved: 'bg-green-500/10 text-green-600 border border-green-500/20',
  blocked: 'bg-red-500/10 text-red-600 border border-red-500/20',
  pending: 'bg-amber-500/10 text-amber-600 border border-amber-500/20',
};

const STATUT_LABEL: Record<string, string> = {
  approved: 'Actif',
  blocked: 'Bloqué',
  pending: 'En attente',
};

const FILTRES = [
  { valeur: '', libelle: 'Tous' },
  { valeur: 'manager', libelle: 'Managers' },
  { valeur: 'livreur', libelle: 'Livreurs' },
] as const;

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; role?: string }>;
}) {
  await requireRole(['admin']);
  const { q, role } = await searchParams;

  const roles = role === 'manager' || role === 'livreur' ? [role] : ['manager', 'livreur'];

  // Accès admin vérifié ci-dessus ; le client service évite toute dépendance aux policies RLS
  const { data, error } = await getAdminClient()
    .from('profiles')
    .select('id, nom, prenom, email, telephone, role, status, code_livreur, created_at')
    .in('role', roles)
    .order('role', { ascending: true })
    .order('nom', { ascending: true });

  if (error) {
    return <p className="text-xs text-destructive">Erreur de chargement : {error.message}</p>;
  }

  const recherche = (q ?? '').trim().toLowerCase();
  const comptes = (data ?? []).filter((c) =>
    !recherche
      ? true
      : [c.nom, c.prenom, c.email, c.telephone, c.code_livreur]
          .filter((v): v is string => Boolean(v))
          .some((v) => v.toLowerCase().includes(recherche))
  );

  const lienFiltre = (r: string) => {
    const params = new URLSearchParams();
    if (r) params.set('role', r);
    if (q) params.set('q', q);
    const s = params.toString();
    return s ? `/admin/users?${s}` : '/admin/users';
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-foreground">Utilisateurs</h1>
          <p className="text-xs text-muted-foreground">
            {comptes.length} compte(s) manager / livreur ·{' '}
            <Link href="/admin/managers" className="text-shop-orange hover:underline">
              Créer un compte
            </Link>
          </p>
        </div>

        <form method="GET" className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {role && <input type="hidden" name="role" value={role} />}
          <input
            name="q"
            defaultValue={q ?? ''}
            placeholder="Nom, e-mail, téléphone, code..."
            className="px-3 py-2 border border-border rounded-xl bg-background text-xs w-full sm:w-64 min-w-0"
          />
          <button type="submit" className="px-3 py-2 bg-shop-orange text-white text-xs font-bold rounded-xl">
            Rechercher
          </button>
          {q && (
            <Link href={lienFiltre(role ?? '')} className="text-xs text-muted-foreground hover:underline">
              Effacer
            </Link>
          )}
        </form>
      </div>

      <div className="flex gap-2">
        {FILTRES.map((f) => {
          const actif = (role ?? '') === f.valeur;
          return (
            <Link
              key={f.valeur}
              href={lienFiltre(f.valeur)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                actif ? 'bg-shop-orange text-white' : 'bg-muted text-muted-foreground hover:text-foreground'
              }`}
            >
              {f.libelle}
            </Link>
          );
        })}
      </div>

      <div className="border border-border rounded-2xl bg-card overflow-x-auto">
        <table className="w-full min-w-[48rem] text-left text-xs">
          <thead>
            <tr className="border-b border-border bg-muted/50 text-muted-foreground font-semibold">
              <th className="p-4">Nom</th>
              <th className="p-4">Contact</th>
              <th className="p-4">Rôle</th>
              <th className="p-4">Code livreur</th>
              <th className="p-4">Statut</th>
              <th className="p-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {comptes.length > 0 ? (
              comptes.map((c) => (
                <tr key={c.id} className="hover:bg-muted/30 align-top">
                  <td className="p-4 font-semibold text-foreground">
                    {`${c.prenom ?? ''} ${c.nom ?? ''}`.trim() || 'Sans nom'}
                  </td>
                  <td className="p-4">
                    <div className="text-muted-foreground">{c.email ?? '—'}</div>
                    {c.telephone && (
                      <a href={`tel:${c.telephone}`} className="text-shop-orange hover:underline">
                        {c.telephone}
                      </a>
                    )}
                  </td>
                  <td className="p-4 capitalize">{c.role}</td>
                  <td className="p-4 font-mono">{c.role === 'livreur' ? c.code_livreur ?? '—' : '—'}</td>
                  <td className="p-4">
                    <span className={`px-2 py-1 rounded-full text-[10px] font-bold ${STATUT_STYLE[c.status] ?? ''}`}>
                      {STATUT_LABEL[c.status] ?? c.status}
                    </span>
                  </td>
                  <td className="p-4 text-right">
                    <StaffActions compte={c as CompteStaff} />
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={6} className="p-8 text-center text-muted-foreground">
                  Aucun compte trouvé.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
