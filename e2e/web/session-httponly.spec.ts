import { test, expect } from '@playwright/test';
import { WEB, loginWeb } from '../helpers';

// docs/passage_vers_httpOnly.md, phase B : la session du site n'est plus lisible en JavaScript
test.describe('Session web httpOnly', () => {
  test('le cookie de session est httpOnly, Lax et de session', async ({ page, context }) => {
    await loginWeb(page, 'client');

    const session = (await context.cookies(WEB)).filter((c) => c.name.startsWith('sb-web-auth'));
    expect(session.length).toBeGreaterThan(0);
    for (const c of session) {
      expect(c.httpOnly, `${c.name} doit être httpOnly`).toBe(true);
      expect(c.sameSite).toBe('Lax');
      // -1 : cookie de session, supprimé à la fermeture du navigateur
      expect(c.expires, `${c.name} ne doit pas avoir de date d'expiration`).toBe(-1);
    }

    expect(await page.evaluate(() => document.cookie)).not.toContain('sb-web-auth');
  });

  test('connexion puis déconnexion depuis la barre, sans accès JS à la session', async ({ page, context }) => {
    await loginWeb(page, 'client');

    // L'e-mail affiché vient du layout serveur (contexte de session)
    await page.goto(`${WEB}/dashboard`);
    await expect(page).toHaveURL(/\/dashboard/);
    await page.getByTestId('notif-bell').click();
    await expect(page.getByTestId('notif-list')).toBeVisible();

    await page.getByTitle('Déconnexion').click();
    // exact : sans lui, « Connexion » correspond aussi au bouton « Déconnexion »
    await expect(page.getByTitle('Connexion', { exact: true })).toBeVisible({ timeout: 15_000 });
    // Cookie supprimé par la réponse serveur de logoutAction (le navigateur ne peut pas le faire)
    await expect
      .poll(async () => (await context.cookies(WEB)).filter((c) => c.name.startsWith('sb-web-auth')).length)
      .toBe(0);
  });
});
