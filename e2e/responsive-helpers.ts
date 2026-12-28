import { expect, type Page } from '@playwright/test';

export const LARGEURS = [360, 768] as const;

// Éléments qui sortent de l'écran sans être dans un conteneur qui défile ou masque
export async function debordements(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const w = window.innerWidth;
    const fautifs: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('body *')) {
      const b = el.getBoundingClientRect();
      if (b.width === 0 || (b.right <= w + 1 && b.left >= -1)) continue;
      let p = el.parentElement;
      let contenu = false;
      while (p && p !== document.body) {
        if (['auto', 'scroll', 'hidden', 'clip'].includes(getComputedStyle(p).overflowX)) {
          contenu = true;
          break;
        }
        p = p.parentElement;
      }
      if (contenu) continue;
      // Tiroir fermé, hors écran par translation (Tailwind v4 utilise la propriété translate)
      const s = getComputedStyle(el);
      if (s.position === 'fixed' && (s.transform !== 'none' || (s.translate && s.translate !== 'none'))) continue;
      fautifs.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ').slice(0, 3).join('.')}`);
    }
    return fautifs.slice(0, 5);
  });
}

export async function attendreSansDebordement(page: Page, route: string) {
  const fautifs = await debordements(page);
  const largeurPage = await page.evaluate(() => document.documentElement.scrollWidth);
  const largeur = page.viewportSize()!.width;
  expect(fautifs, `${route} à ${largeur}px : éléments hors écran`).toEqual([]);
  expect(largeurPage, `${route} à ${largeur}px : défilement horizontal de la page`).toBeLessThanOrEqual(largeur);
}
