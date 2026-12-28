import { redirect } from 'next/navigation';
import { createClient } from '@repo/database/server';
import { AdminShell } from '@/components/molecules/AdminShell';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, status, prenom, nom, email')
    .eq('id', user.id)
    .single();

  if (
    !profile ||
    profile.status !== 'approved' ||
    (profile.role !== 'admin' && profile.role !== 'manager')
  ) {
    redirect('/unauthorized');
  }

  const role = profile.role as 'admin' | 'manager';

  const utilisateur = {
    prenom: profile.prenom,
    nom: profile.nom,
    email: profile.email ?? user.email ?? '',
  };

  return (
    <AdminShell role={role} utilisateur={utilisateur}>
      {children}
    </AdminShell>
  );
}
