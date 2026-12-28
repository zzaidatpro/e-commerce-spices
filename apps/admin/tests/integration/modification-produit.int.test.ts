import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const URL = process.env.SUPABASE_URL!;
const ANON = process.env.SUPABASE_ANON_KEY!;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const PWD = 'Test-1234-secure';

const admin = createClient(URL, SERVICE, { auth: { persistSession: false } });
const suffixe = Date.now().toString(36);
const crees: string[] = [];
const produits: string[] = [];

async function creer(role: 'admin' | 'manager'): Promise<SupabaseClient> {
  const email = `${role}-modprod-${suffixe}-${crees.length}@test.local`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: PWD, email_confirm: true });
  if (error) throw error;
  crees.push(data.user.id);
  const { error: errProfil } = await admin.from('profiles').upsert({
    id: data.user.id, email, nom: 'Test', prenom: role, role, status: 'approved',
  });
  if (errProfil) throw errProfil;

  const c = createClient(URL, ANON, { auth: { persistSession: false } });
  const { error: errSession } = await c.auth.signInWithPassword({ email, password: PWD });
  if (errSession) throw errSession;
  return c;
}

async function produit(id: string) {
  const { data, error } = await admin.from('produits').select('prix_unitaire, stock').eq('id', id).single();
  if (error) throw error;
  return { prix: Number(data.prix_unitaire), stock: Number(data.stock) };
}

describe('demandes de modification prix / stock', () => {
  let adminS: SupabaseClient;
  let managerS: SupabaseClient;
  let produitId: string;

  beforeAll(async () => {
    if (!URL.includes('127.0.0.1') && !URL.includes('localhost')) {
      throw new Error('Tests d\'intégration refusés hors instance locale.');
    }
    adminS = await creer('admin');
    managerS = await creer('manager');
  });

  afterAll(async () => {
    for (const id of produits) await admin.from('produits').delete().eq('id', id);
    for (const id of crees) await admin.auth.admin.deleteUser(id);
  });

  it('le manager crée un produit avec prix et stock', async () => {
    const { data, error } = await managerS
      .from('produits')
      .insert({ nom: `Test modprod ${suffixe}`, slug: `test-modprod-${suffixe}`, prix_unitaire: 500, stock: 10_000 })
      .select('id')
      .single();
    expect(error).toBeNull();
    produitId = data!.id;
    produits.push(produitId);
    expect(await produit(produitId)).toEqual({ prix: 500, stock: 10_000 });
  });

  it('le manager ne peut pas modifier directement prix ou stock, mais le reste oui', async () => {
    const prix = await managerS.from('produits').update({ prix_unitaire: 1 }).eq('id', produitId);
    expect(prix.error?.message).toMatch(/demande/);
    const stock = await managerS.from('produits').update({ stock: 1 }).eq('id', produitId);
    expect(stock.error?.message).toMatch(/demande/);
    const desc = await managerS.from('produits').update({ description: 'ok' }).eq('id', produitId);
    expect(desc.error).toBeNull();
    expect(await produit(produitId)).toEqual({ prix: 500, stock: 10_000 });
  });

  it('refus : motif obligatoire, aucune modification', async () => {
    const { data: id, error } = await managerS.rpc('soumettre_modification_produit', {
      p_produit: produitId, p_prix: 650, p_stock: null, p_motif: 'Hausse fournisseur',
    });
    expect(error).toBeNull();

    const doublon = await managerS.rpc('soumettre_modification_produit', {
      p_produit: produitId, p_prix: 700, p_stock: null, p_motif: 'Autre demande',
    });
    expect(doublon.error?.message).toMatch(/déjà ouverte/);

    const sansMotif = await adminS.rpc('decider_modification_produit', {
      p_demande: id, p_approuver: false, p_prix: null, p_stock: null, p_commentaire: '',
    });
    expect(sansMotif.error).not.toBeNull();

    const refus = await adminS.rpc('decider_modification_produit', {
      p_demande: id, p_approuver: false, p_prix: null, p_stock: null, p_commentaire: 'Prix trop élevé',
    });
    expect(refus.error).toBeNull();

    const app = await managerS.rpc('appliquer_modification_produit', { p_demande: id });
    expect(app.error).not.toBeNull();
    expect((await produit(produitId)).prix).toBe(500);
  });

  it('approbation ajustée : droit unique, valeurs de l\'admin', async () => {
    const { data: id, error } = await managerS.rpc('soumettre_modification_produit', {
      p_produit: produitId, p_prix: 650, p_stock: 25_000, p_motif: 'Inventaire et nouveau tarif',
    });
    expect(error).toBeNull();

    const nonAdmin = await managerS.rpc('decider_modification_produit', {
      p_demande: id, p_approuver: true, p_prix: null, p_stock: null, p_commentaire: null,
    });
    expect(nonAdmin.error).not.toBeNull();

    const ok = await adminS.rpc('decider_modification_produit', {
      p_demande: id, p_approuver: true, p_prix: 600, p_stock: null, p_commentaire: 'Prix ramené à 600',
    });
    expect(ok.error).toBeNull();
    // Approuvé mais pas encore appliqué
    expect(await produit(produitId)).toEqual({ prix: 500, stock: 10_000 });

    const app = await managerS.rpc('appliquer_modification_produit', { p_demande: id });
    expect(app.error).toBeNull();
    expect(await produit(produitId)).toEqual({ prix: 600, stock: 25_000 });

    const deuxieme = await managerS.rpc('appliquer_modification_produit', { p_demande: id });
    expect(deuxieme.error).not.toBeNull();

    const { data: notifs } = await admin
      .from('notifications')
      .select('titre')
      .eq('type', 'modification_produit')
      .ilike('corps', `%Test modprod ${suffixe}%`);
    expect((notifs ?? []).length).toBeGreaterThanOrEqual(4);
  });

  it('l\'admin modifie toujours directement', async () => {
    const { error } = await adminS.from('produits').update({ prix_unitaire: 610 }).eq('id', produitId);
    expect(error).toBeNull();
    expect((await produit(produitId)).prix).toBe(610);
  });
});
