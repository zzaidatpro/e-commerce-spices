import { type NextRequest } from 'next/server';
import { guardRequest } from '@repo/auth';
import { authCookieOptions } from '@repo/database';

export function middleware(request: NextRequest) {
  return guardRequest(request, {
    allowedRoles: ['admin', 'manager'],
    routeRules: [
      { prefix: '/admin/settings', roles: ['admin'] },
      { prefix: '/admin/users', roles: ['admin'] },
      { prefix: '/admin/settings', roles: ['admin'] },

    ],
    loginPath: '/login',
    forbiddenPath: '/unauthorized',
    cookieOptions: authCookieOptions(),
  });
}

export const config = {
   matcher: [
    '/((?!login|register|unauthorized|auth|callback|resetPassword|password-recovery|_next/static|_next/image|favicon.ico).*)',
  ],
};