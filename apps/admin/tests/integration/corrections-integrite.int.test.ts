import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const URL = process.env.SUPABASE_URL!;
const ANON = process.env.SUPABASE_ANON_KEY!;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const PWD = 'Test-1234-secure';
const STOCK_DEPART = 1_000_000;

const admin = createClient(URL, SERVICE, { auth: { persistSession: false } });
const suffixe = Date.now().toString(36);
const crees: string[] = [];

type Session = { id: string; client: SupabaseClient };

async function creer(role: string, type_tarif = 'detail'): Promise<Session> {
  const email = `integrite-${role}-${suffixe}-${crees.length}@test.local`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: PWD, email_confirm: true });
  if (error) throw error;
  crees.push(data.user.id);
  const { error: errProfil } = await admin.from('profiles').upsert({
    id: data.user.id, email, nom: 'Test', prenom: role, role, status: 'approved', type_tarif,
  });
  if (errProfil) throw errProfil;

  const client = createClient(URL, ANON, { auth: { persistSession: false } });
  const { error: errConnexion } = await client.auth.signInWithPassword({ email, password: PWD });
  if (errConnexion) throw errConnexion;
  return { id: data.user.id, client };
}

describe('intégrité : stock, ventes, avis, comptes bloqués', () => {
  let detail: Session;
  let gros: Session;
  let manager: Session;
  let adminS: Session;
  let produitId: string;
  let offreId: string;

  beforeAll(async () => {
    if (!URL.includes('127.0.0.1') && !URL.includes('localhost')) {
      throw new Error("Tests d'intégration refusés hors instance locale.");
    }
    detail = await creer('client');
    gros = await creer('client', 'gros');
    manager = await creer('manager');
    adminS = await creer('admin');

    const { data: produit, error } = await admin
      .from('produits')
      .insert({
        nom: `Intégrité ${suffixe}`, slug: `integrite-${suffixe}`, prix_unitaire: 1000,
        stock: STOCK_DEPART, poids_unitaire: 100, unite_base: 'g',
      })
      .select('id')
      .single();
    if (error) throw error;
    produitId = produit.id;

    const { data: offre, error: errOffre } = await admin
      .from('conditionnements')
      .insert({ produit_id: produitId, tarif: 'gros', libelle: 'Sac 5 kg', prix: 12000, quantite_base: 5000, actif: true })
      .select('id')
      .single();
    if (errOffre) throw errOffre;
    offreId = offre.id;
  });

  afterAll(async () => {
    await admin.from('rates').delete().eq('produit_id', produitId);
    const { data: commandes } = await admin.from('orders').select('id').in('client_id', crees);
    const ids = (commandes ?? []).map((c) => c.id);
    await admin.from('retours').delete().in('order_id', ids);
    await admin.from('order_items').delete().in('order_id', ids);
    await admin.from('orders').delete().in('id', ids);
    await admin.from('produits').delete().eq('id', produitId);
    for (const id of crees) await admin.auth.admin.deleteUser(id);
  });

  async function stock(): Promise<number> {
    const { data, error } = await admin.from('produits').select('stock').eq('id', produitId).single();
    if (error) throw error;
    return Number(data.stock);
  }

  async function commander(s: Session, quantite: number, conditionnement_id?: string): Promise<string> {
    const { data, error } = await s.client.rpc('create_order', {
      p_type_lieu: 'depot', p_adresse: '12 rue de la Liberté, Alger', p_url: '',
      p_items: [{ produit_id: produitId, quantite, conditionnement_id }],
    });
    if (error) throw error;
    return data as string;
  }

  async function forcerStatut(id: string, champs: Record<string, unknown>) {
    const { error } = await admin.from('orders').update(champs).eq('id', id);
    if (error) throw error;
  }

  it('annuler rend le stock exact, une seule fois, sans changer le total', async () => {
    const avant = await stock();
    const id = await commander(detail, 2);
    expect(await stock()).toBe(avant - 200);
    const { data: cmd } = await admin.from('orders').select('total').eq('id', id).single();

    for (let i = 0; i < 2; i++) {
      await manager.client.from('orders').update({ statut: 'annulée' }).eq('id', id);
      expect(await stock()).toBe(avant);
    }
    const { data: apres } = await admin.from('orders').select('total, statut').eq('id', id).single();
    expect(apres).toEqual({ total: cmd!.total, statut: 'annulée' });
  });

  it('annuler une commande gros rend le poids du conditionnement', async () => {
    const avant = await stock();
    const id = await commander(gros, 13, offreId);
    expect(await stock()).toBe(avant - 65_000);
    const { error } = await manager.client.from('orders').update({ statut: 'annulée' }).eq('id', id);
    expect(error).toBeNull();
    expect(await stock()).toBe(avant);
  });

  it('un avis exige un achat, y compris après confirmation de la vente', async () => {
    const acheteur = await creer('client');
    const avis = { client_id: acheteur.id, produit_id: produitId, note: 5 };
    const { error: refus } = await acheteur.client.from('rates').insert(avis);
    expect(refus?.code).toBe('42501');

    const id = await commander(acheteur, 1);
    await forcerStatut(id, { statut: 'confirmée', vente_confirmee_at: new Date().toISOString() });
    const { error } = await acheteur.client.from('rates').insert(avis);
    expect(error).toBeNull();
  });

  it('les ventes confirmées comptent dans les statistiques', async () => {
    const lire = async () => {
      const { data, error } = await manager.client.rpc('meilleures_ventes', { p_periode: 'mois', p_limit: 10_000 });
      if (error) throw error;
      const ligne = (data as { produit_id: string; quantite_vendue: number }[]).find((l) => l.produit_id === produitId);
      const { data: jours, error: errJours } = await manager.client.rpc('ventes_par_jour');
      if (errJours) throw errJours;
      const commandes = (jours as { nb_commandes: number }[]).reduce((n, j) => n + Number(j.nb_commandes), 0);
      return { quantite: Number(ligne?.quantite_vendue ?? 0), commandes };
    };
    const avant = await lire();
    const id = await commander(detail, 3);
    await forcerStatut(id, { statut: 'confirmée', vente_confirmee_at: new Date().toISOString() });
    const apres = await lire();
    expect(apres).toEqual({ quantite: avant.quantite + 3, commandes: avant.commandes + 1 });
  });

  it('un retour remboursé remet le poids en stock', async () => {
    const avant = await stock();
    const id = await commander(detail, 2);
    await forcerStatut(id, { statut: 'confirmée', vente_confirmee_at: new Date().toISOString() });

    const { data: retour, error } = await manager.client.rpc('demander_retour', { p_order: id, p_motif: 'Sachet abîmé' });
    expect(error).toBeNull();
    expect((await manager.client.rpc('decider_retour', { p_retour: retour, p_accepte: true })).error).toBeNull();
    const { error: errRemb } = await adminS.client.rpc('rembourser_retour', {
      p_retour: retour, p_montant: 100, p_reference: 'TEST', p_stock_remis: true,
    });
    expect(errRemb).toBeNull();
    expect(await stock()).toBe(avant);
  });

  it('un compte bloqué perd ses droits avec sa session encore ouverte', async () => {
    for (const [role, fonction] of [['manager', 'est_staff'], ['admin', 'est_admin'], ['livreur', 'est_livreur']]) {
      const s = await creer(role);
      expect((await s.client.rpc(fonction)).data).toBe(true);
      await admin.from('profiles').update({ status: 'blocked' }).eq('id', s.id);
      expect((await s.client.rpc(fonction)).data).toBe(false);
    }
  });
});
