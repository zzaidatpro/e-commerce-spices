'use server';

import { cookies } from 'next/headers';
import { createClient } from '@repo/database/server';
import { AUTH_COOKIE_NAME } from '@repo/database';

export async function logoutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: 'local' });

  const store = await cookies();
  for (const c of store.getAll()) {
    if (c.name.startsWith(AUTH_COOKIE_NAME) || /^sb-.*-auth-token/.test(c.name)) {
      store.delete(c.name);
    }
  }
}