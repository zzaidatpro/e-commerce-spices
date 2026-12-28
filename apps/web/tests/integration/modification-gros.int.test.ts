import { createHash } from 'node:crypto'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { admin, creerIdentifiantsGros, creerUtilisateur, supprimerUtilisateurs, type Utilisateur } from './helpers'

const BON_CODE = '12345678'
const MAUVAIS_CODE = '00000000'

let gros: Utilisateur
let demandeId: string

type Resultat = { valide: boolean; tentatives_restantes: number }

// Simule un code envoyé par l'admin, compteur remis à zéro
async function envoyerCode() {
  const { error } = await admin
    .from('demandes_modification_gros')
    .update({
      statut: 'code_envoye',
      code_hash: createHash('sha256').update(BON_CODE).digest('hex'),
      code_expire_at: new Date(Date.now() + 3_600_000).toISOString(),
      tentatives_code: 0,
    })
    .eq('id', demandeId)
  if (error) throw error
}

async function saisir(code: string) {
  return gros.client.rpc('saisir_code_modification', { p_demande: demandeId, p_code: code })
}

beforeAll(async () => {
  gros = await creerUtilisateur('gros')
  await creerIdentifiantsGros(gros.id)

  const { data, error } = await gros.client.rpc('soumettre_modification_gros', {
    p_valeurs: { adresse: '7 avenue Nouvelle' },
  })
  if (error) throw error
  demandeId = data
})

beforeEach(envoyerCode)

afterAll(async () => {
  await supprimerUtilisateurs([gros?.id])
})

describe('demandes de modification gros : code_hash protégé', () => {
  it('le titulaire lit sa demande sans code_hash', async () => {
    const { data, error } = await gros.client
      .from('demandes_modification_gros')
      .select('id, statut, code_expire_at, tentatives_code')
      .eq('id', demandeId)
      .single()
    expect(error).toBeNull()
    expect(data?.statut).toBe('code_envoye')
  })

  it('le titulaire ne peut pas lire code_hash', async () => {
    const { data, error } = await gros.client.from('demandes_modification_gros').select('code_hash').eq('id', demandeId)
    expect(error).not.toBeNull()
    expect(data).toBeNull()
  })

  it('select * est refusé au titulaire', async () => {
    const { error } = await gros.client.from('demandes_modification_gros').select('*').eq('id', demandeId)
    expect(error).not.toBeNull()
  })
})

describe('demandes de modification gros : saisie du code limitée à 5 tentatives', () => {
  it('un mauvais code est refusé et décompte les tentatives', async () => {
    const { data, error } = await saisir(MAUVAIS_CODE)
    expect(error).toBeNull()
    expect(data as Resultat).toEqual({ valide: false, tentatives_restantes: 4 })

    const { data: ligne } = await gros.client
      .from('demandes_modification_gros')
      .select('statut, tentatives_code')
      .eq('id', demandeId)
      .single()
    expect(ligne).toEqual({ statut: 'code_envoye', tentatives_code: 1 })
  })

  it('le bon code est accepté après des échecs', async () => {
    await saisir(MAUVAIS_CODE)
    await saisir(MAUVAIS_CODE)
    const { data, error } = await saisir(BON_CODE)
    expect(error).toBeNull()
    expect((data as Resultat).valide).toBe(true)

    const { data: ligne } = await gros.client.from('demandes_modification_gros').select('statut').eq('id', demandeId).single()
    expect(ligne?.statut).toBe('code_saisi')
  })

  it('au 5e échec le code est invalidé, même le bon code est ensuite refusé', async () => {
    for (let i = 1; i <= 4; i++) {
      const { data } = await saisir(MAUVAIS_CODE)
      expect((data as Resultat).tentatives_restantes).toBe(5 - i)
    }
    const { data: cinquieme } = await saisir(MAUVAIS_CODE)
    expect(cinquieme as Resultat).toEqual({ valide: false, tentatives_restantes: 0 })

    const { data: ligne } = await gros.client
      .from('demandes_modification_gros')
      .select('statut, code_expire_at')
      .eq('id', demandeId)
      .single()
    expect(ligne).toEqual({ statut: 'documents_verifies', code_expire_at: null })

    const { error } = await saisir(BON_CODE)
    expect(error?.message).toContain('Aucun code attendu')
  })

  it('des saisies simultanées ne dépassent pas la limite', async () => {
    const resultats = await Promise.all(Array.from({ length: 8 }, () => saisir(MAUVAIS_CODE)))
    const comptees = resultats.filter((r) => r.error === null)
    expect(comptees).toHaveLength(5)

    const { data: ligne } = await gros.client
      .from('demandes_modification_gros')
      .select('statut, tentatives_code')
      .eq('id', demandeId)
      .single()
    expect(ligne).toEqual({ statut: 'documents_verifies', tentatives_code: 5 })
  })
})
