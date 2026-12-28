import { test, expect, type Page } from '@playwright/test';

const barre = (page: Page) => page.getByTestId('smart-footer');

// Page chargée et écouteurs de défilement branchés
async function ouvrir(page: Page, route: string) {
  await page.goto(route);
  await page.waitForLoadState('networkidle');
  await expect(barre(page)).toHaveAttribute('data-pret', 'true');
}

async function defilerVers(page: Page, y: number) {
  await page.evaluate((cible) => window.scrollTo({ top: cible, behavior: 'instant' }), y);
  // Laisser passer l'image d'animation et la transition
  await page.waitForTimeout(400);
}

for (const largeur of [360, 1280]) {
  test(`page longue à ${largeur}px : cachée en descendant, visible en remontant, retirée au footer`, async ({ page }) => {
    await page.setViewportSize({ width: largeur, height: 800 });
    await ouvrir(page, '/products');

    await expect(barre(page)).toHaveAttribute('data-visible', 'false');

    await defilerVers(page, 1500);
    await expect(barre(page)).toHaveAttribute('data-visible', 'false');

    await defilerVers(page, 1100);
    await expect(barre(page)).toHaveAttribute('data-visible', 'true');
    await expect(barre(page).getByRole('link', { name: /Panier/ })).toBeInViewport();
    await page.screenshot({ path: `test-results/smart-footer-${largeur}.png` });

    // Bas de page : le vrai footer est visible, la barre s'efface
    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
    await page.waitForTimeout(200);
    await page.evaluate(() => window.scrollBy({ top: -20, behavior: 'instant' }));
    await page.waitForTimeout(400);
    await expect(barre(page)).toHaveAttribute('data-visible', 'false');
  });
}

test('« Haut » ramène en haut de page et la barre disparaît', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await ouvrir(page, '/products');
  await defilerVers(page, 1500);
  await defilerVers(page, 1100);
  await barre(page).getByRole('button', { name: 'Retour en haut de la page' }).click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(5);
  await expect(barre(page)).toHaveAttribute('data-visible', 'false');
});

test('page courte : la barre ne s’affiche jamais', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1400 });
  await ouvrir(page, '/unauthorized');
  await defilerVers(page, 200);
  await defilerVers(page, 0);
  await expect(barre(page)).toHaveAttribute('data-visible', 'false');
});
