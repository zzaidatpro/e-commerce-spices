drop policy if exists "identifiants_gros: grossiste lit les siens" on public.identifiants_gros;

create policy "identifiants_gros: grossiste lit les siens" on public.identifiants_gros
  for select to authenticated
  using (profile_id = auth.uid());