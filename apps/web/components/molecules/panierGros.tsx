'use client';

import { calculerPanier, type LignePanier } from '@/lib-web/calcul-panier';

export type TarifPanier = {
  canal: 'detail' | 'gros';
  tva_taux: number | null;
  minimum_gros_ht: number | null;
};

const dinar = (n: number) => `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} DA`;

export function PanierGros({ lignes, tarif }: { lignes: LignePanier[]; tarif: TarifPanier }) {
  const estGros = tarif.canal === 'gros';
  const minimum = tarif.minimum_gros_ht ?? 0;
  const calc = calculerPanier(lignes, tarif.tva_taux ?? 19);
  const sousMinimum = estGros && calc.sousTotalHt < minimum;

  return (
    <div className="flex flex-col gap-2 text-sm">
      {estGros ? (
        <>
          <div className="flex justify-between">
            <span>Sous-total HT</span>
            <span>{dinar(calc.sousTotalHt)}</span>
          </div>
          <div className="flex justify-between">
            <span>TVA {calc.tauxTva} %</span>
            <span>{dinar(calc.tva)}</span>
          </div>
          <div className="flex justify-between font-bold">
            <span>Total TTC</span>
            <span>{dinar(calc.ttc)}</span>
          </div>
          {sousMinimum && (
            <p className="text-xs text-destructive">
              Minimum de commande : {dinar(minimum)} HT. Il vous manque {dinar(minimum - calc.sousTotalHt)} HT.
            </p>
          )}
        </>
      ) : (
        <div className="flex justify-between font-bold">
          <span>Total</span>
          <span>{dinar(calc.sousTotalHt)}</span>
        </div>
      )}
    </div>
  );
}