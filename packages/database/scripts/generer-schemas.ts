import { readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync, existsSync } from 'node:fs';
import path from 'node:path';

const RACINE = process.cwd();
const TYPES = path.join(RACINE, 'src', 'types', 'db.types.ts');
const SORTIE = path.join(RACINE, 'src', 'schemas', 'generated');

// Tables jamais exposees par un schema genere
const EXCLUES = new Set([
  'identifiants_gros',
  'demandes_pro',
  'codes_livraison',
  'livraisons_historique',
  'demandes_modification_gros',
]);

// Colonnes en text contraintes par CHECK (non visibles dans db.types.ts)
const VALEURS_CHECK: Record<string, string[]> = {
  'orders.canal': ['detail', 'gros'],
  'profiles.type_tarif': ['detail', 'gros'],
  'conditionnements.tarif': ['detail', 'gros'],
  'retours.statut': ['demande', 'accepte', 'refuse', 'rembourse'],
};

type Colonne = { nom: string; type: string };

// Ne parcourir que le schema public : le fichier contient aussi graphql_public
function blocPublic(texte: string): string {
  const debut = texte.indexOf('"public": {');
  return debut < 0 ? texte : texte.slice(debut);
}

// Valeurs des enums PostgreSQL, lues dans le bloc Enums du schema public
function lireEnums(texte: string): Record<string, string[]> {
  const t = blocPublic(texte);
  const debut = t.indexOf('Enums: {');
  if (debut < 0) return {};
  const fin = t.indexOf('}', debut);
  const bloc = t.slice(debut, fin);

  const enums: Record<string, string[]> = {};
  const re = /"(\w+)":\s*([^,]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(bloc))) {
    const valeurs = [...m[2].matchAll(/"([^"]+)"/g)].map((v) => v[1]);
    if (valeurs.length > 0) enums[m[1]] = valeurs;
  }
  return enums;
}

// Tables et colonnes, lues dans le bloc Tables du schema public
function lireTables(texte: string): Record<string, Colonne[]> {
  const t = blocPublic(texte);
  const debut = t.indexOf('Tables: {');
  const fin = t.indexOf('Views: {', debut);
  if (debut < 0 || fin < 0) return {};
  const bloc = t.slice(debut, fin);

  const tables: Record<string, Colonne[]> = {};
  const reTable = /"(\w+)":\s*\{\s*Row:\s*\{([^}]*)\}/g;
  let m: RegExpExecArray | null;
  while ((m = reTable.exec(bloc))) {
    const colonnes: Colonne[] = [];
    const reChamp = /"(\w+)"\??:\s*([^,\n]+)/g;
    let c: RegExpExecArray | null;
    while ((c = reChamp.exec(m[2]))) {
      colonnes.push({ nom: c[1], type: c[2].trim() });
    }
    tables[m[1]] = colonnes;
  }
  return tables;
}

function zodDeColonne(table: string, col: Colonne, enums: Record<string, string[]>): string {
  const nullable = /\|\s*null$/.test(col.type);
  const base = col.type.replace(/\s*\|\s*null$/, '').trim();

  let zod: string;

  // Reference a un enum PostgreSQL : Database["public"]['Enums']["nom_enum"]
  const refEnum = /Enums.*\["(\w+)"\]$/.exec(base);
  if (refEnum && enums[refEnum[1]]) {
    zod = `z.enum([${enums[refEnum[1]].map((v) => `'${v}'`).join(', ')}])`;
  } else if (VALEURS_CHECK[`${table}.${col.nom}`] && base === 'string') {
    zod = `z.enum([${VALEURS_CHECK[`${table}.${col.nom}`].map((v) => `'${v}'`).join(', ')}])`;
  } else if (base === 'string') {
    zod = col.nom === 'id' || col.nom.endsWith('_id') ? 'z.string().uuid()' : 'z.string()';
  } else if (base === 'number') {
    zod = 'z.number()';
  } else if (base === 'boolean') {
    zod = 'z.boolean()';
  } else {
    zod = 'z.unknown()';
  }

  return nullable ? `${zod}.nullable()` : zod;
}

function genererTable(table: string, colonnes: Colonne[], enums: Record<string, string[]>): string {
  const champs = colonnes.map((c) => `  ${c.nom}: ${zodDeColonne(table, c, enums)},`);
  const nomType = table.charAt(0).toUpperCase() + table.slice(1);
  return [
    '// Genere par scripts/generer-schemas.ts : ne pas modifier a la main.',
    "import { z } from 'zod';",
    '',
    `export const ${table}Row = z.object({`,
    ...champs,
    '});',
    '',
    `export type ${nomType}Row = z.infer<typeof ${table}Row>;`,
    '',
  ].join('\n');
}

function main() {
  const texte = readFileSync(TYPES, 'utf8');
  const tables = lireTables(texte);
  const enums = lireEnums(texte);
  const noms = Object.keys(tables);

  if (noms.length === 0) {
    console.error(`Aucune table trouvee dans ${TYPES}.`);
    process.exit(1);
  }

  mkdirSync(SORTIE, { recursive: true });
  if (existsSync(SORTIE)) {
    for (const f of readdirSync(SORTIE)) unlinkSync(path.join(SORTIE, f));
  }

  const index: string[] = [];
  for (const table of noms) {
    if (EXCLUES.has(table)) continue;
    writeFileSync(path.join(SORTIE, `${table}.ts`), genererTable(table, tables[table], enums), 'utf8');
    index.push(`export * from './${table}';`);
  }

  writeFileSync(path.join(SORTIE, 'index.ts'), index.join('\n') + '\n', 'utf8');
  console.log(`Schemas generes : ${index.length} tables sur ${noms.length} (exclues : ${[...EXCLUES].join(', ')})`);
  console.log(`Enums lus : ${Object.keys(enums).join(', ')}`);
}

main();