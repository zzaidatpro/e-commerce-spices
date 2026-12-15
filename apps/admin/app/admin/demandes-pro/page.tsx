import { requireRole } from '@/actions/helper';
import { DecisionDemande } from '@/components/molecules/DecisionDemande';

type Demande = {
  id: string;
  reference: string;
  raison_sociale: string;
  nom_contact: string;
  email: string;
  telephone: string;
  wilaya: string;
  activite: string;
  statut: string;
  anomalies: string | null;
  echeance_documents: string;
  created_at: string;
};

const LIBELLE: Record<string, string> = {
  soumise: 'En attente de documents',
  en_correction: 'Correction demandée',
  documents_recus: 'Documents reçus',
  approuvee: 'Approuvée',
  refusee: 'Refusée',
  expiree: 'Expirée',
};

export default async function DemandesProPage() {
  const auth = await requireRole(['admin']);

  const { data, error } = await auth.supabase
    .from('demandes_pro')
    .select('id, reference, raison_sociale, nom_contact, email, telephone, wilaya, activite, statut, anomalies, echeance_documents, created_at')
    .order('created_at', { ascending: false });

  if (error) return <p className="text-xs text-destructive">Erreur : {error.message}</p>;

  const demandes = (data ?? []) as Demande[];
  const enCours = demandes.filter((d) => ['soumise', 'en_correction', 'documents_recus'].includes(d.statut));
  const cloturees = demandes.filter((d) => !enCours.includes(d));

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-xl font-bold text-foreground">Demandes professionnelles</h1>

      <section className="flex flex-col gap-4">
        <h2 className="text-sm font-bold text-foreground">À traiter ({enCours.length})</h2>
        {enCours.length === 0 && <p className="text-xs text-muted-foreground">Aucune demande en cours.</p>}
        {enCours.map((d) => (
          <article key={d.id} className="border border-border rounded-2xl bg-card p-5 flex flex-col gap-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground">{d.raison_sociale}</span>
              <span className="font-mono text-muted-foreground">{d.reference}</span>
            </div>
            <p className="text-muted-foreground">
              {d.nom_contact} · {d.email} · {d.telephone} · {d.wilaya}
            </p>
            <p className="text-muted-foreground">Activité : {d.activite}</p>
            <p className="text-muted-foreground">
              Statut : {LIBELLE[d.statut]} · échéance {new Date(d.echeance_documents).toLocaleDateString('fr-FR')}
            </p>
            {d.anomalies && (
              <p className="p-2 rounded-lg bg-amber-500/10 text-amber-700">Anomalies signalées : {d.anomalies}</p>
            )}
            <DecisionDemande id={d.id} statut={d.statut} />
          </article>
        ))}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-bold text-foreground">Clôturées</h2>
        {cloturees.map((d) => (
          <div key={d.id} className="flex items-center justify-between border border-border rounded-xl p-3 text-xs">
            <span>{d.raison_sociale} · {d.reference}</span>
            <span className="text-muted-foreground">{LIBELLE[d.statut]}</span>
          </div>
        ))}
      </section>
    </div>
  );
}