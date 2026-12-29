import { describe, it, expect } from 'vitest';
import { calculerDetail } from '@/lib-web/calcul-detail';

const reglages = {
  frais_livraison: 400,
  seuil_livraison_gratuite: 20000,
  paliers: [
    { montant: 50001, pourcentage: 20 },
    { montant: 15000, pourcentage: 5 },
    { montant: 20001, pourcentage: 10 },
  ],
};

describe('calculerDetail', () => {
  it.each([
    // sous-total, remise %, livraison offerte, total
    [14999, 0, false, 15399],
    [15000, 5, false, 14650],
    [20000, 5, false, 19400],
    [20001, 10, true, 18000.9],
    [50000, 10, true, 45000],
    [50001, 20, true, 40000.8],
  ])('%d DA : remise %d %%, livraison offerte %s', (sousTotal, pct, offerte, total) => {
    const c = calculerDetail(sousTotal, reglages);
    expect([c.pourcentage, c.livraisonOfferte, c.total]).toEqual([pct, offerte, total]);
  });

  it('panier vide : ni frais ni livraison offerte', () => {
    expect(calculerDetail(0, reglages)).toMatchObject({ frais: 0, livraisonOfferte: false, total: 0 });
  });

  it('ne cumule pas : la remise la plus forte s’applique', () => {
    expect(calculerDetail(16000, reglages, 15)).toMatchObject({ pourcentage: 15, codeApplique: true });
    expect(calculerDetail(60000, reglages, 15)).toMatchObject({ pourcentage: 20, codeApplique: false });
    expect(calculerDetail(30000, reglages, 10)).toMatchObject({ pourcentage: 10, codeApplique: false });
  });

  it('palier à 0 % : aucune remise dans cette tranche', () => {
    const paliers = [{ montant: 15000, pourcentage: 5 }, { montant: 20001, pourcentage: 0 }];
    expect(calculerDetail(30000, { ...reglages, paliers }).remise).toBe(0);
  });
});
