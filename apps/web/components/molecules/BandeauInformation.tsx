import { createClient } from '@repo/database/server';

// Message réglé dans /admin/settings ; rien si le texte est vide
export async function BandeauInformation() {
  const supabase = await createClient();
  const { data } = await supabase
    .from('parametres_site')
    .select('valeur')
    .eq('cle', 'bandeau_information')
    .maybeSingle();
  const texte = typeof data?.valeur === 'string' ? data.valeur.trim() : '';
  if (!texte) return null;

  return (
    <p role="status" className="bg-shop-orange text-white text-center text-xs sm:text-sm font-medium px-4 py-2 break-words">
      {texte}
    </p>
  );
}
