import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL!;
const ANON = process.env.SUPABASE_ANON_KEY!;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const PWD = process.env.TEST_PASSWORD!; // défini dans .env.test, jamais en dur

const admin = createClient(SUPABASE_URL, SERVICE, { auth: { persistSession: false } });
const suffixe = Date.now().toString(36);
const crees: string[] = [];
const commandes: string[] = [];

function verifier<T>(data: T | null | undefined, error: { message: string } | null, contexte: string): T {
  if (error) throw new Error(`${contexte} : ${error.message}`);
  if (data === null || data === undefined) throw new Error(`${contexte} : aucune donnée renvoyée`);
  return data;
}

function verifierErreur(error: { message: string } | null, contexte: string): void {
  if (error) throw new Error(`${contexte} : ${error.message}`);
}

async function creer(tarif: 'detail' | 'gros', prenom: string) {
  const email = `${tarif}-tva-${suffixe}-${crees.length}@test.local`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: PWD, email_confirm: true });
  const utilisateur = verifier(data?.user ?? null, error, 'createUser');
  crees.push(utilisateur.id);

  const { error: errProfil } = await admin.from('profiles').upsert({
    id: utilisateur.id, email, nom: 'Test', prenom,
    role: 'client', status: 'approved', type_tarif: tarif,
  });
  verifierErreur(errProfil, 'upsert profil');
  return { id: utilisateur.id, email };
}

async function connecte(email: string): Promise<SupabaseClient> {
  const c = createClient(SUPABASE_URL, ANON, { auth: { persistSession: false } });
  const { error } = await c.auth.signInWithPassword({ email, password: PWD });
  verifierErreur(error, 'signIn');
  return c;
}

async function creerCommande(clientId: string, total: number): Promise<string> {
  const { data, error } = await admin
    .from('orders')
    .insert({ client_id: clientId, statut: 'en_attente', total })
    .select('id')
    .single();
  const id = verifier(data, error, 'insert orders').id;
  commandes.push(id);
  return id;
}

async function ajouterLigne(orderId: string, produitId: string, quantite: number) {
  const { error } = await admin.from('order_items').insert({
    order_id: orderId, produit_id: produitId, quantite, prix_facture: 1000,
  });
  verifierErreur(error, 'insert order_items');
}

describe('TVA et panier gros', () => {
  let detail: { id: string; email: string };
  let gros: { id: string; email: string };
  let detailS: SupabaseClient;
  let grosS: SupabaseClient;
  let produitId: string;

  beforeAll(async () => {
    if (!SUPABASE_URL.includes('127.0.0.1') && !SUPABASE_URL.includes('localhost')) {
      throw new Error('Tests d\'intégration refusés hors instance locale.');
    }

    detail = await creer('detail', 'Detail');
    gros = await creer('gros', 'Gros');
    detailS = await connecte(detail.email);
    grosS = await connecte(gros.email);

    const { data, error } = await admin
      .from('produits')
      .insert({ nom: `Produit TVA ${suffixe}`, slug: `tva-${suffixe}`, prix_unitaire: 1000, stock: 100000 })
      .select('id')
      .single();
    produitId = verifier(data, error, 'insert produits').id;
  });

  afterAll(async () => {
    // Ordre : lignes, commandes, produit, comptes (les clés étrangères l'imposent)
    if (commandes.length) {
      await admin.from('order_items').delete().in('order_id', commandes);
      await admin.from('orders').delete().in('id', commandes);
    }
    await admin.from('produits').delete().eq('id', produitId);
    for (const id of crees) await admin.auth.admin.deleteUser(id);
  });

  it('panier_tarif : le compte gros reçoit le canal gros et le taux', async () => {
    const { data, error } = await grosS.rpc('panier_tarif');
    verifierErreur(error, 'panier_tarif');
    expect((data as { canal: string }).canal).toBe('gros');
    expect((data as { tva_taux: number }).tva_taux).toBe(19);
  });

  it('panier_tarif : un invité reçoit le canal détail', async () => {
    const anon = createClient(SUPABASE_URL, ANON, { auth: { persistSession: false } });
    const { data, error } = await anon.rpc('panier_tarif');
    verifierErreur(error, 'panier_tarif invité');
    expect((data as { canal: string }).canal).toBe('detail');
  });

  it('un client détail ne peut pas appeler appliquer_tva_commande', async () => {
    const { error } = await detailS.rpc('appliquer_tva_commande', { p_order: crypto.randomUUID() });
    expect(error).not.toBeNull();
    expect(error!.message).toContain('permission denied');
  });

  it('commande gros : TVA calculée sur le HT, total TTC calculé à partir du HT', async () => {
    const cmd = await creerCommande(gros.id, 100000);
    await ajouterLigne(cmd, produitId, 100);

    const { error: errTva } = await admin.rpc('appliquer_tva_commande', { p_order: cmd });
    verifierErreur(errTva, 'appliquer_tva_commande');

    const data = verifier(
      (await admin.from('orders').select('canal, tva_taux, sous_total_ht, tva_montant, total').eq('id', cmd).single()).data,
      null,'lecture commande',
    );
    expect(data!.canal).toBe('gros');
    expect(Number(data!.sous_total_ht)).toBe(100000);
    expect(Number(data!.tva_montant)).toBe(19000);
    expect(Number(data!.total)).toBe(119000);
  });

  it('appliquer_tva_commande est idempotente', async () => {
    const cmd = await creerCommande(gros.id, 50000);
    await ajouterLigne(cmd, produitId, 50);

    const r1 = await admin.rpc('appliquer_tva_commande', { p_order: cmd });
    verifierErreur(r1.error, 'premier appel');
    const r2 = await admin.rpc('appliquer_tva_commande', { p_order: cmd });
    verifierErreur(r2.error, 'second appel');

    const data = verifier(
      (await admin.from('orders').select('total, tva_montant').eq('id', cmd).single()).data,
      null, 'lecture commande',
    );
    expect(Number(data!.tva_montant)).toBe(9500);
    expect(Number(data!.total)).toBe(59500);
  });

  it('commande détail : aucune TVA, total inchangé', async () => {
    const cmd = await creerCommande(detail.id, 5000);

    const { error } = await admin.rpc('appliquer_tva_commande', { p_order: cmd });
    verifierErreur(error, 'appliquer_tva_commande');

    const data = verifier(
      (await admin.from('orders').select('canal, tva_montant, total').eq('id', cmd).single()).data,
      null, 'lecture commande',
    );
    expect(data!.canal).toBe('detail');
    expect(data!.tva_montant).toBeNull();
    expect(Number(data!.total)).toBe(5000);
  });

  it('le taux figé sur une commande ne change pas quand le réglage change', async () => {
    const cmd = await creerCommande(gros.id, 100000);
    await ajouterLigne(cmd, produitId, 100);
    const { error: errCalc } = await admin.rpc('appliquer_tva_commande', { p_order: cmd });
    verifierErreur(errCalc, 'appliquer_tva_commande');

    let tauxFige: number;
    try {
      const { error: errSet } = await admin.from('parametres_site').update({ valeur: 20 }).eq('cle', 'tva_taux');
      verifierErreur(errSet, 'passage du réglage à 20');

      const data = verifier(
        (await admin.from('orders').select('tva_taux').eq('id', cmd).single()).data,
        null, 'lecture commande',
      );
      tauxFige = Number(data!.tva_taux);
    } finally {
      // Restauration même en cas d'échec, pour ne pas polluer les autres tests
      await admin.from('parametres_site').update({ valeur: 19 }).eq('cle', 'tva_taux');
    }

    expect(tauxFige).toBe(19);
  });
});