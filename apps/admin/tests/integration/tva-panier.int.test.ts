import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';


const URL = process.env.SUPABASE_URL!;
const ANON = process.env.SUPABASE_ANON_KEY!;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const PWD = 'Test-1234-secure';

const admin = createClient(URL, SERVICE, { auth: { persistSession: false } });
const suffixe = Date.now().toString(36);
const crees: string[] = [];

async function creer(tarif: 'detail' | 'gros', prenom: string) {
  const email = `${tarif}-tva-${suffixe}-${crees.length}@test.local`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: PWD, email_confirm: true });
  if (error) throw error;
  crees.push(data.user.id);
  await admin.from('profiles').upsert({
    id: data.user.id, email, nom: 'Test', prenom,
    role: 'client', status: 'approved', type_tarif: tarif,
  });
  return { id: data.user.id, email };
}

async function connecte(email: string): Promise<SupabaseClient> {
  const c = createClient(URL, ANON, { auth: { persistSession: false } });
  const { error } = await c.auth.signInWithPassword({ email, password: PWD });
  if (error) throw error;
  return c;
}

describe('TVA et panier gros', () => {
  let detail: { id: string; email: string };
  let gros: { id: string; email: string };
  let detailS: SupabaseClient;
  let grosS: SupabaseClient;
  let produitId: string;

  beforeAll(async () => {
    detail = await creer('detail', 'Detail');
    gros = await creer('gros', 'Gros');
    detailS = await connecte(detail.email);
    grosS = await connecte(gros.email);

    const { data, error } = await admin
      .from('produits')
      .insert({ nom: `Produit TVA ${suffixe}`, slug: `tva-${suffixe}`, prix_unitaire: 1000, stock: 100000 })
      .select('id')
      .single();
    if (error) throw error;
    produitId = data.id;
  });

  afterAll(async () => {
    await admin.from('produits').delete().eq('id', produitId);
    for (const id of crees) await admin.auth.admin.deleteUser(id);
  });

  it('panier_tarif : le compte gros reçoit le canal gros et le taux', async () => {
    const { data, error } = await grosS.rpc('panier_tarif');
    expect(error).toBeNull();
    expect((data as { canal: string }).canal).toBe('gros');
    expect((data as { tva_taux: number }).tva_taux).toBe(19);
  });

  it('panier_tarif : un invité reçoit le canal détail', async () => {
    const anon = createClient(URL, ANON, { auth: { persistSession: false } });
    const { data } = await anon.rpc('panier_tarif');
    expect((data as { canal: string }).canal).toBe('detail');
  });

  it('un client détail ne peut pas appeler appliquer_tva_commande', async () => {
    const { error } = await detailS.rpc('appliquer_tva_commande', { p_order: crypto.randomUUID() });
    expect(error).not.toBeNull();
  });

  it('commande gros : TVA calculée sur le HT, total passé en TTC', async () => {
    // Commande créée directement : la règle appliquer_tva_commande est testée à part
    const { data: cmd, error } = await admin
      .from('orders')
      .insert({ client_id: gros.id, statut: 'en_attente', total: 100000 })
      .select('id')
      .single();
    if (error) throw error;

    await admin.from('order_items').insert({
      order_id: cmd.id, produit_id: produitId, quantite: 100, prix_facture: 1000,
    });

    const { error: errTva } = await admin.rpc('appliquer_tva_commande', { p_order: cmd.id });
    expect(errTva).toBeNull();

    const { data } = await admin
      .from('orders')
      .select('canal, tva_taux, sous_total_ht, tva_montant, total')
      .eq('id', cmd.id)
      .single();
    expect(data!.canal).toBe('gros');
    expect(Number(data!.sous_total_ht)).toBe(100000);
    expect(Number(data!.tva_montant)).toBe(19000);
    expect(Number(data!.total)).toBe(119000);
  });

  it('appliquer_tva_commande est idempotente', async () => {
    const { data: cmd } = await admin
      .from('orders')
      .insert({ client_id: gros.id, statut: 'en_attente', total: 50000 })
      .select('id')
      .single();
    await admin.from('order_items').insert({
      order_id: cmd!.id, produit_id: produitId, quantite: 50, prix_facture: 1000,
    });

    await admin.rpc('appliquer_tva_commande', { p_order: cmd!.id });
    await admin.rpc('appliquer_tva_commande', { p_order: cmd!.id });

    const { data } = await admin.from('orders').select('total, tva_montant').eq('id', cmd!.id).single();
    expect(Number(data!.tva_montant)).toBe(9500);
    expect(Number(data!.total)).toBe(59500);
  });

  it('commande détail : aucune TVA, total inchangé', async () => {
    const { data: cmd } = await admin
      .from('orders')
      .insert({ client_id: detail.id, statut: 'en_attente', total: 5000 })
      .select('id')
      .single();
    await admin.rpc('appliquer_tva_commande', { p_order: cmd!.id });

    const { data } = await admin.from('orders').select('canal, tva_montant, total').eq('id', cmd!.id).single();
    expect(data!.canal).toBe('detail');
    expect(data!.tva_montant).toBeNull();
    expect(Number(data!.total)).toBe(5000);
  });

  it('le taux figé sur une commande ne change pas quand le réglage change', async () => {
    const { data: cmd } = await admin
      .from('orders')
      .insert({ client_id: gros.id, statut: 'en_attente', total: 100000 })
      .select('id')
      .single();
    await admin.from('order_items').insert({
      order_id: cmd!.id, produit_id: produitId, quantite: 100, prix_facture: 1000,
    });
    await admin.rpc('appliquer_tva_commande', { p_order: cmd!.id });

    await admin.from('parametres_site').update({ valeur: 20 }).eq('cle', 'tva_taux');
    const { data } = await admin.from('orders').select('tva_taux').eq('id', cmd!.id).single();
    await admin.from('parametres_site').update({ valeur: 19 }).eq('cle', 'tva_taux');

    expect(Number(data!.tva_taux)).toBe(19);
  });
});