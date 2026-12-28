import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { admin, creerIdentifiantsGros, creerUtilisateur, supprimerUtilisateurs, type Utilisateur } from './helpers'

let gros: Utilisateur
let equipe: Utilisateur

const ETAPES_DOCS = ['recue', 'documents_demandes', 'documents_envoyes', 'documents_verifies'] as const

async function titres(u: Utilisateur): Promise<string[]> {
  const { data, error } = await u.client
    .from('notifications')
    .select('titre')
    .eq('type', 'modification_gros')
    .order('created_at', { ascending: true })
  if (error) throw error
  return (data ?? []).map((n) => n.titre)
}

async function derniere(u: Utilisateur) {
  const { data } = await u.client
    .from('notifications')
    .select('titre, corps, lien')
    .eq('type', 'modification_gros')
    .order('created_at', { ascending: false })
    .limit(1)
    .single()
  return data
}

async function viderNotifications() {
  await admin.from('notifications').delete().in('destinataire_id', [gros.id, equipe.id])
}

async function soumettre(valeurs: Record<string, string> = { adresse: `Rue ${Date.now()}` }): Promise<string> {
  const { data, error } = await gros.client.rpc('soumettre_modification_gros', { p_valeurs: valeurs })
  if (error) throw error
  return data
}

async function avancer(id: string, etapes: readonly string[]) {
  for (const etape of etapes) {
    const { error } = await equipe.client.rpc('changer_statut_modification', { p_demande: id, p_nouveau: etape })
    if (error) throw error
  }
}

async function echoir(id: string) {
  const { error } = await admin
    .from('demandes_modification_gros')
    .update({ echeance_documents: new Date(Date.now() - 60_000).toISOString() })
    .eq('id', id)
  if (error) throw error
}

beforeAll(async () => {
  gros = await creerUtilisateur('gros')
  equipe = await creerUtilisateur('detail', 'admin')
  await creerIdentifiantsGros(gros.id)
})

afterEach(async () => {
  await admin.from('demandes_modification_gros').delete().eq('profile_id', gros.id)
  await viderNotifications()
})

afterAll(async () => {
  await supprimerUtilisateurs([gros?.id, equipe?.id])
})

describe('modification gros : notifications', () => {
  it('soumission : le grossiste et les admins sont notifiés, échéance à 7 jours', async () => {
    const avant = Date.now()
    const id = await soumettre()

    const { data: ligne } = await gros.client
      .from('demandes_modification_gros')
      .select('echeance_documents')
      .eq('id', id)
      .single()
    const echeance = new Date(ligne!.echeance_documents!).getTime()
    const septJours = 7 * 24 * 3600 * 1000
    expect(echeance).toBeGreaterThanOrEqual(avant + septJours - 5_000)
    expect(echeance).toBeLessThanOrEqual(Date.now() + septJours + 5_000)

    const pourGros = await derniere(gros)
    expect(pourGros).toMatchObject({ titre: 'Demande de modification envoyée', lien: '/gros/compte' })
    expect(pourGros?.corps).toMatch(/avant le \d{2}\/\d{2}\/\d{4}/)

    expect(await derniere(equipe)).toEqual({
      titre: 'Nouvelle demande de modification gros',
      corps: 'Épices Test SARL',
      lien: '/admin/modifications-gros',
    })
  })

  it('parcours complet : une notification par étape pour le grossiste, code confirmé pour l’admin', async () => {
    const id = await soumettre()
    await avancer(id, ETAPES_DOCS)

    const { data: code1 } = await equipe.client.rpc('generer_code_modification', { p_demande: id })
    // Un nouveau code est aussi signalé
    const { data: code2 } = await equipe.client.rpc('generer_code_modification', { p_demande: id })
    expect(code2).not.toBeNull()
    expect(code1).not.toBeNull()

    await gros.client.rpc('saisir_code_modification', { p_demande: id, p_code: code2 })
    await avancer(id, ['donnees_confirmees'])
    await equipe.client.rpc('approuver_modification_gros', { p_demande: id })

    expect(await titres(gros)).toEqual([
      'Demande de modification envoyée',
      'Demande de modification reçue',
      'Justificatifs demandés',
      'Justificatifs reçus',
      'Justificatifs vérifiés',
      'Code de confirmation envoyé',
      'Code de confirmation envoyé',
      'Code confirmé',
      'Données confirmées',
      'Modification approuvée',
    ])
    expect(await titres(equipe)).toEqual(['Nouvelle demande de modification gros', 'Code confirmé : données à vérifier'])
  })

  it('une tentative de code erronée ne notifie personne', async () => {
    const id = await soumettre()
    await avancer(id, ETAPES_DOCS)
    await equipe.client.rpc('generer_code_modification', { p_demande: id })
    await viderNotifications()

    await gros.client.rpc('saisir_code_modification', { p_demande: id, p_code: '00000000' })
    expect(await titres(gros)).toEqual([])
    expect(await titres(equipe)).toEqual([])
  })

  it('code invalidé après 5 échecs : le grossiste est prévenu', async () => {
    const id = await soumettre()
    await avancer(id, ETAPES_DOCS)
    const { data: code } = await equipe.client.rpc('generer_code_modification', { p_demande: id })
    const faux = code === '00000000' ? '11111111' : '00000000'
    for (let i = 0; i < 5; i++) {
      await gros.client.rpc('saisir_code_modification', { p_demande: id, p_code: faux })
    }
    expect(await derniere(gros)).toMatchObject({ titre: 'Code invalidé' })
  })

  it('refus : le grossiste reçoit le motif', async () => {
    const id = await soumettre()
    await equipe.client.rpc('refuser_modification_gros', { p_demande: id, p_motif: 'Justificatif illisible' })
    expect(await derniere(gros)).toMatchObject({
      titre: 'Demande de modification refusée',
      corps: 'Motif : Justificatif illisible',
    })
  })

  it('un grossiste ne lit pas les notifications des admins', async () => {
    await soumettre()
    const { data } = await gros.client.from('notifications').select('destinataire_id')
    expect(new Set((data ?? []).map((n) => n.destinataire_id))).toEqual(new Set([gros.id]))
  })
})

describe('modification gros : échéance de 7 jours', () => {
  it('demande échue : l’admin ne peut plus la faire avancer', async () => {
    const id = await soumettre()
    await echoir(id)
    const { error } = await equipe.client.rpc('changer_statut_modification', { p_demande: id, p_nouveau: 'recue' })
    expect(error?.message).toContain('Demande échue')
  })

  it('le job expire les demandes échues et prévient le grossiste et les admins', async () => {
    const id = await soumettre()
    await avancer(id, ['recue', 'documents_demandes'])
    await echoir(id)
    await viderNotifications()

    const { data: nb, error } = await admin.rpc('expirer_demandes_modification_gros')
    expect(error).toBeNull()
    expect(nb).toBeGreaterThanOrEqual(1)

    const { data: ligne } = await admin.from('demandes_modification_gros').select('statut').eq('id', id).single()
    expect(ligne?.statut).toBe('expiree')
    expect(await titres(gros)).toEqual(['Demande de modification expirée'])
    expect(await titres(equipe)).toEqual(['Demande de modification expirée'])
  })

  it('une fois les justificatifs reçus, la demande n’expire plus', async () => {
    const id = await soumettre()
    await avancer(id, ['recue', 'documents_demandes', 'documents_envoyes'])
    await echoir(id)

    await admin.rpc('expirer_demandes_modification_gros')
    const { data: ligne } = await admin.from('demandes_modification_gros').select('statut').eq('id', id).single()
    expect(ligne?.statut).toBe('documents_envoyes')

    const { error } = await equipe.client.rpc('changer_statut_modification', {
      p_demande: id,
      p_nouveau: 'documents_verifies',
    })
    expect(error).toBeNull()
  })

  it('une demande échue ne bloque pas une nouvelle demande, même avant le job', async () => {
    const id = await soumettre()
    await echoir(id)

    const nouvelle = await soumettre({ wilaya: 'Oran' })
    expect(nouvelle).not.toBe(id)
    const { data: ancienne } = await admin.from('demandes_modification_gros').select('statut').eq('id', id).single()
    expect(ancienne?.statut).toBe('expiree')
  })

  it('l’expiration n’est pas appelable par un utilisateur', async () => {
    for (const u of [gros, equipe]) {
      const { error } = await u.client.rpc('expirer_demandes_modification_gros')
      expect(error).not.toBeNull()
    }
  })
})
