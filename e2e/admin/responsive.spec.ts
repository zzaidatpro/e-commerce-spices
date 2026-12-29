import { test, expect } from '@playwright/test';
import { loginAdmin } from '../helpers';
import { LARGEURS, attendreSansDebordement } from '../responsive-helpers';

const PAGES_COMMUNES = [
  '/admin', '/admin/products', '/admin/products/new', '/admin/clients', '/admin/orders', '/admin/stock',
  '/admin/modifications-produits', '/admin/best-sellers', '/admin/favoris', '/admin/feedback', '/admin/livreurs',
  '/admin/notifications',
];
const PAGES_ADMIN = ['/admin/users', '/admin/managers', '/admin/demandes-pro', '/admin/modifications-gros', '/admin/settings'];

for (const role of ['admin', 'manager'] as const) {
  for (const largeur of LARGEURS) {
    test(`${role} : pas de débordement horizontal à ${largeur}px`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: 800 });
      await loginAdmin(page, role);
      const pages = role === 'admin' ? [...PAGES_COMMUNES, ...PAGES_ADMIN] : PAGES_COMMUNES;
      for (const route of pages) {
        await page.goto(route);
        await page.waitForLoadState('networkidle');
        await attendreSansDebordement(page, route);
      }
    });
  }
}

test('mobile : la sidebar s’ouvre en tiroir et se ferme après navigation', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await loginAdmin(page, 'admin');
  await page.goto('/admin');

  const lienStock = page.getByRole('link', { name: 'Stock', exact: true });
  await expect(lienStock).not.toBeInViewport();

  await page.getByRole('button', { name: 'Ouvrir le menu' }).click();
  await expect(lienStock).toBeInViewport();

  await lienStock.click();
  await expect(page).toHaveURL(/\/admin\/stock/);
  await expect(lienStock).not.toBeInViewport();
});

test('bureau : la sidebar reste visible sans bouton menu', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await loginAdmin(page, 'admin');
  await page.goto('/admin');
  await expect(page.getByRole('link', { name: 'Stock', exact: true })).toBeInViewport();
  await expect(page.getByRole('button', { name: 'Ouvrir le menu' })).toBeHidden();
});
