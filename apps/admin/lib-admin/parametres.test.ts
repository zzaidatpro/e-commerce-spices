import { describe, it, expect } from 'vitest';
import { validerSection } from './parametres';

const lire = (o: Record<string, string>) => (cle: string) => o[cle] ?? null;
const paliers = (m: string[], p = ['5', '10', '20']) =>
  Object.fromEntries(
    m.flatMap((v, i) => [[`promo_palier${i + 1}_montant`, v], [`promo_palier${i + 1}_pourcentage`, p[i]]]),
  );

describe('validerSection', () => {
  it('accepte des paliers croissants, avec espaces et virgule', () => {
    expect(validerSection('promotions', lire(paliers(['15 000', '20001', '50001'], ['2,5', '0', '20'])))).toEqual({
      valeurs: {
        promo_palier1_montant: 15000, promo_palier1_pourcentage: 2.5,
        promo_palier2_montant: 20001, promo_palier2_pourcentage: 0,
        promo_palier3_montant: 50001, promo_palier3_pourcentage: 20,
      },
    });
  });

  it.each([[['20000', '15000', '50000']], [['15000', '15000', '50000']]])('refuse des montants non croissants %j', (m) => {
    expect(validerSection('promotions', lire(paliers(m))).error).toContain('croissants');
  });

  it('refuse une remise hors de 0 à 100 % et un champ vide', () => {
    expect(validerSection('promotions', lire(paliers(['1', '2', '3'], ['5', '101', '20']))).error).toContain('maximum 100');
    expect(validerSection('promotions', lire(paliers(['1', '2', '3'], ['-1', '10', '20']))).error).toContain('minimum 0');
    expect(validerSection('promotions', lire(paliers(['', '2', '3']))).error).toContain('nombre attendu');
  });

  it('refuse un décimal pour un paramètre entier', () => {
    expect(validerSection('stock', lire({ seuil_alerte_stock: '1.5' })).error).toContain('entier');
  });

  it('case décochée : boutique fermée', () => {
    expect(validerSection('boutique', lire({}))).toEqual({
      valeurs: { boutique_ouverte: false, bandeau_information: '' },
    });
  });

  it('refuse une section inconnue', () => {
    expect(validerSection('autre', lire({})).error).toBe('Section inconnue.');
  });
});
