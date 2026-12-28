import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { randomUUID } from 'node:crypto'


function variableRequise(nom: string): string {
  const valeur = process.env[nom]
  if (!valeur) {
    throw new Error(`${nom} absent de .env.test`)
  }
  return valeur
}
const url = variableRequise('NEXT_PUBLIC_SUPABASE_URL')
const anon = variableRequise('NEXT_PUBLIC_SUPABASE_ANON_KEY')
const service = variableRequise('SUPABASE_SERVICE_ROLE_KEY')
const motDePasse = variableRequise('TEST_PASSWORD')
if (!motDePasse) {
  throw new Error("TEST_PASSWORD absent de .env.test")
}

export const admin = createClient(url, service, { auth: { persistSession: false } })

export type Utilisateur = { id: string; email: string; client: SupabaseClient }

export async function creerUtilisateur(
  tarif: 'gros' | 'detail',
  role: 'client' | 'admin' = 'client',
): Promise<Utilisateur> {
  const email = `test-${randomUUID()}@test.local`

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: motDePasse,
    email_confirm: true,
  })
  if (error) throw error

  // Le profil peut être créé par trigger : upsert pour fixer les champs de test
  const { error: errProfil } = await admin.from('profiles').upsert({
    id: data.user.id,
    email,
    nom: 'Test',
    prenom: 'Intégration',
    role,
    type_tarif: tarif,
    status: 'approved',
  })
  if (errProfil) throw errProfil

  const client = createClient(url, anon, { auth: { persistSession: false } })
  const { error: errLogin } = await client.auth.signInWithPassword({ email, password: motDePasse })
  if (errLogin) throw errLogin

  return { id: data.user.id, email, client }
}

export async function supprimerUtilisateurs(ids: (string | undefined)[]) {
  for (const id of ids.filter((i): i is string => Boolean(i))) {
    await admin.auth.admin.deleteUser(id)
  }
}

export const IDENTIFIANTS_TEST = {
  raison_sociale: 'Épices Test SARL',
  adresse: '12 rue des Épices',
  wilaya: 'Alger',
  activite: 'Grossiste en épices',
  num_rc: 'RC-16-0001',
  nif: '123456789012345',
  nis: '543210987654321',
  rib: '00799999000123456789',
}

// Coordonnées approuvées d'un grossiste, comme après une demande pro
export async function creerIdentifiantsGros(profileId: string) {
  const { error } = await admin.from('identifiants_gros').insert({ profile_id: profileId, ...IDENTIFIANTS_TEST })
  if (error) throw error
}
