'use server';

import { revalidatePath } from 'next/cache';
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

export type NotifsNonLues = { items: Notif[]; total: number };

// Notifications non lues seulement ; l'historique complet est sur /admin/notifications.
// Lecture côté serveur : le cookie httpOnly n'est jamais lu par le navigateur.
export async function lireNotificationsAction(): Promise<NotifsNonLues | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, count, error } = await supabase
    .from('notifications')
    .select('id, type, titre, corps, lien, created_at, lu_at', { count: 'exact' })
    .eq('destinataire_id', user.id)
    .is('lu_at', null)
    .order('created_at', { ascending: false })
    .limit(20);
  if (error) throw new Error('Lecture des notifications impossible.');

  return { items: (data ?? []) as Notif[], total: count ?? 0 };
}

// Les deux fonctions SQL ne touchent que les notifications de l'utilisateur connecté
export async function marquerLueAction(id: string): Promise<boolean> {
  const supabase = await createClient();
  const { error } = await supabase.rpc('marquer_notification_lue', { p_id: id });
  if (error) return false;
  revalidatePath('/admin/notifications');
  return true;
}

export async function marquerToutesLuesAction(): Promise<boolean> {
  const supabase = await createClient();
  const { error } = await supabase.rpc('marquer_toutes_notifications_lues');
  if (error) return false;
  revalidatePath('/admin/notifications');
  return true;
}
