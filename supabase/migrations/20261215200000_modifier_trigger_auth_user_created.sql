create or replace function public.creer_profil_depuis_auth()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, nom, prenom, role, status, type_tarif)
  values (
    new.id,
    lower(new.email),
    coalesce(new.raw_user_meta_data->>'nom', ''),
    coalesce(new.raw_user_meta_data->>'prenom', ''),
    'client',
    'pending',
    'detail'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;