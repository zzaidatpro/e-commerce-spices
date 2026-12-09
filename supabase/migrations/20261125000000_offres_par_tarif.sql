-- 1. Trois tarifs clients
alter table public.profiles drop constraint if exists profiles_type_tarif_check;
alter table public.profiles
  add column if not exists type_tarif text not null default 'detail';
alter table public.profiles
  add constraint profiles_type_tarif_check
  check (type_tarif in ('detail', 'restaurateur', 'grossiste'));

-- 2. Unité de stock du produit : grammes ou millilitres
alter table public.produits
  add column if not exists unite_base text not null default 'g';
update public.produits set unite_base = 'g' where unite_base not in ('g', 'ml');
alter table public.produits drop constraint if exists produits_unite_base_check;
alter table public.produits
  add constraint produits_unite_base_check check (unite_base in ('g', 'ml'));

-- 3. Offres : un conditionnement vendu à un tarif
create table if not exists public.conditionnements (
  id uuid primary key default gen_random_uuid(),
  produit_id uuid not null references public.produits(id) on delete cascade,
  tarif text not null check (tarif in ('detail', 'restaurateur', 'grossiste')),
  libelle text not null,
  quantite_base numeric(10,3) not null check (quantite_base > 0),
  prix numeric(10,2) not null check (prix >= 0),
  actif boolean not null default true,
  created_at timestamptz not null default now(),
  unique (produit_id, tarif, libelle)
);

create index if not exists conditionnements_produit_tarif_idx
  on public.conditionnements (produit_id, tarif);

alter table public.conditionnements enable row level security;
revoke all on public.conditionnements from anon, authenticated;
grant select, insert, update, delete on public.conditionnements to authenticated;

-- Lecture directe : staff uniquement. Les clients passent par la fonction ci-dessous.
drop policy if exists "conditionnements: staff lit" on public.conditionnements;
create policy "conditionnements: staff lit" on public.conditionnements
for select to authenticated using (public.est_staff());

drop policy if exists "conditionnements: staff écrit" on public.conditionnements;
create policy "conditionnements: staff écrit" on public.conditionnements
for all to authenticated
using (public.est_staff()) with check (public.est_staff());

-- 4. Tarif du compte courant ; un invité voit le tarif détail
create or replace function public.mon_type_tarif()
returns text
language sql stable security definer set search_path = public
as $$
  select coalesce(
    (select p.type_tarif from public.profiles p where p.id = auth.uid()),
    'detail'
  );
$$;

revoke all on function public.mon_type_tarif() from public, anon;
grant execute on function public.mon_type_tarif() to authenticated, anon;

-- 5. Offres visibles pour le compte courant, uniquement dans son tarif
create or replace function public.offres_pour_moi(p_produit uuid)
returns table (id uuid, libelle text, quantite_base numeric, prix numeric)
language sql stable security definer set search_path = public
as $$
  select c.id::uuid, c.libelle::text, c.quantite_base::numeric, c.prix::numeric
  from public.conditionnements c
  where c.produit_id = p_produit
    and c.tarif = public.mon_type_tarif()
    and c.actif
  order by c.quantite_base;
$$;

revoke all on function public.offres_pour_moi(uuid) from public;
grant execute on function public.offres_pour_moi(uuid) to anon, authenticated;

-- 6. Changement de tarif : staff uniquement
create or replace function public.definir_type_tarif(p_client uuid, p_type text)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.est_staff() then
    raise exception 'Accès refusé.';
  end if;
  if p_type not in ('detail', 'restaurateur', 'grossiste') then
    raise exception 'Tarif inconnu.';
  end if;

  update public.profiles set type_tarif = p_type
  where id = p_client and role = 'client';

  if not found then
    raise exception 'Client introuvable.';
  end if;
end;
$$;

revoke all on function public.definir_type_tarif(uuid, text) from public, anon;
grant execute on function public.definir_type_tarif(uuid, text) to authenticated;