import { createClient } from '@repo/database/server';
import { FormulaireNouveauMotDePasse } from './FormulaireNouveauMotDePasse';

// La session ouverte par /api/auth/callback (ou /api/auth/confirm) est lue côté serveur :
// le cookie httpOnly n'est pas accessible au navigateur.
export default async function UpdatePasswordPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  return <FormulaireNouveauMotDePasse sessionValide={!!user} />;
}
