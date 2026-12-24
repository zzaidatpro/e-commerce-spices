import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const URL = process.env.SUPABASE_URL!;
const ANON = process.env.SUPABASE_ANON_KEY!;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const PWD = 'Test-1234-secure';

const admin = createClient(URL, SERVICE, { auth: { persistSession: false } });
const suffixe = Date.now().toString(36);
const crees: string[] = [];

type Compte = { id: string; email: string };

async function creer(role: 'admin' | 'manager'): Promise<Compte> {
  const email = `${role}-pro-${suffixe}-${crees.length}@test.local`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: PWD,
    email_confirm: true,
  });
  if (error) throw error;
  crees.push(data.user.id);

  const { error: errProfil } = await admin.from('profiles').upsert({
    id: data.user.id,
    email,
    nom: 'Test',
    prenom: role,
    role,
    status: 'approved',
  });
  if (errProfil) throw errProfil;

  return { id: data.user.id, email };
}

async function connecte(email: string): Promise<SupabaseClient> {
  const c = createClient(URL, ANON, { auth: { persistSession: false } });
  const { error } = await c.auth.signInWithPassword({ email, password: PWD });
  if (error) throw error;
  return c;
}

// Le compte est créé à l'inscription, puis la demande est soumise depuis sa session
async function creerCompteEtDemande(email: string) {
  const { data: compte, error: errCompte } = await admin.auth.admin.createUser({
    email,
    password: PWD,
    email_confirm: true,
  });
  if (errCompte) throw errCompte;
  crees.push(compte.user.id);

  const session = await connecte(email);
  const { data: reference, error } = await session.rpc('soumettre_demande_pro', {
    p_donnees: { ...DONNEES_VALIDES },
  });
  if (error) throw error;

  return {
    profileId: compte.user.id,
    reference: reference as string,
    session,
  };
}

const DONNEES_VALIDES = {
  raison_sociale: 'Épicerie Test SARL',
  prenom: 'Contact',
  nom: 'Test',
  telephone: '0550123456',
  adresse: '12 rue de la Liberté',
  wilaya: 'Alger',
  activite: 'Grossiste en épices',
  nif: '123456789012345',
  nis: '987654321098765',
  num_rc: 'RC-2026-0001',
  rib: '12345678901234567890',
  site_web: '',
};

describe('demandes professionnelles : traitement admin', () => {
  let admin_s: SupabaseClient;
  let manager_s: SupabaseClient;
  let demandeId: string;
  let demandeCorrigeeId: string;
  let profilCorrige: string;
  let sessionCorrige: SupabaseClient;
  let referenceCorrigee: string;

  beforeAll(async () => {
    const compteAdmin = await creer('admin');
    const compteManager = await creer('manager');
    admin_s = await connecte(compteAdmin.email);
    manager_s = await connecte(compteManager.email);

    const a = await creerCompteEtDemande(`pro-a-${suffixe}@test.local`);
    expect(a.reference).toMatch(/^PRO-/);
    const { data: ligneA } = await admin
      .from('demandes_pro')
      .select('id')
      .eq('reference', a.reference)
      .single();
    demandeId = ligneA!.id;

    const b = await creerCompteEtDemande(`pro-b-${suffixe}@test.local`);
    const { data: ligneB } = await admin
      .from('demandes_pro')
      .select('id')
      .eq('reference', b.reference)
      .single();
    demandeCorrigeeId = ligneB!.id;
    profilCorrige = b.profileId;
    sessionCorrige = b.session;
    referenceCorrigee = b.reference;
  });

  afterAll(async () => {
    await admin.from('demandes_pro').delete().like('email', `%-${suffixe}@test.local`);
    for (const id of crees) await admin.auth.admin.deleteUser(id);
  });

  it('un manager ne peut pas marquer les documents reçus', async () => {
    const { error } = await manager_s.rpc('marquer_documents_recus', { p_demande: demandeId });
    expect(error).not.toBeNull();
  });

  it('un manager ne peut pas demander une correction', async () => {
    const { error } = await manager_s.rpc('demander_correction', {
      p_demande: demandeId,
      p_anomalies: 'Anomalie de test',
    });
    expect(error).not.toBeNull();
  });

  it('l’admin marque les documents reçus', async () => {
    const { error } = await admin_s.rpc('marquer_documents_recus', { p_demande: demandeId });
    expect(error).toBeNull();

    const { data } = await admin.from('demandes_pro').select('statut').eq('id', demandeId).single();
    expect(data!.statut).toBe('documents_recus');
  });

  it('l’approbation est refusée hors documents_recus', async () => {
    const { error } = await admin_s.rpc('approuver_demande_pro', {
      p_demande: demandeCorrigeeId,
      p_profile: profilCorrige,
    });
    expect(error).not.toBeNull();
    expect(error!.message).toMatch(/documents non reçus/);
  });

  it('l’admin demande une correction : statut en_correction, anomalie enregistrée', async () => {
    const { error } = await admin_s.rpc('demander_correction', {
      p_demande: demandeCorrigeeId,
      p_anomalies: 'Le RIB ne correspond pas au titulaire',
    });
    expect(error).toBeNull();

    const { data } = await admin
      .from('demandes_pro')
      .select('statut, anomalies')
      .eq('id', demandeCorrigeeId)
      .single();
    expect(data!.statut).toBe('en_correction');
    expect(data!.anomalies).toBe('Le RIB ne correspond pas au titulaire');
  });

  it('un refus sans motif suffisant est refusé', async () => {
    const { error } = await admin_s.rpc('refuser_demande', {
      p_demande: demandeId,
      p_motif: 'abc',
    });
    expect(error).not.toBeNull();
  });

  it('la resoumission après correction garde la même référence', async () => {
    const { data: apres, error } = await sessionCorrige.rpc('soumettre_demande_pro', {
      p_donnees: { ...DONNEES_VALIDES, rib: '20000000000000000001' },
    });
    expect(error, error?.message).toBeNull();
    expect(apres).toBe(referenceCorrigee);

    const { data } = await admin.from('demandes_pro').select('statut').eq('id', demandeCorrigeeId).single();
    expect(data!.statut).toBe('soumise');
  });
});