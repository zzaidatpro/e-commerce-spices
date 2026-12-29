'use server';

import { createClient } from '@repo/database/server';

export type DerniereAdresse = {
  adresse_complete: string;
  type_lieu: 'maison' | 'magasin' | 'depot';
  url_google_maps: string | null;
};

// Dernière adresse du client connecté, lue côté serveur (cookie httpOnly)
export async function lireDerniereAdresseAction(): Promise<DerniereAdresse | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from('adresses_livraison')
    .select('adresse_complete, type_lieu, url_google_maps')
    .eq('profile_id', user.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  return (data as DerniereAdresse | null) ?? null;
}
