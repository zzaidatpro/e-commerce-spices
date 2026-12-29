import { test, expect } from '@playwright/test';
import { ADMIN, clientAdmin, comptes, loginAdmin } from '../helpers';

const suffixe = Date.now().toString(36);
const titre = (n: number) => `Notif ${suffixe} ${n}`;

test.afterAll(async () => {
  await clientAdmin().from('notifications').delete().like('titre', `Notif ${suffixe}%`);
});

test('cloche : lecture une par une, tout marquer, puis historique', async ({ page }) => {
  const db = clientAdmin();
  const destinataire_id = comptes().manager.id;
  // Compte de test : on part de zéro non lue
  await db.from('notifications').update({ lu_at: new Date().toISOString() }).eq('destinataire_id', destinataire_id).is('lu_at', null);
  const { error } = await db.from('notifications').insert([
    ...[1, 2, 3].map((n) => ({ destinataire_id, type: 'commande', titre: titre(n), lien: '/admin/orders' })),
    // Notification d'un autre compte : jamais visible ici
    { destinataire_id: comptes().admin.id, type: 'commande', titre: titre(9), lien: null },
  ]);
  expect(error).toBeNull();

  await loginAdmin(page, 'manager');
  await page.goto(`${ADMIN}/admin`);
  const cloche = page.getByTestId('notif-bell');
  const liste = page.getByTestId('notif-list');
  await expect(cloche).toHaveText('3');

  // Ouvrir la cloche ne marque plus rien comme lu
  await cloche.click();
  await expect(liste.getByText(titre(1))).toBeVisible();
  await expect(liste.getByText(titre(9))).toHaveCount(0);
  await expect(cloche).toHaveText('3');

  await page.screenshot({ path: test.info().outputPath('cloche.png') });
  await liste.getByRole('button', { name: `Marquer comme lue : ${titre(1)}` }).click();
  await expect(liste.getByText(titre(1))).toHaveCount(0);
  await expect(cloche).toHaveText('2');

  // Suivre le lien marque aussi comme lue
  await liste.getByRole('link').filter({ hasText: titre(2) }).click();
  await expect(page).toHaveURL(/\/admin\/orders/);
  await expect(cloche).toHaveText('1');

  await cloche.click();
  await liste.getByRole('link', { name: 'Voir l’historique' }).click();
  const historique = page.getByTestId('historique-notifications');
  for (const n of [1, 2, 3]) await expect(historique.getByText(titre(n))).toBeVisible();
  await expect(historique.getByText(titre(9))).toHaveCount(0);

  await page.screenshot({ path: test.info().outputPath('historique.png') });

  // Marquer depuis l'historique met la cloche à jour
  await historique.locator('li', { hasText: titre(3) }).getByRole('button', { name: 'Marquer comme lue' }).click();
  await expect(historique.locator('li', { hasText: titre(3) })).toContainText('lue le');
  await expect(cloche).toHaveText('');

  await page.getByRole('link', { name: 'Non lues', exact: true }).click();
  await expect(page.getByText('Aucune notification.')).toBeVisible();

  // Page hors limites : ramenée à la dernière, sans erreur
  await page.goto(`${ADMIN}/admin/notifications?etat=lues&page=9999`);
  await expect(page.getByTestId('historique-notifications')).toBeVisible();

  // « Tout marquer comme lu » depuis la cloche
  await db.from('notifications').insert([4, 5].map((n) => ({ destinataire_id, type: 'commande', titre: titre(n) })));
  await page.goto(`${ADMIN}/admin`);
  await expect(cloche).toHaveText('2');
  await cloche.click();
  await liste.getByRole('button', { name: 'Tout marquer comme lu' }).click();
  await expect(liste.getByText('Aucune nouvelle notification.')).toBeVisible();
  // L'affichage est immédiat, l'enregistrement suit
  await expect
    .poll(async () => {
      const { count } = await db
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('destinataire_id', destinataire_id)
        .is('lu_at', null);
      return count;
    })
    .toBe(0);
  await page.reload();
  await expect(cloche).toBeVisible();
  await expect(cloche).toHaveText('');
});
