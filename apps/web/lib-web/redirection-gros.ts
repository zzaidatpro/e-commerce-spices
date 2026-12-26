import { redirect } from 'next/navigation';
import { createClient } from '@repo/database/server';

export async function redirigerGrossiste() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;

  const { data: profil } = await supabase
    .from('profiles').select('type_tarif').eq('id', user.id).maybeSingle();
  if (profil?.type_tarif === 'gros') redirect('/gros');
}