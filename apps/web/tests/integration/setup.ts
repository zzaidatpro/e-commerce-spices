import { existsSync } from 'node:fs'
import path from 'node:path'

const fichierEnv = path.resolve(import.meta.dirname, '../../.env.test')
if (existsSync(fichierEnv)) {
  process.loadEnvFile(fichierEnv)
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''

let hote: string
try {
  hote = new URL(url).hostname
} catch {
  throw new Error("Tests d'intégration : NEXT_PUBLIC_SUPABASE_URL absente ou invalide.")
}

if (hote !== '127.0.0.1' && hote !== 'localhost') {
  throw new Error(
    `Tests d'intégration refusés : l'URL pointe vers "${hote}". Seule une URL locale est autorisée.`,
  )
}