import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const URL = process.env.SUPABASE_URL!;
const ANON = process.env.SUPABASE_ANON_KEY!;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const PWD = 'Test-1234-secure';

const admin = createClient(URL, SERVICE, { auth: { persistSession: false } });
const suffixe = Date.now().toString(36);
const crees: string[] = [];

const REGLAGES = {
  frais_livraison: 400,
  seuil_livraison_gratuite: 20000,
  promo_palier1_montant: 15000, promo_palier1_pourcentage: 5,
  promo_palier2_montant: 20001, promo_palier2_pourcentage: 10,
  promo_palier3_montant: 50001, promo_palier3_pourcentage: 20,
};

async function creer(role: 'client' | 'manager' | 'admin', tarif: 'detail' | 'gros' = 'detail') {
  const email = `paliers-${suffixe}-${crees.length}@test.local`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: PWD, email_confirm: true });
  if (error) throw error;
  crees.push(data.user.id);
  const { error: errProfil } = await admin.from('profiles').upsert({
    id: data.user.id, email, nom: 'Test', prenom: 'Paliers', role, status: 'approved', type_tarif: tarif,
  });
  if (errProfil) throw errProfil;
  const c = createClient(URL, ANON, { auth: { persistSession: false } });
  const { error: errSession } = await c.auth.signInWithPassword({ email, password: PWD });
  if (errSession) throw errSession;
  return { id: data.user.id, client: c };
}

describe('paliers de remise, livraison offerte et paramètres', () => {
  let detail: { id: string; client: SupabaseClient };
  let gros: { id: string; client: SupabaseClient };
  let manager: { id: string; client: SupabaseClient };
  let adminS: { id: string; client: SupabaseClient };
  let produitId: string;
  let offreId: string;
  let avant: { cle: string; valeur: unknown }[] = [];

  const lireValeur = async (cle: string) =>
    (await admin.from('parametres_site').select('valeur').eq('cle', cle).single()).data!.valeur;

  // Produit à 1 DA : la quantité est le sous-total
  async function commander(c: SupabaseClient, item: object, promo: string | null = null) {
    const { data, error } = await c.rpc('create_order', {
      p_type_lieu: 'maison', p_adresse: 'Alger', p_url: null, p_items: [{ produit_id: produitId, ...item }], p_promo: promo,
    });
    if (error) throw error;
    const { data: o } = await admin.from('orders').select('total, remise, sous_total_ht, tva_montant').eq('id', data).single();
    return { total: Number(o!.total), remise: Number(o!.remise), ht: Number(o!.sous_total_ht), tva: Number(o!.tva_montant) };
  }

  async function creerCode(code: string, pourcentage: number) {
    const { error } = await admin.from('promo_codes').insert({
      code, profile_id: detail.id, pourcentage, expires_at: new Date(Date.now() + 86_400_000).toISOString(),
    });
    if (error) throw error;
  }
  const codeUtilise = async (code: string) =>
    (await admin.from('promo_codes').select('used_at').eq('code', code).single()).data!.used_at !== null;

  beforeAll(async () => {
    if (!URL.includes('127.0.0.1') && !URL.includes('localhost')) {
      throw new Error('Tests d\'intégration refusés hors instance locale.');
    }
    const { data } = await admin.from('parametres_site').select('cle, valeur').in('cle', Object.keys(REGLAGES));
    avant = data ?? [];
    for (const [cle, valeur] of Object.entries(REGLAGES)) {
      const { error } = await admin.from('parametres_site').update({ valeur }).eq('cle', cle);
      if (error) throw error;
    }

    detail = await creer('client');
    gros = await creer('client', 'gros');
    manager = await creer('manager');
    adminS = await creer('admin');

    const { data: produit, error } = await admin.from('produits').insert({
      nom: `Produit paliers ${suffixe}`, slug: `paliers-${suffixe}`,
      prix_unitaire: 1, stock: 2_000_000, poids_unitaire: 1, unite_base: 'g',
    }).select('id').single();
    if (error) throw error;
    produitId = produit.id;
    const { data: offre, error: errOffre } = await admin.from('conditionnements').insert({
      produit_id: produitId, tarif: 'gros', libelle: 'Sac 1 kg', prix: 100000, quantite_base: 1000, actif: true,
    }).select('id').single();
    if (errOffre) throw errOffre;
    offreId = offre.id;
  });

  afterAll(async () => {
    for (const p of avant) await admin.from('parametres_site').update({ valeur: p.valeur }).eq('cle', p.cle);
    const { data: commandes } = await admin.from('orders').select('id').in('client_id', crees);
    const ids = (commandes ?? []).map((c) => c.id);
    await admin.from('notifications').delete().in('lien', ids.map((id) => `/admin/orders/${id}`));
    await admin.from('promo_codes').delete().in('profile_id', crees);
    if (produitId) await admin.from('order_items').delete().eq('produit_id', produitId);
    await admin.from('orders').delete().in('id', ids);
    if (produitId) await admin.from('produits').delete().eq('id', produitId);
    await admin.from('parametres_site').update({ updated_by: null }).in('updated_by', crees);
    for (const id of crees) await admin.auth.admin.deleteUser(id);
  });

  it.each([
    [14999, 0, 15399],
    [15000, 750, 14650],
    [20000, 1000, 19400],
    [20001, 2000.1, 18000.9],
    [50000, 5000, 45000],
    [50001, 10000.2, 40000.8],
  ])('détail, %d DA : remise %d, total %d', async (quantite, remise, total) => {
    expect(await commander(detail.client, { quantite })).toMatchObject({ remise, total });
  });

  it('gros : ni remise ni palier, TVA en plus', async () => {
    const c = await commander(gros.client, { conditionnement_id: offreId, quantite: 2 });
    expect(c.remise).toBe(0);
    expect(c.ht).toBe(200000);
    expect(c.total).toBe(c.ht + c.tva);
  });

  it('code plus fort que le palier : appliqué seul et consommé', async () => {
    const code = `FORT${suffixe}`.toUpperCase();
    await creerCode(code, 15);
    expect(await commander(detail.client, { quantite: 16000 }, code)).toMatchObject({ remise: 2400, total: 14000 });
    expect(await codeUtilise(code)).toBe(true);
  });

  it('palier plus fort que le code : le code n’est pas consommé', async () => {
    const code = `FAIBLE${suffixe}`.toUpperCase();
    await creerCode(code, 15);
    expect(await commander(detail.client, { quantite: 60000 }, code)).toMatchObject({ remise: 12000, total: 48000 });
    expect(await codeUtilise(code)).toBe(false);
  });

  it('panier_tarif renvoie les frais, le seuil et les paliers, même sans connexion', async () => {
    const anon = createClient(URL, ANON, { auth: { persistSession: false } });
    const { data } = await anon.rpc('panier_tarif');
    expect(data).toMatchObject({
      canal: 'detail', frais_livraison: 400, seuil_livraison_gratuite: 20000,
      paliers: [{ montant: 15000, pourcentage: 5 }, { montant: 20001, pourcentage: 10 }, { montant: 50001, pourcentage: 20 }],
    });
  });

  it('manager, client et anonyme ne peuvent rien modifier', async () => {
    const anon = createClient(URL, ANON, { auth: { persistSession: false } });
    for (const c of [manager.client, detail.client, anon]) {
      const { error } = await c.rpc('modifier_parametres', { p_valeurs: { frais_livraison: 1 } });
      expect(error).not.toBeNull();
    }
    expect(await lireValeur('frais_livraison')).toBe(400);
  });

  it('admin : modification prise en compte à la commande suivante', async () => {
    const { error } = await adminS.client.rpc('modifier_parametres', { p_valeurs: { frais_livraison: 650 } });
    expect(error).toBeNull();
    expect((await commander(detail.client, { quantite: 100 })).total).toBe(750);
    await adminS.client.rpc('modifier_parametres', { p_valeurs: { frais_livraison: 400 } });
  });

  it('admin : valeurs incohérentes ou clé inconnue refusées, rien n’est enregistré', async () => {
    const essais = [
      { frais_livraison: 1, promo_palier1_montant: 30000 },
      { frais_livraison: 1, promo_palier2_pourcentage: 101 },
      { frais_livraison: 1, cle_inconnue: 1 },
    ];
    for (const p_valeurs of essais) {
      expect((await adminS.client.rpc('modifier_parametres', { p_valeurs })).error).not.toBeNull();
    }
    expect(await lireValeur('frais_livraison')).toBe(400);
    expect(await lireValeur('promo_palier1_montant')).toBe(15000);
  });
});
