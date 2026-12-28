import { test } from '@playwright/test';
import { loginWeb } from '../helpers';
import { LARGEURS, attendreSansDebordement } from '../responsive-helpers';

const PUBLIQUES = [
  '/', '/about', '/contact', '/faq', '/histoire', '/origines', '/products', '/recette',
  '/shipping', '/signature', '/cart', '/espace-professionnel',
];
const CLIENT = ['/dashboard', '/orders', '/wishlist', '/checkout'];

for (const largeur of LARGEURS) {
  test(`visiteur : pas de débordement horizontal à ${largeur}px`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 800 });
    for (const route of PUBLIQUES) {
      await page.goto(route);
      await page.waitForLoadState('networkidle');
      await attendreSansDebordement(page, route);
    }
  });

  test(`client : pas de débordement horizontal à ${largeur}px`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 800 });
    await loginWeb(page, 'client');
    for (const route of CLIENT) {
      await page.goto(route);
      await page.waitForLoadState('networkidle');
      await attendreSansDebordement(page, route);
    }
  });

  test(`livreur : pas de débordement horizontal à ${largeur}px`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 800 });
    await loginWeb(page, 'livreur');
    await page.goto('/livraisons');
    await page.waitForLoadState('networkidle');
    await attendreSansDebordement(page, '/livraisons');
  });
}
