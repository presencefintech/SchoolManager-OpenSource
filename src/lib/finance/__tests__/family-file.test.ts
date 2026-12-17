import {
  dueLabel,
  familyFacts,
  familyHeading,
  familyVerdict,
  formatMoney,
  waiverAdvice,
} from '../family-file'
import type { FamilyFile } from '@/types/finance'

type Child = FamilyFile['children'][number]

function child(overrides: Partial<Child> = {}): Child {
  return { id: 7, name: 'KABILA Grace', className: '6e A', openUsd: 120, underMoratorium: false, fees: [], ...overrides }
}

function file(overrides: Partial<FamilyFile> = {}, summary: Partial<FamilyFile['summary']> = {}): FamilyFile {
  return {
    familyKey: 'p:12',
    kind: 'PARENT',
    todayIso: '2026-11-12',
    contact: { name: 'KABILA Marie', phone: '+243810000000', isParentAccount: true },
    children: [child()],
    promises: [],
    waivers: [],
    payments: [],
    reminders: [],
    ...overrides,
    summary: {
      openUsd: 120,
      kept: 0,
      broken: 0,
      cancelled: 0,
      brokenLast12Months: 0,
      maxBroken: 2,
      parentCanPromise: true,
      blockReason: null,
      validWaiver: null,
      lastPaymentAt: null,
      daysSinceLastPayment: null,
      remindersLast30Days: 0,
      maxPer30Days: 4,
      activePromiseId: null,
      promisesEnabled: true,
      ...summary,
    },
  }
}

describe('familyHeading', () => {
  it('enfant unique : le titre est l’enfant et sa classe', () => {
    expect(familyHeading(file())).toEqual({ title: 'KABILA Grace', subtitle: '6e A', single: true })
  })

  it('enfant unique sans classe', () => {
    expect(familyHeading(file({ children: [child({ className: null })] }))).toEqual({
      title: 'KABILA Grace',
      subtitle: null,
      single: true,
    })
  })

  it('plusieurs enfants : famille et nombre d’enfants', () => {
    const f = file({ children: [child(), child({ id: 9, name: 'KABILA Paul' }), child({ id: 11, name: 'MUKENDI Joël' })] })
    expect(familyHeading(f)).toEqual({ title: 'Famille KABILA', subtitle: '3 enfants', single: false })
  })
})

describe('familyVerdict', () => {
  it('sans compte parent', () => {
    const v = familyVerdict(file({ kind: 'PHONE' }, { parentCanPromise: false, blockReason: 'NO_PARENT_ACCOUNT' }))
    expect(v.tone).toBe('neutral')
    expect(v.title).toContain('Aucun compte parent')
  })

  it('bloquée après trop de promesses non tenues', () => {
    const v = familyVerdict(
      file({}, { parentCanPromise: false, blockReason: 'TOO_MANY_BROKEN', brokenLast12Months: 2, maxBroken: 2 }),
    )
    expect(v.tone).toBe('danger')
    expect(v.title).toBe('Bloquée dans l’app')
    expect(v.detail).toBe('2 promesses non tenues sur 12 mois (2 tolérées).')
  })

  it('dérogation valable en cours', () => {
    const v = familyVerdict(
      file({}, { brokenLast12Months: 2, validWaiver: { id: 3, validUntil: '2026-11-20T08:00:00.000Z' } }),
    )
    expect(v.tone).toBe('waiver')
    expect(v.title).toContain('Dérogation valable')
    expect(v.title).toContain('20/11/2026')
  })

  it('peut encore promettre', () => {
    const v = familyVerdict(file({}, { brokenLast12Months: 1, maxBroken: 2 }))
    expect(v.tone).toBe('ok')
    expect(v.detail).toBe('1 promesse non tenue sur 12 mois (2 tolérées).')
  })
})

describe('waiverAdvice', () => {
  it('suit le verdict', () => {
    expect(waiverAdvice(file({}, { blockReason: 'TOO_MANY_BROKEN', parentCanPromise: false }))).toBe('NEEDED')
    expect(waiverAdvice(file({}, { validWaiver: { id: 3, validUntil: '2026-11-20T08:00:00.000Z' } }))).toBe('ALREADY_VALID')
    expect(waiverAdvice(file({ kind: 'STUDENT' }, { blockReason: 'NO_PARENT_ACCOUNT', parentCanPromise: false }))).toBe('NO_PARENT')
    expect(waiverAdvice(file())).toBe('NOT_NEEDED')
  })
})

describe('familyFacts', () => {
  it('historique, dernier paiement et plafond', () => {
    const facts = familyFacts(
      file({}, { kept: 3, broken: 2, cancelled: 1, daysSinceLastPayment: 41, lastPaymentAt: '2026-10-02T10:00:00.000Z', remindersLast30Days: 3 }),
    )
    expect(facts).toEqual([
      '3 tenues · 2 non tenues · 1 annulée',
      'Dernier paiement il y a 41 jours',
      '3 relances sur 30 jours (plafond 4)',
    ])
  })

  it('famille sans historique', () => {
    expect(familyFacts(file({}, { maxPer30Days: null }))).toEqual([
      'Aucune promesse',
      'Aucun paiement enregistré',
      '0 relance sur 30 jours (sans plafond)',
    ])
  })

  it('paiement du jour', () => {
    expect(familyFacts(file({}, { daysSinceLastPayment: 0, lastPaymentAt: '2026-11-12T08:00:00.000Z' }))[1]).toBe(
      'Dernier paiement aujourd’hui',
    )
  })
})

describe('dueLabel', () => {
  it('à échoir, échu aujourd’hui, en retard', () => {
    expect(dueLabel('2026-11-20', '2026-11-12')).toEqual({ text: 'Échéance le 20/11/2026', late: false })
    expect(dueLabel('2026-11-12', '2026-11-12')).toEqual({ text: 'Échu aujourd’hui', late: true })
    expect(dueLabel('2026-10-05', '2026-11-12')).toEqual({ text: 'En retard de 38 jours', late: true })
    expect(dueLabel('2026-11-11', '2026-11-12')).toEqual({ text: 'En retard de 1 jour', late: true })
  })
})

describe('formatMoney', () => {
  it('montant et devise', () => {
    expect(formatMoney(30, 'usd').replace(/\s/g, ' ')).toBe('30 USD')
    expect(formatMoney(15000.5, 'CDF').replace(/\s/g, ' ')).toBe('15 000,50 CDF')
  })
})
