import { expect, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { lireComptes, Compte, type Role } from './comptes-store';
import path from 'node:path';
import { config as charger } from 'dotenv';

charger({ path: path.resolve(__dirname, '..', 'apps', 'admin', '.env.test'), override: true });

export type { Role };
export const WEB = 'http://localhost:3000';
export const ADMIN = 'http://localhost:3001';
export const PWD = 'Test-1234-secure';

export const comptes = () => lireComptes();

export function clientAdmin() {
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  });
}

export async function creerCommandePayee(clientId: string, total = 500): Promise<string> {
  const { data, error } = await clientAdmin()
    .from('orders')
    .insert({ client_id: clientId, statut: 'payée', total })
    .select('id')
    .single();
  if (error) throw error;
  return data.id;
}

export async function loginWeb(page: Page, role: Role) {
  await page.goto(`${WEB}/`);
  await page.getByTitle('Connexion').click();
  await page.locator('input[type="email"]').fill(comptes()[role].email);
  await page.locator('input[type="password"]').fill(PWD);
  await page.getByRole('button', { name: 'Se connecter', exact: true }).click();
  await expect(page.getByTitle('Déconnexion')).toBeVisible({ timeout: 15_000 });
}

export async function loginAdmin(page: Page, role: Role) {
  await page.goto(`${ADMIN}/login`);
  await page.locator('input[type="email"]').fill(comptes()[role].email);
  await page.locator('input[type="password"]').fill(PWD);
  await page.getByRole('button', { name: 'Se connecter', exact: true }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

export async function creerProduitAvecCommande(
  clientId: string,
  nomProduit: string,
): Promise<{ produitId: string; commandeId: string }> {
  const admin = clientAdmin();

  const { data: produit, error: errProduit } = await admin
    .from('produits')
    .insert({
      nom: nomProduit,
      slug: `${nomProduit.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`,
      prix_unitaire: 100,
      stock: 10,
      poids_unitaire: 100,
      unite_base: 'g',
    })
    .select('id')
    .single();
  if (errProduit) throw errProduit;

  const { data: commande, error: errCommande } = await admin
    .from('orders')
    .insert({ client_id: clientId, statut: 'payée', total: 100 })
    .select('id')
    .single();
  if (errCommande) throw errCommande;

  const { error: errLigne } = await admin
    .from('order_items')
    .insert({ order_id: commande.id, produit_id: produit.id, quantite: 1, prix_facture: 100 });
  if (errLigne) throw errLigne;

  return { produitId: produit.id, commandeId: commande.id };
}

export async function creerLivreur(suffixe: string): Promise<Compte> {
  const admin = clientAdmin();
  const email = `e2e-livreur-${suffixe}@test.local`;

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: PWD,
    email_confirm: true,
  });
  if (error) throw error;

  const { error: errProfil } = await admin.from('profiles').upsert({
    id: data.user.id,
    email,
    nom: 'E2E',
    prenom: 'Livreur bis',
    role: 'livreur',
    status: 'approved',
  });
  if (errProfil) throw errProfil;

  return { id: data.user.id, email };
}

export async function loginWebAvec(page: Page, email: string) {
  await page.goto(`${WEB}/`);
  await page.getByTitle('Connexion').click();
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(PWD);
  await page.getByRole('button', { name: 'Se connecter', exact: true }).click();
  await expect(page.getByTitle('Déconnexion')).toBeVisible({ timeout: 15_000 });
}

export async function creerProduitGros(): Promise<{ produitId: string; offreId: string }> {
  const admin = clientAdmin();
  const suffixe = Date.now().toString(36);

  const { data: produit, error: errProduit } = await admin
    .from('produits')
    .insert({
      nom: `Cumin gros ${suffixe}`,
      slug: `cumin-gros-${suffixe}`,
      prix_unitaire: 1000,
      stock: 1_000_000,
      unite_base: 'g',
    })
    .select('id')
    .single();
  if (errProduit) throw errProduit;

  const { data: offre, error: errOffre } = await admin
    .from('conditionnements')
    .insert({
      produit_id: produit.id,
      tarif: 'gros',
      libelle: 'Sac 5 kg',
      quantite_base: 5000,
      prix: 12000,
      actif: true,
    })
    .select('id')
    .single();
  if (errOffre) throw errOffre;

  return { produitId: produit.id, offreId: offre.id };
}

// Compte gros approuvé avec ses coordonnées d'entreprise, comme après une demande pro
export async function creerGrossiste(suffixe: string): Promise<Compte> {
  const admin = clientAdmin();
  const email = `e2e-gros-${suffixe}@test.local`;

  const { data, error } = await admin.auth.admin.createUser({ email, password: PWD, email_confirm: true });
  if (error) throw error;

  const { error: errProfil } = await admin.from('profiles').upsert({
    id: data.user.id,
    email,
    nom: 'E2E',
    prenom: 'Grossiste',
    role: 'client',
    type_tarif: 'gros',
    status: 'approved',
  });
  if (errProfil) throw errProfil;

  const { error: errIdent } = await admin.from('identifiants_gros').insert({
    profile_id: data.user.id,
    raison_sociale: `Épices E2E ${suffixe}`,
    adresse: '12 rue des Épices',
    wilaya: 'Alger',
    activite: 'Grossiste en épices',
    num_rc: 'RC-16-0001',
    nif: '123456789012345',
    nis: '543210987654321',
    rib: '00799999000123456789',
  });
  if (errIdent) throw errIdent;

  return { id: data.user.id, email };
}
