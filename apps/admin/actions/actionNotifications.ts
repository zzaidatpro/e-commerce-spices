'use server';

import { createClient } from '@repo/database/server';

export type Notif = {
  id: string;
  type: string;
  titre: string;
  corps: string | null;
  lien: string | null;
  created_at: string;
  lu_at: string | null;
};

// cookie httpOnly n'est jamais lue par le navigateur.
export async function lireNotificationsAction(): Promise<Notif[] | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from('notifications')
    .select('id, type, titre, corps, lien, created_at, lu_at')
    .eq('destinataire_id', user.id)
    .order('created_at', { ascending: false })
    .limit(20);

  return (data ?? []) as Notif[];
}

export async function marquerToutesLuesAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.rpc('marquer_toutes_notifications_lues');
}
