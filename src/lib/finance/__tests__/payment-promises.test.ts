import {
  addDaysIso,
  dueInfo,
  filterPromises,
  formatUsd,
  isPromisesDisabled,
  normalizePaymentPromises,
  parseUsdInput,
  promiseErrorMessage,
  promiseStats,
  promisesDueSoon,
} from '../payment-promises'
import type { PaymentPromise } from '@/types/finance'
import { getApiErrorMessage } from '@/lib/api/client'

function promise(overrides: Partial<PaymentPromise> = {}): PaymentPromise {
  return {
    id: 1,
    uuid: 'u-1',
    status: 'ACTIVE',
    source: 'DESK',
    familyKey: 'p:12',
    promisedDate: '2026-11-15',
    amountUsd: null,
    coveredBalanceUsd: 100,
    studentIds: [7],
    createdAt: '2026-11-01T08:00:00.000Z',
    closedAt: null,
    closeReason: null,
    students: [{ id: 7, name: 'KABILA Grace', className: '6e A' }],
    parent: { name: 'KABILA Marie', phone: '+243810000000' },
    note: null,
    ...overrides,
  }
}

function axiosError(status: number, code?: string) {
  return {
    isAxiosError: true,
    response: { status, data: { success: false, message: 'Erreur', errors: code ? { code } : undefined } },
  }
}

describe('addDaysIso', () => {
  it('traverse les fins de mois', () => {
    expect(addDaysIso('2026-11-29', 3)).toBe('2026-12-02')
    expect(addDaysIso('2026-03-01', -1)).toBe('2026-02-28')
  })
})

describe('dueInfo', () => {
  it('échéance future, aujourd’hui, dépassée', () => {
    expect(dueInfo(promise({ promisedDate: '2026-11-15' }), '2026-11-12')).toEqual({ label: 'Dans 3 jours', tone: 'soon' })
    expect(dueInfo(promise({ promisedDate: '2026-11-13' }), '2026-11-12')).toEqual({ label: 'Demain', tone: 'soon' })
    expect(dueInfo(promise({ promisedDate: '2026-11-12' }), '2026-11-12')).toEqual({ label: 'Aujourd’hui', tone: 'today' })
    expect(dueInfo(promise({ promisedDate: '2026-11-10' }), '2026-11-12')).toEqual({ label: 'Dépassée de 2 jours', tone: 'late' })
    expect(dueInfo(promise({ promisedDate: '2026-12-30' }), '2026-11-12')).toEqual({ label: 'Dans 48 jours', tone: 'later' })
  })

  it('promesse close : pas d’échéance relative', () => {
    expect(dueInfo(promise({ status: 'KEPT' }), '2026-11-12')).toBeNull()
  })
})

describe('promiseStats', () => {
  const today = '2026-11-12'
  it('actives, échéance sous 7 jours et taux de tenue sur 90 jours', () => {
    const stats = promiseStats(
      [
        promise({ id: 1, promisedDate: '2026-11-15' }),
        promise({ id: 2, promisedDate: '2026-11-30' }),
        promise({ id: 3, promisedDate: '2026-11-11' }),
        promise({ id: 4, status: 'KEPT', closedAt: '2026-11-01T00:00:00.000Z' }),
        promise({ id: 5, status: 'KEPT', closedAt: '2026-10-01T00:00:00.000Z' }),
        promise({ id: 6, status: 'BROKEN', closedAt: '2026-10-20T00:00:00.000Z' }),
        promise({ id: 7, status: 'BROKEN', closedAt: '2026-06-01T00:00:00.000Z' }),
        promise({ id: 8, status: 'CANCELLED', closedAt: '2026-11-02T00:00:00.000Z' }),
      ],
      today,
    )
    expect(stats.active).toBe(3)
    expect(stats.dueSoon).toBe(2)
    expect(stats.closed90).toBe(3)
    expect(stats.keptRate90).toBeCloseTo(2 / 3)
  })

  it('aucune promesse close : taux inconnu', () => {
    expect(promiseStats([promise()], today).keptRate90).toBeNull()
  })
})

describe('filterPromises', () => {
  const rows = [
    promise({ id: 1, status: 'ACTIVE', promisedDate: '2026-11-20' }),
    promise({ id: 2, status: 'ACTIVE', promisedDate: '2026-11-14' }),
    promise({
      id: 3,
      status: 'BROKEN',
      students: [{ id: 9, name: 'MUKENDI Paul', className: '3e B' }],
      parent: { name: 'MUKENDI Jean', phone: '+243820000000' },
    }),
    promise({ id: 4, status: 'LAPSED' }),
  ]

  it('onglet actives trié par échéance la plus proche', () => {
    expect(filterPromises(rows, 'ACTIVE', '').map((p) => p.id)).toEqual([2, 1])
  })

  it('recherche sur élève, parent ou téléphone, sans accents ni casse', () => {
    expect(filterPromises(rows, 'ALL', 'mukendi').map((p) => p.id)).toEqual([3])
    expect(filterPromises(rows, 'ALL', '0820').map((p) => p.id)).toEqual([3])
    expect(filterPromises(rows, 'ALL', 'GRÂCE').map((p) => p.id)).toEqual([1, 2, 4])
  })

  it('non tenues = rompues seulement ; caduques et annulées dans « autres »', () => {
    expect(filterPromises(rows, 'BROKEN', '').map((p) => p.id)).toEqual([3])
    expect(filterPromises(rows, 'OTHER', '').map((p) => p.id)).toEqual([4])
  })
})

describe('erreurs API', () => {
  it('interrupteur coupé', () => {
    expect(isPromisesDisabled(axiosError(404, 'FEATURE_DISABLED'))).toBe(true)
    expect(isPromisesDisabled(axiosError(404))).toBe(true)
    expect(isPromisesDisabled(axiosError(500, 'INTERNAL_ERROR'))).toBe(false)
  })

  it('codes métier traduits pour le guichet', () => {
    expect(promiseErrorMessage(axiosError(400, 'DATE_TOO_FAR'))).toContain('90 jours')
    expect(promiseErrorMessage(axiosError(409, 'NOTHING_DUE'))).toContain('aucune dette')
    expect(promiseErrorMessage(axiosError(409, 'PROMISE_NOT_ACTIVE'))).toContain('déjà terminée')
    expect(promiseErrorMessage(axiosError(400, 'REASON_INVALID'))).toContain('10')
    expect(promiseErrorMessage(axiosError(403, 'FORBIDDEN_ROLE'))).toContain('rôle')
  })

  it('code inconnu : message générique du client API', () => {
    const error = axiosError(500, 'INTERNAL_ERROR')
    expect(promiseErrorMessage(error)).toBe(getApiErrorMessage(error))
  })
})

describe('montants USD', () => {
  it('formatage', () => {
    expect(formatUsd(50).replace(/\s/g, ' ')).toBe('50 USD')
    expect(formatUsd(120.5).replace(/\s/g, ' ')).toBe('120,50 USD')
  })

  it('saisie', () => {
    expect(parseUsdInput('')).toBeNull()
    expect(parseUsdInput(' 25,50 ')).toBe(25.5)
    expect(parseUsdInput('1 200')).toBe(1200)
    expect(parseUsdInput('abc')).toBeNaN()
    expect(parseUsdInput('0')).toBeNaN()
  })
})

describe('normalizePaymentPromises', () => {
  it('backend sans noms : élèves déduits des ids, parent et note à null', () => {
    const [row] = normalizePaymentPromises([{ ...promise(), students: undefined, parent: undefined, note: undefined, studentIds: [7, 9] }])
    expect(row.students).toEqual([
      { id: 7, name: 'Élève n° 7', className: null },
      { id: 9, name: 'Élève n° 9', className: null },
    ])
    expect(row.parent).toBeNull()
    expect(row.note).toBeNull()
  })

  it('réponse illisible : liste vide', () => {
    expect(normalizePaymentPromises(null)).toEqual([])
  })

  it('réponse complète : inchangée', () => {
    expect(normalizePaymentPromises([promise()])).toEqual([promise()])
  })
})

describe('promisesDueSoon', () => {
  const today = '2026-11-12'

  it('dépassées, aujourd’hui puis demain ; au-delà et promesses closes exclues', () => {
    const rows = promisesDueSoon(
      [
        promise({ id: 1, promisedDate: '2026-11-13' }),
        promise({ id: 2, promisedDate: '2026-11-12' }),
        promise({ id: 3, promisedDate: '2026-11-14' }),
        promise({ id: 4, promisedDate: '2026-11-10' }),
        promise({ id: 5, promisedDate: '2026-11-12', status: 'KEPT' }),
        promise({ id: 6, promisedDate: '2026-11-11', status: 'BROKEN' }),
      ],
      today,
    )
    expect(rows.map((p) => p.id)).toEqual([4, 2, 1])
  })

  it('même échéance : la plus ancienne saisie d’abord', () => {
    const rows = promisesDueSoon(
      [
        promise({ id: 1, promisedDate: '2026-11-12', createdAt: '2026-11-05T08:00:00.000Z' }),
        promise({ id: 2, promisedDate: '2026-11-12', createdAt: '2026-11-01T08:00:00.000Z' }),
      ],
      today,
    )
    expect(rows.map((p) => p.id)).toEqual([2, 1])
  })

  it('fin de mois : demain est le 1er', () => {
    expect(promisesDueSoon([promise({ promisedDate: '2026-12-01' })], '2026-11-30')).toHaveLength(1)
  })
})
