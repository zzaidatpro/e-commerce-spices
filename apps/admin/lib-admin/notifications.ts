import { FilePen, MessageSquare, ShoppingBag, Tags, UserPlus, type LucideIcon } from 'lucide-react';

export const LIBELLES_NOTIFICATION: Record<string, string> = {
  commande: 'Commandes',
  nouveau_client: 'Nouveaux clients',
  message_client: 'Messages clients',
  message_interne: 'Messages internes',
  modification_gros: 'Modifications gros',
  modification_produit: 'Prix / stock',
};

const ICONES: Record<string, LucideIcon> = {
  commande: ShoppingBag,
  nouveau_client: UserPlus,
  modification_gros: FilePen,
  modification_produit: Tags,
};

export const iconeNotification = (type: string): LucideIcon => ICONES[type] ?? MessageSquare;

// Émis quand l'historique marque des notifications comme lues : la cloche se recharge
export const EVENEMENT_NOTIFICATIONS = 'notifications-lues';
