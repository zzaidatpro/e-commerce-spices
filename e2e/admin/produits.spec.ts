import { test, expect } from '@playwright/test';
import { ADMIN, loginAdmin, comptes, creerProduitAvecCommande } from '../helpers';

const URL_PRODUIT = /\/admin\/products\/[0-9a-f-]{36}$/;

test('manager : crée, modifie un produit, sans bouton Supprimer', async ({ page }) => {
  const nom = `Produit E2E ${Date.now()}`;

  await loginAdmin(page, 'manager');
  await page.goto(`${ADMIN}/admin/products/new`);

  await page.getByLabel(/^Nom/).fill(nom);
  await page.getByLabel(/^Prix unitaire/).fill('350');
  await page.getByRole('button', { name: 'Créer le produit', exact: true }).click();

  await expect(page).toHaveURL(URL_PRODUIT, { timeout: 15_000 });
  await expect(page.getByLabel(/^Nom/)).toHaveValue(nom);

  // Après création, le prix n'est plus éditable directement par le manager
  await expect(page.getByRole('textbox', { name: /^Prix unitaire/ })).toHaveCount(0);

  await page.getByLabel('Famille', { exact: true }).fill('Épices E2E');
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
  await expect(page.getByText('Produit enregistré.')).toBeVisible();

  // Le changement de prix passe par une demande à l'admin
  await page.getByLabel(/^Prix suggéré/).fill('420');
  await page.getByLabel(/^Motif/).fill('Hausse du prix fournisseur E2E');
  await page.getByRole('button', { name: 'Envoyer la demande à l’admin' }).click();
  await expect(page.getByText('En attente de l’admin')).toBeVisible();

  await page.reload();
  await expect(page.getByLabel('Famille', { exact: true })).toHaveValue('Épices E2E');
  await expect(page.getByText('350,00 DA · sur demande')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Supprimer', exact: true })).toHaveCount(0);
});

test('manager : refuse un slug déjà utilisé', async ({ page }) => {
  const nom = `Doublon E2E ${Date.now()}`;

  await loginAdmin(page, 'manager');

  for (const tentative of [1, 2]) {
    await page.goto(`${ADMIN}/admin/products/new`);
    await page.getByLabel(/^Nom/).fill(nom);
    await page.getByLabel(/^Prix unitaire/).fill('100');
    await page.getByRole('button', { name: 'Créer le produit', exact: true }).click();

    if (tentative === 1) {
      await expect(page).toHaveURL(URL_PRODUIT, { timeout: 15_000 });
    }
  }

  await expect(page.getByText('Ce slug existe déjà. Modifiez-le.')).toBeVisible();
});

test('admin : supprime un produit jamais commandé', async ({ page }) => {
  const nom = `Produit à supprimer ${Date.now()}`;

  await loginAdmin(page, 'admin');
  await page.goto(`${ADMIN}/admin/products/new`);

  await page.getByLabel(/^Nom/).fill(nom);
  await page.getByLabel(/^Prix unitaire/).fill('100');
  await page.getByRole('button', { name: 'Créer le produit', exact: true }).click();
  await expect(page).toHaveURL(URL_PRODUIT, { timeout: 15_000 });

  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Supprimer', exact: true }).click();

  await expect(page).toHaveURL(/\/admin\/products$/, { timeout: 15_000 });
  await expect(page.getByText(nom)).toHaveCount(0);
});

test('admin : suppression refusée pour un produit déjà commandé', async ({ page }) => {
  const c = comptes();
  const nom = `Produit commandé ${Date.now()}`;
  const { produitId } = await creerProduitAvecCommande(c.client.id, nom);

  await loginAdmin(page, 'admin');
  await page.goto(`${ADMIN}/admin/products/${produitId}`);

  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Supprimer', exact: true }).click();

  await expect(
    page.getByText(/déjà été commandé : il ne peut pas être supprimé/)
  ).toBeVisible({ timeout: 15_000 });
  await expect(page).toHaveURL(new RegExp(`/admin/products/${produitId}$`));
});