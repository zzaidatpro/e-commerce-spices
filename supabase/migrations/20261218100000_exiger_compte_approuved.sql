create or replace function public.exiger_compte_approuve()
returns void
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role = 'client'
      and p.status = 'approved'
  ) then
    raise exception 'Votre compte est en attente de validation.';
  end if;
end;
$$;

revoke all on function public.exiger_compte_approuve() from public, anon;
grant execute on function public.exiger_compte_approuve() to authenticated;