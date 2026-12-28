import { test, expect } from '@playwright/test';
import { ADMIN, WEB, PWD, clientAdmin, loginAdmin, loginWebAvec } from '../helpers';

const email = `pro-e2e-${Date.now()}@test.local`;
let reference = '';

test.afterAll(async () => {
  const admin = clientAdmin();
  if (reference) await admin.from('demandes_pro').delete().eq('reference', reference);

  const { data: profil } = await admin.from('profiles').select('id').eq('email', email).maybeSingle();
  if (profil) await admin.auth.admin.deleteUser(profil.id);
});

test('parcours gros : demande, documents, approbation, connexion en tant que gros', async ({ browser }) => {
  test.setTimeout(180_000);

  const visiteur = await browser.newContext();
  const adminCtx = await browser.newContext();
  const proCtx = await browser.newContext();

  try {
    // 1. Visiteur : demande et création du compte
    const page = await visiteur.newPage();
    await page.goto(`${WEB}/espace-professionnel`);

    const champs: Record<string, string> = {
      raison_sociale: 'Epicerie E2E SARL',
      prenom: 'Contact',
      nom: 'E2E',
      email,
      telephone: '0550123456',
      adresse: '12 rue de la Liberté',
      wilaya: 'Alger',
      activite: 'Grossiste en épices',
      nif: '123456789012345',
      nis: '987654321098765',
      num_rc: 'RC-E2E-0001',
      rib: '12345678901234567890',
      mot_de_passe: PWD,
      confirmation: PWD,
    };
    for (const [nom, valeur] of Object.entries(champs)) {
      await page.locator(`input[name="${nom}"]`).fill(valeur);
    }

    await page.getByRole('button', { name: /Créer mon compte/ }).click();

    // Le serveur connecte le nouveau compte et la page bascule en mode « connecté » :
    // le message de succès côté client disparaît. La référence se lit donc en base.
    await expect.poll(async () => {
      const { data } = await clientAdmin()
        .from('demandes_pro').select('reference').eq('email', email).maybeSingle();
      return data?.reference ?? null;
    }, { timeout: 60_000 }).toMatch(/^PRO-[0-9A-F]{8}$/);

    const { data: demande } = await clientAdmin()
      .from('demandes_pro').select('reference').eq('email', email).single();
    reference = demande!.reference;

    // 2. Admin : documents reçus, puis approbation
    const adminPage = await adminCtx.newPage();
    await loginAdmin(adminPage, 'admin');
    await adminPage.goto(`${ADMIN}/admin/demandes-pro`);

    const carte = adminPage.locator('article', { hasText: reference });
    await expect(carte).toBeVisible();
    await carte.getByRole('button', { name: 'Documents reçus', exact: true }).click();
    await carte.getByRole('button', { name: 'Approuver', exact: true }).click();
    
    await expect.poll(async () => {
      const { data } = await clientAdmin()
        .from('demandes_pro').select('statut').eq('reference', reference).single();
      return data?.statut;
    }, { timeout: 15_000 }).toBe('approuvee');

    // 3. Compte pro : connexion, le compte est désormais gros
    const proPage = await proCtx.newPage();
    await loginWebAvec(proPage, email);

    // Connexion sans rechargement : le header doit passer au menu gros
    await expect(proPage.locator('header a[href="/gros/commandes"]')).toBeVisible({ timeout: 15_000 });

    const { data: profil } = await clientAdmin()
      .from('profiles')
      .select('type_tarif, status')
      .eq('email', email)
      .single();
    expect(profil!.type_tarif).toBe('gros');
    expect(profil!.status).toBe('approved');
  } finally {
    await visiteur.close();
    await adminCtx.close();
    await proCtx.close();
  }
});

test.fixme('commande gros : minimum 150 000 DA HT, montant TTC', async () => {
  // À compléter une fois confirmés :
  // - le libellé du sélecteur d'offre sur la fiche produit
  // - le bouton d'ajout au panier de l'offre
  // - les champs de la page checkout
  // Le montant attendu doit être vérifié contre le produit seedé avant activation :
  // 13 sacs à 12 000 DA HT = 156 000 DA HT, TVA 19 % = 29 640 DA, TTC = 185 640 DA.
});