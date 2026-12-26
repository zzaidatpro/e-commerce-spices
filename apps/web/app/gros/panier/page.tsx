import { createClient } from '@repo/database/server';
import PanierGrosClient from './PanierGrosClient';
import type { TarifPanier } from '@/components/molecules/panierGros';

export default async function PanierGrosPage() {
  const supabase = await createClient();
  const { data } = await supabase.rpc('panier_tarif');

  const tarif: TarifPanier = (data as TarifPanier | null) ?? {
    canal: 'gros',
    tva_taux: 19,
    minimum_gros_ht: 150000,
  };

  return <PanierGrosClient tarif={tarif} />;
}