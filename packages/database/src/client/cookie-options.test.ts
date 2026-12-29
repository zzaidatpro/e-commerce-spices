import { afterEach, describe, expect, it, vi } from 'vitest';
import { authCookieOptions } from './cookie-options';
import { sessionCookieOptions } from '../session-cookie';

afterEach(() => vi.unstubAllEnvs());

describe('authCookieOptions', () => {
  it('est toujours httpOnly', () => {
    expect(authCookieOptions().httpOnly).toBe(true);
  });

  it('active secure en production seulement', () => {
    vi.stubEnv('NODE_ENV', 'production');
    expect(authCookieOptions().secure).toBe(true);
    vi.stubEnv('NODE_ENV', 'development');
    expect(authCookieOptions().secure).toBe(false);
  });

  it('donne un cookie de session httpOnly une fois passé par setAll', () => {
    const transmis = { ...authCookieOptions(), maxAge: 400 * 24 * 60 * 60 };
    const ecrit = sessionCookieOptions(transmis, 'jeton');
    expect(ecrit.httpOnly).toBe(true);
    expect(ecrit.maxAge).toBeUndefined();
    expect(ecrit.sameSite).toBe('lax');
  });

  it('garde httpOnly sur la suppression du cookie (déconnexion)', () => {
    const ecrit = sessionCookieOptions({ ...authCookieOptions(), maxAge: 0 }, '');
    expect(ecrit.httpOnly).toBe(true);
    expect(ecrit.maxAge).toBe(0);
  });
});
