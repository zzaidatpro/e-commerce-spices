import { test, expect } from '@playwright/test';
import {
  ADMIN,
  WEB,
  comptes,
  creerCommandePayee,
  creerLivreur,
  loginAdmin,
  loginWeb,
  loginWebAvec,
} from '../helpers';

test('refus puis réassignation : le premier livreur perd la livraison', async ({ browser }) => {
  const c = comptes();
  const commandeId = await creerCommandePayee(c.client.id, 500);
  const bis = await creerLivreur(`${Date.now()}`);
  const ref = commandeId.slice(0, 8);

  const managerCtx = await browser.newContext();
  const livreurCtx = await browser.newContext();
  const bisCtx = await browser.newContext();

  try {
    // 1. Manager : désignation du livreur A, code généré et envoyé
    const managerPage = await managerCtx.newPage();
    await loginAdmin(managerPage, 'manager');
    await managerPage.goto(`${ADMIN}/admin/orders/${commandeId}`);

    const titreCode = managerPage.getByRole('heading', { name: 'Code de livraison' });
    const section = managerPage.locator('section', { has: titreCode });

    await managerPage.getByTestId('livreur-select').selectOption(c.livreur.id);
    await managerPage.getByRole('button', { name: 'Désigner', exact: true }).click();
    await expect(titreCode).toBeVisible({ timeout: 15_000 });

    await section.getByRole('button', { name: /générer le code/i }).click();
    const code1 = (await managerPage.getByTestId('code-livraison').innerText()).trim();
    expect(code1).toMatch(/^\d{6}$/);
    await managerPage.getByRole('button', { name: "J'ai envoyé le code" }).click();

    // 2. Livreur A : valide le code, puis refuse avec motif
    const livreurPage = await livreurCtx.newPage();
    await loginWeb(livreurPage, 'livreur');
    await livreurPage.goto(`${WEB}/livraisons`);

    const carteA = livreurPage.locator('article', { hasText: ref });
    await carteA.getByPlaceholder('000000').fill(code1);
    await carteA.getByRole('button', { name: 'Valider', exact: true }).click();

    await carteA.getByRole('button', { name: 'Refuser', exact: true }).click();
    await carteA.getByPlaceholder('Motif du refus').fill('Indisponible ce jour');
    await carteA.getByRole('button', { name: 'Confirmer', exact: true }).click();
    // La confirmation s'affiche hors de la carte, qui quitte les livraisons en cours du livreur A
    const confirmation = livreurPage.getByTestId('confirmation-livraison');
    await expect(confirmation).toContainText(ref);
    await expect(confirmation).toContainText('Livraison refusée.');
    await expect(carteA).toHaveCount(0, { timeout: 15_000 });

    // 3. Manager : désignation du livreur de remplacement, nouveau code
    await managerPage.reload();
    await managerPage.getByTestId('livreur-select').selectOption(bis.id);
    await managerPage.getByRole('button', { name: 'Désigner', exact: true }).click();
    await expect(titreCode).toBeVisible({ timeout: 15_000 });

    await section.getByRole('button', { name: /générer le code/i }).click();
    const code2 = (await managerPage.getByTestId('code-livraison').innerText()).trim();
    expect(code2).toMatch(/^\d{6}$/);
    await managerPage.getByRole('button', { name: "J'ai envoyé le code" }).click();

    // 4. Livreur A : la livraison a disparu de son espace
    await livreurPage.reload();
    await expect(livreurPage.locator('article', { hasText: ref })).toHaveCount(0);

    // 5. Livreur de remplacement : valide le nouveau code, accepte
    const bisPage = await bisCtx.newPage();
    await loginWebAvec(bisPage, bis.email);
    await bisPage.goto(`${WEB}/livraisons`);

    const carteBis = bisPage.locator('article', { hasText: ref });
    await expect(carteBis).toBeVisible();
    await carteBis.getByPlaceholder('000000').fill(code2);
    await carteBis.getByRole('button', { name: 'Valider', exact: true }).click();
    await carteBis.getByRole('button', { name: 'Accepter', exact: true }).click();
    await expect(carteBis.getByRole('button', { name: 'Démarrer la livraison' })).toBeVisible();
  } finally {
    await managerCtx.close();
    await livreurCtx.close();
    await bisCtx.close();
  }
});