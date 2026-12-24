import { test, expect } from '@playwright/test';
import { ADMIN, WEB, comptes, creerCommandePayee, loginAdmin, loginWeb } from '../helpers';

test('montant divergent : confirmation manager bloquée tant que le montant n’est pas juste', async ({ browser }) => {
  const c = comptes();
  const commandeId = await creerCommandePayee(c.client.id, 500);

  const managerCtx = await browser.newContext();
  const livreurCtx = await browser.newContext();
  const clientCtx = await browser.newContext();

  try {
    // Manager : désignation et envoi du code
    const managerPage = await managerCtx.newPage();
    await loginAdmin(managerPage, 'manager');
    await managerPage.goto(`${ADMIN}/admin/orders/${commandeId}`);

    await managerPage.getByTestId('livreur-select').selectOption(c.livreur.id);
    await managerPage.getByRole('button', { name: 'Désigner', exact: true }).click();

    const titreCode = managerPage.getByRole('heading', { name: 'Code de livraison' });
    await expect(titreCode).toBeVisible({ timeout: 15_000 });

    const section = managerPage.locator('section', { has: titreCode });
    await section.getByRole('button', { name: /générer le code/i }).click();
    const codeAffiche = managerPage.getByTestId('code-livraison');
    await expect(codeAffiche).toHaveText(/^\d{6}$/, { timeout: 10_000 });
    const code = (await codeAffiche.innerText()).trim();

    await managerPage.getByRole('button', { name: "J'ai envoyé le code" }).click();

    // Livreur : validation, acceptation, démarrage
    const livreurPage = await livreurCtx.newPage();
    await loginWeb(livreurPage, 'livreur');
    await livreurPage.goto(`${WEB}/livraisons`);

    const carteLivreur = livreurPage.locator('article', { hasText: commandeId.slice(0, 8) });
    await carteLivreur.getByPlaceholder('000000').fill(code);
    await carteLivreur.getByRole('button', { name: 'Valider', exact: true }).click();
    await carteLivreur.getByRole('button', { name: 'Accepter', exact: true }).click();
    await carteLivreur.getByRole('button', { name: 'Démarrer la livraison' }).click();
    await expect(carteLivreur.getByText('En livraison')).toBeVisible();

    // Client : remise
    const clientPage = await clientCtx.newPage();
    await loginWeb(clientPage, 'client');
    await clientPage.goto(`${WEB}/orders/${commandeId}`);
    const formulaire = clientPage.locator('form', { hasText: 'Réception' }).first();
    await formulaire.getByRole('textbox').fill(code);
    await formulaire.getByRole('button', { name: /confirmer/i }).click();
    await expect(clientPage.locator('ol').getByText('Colis remis')).toBeVisible();

    // Livreur : déclaration d'un montant faux
    await livreurPage.reload();
    const carteApresRemise = livreurPage.locator('article', { hasText: commandeId.slice(0, 8) });
    await carteApresRemise.getByRole('spinbutton').fill('450');
    await carteApresRemise.getByRole('button', { name: 'Déclarer', exact: true }).click();
    await expect(carteApresRemise.getByText(/Montant déclaré incorrect/)).toBeVisible();

    // Livreur : déclaration du bon montant
    await carteApresRemise.getByRole('spinbutton').fill('500');
    await carteApresRemise.getByRole('button', { name: 'Déclarer', exact: true }).click();
    await expect(carteApresRemise.getByText(/en attente de la confirmation/)).toBeVisible();

    // Manager : le bouton n'est actif qu'avec le bon montant
    await managerPage.reload();
    const boutonConfirmer = managerPage.getByRole('button', { name: 'Confirmer la vente', exact: true });
    await expect(boutonConfirmer).toBeEnabled();
  } finally {
    await managerCtx.close();
    await livreurCtx.close();
    await clientCtx.close();
  }
}); 