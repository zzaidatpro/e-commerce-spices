import { createClient } from '@repo/database/server';

export type RoleSite = 'client' | 'livreur' | null;
export type TarifSite = 'detail' | 'gros';

// Session vue par le site, lue côté serveur (cookie httpOnly) et transmise au navigateur
export type SessionSite = { role: RoleSite; email: string | null; tarif: TarifSite };

export async function getRoleSite(): Promise<{ role: RoleSite; email: string | null }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { role: null, email: null };

  const { data } = await supabase
    .from('profiles')
    .select('role, status')
    .eq('id', user.id)
    .maybeSingle();

  if (!data || data.status !== 'approved') return { role: null, email: user.email ?? null };
  if (data.role === 'client' || data.role === 'livreur') {
    return { role: data.role, email: user.email ?? null };
  }
  // Admin et manager : pas d'espace sur le site
  return { role: null, email: user.email ?? null };
}

// Rôle + e-mail + tarif : remplace les lectures de session faites dans le navigateur
export async function getSessionSite(): Promise<SessionSite> {
  const [{ role, email }, tarif] = await Promise.all([getRoleSite(), getTarifSite()]);
  return { role, email, tarif };
}

// Même règle que l'ancien useTarif : la fonction SQL mon_type_tarif décide (anon compris)
async function getTarifSite(): Promise<TarifSite> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('mon_type_tarif');
  return !error && data === 'gros' ? 'gros' : 'detail';
}
