drop policy if exists "conditionnements: client lit ses offres" on public.conditionnements;

create policy "conditionnements: client lit ses offres" on public.conditionnements
  for select to authenticated
  using (
    actif = true
    and tarif = public.mon_type_tarif()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.status = 'approved'
    )
  );