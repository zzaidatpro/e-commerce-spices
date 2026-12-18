import { createClient } from '@repo/database/server';
import { FormulaireDemandePro } from '@/components/molecules/FormulaireDemandePro';

type Reglages = {
  tva_taux: number;
  minimum_gros_ht: number;
  delai_documents_jours: number;
};

export default async function EspaceProfessionnelPage() {
  const supabase = await createClient();

  const [{ data: reglagesBruts }, { data: session }] = await Promise.all([
    supabase.rpc('reglages_pro'),
    supabase.auth.getUser(),
  ]);
  const reglages = reglagesBruts as Reglages;

  return (
    <main className="max-w-2xl mx-auto px-4 py-12 flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold text-foreground">Espace professionnel B2B</h1>
        <p className="text-sm text-muted-foreground">
          Réservé aux grossistes et restaurateurs. Les ventes gros sont proposées à partir de{' '}
          <span className="font-semibold text-foreground">
            {reglages.minimum_gros_ht.toLocaleString('fr-FR')} DA HT
          </span>{' '}
          de commande.
        </p>
        <p className="text-xs text-muted-foreground">
          Après envoi du formulaire, remettez vos documents à la direction dans un délai de{' '}
          {reglages.delai_documents_jours} jours.
        </p>
      </header>

      {session.user ? (
        <p className="p-4 rounded-xl border border-border text-sm text-muted-foreground">
          Vous êtes connecté. Déconnectez-vous pour créer un compte professionnel.
        </p>
      ) : (
        <FormulaireDemandePro />
      )}
    </main>
  );
}