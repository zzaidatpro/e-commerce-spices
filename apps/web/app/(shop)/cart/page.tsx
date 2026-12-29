import CartClient from './CartClient';
import { chargerReglagesPanier } from '@/lib-web/reglages-panier';

export default async function CartPage() {
  const { tarif, reglages } = await chargerReglagesPanier();
  return <CartClient tarif={tarif} reglages={reglages} />;
}
