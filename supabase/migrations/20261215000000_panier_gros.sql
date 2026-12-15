create or replace function public.panier_tarif()
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object(
    'canal', case when public.mon_type_tarif() = 'gros' then 'gros' else 'detail' end,
    'tva_taux', (select (valeur #>> '{}')::numeric from public.parametres_site where cle = 'tva_taux'),
    'minimum_gros_ht', (select (valeur #>> '{}')::numeric from public.parametres_site where cle = 'minimum_gros_ht')
  );
$$;

revoke all on function public.panier_tarif() from public;
grant execute on function public.panier_tarif() to anon, authenticated;