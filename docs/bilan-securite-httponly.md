# Bilan : audit de sécurité et passage des cookies en httpOnly

- **Période :** du 28 au 29/12/2026, branche `dev`.
- **Documents détaillés :** [audit-securite.md](audit-securite.md) (constats) et [passage_vers_httpOnly.md](passage_vers_httpOnly.md) (plan de migration et écarts).
- **Point de sauvegarde :** commit `3a5be71` (« post httpOnly saved work »). Tout ce qui suit l'étape 0 n'est **pas encore commité**.

## Vue d'ensemble

| # | Étape | Résultat | Vérification |
|---|-------|----------|--------------|
| 1 | Audit de sécurité | ✅ 7 constats, dont 1 critique | Lecture du code et des migrations |
| 2 | Faille critique `valider_et_payer_commande` | ✅ Corrigée en local et en production | Requête en lecture seule sur la production : fonction absente |
| 3 | Redirection ouverte (`next`) | ✅ Corrigée | 12 tentatives testées, aucune ne sort du site |
| 4 | Cookies et réinitialisation du mot de passe | ✅ Corrigés | Typecheck et tests unitaires |
| 5 | Types de la base régénérés | ✅ Fait | Typecheck |
| 6 | Migration httpOnly, étape 0 | ✅ Faite | 4 tests unitaires |
| 7 | Migration httpOnly, phase A (admin) | ✅ Faite | e2e : 3/3 ; suite admin : 16/17 (voir §7) |
| 8 | Migration httpOnly, phase B (site web) | ✅ Faite | Unitaires 22/22, intégration 81/81, e2e web 19 réussis et 1 ignoré |
| 9 | Migration httpOnly, phase C (nettoyage) | ✅ Faite | Typecheck, unitaires 23/23, build OK ; e2e : 34 réussis, 2 échecs non liés (voir §9), 1 ignoré |

---

## 1. Audit de sécurité

| Gravité | Constat |
|---------|---------|
| 🔴 Critique | `valider_et_payer_commande` : n'importe qui, même `anon`, peut passer une commande en `payée` |
| 🟠 Élevé | Cookies de session lisibles en JavaScript, aucun en-tête de sécurité |
| 🟡 Moyen | Redirection ouverte via `next`, cookies de 400 jours, mauvais nom de cookie dans le parcours de réinitialisation |
| ⚪ Faible | Codes générés avec `random()`, logs verbeux, `search_path` manquant, dépendance ancienne |

**Points solides relevés :**
- RBAC vérifié à 4 niveaux ;
- RLS active sur les 22 tables ;
- table `profiles` protégée colonne par colonne ;
- inscription forcée en `client` / `pending` ;
- clé service role utilisée uniquement côté serveur.

## 2. Faille critique : `valider_et_payer_commande`

- **Correctif :** migration `20261228160000_supprimer_valider_et_payer_commande.sql`, qui retire les droits puis supprime la fonction.
- **Local :** `supabase db reset` passé, et la fonction est absente de la base.
- **Production :** la migration y est appliquée, par un `supabase db push --remote` lancé depuis un terminal PowerShell de la machine après le 28/12 à 19:17. Une requête en lecture seule confirme que la fonction n'existe plus. Le dry run ne trouve plus rien à pousser.

## 3. Redirection ouverte

Les routes `apps/web/app/api/auth/confirm` et `apps/admin/app/(auth)/callback` n'acceptent plus que des chemins internes.

Tentatives testées, toutes refusées : `https://evil.com`, `//evil.com`, `/\evil.com`, `@evil.com`, `javascript:`, `/\t/evil.com` et `/\n/evil.com`.

## 4. Cookies et réinitialisation du mot de passe

- **Nom de cookie :** les routes de callback, `actionRequestPasswordReset` et la page admin `products` utilisent maintenant le client partagé, avec le bon nom de cookie.
- **Route web `confirm` :** elle écrit maintenant la session dans la réponse.
- **Réinitialisation admin :** trois bugs bloquaient le parcours.
  - la redirection visait `/auth/callback`, alors que la route réelle est `/callback` ;
  - le dossier `resetPassword/udate` a été renommé en `resetPassword/update` ;
  - `/callback` est maintenant exclu du middleware.
- **Fichiers :** le doublon `actionResetpassword.ts` a été supprimé, et les URL de callback ont été ajoutées à `supabase/config.toml`.

## 5. Types de la base

`db.types.ts` a été régénéré depuis la base locale : `valider_et_payer_commande` a disparu. Les types de `demandes_modification_produit` manquaient, car la migration `20261228150000` n'avait jamais été suivie d'une régénération. Ils sont ajoutés, ainsi que leur schéma Zod.

## 6. Étape 0 : options de cookie centralisées

- `authCookieOptions()` est la seule source des options de cookie. Elle est utilisée par le client serveur **et** par le middleware.
- **Découverte :** `@supabase/ssr` 0.5.2 impose toujours une durée de 400 jours, quoi qu'on passe dans `cookieOptions`. La correction `MaxAge` → `maxAge` faite au §4 n'avait donc aucun effet. La vraie correction : le helper `sessionCookieOptions()` retire cette durée dans chaque `setAll`. Il était déjà testé, mais n'était branché nulle part.
- **Tests :** 4 tests unitaires.

## 7. Phase A : admin

- **Changement :** la cloche de notifications passe par des server actions, avec une interrogation toutes les 30 secondes.
- **e2e :** le nouveau test `e2e/admin/session-httponly.spec.ts` passe. Il vérifie que le cookie est httpOnly, `Lax` et de session, qu'il est absent de `document.cookie`, et que la cloche fonctionne.
- **Suite e2e admin :** 16/17. L'échec, dans `produits.spec.ts`, **ne vient pas de la migration** : le test attend un champ prix modifiable par le manager, que le commit `074b9f0` a remplacé par « sur demande ».

## 8. Phase B : site web

- **Fichiers migrés :** 10 fichiers passent côté serveur, avec 6 nouvelles server actions et une route `api/auth/callback`.
- **Session :** elle est lue par le layout serveur (`getSessionSite()`) et transmise au navigateur par le contexte.
- **Bug corrigé au passage :** sur la page `signature`, le lien « commande en gros » menait toujours à `/`.
- **Tests unitaires :** réécrits pour tester les vraies actions. Avant, ils ne testaient que leur propre simulation.
- **Résultats :** unitaires 22/22, intégration 81/81, e2e web 19 réussis et 1 ignoré. Le nouveau test `e2e/web/session-httponly.spec.ts` vérifie aussi que la déconnexion supprime bien le cookie.
- **Fausse alerte écartée :** un cookie semblait survivre à la déconnexion. C'était le sélecteur du test : `getByTitle('Connexion')` trouvait aussi « Déconnexion ». La trace des en-têtes `Set-Cookie` confirme que la suppression fonctionne.

## 9. Phase C : nettoyage

- **Client navigateur :** `packages/database/src/client/client.ts` et l'export `@repo/database/client` sont supprimés.
- **httpOnly en dur :** l'interrupteur `AUTH_COOKIE_HTTP_ONLY` est retiré des `.env.local` et de `playwright.config.ts`.
- **Garde-fou :** la règle ESLint prévue est remplacée par le test `aucun-client-navigateur.test.ts`, parce qu'**ESLint n'analyse aucun fichier `.ts` ou `.tsx`** des applications. J'ai vérifié le test avec un fichier sonde : il échoue et nomme le fichier fautif.
- **Résultats :** typecheck OK, tests unitaires 23/23, build des deux applications OK.
- **e2e complet (admin et web, 37 tests) :** 34 réussis, 1 ignoré, 2 échecs, **aucun lié à la migration** :
  - `admin/produits.spec.ts` : échec déjà connu (§7), le test n'est plus à jour ;
  - `admin/responsive.spec.ts`, « la sidebar s'ouvre en tiroir » : test instable. Relancé seul, il passe 3 fois sur 3. C'est probablement l'animation du tiroir sur une machine chargée.
- **Bruit dans les logs :** des `Error: aborted` apparaissent dans les logs du serveur de développement. Ce sont des requêtes interrompues par les changements de page rapides des tests, et elles ne font échouer aucun test.

---

## Reste à faire

| Priorité | Action |
|----------|--------|
| Haute | Commiter le travail (tout ce qui suit le commit `3a5be71`) |
| Haute | Ajouter une CSP et les en-têtes de sécurité dans les deux `next.config.ts` |
| Haute | Production : définir `NEXT_PUBLIC_WEB_URL` et `NEXT_PUBLIC_SITE_URL`, et ajouter les URL de callback dans le tableau de bord Supabase |
| Moyenne | Redémarrer Supabase en local pour prendre en compte les redirections ajoutées à `config.toml` |
| Moyenne | Faire analyser les fichiers `.ts` et `.tsx` par ESLint, en chantier séparé |
| Moyenne | Adapter `e2e/admin/produits.spec.ts` à la règle « prix et stock sur demande » |
| Faible | Stabiliser `e2e/admin/responsive.spec.ts` (tiroir mobile) : attendre la fin de l'animation avant `toBeInViewport` |
| Faible | Générer les codes avec `gen_random_bytes` ; retirer les logs de `guard.ts` ; fixer le `search_path` de `update_order_total` ; mettre à jour `@supabase/ssr` ; aligner les pages `origines` |
