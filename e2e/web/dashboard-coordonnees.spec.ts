import { test, expect } from '@playwright/test';
import { WEB, PWD, clientAdmin, loginWebAvec } from '../helpers';

const email = `e2e-coordonnees-${Date.now().toString(36)}@test.local`;
let clientId: string;

test.beforeAll(async () => {
  const admin = clientAdmin();
  const { data, error } = await admin.auth.admin.createUser({ email, password: PWD, email_confirm: true });
  if (error) throw error;
  clientId = data.user.id;
  const { error: errProfil } = await admin.from('profiles').upsert({
    id: clientId, email, nom: 'Test', prenom: 'Fiche', role: 'client', status: 'approved', type_tarif: 'detail',
  });
  if (errProfil) throw errProfil;
});

test.afterAll(async () => {
  if (!clientId) return;
  await clientAdmin().from('orders').delete().eq('client_id', clientId);
  await clientAdmin().auth.admin.deleteUser(clientId);
});

test('coordonnées et adresse : saisie, fiche, puis modification', async ({ page }) => {
  await loginWebAvec(page, email);
  await page.goto(`${WEB}/dashboard`);

  const infos = page.getByTestId('coordonnees-client');
  const adresse = page.getByTestId('adresse-client');

  // Première saisie : le formulaire laisse place à la fiche
  await infos.getByLabel('Téléphone').fill('0550000000');
  await infos.getByLabel('Date de naissance').fill('1990-05-01');
  await infos.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(infos.locator('form')).toHaveCount(0);
  await expect(infos).toContainText('0550000000');
  await expect(infos).toContainText('01/05/1990');

  await adresse.getByLabel('N°').fill('12');
  await adresse.getByLabel('Rue', { exact: true }).fill('Rue Didouche Mourad');
  await adresse.getByLabel('Ville').fill('Alger');
  await adresse.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(adresse.locator('form')).toHaveCount(0);
  await expect(adresse).toContainText('N° 12, Rue Didouche Mourad, Alger');

  // La fiche reste après rechargement
  await page.reload();
  await expect(infos.locator('form')).toHaveCount(0);
  await expect(adresse.locator('form')).toHaveCount(0);

  // Modifier un bloc n'ouvre pas l'autre ; Annuler ne change rien
  await infos.getByRole('button', { name: /Modifier/ }).click();
  await expect(adresse.locator('form')).toHaveCount(0);
  await infos.getByLabel('Téléphone').fill('0999999999');
  await infos.getByRole('button', { name: 'Annuler' }).click();
  await expect(infos).toContainText('0550000000');

  await infos.getByRole('button', { name: /Modifier/ }).click();
  await expect(infos.getByLabel('Téléphone')).toHaveValue('0550000000');
  await infos.getByLabel('Téléphone').fill('0660000000');
  await infos.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(infos).toContainText('0660000000');

  // Une commande utilise l'adresse : la modifier ne doit pas changer celle de la commande
  const admin = clientAdmin();
  const { data: avant } = await admin.from('adresses_livraison').select('id').eq('profile_id', clientId).single();
  const { error } = await admin
    .from('orders')
    .insert({ client_id: clientId, adresse_liv_id: avant!.id, statut: 'payée', total: 100 });
  expect(error).toBeNull();

  const enregistrerAdresse = async (texte: string) => {
    await adresse.getByRole('button', { name: /Modifier/ }).click();
    await adresse.getByLabel('Adresse complète').fill(texte);
    await adresse.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(adresse.locator('form')).toHaveCount(0);
    await expect(adresse).toContainText(texte);
  };
  await enregistrerAdresse('5 rue Neuve, Oran');
  // Sans commande liée à la nouvelle adresse, elle est mise à jour sur place
  await enregistrerAdresse('7 rue Neuve, Oran');

  const { data: apres } = await admin
    .from('adresses_livraison')
    .select('id, adresse_complete')
    .eq('profile_id', clientId);
  expect(apres).toHaveLength(2);
  expect(apres!.find((a) => a.id === avant!.id)!.adresse_complete).toBe('N° 12, Rue Didouche Mourad, Alger');
});
