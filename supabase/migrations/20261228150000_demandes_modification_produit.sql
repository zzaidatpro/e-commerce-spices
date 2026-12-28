-- Demandes de modification de prix / stock par le manager, décidées par l'admin.
--
-- Cycle : en_attente → approuvee → utilisee   (le manager applique une seule fois)
--                    → refusee                (commentaire obligatoire)
--         en_attente → annulee                (retrait par le manager)
--         approuvee  → expiree                (droit non utilisé sous 7 jours)
--
-- Le stock est exprimé en unité de base (g ou ml), comme produits.stock.
-- Aucune écriture directe : tout passe par les fonctions ci-dessous (SECURITY DEFINER),
-- qui sont les seules à pouvoir changer prix et stock pour le compte d'un manager
-- (le trigger produits_proteger_prix_stock ne vise que les écritures directes).

create table public.demandes_modification_produit (
  id uuid primary key default gen_random_uuid(),
  produit_id uuid not null references public.produits(id) on delete cascade,
  demande_par uuid references public.profiles(id) on delete set null,
  statut text not null default 'en_attente'
    check (statut in ('en_attente', 'approuvee', 'refusee', 'utilisee', 'annulee', 'expiree')),
  motif text not null check (char_length(btrim(motif)) >= 5),
  -- Valeurs au moment de la demande
  prix_actuel numeric(10,2) not null,
  stock_actuel integer not null,
  -- Proposition du manager (null = inchangé)
  prix_suggere numeric(10,2) check (prix_suggere is null or prix_suggere >= 0),
  stock_suggere integer check (stock_suggere is null or stock_suggere >= 0),
  -- Décision de l'admin (peut ajuster la proposition)
  prix_approuve numeric(10,2) check (prix_approuve is null or prix_approuve >= 0),
  stock_approuve integer check (stock_approuve is null or stock_approuve >= 0),
  commentaire_admin text,
  traitee_par uuid references public.profiles(id) on delete set null,
  traitee_at timestamptz,
  droit_expire_at timestamptz,
  utilisee_at timestamptz,
  created_at timestamptz not null default now(),
  constraint demandes_modif_produit_un_champ
    check (prix_suggere is not null or stock_suggere is not null)
);

-- Une seule demande ouverte (en attente ou droit non utilisé) par produit
create unique index demandes_modif_produit_ouverte_unique
  on public.demandes_modification_produit (produit_id)
  where statut in ('en_attente', 'approuvee');

create index demandes_modif_produit_statut_idx
  on public.demandes_modification_produit (statut, created_at desc);

alter table public.demandes_modification_produit enable row level security;
revoke all on public.demandes_modification_produit from anon, authenticated;
grant select on public.demandes_modification_produit to authenticated;

create policy "demandes_modif_produit: staff lit" on public.demandes_modification_produit
  for select to authenticated
  using (public.est_staff());

-- Clôt les droits approuvés non utilisés dans le délai
create or replace function public.expirer_demandes_modification_produit()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nb integer;
begin
  with u as (
    update public.demandes_modification_produit
    set statut = 'expiree'
    where statut = 'approuvee' and droit_expire_at < now()
    returning 1
  )
  select count(*) into v_nb from u;
  return v_nb;
end;
$$;

-- 1. Soumission par le manager
create or replace function public.soumettre_modification_produit(
  p_produit uuid,
  p_prix numeric,
  p_stock integer,
  p_motif text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_produit record;
  v_id uuid;
begin
  if not public.est_staff() or public.est_admin() then
    raise exception 'Demande réservée aux managers : l''administrateur modifie directement.';
  end if;
  if char_length(btrim(coalesce(p_motif, ''))) < 5 then
    raise exception 'Motif requis (5 caractères minimum).';
  end if;
  if p_prix is not null and p_prix < 0 then
    raise exception 'Prix invalide.';
  end if;
  if p_stock is not null and p_stock < 0 then
    raise exception 'Stock invalide.';
  end if;

  select id, prix_unitaire, stock into v_produit
  from public.produits where id = p_produit;
  if not found then
    raise exception 'Produit introuvable.';
  end if;

  -- Une valeur identique à l'actuelle n'est pas une modification
  if p_prix is not distinct from v_produit.prix_unitaire then p_prix := null; end if;
  if p_stock is not distinct from v_produit.stock then p_stock := null; end if;
  if p_prix is null and p_stock is null then
    raise exception 'Aucune modification : proposez un nouveau prix ou un nouveau stock.';
  end if;

  perform public.expirer_demandes_modification_produit();

  if exists (
    select 1 from public.demandes_modification_produit
    where produit_id = p_produit and statut in ('en_attente', 'approuvee')
  ) then
    raise exception 'Une demande est déjà ouverte pour ce produit.';
  end if;

  insert into public.demandes_modification_produit
    (produit_id, demande_par, motif, prix_actuel, stock_actuel, prix_suggere, stock_suggere)
  values
    (p_produit, auth.uid(), btrim(p_motif), v_produit.prix_unitaire, v_produit.stock, p_prix, p_stock)
  returning id into v_id;

  return v_id;
end;
$$;

-- 2. Retrait par le manager auteur, tant que la demande est en attente
create or replace function public.annuler_modification_produit(p_demande uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.demandes_modification_produit
  set statut = 'annulee'
  where id = p_demande and demande_par = auth.uid() and statut = 'en_attente';
  if not found then
    raise exception 'Demande introuvable ou déjà traitée.';
  end if;
end;
$$;

-- 3. Décision de l'admin. À l'approbation, il peut ajuster les valeurs proposées.
create or replace function public.decider_modification_produit(
  p_demande uuid,
  p_approuver boolean,
  p_prix numeric,
  p_stock integer,
  p_commentaire text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v record;
begin
  if not public.est_admin() then
    raise exception 'Décision réservée à l''administrateur.';
  end if;

  select * into v from public.demandes_modification_produit where id = p_demande for update;
  if not found then
    raise exception 'Demande introuvable.';
  end if;
  if v.statut <> 'en_attente' then
    raise exception 'Demande déjà traitée.';
  end if;

  if not p_approuver then
    if char_length(btrim(coalesce(p_commentaire, ''))) < 5 then
      raise exception 'Motif du refus requis (5 caractères minimum).';
    end if;
    update public.demandes_modification_produit
    set statut = 'refusee', commentaire_admin = btrim(p_commentaire),
        traitee_par = auth.uid(), traitee_at = now()
    where id = p_demande;
    return;
  end if;

  -- Seuls les champs demandés peuvent être approuvés
  if v.prix_suggere is null then p_prix := null; else p_prix := coalesce(p_prix, v.prix_suggere); end if;
  if v.stock_suggere is null then p_stock := null; else p_stock := coalesce(p_stock, v.stock_suggere); end if;
  if (p_prix is not null and p_prix < 0) or (p_stock is not null and p_stock < 0) then
    raise exception 'Valeurs approuvées invalides.';
  end if;

  update public.demandes_modification_produit
  set statut = 'approuvee', prix_approuve = p_prix, stock_approuve = p_stock,
      commentaire_admin = nullif(btrim(coalesce(p_commentaire, '')), ''),
      traitee_par = auth.uid(), traitee_at = now(),
      droit_expire_at = now() + interval '7 days'
  where id = p_demande;
end;
$$;

-- 4. Utilisation du droit par le manager auteur : une seule fois, valeurs approuvées uniquement
create or replace function public.appliquer_modification_produit(p_demande uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v record;
begin
  select * into v from public.demandes_modification_produit
  where id = p_demande and demande_par = auth.uid()
  for update;
  if not found then
    raise exception 'Demande introuvable.';
  end if;
  if v.statut <> 'approuvee' then
    raise exception 'Aucun droit de modification ouvert pour cette demande.';
  end if;
  if v.droit_expire_at < now() then
    update public.demandes_modification_produit set statut = 'expiree' where id = p_demande;
    raise exception 'Droit expiré : faites une nouvelle demande.';
  end if;

  update public.produits
  set prix_unitaire = coalesce(v.prix_approuve, prix_unitaire),
      stock = coalesce(v.stock_approuve, stock)
  where id = v.produit_id;

  update public.demandes_modification_produit
  set statut = 'utilisee', utilisee_at = now()
  where id = p_demande;
end;
$$;

revoke all on function public.soumettre_modification_produit(uuid, numeric, integer, text) from public, anon;
revoke all on function public.annuler_modification_produit(uuid) from public, anon;
revoke all on function public.decider_modification_produit(uuid, boolean, numeric, integer, text) from public, anon;
revoke all on function public.appliquer_modification_produit(uuid) from public, anon;
revoke all on function public.expirer_demandes_modification_produit() from public, anon, authenticated;
grant execute on function public.soumettre_modification_produit(uuid, numeric, integer, text) to authenticated;
grant execute on function public.annuler_modification_produit(uuid) to authenticated;
grant execute on function public.decider_modification_produit(uuid, boolean, numeric, integer, text) to authenticated;
grant execute on function public.appliquer_modification_produit(uuid) to authenticated;

-- 5. Notifications
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications
  add constraint notifications_type_check check (type in (
    'message_client', 'message_interne', 'reponse_client', 'commande', 'nouveau_client',
    'modification_gros', 'modification_produit'
  ));

create or replace function public.notifier_modification_produit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_produit text;
  v_demandeur text;
begin
  if tg_op = 'UPDATE' and new.statut is not distinct from old.statut then
    return new;
  end if;

  select nom into v_produit from public.produits where id = new.produit_id;
  select btrim(coalesce(prenom, '') || ' ' || coalesce(nom, '')) into v_demandeur
  from public.profiles where id = new.demande_par;

  -- Admins : nouvelle demande, droit utilisé
  if tg_op = 'INSERT' or new.statut = 'utilisee' then
    insert into public.notifications (destinataire_id, type, titre, corps, lien)
    select p.id, 'modification_produit',
           case when tg_op = 'INSERT' then 'Demande de modification prix / stock'
                else 'Modification prix / stock appliquée' end,
           coalesce(v_produit, 'Produit') || ' · ' || coalesce(nullif(v_demandeur, ''), 'un manager'),
           '/admin/modifications-produits'
    from public.profiles p
    where p.role = 'admin' and p.status = 'approved';
  end if;

  -- Manager : décision et expiration
  if tg_op = 'UPDATE' and new.demande_par is not null
     and new.statut in ('approuvee', 'refusee', 'expiree') then
    insert into public.notifications (destinataire_id, type, titre, corps, lien)
    values (
      new.demande_par, 'modification_produit',
      case new.statut
        when 'approuvee' then 'Modification approuvée : à appliquer'
        when 'refusee' then 'Modification refusée'
        else 'Droit de modification expiré'
      end,
      coalesce(v_produit, 'Produit')
        || case when new.statut = 'refusee' then ' · Motif : ' || coalesce(new.commentaire_admin, '—')
                when new.statut = 'approuvee' then ' · valable 7 jours'
                else '' end,
      '/admin/modifications-produits'
    );
  end if;

  return new;
end;
$$;

revoke all on function public.notifier_modification_produit() from public, anon, authenticated;

create trigger demandes_modification_produit_notifier
  after insert or update of statut on public.demandes_modification_produit
  for each row execute function public.notifier_modification_produit();

-- 6. Expiration horaire des droits non utilisés
create extension if not exists pg_cron;

select cron.schedule(
  'expirer-demandes-modification-produit',
  '15 * * * *',
  $$select public.expirer_demandes_modification_produit()$$
);
