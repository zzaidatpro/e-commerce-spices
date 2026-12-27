import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { admin, creerUtilisateur, supprimerUtilisateurs, type Utilisateur } from './helpers'

const suffixe = Date.now().toString(36)
let produitId: string
let a: Utilisateur
let b: Utilisateur

beforeAll(async () => {
  const { data, error } = await admin
    .from('produits')
    .insert({
      nom: `Test favori ${suffixe}`,
      slug: `test-favori-${suffixe}`,
      prix_unitaire: 1000,
      stock: 1000,
      unite_base: 'g',
    })
    .select('id')
    .single()
  if (error) throw error
  produitId = data.id

  a = await creerUtilisateur('gros')
  b = await creerUtilisateur('gros')
})

afterAll(async () => {
  await admin.from('favoris').delete().eq('produit_id', produitId)
  await admin.from('produits').delete().eq('id', produitId)
  await supprimerUtilisateurs([a?.id, b?.id])
})

describe('favoris', () => {
   it('un favori répété ne crée pas de doublon', async () => {
    const ligne = { profile_id: a.id, produit_id: produitId }
    const premier = await a.client.from('favoris').upsert(ligne, { onConflict: 'profile_id, produit_id',  ignoreDuplicates: true })
    expect(premier.error).toBeNull()
    const second = await a.client.from('favoris').upsert(ligne, { onConflict: 'profile_id, produit_id',  ignoreDuplicates: true })
    expect(second.error).toBeNull()

    const { data, error } = await a.client.from('favoris').select('produit_id').eq('produit_id', produitId)
    expect(error).toBeNull()
    expect(data).toHaveLength(1)
  })

  it("un utilisateur ne voit pas les favoris d'un autre", async () => {
    const { data, error } = await b.client.from('favoris').select('produit_id').eq('produit_id', produitId)
    expect(error).toBeNull()
    expect(data).toHaveLength(0)
  })
})