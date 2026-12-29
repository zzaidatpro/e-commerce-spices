import { test, expect } from '@playwright/test';
import { WEB, clientAdmin, loginAdmin } from '../helpers';

const CLES = [
  'frais_livraison', 'seuil_livraison_gratuite', 'bandeau_information',
  ...[1, 2, 3].flatMap((n) => [`promo_palier${n}_montant`, `promo_palier${n}_pourcentage`]),
];
let avant: { cle: string; valeur: unknown }[] = [];

test.beforeAll(async () => {
  const { data, error } = await clientAdmin().from('parametres_site').select('cle, valeur').in('cle', CLES);
  if (error) throw error;
  avant = data;
});

test.afterAll(async () => {
  for (const p of avant) await clientAdmin().from('parametres_site').update({ valeur: p.valeur }).eq('cle', p.cle);
});

test('admin : les réglages enregistrés s’appliquent au panier détail', async ({ page }, info) => {
  await loginAdmin(page, 'admin');
  await page.goto('/admin/settings');

  const livraison = page.getByRole('form', { name: 'Livraison' });
  await livraison.getByLabel(/^Frais de livraison/).fill('650');
  await livraison.getByLabel(/^Livraison offerte au-dessus de/).fill('20000');
  await livraison.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(livraison.getByRole('status')).toHaveText('Enregistré.');

  const promos = page.getByRole('form', { name: 'Promotions' });
  await promos.getByLabel(/^Palier 1 : à partir de/).fill('30000');
  await promos.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(promos.getByRole('status')).toContainText('croissants');

  for (const [n, montant, pct] of [[1, '15000', '7'], [2, '20001', '10'], [3, '50001', '20']] as const) {
    await promos.getByLabel(new RegExp(`^Palier ${n} : à partir de`)).fill(montant);
    await promos.getByLabel(new RegExp(`^Palier ${n} : remise`)).fill(pct);
  }
  await promos.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(promos.getByRole('status')).toHaveText('Enregistré.');

  const boutique = page.getByRole('form', { name: 'Boutique' });
  await boutique.getByLabel('Bandeau d’information').fill('Livraison suspendue vendredi');
  await boutique.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(boutique.getByRole('status')).toHaveText('Enregistré.');
  await page.screenshot({ path: info.outputPath('parametres.png'), fullPage: true });

  // Site, visiteur détail : 2 × 10 000 puis 3 × 10 000 DA
  await page.goto(WEB);
  await expect(page.getByText('Livraison suspendue vendredi')).toBeVisible();
  await page.evaluate(() =>
    localStorage.setItem('tej-patta-cart-storage', JSON.stringify({
      state: { cart: [{ id: 'p1', name: 'Safran', slug: 'safran', price: 10000, weight: '100 g', quantity: 2 }] },
      version: 0,
    })),
  );
  await page.goto(`${WEB}/cart`);
  await expect(page.getByTestId('ligne-livraison')).toContainText('650.00 Da');
  await expect(page.getByTestId('ligne-remise')).toContainText('Remise 7 %');
  await expect(page.getByTestId('total-detail')).toHaveText('19250.00 Da');
  await expect(page.getByText(/Offerte/)).toHaveCount(0);

  await page.getByRole('button', { name: 'Augmenter' }).click();
  await expect(page.getByTestId('ligne-livraison')).toContainText('Offerte');
  await expect(page.getByTestId('ligne-remise')).toContainText('Remise 10 %');
  await expect(page.getByTestId('total-detail')).toHaveText('27000.00 Da');
  await page.screenshot({ path: info.outputPath('panier.png'), fullPage: true });

  await page.getByRole('button', { name: 'Diminuer' }).click();
  await expect(page.getByText(/Offerte/)).toHaveCount(0);
});

test('manager : page des paramètres interdite', async ({ page }) => {
  await loginAdmin(page, 'manager');
  await page.goto('/admin/settings');
  await expect(page).toHaveURL(/unauthorized/);
});
