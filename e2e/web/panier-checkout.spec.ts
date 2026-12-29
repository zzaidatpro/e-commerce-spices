import { test, expect, type Page } from '@playwright/test';
import { WEB, PWD, clientAdmin, loginWebAvec } from '../helpers';

const suffixe = Date.now().toString(36);
const email = `e2e-checkout-${suffixe}@test.local`;
let clientId: string;
let produitId: string;

const remplirPanier = (page: Page, articles: { id: string; name: string }[]) =>
  page.evaluate(
    (liste) =>
      localStorage.setItem(
        'tej-patta-cart-storage',
        JSON.stringify({
          state: { cart: liste.map((a) => ({ ...a, slug: a.id, price: 100, weight: '100 g', quantity: 1 })) },
          version: 0,
        }),
      ),
    articles,
  );

test.beforeAll(async () => {
  const admin = clientAdmin();
  const { data, error } = await admin.auth.admin.createUser({ email, password: PWD, email_confirm: true });
  if (error) throw error;
  clientId = data.user.id;
  const { error: errProfil } = await admin.from('profiles').upsert({
    id: clientId, email, nom: 'Test', prenom: 'Checkout', telephone: '0550000000',
    role: 'client', status: 'approved', type_tarif: 'detail',
  });
  if (errProfil) throw errProfil;
  const { error: errAdresse } = await admin
    .from('adresses_livraison')
    .insert({ profile_id: clientId, type_lieu: 'maison', adresse_complete: '1 rue Initiale, Alger' });
  if (errAdresse) throw errAdresse;
  const { data: produit, error: errProduit } = await admin
    .from('produits')
    .insert({
      nom: `Cumin ${suffixe}`, slug: `cumin-checkout-${suffixe}`,
      prix_unitaire: 100, stock: 10_000, poids_unitaire: 100, unite_base: 'g',
    })
    .select('id')
    .single();
  if (errProduit) throw errProduit;
  produitId = produit.id;
});

test.afterAll(async () => {
  const admin = clientAdmin();
  if (clientId) {
    await admin.from('orders').delete().eq('client_id', clientId);
    await admin.auth.admin.deleteUser(clientId);
  }
  if (produitId) await admin.from('produits').delete().eq('id', produitId);
});

for (const [nom, width, height] of [['mobile', 375, 667], ['bureau', 1280, 720]] as const) {
  test(`panier latéral ${nom} : au moins 4 produits visibles`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await page.goto(WEB);
    await remplirPanier(page, Array.from({ length: 6 }, (_, i) => ({ id: `p${i}`, name: `Produit ${i + 1}` })));
    await page.reload();
    await page.getByRole('button', { name: 'Panier', exact: true }).click();

    const lignes = page.getByTestId('panier-lignes');
    for (let i = 1; i <= 4; i++) {
      await expect(lignes.getByText(`Produit ${i}`, { exact: true })).toBeVisible();
    }
    await page.waitForTimeout(500); // fin de l'animation d'ouverture
    await page.screenshot({ path: info.outputPath(`panier-${nom}.png`) });

    const entieres = await lignes.evaluate((el) => {
      const cadre = el.getBoundingClientRect();
      return [...el.children].filter((c) => c.getBoundingClientRect().bottom <= cadre.bottom + 1).length;
    });
    expect(entieres).toBeGreaterThanOrEqual(4);
    await expect(page.getByRole('link', { name: 'Voir le panier complet' })).toBeInViewport();
  });
}

test('checkout : annuler rétablit l’adresse, confirmer met à jour le tableau de bord', async ({ page }) => {
  await loginWebAvec(page, email);
  await remplirPanier(page, [{ id: produitId, name: `Cumin ${suffixe}` }]);
  await page.goto(`${WEB}/checkout`);
  await expect(page.getByText('1 rue Initiale, Alger')).toBeVisible();

  await page.getByRole('button', { name: 'Modifier' }).click();
  await page.locator('textarea').fill('Adresse abandonnée');
  await page.getByRole('button', { name: 'Annuler' }).click();
  await expect(page.getByText('1 rue Initiale, Alger')).toBeVisible();

  await page.getByRole('button', { name: 'Modifier' }).click();
  await page.locator('textarea').fill('2 rue Checkout, Oran');
  await page.getByRole('button', { name: /Confirmer l'adresse/ }).click();
  await page.getByRole('button', { name: 'Confirmer et passer la commande' }).click();
  await expect(page.getByText('Commande enregistrée !')).toBeVisible();

  await page.getByRole('link', { name: 'Voir mes commandes' }).click();
  const fiche = page.getByTestId('adresse-client');
  await expect(fiche).toContainText('2 rue Checkout, Oran');

  // Modifier ensuite la fiche laisse intacte l'adresse de la commande
  await fiche.getByRole('button', { name: /Modifier/ }).click();
  await fiche.getByLabel('Adresse complète').fill('3 rue Fiche, Blida');
  await fiche.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(fiche).toContainText('3 rue Fiche, Blida');

  const { data: commande } = await clientAdmin()
    .from('orders')
    .select('adresses_livraison:adresse_liv_id (adresse_complete)')
    .eq('client_id', clientId)
    .single();
  expect(commande!.adresses_livraison).toEqual({ adresse_complete: '2 rue Checkout, Oran' });
});

test('code de réduction : saisi au panier, appliqué à la commande', async ({ page }) => {
  const code = `E2E${suffixe}`.toUpperCase();
  const { error } = await clientAdmin().from('promo_codes').insert({
    code, profile_id: clientId, pourcentage: 10, expires_at: new Date(Date.now() + 86_400_000).toISOString(),
  });
  if (error) throw error;

  await loginWebAvec(page, email);
  await remplirPanier(page, [{ id: produitId, name: `Cumin ${suffixe}` }]);
  await page.goto(`${WEB}/cart`);
  await page.getByPlaceholder('Ex: TEJ10').fill('INCONNU');
  await page.getByRole('button', { name: 'Appliquer' }).click();
  await expect(page.getByText('Code promo invalide ou expiré.')).toBeVisible();
  await page.getByPlaceholder('Ex: TEJ10').fill(code);
  await page.getByRole('button', { name: 'Appliquer' }).click();
  await expect(page.getByTestId('ligne-remise')).toContainText('10.00 Da');

  await page.getByRole('link', { name: 'Passer la commande' }).click();
  await expect(page).toHaveURL(/checkout/);
  await expect(page.getByTestId('ligne-remise')).toContainText('10.00 Da');
  const affiche = parseFloat((await page.getByTestId('total-detail').textContent())!);
  await page.getByRole('button', { name: 'Confirmer et passer la commande' }).click();
  await expect(page.getByText('Commande enregistrée !')).toBeVisible();

  const { data: commande } = await clientAdmin()
    .from('orders').select('total, remise').eq('client_id', clientId)
    .order('created_at', { ascending: false }).limit(1).single();
  expect(Number(commande!.remise)).toBe(10);
  expect(Number(commande!.total)).toBe(affiche);
});
