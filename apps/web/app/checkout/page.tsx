import CheckoutClient from './CheckoutClient';
import { chargerReglagesPanier } from '@/lib-web/reglages-panier';

export default async function CheckoutPage() {
  const { reglages } = await chargerReglagesPanier();
  return <CheckoutClient reglages={reglages} />;
}
