import { test, expect } from '@playwright/test';
import { ADMIN, loginAdmin } from '../helpers';

// La session admin n'est plus lisible en JavaScript
test.describe('Session admin httpOnly', () => {
  test('le cookie de session est httpOnly, Lax et de session', async ({ page, context }) => {
    await loginAdmin(page, 'admin');
    await page.goto(`${ADMIN}/admin`);

    const session = (await context.cookies(ADMIN)).filter((c) => c.name.startsWith('sb-admin-auth'));
    expect(session.length).toBeGreaterThan(0);
    for (const c of session) {
      expect(c.httpOnly, `${c.name} doit être httpOnly`).toBe(true);
      expect(c.sameSite).toBe('Lax');
      // Cookie de session, supprimé à la fermeture du navigateur
      expect(c.expires, `${c.name} ne doit pas avoir de date d'expiration`).toBe(-1);
    }

    const lisibleEnJs = await page.evaluate(() => document.cookie);
    expect(lisibleEnJs).not.toContain('sb-admin-auth');
  });

  test('la cloche fonctionne sans accès JS à la session', async ({ page }) => {
    await loginAdmin(page, 'manager');
    await page.goto(`${ADMIN}/admin`);

    await page.getByTestId('notif-bell').click();
    await expect(page.getByTestId('notif-list')).toBeVisible();
  });
});
