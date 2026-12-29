'use server';

import { createClient } from '@repo/database/server';

// cookie httpOnly n'est pas lisible dans le navigateur
export async function sessionActiveAction(): Promise<boolean> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return !!user;
}
