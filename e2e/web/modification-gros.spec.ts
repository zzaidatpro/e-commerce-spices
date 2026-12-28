import { test, expect } from '@playwright/test';
import { ADMIN, WEB, clientAdmin, creerGrossiste, loginAdmin, loginWebAvec } from '../helpers';

test('modification des coordonnées gros : demande, validation admin, code, approbation', async ({ browser }) => {
  const suffixe = `${Date.now()}`;
  const gros = await creerGrossiste(suffixe);
  const raison = `Épices E2E ${suffixe}`;
  const nouvelleAdresse = `7 avenue Nouvelle ${suffixe}`;

  const grosCtx = await browser.newContext();
  const adminCtx = await browser.newContext();

  try {
    // 1. Grossiste : coordonnées visibles, demande de modification de l'adresse
    const grosPage = await grosCtx.newPage();
    await loginWebAvec(grosPage, gros.email);
    await grosPage.goto(`${WEB}/gros/compte`);

    const section = grosPage.getByTestId('coordonnees-gros');
    await expect(section).toContainText(raison);
    await expect(section).toContainText('12 rue des Épices');
    await expect(section).toContainText('123456789012345');

    await section.getByRole('button', { name: 'Demander une modification' }).click();
    await expect(section.locator('input[name="nif"]')).toHaveCount(0);
    await section.locator('input[name="adresse"]').fill(nouvelleAdresse);
    await section.getByRole('button', { name: 'Envoyer la demande' }).click();

    const demande = grosPage.getByTestId('demande-modification');
    await expect(demande).toContainText('Envoyée');
    await expect(demande).toContainText(nouvelleAdresse);
    await expect(section.getByRole('button', { name: 'Demander une modification' })).toHaveCount(0);
    await expect(demande).toContainText('Remettez vos justificatifs à la direction de Tej Patta avant le');
    // Adresse actuelle inchangée tant que l'admin n'a pas approuvé
    await expect(section.locator('dl')).toContainText('12 rue des Épices');

    // Suivi : notification reçue par le grossiste
    await grosPage.reload();
    await grosPage.getByTestId('notif-bell').click();
    await expect(grosPage.getByTestId('notif-list').getByText('Demande de modification envoyée')).toBeVisible();
    await grosPage.getByTestId('notif-bell').click();

    // 2. Admin : étapes jusqu'à la génération du code
    const adminPage = await adminCtx.newPage();
    await loginAdmin(adminPage, 'admin');
    await adminPage.goto(`${ADMIN}/admin/modifications-gros`);

    const carte = adminPage.getByTestId('modification-gros').filter({ hasText: raison });
    await expect(carte).toContainText(nouvelleAdresse);
    await expect(carte).toContainText('Justificatifs attendus avant le');

    for (const [bouton, statut] of [
      ['Marquer reçue', 'Reçue par l’équipe'],
      ['Demander les justificatifs', 'Justificatifs demandés'],
      ['Justificatifs reçus', 'Justificatifs reçus'],
      ['Justificatifs vérifiés', 'Justificatifs vérifiés'],
    ] as const) {
      await carte.getByRole('button', { name: bouton, exact: true }).click();
      await expect(carte.locator('span.rounded-full')).toHaveText(statut);
    }

    await carte.getByRole('button', { name: 'Générer le code', exact: true }).click();
    const code = (await carte.getByTestId('code-modification').innerText()).trim();
    expect(code).toMatch(/^\d{8}$/);

    // 3. Grossiste : mauvais code décompté, puis bon code
    await grosPage.reload();
    await expect(demande).toContainText('Code de confirmation envoyé');
    const champCode = demande.getByPlaceholder('00000000');
    await champCode.fill(code === '00000000' ? '11111111' : '00000000');
    await demande.getByRole('button', { name: 'Confirmer' }).click();
    await expect(section).toContainText('4 tentatives restantes');

    await champCode.fill(code);
    await demande.getByRole('button', { name: 'Confirmer' }).click();
    await expect(section).toContainText('Code confirmé');

    // 4. Admin : confirmation des données puis approbation
    await adminPage.reload();
    await carte.getByRole('button', { name: 'Confirmer les données', exact: true }).click();
    await expect(carte.locator('span.rounded-full')).toHaveText('Données confirmées');
    await carte.getByRole('button', { name: 'Approuver et appliquer', exact: true }).click();
    await expect(carte).toHaveCount(0);

    // 5. Grossiste : nouvelle adresse en vigueur, nouvelle demande possible
    await grosPage.reload();
    await expect(section.locator('dl')).toContainText(nouvelleAdresse);
    await expect(demande).toHaveCount(0);
    await expect(section.getByRole('button', { name: 'Demander une modification' })).toBeVisible();
  } finally {
    await grosCtx.close();
    await adminCtx.close();
    await clientAdmin().auth.admin.deleteUser(gros.id);
  }
});
