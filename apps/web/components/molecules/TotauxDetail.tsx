import type { calculerDetail } from '@/lib-web/calcul-detail';

// Lignes de total d'un client détail, communes au panier et au checkout
export function TotauxDetail({
  calcul,
  libelleSousTotal,
  libelleTotal,
}: {
  calcul: ReturnType<typeof calculerDetail>;
  libelleSousTotal: string;
  libelleTotal: string;
}) {
  return (
    <div className="flex flex-col gap-2.5 text-xs sm:text-sm">
      <div className="flex items-center justify-between text-muted-foreground">
        <span>{libelleSousTotal}</span>
        <span className="font-semibold text-foreground">{calcul.sousTotal.toFixed(2)} Da</span>
      </div>
      {calcul.remise > 0 && (
        <div data-testid="ligne-remise" className="flex items-center justify-between text-green-600">
          <span>
            Remise {calcul.pourcentage.toLocaleString('fr-FR')} %{calcul.codeApplique && ' (code)'}
          </span>
          <span className="font-semibold">- {calcul.remise.toFixed(2)} Da</span>
        </div>
      )}
      <div data-testid="ligne-livraison" className="flex items-center justify-between text-muted-foreground">
        <span>Frais de livraison</span>
        <span className="font-semibold text-foreground">
          {calcul.livraisonOfferte ? (
            <span className="text-green-600 font-bold">Offerte</span>
          ) : (
            `${calcul.frais.toFixed(2)} Da`
          )}
        </span>
      </div>
      <div className="border-t border-border pt-3 mt-1 flex items-center justify-between">
        <span className="text-sm sm:text-base font-bold text-foreground">{libelleTotal}</span>
        <span data-testid="total-detail" className="text-lg sm:text-xl font-extrabold text-shop-orange">
          {calcul.total.toFixed(2)} Da
        </span>
      </div>
    </div>
  );
}
