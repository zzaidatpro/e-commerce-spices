import { createClient } from '@repo/database/server';
import CartClient from './CartClient';
import type { TarifPanier } from '@/components/molecules/panierGros';

export default async function CartPage() {
  const supabase = await createClient();
  const { data } = await supabase.rpc('panier_tarif');

  const tarif: TarifPanier = (data as TarifPanier | null) ?? {
    canal: 'detail',
    tva_taux: 19,
    minimum_gros_ht: 0,
  };

  return <CartClient tarif={tarif} />;
}


