-- Faille : SECURITY DEFINER sans contrôle de l'appelant, exécutable par anon.
-- Permettait de passer n'importe quelle commande en 'payée' et de décrémenter le stock.
-- Fonction héritée, remplacée par le flux de livraison : aucun appel dans le code.
revoke all on function public.valider_et_payer_commande(uuid) from public, anon, authenticated;
drop function if exists public.valider_et_payer_commande(uuid);
