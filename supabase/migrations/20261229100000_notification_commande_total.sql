-- La notification « Nouvelle commande » affichait 0.00 DA : create_order insère la commande
-- avec un total à 0, puis calcule articles, livraison, remise et TVA.
-- Le déclencheur est reporté à la fin de la transaction et relit le total définitif.
create or replace function public.notifier_nouvelle_commande()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_total numeric;
begin
  -- new garde les valeurs de l'insertion : relire la commande
  select o.total into v_total from public.orders o where o.id = new.id;
  if not found then
    return null;
  end if;

  insert into public.notifications (destinataire_id, type, titre, corps, lien)
  select p.id, 'commande', 'Nouvelle commande', v_total::text || ' DA',
         '/admin/orders/' || new.id::text
  from public.profiles p
  where p.role in ('admin', 'manager') and p.status = 'approved';
  return null;
end;
$$;

revoke all on function public.notifier_nouvelle_commande() from public, anon, authenticated;

drop trigger if exists orders_notifier_commande on public.orders;
create constraint trigger orders_notifier_commande
after insert on public.orders
deferrable initially deferred
for each row execute function public.notifier_nouvelle_commande();

-- Historique : corrige les notifications déjà enregistrées à 0 quand la commande a un total
update public.notifications n
set corps = o.total::text || ' DA'
from public.orders o
where n.type = 'commande'
  and n.corps in ('0 DA', '0.00 DA')
  and n.lien = '/admin/orders/' || o.id::text
  and o.total > 0;
