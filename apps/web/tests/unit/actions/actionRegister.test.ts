import { describe, it, expect, vi, beforeEach } from 'vitest';

// Inscription côté serveur (session httpOnly) : on simule le client serveur partagé
const mockSignUp = vi.fn();

vi.mock('@repo/database/server', () => ({
  createClient: async () => ({
    auth: { signUp: mockSignUp },
  }),
}));

import { inscriptionEnLigneAction } from '@/actions/actionAuthEnLigne';

describe('Action: inscriptionEnLigneAction', () => {
  beforeEach(() => mockSignUp.mockReset());

  it('ouvre la session quand la confirmation e-mail est désactivée', async () => {
    mockSignUp.mockResolvedValueOnce({ data: { user: { id: '123' }, session: { access_token: 't' } }, error: null });

    const r = await inscriptionEnLigneAction('test@example.com', 'Password123!', 'Password123!');

    expect(r).toMatchObject({ ok: true, connecte: true });
    expect(mockSignUp).toHaveBeenCalledWith({ email: 'test@example.com', password: 'Password123!' });
  });

  it('demande de confirmer l’e-mail quand aucune session n’est ouverte', async () => {
    mockSignUp.mockResolvedValueOnce({ data: { user: { id: '123' }, session: null }, error: null });

    const r = await inscriptionEnLigneAction('test@example.com', 'Password123!', 'Password123!');

    expect(r).toMatchObject({ ok: true, connecte: false });
  });

  it('retourne l’erreur Supabase', async () => {
    mockSignUp.mockResolvedValueOnce({ data: { user: null, session: null }, error: { message: 'Email déjà utilisé' } });

    const r = await inscriptionEnLigneAction('existing@example.com', 'Password123!', 'Password123!');

    expect(r).toEqual({ ok: false, message: 'Email déjà utilisé' });
  });

  it('refuse des mots de passe différents ou trop courts sans appeler Supabase', async () => {
    expect((await inscriptionEnLigneAction('a@b.fr', 'Password123!', 'Autre123!')).ok).toBe(false);
    expect((await inscriptionEnLigneAction('a@b.fr', 'court', 'court')).ok).toBe(false);
    expect(mockSignUp).not.toHaveBeenCalled();
  });
});
