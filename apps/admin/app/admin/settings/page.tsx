import { requireRole } from '@/actions/helper';
import { SECTIONS, type ValeurParametre } from '@/lib-admin/parametres';
import { ParametresForm } from '@/components/molecules/ParametresForm';

export default async function SettingsPage() {
  const auth = await requireRole(['admin']);

  const { data, error } = await auth.supabase.from('parametres_site').select('cle, valeur');
  if (error) {
    return <p className="text-xs text-destructive">Erreur de chargement : {error.message}</p>;
  }

  const valeurs = Object.fromEntries(
    ((data ?? []) as { cle: string; valeur: ValeurParametre }[]).map((p) => [p.cle, p.valeur]),
  );

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-bold text-foreground">Paramètres</h1>
        <p className="text-xs text-muted-foreground">
          Les changements s&apos;appliquent aux nouvelles commandes. Celles déjà passées ne sont pas modifiées.
        </p>
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        {SECTIONS.map((section) => (
          <ParametresForm key={section.id} section={section} valeurs={valeurs} />
        ))}
      </div>
    </div>
  );
}
