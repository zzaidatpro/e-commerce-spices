import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { admin, creerUtilisateur, supprimerUtilisateurs, type Utilisateur } from './helpers'

let a: Utilisateur
let b: Utilisateur

beforeAll(async () => {
  a = await creerUtilisateur('gros')
  b = await creerUtilisateur('gros')
})

afterAll(async () => {
  await admin.from('adresses_livraison').delete().in('profile_id', [a?.id, b?.id].filter((i): i is string => Boolean(i)))
  await supprimerUtilisateurs([a?.id, b?.id])
})

describe('adresses_livraison : isolation', () => {
  it('un utilisateur ne voit que ses propres adresses', async () => {
    const { error } = await a.client.from('adresses_livraison').insert({
      profile_id: a.id,
      type_lieu: 'maison',
      adresse_complete: 'Alger centre',
    })
    expect(error).toBeNull()

    const { data } = await b.client.from('adresses_livraison').select('id')
    expect(data).toHaveLength(0)
  })

  it("un utilisateur ne peut pas insérer une adresse pour un autre profil", async () => {
    const { error } = await a.client.from('adresses_livraison').insert({
      profile_id: b.id,
      type_lieu: 'depot',
      adresse_complete: 'Oran',
    })
    expect(error).not.toBeNull()
  })
})