import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const DOSSIERS = ['apps', 'packages'];
const IGNORES = new Set(['node_modules', '.next', 'dist', 'build', '.turbo', 'coverage', 'test-results', 'playwright-report']);
const CE_FICHIER = fileURLToPath(import.meta.url);

const INTERDITS: { motif: RegExp; raison: string }[] = [
  { motif: /\bcreateBrowserClient\b/, raison: 'client Supabase navigateur (@supabase/ssr)' },
  { motif: /['"]@repo\/database\/client['"]/, raison: 'ancien export @repo/database/client' },
];

function fichiersSource(dossier: string): string[] {
  const resultat: string[] = [];
  for (const nom of readdirSync(dossier)) {
    if (IGNORES.has(nom)) continue;
    const chemin = path.join(dossier, nom);
    if (statSync(chemin).isDirectory()) resultat.push(...fichiersSource(chemin));
    else if (/\.(ts|tsx|js|jsx|mjs)$/.test(nom) && !nom.endsWith('.d.ts')) resultat.push(chemin);
  }
  return resultat;
}

describe('session httpOnly', () => {
  it('aucun code ne crée de client Supabase navigateur', () => {
    const fichiers = DOSSIERS.flatMap((d) => fichiersSource(path.join(RACINE, d))).filter((f) => f !== CE_FICHIER);
  
    expect(fichiers.some((f) => f.includes(`${path.sep}apps${path.sep}web${path.sep}`))).toBe(true);

    const violations = fichiers.flatMap((f) => {
      const texte = readFileSync(f, 'utf-8');
      return INTERDITS.filter(({ motif }) => motif.test(texte)).map(
        ({ raison }) => `${path.relative(RACINE, f)} : ${raison}`,
      );
    });

    expect(violations, 'Utiliser @repo/database/server à la place').toEqual([]);
  });
});
