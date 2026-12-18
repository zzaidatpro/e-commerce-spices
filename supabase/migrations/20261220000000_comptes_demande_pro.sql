create or replace function public.comptes_avec_demande_pro_ouverte()
returns table (profile_id uuid)
language sql
stable
security definer
set search_path = public
as $$
  select d.profile_id
  from public.demandes_pro d
  where public.est_staff()
    and d.profile_id is not null
    and d.statut in ('soumise', 'en_correction', 'documents_recus');
$$;

revoke all on function public.comptes_avec_demande_pro_ouverte() from public, anon;
grant execute on function public.comptes_avec_demande_pro_ouverte() to authenticated;