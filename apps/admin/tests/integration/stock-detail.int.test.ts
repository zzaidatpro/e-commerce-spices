import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const URL = process.env.SUPABASE_URL!;
const ANON = process.env.SUPABASE_ANON_KEY!;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const PWD = 'Test-1234-secure';

const admin = createClient(URL, SERVICE, { auth: { persistSession: false } });
const suffixe = Date.now().toString(36);
const crees: string[] = [];
const ADRESSE = '12 rue de la Liberté, Alger';
const STOCK_DEPART = 100_000; // 1 000 unités de 100 g, en grammes

async function creerClientDetail(): Promise<{ id: string; email: string }> {
  const email = `stock-detail-${suffixe}-${crees.length}@test.local`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: PWD, email_confirm: true });
  if (error) throw error;
  crees.push(data.user.id);
  await admin.from('profiles').upsert({
    id: data.user.id, email, nom: 'Test', prenom: 'Detail',
    role: 'client', status: 'approved', type_tarif: 'detail',
  });
  return { id: data.user.id, email };
}

async function connecte(email: string): Promise<SupabaseClient> {
  const c = createClient(URL, ANON, { auth: { persistSession: false } });
  const { error } = await c.auth.signInWithPassword({ email, password: PWD });
  if (error) throw error;
  return c;
}

async function stockDe(produitId: string): Promise<number> {
  const { data, error } = await admin.from('produits').select('stock').eq('id', produitId).single();
  if (error) throw error;
  return Number(data.stock);
}

describe('stock détail : décrément en grammes', () => {
  let clientId: string;
  let clientS: SupabaseClient;
  let produitId: string;
  let produitSansPoidsId: string;

  beforeAll(async () => {
    if (!URL.includes('127.0.0.1') && !URL.includes('localhost')) {
      throw new Error('Tests d\'intégration refusés hors instance locale.');
    }

    const client = await creerClientDetail();
    clientId = client.id;
    clientS = await connecte(client.email);

    const { data: avecPoids, error: errAvec } = await admin
      .from('produits')
      .insert({
        nom: `Stock détail ${suffixe}`,
        slug: `stock-detail-${suffixe}`,
        prix_unitaire: 1000,
        stock: STOCK_DEPART,
        poids_unitaire: 100,
        unite_base: 'g',
      })
      .select('id')
      .single();
    if (errAvec) throw errAvec;
    produitId = avecPoids.id;

    const { data: sansPoids, error: errSans } = await admin
      .from('produits')
      .insert({
        nom: `Sans poids ${suffixe}`,
        slug: `sans-poids-${suffixe}`,
        prix_unitaire: 1000,
        stock: 10_000,
        unite_base: 'g',
      })
      .select('id')
      .single();
    if (errSans) throw errSans;
    produitSansPoidsId = sansPoids.id;
  });

  afterAll(async () => {
    await admin.from('order_items').delete().in('produit_id', [produitId, produitSansPoidsId]);
    await admin.from('orders').delete().eq('client_id', clientId);
    await admin.from('produits').delete().in('id', [produitId, produitSansPoidsId]);
    for (const id of crees) await admin.auth.admin.deleteUser(id);
  });

  it('retire quantité × poids unitaire du stock', async () => {
    const { error } = await clientS.rpc('create_order', {
      p_type_lieu: 'depot',
      p_adresse: ADRESSE,
      p_url: '',
      p_items: [{ produit_id: produitId, quantite: 2 }], // 2 × 100 g
    });
    expect(error).toBeNull();

    expect(await stockDe(produitId)).toBe(STOCK_DEPART - 200);
  });

  it('refuse un produit sans poids unitaire, sans toucher au stock', async () => {
    const avant = await stockDe(produitSansPoidsId);

    const { error } = await clientS.rpc('create_order', {
      p_type_lieu: 'depot',
      p_adresse: ADRESSE,
      p_url: '',
      p_items: [{ produit_id: produitSansPoidsId, quantite: 1 }],
    });
    expect(error?.message).toContain('Poids unitaire manquant');

    expect(await stockDe(produitSansPoidsId)).toBe(avant);
  });

  it('refuse si le stock en grammes ne suffit pas, sans toucher au stock', async () => {
    const reste = await stockDe(produitId);
    const quantite = Math.floor(reste / 100) + 1; // une unité de plus que le stock disponible

    const { error } = await clientS.rpc('create_order', {
      p_type_lieu: 'depot',
      p_adresse: ADRESSE,
      p_url: '',
      p_items: [{ produit_id: produitId, quantite }],
    });
    expect(error?.message).toContain('Stock insuffisant');

    expect(await stockDe(produitId)).toBe(reste);
  });
});