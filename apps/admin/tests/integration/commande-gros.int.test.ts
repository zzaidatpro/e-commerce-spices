import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const URL = process.env.SUPABASE_URL!;
const ANON = process.env.SUPABASE_ANON_KEY!;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const PWD = 'Test-1234-secure';

const admin = createClient(URL, SERVICE, { auth: { persistSession: false } });
const suffixe = Date.now().toString(36);
const crees: string[] = [];

async function creerGros(): Promise<{ id: string; email: string }> {
  const email = `gros-cmd-${suffixe}-${crees.length}@test.local`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: PWD, email_confirm: true });
  if (error) throw error;
  crees.push(data.user.id);
  await admin.from('profiles').upsert({
    id: data.user.id, email, nom: 'Test', prenom: 'Gros',
    role: 'client', status: 'approved', type_tarif: 'gros',
  });
  return { id: data.user.id, email };
}

async function connecte(email: string): Promise<SupabaseClient> {
  const c = createClient(URL, ANON, { auth: { persistSession: false } });
  const { error } = await c.auth.signInWithPassword({ email, password: PWD });
  if (error) throw error;
  return c;
}

describe('commande gros via create_order', () => {
  let grosId: string;
  let grosS: SupabaseClient;
  let produitId: string;
  let offreId: string;

  beforeAll(async () => {
    if (!URL.includes('127.0.0.1') && !URL.includes('localhost')) {
      throw new Error('Tests d\'intégration refusés hors instance locale.');
    }

    const gros = await creerGros();
    grosId = gros.id;
    grosS = await connecte(gros.email);

    const { data: produit, error } = await admin
      .from('produits')
      .insert({ nom: `Produit commande ${suffixe}`, slug: `cmd-${suffixe}`, prix_unitaire: 1000, stock: 100000 })
      .select('id')
      .single();
    if (error) throw error;
    produitId = produit.id;

    const { data: offre, error: errOffre } = await admin
      .from('conditionnements')
      .insert({ produit_id: produitId, tarif: 'gros', libelle: 'Sac 5 kg', prix: 12000, quantite_base: 5, actif: true })
      .select('id')
      .single();
    if (errOffre) throw errOffre;
    offreId = offre.id;
  });

  afterAll(async () => {
    await admin.from('order_items').delete().eq('produit_id', produitId);
    await admin.from('orders').delete().in('client_id', crees);
    await admin.from('produits').delete().eq('id', produitId);
    for (const id of crees) await admin.auth.admin.deleteUser(id);
  });

  it('refuse une commande gros sous 150 000 DA HT', async () => {
    const compter = async () => {
      const { count } = await admin
        .from('orders')
        .select('id', { count: 'exact', head: true })
        .eq('client_id', grosId);
      return count ?? 0;
    };

    const avant = await compter();

    const { error } = await grosS.rpc('create_order', {
      p_type_lieu: 'depot',
      p_adresse: '12 rue de la Liberté, Alger',
      p_url: null,
      p_items: [{ produit_id: produitId, quantite: 5, conditionnement_id: offreId }], // 60 000 DA HT
      p_promo: null,
    });
    expect(error?.message).toContain('Minimum de commande gros : 150000 DA HT.');

    expect(await compter()).toBe(avant);
  });

  it('calcule la TVA à 19 % au-dessus du minimum', async () => {
    const { data: commandeId, error } = await grosS.rpc('create_order', {
      p_type_lieu: 'depot',
      p_adresse: '12 rue de la Liberté, Alger',
      p_url: null,
      p_items: [{ produit_id: produitId, quantite: 13, conditionnement_id: offreId }], // 156 000 DA HT
      p_promo: null,
    });
    expect(error).toBeNull();

    const { data: commande } = await admin
      .from('orders')
      .select('sous_total_ht, tva_montant, tva_taux, total')
      .eq('id', commandeId as string)
      .single();

    expect(Number(commande!.sous_total_ht)).toBe(156000);
    expect(Number(commande!.tva_taux)).toBe(19);
    expect(Number(commande!.tva_montant)).toBe(29640);
    expect(Number(commande!.total)).toBe(185640);
  });
});