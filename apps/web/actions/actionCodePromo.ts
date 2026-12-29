'use server';

import { createClient } from '@repo/database/server';

// Contrôle d'affichage : create_order revalide le code à la commande
export async function verifierCodePromoAction(
  brut: string,
): Promise<{ code: string; pourcentage: number } | { error: string }> {
  const code = String(brut).trim().toUpperCase();
  if (!code) return { error: 'Saisissez un code.' };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Connectez-vous pour utiliser un code de réduction.' };

  const { data, error } = await supabase
    .from('promo_codes')
    .select('pourcentage')
    .eq('code', code)
    .eq('profile_id', user.id)
    .is('used_at', null)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();

  if (error) return { error: 'Vérification du code impossible pour le moment.' };
  if (!data) return { error: 'Code promo invalide ou expiré.' };
  return { code, pourcentage: Number(data.pourcentage) };
}
