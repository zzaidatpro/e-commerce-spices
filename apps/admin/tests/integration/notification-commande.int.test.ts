import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const URL = process.env.SUPABASE_URL!;
const ANON = process.env.SUPABASE_ANON_KEY!;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const PWD = 'Test-1234-secure';

const admin = createClient(URL, SERVICE, { auth: { persistSession: false } });
const suffixe = Date.now().toString(36);
const crees: string[] = [];

async function creer(role: 'client' | 'manager', tarif: 'detail' | 'gros') {
  const email = `notif-cmd-${suffixe}-${crees.length}@test.local`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: PWD, email_confirm: true });
  if (error) throw error;
  crees.push(data.user.id);
  const { error: errProfil } = await admin.from('profiles').upsert({
    id: data.user.id, email, nom: 'Test', prenom: 'Notif', role, status: 'approved', type_tarif: tarif,
  });
  if (errProfil) throw errProfil;
  const c = createClient(URL, ANON, { auth: { persistSession: false } });
  const { error: errSession } = await c.auth.signInWithPassword({ email, password: PWD });
  if (errSession) throw errSession;
  return { id: data.user.id, client: c };
}

describe('notification « Nouvelle commande »', () => {
  let detail: { id: string; client: SupabaseClient };
  let gros: { id: string; client: SupabaseClient };
  let managerId: string;
  let produitId: string;
  let offreId: string;

  const commander = (c: SupabaseClient, items: object[], promo: string | null = null) =>
    c.rpc('create_order', {
      p_type_lieu: 'maison', p_adresse: 'Alger', p_url: null, p_items: items, p_promo: promo,
    });

  // Notifications reçues par le manager de test pour cette commande, et la commande
  async function resultat(orderId: string) {
    const [n, o] = await Promise.all([
      admin.from('notifications').select('corps').eq('destinataire_id', managerId).eq('lien', `/admin/orders/${orderId}`),
      admin.from('orders').select('total, remise, sous_total_ht, tva_montant').eq('id', orderId).single(),
    ]);
    if (n.error) throw n.error;
    if (o.error) throw o.error;
    return { corps: n.data.map((x) => x.corps as string), commande: o.data };
  }

  beforeAll(async () => {
    if (!URL.includes('127.0.0.1') && !URL.includes('localhost')) {
      throw new Error('Tests d\'intégration refusés hors instance locale.');
    }
    managerId = (await creer('manager', 'detail')).id;
    detail = await creer('client', 'detail');
    gros = await creer('client', 'gros');

    const { data: produit, error } = await admin
      .from('produits')
      .insert({
        nom: `Produit notif ${suffixe}`, slug: `notif-${suffixe}`,
        prix_unitaire: 250, stock: 1_000_000, poids_unitaire: 100, unite_base: 'g',
      })
      .select('id').single();
    if (error) throw error;
    produitId = produit.id;

    const { data: offre, error: errOffre } = await admin
      .from('conditionnements')
      .insert({ produit_id: produitId, tarif: 'gros', libelle: 'Sac 5 kg', prix: 12000, quantite_base: 5000, actif: true })
      .select('id').single();
    if (errOffre) throw errOffre;
    offreId = offre.id;
  });

  afterAll(async () => {
    const { data: commandes } = await admin.from('orders').select('id').in('client_id', crees);
    const ids = (commandes ?? []).map((c) => c.id);
    await admin.from('notifications').delete().in('lien', ids.map((id) => `/admin/orders/${id}`));
    await admin.from('order_items').delete().eq('produit_id', produitId);
    await admin.from('orders').delete().in('id', ids);
    await admin.from('produits').delete().eq('id', produitId);
    for (const id of crees) await admin.auth.admin.deleteUser(id);
  });

  it('détail : affiche le total avec la livraison, une seule fois', async () => {
    const { data, error } = await commander(detail.client, [{ produit_id: produitId, quantite: 2 }]);
    expect(error).toBeNull();
    const { corps, commande } = await resultat(data as string);
    expect(Number(commande.total)).toBeGreaterThan(500); // 2 × 250 + frais de livraison
    expect(corps).toEqual([`${Number(commande.total).toFixed(2)} DA`]);
  });

  it('détail : affiche le total après la remise du code promo', async () => {
    const code = `NOTIF${suffixe}`.toUpperCase();
    const { error: errPromo } = await admin.from('promo_codes').insert({
      code, profile_id: detail.id, pourcentage: 10, expires_at: new Date(Date.now() + 86_400_000).toISOString(),
    });
    expect(errPromo).toBeNull();
    const { data, error } = await commander(detail.client, [{ produit_id: produitId, quantite: 2 }], code);
    expect(error).toBeNull();
    const { corps, commande } = await resultat(data as string);
    expect(Number(commande.remise)).toBe(50);
    expect(corps).toEqual([`${Number(commande.total).toFixed(2)} DA`]);
  });

  it('gros : affiche le total TTC', async () => {
    const { data, error } = await commander(gros.client, [
      { produit_id: produitId, conditionnement_id: offreId, quantite: 20 },
    ]);
    expect(error).toBeNull();
    const { corps, commande } = await resultat(data as string);
    expect(Number(commande.tva_montant)).toBeGreaterThan(0);
    expect(Number(commande.total)).toBe(Number(commande.sous_total_ht) + Number(commande.tva_montant));
    expect(corps).toEqual([`${Number(commande.total).toFixed(2)} DA`]);
  });

  it('commande refusée : aucune notification', async () => {
    const compter = async () => {
      const { count, error } = await admin
        .from('notifications').select('id', { count: 'exact', head: true }).eq('destinataire_id', managerId);
      if (error) throw error;
      return count;
    };
    const avant = await compter();
    const { error } = await commander(detail.client, [{ produit_id: produitId, quantite: 1_000_000 }]);
    expect(error?.message).toContain('Stock insuffisant');
    expect(await compter()).toBe(avant);
  });
});
