import { cardIneligibleHint, cardPrintLock, summarizeCardIneligibility } from '../card-eligibility'

const ok = { status: 'ACTIVE', matricule: 'BLS-001', qrcodeHmac: 'data:image/png;base64,x' }

describe('summarizeCardIneligibility', () => {
  it('ne signale rien quand tous les élèves sont imprimables', () => {
    expect(summarizeCardIneligibility([ok, ok])).toEqual([])
  })

  it('compte chaque élève une seule fois, sous son premier blocage', () => {
    expect(
      summarizeCardIneligibility([
        ok,
        { ...ok, qrcodeHmac: null },
        { ...ok, qrcodeHmac: null },
        // Pré-inscrit sans QR : c'est l'inscription qu'il faut finaliser d'abord.
        { status: 'PENDING_ENROLLMENT', matricule: 'BLS-004', qrcodeHmac: null },
        { ...ok, matricule: null },
      ]),
    ).toEqual([
      { reason: 'QR code manquant', count: 2 },
      { reason: 'Pré-inscription à approuver', count: 1 },
      { reason: 'Matricule manquant', count: 1 },
    ])
  })
})

describe('cardIneligibleHint', () => {
  it('dit quoi faire pour chaque blocage', () => {
    expect(cardIneligibleHint({ ...ok, status: 'PENDING_ENROLLMENT' })).toBe(
      'Pré-inscription à approuver — page Inscriptions',
    )
    expect(cardIneligibleHint({ ...ok, status: 'SUSPENDED' })).toBe(
      'Élève bloqué — bouton « Réactiver » sur la ligne',
    )
    expect(cardIneligibleHint({ ...ok, matricule: null })).toBe(
      'Matricule manquant — à compléter dans la fiche élève',
    )
    expect(cardIneligibleHint({ ...ok, qrcodeHmac: null })).toBe(
      'QR code manquant — bouton « Générer les QR manquants » en haut de page',
    )
  })

  it('ne présente pas un élève refusé ou sorti comme une inscription à finaliser', () => {
    expect(cardIneligibleHint({ ...ok, status: 'DROPPED' })).toBe('Inscription refusée — pas de carte')
    expect(cardIneligibleHint({ ...ok, status: 'GRADUATED' })).toBe('Élève diplômé — pas de carte')
    expect(cardIneligibleHint({ ...ok, status: 'INCONNU' })).toBe('Élève non actif — voir la fiche élève')
  })

  it('ne dit rien pour un élève imprimable', () => {
    expect(cardIneligibleHint(ok)).toBe('')
  })
})

describe('cardPrintLock', () => {
  const now = new Date('2026-12-07T10:00:00Z')
  const base = { cardPrintingAllowed: true, status: 'ACTIVE', contractExpiry: null }

  it('ne bloque rien quand l’impression est autorisée', () => {
    expect(cardPrintLock(base, now)).toBeNull()
  })

  it('ne bloque pas tant que les droits ne sont pas chargés', () => {
    expect(cardPrintLock(undefined, now)).toBeNull()
  })

  it('distingue le contrat expiré du module non activé', () => {
    expect(
      cardPrintLock({ ...base, cardPrintingAllowed: false, contractExpiry: '2026-11-30T00:00:00Z' }, now)?.kind,
    ).toBe('contract')
    expect(cardPrintLock({ ...base, cardPrintingAllowed: false, status: 'EXPIRED' }, now)?.kind).toBe('contract')
    expect(cardPrintLock({ ...base, cardPrintingAllowed: false, status: 'SUSPENDED' }, now)?.kind).toBe('suspended')
    expect(cardPrintLock({ ...base, cardPrintingAllowed: false, status: 'PENDING' }, now)?.kind).toBe('pending')
    expect(cardPrintLock({ ...base, cardPrintingAllowed: false }, now)?.kind).toBe('not-activated')
  })

  it('donne un titre et une explication lisibles', () => {
    const lock = cardPrintLock({ ...base, cardPrintingAllowed: false }, now)!
    expect(lock.title).toBe("Impression des badges non activée pour l'établissement")
    expect(lock.detail).toMatch(/support/)
  })
})
