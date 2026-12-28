import { requireRole } from '@/actions/helper';
import {
  CHAMPS_MODIFIABLES_GROS,
  LIBELLE_STATUT_MODIFICATION_GROS,
  STATUTS_CLOS_MODIFICATION_GROS,
  type ChampModifiableGros,
  type StatutModificationGros,
} from '@repo/database';
import { DecisionModificationGros } from '@/components/molecules/DecisionModificationGros';

type Profil = { prenom: string | null; nom: string | null; email: string | null; telephone: string | null };

type Demande = {
  id: string;
  profile_id: string;
  statut: StatutModificationGros;
  nouvelles_valeurs: Partial<Record<ChampModifiableGros, string>>;
  code_expire_at: string | null;
  echeance_documents: string | null;
  tentatives_code: number;
  motif_refus: string | null;
  created_at: string;
  updated_at: string;
  profiles: Profil | Profil[] | null;
};

type Identifiants = Record<ChampModifiableGros, string> & { profile_id: string };

const date = (d: string) => new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });

export default async function ModificationsGrosPage() {
  const auth = await requireRole(['admin']);

  // Colonnes listées : code_hash n'est lisible par personne côté client
  const { data, error } = await auth.supabase
    .from('demandes_modification_gros')
    .select(
      `id, profile_id, statut, nouvelles_valeurs, code_expire_at, echeance_documents, tentatives_code, motif_refus, created_at, updated_at,
       profiles:profile_id (prenom, nom, email, telephone)`,
    )
    .order('created_at', { ascending: false });

  if (error) return <p className="text-xs text-destructive">Erreur : {error.message}</p>;

  const demandes = (data ?? []) as unknown as Demande[];

  const { data: idents } = await auth.supabase
    .from('identifiants_gros')
    .select('profile_id, raison_sociale, adresse, wilaya, activite, num_rc, rib')
    .in('profile_id', [...new Set(demandes.map((d) => d.profile_id))]);
  const actuels = new Map(((idents ?? []) as Identifiants[]).map((i) => [i.profile_id, i]));

  const enCours = demandes.filter((d) => !STATUTS_CLOS_MODIFICATION_GROS.includes(d.statut));
  const cloturees = demandes.filter((d) => STATUTS_CLOS_MODIFICATION_GROS.includes(d.statut));

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-xl font-bold text-foreground">Modifications des coordonnées grossistes</h1>

      <section className="flex flex-col gap-4">
        <h2 className="text-sm font-bold text-foreground">À traiter ({enCours.length})</h2>
        {enCours.length === 0 && <p className="text-xs text-muted-foreground">Aucune demande en cours.</p>}
        {enCours.map((d) => {
          const profil = Array.isArray(d.profiles) ? d.profiles[0] : d.profiles;
          const actuel = actuels.get(d.profile_id);
          return (
            <article
              key={d.id}
              data-testid="modification-gros"
              className="border border-border rounded-2xl bg-card p-5 flex flex-col gap-3 text-xs"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="font-semibold text-foreground">{actuel?.raison_sociale ?? 'Entreprise inconnue'}</span>
                <span className="px-2 py-1 rounded-full bg-muted font-semibold">
                  {LIBELLE_STATUT_MODIFICATION_GROS[d.statut]}
                </span>
              </div>
              <p className="text-muted-foreground">
                {profil?.prenom} {profil?.nom} · {profil?.email}
                {profil?.telephone ? ` · ${profil.telephone}` : ''} · demandée le {date(d.created_at)}
              </p>

              <div className="overflow-x-auto"><table className="w-full min-w-[22rem] text-left">
                <thead>
                  <tr className="text-muted-foreground border-b border-border">
                    <th className="py-1 font-semibold">Champ</th>
                    <th className="py-1 font-semibold">Actuel</th>
                    <th className="py-1 font-semibold">Demandé</th>
                  </tr>
                </thead>
                <tbody>
                  {CHAMPS_MODIFIABLES_GROS.filter(({ nom }) => d.nouvelles_valeurs[nom] !== undefined).map(
                    ({ nom, label }) => (
                      <tr key={nom} className="border-b border-border/40 last:border-0">
                        <td className="py-1 text-muted-foreground">{label}</td>
                        <td className="py-1 break-all">{actuel?.[nom] ?? '—'}</td>
                        <td className="py-1 font-semibold text-foreground break-all">{d.nouvelles_valeurs[nom]}</td>
                      </tr>
                    ),
                  )}
                </tbody>
              </table></div>

              {['envoyee', 'recue', 'documents_demandes'].includes(d.statut) && d.echeance_documents && (
                <p className={new Date(d.echeance_documents) < new Date() ? 'text-destructive' : 'text-muted-foreground'}>
                  Justificatifs attendus avant le {date(d.echeance_documents)}
                </p>
              )}
              {d.statut === 'code_envoye' && d.code_expire_at && (
                <p className="text-muted-foreground">
                  Code valable jusqu’au {date(d.code_expire_at)} · {d.tentatives_code}/5 tentative(s) échouée(s)
                </p>
              )}
              {d.statut === 'documents_verifies' && d.tentatives_code >= 5 && (
                <p className="p-2 rounded-lg bg-amber-500/10 text-amber-700">
                  Code invalidé après 5 tentatives échouées : générez un nouveau code.
                </p>
              )}

              <DecisionModificationGros id={d.id} statut={d.statut} />
            </article>
          );
        })}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-bold text-foreground">Clôturées</h2>
        {cloturees.length === 0 && <p className="text-xs text-muted-foreground">Aucune demande clôturée.</p>}
        {cloturees.map((d) => (
          <div key={d.id} className="flex flex-col gap-1 border border-border rounded-xl p-3 text-xs">
            <div className="flex items-center justify-between">
              <span>
                {actuels.get(d.profile_id)?.raison_sociale ?? '—'} · {date(d.created_at)}
              </span>
              <span className="text-muted-foreground">{LIBELLE_STATUT_MODIFICATION_GROS[d.statut]}</span>
            </div>
            {d.motif_refus && <span className="text-muted-foreground">Motif : {d.motif_refus}</span>}
          </div>
        ))}
      </section>
    </div>
  );
}
