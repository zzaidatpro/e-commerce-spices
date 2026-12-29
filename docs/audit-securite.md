# Audit de sécurité : authentification, cookies, RBAC

- **Date de l'audit :** 28/12/2026. Corrections faites les 28 et 29/12/2026 sur la branche `dev`.
- **Périmètre :** apps `admin` et `web`, packages `auth` et `database`, migrations Supabase.
- **Méthode :** lecture du code et des migrations, plus des requêtes en lecture seule sur la base de production. Aucun test d'intrusion n'a été fait.

## Synthèse

Le contrôle d'accès est solide : le RBAC est vérifié à plusieurs niveaux et la RLS est bien conçue. L'audit a trouvé une faille critique dans la base ; elle est corrigée en production. Point principal qui reste ouvert : **les cookies de session ne sont pas httpOnly** (voir le plan au §4).

| # | Gravité | Constat | Statut |
|---|---------|---------|--------|
| 1 | 🔴 Critique | `valider_et_payer_commande` : n'importe qui (même `anon`) peut passer une commande en `payée` | ✅ Corrigé, appliqué en production |
| 2 | 🟠 Élevé | Cookies de session lisibles en JavaScript (pas httpOnly), aucun en-tête de sécurité (CSP…) | ✅ httpOnly terminé, phases 0 à C (voir [passage_vers_httpOnly.md](passage_vers_httpOnly.md)) ; ⏳ CSP à faire |
| 3 | 🟡 Moyen | Redirection ouverte via le paramètre `next` des routes de callback | ✅ Corrigé |
| 4 | 🟡 Moyen | Durée de vie des cookies : 400 jours. `@supabase/ssr` 0.5.2 impose ce `maxAge`, que `cookieOptions` ne permet pas de changer | ✅ Corrigé côté serveur et middleware avec `sessionCookieOptions` dans `setAll` (migration httpOnly, étape 0) |
| 5 | 🟡 Moyen | Nom de cookie incorrect dans le parcours de réinitialisation du mot de passe, qui était cassé côté admin | ✅ Corrigé |
| 6 | ⚪ Faible | Codes à 8 chiffres générés avec `random()`, qui n'est pas cryptographiquement sûr | ⏳ À faire |
| 7 | ⚪ Faible | Logs verbeux dans `guard.ts`, `update_order_total` sans `search_path`, `@supabase/ssr` 0.5.2 ancien | ⏳ À faire |

## 1. Points solides

- **RBAC à quatre niveaux :** middleware (`@repo/auth` `guardRequest`), layout, page (`requireRole`) et chaque server action. Chaque niveau vérifie aussi `status = 'approved'`.
- **Vérification du jeton :** le code utilise `auth.getUser()`, qui valide le jeton auprès de Supabase, et jamais `getSession()` côté serveur.
- **Table `profiles` :**
  - `UPDATE` n'est accordé que sur certaines colonnes (`nom`, `prenom`, `telephone`, `whatsapp`, `date_naissance`) ;
  - une politique `WITH CHECK` interdit de changer son propre rôle ou statut ;
  - un trigger `proteger_statut_profil` complète le dispositif.
- **Inscription :** le trigger `creer_profil_depuis_auth` force `role = 'client'` et `status = 'pending'`, et ignore les métadonnées envoyées par l'utilisateur.
- **RLS :** elle est activée sur les 22 tables. Les fonctions `SECURITY DEFINER` ont presque toutes un `search_path` fixé, des droits retirés à `anon`, et vérifient `auth.uid()` ou le rôle.
- **Clé service role :** elle n'est utilisée que côté serveur, toujours après `requireRole(['admin'])`. Les fichiers `.env*` sont ignorés par git.
- **Codes de livraison et de modification :** le nombre de tentatives est limité.

## 2. Corrections apportées

### 2.1 Faille critique : `valider_et_payer_commande`

Cette fonction était `SECURITY DEFINER`, ne contrôlait pas l'appelant et était exécutable par `anon` et `authenticated`. Un simple `rpc('valider_et_payer_commande', { p_order_id })` passait n'importe quelle commande en `payée` et décrémentait le stock. Le trigger `proteger_commande` laisse passer les appelants qui ne sont pas du staff, il ne protégeait donc rien.

- **Correctif :** migration `supabase/migrations/20261228160000_supprimer_valider_et_payer_commande.sql`, qui retire les droits puis supprime la fonction. Le code de l'application ne l'appelait pas.
- **État :** appliquée en local (`db reset`) et en production. Une requête en lecture seule le confirme : la fonction n'existe plus.
- **Types :** `db.types.ts` a été régénéré avec `supabase gen types --local`. Il manquait aussi la table `demandes_modification_produit`, qui a reçu son schéma Zod généré.

### 2.2 Redirection ouverte (`next`)

Les routes `apps/web/app/api/auth/confirm/route.ts` et `apps/admin/app/(auth)/callback/route.ts` n'acceptent plus que des chemins internes :

```ts
/^\/(?![/\\])[^\x00-\x1f\\]*$/
```

Ce filtre a été testé contre `https://evil.com`, `//evil.com`, `/\evil.com`, `@evil.com`, `javascript:` et `/\t/evil.com` : chaque fois, la redirection reste sur le site.

### 2.3 Cookies et parcours de réinitialisation du mot de passe

- **Coquille :** dans `packages/database/src/client/client.ts`, `MaxAge` est devenu `maxAge`. Cette correction n'a **aucun effet** : `@supabase/ssr` 0.5.2 impose 400 jours quoi qu'on passe dans `cookieOptions`. La vraie correction est faite pendant la migration httpOnly (étape 0).
- **Client partagé :** les routes de callback, `actionRequestPasswordReset` et la page admin `products` utilisent maintenant le client `@repo/database/server`, avec le bon nom de cookie (`sb-admin-auth` ou `sb-web-auth`).
- **Route web `confirm` :** elle écrit maintenant la session dans la réponse. Avant, elle ne l'écrivait jamais.
- **Réinitialisation admin :** elle était cassée à trois endroits, tous corrigés :
  - la redirection visait `/auth/callback`, alors que la route réelle est `/callback` ;
  - le dossier `resetPassword/udate` a été renommé en `resetPassword/update` ;
  - `/callback` est maintenant exclu du middleware.
- **`actionRequestPasswordReset` :** l'URL vient de `NEXT_PUBLIC_SITE_URL`, l'adresse e-mail est validée et le message d'erreur est neutre.
- **Doublon :** `actionResetpassword.ts`, qui n'était utilisé nulle part, a été supprimé.
- **Redirections autorisées :** `http://localhost:3001/callback**` a été ajouté à `additional_redirect_urls` dans `supabase/config.toml`.

## 3. Reste à faire

| Priorité | Action |
|----------|--------|
| ~~Haute~~ | ~~Cookies httpOnly~~ : terminé (voir [passage_vers_httpOnly.md](passage_vers_httpOnly.md)) |
| Moyenne | ESLint n'analyse aucun fichier `.ts` ou `.tsx` des applications : la config partagée (`packages/config-eslint`) ne déclare ni motif de fichiers ni parseur TypeScript. Le `pnpm lint` de la CI ne vérifie donc presque rien. L'activer fera apparaître un nombre d'erreurs inconnu, à traiter comme un chantier à part |
| Haute | Ajouter une CSP et les en-têtes de sécurité (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Strict-Transport-Security`) dans les deux `next.config.ts` |
| Moyenne | `packages/auth/src/guard.ts` : ajouter `maxAge: undefined` dans `cookieOptions`, car le middleware écrit encore des cookies de 400 jours quand il renouvelle la session |
| Moyenne | Ajouter l'URL de production du callback admin dans le tableau de bord Supabase (Authentication → URL Configuration) |
| Faible | Générer les codes à 8 chiffres avec `extensions.gen_random_bytes` au lieu de `random()` |
| Faible | Retirer les `console.log` du garde ; fixer le `search_path` de `update_order_total` ; mettre à jour `@supabase/ssr` |
| Faible | Pages `origines` du site web : utiliser le client partagé (lectures publiques, pour la cohérence seulement) |

## 4. Passer les cookies de session en httpOnly

### Pourquoi les cookies ne sont pas httpOnly aujourd'hui

`@supabase/ssr` stocke la session, c'est-à-dire le jeton d'accès **et le jeton de renouvellement**, dans un seul cookie. Par défaut, ce cookie a `httpOnly: false`, parce que le client navigateur (`createBrowserClient`) le lit avec `document.cookie`. Une faille XSS permettrait donc de voler le jeton de renouvellement, et donc la session pendant longtemps, y compris celle d'un admin.

### Ce que httpOnly apporte, et ses limites

- **Apport :** le jeton n'est plus lisible en JavaScript, donc une XSS ne peut plus l'emporter pour s'en servir ailleurs.
- **Limite :** une XSS peut toujours agir dans la session ouverte de la victime. La CSP reste donc indispensable, httpOnly la complète.
- **CSRF :** les server actions de Next vérifient l'en-tête `Origin`, et `SameSite=Lax` est conservé, donc httpOnly n'ajoute pas de risque CSRF.

### Condition à remplir

Pour une application donnée, c'est tout ou rien : dès que le cookie est httpOnly, **plus aucun code navigateur ne peut lire la session**. Tous les appels à `createUserClient()` doivent donc passer côté serveur avant d'activer l'option.

Voici les appels actuels :

| App | Fichier | Usage navigateur | Remplacement |
|-----|---------|------------------|--------------|
| admin | `components/molecules/NotificationBell.tsx` | temps réel `channel`, `getUser`, `rpc('marquer_toutes_notifications_lues')` | server action pour le RPC ; temps réel : voir ci-dessous |
| web | `components/molecules/NotificationBell.tsx` | idem | idem |
| web | `components/molecules/AdminBar.tsx` | `signInWithPassword`, `signUp`, `getUser`, `onAuthStateChange` | server actions existantes (`loginAction`, `registerUser`) ; utilisateur passé en prop depuis le serveur |
| web | `app/(auth)/reset-password/page.tsx` | `resetPasswordForEmail` | server action |
| web | `app/(auth)/update-password/page.tsx` | `exchangeCodeForSession`, `getSession`, `updateUser` | échange du code dans la route `confirm` (déjà fait) ; server action `updateUser` |
| web | `app/espace-professionnel/activation/page.tsx` | `getSession`, `updateUser` | server action |
| web | `app/checkout/page.tsx`, `app/signature/page.tsx` | `getUser` | lecture dans un Server Component, passée en prop |
| web | `app/dashboard/session-watcher.tsx`, `lib-web/useTarif.ts` | `onAuthStateChange`, `rpc('mon_type_tarif')` | tarif lu côté serveur ; `router.refresh()` après connexion ou déconnexion |
| web | `app/recette/page.tsx` | aucun : c'est un Server Component qui utilise le client navigateur par erreur (lecture anonyme des produits publics) | remplacer par `createClient` de `@repo/database/server` |

**Temps réel des notifications.** Supabase Realtime a besoin d'un jeton côté navigateur. Il y a deux options :

1. **Interrogation périodique (recommandé pour l'admin) :** une server action relit les notifications toutes les 30 à 60 secondes. Aucun jeton n'est exposé.
2. **Jeton d'accès transmis au composant :** le serveur passe le jeton d'accès, qui ne vit qu'une heure, et le composant appelle `supabase.realtime.setAuth(token)`. Le jeton de renouvellement, lui, reste httpOnly. Le jeton d'accès reste visible en JavaScript, mais une fuite n'a qu'un impact limité dans le temps.

### Étapes proposées

1. **Admin d'abord :** c'est l'application la plus sensible, et elle n'a qu'un seul composant à migrer (`NotificationBell`).
   1. Passer `NotificationBell` en interrogation périodique par server action.
   2. Ajouter `httpOnly: true` et `secure: process.env.NODE_ENV === 'production'` dans `cookieOptions`, à la fois dans `packages/database/src/client/server.ts` et dans `packages/auth/src/guard.ts`. Ces deux fichiers sont partagés : il faut paramétrer l'option par application (par exemple avec une variable `AUTH_COOKIE_HTTP_ONLY`), ou attendre que l'app web soit migrée elle aussi.
   3. Vérifier dans les DevTools (Application → Cookies) que la case HttpOnly est cochée pour `sb-admin-auth*`. Tester la connexion, la déconnexion, le renouvellement de session (attendre plus d'une heure, la durée de `jwt_expiry`), la réinitialisation du mot de passe et les notifications.
2. **Web ensuite :** migrer les fichiers du tableau dans cet ordre : authentification (`AdminBar`, mot de passe, activation), puis lectures de `getUser`, puis tarif et session, puis notifications. Activer httpOnly ensuite.
3. **Nettoyage :** supprimer `createUserClient`, ou le réserver au temps réel avec un jeton transmis. Ajouter une règle ESLint qui interdit de l'importer en dehors des fichiers autorisés.

**Effort estimé :** faible pour l'admin (environ un composant), moyen pour le web (11 fichiers, et les tests unitaires `actionLogin` et `actionRegister` à adapter).
