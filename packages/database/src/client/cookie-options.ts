import type { CookieOptionsWithName } from '@supabase/ssr';
import { AUTH_COOKIE_NAME } from './constants';

export function authCookieOptions(): CookieOptionsWithName {
  return {
    name: AUTH_COOKIE_NAME,
    path: '/',
    sameSite: 'lax',
    // Lecture de session passe par le serveur
    // Plus de client navigateur.
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
  };
}
