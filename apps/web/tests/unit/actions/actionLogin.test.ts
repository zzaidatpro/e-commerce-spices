import { describe, it, expect, vi, beforeEach } from 'vitest';

// Connexion côté serveur (session httpOnly) : on simule le client serveur partagé
const mockSignInWithPassword = vi.fn();

vi.mock('@repo/database/server', () => ({
  createClient: async () => ({
    auth: { signInWithPassword: mockSignInWithPassword },
  }),
}));

import { connexionEnLigneAction } from '@/actions/actionAuthEnLigne';

describe('Action: connexionEnLigneAction', () => {
  beforeEach(() => mockSignInWithPassword.mockReset());

  it('connecte l’utilisateur avec des identifiants valides', async () => {
    mockSignInWithPassword.mockResolvedValueOnce({ data: { user: { id: '123' } }, error: null });

    const r = await connexionEnLigneAction('  test@example.com ', 'Password123!');

    expect(r).toEqual({ ok: true, connecte: true });
    expect(mockSignInWithPassword).toHaveBeenCalledWith({ email: 'test@example.com', password: 'Password123!' });
  });

  it('traduit l’erreur d’identifiants incorrects', async () => {
    mockSignInWithPassword.mockResolvedValueOnce({
      data: { user: null },
      error: { message: 'Invalid login credentials' },
    });

    const r = await connexionEnLigneAction('test@example.com', 'WrongPassword');

    expect(r).toEqual({ ok: false, message: 'Email ou mot de passe incorrect.' });
  });

  it('refuse les champs vides sans appeler Supabase', async () => {
    const r = await connexionEnLigneAction(' ', '');

    expect(r.ok).toBe(false);
    expect(mockSignInWithPassword).not.toHaveBeenCalled();
  });
});
