import { createClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { admin, creerUtilisateur, supprimerUtilisateurs, type Utilisateur } from './helpers'

const suffixe = Date.now().toString(36)
let produitId: string
let offreActiveId: string
let offreInactiveId: string
let gros: Utilisateur
let detail: Utilisateur

beforeAll(async () => {
  const { data: p, error: ep } = await admin
    .from('produits')
    .insert({
      nom: `Test offres gros ${suffixe}`,
      slug: `test-offres-gros-${suffixe}`,
      prix_unitaire: 1000,
      stock: 100000,
      unite_base: 'g',
    })
    .select('id')
    .single()
  if (ep) throw ep
  produitId = p.id

  const { data: actif, error: ea } = await admin
    .from('conditionnements')
    .insert({ produit_id: produitId, tarif: 'gros', libelle: 'Actif', quantite_base: 5000, prix: 12000, actif: true })
    .select('id')
    .single()
  if (ea) throw ea
  offreActiveId = actif.id

  const { data: inactif, error: ei } = await admin
    .from('conditionnements')
    .insert({ produit_id: produitId, tarif: 'gros', libelle: 'Inactif', quantite_base: 5000, prix: 12000, actif: false })
    .select('id')
    .single()
  if (ei) throw ei
  offreInactiveId = inactif.id

  gros = await creerUtilisateur('gros')
  detail = await creerUtilisateur('detail')
})

afterAll(async () => {
  await admin.from('conditionnements').delete().eq('produit_id', produitId)
  await admin.from('produits').delete().eq('id', produitId)
  await supprimerUtilisateurs([gros?.id, detail?.id])
})

describe('offres gros : visibilité', () => {
  it('un compte gros voit l offre active et pas l inactive', async () => {
    const { data } = await gros.client.from('conditionnements').select('id').eq('produit_id', produitId)
    const ids = (data ?? []).map((l) => l.id)
    expect(ids).toContain(offreActiveId)
    expect(ids).not.toContain(offreInactiveId)
  })

  it("un compte détail ne voit aucune offre gros", async () => {
    const { data } = await detail.client.from('conditionnements').select('id').eq('produit_id', produitId).eq('tarif', 'gros')
    expect(data).toHaveLength(0)
  })

  it('un visiteur anonyme ne voit aucune offre gros', async () => {
    const anonyme = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: false },
    })
    const { data } = await anonyme.from('conditionnements').select('id').eq('produit_id', produitId).eq('tarif', 'gros')
    expect(data ?? []).toHaveLength(0)
  })
})