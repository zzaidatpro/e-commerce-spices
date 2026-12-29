import { createClient } from '@repo/database/server';
import type { TarifPanier } from '@/components/molecules/panierGros';
import type { ReglagesDetail } from './calcul-detail';

// Tarif et réglages du panier. Valeurs de repli identiques à celles de create_order.
export async function chargerReglagesPanier(): Promise<{ tarif: TarifPanier; reglages: ReglagesDetail }> {
  const supabase = await createClient();
  const { data } = await supabase.rpc('panier_tarif');
  const d = data as (TarifPanier & Partial<ReglagesDetail>) | null;

  return {
    tarif: {
      canal: d?.canal ?? 'detail',
      tva_taux: d?.tva_taux ?? 19,
      minimum_gros_ht: d?.minimum_gros_ht ?? 0,
    },
    reglages: {
      frais_livraison: d?.frais_livraison ?? 400,
      seuil_livraison_gratuite: d?.seuil_livraison_gratuite ?? 20000,
      paliers: d?.paliers ?? [],
    },
  };
}
