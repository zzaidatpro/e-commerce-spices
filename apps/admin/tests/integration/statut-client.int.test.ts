import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const URL = process.env.SUPABASE_URL!;
const ANON = process.env.SUPABASE_ANON_KEY!;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const PWD = 'Test-1234-secure';

// L'action lit la session dans les cookies : on lui fournit une vraie session de test
const session = vi.hoisted(() => ({ client: null as unknown }));
vi.mock('@repo/database/server', () => ({ createClient: async () => session.client }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

import { changerStatutClientAction } from '@/actions/actionClients';

const service = createClient(URL, SERVICE, { auth: { persistSession: false } });
const suffixe = Date.now().toString(36);
const crees: string[] = [];

async function creer(role: 'admin' | 'manager' | 'client', status: 'approved' | 'pending') {
  const email = `${role}-statut-${suffixe}-${crees.length}@test.local`;
  const { data, error } = await service.auth.admin.createUser({ email, password: PWD, email_confirm: true });
  if (error) throw error;
  crees.push(data.user.id);
  const { error: errProfil } = await service.from('profiles').upsert({
    id: data.user.id, email, nom: 'Test', prenom: role, role, status,
  });
  if (errProfil) throw errProfil;

  const c = createClient(URL, ANON, { auth: { persistSession: false } });
  const { error: errSession } = await c.auth.signInWithPassword({ email, password: PWD });
  if (errSession) throw errSession;
  return { id: data.user.id, client: c };
}

async function statut(id: string) {
  const { data, error } = await service.from('profiles').select('status').eq('id', id).single();
  if (error) throw error;
  return data.status;
}

describe('changement de statut d\'un client', () => {
  let adminS: { id: string; client: SupabaseClient };
  let managerS: { id: string; client: SupabaseClient };
  let clientS: { id: string; client: SupabaseClient };

  beforeAll(async () => {
    if (!URL.includes('127.0.0.1') && !URL.includes('localhost')) {
      throw new Error('Tests d\'intégration refusés hors instance locale.');
    }
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', URL);
    adminS = await creer('admin', 'approved');
    managerS = await creer('manager', 'approved');
    clientS = await creer('client', 'pending');
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    for (const id of crees) await service.auth.admin.deleteUser(id);
  });

  it('un manager ou un client ne peut pas activer un compte', async () => {
    for (const s of [managerS, clientS]) {
      session.client = s.client;
      expect(await changerStatutClientAction(clientS.id, 'approved')).toHaveProperty('error');
    }
    expect(await statut(clientS.id)).toBe('pending');
  });

  it('un admin active puis bloque un client', async () => {
    session.client = adminS.client;
    expect(await changerStatutClientAction(clientS.id, 'approved')).toEqual({ success: true });
    expect(await statut(clientS.id)).toBe('approved');
    expect(await changerStatutClientAction(clientS.id, 'blocked')).toEqual({ success: true });
    expect(await statut(clientS.id)).toBe('blocked');
  });

  it('l\'action ne touche pas un compte staff', async () => {
    session.client = adminS.client;
    expect(await changerStatutClientAction(managerS.id, 'blocked')).toEqual({ error: 'Client introuvable.' });
    expect(await statut(managerS.id)).toBe('approved');
  });
});
