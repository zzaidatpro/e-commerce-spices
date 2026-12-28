import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  admin,
  creerIdentifiantsGros,
  creerUtilisateur,
  IDENTIFIANTS_TEST,
  supprimerUtilisateurs,
  type Utilisateur,
} from './helpers'

let gros: Utilisateur
let autre: Utilisateur
let equipe: Utilisateur

async function identifiants(profileId: string) {
  const { data, error } = await admin.from('identifiants_gros').select('*').eq('profile_id', profileId).single()
  if (error) throw error
  return data
}

async function statut(id: string) {
  const { data } = await admin.from('demandes_modification_gros').select('statut, motif_refus').eq('id', id).single()
  return data
}

async function cloreDemandes(profileId: string) {
  await admin.from('demandes_modification_gros').delete().eq('profile_id', profileId)
}

beforeAll(async () => {
  gros = await creerUtilisateur('gros')
  autre = await creerUtilisateur('gros')
  equipe = await creerUtilisateur('detail', 'admin')
  await creerIdentifiantsGros(gros.id)
  await creerIdentifiantsGros(autre.id)
})

afterAll(async () => {
  await supprimerUtilisateurs([gros?.id, autre?.id, equipe?.id])
})

describe('modification gros : soumission', () => {
  it('le grossiste lit ses coordonnées, pas celles des autres', async () => {
    const { data } = await gros.client.from('identifiants_gros').select('profile_id, nif')
    expect(data).toEqual([{ profile_id: gros.id, nif: IDENTIFIANTS_TEST.nif }])
  })

  it('NIF et NIS ne sont pas modifiables', async () => {
    for (const cle of ['nif', 'nis']) {
      const { error } = await gros.client.rpc('soumettre_modification_gros', { p_valeurs: { [cle]: '999999999999999' } })
      expect(error?.message).toContain('NIF et le NIS')
    }
  })

  it('un champ inconnu, une valeur vide ou un RIB invalide sont refusés', async () => {
    const cas = [
      [{ status: 'approved' }, 'Champ non modifiable'],
      [{ adresse: '   ' }, 'Valeur vide'],
      [{ rib: '123' }, 'RIB invalide'],
      [{}, 'Aucune modification'],
      [{ adresse: IDENTIFIANTS_TEST.adresse }, 'Aucune modification'],
    ] as const
    for (const [valeurs, message] of cas) {
      const { error } = await gros.client.rpc('soumettre_modification_gros', { p_valeurs: valeurs })
      expect(error?.message).toContain(message)
    }
  })

  it('un compte sans coordonnées ne peut pas soumettre', async () => {
    const sansIdent = await creerUtilisateur('gros')
    try {
      const { error } = await sansIdent.client.rpc('soumettre_modification_gros', { p_valeurs: { adresse: 'x y z' } })
      expect(error?.message).toContain('Aucune coordonnée')
    } finally {
      await supprimerUtilisateurs([sansIdent.id])
    }
  })

  it('le grossiste ne peut pas faire avancer ni approuver sa propre demande', async () => {
    const { data: id } = await gros.client.rpc('soumettre_modification_gros', { p_valeurs: { adresse: 'Rue A' } })
    try {
      const essais = [
        gros.client.rpc('changer_statut_modification', { p_demande: id, p_nouveau: 'recue' }),
        gros.client.rpc('generer_code_modification', { p_demande: id }),
        gros.client.rpc('approuver_modification_gros', { p_demande: id }),
        gros.client.rpc('refuser_modification_gros', { p_demande: id, p_motif: 'je me refuse' }),
      ]
      for (const { error } of await Promise.all(essais)) {
        expect(error?.message).toContain('réservé à l')
      }
      // Aucune écriture directe : pas de policy update
      await gros.client.from('demandes_modification_gros').update({ statut: 'approuvee' }).eq('id', id)
      expect((await statut(id))?.statut).toBe('envoyee')
    } finally {
      await cloreDemandes(gros.id)
    }
  })
})

describe('modification gros : validation par l’admin', () => {
  it('parcours complet : les nouvelles valeurs ne sont appliquées qu’à l’approbation', async () => {
    const nouvelles = { adresse: '7 avenue Nouvelle', rib: '00711111000987654321' }
    const { data: id, error } = await gros.client.rpc('soumettre_modification_gros', { p_valeurs: nouvelles })
    expect(error).toBeNull()

    const etapes = ['recue', 'documents_demandes', 'documents_envoyes', 'documents_verifies'] as const
    for (const etape of etapes) {
      const { error: e } = await equipe.client.rpc('changer_statut_modification', { p_demande: id, p_nouveau: etape })
      expect(e).toBeNull()
    }
    expect(await identifiants(gros.id)).toMatchObject({ adresse: IDENTIFIANTS_TEST.adresse })

    // Approbation impossible avant la confirmation des données
    const { error: tropTot } = await equipe.client.rpc('approuver_modification_gros', { p_demande: id })
    expect(tropTot?.message).toContain('confirmées')

    const { data: code } = await equipe.client.rpc('generer_code_modification', { p_demande: id })
    expect(code).toMatch(/^\d{8}$/)

    const { data: saisie } = await gros.client.rpc('saisir_code_modification', { p_demande: id, p_code: code })
    expect(saisie).toMatchObject({ valide: true })

    const { error: eConf } = await equipe.client.rpc('changer_statut_modification', {
      p_demande: id,
      p_nouveau: 'donnees_confirmees',
    })
    expect(eConf).toBeNull()

    const { error: eAppro } = await equipe.client.rpc('approuver_modification_gros', { p_demande: id })
    expect(eAppro).toBeNull()

    expect((await statut(id))?.statut).toBe('approuvee')
    expect(await identifiants(gros.id)).toMatchObject({
      ...nouvelles,
      raison_sociale: IDENTIFIANTS_TEST.raison_sociale,
      nif: IDENTIFIANTS_TEST.nif,
      nis: IDENTIFIANTS_TEST.nis,
    })
    // Les coordonnées de l'autre grossiste sont intactes
    expect(await identifiants(autre.id)).toMatchObject({ adresse: IDENTIFIANTS_TEST.adresse })
  })

  it('les étapes ne peuvent pas être sautées', async () => {
    const { data: id } = await autre.client.rpc('soumettre_modification_gros', { p_valeurs: { wilaya: 'Oran' } })
    try {
      const { error } = await equipe.client.rpc('changer_statut_modification', {
        p_demande: id,
        p_nouveau: 'documents_verifies',
      })
      expect(error?.message).toContain('Transition non autorisée')
      const { error: eCode } = await equipe.client.rpc('generer_code_modification', { p_demande: id })
      expect(eCode?.message).toContain('documents doivent être vérifiés')
    } finally {
      await cloreDemandes(autre.id)
    }
  })

  it('un nouveau code remplace l’ancien et remet le compteur à zéro', async () => {
    const { data: id } = await autre.client.rpc('soumettre_modification_gros', { p_valeurs: { activite: 'Restaurant' } })
    try {
      for (const etape of ['recue', 'documents_demandes', 'documents_envoyes', 'documents_verifies'] as const) {
        await equipe.client.rpc('changer_statut_modification', { p_demande: id, p_nouveau: etape })
      }
      const { data: ancien } = await equipe.client.rpc('generer_code_modification', { p_demande: id })
      await autre.client.rpc('saisir_code_modification', { p_demande: id, p_code: '00000000' })
      const { data: nouveau } = await equipe.client.rpc('generer_code_modification', { p_demande: id })

      const { data: ligne } = await autre.client
        .from('demandes_modification_gros')
        .select('tentatives_code')
        .eq('id', id)
        .single()
      expect(ligne?.tentatives_code).toBe(0)

      if (ancien !== nouveau) {
        const { data: r } = await autre.client.rpc('saisir_code_modification', { p_demande: id, p_code: ancien })
        expect(r).toMatchObject({ valide: false })
      }
      const { data: ok } = await autre.client.rpc('saisir_code_modification', { p_demande: id, p_code: nouveau })
      expect(ok).toMatchObject({ valide: true })
    } finally {
      await cloreDemandes(autre.id)
    }
  })

  it('refus motivé : visible par le grossiste, coordonnées inchangées, nouvelle demande possible', async () => {
    const { data: id } = await autre.client.rpc('soumettre_modification_gros', { p_valeurs: { num_rc: 'RC-99' } })

    const { error: sansMotif } = await equipe.client.rpc('refuser_modification_gros', { p_demande: id, p_motif: 'non' })
    expect(sansMotif?.message).toContain('Motif requis')

    const { error } = await equipe.client.rpc('refuser_modification_gros', {
      p_demande: id,
      p_motif: 'Extrait RC illisible',
    })
    expect(error).toBeNull()

    const { data: vue } = await autre.client
      .from('demandes_modification_gros')
      .select('statut, motif_refus')
      .eq('id', id)
      .single()
    expect(vue).toEqual({ statut: 'refusee', motif_refus: 'Extrait RC illisible' })
    expect(await identifiants(autre.id)).toMatchObject({ num_rc: IDENTIFIANTS_TEST.num_rc })

    const { error: eDeja } = await equipe.client.rpc('refuser_modification_gros', {
      p_demande: id,
      p_motif: 'deuxième refus',
    })
    expect(eDeja?.message).toContain('déjà clôturée')

    const { error: eNouvelle } = await autre.client.rpc('soumettre_modification_gros', {
      p_valeurs: { num_rc: 'RC-100' },
    })
    expect(eNouvelle).toBeNull()
    await cloreDemandes(autre.id)
  })
})
