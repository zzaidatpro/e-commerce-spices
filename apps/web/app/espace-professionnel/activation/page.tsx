import { createClient } from '@repo/database/server';
import { FormulaireActivation } from './FormulaireActivation';

// Session côté serveur : le cookie httpOnly n'est pas accessible au navigateur
export default async function ActivationPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  return <FormulaireActivation sessionValide={!!user} />;
}
