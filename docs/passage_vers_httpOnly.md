# Passage des cookies de session en httpOnly

- **Document de référence :** [audit-securite.md](audit-securite.md), §4.
- **Objectif :** le cookie de session Supabase (`sb-admin-auth`, `sb-web-auth`) ne doit plus être lisible en JavaScript, pour qu'une faille XSS ne puisse plus voler le jeton de renouvellement.
- **Ordre :** l'admin d'abord (un seul composant à migrer), le site web ensuite (10 fichiers).

## État d'avancement (29/12/2026)

| Étape | Statut | Notes |
|-------|--------|-------|
| 0 : options centralisées | ✅ Fait | `authCookieOptions()` + `sessionCookieOptions()` dans `setAll` (client serveur et middleware) |
| A : admin | ✅ Fait | Cloche par server actions ; `AUTH_COOKIE_HTTP_ONLY=true` ; e2e `e2e/admin/session-httponly.spec.ts` |
| B : site web | ✅ Fait | Voir les écarts ci-dessous ; e2e `e2e/web/session-httponly.spec.ts` |
| C : nettoyage | ✅ Fait | Client navigateur supprimé ; httpOnly en dur ; garde-fou par test unitaire au lieu de la règle ESLint (voir ci-dessous) |

**Écarts par rapport au plan, phase B :**
- **B1 :** `getRoleSite()` est conservée (elle sert à 4 endroits). La nouvelle `getSessionSite()` la complète avec le tarif, lu par le même RPC `mon_type_tarif`. `useTarif()` ne renvoie plus `null` au chargement.
- **B2 :** les actions sont dans `actions/actionAuthEnLigne.ts`. Après une inscription avec session ouverte, la barre fait directement `router.refresh()`.
- **B4 :** le formulaire d'`update-password` reste affiché après une erreur de saisie, alors qu'il disparaissait avant. Le minimum passe à 8 caractères.
- **B6 :** l'option retenue est la server action `lireDerniereAdresseAction()`, parce que la page dépend du panier stocké dans le navigateur.

**Écarts par rapport au plan, phase C :**
- **Garde-fou :** la règle ESLint `no-restricted-imports` n'a pas été ajoutée. La config ESLint partagée (`packages/config-eslint`) ne déclare aucun motif de fichiers, donc ESLint n'analyse que `.js`, `.mjs` et `.cjs` : la règle ne se serait jamais appliquée aux fichiers `.ts` et `.tsx`. Deux protections la remplacent :
  1. la suppression de l'export `./client` de `@repo/database`, qui fait échouer typecheck et build ;
  2. le test `packages/database/src/client/aucun-client-navigateur.test.ts`, lancé par `pnpm test:unit` en CI, qui échoue si un fichier de `apps/` ou `packages/` contient `createBrowserClient` ou importe `@repo/database/client`.
- **Interrupteur supprimé :** `AUTH_COOKIE_HTTP_ONLY` a été retiré des fichiers `.env.local` et de `playwright.config.ts`. Le retour arrière décrit au §8 ne s'applique donc plus : il faut revenir au commit précédent.

**Validation :**
- typecheck : OK ;
- tests unitaires : 22/22 ;
- tests d'intégration : 81/81 ;
- e2e web : 19 réussis, 1 ignoré ;
- e2e admin : 16/17. L'échec, dans `produits.spec.ts`, ne vient pas de la migration : le test attend un champ prix modifiable par le manager, que le commit `074b9f0` a remplacé.

- **Après la phase C :** e2e complet sur 37 tests, 34 réussis, 1 ignoré, 2 échecs non liés : `produits.spec.ts`, qui n'est plus à jour, et `responsive.spec.ts`, instable (passe 3 fois sur 3 relancé seul).

**Reste à faire hors code :**
- redémarrer Supabase en local (`supabase stop` puis `supabase start`) pour prendre en compte les nouvelles redirections autorisées ;
- ajouter les URL de callback de production dans le tableau de bord Supabase ;
- définir `AUTH_COOKIE_HTTP_ONLY=true` et `NEXT_PUBLIC_WEB_URL` dans les variables d'environnement de production.

## Sommaire

1. [Principe et contraintes](#1-principe-et-contraintes)
2. [Étape 0 : options de cookie centralisées et interrupteur](#2-étape-0--options-de-cookie-centralisées-et-interrupteur)
3. [Phase A : application admin](#3-phase-a--application-admin)
4. [Phase B : site web](#4-phase-b--site-web)
5. [Phase C : nettoyage](#5-phase-c--nettoyage)
6. [Points d'attention](#6-points-dattention)
7. [Recette de validation](#7-recette-de-validation)
8. [Retour arrière](#8-retour-arrière)

---

## 1. Principe et contraintes

`@supabase/ssr` range la session (jeton d'accès **et** jeton de renouvellement) dans un seul cookie, découpé en morceaux `.0`, `.1`… si nécessaire. Par défaut, ce cookie est créé avec `httpOnly: false`, parce que le client navigateur (`createUserClient()`, qui s'appuie sur `createBrowserClient`) le lit avec `document.cookie`.

**La règle :** pour une application donnée, c'est tout ou rien. Dès que le cookie est httpOnly, **aucun** code navigateur ne peut plus lire la session :

- `supabase.auth.getUser()`, `getSession()` et `onAuthStateChange()` côté navigateur ne voient plus l'utilisateur ;
- les requêtes `from(...)` et `rpc(...)` envoyées depuis le navigateur partent en anonyme (`anon`) ;
- Supabase Realtime ne reçoit plus les événements protégés par la RLS.

Il faut donc **d'abord** passer côté serveur, dans des Server Components ou des server actions, tout le code navigateur qui dépend de la session, et **seulement ensuite** activer l'option.

**Ce qui ne change pas :**

- `SameSite=Lax` est conservé ;
- les server actions de Next vérifient l'en-tête `Origin`, donc httpOnly n'ajoute pas de risque CSRF ;
- la RLS et le RBAC restent identiques.

**Ce que httpOnly ne règle pas :** une XSS peut toujours agir dans la session ouverte de la victime. La CSP (voir l'audit, §3) reste nécessaire.

---

## 2. Étape 0 : options de cookie centralisées et interrupteur

Aujourd'hui, les options du cookie sont définies à deux endroits qui doivent rester **identiques** :

- `packages/database/src/client/server.ts` (Server Components, server actions, Route Handlers) ;
- `packages/auth/src/guard.ts` (middleware : c'est lui qui **réécrit** le cookie à chaque renouvellement du jeton).

Si le middleware réécrit le cookie sans `httpOnly`, toute la migration est annulée au premier renouvellement. Il faut donc une seule source pour ces options.

### 2.1 Créer `packages/database/src/client/cookie-options.ts`

```ts
import type { CookieOptionsWithName } from '@supabase/ssr';
import { AUTH_COOKIE_NAME } from './constants';

// Une seule source pour les options du cookie de session :
// client serveur ET middleware doivent écrire exactement les mêmes options.
export function authCookieOptions(): CookieOptionsWithName {
  return {
    name: AUTH_COOKIE_NAME,
    path: '/',
    sameSite: 'lax',
    // Pas de maxAge : @supabase/ssr 0.5.2 l'écrase toujours par 400 jours.
    // La durée « session » est obtenue dans setAll avec sessionCookieOptions().
    // Interrupteur par application (apps/*/.env.local), activé phase par phase
    httpOnly: process.env.AUTH_COOKIE_HTTP_ONLY === 'true',
    secure: process.env.NODE_ENV === 'production',
  };
}
```

Exporter cette fonction depuis `packages/database/src/index.ts` :

```ts
export { authCookieOptions } from './client/cookie-options';
```

> **Point découvert pendant la mise en œuvre :** `@supabase/ssr` 0.5.2 recopie `cookieOptions`, ce qui transmet bien `httpOnly`, mais impose ensuite `maxAge` à 400 jours. Pour obtenir un cookie de session, il faut donc retirer `maxAge` dans chaque `setAll`, avec le helper existant `sessionCookieOptions(options, value)` de `packages/database/src/session-cookie.ts`.

### 2.2 L'utiliser dans `server.ts`

```ts
// packages/database/src/client/server.ts
import { authCookieOptions } from './cookie-options';
// ...
    {
      cookieOptions: authCookieOptions(),
      cookies: {
        getAll() { return cookieStore.getAll(); },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, sessionCookieOptions(options, value)),
            );
          } catch {}
        },
      },
    },
```

### 2.3 L'utiliser dans le middleware

Ajouter un champ `cookieOptions` à `GuardOptions` dans `packages/auth/src/guard.ts`, à la place de `cookieName` :

```ts
import type { CookieOptionsWithName } from '@supabase/ssr';

export interface GuardOptions {
  // ...
  cookieOptions: CookieOptionsWithName;   // remplace cookieName
}

// dans guardRequest :
  const supabase = createServerClient(url, anonKey, {
    cookieOptions: opts.cookieOptions,
    cookies: {
      // ... getAll inchangé ; dans setAll :
      //   response.cookies.set(name, value, sessionCookieOptions(options, value))
    },
  });
```

Puis, dans `apps/admin/middleware.ts` et `apps/web/middleware.ts` :

```ts
import { authCookieOptions } from '@repo/database';
// ...
    cookieOptions: authCookieOptions(),
```

Ce changement corrige aussi le point de l'audit sur le middleware qui écrit des cookies de 400 jours.

### 2.4 Vérification

À ce stade, l'interrupteur est encore à `false` : le comportement ne change pas.

```bash
pnpm typecheck && pnpm test:unit
```

Dans les DevTools (Application → Cookies), après connexion puis plus d'une heure d'attente (renouvellement du jeton), le cookie `sb-*-auth*` doit avoir une expiration « Session », et non plus une date dans 400 jours.

---

## 3. Phase A : application admin

Un seul composant utilise la session côté navigateur : `apps/admin/components/molecules/NotificationBell.tsx`. Il fait trois choses :

- il appelle `getUser()` ;
- il lit les notifications et s'abonne au temps réel (`channel`) ;
- il appelle `rpc('marquer_toutes_notifications_lues')`.

### A1. Créer les server actions : `apps/admin/actions/actionNotifications.ts`

```ts
'use server';

import { createClient } from '@repo/database/server';

export type Notif = {
  id: string;
  type: string;
  titre: string;
  corps: string | null;
  lien: string | null;
  created_at: string;
  lu_at: string | null;
};

// null = pas connecté : la cloche ne s'affiche pas
export async function lireNotificationsAction(): Promise<Notif[] | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from('notifications')
    .select('id, type, titre, corps, lien, created_at, lu_at')
    .eq('destinataire_id', user.id)
    .order('created_at', { ascending: false })
    .limit(20);

  return (data ?? []) as Notif[];
}

export async function marquerToutesLuesAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.rpc('marquer_toutes_notifications_lues');
}
```

### A2. Réécrire la cloche avec une interrogation périodique

Le temps réel est remplacé par un appel toutes les 30 secondes, suspendu quand l'onglet est masqué. Une notification inconnue au chargement précédent déclenche un toast.

```tsx
'use client';

import { useEffect, useRef, useState } from 'react';
import { lireNotificationsAction, marquerToutesLuesAction, type Notif } from '@/actions/actionNotifications';

const INTERVALLE_MS = 30_000;
const DUREE_TOAST_MS = 8000;

export function NotificationBell() {
  const [connecte, setConnecte] = useState(false);
  const [items, setItems] = useState<Notif[]>([]);
  const [toasts, setToasts] = useState<Notif[]>([]);
  const [ouvert, setOuvert] = useState(false);
  const connus = useRef<Set<string> | null>(null);

  useEffect(() => {
    let actif = true;

    const charger = async () => {
      if (document.visibilityState !== 'visible') return;
      const liste = await lireNotificationsAction();
      if (!actif) return;
      if (liste === null) return setConnecte(false);
      setConnecte(true);

      // Premier chargement : pas de toast pour l'historique
      if (connus.current) {
        const nouvelles = liste.filter((n) => !connus.current!.has(n.id));
        if (nouvelles.length) {
          setToasts((prev) => [...nouvelles, ...prev].slice(0, 3));
          nouvelles.forEach((n) =>
            setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== n.id)), DUREE_TOAST_MS),
          );
        }
      }
      connus.current = new Set(liste.map((n) => n.id));
      setItems(liste);
    };

    charger();
    const minuteur = setInterval(charger, INTERVALLE_MS);
    document.addEventListener('visibilitychange', charger);
    return () => {
      actif = false;
      clearInterval(minuteur);
      document.removeEventListener('visibilitychange', charger);
    };
  }, []);

  const nonLues = items.filter((i) => !i.lu_at).length;

  const basculer = async () => {
    const nouvelEtat = !ouvert;
    setOuvert(nouvelEtat);
    if (nouvelEtat && nonLues > 0) {
      await marquerToutesLuesAction();
      setItems((prev) => prev.map((i) => ({ ...i, lu_at: i.lu_at ?? new Date().toISOString() })));
    }
  };

  if (!connecte) return null;
  // ... rendu JSX inchangé
}
```

> **Autre option, si le vrai temps réel est indispensable :** le layout serveur transmet le jeton d'accès au composant (`session.access_token`, qui vit une heure). Le composant crée alors un client sans cookie et appelle `supabase.realtime.setAuth(token)`. Le jeton de renouvellement reste httpOnly. Le jeton d'accès, lui, reste visible en JavaScript, mais pour une durée limitée. Il faut aussi gérer son renouvellement en rappelant le serveur avant l'expiration. Ce montage est plus complexe : ne le choisir que si un délai de 30 secondes n'est pas acceptable.

### A3. Vérifier qu'il ne reste aucun usage navigateur

```bash
grep -rn "@repo/database/client" apps/admin --include=*.ts --include=*.tsx | grep -v node_modules
```

Cette commande ne doit rien renvoyer.

### A4. Activer l'option

```bash
# apps/admin/.env.local, et variables d'environnement de production de l'admin
AUTH_COOKIE_HTTP_ONLY=true
```

Redémarrer `pnpm dev`. Les sessions existantes gardent leur ancien cookie jusqu'au prochain renouvellement ou à la prochaine connexion : demander aux admins et managers de se reconnecter.

### A5. Valider

Dérouler la [recette](#7-recette-de-validation), partie admin.

---

## 4. Phase B : site web

Le layout racine (`apps/web/app/layout.tsx`) calcule déjà le rôle côté serveur avec `getRoleSite()` et le transmet par `RoleProvider`. C'est sur ce mécanisme que s'appuie la migration : le serveur lit la session, et les composants navigateur reçoivent ce dont ils ont besoin via le contexte ou des props.

Voici les fichiers à migrer, dans l'ordre :

| # | Fichier | Usage actuel | Étape |
|---|---------|--------------|-------|
| 1 | `lib-web/session-role.ts`, `lib-web/role-context.tsx` | contexte qui ne contient que le rôle | B1 |
| 2 | `lib-web/useTarif.ts` | `rpc('mon_type_tarif')` et `onAuthStateChange` | B1 |
| 3 | `components/molecules/AdminBar.tsx` | `getUser`, `onAuthStateChange`, `signInWithPassword`, `signUp` | B2 |
| 4 | `app/dashboard/session-watcher.tsx` | `onAuthStateChange`, `getUser` | B3 |
| 5 | `app/(auth)/reset-password/page.tsx` | `resetPasswordForEmail` | B4 |
| 6 | `app/(auth)/update-password/page.tsx` | `exchangeCodeForSession`, `getSession`, `updateUser` | B4 |
| 7 | `app/espace-professionnel/activation/page.tsx` | `getSession`, `updateUser` | B5 |
| 8 | `app/checkout/page.tsx` | `getUser` et lecture de `adresses_livraison` | B6 |
| 9 | `components/molecules/NotificationBell.tsx` | identique à l'admin | B7 |
| 10 | `app/recette/page.tsx`, `app/signature/page.tsx` | Server Components qui utilisent **par erreur** le client navigateur | B8 |
| 11 | `tests/unit/actions/actionLogin.test.ts`, `actionRegister.test.ts` | simulent `@repo/database/client` | B9 |

### B1. Enrichir la session lue côté serveur

Étendre `getRoleSite()` dans `lib-web/session-role.ts` pour qu'elle renvoie aussi le tarif :

```ts
export type SessionSite = {
  role: RoleSite;
  email: string | null;
  tarif: 'detail' | 'gros' | null;
};

export async function getSessionSite(): Promise<SessionSite> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { role: null, email: null, tarif: null };

  const { data } = await supabase
    .from('profiles')
    .select('role, status, type_tarif')
    .eq('id', user.id)
    .maybeSingle();

  const approuve = data?.status === 'approved';
  const role = approuve && (data.role === 'client' || data.role === 'livreur') ? data.role : null;
  return {
    role,
    email: user.email ?? null,
    tarif: data?.type_tarif === 'gros' ? 'gros' : 'detail',
  };
}
```

Dans `role-context.tsx`, le contexte transporte maintenant l'objet `SessionSite` entier. Ajouter `useSession()`, et garder `useRole()` pour ne pas toucher aux composants qui l'utilisent :

```tsx
const SessionContext = createContext<SessionSite>({ role: null, email: null, tarif: null });

export function RoleProvider({ session, children }: { session: SessionSite; children: ReactNode }) {
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}
export const useSession = () => useContext(SessionContext);
export const useRole = () => useContext(SessionContext).role;
```

Dans `app/layout.tsx` :

```tsx
const session = await getSessionSite();
// ...
<RoleProvider session={session}>
  <Header role={session.role} />
```

`useTarif.ts` devient une simple lecture du contexte :

```ts
'use client';
import { useSession } from './role-context';

export function useTarif(): 'detail' | 'gros' | null {
  return useSession().tarif;
}
```

Après une connexion ou une déconnexion, `router.refresh()` réexécute le layout serveur, et le tarif est mis à jour sans `onAuthStateChange`.

### B2. `AdminBar` : connexion et inscription par server actions

1. **Utilisateur :** lire `useSession().email` à la place de `getUser()` et `onAuthStateChange`. Supprimer les deux `useEffect` correspondants, ainsi que l'état `loading`.
2. **Connexion :** créer une action qui **renvoie** un résultat au lieu de rediriger. L'action `loginAction` existante redirige vers `/dashboard`, ce qui ne convient pas à un formulaire intégré à la barre.

   ```ts
   // actions/actionsLogin.ts
   export async function connexionEnLigneAction(email: string, password: string) {
     const supabase = await createClient();
     const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
     if (!error) return { ok: true as const };
     const messages: Record<string, string> = {
       'Invalid login credentials': 'Email ou mot de passe incorrect.',
       'Email not confirmed': "Votre adresse e-mail n'est pas encore confirmée.",
     };
     return { ok: false as const, message: messages[error.message] ?? 'Connexion impossible.' };
   }
   ```

   Dans le composant : `const r = await connexionEnLigneAction(loginEmail, loginPassword); if (r.ok) router.refresh();`
3. **Inscription :** procéder de la même façon avec une action `inscriptionEnLigneAction`, sur le modèle de `registerUser` dans `actions/actionRegister.ts`, mais qui renvoie un résultat au lieu de rediriger.
4. **Déconnexion :** `logoutAction` est déjà une server action. Après l'appel, faire un `router.refresh()`.

### B3. `SessionWatcher` : vérifier la session par une server action

Le middleware protège déjà `/dashboard`. Le rôle de `SessionWatcher` est de renvoyer l'utilisateur à l'accueil s'il revient sur un onglet alors que sa session a expiré.

```ts
// actions/actionSession.ts
'use server';
import { createClient } from '@repo/database/server';

export async function sessionActiveAction(): Promise<boolean> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return !!user;
}
```

```tsx
// app/dashboard/session-watcher.tsx : on garde focus et visibilitychange,
// et on remplace getUser et onAuthStateChange par :
const verifier = async () => {
  if (!(await sessionActiveAction())) window.location.replace('/');
};
```

L'événement `SIGNED_OUT` venant d'un autre onglet n'est plus capté, mais la vérification au retour de focus couvre ce cas.

### B4. Mot de passe oublié (web)

Aujourd'hui, le parcours se fait entièrement dans le navigateur, et le code-verifier PKCE est rangé dans un cookie lu par JavaScript. Il faut le reproduire côté serveur, sur le modèle de l'admin.

1. **Nouvelle server action** `actions/actionMotDePasse.ts`, qui appelle `resetPasswordForEmail(email, { redirectTo: \`${SITE_URL}/api/auth/callback?next=/update-password\` })` avec le client serveur. Le code-verifier est alors écrit dans un cookie httpOnly. Prévoir un message neutre en cas d'erreur.
2. **Nouvelle route** `app/api/auth/callback/route.ts`, copiée de `apps/admin/app/(auth)/callback/route.ts`. Elle appelle `exchangeCodeForSession(code)` avec le client partagé et contient le même filtre sur `next`.
3. **Redirections autorisées :** ajouter `http://localhost:3000/api/auth/callback**` à `additional_redirect_urls` dans `supabase/config.toml`, et l'URL de production dans le tableau de bord Supabase.
4. **`reset-password/page.tsx` :** le formulaire appelle la server action.
5. **`update-password/page.tsx` :**
   - supprimer `exchangeCodeForSession`, désormais fait par la route ;
   - remplacer `getSession` par une vérification côté serveur : la page devient un Server Component qui contrôle `getUser()` et affiche le formulaire client ou le message « lien invalide » ;
   - remplacer `updateUser` par une server action `majMotDePasseAction`, copiée de `apps/admin/actions/actionUpdatePassword.ts`. En profiter pour aligner le minimum à 8 caractères (la page actuelle accepte 6).
6. **Route `api/auth/confirm` :** elle reste valable pour les liens de type `token_hash` (modèles d'e-mail personnalisés). Elle utilise déjà le client partagé.

### B5. Activation du compte professionnel

`app/espace-professionnel/activation/page.tsx` doit suivre le même découpage :

- un Server Component vérifie `getUser()`, ce qui remplace `getSession` et l'état `pret` ;
- le formulaire client appelle `majMotDePasseAction`, l'action créée en B4.

### B6. Checkout

Dans `app/checkout/page.tsx`, la lecture de l'adresse se fait dans un `useEffect` avec le client navigateur. Deux possibilités :

- **recommandé :** transformer la page en Server Component, qui lit l'utilisateur et la dernière adresse puis les passe en props à un composant client `CheckoutClient` (même découpage que `app/(shop)/cart/` ou `app/gros/checkout/`) ;
- **sinon :** créer une server action `lireDerniereAdresseAction()` et l'appeler dans le `useEffect`.

`createOrderAction` est déjà une server action : rien à changer de ce côté.

### B7. Cloche de notifications (web)

Procéder comme en [A1](#a1-créer-les-server-actions--appsadminactionsactionnotificationsts) et [A2](#a2-réécrire-la-cloche-avec-une-interrogation-périodique) : créer `actions/actionNotifications.ts` et passer le composant en interrogation périodique.

Le code étant presque identique dans les deux applications (à une icône près), on peut en profiter pour déplacer le composant dans `@repo/ui`, avec les actions passées en props.

### B8. Server Components qui utilisent le client navigateur

Ces deux pages s'exécutent sur le serveur, où `createUserClient()` ne voit aucun cookie :

- `app/recette/page.tsx` : la lecture des produits fonctionne, mais en anonyme. Remplacer par `createClient` de `@repo/database/server`.
- `app/signature/page.tsx` : **bug actuel**, `getUser()` renvoie toujours `null`, donc `bulkActionHref` vaut toujours `/`. Remplacer par `createClient` de `@repo/database/server`.

### B9. Tests unitaires

`tests/unit/actions/actionLogin.test.ts` et `actionRegister.test.ts` simulent `@repo/database/client`. Il faut les adapter :

- simuler `@repo/database/server` à la place ;
- tester les nouvelles actions (`connexionEnLigneAction`, `inscriptionEnLigneAction`, `majMotDePasseAction`) plutôt que des appels au client.

Ensuite, lancer `pnpm test:unit` et `pnpm test:int`.

### B10. Vérifier qu'il ne reste aucun usage navigateur, puis activer l'option

```bash
grep -rn "@repo/database/client" apps/web --include=*.ts --include=*.tsx | grep -v node_modules
```

Cette commande ne doit rien renvoyer. Ensuite :

```bash
# apps/web/.env.local, et variables d'environnement de production du site web
AUTH_COOKIE_HTTP_ONLY=true
```

Dérouler la [recette](#7-recette-de-validation), partie web.

---

## 5. Phase C : nettoyage

1. **Supprimer le client navigateur :** retirer `packages/database/src/client/client.ts` et l'export `./client` de `packages/database/package.json`. Si l'option « jeton d'accès transmis au composant » a été retenue pour le temps réel, garder à la place un client minimal qui ne lit aucun cookie.
2. **Interdire son retour** par une règle ESLint, dans `packages/config-eslint/nextjs.js` :

   ```js
   'no-restricted-imports': ['error', {
     paths: [{ name: '@repo/database/client',
       message: 'Session httpOnly : utiliser @repo/database/server (Server Component ou server action).' }],
   }],
   ```

3. **Rendre httpOnly définitif :** dans `authCookieOptions()`, écrire `httpOnly: true` en dur, puis supprimer la variable `AUTH_COOKIE_HTTP_ONLY`.
4. **Documentation :** mettre à jour [audit-securite.md](audit-securite.md) (constat n° 2 corrigé).

---

## 6. Points d'attention

- **Mêmes options partout :** le client serveur et le middleware doivent écrire exactement les mêmes options (étape 0). Sinon, le cookie perd `httpOnly` au premier renouvellement du jeton, environ toutes les heures (`jwt_expiry = 3600`).
- **Cookies découpés :** les morceaux `sb-*-auth.0`, `.1`… reçoivent les mêmes options, il n'y a rien à faire de plus. Vérifier tous les morceaux dans les DevTools.
- **`secure` :** il n'est activé qu'en production. En local, le site est servi en `http://`, et certains navigateurs (Safari) refusent un cookie `Secure` sur `http://localhost`.
- **Transition :** un cookie déjà présent garde ses anciennes options jusqu'à sa réécriture. Pour un passage net, demander une reconnexion ou vider les cookies au déploiement.
- **Déconnexion :** `logoutAction` (web) et `logoutAdmin` suppriment déjà le cookie côté serveur, ce qui fonctionne avec httpOnly.
- **Domaines :** les cookies de l'admin et du site web ont des noms différents. En local, les deux applications sont servies sur `localhost` et voient donc les cookies l'une de l'autre, ce qui est sans effet puisque chacune ne lit que le sien. En production, garder des sous-domaines distincts et ne pas définir `domain`.
- **Charge :** l'interrogation des notifications envoie une requête toutes les 30 secondes par onglet visible. C'est négligeable pour l'admin. Pour le site web, on peut passer à 60 secondes.

---

## 7. Recette de validation

À dérouler pour chaque application, avec `AUTH_COOKIE_HTTP_ONLY=true` et après reconnexion.

**Cookies (DevTools → Application → Cookies)**
- [ ] `sb-admin-auth*` et `sb-web-auth*` : case **HttpOnly** cochée, `SameSite=Lax`, expiration « Session ».
- [ ] En production : case **Secure** cochée.
- [ ] Dans la console : `document.cookie` ne contient plus `sb-*-auth`.
- [ ] Après plus d'une heure d'activité (renouvellement du jeton), le cookie est toujours HttpOnly.

**Admin**
- [ ] Connexion admin et manager ; refus d'un client sur `/login` admin.
- [ ] Accès manager refusé sur `/admin/users`, `/admin/managers`, `/admin/demandes-pro`.
- [ ] Cloche : notifications affichées, toast d'une nouvelle notification sous 30 secondes, « tout marquer lu ».
- [ ] Mot de passe oublié : e-mail reçu, lien vers `/callback`, puis `/resetPassword/update`, nouveau mot de passe accepté.
- [ ] Déconnexion : le cookie est supprimé, et `/admin` renvoie vers `/login`.

**Site web**
- [ ] Connexion et inscription depuis la barre (`AdminBar`) ; le header se met à jour sans recharger la page.
- [ ] Tarif `gros` : prix et panier gros affichés après connexion d'un grossiste ; prix détail après déconnexion.
- [ ] `/dashboard` : retour sur l'onglet après expiration de la session, puis redirection vers `/`.
- [ ] Mot de passe oublié et page `update-password`.
- [ ] Activation d'un compte professionnel.
- [ ] Checkout : adresse préremplie, commande créée.
- [ ] Livreur : `/livraisons` accessible, `/dashboard` refusé.
- [ ] Page `signature` : le lien « commande en gros » mène à `/dashboard` quand l'utilisateur est connecté.

**Non-régression**
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test:unit`, `pnpm test:int`, `pnpm test:e2e`.

---

## 8. Retour arrière

Tant que la phase C n'est pas faite, revenir en arrière ne demande qu'une ligne : mettre `AUTH_COOKIE_HTTP_ONLY=false` (ou supprimer la variable) dans l'environnement de l'application, puis redémarrer. Les cookies redeviennent lisibles à leur prochaine écriture. Le code migré côté serveur fonctionne dans les deux modes, il n'y a donc rien d'autre à annuler.
